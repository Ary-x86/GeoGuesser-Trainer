import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import clsx from "clsx";

/**
 * Pre-projected (Equal Earth) country shapes from /geo/world-paths.json, drawn as SVG.
 * The United States and Canada are split into states/provinces ("US-OH", "CA-QC").
 * Countries too small to draw (Monaco, Malta…) get a dot so they can still light up.
 */

export interface GeoShape {
  code: string;
  name: string;
  parent?: string;
  d: string;
  c: [number, number];
  b: [number, number, number, number];
  a: number;
}
export interface GeoData {
  width: number;
  height: number;
  features: GeoShape[];
  parents: Record<string, { name: string; c: [number, number]; b: [number, number, number, number]; a: number; outline: string }>;
}

let geoPromise: Promise<GeoData> | null = null;
export function loadGeo() {
  if (!geoPromise) geoPromise = fetch("/geo/world-paths.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error("geo"))));
  return geoPromise;
}

export function useGeo() {
  const [geo, setGeo] = useState<GeoData | null>(null);
  useEffect(() => {
    let on = true;
    loadGeo()
      .then((g) => on && setGeo(g))
      .catch(() => {
        geoPromise = null;
      });
    return () => {
      on = false;
    };
  }, []);
  return geo;
}

// Equal Earth, same constants as scripts/build_geo.py, for framing regions by lon/lat.
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
const XMAX = (2 * Math.sqrt(3) * Math.PI) / (3 * A1);
function ee(lon: number, lat: number) {
  const lam = (lon * Math.PI) / 180, th = Math.asin(M * Math.sin((lat * Math.PI) / 180));
  const t2 = th * th, t6 = t2 * t2 * t2;
  return [(2 * Math.sqrt(3) * lam * Math.cos(th)) / (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1)), A4 * t6 * t2 * th + A3 * t6 * th + A2 * t2 * th + A1 * th];
}
const Y_TOP = ee(0, 83.8)[1];
export function project(lon: number, lat: number, width = 1000) {
  const s = width / 2 / XMAX;
  const [x, y] = ee(lon, lat);
  return [x * s + width / 2, (Y_TOP - y) * s] as const;
}

export type Frame = "world" | "europe" | "us" | "ca" | "americas" | "asia" | "africa" | "oceania";
const FRAMES: Record<Exclude<Frame, "world">, [number, number, number, number]> = {
  // lon/lat boxes: west, south, east, north
  europe: [-25, 34, 45, 71.5],
  us: [-126, 23, -66, 50],
  ca: [-141, 41, -52, 72],
  americas: [-170, -56, -30, 72],
  asia: [25, -11, 150, 56],
  africa: [-20, -36, 53, 38],
  oceania: [94, -48, 180, 10],
};

export function frameBox(frame: Frame, geo: GeoData): [number, number, number, number] {
  if (frame === "world") return [0, 0, geo.width, geo.height];
  const [w, s, e, n] = FRAMES[frame];
  const pts = [project(w, n), project(e, n), project(w, s), project(e, s), project((w + e) / 2, n), project((w + e) / 2, s)];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // keep the frame at least as wide as the world map's aspect allows
  const aspect = geo.width / geo.height;
  let bw = x1 - x0, bh = y1 - y0;
  if (bw / bh < aspect) {
    const nw = bh * aspect;
    return [x0 - (nw - bw) / 2, y0, nw, bh];
  }
  const nh = bw / aspect;
  bh = nh;
  return [x0, y0 - (nh - (y1 - y0)) / 2, bw, bh];
}

export interface ShapeStyle {
  fill: string;
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
  /** dot for tiny states even if they have a path */
  emphasize?: boolean;
}

interface Props {
  styleOf: (code: string, shape: GeoShape) => ShapeStyle;
  frame?: Frame;
  onHover?: (code: string | null, shape: GeoShape | null) => void;
  onSelect?: (code: string, shape: GeoShape) => void;
  className?: string;
  /** outline (e.g. the true country) */
  outline?: string[];
  label?: string;
  children?: ReactNode;
  /** re-render key: change when styles change */
  version?: string | number;
}

const Shapes = memo(function Shapes({ geo, styleOf, onHover, onSelect, outline, scale }: { geo: GeoData; styleOf: Props["styleOf"]; onHover?: Props["onHover"]; onSelect?: Props["onSelect"]; outline: Set<string>; scale: number; version?: string | number }) {
  const sw = 0.35 * scale;
  return (
    <>
      {geo.features.map((f) => {
        const st = styleOf(f.code, f);
        const tiny = f.a < 6;
        const common = {
          onMouseEnter: onHover ? () => onHover(f.code, f) : undefined,
          onMouseLeave: onHover ? () => onHover(null, null) : undefined,
          onClick: onSelect ? () => onSelect(f.code, f) : undefined,
          style: { transition: "fill 420ms ease, fill-opacity 420ms ease, stroke 420ms ease" },
          className: clsx(onSelect && "cursor-pointer", "outline-none"),
        };
        return (
          <g key={f.code} data-code={f.code}>
            {f.d && <path d={f.d} fill={st.fill} fillOpacity={st.opacity ?? 1} stroke={st.stroke ?? "var(--color-night)"} strokeWidth={(st.strokeWidth ?? 1) * sw} strokeLinejoin="round" {...common} />}
            {tiny && (
              <circle
                cx={f.c[0]}
                cy={f.c[1]}
                r={(st.emphasize ? 3.2 : 2.3) * scale}
                fill={st.fill}
                fillOpacity={Math.max(st.opacity ?? 1, 0.35)}
                stroke={st.stroke ?? "var(--color-night)"}
                strokeWidth={0.6 * scale}
                {...common}
              />
            )}
          </g>
        );
      })}
      {/* country outlines over split countries, and requested outlines */}
      {Object.entries(geo.parents).map(([code, p]) => (
        <path key={`o-${code}`} d={p.outline} fill="none" stroke="var(--color-night)" strokeWidth={0.9 * sw} pointerEvents="none" />
      ))}
      {[...outline].map((code) => {
        const f = geo.features.filter((x) => x.code === code || x.parent === code);
        const p = geo.parents[code];
        return (
          <g key={`hl-${code}`} pointerEvents="none">
            {p ? (
              <path d={p.outline} fill="none" stroke="var(--color-tide)" strokeWidth={3.2 * sw} />
            ) : (
              f.map((x) => (x.d ? <path key={x.code} d={x.d} fill="none" stroke="var(--color-tide)" strokeWidth={3.2 * sw} /> : <circle key={x.code} cx={x.c[0]} cy={x.c[1]} r={5 * scale} fill="none" stroke="var(--color-tide)" strokeWidth={1.4 * scale} />))
            )}
          </g>
        );
      })}
    </>
  );
});

export function WorldMap({ styleOf, frame = "world", onHover, onSelect, className, outline, label, children, version }: Props) {
  const geo = useGeo();
  const box = useMemo(() => (geo ? frameBox(frame, geo) : [0, 0, 1000, 433]), [geo, frame]);
  const scale = geo ? box[2] / geo.width : 1;
  const outlineSet = useMemo(() => new Set(outline || []), [outline]);
  return (
    <div className={clsx("relative overflow-hidden rounded-[var(--radius-card)] border border-ridge/60 bg-night-deep", className)}>
      {/* graticule-like sea texture */}
      <svg className="pointer-events-none absolute inset-0 size-full opacity-[0.35]" aria-hidden>
        <defs>
          <pattern id="gt-sea" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M0 14h28M14 0v28" stroke="var(--color-ridge)" strokeWidth="0.5" strokeOpacity="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#gt-sea)" />
      </svg>
      {geo ? (
        <motion.svg
          role="img"
          aria-label={label || "World map"}
          className="relative block h-auto w-full"
          initial={false}
          animate={{ viewBox: box.map((n) => n.toFixed(1)).join(" ") }}
          transition={{ duration: 0.7, ease: [0.3, 0.7, 0.2, 1] }}
          viewBox={box.map((n) => n.toFixed(1)).join(" ")}
          preserveAspectRatio="xMidYMid meet"
          style={{ aspectRatio: `${geo.width} / ${geo.height}` }}
        >
          <Shapes geo={geo} styleOf={styleOf} onHover={onHover} onSelect={onSelect} outline={outlineSet} scale={scale} version={version} />
          {children}
        </motion.svg>
      ) : (
        <div className="aspect-[1000/433] w-full animate-pulse bg-dusk/40" />
      )}
    </div>
  );
}

/** Mix a hex colour toward another (for fading eliminated countries into the sea). */
export function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}
