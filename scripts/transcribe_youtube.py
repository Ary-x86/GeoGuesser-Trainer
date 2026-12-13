"""Download YouTube audio with yt-dlp and transcribe it with the Remote-Transcribe-STT
Groq pipeline (whisper-large-v3-turbo). Used for videos without usable captions.

Run with the STT repo's virtualenv so its dependencies (httpx) are available:

    "$STT_REPO/.venv/bin/python" scripts/transcribe_youtube.py <video-id> [...]

Env: STT_REPO (default: ~/Coding Projects/Remote-Transcribe-STT), OUT_DIR (default research/transcripts).
The Groq key is read by the STT app from its own .env; it is never printed here.
"""
import asyncio
import os
import subprocess
import sys
import tempfile
from pathlib import Path

STT_REPO = Path(os.environ.get("STT_REPO", Path.home() / "Coding Projects" / "Remote-Transcribe-STT"))
OUT_DIR = Path(os.environ.get("OUT_DIR", Path(__file__).resolve().parent.parent / "research" / "transcripts"))
sys.path.insert(0, str(STT_REPO))

from app import audio as audio_utils  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.engines.base import TranscribeOptions  # noqa: E402
from app.engines.groq import GroqEngine  # noqa: E402


async def transcribe(video_id: str, settings) -> Path:
    out = OUT_DIR / f"{video_id}.stt.txt"
    if out.exists():
        return out
    work = Path(tempfile.mkdtemp(prefix="yt-stt-"))
    subprocess.run(
        ["yt-dlp", "--cookies-from-browser", "firefox", "-f", "bestaudio", "-x", "--audio-format", "m4a",
         "-o", str(work / "src.%(ext)s"), f"https://www.youtube.com/watch?v={video_id}"],
        check=True, stdout=subprocess.DEVNULL,
    )
    src = next(work.glob("src.*"))
    flac = work / "audio.flac"
    await audio_utils.to_flac(src, flac)
    duration = float((await audio_utils.probe(flac))["duration"])
    engine = GroqEngine(settings.groq_api_key, settings.max_upload_bytes)
    options = TranscribeOptions(model=settings.default_model, language="en",
                                prompt="GeoGuessr tips: bollards, utility poles, Google car, license plates, meta.")
    if flac.stat().st_size <= settings.max_upload_bytes:
        text = (await engine.transcribe(flac, options)).text
    else:
        chunks = await audio_utils.split_for_upload(flac, duration, settings.max_upload_bytes,
                                                    float(settings.chunk_target_seconds),
                                                    settings.chunk_overlap_seconds, work)
        results = [(c, await engine.transcribe(c.path, options)) for c in chunks]
        text, _ = audio_utils.stitch(results)
    out.write_text(text, encoding="utf-8")
    return out


async def main(ids):
    settings = get_settings()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for vid in ids:
        try:
            p = await transcribe(vid, settings)
            print(f"ok   {vid} -> {p} ({len(p.read_text().split())} words)")
        except Exception as e:  # keep going on failures
            print(f"fail {vid}: {type(e).__name__}: {e}")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:]))
