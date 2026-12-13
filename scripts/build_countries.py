"""Strip Natural Earth admin-0 GeoJSON down to what the app needs.

Usage: python -I scripts/build_countries.py <ne_50m.geojson> <out.json> [precision]
Natural Earth is public domain (naturalearthdata.com).
"""
import json
import sys


def rnd(coords, p):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], p), round(coords[1], p)]
    return [rnd(c, p) for c in coords]


def main():
    src, out = sys.argv[1], sys.argv[2]
    p = int(sys.argv[3]) if len(sys.argv) > 3 else 3
    data = json.load(open(src, encoding="utf-8"))
    feats = []
    for f in data["features"]:
        pr = f["properties"]
        code = pr.get("ISO_A2_EH") or pr.get("ISO_A2")
        if not code or code == "-99":
            code = (pr.get("ADM0_A3") or "")[:2]
        feats.append({
            "type": "Feature",
            "properties": {
                "code": code.upper(),
                "name": pr.get("NAME_EN") or pr.get("NAME"),
                "continent": pr.get("CONTINENT"),
                "subregion": pr.get("SUBREGION"),
            },
            "geometry": {"type": f["geometry"]["type"], "coordinates": rnd(f["geometry"]["coordinates"], p)},
        })
    json.dump({"type": "FeatureCollection", "features": feats}, open(out, "w", encoding="utf-8"), separators=(",", ":"))
    print(len(feats), "features")


if __name__ == "__main__":
    main()
