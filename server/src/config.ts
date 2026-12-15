import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "../..");
dotenv.config({ path: path.join(ROOT, ".env") });

export const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || "data");
export const IMAGE_DIR = path.join(DATA_DIR, "images");
export const MUSIC_DIR = path.join(DATA_DIR, "music");
/** Slide images from zi8gzag's map deck (scripts/fetch_maps.py). */
export const REFMAP_DIR = path.join(DATA_DIR, "maps");
/** Reference sign pictures (scripts/fetch_signs.py, Wikimedia Commons). */
export const SIGN_DIR = path.join(ROOT, "knowledge", "signs");
/** Photo-trainer frames, downloaded from Street View with your own key (never committed). */
export const PHOTO_DIR = path.join(DATA_DIR, "photos");
export const KNOWLEDGE_DIR = path.join(ROOT, "knowledge");
export const ASSET_DIR = path.join(ROOT, "server", "assets");
export const WEB_DIST = path.join(ROOT, "web", "dist");
export const PORT = Number(process.env.PORT || 8787);
export const HOST = process.env.HOST || "127.0.0.1";
/** Optional shared password for when the app is exposed beyond localhost. */
export const APP_PASSWORD = process.env.APP_PASSWORD || "";

for (const dir of [DATA_DIR, IMAGE_DIR, MUSIC_DIR, REFMAP_DIR, PHOTO_DIR]) fs.mkdirSync(dir, { recursive: true });

export type ProviderId = "deepseek" | "openrouter" | "gemini" | "openai" | "custom";

export interface ProviderPreset {
  id: ProviderId;
  label: string;
  baseUrl: string;
  defaultModel: string;
  keyUrl: string;
  notes: string;
}

export const PROVIDERS: ProviderPreset[] = [
  {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-flash",
    keyUrl: "https://platform.deepseek.com/api_keys",
    notes:
      "deepseek-flash (V4.1 Flash) is the DeepSeek model that accepts images. deepseek-v4-pro is text-only and cannot be used here.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "google/gemini-3-flash-preview",
    keyUrl: "https://openrouter.ai/keys",
    notes: "One key for hundreds of vision models (Gemini, GPT, Claude, Qwen-VL...). Any model with image input works.",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-3-flash-preview",
    keyUrl: "https://aistudio.google.com/apikey",
    notes: "Gemini models are consistently near the top of geolocation benchmarks. Uses Google's OpenAI-compatible endpoint.",
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-5-mini",
    keyUrl: "https://platform.openai.com/api-keys",
    notes: "Any OpenAI vision model.",
  },
  {
    id: "custom",
    label: "Custom (OpenAI-compatible)",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "qwen3-vl",
    keyUrl: "",
    notes: "Any server that speaks the OpenAI chat-completions format with image_url parts (Ollama, vLLM, LM Studio...).",
  },
];

export interface Settings {
  llm: {
    provider: ProviderId;
    baseUrl: string;
    model: string;
    apiKey: string;
    /** DeepSeek: thinking on/off. Other providers: sent as reasoning_effort when set. */
    thinking: boolean;
    reasoningEffort: "" | "low" | "medium" | "high";
    maxImages: number;
    imageMaxSide: number;
    temperature: number;
  };
  google: {
    mapsApiKey: string;
  };
  nominatim: {
    enabled: boolean;
  };
  prefs: {
    /** Hide coverage-dependent "meta" clues (Google car, camera, blur, capture date) everywhere. */
    hideMeta: boolean;
    /** Run the extra zoom pass on detected objects (slightly more cost, better detail). */
    zoomPass: boolean;
  };
}

const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

function defaults(): Settings {
  const p = PROVIDERS[0];
  return {
    llm: {
      provider: p.id,
      baseUrl: p.baseUrl,
      model: p.defaultModel,
      apiKey: "",
      thinking: true,
      reasoningEffort: "",
      maxImages: 20,
      imageMaxSide: 1600,
      temperature: 0.4,
    },
    google: { mapsApiKey: "" },
    nominatim: { enabled: true },
    prefs: { hideMeta: false, zoomPass: true },
  };
}

let cache: Settings | null = null;

/** Settings live in data/settings.json; environment variables fill in keys that the file leaves blank. */
export function getSettings(): Settings {
  if (cache) return cache;
  const base = defaults();
  let stored: Partial<Settings> = {};
  try {
    stored = JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8"));
  } catch {
    /* first run */
  }
  const s: Settings = {
    llm: { ...base.llm, ...(stored.llm || {}) },
    google: { ...base.google, ...(stored.google || {}) },
    nominatim: { ...base.nominatim, ...(stored.nominatim || {}) },
    prefs: { ...base.prefs, ...(stored.prefs || {}) },
  };
  if (!stored.llm?.provider && process.env.LLM_PROVIDER) {
    const preset = PROVIDERS.find((p) => p.id === process.env.LLM_PROVIDER);
    if (preset) {
      s.llm.provider = preset.id;
      s.llm.baseUrl = preset.baseUrl;
      s.llm.model = preset.defaultModel;
    }
  }
  if (process.env.LLM_BASE_URL && !stored.llm?.baseUrl) s.llm.baseUrl = process.env.LLM_BASE_URL;
  if (process.env.LLM_MODEL && !stored.llm?.model) s.llm.model = process.env.LLM_MODEL;
  if (!s.llm.apiKey) s.llm.apiKey = process.env.LLM_API_KEY || process.env.DEEPSEEK_API_KEY || "";
  if (!s.google.mapsApiKey) s.google.mapsApiKey = process.env.GOOGLE_MAPS_API_KEY || "";
  cache = s;
  return s;
}

export function saveSettings(next: Settings) {
  cache = next;
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2), { mode: 0o600 });
}

export function mask(key: string) {
  if (!key) return "";
  if (key.length <= 8) return "•".repeat(key.length);
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}
