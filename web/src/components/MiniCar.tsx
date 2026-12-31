/** Small cars from behind, for the license plate training. The plate has the length, colour and strips to look for. */
type Size = "long" | "short" | "tall" | "tiny";
interface Plate {
  size: Size;
  /** White unless it says otherwise. */
  color?: string;
  /** Strips at the ends and along the top. */
  left?: string;
  right?: string;
  top?: string;
  /** Blurred text: its colour, and in how many blocks. */
  ink?: string;
  blocks?: number;
  /** Half of the plate in another colour, such as the top in the Dominican Republic. */
  part?: "top" | "left";
  partColor?: string;
}

const WHITE = "#f1ede4";
const YELLOW = "#f5bd34";
const LIME = "#d9dd5e";
const ORANGE = "#ee7d2b";
const RED = "#d5383b";
const BLUE = "#2f5bd0";
const INK = "#3a3d46";
const BLACK = "#15161b";
const AQUA = "#3fb8b0";
const GREEN = "#3b9a5f";

const eu: Plate = { size: "long", left: BLUE };
const PLATES: Record<string, Plate> = {
  intro: { size: "long" },
  canada: { size: "short", ink: RED },
  "united-states": { size: "short", ink: BLUE },
  mexico: { size: "short", top: GREEN },
  guatemala: { size: "short", ink: BLUE, top: "#a9c3ee" },
  "dominican-republic": { size: "short", part: "top", partColor: "#f3dc7a" },
  "puerto-rico": { size: "short", ink: BLACK },
  panama: { size: "short", top: AQUA },
  colombia: { size: "tall", color: YELLOW, ink: BLACK },
  ecuador: { size: "long", color: ORANGE, ink: BLACK },
  peru: { size: "short", color: LIME, ink: BLACK },
  bolivia: { size: "short", ink: BLUE },
  chile: { size: "short", ink: BLACK },
  argentina: { size: "short", color: BLACK, ink: "#d8d6cf", blocks: 2 },
  uruguay: { size: "long", ink: BLACK },
  brazil: { size: "long", top: BLUE, ink: BLACK },
  paraguay: { size: "short", ink: RED },
  bermuda: { size: "long", ink: BLACK },
  europe: eu,
  ireland: eu,
  "united-kingdom": { size: "long", color: YELLOW, ink: BLACK },
  "isle-of-man": { size: "long", color: YELLOW, left: RED, ink: BLACK },
  france: { size: "long", left: BLUE, right: "#7f97d8" },
  portugal: { size: "long", left: BLUE, right: YELLOW },
  andorra: { size: "short", left: ORANGE },
  italy: { size: "long", left: BLUE, right: BLUE },
  switzerland: { size: "tiny", ink: BLACK },
  monaco: { size: "short", color: "#dbe4f7", ink: BLUE },
  belgium: { size: "long", left: BLUE, ink: "#e0707f" },
  netherlands: { size: "long", color: YELLOW, left: BLUE, ink: BLACK },
  norway: { size: "long", color: GREEN, ink: BLACK },
  denmark: { size: "long", part: "left", partColor: YELLOW },
  finland: { size: "short", ink: BLACK },
  austria: { size: "long", left: BLUE, ink: RED },
  liechtenstein: { size: "tiny", color: BLACK, ink: "#d8d6cf" },
  ukraine: { size: "long", left: YELLOW },
  russia: { size: "long", ink: BLACK },
  croatia: { size: "long", ink: BLACK },
  albania: { size: "long", left: RED },
  malta: { size: "short", left: BLUE },
  tunisia: { size: "long", color: BLACK, ink: "#d8d6cf" },
  israel: { size: "long", color: YELLOW, ink: BLACK },
  jordan: { size: "long", ink: BLACK },
  lebanon: { size: "short", left: BLUE },
  qatar: { size: "long", left: "#8a1f3d" },
  emirates: { size: "short", ink: BLACK },
  india: { size: "long", color: YELLOW, ink: BLACK },
  "sri-lanka": { size: "tall", color: YELLOW, ink: BLACK },
  bangladesh: { size: "short", ink: BLACK },
  bhutan: { size: "long", color: RED, ink: WHITE },
  thailand: { size: "short", ink: BLACK },
  cambodia: { size: "short", ink: BLUE },
  malaysia: { size: "short", color: BLACK, ink: WHITE, blocks: 2 },
  singapore: { size: "long", color: BLACK, ink: "#d8d6cf" },
  indonesia: { size: "long", color: BLACK, ink: WHITE, blocks: 3 },
  philippines: { size: "long", color: "#dbeee0", ink: GREEN },
  australia: { size: "tiny", ink: BLUE },
  "new-zealand": { size: "short", ink: BLACK },
  taiwan: { size: "tall", ink: "#4d8f7a" },
  japan: { size: "tall", color: YELLOW, ink: BLACK },
  "south-korea": { size: "long", color: GREEN, ink: WHITE },
  "hong-kong": { size: "long", color: YELLOW, ink: BLACK },
  laos: { size: "short", color: YELLOW, ink: BLACK },
  mongolia: { size: "long", left: "#e39a9c" },
  kazakhstan: { size: "long", ink: BLACK },
  kyrgyzstan: { size: "long", left: RED },
  "south-africa": { size: "long", color: "#e9edf8", ink: BLUE },
  lesotho: { size: "long", ink: BLUE },
  eswatini: { size: "long", ink: GREEN },
  botswana: { size: "long", color: YELLOW, ink: BLACK },
  rwanda: { size: "long", color: YELLOW, ink: BLACK },
  uganda: { size: "short", color: YELLOW, ink: BLACK },
  kenya: { size: "tall", color: YELLOW, ink: BLACK },
  nigeria: { size: "short", color: "#dcefdd", ink: GREEN },
  ghana: { size: "long", color: YELLOW, ink: BLACK },
  senegal: { size: "long", color: BLUE, ink: WHITE },
  "costa-rica": { size: "short", ink: BLUE },
  outro: { size: "short", ink: BLACK },
};

const SIZE: Record<Size, [number, number]> = { long: [27, 6.6], short: [16, 7.6], tall: [15, 9.6], tiny: [13, 5] };
const PAINT = ["#46607f", "#7b4a4f", "#5a6470", "#3f6a66", "#6b5f7e", "#7a6a4c"];

export function MiniCar({ id, className }: { id: string; className?: string }) {
  const p = PLATES[id];
  if (!p) return null;
  const paint = PAINT[Object.keys(PLATES).indexOf(id) % PAINT.length];
  const [w, h] = SIZE[p.size];
  const x = 23 - w / 2;
  const y = 57.5 - h / 2;
  const n = p.blocks || 1;
  const from = x + (p.left ? 5 : 2.4);
  const room = w - (p.left ? 5 : 2.4) - (p.right ? 5 : 2.4);
  const block = (room - (n - 1) * 1.8) / n;
  return (
    <svg viewBox="0 0 46 72" className={className} aria-hidden>
      <rect x="5" y="62" width="7" height="9.5" rx="2" fill="#0a0f18" />
      <rect x="34" y="62" width="7" height="9.5" rx="2" fill="#0a0f18" />
      <path d="M10.5 41L14 31.5Q14.6 30 16.2 30H29.8Q31.4 30 32 31.5L35.5 41Z" fill={paint} />
      <path d="M13.4 40.4L16 33.4Q16.4 32.4 17.4 32.4H28.6Q29.6 32.4 30 33.4L32.6 40.4Z" fill="#9fb4cc" opacity="0.55" />
      <rect x="3" y="40.4" width="40" height="25.6" rx="4.4" fill={paint} />
      <rect x="4.4" y="43.4" width="6.4" height="4.6" rx="1.4" fill="#e2555a" />
      <rect x="35.2" y="43.4" width="6.4" height="4.6" rx="1.4" fill="#e2555a" />
      <g>
        <rect x={x} y={y} width={w} height={h} rx="0.9" fill={p.color || WHITE} />
        {p.part === "top" && <rect x={x} y={y} width={w} height={h * 0.5} fill={p.partColor} />}
        {p.part === "left" && <rect x={x} y={y} width={w * 0.42} height={h} fill={p.partColor} />}
        {p.top && <rect x={x} y={y} width={w} height="2.1" fill={p.top} />}
        {p.left && <rect x={x} y={y} width="3.2" height={h} fill={p.left} />}
        {p.right && <rect x={x + w - 3.2} y={y} width="3.2" height={h} fill={p.right} />}
        {Array.from({ length: n }, (_, i) => (
          <rect key={i} x={from + i * (block + 1.8)} y={y + h * 0.5 - 1 + (p.top ? 0.8 : 0)} width={block} height="2.3" rx="1" fill={p.ink || INK} opacity="0.75" />
        ))}
        {(p.color === BLACK || !p.color) && <rect x={x} y={y} width={w} height={h} rx="0.9" fill="none" stroke={p.color === BLACK ? "#8b93a1" : "#0a0f18"} strokeOpacity="0.5" strokeWidth="0.5" />}
      </g>
    </svg>
  );
}
