import { useId, type ReactNode } from "react";

/**
 * Small drawings of the signs in the crossing sign training. Only what you compare on the real sign:
 * the background, the number of stripes, and the hat, belt and neck of the person.
 */
interface Sign {
  /** Blue square unless it says otherwise. */
  shape?: "tall" | "diamond" | "warning";
  yellow?: boolean;
  /** Number of stripes, or the line that some countries have instead. */
  lines: number | "solid" | "dashes" | "both";
  hat?: boolean;
  belt?: "high" | "normal" | "low";
  neck?: boolean;
  /** Distance between the feet. */
  step?: number;
  /** Small white triangle. */
  small?: boolean;
  /** Straight arms and legs. */
  robot?: boolean;
  square?: boolean;
}

const BLUE = "#1f5fd0";
const INK = "#15161b";
const POST = "#7d8794";

const SIGNS: Record<string, Sign> = {
  intro: { lines: 5 },
  iceland: { lines: 4, yellow: true },
  poland: { lines: "solid" },
  "spain-andorra": { lines: 8 },
  switzerland: { lines: 7, shape: "tall", hat: true },
  ireland: { lines: 0, shape: "diamond" },
  norway: { lines: 4 },
  sweden: { lines: 4, step: 7 },
  finland: { lines: 5, neck: true },
  denmark: { lines: 6 },
  estonia: { lines: 3, neck: true },
  latvia: { lines: 5, step: 8.5 },
  lithuania: { lines: 3, robot: true },
  portugal: { lines: 5, belt: "high" },
  france: { lines: 5, step: 9 },
  netherlands: { lines: 5, step: 4 },
  belgium: { lines: "dashes", square: true },
  germany: { lines: 5, hat: true, belt: "low" },
  italy: { lines: 5 },
  austria: { lines: "dashes", hat: true },
  "united-kingdom": { lines: 0, shape: "warning" },
  czechia: { lines: 5, hat: true },
  slovakia: { lines: 5, hat: true, small: true },
  hungary: { lines: 5, belt: "low" },
  slovenia: { lines: "dashes", step: 8 },
  croatia: { lines: 5, belt: "normal" },
  bosnia: { lines: 5, belt: "normal" },
  serbia: { lines: 5 },
  montenegro: { lines: 5, belt: "normal" },
  albania: { lines: 5 },
  romania: { lines: 5 },
  bulgaria: { lines: 4 },
  turkey: { lines: 5 },
  greece: { lines: "dashes", neck: true },
  cyprus: { lines: "both", belt: "normal" },
  "count-few": { lines: 3 },
  "count-five": { lines: 5 },
  future: { lines: 3, robot: true },
  outro: { lines: 5 },
};

function Person({ s }: { s: Sign }) {
  const step = s.step || 6;
  const limb = { stroke: INK, strokeWidth: 1.7, strokeLinecap: s.robot || s.square ? ("butt" as const) : ("round" as const), fill: "none" };
  return (
    <g>
      {s.square ? <rect x="16.4" y="12.4" width="3.2" height="3" fill={INK} /> : <circle cx="18" cy="14" r="1.7" fill={INK} />}
      {s.hat && <path d="M15 13.2h6M16.6 13L17 11.2h2.2l.3 1.8" stroke={INK} strokeWidth="1" fill={INK} />}
      {s.neck && <path d="M18 15v2" stroke={INK} strokeWidth="1.4" />}
      <path d="M18 17v5.4" stroke={INK} strokeWidth="2.8" />
      <path d={s.robot ? "M18 17.4L15.4 21.6M18 17.4L20.8 21.6" : "M18 17.4L14.6 20.6M18 17.4L20.6 20l.4 1.6"} {...limb} strokeWidth="1.3" />
      <path d={`M17.6 22L${18 - step / 2} 28.4M18.4 22L${18 + step / 2} 28.4`} {...limb} />
      {s.belt && <path d={`M16.4 ${{ high: 19, normal: 20.6, low: 22.2 }[s.belt]}h3.2`} stroke="#fff" strokeWidth="0.9" />}
    </g>
  );
}

export function MiniSign({ id, className }: { id: string; className?: string }) {
  const clip = useId();
  const s = SIGNS[id];
  if (!s) return null;
  const post = <rect x="16.8" y="30" width="2.4" height="42" fill={POST} />;
  if (s.shape === "warning")
    return (
      <svg viewBox="0 0 36 72" className={className} aria-hidden>
        {post}
        <path d="M18 3 34 32H2Z" fill="#fff" stroke="#d5383b" strokeWidth="3" strokeLinejoin="round" />
        <Person s={{ ...s, step: 5 }} />
      </svg>
    );
  if (s.shape === "diamond")
    return (
      <svg viewBox="0 0 36 72" className={className} aria-hidden>
        {post}
        <path d="M18 2.5 34 19 18 35.5 2 19Z" fill="#f3b32c" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        <Person s={s} />
      </svg>
    );
  const tall = s.shape === "tall";
  const [top, bottom] = tall ? [1, 40] : [3, 35];
  const [apex, base, half] = s.small ? [9.5, 31, 11] : [6, 31.5, 14.2];
  const from = 18 - half;
  const count = typeof s.lines === "number" ? s.lines : 0;
  const lines: ReactNode =
    count > 0 ? (
      Array.from({ length: count }, (_, i) => {
        // Half as much ink as space, whatever the number.
        const step = (half * 2 - 3) / count;
        const x = from + 1.5 + step * (i + 0.5);
        return <path key={i} d={`M${x + (18 - x) * 0.12} 26L${x} 30`} stroke={INK} strokeWidth={step * 0.52} />;
      })
    ) : s.lines === "solid" ? (
      <path d={`M${from} 27.6H${from + half * 2}`} stroke={INK} strokeWidth="2" />
    ) : s.lines === "both" ? (
      <g>
        <path d={`M${from} 28H${from + half * 2}`} stroke={INK} strokeWidth="4.4" />
        <path d={`M${from + 3} 28H${from + half * 2}`} stroke="#fff" strokeWidth="3" strokeDasharray="2.6 2.4" />
      </g>
    ) : (
      <path d={`M${from + 1} 26H${from + half * 2}M${from + 1} 29.6H${from + half * 2}`} stroke={INK} strokeWidth="1.2" strokeDasharray="3 1.8" />
    );
  const triangle = `M18 ${apex}L${18 + half} ${base}H${from}Z`;
  return (
    <svg viewBox="0 0 36 72" className={className} aria-hidden>
      <clipPath id={clip}>
        <path d={triangle} />
      </clipPath>
      {post}
      <rect x={tall ? 3 : 2} y={top} width={tall ? 30 : 32} height={bottom - top} rx="2.4" fill={BLUE} stroke="#e8ecf4" strokeWidth="1" />
      <path d={triangle} fill={s.yellow ? "#f7d02c" : "#fff"} />
      <g clipPath={`url(#${clip})`}>{lines}</g>
      <Person s={s} />
    </svg>
  );
}
