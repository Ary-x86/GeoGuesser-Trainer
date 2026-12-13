---
title: How GeoTrainer works
summary: The loop: capture a place, let the AI explain it, then train until you see it yourself.
order: 1
icon: compass
---

GeoTrainer is built around one loop: **see a place, understand why it looks the way it does, then prove you can spot it cold.**

## 1. Capture

Open **Capture** and give it a place: paste coordinates (`42.49, 78.39`), a Google Maps link, or click the map. GeoTrainer works out the country and region straight away.

If a Google Maps key is set, you get live Street View. Walk around like in a real round and press **Snap** (or `S` / `Space`) to keep a frame. Up to 20 frames per location. Aim for variety:

- a frame looking along the road (lines, bollards, driving side),
- one toward the sun or showing shadows,
- close-ups of signs, plates or poles,
- one of the landscape and vegetation,
- a frame with the Google car visible (look straight down).

No Google key? Drag in screenshots, paste from the clipboard, or upload photos instead.

## 2. Analyse

**Analyse** sends the frames, the true location and the knowledge-base notes for that country to the AI model. It returns:

- **Every clue in every frame**, labelled by category (sun, script, plates, bollards, poles, car…) and boxed on the image, including small ones that aren't needed to solve the round.
- **The deduction story**: the order a strong player would reason in, from broad clues (hemisphere, driving side) to narrow ones (a country-only bollard), with the candidate list shrinking at each step.
- **Look for**: clues that would have helped but weren't visible here.
- **Confusions**: the countries this place could be mistaken for and how to tell them apart.

The AI is told the answer, so it explains rather than guesses. It can still misread a sign; the knowledge-base notes keep it honest.

## 3. Train

**Train** plays rounds the way GeoGuessr does: live Street View (move, no-move or NMPZ) or your captured frames. Drop a pin, get a score out of 5,000, then read the debrief story cards for that exact spot.

**Clue drills** are quick multiple-choice rounds: "Which country has square road-edge dashes?" or "Where is this bollard from?" They lean toward the countries you get wrong most.

## 4. Review

**Case files** holds every location. **Clue atlas** shows what we know per country. **Clue bank** is a wall of every clue the AI has found, cropped to the evidence. Base camp tracks your weak countries and your most common mix-ups.

## Tips

- Analysis quality depends on the frames. Sharp, close frames of signs beat ten blurry horizon shots.
- Re-analyse after adding frames; the old breakdown is replaced.
- Edit the knowledge base in `knowledge/` to correct or extend what the AI is primed with.
