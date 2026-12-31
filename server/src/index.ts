import fs from "node:fs";
import path from "node:path";
import express from "express";
import { ZodError } from "zod";
import { HOST, PORT, IMAGE_DIR, MUSIC_DIR, WEB_DIST, APP_PASSWORD, REFMAP_DIR, SIGN_DIR, PHOTO_DIR } from "./config.js";
import { loadKnowledge } from "./knowledge/index.js";
import { loadMaps } from "./knowledge/maps.js";
import { loadPhotos } from "./knowledge/photos.js";
import { loadTraining } from "./knowledge/training.js";
import { photos } from "./routes/photos.js";
import { training } from "./routes/training.js";
import { syncSeeds } from "./services/seeds.js";
import { resumeQueue } from "./services/analysis.js";
import { cases } from "./routes/cases.js";
import { knowledge } from "./routes/knowledge.js";
import { trainer } from "./routes/trainer.js";
import { settings } from "./routes/settings.js";
import { isAuthed, login, requireAuth } from "./auth.js";

const loaded = loadKnowledge();
const mapCount = loadMaps();
const photoCount = loadPhotos();
loadTraining();
const seeded = syncSeeds();
resumeQueue();

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "30mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/auth", (req, res) => res.json({ required: !!APP_PASSWORD, authed: isAuthed(req) }));
app.post("/api/login", login);

app.use(["/api", "/media", "/music", "/refmaps", "/refsigns", "/refphotos"], requireAuth);
app.use("/media", express.static(IMAGE_DIR, { maxAge: "7d", immutable: true }));
app.use("/music", express.static(MUSIC_DIR, { maxAge: "1d" }));
app.use("/refmaps", express.static(REFMAP_DIR, { maxAge: "7d" }));
app.use("/refsigns", express.static(SIGN_DIR, { maxAge: "7d" }));
app.use("/refphotos", express.static(PHOTO_DIR, { maxAge: "7d" }));
app.post("/api/knowledge/reload", (_req, res) => res.json({ ...loadKnowledge(), maps: loadMaps(), photos: loadPhotos(), training: loadTraining(), seeds: syncSeeds() }));
app.use("/api", cases, knowledge, trainer, settings, photos, training);
app.use("/api", (_req, res) => res.status(404).json({ error: "Unknown API route" }));

// Production: serve the built web app.
if (fs.existsSync(path.join(WEB_DIST, "index.html"))) {
  app.use(express.static(WEB_DIST, { index: false, maxAge: "1h" }));
  app.get(/^\/(?!api|media|music|refmaps|refsigns|refphotos).*/, (_req, res) => res.sendFile(path.join(WEB_DIST, "index.html")));
}

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ZodError) return res.status(400).json({ error: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
  console.error(err);
  res.status(err?.status || 500).json({ error: err?.message || "Server error" });
});

app.listen(PORT, HOST, () => {
  console.log(`GeoTrainer API on http://${HOST}:${PORT}`);
  console.log(`  knowledge: ${loaded.countries} countries, ${loaded.guides} guides, ${mapCount} reference maps, ${photoCount} trainer photos, ${loaded.seeds} starter locations (${seeded.added} new)`);
  if (APP_PASSWORD) console.log("  password protection: on");
});
