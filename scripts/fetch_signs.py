#!/usr/bin/env python3
"""
Fetch reference drawings of road signs from Wikimedia Commons into knowledge/signs/.

Each sign is stored as a small WebP (about 2–6 KB) and listed in knowledge/signs/index.json with
its title, author and licence, so the app can show and credit it. Road-sign drawings on Commons are
almost all public domain (government works or simple geometry); the licence is recorded per file
anyway.

Usage:
  python3 scripts/fetch_signs.py            # fetch what's missing
  python3 scripts/fetch_signs.py --force    # re-download everything

The list below maps a reference map id → country (or subdivision) code → Commons file name.
Add entries freely; names that don't exist on Commons are reported and skipped.
"""
import argparse
import html
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "knowledge", "signs")
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "GeoTrainer/0.1 (open-source GeoGuessr study tool; reference sign thumbnails)"}
WIDTH = 160

SIGNS = {
    # One stop sign per country or variant; the stop-sign map groups say which text each uses.
    "stop-signs": {
        "US": "MUTCD R1-1.svg",
        "CA-QC": "CA-QC road sign P-010-fr.svg",
        "MX": "MX road sign SR-6.svg",
        "GT": "SIECA road sign R-1-1.svg",
        "BR": "Brasil R-1.svg",
        "EC": "Ecuador road sign R1-1.svg",
        "GB": "UK traffic sign 601.1.svg",
        "IE": "IE road sign RUS-027.svg",
        "FR": "France road sign AB4.svg",
        "DE": "Zeichen 206 - Halt! Vorfahrt gewähren! StVO 2017.svg",
        "ES": "Spain traffic signal r2, 2023 set.svg",
        "IT": "Italian traffic signs - fermarsi e dare precedenza - stop.svg",
        "PL": "PL road sign B-20.svg",
        "SE": "Sweden road sign B2.svg",
        "NO": "NO road sign 204.svg",
        "FI": "Finland road sign B6.svg",
        "RU": "RU road sign 2.5.svg",
        "GR": "Traffic Sign GR - KOK 2009 - R-2.svg",
        "TR": "Turkey road sign TT-2.svg",
        "IL": "Israel road sign 302.svg",
        "AE": "AE road sign 301.svg",
        "TN": "Stop sign (Tunisia).svg",
        "MN": "MN road sign 3.5.svg",
        "JP": "Japan road sign 330-A.svg",
        "KR": "KR road sign 227.svg",
        "TW": "Taiwan road sign f1.svg",
        "HK": "HK traffic sign 101.svg",
        "MO": "Macau road sign 15a.svg",
        "TH": "Thailand road sign บ-1.svg",
        "LA": "Laos stop sign.svg",
        "KH": "Cambodia road sign R3-01.svg",
        "MY": "Malaysia road sign RP1.svg",
        "ID": "Indonesia road sign (Prohibitory) 1a.svg",
        "SG": "Singapore road sign - Mandatory - Stop.svg",
        "PH": "Philippines road sign R1-1.svg",
        "BD": "Bangladesh road sign A1.svg",
        "BT": "Bhutan stop sign.svg",
        "PK": "Pakistan road sign R-01.svg",
        "NG": "Nigeria road sign - Stop.svg",
    },
    "warning-signs": {
        "US": "MUTCD W1-2R.svg",
        "DE": "Zeichen 103-20 - Kurve (rechts), StVO 1992.svg",
        "SE": "Sweden road sign A1-2.svg",
        "CN": "CN road sign 警 4-1.svg",
    },
    "chevrons": {
        "GB": "UK traffic sign 515 (right).svg",
        "RU": "RU road sign 1.34.1 A.svg",
        "FR": "France road sign J4.svg",
        "SE": "Sweden road sign X3.svg",
    },
}


def get_json(params, tries=6):
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": 2})
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and i < tries - 1:
                wait = int(e.headers.get("Retry-After") or 0) or 5 * (i + 1)
                print(f"  rate-limited, waiting {wait}s", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
    raise RuntimeError("unreachable")


def get_bytes(url, tries=6):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and i < tries - 1:
                wait = int(e.headers.get("Retry-After") or 0) or 5 * (i + 1)
                print(f"  rate-limited, waiting {wait}s", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
    raise RuntimeError("unreachable")


def plain(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    index_path = os.path.join(OUT, "index.json")
    index = json.load(open(index_path)) if os.path.exists(index_path) and not args.force else {}

    wanted = [(m, code, name) for m, codes in SIGNS.items() for code, name in codes.items()]
    todo = [w for w in wanted if args.force or not os.path.exists(os.path.join(OUT, w[0], f"{w[1]}.webp"))]
    print(f"{len(wanted)} signs listed, {len(todo)} to fetch")

    info = {}
    for i in range(0, len(todo), 40):
        batch = todo[i : i + 40]
        d = get_json({
            "action": "query",
            "titles": "|".join("File:" + n for _, _, n in batch),
            "prop": "imageinfo",
            "iiprop": "url|extmetadata",
            "iiurlwidth": WIDTH,
        })
        norm = {x["from"]: x["to"] for x in d["query"].get("normalized", [])}
        for p in d["query"]["pages"]:
            info[p["title"]] = p
        for _, _, n in batch:
            t = norm.get("File:" + n, "File:" + n)
            info["File:" + n] = info.get(t, {"missing": True})
        time.sleep(1)

    missing = []
    for m, code, name in todo:
        p = info.get("File:" + name, {})
        if p.get("missing") or not p.get("imageinfo"):
            missing.append(f"{m}/{code}: {name}")
            continue
        ii = p["imageinfo"][0]
        meta = ii.get("extmetadata", {})
        raw = get_bytes(ii.get("thumburl") or ii["url"])
        img = Image.open(io.BytesIO(raw)).convert("RGBA")
        img.thumbnail((WIDTH, WIDTH))
        os.makedirs(os.path.join(OUT, m), exist_ok=True)
        rel = f"{m}/{code}.webp"
        img.save(os.path.join(OUT, rel), "WEBP", quality=82, method=6)
        index.setdefault(m, {})[code] = [{
            "file": rel,
            "title": plain(meta.get("ObjectName", {}).get("value")) or name.rsplit(".", 1)[0],
            "license": plain(meta.get("LicenseShortName", {}).get("value")) or "see source",
            "artist": plain(meta.get("Artist", {}).get("value"))[:120] or "Wikimedia Commons contributors",
            "source": ii.get("descriptionurl") or f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(name)}",
        }]
        print(f"  {rel:28s} {os.path.getsize(os.path.join(OUT, rel)) / 1024:.1f} KB  {index[m][code][0]['license']}")
        time.sleep(0.7)

    with open(index_path, "w") as fh:
        json.dump(index, fh, ensure_ascii=False, indent=1, sort_keys=True)
    if missing:
        print("Not found on Commons (check the names):\n  " + "\n  ".join(missing))
    total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
    print(f"knowledge/signs: {total / 1024:.0f} KB")


if __name__ == "__main__":
    main()
