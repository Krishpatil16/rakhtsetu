import assert from "node:assert/strict";
import test from "node:test";
import {
  compatibleDonorGroups,
  computeFraudSignals,
  daysRemainingToDonate,
  haversineKm,
  isEligibleByDate,
  minimumWaitingDays,
  nextEligibleDateMillis,
} from "./bloodEngine.ts";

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
