export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371.0088;
  const t = Math.PI / 180;
  const dLat = (b.lat - a.lat) * t;
  const dLng = (b.lng - a.lng) * t;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatKm(km: number | null) {
  if (km == null) return "No guess";
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString()} km`;
}

export function formatCoord(lat: number, lng: number, digits = 4) {
  return `${lat.toFixed(digits)}, ${lng.toFixed(digits)}`;
}

/**
 * Accepts "lat, lng", "lat lng", DMS like 41°24'12.2"N 2°10'26.5"E, and Google Maps URLs
 * (…/@lat,lng,… or …?q=lat,lng or …!3dlat!4dlng). Returns null when nothing parses.
 */
export function parseCoordinates(input: string): { lat: number; lng: number; heading?: number } | null {
  const s = input.trim();
  if (!s) return null;
  const valid = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  let m = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (m && valid(+m[1], +m[2])) return { lat: +m[1], lng: +m[2] };
  m = s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,[^/]*?(\d+(?:\.\d+)?)h)?/);
  if (m && valid(+m[1], +m[2])) return { lat: +m[1], lng: +m[2], ...(m[3] ? { heading: +m[3] } : {}) };
  m = s.match(/[?&](?:q|query|ll|viewpoint|cbll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (m && valid(+m[1], +m[2])) return { lat: +m[1], lng: +m[2] };
  const dms = [...s.matchAll(/(\d+(?:\.\d+)?)°\s*(?:(\d+(?:\.\d+)?)['′]\s*)?(?:(\d+(?:\.\d+)?)["″]\s*)?([NSEW])/gi)];
  if (dms.length === 2) {
    const conv = (d: RegExpMatchArray) => {
      const v = +d[1] + (+d[2] || 0) / 60 + (+d[3] || 0) / 3600;
      return /[SW]/i.test(d[4]) ? -v : v;
    };
    const a = conv(dms[0]);
    const b = conv(dms[1]);
    const latFirst = /[NS]/i.test(dms[0][4]);
    const lat = latFirst ? a : b;
    const lng = latFirst ? b : a;
    if (valid(lat, lng)) return { lat, lng };
  }
  m = s.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*\)?$/);
  if (m && valid(+m[1], +m[2])) return { lat: +m[1], lng: +m[2] };
  return null;
}

export const compassPoint = (h: number) =>
  ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round((((h % 360) + 360) % 360) / 22.5) % 16];

export const flagOf = (code?: string | null) =>
  code && code.length === 2 ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🏳️";
