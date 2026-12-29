"""Suara latar Bahasa Melayu (Microsoft Edge TTS, ms-MY-OsmanNeural; perlu internet) dan masa setiap perkataan. Keluaran: suara/NN.wav, suara/laporan.json.
Guna: suara.py <ffmpeg> [nombor ayat ...]; tanpa nombor, semua ayat dijana semula."""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts
import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
OUT = HERE / "suara"
FFMPEG = sys.argv[1]
SUARA, KADAR = "ms-MY-OsmanNeural", "+4%"


async def satu(i, teks):
    kom = edge_tts.Communicate(teks, SUARA, rate=KADAR, boundary="WordBoundary")
    audio, kata = b"", []
    async for c in kom.stream():
        if c["type"] == "audio":
            audio += c["data"]
        elif c["type"] == "WordBoundary":
            kata.append([c["offset"] / 1e7, c["duration"] / 1e7, c["text"]])
    mp3 = OUT / f"{i:02d}.mp3"
    mp3.write_bytes(audio)
    subprocess.run([FFMPEG, "-v", "error", "-y", "-i", str(mp3), "-ar", "48000", "-ac", "1", str(OUT / f"{i:02d}.wav")], check=True)
    mp3.unlink()
    x, r = sf.read(OUT / f"{i:02d}.wav")
    kuat = np.flatnonzero(np.abs(x) > 0.008)
    a, b = max(0, kuat[0] - int(.03 * r)), min(len(x), kuat[-1] + int(.12 * r))
    sf.write(OUT / f"{i:02d}.wav", x[a:b], r)
    return [i, round((b - a) / r, 3), [[round(max(0, s - a / r), 3), round(d, 3), t] for s, d, t in kata]]


async def semua():
    rows = json.loads((HERE / "skrip.json").read_text(encoding="utf-8"))
    pilih = {int(x) for x in sys.argv[2:]}
    lama = {h[0]: h for h in json.loads((OUT / "laporan.json").read_text(encoding="utf-8"))} if pilih else {}
    hasil = []
    for i, r in enumerate(rows):
        if pilih and i not in pilih:
            hasil.append(lama[i])
            continue
        for cuba in range(4):
            try:
                hasil.append(await satu(i, r[1]))
                break
            except edge_tts.exceptions.EdgeTTSException:
                if cuba == 3:
                    raise
                await asyncio.sleep(8 * (cuba + 1))
        await asyncio.sleep(1.2)
    (OUT / "laporan.json").write_text(json.dumps(hasil, ensure_ascii=False), encoding="utf-8")
    print("jumlah", round(sum(h[1] for h in hasil), 2))


asyncio.run(semua())
