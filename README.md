# GeoTrainer

A directed GeoGuessr practice tool. Drop into a place, walk around in Street View, snap up to 20
frames, and a vision model points out **every** clue in them (sun, driving side, script, plates,
bollards, poles, the Google car, soil, vegetation…) and writes the deduction story a strong player
would follow, from "southern hemisphere" down to the one bollard that only exists in one country.
Then train on those places GeoGuessr-style and get the story as your debrief.

![Base camp](docs/screenshots/home.png)

## What's in it

- **Capture**: paste coordinates or a Google Maps link (or click the map), walk around in live Street View and snap frames (`S`/`Space`), or upload/paste screenshots if you have no Google key.
- **AI case files**: per-frame clue lists with boxes drawn on the image, a step-by-step deduction story with the candidate list shrinking, "look for next time" tips, and the countries it could be confused with.
- **Train**: GeoGuessr-style rounds on live Street View (move / no-move / NMPZ) or on your captured frames. Pin, score out of 5,000, debrief cards for that exact spot. Weak-spot mode favours countries you miss.
- **Clue drills**: quick multiple choice from the knowledge base or from AI clues cropped out of your frames.
- **Clue atlas**: 119 countries with signature clues, all clues by category, regions and look-alikes. **Clue bank**: every AI-found clue, searchable. **Guides**: 12 short reads (the round checklist, the sun, driving side, scripts, road lines, bollards, plates, poles, car metas, landscape…).
- **70 starter locations** (Kyrgyzstan's car, Ghana's tape, Kenya's snorkel, Stobie poles…) that you can turn into analysed case files with one click once a Google key is set.
- Synthwave music and sound effects generated live in the browser (no licensing), plus your own tracks from `data/music/`.

## Quick start

Requires Node 20+ (22 recommended).

```bash
npm install
cp .env.example .env      # optional: keys can also be entered in the app
npm run dev               # API on :8787, web on http://127.0.0.1:5173
```

Open http://127.0.0.1:5173, go to **Settings**, add the keys below, and press the test buttons.

## Keys you need

### 1. A vision-capable AI model (required for analysis)

| Provider | Default model | Notes |
|---|---|---|
| **DeepSeek** (default) | `deepseek-flash` | Cheapest. As of December 2026 `deepseek-flash` is DeepSeek's vision model; `deepseek-v4-pro` is text-only and will not work. Key: https://platform.deepseek.com/api_keys |
| Google Gemini | `gemini-3-flash-preview` | Recommended upgrade: Gemini models top current image-geolocation benchmarks, and Flash is still cheap. Key: https://aistudio.google.com/apikey |
| OpenRouter | `google/gemini-3-flash-preview` | One key for many models (Gemini, Claude, GPT…). Try a stronger model for hard rounds. |
| OpenAI | `gpt-5-mini` | Works out of the box. |
| Custom | anything | Any OpenAI-compatible server with image input (Ollama, vLLM, LM Studio). |

Cost: a 20-frame analysis is roughly 25k input tokens plus a few thousand output tokens. On
DeepSeek Flash that is about one to two US cents. Thinking mode improves the deduction story but
takes longer.

The model is told the true location, so it **explains** rather than guesses. It can still misread
small text; the knowledge base in `knowledge/` is fed in alongside to keep it grounded.

### 2. Google Maps key (optional, for live Street View)

In Google Cloud: create a project, enable billing, then enable **Maps JavaScript API** and
**Street View Static API**. Create an API key and restrict it:

- *Application restriction*: HTTP referrers, e.g. `http://127.0.0.1:5173/*`, `http://localhost:5173/*` and later your hosted domain.
- *API restriction*: the two APIs above.

Note that the Static API is also called from the server (snapshots, starter cases). If you restrict
by referrer, the server-side calls send no referrer: either create a second, IP-restricted key for
the server or leave the key API-restricted only. Google gives a monthly free allowance per API;
set a budget alert anyway.

Without a Google key everything except live Street View still works: upload or paste screenshots
into a case file, and train on captured frames.

## Using it

1. **Base camp → Build starter library** grabs four Street View frames plus one looking down at the car for each starter location and analyses them.
2. **Capture** your own: after a GeoGuessr round, paste the location link, snap the frames that matter, add a note on what fooled you, analyse.
3. **Train** a few rounds, read the debrief, then **Clue drills** for five minutes. The guide "Building a study habit" has a routine.

Keyboard: `S`/`Space` snap in Capture; `Space`/`Enter` guess in Train; `←`/`→` move through story cards and frames; `1`-`4` answer drills.

## Production and hosting

```bash
npm run build      # builds web/dist
npm start          # serves API + built app on http://127.0.0.1:8787
```

Or with Docker: `docker build -t geotrainer . && docker run -p 8787:8787 -v $PWD/data:/app/data --env-file .env geotrainer`.

### Behind a Cloudflare tunnel (VPS)

1. Set `APP_PASSWORD` in `.env`. Every API, media and music route then needs a login cookie.
2. Keep `HOST=127.0.0.1`; `cloudflared` connects locally.
3. Quick test: `cloudflared tunnel --url http://127.0.0.1:8787`. For a fixed hostname create a named tunnel (`cloudflared tunnel create geotrainer`, route DNS, `ingress: - hostname: geo.example.com service: http://127.0.0.1:8787`).
4. Add the hostname to the Google key's referrer list.
5. Optional: put Cloudflare Access in front for a second layer.
6. If many people will use it, point `VITE_TILE_URL` at a tile provider you have an account with (OpenStreetMap's own tile servers are for light use).

## Project layout

```
server/            Express 5 + SQLite API (tsx, no build step)
  src/llm/         provider client, system prompt, clue categories
  src/services/    analysis queue, image handling, starter-case sync
  src/routes/      cases, knowledge, trainer/drills/stats, settings
  assets/          Natural Earth country boundaries (offline country lookup)
web/               React 19 + Vite + Tailwind v4 + motion + Leaflet
knowledge/         country notes, guides, starter locations (Markdown/JSON, edit freely)
research/          notes distilled from GeoGuessr tip videos (raw transcripts are git-ignored)
scripts/           Natural Earth prep, YouTube caption/transcription helpers, seed source
docs/              INSPIRATION.md: related open-source projects
data/              SQLite DB, images, settings, music (git-ignored)
```

`knowledge/README.md` explains the country file format. Edit, then `POST /api/knowledge/reload`
(or restart). `npm run seed:check -w server` verifies the starter locations.

## Data and credits

- Country boundaries: [Natural Earth](https://www.naturalearthdata.com/) (public domain).
- Map tiles: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- Region names: OpenStreetMap Nominatim (cached, max one request per second; can be turned off in Settings).
- Clue knowledge: written for this project from common community knowledge and public GeoGuessr tip videos (see `research/youtube-notes.md` for the video IDs).
- Music: generated procedurally in the browser.
