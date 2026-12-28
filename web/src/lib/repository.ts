import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { deleteUser, signOut } from "firebase/auth";
import { auth, db, isAuthorizedAdmin } from "./firebase";
import { checkDonorCanAccept, coarsenCoordinate, isEligibleByDate, nextEligibleDateMillis } from "./bloodEngine";
import { reportError } from "./logger";
import {
  AppNotification,
  AppSiteConfig,
  AuditLog,
  BiologicalSex,
  BloodCamp,
  BloodComponent,
  BloodRequest,
  DEFAULT_INTEGRATIONS,
  DEFAULT_SITE_CONFIG,
  DonationRecord,
  DonationRequest,
  DonationRequestStatus,
  DonorPublicProfile,
  DonorResponse,
  EligibilityStatus,
  EmergencyPriority,
  FraudReport,
  HospitalFulfillmentStatus,
  HospitalInventoryItem,
  HospitalPublicProfile,
  HospitalVerificationStatus,
  IntegrationSettings,
  RequestAcceptance,
  RequestStatus,
  RequestTargetScope,
  SiteFaq,
  SiteMediaItem,
  SiteReview,
  UserProfile,
  UserRole,
} from "./types";

type ErrCb = (e: Error) => void;

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Please sign in with Google to continue.");
  return uid;
}

function requireAdminUid(): string {
  const user = auth.currentUser;
  if (!user?.uid) throw new Error("Please sign in with Google to continue.");
  if (!isAuthorizedAdmin(user.email, user.emailVerified)) {
    throw new Error("Admin access is restricted to the authorized administrator account.");
  }
  return user.uid;
}

async function appendAudit(uid: string, action: string, entityType: string, entityId: string, summary: string) {
  try {
    const ref = doc(collection(db, "users", uid, "audit_logs"));
    await setDoc(ref, {
      action: action.slice(0, 80),
      entityType: entityType.slice(0, 60),
      entityId: entityId.slice(0, 128),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (e) {
    reportError("appendAudit", e);
  }
}

export async function ensureUserProfile(displayName: string, email: string) {
  const uid = requireUid();
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    // Always start new accounts as PATIENT with onboardingCompleted: false.
    // A user only becomes role: "HOSPITAL" once they actually submit the hospital verification form.
    await setDoc(ref, {
      userId: uid,
      displayName: (displayName.trim() || "Rakhtsetu Member").slice(0, 100),
      email: email.trim().slice(0, 160),
      phone: "",
      role: "PATIENT",
      bloodGroup: "",
      biologicalSex: "UNSET",
      city: "",
      latitude: 0,
      longitude: 0,
      available: false,
      eligibilityStatus: "NOT_SET",
      lastDonationDateMillis: 0,
      lastDonationComponent: "",
      onboardingCompleted: false,
      fcmToken: "",
      verified: false,
      suspended: false,
      notifyEmergency: true,
      notifyEmail: false,
      notifySms: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAudit(uid, "PROFILE_CREATED", "USER", uid, "Account created on web");
  }
}

export function observeProfile(uid: string, cb: (p: UserProfile | null) => void, onErr?: ErrCb) {
  return onSnapshot(
    doc(db, "users", uid),
    (snap) => cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as UserProfile) : null),
    (e) => onErr?.(e)
  );
}

export function observeActiveRequests(cb: (list: BloodRequest[]) => void, onErr?: ErrCb, maxItems = 100) {
  const q = query(collection(db, "blood_requests"), where("status", "==", "ACTIVE"), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BloodRequest);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => onErr?.(e)
  );
}

export function observeMyRequests(uid: string, cb: (list: BloodRequest[]) => void, onErr?: ErrCb, maxItems = 50) {
  const q = query(collection(db, "blood_requests"), where("userId", "==", uid), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BloodRequest);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => onErr?.(e)
  );
}

export function observePublicDonors(cb: (list: DonorPublicProfile[]) => void, onErr?: ErrCb, maxItems = 250) {
  return onSnapshot(
    query(collection(db, "donor_public"), limit(maxItems)),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DonorPublicProfile)),
    (e) => onErr?.(e)
  );
}

export function observeAllInventory(cb: (list: HospitalInventoryItem[]) => void, onErr?: ErrCb, maxItems = 150) {
  return onSnapshot(
    query(collection(db, "hospital_inventory"), limit(maxItems)),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as HospitalInventoryItem);
      items.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => onErr?.(e)
  );
}

export function observeMyInventory(uid: string, cb: (list: HospitalInventoryItem[]) => void, onErr?: ErrCb, maxItems = 50) {
  const q = query(collection(db, "hospital_inventory"), where("userId", "==", uid), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as HospitalInventoryItem)),
    (e) => onErr?.(e)
  );
}

export function observeNotifications(uid: string, cb: (list: AppNotification[]) => void, onErr?: ErrCb, maxItems = 50) {
  return onSnapshot(
    query(collection(db, "users", uid, "notifications"), limit(maxItems)),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => onErr?.(e)
  );
}

export function observeDonations(uid: string, cb: (list: DonationRecord[]) => void, onErr?: ErrCb, maxItems = 50) {
  return onSnapshot(
    query(collection(db, "users", uid, "donations"), limit(maxItems)),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DonationRecord);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => onErr?.(e)
  );
}

export function observeDonorResponses(uid: string, cb: (list: DonorResponse[]) => void, onErr?: ErrCb, maxItems = 100) {
  return onSnapshot(
    query(collection(db, "users", uid, "donor_responses"), limit(maxItems)),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DonorResponse)),
    (e) => onErr?.(e)
  );
}

export function observeRequestAcceptances(requestId: string, cb: (list: RequestAcceptance[]) => void, onErr?: ErrCb, maxItems = 100) {
  return onSnapshot(
    query(collection(db, "blood_requests", requestId, "acceptances"), limit(maxItems)),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as RequestAcceptance)),
    (e) => onErr?.(e)
  );
}

export function observeSiteConfig(cb: (cfg: AppSiteConfig) => void) {
  return onSnapshot(
    doc(db, "app_config", "global"),
    (snap) => cb(snap.exists() ? ({ ...DEFAULT_SITE_CONFIG, ...snap.data() } as AppSiteConfig) : DEFAULT_SITE_CONFIG),
    () => cb(DEFAULT_SITE_CONFIG)
  );
}

export function observeAllUsersForAdmin(cb: (list: UserProfile[]) => void, onErr?: ErrCb, maxItems = 200) {
  requireAdminUid();
  return onSnapshot(
    query(collection(db, "users"), limit(maxItems)),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as UserProfile);
      list.sort((a, b) => (a.displayName || "").localeCompare(b.displayName || ""));
      cb(list);
    },
    (e) => onErr?.(e)
  );
}

export function observeAllReportsForAdmin(cb: (list: FraudReport[]) => void, onErr?: ErrCb, maxItems = 100) {
  requireAdminUid();
  return onSnapshot(
    query(collectionGroup(db, "reports"), limit(maxItems)),
    (snap) => {
      const list = snap.docs.map((d) => {
        const parts = d.ref.path.split("/");
        return {
          id: d.id,
          path: d.ref.path,
          reporterUid: parts[1] || "unknown",
          ...d.data(),
        } as FraudReport;
      });
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(list);
    },
    (e) => onErr?.(e)
  );
}

export function observeAuditLogsForAdmin(adminUid: string, cb: (list: AuditLog[]) => void, onErr?: ErrCb, maxItems = 50) {
  requireAdminUid();
  return onSnapshot(
    query(collection(db, "users", adminUid, "audit_logs"), limit(maxItems)),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AuditLog);
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(list.slice(0, maxItems));
    },
    (e) => onErr?.(e)
  );
}

/**
 * Fetches the private requester phone from `blood_requests/{requestId}/contact/details`.
 * Only succeeds for the requester, an accepted donor, or the verified admin.
 */
export async function getRequestContactPhone(requestId: string): Promise<string> {
  requireUid();
  try {
    const snap = await getDoc(doc(db, "blood_requests", requestId, "contact", "details"));
    if (snap.exists()) {
      return String(snap.data().requesterPhone || "").trim();
    }
    return "";
  } catch {
    return "";
  }
}

export async function updateUserProfile(params: {
  displayName: string;
  phone: string;
  role: UserRole;
  bloodGroup: string;
  biologicalSex: BiologicalSex;
  city: string;
  latitude: number;
  longitude: number;
  available: boolean;
  lastDonationDateMillis: number;
  lastDonationComponent: string;
  onboardingCompleted: boolean;
  notifyEmergency: boolean;
  notifySms: boolean;
  hospitalAddress?: string;
  hospitalLicense?: string;
  hospitalStatus?: HospitalVerificationStatus;
  state?: string;
}) {
  const uid = requireUid();
  const allowedRole: UserRole = params.role === "ADMIN" ? "PATIENT" : params.role;
  const lastComp = params.lastDonationComponent ? (params.lastDonationComponent as BloodComponent) : null;
  const eligible = params.bloodGroup
    ? isEligibleByDate(params.lastDonationDateMillis, params.biologicalSex, lastComp)
    : false;
  const effectiveAvailable = allowedRole !== "HOSPITAL" && params.available && eligible && Boolean(params.bloodGroup);
  const status: EligibilityStatus = !params.bloodGroup
    ? "NOT_SET"
    : !eligible
    ? "WAITING_PERIOD"
    : !effectiveAvailable
    ? "UNAVAILABLE"
    : "ELIGIBLE";

  const userRef = doc(db, "users", uid);
  const existingUser = await getDoc(userRef);
  const existingData = existingUser.exists() ? existingUser.data() : {};

  // Never let a hospital self-approve its own verification
  let safeHospitalStatus: HospitalVerificationStatus | undefined;
  let preserveVerified = Boolean(existingData.verified);
  if (allowedRole === "HOSPITAL") {
    if (existingData.hospitalStatus === "APPROVED" || existingData.verified === true) {
      safeHospitalStatus = "APPROVED";
      preserveVerified = true;
    } else {
      safeHospitalStatus = "PENDING";
      preserveVerified = false;
    }
  }

  const updatePayload: Record<string, unknown> = {
    displayName: (params.displayName.trim() || "Member").slice(0, 100),
    phone: params.phone.trim().slice(0, 24),
    role: allowedRole,
    bloodGroup: params.bloodGroup.trim(),
    biologicalSex: params.biologicalSex,
    city: params.city.trim().slice(0, 80),
    latitude: params.latitude,
    longitude: params.longitude,
    available: effectiveAvailable,
    eligibilityStatus: status,
    lastDonationDateMillis: Math.max(0, Math.floor(params.lastDonationDateMillis || 0)),
    lastDonationComponent: params.lastDonationComponent || "",
    onboardingCompleted: params.onboardingCompleted,
    notifyEmergency: params.notifyEmergency,
    notifySms: params.notifySms,
    updatedAt: serverTimestamp(),
  };

  if (allowedRole === "HOSPITAL") {
    updatePayload.hospitalStatus = safeHospitalStatus;
    updatePayload.verified = preserveVerified;
    if (params.hospitalAddress !== undefined) updatePayload.hospitalAddress = params.hospitalAddress.trim().slice(0, 200);
    if (params.hospitalLicense !== undefined) updatePayload.hospitalLicense = params.hospitalLicense.trim().slice(0, 80);
  }

  const batch = writeBatch(db);
  batch.update(userRef, updatePayload);

  if (allowedRole === "HOSPITAL" && params.city) {
    batch.set(
      doc(db, "hospitals_public", uid),
      {
        hospitalUid: uid,
        hospitalName: (params.displayName.trim() || "Hospital").slice(0, 140),
        city: params.city.trim().slice(0, 80),
        state: (params.state || "").trim().slice(0, 60),
        address: (params.hospitalAddress ?? existingData.hospitalAddress ?? "").trim().slice(0, 200),
        licenseNumber: (params.hospitalLicense ?? existingData.hospitalLicense ?? "").trim().slice(0, 80),
        latitude: params.latitude,
        longitude: params.longitude,
        verified: preserveVerified,
        acceptingDonations: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } else if (params.bloodGroup && params.city && allowedRole !== "HOSPITAL") {
    const pubRef = doc(db, "donor_public", uid);
    const pubSnap = await getDoc(pubRef);
    const verified = pubSnap.exists() ? Boolean(pubSnap.data().verified) : false;
    batch.set(pubRef, {
      donorUid: uid,
      bloodGroup: params.bloodGroup.trim(),
      city: params.city.trim().slice(0, 80),
      latitude: coarsenCoordinate(params.latitude),
      longitude: coarsenCoordinate(params.longitude),
      available: effectiveAvailable,
      eligibleNow: status === "ELIGIBLE",
      nextEligibleMillis: nextEligibleDateMillis(params.lastDonationDateMillis, params.biologicalSex, lastComp),
      verified,
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  await appendAudit(uid, "PROFILE_UPDATED", "USER", uid, `Updated profile (${allowedRole}, ${params.city})`);
}

/**
 * Stores public request metadata in `blood_requests/{id}` with `requesterPhone: ""`
 * and stores the real phone privately in `blood_requests/{id}/contact/details`.
 */
export async function createBloodRequest(params: {
  requesterName: string;
  requesterPhone: string;
  bloodGroup: string;
  component: BloodComponent;
  units: number;
  hospitalName: string;
  city: string;
  latitude: number;
  longitude: number;
  priority: EmergencyPriority;
  notes: string;
  fraudScore: number;
  fraudFlags: string[];
  matchedDonorCount: number;
  targetHospitalUid?: string;
  targetScope?: RequestTargetScope;
}) {
  const uid = requireUid();
  const reqRef = doc(collection(db, "blood_requests"));
  const contactRef = doc(db, "blood_requests", reqRef.id, "contact", "details");
  const targetScope: RequestTargetScope = params.targetScope || "BOTH";
  const targetHospitalUid = (params.targetHospitalUid || "").trim();

  const batch = writeBatch(db);
  batch.set(reqRef, {
    userId: uid,
    requesterName: (params.requesterName.trim() || "Requester").slice(0, 100),
    requesterPhone: "", // Kept empty publicly — real phone stored in private subcollection
    bloodGroup: params.bloodGroup,
    component: params.component,
    units: Math.min(20, Math.max(1, Math.floor(params.units))),
    hospitalName: params.hospitalName.trim().slice(0, 140),
    city: params.city.trim().slice(0, 100),
    latitude: params.latitude,
    longitude: params.longitude,
    priority: params.priority,
    status: "ACTIVE",
    notes: params.notes.trim().slice(0, 600),
    targetHospitalUid,
    targetScope,
    hospitalFulfillmentStatus: targetHospitalUid ? "PENDING" : "PENDING",
    hospitalNote: "",
    aiUrgencySuggestion: "",
    aiFraudScore: Math.min(100, Math.max(0, Math.floor(params.fraudScore))),
    aiFraudFlags: params.fraudFlags.slice(0, 10),
    matchedDonorCount: Math.max(0, Math.floor(params.matchedDonorCount)),
    acceptedDonorCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(contactRef, {
    requesterPhone: params.requesterPhone.trim().slice(0, 24),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  const scopeDesc =
    targetScope === "HOSPITAL_ONLY"
      ? `sent directly to ${params.hospitalName}.`
      : targetScope === "DONORS_ONLY"
      ? `broadcast to ${params.matchedDonorCount} nearby donor(s).`
      : `sent to ${params.hospitalName} and ${params.matchedDonorCount} nearby donor(s).`;

  await Promise.allSettled([
    setDoc(doc(collection(db, "users", uid, "notifications")), {
      title: `Request live: ${params.bloodGroup} (${params.units}u)`,
      body: `Your alert at ${params.hospitalName}, ${params.city} is ${scopeDesc}`,
      priority: params.priority,
      channel: "IN_APP",
      read: false,
      requestId: reqRef.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    targetHospitalUid && targetHospitalUid !== uid
      ? setDoc(doc(db, "users", targetHospitalUid, "notifications", `req_${reqRef.id}_hospital`), {
          title: `Patient blood request: ${params.bloodGroup} (${params.units}u)`,
          body: `${params.requesterName} requested ${params.units}u ${params.bloodGroup} at your hospital (${params.city}). Check blood storage or alert nearby donors.`,
          priority: params.priority,
          channel: "IN_APP",
          read: false,
          requestId: reqRef.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      : Promise.resolve(),
  ]);
  await appendAudit(uid, "REQUEST_CREATED", "BLOOD_REQUEST", reqRef.id, `${params.bloodGroup} ${params.units}u at ${params.hospitalName}`);
  return reqRef.id;
}

export async function updateRequestStatus(requestId: string, status: RequestStatus) {
  requireUid();
  await updateDoc(doc(db, "blood_requests", requestId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function acceptBloodRequest(req: BloodRequest, donor: UserProfile) {
  const uid = requireUid();
  const guard = checkDonorCanAccept({ ...donor, userId: uid }, req);
  if (!guard.allowed) {
    throw new Error(guard.reason);
  }
  const safePhone = String(donor.phone || "").trim();
  const reqRef = doc(db, "blood_requests", req.id);
  const accRef = doc(db, "blood_requests", req.id, "acceptances", uid);
  const existing = await getDoc(accRef);
  const respRef = doc(db, "users", uid, "donor_responses", req.id);

  const batch = writeBatch(db);
  if (!existing.exists()) {
    batch.set(accRef, {
      donorUid: uid,
      donorName: (donor.displayName || "Volunteer Donor").slice(0, 100),
      donorPhone: safePhone.slice(0, 24),
      bloodGroup: donor.bloodGroup || "",
      city: String(donor.city || "").slice(0, 100),
      status: "ACCEPTED",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(reqRef, {
      acceptedDonorCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(accRef, {
      donorPhone: safePhone.slice(0, 24),
      status: "ACCEPTED",
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(respRef, {
    requestId: req.id,
    hospitalName: String(req.hospitalName || "").slice(0, 140),
    bloodGroup: req.bloodGroup || "",
    component: req.component,
    priority: req.priority,
    response: "ACCEPTED",
    city: String(req.city || "").slice(0, 100),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  // Notify BOTH donor AND requester (hospital/patient) in real time
  const donorName = (donor.displayName || "A volunteer donor").slice(0, 60);
  await Promise.allSettled([
    setDoc(doc(collection(db, "users", uid, "notifications")), {
      title: `You accepted ${req.bloodGroup} at ${req.hospitalName}`,
      body: "Contact number unlocked. Tap Call or open Directions to help the patient.",
      priority: "INFO",
      channel: "IN_APP",
      read: false,
      requestId: req.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    req.userId && req.userId !== uid
      ? setDoc(doc(db, "users", req.userId, "notifications", `req_${req.id}_donor_${uid}`), {
          title: `Donor accepted your ${req.bloodGroup} request!`,
          body: `${donorName} (${donor.bloodGroup || "Donor"}, ${donor.city || req.city}) accepted your request at ${req.hospitalName}. Open Donors to call them.`,
          priority: req.priority,
          channel: "IN_APP",
          read: false,
          requestId: req.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      : Promise.resolve(),
  ]);
}

export async function declineBloodRequest(req: BloodRequest, donorName?: string) {
  const uid = requireUid();
  await setDoc(doc(db, "users", uid, "donor_responses", req.id), {
    requestId: req.id,
    hospitalName: String(req.hospitalName || "").slice(0, 140),
    bloodGroup: req.bloodGroup || "",
    component: req.component,
    priority: req.priority,
    response: "REJECTED",
    city: String(req.city || "").slice(0, 100),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Notify BOTH parties cleanly (non-blocking if requester doc/rules unavailable)
  const label = (donorName || "A nearby donor").slice(0, 60);
  await Promise.allSettled([
    req.userId && req.userId !== uid
      ? setDoc(doc(db, "users", req.userId, "notifications", `req_${req.id}_donor_${uid}`), {
          title: `Donor unavailable for ${req.bloodGroup} request`,
          body: `${label} declined your request at ${req.hospitalName}. Your alert remains live for other nearby donors.`,
          priority: "INFO",
          channel: "IN_APP",
          read: false,
          requestId: req.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      : Promise.resolve(),
  ]);
}

export async function submitFraudReport(targetRequestId: string, reason: string) {
  const uid = requireUid();
  await setDoc(doc(collection(db, "users", uid, "reports")), {
    targetRequestId,
    reason: reason.trim().slice(0, 120),
    details: "",
    status: "OPEN",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function addDonationLog(params: {
  hospitalName: string;
  city: string;
  bloodGroup: string;
  component: BloodComponent;
  units: number;
  donatedAtMillis: number;
  notes: string;
}) {
  const uid = requireUid();
  await setDoc(doc(collection(db, "users", uid, "donations")), {
    hospitalName: params.hospitalName.trim().slice(0, 140),
    city: (params.city || "India").slice(0, 100),
    bloodGroup: params.bloodGroup || "O+",
    component: params.component,
    units: Math.min(5, Math.max(1, params.units)),
    donatedAtMillis: Math.max(0, Math.floor(params.donatedAtMillis)),
    status: "RECORDED",
    notes: params.notes.trim().slice(0, 400),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function addHospitalInventory(params: {
  hospitalName: string;
  city: string;
  latitude: number;
  longitude: number;
  bloodGroup: string;
  component: BloodComponent;
  unitsAvailable: number;
  expiryDateMillis?: number;
  batchCode?: string;
}) {
  const uid = requireUid();
  const payload: Record<string, unknown> = {
    userId: uid,
    hospitalName: params.hospitalName.trim().slice(0, 140),
    city: params.city.slice(0, 100),
    latitude: params.latitude,
    longitude: params.longitude,
    bloodGroup: params.bloodGroup,
    component: params.component,
    unitsAvailable: Math.min(500, Math.max(0, Math.floor(params.unitsAvailable))),
    verified: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (typeof params.expiryDateMillis === "number" && Number.isFinite(params.expiryDateMillis) && params.expiryDateMillis > 0) {
    payload.expiryDateMillis = Math.min(4102444800000, Math.floor(params.expiryDateMillis));
  }
  if (params.batchCode && params.batchCode.trim()) {
    payload.batchCode = params.batchCode.trim().slice(0, 40);
  }
  await setDoc(doc(collection(db, "hospital_inventory")), payload);
}

/**
 * DPDP Act 2023 Right to Erasure: purges the signed-in user's owned documents
 * (respecting immutable completed audit records) and deletes their Auth account.
 */
export async function deleteMyAccountData() {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error("Not signed in.");
  const uid = currentUser.uid;

  // Delete subcollections owned by this user first
  const subcollections = ["donations", "notifications", "donor_responses", "reports"];
  for (const sub of subcollections) {
    try {
      const snap = await getDocs(collection(db, "users", uid, sub));
      await Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref)));
    } catch {
      // continue best-effort cleanup
    }
  }

  // Delete user's own blood requests and their private contact docs
  try {
    const reqs = await getDocs(query(collection(db, "blood_requests"), where("userId", "==", uid), limit(100)));
    await Promise.allSettled(
      reqs.docs.flatMap((d) => [
        deleteDoc(doc(db, "blood_requests", d.id, "contact", "details")),
        deleteDoc(d.ref),
      ])
    );
  } catch {
    // continue
  }

  // Delete uncompleted donation booking requests (completed records stay immutable for hospital audit)
  try {
    const dons = await getDocs(query(collection(db, "donation_requests"), where("donorUid", "==", uid), limit(100)));
    const deletable = dons.docs.filter((d) => ["PENDING", "CANCELLED", "REJECTED"].includes(String(d.data().status || "")));
    await Promise.allSettled(deletable.map((d) => deleteDoc(d.ref)));
  } catch {
    // continue
  }

  // Delete user's own hospital inventory items if any
  try {
    const inv = await getDocs(query(collection(db, "hospital_inventory"), where("userId", "==", uid), limit(100)));
    await Promise.allSettled(inv.docs.map((d) => deleteDoc(d.ref)));
  } catch {
    // continue
  }

  // Delete public projections & primary profile
  await Promise.allSettled([
    deleteDoc(doc(db, "donor_public", uid)),
    deleteDoc(doc(db, "hospitals_public", uid)),
  ]);
  await deleteDoc(doc(db, "users", uid));

  // Delete Firebase Auth user (may require recent login)
  try {
    await deleteUser(currentUser);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || "";
    if (code === "auth/requires-recent-login") {
      await signOut(auth);
      throw new Error("Aapka Firestore data delete ho gaya. Login account hatane ke liye ek baar dubara sign-in karke Delete dabayein.");
    }
    throw err;
  }
}

export async function updateInventoryUnits(itemId: string, newUnits: number) {
  requireUid();
  await updateDoc(doc(db, "hospital_inventory", itemId), {
    unitsAvailable: Math.min(500, Math.max(0, Math.floor(newUnits))),
    updatedAt: serverTimestamp(),
  });
}

export async function markNotificationRead(notificationId: string) {
  const uid = requireUid();
  await updateDoc(doc(db, "users", uid, "notifications", notificationId), {
    read: true,
    updatedAt: serverTimestamp(),
  });
}

// ===== ADMIN ONLY OPERATIONS (strictly verified krishpatil1625@gmail.com) =====

export async function adminUpdateSiteConfig(cfg: AppSiteConfig) {
  const adminUid = requireAdminUid();
  await setDoc(doc(db, "app_config", "global"), {
    announcementEnabled: Boolean(cfg.announcementEnabled),
    announcementText: (cfg.announcementText || "").trim().slice(0, 300),
    autoExpandRadius: Boolean(cfg.autoExpandRadius),
    emergencyPopupAlertsEnabled: Boolean(cfg.emergencyPopupAlertsEnabled),
    maintenanceNoticeEnabled: Boolean(cfg.maintenanceNoticeEnabled),
    allowHospitalRegistration: Boolean(cfg.allowHospitalRegistration),
    allowPublicRegistration: Boolean(cfg.allowPublicRegistration),
    appTitle: (cfg.appTitle || "Rakhtsetu").trim().slice(0, 80),
    tagline: (cfg.tagline || "").trim().slice(0, 140),
    heroHeadline: (cfg.heroHeadline || "").trim().slice(0, 140),
    heroSubtitle: (cfg.heroSubtitle || "").trim().slice(0, 260),
    ctaLabel: (cfg.ctaLabel || "Blood chahiye").trim().slice(0, 60),
    logoUrl: (cfg.logoUrl || "/assets/logo.png").trim().slice(0, 400),
    heroUrl: (cfg.heroUrl || "/assets/hero.jpg").trim().slice(0, 400),
    apkDownloadUrl: (cfg.apkDownloadUrl || "").trim().slice(0, 400),
    footerText: (cfg.footerText || "").trim().slice(0, 160),
    aboutText: (cfg.aboutText || "").trim().slice(0, 600),
    showHero: Boolean(cfg.showHero),
    showHospitalCard: Boolean(cfg.showHospitalCard),
    showSafetyTips: Boolean(cfg.showSafetyTips),
    showAboutSection: Boolean(cfg.showAboutSection),
    navHomeLabel: (cfg.navHomeLabel || "Home").trim().slice(0, 30),
    navMapLabel: (cfg.navMapLabel || "Map").trim().slice(0, 30),
    navHelpLabel: (cfg.navHelpLabel || "Help").trim().slice(0, 30),
    navProfileLabel: (cfg.navProfileLabel || "Profile").trim().slice(0, 30),
    showMapTab: Boolean(cfg.showMapTab),
    showHelpTab: Boolean(cfg.showHelpTab),
    updatedAt: serverTimestamp(),
  });
  await appendAudit(adminUid, "SITE_CONFIG_UPDATED", "APP_CONFIG", "global", "Updated CMS & site controls");
}

export function observeAllRequestsForAdmin(cb: (list: BloodRequest[]) => void, onErr?: ErrCb, maxItems = 200) {
  requireAdminUid();
  return onSnapshot(
    query(collection(db, "blood_requests"), limit(maxItems)),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BloodRequest);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => onErr?.(e)
  );
}

export async function adminUpdateRequestDetails(
  requestId: string,
  updates: { status?: RequestStatus; priority?: EmergencyPriority; adminNote?: string },
  requesterUid?: string
) {
  const adminUid = requireAdminUid();
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.status) payload.status = updates.status;
  if (updates.priority) payload.priority = updates.priority;
  if (updates.adminNote !== undefined) payload.adminNote = updates.adminNote.trim().slice(0, 500);
  await updateDoc(doc(db, "blood_requests", requestId), payload);
  await appendAudit(
    adminUid,
    "ADMIN_REQUEST_WORKFLOW",
    "BLOOD_REQUEST",
    requestId,
    `Updated request: status=${updates.status ?? "same"}, priority=${updates.priority ?? "same"}`
  );
  // Notify the requester when admin approves/fulfills/flags their request
  if (requesterUid && (updates.status || updates.adminNote)) {
    try {
      await setDoc(doc(collection(db, "users", requesterUid, "notifications")), {
        title: `Request update: ${updates.status || "Admin note added"}`,
        body: updates.adminNote?.trim() || `Your blood request status was updated to ${updates.status}.`,
        priority: updates.status === "FLAGGED_CLOSED" ? "ORANGE_URGENT" : "INFO",
        channel: "IN_APP",
        read: false,
        requestId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-blocking
    }
  }
}

export async function adminBulkImportInventory(
  rows: {
    hospitalName: string;
    city: string;
    latitude: number;
    longitude: number;
    bloodGroup: string;
    component: BloodComponent;
    unitsAvailable: number;
    verified: boolean;
  }[]
) {
  const adminUid = requireAdminUid();
  const batch = writeBatch(db);
  rows.slice(0, 200).forEach((r) => {
    const ref = doc(collection(db, "hospital_inventory"));
    batch.set(ref, {
      userId: adminUid,
      hospitalName: r.hospitalName.trim().slice(0, 140),
      city: r.city.trim().slice(0, 100),
      latitude: r.latitude,
      longitude: r.longitude,
      bloodGroup: r.bloodGroup,
      component: r.component,
      unitsAvailable: Math.min(500, Math.max(0, Math.floor(r.unitsAvailable))),
      verified: r.verified,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
  await appendAudit(adminUid, "BULK_INVENTORY_IMPORT", "INVENTORY", "bulk", `Imported ${rows.length} stock rows`);
}

export async function adminBulkDelete(collectionName: "users" | "blood_requests" | "hospital_inventory", ids: string[]) {
  const adminUid = requireAdminUid();
  const batch = writeBatch(db);
  ids.slice(0, 200).forEach((id) => {
    batch.delete(doc(db, collectionName, id));
    if (collectionName === "users") {
      batch.delete(doc(db, "donor_public", id));
    }
  });
  await batch.commit();
  await appendAudit(adminUid, "BULK_DELETE", collectionName.toUpperCase(), "bulk", `Deleted ${ids.length} items`);
}

// ===== Integrations (admin-only) =====

export function observeIntegrations(cb: (cfg: IntegrationSettings) => void, onErr?: ErrCb) {
  requireAdminUid();
  return onSnapshot(
    doc(db, "app_config", "integrations"),
    (snap) => cb(snap.exists() ? ({ ...DEFAULT_INTEGRATIONS, ...snap.data() } as IntegrationSettings) : DEFAULT_INTEGRATIONS),
    (e) => onErr?.(e)
  );
}

export async function adminSaveIntegrations(cfg: IntegrationSettings) {
  const adminUid = requireAdminUid();
  await setDoc(doc(db, "app_config", "integrations"), {
    adminAlertEmail: cfg.adminAlertEmail.trim().slice(0, 160),
    webhookUrl: cfg.webhookUrl.trim().slice(0, 400),
    alertOnNewRequest: Boolean(cfg.alertOnNewRequest),
    alertOnStatusChange: Boolean(cfg.alertOnStatusChange),
    otpVerificationEnabled: Boolean(cfg.otpVerificationEnabled),
    updatedAt: serverTimestamp(),
  });
  await appendAudit(adminUid, "INTEGRATIONS_UPDATED", "APP_CONFIG", "integrations", "Updated alert/webhook settings");
}

// ===== CMS: FAQs, Reviews, Media =====

export function observeFaqs(cb: (list: SiteFaq[]) => void) {
  return onSnapshot(
    collection(db, "site_faqs"),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SiteFaq)),
    () => cb([])
  );
}

export async function adminSaveFaq(data: Omit<SiteFaq, "id" | "updatedAt">, id?: string) {
  const adminUid = requireAdminUid();
  const ref = id ? doc(db, "site_faqs", id) : doc(collection(db, "site_faqs"));
  await setDoc(ref, {
    question: data.question.trim().slice(0, 240),
    answer: data.answer.trim().slice(0, 1200),
    category: (data.category || "General").trim().slice(0, 40),
    published: Boolean(data.published),
    updatedAt: serverTimestamp(),
  });
  await appendAudit(adminUid, id ? "FAQ_UPDATED" : "FAQ_CREATED", "FAQ", ref.id, data.question.slice(0, 80));
}

export async function adminDeleteFaq(id: string) {
  const adminUid = requireAdminUid();
  await deleteDoc(doc(db, "site_faqs", id));
  await appendAudit(adminUid, "FAQ_DELETED", "FAQ", id, "Deleted FAQ");
}

export function observeReviews(cb: (list: SiteReview[]) => void) {
  return onSnapshot(
    collection(db, "site_reviews"),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SiteReview)),
    () => cb([])
  );
}

export async function adminSaveReview(data: Omit<SiteReview, "id" | "createdAt">) {
  const adminUid = requireAdminUid();
  const ref = doc(collection(db, "site_reviews"));
  await setDoc(ref, {
    authorName: data.authorName.trim().slice(0, 80),
    city: data.city.trim().slice(0, 60),
    message: data.message.trim().slice(0, 500),
    rating: Math.min(5, Math.max(1, data.rating)),
    approved: Boolean(data.approved),
    featured: Boolean(data.featured),
    createdAt: serverTimestamp(),
  });
  await appendAudit(adminUid, "REVIEW_CREATED", "REVIEW", ref.id, `Added testimonial from ${data.authorName}`);
}

export async function adminUpdateReview(id: string, updates: Partial<Pick<SiteReview, "approved" | "featured">>) {
  const adminUid = requireAdminUid();
  await updateDoc(doc(db, "site_reviews", id), updates);
  await appendAudit(adminUid, "REVIEW_UPDATED", "REVIEW", id, JSON.stringify(updates));
}

export async function adminDeleteReview(id: string) {
  const adminUid = requireAdminUid();
  await deleteDoc(doc(db, "site_reviews", id));
  await appendAudit(adminUid, "REVIEW_DELETED", "REVIEW", id, "Deleted review");
}

export function observeMedia(cb: (list: SiteMediaItem[]) => void) {
  return onSnapshot(
    collection(db, "site_media"),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SiteMediaItem)),
    () => cb([])
  );
}

export async function adminSaveMedia(data: Omit<SiteMediaItem, "id" | "createdAt">) {
  const adminUid = requireAdminUid();
  const ref = doc(collection(db, "site_media"));
  await setDoc(ref, {
    title: data.title.trim().slice(0, 120),
    caption: data.caption.trim().slice(0, 300),
    imageUrl: data.imageUrl.trim().slice(0, 600),
    published: Boolean(data.published),
    createdAt: serverTimestamp(),
  });
  await appendAudit(adminUid, "MEDIA_CREATED", "MEDIA", ref.id, data.title.slice(0, 80));
}

export async function adminDeleteMedia(id: string) {
  const adminUid = requireAdminUid();
  await deleteDoc(doc(db, "site_media", id));
  await appendAudit(adminUid, "MEDIA_DELETED", "MEDIA", id, "Deleted media post");
}

export async function adminCreateUser(params: {
  displayName: string;
  email: string;
  phone: string;
  role: UserRole;
  bloodGroup: string;
  biologicalSex: BiologicalSex;
  city: string;
  latitude: number;
  longitude: number;
  available: boolean;
  verified: boolean;
}) {
  const adminUid = requireAdminUid();
  const safeRole: UserRole = params.role === "ADMIN" ? "PATIENT" : params.role;
  const safeBg = safeRole === "HOSPITAL" ? "" : params.bloodGroup;
  const safeSex: BiologicalSex = safeRole === "HOSPITAL" ? "UNSET" : params.biologicalSex;
  const safeAvail = safeRole !== "HOSPITAL" && params.available && Boolean(safeBg);
  const status: EligibilityStatus =
    safeRole === "HOSPITAL" ? "UNAVAILABLE" : !safeBg ? "NOT_SET" : safeAvail ? "ELIGIBLE" : "UNAVAILABLE";

  const userRef = doc(collection(db, "users"));
  const newUid = userRef.id;
  const batch = writeBatch(db);
  batch.set(userRef, {
    userId: newUid,
    displayName: params.displayName.trim().slice(0, 100),
    email: params.email.trim().slice(0, 160),
    phone: params.phone.trim().slice(0, 24),
    role: safeRole,
    bloodGroup: safeBg,
    biologicalSex: safeSex,
    city: params.city.trim().slice(0, 100),
    latitude: params.latitude,
    longitude: params.longitude,
    available: safeAvail,
    eligibilityStatus: status,
    lastDonationDateMillis: 0,
    lastDonationComponent: "",
    onboardingCompleted: true,
    fcmToken: "",
    verified: params.verified,
    suspended: false,
    notifyEmergency: true,
    notifyEmail: false,
    notifySms: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (safeRole !== "HOSPITAL" && safeBg && params.city) {
    batch.set(doc(db, "donor_public", newUid), {
      donorUid: newUid,
      bloodGroup: safeBg,
      city: params.city.trim().slice(0, 100),
      latitude: coarsenCoordinate(params.latitude),
      longitude: coarsenCoordinate(params.longitude),
      available: safeAvail,
      eligibleNow: status === "ELIGIBLE",
      nextEligibleMillis: 0,
      verified: params.verified,
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  await appendAudit(adminUid, "ADMIN_USER_CREATED", "USER", newUid, `Added ${safeRole}: ${params.displayName}`);
  return newUid;
}

export async function adminUpdateUserProfile(
  targetUid: string,
  params: {
    displayName: string;
    email: string;
    phone: string;
    role: UserRole;
    bloodGroup: string;
    biologicalSex: BiologicalSex;
    city: string;
    latitude: number;
    longitude: number;
    available: boolean;
    verified: boolean;
    hospitalAddress?: string;
    hospitalLicense?: string;
  }
) {
  const adminUid = requireAdminUid();
  const safeRole: UserRole = params.role === "ADMIN" ? "PATIENT" : params.role;
  const safeBg = safeRole === "HOSPITAL" ? "" : params.bloodGroup;
  const safeSex: BiologicalSex = safeRole === "HOSPITAL" ? "UNSET" : params.biologicalSex;
  const safeAvail = safeRole !== "HOSPITAL" && params.available && Boolean(safeBg);
  const status: EligibilityStatus =
    safeRole === "HOSPITAL" ? "UNAVAILABLE" : !safeBg ? "NOT_SET" : safeAvail ? "ELIGIBLE" : "UNAVAILABLE";

  const userPayload: Record<string, unknown> = {
    displayName: params.displayName.trim().slice(0, 100),
    email: params.email.trim().slice(0, 160),
    phone: params.phone.trim().slice(0, 24),
    role: safeRole,
    bloodGroup: safeBg,
    biologicalSex: safeSex,
    city: params.city.trim().slice(0, 100),
    latitude: params.latitude,
    longitude: params.longitude,
    available: safeAvail,
    eligibilityStatus: status,
    verified: params.verified,
    updatedAt: serverTimestamp(),
  };

  if (safeRole === "HOSPITAL") {
    if (params.hospitalAddress !== undefined) userPayload.hospitalAddress = params.hospitalAddress.trim().slice(0, 200);
    if (params.hospitalLicense !== undefined) userPayload.hospitalLicense = params.hospitalLicense.trim().slice(0, 80);
    userPayload.hospitalStatus = params.verified ? "APPROVED" : "PENDING";
  }

  const batch = writeBatch(db);
  batch.update(doc(db, "users", targetUid), userPayload);

  if (safeRole === "HOSPITAL" && params.city) {
    const hospRef = doc(db, "hospitals_public", targetUid);
    const existingHosp = await getDoc(hospRef);
    const prevState = existingHosp.exists() ? String(existingHosp.data().state || "") : "";
    const prevAddr = existingHosp.exists() ? String(existingHosp.data().address || "") : "";
    const prevLic = existingHosp.exists() ? String(existingHosp.data().licenseNumber || "") : "";
    batch.set(
      hospRef,
      {
        hospitalUid: targetUid,
        hospitalName: (params.displayName.trim() || "Hospital").slice(0, 140),
        city: params.city.trim().slice(0, 80),
        state: prevState,
        address: (params.hospitalAddress !== undefined ? params.hospitalAddress.trim() : prevAddr).slice(0, 200),
        licenseNumber: (params.hospitalLicense !== undefined ? params.hospitalLicense.trim() : prevLic).slice(0, 80),
        latitude: params.latitude,
        longitude: params.longitude,
        verified: params.verified,
        acceptingDonations: params.verified,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } else if (safeRole !== "HOSPITAL" && safeBg && params.city) {
    batch.set(
      doc(db, "donor_public", targetUid),
      {
        donorUid: targetUid,
        bloodGroup: safeBg,
        city: params.city.trim().slice(0, 100),
        latitude: coarsenCoordinate(params.latitude),
        longitude: coarsenCoordinate(params.longitude),
        available: safeAvail,
        eligibleNow: status === "ELIGIBLE",
        nextEligibleMillis: 0,
        verified: params.verified,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();
  await appendAudit(adminUid, "ADMIN_USER_EDITED", "USER", targetUid, `Edited ${params.displayName}`);
}

export async function adminUpdateUserAccess(targetUid: string, role: UserRole, verified: boolean, suspended: boolean) {
  const adminUid = requireAdminUid();
  const safeRole: UserRole = role === "ADMIN" ? "PATIENT" : role;
  await updateDoc(doc(db, "users", targetUid), {
    role: safeRole,
    verified,
    suspended,
    updatedAt: serverTimestamp(),
  });
  const pubRef = doc(db, "donor_public", targetUid);
  const pubSnap = await getDoc(pubRef);
  if (pubSnap.exists()) {
    await updateDoc(pubRef, { verified, updatedAt: serverTimestamp() });
  }
  await appendAudit(adminUid, "ADMIN_USER_UPDATED", "USER", targetUid, `role=${safeRole}, verified=${verified}, suspended=${suspended}`);
}

export async function adminDeleteUser(targetUid: string) {
  const adminUid = requireAdminUid();
  const batch = writeBatch(db);
  batch.delete(doc(db, "users", targetUid));
  batch.delete(doc(db, "donor_public", targetUid));
  batch.delete(doc(db, "hospitals_public", targetUid));
  await batch.commit();
  await appendAudit(adminUid, "ADMIN_USER_DELETED", "USER", targetUid, "Deleted user record");
}

export async function adminUpdateRequestPriority(requestId: string, priority: EmergencyPriority) {
  const adminUid = requireAdminUid();
  await updateDoc(doc(db, "blood_requests", requestId), { priority, updatedAt: serverTimestamp() });
  await appendAudit(adminUid, "ADMIN_PRIORITY_CHANGED", "BLOOD_REQUEST", requestId, `Set ${priority}`);
}

export async function adminUpdateRequestStatus(requestId: string, status: RequestStatus) {
  const adminUid = requireAdminUid();
  await updateDoc(doc(db, "blood_requests", requestId), { status, updatedAt: serverTimestamp() });
  await appendAudit(adminUid, "ADMIN_REQUEST_STATUS", "BLOOD_REQUEST", requestId, `Set ${status}`);
}

export async function adminDeleteRequest(requestId: string) {
  const adminUid = requireAdminUid();
  // Clean up subcollections first so no orphan private contact or acceptance records remain
  try {
    await deleteDoc(doc(db, "blood_requests", requestId, "contact", "details"));
  } catch (e) {
    reportError("adminDeleteRequest:contact", e);
  }
  try {
    const accSnap = await getDocs(collection(db, "blood_requests", requestId, "acceptances"));
    await Promise.allSettled(accSnap.docs.map((d) => deleteDoc(d.ref)));
  } catch (e) {
    reportError("adminDeleteRequest:acceptances", e);
  }
  await deleteDoc(doc(db, "blood_requests", requestId));
  await appendAudit(adminUid, "ADMIN_REQUEST_DELETED", "BLOOD_REQUEST", requestId, "Deleted request + subcollections");
}

export async function adminVerifyInventory(itemId: string, verified: boolean) {
  const adminUid = requireAdminUid();
  await updateDoc(doc(db, "hospital_inventory", itemId), { verified, updatedAt: serverTimestamp() });
  await appendAudit(adminUid, "ADMIN_INVENTORY_VERIFIED", "INVENTORY", itemId, `verified=${verified}`);
}

export async function adminDeleteInventory(itemId: string) {
  const adminUid = requireAdminUid();
  await deleteDoc(doc(db, "hospital_inventory", itemId));
  await appendAudit(adminUid, "ADMIN_INVENTORY_DELETED", "INVENTORY", itemId, "Deleted inventory item");
}

export async function adminUpdateReportStatus(reportPath: string, status: "REVIEWED" | "DISMISSED") {
  const adminUid = requireAdminUid();
  await updateDoc(doc(db, reportPath), { status, updatedAt: serverTimestamp() });
  await appendAudit(adminUid, "ADMIN_REPORT_UPDATED", "FRAUD_REPORT", reportPath, `Set ${status}`);
}


// ===== PUBLIC HOSPITALS DIRECTORY (verified registered hospitals) =====

export function observePublicHospitals(cb: (list: HospitalPublicProfile[]) => void, onErr?: ErrCb, maxItems = 200) {
  return onSnapshot(
    query(collection(db, "hospitals_public"), limit(maxItems)),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as HospitalPublicProfile);
      list.sort((a, b) => (a.hospitalName || "").localeCompare(b.hospitalName || ""));
      cb(list);
    },
    (e) => {
      // Gracefully fallback if rules not yet published
      onErr?.(e);
      cb([]);
    }
  );
}

// ===== ADMIN: HOSPITAL VERIFICATION APPROVAL / REJECTION =====

export async function adminReviewHospitalVerification(
  hospitalUid: string,
  status: HospitalVerificationStatus,
  adminNote: string
) {
  const adminUid = requireAdminUid();
  const isApproved = status === "APPROVED";
  const note = adminNote.trim().slice(0, 400);

  const userRef = doc(db, "users", hospitalUid);
  const hospPubRef = doc(db, "hospitals_public", hospitalUid);
  const [userSnap, hospPubSnap] = await Promise.all([getDoc(userRef), getDoc(hospPubRef)]);
  const uData = userSnap.exists() ? userSnap.data() : {};
  const existingState = hospPubSnap.exists() ? String(hospPubSnap.data().state || "") : "";

  const batch = writeBatch(db);
  batch.update(userRef, {
    hospitalStatus: status,
    verified: isApproved,
    hospitalAdminNote: note,
    updatedAt: serverTimestamp(),
  });

  batch.set(
    hospPubRef,
    {
      hospitalUid,
      hospitalName: String(uData.displayName || "Hospital").slice(0, 140),
      city: String(uData.city || "").slice(0, 80),
      state: existingState,
      address: String(uData.hospitalAddress || "").slice(0, 200),
      licenseNumber: String(uData.hospitalLicense || "").slice(0, 80),
      latitude: Number(uData.latitude || 0),
      longitude: Number(uData.longitude || 0),
      verified: isApproved,
      acceptingDonations: isApproved,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  await batch.commit();

  // Notify hospital in real time
  await Promise.allSettled([
    setDoc(doc(collection(db, "users", hospitalUid, "notifications")), {
      title: isApproved ? "Hospital Verified & Approved!" : "Hospital Verification Update",
      body: isApproved
        ? note || "Admin has verified your hospital. Full blood storage, patient request & donor management access is now unlocked!"
        : note || "Your hospital verification request needs changes before approval. Please review and resubmit.",
      priority: isApproved ? "INFO" : "ORANGE_URGENT",
      channel: "IN_APP",
      read: false,
      requestId: hospitalUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  ]);

  await appendAudit(
    adminUid,
    isApproved ? "HOSPITAL_VERIFIED" : "HOSPITAL_REJECTED",
    "HOSPITAL",
    hospitalUid,
    `${uData.displayName || hospitalUid}: ${status}${note ? ` — ${note}` : ""}`
  );
}

// ===== HOSPITAL RESPONSE TO INCOMING PATIENT REQUEST =====

export async function hospitalRespondToPatientRequest(
  req: BloodRequest,
  hospital: UserProfile,
  response: HospitalFulfillmentStatus,
  hospitalNote: string,
  myInventory: HospitalInventoryItem[] = []
) {
  const uid = requireUid();
  const hPhone = (hospital.phone || "").trim();
  const hPhoneValid = hPhone.replace(/\D/g, "").length >= 10;
  let note = hospitalNote.trim().slice(0, 340);
  if (response === "ACCEPTED" && hPhoneValid && !note.includes(hPhone)) {
    note = `${note ? `${note} ` : ""}Blood bank phone: ${hPhone}`.slice(0, 400);
  }
  const nextScope: RequestTargetScope = response === "UNAVAILABLE" ? "BOTH" : req.targetScope || "BOTH";

  const batch = writeBatch(db);
  batch.update(doc(db, "blood_requests", req.id), {
    hospitalFulfillmentStatus: response,
    hospitalNote: note,
    targetScope: nextScope,
    updatedAt: serverTimestamp(),
  });

  // Deduct units atomically from hospital's matching non-expired stock when accepting an in-stock request
  let deductedUnits = 0;
  if (response === "ACCEPTED" && myInventory.length > 0) {
    const now = Date.now();
    const match = myInventory.find(
      (inv) =>
        inv.userId === uid &&
        inv.bloodGroup === req.bloodGroup &&
        inv.component === req.component &&
        inv.unitsAvailable >= req.units &&
        !(typeof inv.expiryDateMillis === "number" && inv.expiryDateMillis > 0 && inv.expiryDateMillis < now)
    );
    if (match) {
      deductedUnits = Math.max(1, req.units || 1);
      batch.update(doc(db, "hospital_inventory", match.id), {
        unitsAvailable: increment(-deductedUnits),
        updatedAt: serverTimestamp(),
      });
    }
  }
  await batch.commit();

  // Notify BOTH patient AND hospital in real time
  const hName = (hospital.displayName || req.hospitalName || "Hospital").slice(0, 80);
  await Promise.allSettled([
    req.userId && req.userId !== uid
      ? setDoc(doc(db, "users", req.userId, "notifications", `req_${req.id}_hresp_${uid}`), {
          title:
            response === "ACCEPTED"
              ? `${hName} confirmed ${req.bloodGroup} blood!`
              : `${hName}: Stock unavailable — nearby donors alerted`,
          body:
            note ||
            (response === "ACCEPTED"
              ? `Hospital has accepted your ${req.bloodGroup} (${req.units}u) request. Contact the blood bank counter.`
              : `Hospital does not have ${req.bloodGroup} in storage right now. Your alert is now broadcast to nearby registered donors!`),
          priority: response === "ACCEPTED" ? "INFO" : "RED_CRITICAL",
          channel: "IN_APP",
          read: false,
          requestId: req.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      : Promise.resolve(),
    setDoc(doc(collection(db, "users", uid, "notifications")), {
      title:
        response === "ACCEPTED"
          ? `You confirmed ${req.bloodGroup} request`
          : `Request forwarded to nearby donors`,
      body:
        response === "ACCEPTED"
          ? `Patient ${req.requesterName} notified.${deductedUnits > 0 ? ` Deducted -${deductedUnits}u from your storage.` : ""}`
          : `Marked unavailable for ${req.bloodGroup} (${req.units}u). Nearby compatible donors can now respond.`,
      priority: "INFO",
      channel: "IN_APP",
      read: false,
      requestId: req.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  ]);
  return { deductedUnits };
}

// ===== VOLUNTARY BLOOD DONATION REQUESTS (Donor → Hospital → Blood Storage) =====

export async function createDonationRequest(params: {
  donorName: string;
  donorPhone: string;
  bloodGroup: string;
  component: BloodComponent;
  units: number;
  preferredDate: string;
  preferredSlot: string;
  age: number;
  weightKg: number;
  healthConfirmed: boolean;
  notes: string;
  targetHospitalUid: string;
  hospitalName: string;
  hospitalCity: string;
  latitude: number;
  longitude: number;
}) {
  const uid = requireUid();
  const ref = doc(collection(db, "donation_requests"));
  await setDoc(ref, {
    donorUid: uid,
    donorName: (params.donorName.trim() || "Volunteer Donor").slice(0, 100),
    donorPhone: params.donorPhone.trim().slice(0, 24),
    bloodGroup: params.bloodGroup,
    component: params.component,
    units: Math.min(2, Math.max(1, Math.floor(params.units || 1))),
    preferredDate: params.preferredDate,
    preferredSlot: params.preferredSlot,
    age: Math.min(70, Math.max(18, Math.floor(params.age))),
    weightKg: Math.min(200, Math.max(45, Math.floor(params.weightKg))),
    healthConfirmed: Boolean(params.healthConfirmed),
    notes: params.notes.trim().slice(0, 400),
    targetHospitalUid: (params.targetHospitalUid || "").trim(),
    hospitalName: params.hospitalName.trim().slice(0, 140),
    hospitalCity: params.hospitalCity.trim().slice(0, 100),
    latitude: params.latitude,
    longitude: params.longitude,
    status: "PENDING" as DonationRequestStatus,
    hospitalNote: "",
    storageUpdated: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Notify BOTH donor AND target registered hospital
  await Promise.allSettled([
    setDoc(doc(collection(db, "users", uid, "notifications")), {
      title: `Donation request sent to ${params.hospitalName}`,
      body: `Slot: ${params.preferredDate} (${params.preferredSlot}). You will be notified when the hospital accepts.`,
      priority: "INFO",
      channel: "IN_APP",
      read: false,
      requestId: ref.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    params.targetHospitalUid && params.targetHospitalUid !== uid
      ? setDoc(doc(db, "users", params.targetHospitalUid, "notifications", `don_${ref.id}_hospital`), {
          title: `New donor want to donate ${params.bloodGroup}!`,
          body: `${params.donorName} (${params.bloodGroup}) requested a slot on ${params.preferredDate} (${params.preferredSlot}). Accept to add to your schedule.`,
          priority: "ORANGE_URGENT",
          channel: "IN_APP",
          read: false,
          requestId: ref.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      : Promise.resolve(),
  ]);

  await appendAudit(uid, "DONATION_REQUEST_CREATED", "DONATION_REQUEST", ref.id, `${params.bloodGroup} at ${params.hospitalName}`);
  return ref.id;
}

export function observeMyDonationRequests(uid: string, cb: (list: DonationRequest[]) => void, onErr?: ErrCb, maxItems = 50) {
  const q = query(collection(db, "donation_requests"), where("donorUid", "==", uid), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DonationRequest);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => {
      onErr?.(e);
      cb([]);
    }
  );
}

export function observeHospitalDonationRequests(hospitalUid: string, cb: (list: DonationRequest[]) => void, onErr?: ErrCb, maxItems = 100) {
  const q = query(collection(db, "donation_requests"), where("targetHospitalUid", "==", hospitalUid), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DonationRequest);
      items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(items);
    },
    (e) => {
      onErr?.(e);
      cb([]);
    }
  );
}

export async function cancelDonationRequest(id: string) {
  requireUid();
  await updateDoc(doc(db, "donation_requests", id), {
    status: "CANCELLED",
    updatedAt: serverTimestamp(),
  });
}

export async function hospitalRespondToDonation(
  dr: DonationRequest,
  status: "ACCEPTED" | "REJECTED",
  hospitalNote: string
) {
  const uid = requireUid();
  const note =
    hospitalNote.trim().slice(0, 400) ||
    (status === "ACCEPTED"
      ? `Haan, aap ${dr.preferredDate} (${dr.preferredSlot}) ko aa kar blood donate kar sakte ho.`
      : "Sorry, abhi slot available nahi hai.");

  await updateDoc(doc(db, "donation_requests", dr.id), {
    status,
    hospitalNote: note,
    updatedAt: serverTimestamp(),
  });

  // Notify BOTH donor AND hospital
  await Promise.allSettled([
    dr.donorUid && dr.donorUid !== uid
      ? setDoc(doc(db, "users", dr.donorUid, "notifications", `don_${dr.id}_${status}`), {
          title:
            status === "ACCEPTED"
              ? `${dr.hospitalName} accepted your donation!`
              : `Donation request declined by ${dr.hospitalName}`,
          body: note,
          priority: status === "ACCEPTED" ? "INFO" : "ORANGE_URGENT",
          channel: "IN_APP",
          read: false,
          requestId: dr.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      : Promise.resolve(),
    setDoc(doc(collection(db, "users", uid, "notifications")), {
      title: status === "ACCEPTED" ? `Donor slot accepted: ${dr.donorName}` : `Donation request declined`,
      body: `${dr.bloodGroup} donor notified (${dr.preferredDate} · ${dr.preferredSlot}).`,
      priority: "INFO",
      channel: "IN_APP",
      read: false,
      requestId: dr.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  ]);
}

/**
 * Marks a donation request COMPLETED and automatically adds the collected unit(s)
 * to the hospital's Blood Storage (`hospital_inventory`), preventing double-counting.
 */
export async function hospitalCompleteDonationAndStore(
  dr: DonationRequest,
  hospital: UserProfile,
  existingInventory: HospitalInventoryItem[]
) {
  const uid = requireUid();
  if (dr.storageUpdated) {
    throw new Error("This donation has already been added to blood storage.");
  }

  const batch = writeBatch(db);
  batch.update(doc(db, "donation_requests", dr.id), {
    status: "COMPLETED",
    storageUpdated: true,
    hospitalNote: dr.hospitalNote || "Donation completed & added to hospital blood storage. Thank you!",
    updatedAt: serverTimestamp(),
  });

  const matchingInv = existingInventory.find(
    (inv) => inv.userId === uid && inv.bloodGroup === dr.bloodGroup && inv.component === dr.component
  );
  if (matchingInv) {
    batch.update(doc(db, "hospital_inventory", matchingInv.id), {
      unitsAvailable: increment(Math.max(1, dr.units || 1)),
      updatedAt: serverTimestamp(),
    });
  } else {
    const newInvRef = doc(collection(db, "hospital_inventory"));
    batch.set(newInvRef, {
      userId: uid,
      hospitalName: (hospital.displayName || dr.hospitalName).slice(0, 140),
      city: (hospital.city || dr.hospitalCity).slice(0, 100),
      latitude: hospital.latitude || dr.latitude,
      longitude: hospital.longitude || dr.longitude,
      bloodGroup: dr.bloodGroup,
      component: dr.component,
      unitsAvailable: Math.max(1, dr.units || 1),
      verified: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();

  // Notify BOTH donor AND hospital
  await Promise.allSettled([
    dr.donorUid && dr.donorUid !== uid
      ? setDoc(doc(db, "users", dr.donorUid, "notifications", `don_${dr.id}_COMPLETED`), {
          title: `Thank you! ${dr.bloodGroup} stored at ${dr.hospitalName}`,
          body: `Your donation of ${dr.units} unit(s) ${dr.bloodGroup} is completed and added to ${dr.hospitalName}'s live blood storage. You just helped save a life!`,
          priority: "INFO",
          channel: "IN_APP",
          read: false,
          requestId: dr.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      : Promise.resolve(),
    setDoc(doc(collection(db, "users", uid, "notifications")), {
      title: `Storage updated: +${dr.units}u ${dr.bloodGroup}`,
      body: `Collected from ${dr.donorName} and added automatically to your blood storage.`,
      priority: "INFO",
      channel: "IN_APP",
      read: false,
      requestId: dr.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  ]);
}


// ===== BLOOD CAMPS / DONATION DRIVES =====

export function observeBloodCamps(cb: (list: BloodCamp[]) => void, maxItems = 50) {
  return onSnapshot(
    query(collection(db, "blood_camps"), limit(maxItems)),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BloodCamp);
      items.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
      cb(items);
    },
    () => cb([])
  );
}

export async function createBloodCamp(params: {
  title: string;
  organizer: string;
  city: string;
  venue: string;
  date: string;
  timeRange: string;
  targetUnits: number;
  contactPhone: string;
  published?: boolean;
}) {
  const uid = requireUid();
  const ref = doc(collection(db, "blood_camps"));
  await setDoc(ref, {
    createdBy: uid,
    title: params.title.trim().slice(0, 120),
    organizer: params.organizer.trim().slice(0, 100),
    city: params.city.trim().slice(0, 80),
    venue: params.venue.trim().slice(0, 180),
    date: params.date.trim().slice(0, 30),
    timeRange: params.timeRange.trim().slice(0, 60),
    targetUnits: Math.min(2000, Math.max(5, Math.floor(params.targetUnits || 50))),
    contactPhone: params.contactPhone.trim().slice(0, 24),
    rsvpCount: 0,
    rsvpUids: [],
    published: params.published !== false,
    createdAt: serverTimestamp(),
  });
  await appendAudit(uid, "BLOOD_CAMP_CREATED", "BLOOD_CAMP", ref.id, `${params.title} in ${params.city}`);
  return ref.id;
}

export async function toggleCampRsvp(campId: string, currentlyJoined: boolean) {
  const uid = requireUid();
  await updateDoc(doc(db, "blood_camps", campId), {
    rsvpCount: increment(currentlyJoined ? -1 : 1),
    rsvpUids: currentlyJoined ? arrayRemove(uid) : arrayUnion(uid),
  });
}

export async function deleteBloodCamp(campId: string) {
  const uid = requireUid();
  await deleteDoc(doc(db, "blood_camps", campId));
  await appendAudit(uid, "BLOOD_CAMP_DELETED", "BLOOD_CAMP", campId, "Deleted blood camp");
}
