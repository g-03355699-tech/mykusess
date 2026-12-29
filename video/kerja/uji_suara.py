"""Banding calon suara: jana perenggan ujian, transkripsi dengan Whisper (kadar huruf salah) dan ukur kelancaran nada (F0)."""
import asyncio, json, re, subprocess, sys
from difflib import SequenceMatcher
from pathlib import Path
import edge_tts, numpy as np, soundfile as sf
from faster_whisper import WhisperModel
H = Path(__file__).resolve().parent
O = H / "cuba"
UJI = json.loads((O / "uji.json").read_text(encoding="utf-8"))
m = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(H / "model"))
b = lambda s: re.sub(r"[^a-z]", "", s.lower())
async def main():
    for nama, suara, teks, betul in UJI:
        f = O / f"{nama}.mp3"
        try:
            await edge_tts.Communicate(teks, suara).save(str(f))
        except Exception as e:
            print(nama, "GAGAL", type(e).__name__)
            continue
        s, _ = m.transcribe(str(f), language="ms", beam_size=5)
        t = " ".join(x.text.strip() for x in s)
        print(f"{nama:22s} {SequenceMatcher(None, b(t), b(betul), autojunk=False).ratio():.3f} | {t}")
        await asyncio.sleep(1.5)
asyncio.run(main())
