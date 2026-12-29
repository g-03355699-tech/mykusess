"""Garis masa 120 saat daripada tempoh suara, masa kata kapsyen, ikon jubin dan kod QR. Guna: bina_data.py <folder suara>. Keluaran: data.js, garis.json."""
import io
import json
import re
import sys
from pathlib import Path

import segno

HERE = Path(__file__).resolve().parent
SUARA = sys.argv[1]                      # folder suara, cth suara-yasmin
skrip = json.loads((HERE / "skrip.json").read_text(encoding="utf-8"))
lap = json.loads((HERE / SUARA / "laporan.json").read_text(encoding="utf-8"))      # [ayat, tempoh, [masa kata], _, jeda asal]
TEMPOH, HUJUNG, MULA1 = 120.0, 4.0, 1.2
SENARAI = {5, 6, 7, 8}                   # antara butiran senarai kategori: jeda asal suara sahaja (dengan sedikit ruang)
n = len(skrip)
babak = [r[0] for r in skrip]
bil = len(dict.fromkeys(babak))
asal = [min(.3, max(0, x[4] or 0)) for x in lap]      # jeda senyap yang panjang dipendekkan
suara = sum(x[1] for x in lap) + sum(asal)
dalam = sum(1 for i in range(1, n) if babak[i] == babak[i - 1] and i - 1 not in SENARAI)
baki = TEMPOH - suara - MULA1 - HUJUNG - .12 * len(SENARAI)
unit = min(.75, max(.12, baki / ((bil - 1) * 2.4 + dalam)))
HUJUNG += max(0, baki - unit * ((bil - 1) * 2.4 + dalam))
t, letak, scenes = 0.0, [], []
for i, b in enumerate(babak):
    if i == 0 or b != babak[i - 1]:
        if i:
            t += unit * .6
            scenes[-1][2] = round(t, 3)
        scenes.append([b, round(t, 3), 0])
        t += MULA1 if i == 0 else unit * 1.8
    else:
        t += asal[i - 1] + (.12 if i - 1 in SENARAI else unit)
    letak.append(round(t, 3))
    t += lap[i][1]
scenes[-1][2] = TEMPOH
assert t < TEMPOH - 1.5, f"suara tamat pada {t:.1f} s: pendekkan skrip atau naikkan kadar"
print(SUARA, "unit jeda", round(unit, 3), "tamat suara", round(t, 2))

bersih = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
ayat = [[round(letak[i] + lap[i][2][0], 3), round(letak[i] + lap[i][1] - .1, 3)] for i in range(n)]
SUBS = [[*ayat[i], skrip[i][1], [round(letak[i] + m, 3) for m in lap[i][2]]] for i in range(n)]
SUBS[6:10] = [[ayat[6][0], ayat[9][1], "Pengurusan sekolah, kurikulum, kokurikulum, dan hal ehwal murid.", [m for i in (6, 7, 8, 9) for m in SUBS[i][3]]]]
KATA = [[[round(letak[i] + m, 3), bersih(w)] for m, w in zip(lap[i][2], skrip[i][1].split(" "))] for i in range(n)]
cfg = (HERE.parents[1] / "public/config.js").read_text(encoding="utf-8")
jubin = {}
for m in re.finditer(r'id: "(\w+)", nama: "([^"]+)",(?: namaLama: \[[^\]]*\],)? ikon: "([\w-]+)", warna: "(#\w+)"', cfg):
    jubin[m[1]] = {"nama": m[2], "ikon": m[3], "warna": m[4]}
IK = Path(HERE / "ikon")
for v in jubin.values():
    s = (IK / (v["ikon"] + ".svg")).read_text(encoding="utf-8")
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    v["svg"] = re.sub(r"\s+", " ", s).replace("currentColor", v["warna"])
f = io.BytesIO()
segno.make("https://mykusess.web.app", error="m").save(f, kind="svg", border=0, scale=10, dark="#2b2d5b", xmldecl=False, svgns=True)
(HERE / "garis.json").write_text(json.dumps({"scenes": scenes, "ayat": ayat, "letak": letak, "kata": KATA, "suara": SUARA}), encoding="utf-8")
(HERE / "data.js").write_text("const SCENES=" + json.dumps(scenes) + ";\nconst AYAT=" + json.dumps(ayat) + ";\nconst KATA=" + json.dumps(KATA) + ";\nconst SUBS=" + json.dumps(SUBS, ensure_ascii=False)
                              + ";\nconst JUBIN=" + json.dumps(jubin, ensure_ascii=False) + ";\nconst QR=" + json.dumps(f.getvalue().decode()) + ";\n", encoding="utf-8")
print(scenes)
print(len(jubin), list(jubin))
