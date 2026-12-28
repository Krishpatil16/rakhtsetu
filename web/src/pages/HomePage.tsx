import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Droplet,
  Flag,
  HeartHandshake,
  MapPin,
  MessageSquare,
  Minus,
  Navigation,
  Phone,
  Plus,
  Share2,
  Shield,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  AppSiteConfig,
  BLOOD_GROUPS,
  BloodCamp,
  BloodComponent,
  BloodRequest,
  COMPONENT_OPTIONS,
  componentShort,
  DonationRequest,
  HospitalFulfillmentStatus,
  HospitalInventoryItem,
  priorityInfo,
  RequestAcceptance,
  RequestStatus,
  UserProfile,
  UserRole,
} from "../lib/types";
import { checkDonorCanAccept, daysRemainingToDonate, extractIndianPhone, formatShortDate, haversineKm, relativeTime } from "../lib/bloodEngine";
import { LanguageSwitcher, useLang } from "../lib/i18n";
import { getRequestContactPhone } from "../lib/repository";
import { BloodDrop } from "../components/BloodDrop";
import { CityPickerModal } from "../components/CityPickerModal";
import { EmergencyShareModal } from "../components/EmergencyShareModal";
import { ThemeMode, ThemeToggle } from "../components/ThemeToggle";
import { listContainerVariants, listItemVariants, ModalShell } from "../components/Motion";

const COMPONENT_SHELF_DAYS: Record<BloodComponent, number> = {
  WHOLE_BLOOD: 35,
  PACKED_RBC: 42,
  PLATELETS: 5,
  FRESH_FROZEN_PLASMA: 365,
};

function defaultExpiryDateStr(comp: BloodComponent): string {
  return new Date(Date.now() + COMPONENT_SHELF_DAYS[comp] * 86400000).toISOString().split("T")[0];
}

interface Props {
  role: UserRole;
  profile: UserProfile;
  currentUid: string;
  isAdminAuthorized: boolean;
  siteConfig: AppSiteConfig;
  theme: ThemeMode;
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onEnablePushPermission: () => void;
  activeRequests: BloodRequest[];
  myRequests: BloodRequest[];
  allInventory?: HospitalInventoryItem[];
  myInventory: HospitalInventoryItem[];
  bloodCamps: BloodCamp[];
  myDonationRequests: DonationRequest[];
  incomingDonations: DonationRequest[];
  acceptedIds: Set<string>;
  declinedIds: Set<string>;
  onOpenAdminDashboard: () => void;
  onOpenCreateRequest: () => void;
  onOpenDonateBlood: () => void;
  onOpenMap?: () => void;
  onCreateCamp: (data: {
    title: string;
    organizer: string;
    city: string;
    venue: string;
    date: string;
    timeRange: string;
    targetUnits: number;
    contactPhone: string;
  }) => Promise<void>;
  onDeleteCamp?: (campId: string) => Promise<void>;
  onToggleCampRsvp: (campId: string, joined: boolean) => Promise<void>;
  onAcceptRequest: (req: BloodRequest) => Promise<void>;
  onDeclineRequest: (req: BloodRequest) => Promise<void>;
  onHospitalRespondRequest: (req: BloodRequest, response: HospitalFulfillmentStatus, note: string) => Promise<void>;
  onHospitalRespondDonation: (dr: DonationRequest, status: "ACCEPTED" | "REJECTED", note: string) => Promise<void>;
  onHospitalCompleteDonation: (dr: DonationRequest) => Promise<void>;
  onCancelDonationRequest: (id: string) => Promise<void>;
  onUpdateRequestStatus: (id: string, status: RequestStatus) => Promise<void>;
  onReportRequest: (id: string, reason: string) => Promise<void>;
  onViewDonors: (reqId: string) => void;
  donorsModalReqId: string | null;
  donorsList: RequestAcceptance[];
  onCloseDonorsModal: () => void;
  onAddInventory: (data: {
    hospitalName: string;
    city: string;
    latitude: number;
    longitude: number;
    bloodGroup: string;
    component: BloodComponent;
    unitsAvailable: number;
    expiryDateMillis?: number;
    batchCode?: string;
  }) => Promise<void>;
  onAdjustInventory: (id: string, current: number, delta: number) => Promise<void>;
  onShortageAlert: (inv: HospitalInventoryItem) => Promise<void>;
  onToast?: (msg: string) => void;
}

export const HomePage: React.FC<Props> = (props) => {
  const {
    role,
    profile,
    isAdminAuthorized,
    siteConfig,
    activeRequests,
    myRequests,
    myInventory,
    myDonationRequests,
    incomingDonations,
    acceptedIds,
    declinedIds,
  } = props;
  const { t } = useLang();
  const [reportId, setReportId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [shareReq, setShareReq] = useState<BloodRequest | null>(null);
  const [distanceFilter, setDistanceFilter] = useState<"nearby" | "city" | "all">(() =>
    profile.latitude && profile.longitude ? "nearby" : profile.city ? "city" : "all"
  );
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "expiring">("all");
  const [showAddStock, setShowAddStock] = useState(false);
  const [showAddCamp, setShowAddCamp] = useState(false);
  const [donationNotes, setDonationNotes] = useState<Record<string, string>>({});

  const daysLeft = daysRemainingToDonate(
    profile.lastDonationDateMillis,
    profile.biologicalSex,
    profile.lastDonationDateMillis > 0 ? ((profile.lastDonationComponent || "WHOLE_BLOOD") as BloodComponent) : null
  );

  const subtitle =
    role === "HOSPITAL"
      ? `${profile.displayName || "Hospital"} · Verified Blood Bank`
      : !profile.bloodGroup
      ? "Complete profile to receive alerts"
      : daysLeft > 0
      ? `${profile.bloodGroup} donor, wait ${daysLeft} days`
      : profile.available
      ? `${profile.bloodGroup} donor, available`
      : `${profile.bloodGroup} donor, paused`;

  const myActive = myRequests.filter((r) => r.status === "ACTIVE");

  // Patient/donor feed excludes hospital-only direct requests
  const allFeed = activeRequests
    .filter((r) => r.userId !== props.currentUid && !declinedIds.has(r.id) && r.targetScope !== "HOSPITAL_ONLY")
    .sort((a, b) => {
      const rank = (p: string) => (p === "RED_CRITICAL" ? 0 : p === "ORANGE_URGENT" ? 1 : 2);
      const d = rank(a.priority) - rank(b.priority);
      if (d !== 0) return d;
      const da = haversineKm(profile.latitude, profile.longitude, a.latitude, a.longitude);
      const db = haversineKm(profile.latitude, profile.longitude, b.latitude, b.longitude);
      return da - db;
    });

  const userCityNorm = (profile.city || "").trim().toLowerCase();
  const nearbyCount = allFeed.filter((r) => {
    const km = haversineKm(profile.latitude, profile.longitude, r.latitude, r.longitude);
    return Number.isFinite(km) && km <= 25;
  }).length;
  const cityCount = allFeed.filter((r) => userCityNorm && (r.city || "").trim().toLowerCase() === userCityNorm).length;

  const feed = allFeed.filter((r) => {
    if (distanceFilter === "all") return true;
    if (distanceFilter === "city") {
      return Boolean(userCityNorm && (r.city || "").trim().toLowerCase() === userCityNorm);
    }
    const km = haversineKm(profile.latitude, profile.longitude, r.latitude, r.longitude);
    return Number.isFinite(km) && km <= 25;
  });

  // Incoming patient requests for this hospital (direct target first, or same city)
  const hospitalIncomingReqs = activeRequests.filter(
    (r) =>
      r.userId !== props.currentUid &&
      (r.targetHospitalUid === props.currentUid ||
        (r.city && profile.city && r.city.toLowerCase() === profile.city.toLowerCase() && r.targetScope !== "DONORS_ONLY"))
  );

  const handleCallAccepted = async (req: BloodRequest) => {
    const phone = req.requesterPhone || (await getRequestContactPhone(req.id));
    if (phone) window.location.href = `tel:${phone}`;
  };

  const stockCountFor = (bloodGroup: string, component: BloodComponent) =>
    myInventory
      .filter((inv) => inv.bloodGroup === bloodGroup && inv.component === component)
      .reduce((sum, x) => sum + (x.unitsAvailable || 0), 0);

  const totalUnitsStored = myInventory.reduce((s, x) => s + (x.unitsAvailable || 0), 0);
  const expiringStockCount = myInventory.filter((inv) => {
    const expMs = typeof inv.expiryDateMillis === "number" && inv.expiryDateMillis > 0 ? inv.expiryDateMillis : 0;
    if (!expMs) return false;
    const days = Math.ceil((expMs - Date.now()) / 86400000);
    return days <= 7;
  }).length;
  const pendingDonorSlotsCount = incomingDonations.filter((d) => d.status === "PENDING").length;

  const filteredMyInventory = myInventory.filter((inv) => {
    if (stockFilter === "low") return inv.unitsAvailable <= 2;
    if (stockFilter === "expiring") {
      const expMs = typeof inv.expiryDateMillis === "number" && inv.expiryDateMillis > 0 ? inv.expiryDateMillis : 0;
      return expMs > 0 && Math.ceil((expMs - Date.now()) / 86400000) <= 7;
    }
    return true;
  });

  const localLiveStock = (props.allInventory || []).filter((inv) => {
    if (inv.unitsAvailable <= 0) return false;
    const expMs = typeof inv.expiryDateMillis === "number" && inv.expiryDateMillis > 0 ? inv.expiryDateMillis : 0;
    if (expMs && expMs < Date.now()) return false;
    if (userCityNorm && (inv.city || "").trim().toLowerCase() === userCityNorm) return true;
    const km = haversineKm(profile.latitude, profile.longitude, inv.latitude, inv.longitude);
    return Number.isFinite(km) && km <= 50;
  });

  return (
    <div className="container stack">
      {/* Header */}
      <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
        <div>
          <h1 style={{ color: "var(--brand)", fontSize: 28, lineHeight: 1.1 }}>{siteConfig.appTitle || "Rakhtsetu"}</h1>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <LanguageSwitcher compact />
          <button
            className="btn-icon"
            onClick={props.onToggleSound}
            title={props.soundEnabled ? "Alert sound ON (click to mute)" : "Alert sound MUTED (click to unmute)"}
            aria-label={props.soundEnabled ? "Mute alert sound" : "Unmute alert sound"}
            style={{ color: props.soundEnabled ? "var(--safe)" : "var(--muted)" }}
          >
            {props.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <ThemeToggle theme={props.theme} onToggle={props.onToggleTheme} compact />
          {/* Strictly hidden from everyone except verified krishpatil1625@gmail.com */}
          {isAdminAuthorized && (
            <button
              className="btn btn-outline btn-sm"
              onClick={props.onOpenAdminDashboard}
              title="Open /admin Dashboard"
            >
              <Shield size={16} /> Admin Panel
            </button>
          )}
        </div>
      </div>

      {siteConfig.maintenanceNoticeEnabled && (
        <div className="banner banner-action">
          <Bell size={18} style={{ color: "var(--action)", flexShrink: 0 }} />
          <span>Maintenance notice: Some updates may be temporarily delayed.</span>
        </div>
      )}

      {siteConfig.announcementEnabled && siteConfig.announcementText && (
        <div className="banner banner-urgent">
          <Bell size={18} style={{ color: "var(--urgent)", flexShrink: 0 }} />
          <span>{siteConfig.announcementText}</span>
        </div>
      )}

      {typeof Notification !== "undefined" && Notification.permission === "default" && (
        <div className="banner banner-safe row-between">
          <div className="row text-xs" style={{ gap: 8 }}>
            <Bell size={16} style={{ color: "var(--safe)", flexShrink: 0 }} />
            <span>Emergency alerts & sound ke liye browser notifications allow karein.</span>
          </div>
          <button className="btn btn-safe btn-sm" onClick={props.onEnablePushPermission}>
            Enable
          </button>
        </div>
      )}

      {role === "HOSPITAL" ? (
        <>
          {/* Live Hospital KPI Overview */}
          <div className="pill-grid-2">
            <div className="card stack-xs" style={{ padding: 14 }}>
              <span className="text-xs text-muted">Units Stored</span>
              <span style={{ fontSize: 24, fontWeight: 800, color: "var(--safe)" }}>{totalUnitsStored}</span>
            </div>
            <div className="card stack-xs" style={{ padding: 14 }}>
              <span className="text-xs text-muted">Expiring ≤7d</span>
              <span style={{ fontSize: 24, fontWeight: 800, color: expiringStockCount > 0 ? "var(--action)" : "var(--muted)" }}>
                {expiringStockCount}
              </span>
            </div>
            <div className="card stack-xs" style={{ padding: 14 }}>
              <span className="text-xs text-muted">Pending Donor Slots</span>
              <span style={{ fontSize: 24, fontWeight: 800, color: pendingDonorSlotsCount > 0 ? "var(--urgent)" : "var(--muted)" }}>
                {pendingDonorSlotsCount}
              </span>
            </div>
            <div className="card stack-xs" style={{ padding: 14 }}>
              <span className="text-xs text-muted">Patient Requests</span>
              <span style={{ fontSize: 24, fontWeight: 800, color: "var(--brand)" }}>{hospitalIncomingReqs.length}</span>
            </div>
          </div>

          <div className="pill-grid-2">
            <button className="btn btn-action btn-lg" onClick={props.onOpenCreateRequest}>
              <Droplet size={19} /> {t("alertDonors")}
            </button>
            <button className="btn btn-outline btn-lg" onClick={() => setShowAddStock(true)}>
              <Plus size={19} /> {t("addStock")}
            </button>
          </div>
          <div className="pill-grid-2">
            <button className="btn btn-safe" onClick={() => setShowAddCamp(true)}>
              <Calendar size={17} /> {t("organizeCamp")}
            </button>
            {props.onOpenMap && (
              <button className="btn btn-outline" onClick={props.onOpenMap}>
                <Building2 size={17} /> Partner Hospitals
              </button>
            )}
          </div>

          {/* Incoming Voluntary Donation Requests */}
          <div className="stack-sm">
            <div className="row-between">
              <h3>Donation Requests ({incomingDonations.filter((d) => d.status === "PENDING" || d.status === "ACCEPTED").length})</h3>
              <span className="text-xs text-muted">Accept → Store in inventory</span>
            </div>
            {incomingDonations.length === 0 ? (
              <div className="card text-sm text-muted">
                Jab koi donor aapke hospital me blood donate karne ki request bhejega, vo yahan live dikhegi.
              </div>
            ) : (
              incomingDonations.map((dr) => (
                <div
                  key={dr.id}
                  className="card stack-sm"
                  style={{ borderColor: dr.status === "PENDING" ? "var(--urgent)" : dr.status === "ACCEPTED" ? "var(--safe)" : undefined }}
                >
                  <div className="row">
                    <BloodDrop group={dr.bloodGroup} size={46} highlight={dr.status !== "REJECTED"} />
                    <div className="flex-1">
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <span className="fw-bold text-sm">{dr.donorName}</span>
                        <span
                          className={`badge ${
                            dr.status === "PENDING"
                              ? "badge-urgent"
                              : dr.status === "ACCEPTED" || dr.status === "COMPLETED"
                              ? "badge-safe"
                              : "badge-critical"
                          }`}
                        >
                          {dr.status}
                        </span>
                      </div>
                      <div className="text-xs text-muted">
                        {dr.units}u {componentShort(dr.component)} · {dr.preferredDate} · {dr.preferredSlot}
                      </div>
                      <div className="text-xs text-muted">
                        Age {dr.age} · {dr.weightKg} kg · Phone: <strong>{dr.donorPhone}</strong>
                      </div>
                      {dr.notes && <div className="text-xs text-muted">Note: {dr.notes}</div>}
                    </div>
                  </div>

                  {dr.status === "PENDING" && (
                    <div className="stack-xs">
                      <input
                        className="input"
                        style={{ minHeight: 38, fontSize: 13 }}
                        placeholder="Note (e.g., Haan, aap kal subah 10 baje counter 2 par aa sakte ho)"
                        value={donationNotes[dr.id] || ""}
                        onChange={(e) => setDonationNotes((p) => ({ ...p, [dr.id]: e.target.value }))}
                      />
                      <div className="row">
                        <button
                          className="btn btn-outline flex-1 btn-sm"
                          onClick={() => props.onHospitalRespondDonation(dr, "REJECTED", donationNotes[dr.id] || "")}
                        >
                          Reject
                        </button>
                        <button
                          className="btn btn-safe flex-1 btn-sm"
                          onClick={() => props.onHospitalRespondDonation(dr, "ACCEPTED", donationNotes[dr.id] || "")}
                        >
                          Accept (Aa sakte ho)
                        </button>
                      </div>
                    </div>
                  )}

                  {dr.status === "ACCEPTED" && (
                    <div className="row">
                      <a className="btn btn-outline btn-sm" href={`tel:${dr.donorPhone}`}>
                        <Phone size={14} /> Call
                      </a>
                      <button
                        className="btn btn-brand btn-sm flex-1"
                        disabled={dr.storageUpdated}
                        onClick={() => props.onHospitalCompleteDonation(dr)}
                      >
                        <CheckCircle2 size={15} /> Complete & Add +{dr.units}u to Blood Storage
                      </button>
                    </div>
                  )}

                  {dr.status === "COMPLETED" && (
                    <div className="text-xs text-safe fw-bold">
                      Added to hospital blood storage (+{dr.units}u {dr.bloodGroup}).
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Incoming Patient Blood Requests */}
          <div className="stack-sm">
            <h3>Patient Blood Requests ({hospitalIncomingReqs.length})</h3>
            {hospitalIncomingReqs.length === 0 ? (
              <div className="card text-sm text-muted">
                No incoming patient requests for your hospital or city right now.
              </div>
            ) : (
              hospitalIncomingReqs.map((req) => {
                const avail = stockCountFor(req.bloodGroup, req.component);
                const p = priorityInfo(req.priority);
                return (
                  <div key={req.id} className="card stack-sm">
                    <div className="row">
                      <BloodDrop group={req.bloodGroup} size={46} />
                      <div className="flex-1">
                        <div className="row-wrap" style={{ gap: 6 }}>
                          <span className="fw-bold text-sm">{req.requesterName}</span>
                          <span className={`badge ${p.badgeClass}`}>{p.label}</span>
                          {req.targetHospitalUid === props.currentUid && (
                            <span className="badge badge-brand">Direct Request</span>
                          )}
                        </div>
                        <div className="text-xs text-muted">
                          Needs {req.units}u {componentShort(req.component)} · {req.city} · {relativeTime(req.createdAt)}
                        </div>
                        <div className="text-xs" style={{ color: avail >= req.units ? "var(--safe)" : "var(--action)", fontWeight: 700 }}>
                          Your storage: {avail} unit(s) available
                        </div>
                      </div>
                    </div>
                    {req.hospitalFulfillmentStatus === "ACCEPTED" ? (
                      <div className="banner banner-safe text-xs fw-bold">
                        Confirmed! Patient notified that blood is available at your hospital.
                      </div>
                    ) : req.hospitalFulfillmentStatus === "UNAVAILABLE" ? (
                      <div className="banner banner-urgent text-xs fw-bold">
                        Marked out of stock — nearby registered donors alerted.
                      </div>
                    ) : (
                      <div className="row">
                        <button
                          className="btn btn-action btn-sm flex-1"
                          onClick={() =>
                            props.onHospitalRespondRequest(
                              req,
                              "UNAVAILABLE",
                              `Storage me ${req.bloodGroup} abhi available nahi hai. Aas paas ke registered donors ko alert bhej diya gaya hai.`
                            )
                          }
                        >
                          No Stock — Alert Donors
                        </button>
                        <button
                          className="btn btn-safe btn-sm flex-1"
                          onClick={() =>
                            props.onHospitalRespondRequest(
                              req,
                              "ACCEPTED",
                              `Haan, ${req.bloodGroup} (${req.units}u) blood bank counter par available hai. Turant contact karein.`
                            )
                          }
                        >
                          Accept (In Stock)
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
            <h3>Your blood storage ({filteredMyInventory.length})</h3>
            {myInventory.length > 0 && (
              <div className="row" style={{ gap: 6 }}>
                <button className={`btn btn-sm ${stockFilter === "all" ? "btn-brand" : "btn-outline"}`} onClick={() => setStockFilter("all")}>All</button>
                <button className={`btn btn-sm ${stockFilter === "low" ? "btn-action" : "btn-outline"}`} onClick={() => setStockFilter("low")}>Low</button>
                <button className={`btn btn-sm ${stockFilter === "expiring" ? "btn-outline" : "btn-outline"}`} style={stockFilter === "expiring" ? { borderColor: "var(--urgent)", color: "var(--urgent)" } : undefined} onClick={() => setStockFilter("expiring")}>
                  Exp ≤7d ({expiringStockCount})
                </button>
              </div>
            )}
          </div>
          {filteredMyInventory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Building2 size={26} />
              </div>
              <div className="fw-bold">{myInventory.length === 0 ? "No stock added yet" : "No matching batches"}</div>
              <p className="text-sm text-muted">
                {myInventory.length === 0
                  ? "Add your real available blood units or accept donor requests to auto-fill storage."
                  : "Switch filter to All to see your full storage."}
              </p>
            </div>
          ) : (
            <div className="stack-sm">
              {filteredMyInventory.map((inv) => {
                const low = inv.unitsAvailable <= 2;
                const expMs = typeof inv.expiryDateMillis === "number" && inv.expiryDateMillis > 0 ? inv.expiryDateMillis : 0;
                const daysToExpiry = expMs ? Math.ceil((expMs - Date.now()) / 86400000) : null;
                const expired = daysToExpiry !== null && daysToExpiry < 0;
                const expiringSoon = daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= 7;
                const surplusMsg = encodeURIComponent(
                  `Surplus blood available at ${inv.hospitalName} (${inv.city}): ${inv.unitsAvailable}u ${inv.bloodGroup} ${componentShort(inv.component)}${expMs ? `, expires ${formatShortDate(expMs)}` : ""}. Contact blood bank on Rakhtsetu: https://rakhtsetu.pages.dev`
                );
                return (
                  <div
                    key={inv.id}
                    className="card stack-sm"
                    style={{ borderColor: expired || low ? "var(--action)" : expiringSoon ? "var(--urgent)" : undefined }}
                  >
                    <div className="row">
                      <BloodDrop group={inv.bloodGroup} size={46} highlight={!low && !expired} />
                      <div className="flex-1">
                        <div className="row-wrap" style={{ gap: 6 }}>
                          <span className="fw-bold text-sm">{inv.hospitalName}</span>
                          {inv.verified && (
                            <span className="badge badge-safe">
                              <BadgeCheck size={12} /> Verified
                            </span>
                          )}
                          {expired && <span className="badge badge-critical">Expired</span>}
                          {!expired && expiringSoon && (
                            <span className={`badge ${daysToExpiry! <= 3 ? "badge-critical" : "badge-urgent"}`}>
                              {daysToExpiry === 0 ? "Expires Today" : `Expires in ${daysToExpiry}d`}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted">
                          {componentShort(inv.component)} · {inv.city}
                          {inv.batchCode ? ` · Batch ${inv.batchCode}` : ""}
                          {expMs ? ` · Exp ${formatShortDate(expMs)}` : ""}
                        </div>
                      </div>
                      <div className="row">
                        <button className="btn-icon" onClick={() => props.onAdjustInventory(inv.id, inv.unitsAvailable, -1)}>
                          <Minus size={17} />
                        </button>
                        <span className="fw-bold">{inv.unitsAvailable}</span>
                        <button className="btn-icon" onClick={() => props.onAdjustInventory(inv.id, inv.unitsAvailable, 1)}>
                          <Plus size={17} />
                        </button>
                      </div>
                    </div>
                    {expiringSoon && !expired && inv.unitsAvailable > 0 && (
                      <a
                        className="btn btn-outline btn-sm btn-full"
                        href={`https://wa.me/?text=${surplusMsg}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Share2 size={14} /> Share Surplus with Nearby Hospitals
                      </a>
                    )}
                    {low && (
                      <button className="btn btn-action btn-full" onClick={() => props.onShortageAlert(inv)}>
                        {inv.unitsAvailable === 0 ? "Out of stock" : "Low stock"} — Alert nearby donors
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Two primary CTAs: Need Blood + Donate Blood */}
          <div className="pill-grid-2">
            <motion.button whileTap={{ scale: 0.97 }} className="btn btn-action btn-lg" onClick={props.onOpenCreateRequest}>
              <Droplet size={20} /> {t("needBlood")}
            </motion.button>
            <motion.button whileTap={{ scale: 0.97 }} className="btn btn-safe btn-lg" onClick={props.onOpenDonateBlood}>
              <HeartHandshake size={20} /> {t("donateBlood")}
            </motion.button>
          </div>

          {daysLeft > 0 && (
            <div className="banner banner-urgent text-xs">
              <span>
                <strong>NBTC Recovery Period:</strong> Abhi {daysLeft} din baaki hain. Aap urgent requests ko share kar sakte hain, par apna next donation recovery ke baad hi karein.
              </span>
            </div>
          )}

          {/* Live Hospital Blood Stock Near You */}
          {localLiveStock.length > 0 && (
            <div className="card stack-sm">
              <div className="row-between">
                <h3 style={{ fontSize: 15 }}>{t("liveLocalStock")}</h3>
                {props.onOpenMap && (
                  <button className="btn btn-ghost btn-sm" onClick={props.onOpenMap}>
                    View all →
                  </button>
                )}
              </div>
              <div className="row-wrap" style={{ gap: 8 }}>
                {localLiveStock.slice(0, 6).map((inv) => (
                  <span key={inv.id} className="badge badge-safe" style={{ fontSize: 12, padding: "5px 10px" }}>
                    {inv.bloodGroup} · {inv.unitsAvailable}u · {inv.hospitalName.slice(0, 18)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* My Donation Requests (Donor → Hospital) */}
          {myDonationRequests.length > 0 && (
            <>
              <h3>Your donation requests</h3>
              <div className="stack-sm">
                {myDonationRequests.map((dr) => {
                  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${dr.latitude},${dr.longitude}`;
                  return (
                    <div
                      key={dr.id}
                      className="card stack-sm"
                      style={{ borderColor: dr.status === "ACCEPTED" || dr.status === "COMPLETED" ? "var(--safe)" : undefined }}
                    >
                      <div className="row">
                        <BloodDrop group={dr.bloodGroup} size={44} highlight={dr.status !== "REJECTED" && dr.status !== "CANCELLED"} />
                        <div className="flex-1">
                          <div className="row-wrap" style={{ gap: 6 }}>
                            <span className="fw-bold text-sm">{dr.hospitalName}</span>
                            <span
                              className={`badge ${
                                dr.status === "ACCEPTED" || dr.status === "COMPLETED"
                                  ? "badge-safe"
                                  : dr.status === "PENDING"
                                  ? "badge-urgent"
                                  : "badge-critical"
                              }`}
                            >
                              {dr.status === "PENDING"
                                ? "Waiting Hospital"
                                : dr.status === "ACCEPTED"
                                ? "Accepted — Aa sakte ho!"
                                : dr.status === "COMPLETED"
                                ? "Stored in Blood Bank"
                                : dr.status}
                            </span>
                          </div>
                          <div className="text-xs text-muted row" style={{ gap: 5 }}>
                            <Calendar size={12} /> {dr.preferredDate} · {dr.preferredSlot}
                          </div>
                          {dr.hospitalNote && (
                            <div className="text-xs fw-bold" style={{ color: dr.status === "REJECTED" ? "var(--action)" : "var(--safe)" }}>
                              Hospital: {dr.hospitalNote}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="row">
                        <a className="btn btn-outline btn-sm flex-1" href={mapsUrl} target="_blank" rel="noreferrer">
                          <Navigation size={14} /> Directions
                        </a>
                        {dr.status === "PENDING" && (
                          <button className="btn btn-ghost btn-sm" onClick={() => props.onCancelDonationRequest(dr.id)}>
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {myActive.length > 0 && (
            <>
              <h3>Your active requests</h3>
              <div className="stack-sm">
                {myActive.map((req) => (
                  <div key={req.id} className="card stack-sm">
                    <div className="row">
                      <BloodDrop group={req.bloodGroup} size={46} highlight={false} />
                      <div className="flex-1">
                        <div className="fw-bold text-sm">{req.hospitalName}</div>
                        <div className="text-xs text-muted">
                          {req.units}u {componentShort(req.component)} · {req.city} · {relativeTime(req.createdAt)}
                        </div>
                        {req.hospitalFulfillmentStatus === "ACCEPTED" && (
                          <div className="text-xs text-safe fw-bold">
                            Hospital confirmed stock! {req.hospitalNote}
                          </div>
                        )}
                        {req.hospitalFulfillmentStatus === "UNAVAILABLE" && (
                          <div className="text-xs text-action fw-bold">
                            Hospital out of stock — nearby donors alerted!
                          </div>
                        )}
                        {req.adminNote && (
                          <div className="text-xs text-safe fw-bold">Admin note: {req.adminNote}</div>
                        )}
                      </div>
                      <span className="badge badge-brand">Active</span>
                    </div>
                    <div className="row" style={{ flexWrap: "wrap" }}>
                      {req.hospitalFulfillmentStatus === "ACCEPTED" && extractIndianPhone(req.hospitalNote) && (
                        <a
                          className="btn btn-brand btn-sm"
                          href={`tel:${extractIndianPhone(req.hospitalNote)}`}
                        >
                          <Phone size={15} /> Call Hospital
                        </a>
                      )}
                      <button className="btn btn-safe btn-sm flex-1" onClick={() => props.onViewDonors(req.id)}>
                        <Users size={15} /> Donors ({req.acceptedDonorCount})
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => setShareReq(req)}
                        title="Share WhatsApp Emergency Card"
                      >
                        <Share2 size={15} /> Share
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => props.onUpdateRequestStatus(req.id, "FULFILLED")}>
                        Fulfilled
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => props.onUpdateRequestStatus(req.id, "CANCELLED")}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="stack-xs">
            <div className="row-between">
              <h3>{t("nearbyRequests")}</h3>
              <span className="text-xs text-muted">{feed.length} shown</span>
            </div>
            <div className="pill-grid-3">
              <button
                className={`pill ${distanceFilter === "nearby" ? "selected" : ""}`}
                onClick={() => setDistanceFilter("nearby")}
              >
                &lt;25 km ({nearbyCount})
              </button>
              <button
                className={`pill ${distanceFilter === "city" ? "selected" : ""}`}
                onClick={() => setDistanceFilter("city")}
              >
                {profile.city ? `${profile.city}` : "Same City"} ({cityCount})
              </button>
              <button
                className={`pill ${distanceFilter === "all" ? "selected" : ""}`}
                onClick={() => setDistanceFilter("all")}
              >
                All India ({allFeed.length})
              </button>
            </div>
          </div>
          {feed.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <CheckCircle2 size={26} />
              </div>
              <div className="fw-bold">
                {allFeed.length > 0
                  ? distanceFilter === "nearby"
                    ? "No requests within 25 km right now"
                    : `No requests in ${profile.city || "your city"} right now`
                  : "No urgent requests right now"}
              </div>
              <p className="text-sm text-muted">
                {allFeed.length > 0
                  ? `${allFeed.length} active request(s) exist elsewhere in India.`
                  : "When a real patient or hospital posts a request, it appears here instantly."}
              </p>
              {allFeed.length > 0 && distanceFilter !== "all" && (
                <button className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={() => setDistanceFilter("all")}>
                  View All India ({allFeed.length})
                </button>
              )}
            </div>
          ) : (
            <motion.div
              className="stack-sm"
              variants={listContainerVariants}
              initial="initial"
              animate="animate"
            >
              <AnimatePresence initial={false}>
              {feed.map((req) => {
                const p = priorityInfo(req.priority);
                const accepted = acceptedIds.has(req.id);
                const eligibility = checkDonorCanAccept({ ...profile, userId: props.currentUid }, req);
                const km = haversineKm(profile.latitude, profile.longitude, req.latitude, req.longitude);
                const distLabel = Number.isFinite(km) ? `${km} km` : req.city;
                const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${req.latitude},${req.longitude}`;
                const blockedBySafety = !accepted && (eligibility.code === "COOLDOWN" || eligibility.code === "INCOMPATIBLE");
                return (
                  <motion.div
                    key={req.id}
                    layout
                    variants={listItemVariants}
                    exit="exit"
                    className="card stack-sm"
                  >
                    <div className="row" style={{ alignItems: "flex-start" }}>
                      <BloodDrop group={req.bloodGroup} size={54} pulse={req.priority === "RED_CRITICAL"} />
                      <div className="flex-1 stack-xs">
                        <span
                          className={`text-xs fw-bold ${
                            req.priority === "RED_CRITICAL"
                              ? "text-action"
                              : req.priority === "ORANGE_URGENT"
                              ? "text-urgent"
                              : "text-muted"
                          }`}
                        >
                          {p.label}, {relativeTime(req.createdAt)}
                        </span>
                        <div className="fw-bold">{req.hospitalName}</div>
                        <div className="text-xs text-muted">
                          {req.units} unit{req.units > 1 ? "s" : ""} {componentShort(req.component)}, {distLabel}
                        </div>
                      </div>
                      <div className="row" style={{ gap: 4 }}>
                        <button className="btn-icon" onClick={() => setShareReq(req)} title="Share on WhatsApp">
                          <Share2 size={16} />
                        </button>
                        <button className="btn-icon" onClick={() => setReportId(req.id)} title="Report request">
                          <Flag size={16} />
                        </button>
                      </div>
                    </div>
                    {req.notes && <p className="text-xs text-muted">{req.notes}</p>}
                    {blockedBySafety && (
                      <div className="text-xs" style={{ color: "var(--urgent)" }}>
                        {eligibility.reason}
                      </div>
                    )}
                    <div className="row">
                      {accepted ? (
                        <button className="btn btn-outline" style={{ flex: 0.9 }} onClick={() => handleCallAccepted(req)}>
                          <Phone size={16} /> Call
                        </button>
                      ) : (
                        <button className="btn btn-outline" style={{ flex: 0.9 }} onClick={() => props.onDeclineRequest(req)}>
                          Dismiss
                        </button>
                      )}
                      {accepted ? (
                        <a className="btn btn-safe" style={{ flex: 1.5 }} href={mapsUrl} target="_blank" rel="noreferrer">
                          <Navigation size={16} /> Directions
                        </a>
                      ) : blockedBySafety ? (
                        <button
                          className="btn btn-outline"
                          style={{ flex: 1.5 }}
                          onClick={() => setShareReq(req)}
                        >
                          <Share2 size={15} /> {eligibility.code === "COOLDOWN" ? "Recovery — Share Instead" : "Not Compatible — Share"}
                        </button>
                      ) : (
                        <motion.button whileTap={{ scale: 0.97 }} className="btn btn-safe" style={{ flex: 1.5 }} onClick={() => props.onAcceptRequest(req)}>
                          Main de sakta hoon
                        </motion.button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </motion.div>
          )}
        </>
      )}

      <AnimatePresence>
      {props.donorsModalReqId && (
        <ModalShell key="donors-modal" onClose={props.onCloseDonorsModal}>
            <div className="row-between">
              <h3>Donors who accepted</h3>
              <button className="btn-icon" onClick={props.onCloseDonorsModal}>
                <X size={20} />
              </button>
            </div>
            {props.donorsList.length === 0 ? (
              <p className="text-sm text-muted">No donor has accepted yet.</p>
            ) : (
              <div className="stack-sm">
                {props.donorsList.map((d) => {
                  const smsBody = encodeURIComponent(
                    `Namaste ${d.donorName}, thank you for accepting our Rakhtsetu blood request.`
                  );
                  return (
                    <div key={d.id} className="banner banner-safe row-between">
                      <div className="flex-1">
                        <div className="fw-bold text-sm">{d.donorName}</div>
                        <div className="text-xs text-muted">
                          {d.bloodGroup} · {d.city} · {d.donorPhone}
                        </div>
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        <a className="btn btn-safe btn-sm" href={`tel:${d.donorPhone}`}><Phone size={15} /></a>
                        <a className="btn btn-outline btn-sm" href={`sms:${d.donorPhone}?body=${smsBody}`}><MessageSquare size={15} /></a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </ModalShell>
      )}
      </AnimatePresence>

      <AnimatePresence>
      {reportId && (
        <ModalShell key="report-modal" onClose={() => setReportId(null)} maxWidth={420}>
            <h3>Report request</h3>
            <textarea className="textarea" placeholder="Reason..." value={reportReason} onChange={(e) => setReportReason(e.target.value)} />
            <div className="row">
              <button className="btn btn-outline flex-1" onClick={() => setReportId(null)}>Cancel</button>
              <button
                className="btn btn-action flex-1"
                disabled={reportReason.trim().length < 3}
                onClick={async () => {
                  const id = reportId;
                  const reason = reportReason.trim();
                  setReportId(null);
                  setReportReason("");
                  await props.onReportRequest(id, reason);
                }}
              >
                Submit
              </button>
            </div>
        </ModalShell>
      )}
      </AnimatePresence>

      {showAddStock && (
        <AddStockModal
          defaultName={profile.displayName}
          defaultCity={profile.city}
          defaultLat={profile.latitude}
          defaultLon={profile.longitude}
          onClose={() => setShowAddStock(false)}
          onSave={async (data) => {
            await props.onAddInventory(data);
            setShowAddStock(false);
          }}
        />
      )}

      {/* Upcoming Blood Camps / Drives (visible to all roles) */}
      {props.bloodCamps.filter((c) => c.published !== false).length > 0 && (
        <div className="stack-sm" style={{ marginTop: 8 }}>
          <div className="row-between">
            <h3>Upcoming Blood Camps</h3>
            <span className="text-xs text-muted">{props.bloodCamps.filter((c) => c.published !== false).length} active</span>
          </div>
          {props.bloodCamps
            .filter((c) => c.published !== false)
            .map((camp) => {
              const joined = Boolean(camp.rsvpUids?.includes(props.currentUid));
              return (
                <div key={camp.id} className="card stack-sm" style={{ borderColor: joined ? "var(--safe)" : undefined }}>
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div>
                      <div className="fw-bold text-sm">{camp.title}</div>
                      <div className="text-xs text-muted">
                        {camp.organizer} · {camp.venue}, {camp.city}
                      </div>
                      <div className="text-xs text-muted row" style={{ gap: 5, marginTop: 2 }}>
                        <Calendar size={12} /> {camp.date} · {camp.timeRange} · Target {camp.targetUnits}u
                      </div>
                    </div>
                    <span className="badge badge-safe">{camp.rsvpCount || 0} going</span>
                  </div>
                  <div className="row">
                    {camp.contactPhone && (
                      <a className="btn btn-outline btn-sm" href={`tel:${camp.contactPhone}`}>
                        <Phone size={14} /> Call
                      </a>
                    )}
                    {role === "HOSPITAL" && camp.createdBy === props.currentUid && props.onDeleteCamp ? (
                      <button
                        className="btn btn-danger-outline btn-sm flex-1"
                        onClick={() => props.onDeleteCamp?.(camp.id)}
                      >
                        Remove Camp
                      </button>
                    ) : (
                      <button
                        className={`btn btn-sm flex-1 ${joined ? "btn-outline" : "btn-safe"}`}
                        onClick={() => props.onToggleCampRsvp(camp.id, joined)}
                      >
                        {joined ? "Cancel RSVP" : "I'll Attend"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {showAddCamp && (
        <AddCampModal
          defaultOrganizer={profile.displayName}
          defaultCity={profile.city}
          defaultPhone={profile.phone}
          onClose={() => setShowAddCamp(false)}
          onSave={async (data) => {
            await props.onCreateCamp(data);
            setShowAddCamp(false);
          }}
        />
      )}

      <AnimatePresence>
        {shareReq && (
          <EmergencyShareModal
            key="share-modal"
            request={shareReq}
            onClose={() => setShareReq(null)}
            onToast={(msg) => props.onToast?.(msg)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const AddCampModal: React.FC<{
  defaultOrganizer: string;
  defaultCity: string;
  defaultPhone: string;
  onClose: () => void;
  onSave: (data: {
    title: string;
    organizer: string;
    city: string;
    venue: string;
    date: string;
    timeRange: string;
    targetUnits: number;
    contactPhone: string;
  }) => Promise<void>;
}> = ({ defaultOrganizer, defaultCity, defaultPhone, onClose, onSave }) => {
  const [title, setTitle] = useState("");
  const [organizer, setOrganizer] = useState(defaultOrganizer || "");
  const [city, setCity] = useState(defaultCity || "");
  const [venue, setVenue] = useState("");
  const [date, setDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0]);
  const [timeRange, setTimeRange] = useState("9:00 AM – 4:00 PM");
  const [targetUnits, setTargetUnits] = useState(50);
  const [phone, setPhone] = useState(defaultPhone || "");
  const [saving, setSaving] = useState(false);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal stack-sm" onClick={(e) => e.stopPropagation()}>
        <h3>Organize Blood Donation Camp</h3>
        <input className="input" placeholder="Camp title (e.g., Mega Blood Drive 2026) *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="input" placeholder="Organizer / NGO / Hospital *" value={organizer} onChange={(e) => setOrganizer(e.target.value)} />
        <div className="pill-grid-2">
          <input className="input" placeholder="City *" value={city} onChange={(e) => setCity(e.target.value)} />
          <input className="input" placeholder="Contact Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <input className="input" placeholder="Venue / Hall / Ground *" value={venue} onChange={(e) => setVenue(e.target.value)} />
        <div className="pill-grid-3">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          <input className="input" placeholder="Time range" value={timeRange} onChange={(e) => setTimeRange(e.target.value)} />
          <input type="number" className="input" min={5} max={2000} value={targetUnits} onChange={(e) => setTargetUnits(Number(e.target.value))} />
        </div>
        <div className="row">
          <button className="btn btn-outline flex-1" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-safe flex-1"
            disabled={saving || title.trim().length < 3 || !city.trim() || !venue.trim()}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave({ title, organizer, city, venue, date, timeRange, targetUnits, contactPhone: phone });
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? "Publishing..." : "Publish Camp"}
          </button>
        </div>
      </div>
    </div>
  );
};

const AddStockModal: React.FC<{
  defaultName: string;
  defaultCity: string;
  defaultLat: number;
  defaultLon: number;
  onClose: () => void;
  onSave: (data: {
    hospitalName: string;
    city: string;
    latitude: number;
    longitude: number;
    bloodGroup: string;
    component: BloodComponent;
    unitsAvailable: number;
    expiryDateMillis?: number;
    batchCode?: string;
  }) => Promise<void>;
}> = ({ defaultName, defaultCity, defaultLat, defaultLon, onClose, onSave }) => {
  const [name, setName] = useState(defaultName);
  const [city, setCity] = useState(defaultCity);
  const [lat, setLat] = useState(defaultLat);
  const [lon, setLon] = useState(defaultLon);
  const [bg, setBg] = useState("O+");
  const [comp, setComp] = useState<BloodComponent>("WHOLE_BLOOD");
  const [units, setUnits] = useState(5);
  const [batchCode, setBatchCode] = useState("");
  const [expiryDate, setExpiryDate] = useState(() => defaultExpiryDateStr("WHOLE_BLOOD"));
  const [showCity, setShowCity] = useState(false);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <h3>Add blood storage</h3>
        <input className="input" placeholder="Hospital name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-outline btn-full" onClick={() => setShowCity(true)}>
          <MapPin size={17} /> {city || "Choose city"}
        </button>
        <div className="pill-grid-4">
          {BLOOD_GROUPS.map((g) => (
            <button key={g} className={`pill ${bg === g ? "selected" : ""}`} onClick={() => setBg(g)}>{g}</button>
          ))}
        </div>
        <div className="pill-grid-2">
          {COMPONENT_OPTIONS.map((c) => (
            <button
              key={c.value}
              className={`pill ${comp === c.value ? "selected" : ""}`}
              onClick={() => {
                setComp(c.value);
                setExpiryDate(defaultExpiryDateStr(c.value));
              }}
            >
              {c.short}
            </button>
          ))}
        </div>
        <div className="pill-grid-2">
          <label className="field">
            <span className="field-label">Expiry Date (Shelf: {COMPONENT_SHELF_DAYS[comp]}d)</span>
            <input type="date" className="input" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Batch Code (optional)</span>
            <input className="input" maxLength={40} placeholder="e.g. WB-2026-01" value={batchCode} onChange={(e) => setBatchCode(e.target.value)} />
          </label>
        </div>
        <div className="row-between">
          <span className="text-sm fw-bold">Units available</span>
          <div className="row">
            <button className="btn-icon" onClick={() => setUnits((u) => Math.max(0, u - 1))}><Minus size={17} /></button>
            <span className="fw-bold">{units}</span>
            <button className="btn-icon" onClick={() => setUnits((u) => u + 1)}><Plus size={17} /></button>
          </div>
        </div>
        <div className="row">
          <button className="btn btn-outline flex-1" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-brand flex-1"
            disabled={name.trim().length < 2 || !city || lat === 0}
            onClick={() => {
              const expMs = expiryDate ? new Date(`${expiryDate}T23:59:59`).getTime() : undefined;
              onSave({
                hospitalName: name.trim(),
                city,
                latitude: lat,
                longitude: lon,
                bloodGroup: bg,
                component: comp,
                unitsAvailable: units,
                expiryDateMillis: expMs && Number.isFinite(expMs) && expMs > 0 ? expMs : undefined,
                batchCode: batchCode.trim() || undefined,
              });
            }}
          >
            Save
          </button>
        </div>
      </div>
      {showCity && (
        <CityPickerModal
          currentCity={city}
          onClose={() => setShowCity(false)}
          onSelect={(c) => {
            setCity(c.name);
            setLat(c.latitude);
            setLon(c.longitude);
            setShowCity(false);
          }}
        />
      )}
    </div>
  );
};
