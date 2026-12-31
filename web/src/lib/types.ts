import type { MapObservation, RefMap } from "../../../shared/reasoning";
export type { MapObservation, RefMap, RefGroup, RefObservation, ReasonStep } from "../../../shared/reasoning";

export type CategoryId =
  | "sun" | "driving" | "script" | "signs" | "road_lines" | "bollards" | "plates" | "poles" | "car"
  | "vegetation" | "terrain" | "architecture" | "infrastructure" | "vehicles" | "people" | "landmarks" | "climate" | "other";

export interface Category { id: CategoryId; label: string; hint: string }

export interface Box { x: number; y: number; w: number; h: number }

/** "world": physically there. "meta": depends on how Google captured it (car, camera, blur, date). */
export type ClueKind = "world" | "meta";

export interface Clue {
  id: string;
  category: CategoryId;
  label: string;
  observation: string;
  where: string;
  box: Box | null;
  implication: string;
  pointsTo: string[];
  rulesOut: string[];
  strength: "decisive" | "strong" | "medium" | "weak";
  confidence: number;
  kind?: ClueKind;
  zoom?: { map: string; value: string | null; detail: string };
}

export interface FrameAnalysis { index: number; title: string; description: string; clues: Clue[] }

export interface DeductionStep {
  step: number;
  title: string;
  images: number[];
  clues: string[];
  maps?: string[];
  reasoning: string;
  candidates: string[];
  confidence: number;
}

export interface MetaShortcut { title: string; images: number[]; clues: string[]; reasoning: string }

export interface Analysis {
  headline: string;
  summary: string;
  country: { name: string; code: string };
  region: string | null;
  difficulty: number;
  images: FrameAnalysis[];
  deduction: DeductionStep[];
  metaShortcuts?: MetaShortcut[];
  lookFor: { category: CategoryId; tip: string; kind?: ClueKind }[];
  confusions: { country: string; code: string; howToTell: string }[];
  takeaways: string[];
  tags: string[];
  frameIds?: string[];
  version?: number;
  observations?: MapObservation[];
  zooms?: { map: string; frame: number; box: Box; value: string | null; confidence: number; detail: string }[];
  passes?: { name: string; model: string; ms: number; usage: any }[];
  cost?: number;
}

export interface ImageItem {
  id: string;
  caseId: string;
  index: number;
  url: string;
  width: number | null;
  height: number | null;
  source: "streetview" | "screen" | "upload" | string;
  panoId: string | null;
  heading: number | null;
  pitch: number | null;
  fov: number | null;
  note: string;
}

/** The moment in a YouTube video where a tip is explained. */
export interface TipSource { video: string; t: number; title: string; channel: string }
export interface TeachingTip { country: string; countryName: string; text: string; category: CategoryId; kind: ClueKind; source?: TipSource }
export interface Teaching {
  headline: string;
  notes: string[];
  lookFor: string[];
  difficulty: number;
  shots?: { heading: number; pitch: number; fov: number; note?: string }[];
  /** Knowledge-base clues this starter location was chosen to show. */
  tips?: TeachingTip[];
}

export interface CaseItem {
  id: string;
  title: string;
  lat: number;
  lng: number;
  countryCode: string | null;
  countryName: string | null;
  region: string | null;
  address: Record<string, string> | null;
  notes: string;
  source: "user" | "seed" | string;
  seedId: string | null;
  tags: string[];
  teaching: Teaching | null;
  panoId: string | null;
  heading: number | null;
  analysisStatus: "none" | "queued" | "running" | "done" | "error";
  analysisError: string | null;
  analysisStage?: string | null;
  cost?: number | null;
  analysisModel: string | null;
  analyzedAt: string | null;
  analysis?: Analysis | null;
  headline: string | null;
  clueCount: number;
  images?: ImageItem[];
  thumb?: string | null;
  imageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface KClue {
  category: CategoryId;
  text: string;
  strength: "strong" | "medium" | "weak";
  kind?: ClueKind;
  /** Starter locations picked to show this clue on Street View. */
  examples?: { caseId: string; title: string }[];
  source?: TipSource;
}

export interface CountrySummary {
  code: string;
  name: string;
  flag: string;
  continent: string;
  driving: string;
  scripts: string[];
  summary: string;
  signature: KClue[];
  clueCount: number;
  caseCount: number;
}

export interface CountryDetail {
  code: string;
  name: string;
  flag: string;
  continent: string;
  driving: string;
  scripts: string[];
  languages: string[];
  hemisphere: string;
  coverage: string;
  summary: string;
  signature: KClue[];
  clues: KClue[];
  regions: { name: string; text: string; kind?: ClueKind; examples?: KClue["examples"]; source?: TipSource }[];
  confusions: { code: string; text: string; name: string; flag: string }[];
  cases: { id: string; title: string; region: string | null; analysisStatus: string; thumb: string | null }[];
}

export interface GuideMeta { slug: string; title: string; summary: string; order: number; icon: string }
export interface Guide extends GuideMeta { body: string }

export interface ProviderPreset { id: string; label: string; baseUrl: string; defaultModel: string; keyUrl: string; notes: string }

export interface SettingsDto {
  llm: {
    provider: string;
    baseUrl: string;
    model: string;
    apiKey: string;
    hasKey: boolean;
    thinking: boolean;
    reasoningEffort: "" | "low" | "medium" | "high";
    maxImages: number;
    imageMaxSide: number;
    temperature: number;
  };
  google: { mapsApiKey: string; hasKey: boolean };
  nominatim: { enabled: boolean };
  prefs: Prefs;
  providers: ProviderPreset[];
  pricing: string | null;
}

export interface Prefs { hideMeta: boolean; zoomPass: boolean }

export interface AppConfig {
  googleMapsKey: string | null;
  llm: { ready: boolean; provider: string; model: string };
  prefs: Prefs;
  categories: Category[];
}

export interface RoundSpec {
  roundNo: number;
  caseId: string;
  lat: number;
  lng: number;
  panoId: string | null;
  heading: number | null;
  images: { id: string; url: string; heading: number | null }[];
}

export interface GuessResult {
  distanceKm: number | null;
  score: number;
  guessCountry: string | null;
  guessCountryName: string | null;
  answer: { lat: number; lng: number; countryCode: string | null; countryName: string | null; region: string | null; flag: string };
  countryCorrect: boolean;
}

export interface RefMapDto extends RefMap {
  image: { full: string; thumb: string } | null;
}

export interface SignRef { file: string; title: string; license: string; artist: string; source: string }

export interface MapsDto {
  base: string[];
  maps: RefMapDto[];
  slidesInstalled: boolean;
  /** map id → country/subdivision code → reference sign pictures */
  signs: Record<string, Record<string, SignRef[]>>;
}

export interface UsageDto {
  since: string | null;
  month: string;
  llm: {
    all: { cost: number; input: number; cached: number; output: number; calls: number };
    month: { cost: number; input: number; cached: number; output: number; calls: number };
    byModel: { model: string; calls: number; input: number; cached: number; output: number; cost: number }[];
  };
  google: { kind: string; label: string; per1000: number; freePerMonth: number | null; monthUnits: number; allUnits: number; monthListCost: number; monthBilledEstimate: number }[];
  googleMonthBilledEstimate: number;
  byPurpose: { kind: string; purpose: string; calls: number; cost: number; units: number }[];
  days: { day: string; llm: number; google_list: number; static_images: number; panoramas: number }[];
  notes: string[];
}

export type PhotoSet = "poles" | "power" | "stop" | "script" | "vegetation" | "detail";
export interface PhotoItem {
  id: string;
  set: PhotoSet;
  country: string;
  countryName: string;
  flag: string;
  continent: string;
  region?: string;
  sub?: string;
  /** Street View position; missing for video frames. */
  lat?: number;
  lng?: number;
  heading?: number;
  pitch?: number;
  fov?: number;
  video?: { id: string; t: number };
  /** Piece of the clue text this picture shows. */
  clue?: string;
  also?: string[];
  date?: string | null;
  note?: string;
  script?: string;
  /** Script name or stop-sign group. */
  label?: string;
  /** Power-line group of the country. */
  power?: string;
  url: string | null;
  clues: string[];
}
export interface PhotoLibrary {
  sets: { id: PhotoSet; label: string; blurb: string; count: number; available: number }[];
  photos: PhotoItem[];
  missing: number;
}
export interface PhotoQuestion {
  kind: "photo";
  id: string;
  set: PhotoSet;
  qtype: "pole-country" | "power-fact" | "power-country" | "stop-region" | "stop-country" | "script-name" | "script-where" | "plant-country" | "detail-country";
  image: string | null;
  revealImage?: string | null;
  place: string;
  country: { code: string; name: string; flag: string };
  note: string | null;
  pano: { lat: number; lng: number; heading: number; pitch: number } | null;
  video?: { id: string; t: number } | null;
  prompt: string;
  options: { code: string; name: string; flag?: string; detail?: string }[];
  answer: string;
  explain: string[];
}

// ---- trainings that follow a video --------------------------------------------------------------------
export interface TrainingPic {
  id: string;
  t: number;
  box: [number, number, number, number];
  caption: string;
  quiz?: boolean;
  country?: string;
  /** Countries where it looks the same: also right. */
  also?: string[];
  /** Too close to call from this picture: never offered as a wrong answer. */
  avoid?: string[];
  /** The memory trick is about another type than the one in this picture. */
  noTrick?: boolean;
  /** Part of the country this picture gives away, and the wrong answers to offer next to it. */
  region?: string;
  regions?: string[];
  place?: { pano: string; lat: number; lng: number; heading: number; pitch: number };
  url: string | null;
}
export interface TrainingStep {
  id: string;
  title: string;
  countries: string[];
  /** On the first stop of a part of the video, such as "Africa". */
  chapter?: string;
  kind?: "note";
  t: [number, number];
  parts?: [number, number][];
  tell: string;
  points: string[];
  trick?: string;
  rule?: string;
  /** step: the card it is about, when the country has more than one. */
  lookalikes?: { code: string; how: string; step?: string }[];
  extra?: string[];
  pics: TrainingPic[];
}
export interface TrainingJob {
  stage: "idle" | "video" | "pictures";
  progress: number;
  total: number;
  error: string | null;
  missing: number;
}
/** One line per training for the list of all of them. */
export interface TrainingSummary {
  id: string;
  /** Ids of the cards, in order. */
  steps: string[];
  quiz: number;
  seconds: number;
  /** Pictures that aren't on this computer yet. */
  missing: number;
}
export interface TrainingDto {
  id: string;
  title: string;
  video: { id: string; title: string; channel: string; channelUrl: string; seconds: number; more?: { label: string; url: string }[] };
  steps: TrainingStep[];
  job: TrainingJob;
}
