import assert from "node:assert/strict";
import test from "node:test";
import {
  checkDonorCanAccept,
  compatibleDonorGroups,
  computeFraudSignals,
  daysRemainingToDonate,
  extractIndianPhone,
  haversineKm,
  isEligibleByDate,
  minimumWaitingDays,
  nextEligibleDateMillis,
} from "./bloodEngine.ts";
import { getNearbyHospitals } from "../data/hospitals.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

test("NBTC waiting intervals by sex and component", () => {
  assert.equal(minimumWaitingDays("MALE", "WHOLE_BLOOD", "WHOLE_BLOOD"), 90);
  assert.equal(minimumWaitingDays("FEMALE", "WHOLE_BLOOD", "WHOLE_BLOOD"), 120);
  assert.equal(minimumWaitingDays("OTHER", "WHOLE_BLOOD", "WHOLE_BLOOD"), 120);
  assert.equal(minimumWaitingDays("MALE", "WHOLE_BLOOD", "PLATELETS"), 28);
  assert.equal(minimumWaitingDays("MALE", "PLATELETS", "WHOLE_BLOOD"), 28);
  assert.equal(minimumWaitingDays("FEMALE", "PLATELETS", "PLATELETS"), 2);
});

test("donor eligibility and cooldown countdown", () => {
  const now = Date.UTC(2026, 11, 27);
  assert.equal(isEligibleByDate(0, "MALE", null, "WHOLE_BLOOD", now), true);
  assert.equal(daysRemainingToDonate(0, "MALE", null, "WHOLE_BLOOD", now), 0);

  const fortyDaysAgo = now - 40 * DAY_MS;
  assert.equal(isEligibleByDate(fortyDaysAgo, "MALE", "WHOLE_BLOOD", "WHOLE_BLOOD", now), false);
  assert.equal(daysRemainingToDonate(fortyDaysAgo, "MALE", "WHOLE_BLOOD", "WHOLE_BLOOD", now), 50);
  assert.equal(daysRemainingToDonate(fortyDaysAgo, "FEMALE", "WHOLE_BLOOD", "WHOLE_BLOOD", now), 80);

  const hundredDaysAgo = now - 100 * DAY_MS;
  assert.equal(isEligibleByDate(hundredDaysAgo, "MALE", "WHOLE_BLOOD", "WHOLE_BLOOD", now), true);
  assert.equal(isEligibleByDate(hundredDaysAgo, "FEMALE", "WHOLE_BLOOD", "WHOLE_BLOOD", now), false);
  assert.equal(nextEligibleDateMillis(hundredDaysAgo, "MALE", "WHOLE_BLOOD"), hundredDaysAgo + 90 * DAY_MS);
});

test("blood compatibility rules (Whole Blood, PRBC, FFP, Platelets)", () => {
  // Whole Blood requires identical ABO (Rh- can donate to Rh+ of same ABO)
  assert.deepEqual(compatibleDonorGroups("A+", "WHOLE_BLOOD"), ["A-", "A+"]);
  assert.deepEqual(compatibleDonorGroups("O-", "WHOLE_BLOOD"), ["O-"]);
  assert.equal(compatibleDonorGroups("A+", "WHOLE_BLOOD").includes("O-"), false);

  // PRBC: O- is universal red cell donor, AB+ receives all
  assert.equal(compatibleDonorGroups("AB+", "PACKED_RBC").length, 8);
  assert.deepEqual(compatibleDonorGroups("O-", "PACKED_RBC"), ["O-"]);
  assert.equal(compatibleDonorGroups("A+", "PACKED_RBC").includes("O-"), true);

  // FFP: AB is universal plasma donor
  assert.deepEqual(compatibleDonorGroups("AB+", "FRESH_FROZEN_PLASMA"), ["AB+", "AB-"]);
  assert.equal(compatibleDonorGroups("O-", "FRESH_FROZEN_PLASMA").length, 8);

  // Platelets approximate guide includes self + compatible AB
  assert.equal(compatibleDonorGroups("A+", "PLATELETS").includes("A+"), true);
  assert.equal(compatibleDonorGroups("A+", "PLATELETS").includes("AB+"), true);
});

test("haversineKm handles equator/prime meridian and invalid coords safely", () => {
  // Same point at equator/prime meridian MUST be 0 (not Infinity!)
  assert.equal(haversineKm(0, 0, 0, 0), 0);
  // Real Indian city pair: Bhilai to Raipur (~29-31 km)
  const dist = haversineKm(21.1938, 81.3509, 21.2514, 81.6296);
  assert.ok(dist > 25 && dist < 35, `Expected ~29.6 km, got ${dist}`);
  // Invalid inputs return Infinity
  assert.equal(haversineKm(NaN, 81.3, 21.2, 81.6), Infinity);
  assert.equal(haversineKm(95, 81.3, 21.2, 81.6), Infinity);
  assert.equal(haversineKm(21.2, 185, 21.2, 81.6), Infinity);
});

test("fraud heuristic scoring", () => {
  const normal = computeFraudSignals(1, "ICU bed 4", 0);
  assert.equal(normal.score, 5);
  assert.equal(normal.flags.length, 0);

  const risky = computeFraudSignals(10, "Send urgent pay via UPI fee", 4);
  assert.equal(risky.score, 100);
  assert.equal(risky.flags.length, 3);
});

test("getNearbyHospitals never puts distant verified hospital above local hospitals", () => {
  const bhilaiLat = 21.2288;
  const bhilaiLon = 81.3499;
  const registered = [
    {
      id: "reg-agartala",
      hospitalUid: "agartala-uid",
      name: "Distant Verified Hospital",
      city: "Agartala",
      state: "Tripura",
      address: "Agartala",
      latitude: 23.8315,
      longitude: 91.2868,
      type: "REGISTERED" as const,
      hasBloodBank: true,
      verified: true,
      source: "REGISTERED" as const,
    },
    {
      id: "reg-self",
      hospitalUid: "self-uid",
      name: "Bhilai Local Verified Hospital",
      city: "Bhilai",
      state: "Chhattisgarh",
      address: "Junwani, Bhilai",
      latitude: 21.229,
      longitude: 81.35,
      type: "REGISTERED" as const,
      hasBloodBank: true,
      verified: true,
      source: "REGISTERED" as const,
    },
  ];

  // Nearby mode excludes 1060 km Agartala hospital completely
  const localOnly = getNearbyHospitals({ city: "Bhilai", lat: bhilaiLat, lon: bhilaiLon, registered });
  assert.equal(localOnly.some((h) => h.hospitalUid === "agartala-uid"), false);
  assert.equal(localOnly[0].hospitalUid, "self-uid");

  // All-India mode still ranks local Bhilai hospitals ahead of Agartala
  const allIndia = getNearbyHospitals({
    city: "Bhilai",
    lat: bhilaiLat,
    lon: bhilaiLon,
    registered,
    includeAllIndia: true,
  });
  const agartalaIdx = allIndia.findIndex((h) => h.hospitalUid === "agartala-uid");
  const mittalIdx = allIndia.findIndex((h) => h.name.includes("Mittal Hospital"));
  assert.ok(mittalIdx !== -1 && agartalaIdx !== -1 && mittalIdx < agartalaIdx);

  // excludeHospitalUid hides own hospital from partner transfer dropdown
  const partnersOnly = getNearbyHospitals({
    city: "Bhilai",
    lat: bhilaiLat,
    lon: bhilaiLon,
    registered,
    excludeHospitalUid: "self-uid",
  });
  assert.equal(partnersOnly.some((h) => h.hospitalUid === "self-uid"), false);
});

test("checkDonorCanAccept enforces self, cooldown, compatibility, and phone guards", () => {
  const now = Date.UTC(2026, 11, 29);
  const baseDonor = {
    userId: "donor-1",
    role: "DONOR",
    bloodGroup: "O-",
    biologicalSex: "MALE" as const,
    lastDonationDateMillis: 0,
    lastDonationComponent: "",
    phone: "9876543210",
  };
  assert.equal(checkDonorCanAccept(baseDonor, { userId: "pat-1", bloodGroup: "A+", component: "PACKED_RBC" }, now).allowed, true);
  assert.equal(checkDonorCanAccept(baseDonor, { userId: "donor-1", bloodGroup: "O-", component: "WHOLE_BLOOD" }, now).code, "SELF");
  assert.equal(
    checkDonorCanAccept({ ...baseDonor, role: "HOSPITAL" }, { userId: "pat-1", bloodGroup: "O-", component: "WHOLE_BLOOD" }, now).code,
    "HOSPITAL"
  );
  assert.equal(
    checkDonorCanAccept({ ...baseDonor, lastDonationDateMillis: now - 15 * DAY_MS, lastDonationComponent: "WHOLE_BLOOD" }, { userId: "pat-1", bloodGroup: "O-", component: "WHOLE_BLOOD" }, now).code,
    "COOLDOWN"
  );
  assert.equal(
    checkDonorCanAccept({ ...baseDonor, bloodGroup: "B+" }, { userId: "pat-1", bloodGroup: "O-", component: "WHOLE_BLOOD" }, now).code,
    "INCOMPATIBLE"
  );
  assert.equal(
    checkDonorCanAccept({ ...baseDonor, phone: "123" }, { userId: "pat-1", bloodGroup: "O-", component: "WHOLE_BLOOD" }, now).code,
    "NO_PHONE"
  );
});

test("extractIndianPhone finds valid mobile/landline in hospital notes", () => {
  assert.equal(extractIndianPhone("Available at counter. Blood bank phone: 9876543210"), "9876543210");
  assert.equal(extractIndianPhone("Call +91 9826012345 urgently"), "+919826012345");
  assert.equal(extractIndianPhone("No phone mentioned here"), "");
});
