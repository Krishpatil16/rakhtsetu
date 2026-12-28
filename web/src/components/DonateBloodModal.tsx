import React, { useMemo, useState } from "react";
import { BadgeCheck, Calendar, ClipboardCheck, Globe, HeartHandshake, LocateFixed, MapPin, Search, X } from "lucide-react";
import { BLOOD_GROUPS, BloodComponent, COMPONENT_OPTIONS, HospitalEntry, UserProfile } from "../lib/types";
import { nearestCity } from "../data/cities";
import { fetchLiveOsmHospitals, getNearbyHospitals } from "../data/hospitals";
import { CityPickerModal } from "./CityPickerModal";
import { ModalShell } from "./Motion";
import { RapidPassModal } from "./RapidPassModal";

interface Props {
  profile: UserProfile;
  preselectedHospital?: HospitalEntry | null;
  registeredHospitals: HospitalEntry[];
  busy: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
  onSubmit: (data: {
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
  }) => Promise<void>;
}

const SLOTS = ["Morning (9 AM – 12 PM)", "Afternoon (12 PM – 4 PM)", "Evening (4 PM – 7 PM)"];

export const DonateBloodModal: React.FC<Props> = ({
  profile,
  preselectedHospital = null,
  registeredHospitals,
  busy,
  onClose,
  onToast,
  onSubmit,
}) => {
  const [step, setStep] = useState(preselectedHospital ? 2 : 1);
  const [city, setCity] = useState(preselectedHospital?.city || profile.city || "");
  const [lat, setLat] = useState(preselectedHospital?.latitude || profile.latitude || 0);
  const [lon, setLon] = useState(preselectedHospital?.longitude || profile.longitude || 0);
  const [showCity, setShowCity] = useState(false);

  const [hospitalSearch, setHospitalSearch] = useState("");
  const [osmHospitals, setOsmHospitals] = useState<HospitalEntry[]>([]);
  const [loadingOsm, setLoadingOsm] = useState(false);

  const [selectedHospital, setSelectedHospital] = useState<HospitalEntry | null>(preselectedHospital);
  const [donorName, setDonorName] = useState(profile.displayName || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [bloodGroup, setBloodGroup] = useState(profile.bloodGroup || "O+");
  const [component, setComponent] = useState<BloodComponent>("WHOLE_BLOOD");
  const [units, setUnits] = useState(1);
  const [preferredDate, setPreferredDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().split("T")[0];
  });
  const [preferredSlot, setPreferredSlot] = useState(SLOTS[0]);
  const [age, setAge] = useState(24);
  const [weightKg, setWeightKg] = useState(60);
  const [healthConfirmed, setHealthConfirmed] = useState(false);
  const [showRapidPass, setShowRapidPass] = useState(false);
  const [notes, setNotes] = useState("");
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
      }),
    [city, lat, lon, registeredHospitals, osmHospitals, hospitalSearch]
  );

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
        onToast(`Showing hospitals near ${c.name}.`);
      },
      () => onToast("Location permission denied.")
    );
  };

  const searchLiveOsm = async () => {
    if (!lat || !lon) {
      onToast("Choose your city or GPS first.");
      return;
    }
    setLoadingOsm(true);
    try {
      const found = await fetchLiveOsmHospitals(lat, lon, city);
      setOsmHospitals(found);
      onToast(found.length > 0 ? `Loaded ${found.length} more hospitals near ${city}.` : "Showing built-in hospital directory.");
    } finally {
      setLoadingOsm(false);
    }
  };

  const phoneDigits = (phone || "").replace(/\D/g, "");
  const canSubmit =
    !busy &&
    Boolean(selectedHospital) &&
    donorName.trim().length >= 2 &&
    phoneDigits.length >= 10 &&
    Boolean(bloodGroup) &&
    Boolean(preferredDate) &&
    age >= 18 &&
    age <= 65 &&
    weightKg >= 45 &&
    healthConfirmed;

  return (
    <>
    <ModalShell onClose={onClose} maxWidth={560}>
        <div className="row-between">
          <div>
            <h2 className="row" style={{ gap: 8 }}>
              <HeartHandshake size={22} style={{ color: "var(--safe)" }} /> Donate Blood
            </h2>
            <p className="text-xs text-muted">
              Step {step} of 2 · {step === 1 ? "Select nearby hospital" : "Your details & slot"}
            </p>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="progress">
          <div className="progress-fill" style={{ width: `${step * 50}%`, background: "var(--safe)" }} />
        </div>

        {step === 1 ? (
          <div className="stack-sm">
            <div className="row">
              <button className="btn btn-outline flex-1" onClick={() => setShowCity(true)}>
                <MapPin size={16} /> {city || "Choose city"}
              </button>
              <button className="btn btn-outline" onClick={useGps}>
                <LocateFixed size={16} /> GPS
              </button>
              <button className="btn btn-outline" disabled={loadingOsm} onClick={searchLiveOsm} title="Find live hospitals">
                <Globe size={16} />
              </button>
            </div>

            <div style={{ position: "relative" }}>
              <Search size={15} style={{ position: "absolute", left: 12, top: 14, color: "var(--muted)" }} />
              <input
                className="input"
                style={{ paddingLeft: 36 }}
                placeholder="Search hospital name, area or city..."
                value={hospitalSearch}
                onChange={(e) => setHospitalSearch(e.target.value)}
              />
            </div>

            <div style={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
              {nearbyHospitals.map((h) => {
                const isSelected = selectedHospital?.id === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedHospital(h)}
                    style={{
                      textAlign: "left",
                      padding: 12,
                      borderRadius: 14,
                      border: `1.5px solid ${isSelected ? "var(--safe)" : "var(--outline)"}`,
                      background: isSelected ? "var(--safe-soft)" : "var(--surface)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div>
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <span className="fw-bold text-sm">{h.name}</span>
                        {h.source === "REGISTERED" && h.verified ? (
                          <span className="badge badge-safe">
                            <BadgeCheck size={11} /> Online Approval
                          </span>
                        ) : (
                          <span className="badge badge-brand" style={{ fontSize: 10 }}>
                            {h.type === "BLOOD_BANK" ? "Blood Bank" : h.type === "GOVERNMENT" ? "Govt" : h.source === "OSM" ? "Map" : "Hospital"}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted">{h.address || h.city}</div>
                    </div>
                    <span className="text-xs fw-bold text-muted" style={{ flexShrink: 0 }}>
                      {Number.isFinite(h.distanceKm) ? `${h.distanceKm} km` : h.city}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted">
              Verified <strong>Online Approval</strong> hospitals receive your request live — accept hone par aapka blood unke blood storage me store hoga.
            </p>
          </div>
        ) : (
          <div className="stack-sm">
            {selectedHospital && (
              <div className="banner banner-safe row-between">
                <div>
                  <div className="text-xs text-muted">Donating at</div>
                  <div className="fw-bold text-sm">{selectedHospital.name}</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setStep(1)}>Change</button>
              </div>
            )}

            <div className="pill-grid-2">
              <label className="field">
                <span className="field-label">Your Name *</span>
                <input className="input" value={donorName} onChange={(e) => setDonorName(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Phone (10 digits) *</span>
                <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
            </div>

            <div className="field">
              <span className="field-label">Blood Group *</span>
              <div className="pill-grid-4">
                {BLOOD_GROUPS.map((bg) => (
                  <button key={bg} className={`pill ${bloodGroup === bg ? "selected-safe" : ""}`} onClick={() => setBloodGroup(bg)}>
                    {bg}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Component</span>
              <div className="pill-grid-2">
                {COMPONENT_OPTIONS.map((c) => (
                  <button key={c.value} className={`pill ${component === c.value ? "selected-safe" : ""}`} onClick={() => setComponent(c.value)}>
                    {c.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="pill-grid-2">
              <label className="field">
                <span className="field-label"><Calendar size={13} /> Preferred Date *</span>
                <input
                  type="date"
                  className="input"
                  min={new Date().toISOString().split("T")[0]}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Time Slot</span>
                <select className="select" value={preferredSlot} onChange={(e) => setPreferredSlot(e.target.value)}>
                  {SLOTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pill-grid-3">
              <label className="field">
                <span className="field-label">Age (18–65)</span>
                <input className="input" type="number" min={18} max={65} value={age} onChange={(e) => setAge(Number(e.target.value))} />
              </label>
              <label className="field">
                <span className="field-label">Weight (kg)</span>
                <input className="input" type="number" min={45} max={200} value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
              </label>
              <label className="field">
                <span className="field-label">Units</span>
                <select className="select" value={units} onChange={(e) => setUnits(Number(e.target.value))}>
                  <option value={1}>1 Unit</option>
                  <option value={2}>2 Units</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              className="btn btn-outline btn-sm btn-full"
              onClick={() => setShowRapidPass(true)}
            >
              <ClipboardCheck size={16} /> 60-sec NBTC RapidPass Self-Check
            </button>

            <label className="row" style={{ gap: 10, cursor: "pointer", padding: "6px 2px" }}>
              <input
                type="checkbox"
                className="checkbox"
                checked={healthConfirmed}
                onChange={(e) => setHealthConfirmed(e.target.checked)}
              />
              <span className="text-xs">
                I confirm I am healthy, have no recent fever/infection, and last whole-blood donation was over 90 days ago (120 days for women).
              </span>
            </label>

            <input
              className="input"
              placeholder="Optional note for hospital (e.g., I can reach by 10:30 AM)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        )}

        {submitError && (
          <div className="banner banner-action text-xs fw-bold" role="alert">
            {submitError}
          </div>
        )}

        <div className="row">
          {step === 2 ? (
            <button className="btn btn-outline flex-1" onClick={() => setStep(1)}>Back</button>
          ) : (
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          )}
          <button
            className="btn btn-safe flex-1"
            disabled={step === 1 ? !selectedHospital : !canSubmit}
            onClick={async () => {
              if (step === 1) {
                setStep(2);
                return;
              }
              if (!selectedHospital) return;
              setSubmitError(null);
              try {
                await onSubmit({
                  donorName: donorName.trim(),
                  donorPhone: phone.trim(),
                  bloodGroup,
                  component,
                  units,
                  preferredDate,
                  preferredSlot,
                  age,
                  weightKg,
                  healthConfirmed,
                  notes: notes.trim(),
                  targetHospitalUid: selectedHospital.source === "REGISTERED" && selectedHospital.hospitalUid ? selectedHospital.hospitalUid : "",
                  hospitalName: selectedHospital.name,
                  hospitalCity: selectedHospital.city,
                  latitude: selectedHospital.latitude,
                  longitude: selectedHospital.longitude,
                });
              } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : "Donation request send nahi ho payi — please try again.";
                setSubmitError(msg);
                onToast(msg);
              }
            }}
          >
            {busy ? "Sending..." : step === 1 ? "Next: Your Details" : "Send Donation Request"}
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

      {showRapidPass && (
        <RapidPassModal
          age={age}
          weightKg={weightKg}
          isApheresis={component === "PLATELETS"}
          onClose={() => setShowRapidPass(false)}
          onComplete={(passed) => {
            if (passed) {
              setHealthConfirmed(true);
              onToast("RapidPass cleared! You can submit your slot request.");
            }
          }}
        />
      )}
    </>
  );
};
