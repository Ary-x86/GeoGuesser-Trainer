/**
 * Country elimination with reference maps — shared by the server (to brief the story writer) and the
 * browser (to animate the reasoning map and to recompute it when coverage meta is hidden).
 *
 * Each reference map sorts countries (or US/Canadian subdivisions, written "US-NJ") into groups.
 * An observation ("the stop sign says PARE") multiplies every country's score by a factor per group.
 * A score under ELIMINATED means the country is out; under UNLIKELY it is faded.
 */

export type MapKind = "world" | "coverage";
export type MapLogic = "exclusive" | "multi" | "likelihood" | "base" | "reference";

export interface RefGroup {
  id: string;
  label: string;
  color: string;
  look?: string;
  countries: string[];
  wild?: boolean;
}

export interface RefObservation {
  id: string;
  label: string;
  look?: string;
  /** group id → factor; "*" = any other group on this map */
  factors: Record<string, number>;
}

export interface RefMap {
  id: string;
  order: number;
  slide?: number | null;
  title: string;
  short: string;
  kind: MapKind;
  category: string;
  scope: "world" | "europe" | "us" | "ca";
  logic: MapLogic;
  question: string;
  summary: string;
  video?: { id: string; start: number; notes: string[] } | null;
  credit?: string;
  groups: RefGroup[];
  observations: RefObservation[];
  exceptions?: string[];
  /** generated maps (script, hemisphere) have no slide */
  generated?: boolean;
  /** maps that read the same thing more precisely: when one of them is observed, this one is skipped */
  duplicates?: string[];
}

/** What the analysis saw, expressed against a reference map. */
export interface MapObservation {
  map: string;
  value: string;
  frames: number[];
  confidence: number;
  evidence?: string;
  /** set by the zoom pass when a close-up confirmed (or changed) the reading */
  zoomed?: boolean;
}

export interface ReasonStep {
  map: string;
  mapTitle: string;
  kind: MapKind;
  value: string;
  label: string;
  frames: number[];
  evidence?: string;
  confidence: number;
  before: number;
  after: number;
  removed: string[];
  /** still in play but pushed below UNLIKELY by this step */
  dimmed: string[];
  /** the true country would have been ruled out: the step is shown but not applied */
  contradicts: boolean;
  /** scores after this step (country codes and subdivision codes) */
  scores: Record<string, number>;
}

export const ELIMINATED = 0.2;
export const UNLIKELY = 0.45;

/** How much a reading counts: under 30% sure it counts for nothing, from 90% it counts fully. */
export const weightOf = (confidence: number) => Math.min(1, Math.max(0, (confidence - 0.3) / 0.6));

const countryOf = (code: string) => code.slice(0, 2);

/** Groups a code sits in; a subdivision the map doesn't list inherits its country's group. */
function groupsFor(map: RefMap, code: string) {
  const own = map.groups.filter((g) => g.countries.includes(code));
  if (own.length || code.length <= 2) return own;
  return map.groups.filter((g) => g.countries.includes(countryOf(code)));
}

/** Factor for one code on one map; null = the map says nothing about it. */
function factorFor(map: RefMap, obs: RefObservation, code: string): number | null {
  const groups = groupsFor(map, code);
  if (!groups.length) return null;
  let best = 0;
  for (const g of groups) {
    const f = obs.factors[g.id] ?? obs.factors["*"] ?? 0;
    if (f > best) best = f;
  }
  return best;
}

export interface ReasonOptions {
  /** ISO code of the true country (keeps it from being ruled out by a map exception) */
  truth?: string | null;
  /** true subdivision ("US-OH") when known */
  truthSub?: string | null;
  hideMeta?: boolean;
  /** "greedy": most decisive observation first (driving side and script lead); "given": keep the order */
  order?: "greedy" | "given";
}

export function reason(maps: RefMap[], base: string[], observations: MapObservation[], opts: ReasonOptions = {}) {
  const byId = new Map(maps.map((m) => [m.id, m]));
  const usable = observations.filter((o) => {
    const m = byId.get(o.map);
    if (!m || !m.observations.some((x) => x.id === o.value)) return false;
    if (opts.hideMeta && m.kind === "coverage") return false;
    return o.confidence >= 0.35;
  });
  // A coarser map yields to a finer one that read the same thing (Gen 4 car vs Gen 4 forms).
  const seen = new Set(usable.map((o) => o.map));
  for (let i = usable.length - 1; i >= 0; i--) {
    const m = byId.get(usable[i].map)!;
    if (m.duplicates?.some((d) => seen.has(d))) usable.splice(i, 1);
  }

  // Subdivisions in play: every "US-XX"/"CA-XX" any map mentions, for countries in the base set.
  const subs = new Set<string>();
  for (const m of maps) for (const g of m.groups) for (const c of g.countries) if (c.length > 2 && base.includes(countryOf(c))) subs.add(c);

  let scores: Record<string, number> = {};
  for (const c of base) scores[c] = 1;
  for (const s of subs) scores[s] = 1;

  const alive = (sc: Record<string, number>) => base.filter((c) => (sc[c] ?? 0) >= ELIMINATED);

  const apply = (o: MapObservation, sc: Record<string, number>) => {
    const m = byId.get(o.map)!;
    const ob = m.observations.find((x) => x.id === o.value)!;
    const scope = m.groups.flatMap((g) => g.countries);
    const scopeCountries = new Set([...scope].map(countryOf));
    const next = { ...sc };
    // Confidence softens the factor: a 60%-sure reading can't fully eliminate anything.
    const w = weightOf(o.confidence);
    const soften = (f: number) => 1 - (1 - f) * w;
    for (const s of subs) {
      const f = factorFor(m, ob, s);
      if (f != null) next[s] = (sc[s] ?? 1) * soften(f);
    }
    for (const c of base) {
      const direct = factorFor(m, ob, c);
      const mySubs = [...subs].filter((s) => countryOf(s) === c);
      const subLevel = mySubs.some((s) => m.groups.some((g) => g.countries.includes(s)));
      if (subLevel) {
        // A country survives while any of its subdivisions does (and never becomes more likely).
        next[c] = Math.min(sc[c] ?? 1, Math.max(...mySubs.map((s) => next[s] ?? 1)));
      } else if (direct != null) {
        next[c] = (sc[c] ?? 1) * soften(direct);
      } else if (m.scope === "world" && !scopeCountries.has(c) && m.logic !== "multi") {
        // Unknown on a world map: fade a little, never eliminate.
        next[c] = (sc[c] ?? 1) * soften(0.8);
      } else if (m.scope === "world" && m.logic === "multi" && !scopeCountries.has(c)) {
        next[c] = (sc[c] ?? 1) * soften(ob.factors["*"] ?? 0.5);
      }
    }
    return next;
  };

  // Ordering
  let queue = [...usable];
  const steps: ReasonStep[] = [];
  const lead = ["driving-side", "hemisphere", "script"];
  if (opts.order !== "given") {
    queue.sort((a, b) => {
      const la = lead.indexOf(a.map), lb = lead.indexOf(b.map);
      if (la !== lb) return (la < 0 ? 99 : la) - (lb < 0 ? 99 : lb);
      return 0;
    });
  }
  const pick = () => {
    if (opts.order === "given") return queue.shift()!;
    const leading = queue.find((o) => lead.includes(o.map));
    if (leading) {
      queue = queue.filter((o) => o !== leading);
      return leading;
    }
    // greedy: the observation that removes the most candidates right now
    let best = queue[0];
    let bestN = -1;
    for (const o of queue) {
      const n = alive(scores).length - alive(apply(o, scores)).length;
      if (n > bestN) {
        best = o;
        bestN = n;
      }
    }
    queue = queue.filter((o) => o !== best);
    return best;
  };

  while (queue.length) {
    const o = pick();
    const m = byId.get(o.map)!;
    const ob = m.observations.find((x) => x.id === o.value)!;
    const before = alive(scores);
    const next = apply(o, scores);
    // A reading that argues against the known answer (cuts its score by more than half, or rules it
    // out) is shown but not applied: either the reading is wrong or the place is a map exception.
    const against = (code: string) => (next[code] ?? 1) < ELIMINATED || (next[code] ?? 1) < (scores[code] ?? 1) * 0.5;
    const truthOut =
      !!opts.truth && base.includes(opts.truth) && (against(opts.truth) || (!!opts.truthSub && subs.has(opts.truthSub) && against(opts.truthSub)));
    const after = truthOut ? before : alive(next);
    const dimmed = truthOut ? [] : after.filter((c) => (scores[c] ?? 1) >= UNLIKELY && (next[c] ?? 1) < UNLIKELY);
    if (!truthOut) scores = next;
    steps.push({
      map: m.id,
      mapTitle: m.short || m.title,
      kind: m.kind,
      value: o.value,
      label: ob.label,
      frames: o.frames,
      evidence: o.evidence,
      confidence: o.confidence,
      before: before.length,
      after: after.length,
      removed: before.filter((c) => !after.includes(c)),
      dimmed,
      contradicts: truthOut,
      scores: { ...scores },
    });
  }
  return { steps, final: scores, remaining: alive(scores) };
}

/** Which group(s) of a map a country sits in (for "Thailand: หยุด" style captions). */
export function groupsOf(map: RefMap, code: string) {
  return map.groups.filter((g) => g.countries.includes(code) || g.countries.some((c) => c.startsWith(code + "-")));
}

/** Groups for drawing one shape: a subdivision without its own entry takes its country's. */
export function shapeGroups(map: RefMap, code: string) {
  return groupsFor(map, code);
}

/** Score to draw for a shape: a subdivision can't be more likely than its country. */
export function shapeScore(scores: Record<string, number>, code: string) {
  if (code.length <= 2) return scores[code] ?? 0;
  const own = scores[code];
  const parent = scores[countryOf(code)];
  if (parent == null) return own ?? 0;
  return Math.min(own ?? parent, parent);
}
