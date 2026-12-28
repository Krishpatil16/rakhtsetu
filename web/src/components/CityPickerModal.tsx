import React, { useMemo, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import { searchCities } from "../data/cities";
import { IndiaCity } from "../lib/types";
import { ModalShell } from "./Motion";

interface Props {
  currentCity: string;
  onSelect: (city: IndiaCity) => void;
  onClose: () => void;
}

export const CityPickerModal: React.FC<Props> = ({ currentCity, onSelect, onClose }) => {
  const [query, setQuery] = useState("");
  const cities = useMemo(() => searchCities(query, 60), [query]);

  return (
    <ModalShell onClose={onClose} className="modal">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h3>Choose city</h3>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div style={{ position: "relative", marginBottom: 10 }}>
          <Search size={17} style={{ position: "absolute", left: 12, top: 14, color: "var(--muted)" }} />
          <input
            className="input"
            style={{ paddingLeft: 38 }}
            placeholder="Search city or state..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>
        <div style={{ maxHeight: 340, overflowY: "auto" }}>
          {cities.map((c) => {
            const active = c.name.toLowerCase() === (currentCity || "").toLowerCase();
            return (
              <button key={`${c.name}-${c.state}`} className="city-item" onClick={() => onSelect(c)}>
                <MapPin size={17} style={{ color: active ? "var(--brand)" : "var(--muted)", flexShrink: 0 }} />
                <div>
                  <div className="fw-bold" style={{ fontSize: 14, color: active ? "var(--brand)" : "var(--text)" }}>
                    {c.name}
                  </div>
                  <div className="text-xs text-muted">{c.state}</div>
                </div>
              </button>
            );
          })}
          {cities.length === 0 && (
            <p className="text-sm text-muted" style={{ padding: 16, textAlign: "center" }}>
              No matching city found.
            </p>
          )}
        </div>
    </ModalShell>
  );
};
