"""Uji ejaan sebutan: uji_nama.py <suara> <teks> [teks ...]"""
import asyncio, sys, edge_tts
from pathlib import Path
from faster_whisper import WhisperModel
H = Path(__file__).resolve().parent
m = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(H / "model"))
async def main():
    for i, t in enumerate(sys.argv[2:]):
        f = H / "cuba" / f"u{i}.mp3"
        for cuba in range(5):
            try:
                await edge_tts.Communicate(t, sys.argv[1]).save(str(f)); break
            except edge_tts.exceptions.EdgeTTSException:
                await asyncio.sleep(12)
        else:
            print(t, "GAGAL"); continue
        print(t, "|", " / ".join(" ".join(x.text.strip() for x in m.transcribe(str(f), language=l, beam_size=5)[0]) for l in ("ms", "en")), flush=True)
        await asyncio.sleep(3)
asyncio.run(main())
