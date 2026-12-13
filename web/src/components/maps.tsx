import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMap, useMapEvents, Tooltip } from "react-leaflet";
import L from "leaflet";

// OpenStreetMap's own tiles need no key. Swap in another raster source with VITE_TILE_URL / VITE_TILE_ATTR
// (e.g. a MapTiler or Stadia URL with your key) if you host this for many people: OSM asks heavy users to.
export const TILE_URL = import.meta.env.VITE_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTR = import.meta.env.VITE_TILE_ATTR || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export interface LatLng { lat: number; lng: number }

function pin(color: string, glyph = "") {
  return L.divIcon({
    className: "",
    iconSize: [30, 40],
    iconAnchor: [15, 38],
    html: `<svg width="30" height="40" viewBox="0 0 30 40" style="filter: drop-shadow(0 4px 6px rgb(0 0 0 / .45))"><path d="M15 1C7.3 1 1.5 6.9 1.5 14.3 1.5 24.6 15 39 15 39s13.5-14.4 13.5-24.7C28.5 6.9 22.7 1 15 1z" fill="${color}" stroke="#15122e" stroke-width="2"/><circle cx="15" cy="14.5" r="5.5" fill="#15122e"/>${glyph}</svg>`,
  });
}
export const guessIcon = pin("#4de1d2");
export const answerIcon = pin("#ff5da2");
export const dotIcon = (color = "#ffb547") =>
  L.divIcon({ className: "", iconSize: [14, 14], iconAnchor: [7, 7], html: `<span style="display:block;width:14px;height:14px;border-radius:99px;background:${color};border:2px solid #15122e;box-shadow:0 0 0 3px ${color}55"></span>` });

function ClickCatcher({ onClick }: { onClick?: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      onClick?.({ lat: e.latlng.lat, lng: ((((e.latlng.lng + 180) % 360) + 360) % 360) - 180 });
    },
  });
  return null;
}

function FitTo({ points, padding = 60, maxZoom = 12 }: { points: LatLng[]; padding?: number; maxZoom?: number }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.flyTo([points[0].lat, points[0].lng], Math.min(maxZoom, Math.max(map.getZoom(), 6)), { duration: 1.1 });
    else map.flyToBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [padding, padding], maxZoom, duration: 1.2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

export function GuessMap({
  guess,
  onGuess,
  answer,
  center = { lat: 20, lng: 10 },
  zoom = 2,
  className,
  dark = false,
  extraMarkers,
}: {
  guess?: LatLng | null;
  onGuess?: (p: LatLng) => void;
  answer?: LatLng | null;
  center?: LatLng;
  zoom?: number;
  className?: string;
  dark?: boolean;
  extraMarkers?: { pos: LatLng; label: string; color?: string; onClick?: () => void }[];
}) {
  const line = useMemo(() => (guess && answer ? ([[guess.lat, guess.lng], [answer.lat, answer.lng]] as [number, number][]) : null), [guess, answer]);
  const fit = answer ? [answer, ...(guess ? [guess] : [])] : [];
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={zoom}
      minZoom={1}
      worldCopyJump
      className={className}
      zoomControl={false}
      attributionControl
      style={{ cursor: onGuess && !answer ? "crosshair" : undefined }}
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} maxZoom={19} className={dark ? "gt-tiles-dark" : undefined} />
      <InvalidateOnResize />
      {!answer && <ClickCatcher onClick={onGuess} />}
      {guess && <Marker position={[guess.lat, guess.lng]} icon={guessIcon} />}
      {answer && <Marker position={[answer.lat, answer.lng]} icon={answerIcon} />}
      {line && <Polyline positions={line} pathOptions={{ color: "#15122e", weight: 5, opacity: 0.5 }} />}
      {line && <Polyline positions={line} pathOptions={{ color: "#ffb547", weight: 3, dashArray: "8 8", className: "gt-dash" }} />}
      {extraMarkers?.map((m, i) => (
        <Marker key={i} position={[m.pos.lat, m.pos.lng]} icon={dotIcon(m.color)} eventHandlers={m.onClick ? { click: m.onClick } : undefined}>
          <Tooltip className="gt-tip" direction="top" offset={[0, -8]}>
            {m.label}
          </Tooltip>
        </Marker>
      ))}
      {fit.length > 0 && <FitTo points={fit} />}
      <style>{`.gt-dash { animation: gt-dash 1.2s linear infinite; } @keyframes gt-dash { to { stroke-dashoffset: -32; } }`}</style>
    </MapContainer>
  );
}

/** Small map that follows a point (used next to Street View while capturing). */
export function FollowMap({ point, className, onPick }: { point: LatLng | null; className?: string; onPick?: (p: LatLng) => void }) {
  return (
    <MapContainer center={point ? [point.lat, point.lng] : [20, 0]} zoom={point ? 14 : 2} className={className} zoomControl={false} worldCopyJump>
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} maxZoom={19} />
      <InvalidateOnResize />
      <ClickCatcher onClick={onPick} />
      {point && <Marker position={[point.lat, point.lng]} icon={answerIcon} />}
      {point && <Recenter point={point} />}
    </MapContainer>
  );
}

function Recenter({ point }: { point: LatLng }) {
  const map = useMap();
  useEffect(() => {
    map.panTo([point.lat, point.lng], { animate: true });
  }, [point.lat, point.lng, map]);
  return null;
}
