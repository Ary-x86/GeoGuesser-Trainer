import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import clsx from "clsx";
import { api } from "../lib/api";
import type { Guide, GuideMeta } from "../lib/types";
import { Markdown } from "../components/Markdown";
import { PageHeader, Spinner } from "../components/ui";

export default function Guides() {
  const { slug } = useParams();
  const [list, setList] = useState<GuideMeta[]>([]);
  const [g, setG] = useState<Guide | null>(null);
  useEffect(() => {
    api.guides().then((r) => setList(r.guides)).catch(() => {});
  }, []);
  useEffect(() => {
    setG(null);
    if (slug) api.guide(slug).then(setG).catch(() => {});
  }, [slug]);

  if (!slug)
    return (
      <div>
        <PageHeader title="Guides" lede="How GeoTrainer works, and the core skills behind every good guess. Short reads; come back to them between sessions." />
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((x, i) => (
            <Link key={x.slug} to={`/guides/${x.slug}`} className="group flex gap-4 rounded-2xl border border-ridge/60 bg-dusk/50 p-5 transition hover:border-sun/50">
              <span className="font-display text-2xl text-ridge transition group-hover:text-sun">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <div className="font-semibold">{x.title}</div>
                <p className="mt-1 text-sm text-haze">{x.summary}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    );

  return (
    <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
      <nav className="hidden lg:block">
        <div className="sticky top-8 space-y-0.5">
          <Link to="/guides" className="mb-3 block text-sm text-haze hover:text-paper">
            All guides
          </Link>
          {list.map((x) => (
            <Link key={x.slug} to={`/guides/${x.slug}`} className={clsx("block rounded-lg px-3 py-2 text-sm", x.slug === slug ? "bg-dusk-2 text-paper" : "text-haze hover:text-paper")}>
              {x.title}
            </Link>
          ))}
        </div>
      </nav>
      <article>{g ? <Markdown source={`# ${g.title}\n\n${g.body}`} /> : <Spinner className="size-6 text-sun" />}</article>
    </div>
  );
}
