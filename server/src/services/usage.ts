/**
 * Usage & cost ledger. Every billable call (LLM request, Street View image, panorama load) is written to the
 * `usage` table with an estimated USD cost, so the Settings → Usage page can show what has been spent.
 * Prices are list prices checked on 2026-12-15; they are estimates, the provider's invoice is the truth.
 */
import { db, newId, now } from "../db.js";

db.exec(`
CREATE TABLE IF NOT EXISTS usage (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  kind TEXT NOT NULL,           -- llm | sv_static | sv_metadata | sv_dynamic
  provider TEXT,
  model TEXT,
  purpose TEXT,                 -- analysis:inventory, analysis:zoom, analysis:story, test, capture, starter, trainer...
  case_id TEXT,
  input_tokens INTEGER DEFAULT 0,
  cached_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  units INTEGER DEFAULT 0,      -- Google: number of billable events
  cost_usd REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS usage_at ON usage(at);
CREATE INDEX IF NOT EXISTS usage_case ON usage(case_id);
`);

/** USD per 1M tokens. `peak` applies DeepSeek's weekday peak hours. */
interface TokenPrice {
  input: number;
  cached: number;
  output: number;
  peak?: { input: number; cached: number; output: number };
}

const LLM_PRICES: { match: RegExp; price: TokenPrice; note: string }[] = [
  {
    match: /^deepseek-(flash|v4-flash|v4\.1-flash|chat)/i,
    price: { input: 0.15, cached: 0.003, output: 0.6, peak: { input: 0.3, cached: 0.006, output: 1.2 } },
    note: "DeepSeek Flash: off-peak $0.15 in / $0.60 out per 1M tokens, double during weekday peak hours (01–04, 06–10 UTC).",
  },
  { match: /^deepseek-v4-pro/i, price: { input: 0.66, cached: 0.022, output: 1.98, peak: { input: 1.32, cached: 0.044, output: 3.96 } }, note: "DeepSeek V4 Pro" },
  { match: /gemini-3(\.\d)?-flash/i, price: { input: 0.5, cached: 0.05, output: 3.0 }, note: "Gemini 3 Flash (approx.)" },
  { match: /gemini-.*flash-lite/i, price: { input: 0.1, cached: 0.025, output: 0.4 }, note: "Gemini Flash-Lite (approx.)" },
  { match: /gemini-.*pro/i, price: { input: 2.0, cached: 0.2, output: 12.0 }, note: "Gemini Pro (approx.)" },
  { match: /gpt-5-mini/i, price: { input: 0.25, cached: 0.025, output: 2.0 }, note: "GPT-5 mini (approx.)" },
  { match: /gpt-5-nano/i, price: { input: 0.05, cached: 0.005, output: 0.4 }, note: "GPT-5 nano (approx.)" },
];

/** Google Maps Platform list prices (USD per 1,000 events) and monthly free caps. */
export const GOOGLE_SKUS = {
  sv_static: { label: "Street View Static images", per1000: 7.0, freePerMonth: 10_000 },
  sv_dynamic: { label: "Dynamic Street View loads", per1000: 14.0, freePerMonth: 5_000 },
  sv_metadata: { label: "Street View metadata lookups", per1000: 0, freePerMonth: Infinity },
} as const;
export type GoogleKind = keyof typeof GOOGLE_SKUS;

function isDeepSeekPeak(d = new Date()) {
  const day = d.getUTCDay();
  if (day === 0 || day === 6) return false;
  const h = d.getUTCHours();
  return (h >= 1 && h < 4) || (h >= 6 && h < 10);
}

export function priceFor(model: string) {
  return LLM_PRICES.find((p) => p.match.test(model)) || null;
}

export interface LlmUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_cache_hit_tokens?: number;
  prompt_cache_miss_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number };
}

export function llmCost(model: string, u: LlmUsage | undefined | null, at = new Date()) {
  if (!u) return { cost: 0, input: 0, cached: 0, output: 0, known: false };
  const input = u.prompt_tokens ?? 0;
  const cached = u.prompt_cache_hit_tokens ?? u.prompt_tokens_details?.cached_tokens ?? 0;
  const output = u.completion_tokens ?? 0;
  const p = priceFor(model);
  if (!p) return { cost: 0, input, cached, output, known: false };
  const rate = p.price.peak && isDeepSeekPeak(at) ? p.price.peak : p.price;
  const cost = ((input - cached) * rate.input + cached * rate.cached + output * rate.output) / 1_000_000;
  return { cost, input, cached, output, known: true };
}

export function recordLlm(p: { provider: string; model: string; purpose: string; caseId?: string | null; usage?: LlmUsage | null }) {
  const c = llmCost(p.model, p.usage);
  db.prepare(
    `INSERT INTO usage (id, at, kind, provider, model, purpose, case_id, input_tokens, cached_tokens, output_tokens, units, cost_usd)
     VALUES (?, ?, 'llm', ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
  ).run(newId("u_"), now(), p.provider, p.model, p.purpose, p.caseId ?? null, c.input, c.cached, c.output, c.cost);
  return c;
}

/** Google events are recorded at list price; the free monthly cap is applied when summarising. */
export function recordGoogle(kind: GoogleKind, units = 1, purpose = "", caseId: string | null = null) {
  const sku = GOOGLE_SKUS[kind];
  db.prepare(
    `INSERT INTO usage (id, at, kind, provider, model, purpose, case_id, units, cost_usd) VALUES (?, ?, ?, 'google', ?, ?, ?, ?, ?)`,
  ).run(newId("u_"), now(), kind, kind, purpose, caseId, units, (units * sku.per1000) / 1000);
}

const monthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();

export function usageSummary() {
  const ms = monthStart();
  const sum = (where: string, ...args: unknown[]) =>
    db
      .prepare(
        `SELECT COALESCE(SUM(cost_usd),0) AS cost, COALESCE(SUM(units),0) AS units, COALESCE(SUM(input_tokens),0) AS input,
                COALESCE(SUM(cached_tokens),0) AS cached, COALESCE(SUM(output_tokens),0) AS output, COUNT(*) AS calls
         FROM usage WHERE ${where}`,
      )
      .get(...args) as { cost: number; units: number; input: number; cached: number; output: number; calls: number };

  const llmAll = sum("kind = 'llm'");
  const llmMonth = sum("kind = 'llm' AND at >= ?", ms);
  const google = (Object.keys(GOOGLE_SKUS) as GoogleKind[]).map((k) => {
    const sku = GOOGLE_SKUS[k];
    const month = sum("kind = ? AND at >= ?", k, ms);
    const all = sum("kind = ?", k);
    const billable = Number.isFinite(sku.freePerMonth) ? Math.max(0, month.units - sku.freePerMonth) : 0;
    return {
      kind: k,
      label: sku.label,
      per1000: sku.per1000,
      freePerMonth: Number.isFinite(sku.freePerMonth) ? sku.freePerMonth : null,
      monthUnits: month.units,
      allUnits: all.units,
      monthListCost: month.cost,
      monthBilledEstimate: (billable * sku.per1000) / 1000,
    };
  });
  const byModel = db
    .prepare(
      `SELECT model, COUNT(*) AS calls, SUM(input_tokens) AS input, SUM(cached_tokens) AS cached, SUM(output_tokens) AS output, SUM(cost_usd) AS cost
       FROM usage WHERE kind = 'llm' GROUP BY model ORDER BY cost DESC`,
    )
    .all();
  const byPurpose = db
    .prepare(`SELECT kind, purpose, COUNT(*) AS calls, SUM(cost_usd) AS cost, SUM(units) AS units FROM usage GROUP BY kind, purpose ORDER BY cost DESC`)
    .all();
  const days = db
    .prepare(
      `SELECT substr(at,1,10) AS day,
              SUM(CASE WHEN kind='llm' THEN cost_usd ELSE 0 END) AS llm,
              SUM(CASE WHEN kind!='llm' THEN cost_usd ELSE 0 END) AS google_list,
              SUM(CASE WHEN kind='sv_static' THEN units ELSE 0 END) AS static_images,
              SUM(CASE WHEN kind='sv_dynamic' THEN units ELSE 0 END) AS panoramas
       FROM usage GROUP BY day ORDER BY day DESC LIMIT 30`,
    )
    .all();
  return {
    since: (db.prepare("SELECT MIN(at) AS at FROM usage").get() as { at: string | null }).at,
    month: ms.slice(0, 7),
    llm: { all: llmAll, month: llmMonth, byModel },
    google,
    googleMonthBilledEstimate: google.reduce((a, g) => a + g.monthBilledEstimate, 0),
    byPurpose,
    days,
    notes: [
      "LLM costs use the token counts the provider reports and list prices; the provider's invoice is authoritative.",
      "Google gives a free monthly allowance per SKU (10,000 Street View Static images, 5,000 Dynamic Street View loads). Metadata lookups are free.",
      "Dynamic Street View loads are counted when this app opens a panorama in your browser; Google may count slightly differently.",
    ],
  };
}

export function caseCost(caseId: string) {
  return db
    .prepare("SELECT COALESCE(SUM(cost_usd),0) AS cost, COALESCE(SUM(input_tokens),0) AS input, COALESCE(SUM(output_tokens),0) AS output FROM usage WHERE case_id = ? AND kind = 'llm'")
    .get(caseId) as { cost: number; input: number; output: number };
}
