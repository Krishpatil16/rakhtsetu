import React, { useEffect, useState } from "react";
import { Award, Bell, Download, History, LocateFixed, LogOut, MapPin, Plus, QrCode, Save, ShieldCheck, Trash2 } from "lucide-react";
import {
  AppNotification,
  BiologicalSex,
  BLOOD_GROUPS,
  BloodComponent,
  BloodRequest,
  DonationRecord,
  DonationRequest,
  UserProfile,
  UserRole,
} from "../lib/types";
import { daysRemainingToDonate, formatShortDate, relativeTime } from "../lib/bloodEngine";
import { LanguageSwitcher, useLang } from "../lib/i18n";
import { nearestCity } from "../data/cities";
import { BloodDrop } from "../components/BloodDrop";
import { CityPickerModal } from "../components/CityPickerModal";
import { PrivacyModal } from "../components/PrivacyModal";
import { DonorCardModal, downloadDonationCertificate } from "../components/DonorCardModal";

interface Props {
  profile: UserProfile;
  notifications: AppNotification[];
  myRequests: BloodRequest[];
  myDonationRequests?: DonationRequest[];
  donations: DonationRecord[];
  busy: boolean;
  onSaveProfile: (data: {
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
  }) => Promise<void>;
  onMarkRead: (id: string) => Promise<void>;
  onAddDonation: (data: {
    hospitalName: string;
    city: string;
    bloodGroup: string;
    component: BloodComponent;
    units: number;
    donatedAtMillis: number;
    notes: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const ProfilePage: React.FC<Props> = ({
  profile,
  notifications,
  myRequests,
  myDonationRequests = [],
  donations,
  busy,
  onSaveProfile,
  onMarkRead,
  onAddDonation,
  onSignOut,
  onDeleteAccount,
  onToast,
}) => {
  const { t } = useLang();
  const [tab, setTab] = useState<"settings" | "alerts" | "history">("settings");
  const [displayName, setDisplayName] = useState(profile.displayName || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [hospitalAddress, setHospitalAddress] = useState(profile.hospitalAddress || "");
  const [hospitalLicense, setHospitalLicense] = useState(profile.hospitalLicense || "");
  const [role, setRole] = useState<UserRole>(profile.role === "ADMIN" ? "PATIENT" : profile.role);
  const [bloodGroup, setBloodGroup] = useState(profile.bloodGroup || "");
  const [sex, setSex] = useState<BiologicalSex>(profile.biologicalSex || "UNSET");
  const [city, setCity] = useState(profile.city || "");
  const [lat, setLat] = useState(profile.latitude || 0);
  const [lon, setLon] = useState(profile.longitude || 0);
  const [available, setAvailable] = useState(profile.available);
  const [lastDateMillis, setLastDateMillis] = useState(profile.lastDonationDateMillis || 0);
  const [lastComponent, setLastComponent] = useState<BloodComponent>(
    (profile.lastDonationComponent as BloodComponent) || "WHOLE_BLOOD"
  );
  const [notifyEmergency, setNotifyEmergency] = useState(profile.notifyEmergency);
  const [showCity, setShowCity] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showDonorCard, setShowDonorCard] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [showLog, setShowLog] = useState(false);
  const [logHospital, setLogHospital] = useState("");
  const [logDate, setLogDate] = useState(new Date().toISOString().split("T")[0]);
  const [logNotes, setLogNotes] = useState("");

  // Keep local form synchronized if profile updates remotely (e.g., from Android app or Admin)
  useEffect(() => {
    setDisplayName(profile.displayName || "");
    setPhone(profile.phone || "");
    setHospitalAddress(profile.hospitalAddress || "");
    setHospitalLicense(profile.hospitalLicense || "");
    setRole(profile.role === "ADMIN" ? "PATIENT" : profile.role);
    setBloodGroup(profile.bloodGroup || "");
    setSex(profile.biologicalSex || "UNSET");
    setCity(profile.city || "");
    setLat(profile.latitude || 0);
    setLon(profile.longitude || 0);
    setAvailable(profile.available);
    setLastDateMillis(profile.lastDonationDateMillis || 0);
    setLastComponent((profile.lastDonationComponent as BloodComponent) || "WHOLE_BLOOD");
    setNotifyEmergency(profile.notifyEmergency);
  }, [profile.userId, profile.updatedAt?.toMillis?.()]);

  const isHospital = role === "HOSPITAL";
  const daysLeft = daysRemainingToDonate(lastDateMillis, sex, lastDateMillis > 0 ? lastComponent : null);
  const waiting = daysLeft > 0;

  const useGps = () => {
    if (!navigator.geolocation) {
      onToast("GPS not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = nearestCity(pos.coords.latitude, pos.coords.longitude);
        setLat(pos.coords.latitude);
        setLon(pos.coords.longitude);
        setCity(c.name);
        onToast(`Exact GPS updated near ${c.name}.`);
      },
      () => onToast("Location permission denied. Pick your city manually.")
    );
  };

  const exportMyDataJson = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      source: "Rakhtsetu India (DPDP Act 2023 Self-Export)",
      profile: {
        displayName: profile.displayName,
        email: profile.email,
        phone: profile.phone,
        role: profile.role,
        bloodGroup: profile.bloodGroup,
        biologicalSex: profile.biologicalSex,
        city: profile.city,
        available: profile.available,
        lastDonationDateMillis: profile.lastDonationDateMillis,
      },
      myBloodRequests: myRequests.map((r) => ({
        id: r.id,
        bloodGroup: r.bloodGroup,
        component: r.component,
        units: r.units,
        hospitalName: r.hospitalName,
        city: r.city,
        status: r.status,
        priority: r.priority,
      })),
      myDonationBookings: myDonationRequests.map((d) => ({
        id: d.id,
        hospitalName: d.hospitalName,
        bloodGroup: d.bloodGroup,
        preferredDate: d.preferredDate,
        preferredSlot: d.preferredSlot,
        status: d.status,
      })),
      donationsLogged: donations.map((d) => ({
        id: d.id,
        hospitalName: d.hospitalName,
        bloodGroup: d.bloodGroup,
        component: d.component,
        units: d.units,
        donatedAt: formatShortDate(d.donatedAtMillis),
      })),
      notificationsCount: notifications.length,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rakhtsetu-my-data-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast("Your data bundle (JSON) downloaded.");
  };

  return (
    <div className="container stack">
      <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
        <div>
          <h1 style={{ color: "var(--brand)", fontSize: 28 }}>{t("profileTitle")}</h1>
          <p className="text-xs text-muted">
            {isHospital ? "Verified Hospital Blood Bank Portal" : profile.email || "Manage eligibility, phone & alerts"}
          </p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <LanguageSwitcher compact />
          {!isHospital && (
            <button className="btn btn-brand btn-sm" onClick={() => setShowDonorCard(true)}>
              <QrCode size={16} /> Donor Card
            </button>
          )}
        </div>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === "settings" ? "active" : ""}`} onClick={() => setTab("settings")}>
          Settings
        </button>
        <button className={`tab ${tab === "alerts" ? "active" : ""}`} onClick={() => setTab("alerts")}>
          Alerts ({notifications.filter((n) => !n.read).length})
        </button>
        <button className={`tab ${tab === "history" ? "active" : ""}`} onClick={() => setTab("history")}>
          History
        </button>
      </div>

      {tab === "settings" && (
        <div className="stack">
          <label className="field">
            <span className="field-label">{isHospital ? "Hospital name" : "Full name"}</span>
            <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Phone number (10 digits)</span>
            <input className="input" type="tel" maxLength={15} value={phone} onChange={(e) => setPhone(e.target.value)} />
            <span className="field-hint">Stored privately — shared mutually only after accepting a request.</span>
          </label>

          {isHospital && (
            <div className="card stack-sm" style={{ borderColor: profile.verified ? "var(--safe)" : "var(--urgent)" }}>
              <div className="row-between">
                <span className="fw-bold text-sm">Hospital Blood Bank Details</span>
                <span className={`badge ${profile.verified ? "badge-safe" : "badge-urgent"}`}>
                  {profile.verified ? "Verified Blood Bank" : "Pending Verification"}
                </span>
              </div>
              <label className="field">
                <span className="field-label">Full Address / Area</span>
                <input
                  className="input"
                  value={hospitalAddress}
                  onChange={(e) => setHospitalAddress(e.target.value)}
                  placeholder="e.g., Sector 9, Junwani Road"
                />
              </label>
              <label className="field">
                <span className="field-label">Blood Bank / Hospital License No.</span>
                <input
                  className="input"
                  value={hospitalLicense}
                  onChange={(e) => setHospitalLicense(e.target.value)}
                  placeholder="e.g., CG/BB/2026/0001"
                />
              </label>
            </div>
          )}

          {!isHospital && (
            <>
              <div className="field">
                <span className="field-label">Role</span>
                <div className="pill-grid-2">
                  <button className={`pill ${role === "DONOR" ? "selected-safe" : ""}`} onClick={() => setRole("DONOR")}>
                    Donor
                  </button>
                  <button className={`pill ${role === "PATIENT" ? "selected" : ""}`} onClick={() => setRole("PATIENT")}>
                    Patient
                  </button>
                </div>
              </div>

              <div className="field">
                <span className="field-label">Blood group</span>
                <div className="pill-grid-4">
                  {BLOOD_GROUPS.map((bg) => (
                    <button key={bg} className={`pill ${bloodGroup === bg ? "selected" : ""}`} onClick={() => setBloodGroup(bg)}>
                      {bg}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <span className="field-label">Biological sex (NBTC deferral gap)</span>
                <div className="pill-grid-3">
                  <button className={`pill ${sex === "MALE" ? "selected" : ""}`} onClick={() => setSex("MALE")}>
                    Male (90d)
                  </button>
                  <button className={`pill ${sex === "FEMALE" ? "selected" : ""}`} onClick={() => setSex("FEMALE")}>
                    Female (120d)
                  </button>
                  <button className={`pill ${sex === "OTHER" ? "selected" : ""}`} onClick={() => setSex("OTHER")}>
                    Other
                  </button>
                </div>
              </div>

              <div className="card stack-sm" style={{ background: waiting ? "var(--urgent-soft)" : "var(--safe-soft)", border: "none" }}>
                <div className={`fw-bold text-sm ${waiting ? "text-urgent" : "text-safe"}`}>
                  {waiting ? `Waiting period: ${daysLeft} days left` : lastDateMillis > 0 ? "Eligible to donate again" : "No past donation recorded — eligible"}
                </div>
                <label className="field">
                  <span className="text-xs text-muted">Last donation date</span>
                  <input
                    type="date"
                    className="input"
                    max={new Date().toISOString().split("T")[0]}
                    value={lastDateMillis > 0 ? new Date(lastDateMillis).toISOString().split("T")[0] : ""}
                    onChange={(e) => setLastDateMillis(e.target.value ? new Date(e.target.value).getTime() : 0)}
                  />
                </label>
                {lastDateMillis > 0 && (
                  <div className="pill-grid-2">
                    <button
                      className={`pill ${lastComponent === "WHOLE_BLOOD" ? "selected" : ""}`}
                      onClick={() => setLastComponent("WHOLE_BLOOD")}
                    >
                      Whole Blood
                    </button>
                    <button
                      className={`pill ${lastComponent === "PLATELETS" ? "selected" : ""}`}
                      onClick={() => setLastComponent("PLATELETS")}
                    >
                      Platelets (SDP)
                    </button>
                  </div>
                )}
                <div className="row-between">
                  <div>
                    <div className="fw-bold text-sm">Available to donate</div>
                    <div className="text-xs text-muted">
                      {waiting ? "Locked during NBTC waiting period." : "Show me to nearby compatible patients."}
                    </div>
                  </div>
                  <button
                    className={`switch ${available && !waiting ? "on" : ""}`}
                    disabled={waiting || !bloodGroup}
                    onClick={() => setAvailable((v) => !v)}
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="row">
            <button className="btn btn-outline flex-1" onClick={() => setShowCity(true)}>
              <MapPin size={17} /> {city || "Choose city"}
            </button>
            <button className="btn btn-outline" onClick={useGps}>
              <LocateFixed size={17} /> GPS
            </button>
          </div>

          <div className="card row-between">
            <div>
              <div className="fw-bold text-sm">Urgent blood alerts</div>
              <div className="text-xs text-muted">Receive alerts for nearby matching requests</div>
            </div>
            <button className={`switch ${notifyEmergency ? "on" : ""}`} onClick={() => setNotifyEmergency((v) => !v)}>
              <span className="switch-thumb" />
            </button>
          </div>

          <button
            className="btn btn-brand btn-lg btn-full"
            disabled={busy}
            onClick={() =>
              onSaveProfile({
                displayName: displayName.trim(),
                phone: phone.trim(),
                role,
                bloodGroup,
                biologicalSex: sex,
                city,
                latitude: lat,
                longitude: lon,
                available: available && !waiting,
                lastDonationDateMillis: lastDateMillis,
                lastDonationComponent: lastDateMillis > 0 ? lastComponent : "",
                onboardingCompleted: true,
                notifyEmergency,
                notifySms: profile.notifySms,
                hospitalAddress: isHospital ? hospitalAddress.trim() : undefined,
                hospitalLicense: isHospital ? hospitalLicense.trim() : undefined,
              })
            }
          >
            <Save size={18} /> {busy ? "Saving..." : "Save profile"}
          </button>

          <div className="pill-grid-2">
            <button className="btn btn-outline" onClick={() => setShowPrivacy(true)}>
              <ShieldCheck size={16} /> Privacy Policy
            </button>
            <button className="btn btn-outline" onClick={onSignOut}>
              <LogOut size={16} /> Sign out
            </button>
          </div>

          <div className="card stack-sm" style={{ borderColor: "var(--outline-strong)" }}>
            <div className="row" style={{ gap: 8 }}>
              <ShieldCheck size={17} style={{ color: "var(--brand)" }} />
              <div className="fw-bold text-sm">Your Data & DPDP Privacy Controls</div>
            </div>
            <p className="text-xs text-muted">
              India DPDP Act 2023 ke tahat aap apna sara personal data kabhi bhi download ya permanently delete kar sakte hain.
            </p>
            <div className="pill-grid-2">
              <button className="btn btn-outline btn-sm" onClick={exportMyDataJson}>
                <Download size={15} /> Download My Data
              </button>
              {onDeleteAccount && (
                <button
                  className="btn btn-outline btn-sm"
                  style={{ color: "var(--action)", borderColor: "var(--action)" }}
                  onClick={() => {
                    setDeleteConfirmText("");
                    setShowDeleteModal(true);
                  }}
                >
                  <Trash2 size={15} /> Delete Account
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "alerts" && (
        <div className="stack-sm">
          {notifications.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Bell size={24} />
              </div>
              <div className="fw-bold">No alerts yet</div>
              <p className="text-xs text-muted">Updates about your requests appear here.</p>
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                className="card stack-xs"
                style={{
                  textAlign: "left",
                  width: "100%",
                  background: n.read ? "var(--surface)" : "var(--brand-soft)",
                }}
                onClick={() => !n.read && onMarkRead(n.id)}
              >
                <div className="row-between" style={{ width: "100%" }}>
                  <span className="fw-bold text-sm">{n.title}</span>
                  <span className="text-xs text-muted">{relativeTime(n.createdAt)}</span>
                </div>
                <p className="text-xs text-muted">{n.body}</p>
              </button>
            ))
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="stack">
          {!isHospital && (
            <button className="btn btn-outline btn-full" onClick={() => setShowLog(true)}>
              <Plus size={17} /> Log past donation
            </button>
          )}

          <h3>{isHospital ? `Blood bank & shortage requests (${myRequests.length})` : `Your requests (${myRequests.length})`}</h3>
          {myRequests.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <History size={24} />
              </div>
              <div className="fw-bold">No requests posted</div>
            </div>
          ) : (
            <div className="stack-sm">
              {myRequests.map((r) => (
                <div key={r.id} className="card row">
                  <BloodDrop group={r.bloodGroup} size={42} highlight={false} />
                  <div className="flex-1">
                    <div className="fw-bold text-sm">{r.hospitalName}</div>
                    <div className="text-xs text-muted">
                      {r.units}u · {r.city} · {relativeTime(r.createdAt)}
                    </div>
                  </div>
                  <span className="badge badge-brand">{r.status}</span>
                </div>
              ))}
            </div>
          )}

          {!isHospital && (
            <>
              <h3>Donations logged ({donations.length})</h3>
              {donations.length === 0 ? (
                <p className="text-sm text-muted">No donations logged yet.</p>
              ) : (
                <div className="stack-sm">
                  {donations.map((d) => (
                    <div key={d.id} className="card row">
                      <BloodDrop group={d.bloodGroup} size={42} />
                      <div className="flex-1">
                        <div className="fw-bold text-sm">{d.hospitalName}</div>
                        <div className="text-xs text-muted">
                          {d.units}u · {d.city} · {formatShortDate(d.donatedAtMillis)}
                        </div>
                      </div>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          await downloadDonationCertificate(profile, d);
                          onToast("E-Certificate downloaded!");
                        }}
                        title="Download appreciation certificate"
                      >
                        <Award size={15} /> Certificate
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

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

      {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} />}

      {showDonorCard && (
        <DonorCardModal
          profile={profile}
          donationsCount={donations.length}
          onClose={() => setShowDonorCard(false)}
          onToast={onToast}
        />
      )}

      {showDeleteModal && onDeleteAccount && (
        <div className="modal-backdrop" onClick={() => !deletingAccount && setShowDeleteModal(false)}>
          <div className="modal stack" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ color: "var(--action)" }}>Delete Account & Erase Data</h3>
            <p className="text-xs text-muted">
              Yeh aapka profile, donor listing, notifications, history, aur uncompleted bookings permanently delete kar dega. Yeh action undo nahi ho sakta.
            </p>
            <label className="field">
              <span className="field-label">Confirm karne ke liye <strong>DELETE</strong> likhein</span>
              <input
                className="input"
                placeholder="Type DELETE"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
              />
            </label>
            <div className="row">
              <button className="btn btn-outline flex-1" disabled={deletingAccount} onClick={() => setShowDeleteModal(false)}>
                Cancel
              </button>
              <button
                className="btn btn-action flex-1"
                disabled={deletingAccount || deleteConfirmText.trim() !== "DELETE"}
                onClick={async () => {
                  setDeletingAccount(true);
                  try {
                    await onDeleteAccount();
                  } catch (e: unknown) {
                    onToast(e instanceof Error ? e.message : "Account delete failed.");
                  } finally {
                    setDeletingAccount(false);
                    setShowDeleteModal(false);
                  }
                }}
              >
                {deletingAccount ? "Deleting..." : "Erase Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showLog && (
        <div className="modal-backdrop" onClick={() => setShowLog(false)}>
          <div className="modal stack" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3>Log past donation</h3>
            <input className="input" placeholder="Hospital / blood bank" value={logHospital} onChange={(e) => setLogHospital(e.target.value)} />
            <input type="date" className="input" max={new Date().toISOString().split("T")[0]} value={logDate} onChange={(e) => setLogDate(e.target.value)} />
            <input className="input" placeholder="Notes (optional)" value={logNotes} onChange={(e) => setLogNotes(e.target.value)} />
            <div className="row">
              <button className="btn btn-outline flex-1" onClick={() => setShowLog(false)}>
                Cancel
              </button>
              <button
                className="btn btn-brand flex-1"
                disabled={logHospital.trim().length < 2}
                onClick={async () => {
                  await onAddDonation({
                    hospitalName: logHospital.trim(),
                    city: profile.city || "India",
                    bloodGroup: profile.bloodGroup || "O+",
                    component: "WHOLE_BLOOD",
                    units: 1,
                    donatedAtMillis: new Date(logDate).getTime(),
                    notes: logNotes.trim(),
                  });
                  setLogHospital("");
                  setLogNotes("");
                  setShowLog(false);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
