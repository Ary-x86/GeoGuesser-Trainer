import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import type { UsageDto } from "../lib/types";
import { Empty, PageHeader, Panel, Spinner } from "../components/ui";

/** Dollars with enough precision for fractions of a cent. */
export function money(n: number | null | undefined) {
  const v = n || 0;
  if (v === 0) return "$0";
  if (v < 0.01) return `$${v.toFixed(4)}`;
  if (v < 1) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(2)}`;
}
const num = (n: number) => n.toLocaleString();

const PURPOSES: Record<string, string> = {
  "analysis:inventory": "Analysis: first look at the frames",
  "analysis:zoom": "Analysis: close-ups",
  "analysis:story": "Analysis: writing the case file",
  autocapture: "Capturing frames (Street View images)",
  photos: "Photo trainer (downloading and finding pictures)",
  snap: "Snapshots from the panorama",
  capture: "Capture: panorama views",
  train: "Training rounds: panorama views",
  test: "Settings: connection tests",
  starter: "Starter library",
  "snap-to-road": "Finding the nearest panorama",
};

const KIND_SUFFIX: Record<string, string> = { sv_metadata: "panorama lookups, free", sv_static: "images", sv_dynamic: "panorama loads" };

export default function Usage() {
  const [u, setU] = useState<UsageDto | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api.usage().then(setU).catch((e) => setErr(e.message));
  }, []);
  if (err) return <Empty title="Couldn't load spending">{err}</Empty>;
  if (!u)
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Spinner className="size-6 text-sun" />
      </div>
    );
  const maxDay = Math.max(0.0001, ...u.days.map((d) => d.llm));
  const analyses = u.byPurpose.find((p) => p.purpose === "analysis:story")?.calls || 0;
  const analysisCost = u.byPurpose.filter((p) => p.purpose.startsWith("analysis")).reduce((a, p) => a + p.cost, 0);

  return (
    <div className="max-w-4xl">
      <Link to="/settings" className="mb-5 inline-flex items-center gap-1.5 text-sm text-haze hover:text-paper">
        <ArrowLeft size={15} /> Settings
      </Link>
      <PageHeader
        title="Spending"
        lede={u.since ? `What this app has spent on your keys since ${new Date(u.since).toLocaleDateString()}, worked out from the usage each provider reports.` : "Nothing recorded yet."}
      />

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <Panel className="p-4">
          <div className="tabular font-display text-2xl">{money(u.llm.month.cost)}</div>
          <div className="text-sm text-haze">AI this month ({u.month})</div>
        </Panel>
        <Panel className="p-4">
          <div className="tabular font-display text-2xl">{money(u.googleMonthBilledEstimate)}</div>
          <div className="text-sm text-haze">Google this month, after the free allowance</div>
        </Panel>
        <Panel className="p-4">
          <div className="tabular font-display text-2xl">{analyses ? money(analysisCost / analyses) : "–"}</div>
          <div className="text-sm text-haze">Average AI cost per analysed case</div>
        </Panel>
      </div>

      <section className="mb-8">
        <h2 className="mb-3 font-display text-lg">Google Maps Platform</h2>
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-ridge/60">
          <table className="w-full text-sm">
            <thead className="bg-dusk/70 text-left text-haze">
              <tr>
                <th className="px-4 py-2.5 font-medium">What</th>
                <th className="px-4 py-2.5 text-right font-medium">This month</th>
                <th className="px-4 py-2.5 text-right font-medium">Free per month</th>
                <th className="px-4 py-2.5 text-right font-medium">Price after that</th>
                <th className="px-4 py-2.5 text-right font-medium">Billed (est.)</th>
              </tr>
            </thead>
            <tbody>
              {u.google.map((g) => {
                const pct = g.freePerMonth ? Math.min(100, (g.monthUnits / g.freePerMonth) * 100) : 0;
                return (
                  <tr key={g.kind} className="border-t border-ridge/50">
                    <td className="px-4 py-3">
                      {g.label}
                      {g.freePerMonth != null && (
                        <div className="mt-1.5 h-1 w-40 overflow-hidden rounded-full bg-ridge/60" aria-hidden>
                          <div className="h-full rounded-full bg-tide" style={{ width: `${Math.max(pct, g.monthUnits ? 1.5 : 0)}%` }} />
                        </div>
                      )}
                    </td>
                    <td className="tabular px-4 py-3 text-right">{num(g.monthUnits)}</td>
                    <td className="tabular px-4 py-3 text-right text-haze">{g.freePerMonth == null ? "unlimited" : num(g.freePerMonth)}</td>
                    <td className="tabular px-4 py-3 text-right text-haze">{g.per1000 ? `$${g.per1000} / 1,000` : "free"}</td>
                    <td className="tabular px-4 py-3 text-right">{money(g.monthBilledEstimate)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 font-display text-lg">AI models</h2>
        {u.llm.byModel.length ? (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-ridge/60">
            <table className="w-full text-sm">
              <thead className="bg-dusk/70 text-left text-haze">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Model</th>
                  <th className="px-4 py-2.5 text-right font-medium">Requests</th>
                  <th className="px-4 py-2.5 text-right font-medium">Tokens in (cached)</th>
                  <th className="px-4 py-2.5 text-right font-medium">Tokens out</th>
                  <th className="px-4 py-2.5 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {u.llm.byModel.map((m) => (
                  <tr key={m.model} className="border-t border-ridge/50">
                    <td className="px-4 py-3 font-mono text-[13px]">{m.model}</td>
                    <td className="tabular px-4 py-3 text-right">{num(m.calls)}</td>
                    <td className="tabular px-4 py-3 text-right">
                      {num(m.input)} <span className="text-haze">({num(m.cached)})</span>
                    </td>
                    <td className="tabular px-4 py-3 text-right">{num(m.output)}</td>
                    <td className="tabular px-4 py-3 text-right">{money(m.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-haze">No AI requests yet.</p>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-3 font-display text-lg">By task</h2>
          <ul className="space-y-1.5 text-sm">
            {u.byPurpose.map((p) => (
              <li key={`${p.kind}:${p.purpose}`} className="flex justify-between gap-4 rounded-lg bg-dusk/50 px-3 py-2">
                <span>
                  {PURPOSES[p.purpose] || p.purpose}
                  {KIND_SUFFIX[p.kind] && <span className="text-haze"> ({KIND_SUFFIX[p.kind]})</span>}
                </span>
                <span className="tabular text-haze">
                  {num(p.units)} · {money(p.cost)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-haze">Google rows show list price before the free allowance.</p>
        </section>
        <section>
          <h2 className="mb-3 font-display text-lg">AI cost per day</h2>
          {u.days.length ? (
            <div className="flex h-32 items-end gap-1 rounded-xl bg-dusk/50 p-3" role="img" aria-label="AI spending per day for the last 30 days">
              {u.days.map((d) => (
                <div key={d.day} className="group relative flex-1">
                  <div className="w-full rounded-t-sm bg-sun/80" style={{ height: `${Math.max(3, (d.llm / maxDay) * 100)}px` }} />
                  <div className="pointer-events-none absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 rounded bg-night px-2 py-1 text-xs whitespace-nowrap group-hover:block">
                    {d.day}: {money(d.llm)}, {d.static_images} images
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-haze">No days recorded yet.</p>
          )}
        </section>
      </div>

      <ul className="mt-8 space-y-1 text-xs text-haze">
        {u.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}
