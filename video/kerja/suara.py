"""Suara latar Bahasa Melayu (Edge TTS, perlu internet). Setiap babak dijana sebagai SATU perenggan supaya nadanya bersambung, kemudian dipotong pada jeda antara ayat.
Guna: suara.py <ffmpeg> <nama folder suara> <suara Edge> [kadar]. Keluaran: <folder>/NN.wav (satu ayat) dan laporan.json (masa setiap kata kapsyen)."""
import asyncio
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import edge_tts
import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
FFMPEG, FOLDER, SUARA = sys.argv[1:4]
KADAR = sys.argv[4] if len(sys.argv) > 4 else "+0%"
OUT = HERE / FOLDER
OUT.mkdir(exist_ok=True)
# ejaan untuk disebut (kapsyen kekal dengan ejaan asal)
SEBUT = json.loads((HERE / "sebutan.json").read_text(encoding="utf-8")).get(SUARA, {})
bersih = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())


def sebut(teks):
    for a, b in SEBUT.items():
        teks = teks.replace(a, b)
    return teks


async def perenggan(teks):
    """Audio dan masa token bagi satu perenggan; disimpan supaya larian yang terputus boleh disambung."""
    kunci = hashlib.sha1(f"{SUARA}|{KADAR}|{teks}".encode()).hexdigest()[:12]
    simpan = HERE / "suara-cache" / kunci
    if simpan.with_suffix(".json").exists():
        return simpan.with_suffix(".mp3").read_bytes(), json.loads(simpan.with_suffix(".json").read_text(encoding="utf-8"))
    audio, kata = await muat(teks)
    simpan.parent.mkdir(exist_ok=True)
    simpan.with_suffix(".mp3").write_bytes(audio)
    simpan.with_suffix(".json").write_text(json.dumps(kata, ensure_ascii=False), encoding="utf-8")
    await asyncio.sleep(4)
    return audio, kata


async def muat(teks):
    for cuba in range(7):
        try:
            audio, kata = b"", []
            async for c in edge_tts.Communicate(teks, SUARA, rate=KADAR, boundary="WordBoundary").stream():
                if c["type"] == "audio":
                    audio += c["data"]
                elif c["type"] == "WordBoundary":
                    kata.append([c["offset"] / 1e7, (c["offset"] + c["duration"]) / 1e7, c["text"]])
            return audio, kata
        except edge_tts.exceptions.EdgeTTSException:
            if cuba == 6:
                raise
            await asyncio.sleep(12 + 8 * cuba)


async def semua():
    rows = json.loads((HERE / "skrip.json").read_text(encoding="utf-8"))
    laporan = []
    for b in dict.fromkeys(r[0] for r in rows):
        nombor = [i for i, r in enumerate(rows) if r[0] == b]
        print(b, flush=True)
        audio, kata = await perenggan(" ".join(sebut(rows[i][1]) for i in nombor))
        (OUT / "p.mp3").write_bytes(audio)
        subprocess.run([FFMPEG, "-v", "error", "-y", "-i", str(OUT / "p.mp3"), "-ar", "48000", "-ac", "1", str(OUT / "p.wav")], check=True)
        x, r = sf.read(OUT / "p.wav")
        # padankan huruf: setiap kata kapsyen → token pertama yang meliputi huruf pertamanya
        had, posisi = [], 0
        for s, e, w in kata:
            n = len(bersih(w))
            had.append([posisi, posisi + n, s, e])
            posisi += n
        ayat, q = [], 0
        for i in nombor:
            masa = []
            for k in rows[i][1].split(" "):
                n = len(bersih(sebut(k)))
                h = next((h for h in had if h[0] <= q < h[1]), had[-1])
                g = next((h for h in had if h[0] < q + max(1, n) <= h[1]), had[-1])
                masa.append([h[2], g[3]])
                q += n
            ayat.append(masa)
        if abs(q - posisi) > 2:
            print("AMARAN padanan huruf", b, q, posisi)
        tenaga = np.convolve(x ** 2, np.ones(480) / 480, "same")
        potong = [0]
        for a, c in zip(ayat, ayat[1:]):
            s, e = int((a[-1][1] - .10) * r), int((c[0][0] + .06) * r)
            potong.append(s + int(np.argmin(tenaga[s:max(s + 1, e)])))
        potong.append(len(x))
        for j, i in enumerate(nombor):
            y = x[potong[j]:potong[j + 1]]
            kuat = np.flatnonzero(np.abs(y) > .006)
            a, z = max(0, kuat[0] - int(.04 * r)), min(len(y), kuat[-1] + int(.16 * r))
            y = y[a:z].copy()
            f = int(.012 * r)
            y[:f] *= np.linspace(0, 1, f)
            y[-3 * f:] *= np.linspace(1, 0, 3 * f)
            sf.write(OUT / f"{i:02d}.wav", y, r)
            mula = potong[j] + a
            laporan.append([i, round(len(y) / r, 3), [round(max(0, s - mula / r), 3) for s, _ in ayat[j]], round((mula) / r, 3)])
    for f in ("p.mp3", "p.wav"):
        (OUT / f).unlink()
    # jeda asal antara ayat dalam babak yang sama (saat)
    for a, c in zip(laporan, laporan[1:]):
        a.append(round(c[3] - a[3] - a[1], 3) if rows[a[0]][0] == rows[c[0]][0] else None)
    laporan[-1].append(None)
    (OUT / "laporan.json").write_text(json.dumps(laporan), encoding="utf-8")
    print(SUARA, "jumlah", round(sum(h[1] for h in laporan), 2), "jeda asal", [h[4] for h in laporan])


asyncio.run(semua())
