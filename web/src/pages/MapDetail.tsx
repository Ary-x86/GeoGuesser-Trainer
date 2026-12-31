import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import clsx from "clsx";
import { ArrowLeft, ExternalLink, PlayCircle } from "lucide-react";
import { shapeGroups } from "../../../shared/reasoning";
import { useMaps, groupStyle, scopeFrame, VIDEO_URL } from "./Maps";
import { useCountryIndex, placeName } from "../lib/countries";
import { Empty, Panel, Segmented, Spinner } from "../components/ui";
import { WorldMap, type GeoShape } from "../components/WorldMap";
import { MetaBadge, META_EXPLAINER } from "../components/kind";
import { api } from "../lib/api";
import type { PhotoItem, RefMapDto } from "../lib/types";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const LOGIC_HELP: Record<string, string> = {
  exclusive: "Each country sits in exactly one group.",
  multi: "Some countries use more than one option, so they appear in several groups.",
  likelihood: "Groups say how often you'll see it, not whether you can. Seeing it fades countries rather than ruling them out.",
  reference: "A picture reference: nothing to eliminate with, just learn the look.",
  base: "The starting set: which countries are playable at all.",
};

export default function MapDetail() {
  const { id } = useParams();
  const { data, error } = useMaps();
  const idx = useCountryIndex();
  const [focus, setFocus] = useState<string | null>(null);
  const [hover, setHover] = useState<{ code: string; shape: GeoShape } | null>(null);
  const [view, setView] = useState<"data" | "slide">("data");
  const base = useMemo(() => new Set(data?.base || []), [data]);
  if (error) return <Empty title="Couldn't load this map">{error}</Empty>;
  if (!data)
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Spinner className="size-6 text-sun" />
      </div>
    );
  const m = data.maps.find((x) => x.id === id);
  if (!m)
    return (
      <Empty title="No map by that name" action={<Link to="/maps" className="text-tide hover:underline">All reference maps</Link>}>
        It may have been renamed.
      </Empty>
    );
  const signs = data.signs?.[m.id] || null;
  const hoverGroups = hover ? shapeGroups(m, hover.code) : [];
  const showSlide = view === "slide" && m.image;
  const i = data.maps.filter((x) => x.id !== "coverage" && !x.generated).findIndex((x) => x.id === m.id);
  const list = data.maps.filter((x) => x.id !== "coverage" && !x.generated);
  const prev = list[i - 1], next = list[i + 1];

  return (
    <div>
      <Link to="/maps" className="mb-5 inline-flex items-center gap-1.5 text-sm text-haze hover:text-paper">
        <ArrowLeft size={15} /> Reference maps
      </Link>
      <header className="mb-6 max-w-3xl">
        <h1 className="font-display text-3xl leading-tight md:text-[2.3rem]">{m.title}</h1>
        <p className="mt-2 text-lg text-paper/90">{m.question}</p>
        <p className="mt-2 text-haze">{m.summary}</p>
        {m.category === "bollards" && (
          <Link to="/bollards" className="mt-3 inline-block text-tide hover:underline">
            Learn them one by one in the bollard basic training
          </Link>
        )}
        {m.category === "poles" && (
          <Link to="/poles" className="mt-3 inline-block text-tide hover:underline">
            Learn them one by one in the utility pole basic training
          </Link>
        )}
        {m.kind === "coverage" && (
          <p className="mt-3 flex items-start gap-2 text-sm text-haze">
            <MetaBadge className="mt-0.5 shrink-0" /> {META_EXPLAINER}
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {m.image && (
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: "data", label: "Interactive map" },
                { value: "slide", label: "Original slide" },
              ]}
            />
          )}
          {showSlide ? (
            <figure>
              <a href={m.image!.full} target="_blank" rel="noreferrer" className="block w-full cursor-zoom-in overflow-hidden rounded-[var(--radius-card)] border border-ridge/60" title="Open full size">
                <img src={m.image!.full} alt={`${m.title}, slide ${m.slide} of Most Useful Maps 2026`} className="w-full" />
              </a>
              <figcaption className="mt-2 text-xs text-haze">{m.credit}</figcaption>
            </figure>
          ) : (
            <div className="relative">
              <WorldMap
                frame={scopeFrame(m.scope)}
                styleOf={groupStyle(m, base, focus)}
                onHover={(code, shape) => setHover(code && shape ? { code, shape } : null)}
                label={m.title}
              />
              {hover && (
                <div className="pointer-events-none absolute top-3 left-3 max-w-[70%] rounded-lg border border-ridge bg-night/90 px-3 py-1.5 text-sm">
                  <div>
                    {idx.get(hover.code.slice(0, 2))?.flag} {placeName(idx, hover.code, hover.shape.name)}
                  </div>
                  <div className="text-xs text-haze">{hoverGroups.length ? hoverGroups.map((g) => g.label).join(" · ") : base.has(hover.code.slice(0, 2)) ? "Not on this map" : "No Street View coverage"}</div>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-haze">{LOGIC_HELP[m.logic]}</p>
        </div>

        <aside className="space-y-2">
          <h2 className="font-display text-base">Groups</h2>
          {m.groups.map((g) => {
            const on = focus === g.id;
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={on}
                onClick={() => setFocus(on ? null : g.id)}
                className={clsx("w-full cursor-pointer rounded-xl border px-3 py-2.5 text-left transition", on ? "border-sun/60 bg-dusk-2" : "border-ridge/50 bg-dusk/40 hover:border-haze/50")}
              >
                <div className="flex items-center gap-2">
                  <span className="size-3.5 shrink-0 rounded-[4px] border border-black/30" style={{ background: g.color }} />
                  <span className="font-medium">{g.label}</span>
                  <span className="tabular ml-auto text-xs text-haze">{g.countries.length}</span>
                </div>
                {g.look && <p className="mt-1 text-[13px] leading-snug text-haze">{g.look}</p>}
                {on && (
                  <p className="mt-2 text-[13px] leading-relaxed">
                    {g.countries
                      .map((c) => `${idx.get(c.slice(0, 2))?.flag || ""} ${c.length > 2 ? c : idx.get(c)?.name || c}`)
                      .join(", ")}
                  </p>
                )}
              </button>
            );
          })}
          <p className="pt-1 text-xs text-haze">Pick a group to highlight it and list its countries.</p>
        </aside>
      </div>

      {(m.video?.notes?.length || m.exceptions?.length) && (
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {m.video && m.video.notes.length > 0 && (
            <Panel className="p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-base">What zi8gzag says</h2>
                <a href={`${VIDEO_URL}&t=${m.video.start}s`} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 text-sm text-tide hover:underline">
                  <PlayCircle size={15} /> Watch from {mmss(m.video.start)}
                </a>
              </div>
              <ul className="mt-3 space-y-2 text-[15px]">
                {m.video.notes.map((n, k) => (
                  <li key={k} className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-sun" />
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {m.exceptions && m.exceptions.length > 0 && (
            <Panel className="p-5">
              <h2 className="font-display text-base">Exceptions and caveats</h2>
              <ul className="mt-3 space-y-2 text-[15px]">
                {m.exceptions.map((n, k) => (
                  <li key={k} className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ember" />
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      )}

      {signs && Object.keys(signs).length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-base">What the real signs look like</h2>
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {Object.entries(signs).flatMap(([code, list]) =>
              list.slice(0, 1).map((s) => (
                <figure key={code + s.file} className="rounded-xl border border-ridge/50 bg-dusk/40 p-2">
                  <img src={`/refsigns/${s.file}`} alt={`${s.title}, ${idx.get(code.slice(0, 2))?.name || code}`} loading="lazy" className="mx-auto aspect-square w-full object-contain" />
                  <figcaption className="mt-1.5 truncate text-center text-xs" title={`${s.title}. ${s.artist}, ${s.license}`}>
                    {idx.get(code.slice(0, 2))?.flag} {code.length > 2 ? code : idx.get(code)?.name || code}
                  </figcaption>
                </figure>
              )),
            )}
          </div>
          <p className="mt-2 text-xs text-haze">Sign drawings from Wikimedia Commons. Hover a sign for its author and licence.</p>
        </section>
      )}

      <PhotoExamples map={m} />

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ridge/50 pt-5 text-sm">
        <p className="text-haze">
          {m.credit}
          {m.video && (
            <>
              {" "}
              ·{" "}
              <a href={VIDEO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                Most Useful Maps 2026 <ExternalLink size={12} />
              </a>
            </>
          )}
        </p>
        <nav className="flex gap-4">
          {prev && (
            <Link to={`/maps/${prev.id}`} className="text-haze hover:text-paper">
              ← {prev.short}
            </Link>
          )}
          {next && (
            <Link to={`/maps/${next.id}`} className="text-haze hover:text-paper">
              {next.short} →
            </Link>
          )}
        </nav>
      </footer>
    </div>
  );
}

/** Which photo-trainer pictures illustrate a map, if any. */
const PHOTO_SETS_FOR: Record<string, { sets: string[]; study: string }> = {
  "stop-signs": { sets: ["stop"], study: "stop" },
  script: { sets: ["script"], study: "script" },
  poles: { sets: ["poles"], study: "poles" },
  "power-lines": { sets: ["power", "poles"], study: "power" },
};

function PhotoExamples({ map }: { map: RefMapDto }) {
  const want = PHOTO_SETS_FOR[map.id];
  const [photos, setPhotos] = useState<PhotoItem[] | null>(null);
  useEffect(() => {
    if (!want) return;
    api
      .photos()
      .then((l) => setPhotos(l.photos.filter((p) => p.url && want.sets.includes(p.set))))
      .catch(() => setPhotos([]));
  }, [want]);
  if (!want || !photos?.length) return null;
  // One picture per group first, so every group gets an example before any gets a second.
  const groupOf = (p: PhotoItem) => (map.id === "script" ? map.groups.find((g) => g.id === p.script) : shapeGroups(map, p.sub || p.country).find((g) => g.id !== "stop-en") || shapeGroups(map, p.country)[0]);
  const byGroup = new Map<string, PhotoItem[]>();
  for (const p of photos) {
    const g = groupOf(p);
    if (g) byGroup.set(g.id, [...(byGroup.get(g.id) || []), p]);
  }
  const picks: PhotoItem[] = [];
  for (let round = 0; picks.length < 8 && round < 4; round++)
    for (const g of map.groups) {
      const p = byGroup.get(g.id)?.[round];
      if (p && picks.length < 8) picks.push(p);
    }
  if (!picks.length) return null;
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-base">Real Street View examples</h2>
        <Link to={`/photos?tab=study&set=${want.study}`} className="text-sm text-tide hover:underline">
          All of them in the photo trainer
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        {picks.map((p) => {
          const g = groupOf(p);
          return (
            <figure key={p.id} className="overflow-hidden rounded-xl border border-ridge/50 bg-dusk/40">
              <img src={p.url!} alt={p.note || `${p.set} in ${p.countryName}`} loading="lazy" className="aspect-[8/5] w-full object-cover" />
              <figcaption className="px-2.5 py-2 text-xs">
                <span className="font-semibold">
                  {p.flag} {p.countryName}
                </span>
                {g && <span className="block truncate text-haze">{g.label}</span>}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
