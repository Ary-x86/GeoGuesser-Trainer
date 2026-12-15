"""Download the in-app soundtrack: "Neon Skylines" by Karl Casey @ White Bat Audio.

The music is free to use in projects with credit ("Music by Karl Casey @ White Bat Audio"),
but it may not be redistributed on its own, so the audio files are NOT in the git repo.
Run this once; tracks land in data/music/ and the app picks them up automatically.

    python3 scripts/fetch_music.py                 # all tracks
    python3 scripts/fetch_music.py --browser firefox   # pass cookies if YouTube asks you to sign in

Each track is looked up on YouTube Music and only accepted when the artist is Karl Casey.
If a lookup fails, the track is cut out of the full mix video instead.
Needs yt-dlp and ffmpeg on PATH.
"""
import argparse
import json
import os
import re
import subprocess
import sys

MIX = "https://www.youtube.com/watch?v=YrRhEWiHBjU"
TRACKS = [
    ("Millenia", "00:00:00"), ("The Last Phoenix", "00:02:50"), ("Anamorphic", "00:06:25"),
    ("Vintage", "00:10:15"), ("Cloud Surfer", "00:14:05"), ("New Dawn", "00:17:14"),
    ("Luminous", "00:20:21"), ("Iridium", "00:23:59"), ("Stargazing", "00:27:48"),
    ("Athena", "00:31:32"), ("Symbolic", "00:35:03"), ("Sunshine", "00:38:47"),
    ("Sakura", "00:43:04"), ("Lexicon", "00:46:58"), ("Light Years", "00:50:58"),
    ("Neon Glow", "00:55:25"), ("Quantum Leap", "00:59:42"), ("Aerial", "01:03:14"),
    ("Atmos", "01:07:20"), ("Delta City", "01:12:38"), ("Solo", "01:16:38"),
    ("1000 Years", "01:20:54"), ("White Tiger", "01:25:02"), ("Icarus", "01:29:25"),
    ("Calling You", "01:33:41"), ("Vice", "01:37:34"), ("Impala", "01:41:46"),
    ("Data", "01:45:19"), ("Absolution", "01:49:19"),
]
MIX_END = "01:53:20"
ARTIST = "Karl Casey"
CREDIT = "Music by Karl Casey @ White Bat Audio"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.environ.get("DATA_DIR", os.path.join(ROOT, "data")), "music")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def ytdlp(args, browser):
    cmd = ["yt-dlp", "--no-warnings"] + (["--cookies-from-browser", browser] if browser else []) + args
    return subprocess.run(cmd, capture_output=True, text=True)


def find_on_music(title, browser):
    q = f"https://music.youtube.com/search?q={ARTIST} {title}".replace(" ", "+") + "#songs"
    r = ytdlp(["--flat-playlist", "--playlist-end", "5", "--print", "%(id)s\t%(title)s", q], browser)
    for line in r.stdout.splitlines():
        vid, _, t = line.partition("\t")
        if t.strip().lower() != title.lower():
            continue
        meta = ytdlp(["--skip-download", "--print", "%(artist)s\t%(channel)s\t%(duration)s",
                      f"https://music.youtube.com/watch?v={vid}"], browser).stdout.strip()
        if ARTIST.lower() in meta.lower():
            return vid, meta
    return None, None


def secs(ts):
    h, m, s = (int(x) for x in ts.split(":"))
    return h * 3600 + m * 60 + s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--browser", default=None, help="browser to read YouTube cookies from (e.g. firefox)")
    ap.add_argument("--bitrate", default="112k")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    meta = []
    missing = []
    for i, (title, start) in enumerate(TRACKS, 1):
        name = f"{i:02d}-{slug(title)}"
        dst = os.path.join(OUT, name + ".opus")
        entry = {"file": name + ".opus", "title": title, "artist": "Karl Casey", "label": "White Bat Audio",
                 "album": "Neon Skylines (80's Synthwave mix)", "credit": CREDIT}
        if os.path.exists(dst):
            meta.append(entry)
            print(f"have  {title}")
            continue
        vid, info = find_on_music(title, a.browser)
        if vid:
            r = ytdlp(["-x", "--audio-format", "opus", "--audio-quality", a.bitrate, "-o",
                       os.path.join(OUT, name + ".%(ext)s"), f"https://music.youtube.com/watch?v={vid}"], a.browser)
            if r.returncode == 0 and os.path.exists(dst):
                entry["source"] = f"https://music.youtube.com/watch?v={vid}"
                meta.append(entry)
                print(f"ok    {title}  ({info})")
                continue
        missing.append((i, title, start))
        print(f"later {title}: not found on YouTube Music, will cut from the mix")

    if missing:
        mix = os.path.join(OUT, "_mix.opus")
        if not os.path.exists(mix):
            print("downloading full mix for the remaining tracks…")
            ytdlp(["-x", "--audio-format", "opus", "--audio-quality", a.bitrate, "-o",
                   os.path.join(OUT, "_mix.%(ext)s"), MIX], a.browser)
        starts = [s for _, s in TRACKS] + [MIX_END]
        for i, title, start in missing:
            end = starts[i]
            name = f"{i:02d}-{slug(title)}"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", str(secs(start)), "-to", str(secs(end)),
                            "-i", mix, "-c", "copy", os.path.join(OUT, name + ".opus")], check=False)
            meta.append({"file": name + ".opus", "title": title, "artist": "Karl Casey", "label": "White Bat Audio",
                         "album": "Neon Skylines (80's Synthwave mix)", "credit": CREDIT, "source": f"{MIX}&t={secs(start)}"})
            print(f"cut   {title}")
        if os.path.exists(mix):
            os.remove(mix)

    meta.sort(key=lambda m: m["file"])
    with open(os.path.join(OUT, "tracks.json"), "w", encoding="utf-8") as f:
        json.dump({"credit": CREDIT, "link": "https://www.youtube.com/@WhiteBatAudio", "tracks": meta}, f, indent=2)
    print(f"\n{len(meta)} tracks in {OUT}")


if __name__ == "__main__":
    sys.exit(main())
