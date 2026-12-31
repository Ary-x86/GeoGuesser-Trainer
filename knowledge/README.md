# Knowledge base

Plain Markdown files the server parses at startup (and on `POST /api/knowledge/reload`).
Edit them freely; nothing else needs rebuilding.

## countries/*.md

```
## XX Country name          <- ISO 3166-1 alpha-2 code, then name
continent: Europe
driving: left|right
scripts: Latin, Cyrillic
languages: ...
hemisphere: north|south|north, south
coverage: free text
summary: one or two sentences
### Signature                <- the one or two clues that identify it fastest
- [category] text
### Clues
- [category|strong|medium|weak] text
- [category|medium|meta] text   <- third tag marks a coverage-dependent ("meta") clue
### Regions
- **Region name**: what gives it away
- **Region name** [meta]: a coverage-dependent regional tip
### Confusions
- YY: how to tell XX apart from YY
```

### Real-world clues vs coverage meta

Every clue is one of two kinds:

- **world** (default): something physically there — signs, road lines, poles, plates, plants, soil.
  It survives when Google re-drives the road.
- **meta**: something about how Google captured the imagery — the car, roof rack, antenna, camera
  generation, blur, smudges, capture season or date. Accurate today, gone after the next update.
  Clues in the `car` category are meta automatically; tag anything else with `|meta` (or `[meta]` on
  a region). Players can hide all meta clues in Settings.

Categories: sun, driving, script, signs, road_lines, bollards, plates, poles, car, vegetation, terrain,
architecture, infrastructure, vehicles, people, landmarks, climate, other.

These notes are fed to the AI as priming for the case's country and its confusions, and they
power the atlas, country pages and the knowledge drills.

## guides/*.md

Front matter `title`, `summary`, `order`, then Markdown.

## seeds.json

Starter locations. Each becomes a case file (source `seed`) with teaching notes. Use
"Build starter cases" on the home page to grab Street View frames for them and analyse.

A tip example (id `tip-…`, tag `tip-example`) also has `panoId`, `shots` (the camera angles that show
the feature) and `tips`: `{ "country", "match" }`, where `match` is a unique piece of that country's
clue or region text. The country page then links that tip to the case.

## sources.json

Where a tip was explained on YouTube. `videos` holds each video's title and channel; `tips` is a list of
`{ "country", "match", "video", "t" }`, where `match` is a unique piece of that country's clue or region
text and `t` is the second. The app shows it as a "Watch at 7:20" link beside the tip. If you reword a
tip, update its `match`: the server prints a warning at start when one no longer fits.

## photos.json

The photo trainer's picture list. Only the source is stored, never the image. A picture is either a
Street View panorama (`panoId`, `heading`, `pitch`, `fov`) or a video frame:

- `video`: `{ "id": YouTube id, "t": second, "box": [x, y, width, height] }`, box as fractions of the frame
- `clue`: a unique piece of that country's clue or region text, so the picture shows up beside it
- `also`: countries where the same thing is common, never offered as a wrong answer

## The files that end in -training.json

The basic trainings: bollards, poles, European poles, crossing signs, road lines and license
plates. One entry per stop, in the order of the video. Text is in our own
words. `extra` holds what does not come from the video and is shown as such.

- `tell`: the one thing to remember. `points`, `trick`, `rule`, `lookalikes`: the rest of the card.
- `t`: start and end second of the part of the video. `parts`: when the video returns to a
  country, every part in the order to watch them, with `t` first.
- `chapter`: on the first stop of a part of the video, such as "Africa". Shown under the road.
- `lookalikes[].step`: the card to link to, when a country has more than one.
- `pics`: `t` (second) and `box` (crop as fractions of the frame: x, y, width, height).
  - `quiz: true` only when the picture has no label in it and one clear answer.
  - `also`: countries where it looks the same, counted as right. `avoid`: too close to call from this
    picture, so never offered as a wrong answer.
  - `region` and `regions`: the part of the country the picture gives away, and the wrong answers to
    offer next to it.
  - `noTrick`: the memory trick is about another type than the one in this picture.
  - `place`: the panorama it was taken from, for the Street View link and the dot on the map.
  - `photo`: use this picture from `photos.json` instead of a frame of the video.

The pictures are not in the repo. The button on the page, or `npm run assets:<name>`, cuts them out of
the video. To add a training, add its file to `FILES` in `server/src/knowledge/training.ts`, its texts to
`web/src/lib/trainings.ts`, a small drawing per card to one of the `Mini` components in
`web/src/components`, and an `assets:` script to `package.json`.
