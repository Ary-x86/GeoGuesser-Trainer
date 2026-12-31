import type { ReactNode } from "react";

/**
 * Small drawings of the poles in the two pole trainings, after the pictures in the video. All of
 * them carry their wire at the same height, so a row of poles can be strung together.
 */
const WOOD = "#8a6446";
const DARK = "#5b3d2b";
const CONCRETE = "#b9b7b0";
const PALE = "#d6d3ca";
const METAL = "#8d99a8";
const RUST = "#9a5a3c";
const INK = "#1c1d22";
const YELLOW = "#f3b32c";
const ORANGE = "#ee7d2b";
const GLASS = "#e9e4d8";

type Top = "bar" | "wide" | "trident" | "one-side" | "same" | "alternate" | "arm" | "french" | "hook" | "bent" | "none" | "nibs" | "birds" | "metal-a" | "angle" | "spike" | "bulbs" | "long" | "two-bars" | "side-frame" | "float" | "hooks" | "metal-bar";
interface Pole {
  color: string;
  w?: number;
  /** Shaft: solid by default. */
  body?: "sections" | "small-sections" | "dots" | "top-dots" | "holes" | "holes-down" | "holes-middle" | "hollow" | "mesh" | "ladder" | "stobie" | "open" | "a-frame" | "double" | "twin";
  top: Top;
  /** Painted or stuck on the pole. */
  extra?: ReactNode;
}

// The wire hangs at this height, see RoadStrip.
const Y = 6;
const BOT = 72;

const dot = (x: number, y = Y, r = 1.5, c = GLASS) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={c} />;
const arm = (x1: number, y1: number, x2: number, y2: number, c = "#6f6a66", w = 1.6) => <line key={`${x1}-${y1}-${x2}-${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={w} strokeLinecap="round" />;
const rect = (y: number, h: number, c: string, w = 5) => <rect key={y} x={16 - w / 2} y={y} width={w} height={h} fill={c} />;
const slants = (y: number, h: number, c: string, base: string, step: number, w = 5) => (
  <g>
    {rect(y, h, base, w)}
    {Array.from({ length: Math.floor(h / step) }, (_, i) => (
      <path key={i} d={`M${16 - w / 2} ${y + i * step + step * 0.9}l${w} ${-step * 0.45}v${step * 0.45}l${-w} ${step * 0.45}z`} fill={c} />
    ))}
  </g>
);

const TOPS: Record<Top, ReactNode> = {
  none: null,
  bar: [arm(8, Y + 2, 24, Y + 2), dot(9), dot(16, Y - 1), dot(23)],
  wide: [arm(6, Y + 2, 26, Y + 2, "#5d6470", 1.2), dot(7, Y, 2, "#3b3f49"), dot(16, Y - 2, 2, "#3b3f49"), dot(25, Y, 2, "#3b3f49")],
  trident: [arm(10, Y + 9, 22, Y + 9), arm(16, Y, 16, Y + 4), dot(10, Y + 7, 1.8), dot(22, Y + 7, 1.8), dot(16, Y - 1, 1.8)],
  "one-side": [arm(16, Y + 2, 29, Y + 2, METAL), arm(16, Y + 8, 26, Y + 2, METAL, 1), dot(20), dot(24.5), dot(28.5)],
  same: [6, 12, 18].map((d) => [arm(16, Y - 4 + d, 26, Y - 5 + d, PALE, 2.4), dot(26, Y - 7 + d, 1.4)]),
  alternate: [arm(16, Y + 2, 25, Y + 1, PALE, 2.2), arm(16, Y + 9, 7, Y + 8, PALE, 2.2), arm(16, Y + 16, 25, Y + 15, PALE, 2.2), dot(25, Y + 4, 1.2), dot(7, Y + 11, 1.2), dot(25, Y + 18, 1.2)],
  arm: [<path key="a" d={`M6 ${Y + 1}L16 ${Y + 5}L26 ${Y + 1}Z`} fill={PALE} />, dot(8, Y - 1), dot(16, Y - 1), dot(24, Y - 1)],
  french: [arm(6, Y + 3, 11, Y), arm(11, Y, 21, Y), arm(21, Y, 26, Y + 3), arm(11, Y, 16, Y + 9, "#6f6a66", 1), arm(21, Y, 16, Y + 9, "#6f6a66", 1), dot(6.5, Y + 6, 1.3), dot(16, Y + 3, 1.3), dot(25.5, Y + 6, 1.3)],
  hook: [arm(16, Y - 1, 16, Y + 4), dot(16, Y - 1, 1.7)],
  bent: [arm(8, Y + 4, 24, Y), dot(8, Y + 1, 2.2, "#3f5a55"), dot(16, Y - 1, 2.2, "#3f5a55"), dot(24, Y - 3, 2.2, "#3f5a55")],
  nibs: [2, 6, 10, 14].map((d) => [arm(13, Y + d, 16, Y + d, "#cfcabd", 1.2), dot(12, Y + d, 1.2)]),
  birds: [arm(6, Y + 1, 26, Y + 1), arm(8, Y + 8, 24, Y + 8), ...[7, 11, 15, 19, 23].map((x) => dot(x + 0.5, Y - 1, 1.2)), ...[9, 13, 19, 23].map((x) => dot(x, Y + 6, 1.2))],
  "metal-a": [arm(16, Y - 1, 10, Y + 10, METAL), arm(16, Y - 1, 22, Y + 10, METAL), arm(7, Y + 10, 25, Y + 10, METAL), dot(16, Y - 2, 1.8), dot(7, Y + 8, 1.8), dot(25, Y + 8, 1.8)],
  angle: [arm(7, Y + 4, 25, Y, DARK, 2), arm(7, Y + 4, 25, Y + 12, DARK, 2), dot(9, Y + 7, 1.2), dot(25, Y + 3, 1.2), dot(24, Y + 15, 1.2)],
  spike: [<path key="s" d={`M14.4 ${Y + 6}L16 ${Y - 6}L17.6 ${Y + 6}Z`} fill={PALE} />, arm(16, Y + 4, 5, Y + 1), dot(6, Y - 1, 1.3), dot(10, Y, 1.3)],
  bulbs: [arm(9, Y + 3, 23, Y + 3), <rect key="l" x="4" y={Y + 1.4} width="7" height="3.4" rx="1.4" fill={GLASS} />, <rect key="r" x="21" y={Y + 1.4} width="7" height="3.4" rx="1.4" fill={GLASS} />, <rect key="t" x="14.3" y={Y - 6} width="3.4" height="8" rx="1.4" fill={GLASS} />],
  long: [arm(6, Y + 2, 26, Y + 2, "#6f6a66", 1.3), arm(8, Y + 2, 16, Y + 17, "#6f6a66", 1.1), dot(7, Y, 1.6, "#7b4437"), dot(16, Y, 1.6, "#7b4437"), dot(25, Y, 1.6, "#7b4437")],
  "two-bars": [arm(7, Y + 2, 25, Y + 2, METAL, 1.3), arm(7, Y + 7, 25, Y + 7, METAL, 1.3), dot(8), dot(16), dot(24)],
  float: [arm(14.6, Y + 5, 13, Y + 1, METAL, 1.1), arm(17.4, Y + 5, 19, Y + 1, METAL, 1.1), arm(7, Y + 1, 25, Y + 1, METAL, 1.8), dot(8, Y - 1), dot(16, Y - 1), dot(24, Y - 1)],
  hooks: [arm(16, Y + 4, 22, Y + 3, "#cfcabd", 1.3), arm(16, Y + 12, 10, Y + 11, "#cfcabd", 1.3), arm(16, Y + 20, 22, Y + 19, "#cfcabd", 1.3), dot(22.4, Y + 1, 2), dot(9.6, Y + 9, 2), dot(22.4, Y + 17, 2)],
  "metal-bar": [arm(6, Y + 3, 26, Y + 3, METAL, 2.4), dot(8, Y, 1.7), dot(16, Y - 1, 1.7), dot(24, Y, 1.7)],
  "side-frame": [arm(16, Y + 1, 29, Y - 1, DARK), arm(25, Y, 25, Y + 20, DARK, 1.3), arm(25, Y + 20, 16, Y + 32, DARK, 1.3), arm(16, Y + 11, 26, Y + 9, DARK, 1.2), arm(16, Y + 18, 26, Y + 16, DARK, 1.2), dot(20, Y - 2), dot(24.5, Y - 3), dot(29, Y - 4)],
};

const sticker = (y: number, h: number, c: string) => rect(y, h, c, 5);
const POLES: Record<string, Pole> = {
  intro: { color: WOOD, top: "bar" },
  canada: { color: WOOD, top: "bar", extra: <rect x="19" y="18" width="6" height="9" rx="1.5" fill="#c9ced4" /> },
  "united-states": { color: WOOD, top: "bar", extra: [58, 62, 66].map((y) => rect(y, 1.8, YELLOW)) },
  mexico: { color: PALE, w: 5.4, top: "bent", extra: <path d="M15 12V72M17.4 12V72" stroke="#8f8d86" strokeWidth="0.7" /> },
  guatemala: { color: CONCRETE, top: "bar" },
  "dominican-republic": { color: PALE, w: 5.4, top: "one-side", extra: sticker(52, 20, "#7d858f") },
  colombia: { color: CONCRETE, top: "bar", extra: [[50, YELLOW], [54, INK], [58, YELLOW], [62, INK]].map(([y, c]) => rect(y as number, 4, c as string)) },
  ecuador: { color: CONCRETE, w: 5.6, body: "small-sections", top: "none" },
  peru: { color: CONCRETE, top: "same", extra: [rect(60, 4, YELLOW), rect(64, 4, INK)] },
  chile: { color: PALE, w: 5.6, body: "hollow", top: "bar" },
  argentina: { color: CONCRETE, top: "alternate" },
  uruguay: { color: DARK, top: "trident" },
  brazil: { color: CONCRETE, w: 6, body: "sections", top: "bar" },
  indonesia: { color: CONCRETE, w: 3.6, top: "long" },
  malaysia: { color: CONCRETE, top: "none", extra: [<circle key="c" cx="16" cy="6" r="2.4" fill={CONCRETE} />, rect(42, 11, INK, 5), <path key="t" d="M14.4 45h3.2M14.4 47.6h3.2M14.4 50.2h2" stroke="#fff" strokeWidth="0.9" />] },
  philippines: { color: PALE, top: "one-side" },
  taiwan: { color: CONCRETE, top: "bar", extra: slants(47, 25, INK, ORANGE, 5) },
  japan: { color: CONCRETE, top: "bar", extra: [rect(52, 10, YELLOW), <path key="v" d="M14.6 52V62M17.4 52V62" stroke={INK} strokeWidth="1.2" />] },
  "south-korea": { color: PALE, top: "spike", extra: slants(46, 16, INK, YELLOW, 8) },
  cambodia: { color: CONCRETE, w: 5.6, body: "small-sections", top: "bar" },
  thailand: { color: CONCRETE, w: 5.4, body: "dots", top: "bar" },
  laos: { color: "#a39a86", w: 5.4, body: "dots", top: "two-bars" },
  vietnam: { color: PALE, w: 5.8, body: "holes", top: "bar" },
  bhutan: { color: METAL, w: 2.8, top: "none", extra: arm(23, 14, 19, 72, "#b99a5b", 1.6) },
  bangladesh: { color: CONCRETE, body: "dots", top: "none" },
  "sri-lanka": { color: PALE, w: 5.4, body: "top-dots", top: "none" },
  kyrgyzstan: { color: CONCRETE, body: "a-frame", top: "none", extra: [<path key="a" d="M14 60h4.4v12H14z" fill="#f4f1ea" />, <path key="b" d="M22.6 60h4L29 72h-4.2z" fill="#f4f1ea" />, dot(13), dot(19)] },
  turkey: { color: RUST, w: 8, body: "ladder", top: "wide" },
  uae: { color: METAL, w: 13, body: "mesh", top: "two-bars" },
  jordan: { color: "#59626e", w: 2.8, top: "none", extra: [arm(16, 12, 24, 10, "#59626e", 1.2), dot(25, 10, 1.8, "#f7e3a4")] },
  "israel-palestine": { color: METAL, w: 7, body: "mesh", top: "two-bars" },
  tunisia: { color: METAL, w: 5, body: "mesh", top: "french" },
  ghana: { color: WOOD, w: 3.2, body: "double", top: "bar" },
  nigeria: { color: CONCRETE, w: 6, body: "sections", top: "bar" },
  senegal: { color: PALE, w: 5.8, body: "small-sections", top: "trident" },
  uganda: { color: WOOD, top: "nibs" },
  kenya: { color: WOOD, top: "bar" },
  botswana: { color: DARK, top: "bar" },
  "south-africa": { color: WOOD, top: "birds" },
  eswatini: { color: DARK, top: "nibs" },
  lesotho: { color: WOOD, top: "bent" },
  madagascar: { color: CONCRETE, w: 5.8, body: "small-sections", top: "french" },
  australia: { color: WOOD, top: "two-bars" },
  "south-australia": { color: RUST, w: 6.4, body: "stobie", top: "bar" },
  "northern-territory": { color: RUST, w: 6, body: "open", top: "bar" },
  "western-australia": { color: "#8f8a6d", top: "none", extra: rect(56, 16, "#2f7d4c") },
  tasmania: { color: "#8f8a6d", top: "bent", extra: rect(34, 13, "#6d7a45", 5.8) },
  queensland: { color: "#8f8a6d", top: "none", extra: [rect(38, 14, INK), <path key="n" d="M14.6 41.5l2.8-1M14.6 45l2.8-1M14.6 48.5l2.8-1" stroke="#fff" strokeWidth="1.1" />] },
  victoria: { color: DARK, top: "bulbs" },
  "new-zealand": { color: PALE, w: 5.6, body: "hollow", top: "two-bars", extra: rect(30, 9, "#aeb9c6", 6.4) },
  outro: { color: WOOD, top: "bar" },
  // Europe
  "united-kingdom": { color: WOOD, top: "bar", extra: [...[18, 24, 30, 36].map((y) => arm(12.4, y, 19.6, y, "#c9ced4", 1.1)), rect(46, 7, YELLOW)] },
  ireland: { color: WOOD, top: "one-side", extra: rect(46, 7, YELLOW) },
  france: { color: CONCRETE, w: 5.6, body: "small-sections", top: "french", extra: rect(44, 6, "#3b6fd4", 5.6) },
  belgium: { color: PALE, w: 6, body: "dots", top: "bar" },
  spain: { color: CONCRETE, w: 5.6, body: "sections", top: "french" },
  portugal: { color: CONCRETE, w: 5.8, body: "small-sections", top: "arm", extra: [30, 41.6, 53.2].map((y) => <circle key={y} cx="16" cy={y} r="1.7" fill="#0d1626" />) },
  italy: { color: CONCRETE, top: "two-bars", extra: [8, 16, 24].map((x) => dot(x, Y + 5)) },
  nordics: { color: WOOD, w: 3, top: "bar" },
  czechia: { color: CONCRETE, w: 3.6, body: "twin", top: "float" },
  slovakia: { color: CONCRETE, w: 3.6, body: "twin", top: "wide" },
  hungary: { color: CONCRETE, w: 4.6, body: "holes-down", top: "bar" },
  russia: { color: CONCRETE, w: 5.2, top: "metal-bar" },
  estonia: { color: CONCRETE, body: "a-frame", top: "metal-bar" },
  latvia: { color: WOOD, top: "hooks" },
  lithuania: { color: CONCRETE, w: 5, top: "birds" },
  ukraine: { color: CONCRETE, w: 5.2, top: "metal-bar", extra: rect(56, 16, "#f4f1ea", 5.2) },
  poland: { color: CONCRETE, w: 5.6, body: "holes-middle", top: "bar" },
  romania: { color: CONCRETE, w: 8, body: "holes", top: "bar", extra: rect(56, 6, YELLOW, 8) },
  bulgaria: { color: PALE, top: "arm" },
  greece: { color: "#a4582a", w: 4, top: "long" },
  "north-macedonia": { color: PALE, w: 5, top: "bar" },
  albania: { color: PALE, top: "float" },
  montenegro: { color: CONCRETE, w: 3.4, top: "bar" },
  croatia: { color: WOOD, top: "bar", extra: arm(17, 26, 25, 72, DARK, 2) },
  serbia: { color: METAL, w: 7, body: "mesh", top: "two-bars" },
  slovenia: { color: WOOD, top: "trident" },
};

function Shaft({ p }: { p: Pole }) {
  const w = p.w || 4.2;
  const a = 16 - w / 2;
  const top = Y;
  const h = BOT - top;
  const solid = <rect x={a} y={top} width={w} height={h} fill={p.color} />;
  const hole = (y: number, hh: number, c = "#5f5e5a") => <rect key={y} x={a + w * 0.24} y={y} width={w * 0.52} height={hh} fill={c} />;
  const dots = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / 4) + 1 }, (_, i) => <circle key={i} cx="16" cy={from + i * 4} r="0.75" fill="#4e4c47" />);
  switch (p.body) {
    case "sections":
      return <>{solid}{[36, 48, 60].map((y) => hole(y, 9.5))}{dots(14, 32)}</>;
    case "small-sections":
      return <>{solid}{Array.from({ length: 10 }, (_, i) => hole(13 + i * 5.8, 3.8))}</>;
    case "dots":
      return <>{solid}{dots(12, 70)}</>;
    case "top-dots":
      return <>{solid}{dots(11, 34)}</>;
    case "holes":
      return <>{solid}{[36, 43, 50, 57, 64].map((y) => hole(y, 4.5, "#0d1626"))}</>;
    case "holes-down":
      return <>{solid}{[17, 24, 31, 38, 45, 52, 59, 66].map((y) => hole(y, 4.5, "#0d1626"))}</>;
    case "holes-middle":
      return <>{solid}{[27, 34, 41, 48].map((y) => hole(y, 4.5, "#0d1626"))}</>;
    case "hollow":
      return <>{solid}{hole(18, 50)}</>;
    case "ladder":
      return (
        <g stroke={p.color} strokeWidth="1.5" fill="none">
          <path d={`M14.4 ${top}L${a - 1} ${BOT}M17.6 ${top}L${a + w + 1} ${BOT}`} />
          {[14, 22, 30, 38, 46, 54, 62].map((y) => <path key={y} d={`M${15.2 - ((y - top) / h) * (w / 2 - 0.6)} ${y}H${16.8 + ((y - top) / h) * (w / 2 - 0.6)}`} />)}
        </g>
      );
    case "mesh": {
      const at = (y: number) => 1.4 + ((y - top) / h) * (w / 2 - 1);
      const ys = Array.from({ length: 8 }, (_, i) => top + (i * h) / 7);
      return (
        <g stroke={p.color} strokeWidth="1" fill="none">
          <path d={`M${16 - at(top)} ${top}L${16 - at(BOT)} ${BOT}M${16 + at(top)} ${top}L${16 + at(BOT)} ${BOT}`} />
          {ys.slice(1).map((y, i) => <path key={y} strokeWidth="0.7" d={`M${16 - at(ys[i])} ${ys[i]}L${16 + at(y)} ${y}M${16 + at(ys[i])} ${ys[i]}L${16 - at(y)} ${y}`} />)}
        </g>
      );
    }
    case "stobie":
      return <>{solid}<rect x={a + 1.7} y={top} width={w - 3.4} height={h} fill={PALE} /></>;
    case "open":
      return <>{solid}{[14, 25, 36, 47, 58].map((y) => <rect key={y} x={a + 1.6} y={y} width={w - 3.2} height="8.5" fill="#0d1626" />)}</>;
    case "a-frame":
      return <><rect x="14" y={top} width="4.4" height={h} fill={p.color} /><path d="M17 12h3.6L29 72h-4.2Z" fill={p.color} /></>;
    case "twin":
      return <><rect x={15.7 - w} y={top + 5} width={w} height={h - 5} fill={p.color} /><rect x="16.3" y={top + 5} width={w} height={h - 5} fill={p.color} /></>;
    case "double":
      return <><rect x="10" y={top} width={w} height={h} fill={p.color} /><rect x="19" y={top} width={w} height={h} fill={p.color} />{[20, 34].map((y) => arm(9, y, 24, y + 3, "#77706a", 1.4))}</>;
    default:
      return solid;
  }
}

export function MiniPole({ id, className }: { id: string; className?: string }) {
  const p = POLES[id];
  if (!p) return null;
  return (
    <svg viewBox="0 0 32 72" className={className} overflow="visible" aria-hidden>
      <Shaft p={p} />
      {p.extra}
      {TOPS[p.top]}
    </svg>
  );
}
