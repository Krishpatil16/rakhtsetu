import { Timestamp } from "firebase/firestore";

export type UserRole = "PATIENT" | "DONOR" | "HOSPITAL" | "ADMIN";
export type BiologicalSex = "MALE" | "FEMALE" | "OTHER" | "UNSET";
export type BloodGroup = "O-" | "O+" | "A-" | "A+" | "B-" | "B+" | "AB-" | "AB+";
export type BloodComponent = "WHOLE_BLOOD" | "PACKED_RBC" | "PLATELETS" | "FRESH_FROZEN_PLASMA";
export type EmergencyPriority = "RED_CRITICAL" | "ORANGE_URGENT" | "YELLOW_NORMAL";
export type RequestStatus = "ACTIVE" | "FULFILLED" | "CANCELLED" | "FLAGGED_CLOSED";
export type EligibilityStatus = "NOT_SET" | "ELIGIBLE" | "WAITING_PERIOD" | "UNDER_REVIEW" | "UNAVAILABLE";

export const BLOOD_GROUPS: BloodGroup[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];

export const COMPONENT_OPTIONS: { value: BloodComponent; label: string; short: string }[] = [
  { value: "WHOLE_BLOOD", label: "Whole Blood", short: "Whole Blood" },
  { value: "PACKED_RBC", label: "Packed Red Cells (PRBC)", short: "PRBC" },
  { value: "PLATELETS", label: "Platelets (SDP/RDP)", short: "Platelets" },
  { value: "FRESH_FROZEN_PLASMA", label: "Fresh Frozen Plasma (FFP)", short: "FFP" },
];

export const PRIORITY_OPTIONS: { value: EmergencyPriority; label: string; subtitle: string; badgeClass: string }[] = [
  { value: "RED_CRITICAL", label: "Critical", subtitle: "Needed immediately (within 2 hours)", badgeClass: "badge-critical" },
  { value: "ORANGE_URGENT", label: "Urgent", subtitle: "Needed today (within 12 hours)", badgeClass: "badge-urgent" },
  { value: "YELLOW_NORMAL", label: "Normal", subtitle: "Scheduled transfusion (24+ hours)", badgeClass: "badge-normal" },
];

export const ROLE_LABELS: Record<UserRole, string> = {
  PATIENT: "Patient",
  DONOR: "Donor",
  HOSPITAL: "Hospital",
  ADMIN: "Admin",
};

export function componentShort(c: string): string {
  return COMPONENT_OPTIONS.find((x) => x.value === c)?.short ?? "Whole Blood";
}

export function priorityInfo(p: string) {
  return PRIORITY_OPTIONS.find((x) => x.value === p) ?? PRIORITY_OPTIONS[1];
}

export type HospitalVerificationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type RequestTargetScope = "BOTH" | "HOSPITAL_ONLY" | "DONORS_ONLY";
export type HospitalFulfillmentStatus = "PENDING" | "ACCEPTED" | "UNAVAILABLE";
export type DonationRequestStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "COMPLETED" | "CANCELLED";

export interface HospitalEntry {
  id: string;
  hospitalUid?: string;
  name: string;
  city: string;
  state: string;
  address: string;
  latitude: number;
  longitude: number;
  type: "GOVERNMENT" | "PRIVATE" | "TRUST" | "BLOOD_BANK" | "REGISTERED";
  hasBloodBank: boolean;
  verified?: boolean;
  source: "REGISTERED" | "DIRECTORY" | "OSM";
}

export interface HospitalPublicProfile {
  id: string;
  hospitalUid: string;
  hospitalName: string;
  city: string;
  state: string;
  address: string;
  licenseNumber: string;
  latitude: number;
  longitude: number;
  verified: boolean;
  acceptingDonations: boolean;
  updatedAt?: Timestamp | null;
}

export interface DonationRequest {
  id: string;
  donorUid: string;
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
  status: DonationRequestStatus;
  hospitalNote: string;
  storageUpdated: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserProfile {
  id: string;
  userId: string;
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
  eligibilityStatus: EligibilityStatus;
  lastDonationDateMillis: number;
  lastDonationComponent: string;
  onboardingCompleted: boolean;
  fcmToken: string;
  verified: boolean;
  suspended: boolean;
  hospitalStatus?: HospitalVerificationStatus;
  hospitalAddress?: string;
  hospitalLicense?: string;
  hospitalAdminNote?: string;
  notifyEmergency: boolean;
  notifyEmail: boolean;
  notifySms: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function getHospitalAccessStatus(profile: UserProfile | null): HospitalVerificationStatus {
  if (!profile) return "PENDING";
  if (profile.hospitalStatus === "APPROVED" || profile.verified) return "APPROVED";
  if (profile.hospitalStatus === "REJECTED") return "REJECTED";
  return "PENDING";
}

/**
 * Only treat a hospital as "pending verification" AFTER it has actually completed
 * & submitted the onboarding form (name, phone, city, address, license).
 */
export function isPendingHospitalVerification(profile: UserProfile | null | undefined): boolean {
  return Boolean(
    profile &&
      profile.role === "HOSPITAL" &&
      profile.onboardingCompleted === true &&
      getHospitalAccessStatus(profile) === "PENDING"
  );
}

export interface DonorPublicProfile {
  id: string;
  donorUid: string;
  bloodGroup: string;
  city: string;
  latitude: number;
  longitude: number;
  available: boolean;
  eligibleNow: boolean;
  nextEligibleMillis: number;
  verified: boolean;
  updatedAt?: Timestamp | null;
}

export interface BloodRequest {
  id: string;
  userId: string;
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
  status: RequestStatus;
  notes: string;
  adminNote?: string;
  targetHospitalUid?: string;
  targetScope?: RequestTargetScope;
  hospitalFulfillmentStatus?: HospitalFulfillmentStatus;
  hospitalNote?: string;
  aiUrgencySuggestion?: string;
  aiFraudScore?: number;
  aiFraudFlags?: string[];
  matchedDonorCount: number;
  acceptedDonorCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RequestAcceptance {
  id: string;
  donorUid: string;
  donorName: string;
  donorPhone: string;
  bloodGroup: string;
  city: string;
  status: "ACCEPTED" | "WITHDRAWN";
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DonationRecord {
  id: string;
  hospitalName: string;
  city: string;
  bloodGroup: string;
  component: BloodComponent;
  units: number;
  donatedAtMillis: number;
  status: string;
  notes: string;
  createdAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  priority: string;
  channel: string;
  read: boolean;
  requestId: string;
  createdAt?: Timestamp | null;
}

export interface DonorResponse {
  id: string;
  requestId: string;
  hospitalName: string;
  bloodGroup: string;
  component: BloodComponent;
  priority: EmergencyPriority;
  response: "ACCEPTED" | "REJECTED";
  city: string;
  createdAt?: Timestamp | null;
}

export interface HospitalInventoryItem {
  id: string;
  userId: string;
  hospitalName: string;
  city: string;
  latitude: number;
  longitude: number;
  bloodGroup: string;
  component: BloodComponent;
  unitsAvailable: number;
  verified: boolean;
  expiryDateMillis?: number;
  batchCode?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppSiteConfig {
  // Operational toggles
  announcementEnabled: boolean;
  announcementText: string;
  autoExpandRadius: boolean;
  emergencyPopupAlertsEnabled: boolean;
  maintenanceNoticeEnabled: boolean;
  allowHospitalRegistration: boolean;
  allowPublicRegistration: boolean;
  // No-Code CMS branding & content
  appTitle: string;
  tagline: string;
  heroHeadline: string;
  heroSubtitle: string;
  ctaLabel: string;
  logoUrl: string;
  heroUrl: string;
  apkDownloadUrl?: string;
  footerText: string;
  aboutText: string;
  showHero: boolean;
  showHospitalCard: boolean;
  showSafetyTips: boolean;
  showAboutSection: boolean;
  // Navbar customization
  navHomeLabel: string;
  navMapLabel: string;
  navHelpLabel: string;
  navProfileLabel: string;
  showMapTab: boolean;
  showHelpTab: boolean;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_SITE_CONFIG: AppSiteConfig = {
  announcementEnabled: false,
  announcementText: "",
  autoExpandRadius: true,
  emergencyPopupAlertsEnabled: true,
  maintenanceNoticeEnabled: false,
  allowHospitalRegistration: true,
  allowPublicRegistration: true,
  appTitle: "Rakhtsetu",
  tagline: "Ek Connection, Kisi Ki Nayi Zindagi.",
  heroHeadline: "Har ek bond se bachti hai zindagi",
  heroSubtitle: "Connecting real blood donors, patients, and hospitals across India when every second matters.",
  ctaLabel: "Blood chahiye",
  logoUrl: "/assets/logo.png",
  heroUrl: "/assets/hero.jpg",
  apkDownloadUrl: "",
  footerText: "Rakhtsetu India · v2.0",
  aboutText: "Rakhtsetu connects voluntary blood donors directly with patients and licensed hospital blood banks across India.",
  showHero: true,
  showHospitalCard: true,
  showSafetyTips: true,
  showAboutSection: false,
  navHomeLabel: "Home",
  navMapLabel: "Map",
  navHelpLabel: "Help",
  navProfileLabel: "Profile",
  showMapTab: true,
  showHelpTab: true,
};

export interface IntegrationSettings {
  adminAlertEmail: string;
  webhookUrl: string;
  alertOnNewRequest: boolean;
  alertOnStatusChange: boolean;
  otpVerificationEnabled: boolean;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_INTEGRATIONS: IntegrationSettings = {
  adminAlertEmail: "krishpatil1625@gmail.com",
  webhookUrl: "",
  alertOnNewRequest: true,
  alertOnStatusChange: true,
  otpVerificationEnabled: false,
};

export interface SiteFaq {
  id: string;
  question: string;
  answer: string;
  category: string;
  published: boolean;
  updatedAt?: Timestamp | null;
}

export interface SiteReview {
  id: string;
  authorName: string;
  city: string;
  message: string;
  rating: number;
  approved: boolean;
  featured: boolean;
  createdAt?: Timestamp | null;
}

export interface SiteMediaItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  published: boolean;
  createdAt?: Timestamp | null;
}

export interface FraudReport {
  id: string;
  path: string;
  reporterUid: string;
  targetRequestId: string;
  reason: string;
  details: string;
  status: "OPEN" | "REVIEWED" | "DISMISSED";
  createdAt?: Timestamp | null;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: Timestamp | null;
}

export interface IndiaCity {
  name: string;
  state: string;
  latitude: number;
  longitude: number;
}

export interface BloodCamp {
  id: string;
  createdBy: string;
  title: string;
  organizer: string;
  city: string;
  venue: string;
  date: string;
  timeRange: string;
  targetUnits: number;
  contactPhone: string;
  rsvpCount: number;
  rsvpUids?: string[];
  published: boolean;
  createdAt?: Timestamp | null;
}
