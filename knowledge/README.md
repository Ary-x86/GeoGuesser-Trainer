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
### Regions
- **Region name**: what gives it away
### Confusions
- YY: how to tell XX apart from YY
```

Categories: sun, driving, script, signs, road_lines, bollards, plates, poles, car, vegetation, terrain,
architecture, infrastructure, vehicles, people, landmarks, climate, other.

These notes are fed to the AI as priming for the case's country and its confusions, and they
power the atlas, country pages and the knowledge drills.

## guides/*.md

Front matter `title`, `summary`, `order`, then Markdown.

## seeds.json

Starter locations. Each becomes a case file (source `seed`) with teaching notes. Use
"Build starter cases" on the home page to grab Street View frames for them and analyse.
