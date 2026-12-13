export type CategoryId =
  | "sun" | "driving" | "script" | "signs" | "road_lines" | "bollards" | "plates" | "poles" | "car"
  | "vegetation" | "terrain" | "architecture" | "infrastructure" | "vehicles" | "people" | "landmarks" | "climate" | "other";

export interface Category { id: CategoryId; label: string; hint: string }

export interface Box { x: number; y: number; w: number; h: number }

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
}

export interface FrameAnalysis { index: number; title: string; description: string; clues: Clue[] }

export interface DeductionStep {
  step: number;
  title: string;
  images: number[];
  clues: string[];
  reasoning: string;
  candidates: string[];
  confidence: number;
}

export interface Analysis {
  headline: string;
  summary: string;
  country: { name: string; code: string };
  region: string | null;
  difficulty: number;
  images: FrameAnalysis[];
  deduction: DeductionStep[];
  lookFor: { category: CategoryId; tip: string }[];
  confusions: { country: string; code: string; howToTell: string }[];
  takeaways: string[];
  tags: string[];
  frameIds?: string[];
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

export interface Teaching { headline: string; notes: string[]; lookFor: string[]; difficulty: number }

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

export interface KClue { category: CategoryId; text: string; strength: "strong" | "medium" | "weak" }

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
  regions: { name: string; text: string }[];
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
  providers: ProviderPreset[];
}

export interface AppConfig {
  googleMapsKey: string | null;
  llm: { ready: boolean; provider: string; model: string };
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
