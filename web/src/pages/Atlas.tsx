import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import clsx from "clsx";
import { WorldMap } from "../components/WorldMap";
import { Search } from "lucide-react";
import { api } from "../lib/api";
import type { CountrySummary } from "../lib/types";
import { PageHeader, Segmented, inputCls } from "../components/ui";

const CONTINENTS = ["Europe", "Asia", "Africa", "North America", "South America", "Oceania"];

export default function Atlas() {
  const nav = useNavigate();
  const [countries, setCountries] = useState<CountrySummary[]>([]);
  const [q, setQ] = useState("");
  const [cont, setCont] = useState("all");
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    api.countries().then((r) => setCountries(r.countries)).catch(() => {});
  }, []);
  const known = useMemo(() => new Map(countries.map((c) => [c.code, c])), [countries]);
  const shown = countries.filter((c) => (cont === "all" || c.continent === cont) && (!q || `${c.name} ${c.code} ${c.scripts.join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const hovered = hover ? known.get(hover) : null;

  return (
    <div>
      <PageHeader title="Country atlas" lede={`${countries.length} countries with Street View coverage, each with its signature clues, look-alikes and regional tells.`} />
      <div className="relative mb-8">
        <WorldMap
          label="Countries in the atlas"
          styleOf={(code) => {
            const cc = code.slice(0, 2);
            const k = known.get(cc);
            if (!k) return { fill: "#111d30" };
            const inFilter = cont === "all" || k.continent === cont;
            return { fill: hover === cc ? "#ee7a5b" : "#f2a541", opacity: hover === cc ? 1 : inFilter ? 0.72 : 0.18, emphasize: true };
          }}
          onHover={(code) => setHover(code ? code.slice(0, 2) : null)}
          onSelect={(code) => known.has(code.slice(0, 2)) && nav(`/atlas/${code.slice(0, 2)}`)}
        />
        {hovered && (
          <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-xs rounded-xl border border-ridge bg-night/90 p-3 backdrop-blur">
            <div className="font-semibold">
              {hovered.flag} {hovered.name}
            </div>
            <div className="text-xs text-haze">
              drives {hovered.driving} · {hovered.scripts.join(", ")}
            </div>
            {hovered.signature[0] && <p className="mt-1.5 text-sm">{hovered.signature[0].text}</p>}
          </div>
        )}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-haze" />
          <input className={clsx(inputCls, "pl-9")} placeholder="Search a country or script…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Segmented value={cont} onChange={setCont} options={[{ value: "all", label: "All" }, ...CONTINENTS.map((c) => ({ value: c, label: c }))]} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((c) => (
          <Link
            key={c.code}
            to={`/atlas/${c.code}`}
            onMouseEnter={() => setHover(c.code)}
            onMouseLeave={() => setHover(null)}
            className="rounded-2xl border border-ridge/60 bg-dusk/50 p-4 transition hover:border-sun/50 hover:bg-dusk"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                <span className="mr-1.5 text-xl">{c.flag}</span>
                {c.name}
              </span>
              <span className="text-xs text-haze">
                {c.driving === "left" ? "⇇ left" : "right ⇉"}
              </span>
            </div>
            <p className="mt-1.5 line-clamp-2 text-sm text-haze">{c.signature[0]?.text || c.summary}</p>
            <div className="mt-2 flex gap-3 text-[11px] text-haze">
              <span>{c.clueCount} clues</span>
              {c.caseCount > 0 && <span className="text-tide">{c.caseCount} case files</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
