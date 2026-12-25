import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import clsx from "clsx";
import { Camera, Crosshair, ExternalLink, Eye, Pencil, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { useToast } from "../lib/toast";
import { audio } from "../lib/audio/engine";
import type { CaseItem } from "../lib/types";
import { flagOf, formatCoord } from "../lib/geo";
import { Button, Empty, LinkButton, Panel, Spinner, inputCls } from "../components/ui";
import { AllCluesTable, FrameBreakdown, LookForList, MetaShortcuts, StoryCards } from "../components/analysis";
import { ReasoningTrail } from "../components/reasoning";
import { useMaps } from "./Maps";
import { money } from "./Usage";
import { Analyzing } from "../components/Analyzing";
import { MetaBadge } from "../components/kind";
import { WatchLink } from "../components/WatchLink";
import { GuessMap } from "../components/maps";

const TABS = [
  { id: "story", label: "Deduction story" },
  { id: "maps", label: "Elimination map" },
  { id: "frames", label: "Frame by frame" },
  { id: "clues", label: "All clues" },
  { id: "next", label: "Look for next time" },
] as const;

export default function CaseView() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { config, hideMeta } = useConfig();
  const { data: maps } = useMaps();
  const [c, setC] = useState<CaseItem | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("story");
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState("");
  const [prevStatus, setPrevStatus] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.case(id!);
      setC(r);
      setNotes(r.notes);
      return r;
    } catch (e: any) {
      toast("error", e.message);
    }
  }, [id, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  // Poll while the AI works.
  useEffect(() => {
    if (!c || !["queued", "running"].includes(c.analysisStatus)) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [c, load]);
  useEffect(() => {
    if (!c) return;
    if (prevStatus && ["queued", "running"].includes(prevStatus) && c.analysisStatus === "done") audio.play("success");
    if (prevStatus && ["queued", "running"].includes(prevStatus) && c.analysisStatus === "error") audio.play("error");
    setPrevStatus(c.analysisStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.analysisStatus]);

  if (!c) return <div className="grid min-h-[50vh] place-items-center text-haze"><Spinner className="size-6" /></div>;
  const a = c.analysis;
  const images = c.images || [];
  const busy = ["queued", "running"].includes(c.analysisStatus);

  const analyze = async () => {
    try {
      await api.analyze(c.id);
      audio.play("submit");
      await load();
    } catch (e: any) {
      toast("error", e.message);
    }
  };
  const del = async () => {
    if (!window.confirm(`Delete "${c.title}" and its ${images.length} frames? This cannot be undone.`)) return;
    await api.deleteCase(c.id);
    toast("ok", "Case file deleted.");
    nav("/cases");
  };

  return (
    <div>
      <div className="mb-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <Link to="/cases" className="text-sm text-haze hover:text-paper">
            Case files
          </Link>
          <h1 className="mt-1 font-display text-3xl leading-tight font-semibold md:text-4xl">
            <span className="mr-2">{flagOf(c.countryCode)}</span>
            {c.countryName || "Unknown country"}
            {c.region && <span className="text-haze"> · {c.region}</span>}
          </h1>
          <p className="mt-2 max-w-2xl text-lg text-paper/85">{a?.headline || c.teaching?.headline || c.title}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-haze">
            <span className="tabular font-mono">{formatCoord(c.lat, c.lng, 5)}</span>
            <a className="inline-flex items-center gap-1 text-tide hover:underline" href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${c.lat},${c.lng}`} target="_blank" rel="noreferrer">
              Open in Google Maps <ExternalLink size={13} />
            </a>
            <span>{c.source === "seed" ? "Starter location" : "Your capture"}</span>
            {c.analysisModel && <span>Analysed by {c.analysisModel}</span>}
            {c.cost != null && c.cost > 0 && <span title="What this analysis cost on your AI key">{money(c.cost)}</span>}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <LinkButton to={`/capture/${c.id}`}>
              <Camera size={16} /> {images.length ? `Frames (${images.length})` : "Add frames"}
            </LinkButton>
            <Button variant={a ? "outline" : "sun"} onClick={analyze} disabled={busy || !images.length || !config?.llm.ready} title={!config?.llm.ready ? "Add an AI key in Settings" : undefined}>
              {a ? <RefreshCw size={16} /> : <Sparkles size={16} />} {a ? "Re-analyse" : "Analyse with AI"}
            </Button>
            <Button onClick={() => nav("/train", { state: { caseIds: [c.id] } })}>
              <Crosshair size={16} /> Play this spot
            </Button>
            <Button variant="ghost" onClick={del}>
              <Trash2 size={16} /> Delete
            </Button>
          </div>
        </div>
        <div className="h-56 overflow-hidden rounded-[var(--radius-card)] border border-ridge/70 lg:h-full">
          <GuessMap answer={{ lat: c.lat, lng: c.lng }} zoom={4} center={{ lat: c.lat, lng: c.lng }} className="size-full min-h-56" />
        </div>
      </div>

      {busy && <Analyzing status={c.analysisStatus} stage={c.analysisStage} />}
      {c.analysisStatus === "error" && (
        <Panel className="mb-6 border-alarm/40 p-4">
          <p className="font-medium text-alarm">The last analysis failed</p>
          <p className="mt-1 text-sm break-words text-haze">{c.analysisError}</p>
        </Panel>
      )}

      {(c.teaching?.tips?.length ?? 0) > 0 && (
        <Panel className="mb-6 border-tide/40 p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Eye size={18} className="text-tide" aria-hidden /> The tip this spot shows
          </h2>
          <ul className="mt-3 space-y-2">
            {c.teaching!.tips!.map((t, i) => (
              <li key={i} className="leading-relaxed">
                <Link to={`/atlas/${t.country}`} className="mr-2 font-medium text-tide hover:underline">
                  {flagOf(t.country)} {t.countryName}
                </Link>
                <span className="text-paper/90">{t.text}</span>
                {t.kind === "meta" && <MetaBadge className="ml-2" />} <WatchLink source={t.source} className="ml-1" />
              </li>
            ))}
          </ul>
          {images.length === 0 && <p className="mt-3 text-sm text-haze">Add frames to see it: the capture page grabs the exact angles that show it.</p>}
        </Panel>
      )}

      {c.teaching && !a && (
        <Panel className="mb-6 p-5">
          <h2 className="font-display text-lg font-semibold">Why this spot is in the starter set</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-paper/90">
            {c.teaching.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
          {(c.teaching.lookFor?.length ?? 0) > 0 && <p className="mt-3 text-sm text-haze">Look for: {c.teaching.lookFor.join(" · ")}</p>}
        </Panel>
      )}

      {a ? (
        <>
          <Panel className="mb-6 p-5">
            <p className="leading-relaxed text-paper/90">{a.summary}</p>
            {a.takeaways.length > 0 && (
              <ul className="mt-4 grid gap-2 md:grid-cols-2">
                {a.takeaways.map((t, i) => (
                  <li key={i} className="flex gap-2.5 rounded-xl bg-night-deep/50 p-3 text-sm">
                    <span className="font-display text-sun">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <div className="mb-5 flex gap-1 overflow-x-auto border-b border-ridge/60" role="tablist">
            {TABS.filter((t) => t.id !== "maps" || (a.observations?.length ?? 0) > 0).map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => (audio.play("click"), setTab(t.id))}
                className={clsx("relative cursor-pointer px-4 py-2.5 text-sm whitespace-nowrap transition", tab === t.id ? "text-paper" : "text-haze hover:text-paper")}
              >
                {t.label}
                {tab === t.id && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-sun" />}
              </button>
            ))}
          </div>
          {tab === "story" && (
            <>
              <StoryCards analysis={a} images={images} />
              <MetaShortcuts analysis={a} images={images} />
            </>
          )}
          {tab === "maps" &&
            (maps ? (
              <div>
                <p className="mb-4 max-w-3xl text-haze">
                  What the AI read off the frames, applied one reference map at a time. Press play to watch the world narrow down. A reading it wasn't sure about only fades countries instead of ruling them
                  out.
                </p>
                <ReasoningTrail
                  maps={maps.maps}
                  base={maps.base}
                  observations={a.observations || []}
                  truth={c.countryCode}
                  truthSub={c.address?.["ISO3166-2-lvl4"] || null}
                  hideMeta={hideMeta}
                  frameNames={(n) => `frame ${n + 1}`}
                />
              </div>
            ) : (
              <Spinner className="size-5 text-sun" />
            ))}
          {tab === "frames" && <FrameBreakdown analysis={a} images={images} />}
          {tab === "clues" && <AllCluesTable analysis={a} />}
          {tab === "next" && <LookForList analysis={a} />}
        </>
      ) : (
        !busy &&
        (images.length ? (
          <div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {images.map((im) => (
                <img key={im.id} src={im.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
              ))}
            </div>
            {!config?.llm.ready && (
              <p className="mt-4 text-sm text-haze">
                Add an AI key in{" "}
                <Link to="/settings" className="text-tide underline">
                  Settings
                </Link>{" "}
                to get the clue breakdown.
              </p>
            )}
          </div>
        ) : (
          <Empty title="No frames yet" action={<LinkButton to={`/capture/${c.id}`} variant="sun">Add frames</LinkButton>}>
            Snap Street View frames or drop screenshots, then let the AI explain the clues.
          </Empty>
        ))
      )}

      <section className="mt-10">
        <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold">
          Your notes
          <button onClick={() => setEditing(!editing)} className="cursor-pointer text-haze hover:text-paper" aria-label="Edit notes">
            <Pencil size={15} />
          </button>
        </h2>
        {editing ? (
          <div className="space-y-2">
            <textarea className={clsx(inputCls, "min-h-28")} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <Button
              variant="tide"
              size="sm"
              onClick={async () => {
                const r = await api.updateCase(c.id, { notes });
                setC(r);
                setEditing(false);
              }}
            >
              Save notes
            </Button>
          </div>
        ) : (
          <p className="whitespace-pre-wrap text-haze">{c.notes || "Nothing yet."}</p>
        )}
      </section>
    </div>
  );
}
