import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import clsx from "clsx";
import { Search } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { MetaBadge } from "../components/kind";
import { CATEGORY_COLORS, CategoryChip, Empty, LinkButton, PageHeader, StrengthMeter, inputCls } from "../components/ui";

/** Zooms the frame toward the clue's box so the card shows the evidence first. */
function ClueCrop({ src, box }: { src: string; box: { x: number; y: number; w: number; h: number } | null }) {
  if (!box) return <img src={src} alt="" className="aspect-video w-full object-cover" loading="lazy" />;
  const cx = (box.x + box.w / 2) * 100;
  const cy = (box.y + box.h / 2) * 100;
  const s = Math.min(3, Math.max(1, 0.55 / Math.max(box.w, box.h)));
  return (
    <div className="relative aspect-video w-full overflow-hidden bg-night-deep">
      <img src={src} alt="" loading="lazy" className="size-full object-cover" style={{ objectPosition: `${cx}% ${cy}%`, transform: `scale(${s})`, transformOrigin: `${cx}% ${cy}%` }} />
    </div>
  );
}

export default function Clues() {
  const { config, category, hideMeta } = useConfig();
  const [clues, setClues] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [strength, setStrength] = useState("all");
  useEffect(() => {
    api.clues().then((r) => setClues(r.clues)).catch(() => setClues([]));
  }, []);
  const shown = useMemo(
    () =>
      (clues || []).filter(
        (c) =>
          (!hideMeta || c.kind !== "meta") &&
          (cat === "all" || c.category === cat) &&
          (strength === "all" || c.strength === strength) &&
          (!q || `${c.label} ${c.observation} ${c.implication} ${c.countryName} ${c.region}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [clues, cat, strength, q, hideMeta],
  );
  const counts = useMemo(() => (clues || []).reduce<Record<string, number>>((m, c) => ((m[c.category] = (m[c.category] || 0) + 1), m), {}), [clues]);

  return (
    <div>
      <PageHeader title="Clue bank" lede="Every clue the AI has pointed out across your case files, in one searchable wall. It grows with every location you analyse." />
      {clues && !clues.length ? (
        <Empty title="The clue bank is empty" action={<LinkButton to="/capture" variant="sun">Capture a location</LinkButton>}>
          Analyse a case file and its clues land here, each one cropped to the evidence.
        </Empty>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-haze" />
              <input className={clsx(inputCls, "pl-9")} placeholder="Search clues: 'yellow plates', 'Cyrillic', 'Kenya'…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className={clsx(inputCls, "!w-44")} value={strength} onChange={(e) => setStrength(e.target.value)} aria-label="Strength">
              <option value="all">Any strength</option>
              <option value="decisive">Decisive</option>
              <option value="strong">Strong</option>
              <option value="medium">Medium</option>
              <option value="weak">Weak</option>
            </select>
          </div>
          <div className="mb-6 flex flex-wrap gap-1.5">
            <button onClick={() => setCat("all")} className={clsx("cursor-pointer rounded-full border px-3 py-1 text-sm", cat === "all" ? "border-paper" : "border-ridge text-haze")}>
              All {clues?.length || 0}
            </button>
            {config?.categories
              .filter((c) => counts[c.id])
              .map((c) => (
                <button key={c.id} onClick={() => setCat(c.id)} className={clsx("cursor-pointer rounded-full", cat === c.id && "ring-2 ring-paper/50")}>
                  <CategoryChip id={c.id} label={`${c.label} ${counts[c.id]}`} />
                </button>
              ))}
          </div>
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => (
              <Link key={`${c.caseId}-${c.id}`} to={`/cases/${c.caseId}`} className="block overflow-hidden rounded-2xl border border-ridge/60 bg-dusk/60 transition hover:border-haze/60">
                {c.image && (
                  <div className="relative">
                    <ClueCrop src={c.image} box={c.box} />
                    <span className="absolute inset-x-0 bottom-0 h-1" style={{ background: CATEGORY_COLORS[c.category as keyof typeof CATEGORY_COLORS] }} />
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryChip id={c.category} label={category(c.category)?.label} small />
                    <StrengthMeter strength={c.strength} />
                  </div>
                  <p className="mt-2 font-semibold">
                    {c.label}
                    {c.kind === "meta" && <MetaBadge className="ml-1.5" />}
                  </p>
                  <p className="mt-1 text-sm text-haze">{c.implication || c.observation}</p>
                  <p className="mt-2 text-xs text-haze">
                    {c.flag} {c.countryName}
                    {c.region ? `, ${c.region}` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
