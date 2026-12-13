# Open-source inspiration

Projects worth reading while working on GeoTrainer. Star counts were checked on 2026-12-13.
Most of these repos declare no licence in GitHub's metadata, so **read before you copy**: study the
ideas, and only lift code from repos whose licence allows it.

## GeoGuessr-style games (game loop, scoring, maps, multiplayer)

| Repo | ★ | Stack | Why look |
|---|---|---|---|
| [codergautam/worldguessr](https://github.com/codergautam/worldguessr) | 586 | JS / Next.js | The most active free GeoGuessr alternative. Good reference for location pools, duels/multiplayer and how they keep Google Maps costs down. |
| [GeoGuess/GeoGuess](https://github.com/GeoGuess/GeoGuess) | 594 | Vue | Solo + party mode with Google Street View; clean round/summary screens and custom-area (GeoJSON) games. |
| [benlikescode/geohub](https://github.com/benlikescode/geohub) | 372 | TypeScript / Next.js | Map creation, daily challenges, streaks, user stats. Inspiration for a "daily challenge" and map-builder in GeoTrainer. |
| [spider-hand/GeoGuessLite](https://github.com/spider-hand/GeoGuessLite) | 90 | TypeScript | Lightweight successor of GeoGuessMaster; compact code for random-panorama selection. |
| [gabrielrbarbosa/MapillaryGeoGuessr](https://github.com/gabrielrbarbosa/MapillaryGeoGuessr) | 5 | PHP | Plays on Mapillary imagery instead of Google: a template for a key-free mode. |
| [healeycodes/codeguessr](https://github.com/healeycodes/codeguessr) | 116 | TypeScript | Not geography, but a tidy "guess then reveal" UX worth stealing. |

## Studying metas (closest to what GeoTrainer does)

| Repo | ★ | Why look |
|---|---|---|
| [lukas-hzb/better_metas](https://github.com/lukas-hzb/better_metas) | 2 | Userscript that shows location clues on GeoGuessr's own result screen. Idea: a browser extension that sends your real GeoGuessr rounds into GeoTrainer as case files. |
| [elegate/geoguessr-ai-coach](https://github.com/elegate/geoguessr-ai-coach) | 43 | Another take on an AI coach for GeoGuessr; compare prompts and feedback style. |
| [miraclewhips/geoguessr-userscripts](https://github.com/miraclewhips/geoguessr-userscripts) | 22 | Well-known userscripts (map tweaks, round data). Shows how to read the current round's coordinates from the GeoGuessr page. |
| [tzhf/map-generator](https://github.com/tzhf/map-generator) | 25 | Generates GeoGuessr maps by sampling Street View coverage in polygons. Exactly the tool to grow `knowledge/seeds.json` region by region. |
| [fabiencelier/geoguessr-tips](https://github.com/fabiencelier/geoguessr-tips) | 104 | Curated tips and links; a cross-check for the country notes. |
| Zephyryne's PlonkIt region quizzes (e.g. [Bangladesh](https://github.com/Zephyryne/Bangladesh-District-Quiz)) | – | Region/district quiz format; a model for a "region drill" mode. |

Community sites (not GitHub, but the main references players use): Plonkit (plonkit.net),
GeoHints (geohints.com), GeoMetas (geometas.com), Learnable Meta and map-making.app.

## Street View and panorama tooling

| Repo | ★ | Why look |
|---|---|---|
| [visgl/react-google-maps](https://github.com/visgl/react-google-maps) | 1,966 | The maintained React wrapper for the Maps JavaScript API (vis.gl / Google). Could replace the hand-rolled loader in `web/src/lib/google.ts`. |
| [sk-zk/streetlevel](https://github.com/sk-zk/streetlevel) | 258 | Python: download panoramas and metadata from Google Street View, Apple Look Around, Mapillary and more. Useful for bulk-building starter cases or offline datasets. |
| [stiles/streetview-dl](https://github.com/stiles/streetview-dl) | 112 | Download full panoramas by URL/coordinates, grid queries, cropping. Alternative to the Static API for high-res frames. |
| [mpetroff/pannellum](https://github.com/mpetroff/pannellum) | 4,942 | Lightweight panorama viewer. With downloaded equirectangular panoramas you could run rounds without the Maps JS API. |
| [JeremyHeleine/Photo-Sphere-Viewer](https://github.com/JeremyHeleine/Photo-Sphere-Viewer) | 894 | Panorama viewer with markers/plugins: draw clue boxes *inside* a 360° view. |
| [google/marzipano](https://github.com/google/marzipano) | 2,258 | Google's 360° media viewer; multi-resolution tiles. |
| [mapillary/mapillary-js](https://github.com/mapillary/mapillary-js) | 534 | WebGL street imagery viewer for Mapillary's free, open imagery. |
| [opengeos/maplibre-gl-streetview](https://github.com/opengeos/maplibre-gl-streetview) | 9 | MapLibre control that switches between Google Street View and Mapillary. |
| [sutd-visual-computing-group/google-streetview-gis-stack](https://github.com/sutd-visual-computing-group/google-streetview-gis-stack) | 5 | Build Street View coverage maps with GIS tools. |

Free imagery alternatives to Google: **Mapillary** (Meta, open API with a free token) and
**Panoramax** (French open-data street imagery, self-hostable; code now on GitLab).

## AI image geolocation (research and tools)

| Repo | ★ | Why look |
|---|---|---|
| [Oldcircle/geo-sleuth](https://github.com/Oldcircle/geo-sleuth) | 8,483 | Agent skill that geolocates photos using OSM geometry, elevation skylines, satellite imagery and Street View. Good ideas for a "verify the AI" step. |
| [LukasHaas/PIGEON](https://github.com/LukasHaas/PIGEON) | 290 | CVPR 2024 paper code: a model trained on Street View that plays GeoGuessr at a top-human level. |
| [VicenteVivan/geo-clip](https://github.com/VicenteVivan/geo-clip) | 425 | GeoCLIP (NeurIPS 2023): CLIP-style image↔GPS embeddings. Could give an independent "where does this look like" heatmap next to the LLM's answer. |
| [alpkeskin/locus](https://github.com/alpkeskin/locus) | 35 | Street photo → GPS with AI; compact pipeline to compare against. |
| [shokiami/GeoKnowr](https://github.com/shokiami/GeoKnowr) | 43 | Lightweight GeoGuessr AI; small enough to read in an evening. |
| [Stelath/geoguessr-ai](https://github.com/Stelath/geoguessr-ai) | 94 | PyTorch model guessing locations from Street View images. |

## Ideas these projects suggest for GeoTrainer

1. **Import real rounds**: a userscript (like better_metas) that posts the GeoGuessr round's coordinates and your guess to `/api/cases`.
2. **Map generator**: sample coverage per country (tzhf/map-generator approach) to auto-grow starter locations.
3. **Key-free mode**: Mapillary or Panoramax imagery for training rounds when no Google key is set.
4. **Second opinion**: run GeoCLIP locally and show its heatmap next to the LLM's deduction.
5. **360° debrief**: show clue boxes inside a panorama with Photo-Sphere-Viewer markers instead of flat frames.
