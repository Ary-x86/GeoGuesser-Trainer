import { useId } from "react";

/**
 * Small drawings of each country's bollard, for the row of posts along the road in the bollard
 * training. They follow the pictures in the video: shape of the top, bands, reflector.
 */
interface Bit {
  /** Distance from the top of the post. */
  y: number;
  h: number;
  c: string;
  /** Horizontal part of the post it covers, 0–1. Default: all of it. */
  x?: [number, number];
  /** Slanted band, higher on the right, as on most European posts. */
  slant?: boolean;
  dot?: boolean;
}
interface Post {
  w: number;
  h: number;
  top: "flat" | "slant" | "wedge" | "dome" | "point" | "fins";
  body?: string;
  bits: Bit[];
  /** Pull-out snow tip. */
  nipple?: boolean;
  /** Blue plate on the side. */
  blue?: boolean;
}

const WHITE = "#ece8de";
const INK = "#1c1d22";
const RED = "#d5383b";
const BLOOD = "#a3141f";
const YELLOW = "#f3b32c";
const ORANGE = "#f0802e";
const GREY = "#9aa3ab";
const MID: [number, number] = [0.32, 0.68];

const band = (y = 9, h = 17): Bit => ({ y, h, c: INK, slant: true });
const refl = (c: string, y = 13, h = 9, x: [number, number] = MID): Bit => ({ y, h, c, x });
const dot = (c: string, y: number): Bit => ({ y, h: 4, c, dot: true });

const POSTS: Record<string, Post> = {
  intro: { w: 10, h: 54, top: "flat", bits: [refl(RED, 6, 12)] },
  ecuador: { w: 9, h: 56, top: "dome", bits: [{ y: 6, h: 9, c: RED }, { y: 23, h: 9, c: RED }] },
  peru: { w: 9, h: 54, top: "flat", bits: [{ y: 4, h: 12, c: YELLOW }] },
  australia: { w: 10, h: 58, top: "flat", bits: [refl(RED, 5, 14, [0.25, 0.75])] },
  "new-zealand": { w: 10, h: 58, top: "flat", bits: [{ y: 9, h: 13, c: RED }, refl("#ffffff", 9, 13, [0.35, 0.65])] },
  turkey: { w: 10, h: 44, top: "slant", bits: [refl(RED, 6, 9, [0.22, 0.78]), refl(INK, 21, 2), refl(INK, 25, 2), refl(INK, 29, 2)] },
  russia: { w: 10, h: 52, top: "slant", bits: [{ y: 0, h: 10, c: INK }, refl(RED, 11, 10, [0.5, 0.85])] },
  estonia: { w: 10, h: 54, top: "dome", bits: [band(9, 17), refl(WHITE, 13, 10)] },
  latvia: { w: 7, h: 54, top: "flat", bits: [band(7, 19), dot(YELLOW, 11), dot(YELLOW, 19)] },
  lithuania: { w: 11, h: 54, top: "wedge", bits: [band(12, 18), refl(ORANGE, 16, 10)] },
  poland: { w: 11, h: 52, top: "wedge", bits: [{ y: 11, h: 14, c: RED, slant: true }, refl(INK, 31, 6, [0.35, 0.65])] },
  "czechia-slovakia": { w: 12, h: 40, top: "flat", bits: [{ y: 9, h: 15, c: INK, x: [0.1, 0.9] }, refl(ORANGE, 11, 5, [0.2, 0.8]), refl(ORANGE, 17.5, 5, [0.2, 0.8])] },
  hungary: { w: 11, h: 60, top: "wedge", bits: [band(16, 17), refl(BLOOD, 19, 11)] },
  croatia: { w: 11, h: 46, top: "wedge", bits: [band(8, 17), refl(BLOOD, 11, 11)] },
  slovenia: { w: 11, h: 50, top: "flat", nipple: true, bits: [{ y: 0, h: 9, c: INK }, refl(RED, 12, 13)] },
  austria: { w: 11, h: 50, top: "flat", nipple: true, bits: [{ y: 0, h: 9, c: INK }, refl("#4a2020", 12, 13)] },
  germany: { w: 11, h: 56, top: "wedge", blue: true, bits: [band(13, 18), refl(WHITE, 16, 12), dot(INK, 16.4), dot(INK, 23.6)] },
  luxembourg: { w: 11, h: 56, top: "wedge", bits: [band(13, 18), refl(WHITE, 15, 14), dot(INK, 15.2), dot(INK, 20), dot(INK, 24.8)] },
  switzerland: { w: 11, h: 54, top: "dome", bits: [{ y: 13, h: 16, c: INK }, refl(WHITE, 15.5, 11, [0.5, 0.78])] },
  italy: { w: 10, h: 54, top: "wedge", bits: [{ y: 0, h: 19, c: INK, slant: true }, refl(RED, 5, 10)] },
  "albania-san-marino": { w: 10, h: 54, top: "wedge", bits: [{ y: 0, h: 19, c: INK, slant: true }, refl(RED, 5, 10)] },
  france: { w: 12, h: 52, top: "point", bits: [{ y: 14, h: 9, c: RED }] },
  spain: { w: 11, h: 56, top: "fins", bits: [band(13, 18), refl(YELLOW, 16, 12)] },
  portugal: { w: 9, h: 34, top: "wedge", bits: [band(6, 13), refl(WHITE, 8.5, 8)] },
  iceland: { w: 7, h: 54, top: "slant", body: YELLOW, bits: [{ y: 5, h: 6, c: GREY, slant: true }] },
  serbia: { w: 11, h: 54, top: "slant", bits: [band(10, 19), refl(BLOOD, 14, 11, [0, 0.55])] },
  "north-macedonia": { w: 7, h: 54, top: "dome", bits: [{ y: 11, h: 14, c: INK }, refl(BLOOD, 11, 14, [0.15, 0.9])] },
  sweden: { w: 10, h: 56, top: "wedge", bits: [band(11, 16), refl("#ffffff", 14, 10)] },
  finland: { w: 7, h: 56, top: "dome", bits: [band(6, 18), refl("#ffffff", 9, 11)] },
  outro: { w: 10, h: 54, top: "flat", bits: [refl(ORANGE, 6, 12)] },
};

function outline(p: Post) {
  const a = 12 - p.w / 2;
  const b = 12 + p.w / 2;
  const y = 72 - p.h;
  const tops: Record<Post["top"], string> = {
    flat: `M${a} ${y}H${b}`,
    slant: `M${a} ${y + 4}L${b} ${y}`,
    wedge: `M${a} ${y + 5}L${a + p.w * 0.6} ${y}L${b} ${y + 2}`,
    dome: `M${a} ${y + p.w / 2}A${p.w / 2} ${p.w / 2} 0 0 1 ${b} ${y + p.w / 2}`,
    point: `M${a} ${y + 5}L12 ${y}L${b} ${y + 5}`,
    fins: `M${a} ${y}L${a + p.w * 0.3} ${y + 6}H${b - p.w * 0.3}L${b} ${y}`,
  };
  return `${tops[p.top]}V72H${a}Z`;
}

export function MiniPost({ id, className }: { id: string; className?: string }) {
  const clip = useId();
  if (id === "japan")
    return (
      <svg viewBox="0 0 24 72" className={className} aria-hidden>
        <rect x="10.4" y="22" width="3.2" height="50" fill={WHITE} />
        <circle cx="12" cy="19" r="7" fill={WHITE} />
        <circle cx="12" cy="19" r="5.2" fill={ORANGE} />
      </svg>
    );
  if (id === "bhutan")
    return (
      <svg viewBox="0 0 24 72" className={className} aria-hidden>
        <path d="M2 52 8 47H23L21 72H1Z" fill="#8c9095" />
        <path d="M2 52 8 47H23L18 52Z" fill="#c3c6c8" />
      </svg>
    );
  if (id === "north-america")
    return (
      <svg viewBox="0 0 24 72" className={className} aria-hidden>
        <rect x="10.8" y="24" width="2.4" height="48" fill="#5d5248" />
        <path d="M12 10 17.5 18 12 26 6.5 18Z" fill={WHITE} />
      </svg>
    );
  const p = POSTS[id];
  if (!p) return null;
  const a = 12 - p.w / 2;
  const y0 = 72 - p.h;
  return (
    <svg viewBox="0 0 24 72" className={className} aria-hidden>
      <clipPath id={clip}>
        <path d={outline(p)} />
      </clipPath>
      {p.nipple && <rect x="9.8" y={y0 - 4} width="4.4" height="5" rx="1" fill={INK} stroke="#4b4e57" strokeWidth="0.6" />}
      {p.blue && <rect x={12 + p.w / 2} y={y0 + 15} width="3" height="12" fill="#3f55c9" />}
      <g clipPath={`url(#${clip})`}>
        <rect x={a} y={y0} width={p.w} height={p.h} fill={p.body || WHITE} />
        {p.bits.map((b, i) => {
          const [f, t] = b.x || [0, 1];
          const x = a + p.w * f;
          const w = p.w * (t - f);
          const y = y0 + b.y;
          if (b.dot) return <circle key={i} cx="12" cy={y + b.h / 2} r={b.c === INK ? 0.9 : 1.8} fill={b.c} />;
          if (b.slant) return <path key={i} d={`M${x} ${y + 4}L${x + w} ${y}V${y + b.h}L${x} ${y + b.h + 4}Z`} fill={b.c} />;
          return <rect key={i} x={x} y={y} width={w} height={b.h} fill={b.c} />;
        })}
      </g>
      <path d={outline(p)} fill="none" stroke="#4b4e57" strokeWidth="0.6" />
    </svg>
  );
}
