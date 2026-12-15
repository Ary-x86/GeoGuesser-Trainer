#!/usr/bin/env python3
"""
Build web/public/geo/world-paths.json: pre-projected SVG paths for the reasoning map.

Equal Earth projection, 1000 px wide, simplified to ~0.35 px. Countries come from
server/assets/countries-50m.json (Natural Earth 1:50m); the United States and Canada are
replaced by their states/provinces (Natural Earth 1:50m admin-1) because several reference
maps (yellow plates, front plates, stop-sign text) split them.

Usage:
  python3 scripts/build_geo.py --admin1 path/to/ne_50m_admin_1_states_provinces.geojson

The admin-1 file is the Natural Earth "Admin 1 – States, Provinces" 1:50m layer (public domain):
https://www.naturalearthdata.com/downloads/50m-cultural-vectors/
"""
import argparse
import json
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COUNTRIES = os.path.join(ROOT, "server", "assets", "countries-50m.json")
OUT = os.path.join(ROOT, "web", "public", "geo", "world-paths.json")

A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
M = math.sqrt(3) / 2
WIDTH = 1000.0
XMAX = 2 * math.sqrt(3) * math.pi / (3 * A1)
S = (WIDTH / 2) / XMAX
LAT_TOP, LAT_BOTTOM = 83.8, -56.5
TOL = 0.35  # px
SPLIT_BY_SUBDIVISION = {"US", "CA"}


def ee(lon, lat):
    lam, phi = math.radians(lon), math.radians(lat)
    th = math.asin(M * math.sin(phi))
    t2 = th * th
    t6 = t2 * t2 * t2
    x = 2 * math.sqrt(3) * lam * math.cos(th) / (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1))
    y = A4 * t6 * t2 * th + A3 * t6 * th + A2 * t2 * th + A1 * th
    return x, y


_, Y_TOP = ee(0, LAT_TOP)
_, Y_BOTTOM = ee(0, LAT_BOTTOM)
HEIGHT = round((Y_TOP - Y_BOTTOM) * S, 1)


def proj(lon, lat):
    lat = max(min(lat, 89.9), -89.9)
    x, y = ee(lon, lat)
    return (x * S + WIDTH / 2, (Y_TOP - y) * S)


def dp(points, tol):
    """Douglas-Peucker, iterative."""
    if len(points) < 4:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]
        bx, by = points[b]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy) or 1e-9
        best, idx = -1.0, -1
        for i in range(a + 1, b):
            px, py = points[i]
            d = abs(dy * px - dx * py + bx * ay - by * ax) / norm if (dx or dy) else math.hypot(px - ax, py - ay)
            if d > best:
                best, idx = d, i
        if best > tol and idx > 0:
            keep[idx] = True
            stack.append((a, idx))
            stack.append((idx, b))
    return [p for p, k in zip(points, keep) if k]


def ring_area(pts):
    s = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        s += x1 * y2 - x2 * y1
    return s / 2


def ring_centroid(pts):
    a = ring_area(pts)
    if abs(a) < 1e-9:
        xs, ys = zip(*pts)
        return sum(xs) / len(xs), sum(ys) / len(ys)
    cx = cy = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        f = x1 * y2 - x2 * y1
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    return cx / (6 * a), cy / (6 * a)


def polygons(geom):
    if geom is None:
        return []
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    return []


def split_dateline(ring):
    """Rings crossing the antimeridian get their far-side points pinned to ±180 (good enough at this scale)."""
    lons = [p[0] for p in ring]
    if max(lons) - min(lons) < 300:
        return ring
    side = 1 if sum(1 for x in lons if x > 0) >= len(lons) / 2 else -1
    return [[(180 * side if (x * side) < 0 else x), y] for x, y in ring]


def build_feature(geoms):
    """geoms: list of GeoJSON geometries for one code → (path d, centroid, bbox, area)."""
    rings_out = []
    total_area = 0.0
    biggest = (0.0, None)
    for g in geoms:
        for poly in polygons(g):
            for ri, ring in enumerate(poly):
                if len(ring) < 4:
                    continue
                pts = [proj(lon, lat) for lon, lat in split_dateline(ring) if lat >= LAT_BOTTOM - 2]
                if len(pts) < 4:
                    continue
                simp = dp(pts, TOL)
                if len(simp) < 4:
                    continue
                area = abs(ring_area(simp))
                if ri == 0:
                    total_area += area
                    if area > biggest[0]:
                        biggest = (area, simp)
                rings_out.append((area, ri, simp))
    if not rings_out:
        # Too small to draw at this scale (Monaco, Liechtenstein…): keep a point so it gets a dot marker.
        pts = [proj(lon, lat) for g in geoms for poly in polygons(g) for ring in poly[:1] for lon, lat in ring]
        if not pts:
            return None
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        return {"d": "", "c": [round(cx, 1), round(cy, 1)], "b": [round(cx, 1), round(cy, 1), round(cx, 1), round(cy, 1)], "a": 0}
    # Drop specks, but never the biggest ring.
    keep = [r for r in rings_out if r[0] >= 0.25 or r[2] is biggest[1]]
    parts = []
    xs, ys = [], []
    for _, _, simp in keep:
        parts.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in simp) + "Z")
        xs += [p[0] for p in simp]
        ys += [p[1] for p in simp]
    cx, cy = ring_centroid(biggest[1]) if biggest[1] else (sum(xs) / len(xs), sum(ys) / len(ys))
    return {
        "d": "".join(parts),
        "c": [round(cx, 1), round(cy, 1)],
        "b": [round(min(xs), 1), round(min(ys), 1), round(max(xs), 1), round(max(ys), 1)],
        "a": round(total_area, 1),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--admin1", required=True, help="Natural Earth 1:50m admin-1 GeoJSON")
    args = ap.parse_args()

    countries = json.load(open(COUNTRIES))["features"]
    by_code = {}
    names = {}
    for f in countries:
        p = f["properties"]
        code = p.get("code")
        if not code or code in ("AQ", "-99") or len(code) != 2:
            continue
        by_code.setdefault(code, []).append(f["geometry"])
        names.setdefault(code, p.get("name"))

    admin1 = json.load(open(args.admin1))["features"]
    subs = {}
    sub_names = {}
    for f in admin1:
        p = f["properties"]
        iso = p.get("iso_a2")
        code = p.get("iso_3166_2") or ""
        if iso not in SPLIT_BY_SUBDIVISION or not code.startswith(iso + "-"):
            continue
        subs.setdefault(code, []).append(f["geometry"])
        sub_names[code] = p.get("name")

    feats = []
    for code in sorted(by_code):
        if code in SPLIT_BY_SUBDIVISION and any(k.startswith(code + "-") for k in subs):
            continue
        r = build_feature(by_code[code])
        if r:
            feats.append({"code": code, "name": names[code], **r})
    for code in sorted(subs):
        r = build_feature(subs[code])
        if r:
            feats.append({"code": code, "name": sub_names[code], "parent": code[:2], **r})

    # Countries we split still need a name and a centroid for labels and the outline.
    parents = {}
    for code in SPLIT_BY_SUBDIVISION:
        if code in by_code:
            r = build_feature(by_code[code])
            if r:
                parents[code] = {"name": names[code], "c": r["c"], "b": r["b"], "a": r["a"], "outline": r["d"]}

    out = {
        "projection": "Equal Earth",
        "width": WIDTH,
        "height": HEIGHT,
        "source": "Natural Earth 1:50m (public domain)",
        "features": feats,
        "parents": parents,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    print(f"{len(feats)} shapes, {WIDTH:.0f}x{HEIGHT}, {os.path.getsize(OUT) / 1024:.0f} KB → {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    main()
