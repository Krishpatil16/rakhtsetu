const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";
const ADMIN_UID = "admin_krish";
const ADMIN_EMAIL = "krishpatil1625@gmail.com";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validUserProfile(uid, overrides = {}) {
  const now = new Date(Date.now() - 2000);
  return {
    userId: uid,
    displayName: "Aarav Sharma",
    email: "aarav@example.com",
    phone: "9876543210",
    role: "PATIENT",
    bloodGroup: "O-",
    biologicalSex: "MALE",
    city: "Mumbai",
    latitude: 19.076,
    longitude: 72.8777,
    available: true,
    eligibilityStatus: "ELIGIBLE",
    lastDonationDateMillis: 0,
    lastDonationComponent: "",
    onboardingCompleted: true,
    fcmToken: "",
    verified: false,
    suspended: false,
    notifyEmergency: true,
    notifyEmail: false,
    notifySms: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function validDonorPublic(uid, overrides = {}) {
  const now = new Date(Date.now() - 2000);
  return {
    donorUid: uid,
    bloodGroup: "O-",
    city: "Mumbai",
    latitude: 19.08,
    longitude: 72.88,
    available: true,
    eligibleNow: true,
    nextEligibleMillis: 0,
    verified: false,
    updatedAt: now,
    ...overrides,
  };
}

function validBloodRequest(uid, overrides = {}) {
  const now = new Date(Date.now() - 2000);
  return {
    userId: uid,
    requesterName: "Aarav Sharma",
    requesterPhone: "9876543210",
    bloodGroup: "O-",
    component: "PACKED_RBC",
    units: 2,
    hospitalName: "KEM Hospital Blood Bank",
    city: "Mumbai",
    latitude: 19.0024,
    longitude: 72.8422,
    priority: "RED_CRITICAL",
    status: "ACTIVE",
    notes: "Urgent surgical need",
    aiUrgencySuggestion: "Critical: Trauma support",
    aiFraudScore: 8,
    aiFraudFlags: [],
    matchedDonorCount: 3,
    acceptedDonorCount: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated users cannot read or write any collection", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(db.collection("users").doc(ALICE_UID).get());
  await assertFails(db.collection("blood_requests").where("status", "==", "ACTIVE").get());
  await assertFails(
    db.collection("blood_requests").doc("req_1").set(validBloodRequest(ALICE_UID))
  );
  await assertFails(db.collection("hospital_inventory").where("verified", "==", true).get());
});

test("Only verified krishpatil1625@gmail.com has admin access and can add users", async () => {
  const adminDb = testEnv
    .authenticatedContext(ADMIN_UID, { email: ADMIN_EMAIL, email_verified: true })
    .firestore();
  const unverifiedAdminDb = testEnv
    .authenticatedContext("fake_admin_1", { email: ADMIN_EMAIL, email_verified: false })
    .firestore();
  const otherUserDb = testEnv
    .authenticatedContext(ALICE_UID, { email: "other@example.com", email_verified: true })
    .firestore();

  // Seed /admins/{uid} doc directly to verify it no longer grants admin privileges
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("admins").doc(ALICE_UID).set({ enabled: true });
  });

  // Unverified email and non-admin user (even with /admins doc) are denied admin actions
  await assertFails(
    unverifiedAdminDb.collection("users").doc("added_1").set(validUserProfile("added_1"))
  );
  await assertFails(
    otherUserDb.collection("users").doc("added_1").set(validUserProfile("added_1"))
  );
  await assertFails(otherUserDb.collection("users").get());

  // Verified krishpatil1625@gmail.com CAN add a user and donor_public entry
  await assertSucceeds(
    adminDb.collection("users").doc("added_1").set(
      validUserProfile("added_1", { role: "DONOR", verified: true })
    )
  );
  await assertSucceeds(
    adminDb.collection("donor_public").doc("added_1").set(
      validDonorPublic("added_1", { verified: true })
    )
  );

  // Admin cannot escalate a created user to ADMIN
  await assertFails(
    adminDb.collection("users").doc("bad_admin").set(
      validUserProfile("bad_admin", { role: "ADMIN" })
    )
  );

  // Admin can list users and update site config
  await assertSucceeds(adminDb.collection("users").get());
  await assertSucceeds(
    adminDb.collection("app_config").doc("global").set({
      announcementEnabled: true,
      announcementText: "Blood drive active",
      autoExpandRadius: true,
      emergencyPopupAlertsEnabled: true,
      maintenanceNoticeEnabled: false,
      allowHospitalRegistration: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("User profile isolation, role escalation prevention, and valid partial update", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set(validUserProfile(ALICE_UID))
  );
  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set(validUserProfile(BOB_UID, { role: "ADMIN" }))
  );
  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set(validUserProfile(BOB_UID, { verified: true }))
  );
  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      role: "DONOR",
      bloodGroup: "O+",
      available: false,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      verified: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("Blood requests create, mutual acceptance batch increment, and admin moderation", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const adminDb = testEnv
    .authenticatedContext(ADMIN_UID, { email: ADMIN_EMAIL, email_verified: true })
    .firestore();
  const now = new Date(Date.now() - 1500);

  await assertSucceeds(
    aliceDb.collection("blood_requests").doc("req_1").set(validBloodRequest(ALICE_UID))
  );
  await assertSucceeds(
    bobDb.collection("blood_requests").where("status", "==", "ACTIVE").get()
  );

  // Batch acceptance creates acceptance doc + increments acceptedDonorCount by +1
  const batch = bobDb.batch();
  batch.set(
    bobDb.collection("blood_requests").doc("req_1").collection("acceptances").doc(BOB_UID),
    {
      donorUid: BOB_UID,
      donorName: "Bob Donor",
      donorPhone: "9876500000",
      bloodGroup: "O-",
      city: "Mumbai",
      status: "ACCEPTED",
      createdAt: now,
      updatedAt: now,
    }
  );
  batch.update(bobDb.collection("blood_requests").doc("req_1"), {
    acceptedDonorCount: 1,
    updatedAt: new Date(Date.now() - 1000),
  });
  await assertSucceeds(batch.commit());

  // Admin can flag and close request
  await assertSucceeds(
    adminDb.collection("blood_requests").doc("req_1").update({
      status: "FLAGGED_CLOSED",
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("Private contact/details only readable by actively ACCEPTED donor (not WITHDRAWN)", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 1500);

  await assertSucceeds(
    aliceDb.collection("blood_requests").doc("req_priv").set(validBloodRequest(ALICE_UID, { requesterPhone: "" }))
  );
  await assertSucceeds(
    aliceDb.collection("blood_requests").doc("req_priv").collection("contact").doc("details").set({
      requesterPhone: "9876543210",
      updatedAt: now,
    })
  );
  // Before accepting -> denied
  await assertFails(
    bobDb.collection("blood_requests").doc("req_priv").collection("contact").doc("details").get()
  );
  // Accept -> allowed
  await assertSucceeds(
    bobDb.collection("blood_requests").doc("req_priv").collection("acceptances").doc(BOB_UID).set({
      donorUid: BOB_UID,
      donorName: "Bob",
      donorPhone: "9876500000",
      bloodGroup: "O-",
      city: "Mumbai",
      status: "ACCEPTED",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    bobDb.collection("blood_requests").doc("req_priv").collection("contact").doc("details").get()
  );
  // Withdraw -> denied
  await assertSucceeds(
    bobDb.collection("blood_requests").doc("req_priv").collection("acceptances").doc(BOB_UID).update({
      status: "WITHDRAWN",
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    bobDb.collection("blood_requests").doc("req_priv").collection("contact").doc("details").get()
  );
});

test("Hospital inventory supports optional expiryDateMillis/batchCode and safe decrement to 0", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const now = new Date(Date.now() - 1500);
  const exp = Date.now() + 5 * 24 * 60 * 60 * 1000;

  await assertSucceeds(
    aliceDb.collection("hospital_inventory").doc("inv_1").set({
      userId: ALICE_UID,
      hospitalName: "Test Blood Bank",
      city: "Bhilai",
      latitude: 21.2,
      longitude: 81.35,
      bloodGroup: "O+",
      component: "PLATELETS",
      unitsAvailable: 3,
      verified: false,
      expiryDateMillis: exp,
      batchCode: "PLT-2026-01",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.collection("hospital_inventory").doc("inv_1").update({
      unitsAvailable: 0,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    aliceDb.collection("hospital_inventory").doc("inv_1").update({
      unitsAvailable: -1,
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("DPDP self-delete on donation_requests allowed for PENDING, denied for COMPLETED", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const adminDb = testEnv
    .authenticatedContext(ADMIN_UID, { email: ADMIN_EMAIL, email_verified: true })
    .firestore();
  const now = new Date(Date.now() - 1500);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("donation_requests").doc("don_pending").set({
      donorUid: ALICE_UID,
      donorName: "Alice",
      donorPhone: "9876543210",
      bloodGroup: "O+",
      component: "WHOLE_BLOOD",
      units: 1,
      preferredDate: "2026-12-30",
      preferredSlot: "Morning",
      age: 24,
      weightKg: 60,
      healthConfirmed: true,
      notes: "",
      targetHospitalUid: "",
      hospitalName: "Mittal Hospital",
      hospitalCity: "Bhilai",
      latitude: 21.22,
      longitude: 81.35,
      status: "PENDING",
      hospitalNote: "",
      storageUpdated: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("donation_requests").doc("don_done").set({
      donorUid: ALICE_UID,
      donorName: "Alice",
      donorPhone: "9876543210",
      bloodGroup: "O+",
      component: "WHOLE_BLOOD",
      units: 1,
      preferredDate: "2026-12-20",
      preferredSlot: "Morning",
      age: 24,
      weightKg: 60,
      healthConfirmed: true,
      notes: "",
      targetHospitalUid: "",
      hospitalName: "Mittal Hospital",
      hospitalCity: "Bhilai",
      latitude: 21.22,
      longitude: 81.35,
      status: "COMPLETED",
      hospitalNote: "",
      storageUpdated: true,
      createdAt: now,
      updatedAt: now,
    });
  });

  await assertSucceeds(aliceDb.collection("donation_requests").doc("don_pending").delete());
  await assertFails(aliceDb.collection("donation_requests").doc("don_done").delete());
  await assertSucceeds(adminDb.collection("donation_requests").doc("don_done").delete());
});
