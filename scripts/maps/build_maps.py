"""Build knowledge/maps/*.json from zi8gzag's "Most Useful Maps 2026" slides.

How the data was made:
  1. The slides were rendered with pdftoppm and every world map was georeferenced against Natural Earth
     borders (scripts/maps/georef.py: fit a Miller / equirectangular / Robinson projection by maximising
     land-mask overlap). Each country's pixels were then read and matched to the legend colours.
     Raw readings live in research/raw/maps/samp-<slide>.json (not in git).
  2. Europe-only and sign maps (stop signs, chevrons, crossings, street words, water tanks, US/Canadian
     plates) were transcribed by hand from 400 dpi crops.
  3. Readings were checked against the video commentary (youtube.com/watch?v=44hfvarkGsk) and fixed
     where the map is too small to read (micro-states, islands). Those fixes are listed in OVERRIDES.

Usage: python3 -I scripts/maps/build_maps.py   (rewrites knowledge/maps/*.json)
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, "research", "raw", "maps")
OUT = os.path.join(ROOT, "knowledge", "maps")
VIDEO = "44hfvarkGsk"


def kb_countries():
    out = {}
    d = os.path.join(ROOT, "knowledge", "countries")
    for f in sorted(os.listdir(d)):
        cur = None
        for line in open(os.path.join(d, f), encoding="utf-8"):
            m = re.match(r"^## ([A-Z]{2}) (.+)$", line)
            if m:
                cur = m.group(1)
                out[cur] = {"name": m.group(2).strip()}
            elif cur and line.startswith("driving:"):
                out[cur]["driving"] = line.split(":", 1)[1].strip()
    return out


KB = kb_countries()
CODES = set(KB)


def sampled(slide, min_frac=0.5, min_px=15):
    """country -> legend key, from the automatic reading (only confident readings)."""
    p = os.path.join(RAW, f"samp-{slide}.json")
    if not os.path.exists(p):
        return {}
    d = json.load(open(p))
    res = {}
    for code, v in d.items():
        if code not in CODES or not v["fracs"]:
            continue
        top = max(v["fracs"], key=v["fracs"].get)
        if top == "nodata":
            continue
        if v["fracs"][top] >= min_frac and v["px"] >= min_px:
            res[code] = top
    return res


def hexc(rgb):
    return "#%02x%02x%02x" % tuple(rgb)


def groups_from(assign, defs):
    groups = []
    for g in defs:
        members = sorted(c for c, k in assign.items() if k == g["id"])
        groups.append({**g, "countries": members + sorted(g.get("extra", []))})
        groups[-1].pop("extra", None)
    return groups


def exclusive_observations(groups, miss=0.0):
    wild = [g["id"] for g in groups if g.get("wild")]
    obs = []
    for g in groups:
        if g.get("wild") or g.get("noObserve"):
            continue
        f = {g["id"]: 1, "*": miss}
        for w in wild:
            f[w] = 1
        obs.append({"id": g["id"], "label": g["label"], "look": g.get("look", g["label"]), "factors": f})
    return obs


def write(m):
    m.setdefault("video", None)
    m.setdefault("credit", "Map collection: zi8gzag, “Most Useful Maps 2026”")
    # sanity: only known codes
    for g in m.get("groups", []):
        bad = [c for c in g["countries"] if not (c in CODES or re.match(r"^(US|CA)-[A-Z]{2}$", c))]
        if bad:
            raise SystemExit(f"{m['id']}/{g['id']}: unknown codes {bad}")
    with open(os.path.join(OUT, f"{m['id']}.json"), "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, indent=1)
    n = sum(len(g["countries"]) for g in m.get("groups", []))
    print(f"{m['id']:<22} {len(m.get('groups', [])):>2} groups {n:>4} entries")


def video(start, *notes):
    return {"id": VIDEO, "start": start, "notes": list(notes)}


os.makedirs(OUT, exist_ok=True)

# 1 ── Driving side ─────────────────────────────────────────────────────────────────────────────
drive = {c: v.get("driving") for c, v in KB.items() if v.get("driving") in ("left", "right")}
write({
    "id": "driving-side", "order": 1, "slide": 1, "title": "Driving side", "short": "Driving side",
    "kind": "world", "category": "driving", "scope": "world", "logic": "exclusive",
    "question": "Which side of the road does traffic drive on?",
    "summary": "The first thing to check. Almost all of the Americas and continental Europe drive on the right; the UK, Ireland, Malta, Cyprus, southern and eastern Africa, South Asia, Thailand and everything south of it, Japan, Australia and New Zealand drive on the left.",
    "video": video(0,
        "Every country with Street View in the Americas drives right, apart from the US Virgin Islands and Bermuda.",
        "Oceania: Australia and New Zealand drive left.",
        "Europe: only the UK, Ireland, Malta and Cyprus drive left.",
        "Africa: everything north of the Sahara and all of West Africa drives right. Southern and East Africa drive left, except Rwanda.",
        "Asia: the former British Raj (plus Nepal and Bhutan) drives left. Thailand is the pivot: it drives left, countries to its east (Laos, Cambodia, Vietnam, Taiwan, the Philippines) drive right, and everything south of it drives left. Hong Kong, Macau and Japan drive left."),
    "groups": groups_from(drive, [
        {"id": "right", "label": "Drives on the right", "color": "#c00000", "look": "Traffic keeps to the right; the Google car and oncoming cars sit on the right half of the road; drivers sit on the left."},
        {"id": "left", "label": "Drives on the left", "color": "#1f4e8c", "look": "Traffic keeps to the left; the Google car and parked cars sit on the left; drivers sit on the right."},
    ]),
})
m = json.load(open(os.path.join(OUT, "driving-side.json")))
m["observations"] = exclusive_observations(m["groups"])
write(m)

# 2 ── Road lines ───────────────────────────────────────────────────────────────────────────────
a = sampled("02")
a.update({"AU": "white-centre", "MC": "white-centre", "SM": "white-centre", "LI": "white-centre", "AD": "white-centre",
          "LU": "white-centre", "MO": "yellow-outer", "HK": "yellow-outer", "ME": "white-centre", "GL": "white-centre",
          "RW": "yellow-centre", "QA": "mixed", "PS": "yellow-outer", "NO": "yellow-centre", "IL": "yellow-outer"})
a.pop("SG", None)
g = groups_from(a, [
    {"id": "white-centre", "label": "White centre, white edges", "color": "#d91e2b", "look": "All markings white: white (often dashed) centre line and white edge lines."},
    {"id": "yellow-centre", "label": "Yellow centre, white edges", "color": "#fcfe38", "look": "Yellow centre line (single, double or dashed) with white edge lines, as in the USA."},
    {"id": "yellow-outer", "label": "White centre, yellow edges", "color": "#288552", "look": "White centre line with yellow edge (shoulder) lines."},
    {"id": "mixed", "label": "Mixed or unreliable", "color": "#84419d", "wild": True, "look": "Several systems in use."},
])
write({
    "id": "road-lines", "order": 2, "slide": 2, "title": "Road line colours", "short": "Road lines",
    "kind": "world", "category": "road_lines", "scope": "world", "logic": "exclusive",
    "question": "What colour are the centre line and the edge lines?",
    "summary": "Pros often look at road lines first. Yellow centre lines dominate the Americas; white centre lines dominate Europe; yellow edge lines with a white centre are typical of southern Africa and the Middle East.",
    "video": video(153,
        "Western hemisphere: yellow centre, white edges, like the USA. Chile rarely has yellow; Argentina and Uruguay use yellow only for solid centre lines, dashed centre lines are white.",
        "Europe: white centre lines, the big exception being Norway (yellow). Greece, Turkey and Finland can be odd.",
        "Africa splits in three: North and West Africa follow Europe; southern Africa has yellow edge lines with a white centre; East Africa has US-style yellow centre lines.",
        "Yellow edge lines also appear in Ireland, Nepal, Hong Kong and Macau.",
        "Middle East mostly yellow edges; Qatar and the UAE do their own thing. India mostly white centre lines; Nepal has yellow edges.",
        "Southeast Asia is mixed: Malaysia and Laos use white centre lines; Korea and Taiwan use yellow centre lines."),
    "groups": g, "observations": exclusive_observations(g, 0.05),
})

# 3 ── Street View coverage (base layer) ───────────────────────────────────────────────────────
limited = ["MG", "TZ", "ML", "PK", "ST", "LB", "NP", "BT", "OM", "GL", "AS", "BM", "VI", "PM", "CW", "MP", "GU", "FO", "LI", "MC", "SM", "AD",
           # newer coverage not on the 2026 slide (GeoDucky's Europe guide plays both)
           "XK", "GE"]
nocov = ["EG", "BY", "CN"]
official = sorted(c for c in CODES if c not in nocov and c not in limited)
write({
    "id": "coverage", "order": 3, "slide": 3, "title": "Where Street View exists", "short": "Coverage",
    "kind": "coverage", "category": "car", "scope": "world", "logic": "base",
    "question": "Is this country on Street View at all?",
    "summary": "Most of Africa, much of the Middle East, Central Asia, the Pacific islands and the Caribbean have little or no official Street View, so they almost never come up. Egypt, Belarus, Saudi Arabia, Myanmar and China are often clicked by mistake but have no official coverage.",
    "video": video(283, "Look for the red spots on the official map; map-making.app shows coverage interactively.",
                   "Notable missing countries: Egypt, Belarus, Saudi Arabia, Myanmar and China."),
    "groups": [
        {"id": "official", "label": "Official coverage", "color": "#e0525c", "countries": official},
        {"id": "limited", "label": "Small or patchy coverage", "color": "#f2a65a", "countries": sorted(limited)},
        {"id": "none", "label": "No official coverage (often confused)", "color": "#9aa3a8", "countries": nocov},
    ],
    "observations": [],
})

# 4 ── Warning signs ────────────────────────────────────────────────────────────────────────────
a = sampled("04")
a.update({"NO": "yellow-triangle-red", "IE": "diamond", "GR": "yellow-triangle-red", "MY": "diamond", "IT": "red-triangle",
          "GB": "red-triangle", "SZ": "formerly-blue", "BD": "red-triangle", "AE": "red-triangle", "MO": "red-triangle",
          "HK": "red-triangle", "SG": "red-triangle", "CW": "red-triangle", "VI": "diamond", "PR": "diamond", "PA": "diamond",
          "DO": "diamond", "GU": "diamond", "MP": "diamond", "AS": "diamond", "LB": "red-triangle", "ST": "red-triangle"})
for k, v in list(a.items()):
    if v == "formerly-blue":
        a[k] = "red-triangle"
g = groups_from(a, [
    {"id": "diamond", "label": "Yellow diamond", "color": "#f0b818", "look": "Diamond-shaped (square rotated 45°) yellow warning sign with a black border and black symbol."},
    {"id": "red-triangle", "label": "Red-bordered triangle, white fill", "color": "#ba121a", "look": "Triangular warning sign with a red border and a white background."},
    {"id": "yellow-triangle-red", "label": "Red-bordered triangle, yellow fill", "color": "#3c1620", "look": "Triangular warning sign with a red border and a yellow background (Nordics, Poland, Greece, Korea, Vietnam)."},
    {"id": "yellow-triangle-black", "label": "Black-bordered triangle, yellow fill", "color": "#006030", "look": "Yellow triangular warning sign with a thick black border (China)."},
])
write({
    "id": "warning-signs", "order": 4, "slide": 4, "title": "Warning sign shapes", "short": "Warning signs",
    "kind": "world", "category": "signs", "scope": "world", "logic": "exclusive",
    "question": "What do the warning signs (bend, junction, animals) look like?",
    "summary": "Yellow diamonds mean the Americas, Australia, New Zealand, Japan, Ireland and much of Southeast Asia; red-bordered triangles mean Europe, Africa and most of Asia. A yellow fill inside the triangle points to the Nordics, Poland, Greece, Korea or Vietnam.",
    "video": video(327,
        "Super useful for telling Europe from the Americas: the Americas use the yellow diamond, Europe the red-bordered triangle.",
        "The triangle is often filled yellow in Iceland, Sweden, Finland and Greece, and sometimes in Southeast Asia.",
        "Sri Lanka uses yellow diamonds, unlike India — a rare infrastructure difference between them.",
        "Taiwan and the Philippines use triangles.",
        "Southern Africa used blue-filled triangles decades ago; ignore that part of the map."),
    "credit": "Map: Wikimedia Commons (warning sign world map), via zi8gzag’s collection",
    "groups": g, "observations": exclusive_observations(g, 0.03),
})

# 5 ── Utility poles ────────────────────────────────────────────────────────────────────────────
a = sampled("05")
a.update({"AE": None, "GR": "concrete", "MC": None, "CY": "wood", "LU": "concrete", "PR": "concrete", "QA": None,
          "LB": None, "PS": "concrete", "HK": "underground", "SG": "underground", "AD": "underground", "LI": "underground",
          "MO": "concrete", "SM": "concrete-metal", "AU": "wood", "MT": None})
a = {k: v for k, v in a.items() if v}
g = groups_from(a, [
    {"id": "wood", "label": "Mostly wooden poles", "color": "#87510e", "look": "Utility poles made of brown/grey wood (round, natural timber)."},
    {"id": "concrete", "label": "Mostly concrete poles", "color": "#525252", "look": "Grey concrete utility poles (square, H-shaped, octagonal, holed or round)."},
    {"id": "metal", "label": "Mostly metal poles", "color": "#2e3494", "look": "Metal/steel utility poles or lattice poles."},
    {"id": "wood-concrete", "label": "Wood and concrete mixed", "color": "#368945", "look": "Both wooden and concrete poles."},
    {"id": "concrete-metal", "label": "Concrete and metal mixed", "color": "#faff37", "look": "Both concrete and metal poles."},
    {"id": "underground", "label": "Wires mostly underground", "color": "#d81f27", "look": "Built-up areas with no overhead power lines at all."},
])
write({
    "id": "poles", "order": 5, "slide": 5, "title": "Utility pole material", "short": "Pole type",
    "kind": "world", "category": "poles", "scope": "world", "logic": "exclusive",
    "question": "What are the utility poles made of — or are there none?",
    "summary": "Wooden poles: USA, Canada, the Nordics, the British Isles, southern Africa, Australia. Concrete: most of Latin America, Eastern Europe, Southeast Asia. In Germany, the Netherlands, Switzerland, Austria and Denmark wires usually run underground.",
    "video": video(383,
        "The USA and Canada love wooden poles. Mexico uses octagonal concrete poles; Latin America in general uses concrete, with some wood in the green countries (and occasionally in Chile).",
        "None of this is hard and fast — it is about the majority.",
        "Ghana (wood) and Nigeria (concrete) can often be told apart by pole type when you cannot see the car.",
        "In the red area of Europe there are often no poles at all because wires run underground. The Nordics and British Isles use wood.",
        "Southeast Asia: lots of concrete."),
    "groups": g,
    "observations": [
        {"id": "wood", "label": "Wooden poles", "look": "Wooden utility poles", "factors": {"wood": 1, "wood-concrete": 1, "*": 0.15}},
        {"id": "concrete", "label": "Concrete poles", "look": "Concrete utility poles", "factors": {"concrete": 1, "wood-concrete": 1, "concrete-metal": 1, "underground": 0.4, "*": 0.15}},
        {"id": "metal", "label": "Metal poles", "look": "Metal or lattice utility poles", "factors": {"metal": 1, "concrete-metal": 1, "*": 0.2}},
        {"id": "underground", "label": "No overhead wires in a built-up area", "look": "Built-up street with no poles or overhead wires", "factors": {"underground": 1, "*": 0.5}},
    ],
})

# 6 ── Gen 4: Opel vs Honda ─────────────────────────────────────────────────────────────────────
a = sampled("06")
a.update({"SI": "opel", "SM": "opel", "LU": "opel", "MT": "opel", "MC": "opel", "AU": "honda", "SG": "honda", "TW": "honda", "IL": "honda"})
g = groups_from(a, [
    {"id": "opel", "label": "Opel (back tab visible)", "color": "#3b92bf", "look": "Gen 4 car where the rear of the car shows: a small tab/rack at the back of the roof."},
    {"id": "honda", "label": "Honda (car hood visible)", "color": "#1e6e2b", "look": "Gen 4 car where the front of the car (bonnet/hood) shows at the bottom of the view."},
])
write({
    "id": "gen4-car", "order": 6, "slide": 6, "title": "Gen 4 car: Opel or Honda", "short": "Gen 4 car",
    "duplicates": ["gen4-forms"],
    "kind": "coverage", "category": "car", "scope": "world", "logic": "exclusive",
    "question": "In Gen 4 coverage, is it the Opel (back tab) or the Honda (bonnet)?",
    "summary": "Google uses two main Gen 4 cars. The Opel — where you can see the back tab — appears only in Europe, Turkey and South Africa. Everywhere else it is the Honda, where you see the bonnet at the front.",
    "video": video(453,
        "The cars come in many colours, so ignore colour: look for the back tab (Opel) or the bonnet (Honda).",
        "The Honda is less consistent, but the visible front also tells you the driving direction."),
    "groups": g, "observations": exclusive_observations(g, 0.05),
})

# 7 ── Yellow plates ────────────────────────────────────────────────────────────────────────────
a = sampled("07")
a.update({"LA": "normally", "LU": "normally", "AU": "occasionally", "HK": "sometimes", "SG": "sometimes", "IL": "normally",
          "PS": "sometimes", "TZ": "rears-only", "RW": "rears-only"})
a.pop("US", None)
g = groups_from(a, [
    {"id": "normally", "label": "Yellow plates are normal", "color": "#fcfe33", "look": "Private cars carry yellow plates front and back.",
     "extra": ["US-NJ"]},
    {"id": "sometimes", "label": "Yellow plates sometimes", "color": "#f3af61", "look": "A share of vehicles carry yellow plates.",
     "extra": ["US-NY", "US-NM", "US-AK"]},
    {"id": "occasionally", "label": "Yellow plates occasionally", "color": "#cb322e", "look": "Rare yellow plates (government, old or special vehicles)."},
    {"id": "rears-only", "label": "Yellow rear, white front", "color": "#7c107d", "look": "White front plate, yellow rear plate."},
    {"id": "taxi", "label": "Yellow on taxis only", "color": "#1d6d29", "look": "Only taxis or commercial vehicles have yellow plates."},
])
write({
    "id": "yellow-plates", "order": 7, "slide": 7, "title": "Yellow license plates", "short": "Yellow plates",
    "kind": "world", "category": "plates", "scope": "world", "logic": "likelihood",
    "question": "Are there yellow license plates, and on which cars?",
    "summary": "Yellow plates on ordinary cars: Colombia, Namibia, Oman, Israel, the Netherlands, Luxembourg, Laos (and New Jersey). A white front and a yellow rear plate: the UK, East Africa, Botswana and Sri Lanka.",
    "video": video(516,
        "Normally yellow: Colombia, Namibia, Oman, Israel, the Netherlands, Luxembourg — and New Jersey. (Laos should also be yellow.)",
        "Sometimes yellow: Japan (small kei cars), India (some vehicles), New Mexico, New York, Alaska, Palestine, Hong Kong, Singapore.",
        "Occasionally: Peru (government), old plates in France, Denmark (utility vehicles), Korea (commercial), Indonesia (government), New South Wales.",
        "Rears only (white front, yellow back): the UK, East Africa, Botswana, Sri Lanka.",
        "Taxis only: the green countries."),
    "groups": g,
    "observations": [
        {"id": "yellow-both", "label": "Yellow plates front and back on ordinary cars", "look": "Ordinary private cars with yellow plates at both ends",
         "factors": {"normally": 1, "sometimes": 0.6, "occasionally": 0.15, "taxi": 0.1, "rears-only": 0.05, "*": 0.03}},
        {"id": "yellow-rear", "label": "White front plate, yellow rear plate", "look": "Cars with a white plate at the front and a yellow plate at the back",
         "factors": {"rears-only": 1, "*": 0.03}},
        {"id": "yellow-taxi", "label": "Yellow plates only on taxis/commercial vehicles", "look": "Only taxis or vans have yellow plates",
         "factors": {"taxi": 1, "sometimes": 0.5, "occasionally": 0.5, "normally": 0.2, "*": 0.1}},
    ],
})

# Power lines ── not from the deck: a rough guide for the photo trainer ───────────────────────────
power_buried = ["NL", "DK", "SG", "HK", "MO", "MC"]
power_mixed = ["DE", "CH", "GB", "LU"]
write({
    "id": "power-lines", "order": 21, "slide": None, "generated": True, "title": "Power lines: overhead or buried",
    "short": "Power lines", "kind": "world", "category": "poles", "scope": "world", "logic": "likelihood",
    "question": "Can you see power or phone lines strung on poles?",
    "summary": "Most of the guessable world hangs its wires on poles. The Netherlands, Denmark, Singapore, Hong Kong, Macau and Monaco bury almost all of them, so a road with no wires at all points there. Germany, Switzerland, the UK and Luxembourg bury them in towns but still have poles in the countryside.",
    "credit": "GeoTrainer, from community knowledge (a rough guide, not a survey)",
    "groups": [
        {"id": "overhead", "label": "Overhead on poles", "color": "#f2a541", "look": "Wires on wooden, concrete or metal poles along most roads.",
         "countries": sorted(c for c in CODES if c not in power_buried + power_mixed + ["CN", "EG", "BY"])},
        {"id": "mixed", "label": "Buried in towns, poles in the countryside", "color": "#4cc9b8", "look": "Clean town streets; poles return on country roads.", "countries": power_mixed},
        {"id": "buried", "label": "Mostly buried", "color": "#6a5ac8", "look": "No overhead wires even on remote roads.", "countries": power_buried},
    ],
    "observations": [
        {"id": "poles", "label": "Wires on poles", "look": "Power or phone lines strung on poles beside the road",
         "factors": {"overhead": 1, "mixed": 0.85, "buried": 0.25, "*": 1}},
        {"id": "none", "label": "No overhead wires at all", "look": "No poles or overhead wires anywhere in view, even in a town",
         "factors": {"buried": 1, "mixed": 0.9, "overhead": 0.6, "*": 1}},
    ],
    "exceptions": ["Phone lines can still run on poles where power is buried (common in the UK).",
                   "Plenty of streets in overhead countries happen to show no wires, so 'no wires' is only a hint."],
})

# 8 ── Stop signs ───────────────────────────────────────────────────────────────────────────────
stop_text = {
    "stop-en": ("STOP (English only)", "#ff3b3b", "Red octagon with the word STOP only.",
                [c for c in CODES if c not in {"MX", "GT", "DO", "CO", "VE", "EC", "PE", "BO", "BR", "PY", "UY", "AR", "CL", "TR", "MN",
                                                "TH", "LA", "KH", "MY", "JP", "KR", "TW", "HK", "MO", "IL", "TN", "JO", "AE", "QA", "PS", "LB", "OM",
                                                "BD", "CN", "EG", "CR", "PA", "PR", "VI", "BY"}] + ["CR", "PA", "PR", "VI", "OM", "QA", "BD", "CA-NB"]),
    "alto": ("ALTO", "#ffe94d", "Red octagon with ALTO (Mexico and Central America).", ["MX", "GT", "CR"]),
    "pare": ("PARE", "#56c35a", "Red octagon with PARE (South America, Panama, Dominican Republic, Puerto Rico).", ["DO", "PA", "PR", "CO", "EC", "PE", "BO", "BR", "PY", "UY", "AR", "CL"]),
    "arret": ("ARRÊT", "#3d7bff", "Red octagon with ARRÊT (Québec).", ["CA-QC", "CA-NB"]),
    "dur": ("DUR", "#ff9a1f", "Red octagon with DUR (Turkey).", ["TR"]),
    "berhenti": ("BERHENTI", "#b6ff3b", "Red octagon with BERHENTI (Malaysia). Indonesia uses STOP.", ["MY"]),
    "arabic": ("قف + STOP", "#58b6ff", "Red octagon with Arabic قف above STOP.", ["TN", "JO", "AE", "PS", "LB", "QA", "OM"]),
    "hand": ("Hand symbol", "#0a7a3a", "Red octagon with a white raised hand instead of text (Israel).", ["IL"]),
    "thai": ("หยุด (Thai)", "#c98bff", "Red octagon with Thai text หยุด.", ["TH"]),
    "lao": ("ຢຸດ (Lao)", "#ff9fb1", "Red octagon with Lao text ຢຸດ.", ["LA"]),
    "khmer": ("ឈប់ + STOP (Khmer)", "#6a5cff", "Red octagon with Khmer ឈប់ and a small STOP.", ["KH"]),
    "korean": ("정지 + STOP", "#8ef0c8", "Red octagon with Korean 정지 above STOP.", ["KR"]),
    "japanese": ("止まれ (triangle)", "#e03bd6", "Red downward-pointing TRIANGLE with 止まれ (and often STOP).", ["JP"]),
    "chinese": ("停 (Chinese)", "#3fd0c0", "Red octagon with a single Chinese character 停.", ["TW"]),
    "chinese-en": ("STOP + 停", "#ff6f6f", "Red octagon with STOP and 停.", ["HK", "MO"]),
    "mongolian": ("ЗОГС (Cyrillic)", "#ffd9b8", "Red octagon with Cyrillic ЗОГС.", ["MN"]),
}
groups = []
for gid, (label, color, look, codes_) in stop_text.items():
    groups.append({"id": gid, "label": label, "color": color, "look": look, "countries": sorted(set(c for c in codes_ if c in CODES or c.startswith("CA-")))})
write({
    "id": "stop-signs", "order": 8, "slide": 8, "title": "Stop signs of the guessable world", "short": "Stop signs",
    "kind": "world", "category": "signs", "scope": "world", "logic": "multi",
    "question": "What is written on the stop sign?",
    "summary": "Most of the world just writes STOP. ALTO means Mexico or Central America, PARE means South America, ARRÊT means Québec, DUR means Turkey, BERHENTI means Malaysia, and Japan uses a red triangle.",
    "video": video(622,
        "Turkey: DUR. Europe: STOP everywhere. South America: PARE. North/Central America: ALTO (remember: an alto sings high, but not the highest).",
        "Québec writes ARRÊT (France itself uses STOP); New Brunswick uses STOP or ARRÊT.",
        "Malaysia says BERHENTI, Indonesia just says STOP.",
        "Costa Rica and Panama were left open on the map."),
    "credit": "Map: u/melongated (“Stop signs around the guessable world”), via zi8gzag’s collection",
    "groups": groups,
    "observations": [{"id": g["id"], "label": g["label"], "look": g["look"], "factors": {g["id"]: 1, "*": 0}} for g in groups],
    "exceptions": ["Older or private signs may differ; a stop sign with only STOP is weak evidence on its own."],
})

# 9 ── "Street" in European languages ──────────────────────────────────────────────────────────
words = [
    ("gata", "Gata", ["IS", "SE"]), ("gate", "Gate", ["NO"]), ("gade", "Gade", ["DK"]), ("gota", "Gøta", ["FO"]),
    ("katu", "Katu", ["FI"]), ("tanav", "Tänav", ["EE"]), ("iela", "Iela", ["LV"]), ("gatve", "Gatvė", ["LT"]),
    ("ulica", "Ulica", ["PL", "SK", "SI", "HR", "BA", "ME"]), ("ulice", "Ulice", ["CZ"]), ("utca", "Utca", ["HU"]),
    ("ulitsa", "Улица", ["RU", "BG", "RS", "MK"]), ("vulytsia", "Вулиця", ["UA"]), ("vulitsa", "Вуліца", ["BY"]),
    ("strada", "Strada / Stradă", ["IT", "RO", "SM"]), ("strasse", "Straße / Strasse", ["DE", "AT", "CH", "LI"]),
    ("straat", "Straat", ["NL", "BE"]), ("strooss", "Strooss", ["LU"]), ("rue", "Rue", ["FR", "BE", "LU", "CH", "MC"]),
    ("calle", "Calle", ["ES"]), ("carrer", "Carrer", ["AD", "ES"]), ("rua", "Rua", ["PT"]), ("street", "Street", ["GB", "IE", "MT"]),
    ("sraid", "Sráid", ["IE"]), ("cadde", "Cadde / Sokak", ["TR"]), ("odos", "Οδός", ["GR", "CY"]), ("rruge", "Rrugë", ["AL"]),
    ("triq", "Triq", ["MT"]),
]
groups = [{"id": i, "label": l, "color": "#5b8def", "look": f"Street-name sign containing “{l}”.", "countries": sorted(c)} for i, l, c in words]
write({
    "id": "street-words", "order": 9, "slide": 9, "title": "“Street” across Europe", "short": "Street words",
    "kind": "world", "category": "script", "scope": "europe", "logic": "multi",
    "question": "Which word for “street” appears on the street-name signs?",
    "summary": "Street-name signs carry the local word for street: gata, gate, katu, iela, gatvė, ulica, utca, straße, straat, rue, calle, rua, strada, οδός, rrugë, triq…",
    "credit": "Map from zi8gzag’s collection (original author unknown)",
    "groups": groups,
    "observations": [{"id": g["id"], "label": g["label"], "look": g["look"], "factors": {g["id"]: 1, "*": 0}} for g in groups],
})

# 10 ── Flat landscapes ─────────────────────────────────────────────────────────────────────────
a = sampled("10")
a.update({"AU": "likely", "IS": "unlikely", "GL": "unlikely", "FO": "almost-never", "LI": "almost-never", "MC": "almost-never",
          "MO": "almost-always", "HK": "unlikely", "SG": "almost-always", "MT": "likely", "SM": "almost-never", "LU": "likely",
          "CY": "unlikely", "IL": "likely", "PS": "unlikely", "LB": "almost-never", "QA": "almost-always", "PR": "unlikely",
          "NO": "unlikely", "ME": "almost-never", "AD": "almost-never"})
g = groups_from(a, [
    {"id": "almost-always", "label": "Almost always flat", "color": "#fffecc", "look": "Flat landscape."},
    {"id": "likely", "label": "Usually flat", "color": "#fad978", "look": "Mostly flat, sometimes hills."},
    {"id": "unlikely", "label": "Usually hilly", "color": "#f48e43", "look": "Often hills or mountains in view."},
    {"id": "almost-never", "label": "Almost never flat", "color": "#d91e29", "look": "Hills or mountains nearly everywhere."},
])
write({
    "id": "flatness", "order": 10, "slide": 10, "title": "How likely is a flat landscape?", "short": "Flatness",
    "kind": "world", "category": "terrain", "scope": "world", "logic": "likelihood",
    "question": "Is everything you can see flat, or are there hills and mountains?",
    "summary": "If you are in the mountains, don’t guess the Netherlands, Paraguay, Senegal, Botswana, Kazakhstan, Poland or the Baltics. If everything is flat, Slovenia, Montenegro, Albania, North Macedonia, Lesotho, Rwanda, Nepal, Bhutan, Japan and South Korea become unlikely.",
    "video": video(686,
        "Working definition: you are on flat land and everything you can see is flat.",
        "Almost always flat: Paraguay, Senegal, Botswana, Kazakhstan, much of Eastern Europe, the Netherlands — if you are inside mountains, don’t guess these.",
        "Likely flat: most countries, including the US and Canada.",
        "India is borderline: even on flat land you can often see mountains. Spain is similar.",
        "Almost never flat: Slovenia (~90% hills), Montenegro, Albania, North Macedonia, Lesotho, Rwanda, Nepal, Bhutan, Japan, South Korea, Andorra.",
        "Poland has mountains, but only right at the southern border — rare to see."),
    "groups": g,
    "observations": [
        {"id": "mountains", "label": "Hills or mountains in view", "look": "Clear hills, mountains or steep slopes in view",
         "factors": {"almost-always": 0.08, "likely": 0.6, "unlikely": 1, "almost-never": 1, "*": 1}},
        {"id": "flat", "label": "Completely flat all around", "look": "Everything visible is flat, no hills on the horizon",
         "factors": {"almost-always": 1, "likely": 1, "unlikely": 0.6, "almost-never": 0.12, "*": 1}},
    ],
})

# 11 ── European chevrons ───────────────────────────────────────────────────────────────────────
chev = {
    "red-on-white": ("Red chevrons on white", "#ff3030", "White sign with red chevrons.",
                     ["DE", "PL", "CZ", "SK", "DK", "NL", "BE", "LT", "LV", "EE", "RO", "BG", "HR", "BA", "MK", "TR", "SI"]),
    "white-on-red": ("White chevrons on red", "#c40000", "Red sign with white chevrons.", ["RU", "BY", "UA", "HU"]),
    "white-on-black": ("White chevrons on black", "#222222", "Black sign with white chevrons.", ["GB", "IT", "AL", "GR", "CH", "ES", "SI", "ME"]),
    "black-on-white": ("Black chevrons on white", "#9b9b9b", "White sign with black chevrons.", ["RS"]),
    "yellow-on-black": ("Yellow chevrons on black", "#ffd500", "Black sign with yellow chevrons (Atlantic fringe).", ["IS", "IE", "PT", "NO", "FI", "LU"]),
    "yellow-on-blue": ("Yellow chevrons on blue", "#1f5bff", "Blue sign with yellow chevrons (Sweden).", ["SE"]),
    "white-on-blue": ("White chevrons on blue", "#2f6bff", "Blue sign with white chevrons (France, Spain).", ["FR", "ES"]),
    "red-yellow": ("Red and yellow", "#ff9900", "Red and yellow chevrons (Austria, Montenegro).", ["AT", "ME"]),
}
groups = [{"id": k, "label": v[0], "color": v[1], "look": v[2], "countries": sorted(v[3])} for k, v in chev.items()]
write({
    "id": "chevrons", "order": 11, "slide": 11, "title": "European curve chevrons", "short": "Chevrons",
    "kind": "world", "category": "infrastructure", "scope": "europe", "logic": "multi",
    "question": "What colour are the curve chevron signs?",
    "summary": "Red-and-white chevrons are Central and Eastern Europe; blue means France, Spain or (with yellow) Sweden; yellow-on-black is the Atlantic edge: Iceland, Ireland, Portugal, Norway, plus Finland and Luxembourg; Italy, Albania and Greece use white on black.",
    "video": video(839,
        "Chevrons are the arrows on posts around bends. Europe uses them more, and with more variety, than anywhere else.",
        "Red and white (either way round) is all over Eastern Europe and almost never in Western Europe — Belgium is the westernmost.",
        "Blue: Spain and France; Sweden has its flag colours.",
        "Yellow on black is the western, Atlantic edge — Iceland, Ireland, Portugal, Norway — plus Finland and Luxembourg.",
        "Italy, Albania and Greece all use the same scheme."),
    "credit": "Map from zi8gzag’s collection (original author unknown)",
    "groups": groups,
    "observations": [{"id": g["id"], "label": g["label"], "look": g["look"], "factors": {g["id"]: 1, "*": 0}} for g in groups],
})

# 12 ── US front plates ─────────────────────────────────────────────────────────────────────────
rear_only = ["AZ", "NM", "OK", "KS", "AR", "LA", "MS", "AL", "GA", "FL", "SC", "NC", "TN", "KY", "IN", "MI", "WV", "PA", "DE", "OH"]
us_states = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI",
             "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT",
             "VA", "WA", "WV", "WI", "WY"]
write({
    "id": "us-front-plates", "order": 12, "slide": 12, "title": "US states without front plates", "short": "US front plates",
    "kind": "world", "category": "plates", "scope": "us", "logic": "exclusive",
    "question": "Do cars have a front license plate (USA)?",
    "summary": "No front plate in most of the South-East and the band of states around Ohio (Ohio dropped them in 2020). Front plates are the norm in the West, North-East and Texas.",
    "video": video(903,
        "In the south of the US most cars have no front plate — every state below an easy line on the map, except Texas, Nevada and California.",
        "In the north it is more complicated: everything touching Ohio has no front plates, and Ohio changed its law too. Delaware has none either.",
        "Everywhere else you will see front plates most of the time."),
    "credit": "Map: u/benannas, via zi8gzag’s collection",
    "groups": [
        {"id": "rear-only", "label": "Rear plate only", "color": "#3a9ad9", "look": "Cars without a front plate.", "countries": [f"US-{s}" for s in rear_only]},
        {"id": "front-rear", "label": "Front and rear plates", "color": "#2e8b47", "look": "Cars with a front plate.", "countries": [f"US-{s}" for s in us_states if s not in rear_only]},
    ],
    "observations": [
        {"id": "no-front", "label": "Cars have no front plate", "look": "Several cars seen from the front with no front plate", "factors": {"rear-only": 1, "front-rear": 0.1, "*": 1}},
        {"id": "front", "label": "Cars have a front plate", "look": "Cars seen from the front carry a plate", "factors": {"rear-only": 0.1, "front-rear": 1, "*": 1}},
    ],
    "exceptions": ["Ohio dropped front plates in 2020; older cars may still have them."],
})

# 13 ── Pedestrian crossing signs ───────────────────────────────────────────────────────────────
ped = {
    "8": ("8 stripes", "#1f8fd6", "Spain (and often Andorra).", ["ES", "AD"]),
    "7": ("7 stripes", "#a9bfe0", "Switzerland only.", ["CH"]),
    "5": ("5 stripes (standard)", "#2e8b47", "The default.", ["FR", "IT", "NL", "CZ", "RO", "AL", "TR", "FI", "EE", "SI", "LU", "BA", "MK", "RS", "LI", "MC", "SM"]),
    "5-belt": ("5 stripes, person wears a belt", "#43a85e", "Germany, Hungary, Croatia, Portugal.", ["DE", "HU", "HR", "PT"]),
    "5-close": ("5 stripes very close in the middle", "#1e6e3a", "Slovakia.", ["SK"]),
    "5-touching": ("5 stripes touching the white triangle", "#205f36", "Denmark.", ["DK"]),
    "4-feet": ("4 stripes, feet on the stripes", "#9be0c8", "Bulgaria.", ["BG"]),
    "4": ("4 stripes (occasionally 5)", "#7fd1b5", "Norway.", ["NO"]),
    "4-foot-between": ("4 stripes, first foot between stripes 1 and 2", "#6cc4a7", "Sweden, Iceland.", ["SE", "IS"]),
    "3": ("3 stripes", "#c9a6dd", "Russia, Ukraine, Latvia, Lithuania.", ["RU", "UA", "LV", "LT"]),
    "2-dashed": ("2 dashed lines", "#ff5a36", "Belgium, Austria, Greece, Montenegro (Serbia and North Macedonia sometimes).", ["BE", "AT", "GR", "ME", "RS", "MK", "CY"]),
    "1-solid": ("1 solid line", "#7a7a7a", "Poland only.", ["PL"]),
    "none": ("No blue square sign", "#ffef00", "UK and Ireland use zebra crossings with Belisha beacons instead.", ["GB", "IE", "MT"]),
}
groups = [{"id": f"s{k}", "label": v[0], "color": v[1], "look": f"Blue square pedestrian-crossing sign: {v[0]}. {v[2]}", "countries": sorted(v[3])} for k, v in ped.items()]
write({
    "id": "pedestrian-signs", "order": 13, "slide": 13, "title": "European pedestrian-crossing signs", "short": "Crossing signs",
    "kind": "world", "category": "signs", "scope": "europe", "logic": "multi",
    "question": "How many stripes are under the walking figure on the blue crossing sign?",
    "summary": "Count the stripes: 8 = Spain, 7 = Switzerland, 3 = the former Soviet countries, 2 dashed lines = Belgium, Austria or Greece, 1 solid line = Poland. Five is the default. The UK and Ireland don’t use the blue sign.",
    "video": video(945,
        "Eastern style: the ‘alien-headed’ figure with three stripes. Spain: eight stripes.",
        "Forget the green (5-stripe) countries and learn the rest; assume five is the default.",
        "This blue sign does not exist in the UK and Ireland."),
    "credit": "Map: bullfrogggy, via zi8gzag’s collection",
    "groups": groups,
    "observations": [{"id": g["id"], "label": g["label"], "look": g["look"], "factors": {g["id"]: 1, "*": 0}} for g in groups],
})

# 14 ── Gen 4 most prominent form ───────────────────────────────────────────────────────────────
a = sampled("14")
a.update({"AU": "honda", "SG": "honda", "IL": "honda", "LI": "lowcam", "MC": "opel", "SM": "opel", "LU": "no-car", "MT": "opel", "RW": "truck"})
g = groups_from(a, [
    {"id": "opel", "label": "Opel (back tab)", "color": "#3e90bf", "look": "Opel Gen 4 car: back tab visible."},
    {"id": "honda", "label": "Honda (car hood)", "color": "#1e6c2b", "look": "Honda Gen 4 car: bonnet visible."},
    {"id": "truck", "label": "Truck", "color": "#fdfd35", "look": "Gen 4 from a pickup truck (tailgate/truck bed visible)."},
    {"id": "no-car", "label": "No car visible", "color": "#cd302d", "look": "Gen 4 with no car visible when looking down."},
    {"id": "lowcam", "label": "Low cam", "color": "#7b107b", "look": "Camera mounted low; car body takes up much of the view."},
    {"id": "smallcam", "label": "Small cam only", "color": "#f58c28", "look": "Only small-camera (Gen 4 small cam) coverage."},
])
write({
    "id": "gen4-forms", "order": 14, "slide": 14, "title": "Most common Gen 4 form", "short": "Gen 4 forms",
    "kind": "coverage", "category": "car", "scope": "world", "logic": "exclusive",
    "question": "In Gen 4 coverage, what does the car look like (excluding small cam)?",
    "summary": "Opel in Europe, Turkey and South Africa; Honda in the Americas, Southeast Asia and Oceania; trucks in parts of Africa, Bolivia, Paraguay, Uruguay, Iceland and Serbia; no car in Russia, Austria, Belgium and Luxembourg; low cam in Japan, Sri Lanka and Switzerland.",
    "video": video(1037, "Bolivia, Uruguay, the Dominican Republic, Ghana, Kosovo, Serbia, North Macedonia, Albania and Georgia had confirmed but unreleased Gen 4 when the map was made."),
    "groups": g, "observations": exclusive_observations(g, 0.05),
})

# 15 ── Bollard probability ─────────────────────────────────────────────────────────────────────
a = sampled("15")
a.update({"AU": "likely", "IL": "rarely", "SG": "rarely", "MT": "sometimes", "LU": "likely", "AD": "likely", "LI": "likely",
          "MC": "sometimes", "HK": "rarely", "MO": "rarely", "QA": "rarely", "CY": "sometimes", "BM": "rarely", "VI": "rarely",
          "PR": "rarely", "CW": "rarely", "GU": "sometimes", "MP": "sometimes", "FO": "likely", "GL": "rarely"})
g = groups_from(a, [
    {"id": "likely", "label": "Bollards likely", "color": "#c4333b", "look": "Roadside bollards are common."},
    {"id": "sometimes", "label": "Bollards sometimes", "color": "#f4af64", "look": "Bollards appear in places."},
    {"id": "rarely", "label": "Bollards rare", "color": "#fcff36", "look": "Roadside bollards are rare."},
])
write({
    "id": "bollard-frequency", "order": 15, "slide": 15, "title": "How often will you see bollards?", "short": "Bollard odds",
    "kind": "world", "category": "bollards", "scope": "world", "logic": "likelihood",
    "question": "Are there roadside bollards (delineator posts) at all?",
    "summary": "Almost every European country loves bollards (Romania and Bulgaria are the exceptions), as do Russia, Japan, Australia, New Zealand, Peru and Ecuador. Brazil and most of Africa rarely use them.",
    "video": video(1138,
        "This map shows where bollards are useful; learn the actual bollard designs on a learnable-meta map.",
        "Brazil and many African countries barely use bollards. In Europe every country apart from Romania and Bulgaria loves them.",
        "The USA and Canada have plenty, but they are very regional."),
    "groups": g,
    "observations": [
        {"id": "bollards", "label": "Roadside bollards present", "look": "Roadside delineator posts (bollards) along the road",
         "factors": {"likely": 1, "sometimes": 0.7, "rarely": 0.25, "*": 0.6}},
    ],
})

# 16 ── Gen 3 car ───────────────────────────────────────────────────────────────────────────────
a = sampled("16")
a.update({"AU": "white-long-antenna", "GL": None, "NO": "no-car", "KH": "white-carfront", "LK": "white-carfront", "VN": "white-carfront",
          "MC": None, "LI": "lowcam", "MO": None, "SM": "short-antenna", "AD": "short-antenna", "LU": "short-antenna", "SG": None, "HK": None})
a = {k: v for k, v in a.items() if v}
defs = [
    ("black-carback", "Black car back", "#000000"), ("white-carback", "White car back", "#ffffff"), ("silver-carback", "Silver car back", "#969696"),
    ("stubby-antenna", "Stubby antenna", "#7a1179"), ("roof-rack", "Truck / roof rack", "#4263c6"), ("no-car", "No car", "#7aad48"),
    ("white-carfront", "White car front", "#dba7a5"), ("red-long-antenna", "Red car, long antenna", "#d62028"),
    ("white-long-antenna", "White car, long antenna", "#fefddb"), ("black-long-antenna", "Black car, long antenna", "#875010"),
    ("short-antenna", "Short antenna", "#0e4318"), ("lowcam", "Low cam", "#f9fe37"), ("ribbed-antenna", "Ribbed antenna", "#9dd9c7"),
]
g = groups_from(a, [{"id": i, "label": l, "color": c, "look": f"Gen 3 car: {l.lower()}."} for i, l, c in defs])
write({
    "id": "gen3-car", "order": 16, "slide": 16, "title": "Most likely Gen 3 car", "short": "Gen 3 car",
    "kind": "coverage", "category": "car", "scope": "world", "logic": "exclusive",
    "question": "In Gen 3 coverage, what does the car look like?",
    "summary": "Gen 3 car looks are very consistent across Latin America (stubby antenna in Mexico, Brazil, Colombia, Ecuador; black car back in Argentina and Uruguay). Roof racks are typical of West and East Africa, Kyrgyzstan, Mongolia, Laos and Bangladesh.",
    "video": video(1037,
        "Pause and study it; the most useful zone is Latin America because it is so consistent.",
        "Blue countries had the roof rack — that’s where you look down and see e.g. Ghana’s black tape or Kenya’s snorkel."),
    "groups": g, "observations": exclusive_observations(g, 0.05),
})

# 17 ── Water tanks ─────────────────────────────────────────────────────────────────────────────
tanks = {
    "black": ("Black", "#111111", "Black plastic water tank.", ["MX", "GT", "CO", "EC", "PE", "BO", "CL", "AR", "UY", "DO", "SN", "GH", "NG", "KE", "UG", "RW", "IL", "IN", "LK", "BT", "NP", "MY"]),
    "white": ("White", "#f4f4f4", "White plastic water tank.", ["MX", "GT", "PE", "CL", "AR", "CR", "JO", "LB", "PS", "QA", "AE", "OM", "IN", "IL", "TN"]),
    "blue": ("Blue", "#2d5be3", "Blue plastic water tank.", ["PA", "CR", "EC", "TH", "KH", "MY", "PH", "ID", "LK", "BD", "IN"]),
    "blue-wide": ("Wide blue tub", "#3e3bb0", "Wide, low blue fibreglass tank (caixa d’água).", ["BR", "CO", "EC"]),
    "teal": ("Light blue / teal", "#21a3c4", "Light-blue or teal tank.", ["PY", "PR"]),
    "green": ("Green", "#2fa863", "Green plastic water tank (JoJo style).", ["ZA", "NA", "BW", "LS", "SZ", "NP"]),
    "banded": ("Black with coloured bands", "#f2d21a", "Black tank with white, yellow or blue bands (Sintex style).", ["IN", "BD", "NP"]),
    "stainless": ("Stainless steel", "#b8bcc2", "Shiny stainless-steel tank, often on legs.", ["VN", "TW", "PH", "PR", "JP"]),
    "clay-jar": ("Brown clay jar", "#9b5a49", "Big brown glazed clay jar (Thai ‘ong’).", ["TH", "KH", "LA"]),
    "orange-red": ("Orange / red", "#ef5a2f", "Orange or red tank (Indonesia).", ["ID"]),
    "solar-heater": ("Solar heater frame", "#c9cbe6", "Rooftop solar water heater on a metal frame.", ["ES", "PT", "IT", "GR", "CY", "TR", "TN", "IL", "MT", "AU", "ZA", "JP", "CL", "AR"]),
}
groups = [{"id": k, "label": v[0], "color": v[1], "look": v[2], "countries": sorted(set(v[3]))} for k, v in tanks.items()]
write({
    "id": "water-tanks", "order": 17, "slide": 17, "title": "Rooftop water tank colours", "short": "Water tanks",
    "kind": "world", "category": "architecture", "scope": "world", "logic": "multi",
    "question": "Are there water tanks on the roofs, and what colour are they?",
    "summary": "Black tanks in West and East Africa, green in southern Africa, wide blue tubs in Brazil, black or white in Mexico and Argentina, stainless steel in Vietnam and Taiwan, orange/red in Indonesia, solar heaters in southern Europe. Cold countries have none.",
    "video": video(1074,
        "Water tanks sit on roofs mostly in warm climates; cold countries don’t use them.",
        "West and East Africa: black tanks. Southern Africa: green.",
        "Brazil: the wider blue tub. Argentina and Mexico: black or white.",
        "Indonesia’s islands can be told apart by tank colour.",
        "Focus on Latin America first, then Africa. In Europe you’ll only see them in the south."),
    "credit": "Map from zi8gzag’s collection (original author unknown)",
    "groups": groups,
    "observations": [{"id": g["id"], "label": g["label"], "look": g["look"], "factors": {g["id"]: 1, "*": 0.05}} for g in groups],
})

# 18 ── Bollards of the world (reference picture) ─────────────────────────────────────────────
write({
    "id": "bollard-photos", "order": 18, "slide": 18, "title": "Bollards of the world", "short": "Bollard photos",
    "kind": "world", "category": "bollards", "scope": "world", "logic": "reference",
    "question": "What does this country’s bollard look like?",
    "summary": "A photo of a typical bollard for each country. Use it alongside the bollard tips on each country page.",
    "credit": "Map from zi8gzag’s collection (original author unknown)",
    "groups": [], "observations": [],
})

# 19 ── Plate length ────────────────────────────────────────────────────────────────────────────
a = sampled("19")
a.update({"AU": "short", "NZ": "short", "IL": "long", "SG": "mixed", "LI": "mixed", "SM": "mixed", "MC": "short", "AD": "short",
          "LU": "long", "MT": "long", "CY": "long", "IS": "long", "FO": "long", "HK": "long", "MO": "long", "PS": "long",
          "QA": "mixed", "LB": "mixed", "RW": "mixed", "PR": "short", "VI": "short", "GU": "short", "MP": "short", "AS": "short",
          "BM": "short", "VN": "mixed", "NP": "mixed", "OM": "mixed"})
g = groups_from(a, [
    {"id": "long", "label": "Long (EU-style)", "color": "#fdfe3a", "look": "Long, narrow plates (about twice as wide as tall), often with a blue strip."},
    {"id": "short", "label": "Short (US/AU-style)", "color": "#cc333a", "look": "Short, almost square-ish plates like in North America or Australia."},
    {"id": "tall-short", "label": "Tall and short", "color": "#7e0301", "look": "Very tall, short plates (Japan, Taiwan, Colombia)."},
    {"id": "mixed", "label": "Mixed", "color": "#fdb04d", "wild": True, "look": "Both long and short plates in use."},
])
write({
    "id": "plate-length", "order": 19, "slide": 19, "title": "License plate length", "short": "Plate length",
    "kind": "world", "category": "plates", "scope": "world", "logic": "exclusive",
    "question": "Are the license plates long and narrow, or short?",
    "summary": "Long EU-style plates are about twice the length of North American or Australian plates. Inside Europe, Swiss and Italian front plates and those of San Marino, Monaco and Andorra are short. In South America, Asia and Africa plate length is a good way to rule countries in or out.",
    "video": video(978,
        "Ignore the orange (mixed) countries; the red (short) and yellow (long) countries are what matter.",
        "Short plates within Europe: Swiss and Italian front plates, San Marino, Monaco, Andorra.",
        "Not as useful as the other maps — prioritise those first — but great for ruling out countries in mixed regions like South America."),
    "groups": g,
    "observations": [
        {"id": "long", "label": "Long EU-style plates", "look": "Long narrow plates", "factors": {"long": 1, "mixed": 1, "short": 0.05, "tall-short": 0.02, "*": 1}},
        {"id": "short", "label": "Short plates", "look": "Short, wide-ratio plates like the US", "factors": {"short": 1, "mixed": 1, "tall-short": 0.4, "long": 0.12, "*": 1}},
        {"id": "tall-short", "label": "Tall, short plates", "look": "Tall plates, nearly square", "factors": {"tall-short": 1, "mixed": 0.5, "short": 0.3, "long": 0.02, "*": 1}},
    ],
})

# 20 ── Canadian front plates ───────────────────────────────────────────────────────────────────
ca_front = ["BC", "MB", "ON", "NB"]
ca_all = ["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]
write({
    "id": "canada-front-plates", "order": 20, "slide": 20, "title": "Canadian front plates", "short": "Canada front plates",
    "kind": "world", "category": "plates", "scope": "ca", "logic": "exclusive",
    "question": "Do cars have a front license plate (Canada)?",
    "summary": "Only four provinces use front plates — British Columbia, Manitoba, Ontario and New Brunswick — and all four border the USA.",
    "video": video(1181, "Remember the four with front plates: British Columbia, Manitoba, Ontario and New Brunswick. All of them border the US."),
    "credit": "Map from zi8gzag’s collection (original author unknown)",
    "groups": [
        {"id": "front-rear", "label": "Front and rear plates", "color": "#2fad48", "look": "Cars with a front plate.", "countries": [f"CA-{p}" for p in ca_front]},
        {"id": "rear-only", "label": "Rear plate only", "color": "#30b4e6", "look": "Cars without a front plate.", "countries": [f"CA-{p}" for p in ca_all if p not in ca_front]},
    ],
    "observations": [
        {"id": "no-front", "label": "Cars have no front plate", "look": "Cars seen from the front with no plate", "factors": {"rear-only": 1, "front-rear": 0.1, "*": 1}},
        {"id": "front", "label": "Cars have a front plate", "look": "Cars seen from the front carry a plate", "factors": {"rear-only": 0.1, "front-rear": 1, "*": 1}},
    ],
})
print("done")
