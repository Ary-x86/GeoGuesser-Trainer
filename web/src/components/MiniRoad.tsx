/** Small roads seen from above, for the road line training: the lines at the edge and in the middle. */
type Paint = "white" | "yellow" | "orange";
/** Solid, normal dashes, the long dashes of Norway or the short ones of Sweden. */
type Line = Paint | `${Paint} ${"dash" | "long" | "short"}`;
interface Road {
  edge?: Line;
  middle: Line[];
  /** Tarmac between the edge line and the grass. */
  shoulder?: number;
  /** Concrete slabs instead of tarmac. */
  slabs?: boolean;
}

const COLOR: Record<Paint, string> = { white: "#f1ede4", yellow: "#f3b32c", orange: "#ee7d2b" };
const DASH: Record<string, string> = { dash: "7 6", long: "11 6", short: "3.4 6.4" };

const ROADS: Record<string, Road> = {
  intro: { edge: "white", middle: ["white dash"] },
  "north-america": { edge: "white", middle: ["yellow", "yellow"] },
  mexico: { edge: "white", middle: ["yellow"] },
  "south-america": { edge: "white", middle: ["yellow dash"] },
  chile: { edge: "white", middle: ["white dash"] },
  argentina: { edge: "white", middle: ["yellow", "white dash"] },
  uruguay: { edge: "white", middle: ["yellow", "white dash", "yellow"] },
  "southern-africa": { edge: "yellow", middle: ["white dash"], shoulder: 5 },
  "middle-east": { edge: "yellow", middle: ["white dash"], shoulder: 3 },
  norway: { edge: "white long", middle: ["yellow dash"] },
  finland: { edge: "white", middle: ["yellow"] },
  sweden: { edge: "white short", middle: ["white dash"], shoulder: 1.6 },
  estonia: { edge: "white short", middle: ["white dash"], shoulder: 6 },
  greece: { edge: "white", middle: ["white", "white"] },
  poland: { edge: "white", middle: ["white", "white"] },
  ireland: { edge: "yellow dash", middle: ["white dash"] },
  australia: { edge: "white", middle: ["white", "white dash"] },
  "new-zealand": { edge: "white", middle: ["yellow"] },
  philippines: { edge: "white", middle: ["orange", "white dash"], slabs: true },
  thailand: { edge: "white", middle: ["yellow dash"], slabs: true },
  indonesia: { edge: "white", middle: ["white dash", "yellow"] },
  cambodia: { edge: "white", middle: ["yellow dash"] },
  malaysia: { edge: "white", middle: ["white", "white"] },
  outro: { edge: "white", middle: ["white dash"] },
};

function Stripe({ x, line }: { x: number; line: Line }) {
  const [paint, dash] = line.split(" ") as [Paint, string?];
  return <path d={`M${x} 0V72`} stroke={COLOR[paint]} strokeWidth="1.7" strokeDasharray={dash && DASH[dash]} strokeDashoffset="-2" />;
}

export function MiniRoad({ id, className }: { id: string; className?: string }) {
  const r = ROADS[id];
  if (!r) return null;
  const inset = 2 + (r.shoulder ?? 2.4);
  const gap = 3.6;
  return (
    <svg viewBox="0 0 36 72" className={className} aria-hidden>
      <path d="M2 0H34V72H2Z" fill={r.slabs ? "#77766f" : "#2b3646"} />
      {r.slabs && <path d="M2 12H34M2 30H34M2 48H34M2 66H34M18 0V72" stroke="#55544e" strokeWidth="1" />}
      {r.edge && [inset, 36 - inset].map((x) => <Stripe key={x} x={x} line={r.edge!} />)}
      {r.middle.map((line, i) => (
        <Stripe key={i} x={18 + (i - (r.middle.length - 1) / 2) * gap} line={line} />
      ))}
    </svg>
  );
}
