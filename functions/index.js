/**
 * Optimized Firebase Cloud Functions (2nd Gen) for Rakhtsetu background push notifications.
 *
 * NOTE: Deploying Cloud Functions requires upgrading the Firebase project from Spark to Blaze plan.
 *   cd functions && npm install && firebase deploy --only functions
 *
 * Optimizations applied:
 *  - Uses Node.js 22 runtime (functions/package.json).
 *  - Fixes WHOLE_BLOOD Rh compatibility (Rh-negative can donate to Rh-positive of same ABO group).
 *  - Safe haversineKm coordinate bounds check (fixes equator/prime-meridian bug).
 *  - Filters donor_public by city first (when available) to shrink reads, and uses ONE batch
 *    db.getAll(...refs) RPC instead of an N+1 sequential users/{uid}.get() loop.
 *  - Keeps fcmToken/suspended strictly private in users/{uid} (never exposed on donor_public).
 */
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
const { getFirestore } = require("firebase-admin/firestore");

admin.initializeApp();

const DATABASE_ID = "ai-studio-android-khoonset-c1dbf02f-8efb-44f3-b9b2-089dd1406828";
const MAX_RADIUS_KM = 50;
const MAX_CANDIDATES = 400;

function haversineKm(lat1, lon1, lat2, lon2) {
  if (
    lat1 == null ||
    lon1 == null ||
    lat2 == null ||
    lon2 == null ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2) ||
    Math.abs(lat1) > 90 ||
    Math.abs(lat2) > 90 ||
    Math.abs(lon1) > 180 ||
    Math.abs(lon2) > 180
  ) {
    return Infinity;
  }
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isCompatible(donorGroup, requiredGroup, component) {
  if (!donorGroup || !requiredGroup) return false;
  const mapWhole = {
    "O-": ["O-"],
    "O+": ["O-", "O+"],
    "A-": ["A-"],
    "A+": ["A-", "A+"],
    "B-": ["B-"],
    "B+": ["B-", "B+"],
    "AB-": ["AB-"],
    "AB+": ["AB-", "AB+"],
  };
  const mapRbc = {
    "O-": ["O-"],
    "O+": ["O-", "O+"],
    "A-": ["O-", "A-"],
    "A+": ["O-", "O+", "A-", "A+"],
    "B-": ["O-", "B-"],
    "B+": ["O-", "O+", "B-", "B+"],
    "AB-": ["O-", "A-", "B-", "AB-"],
    "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
  };
  const mapFfp = {
    "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    "O+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    "A-": ["A-", "A+", "AB-", "AB+"],
    "A+": ["A-", "A+", "AB-", "AB+"],
    "B-": ["B-", "B+", "AB-", "AB+"],
    "B+": ["B-", "B+", "AB-", "AB+"],
    "AB-": ["AB-", "AB+"],
    "AB+": ["AB-", "AB+"],
  };
  // Approximate platelet preference; final cross-matching must happen at a licensed blood bank.
  const mapPlatelets = {
    "O-": ["O-"],
    "O+": ["O-", "O+"],
    "A-": ["A-", "AB-"],
    "A+": ["A+", "A-", "AB+", "AB-"],
    "B-": ["B-", "AB-"],
    "B+": ["B+", "B-", "AB+", "AB-"],
    "AB-": ["AB-"],
    "AB+": ["AB+", "AB-"],
  };
  if (component === "WHOLE_BLOOD") return (mapWhole[requiredGroup] || []).includes(donorGroup);
  if (component === "FRESH_FROZEN_PLASMA") return (mapFfp[requiredGroup] || []).includes(donorGroup);
  if (component === "PLATELETS") return (mapPlatelets[requiredGroup] || []).includes(donorGroup);
  return (mapRbc[requiredGroup] || []).includes(donorGroup);
}

function priorityLabel(raw) {
  if (raw === "RED_CRITICAL") return "Critical";
  if (raw === "ORANGE_URGENT") return "Urgent";
  return "Normal";
}

exports.notifyMatchingDonors = onDocumentCreated(
  {
    database: DATABASE_ID,
    document: "blood_requests/{requestId}",
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const req = snap.data();
    if (!req || req.status !== "ACTIVE" || req.targetScope === "HOSPITAL_ONLY") return;

    const db = getFirestore(DATABASE_ID);

    // Filter by city first when provided to minimize Firestore reads at scale
    let q = db
      .collection("donor_public")
      .where("available", "==", true)
      .where("eligibleNow", "==", true);
    if (req.city && typeof req.city === "string") {
      q = q.where("city", "==", req.city);
    }
    let donorsSnap = await q.limit(MAX_CANDIDATES).get();

    // Fallback to wider query only if same-city yielded fewer than 5 matches
    if (donorsSnap.size < 5 && req.city) {
      donorsSnap = await db
        .collection("donor_public")
        .where("available", "==", true)
        .where("eligibleNow", "==", true)
        .limit(MAX_CANDIDATES)
        .get();
    }

    const refs = [];
    donorsSnap.forEach((dSnap) => {
      if (dSnap.id === req.userId) return;
      const d = dSnap.data();
      if (!isCompatible(d.bloodGroup, req.bloodGroup, req.component)) return;
      const dist = haversineKm(req.latitude, req.longitude, d.latitude, d.longitude);
      if (dist > MAX_RADIUS_KM) return;
      refs.push(db.collection("users").doc(dSnap.id));
    });

    if (refs.length === 0) return;

    // Single batched RPC instead of N+1 sequential document reads
    const userDocs = await db.getAll(...refs);
    const tokens = [];
    for (const u of userDocs) {
      if (!u.exists) continue;
      const data = u.data();
      if (data && !data.suspended && data.notifyEmergency && data.fcmToken) {
        tokens.push(data.fcmToken);
      }
    }

    if (tokens.length === 0) return;

    const label = priorityLabel(req.priority);
    await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: `${label}: ${req.bloodGroup} needed (${req.units || 1}u)`,
        body: `${req.hospitalName}, ${req.city} — Tap to view map and respond`,
      },
      data: {
        requestId: event.params.requestId,
        bloodGroup: String(req.bloodGroup || ""),
        priority: String(req.priority || ""),
        units: String(req.units || 1),
        hospitalName: String(req.hospitalName || ""),
        city: String(req.city || ""),
      },
      android: {
        priority: "high",
        notification: {
          channelId: "khoon_setu_emergency",
          priority: "max",
          sound: "default",
        },
      },
    });
  }
);
