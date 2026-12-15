"""Download zi8gzag's "Most Useful Maps 2026" slides and turn them into images for the Maps page.

The slides belong to zi8gzag (https://www.youtube.com/@zi8gzag) and are shared publicly on Google Slides,
so they are fetched on your machine instead of being stored in this repository.

    python3 scripts/fetch_maps.py                      # download the public deck
    python3 scripts/fetch_maps.py --pdf ~/Downloads/Most\\ Useful\\ Maps\\ 2026.pdf   # use a PDF you already have

Needs pdftoppm (poppler-utils) and Pillow. Writes data/maps/slide-01.webp … slide-20.webp.
"""
import argparse
import glob
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request

DECK = "1XejTARQG_Y1fMEktkxFSpq2gB_7QnZQIpFB_Uxuw1jo"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.environ.get("DATA_DIR", os.path.join(ROOT, "data")), "maps")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", help="use this local PDF instead of downloading")
    ap.add_argument("--dpi", type=int, default=160)
    a = ap.parse_args()
    try:
        from PIL import Image
    except ImportError:
        sys.exit("Pillow is required: pip install pillow")
    if not shutil.which("pdftoppm"):
        sys.exit("pdftoppm is required (poppler-utils).")
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        pdf = a.pdf
        if not pdf:
            pdf = os.path.join(tmp, "maps.pdf")
            url = f"https://docs.google.com/presentation/d/{DECK}/export/pdf"
            print("downloading", url)
            req = urllib.request.Request(url, headers={"User-Agent": "GeoTrainer/1.0"})
            with urllib.request.urlopen(req, timeout=120) as r, open(pdf, "wb") as f:
                shutil.copyfileobj(r, f)
        subprocess.run(["pdftoppm", "-r", str(a.dpi), "-png", pdf, os.path.join(tmp, "s")], check=True,
                       stderr=subprocess.DEVNULL)
        pages = sorted(glob.glob(os.path.join(tmp, "s-*.png")))
        for i, p in enumerate(pages, 1):
            im = Image.open(p).convert("RGB")
            im.save(os.path.join(OUT, f"slide-{i:02d}.webp"), "WEBP", quality=82, method=6)
            im.thumbnail((480, 270))
            im.save(os.path.join(OUT, f"slide-{i:02d}.thumb.webp"), "WEBP", quality=75, method=6)
        print(f"{len(pages)} slides -> {OUT}")


if __name__ == "__main__":
    main()
