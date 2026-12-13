import { db, now } from "../db.js";
import { getSettings } from "../config.js";
import { countryAt } from "./countries.js";

export interface PlaceInfo {
  countryCode: string | null;
  countryName: string | null;
  continent: string | null;
  region: string | null;
  label: string;
  address: Record<string, string>;
}

let lastCall = 0;

async function nominatim(lat: number, lng: number): Promise<Record<string, string> | null> {
  // Nominatim usage policy: max 1 request/second, identify the application.
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=12&addressdetails=1&accept-language=en`;
  const res = await fetch(url, { headers: { "User-Agent": "GeoTrainer/0.1 (self-hosted GeoGuessr practice tool)" } });
  if (!res.ok) return null;
  const j: any = await res.json();
  return j?.address ?? null;
}

/** Country from offline boundaries, region names from Nominatim (cached) when enabled. */
export async function reverseGeocode(lat: number, lng: number): Promise<PlaceInfo> {
  const hit = countryAt(lat, lng);
  let address: Record<string, string> = {};
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = db.prepare("SELECT json FROM geocode_cache WHERE key = ?").get(key) as { json: string } | undefined;
  if (cached) address = JSON.parse(cached.json);
  else if (getSettings().nominatim.enabled) {
    try {
      const a = await nominatim(lat, lng);
      if (a) {
        address = a;
        db.prepare("INSERT OR REPLACE INTO geocode_cache (key, json, created_at) VALUES (?, ?, ?)").run(key, JSON.stringify(a), now());
      }
    } catch {
      /* offline is fine */
    }
  }
  const region = address.state || address.region || address.province || address.county || address.state_district || null;
  const locality = address.city || address.town || address.village || address.hamlet || address.municipality || address.county || null;
  const countryName = hit?.name || address.country || null;
  const countryCode = hit?.code || (address.country_code ? address.country_code.toUpperCase() : null);
  const label = [locality, region, countryName].filter((x, i, arr) => x && arr.indexOf(x) === i).join(", ");
  return {
    countryCode,
    countryName,
    continent: hit?.continent || null,
    region,
    label: label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    address,
  };
}
