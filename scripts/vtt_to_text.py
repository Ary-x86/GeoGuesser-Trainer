"""Collapse YouTube auto-caption VTT files (rolling, duplicated lines) into plain text.

Usage: python -I scripts/vtt_to_text.py <file.vtt> [...]   -> writes <file>.txt next to each
"""
import re
import sys

TAG = re.compile(r"<[^>]+>")


def convert(path):
    out, last = [], None
    for line in open(path, encoding="utf-8", errors="ignore"):
        line = line.strip()
        if not line or line.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")) or "-->" in line or line.isdigit():
            continue
        line = TAG.sub("", line).replace("&nbsp;", " ").replace("&amp;", "&").strip()
        if not line or line == last or (out and out[-1].endswith(line)):
            continue
        out.append(line)
        last = line
    text = " ".join(out)
    text = re.sub(r"\s+", " ", text)
    dst = re.sub(r"\.vtt$", ".txt", path)
    open(dst, "w", encoding="utf-8").write(text)
    return dst, len(text.split())


if __name__ == "__main__":
    for p in sys.argv[1:]:
        d, n = convert(p)
        print(f"{n:6d} words  {d}")
