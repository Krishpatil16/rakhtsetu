import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { BadgeCheck, Building2, Droplet, Globe, HeartHandshake, LocateFixed, MapPin, Navigation, Search } from "lucide-react";
import {
  BLOOD_GROUPS,
  BloodRequest,
  componentShort,
  DonorPublicProfile,
  HospitalEntry,
  HospitalInventoryItem,
  UserRole,
} from "../lib/types";
import { formatShortDate, haversineKm } from "../lib/bloodEngine";
import { useLang } from "../lib/i18n";
import { nearestCity } from "../data/cities";
import { fetchLiveOsmHospitals, getNearbyHospitals } from "../data/hospitals";
import { BloodDrop } from "../components/BloodDrop";
import { CityPickerModal } from "../components/CityPickerModal";
import { listContainerVariants, listItemVariants } from "../components/Motion";

interface Props {
  role: UserRole;
  currentUid: string;
  city: string;
  lat: number;
  lon: number;
  requests: BloodRequest[];
  donors: DonorPublicProfile[];
  inventory: HospitalInventoryItem[];
  registeredHospitals: HospitalEntry[];
  onRequestFromHospital: (h: HospitalEntry) => void;
  onDonateToHospital: (h: HospitalEntry) => void;
  onCityChange: (city: string, lat: number, lon: number) => void;
  onToast: (msg: string) => void;
}

export const MapPage: React.FC<Props> = ({
  role,
  currentUid,
  city,
  lat,
  lon,
  requests,
  donors,
  inventory,
  registeredHospitals,
  onRequestFromHospital,
  onDonateToHospital,
  onCityChange,
  onToast,
}) => {
  const { t } = useLang();
  const isHospital = role === "HOSPITAL";
  const [group, setGroup] = useState("");
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [showAllIndia, setShowAllIndia] = useState(false);
  const [osmHospitals, setOsmHospitals] = useState<HospitalEntry[]>([]);
  const [loadingOsm, setLoadingOsm] = useState(false);
  const [showCity, setShowCity] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const filteredReqs = requests.filter((r) => (!group || r.bloodGroup === group) && r.latitude && r.longitude);
  const filteredDonors = donors.filter(
    (d) => (!group || d.bloodGroup === group) && d.available && d.eligibleNow && d.latitude && d.longitude
  );
  // Hospitals see partner hospitals' blood bank stock first (excluding expired/empty clutter when relevant)
  const filteredInv = inventory
    .filter((i) => (!group || i.bloodGroup === group) && i.latitude && i.longitude)
    .sort((a, b) => {
      if (isHospital) {
        const aSelf = a.userId === currentUid ? 1 : 0;
        const bSelf = b.userId === currentUid ? 1 : 0;
        if (aSelf !== bSelf) return aSelf - bSelf;
      }
      const da = haversineKm(lat, lon, a.latitude, a.longitude);
      const db = haversineKm(lat, lon, b.latitude, b.longitude);
      return (Number.isFinite(da) ? da : Infinity) - (Number.isFinite(db) ? db : Infinity);
    });

  const nearbyHospitals = useMemo(
    () =>
      getNearbyHospitals({
        city,
        lat,
        lon,
        registered: registeredHospitals,
        liveOsm: osmHospitals,
        search: hospitalSearch,
        includeAllIndia: showAllIndia,
      }),
    [city, lat, lon, registeredHospitals, osmHospitals, hospitalSearch, showAllIndia]
  );

  const centerLat = lat || 20.5937;
  const centerLon = lon || 78.9629;
  const initialZoom = lat ? 11 : 5;

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { zoomControl: true }).setView([centerLat, centerLon], initialZoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView([centerLat, centerLon], lat ? 11 : 5, { animate: true });
  }, [centerLat, centerLon, lat]);

  useEffect(() => {
    const groupLayer = layerGroupRef.current;
    if (!groupLayer) return;
    groupLayer.clearLayers();

    // Teal privacy circles for eligible donors (~1.5 km radius, zero PII)
    filteredDonors.forEach((d) => {
      L.circle([d.latitude, d.longitude], {
        radius: 1500,
        color: "#0F766E",
        fillColor: "#0F766E",
        fillOpacity: 0.2,
        weight: 1.5,
      })
        .bindPopup(`<strong>${d.bloodGroup} Donor</strong><br/>Near ${d.city} (approx. zone)`)
        .addTo(groupLayer);
    });

    // Red circle markers for active blood requests
    filteredReqs.forEach((r) => {
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`;
      L.circleMarker([r.latitude, r.longitude], {
        radius: 10,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#D7263D",
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div style="font-size:13px">
            <strong>${r.bloodGroup} needed (${r.units}u)</strong><br/>
            ${r.hospitalName}, ${r.city}<br/>
            <a href="${mapsUrl}" target="_blank" rel="noreferrer" style="color:#8E1B2E;font-weight:700">Open Directions ↗</a>
          </div>`
        )
        .addTo(groupLayer);
    });

    // Blue markers for live hospital inventory
    filteredInv.forEach((inv) => {
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${inv.latitude},${inv.longitude}`;
      L.circleMarker([inv.latitude, inv.longitude], {
        radius: 8,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#0284C7",
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div style="font-size:13px">
            <strong>${inv.hospitalName}${inv.verified ? " ✓" : ""}</strong><br/>
            ${inv.bloodGroup}: ${inv.unitsAvailable}u ${componentShort(inv.component)}<br/>
            <a href="${mapsUrl}" target="_blank" rel="noreferrer" style="color:#0284C7;font-weight:700">Directions ↗</a>
          </div>`
        )
        .addTo(groupLayer);
    });

    // Purple markers for built-in / live OSM hospitals near selected location
    nearbyHospitals.slice(0, 25).forEach((h) => {
      if (!h.latitude || !h.longitude) return;
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${h.latitude},${h.longitude}`;
      L.circleMarker([h.latitude, h.longitude], {
        radius: h.source === "REGISTERED" ? 9 : 6,
        color: "#FFFFFF",
        weight: 2,
        fillColor: h.source === "REGISTERED" ? "#059669" : "#7C3AED",
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<div style="font-size:13px">
            <strong>${h.name}${h.verified ? " ✓" : ""}</strong><br/>
            ${h.address || h.city}<br/>
            <a href="${mapsUrl}" target="_blank" rel="noreferrer" style="color:#7C3AED;font-weight:700">Directions ↗</a>
          </div>`
        )
        .addTo(groupLayer);
    });
  }, [filteredReqs, filteredDonors, filteredInv, nearbyHospitals]);

  const useGps = () => {
    if (!navigator.geolocation) {
      onToast("GPS not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = nearestCity(pos.coords.latitude, pos.coords.longitude);
        onCityChange(c.name, pos.coords.latitude, pos.coords.longitude);
        onToast(`Centered near ${c.name}.`);
      },
      () => onToast("Location permission denied.")
    );
  };

  const searchLiveOsm = async () => {
    if (!lat || !lon) {
      onToast("Pick a city or GPS first.");
      return;
    }
    setLoadingOsm(true);
    try {
      const found = await fetchLiveOsmHospitals(lat, lon, city);
      setOsmHospitals(found);
      onToast(found.length > 0 ? `Loaded ${found.length} more hospitals near ${city}!` : "No extra hospitals found.");
    } finally {
      setLoadingOsm(false);
    }
  };

  return (
    <div className="container stack">
      <div className="row-between">
        <div>
          <h1 style={{ color: "var(--brand)", fontSize: 28 }}>
            {isHospital ? t("mapHospitalTitle") : t("mapTitle")}
          </h1>
          <p className="text-xs text-muted">
            {filteredReqs.length} requests · {filteredDonors.length} donor zones · {nearbyHospitals.length} {isHospital ? "partner banks" : "hospitals"}
          </p>
        </div>
        <div className="row">
          <button className="btn btn-outline btn-sm" onClick={useGps} title="Use GPS">
            <LocateFixed size={15} />
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setShowCity(true)}>
            <MapPin size={15} /> {city || "City"}
          </button>
        </div>
      </div>

      {/* Blood group chips */}
      <div className="chip-scroll">
        <button className={`chip ${group === "" ? "active" : ""}`} onClick={() => setGroup("")}>
          All
        </button>
        {BLOOD_GROUPS.map((bg) => (
          <button key={bg} className={`chip ${group === bg ? "active" : ""}`} onClick={() => setGroup(group === bg ? "" : bg)}>
            {bg}
          </button>
        ))}
      </div>

      {/* Legend */}
      <div className="row-wrap text-xs text-muted">
        <span className="row" style={{ gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#D7263D" }} /> Requests
        </span>
        <span className="row" style={{ gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#0284C7" }} /> Live Stock
        </span>
        <span className="row" style={{ gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#7C3AED" }} /> Hospitals
        </span>
        <span className="row" style={{ gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#0F766E" }} /> Donor zones
        </span>
      </div>

      {/* Interactive Keyless Leaflet Map */}
      <div
        ref={mapContainerRef}
        style={{
          borderRadius: 20,
          overflow: "hidden",
          border: "1px solid var(--outline)",
          height: 320,
          width: "100%",
          zIndex: 1,
        }}
      />

      {/* Nearby Hospitals Directory */}
      <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
        <h3>
          {isHospital ? "Partner Hospitals & Blood Banks" : "Nearby Hospitals & Blood Banks"} ({nearbyHospitals.length})
        </h3>
        <div className="row" style={{ gap: 6 }}>
          <button
            className={`btn btn-sm ${showAllIndia ? "btn-brand" : "btn-outline"}`}
            onClick={() => setShowAllIndia((v) => !v)}
          >
            {showAllIndia ? t("allIndia") : `${t("nearbyFilter")} (<80 km)`}
          </button>
          <button className="btn btn-outline btn-sm" disabled={loadingOsm} onClick={searchLiveOsm}>
            <Globe size={14} /> {loadingOsm ? "Loading..." : t("findLiveNearby")}
          </button>
        </div>
      </div>
      <div style={{ position: "relative" }}>
        <Search size={15} style={{ position: "absolute", left: 12, top: 14, color: "var(--muted)" }} />
        <input
          className="input"
          style={{ paddingLeft: 36 }}
          placeholder="Search any hospital name, area or city..."
          value={hospitalSearch}
          onChange={(e) => setHospitalSearch(e.target.value)}
        />
      </div>

      <motion.div
        className="stack-sm"
        variants={listContainerVariants}
        initial="initial"
        animate="animate"
      >
        {nearbyHospitals.slice(0, 20).map((h) => {
          const url = `https://www.google.com/maps/search/?api=1&query=${h.latitude},${h.longitude}`;
          const isSelfHospital = isHospital && h.source === "REGISTERED" && h.hospitalUid === currentUid;
          return (
            <motion.div
              key={h.id}
              variants={listItemVariants}
              className="card stack-sm"
              style={isSelfHospital ? { borderColor: "var(--safe)", background: "var(--safe-soft)" } : undefined}
            >
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="fw-bold text-sm">{h.name}</span>
                    {isSelfHospital && (
                      <span className="badge badge-safe">{t("yourHospital")}</span>
                    )}
                    {!isSelfHospital && h.source === "REGISTERED" && h.verified ? (
                      <span className="badge badge-safe">
                        <BadgeCheck size={11} /> Live Verified
                      </span>
                    ) : !isSelfHospital ? (
                      <span className="badge badge-brand" style={{ fontSize: 10 }}>
                        {h.type === "BLOOD_BANK" ? "Blood Bank" : h.type === "GOVERNMENT" ? "Govt" : h.source === "OSM" ? "OSM Live" : "Directory"}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-muted">
                    {h.address || h.city} · {h.city}
                    {Number.isFinite(h.distanceKm) ? ` · ${h.distanceKm} km` : ""}
                  </div>
                </div>
                <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noreferrer" title="Directions">
                  <Navigation size={14} />
                </a>
              </div>
              {isSelfHospital ? (
                <div className="text-xs text-safe fw-bold">
                  Yeh aapka registered blood bank hai. Patients & donors yahan se aapko direct request bhej sakte hain.
                </div>
              ) : isHospital ? (
                <div className="row">
                  <motion.button whileTap={{ scale: 0.97 }} className="btn btn-brand btn-sm flex-1" onClick={() => onRequestFromHospital(h)}>
                    <Droplet size={14} /> {t("requestTransfer")}
                  </motion.button>
                  <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noreferrer">
                    <Navigation size={14} /> Directions
                  </a>
                </div>
              ) : (
                <div className="row">
                  <motion.button whileTap={{ scale: 0.97 }} className="btn btn-action btn-sm flex-1" onClick={() => onRequestFromHospital(h)}>
                    <Droplet size={14} /> {t("requestBlood")}
                  </motion.button>
                  <motion.button whileTap={{ scale: 0.97 }} className="btn btn-safe btn-sm flex-1" onClick={() => onDonateToHospital(h)}>
                    <HeartHandshake size={14} /> {t("donateHere")}
                  </motion.button>
                </div>
              )}
            </motion.div>
          );
        })}
      </motion.div>

      <h3>Active requests ({filteredReqs.length})</h3>
      {filteredReqs.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Droplet size={24} />
          </div>
          <div className="fw-bold">No matching requests</div>
          <p className="text-xs text-muted">Try changing the blood group filter.</p>
        </div>
      ) : (
        <div className="stack-sm">
          {filteredReqs.map((r) => {
            const km = haversineKm(lat, lon, r.latitude, r.longitude);
            const url = `https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`;
            return (
              <div key={r.id} className="card row">
                <BloodDrop group={r.bloodGroup} size={44} />
                <div className="flex-1">
                  <div className="fw-bold text-sm">{r.hospitalName}</div>
                  <div className="text-xs text-muted">
                    {r.units}u · {r.city}
                    {Number.isFinite(km) ? ` · ${km} km` : ""}
                  </div>
                </div>
                <a className="btn btn-safe btn-sm" href={url} target="_blank" rel="noreferrer">
                  <Navigation size={15} />
                </a>
              </div>
            );
          })}
        </div>
      )}

      <h3>Live blood bank stock ({filteredInv.length})</h3>
      {filteredInv.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Building2 size={24} />
          </div>
          <div className="fw-bold">No live stock posted yet</div>
          <p className="text-xs text-muted">Verified hospitals adding stock appear here instantly.</p>
        </div>
      ) : (
        <div className="stack-sm">
          {filteredInv.map((inv) => {
            const km = haversineKm(lat, lon, inv.latitude, inv.longitude);
            const url = `https://www.google.com/maps/search/?api=1&query=${inv.latitude},${inv.longitude}`;
            const expMs = typeof inv.expiryDateMillis === "number" && inv.expiryDateMillis > 0 ? inv.expiryDateMillis : 0;
            const daysExp = expMs ? Math.ceil((expMs - Date.now()) / 86400000) : null;
            const isSelf = isHospital && inv.userId === currentUid;
            return (
              <div key={inv.id} className="card row">
                <BloodDrop group={inv.bloodGroup} size={42} highlight={daysExp === null || daysExp >= 0} />
                <div className="flex-1">
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="fw-bold text-sm">{inv.hospitalName}</span>
                    {isSelf && <span className="badge badge-brand">Your Stock</span>}
                    {inv.verified && (
                      <span className="badge badge-safe">
                        <BadgeCheck size={12} /> Verified
                      </span>
                    )}
                    {daysExp !== null && daysExp < 0 && <span className="badge badge-critical">Expired</span>}
                    {daysExp !== null && daysExp >= 0 && daysExp <= 7 && (
                      <span className={`badge ${daysExp <= 3 ? "badge-critical" : "badge-urgent"}`}>
                        Exp {daysExp}d
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted">
                    {inv.unitsAvailable}u {componentShort(inv.component)} · {inv.city}
                    {Number.isFinite(km) ? ` · ${km} km` : ""}
                    {expMs ? ` · Exp ${formatShortDate(expMs)}` : ""}
                  </div>
                </div>
                <a className="btn btn-outline btn-sm" href={url} target="_blank" rel="noreferrer">
                  <Navigation size={15} />
                </a>
              </div>
            );
          })}
        </div>
      )}

      {showCity && (
        <CityPickerModal
          currentCity={city}
          onClose={() => setShowCity(false)}
          onSelect={(c) => {
            onCityChange(c.name, c.latitude, c.longitude);
            setShowCity(false);
          }}
        />
      )}
    </div>
  );
};
