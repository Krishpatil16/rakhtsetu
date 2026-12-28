import { IndiaCity } from "../lib/types";
import { haversineKm } from "../lib/bloodEngine";
import citiesData from "./cities.json";

/**
 * Single source of truth synced from `shared/cities.json`
 * (mirrored into `web/src/data/cities.json` and `app/src/main/assets/cities.json`).
 */
export const INDIA_CITIES: IndiaCity[] = citiesData as IndiaCity[];

export function searchCities(query: string, limit = 50): IndiaCity[] {
  const q = (query || "").trim().toLowerCase();
  if (!q) return INDIA_CITIES.slice(0, limit);
  return INDIA_CITIES.filter(
    (c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q)
  ).slice(0, limit);
}

export function nearestCity(lat: number, lon: number): IndiaCity {
  let best = INDIA_CITIES[0];
  let bestDist = Infinity;
  for (const c of INDIA_CITIES) {
    const d = haversineKm(lat, lon, c.latitude, c.longitude);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}
