import React, { useMemo, useState } from "react";
import { BadgeCheck, Building2, Globe, LocateFixed, MapPin, Minus, Plus, Search, Users, X } from "lucide-react";
import {
  BLOOD_GROUPS,
  BloodComponent,
  COMPONENT_OPTIONS,
  EmergencyPriority,
  HospitalEntry,
  PRIORITY_OPTIONS,
  RequestTargetScope,
} from "../lib/types";
import { nearestCity } from "../data/cities";
import { fetchLiveOsmHospitals, getNearbyHospitals } from "../data/hospitals";
import { computeFraudSignals } from "../lib/bloodEngine";
import { CityPickerModal } from "./CityPickerModal";
import { ModalShell } from "./Motion";

interface Props {
  defaultCity: string;
  defaultLat: number;
  defaultLon: number;
  defaultPhone: string;
  defaultHospitalName?: string;
  defaultBloodGroup?: string;
  defaultComponent?: BloodComponent | "";
  isHospitalRequester?: boolean;
  currentUid?: string;
  preselectedHospital?: HospitalEntry | null;
  registeredHospitals: HospitalEntry[];
  recentActiveByGroup: Record<string, number>;
  busy: boolean;
  onClose: () => void;
  onSubmit: (data: {
    bloodGroup: string;
    component: BloodComponent;
    units: number;
    hospitalName: string;
    city: string;
    latitude: number;
    longitude: number;
    requesterPhone: string;
    priority: EmergencyPriority;
    notes: string;
    fraudScore: number;
    fraudFlags: string[];
    targetHospitalUid: string;
    targetScope: RequestTargetScope;
  }) => Promise<void>;
  onToast: (msg: string) => void;
}

export const CreateRequestModal: React.FC<Props> = ({
  defaultCity,
  defaultLat,
  defaultLon,
  defaultPhone,
  defaultHospitalName = "",
  defaultBloodGroup = "",
  defaultComponent = "",
  isHospitalRequester = false,
  currentUid = "",
  preselectedHospital = null,
  registeredHospitals,
  recentActiveByGroup,
  busy,
  onClose,
  onSubmit,
  onToast,
}) => {
  const isPartnerTransfer = Boolean(isHospitalRequester && preselectedHospital);
  const [step, setStep] = useState(1);
  const [bloodGroup, setBloodGroup] = useState(defaultBloodGroup);
  const [component, setComponent] = useState<BloodComponent | "">(defaultComponent);
  const [units, setUnits] = useState(1);
  const [hospitalName, setHospitalName] = useState(preselectedHospital?.name || defaultHospitalName);
  const [targetHospitalUid, setTargetHospitalUid] = useState(preselectedHospital?.hospitalUid || "");
  const [targetScope, setTargetScope] = useState<RequestTargetScope>(
    isPartnerTransfer ? "HOSPITAL_ONLY" : isHospitalRequester ? "DONORS_ONLY" : "BOTH"
  );
  const [city, setCity] = useState(preselectedHospital?.city || defaultCity);
  const [lat, setLat] = useState(preselectedHospital?.latitude || defaultLat);
  const [lon, setLon] = useState(preselectedHospital?.longitude || defaultLon);
  const [phone, setPhone] = useState(defaultPhone || "");
  const [priority, setPriority] = useState<EmergencyPriority | "">(isHospitalRequester ? "RED_CRITICAL" : "");
  const [notes, setNotes] = useState(
    isPartnerTransfer && defaultHospitalName
      ? `Inter-hospital stock transfer request from ${defaultHospitalName}.`
      : ""
  );
  const [showCity, setShowCity] = useState(false);

  const [hospitalSearch, setHospitalSearch] = useState("");
  const [osmHospitals, setOsmHospitals] = useState<HospitalEntry[]>([]);
  const [loadingOsm, setLoadingOsm] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const nearbyHospitals = useMemo(
    () =>
      getNearbyHospitals({
        city,
        lat,
        lon,
        registered: registeredHospitals,
        liveOsm: osmHospitals,
        search: hospitalSearch,
        excludeHospitalUid: isHospitalRequester ? currentUid : "",
      }),
    [city, lat, lon, registeredHospitals, osmHospitals, hospitalSearch, isHospitalRequester, currentUid]
  );

  const phoneDigits = (phone || "").replace(/\D/g, "");
  const valid1 = Boolean(bloodGroup && component && units >= 1 && units <= 20);
  const valid2 = hospitalName.trim().length >= 2 && Boolean(city) && lat !== 0 && phoneDigits.length >= 10;
  const valid3 = Boolean(priority);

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
        onToast(`Location set near ${c.name}.`);
      },
      () => onToast("Location permission denied. Choose your city manually.")
    );
  };

  const searchLiveOsm = async () => {
    if (!lat || !lon) {
      onToast("Select a city or GPS location first.");
      return;
    }
    setLoadingOsm(true);
    try {
      const found = await fetchLiveOsmHospitals(lat, lon, city);
      setOsmHospitals(found);
      if (found.length === 0) onToast("No extra hospitals returned — showing built-in directory.");
      else onToast(`Found ${found.length} more live hospitals near ${city}!`);
    } finally {
      setLoadingOsm(false);
    }
  };

  const pickHospital = (h: HospitalEntry) => {
    setHospitalName(h.name);
    setTargetHospitalUid(h.source === "REGISTERED" && h.hospitalUid ? h.hospitalUid : "");
    if (h.latitude && h.longitude) {
      setLat(h.latitude);
      setLon(h.longitude);
    }
    if (h.city) setCity(h.city);
  };

  const handleConfirm = async () => {
    if (!component || !priority) return;
    setSubmitError(null);
    const { score, flags } = computeFraudSignals(units, notes, recentActiveByGroup[bloodGroup] || 0);
    try {
      await onSubmit({
        bloodGroup,
        component,
        units,
        hospitalName: hospitalName.trim(),
        city,
        latitude: lat,
        longitude: lon,
        requesterPhone: phone.trim(),
        priority,
        notes: notes.trim(),
        fraudScore: score,
        fraudFlags: flags,
        targetHospitalUid,
        targetScope,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Request submit nahi ho payi — please try again.";
      setSubmitError(msg);
      onToast(msg);
    }
  };

  return (
    <>
    <ModalShell onClose={onClose} maxWidth={560}>
        <div className="row-between">
          <div>
            <h2>
              {isPartnerTransfer
                ? "Inter-Hospital Stock Transfer"
                : isHospitalRequester
                ? "Alert Nearby Donors"
                : "Blood chahiye"}
            </h2>
            <p className="text-xs text-muted">
              Step {step} of 3 · {step === 1 ? "Blood details" : step === 2 ? "Location, hospital & target" : "Urgency & confirm"}
            </p>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="progress">
          <div className="progress-fill" style={{ width: `${(step / 3) * 100}%` }} />
        </div>

        {step === 1 && (
          <div className="stack">
            <div className="field">
              <span className="field-label">Required blood group *</span>
              <div className="pill-grid-4">
                {BLOOD_GROUPS.map((bg) => (
                  <button
                    key={bg}
                    className={`pill ${bloodGroup === bg ? "selected" : ""}`}
                    onClick={() => setBloodGroup(bg)}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field-label">Component *</span>
              <div className="pill-grid-2">
                {COMPONENT_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    className={`pill ${component === c.value ? "selected" : ""}`}
                    onClick={() => setComponent(c.value)}
                  >
                    {c.short}
                  </button>
                ))}
              </div>
            </div>
            <div className="card" style={{ background: "var(--surface-variant)", border: "none" }}>
              <div className="row-between">
                <div>
                  <div className="fw-bold text-sm">Units required</div>
                  <div className="text-xs text-muted">1 unit ≈ 350–450 mL</div>
                </div>
                <div className="row">
                  <button className="btn-icon" onClick={() => setUnits((u) => Math.max(1, u - 1))}>
                    <Minus size={18} />
                  </button>
                  <span style={{ fontSize: 20, fontWeight: 700, minWidth: 26, textAlign: "center" }}>{units}</span>
                  <button className="btn-icon" onClick={() => setUnits((u) => Math.min(20, u + 1))}>
                    <Plus size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack-sm">
            {/* Location */}
            <div className="field">
              <span className="field-label">Your location *</span>
              <div className="row">
                <button className="btn btn-outline flex-1" onClick={() => setShowCity(true)}>
                  <MapPin size={17} /> {city || "Choose city"}
                </button>
                <button className="btn btn-outline" onClick={useGps}>
                  <LocateFixed size={17} /> GPS
                </button>
              </div>
            </div>

            {/* Who should receive this request? */}
            {isPartnerTransfer ? (
              <div className="field">
                <span className="field-label">Transfer request target *</span>
                <div className="pill-grid-2">
                  <button
                    className={`pill ${targetScope === "HOSPITAL_ONLY" ? "selected" : ""}`}
                    onClick={() => setTargetScope("HOSPITAL_ONLY")}
                    style={{ fontSize: 12 }}
                  >
                    Partner Hospital Only
                  </button>
                  <button
                    className={`pill ${targetScope === "BOTH" ? "selected-safe" : ""}`}
                    onClick={() => setTargetScope("BOTH")}
                    style={{ fontSize: 12 }}
                  >
                    Hospital + Donors
                  </button>
                </div>
              </div>
            ) : !isHospitalRequester ? (
              <div className="field">
                <span className="field-label">Kisko request bhejni hai? *</span>
                <div className="pill-grid-3">
                  <button
                    className={`pill ${targetScope === "BOTH" ? "selected" : ""}`}
                    onClick={() => setTargetScope("BOTH")}
                    style={{ fontSize: 12 }}
                  >
                    Hospital + Donors
                  </button>
                  <button
                    className={`pill ${targetScope === "HOSPITAL_ONLY" ? "selected" : ""}`}
                    onClick={() => setTargetScope("HOSPITAL_ONLY")}
                    style={{ fontSize: 12 }}
                  >
                    Hospital Only
                  </button>
                  <button
                    className={`pill ${targetScope === "DONORS_ONLY" ? "selected-safe" : ""}`}
                    onClick={() => setTargetScope("DONORS_ONLY")}
                    style={{ fontSize: 12 }}
                  >
                    Donors Only
                  </button>
                </div>
              </div>
            ) : null}

            {/* Nearby Hospitals List */}
            {!isHospitalRequester && (
              <div className="field">
                <div className="row-between">
                  <span className="field-label">Nearby Hospitals ({nearbyHospitals.length})</span>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ padding: "2px 6px", fontSize: 11 }}
                    disabled={loadingOsm}
                    onClick={searchLiveOsm}
                  >
                    <Globe size={12} /> {loadingOsm ? "Searching..." : "Search live nearby"}
                  </button>
                </div>
                <div style={{ position: "relative" }}>
                  <Search size={14} style={{ position: "absolute", left: 11, top: 13, color: "var(--muted)" }} />
                  <input
                    className="input"
                    style={{ minHeight: 38, paddingLeft: 32, fontSize: 13 }}
                    placeholder="Filter hospital name or area..."
                    value={hospitalSearch}
                    onChange={(e) => setHospitalSearch(e.target.value)}
                  />
                </div>
                <div
                  style={{
                    maxHeight: 165,
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    paddingRight: 2,
                  }}
                >
                  {nearbyHospitals.slice(0, 15).map((h) => {
                    const isSelected = hospitalName === h.name;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => pickHospital(h)}
                        style={{
                          textAlign: "left",
                          padding: "9px 12px",
                          borderRadius: 12,
                          border: `1.5px solid ${isSelected ? "var(--brand)" : "var(--outline)"}`,
                          background: isSelected ? "var(--brand-soft)" : "var(--surface)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="row-wrap" style={{ gap: 5 }}>
                            <span className="fw-bold text-xs" style={{ color: "var(--text)" }}>
                              {h.name}
                            </span>
                            {h.source === "REGISTERED" && h.verified && (
                              <span className="badge badge-safe" style={{ fontSize: 9, padding: "1px 6px" }}>
                                <BadgeCheck size={10} /> Live
                              </span>
                            )}
                            {h.source === "OSM" && (
                              <span className="badge badge-brand" style={{ fontSize: 9, padding: "1px 6px" }}>
                                Map
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted" style={{ fontSize: 11 }}>
                            {h.address || h.city}
                          </div>
                        </div>
                        <span className="text-xs text-muted" style={{ flexShrink: 0, fontWeight: 600 }}>
                          {Number.isFinite(h.distanceKm) ? `${h.distanceKm} km` : h.city}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="field">
              <span className="field-label">Selected Hospital / Blood Bank *</span>
              <input
                className="input"
                placeholder="Pick from above or type hospital name"
                value={hospitalName}
                onChange={(e) => {
                  setHospitalName(e.target.value);
                  setTargetHospitalUid("");
                }}
              />
              {targetHospitalUid && (
                <span className="field-hint" style={{ color: "var(--safe)" }}>
                  Verified live hospital — direct real-time request notification will be sent!
                </span>
              )}
            </label>

            <label className="field">
              <span className="field-label">Contact phone (10 digits) *</span>
              <input
                className="input"
                type="tel"
                maxLength={15}
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <span className="field-hint">Shared only with donors who accept this request.</span>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <span className="field-label">How urgent is this? *</span>
            <div className="stack-sm">
              {PRIORITY_OPTIONS.map((p) => {
                const active = priority === p.value;
                const bg =
                  !active
                    ? "var(--surface)"
                    : p.value === "RED_CRITICAL"
                    ? "var(--action)"
                    : p.value === "ORANGE_URGENT"
                    ? "var(--urgent)"
                    : "var(--brand)";
                const color = active ? "#fff" : "var(--text)";
                return (
                  <button
                    key={p.value}
                    className="card"
                    style={{ textAlign: "left", background: bg, color, borderColor: active ? bg : "var(--outline)" }}
                    onClick={() => setPriority(p.value)}
                  >
                    <div className="fw-bold">{p.label}</div>
                    <div className="text-xs" style={{ opacity: active ? 0.9 : 0.7 }}>
                      {p.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
            <label className="field">
              <span className="field-label">Ward / notes (optional)</span>
              <textarea
                className="textarea"
                placeholder="e.g., ICU Bed 4, ask for blood bank counter"
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            <div className="banner banner-brand stack-xs" style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <div className="text-sm">
                <strong>{bloodGroup}</strong> · {units} unit(s) · {hospitalName}, {city} · {phone}
              </div>
              <div className="row text-xs text-muted" style={{ gap: 10 }}>
                <span className="row" style={{ gap: 4 }}>
                  <Building2 size={13} />
                  {targetHospitalUid ? "Direct Hospital Request" : "Directory Hospital"}
                </span>
                <span className="row" style={{ gap: 4 }}>
                  <Users size={13} />
                  {targetScope === "HOSPITAL_ONLY" ? "Hospital Only" : "Alerting Nearby Donors"}
                </span>
              </div>
            </div>
          </div>
        )}

        {submitError && (
          <div className="banner banner-action text-xs fw-bold" role="alert">
            {submitError}
          </div>
        )}

        <div className="row" style={{ marginTop: 6 }}>
          {step > 1 ? (
            <button className="btn btn-outline flex-1" onClick={() => setStep((s) => s - 1)}>
              Back
            </button>
          ) : (
            <button className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
          )}
          <button
            className={`btn flex-1 ${step === 3 ? "btn-action" : "btn-brand"}`}
            disabled={busy || (step === 1 ? !valid1 : step === 2 ? !valid2 : !valid3)}
            onClick={() => (step < 3 ? setStep((s) => s + 1) : handleConfirm())}
          >
            {busy ? (
              <span className="spinner" style={{ width: 18, height: 18, borderTopColor: "#fff" }} />
            ) : step < 3 ? (
              "Next"
            ) : (
              "Send live alert"
            )}
          </button>
        </div>
    </ModalShell>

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
    </>
  );
};
