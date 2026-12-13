import fs from "node:fs";
import path from "node:path";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point } from "@turf/helpers";
import { ASSET_DIR } from "../config.js";

interface Feature {
  type: "Feature";
  properties: { code: string; name: string; continent: string; subregion: string };
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: any };
  bbox?: [number, number, number, number];
}

const fc = JSON.parse(fs.readFileSync(path.join(ASSET_DIR, "countries-50m.json"), "utf8")) as {
  features: Feature[];
};

function bboxOf(f: Feature): [number, number, number, number] {
  let minX = 180, minY = 90, maxX = -180, maxY = -90;
  const walk = (c: any) => {
    if (typeof c[0] === "number") {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[1] > maxY) maxY = c[1];
    } else c.forEach(walk);
  };
  walk(f.geometry.coordinates);
  return [minX, minY, maxX, maxY];
}
for (const f of fc.features) f.bbox = bboxOf(f);

export interface CountryHit {
  code: string;
  name: string;
  continent: string;
  subregion: string;
}

/** Offline country lookup against Natural Earth 1:50m boundaries. */
export function countryAt(lat: number, lng: number): CountryHit | null {
  const pt = point([lng, lat]);
  for (const f of fc.features) {
    const [a, b, c, d] = f.bbox!;
    if (lng < a || lng > c || lat < b || lat > d) continue;
    if (booleanPointInPolygon(pt, f as any)) return { ...f.properties };
  }
  // Coastline points can fall just outside a polygon: take the nearest bbox centre within ~30 km.
  let best: Feature | null = null;
  let bestD = Infinity;
  for (const f of fc.features) {
    const [a, b, c, d] = f.bbox!;
    const dx = lng < a ? a - lng : lng > c ? lng - c : 0;
    const dy = lat < b ? b - lat : lat > d ? lat - d : 0;
    const dist = Math.hypot(dx, dy);
    if (dist < bestD && dist < 0.3) {
      // still require polygon proximity: test a few nudged points
      for (const [ox, oy] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) {
        if (booleanPointInPolygon(point([lng + ox, lat + oy]), f as any)) {
          best = f;
          bestD = dist;
          break;
        }
      }
    }
  }
  return best ? { ...best.properties } : null;
}

export function allCountries(): CountryHit[] {
  const seen = new Map<string, CountryHit>();
  for (const f of fc.features) if (!seen.has(f.properties.code)) seen.set(f.properties.code, { ...f.properties });
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371.0088;
  const toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR;
  const dLng = (lng2 - lng1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** GeoGuessr-style world-map score: 5000 * e^(-d / 1492.7 km). Within 25 m counts as a perfect 5000. */
export function scoreFor(distanceKm: number) {
  if (distanceKm <= 0.025) return 5000;
  return Math.round(5000 * Math.exp(-distanceKm / 1492.7));
}
