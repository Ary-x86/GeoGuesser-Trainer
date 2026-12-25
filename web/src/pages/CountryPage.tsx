import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Crosshair, Car, Languages, Sun, Camera, Eye } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import type { CountryDetail, KClue, PhotoItem } from "../lib/types";
import { MetaBadge, byKind } from "../components/kind";
import { WatchLink } from "../components/WatchLink";
import { Button, CategoryChip, Empty, LinkButton, Panel, Spinner } from "../components/ui";

export default function CountryPage() {
  const { code } = useParams();
  const nav = useNavigate();
  const { category, hideMeta } = useConfig();
  const [c, setC] = useState<CountryDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [aiClues, setAiClues] = useState<any[]>([]);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  useEffect(() => {
    setC(null);
    api.country(code!).then(setC).catch((e) => setErr(e.message));
    api.clues({ country: code! }).then((r) => setAiClues(r.clues)).catch(() => {});
    api
      .photos()
      .then((l) => setPhotos(l.photos.filter((p) => p.url && p.country === code)))
      .catch(() => setPhotos([]));
  }, [code]);
  if (err) return <Empty title="No guide for this country yet">{err}</Empty>;
  if (!c) return <Spinner className="size-6 text-sun" />;

  // Pictures tied to one clue sit next to that clue; the gallery shows the rest.
  const gallery = photos.filter((p) => !p.clue);
  const signature = byKind(c.signature, hideMeta);
  const regions = byKind(c.regions, hideMeta);
  const allClues = byKind(c.clues, hideMeta);
  const hiddenCount = c.clues.length + c.signature.length + c.regions.length - allClues.length - signature.length - regions.length;
  const byCat = allClues.reduce<Record<string, KClue[]>>((m, x) => ((m[x.category] ||= []).push(x), m), {});
  return (
    <div>
      <Link to="/atlas" className="text-sm text-haze hover:text-paper">
        Country atlas
      </Link>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-semibold md:text-5xl">
          <span className="mr-3">{c.flag}</span>
          {c.name}
        </h1>
        <div className="flex gap-2">
          <Button variant="sun" onClick={() => nav("/train", { state: undefined })}>
            <Crosshair size={16} /> Train
          </Button>
          <LinkButton to={`/capture`}>
            <Camera size={16} /> Capture here
          </LinkButton>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Fact icon={Car} label="Drives on the" value={c.driving || "?"} />
        <Fact icon={Languages} label="Scripts" value={c.scripts.join(", ") || "?"} sub={c.languages.join(", ")} />
        <Fact icon={Sun} label="Hemisphere" value={c.hemisphere || "?"} sub={c.continent} />
      </div>
      <Panel className="mt-6 p-6">
        <p className="text-lg leading-relaxed text-paper/90">{c.summary}</p>
        {c.coverage && <p className="mt-3 text-sm text-haze">Coverage: {c.coverage}</p>}
      </Panel>

      {hiddenCount > 0 && (
        <p className="mt-4 text-sm text-haze">
          {hiddenCount} coverage-meta note{hiddenCount > 1 ? "s are" : " is"} hidden.{" "}
          <Link to="/settings" className="text-tide hover:underline">
            Settings
          </Link>
        </p>
      )}

      {signature.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-xl font-semibold">Signature clues</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {signature.map((s, i) => (
              <div key={i} className="rounded-2xl border border-sun/40 bg-sun/[0.06] p-4">
                <CategoryChip id={s.category} label={category(s.category)?.label} small />
                {s.kind === "meta" && <MetaBadge className="ml-1.5" />}
                <p className="mt-2 text-paper">
                  {s.text} <WatchLink source={s.source} className="ml-1" />
                </p>
                <ExampleLinks clue={s} />
                <CluePhoto text={s.text} photos={photos} />
              </div>
            ))}
          </div>
        </section>
      )}

      {gallery.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-semibold">On the road</h2>
            <Link to={`/photos?tab=study&set=${gallery[0].set}`} className="text-sm text-tide hover:underline">
              More in the photo trainer
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.slice(0, 6).map((p) => (
              <figure key={p.id} className="overflow-hidden rounded-2xl border border-ridge/60 bg-dusk/50">
                <img src={p.url!} alt={p.note || ""} loading="lazy" className="aspect-[8/5] w-full object-cover" />
                <figcaption className="p-3 text-sm text-paper/90">{p.note}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 font-display text-xl font-semibold">All clues</h2>
        <div className="space-y-5">
          {Object.entries(byCat).map(([cat, list]) => (
            <div key={cat}>
              <CategoryChip id={cat as any} label={category(cat)?.label} />
              <ul className="mt-2 space-y-1.5">
                {list.map((x, i) => (
                  <li key={i} className="flex gap-3 rounded-xl bg-dusk/50 px-4 py-2.5">
                    <span className={x.strength === "strong" ? "text-ember" : x.strength === "weak" ? "text-haze/60" : "text-haze"} title={`${x.strength} clue`}>
                      {x.strength === "strong" ? "●" : x.strength === "weak" ? "○" : "◐"}
                    </span>
                    <span className="text-paper/90">
                      {x.text}
                      {x.kind === "meta" && <MetaBadge className="ml-2" />} <WatchLink source={x.source} className="ml-1" />
                      <ExampleLinks clue={x} />
                      <CluePhoto text={x.text} photos={photos} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {regions.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-xl font-semibold">Regional tells</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {regions.map((r, i) => (
              <Panel key={i} className="p-4">
                <div className="font-semibold text-tide">
                  {r.name}
                  {r.kind === "meta" && <MetaBadge className="ml-2" />}
                </div>
                <p className="mt-1 text-sm text-paper/90">
                  {r.text} <WatchLink source={r.source} className="ml-1" />
                </p>
                <ExampleLinks clue={r} />
                <CluePhoto text={r.text} photos={photos} />
              </Panel>
            ))}
          </div>
        </section>
      )}

      {c.confusions.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-xl font-semibold">Don't confuse it with</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {c.confusions.map((x) => (
              <Link key={x.code} to={`/atlas/${x.code}`} className="rounded-2xl border border-ridge/60 bg-dusk/50 p-4 hover:border-haze/60">
                <div className="font-semibold">
                  {x.flag} {x.name}
                </div>
                <p className="mt-1 text-sm text-haze">{x.text}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 font-display text-xl font-semibold">From your case files</h2>
        {c.cases.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {c.cases.map((k) => (
              <Link key={k.id} to={`/cases/${k.id}`} className="overflow-hidden rounded-xl border border-ridge/60 bg-dusk/50 hover:border-haze/60">
                {k.thumb ? <img src={k.thumb} alt="" className="aspect-video w-full object-cover" /> : <div className="grid aspect-video place-items-center text-3xl">{c.flag}</div>}
                <div className="truncate p-2.5 text-sm">{k.region || k.title}</div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-haze">None yet.</p>
        )}
        {aiClues.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2 font-semibold">Clues the AI found here ({aiClues.length})</h3>
            <ul className="grid gap-2 md:grid-cols-2">
              {aiClues.slice(0, 12).map((x, i) => (
                <li key={i} className="rounded-xl bg-dusk/50 p-3 text-sm">
                  <CategoryChip id={x.category} label={category(x.category)?.label} small /> <span className="font-medium">{x.label}</span>
                  <p className="mt-1 text-haze">{x.implication}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

function Fact({ icon: Icon, label, value, sub }: { icon: any; label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-ridge/60 bg-dusk/50 p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-night-deep text-ember">
        <Icon size={19} />
      </span>
      <div className="min-w-0">
        <div className="text-xs text-haze">{label}</div>
        <div className="truncate font-semibold capitalize">{value}</div>
        {sub && <div className="truncate text-xs text-haze">{sub}</div>}
      </div>
    </div>
  );
}

/** "See it" links to starter locations chosen to show this clue. */
function ExampleLinks({ clue }: { clue: Pick<KClue, "examples"> }) {
  if (!clue.examples?.length) return null;
  return (
    <span className="mt-1.5 flex flex-wrap gap-1.5">
      {clue.examples.map((e) => (
        <Link
          key={e.caseId}
          to={`/cases/${e.caseId}`}
          className="inline-flex items-center gap-1 rounded-full border border-tide/40 bg-tide/10 px-2.5 py-0.5 text-xs text-tide hover:bg-tide/20"
          title={`See this on Street View: ${e.title}`}
        >
          <Eye size={12} aria-hidden /> See an example
        </Link>
      ))}
    </span>
  );
}

/** The trainer picture that shows this exact clue, if there is one. */
function CluePhoto({ text, photos }: { text: string; photos: PhotoItem[] }) {
  const hits = photos.filter((p) => p.url && p.clue && text.toLowerCase().includes(p.clue.toLowerCase()));
  if (!hits.length) return null;
  return (
    <span className="mt-2 flex flex-wrap gap-2">
      {hits.map((p) => (
        <a key={p.id} href={p.url!} target="_blank" rel="noreferrer" title={p.note}>
          <img src={p.url!} alt={p.note || text} loading="lazy" className="aspect-[8/5] w-56 rounded-xl border border-ridge/60 object-cover" />
        </a>
      ))}
    </span>
  );
}
