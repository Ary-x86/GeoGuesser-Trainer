"""Georeference a world-map slide and read each country's colour.

usage: python georef.py fit <slide.png> <proj> <lon0> [crop x0,y0,x1,y1] [bg r,g,b;r,g,b]
       python georef.py colors <slide.png>         -> dominant colours
       python georef.py sample <slide.png> <fit.json> <legend.json> <out.json>
"""
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.optimize import minimize

COUNTRIES = __import__("os").path.join(__import__("os").path.dirname(__file__), "..", "..", "server", "assets", "countries-50m.json")

ROB = [  # lat, X, Y (Robinson table)
    (0, 1.0000, 0.0000), (5, 0.9986, 0.0620), (10, 0.9954, 0.1240), (15, 0.9900, 0.1860), (20, 0.9822, 0.2480),
    (25, 0.9730, 0.3100), (30, 0.9600, 0.3720), (35, 0.9427, 0.4340), (40, 0.9216, 0.4958), (45, 0.8962, 0.5571),
    (50, 0.8679, 0.6176), (55, 0.8350, 0.6769), (60, 0.7986, 0.7346), (65, 0.7597, 0.7903), (70, 0.7186, 0.8435),
    (75, 0.6732, 0.8936), (80, 0.6213, 0.9394), (85, 0.5722, 0.9761), (90, 0.5322, 1.0000)]
RL = np.array([r[0] for r in ROB]); RX = np.array([r[1] for r in ROB]); RY = np.array([r[2] for r in ROB])


def project(proj, lon, lat):
    lon = np.asarray(lon, float); lat = np.clip(np.asarray(lat, float), -89.5, 89.5)
    lam = np.radians(lon); phi = np.radians(lat)
    if proj == "miller":
        return lam, 1.25 * np.log(np.tan(np.pi / 4 + 0.4 * phi))
    if proj == "mercator":
        phi = np.clip(phi, -1.48, 1.48)
        return lam, np.log(np.tan(np.pi / 4 + phi / 2))
    if proj == "equi":
        return lam, phi
    if proj == "robinson":
        a = np.abs(lat)
        X = np.interp(a, RL, RX); Y = np.interp(a, RL, RY)
        return 0.8487 * X * lam, 1.3523 * Y * np.sign(lat)
    raise ValueError(proj)


def load_countries():
    fc = json.load(open(COUNTRIES))
    out = []
    for f in fc["features"]:
        g = f["geometry"]
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        out.append((f["properties"]["code"], f["properties"]["name"], f["properties"]["continent"], polys))
    return out


def rings_projected(polys, proj, lon0, skip_antarctica=True):
    res = []
    for poly in polys:
        ring = np.array(poly[0])
        lon = ring[:, 0] - lon0
        lon = (lon + 180) % 360 - 180
        # unwrap rings that cross the seam: move everything to the majority side
        if lon.max() - lon.min() > 300:
            side = 1 if (lon > 0).sum() >= (lon < 0).sum() else -1
            lon = np.where(side * lon < 0, lon + side * 360, lon)
        x, y = project(proj, lon, ring[:, 1])
        res.append((x, y))
    return res


def land_mask(img, bgs, crop):
    a = np.asarray(img).astype(int)
    m = np.ones(a.shape[:2], bool)
    for bg in bgs:
        m &= ~(np.abs(a - np.array(bg)).sum(-1) < 40)
    if crop:
        x0, y0, x1, y1 = crop
        cm = np.zeros_like(m); cm[y0:y1, x0:x1] = True
        m &= cm
    return m


def raster(projrings, params, size, scale=1.0):
    sx, sy, tx, ty = params
    W, H = size
    im = Image.new("1", (int(W * scale), int(H * scale)), 0)
    d = ImageDraw.Draw(im)
    for x, y in projrings:
        px = (x * sx + tx) * scale; py = (-y * sy + ty) * scale
        if len(px) > 2:
            d.polygon(list(zip(px.tolist(), py.tolist())), fill=1)
    return np.asarray(im)


def fit(slide, proj, lon0, crop=None, bgs=None, exclude=("AQ",)):
    import os
    if os.environ.get("WITH_AQ"): exclude = ()
    img = Image.open(slide).convert("RGB")
    W, H = img.size
    bgs = bgs or [(255, 255, 255)]
    lm = land_mask(img, bgs, crop)
    cs = load_countries()
    rings = []
    for code, name, cont, polys in cs:
        if code in exclude:
            continue
        rings += rings_projected(polys, proj, lon0)
    allx = np.concatenate([r[0] for r in rings]); ally = np.concatenate([r[1] for r in rings])
    ys, xs = np.nonzero(lm)
    # initial guess from bboxes (use percentiles to resist legend noise)
    X0, X1 = np.percentile(xs, 0.2), np.percentile(xs, 99.8)
    Y0, Y1 = np.percentile(ys, 0.2), np.percentile(ys, 99.8)
    sx = (X1 - X0) / (allx.max() - allx.min()); tx = X0 - allx.min() * sx
    sy = sx; ty = Y0 + ally.max() * sy
    s = 0.25
    small = np.asarray(Image.fromarray(lm).resize((int(W * s), int(H * s))))

    cropm = None
    if crop:
        cropm = np.zeros((H, W), bool); cropm[crop[1]:crop[3], crop[0]:crop[2]] = True

    def loss(p):
        r = raster(rings, p, (W, H), s)
        if cropm is not None:
            r = r & np.asarray(Image.fromarray(cropm).resize((r.shape[1], r.shape[0])))
        inter = (r & small).sum(); uni = (r | small).sum()
        return -inter / max(uni, 1)

    best = None
    for k in [0.9, 0.95, 1.0, 1.05, 1.1]:
        p0 = [sx * k, sy * k, tx, ty]
        r = minimize(loss, p0, method="Nelder-Mead", options={"xatol": 0.3, "fatol": 1e-4, "maxiter": 400,
                                                               "initial_simplex": None})
        if best is None or r.fun < best.fun:
            best = r
    # refine at higher res
    s = 0.5
    small = np.asarray(Image.fromarray(lm).resize((int(W * s), int(H * s))))
    best = minimize(loss, best.x, method="Nelder-Mead", options={"xatol": 0.1, "fatol": 1e-5, "maxiter": 300})
    return {"proj": proj, "lon0": lon0, "params": best.x.tolist(), "iou": -best.fun, "size": [W, H]}


def dominant(slide, n=24):
    a = np.asarray(Image.open(slide).convert("RGB")).reshape(-1, 3)
    q = (a // 8) * 8
    vals, counts = np.unique(q, axis=0, return_counts=True)
    order = np.argsort(-counts)[:n]
    for i in order:
        print(tuple(int(v) for v in vals[i]), counts[i])


def sample(slide, fitp, legend, erode=2):
    img = np.asarray(Image.open(slide).convert("RGB")).astype(int)
    H, W = img.shape[:2]
    names = list(legend.keys()); cols = np.array([legend[k] for k in names])
    cs = load_countries()
    out = {}
    from scipy.ndimage import binary_erosion
    for code, name, cont, polys in cs:
        rings = rings_projected(polys, fitp["proj"], fitp["lon0"])
        m = raster(rings, fitp["params"], (W, H), 1.0)
        if erode and m.sum() > 60:
            m2 = binary_erosion(m, iterations=erode)
            if m2.sum() > 10:
                m = m2
        px = img[m]
        if len(px) == 0:
            continue
        d = np.abs(px[:, None, :] - cols[None, :, :]).sum(-1)
        idx = d.argmin(1); ok = d.min(1) < 60
        cnt = {}
        for i in idx[ok]:
            cnt[names[i]] = cnt.get(names[i], 0) + 1
        tot = len(px)
        cnt = {k: round(v / tot, 3) for k, v in sorted(cnt.items(), key=lambda kv: -kv[1])}
        if code in out:  # merge features sharing a code (e.g. Australia + its outlying islands)
            prev = out[code]; P = prev["px"]
            keys = set(prev["fracs"]) | set(cnt)
            cnt = {k: round((prev["fracs"].get(k, 0) * P + cnt.get(k, 0) * tot) / (P + tot), 3) for k in keys}
            cnt = dict(sorted(cnt.items(), key=lambda kv: -kv[1]))
            tot = P + tot
            name = prev["name"] if P > len(px) else name
        out[code] = {"name": name, "px": int(tot), "fracs": cnt}
    return out


def overlay(slide, fitp, out_png):
    img = Image.open(slide).convert("RGB")
    W, H = img.size
    d = ImageDraw.Draw(img)
    sx, sy, tx, ty = fitp["params"]
    for code, name, cont, polys in load_countries():
        for x, y in rings_projected(polys, fitp["proj"], fitp["lon0"]):
            px = x * sx + tx; py = -y * sy + ty
            d.line(list(zip(px.tolist(), py.tolist())), fill=(0, 0, 0), width=1)
    img.save(out_png)


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "colors":
        dominant(sys.argv[2])
    elif cmd == "fit":
        crop = [int(v) for v in sys.argv[5].split(",")] if len(sys.argv) > 5 and sys.argv[5] != "-" else None
        bgs = [tuple(int(c) for c in b.split(",")) for b in sys.argv[6].split(";")] if len(sys.argv) > 6 else None
        r = fit(sys.argv[2], sys.argv[3], float(sys.argv[4]), crop, bgs)
        print(json.dumps(r))
    elif cmd == "overlay":
        overlay(sys.argv[2], json.loads(open(sys.argv[3]).read()), sys.argv[4])
    elif cmd == "sample":
        r = sample(sys.argv[2], json.load(open(sys.argv[3])), json.load(open(sys.argv[4])))
        json.dump(r, open(sys.argv[5], "w"), indent=0)
        print(len(r), "countries")
