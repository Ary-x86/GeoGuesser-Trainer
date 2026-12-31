# GeoTrainer

**GeoGuessr training that teaches you to see the clues.** Every country leaves traces: the side
cars drive on, the shape of its bollards, the holes in its poles, the colour of its road lines.
GeoTrainer teaches them on purpose, shows how each one rules countries out on a map, and drills
you until you spot them in seconds. Bring your own AI key and it will also take apart any
Street View spot you capture and explain it the way a strong player would.

![GeoTrainer home](docs/screenshots/home.webp)

> GeoTrainer is a fan-made study tool. It is not affiliated with GeoGuessr AB or Google.

## What's in it

**Learn**

- **Reference maps.** The 20 maps from [zi8gzag's "Most Useful Maps 2026"](https://www.youtube.com/watch?v=44hfvarkGsk), turned into data: driving side, road-line colours, stop-sign words, pole materials, Gen 4 car type, chevrons, pedestrian signs, plate lengths and more. Each map has notes from the video and the original slide; the sign maps add reference drawings of the actual signs.
- **Narrow it down.** Answer what you can see ("Cyrillic", "sun to the north", "yellow edge lines") and watch the world map fade country by country until a few remain.
- **Country atlas.** 121 countries with signature clues, about 1,500 clues and regional tells, and look-alikes, gathered from about 150 videos by zi8gzag, Rainbolt, GeoRaptor, GeoDucky, GeoPeter and others. About 95% of the tips have a link that opens a video at the second where they are explained.
- **Tip examples.** Easy tips such as "no power poles: the Netherlands buries its lines", "holes all the way down the pole: Hungary" or "ARRÊT: Québec" come with a real Street View spot picked to show exactly that.
- **Meta or real world?** Every tip is tagged. Tips that depend on Google's camera or car (blur, antennas, camera generations) are marked *meta*, and one setting hides them everywhere if you only want clues that exist in the real world.
- **Guides.** Twelve short reads: the round checklist, the sun, driving side, scripts, road lines, bollards, plates, poles, car and camera metas, landscapes, and a study routine.

**Play**

- **Train.** GeoGuessr-style rounds on live Street View (move, no-move, NMPZ) or on frames you captured. Score out of 5,000, then a debrief for that exact spot. Weak-spot mode serves the countries you miss.
- **Clue drills.** Quick multiple choice from the knowledge base or from clues cropped out of your own frames.
- **Photo trainer.** Real Street View pictures of utility poles from over 90 countries, stop signs from ALTO and PARE to ARRÊT, قف and 止まれ, 16 writing systems from Thai to Georgian, and roads where the power lines are buried. The country atlas and the pole, power-line, stop-sign and script maps show them too. Two more sets cover plants and landscape (sagebrush, Joshua trees, wax palms, larches, araucaria…) and road details (bollards, signs, road surfaces). Most are cropped from the moment in a video where a strong player explains them, with a link to hear it. Study them as a gallery, or drill one category or all of them mixed: "whose poles are these?", "which script is this?", "where is this script written?", "in Denmark, are power lines overhead or buried?".
- **Bollard basic training.** One walk past 32 countries' bollards, built from [zi8gzag's bollard video](https://www.youtube.com/watch?v=zvx2qZdGU-M), which is embedded on the page: watch it first. Go through the countries in the order of the video, each with pictures, what to look for and a memory trick, then take the "where is this bollard from?" quiz with four choices or on the map.
- **Utility pole basic training.** The same walk for the poles of 44 countries outside Europe, plus a card for each Australian state with its own pole, built from [zi8gzag's pole video](https://www.youtube.com/watch?v=zGnTEFPtmA4). Nearly every picture links to the exact spot in Street View, and the quiz also asks for the region when the pole gives it away.
- **Four more basic trainings**, built the same way, each around one video that you watch first:
  - **European poles**: 28 countries, from [zi8gzag's guide to European poles](https://www.youtube.com/watch?v=LxWFy5o3dDg).
  - **Pedestrian crossing signs**: 45 countries in and around Europe, from [Harrier's guide](https://www.youtube.com/watch?v=DKHCRoHYfpo), with sign drawings collected by [GeoHints](https://geohints.com/).
  - **Road lines**: 36 countries, from [Lennli's tutorial](https://www.youtube.com/watch?v=hbD3NMB19cA). The video is in German, the cards are in English.
  - **License plates**: 84 countries, from [zi8gzag's complete guide](https://www.youtube.com/watch?v=lHpLDVH6lP4).

**Build**

- **Capture and case files.** Paste a Google Maps link after a game, walk around, snap up to 20 frames. A vision model lists every clue with boxes on the image, writes the deduction story from "southern hemisphere" down to the one bollard that settles it, and replays it as an elimination map.
- **Multi-pass analysis.** An optional extra pass zooms into signs and plates, and frames are cross-checked against each other. Each case file shows what its analysis cost.
- **Spending tracker.** Every Google and AI call is counted, with free allowances and money spent per task and per day.

**Also:** a Getting started page for first-time players, keyboard shortcuts throughout, and a
synthwave soundtrack by Karl Casey @ White Bat Audio (downloaded on your machine, see below).

| Reference maps | Map detail | Country atlas |
|---|---|---|
| ![Narrow it down](docs/screenshots/maps.webp) | ![Stop-sign map](docs/screenshots/map-detail.webp) | ![Hungary in the atlas](docs/screenshots/country.webp) |

## Quick start

Requires Node 20+ (22 recommended), and Python 3 for the optional asset scripts.

```bash
npm install
cp .env.example .env      # optional: keys can also be entered in the app
npm run assets            # optional: download the map slides and the soundtrack (see below)
npm run dev               # API on :8787, web on http://127.0.0.1:5173
```

Open http://127.0.0.1:5173. **Getting started** walks you through the first session; **Settings**
is where the keys go.

Everything under Learn works without any key. Live Street View needs a Google key; case-file
analysis needs an AI key.

### Optional assets

Some material may not be redistributed, so it is downloaded on your machine instead of living in
the repo:

| Command | What it fetches | Needs |
|---|---|---|
| `npm run assets:maps` | zi8gzag's slides as images for the "original slide" view (`data/maps/`) | `pdftoppm` (poppler), Pillow |
| `npm run assets:bollards` | Pictures for the bollard training, cut out of the video (`data/photos/bollards/`, 2 MB kept). The button on the page does the same | `yt-dlp`, `ffmpeg` |
| `npm run assets:poles` | The same for the pole training (`data/photos/poles/`, 5 MB kept). Also `assets:poles-europe`, `assets:crossings`, `assets:lines` (1 to 3 MB kept each) and `assets:plates` (2 MB kept, but the video is a 1.4 GB download). If YouTube refuses the download, get the video yourself and add its path: `npm run assets:poles -- path/to/video.mp4` | `yt-dlp`, `ffmpeg` |
| `npm run assets:music` | "Neon Skylines" by Karl Casey @ White Bat Audio (`data/music/`) | `yt-dlp`, `ffmpeg` |

`npm run assets` fetches the maps and the music. Without them the maps still work (they are drawn from data) and the
music falls back to a small synthwave generator built into the app.

The photo trainer's pictures are Street View images, so they are not in the repo either:
`knowledge/photos.json` only records where each one was taken. Open **Photo trainer** and press
**Download photos** once you have a Google key. It fetches each picture at 640×400 and stores it
as a small WebP (about 40 KB each, under 20 MB for all 429) in `data/photos/`, well inside the free
allowance.

Most plant and road-detail pictures are single cropped video frames instead. The repo stores the
video, the second and the crop; fetching them needs `yt-dlp` and `ffmpeg` but no Google key. YouTube
may pause a connection that asks for many videos in a row; run the download again later and it
continues with the missing ones.

To add your own, `server/src/scripts/scoutPhotos.ts` finds poles, stop signs and shop signs in
OpenStreetMap, frames them from the nearest panorama and writes contact sheets to review; its
`accept` mode adds the ones you keep to `knowledge/photos.json`.

## Keys

### 1. A vision-capable AI model (for case-file analysis)

| Provider | Default model | Notes |
|---|---|---|
| **DeepSeek** (default) | `deepseek-flash` | Cheapest. As of December 2026 `deepseek-flash` is DeepSeek's vision model; `deepseek-v4-pro` is text-only and will not work. Key: https://platform.deepseek.com/api_keys |
| Google Gemini | `gemini-3-flash-preview` | Recommended upgrade: Gemini models top current image-geolocation benchmarks, and Flash is still cheap. Key: https://aistudio.google.com/apikey |
| OpenRouter | `google/gemini-3-flash-preview` | One key for many models (Gemini, Claude, GPT…). Try a stronger model for hard rounds. |
| OpenAI | `gpt-5-mini` | Works out of the box. |
| Custom | anything | Any OpenAI-compatible server with image input (Ollama, vLLM, LM Studio). |

The model is told the true location, so it **explains** rather than guesses. It can still misread
small text; the knowledge base is fed in alongside to keep it grounded.

### 2. Google Maps key (for live Street View)

In Google Cloud, create a project, enable billing, and enable exactly two APIs:

- **Maps JavaScript API** (live Street View in Train and Capture)
- **Street View Static API** (frames saved into case files and starter locations)

Then restrict the key. Even if you enabled more APIs while experimenting, an unrestricted key is
the expensive mistake:

- *API restrictions*: only the two APIs above.
- *Application restrictions*: HTTP referrers such as `http://127.0.0.1:5173/*`, `http://localhost:5173/*` and later your own domain. The server also calls the Static API and sends no referrer, so either use a second, IP-restricted key for the server or keep the key API-restricted only.
- Set a **budget alert** in Cloud Billing.

Without a Google key you can still upload or paste screenshots into a case file and train on them.

## What it costs

Prices as checked on 15 December 2026. **Settings → Spending** in the app shows your own numbers.

| Service | Free each month | Then |
|---|---|---|
| Street View Static API (saved frames) | 10,000 images | $7 per 1,000 |
| Dynamic Street View (live panoramas) | 5,000 loads | $14 per 1,000 |
| Street View metadata lookups | unlimited | free |
| DeepSeek `deepseek-flash` | none | $0.15 / $0.60 per million input / output tokens off-peak, double at peak (01–04 and 06–10 UTC on weekdays) |

In practice a case-file analysis costs about **1 to 3 US cents** on DeepSeek (the low end off-peak), and casual practice
stays well inside Google's free allowance.

## Hosting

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

### A public website?

Right now GeoTrainer is a bring-your-own-keys app you run yourself. If enough people find it
useful, a hosted version may follow. That needs its own tile server and a fair way to cover
Street View and AI costs, so it depends on interest: stars and issues help decide.

## Project layout

```
server/            Express 5 + SQLite API (tsx, no build step)
  src/llm/         provider client, prompts, clue categories
  src/services/    analysis queue, images, usage tracking, starter-case sync
  src/routes/      cases, knowledge and maps, trainer/drills/stats, settings
shared/            elimination engine used by both server and web
web/               React 19 + Vite + Tailwind v4 + motion + Leaflet
  public/geo/      world map paths (Equal Earth projection, Natural Earth data)
knowledge/
  countries/       country notes in Markdown (format in knowledge/README.md)
  guides/          the twelve guides
  maps/            reference maps as JSON (built by scripts/maps/build_maps.py)
  photos.json      where each photo-trainer picture was taken (the pictures download to data/)
  signs/           reference sign drawings from Wikimedia Commons, with licences
  seeds.json       starter locations and tip examples
  sources.json     the YouTube video and second behind each tip
research/          notes from GeoGuessr tip videos (raw transcripts are git-ignored)
scripts/           asset downloads, map and geometry builders, knowledge-base helpers
data/              SQLite DB, images, settings, music, slides (git-ignored)
```

Edit anything in `knowledge/`, then `POST /api/knowledge/reload` (or restart).
`npm run seed:check -w server` verifies that every starter location still has Street View.

## Credits

- **Reference maps:** collected and presented by [zi8gzag](https://www.youtube.com/@zi8gzag) in "Most Useful Maps 2026". Individual maps credit their makers in the app (for example u/melongated's stop-sign map, bullfrogggy's pedestrian-sign map and u/benannas's front-plate map). The slides are downloaded on your machine and are not part of this repo.
- **Tips:** distilled from public videos by zi8gzag, Rainbolt, GeoRaptor (Ross), GeoDucky, GeoPeter and trulybuzzy, listed with video IDs in `research/youtube-notes.md`, and rewritten in our own words.
- **Music:** "Neon Skylines" by Karl Casey @ White Bat Audio. Free to use with credit; not redistributed here.
- **Sign drawings:** Wikimedia Commons. Author and licence for every file are in `knowledge/signs/index.json` (mostly public domain, some CC BY-SA).
- **Map data:** [Natural Earth](https://www.naturalearthdata.com/) (public domain). Map tiles and place names © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors; tip-example and photo-trainer spots were found with the Overpass API.
- **Inspiration:** related open-source projects are listed in `docs/INSPIRATION.md`.

## Licence

The code is released under the [MIT licence](LICENSE). Third-party material (sign drawings, map
data, and anything the asset scripts download) keeps its own licence.
