import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { ArrowRight, Download, ExternalLink, Flame, Images, X } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { useToast } from "../lib/toast";
import { audio } from "../lib/audio/engine";
import type { PhotoItem, PhotoLibrary, PhotoQuestion, PhotoSet } from "../lib/types";
import { Button, PageHeader, Panel, Segmented, Spinner } from "../components/ui";

type Tab = "drill" | "study";
type DrillSet = PhotoSet | "mixed";
const CONTINENTS = ["Europe", "Asia", "Africa", "North America", "South America", "Oceania"];
const SET_LABEL: Record<DrillSet, string> = { mixed: "Everything", poles: "Poles", power: "Power lines", stop: "Stop signs", script: "Scripts", vegetation: "Plants & landscape", detail: "Road details" };
const videoLink = (v: { id: string; t: number }) => `https://www.youtube.com/watch?v=${v.id}&t=${Math.max(0, v.t - 5)}s`;

const panoLink = (p: { lat: number; lng: number; heading: number; pitch: number }) =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.lat},${p.lng}&heading=${Math.round(p.heading)}&pitch=${Math.round(p.pitch)}`;

export default function Photos() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "study" ? "study" : "drill";
  const setTab = (t: Tab) => setParams(t === "study" ? { tab: t } : {}, { replace: true });
  const [lib, setLib] = useState<PhotoLibrary | null>(null);
  // Bumped after a download so the drill fetches a question that can now have a photo.
  const [refresh, setRefresh] = useState(0);
  const toast = useToast();
  const load = useCallback(() => api.photos().then(setLib).catch((e) => toast("error", e.message)), [toast]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Photo trainer"
        lede="Real pictures of the things that give countries away: plants and landscapes, utility poles, power lines, stop signs, scripts and road details. Study them side by side, then drill until you name them on sight."
        actions={<Segmented value={tab} onChange={setTab} options={[{ value: "drill", label: "Drill" }, { value: "study", label: "Study" }]} />}
      />
      {lib && lib.missing > 0 && (
        <DownloadPanel
          lib={lib}
          onDone={() => {
            void load();
            setRefresh((n) => n + 1);
          }}
        />
      )}
      {tab === "drill" ? <Drill refresh={refresh} /> : <Study lib={lib} />}
    </div>
  );
}

function DownloadPanel({ lib, onDone }: { lib: PhotoLibrary; onDone: () => void }) {
  const { config } = useConfig();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  // Video frames need no Google key.
  const needsKey = lib.photos.some((p) => !p.url && !p.video);
  const run = async () => {
    setBusy(true);
    try {
      const r = await api.fetchPhotos();
      const bad = r.failed.length > 0 || !!r.note;
      toast(bad ? "error" : "ok", [`Downloaded ${r.fetched} photos.`, r.failed.length ? `${r.failed.length} failed: check the Google key or the connection.` : "", r.note || ""].filter(Boolean).join(" "));
      onDone();
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel className="mb-6 flex flex-wrap items-center gap-4 border-sun/40 p-5">
      <Images className="text-sun" size={22} aria-hidden />
      <div className="min-w-60 flex-1">
        <p className="font-medium">
          {lib.missing === lib.photos.length ? "The trainer photos aren't on this computer yet." : `${lib.missing} trainer photos still need downloading.`}
        </p>
        <p className="mt-0.5 text-sm text-haze">
          Each copy of GeoTrainer downloads them itself: Street View images with your own Google key, inside the free monthly allowance, and frames from YouTube videos with yt-dlp and ffmpeg. About{" "}
          {Math.max(1, Math.round((lib.missing * 35) / 1024))} MB on disk.
        </p>
      </div>
      {config?.googleMapsKey || !needsKey ? (
        <Button variant="sun" onClick={run} disabled={busy}>
          {busy ? <Spinner className="size-4" /> : <Download size={16} />} {busy ? "Downloading…" : "Download photos"}
        </Button>
      ) : (
        <Link to="/settings" className="text-tide hover:underline">
          Add a Google key in Settings first
        </Link>
      )}
    </Panel>
  );
}

// ---- drill -------------------------------------------------------------------------------------
function Drill({ refresh }: { refresh: number }) {
  const [set, setSet] = useState<DrillSet>("mixed");
  const [continent, setContinent] = useState("all");
  const [q, setQ] = useState<PhotoQuestion | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [tally, setTally] = useState({ right: 0, total: 0 });

  const next = useCallback(async () => {
    setPicked(null);
    setErr(null);
    setQ(null);
    try {
      setQ(await api.photoDrill(set, continent === "all" ? undefined : continent));
    } catch (e: any) {
      setErr(e.message);
    }
  }, [set, continent]);
  useEffect(() => {
    void next();
  }, [next, refresh]);

  const pick = (code: string) => {
    if (picked || !q) return;
    setPicked(code);
    const ok = code === q.answer;
    audio.play(ok ? "correct" : "wrong");
    setStreak((s) => (ok ? s + 1 : 0));
    setTally((t) => ({ right: t.right + (ok ? 1 : 0), total: t.total + 1 }));
    void api.drillAnswer({ kind: `photo:${q.qtype}`, id: q.id, answer: q.answer, picked: code });
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!q || (e.target as HTMLElement)?.tagName === "SELECT") return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) pick(q.options[n - 1].code);
      if ((e.key === "Enter" || e.key === " ") && picked) {
        e.preventDefault();
        void next();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const image = q?.image || (picked ? q?.revealImage : null);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Segmented value={set} onChange={setSet} options={(Object.keys(SET_LABEL) as DrillSet[]).map((s) => ({ value: s, label: SET_LABEL[s] }))} />
        <select className="h-10 rounded-xl border border-ridge bg-night-deep/60 px-3 text-sm" value={continent} onChange={(e) => setContinent(e.target.value)} aria-label="Continent">
          <option value="all">All continents</option>
          {CONTINENTS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-4 rounded-xl border border-ridge/60 bg-dusk/60 px-4 py-2 text-sm">
          <span className="flex items-center gap-1.5">
            <Flame size={16} className={streak >= 3 ? "text-sun" : "text-haze"} /> <span className="tabular font-semibold">{streak}</span> streak
          </span>
          <span className="text-haze">
            <span className="tabular font-semibold text-paper">{tally.right}</span>/{tally.total}
          </span>
        </div>
      </div>

      {err && <Panel className="p-6 text-haze">{err}</Panel>}
      {!q && !err && <Spinner className="size-6 text-sun" />}
      <AnimatePresence mode="wait">
        {q && (
          <motion.div key={q.id + q.qtype} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.22 }} className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div>
              {image ? (
                <img src={image} alt="" className="aspect-[8/5] w-full rounded-[var(--radius-card)] border border-ridge/60 object-cover" />
              ) : (
                <div className="grid aspect-[8/5] w-full place-items-center rounded-[var(--radius-card)] border border-dashed border-ridge/70 bg-dusk/40 p-8 text-center">
                  <p className="font-display text-2xl leading-snug md:text-3xl">
                    <span className="mr-2">{q.country.flag}</span>
                    {q.country.name}
                  </p>
                </div>
              )}
              {picked && (
                <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-haze">
                  <span>
                    {q.country.flag} {q.place}
                  </span>
                  {q.pano && (
                    <a href={panoLink(q.pano)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                      Open in Google Maps <ExternalLink size={12} />
                    </a>
                  )}
                  {q.video && (
                    <a href={videoLink(q.video)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                      Hear it explained <ExternalLink size={12} />
                    </a>
                  )}
                </p>
              )}
            </div>
            <div className="space-y-2.5">
              <p className="mb-3 font-display text-xl leading-snug">{q.prompt}</p>
              {q.options.map((o, i) => {
                const right = picked && o.code === q.answer;
                const wrong = picked === o.code && o.code !== q.answer;
                return (
                  <motion.button
                    key={o.code}
                    onClick={() => pick(o.code)}
                    disabled={!!picked}
                    animate={wrong ? { x: [0, -8, 8, -5, 5, 0] } : right ? { scale: [1, 1.03, 1] } : {}}
                    className={clsx(
                      "flex w-full cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-left transition",
                      !picked && "border-ridge/70 bg-dusk/60 hover:border-haze/60 hover:bg-dusk-2",
                      right && "border-moss bg-moss/15",
                      wrong && "border-alarm bg-alarm/10",
                      picked && !right && !wrong && "border-ridge/40 opacity-50",
                    )}
                  >
                    <kbd className="mt-0.5 rounded-md bg-night-deep/70 px-2 py-0.5 text-xs text-haze">{i + 1}</kbd>
                    {o.flag && <span className="text-2xl leading-none">{o.flag}</span>}
                    <span>
                      <span className="text-lg">{o.name}</span>
                      {o.detail && <span className="mt-0.5 block text-sm text-haze">{o.detail}</span>}
                    </span>
                  </motion.button>
                );
              })}
              {picked && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2 pt-2">
                  {q.note && <p className="text-paper/90">{q.note}</p>}
                  {q.explain.map((x, i) => (
                    <p key={i} className="text-sm text-haze">
                      {x}
                    </p>
                  ))}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button variant="sun" onClick={next}>
                      Next <ArrowRight size={16} />
                    </Button>
                    <Link to={`/atlas/${q.country.code}`} className="inline-flex h-10 items-center px-3 text-sm text-tide hover:underline">
                      Study {q.country.name}
                    </Link>
                  </div>
                  <p className="text-xs text-haze/70">Keys: 1–4 to answer, Enter for the next photo.</p>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---- study -------------------------------------------------------------------------------------
function Study({ lib }: { lib: PhotoLibrary | null }) {
  const [params] = useSearchParams();
  const [set, setSet] = useState<PhotoSet>((["poles", "power", "stop", "script", "vegetation", "detail"] as const).find((x) => x === params.get("set")) || "poles");
  const [continent, setContinent] = useState("all");
  const [open, setOpen] = useState<PhotoItem | null>(null);
  const meta = lib?.sets.find((s) => s.id === set);
  const shown = useMemo(
    () =>
      (lib?.photos || [])
        .filter((p) => p.set === set && (continent === "all" || p.continent === continent))
        .sort((a, b) => (set === "script" || set === "stop" ? (a.label || "").localeCompare(b.label || "") : 0) || a.countryName.localeCompare(b.countryName)),
    [lib, set, continent],
  );
  if (!lib) return <Spinner className="size-6 text-sun" />;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented value={set} onChange={setSet} options={lib.sets.map((s) => ({ value: s.id, label: `${s.label} (${s.count})` }))} />
        <select className="h-10 rounded-xl border border-ridge bg-night-deep/60 px-3 text-sm" value={continent} onChange={(e) => setContinent(e.target.value)} aria-label="Continent">
          <option value="all">All continents</option>
          {CONTINENTS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {meta && <p className="mb-5 max-w-3xl text-haze">{meta.blurb}</p>}
      {set === "detail" && (
        <p className="mb-5 max-w-3xl text-sm text-haze">
          Only here for bollards? The{" "}
          <Link to="/bollards" className="text-tide hover:underline">
            bollard basic training
          </Link>{" "}
          goes through them country by country.
        </p>
      )}
      {set === "poles" && (
        <p className="mb-5 max-w-3xl text-sm text-haze">
          New to poles? The{" "}
          <Link to="/poles" className="text-tide hover:underline">
            utility pole basic training
          </Link>{" "}
          and the{" "}
          <Link to="/poles-europe" className="text-tide hover:underline">
            European pole training
          </Link>{" "}
          explain them country by country.
        </p>
      )}
      {set === "power" && (
        <p className="mb-5 max-w-3xl text-sm text-haze">
          Pole photos double as overhead examples. The full country list is on the{" "}
          <Link to="/maps/power-lines" className="text-tide hover:underline">
            power-lines reference map
          </Link>
          .
        </p>
      )}
      {!shown.length ? (
        <Panel className="p-6 text-haze">No photos for this filter yet.</Panel>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <button key={p.id} onClick={() => setOpen(p)} className="group cursor-pointer overflow-hidden rounded-2xl border border-ridge/60 bg-dusk/50 text-left hover:border-haze/60">
              {p.url ? (
                <img src={p.url} alt={`${p.set} in ${p.countryName}`} loading="lazy" className="aspect-[8/5] w-full object-cover transition group-hover:scale-[1.02]" />
              ) : (
                <div className="grid aspect-[8/5] w-full place-items-center bg-night-deep/60 text-sm text-haze">Not downloaded</div>
              )}
              <div className="p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">
                    {p.flag} {p.countryName}
                    {p.region && <span className="font-normal text-haze">, {p.region}</span>}
                  </span>
                  {p.label && <span className="shrink-0 text-sm text-sun">{p.label}</span>}
                </div>
                {(p.note || p.clues[0]) && <p className="mt-1 line-clamp-2 text-sm text-haze">{p.note || p.clues[0]}</p>}
              </div>
            </button>
          ))}
        </div>
      )}
      <AnimatePresence>{open && <PhotoModal p={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </div>
  );
}

function PhotoModal({ p, onClose }: { p: PhotoItem; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-night-deep/85 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${p.countryName} photo`}>
      <motion.div initial={{ scale: 0.97 }} animate={{ scale: 1 }} className="max-h-full w-full max-w-4xl overflow-auto rounded-[var(--radius-card)] border border-ridge bg-night" onClick={(e) => e.stopPropagation()}>
        {p.url && <img src={p.url} alt="" className="w-full" />}
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display text-2xl">
              {p.flag} {p.countryName}
              {p.region && <span className="text-haze">, {p.region}</span>}
            </h2>
            <button onClick={onClose} className="cursor-pointer rounded-lg p-1.5 text-haze hover:text-paper" aria-label="Close">
              <X size={20} />
            </button>
          </div>
          {p.label && <p className="mt-1 text-sun">{p.label}</p>}
          {p.power && <p className="mt-1 text-sm text-haze">Power lines: {p.power.toLowerCase()}</p>}
          {p.note && <p className="mt-3 text-paper/90">{p.note}</p>}
          {p.clues.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-paper/85">
              {p.clues.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            <Link to={`/atlas/${p.country}`} className="text-tide hover:underline">
              Country atlas
            </Link>
            {p.lat != null && p.lng != null && (
              <a href={panoLink({ lat: p.lat, lng: p.lng, heading: p.heading ?? 0, pitch: p.pitch ?? 0 })} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                Open in Google Maps <ExternalLink size={12} />
              </a>
            )}
            {p.video && (
              <a href={videoLink(p.video)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                Hear it explained <ExternalLink size={12} />
              </a>
            )}
            {p.date && <span className="text-haze">Imagery {p.date}</span>}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
