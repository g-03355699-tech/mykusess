"""Semakan sebutan: transkripsi suara latar dengan Whisper (model berbilang bahasa) untuk dibandingkan dengan skrip."""
import json
import sys
from pathlib import Path

from faster_whisper import WhisperModel

HERE = Path(__file__).resolve().parent
rows = json.loads((HERE / "skrip.json").read_text(encoding="utf-8"))
m = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(HERE / "model"))
for i, r in enumerate(rows):
    seg, _ = m.transcribe(str(HERE / "suara" / f"{i:02d}.wav"), language="ms", beam_size=3)
    print(i, "|", r[2], "|", " ".join(s.text.strip() for s in seg))
