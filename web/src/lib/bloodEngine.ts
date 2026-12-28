import { BiologicalSex, BloodComponent, BloodGroup, BLOOD_GROUPS } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
const EARTH_RADIUS_KM = 6371;

export function minimumWaitingDays(
  sex: BiologicalSex,
  lastComponent: BloodComponent | null,
  nextComponent: BloodComponent = "WHOLE_BLOOD"
): number {
  const last = lastComponent ?? "WHOLE_BLOOD";
  const wbGap = sex === "MALE" ? 90 : 120;
  if (last === "WHOLE_BLOOD" || last === "PACKED_RBC") {
    return nextComponent === "WHOLE_BLOOD" || nextComponent === "PACKED_RBC" ? wbGap : 28;
  }
  return nextComponent === "WHOLE_BLOOD" || nextComponent === "PACKED_RBC" ? 28 : 2;
}

export function nextEligibleDateMillis(
  lastDonationDateMillis: number,
  sex: BiologicalSex,
  lastComponent: BloodComponent | null,
  nextComponent: BloodComponent = "WHOLE_BLOOD"
): number {
  if (!lastDonationDateMillis || lastDonationDateMillis <= 0) return 0;
  return lastDonationDateMillis + minimumWaitingDays(sex, lastComponent, nextComponent) * DAY_MS;
}

export function isEligibleByDate(
  lastDonationDateMillis: number,
  sex: BiologicalSex,
  lastComponent: BloodComponent | null,
  nextComponent: BloodComponent = "WHOLE_BLOOD",
  nowMillis = Date.now()
): boolean {
  if (!lastDonationDateMillis || lastDonationDateMillis <= 0) return true;
  return nowMillis >= nextEligibleDateMillis(lastDonationDateMillis, sex, lastComponent, nextComponent);
}

export function daysRemainingToDonate(
  lastDonationDateMillis: number,
  sex: BiologicalSex,
  lastComponent: BloodComponent | null,
  nextComponent: BloodComponent = "WHOLE_BLOOD",
  nowMillis = Date.now()
): number {
  if (!lastDonationDateMillis || lastDonationDateMillis <= 0) return 0;
  const next = nextEligibleDateMillis(lastDonationDateMillis, sex, lastComponent, nextComponent);
  if (nowMillis >= next) return 0;
  return Math.ceil((next - nowMillis) / DAY_MS);
}

export function compatibleDonorGroups(recipient: BloodGroup, component: BloodComponent): BloodGroup[] {
  if (component === "WHOLE_BLOOD") {
    const map: Record<BloodGroup, BloodGroup[]> = {
      "O-": ["O-"],
      "O+": ["O-", "O+"],
      "A-": ["A-"],
      "A+": ["A-", "A+"],
      "B-": ["B-"],
      "B+": ["B-", "B+"],
      "AB-": ["AB-"],
      "AB+": ["AB-", "AB+"],
    };
    return map[recipient];
  }
  if (component === "PACKED_RBC") {
    const map: Record<BloodGroup, BloodGroup[]> = {
      "O-": ["O-"],
      "O+": ["O-", "O+"],
      "A-": ["O-", "A-"],
      "A+": ["O-", "O+", "A-", "A+"],
      "B-": ["O-", "B-"],
      "B+": ["O-", "O+", "B-", "B+"],
      "AB-": ["O-", "A-", "B-", "AB-"],
      "AB+": [...BLOOD_GROUPS],
    };
    return map[recipient];
  }
  if (component === "FRESH_FROZEN_PLASMA") {
    if (recipient === "AB+" || recipient === "AB-") return ["AB+", "AB-"];
    if (recipient === "A+" || recipient === "A-") return ["A+", "A-", "AB+", "AB-"];
    if (recipient === "B+" || recipient === "B-") return ["B+", "B-", "AB+", "AB-"];
    return [...BLOOD_GROUPS];
  }
  // NOTE: Platelet compatibility below is an approximate ABO/Rh preference guide.
  // Clinical practice prioritizes ABO-identical platelets and considers AB plasma;
  // final cross-matching must always be performed by a licensed blood bank.
  const map: Record<BloodGroup, BloodGroup[]> = {
    "O-": ["O-"],
    "O+": ["O+", "O-"],
    "A-": ["A-", "AB-"],
    "A+": ["A+", "A-", "AB+", "AB-"],
    "B-": ["B-", "AB-"],
    "B+": ["B+", "B-", "AB+", "AB-"],
    "AB-": ["AB-"],
    "AB+": ["AB+", "AB-"],
  };
  return map[recipient];
}

export function checkDonorCanAccept(
  donor: {
    userId?: string;
    role?: string;
    bloodGroup?: string;
    biologicalSex?: BiologicalSex;
    lastDonationDateMillis?: number;
    lastDonationComponent?: string;
    phone?: string;
  },
  req: { userId: string; bloodGroup: string; component: BloodComponent },
  nowMillis = Date.now()
): { allowed: boolean; reason: string; code: "OK" | "SELF" | "HOSPITAL" | "COOLDOWN" | "INCOMPATIBLE" | "NO_PHONE" } {
  if (donor.userId && req.userId === donor.userId) {
    return { allowed: false, reason: "You cannot accept your own request.", code: "SELF" };
  }
  if (donor.role === "HOSPITAL") {
    return { allowed: false, reason: "Use the hospital response controls instead.", code: "HOSPITAL" };
  }
  const lastComp = donor.lastDonationComponent ? (donor.lastDonationComponent as BloodComponent) : null;
  const daysLeft = daysRemainingToDonate(
    donor.lastDonationDateMillis || 0,
    donor.biologicalSex || "OTHER",
    lastComp,
    req.component,
    nowMillis
  );
  if (daysLeft > 0) {
    return {
      allowed: false,
      reason: `NBTC recovery period: ${daysLeft} day(s) remaining before your next safe donation. You can still share this request!`,
      code: "COOLDOWN",
    };
  }
  const donorBg = (donor.bloodGroup || "").trim() as BloodGroup;
  const reqBg = (req.bloodGroup || "").trim() as BloodGroup;
  if (donorBg && reqBg && BLOOD_GROUPS.includes(donorBg) && BLOOD_GROUPS.includes(reqBg)) {
    const compat = compatibleDonorGroups(reqBg, req.component);
    if (!compat.includes(donorBg)) {
      return {
        allowed: false,
        reason: `Your group (${donorBg}) is not compatible for ${reqBg} (${req.component.replace(/_/g, " ")}). Please share on WhatsApp instead!`,
        code: "INCOMPATIBLE",
      };
    }
  }
  if ((donor.phone || "").replace(/\D/g, "").length < 10) {
    return {
      allowed: false,
      reason: "Add a 10-digit phone number in Profile first so the requester can call you.",
      code: "NO_PHONE",
    };
  }
  return { allowed: true, reason: "", code: "OK" };
}

export function extractIndianPhone(text?: string | null): string {
  if (!text) return "";
  const m = text.match(/(?:\+?91[\s-]?)?([6-9]\d{9}|0\d{2,4}[\s-]?\d{6,8})/);
  return m ? m[0].replace(/[\s-]/g, "") : "";
}

export function coarsenCoordinate(coord: number): number {
  return Math.round(coord * 66.6) / 66.6;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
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
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function computeFraudSignals(units: number, notes: string, recentSameGroup: number): { score: number; flags: string[] } {
  let score = 5;
  const flags: string[] = [];
  if (units >= 8) {
    score += 25;
    flags.push(`High unit count (${units} units) — confirm with hospital blood bank`);
  }
  if (recentSameGroup >= 3) {
    score += 30;
    flags.push(`Multiple active requests for same blood group (${recentSameGroup})`);
  }
  const lower = notes.toLowerCase();
  if (["cash", "money", "urgent pay", "transfer", "upi", "fee"].some((k) => lower.includes(k))) {
    score += 40;
    flags.push("Contains payment-related terms — blood donation is voluntary only");
  }
  return { score: Math.min(100, score), flags };
}

export function relativeTime(ts?: { toDate?: () => Date } | null): string {
  const millis = ts?.toDate?.()?.getTime();
  if (!millis) return "abhi";
  const diff = Math.max(0, Date.now() - millis);
  const min = Math.floor(diff / 60000);
  const hr = Math.floor(diff / 3600000);
  const days = Math.floor(diff / DAY_MS);
  if (min < 1) return "abhi";
  if (min < 60) return `${min} min pehle`;
  if (hr < 24) return `${hr} hr pehle`;
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function formatShortDate(millis: number): string {
  if (!millis || millis <= 0) return "Never donated";
  return new Date(millis).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
