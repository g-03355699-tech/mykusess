"""Garis masa 120 saat daripada tempoh suara, pemetaan kata kapsyen, ikon jubin dan kod QR. Keluaran: data.js, garis.json."""
import io
import json
import re
from pathlib import Path

import segno

HERE = Path(__file__).resolve().parent
skrip = json.loads((HERE / "skrip.json").read_text(encoding="utf-8"))
lap = json.loads((HERE / "suara/laporan.json").read_text(encoding="utf-8"))
TEMPOH, HUJUNG = 120.0, 4.2
MULA = {"s1": 1.35}                      # jeda sebelum ayat pertama setiap babak (tajuk masuk dahulu)
ANTARA = {(5, 6): .30, (6, 7): .42, (7, 8): .42, (8, 9): .40}

suara, n = sum(x[1] for x in lap), len(skrip)
babak = [r[0] for r in skrip]
bil_babak = len(dict.fromkeys(babak))
tetap = MULA["s1"] + sum(ANTARA.values()) + HUJUNG
jeda_dalam = sum(1 for i in range(1, n) if babak[i] == babak[i - 1] and (i - 1, i) not in ANTARA)
baki = TEMPOH - suara - tetap
unit = baki / ((bil_babak - 1) * 2.6 + jeda_dalam)      # permulaan babak 2.6 kali jeda antara ayat
t, ayat, scenes = 0.0, [], []
for i, (b, _, kap) in enumerate(skrip):
    if i == 0 or b != babak[i - 1]:
        if i:
            t += unit * .6
            scenes[-1][2] = round(t, 3)
        scenes.append([b, round(t, 3), 0])
        t += MULA.get(b, unit * 2.0)
    else:
        t += ANTARA.get((i - 1, i), unit)
    ayat.append([round(t, 3), round(t + lap[i][1], 3)])
    t += lap[i][1]
scenes[-1][2] = TEMPOH
print("unit jeda", round(unit, 3), "tamat suara", round(t, 2))

bersih = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
SUBS = []
for i, (b, _, kap) in enumerate(skrip):
    mula, tamat = ayat[i]
    tutur = [[mula + s, bersih(w)] for s, _, w in lap[i][2]]
    kata, j, masa = kap.split(" "), 0, []
    for q, k in enumerate(kata):
        c = bersih(k)
        pas = next((x for x in range(j, len(tutur)) if tutur[x][1] == c), None)
        if pas is not None and pas - j <= 6:
            masa.append(tutur[pas][0]); j = pas + 1
        else:
            masa.append(tutur[min(j, len(tutur) - 1)][0]); j += 1
    masa = [max(masa[:q + 1]) for q in range(len(masa))]
    SUBS.append([mula, tamat, kap, [round(m, 3) for m in masa]])
# ayat pendek senarai kategori kekal sebagai satu kapsyen yang bertambah
AP = [[a, b] for a, b in ayat]
penuh = "Pengurusan sekolah, kurikulum, kokurikulum, dan hal ehwal murid."
masa = [m for i in (6, 7, 8, 9) for m in SUBS[i][3]]
SUBS[6:10] = [[ayat[6][0], ayat[9][1], penuh, masa]]

KATA = [[[round(ayat[i][0] + s, 3), bersih(w)] for s, _, w in lap[i][2]] for i in range(n)]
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
(HERE / "garis.json").write_text(json.dumps({"scenes": scenes, "ayat": ayat, "kata": KATA}), encoding="utf-8")
(HERE / "data.js").write_text("const SCENES=" + json.dumps(scenes) + ";\nconst AYAT=" + json.dumps(ayat) + ";\nconst KATA=" + json.dumps(KATA) + ";\nconst SUBS=" + json.dumps(SUBS, ensure_ascii=False)
                              + ";\nconst JUBIN=" + json.dumps(jubin, ensure_ascii=False) + ";\nconst QR=" + json.dumps(f.getvalue().decode()) + ";\n", encoding="utf-8")
print(scenes)
print(len(jubin), list(jubin))
