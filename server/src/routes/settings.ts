import fs from "node:fs";
import { Router } from "express";
import { z } from "zod";
import sharp from "sharp";
import { getSettings, saveSettings, mask, PROVIDERS, MUSIC_DIR, type Settings } from "../config.js";
import { chat, extractJson } from "../llm/client.js";
import { CATEGORIES } from "../llm/categories.js";

export const settings = Router();

function publicSettings(s: Settings) {
  return {
    llm: { ...s.llm, apiKey: mask(s.llm.apiKey), hasKey: !!s.llm.apiKey },
    google: { mapsApiKey: mask(s.google.mapsApiKey), hasKey: !!s.google.mapsApiKey },
    nominatim: s.nominatim,
    providers: PROVIDERS,
  };
}

/** Everything the browser needs at startup. The Maps JS key has to reach the browser to load Street View. */
settings.get("/config", (_req, res) => {
  const s = getSettings();
  res.json({
    googleMapsKey: s.google.mapsApiKey || null,
    llm: { ready: !!s.llm.apiKey || s.llm.provider === "custom", provider: s.llm.provider, model: s.llm.model },
    categories: CATEGORIES,
  });
});

settings.get("/settings", (_req, res) => res.json(publicSettings(getSettings())));

const Put = z.object({
  llm: z
    .object({
      provider: z.enum(["deepseek", "openrouter", "gemini", "openai", "custom"]).optional(),
      baseUrl: z.string().url().optional(),
      model: z.string().min(1).max(200).optional(),
      apiKey: z.string().max(400).optional(),
      thinking: z.boolean().optional(),
      reasoningEffort: z.enum(["", "low", "medium", "high"]).optional(),
      maxImages: z.number().int().min(1).max(20).optional(),
      imageMaxSide: z.number().int().min(512).max(3000).optional(),
      temperature: z.number().min(0).max(2).optional(),
    })
    .optional(),
  google: z.object({ mapsApiKey: z.string().max(200).optional() }).optional(),
  nominatim: z.object({ enabled: z.boolean() }).optional(),
});

settings.put("/settings", (req, res) => {
  const b = Put.parse(req.body);
  const s = structuredClone(getSettings());
  if (b.llm) {
    const { apiKey, ...rest } = b.llm;
    Object.assign(s.llm, rest);
    // A masked value coming back means "unchanged".
    if (apiKey !== undefined && !apiKey.includes("…") && !apiKey.includes("•")) s.llm.apiKey = apiKey.trim();
  }
  if (b.google?.mapsApiKey !== undefined && !b.google.mapsApiKey.includes("…") && !b.google.mapsApiKey.includes("•"))
    s.google.mapsApiKey = b.google.mapsApiKey.trim();
  if (b.nominatim) s.nominatim = b.nominatim;
  saveSettings(s);
  res.json(publicSettings(s));
});

/** Sends a tiny generated image and asks for JSON back: proves the key, the model, vision and JSON mode in one call. */
settings.post("/settings/test-llm", async (_req, res) => {
  try {
    const png = await sharp({ create: { width: 96, height: 96, channels: 3, background: { r: 230, g: 20, b: 120 } } }).png().toBuffer();
    const t0 = Date.now();
    const r = await chat(
      [
        { role: "system", content: "Reply with a JSON object only." },
        {
          role: "user",
          content: [
            { type: "text", text: 'What single colour fills this image? Reply as JSON: {"colour": "<name>"}' },
            { type: "image_url", image_url: { url: `data:image/png;base64,${png.toString("base64")}` } },
          ],
        },
      ],
      { json: true, maxTokens: 2000, timeoutMs: 90_000 },
    );
    const j = extractJson(r.content);
    res.json({ ok: true, model: r.model, answer: j, ms: Date.now() - t0 });
  } catch (e: any) {
    res.status(400).json({ ok: false, error: e?.message || String(e) });
  }
});

settings.post("/settings/test-google", async (_req, res) => {
  const key = getSettings().google.mapsApiKey;
  if (!key) return res.status(400).json({ ok: false, error: "No Google Maps API key set." });
  try {
    // Eiffel Tower: guaranteed coverage. Metadata calls are free.
    const j: any = await (await fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?location=48.8584,2.2945&radius=200&key=${key}`)).json();
    if (j.status === "OK") return res.json({ ok: true, panoId: j.pano_id, date: j.date });
    res.status(400).json({ ok: false, error: `${j.status}${j.error_message ? ": " + j.error_message : ""}` });
  } catch (e: any) {
    res.status(400).json({ ok: false, error: e?.message || String(e) });
  }
});

settings.get("/music", (_req, res) => {
  const files = fs.existsSync(MUSIC_DIR) ? fs.readdirSync(MUSIC_DIR).filter((f) => /\.(mp3|ogg|m4a|wav|flac|opus)$/i.test(f)).sort() : [];
  res.json({ tracks: files.map((f) => ({ name: f.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "), url: `/music/${encodeURIComponent(f)}` })) });
});
