import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import clsx from "clsx";
import { Plus, Search, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { useToast } from "../lib/toast";
import type { CaseItem } from "../lib/types";
import { flagOf } from "../lib/geo";
import { Button, Empty, LinkButton, PageHeader, Segmented, inputCls } from "../components/ui";
import { StarterBuilder } from "../components/StarterBuilder";

const STATUS_LABEL: Record<string, string> = { none: "Not analysed", queued: "Queued", running: "Analysing", done: "Analysed", error: "Failed" };

export default function Library() {
  const { config } = useConfig();
  const toast = useToast();
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState("");
  const [params] = useSearchParams();
  const [source, setSource] = useState<"all" | "user" | "seed" | "tips">(params.get("show") === "tips" ? "tips" : "all");
  const [status, setStatus] = useState<"all" | "done" | "none">("all");
  const [continent, setContinent] = useState("all");

  const load = () =>
    api
      .cases()
      .then((r) => (setCases(r.cases), setLoaded(true)))
      .catch((e) => toast("error", e.message));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!cases.some((c) => c.analysisStatus === "queued" || c.analysisStatus === "running")) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases]);

  const [continents, setContinents] = useState<Record<string, string>>({});
  useEffect(() => {
    api.countries().then((r) => setContinents(Object.fromEntries(r.world.map((w) => [w.code, w.continent])))).catch(() => {});
  }, []);

  const shown = useMemo(
    () =>
      cases.filter(
        (c) =>
          (source === "all" || (source === "tips" ? c.tags.includes("tip-example") : c.source === source)) &&
          (status === "all" || (status === "done" ? c.analysisStatus === "done" : c.analysisStatus !== "done")) &&
          (continent === "all" || (c.countryCode && continents[c.countryCode] === continent)) &&
          (!q || `${c.title} ${c.countryName} ${c.region} ${c.tags.join(" ")} ${c.headline}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [cases, source, status, continent, q, continents],
  );
  const pending = cases.filter((c) => (c.imageCount || 0) > 0 && (c.analysisStatus === "none" || c.analysisStatus === "error")).length;
  const noImages = cases.filter((c) => c.source === "seed" && !c.imageCount).length;

  return (
    <div>
      <PageHeader
        title="Case files"
        lede="Every location you captured, plus the starter set. Each one becomes a training round and feeds the clue bank."
        actions={
          <>
            {pending > 0 && (
              <Button
                disabled={!config?.llm.ready}
                onClick={async () => {
                  const r = await api.analyzeAll();
                  toast("ok", `${r.queued} case files queued for analysis.`);
                  void load();
                }}
              >
                <Sparkles size={16} /> Analyse {pending} pending
              </Button>
            )}
            <LinkButton to="/capture" variant="sun">
              <Plus size={17} /> New capture
            </LinkButton>
          </>
        }
      />
      {noImages > 0 && config?.googleMapsKey && (
        <div className="mb-6">
          <StarterBuilder onDone={load} />
        </div>
      )}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-haze" />
          <input className={clsx(inputCls, "pl-9")} placeholder="Search country, region, tag…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Segmented value={source} onChange={setSource} options={[{ value: "all", label: "All" }, { value: "user", label: "Mine" }, { value: "seed", label: "Starter" }, { value: "tips", label: "Tip examples" }]} />
        <Segmented value={status} onChange={setStatus} options={[{ value: "all", label: "Any" }, { value: "done", label: "Analysed" }, { value: "none", label: "Pending" }]} />
        <select className={clsx(inputCls, "!w-auto")} value={continent} onChange={(e) => setContinent(e.target.value)} aria-label="Continent">
          <option value="all">All continents</option>
          {["Africa", "Asia", "Europe", "North America", "South America", "Oceania"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {loaded && !shown.length ? (
        <Empty title={cases.length ? "Nothing matches these filters" : "No case files yet"} action={<LinkButton to="/capture" variant="sun">Capture a location</LinkButton>}>
          {cases.length ? "Loosen a filter or search for something else." : "Capture a spot from your last game to get started."}
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => (
            <Link key={c.id} to={`/cases/${c.id}`} className="group overflow-hidden rounded-[var(--radius-card)] border border-ridge/60 bg-dusk/60 transition hover:-translate-y-0.5 hover:border-haze/50">
              <div className="relative aspect-[16/9] overflow-hidden bg-night-deep">
                {c.thumb ? (
                  <img src={c.thumb} alt="" className="size-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                ) : (
                  <div className="grid size-full place-items-center text-5xl opacity-80">{flagOf(c.countryCode)}</div>
                )}
                <span
                  className={clsx(
                    "absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-xs font-medium backdrop-blur",
                    c.analysisStatus === "done" ? "bg-tide/90 text-night" : c.analysisStatus === "error" ? "bg-alarm/90 text-night" : "bg-night/80 text-haze",
                  )}
                >
                  {STATUS_LABEL[c.analysisStatus]}
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">
                    {flagOf(c.countryCode)} {c.countryName || "Unknown"}
                  </span>
                  <span className="text-xs whitespace-nowrap text-haze">{c.imageCount || 0} frames</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-haze">{c.headline || c.teaching?.headline || c.title}</p>
                {c.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {c.tags.slice(0, 4).map((t) => (
                      <span key={t} className="rounded-md bg-night-deep/70 px-1.5 py-0.5 text-[11px] text-haze">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
