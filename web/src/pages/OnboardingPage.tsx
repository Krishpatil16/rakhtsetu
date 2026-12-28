import React, { useState } from "react";
import { Droplet, LocateFixed, MapPin } from "lucide-react";
import { BiologicalSex, BLOOD_GROUPS, UserProfile, UserRole } from "../lib/types";
import { LanguageSwitcher, useLang } from "../lib/i18n";
import { nearestCity } from "../data/cities";
import { CityPickerModal } from "../components/CityPickerModal";

interface Props {
  profile: UserProfile;
  roleHint: UserRole;
  allowHospitalRegistration: boolean;
  busy: boolean;
  onComplete: (data: {
    role: UserRole;
    displayName: string;
    phone: string;
    bloodGroup: string;
    biologicalSex: BiologicalSex;
    city: string;
    latitude: number;
    longitude: number;
    lastDonationDateMillis: number;
    lastDonationComponent: string;
    hospitalAddress?: string;
    hospitalLicense?: string;
    state?: string;
  }) => Promise<void>;
  onToast: (msg: string) => void;
}

export const OnboardingPage: React.FC<Props> = ({
  profile,
  roleHint,
  allowHospitalRegistration,
  busy,
  onComplete,
  onToast,
}) => {
  const { t } = useLang();
  const initialHospital = roleHint === "HOSPITAL" && allowHospitalRegistration;
  const [role, setRole] = useState<UserRole | "">(initialHospital ? "HOSPITAL" : "");
  // Don't pre-fill a hospital's name with the owner's personal Google name
  const [displayName, setDisplayName] = useState(initialHospital ? "" : profile.displayName || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [bloodGroup, setBloodGroup] = useState("");
  const [sex, setSex] = useState<BiologicalSex | "">("");
  const [city, setCity] = useState("");
  const [cityState, setCityState] = useState("");
  const [lat, setLat] = useState(0);
  const [lon, setLon] = useState(0);
  const [hospitalAddress, setHospitalAddress] = useState("");
  const [hospitalLicense, setHospitalLicense] = useState("");
  const [neverDonated, setNeverDonated] = useState(true);
  const [lastDateStr, setLastDateStr] = useState("");
  const [lastComponent, setLastComponent] = useState<"WHOLE_BLOOD" | "PLATELETS">("WHOLE_BLOOD");
  const [showCity, setShowCity] = useState(false);

  const isHospital = role === "HOSPITAL";
  const phoneDigits = phone.replace(/\D/g, "");
  const phoneLooksFake = phoneDigits.length >= 10 && /^(\d)\1+$/.test(phoneDigits);
  const phoneValid = phoneDigits.length >= 10 && phoneDigits.length <= 13 && !phoneLooksFake;
  const lastDonationMillis = !neverDonated && lastDateStr ? new Date(lastDateStr).getTime() : 0;
  const canSubmit =
    !busy &&
    Boolean(role) &&
    displayName.trim().length >= 2 &&
    phoneValid &&
    Boolean(city) &&
    lat !== 0 &&
    (isHospital
      ? hospitalAddress.trim().length >= 5
      : Boolean(bloodGroup) && Boolean(sex) && (neverDonated || lastDonationMillis > 0));

  const switchRole = (next: UserRole) => {
    setRole(next);
    if (next === "HOSPITAL" && displayName.trim() === (profile.displayName || "").trim()) {
      setDisplayName("");
    } else if (next !== "HOSPITAL" && !displayName.trim() && profile.displayName) {
      setDisplayName(profile.displayName);
    }
  };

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
        setCityState(c.state);
        onToast(`Location set near ${c.name}.`);
      },
      () => onToast("Location permission denied. Pick your city from the list.")
    );
  };

  const handleSave = async () => {
    if (!role) return;
    await onComplete({
      role,
      displayName: displayName.trim(),
      phone: phone.trim(),
      bloodGroup: isHospital ? "" : bloodGroup,
      biologicalSex: isHospital ? "UNSET" : ((sex || "OTHER") as BiologicalSex),
      city,
      latitude: lat,
      longitude: lon,
      lastDonationDateMillis: isHospital || neverDonated ? 0 : lastDonationMillis,
      lastDonationComponent: isHospital || neverDonated || !lastDonationMillis ? "" : lastComponent,
      hospitalAddress: isHospital ? hospitalAddress.trim() : undefined,
      hospitalLicense: isHospital ? hospitalLicense.trim() : undefined,
      state: isHospital ? cityState : undefined,
    });
  };

  return (
    <div className="container-narrow stack" style={{ paddingTop: 28 }}>
      <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
        <div>
          <h1 style={{ color: "var(--brand)", fontSize: 30 }}>{t("onboardingTitle")}</h1>
          <p className="text-sm text-muted">{t("onboardingSub")}</p>
        </div>
        <LanguageSwitcher compact />
      </div>

      <div className="field">
        <span className="field-label">How will you use Rakhtsetu? *</span>
        <div className={allowHospitalRegistration ? "pill-grid-3" : "pill-grid-2"}>
          <button
            className={`pill ${role === "DONOR" ? "selected-safe" : ""}`}
            onClick={() => switchRole("DONOR")}
          >
            Donate
          </button>
          <button
            className={`pill ${role === "PATIENT" ? "selected-action" : ""}`}
            onClick={() => switchRole("PATIENT")}
          >
            Need Blood
          </button>
          {allowHospitalRegistration && (
            <button
              className={`pill ${role === "HOSPITAL" ? "selected" : ""}`}
              onClick={() => switchRole("HOSPITAL")}
            >
              Hospital
            </button>
          )}
        </div>
      </div>

      <label className="field">
        <span className="field-label">{isHospital ? "Hospital / Blood Bank name *" : "Full name *"}</span>
        <input
          className="input"
          placeholder={isHospital ? "e.g., Sector 9 Hospital / City Blood Bank" : "Your full name"}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
      </label>

      <label className="field">
        <span className="field-label">Phone number (10 digits) *</span>
        <input
          className="input"
          type="tel"
          maxLength={15}
          placeholder="9876543210"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <span className="field-hint">
          {phoneLooksFake
            ? "Please enter a valid real phone number."
            : "Only shared after you accept or create a request."}
        </span>
      </label>

      <div className="field">
        <span className="field-label">Location *</span>
        <div className="row">
          <button className="btn btn-outline flex-1" onClick={() => setShowCity(true)}>
            <MapPin size={17} /> {city || "Choose city"}
          </button>
          <button className="btn btn-outline" onClick={useGps}>
            <LocateFixed size={17} /> GPS
          </button>
        </div>
      </div>

      {isHospital && (
        <div className="card stack-sm" style={{ borderColor: "var(--urgent)" }}>
          <div className="text-xs fw-bold" style={{ color: "var(--urgent)" }}>
            Hospital Verification Details
          </div>
          <label className="field">
            <span className="field-label">Full Address / Area *</span>
            <input
              className="input"
              placeholder="e.g., Sector 9, Junwani Road"
              value={hospitalAddress}
              onChange={(e) => setHospitalAddress(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">Blood Bank / Hospital License No. (Recommended)</span>
            <input
              className="input"
              placeholder="e.g., CG/BB/2025/0123"
              value={hospitalLicense}
              onChange={(e) => setHospitalLicense(e.target.value)}
            />
          </label>
          <p className="text-xs text-muted">
            Registration ke baad Admin verification zaroori hoga. Approve hote hi aapko live hospital access mil jayega.
          </p>
        </div>
      )}

      {!isHospital && (
        <>
          <div className="field">
            <span className="field-label">Your blood group *</span>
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
            <span className="field-label">Biological sex (for NBTC waiting gap) *</span>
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

          <div className="card stack-sm">
            <div className="row-between">
              <span className="fw-bold text-sm">I have never donated blood</span>
              <button
                className={`switch ${neverDonated ? "on" : ""}`}
                onClick={() => setNeverDonated((v) => !v)}
                aria-label="Toggle never donated"
              >
                <span className="switch-thumb" />
              </button>
            </div>
            {!neverDonated && (
              <>
                <label className="field">
                  <span className="field-label">Last donation date</span>
                  <input
                    type="date"
                    className="input"
                    max={new Date().toISOString().split("T")[0]}
                    value={lastDateStr}
                    onChange={(e) => setLastDateStr(e.target.value)}
                  />
                </label>
                <div className="field">
                  <span className="field-label">Last donated component</span>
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
                </div>
              </>
            )}
          </div>
        </>
      )}

      <button className="btn btn-brand btn-lg btn-full" disabled={!canSubmit} onClick={handleSave}>
        <Droplet size={18} /> {busy ? "Saving..." : t("onboardingSave")}
      </button>

      {showCity && (
        <CityPickerModal
          currentCity={city}
          onClose={() => setShowCity(false)}
          onSelect={(c) => {
            setCity(c.name);
            setCityState(c.state);
            setLat(c.latitude);
            setLon(c.longitude);
            setShowCity(false);
          }}
        />
      )}
    </div>
  );
};
