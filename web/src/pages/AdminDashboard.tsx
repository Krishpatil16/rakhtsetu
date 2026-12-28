import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Activity,
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  Bell,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Flag,
  Globe,
  Image as ImageIcon,
  Layers,
  MapPin,
  MessageSquareQuote,
  Pencil,
  Plus,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  AppSiteConfig,
  AuditLog,
  BiologicalSex,
  BLOOD_GROUPS,
  BloodCamp,
  BloodComponent,
  BloodRequest,
  COMPONENT_OPTIONS,
  componentShort,
  EmergencyPriority,
  FraudReport,
  HospitalInventoryItem,
  HospitalVerificationStatus,
  IntegrationSettings,
  isPendingHospitalVerification,
  PRIORITY_OPTIONS,
  priorityInfo,
  RequestStatus,
  ROLE_LABELS,
  SiteFaq,
  SiteMediaItem,
  SiteReview,
  UserProfile,
  UserRole,
} from "../lib/types";
import { relativeTime } from "../lib/bloodEngine";
import { INDIA_CITIES } from "../data/cities";
import { CityPickerModal } from "../components/CityPickerModal";
import { ThemeMode, ThemeToggle } from "../components/ThemeToggle";
import { PageTransition } from "../components/Motion";
import { downloadCsv, parseCsvLines } from "./admin/csv";

type AdminTab = "security" | "cms" | "records" | "requests" | "media" | "notifications" | "analytics";

interface UserFormData {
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

interface Props {
  adminEmail: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onTestSound: () => void;
  onEnablePushPermission?: () => void;
  siteConfig: AppSiteConfig;
  integrations: IntegrationSettings;
  allUsers: UserProfile[];
  allRequests: BloodRequest[];
  allInventory: HospitalInventoryItem[];
  allReports: FraudReport[];
  auditLogs: AuditLog[];
  bloodCamps: BloodCamp[];
  faqs: SiteFaq[];
  reviews: SiteReview[];
  media: SiteMediaItem[];
  onLoadMoreUsers: () => void;
  onLoadMoreRequests: () => void;
  onSaveCamp: (data: {
    title: string;
    organizer: string;
    city: string;
    venue: string;
    date: string;
    timeRange: string;
    targetUnits: number;
    contactPhone: string;
  }) => Promise<void>;
  onDeleteCamp: (id: string) => Promise<void>;
  onBackToApp: () => void;
  onToast: (msg: string) => void;
  // Config & Integrations
  onSaveConfig: (cfg: AppSiteConfig) => Promise<void>;
  onSaveIntegrations: (cfg: IntegrationSettings) => Promise<void>;
  // Users
  onCreateUser: (data: UserFormData) => Promise<void>;
  onEditUser: (uid: string, data: UserFormData) => Promise<void>;
  onUpdateUserAccess: (uid: string, role: UserRole, verified: boolean, suspended: boolean) => Promise<void>;
  onReviewHospital: (uid: string, status: HospitalVerificationStatus, adminNote: string) => Promise<void>;
  onDeleteUser: (uid: string) => Promise<void>;
  onBulkDelete: (col: "users" | "blood_requests" | "hospital_inventory", ids: string[]) => Promise<void>;
  // Inventory
  onAddInventory: (data: {
    hospitalName: string;
    city: string;
    latitude: number;
    longitude: number;
    bloodGroup: string;
    component: BloodComponent;
    unitsAvailable: number;
  }) => Promise<void>;
  onAdjustInventory: (id: string, cur: number, delta: number) => Promise<void>;
  onVerifyInventory: (id: string, verified: boolean) => Promise<void>;
  onDeleteInventory: (id: string) => Promise<void>;
  onBulkImportInventory: (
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
  ) => Promise<void>;
  // Requests & Reports
  onUpdateRequestDetails: (
    id: string,
    updates: { status?: RequestStatus; priority?: EmergencyPriority; adminNote?: string },
    requesterUid?: string
  ) => Promise<void>;
  onDeleteRequest: (id: string) => Promise<void>;
  onUpdateReportStatus: (path: string, status: "REVIEWED" | "DISMISSED") => Promise<void>;
  // CMS: FAQs, Reviews, Media
  onSaveFaq: (data: Omit<SiteFaq, "id" | "updatedAt">, id?: string) => Promise<void>;
  onDeleteFaq: (id: string) => Promise<void>;
  onSaveReview: (data: Omit<SiteReview, "id" | "createdAt">) => Promise<void>;
  onUpdateReview: (id: string, updates: Partial<Pick<SiteReview, "approved" | "featured">>) => Promise<void>;
  onDeleteReview: (id: string) => Promise<void>;
  onSaveMedia: (data: Omit<SiteMediaItem, "id" | "createdAt">) => Promise<void>;
  onDeleteMedia: (id: string) => Promise<void>;
}

const Switch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label?: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button className={`switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)} aria-label={label || "Toggle"}>
    <span className="switch-thumb" />
  </button>
);

export const AdminDashboard: React.FC<Props> = (props) => {
  const [tab, setTab] = useState<AdminTab>("analytics");

  const openReports = props.allReports.filter((r) => r.status === "OPEN").length;
  const activeReqs = props.allRequests.filter((r) => r.status === "ACTIVE").length;
  const pendingHospitals = props.allUsers.filter(isPendingHospitalVerification).length;
  const showDesktopNotifPrompt =
    typeof Notification !== "undefined" && Notification.permission === "default" && Boolean(props.onEnablePushPermission);

  const nav: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "analytics", label: "Live Analytics", icon: <BarChart3 size={17} /> },
    { id: "security", label: "Security & Users", icon: <ShieldCheck size={17} />, badge: pendingHospitals || props.allUsers.length },
    { id: "cms", label: "Site & Content CMS", icon: <Globe size={17} /> },
    { id: "records", label: "Records & Bulk Ops", icon: <Database size={17} />, badge: props.allInventory.length },
    { id: "requests", label: "Requests Workflow", icon: <Layers size={17} />, badge: activeReqs + openReports },
    { id: "media", label: "Media, Reviews & FAQs", icon: <MessageSquareQuote size={17} /> },
    { id: "notifications", label: "Notifications & OTP", icon: <Bell size={17} /> },
  ];

  return (
    <div className="admin-shell">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="row-between">
          <div className="row">
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "var(--brand)",
                color: "var(--on-brand)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Shield size={19} />
            </div>
            <div>
              <div className="font-display fw-bold" style={{ fontSize: 16 }}>
                Admin Console
              </div>
              <div className="text-xs text-muted" style={{ maxWidth: 155, overflow: "hidden", textOverflow: "ellipsis" }}>
                {props.adminEmail}
              </div>
            </div>
          </div>
        </div>

        <div className="admin-nav-list">
          {nav.map((item) => (
            <button
              key={item.id}
              className={`admin-nav-btn ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="badge badge-brand" style={{ padding: "2px 7px", fontSize: 10 }}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="stack-sm" style={{ borderTop: "1px solid var(--outline)", paddingTop: 12 }}>
          <div className="row-between">
            <span className="text-xs text-muted fw-bold">Alert Sound</span>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn btn-ghost btn-sm" style={{ padding: "4px 8px", fontSize: 11 }} onClick={props.onTestSound}>
                Test
              </button>
              <button
                className="btn-icon"
                onClick={props.onToggleSound}
                title={props.soundEnabled ? "Mute Admin Sound" : "Unmute Admin Sound"}
                style={{ color: props.soundEnabled ? "var(--safe)" : "var(--muted)" }}
              >
                {props.soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
            </div>
          </div>
          <div className="row-between">
            <span className="text-xs text-muted fw-bold">Appearance</span>
            <ThemeToggle theme={props.theme} onToggle={props.onToggleTheme} />
          </div>
          <button className="btn btn-outline btn-full btn-sm" onClick={props.onBackToApp}>
            <ArrowLeft size={15} /> Back to App
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        {showDesktopNotifPrompt && (
          <div className="banner banner-safe row-between" style={{ marginBottom: 14 }}>
            <div className="row text-xs" style={{ gap: 8 }}>
              <Bell size={16} style={{ color: "var(--safe)", flexShrink: 0 }} />
              <span>
                <strong>Admin Alerts ON karein:</strong> Naye hospital verification, blood request aur fraud report par instant desktop notification + chime milega.
              </span>
            </div>
            <button className="btn btn-safe btn-sm" onClick={props.onEnablePushPermission}>
              Enable Alerts
            </button>
          </div>
        )}

        {pendingHospitals > 0 && tab !== "security" && (
          <div className="banner banner-urgent row-between" style={{ marginBottom: 14 }}>
            <div className="row text-xs" style={{ gap: 8 }}>
              <BadgeCheck size={16} style={{ color: "var(--urgent)", flexShrink: 0 }} />
              <span>
                <strong>{pendingHospitals} hospital verification</strong> request pending approval!
              </span>
            </div>
            <button className="btn btn-brand btn-sm" onClick={() => setTab("security")}>
              Review Now
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">
          <PageTransition routeKey={tab}>
            {tab === "analytics" && <AnalyticsTab {...props} />}
            {tab === "security" && <SecurityUsersTab {...props} />}
            {tab === "cms" && <CmsTab {...props} />}
            {tab === "records" && <RecordsBulkTab {...props} />}
            {tab === "requests" && <RequestsWorkflowTab {...props} />}
            {tab === "media" && <MediaReviewsFaqTab {...props} />}
            {tab === "notifications" && <NotificationsTab {...props} />}
          </PageTransition>
        </AnimatePresence>
      </main>
    </div>
  );
};

/* ==================== 1. LIVE ANALYTICS ==================== */
const AnalyticsTab: React.FC<Props> = ({ allUsers, allRequests, allInventory, allReports, auditLogs }) => {
  const verifiedUsers = allUsers.filter((u) => u.verified).length;
  const availableDonors = allUsers.filter((u) => u.available && !u.suspended && u.role !== "HOSPITAL").length;
  const totalUnits = allInventory.reduce((sum, i) => sum + (i.unitsAvailable || 0), 0);
  const activeCount = allRequests.filter((r) => r.status === "ACTIVE").length;
  const fulfilledCount = allRequests.filter((r) => r.status === "FULFILLED").length;
  const cancelledCount = allRequests.filter((r) => r.status === "CANCELLED").length;
  const flaggedCount = allRequests.filter((r) => r.status === "FLAGGED_CLOSED").length;
  const openReports = allReports.filter((r) => r.status === "OPEN").length;

  const groupStats = useMemo(() => {
    const rows = BLOOD_GROUPS.map((bg) => ({
      bg,
      donors: allUsers.filter((u) => u.bloodGroup === bg && u.role !== "HOSPITAL").length,
      demand: allRequests.filter((r) => r.bloodGroup === bg && r.status === "ACTIVE").length,
      stock: allInventory.filter((i) => i.bloodGroup === bg).reduce((s, x) => s + (x.unitsAvailable || 0), 0),
    }));
    const maxVal = Math.max(1, ...rows.flatMap((r) => [r.donors, r.demand, r.stock]));
    return { rows, maxVal };
  }, [allUsers, allRequests, allInventory]);

  const topCities = useMemo(() => {
    const counts: Record<string, number> = {};
    allUsers.forEach((u) => {
      if (u.city) counts[u.city] = (counts[u.city] || 0) + 1;
    });
    allRequests.forEach((r) => {
      if (r.city) counts[r.city] = (counts[r.city] || 0) + 1;
    });
    const list = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const max = Math.max(1, ...list.map((x) => x[1]));
    return { list, max };
  }, [allUsers, allRequests]);

  return (
    <div className="stack">
      <div className="admin-topbar">
        <div>
          <h1 style={{ fontSize: 26 }}>Live Analytics</h1>
          <p className="text-sm text-muted">100% real-time Firestore counts — zero demo or placeholder metrics</p>
        </div>
        <span className="badge badge-safe" style={{ gap: 7, padding: "6px 12px" }}>
          <span className="live-dot" /> Live Sync Active
        </span>
      </div>

      <div className="admin-grid-4">
        <div className="card stack-xs">
          <span className="text-xs text-muted">Registered Users</span>
          <div className="metric-val">{allUsers.length}</div>
          <span className="text-xs text-safe">{verifiedUsers} verified · {availableDonors} available donors</span>
        </div>
        <div className="card stack-xs">
          <span className="text-xs text-muted">Blood Requests</span>
          <div className="metric-val">{allRequests.length}</div>
          <span className="text-xs text-action">{activeCount} active · {fulfilledCount} fulfilled</span>
        </div>
        <div className="card stack-xs">
          <span className="text-xs text-muted">Hospital Stock</span>
          <div className="metric-val">{totalUnits}</div>
          <span className="text-xs text-muted">units across {allInventory.length} records</span>
        </div>
        <div className="card stack-xs">
          <span className="text-xs text-muted">Open Fraud Reports</span>
          <div className="metric-val" style={{ color: openReports > 0 ? "var(--action)" : "var(--safe)" }}>
            {openReports}
          </div>
          <span className="text-xs text-muted">{allReports.length} total submitted</span>
        </div>
      </div>

      <div className="admin-grid-2">
        <div className="card stack-sm">
          <div>
            <h3>Blood Group Breakdown</h3>
            <p className="text-xs text-muted">Donors vs Active Demand vs Bank Units</p>
          </div>
          {groupStats.rows.map((r) => (
            <div key={r.bg} className="stack-xs">
              <div className="row-between text-xs">
                <span className="fw-bold">{r.bg}</span>
                <span className="text-muted">
                  {r.donors} donors · {r.demand} active · {r.stock}u stock
                </span>
              </div>
              <div className="bar-track" style={{ height: 8 }}>
                <div className="bar-fill" style={{ width: `${(r.donors / groupStats.maxVal) * 100}%`, background: "var(--safe)" }} />
              </div>
            </div>
          ))}
        </div>

        <div className="stack">
          <div className="card stack-sm">
            <h3>Request Status Summary</h3>
            <div className="pill-grid-2">
              <div className="banner banner-brand row-between">
                <span className="text-xs fw-bold">Active</span>
                <span className="fw-bold">{activeCount}</span>
              </div>
              <div className="banner banner-safe row-between">
                <span className="text-xs fw-bold">Fulfilled</span>
                <span className="fw-bold">{fulfilledCount}</span>
              </div>
              <div className="banner banner-urgent row-between">
                <span className="text-xs fw-bold">Cancelled</span>
                <span className="fw-bold">{cancelledCount}</span>
              </div>
              <div className="banner banner-action row-between">
                <span className="text-xs fw-bold">Flagged</span>
                <span className="fw-bold">{flaggedCount}</span>
              </div>
            </div>
          </div>

          <div className="card stack-sm">
            <h3>Top Active Cities</h3>
            {topCities.list.length === 0 ? (
              <p className="text-xs text-muted">No city activity yet.</p>
            ) : (
              topCities.list.map(([city, count]) => (
                <div key={city} className="stack-xs">
                  <div className="row-between text-xs">
                    <span className="fw-bold">{city}</span>
                    <span className="text-muted">{count}</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${Math.max(6, (count / topCities.max) * 100)}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Audit Activity */}
      <div className="card stack-sm">
        <h3>Recent Admin Activity</h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-muted">No activity recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Summary</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 12).map((l) => (
                  <tr key={l.id}>
                    <td>
                      <span className="badge badge-brand">{l.action}</span>
                    </td>
                    <td>{l.summary}</td>
                    <td className="text-muted">{relativeTime(l.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== 2. SECURITY & USERS ==================== */
const SecurityUsersTab: React.FC<Props> = ({
  adminEmail,
  siteConfig,
  allUsers,
  onSaveConfig,
  onCreateUser,
  onEditUser,
  onUpdateUserAccess,
  onReviewHospital,
  onDeleteUser,
  onBulkDelete,
  onLoadMoreUsers,
  onToast,
}) => {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | UserRole | "PENDING_HOSPITALS">("ALL");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [hospitalNotes, setHospitalNotes] = useState<Record<string, string>>({});

  const pendingHospitals = useMemo(
    () => allUsers.filter(isPendingHospitalVerification),
    [allUsers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (roleFilter === "PENDING_HOSPITALS") {
        if (!isPendingHospitalVerification(u)) return false;
      } else if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      return [u.displayName, u.email, u.phone, u.bloodGroup, u.city, u.role].some((v) =>
        (v || "").toLowerCase().includes(q)
      );
    });
  }, [allUsers, search, roleFilter]);

  const allSelected = filtered.length > 0 && filtered.every((u) => selected.has(u.userId || u.id));
  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(filtered.map((u) => u.userId || u.id)));
  };

  const exportUsers = () => {
    downloadCsv(
      "rakhtsetu-users.csv",
      ["UID", "Name", "Email", "Phone", "Role", "BloodGroup", "City", "Verified", "Suspended", "Available"],
      filtered.map((u) => [
        u.userId || u.id,
        u.displayName,
        u.email,
        u.phone,
        u.role,
        u.bloodGroup,
        u.city,
        u.verified,
        u.suspended,
        u.available,
      ])
    );
    onToast("Exported users CSV.");
  };

  return (
    <div className="stack">
      <div className="admin-topbar">
        <div>
          <h1 style={{ fontSize: 26 }}>Security & Users</h1>
          <p className="text-sm text-muted">Strict verified Google Auth access, registration controls, and user management</p>
        </div>
        <div className="row-wrap">
          <button className="btn btn-outline btn-sm" onClick={exportUsers}>
            <Download size={15} /> Export CSV
          </button>
          <button className="btn btn-brand btn-sm" onClick={() => setShowAdd(true)}>
            <UserPlus size={15} /> Add User
          </button>
        </div>
      </div>

      {/* Admin Identity & Access Toggles */}
      <div className="admin-grid-2">
        <div className="card stack-sm">
          <div className="row">
            <ShieldCheck size={20} style={{ color: "var(--safe)" }} />
            <h3>Verified Admin Identity</h3>
          </div>
          <p className="text-sm">
            Locked strictly to <strong>{adminEmail}</strong> with <code>email_verified == true</code> in Firestore Security Rules.
          </p>
          <p className="text-xs text-muted">
            Note: Password & login email are managed securely through your Google Account — no weak password is stored in the database.
          </p>
        </div>

        <div className="card stack-sm">
          <h3>Registration Controls</h3>
          <div className="row-between">
            <div>
              <div className="text-sm fw-bold">Allow public registration</div>
              <div className="text-xs text-muted">Let new users sign up via Google</div>
            </div>
            <Switch
              checked={siteConfig.allowPublicRegistration}
              onChange={(v) => onSaveConfig({ ...siteConfig, allowPublicRegistration: v })}
            />
          </div>
          <div className="row-between">
            <div>
              <div className="text-sm fw-bold">Allow hospital registration</div>
              <div className="text-xs text-muted">Show Hospital portal & onboarding option</div>
            </div>
            <Switch
              checked={siteConfig.allowHospitalRegistration}
              onChange={(v) => onSaveConfig({ ...siteConfig, allowHospitalRegistration: v })}
            />
          </div>
        </div>
      </div>

      {/* Pending Hospital Verifications Queue */}
      {pendingHospitals.length > 0 && (
        <div className="card stack-sm" style={{ borderColor: "var(--urgent)" }}>
          <div className="row-between">
            <div className="row">
              <BadgeCheck size={20} style={{ color: "var(--urgent)" }} />
              <div>
                <h3>Pending Hospital Verifications ({pendingHospitals.length})</h3>
                <p className="text-xs text-muted">Approve karne ke baad hi in hospitals ko live storage aur requests ka access milega</p>
              </div>
            </div>
            <span className="badge badge-urgent">Action Needed</span>
          </div>
          <div className="stack-sm">
            {pendingHospitals.map((h) => {
              const hid = h.userId || h.id;
              return (
                <div key={hid} className="banner banner-urgent stack-sm" style={{ display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                  <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <div className="fw-bold">{h.displayName}</div>
                      <div className="text-xs text-muted">
                        {h.city}{h.hospitalAddress ? ` · ${h.hospitalAddress}` : ""} · Phone: {h.phone || "—"} · Email: {h.email || "—"}
                      </div>
                      <div className="text-xs text-muted">
                        License No.: <strong>{h.hospitalLicense || "Not provided"}</strong>
                      </div>
                    </div>
                  </div>
                  <div className="row-wrap" style={{ gap: 8 }}>
                    <input
                      className="input flex-1"
                      style={{ minHeight: 38 }}
                      placeholder="Optional note for hospital (reason / welcome message)..."
                      value={hospitalNotes[hid] || ""}
                      onChange={(e) => setHospitalNotes((prev) => ({ ...prev, [hid]: e.target.value }))}
                    />
                    <button
                      className="btn btn-safe btn-sm"
                      onClick={() => onReviewHospital(hid, "APPROVED", hospitalNotes[hid] || "")}
                    >
                      <CheckCircle2 size={15} /> Approve & Verify
                    </button>
                    <button
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => onReviewHospital(hid, "REJECTED", hospitalNotes[hid] || "License/address verification incomplete.")}
                    >
                      <X size={15} /> Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Honest warning about manual directory profiles vs Firebase Auth UIDs */}
      <div className="banner banner-urgent text-xs">
        <strong>Note on Add User:</strong> Manually added users Firestore directory records banate hain (real Firebase Auth login account nahi). Jab woh person Google se login karega, usko apna alag Auth UID milega. Pre-creating Auth accounts ke liye Firebase Blaze Cloud Function chahiye.
      </div>

      {/* Filters & Bulk Toolbar */}
      <div className="row-wrap">
        <div style={{ position: "relative", flex: 1, minWidth: 220 }}>
          <Search size={16} style={{ position: "absolute", left: 12, top: 15, color: "var(--muted)" }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search name, email, phone, city, blood group..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select" style={{ width: 175 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as "ALL" | UserRole | "PENDING_HOSPITALS")}>
          <option value="ALL">All Roles</option>
          <option value="PENDING_HOSPITALS">Pending Hospitals ({pendingHospitals.length})</option>
          <option value="DONOR">Donor</option>
          <option value="PATIENT">Patient</option>
          <option value="HOSPITAL">Hospital</option>
        </select>
        {selected.size > 0 && (
          <button className="btn btn-danger-outline btn-sm" onClick={() => setConfirmBulk(true)}>
            <Trash2 size={15} /> Delete ({selected.size})
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input type="checkbox" className="checkbox" checked={allSelected} onChange={toggleAll} />
              </th>
              <th>User</th>
              <th>Role</th>
              <th>Group / City</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => {
              const uid = u.userId || u.id;
              return (
                <tr key={uid}>
                  <td>
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={selected.has(uid)}
                      onChange={() =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (next.has(uid)) next.delete(uid);
                          else next.add(uid);
                          return next;
                        })
                      }
                    />
                  </td>
                  <td>
                    <div className="fw-bold">{u.displayName}</div>
                    <div className="text-xs text-muted">{[u.email, u.phone].filter(Boolean).join(" · ") || "—"}</div>
                  </td>
                  <td>
                    {u.role === "ADMIN" ? (
                      <span className="badge badge-brand">ADMIN</span>
                    ) : (
                      <select
                        className="select"
                        style={{ minHeight: 34, padding: "4px 8px", width: 112 }}
                        value={u.role}
                        onChange={(e) => onUpdateUserAccess(uid, e.target.value as UserRole, u.verified, u.suspended)}
                      >
                        <option value="DONOR">Donor</option>
                        <option value="PATIENT">Patient</option>
                        <option value="HOSPITAL">Hospital</option>
                      </select>
                    )}
                  </td>
                  <td>
                    <span className="fw-bold">{u.bloodGroup || "—"}</span> · {u.city || "—"}
                  </td>
                  <td>
                    <div className="row-wrap" style={{ gap: 4 }}>
                      {u.verified && (
                        <span className="badge badge-safe">
                          <BadgeCheck size={11} /> Verified
                        </span>
                      )}
                      {u.suspended ? (
                        <span className="badge badge-critical">Suspended</span>
                      ) : (
                        u.available && <span className="badge badge-brand">Available</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => onUpdateUserAccess(uid, u.role, !u.verified, u.suspended)}
                      >
                        {u.verified ? "Unverify" : "Verify"}
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => onUpdateUserAccess(uid, u.role, u.verified, !u.suspended)}
                      >
                        {u.suspended ? "Restore" : "Suspend"}
                      </button>
                      <button className="btn-icon" onClick={() => setEditing(u)} title="Edit">
                        <Pencil size={15} />
                      </button>
                      <button
                        className="btn-icon"
                        style={{ color: "var(--action)" }}
                        onClick={() => {
                          if (window.confirm(`Delete ${u.displayName}?`)) onDeleteUser(uid);
                        }}
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 28 }} className="text-muted">
                  No users match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {allUsers.length >= 200 && (
        <div style={{ textAlign: "center" }}>
          <button className="btn btn-outline btn-sm" onClick={onLoadMoreUsers}>
            Load more users (+100)
          </button>
        </div>
      )}

      {showAdd && (
        <UserFormModal
          title="Add New User"
          submitLabel="Add User"
          onClose={() => setShowAdd(false)}
          onSubmit={async (d) => {
            await onCreateUser(d);
            setShowAdd(false);
          }}
        />
      )}

      {editing && (
        <UserFormModal
          title="Edit User"
          submitLabel="Save Changes"
          initial={editing}
          onClose={() => setEditing(null)}
          onSubmit={async (d) => {
            await onEditUser(editing.userId || editing.id, d);
            setEditing(null);
          }}
        />
      )}

      {confirmBulk && (
        <div className="modal-backdrop" onClick={() => setConfirmBulk(false)}>
          <div className="modal stack" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <h3>Bulk delete {selected.size} users?</h3>
            <p className="text-sm text-muted">This permanently removes the selected user records and donor discovery profiles.</p>
            <div className="row">
              <button className="btn btn-outline flex-1" onClick={() => setConfirmBulk(false)}>Cancel</button>
              <button
                className="btn btn-action flex-1"
                onClick={async () => {
                  await onBulkDelete("users", Array.from(selected));
                  setSelected(new Set());
                  setConfirmBulk(false);
                }}
              >
                Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==================== 3. NO-CODE SITE & CONTENT CMS ==================== */
const CmsTab: React.FC<Props> = ({ siteConfig, onSaveConfig }) => {
  const [draft, setDraft] = useState<AppSiteConfig>(siteConfig);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(siteConfig);
  }, [siteConfig]);

  const save = async () => {
    setSaving(true);
    try {
      await onSaveConfig(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <div className="admin-topbar">
        <div>
          <h1 style={{ fontSize: 26 }}>Site & Content CMS</h1>
          <p className="text-sm text-muted">Edit branding, headlines, nav labels, section toggles, and banners live — zero code needed</p>
        </div>
        <button className="btn btn-brand" disabled={saving} onClick={save}>
          {saving ? "Publishing..." : "Publish Changes Live"}
        </button>
      </div>

      <div className="admin-grid-2">
        <div className="card stack-sm">
          <h3>Branding & Hero</h3>
          <label className="field">
            <span className="field-label">App Title</span>
            <input className="input" value={draft.appTitle} onChange={(e) => setDraft({ ...draft, appTitle: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Tagline</span>
            <input className="input" value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Hero Headline</span>
            <input className="input" value={draft.heroHeadline} onChange={(e) => setDraft({ ...draft, heroHeadline: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Hero Subtitle</span>
            <textarea className="textarea" value={draft.heroSubtitle} onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Primary CTA Button Label</span>
            <input className="input" value={draft.ctaLabel} onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Logo URL</span>
            <input className="input" value={draft.logoUrl} onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Hero Banner Image URL</span>
            <input className="input" value={draft.heroUrl} onChange={(e) => setDraft({ ...draft, heroUrl: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Android APK Download URL (Optional)</span>
            <input
              className="input"
              placeholder="https://drive.google.com/... or https://.../rakhtsetu.apk"
              value={draft.apkDownloadUrl || ""}
              onChange={(e) => setDraft({ ...draft, apkDownloadUrl: e.target.value })}
            />
            <span className="field-hint">
              Paste a public APK link (Drive / GitHub Releases / R2) to show a direct Download APK button in the post-login popup.
            </span>
          </label>
        </div>

        <div className="stack">
          <div className="card stack-sm">
            <h3>Navbar Labels & Visibility</h3>
            <div className="pill-grid-2">
              <label className="field">
                <span className="field-label">Home label</span>
                <input className="input" value={draft.navHomeLabel} onChange={(e) => setDraft({ ...draft, navHomeLabel: e.target.value })} />
              </label>
              <label className="field">
                <span className="field-label">Profile label</span>
                <input className="input" value={draft.navProfileLabel} onChange={(e) => setDraft({ ...draft, navProfileLabel: e.target.value })} />
              </label>
              <label className="field">
                <span className="field-label">Map label</span>
                <input className="input" value={draft.navMapLabel} onChange={(e) => setDraft({ ...draft, navMapLabel: e.target.value })} />
              </label>
              <label className="field">
                <span className="field-label">Help label</span>
                <input className="input" value={draft.navHelpLabel} onChange={(e) => setDraft({ ...draft, navHelpLabel: e.target.value })} />
              </label>
            </div>
            <div className="row-between">
              <span className="text-sm">Show Map Tab</span>
              <Switch checked={draft.showMapTab} onChange={(v) => setDraft({ ...draft, showMapTab: v })} />
            </div>
            <div className="row-between">
              <span className="text-sm">Show Help Tab</span>
              <Switch checked={draft.showHelpTab} onChange={(v) => setDraft({ ...draft, showHelpTab: v })} />
            </div>
          </div>

          <div className="card stack-sm">
            <h3>Section Visibility & About</h3>
            <div className="row-between">
              <span className="text-sm">Show Hero Banner</span>
              <Switch checked={draft.showHero} onChange={(v) => setDraft({ ...draft, showHero: v })} />
            </div>
            <div className="row-between">
              <span className="text-sm">Show Hospital Portal Card</span>
              <Switch checked={draft.showHospitalCard} onChange={(v) => setDraft({ ...draft, showHospitalCard: v })} />
            </div>
            <div className="row-between">
              <span className="text-sm">Show Safety Tips Section</span>
              <Switch checked={draft.showSafetyTips} onChange={(v) => setDraft({ ...draft, showSafetyTips: v })} />
            </div>
            <div className="row-between">
              <span className="text-sm">Show About Section</span>
              <Switch checked={draft.showAboutSection} onChange={(v) => setDraft({ ...draft, showAboutSection: v })} />
            </div>
            <label className="field">
              <span className="field-label">About Text</span>
              <textarea className="textarea" value={draft.aboutText} onChange={(e) => setDraft({ ...draft, aboutText: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">Footer Text</span>
              <input className="input" value={draft.footerText} onChange={(e) => setDraft({ ...draft, footerText: e.target.value })} />
            </label>
          </div>

          <div className="card stack-sm">
            <h3>Announcements & Maintenance</h3>
            <div className="row-between">
              <span className="text-sm">Broadcast Banner ON</span>
              <Switch checked={draft.announcementEnabled} onChange={(v) => setDraft({ ...draft, announcementEnabled: v })} />
            </div>
            <input
              className="input"
              placeholder="e.g., Mega Blood Donation Camp this Sunday!"
              value={draft.announcementText}
              onChange={(e) => setDraft({ ...draft, announcementText: e.target.value })}
            />
            <div className="row-between">
              <span className="text-sm">Maintenance Notice Banner ON</span>
              <Switch checked={draft.maintenanceNoticeEnabled} onChange={(v) => setDraft({ ...draft, maintenanceNoticeEnabled: v })} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. RECORDS & BULK OPERATIONS ==================== */
const RecordsBulkTab: React.FC<Props> = ({
  allInventory,
  onAddInventory,
  onAdjustInventory,
  onVerifyInventory,
  onDeleteInventory,
  onBulkImportInventory,
  onBulkDelete,
  onToast,
}) => {
  const [search, setSearch] = useState("");
  const [bgFilter, setBgFilter] = useState("ALL");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allInventory.filter((inv) => {
      if (bgFilter !== "ALL" && inv.bloodGroup !== bgFilter) return false;
      if (!q) return true;
      return [inv.hospitalName, inv.city, inv.bloodGroup, inv.component].some((v) => (v || "").toLowerCase().includes(q));
    });
  }, [allInventory, search, bgFilter]);

  const allSelected = filtered.length > 0 && filtered.every((i) => selected.has(i.id));

  const exportCsv = () => {
    downloadCsv(
      "rakhtsetu-inventory.csv",
      ["ID", "Hospital", "City", "BloodGroup", "Component", "Units", "Verified"],
      filtered.map((i) => [i.id, i.hospitalName, i.city, i.bloodGroup, i.component, i.unitsAvailable, i.verified])
    );
    onToast("Exported inventory CSV.");
  };

  const handleBulkImport = async () => {
    const lines = parseCsvLines(csvText);
    const parsed = lines
      .filter((cols) => cols.length >= 4 && !cols[0].toLowerCase().includes("hospitalname"))
      .map((cols) => {
        const [hospitalName, city, bloodGroup, compRaw, unitsRaw] = cols;
        const foundCity = INDIA_CITIES.find((c) => c.name.toLowerCase() === (city || "").toLowerCase());
        const validComp: BloodComponent = ["WHOLE_BLOOD", "PACKED_RBC", "PLATELETS", "FRESH_FROZEN_PLASMA"].includes(
          (compRaw || "").toUpperCase()
        )
          ? ((compRaw || "").toUpperCase() as BloodComponent)
          : "WHOLE_BLOOD";
        const validBg = BLOOD_GROUPS.includes((bloodGroup || "").toUpperCase() as (typeof BLOOD_GROUPS)[number])
          ? (bloodGroup || "").toUpperCase()
          : "O+";
        return {
          hospitalName,
          city: foundCity?.name || city || "Mumbai",
          latitude: foundCity?.latitude || 19.076,
          longitude: foundCity?.longitude || 72.8777,
          bloodGroup: validBg,
          component: validComp,
          unitsAvailable: Math.max(0, parseInt(unitsRaw || "0", 10) || 0),
          verified: true,
        };
      });

    if (parsed.length === 0) {
      onToast("No valid CSV rows found. Format: Hospital,City,BloodGroup,Component,Units");
      return;
    }
    await onBulkImportInventory(parsed);
    setCsvText("");
    setShowImport(false);
    onToast(`Imported ${parsed.length} stock record(s)!`);
  };

  return (
    <div className="stack">
      <div className="admin-topbar">
        <div>
          <h1 style={{ fontSize: 26 }}>Records & Bulk Operations</h1>
          <p className="text-sm text-muted">Full CRUD, CSV bulk import/export, quick-status toggles, and bulk delete</p>
        </div>
        <div className="row-wrap">
          <button className="btn btn-outline btn-sm" onClick={() => setShowImport(true)}>
            <Upload size={15} /> Bulk Import CSV
          </button>
          <button className="btn btn-outline btn-sm" onClick={exportCsv}>
            <Download size={15} /> Export CSV
          </button>
          <button className="btn btn-brand btn-sm" onClick={() => setShowAdd(true)}>
            <Plus size={15} /> Add Record
          </button>
        </div>
      </div>

      <div className="row-wrap">
        <div style={{ position: "relative", flex: 1, minWidth: 220 }}>
          <Search size={16} style={{ position: "absolute", left: 12, top: 15, color: "var(--muted)" }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search hospital, city, component..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select" style={{ width: 130 }} value={bgFilter} onChange={(e) => setBgFilter(e.target.value)}>
          <option value="ALL">All Groups</option>
          {BLOOD_GROUPS.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        {selected.size > 0 && (
          <button
            className="btn btn-danger-outline btn-sm"
            onClick={async () => {
              if (window.confirm(`Delete ${selected.size} selected stock record(s)?`)) {
                await onBulkDelete("hospital_inventory", Array.from(selected));
                setSelected(new Set());
              }
            }}
          >
            <Trash2 size={15} /> Bulk Delete ({selected.size})
          </button>
        )}
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(filtered.map((i) => i.id)))}
                />
              </th>
              <th>Hospital</th>
              <th>City</th>
              <th>Group / Component</th>
              <th>Units</th>
              <th>Verified</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((inv) => (
              <tr key={inv.id}>
                <td>
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={selected.has(inv.id)}
                    onChange={() =>
                      setSelected((prev) => {
                        const n = new Set(prev);
                        if (n.has(inv.id)) n.delete(inv.id);
                        else n.add(inv.id);
                        return n;
                      })
                    }
                  />
                </td>
                <td className="fw-bold">{inv.hospitalName}</td>
                <td>{inv.city}</td>
                <td>
                  <span className="badge badge-brand">{inv.bloodGroup}</span>{" "}
                  <span className="text-xs text-muted">{componentShort(inv.component)}</span>
                </td>
                <td>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn btn-outline btn-sm" style={{ height: 30, padding: "0 8px" }} onClick={() => onAdjustInventory(inv.id, inv.unitsAvailable, -1)}>
                      -
                    </button>
                    <span className="fw-bold">{inv.unitsAvailable}</span>
                    <button className="btn btn-outline btn-sm" style={{ height: 30, padding: "0 8px" }} onClick={() => onAdjustInventory(inv.id, inv.unitsAvailable, 1)}>
                      +
                    </button>
                  </div>
                </td>
                <td>
                  <Switch checked={inv.verified} onChange={(v) => onVerifyInventory(inv.id, v)} />
                </td>
                <td>
                  <button
                    className="btn-icon"
                    style={{ color: "var(--action)" }}
                    onClick={() => {
                      if (window.confirm(`Delete ${inv.hospitalName}?`)) onDeleteInventory(inv.id);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: 28 }} className="text-muted">
                  No inventory records yet. Use "Add Record" or "Bulk Import CSV".
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showImport && (
        <div className="modal-backdrop" onClick={() => setShowImport(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h3>Bulk Import CSV</h3>
            <p className="text-xs text-muted">
              One row per line: <code>HospitalName,City,BloodGroup,Component,Units</code>
              <br />
              Example: <code>KEM Hospital,Mumbai,O+,WHOLE_BLOOD,14</code>
            </p>
            <textarea
              className="textarea"
              style={{ minHeight: 150, fontFamily: "monospace", fontSize: 12 }}
              placeholder={"KEM Hospital,Mumbai,O+,WHOLE_BLOOD,14\nAIIMS,New Delhi,AB-,PLATELETS,6"}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            <div className="row">
              <button className="btn btn-outline flex-1" onClick={() => setShowImport(false)}>Cancel</button>
              <button className="btn btn-brand flex-1" onClick={handleBulkImport}>Import Rows</button>
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <AddInventoryModal
          onClose={() => setShowAdd(false)}
          onSave={async (d) => {
            await onAddInventory(d);
            setShowAdd(false);
          }}
        />
      )}
    </div>
  );
};

/* ==================== 5. REQUESTS & APPROVAL WORKFLOW ==================== */
const RequestsWorkflowTab: React.FC<Props> = ({
  allRequests,
  allReports,
  onUpdateRequestDetails,
  onDeleteRequest,
  onUpdateReportStatus,
  onToast,
}) => {
  const [statusFilter, setStatusFilter] = useState<"ALL" | RequestStatus>("ALL");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const filtered = allRequests.filter((r) => statusFilter === "ALL" || r.status === statusFilter);

  const exportRequests = () => {
    downloadCsv(
      "rakhtsetu-requests.csv",
      ["ID", "BloodGroup", "Component", "Units", "Hospital", "City", "Priority", "Status", "Accepted", "AdminNote"],
      filtered.map((r) => [
        r.id,
        r.bloodGroup,
        r.component,
        r.units,
        r.hospitalName,
        r.city,
        r.priority,
        r.status,
        r.acceptedDonorCount,
        r.adminNote || "",
      ])
    );
    onToast("Exported requests CSV.");
  };

  return (
    <div className="stack">
      <div className="admin-topbar">
        <div>
          <h1 style={{ fontSize: 26 }}>Requests & Approval Workflow</h1>
          <p className="text-sm text-muted">Review incoming requests, add custom Admin notes, approve/fulfill or flag & close</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={exportRequests}>
          <Download size={15} /> Export CSV
        </button>
      </div>

      <div className="chip-scroll">
        {(["ALL", "ACTIVE", "FULFILLED", "CANCELLED", "FLAGGED_CLOSED"] as const).map((s) => (
          <button key={s} className={`chip ${statusFilter === s ? "active" : ""}`} onClick={() => setStatusFilter(s)}>
            {s === "ALL" ? `All (${allRequests.length})` : `${s} (${allRequests.filter((r) => r.status === s).length})`}
          </button>
        ))}
      </div>

      <div className="stack-sm">
        {filtered.map((r) => {
          const p = priorityInfo(r.priority);
          const noteVal = noteDrafts[r.id] ?? r.adminNote ?? "";
          return (
            <div key={r.id} className="card stack-sm">
              <div className="row-between">
                <div>
                  <div className="row-wrap">
                    <span className="fw-bold">{r.bloodGroup} · {r.hospitalName}</span>
                    <span className={`badge ${p.badgeClass}`}>{p.label}</span>
                    <span className="badge badge-brand">{r.status}</span>
                  </div>
                  <div className="text-xs text-muted">
                    {r.units}u {componentShort(r.component)} · {r.city} · Accepted: {r.acceptedDonorCount} · {relativeTime(r.createdAt)}
                  </div>
                </div>
                <button
                  className="btn-icon"
                  style={{ color: "var(--action)" }}
                  onClick={() => {
                    if (window.confirm(`Delete ${r.bloodGroup} request?`)) onDeleteRequest(r.id);
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="row-wrap">
                <span className="text-xs text-muted">Priority:</span>
                {PRIORITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    className={`btn btn-sm ${r.priority === opt.value ? "btn-brand" : "btn-ghost"}`}
                    style={{ height: 32 }}
                    onClick={() => onUpdateRequestDetails(r.id, { priority: opt.value }, r.userId)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="row">
                <input
                  className="input flex-1"
                  style={{ minHeight: 38 }}
                  placeholder="Custom admin note (e.g., Verified with blood bank counter)..."
                  value={noteVal}
                  onChange={(e) => setNoteDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                />
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => onUpdateRequestDetails(r.id, { adminNote: noteVal }, r.userId)}
                >
                  Save Note
                </button>
              </div>

              <div className="row-wrap">
                <button className="btn btn-safe btn-sm" onClick={() => onUpdateRequestDetails(r.id, { status: "ACTIVE", adminNote: noteVal }, r.userId)}>
                  Approve / Active
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => onUpdateRequestDetails(r.id, { status: "FULFILLED", adminNote: noteVal }, r.userId)}>
                  <CheckCircle2 size={14} /> Mark Fulfilled
                </button>
                <button className="btn btn-danger-outline btn-sm" onClick={() => onUpdateRequestDetails(r.id, { status: "FLAGGED_CLOSED", adminNote: noteVal }, r.userId)}>
                  <Flag size={14} /> Reject / Flag
                </button>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && <p className="text-sm text-muted">No requests match this status.</p>}
      </div>

      {/* Fraud Reports */}
      <h3 style={{ marginTop: 12 }}>Incoming Fraud Reports ({allReports.length})</h3>
      <div className="stack-sm">
        {allReports.map((rep) => (
          <div key={rep.path} className="card row-between">
            <div>
              <div className="fw-bold text-sm">{rep.reason}</div>
              <div className="text-xs text-muted">Request ID: {rep.targetRequestId} · {relativeTime(rep.createdAt)}</div>
            </div>
            <div className="row">
              <span className={`badge ${rep.status === "OPEN" ? "badge-critical" : "badge-safe"}`}>{rep.status}</span>
              {rep.status === "OPEN" && (
                <>
                  <button className="btn btn-outline btn-sm" onClick={() => onUpdateReportStatus(rep.path, "REVIEWED")}>Reviewed</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => onUpdateReportStatus(rep.path, "DISMISSED")}>Dismiss</button>
                </>
              )}
            </div>
          </div>
        ))}
        {allReports.length === 0 && <p className="text-sm text-muted">No fraud reports submitted.</p>}
      </div>
    </div>
  );
};

/* ==================== 6. MEDIA, REVIEWS & FAQS ==================== */
const MediaReviewsFaqTab: React.FC<Props> = ({
  faqs,
  reviews,
  media,
  onSaveFaq,
  onDeleteFaq,
  onSaveReview,
  onUpdateReview,
  onDeleteReview,
  onSaveMedia,
  onDeleteMedia,
  bloodCamps,
  onSaveCamp,
  onDeleteCamp,
  onToast,
}) => {
  const [campTitle, setCampTitle] = useState("");
  const [campOrg, setCampOrg] = useState("");
  const [campCity, setCampCity] = useState("");
  const [campVenue, setCampVenue] = useState("");
  const [campDate, setCampDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0]);
  const [campTime, setCampTime] = useState("9:00 AM – 4:00 PM");
  const [campPhone, setCampPhone] = useState("");
  const [sub, setSub] = useState<"faqs" | "reviews" | "media">("faqs");

  // FAQ form
  const [fq, setFq] = useState("");
  const [fa, setFa] = useState("");
  const [fcat, setFcat] = useState("General");

  // Review form
  const [rName, setRName] = useState("");
  const [rCity, setRCity] = useState("");
  const [rMsg, setRMsg] = useState("");
  const [rRating, setRRating] = useState(5);

  // Media form
  const [mTitle, setMTitle] = useState("");
  const [mUrl, setMUrl] = useState("");
  const [mCaption, setMCaption] = useState("");

  return (
    <div className="stack">
      <div className="admin-topbar">
        <div>
          <h1 style={{ fontSize: 26 }}>Media, Reviews & FAQs</h1>
          <p className="text-sm text-muted">Manage live help FAQs, donor testimonials, and awareness media posts</p>
        </div>
      </div>

      <div className="pill-grid-3">
        <button className={`pill ${sub === "faqs" ? "selected" : ""}`} onClick={() => setSub("faqs")}>
          FAQs ({faqs.length})
        </button>
        <button className={`pill ${sub === "reviews" ? "selected" : ""}`} onClick={() => setSub("reviews")}>
          Reviews ({reviews.length})
        </button>
        <button className={`pill ${sub === "media" ? "selected" : ""}`} onClick={() => setSub("media")}>
          Media ({media.length})
        </button>
      </div>

      {sub === "faqs" && (
        <div className="stack">
          <div className="card stack-sm">
            <h3>Add FAQ</h3>
            <input className="input" placeholder="Question..." value={fq} onChange={(e) => setFq(e.target.value)} />
            <textarea className="textarea" placeholder="Answer..." value={fa} onChange={(e) => setFa(e.target.value)} />
            <div className="row">
              <input className="input flex-1" placeholder="Category (e.g., Eligibility)" value={fcat} onChange={(e) => setFcat(e.target.value)} />
              <button
                className="btn btn-brand"
                disabled={!fq.trim() || !fa.trim()}
                onClick={async () => {
                  await onSaveFaq({ question: fq, answer: fa, category: fcat, published: true });
                  setFq("");
                  setFa("");
                }}
              >
                <Plus size={16} /> Publish FAQ
              </button>
            </div>
          </div>
          {faqs.map((item) => (
            <div key={item.id} className="card row-between" style={{ alignItems: "flex-start" }}>
              <div className="flex-1 stack-xs">
                <div className="row-wrap">
                  <span className="fw-bold text-sm">{item.question}</span>
                  <span className="badge badge-brand">{item.category}</span>
                  <span className={`badge ${item.published ? "badge-safe" : "badge-normal"}`}>
                    {item.published ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="text-xs text-muted">{item.answer}</p>
              </div>
              <div className="row">
                <Switch
                  checked={item.published}
                  onChange={(v) => onSaveFaq({ question: item.question, answer: item.answer, category: item.category, published: v }, item.id)}
                />
                <button className="btn-icon" style={{ color: "var(--action)" }} onClick={() => onDeleteFaq(item.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === "reviews" && (
        <div className="stack">
          <div className="card stack-sm">
            <h3>Add Testimonial</h3>
            <div className="pill-grid-2">
              <input className="input" placeholder="Author name" value={rName} onChange={(e) => setRName(e.target.value)} />
              <input className="input" placeholder="City" value={rCity} onChange={(e) => setRCity(e.target.value)} />
            </div>
            <textarea className="textarea" placeholder="Testimonial message..." value={rMsg} onChange={(e) => setRMsg(e.target.value)} />
            <div className="row">
              <select className="select" style={{ width: 120 }} value={rRating} onChange={(e) => setRRating(Number(e.target.value))}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
              </select>
              <button
                className="btn btn-brand"
                disabled={!rName.trim() || !rMsg.trim()}
                onClick={async () => {
                  await onSaveReview({ authorName: rName, city: rCity, message: rMsg, rating: rRating, approved: true, featured: false });
                  setRName("");
                  setRCity("");
                  setRMsg("");
                }}
              >
                Add & Approve
              </button>
            </div>
          </div>
          {reviews.map((rev) => (
            <div key={rev.id} className="card row-between" style={{ alignItems: "flex-start" }}>
              <div className="flex-1 stack-xs">
                <div className="row-wrap">
                  <span className="fw-bold text-sm">{rev.authorName}</span>
                  <span className="text-xs text-muted">{rev.city}</span>
                  <span className="badge badge-urgent">★ {rev.rating}</span>
                  {rev.featured && <span className="badge badge-brand">Featured</span>}
                </div>
                <p className="text-xs text-muted">{rev.message}</p>
              </div>
              <div className="row">
                <button className="btn btn-outline btn-sm" onClick={() => onUpdateReview(rev.id, { approved: !rev.approved })}>
                  {rev.approved ? "Hide" : "Approve"}
                </button>
                <button className="btn-icon" onClick={() => onUpdateReview(rev.id, { featured: !rev.featured })} title="Feature">
                  <Star size={16} style={{ color: rev.featured ? "var(--urgent)" : "var(--muted)" }} />
                </button>
                <button className="btn-icon" style={{ color: "var(--action)" }} onClick={() => onDeleteReview(rev.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === "media" && (
        <div className="stack">
          <div className="card stack-sm">
            <h3>Add Media Banner / Post</h3>
            <input className="input" placeholder="Title" value={mTitle} onChange={(e) => setMTitle(e.target.value)} />
            <input className="input" placeholder="Image URL (https://...)" value={mUrl} onChange={(e) => setMUrl(e.target.value)} />
            <input className="input" placeholder="Caption (optional)" value={mCaption} onChange={(e) => setMCaption(e.target.value)} />
            <button
              className="btn btn-brand"
              disabled={!mTitle.trim() || !mUrl.trim()}
              onClick={async () => {
                await onSaveMedia({ title: mTitle, caption: mCaption, imageUrl: mUrl, published: true });
                setMTitle("");
                setMUrl("");
                setMCaption("");
              }}
            >
              <ImageIcon size={16} /> Publish Media
            </button>
          </div>
          <div className="admin-grid-2">
            {media.map((m) => (
              <div key={m.id} className="card stack-sm">
                <img src={m.imageUrl} alt={m.title} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 10 }} />
                <div className="row-between">
                  <div>
                    <div className="fw-bold text-sm">{m.title}</div>
                    <div className="text-xs text-muted">{m.caption}</div>
                  </div>
                  <div className="row">
                    <a className="btn-icon" href={m.imageUrl} target="_blank" rel="noreferrer">
                      <ExternalLink size={15} />
                    </a>
                    <button className="btn-icon" style={{ color: "var(--action)" }} onClick={() => onDeleteMedia(m.id)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Blood Donation Camps / Drives Manager */}
      <div className="card stack-sm">
        <h3>Blood Donation Camps & Drives ({bloodCamps.length})</h3>
        <div className="admin-grid-2">
          <input className="input" placeholder="Camp title *" value={campTitle} onChange={(e) => setCampTitle(e.target.value)} />
          <input className="input" placeholder="Organizer / NGO / Hospital *" value={campOrg} onChange={(e) => setCampOrg(e.target.value)} />
          <input className="input" placeholder="City *" value={campCity} onChange={(e) => setCampCity(e.target.value)} />
          <input className="input" placeholder="Venue / Ground *" value={campVenue} onChange={(e) => setCampVenue(e.target.value)} />
          <input className="input" type="date" value={campDate} onChange={(e) => setCampDate(e.target.value)} />
          <input className="input" placeholder="Time range" value={campTime} onChange={(e) => setCampTime(e.target.value)} />
          <input className="input" placeholder="Contact phone" value={campPhone} onChange={(e) => setCampPhone(e.target.value)} />
          <button
            className="btn btn-safe"
            disabled={!campTitle.trim() || !campCity.trim() || !campVenue.trim()}
            onClick={async () => {
              await onSaveCamp({
                title: campTitle,
                organizer: campOrg || "Rakhtsetu Drive",
                city: campCity,
                venue: campVenue,
                date: campDate,
                timeRange: campTime,
                targetUnits: 100,
                contactPhone: campPhone,
              });
              setCampTitle("");
              setCampOrg("");
              setCampVenue("");
              setCampPhone("");
              onToast("Blood camp published!");
            }}
          >
            <Plus size={15} /> Publish Blood Camp
          </button>
        </div>
        {bloodCamps.length > 0 && (
          <div className="stack-xs">
            {bloodCamps.map((c) => (
              <div key={c.id} className="banner banner-safe row-between">
                <div>
                  <div className="fw-bold text-sm">{c.title}</div>
                  <div className="text-xs text-muted">
                    {c.organizer} · {c.venue}, {c.city} · {c.date} · {c.rsvpCount || 0} RSVP
                  </div>
                </div>
                <button className="btn-icon" style={{ color: "var(--action)" }} onClick={() => onDeleteCamp(c.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== 7. NOTIFICATIONS, OTP & INTEGRATIONS ==================== */
const NotificationsTab: React.FC<Props> = ({ integrations, siteConfig, onSaveIntegrations, onSaveConfig, onToast }) => {
  const [draft, setDraft] = useState<IntegrationSettings>(integrations);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setDraft(integrations);
  }, [integrations]);

  const sendTestWebhook = async () => {
    if (!draft.webhookUrl.trim()) {
      onToast("Enter a Webhook URL first (Discord, Slack, Zapier, or custom endpoint).");
      return;
    }
    setTesting(true);
    try {
      const res = await fetch(draft.webhookUrl.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "Rakhtsetu Admin",
          event: "TEST_ALERT",
          adminAlertEmail: draft.adminAlertEmail,
          timestamp: new Date().toISOString(),
          message: "Test notification from Rakhtsetu Admin Dashboard.",
        }),
      });
      if (res.ok) onToast("Test webhook delivered successfully!");
      else onToast(`Webhook returned HTTP ${res.status}.`);
    } catch (e: unknown) {
      onToast(e instanceof Error ? `Webhook test failed: ${e.message}` : "Webhook test failed.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="stack">
      <div className="admin-topbar">
        <div>
          <h1 style={{ fontSize: 26 }}>Notifications, OTP & Integrations</h1>
          <p className="text-sm text-muted">Configure alert rules, webhooks, and verification settings</p>
        </div>
        <button className="btn btn-brand" onClick={() => onSaveIntegrations(draft)}>
          Save Settings
        </button>
      </div>

      <div className="admin-grid-2">
        <div className="card stack-sm">
          <h3>Webhook & Alert Email</h3>
          <label className="field">
            <span className="field-label">Admin Alert Email</span>
            <input
              className="input"
              type="email"
              value={draft.adminAlertEmail}
              onChange={(e) => setDraft({ ...draft, adminAlertEmail: e.target.value })}
            />
          </label>
          <label className="field">
            <span className="field-label">Webhook URL (Slack / Discord / Zapier / API)</span>
            <input
              className="input"
              placeholder="https://hooks.example.com/..."
              value={draft.webhookUrl}
              onChange={(e) => setDraft({ ...draft, webhookUrl: e.target.value })}
            />
          </label>
          <button className="btn btn-outline btn-full" disabled={testing} onClick={sendTestWebhook}>
            <Send size={15} /> {testing ? "Sending..." : "Send Test Webhook Alert"}
          </button>
          <p className="text-xs text-muted">
            Tip: Direct SMTP emails require a backend mail service (e.g., Cloud Function + Mailgun/Resend on Blaze plan). Webhooks work immediately with Zapier/Make/Discord.
          </p>
        </div>

        <div className="card stack-sm">
          <h3>Alert & Verification Toggles</h3>
          <div className="row-between">
            <span className="text-sm">Alert admin on new requests</span>
            <Switch checked={draft.alertOnNewRequest} onChange={(v) => setDraft({ ...draft, alertOnNewRequest: v })} />
          </div>
          <div className="row-between">
            <span className="text-sm">Alert user on approve / reject</span>
            <Switch checked={draft.alertOnStatusChange} onChange={(v) => setDraft({ ...draft, alertOnStatusChange: v })} />
          </div>
          <div className="row-between">
            <span className="text-sm">OTP phone verification flag</span>
            <Switch checked={draft.otpVerificationEnabled} onChange={(v) => setDraft({ ...draft, otpVerificationEnabled: v })} />
          </div>
          <hr className="divider" />
          <div className="row-between">
            <span className="text-sm">Emergency popup alerts</span>
            <Switch
              checked={siteConfig.emergencyPopupAlertsEnabled}
              onChange={(v) => onSaveConfig({ ...siteConfig, emergencyPopupAlertsEnabled: v })}
            />
          </div>
          <div className="row-between">
            <span className="text-sm">Auto-expand radius (75 km)</span>
            <Switch
              checked={siteConfig.autoExpandRadius}
              onChange={(v) => onSaveConfig({ ...siteConfig, autoExpandRadius: v })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== SHARED MODALS ==================== */
const UserFormModal: React.FC<{
  title: string;
  submitLabel: string;
  initial?: UserProfile;
  onClose: () => void;
  onSubmit: (data: UserFormData) => Promise<void>;
}> = ({ title, submitLabel, initial, onClose, onSubmit }) => {
  const [role, setRole] = useState<UserRole>(initial && initial.role !== "ADMIN" ? initial.role : "DONOR");
  const [displayName, setDisplayName] = useState(initial?.displayName || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [bloodGroup, setBloodGroup] = useState(initial?.bloodGroup || "O+");
  const [sex, setSex] = useState<BiologicalSex>(
    initial?.biologicalSex && initial.biologicalSex !== "UNSET" ? initial.biologicalSex : "MALE"
  );
  const [city, setCity] = useState(initial?.city || "");
  const [lat, setLat] = useState(initial?.latitude || 0);
  const [lon, setLon] = useState(initial?.longitude || 0);
  const [available, setAvailable] = useState(initial ? initial.available : true);
  const [verified, setVerified] = useState(initial ? initial.verified : true);
  const [hospitalAddress, setHospitalAddress] = useState(initial?.hospitalAddress || "");
  const [hospitalLicense, setHospitalLicense] = useState(initial?.hospitalLicense || "");
  const [busy, setBusy] = useState(false);
  const [showCity, setShowCity] = useState(false);

  const isHospital = role === "HOSPITAL";
  const canSubmit = !busy && displayName.trim().length >= 2 && Boolean(city) && lat !== 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h3>{title}</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="text-xs text-muted">
          Manual user directory profile (Google Auth login account alag UID par banta hai).
        </div>
        <div className="pill-grid-3">
          {(["DONOR", "PATIENT", "HOSPITAL"] as UserRole[]).map((r) => (
            <button key={r} className={`pill ${role === r ? "selected" : ""}`} onClick={() => setRole(r)}>
              {ROLE_LABELS[r]}
            </button>
          ))}
        </div>
        <input className="input" placeholder="Full name / Hospital name *" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <input className="input" type="email" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="tel" placeholder="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button className="btn btn-outline btn-full" onClick={() => setShowCity(true)}>
          <MapPin size={16} /> {city || "Choose city *"}
        </button>
        {isHospital ? (
          <>
            <input
              className="input"
              placeholder="Hospital full address / area"
              value={hospitalAddress}
              onChange={(e) => setHospitalAddress(e.target.value)}
            />
            <input
              className="input"
              placeholder="Blood bank / hospital license no. (e.g. CG/BB/2026/0001)"
              value={hospitalLicense}
              onChange={(e) => setHospitalLicense(e.target.value)}
            />
          </>
        ) : (
          <>
            <div className="pill-grid-4">
              {BLOOD_GROUPS.map((bg) => (
                <button key={bg} className={`pill ${bloodGroup === bg ? "selected" : ""}`} onClick={() => setBloodGroup(bg)}>
                  {bg}
                </button>
              ))}
            </div>
            <div className="pill-grid-3">
              <button className={`pill ${sex === "MALE" ? "selected" : ""}`} onClick={() => setSex("MALE")}>Male</button>
              <button className={`pill ${sex === "FEMALE" ? "selected" : ""}`} onClick={() => setSex("FEMALE")}>Female</button>
              <button className={`pill ${sex === "OTHER" ? "selected" : ""}`} onClick={() => setSex("OTHER")}>Other</button>
            </div>
            <div className="row-between">
              <span className="text-sm">Available to donate</span>
              <Switch checked={available} onChange={setAvailable} />
            </div>
          </>
        )}
        <div className="row-between">
          <span className="text-sm">Verified account</span>
          <Switch checked={verified} onChange={setVerified} />
        </div>
        <div className="row">
          <button className="btn btn-outline flex-1" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-brand flex-1"
            disabled={!canSubmit}
            onClick={async () => {
              setBusy(true);
              try {
                await onSubmit({
                  displayName: displayName.trim(),
                  email: email.trim(),
                  phone: phone.trim(),
                  role,
                  bloodGroup: isHospital ? "" : bloodGroup,
                  biologicalSex: isHospital ? "UNSET" : sex,
                  city,
                  latitude: lat,
                  longitude: lon,
                  available: isHospital ? false : available,
                  verified,
                  hospitalAddress: isHospital ? hospitalAddress.trim() : undefined,
                  hospitalLicense: isHospital ? hospitalLicense.trim() : undefined,
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving..." : submitLabel}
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

const AddInventoryModal: React.FC<{
  onClose: () => void;
  onSave: (data: {
    hospitalName: string;
    city: string;
    latitude: number;
    longitude: number;
    bloodGroup: string;
    component: BloodComponent;
    unitsAvailable: number;
  }) => Promise<void>;
}> = ({ onClose, onSave }) => {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [lat, setLat] = useState(0);
  const [lon, setLon] = useState(0);
  const [bg, setBg] = useState("O+");
  const [comp, setComp] = useState<BloodComponent>("WHOLE_BLOOD");
  const [units, setUnits] = useState(5);
  const [showCity, setShowCity] = useState(false);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <h3>Add Inventory Record</h3>
        <input className="input" placeholder="Hospital / blood bank name *" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-outline btn-full" onClick={() => setShowCity(true)}>
          <MapPin size={16} /> {city || "Choose city *"}
        </button>
        <div className="pill-grid-4">
          {BLOOD_GROUPS.map((g) => (
            <button key={g} className={`pill ${bg === g ? "selected" : ""}`} onClick={() => setBg(g)}>{g}</button>
          ))}
        </div>
        <div className="pill-grid-2">
          {COMPONENT_OPTIONS.map((c) => (
            <button key={c.value} className={`pill ${comp === c.value ? "selected" : ""}`} onClick={() => setComp(c.value)}>
              {c.short}
            </button>
          ))}
        </div>
        <input className="input" type="number" min={0} max={500} value={units} onChange={(e) => setUnits(Number(e.target.value))} />
        <div className="row">
          <button className="btn btn-outline flex-1" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-brand flex-1"
            disabled={name.trim().length < 2 || !city || lat === 0}
            onClick={() => onSave({ hospitalName: name.trim(), city, latitude: lat, longitude: lon, bloodGroup: bg, component: comp, unitsAvailable: units })}
          >
            Save Record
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
