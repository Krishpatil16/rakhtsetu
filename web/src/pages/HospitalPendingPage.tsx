import React, { useState } from "react";
import { motion } from "framer-motion";
import { Building2, Clock, LogOut, MapPin, Phone, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { getHospitalAccessStatus, UserProfile } from "../lib/types";
import { LanguageSwitcher, useLang } from "../lib/i18n";
import { ThemeMode, ThemeToggle } from "../components/ThemeToggle";
import { EASE_OUT } from "../components/Motion";

interface Props {
  profile: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onResubmit: (data: { hospitalAddress: string; hospitalLicense: string; phone: string }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const HospitalPendingPage: React.FC<Props> = ({ profile, theme, onToggleTheme, onResubmit, onSignOut }) => {
  const { t } = useLang();
  const status = getHospitalAccessStatus(profile);
  const isRejected = status === "REJECTED";
  const [editing, setEditing] = useState(isRejected);
  const [address, setAddress] = useState(profile.hospitalAddress || "");
  const [license, setLicense] = useState(profile.hospitalLicense || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await onResubmit({ hospitalAddress: address, hospitalLicense: license, phone });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container-narrow stack" style={{ minHeight: "100vh", justifyContent: "center", paddingTop: 32 }}>
      <div className="row-between">
        <div className="row" style={{ gap: 10 }}>
          <img src="/assets/logo.png" alt="Rakhtsetu" style={{ width: 34, height: 34, borderRadius: 10 }} />
          <span className="font-display fw-bold" style={{ color: "var(--brand)", fontSize: 18 }}>
            Rakhtsetu Hospital Portal
          </span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <LanguageSwitcher compact />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
        </div>
      </div>

      <motion.div
        className="card stack"
        style={{ borderColor: isRejected ? "var(--action)" : "var(--urgent)", padding: 28 }}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
      >
        <div style={{ display: "grid", placeItems: "center", textAlign: "center", gap: 12 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              background: isRejected ? "var(--action-soft)" : "var(--urgent-soft)",
              color: isRejected ? "var(--action)" : "var(--urgent)",
              display: "grid",
              placeItems: "center",
            }}
          >
            {isRejected ? <XCircle size={34} /> : <Clock size={34} />}
          </div>
          <span className={`badge ${isRejected ? "badge-critical" : "badge-urgent"}`}>
            {isRejected ? "Verification Rejected" : t("pendingBadge")}
          </span>
          <h1 style={{ fontSize: 24 }}>
            {isRejected ? "Changes Needed for Approval" : t("pendingTitle")}
          </h1>
          <p className="text-sm text-muted" style={{ maxWidth: 440, lineHeight: 1.55 }}>
            {isRejected
              ? "Admin ne aapki hospital verification request reject ki hai. Details update karke dobara submit karein."
              : t("pendingSub")}
          </p>
        </div>

        {isRejected && profile.hospitalAdminNote && (
          <div className="banner banner-action">
            <ShieldAlert size={18} style={{ color: "var(--action)", flexShrink: 0 }} />
            <div className="text-sm">
              <strong>Admin Note:</strong> {profile.hospitalAdminNote}
            </div>
          </div>
        )}

        <div className="card stack-xs" style={{ background: "var(--surface-variant)", border: "none" }}>
          <div className="row text-sm">
            <Building2 size={16} style={{ color: "var(--brand)" }} />
            <strong>{profile.displayName}</strong>
          </div>
          <div className="row text-xs text-muted">
            <MapPin size={14} /> {profile.hospitalAddress ? `${profile.hospitalAddress}, ` : ""}
            {profile.city}
          </div>
          <div className="row text-xs text-muted">
            <Phone size={14} /> {profile.phone || "—"}
          </div>
          <div className="row text-xs text-muted">
            <ShieldCheck size={14} /> License: {profile.hospitalLicense || "Not provided"}
          </div>
        </div>

        {editing ? (
          <div className="stack-sm">
            <label className="field">
              <span className="field-label">Full Hospital Address / Area</span>
              <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g., Sector 9, Main Road" />
            </label>
            <label className="field">
              <span className="field-label">Blood Bank / Hospital License No.</span>
              <input className="input" value={license} onChange={(e) => setLicense(e.target.value)} placeholder="e.g., CG/BB/2024/0012" />
            </label>
            <label className="field">
              <span className="field-label">Phone Number</span>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <div className="row">
              {!isRejected && (
                <button className="btn btn-outline flex-1" onClick={() => setEditing(false)}>Cancel</button>
              )}
              <button
                className="btn btn-brand flex-1"
                disabled={saving || address.trim().length < 5 || phone.replace(/\D/g, "").length < 10}
                onClick={handleSubmit}
              >
                {saving ? "Submitting..." : isRejected ? "Resubmit for Verification" : "Update Details"}
              </button>
            </div>
          </div>
        ) : (
          <div className="row">
            <button className="btn btn-outline flex-1" onClick={() => setEditing(true)}>
              Update License / Address
            </button>
          </div>
        )}

        <div className="row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--outline)" }}>
          <span className="text-xs text-muted row" style={{ gap: 6 }}>
            <span className="live-dot" /> Live status check active
          </span>
          <motion.button whileTap={{ scale: 0.96 }} className="btn btn-ghost btn-sm" onClick={onSignOut}>
            <LogOut size={15} /> Sign out
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};
