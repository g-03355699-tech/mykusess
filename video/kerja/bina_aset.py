"""Ilustrasi 2.5D (telefon, tablet, komputer riba, sekolah, asrama) dan lukisan rata, dengan alat lukis yang sama seperti video Murai. Keluaran: aset.js."""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "lukis"))
import objek as o  # noqa: E402
from iso import INK, Drawing  # noqa: E402

RED, PUTIH = "#e2464f", "#ffffff"


def eksport(d, pad=10):
    x0, y0, x1, y1 = d.box2[0] - pad, d.box2[1] - pad, d.box2[2] + pad, d.box2[3] + pad
    w, h = x1 - x0, y1 - y0
    return {"w": round(w, 1), "h": round(h, 1), "o": [x0, y0],
            "svg": f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {w:.1f} {h:.1f}" width="{w:.1f}" height="{h:.1f}">{d.body()}</svg>'}


def skrin(d, hasil, x, y, z, w, h, px):
    """matriks CSS bagi satah skrin (px = lebar kandungan dalam piksel)"""
    m = [float(v) for v in re.findall(r"-?[\d.]+(?:e-?\d+)?", d.plane(x, y, z, "front"))]
    k = w / px
    ox, oy = hasil["o"]
    hasil["m"] = [m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] - ox, m[5] - oy]
    hasil["px"], hasil["py"] = px, round(px * h / w)
    return hasil


def telefon(view, w=40, tall=82, k=8.2, px=390):
    d = Drawing(view, k)

    def kaca():
        return d.face([(2.4, 5, 3), (w - 2.4, 5, 3), (w - 2.4, 5, tall - 3), (2.4, 5, tall - 3)], "#ffffff", 1)
    d.box(0, 0, 0, w, 5, tall, "#565d92", decor=kaca)
    return skrin(d, eksport(d), 2.4, 5, tall - 3, w - 4.8, tall - 6, px)


def riba(k=4.6):
    d = Drawing("R", k)
    o.laptop(d, 0, 0)
    return skrin(d, eksport(d), 4, 3, 101, 142, 90, 1366)


def tingkap(d, x0, y, z0, kolum, baris, dx, dz, w, h, warna="#8fc4ff"):
    s = ""
    for r in range(baris):
        for c in range(kolum):
            a, b = x0 + c * dx, z0 + r * dz
            s += d.face([(a, y, b), (a + w, y, b), (a + w, y, b + h), (a, y, b + h)], warna, .9)
    return s


def sekolah(k=3.6):
    d = Drawing("R", k)
    d.box(-12, -10, -4, 172, 78, 0, "#bfe8d3")
    d.box(0, 0, 0, 160, 34, 46, "#fff1dc", decor=lambda: tingkap(d, 8, 34, 8, 4, 2, 13, 19, 9, 11) + tingkap(d, 102, 34, 8, 4, 2, 13, 19, 9, 11))
    d.box(-3, -3, 46, 163, 37, 52, "#e2464f")

    def muka():
        s = d.face([(70, 44, 0), (90, 44, 0), (90, 44, 19), (70, 44, 19)], "#8a5a3c", 1.1)
        s += tingkap(d, 64, 44, 26, 3, 1, 12, 0, 8, 12)
        return s + d.text3(80, 44, 46, "SEKOLAH", 8.4, INK, "front")
    d.box(60, 0, 0, 100, 44, 58, "#ffffff", decor=muka)
    d.box(57, -3, 58, 103, 47, 64, "#e2464f")
    d.cyl(140, 62, 0, 1.4, 62, "#8f96c4", width=1.1)
    d.add((140, 62, 40, 166, 62.1, 62), d.face([(141, 62, 44), (164, 62, 44), (164, 62, 60), (141, 62, 60)], "#ffcf5c", 1.2))
    return eksport(d)


def asrama(k=3.8):
    d = Drawing("R", k)
    d.box(-10, -8, -4, 130, 66, 0, "#a9d8c4")
    d.box(0, 0, 0, 120, 36, 72, "#e6e3ff", decor=lambda: tingkap(d, 8, 36, 28, 7, 2, 15.4, 21, 10, 12, "#ffe08a")
          + tingkap(d, 8, 36, 8, 3, 1, 15.4, 0, 10, 12, "#ffe08a") + tingkap(d, 85, 36, 8, 2, 1, 15.4, 0, 10, 12, "#ffe08a")
          + d.face([(56, 36, 0), (72, 36, 0), (72, 36, 20), (56, 36, 20)], "#4a67e8", 1.1))
    d.box(-3, -3, 72, 123, 39, 78, "#565d92")
    d.box(46, 36, 21, 82, 46, 24, "#ff9a4d", width=1.4)
    return eksport(d)


def rata(w, h, isi):
    return {"w": w, "h": h, "svg": f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{isi}</svg>'}


G = f'stroke="{INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"'
BAR = '<rect x="{}" y="{}" width="{}" height="11" rx="5.5" fill="{}"/>'
dokumen = lambda warna, label: rata(190, 236, f'<path d="M10 24Q10 8 26 8H124L180 62V212Q180 228 164 228H26Q10 228 10 212Z" fill="#fff" {G}/><path d="M124 8V50Q124 62 136 62H180" fill="#e6e3ff" {G}/>'
                                    + "".join(BAR.format(34, 88 + i * 24, 122 - (i % 3) * 26, "#d9dcef") for i in range(3))
                                    + f'<rect x="30" y="164" width="130" height="44" rx="14" fill="{warna}"/><text x="95" y="196" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="29" fill="#fff">{label}</text>')
petak = "".join(f'<rect x="{32 + c * 44}" y="{98 + r * 38}" width="34" height="28" rx="8" fill="{["#ffcf5c", "#7fd6b0", "#8f9bff", "#ff9a8a", "#d9dcef"][(r * 2 + c * 3) % 5]}"/>' for r in range(4) for c in range(5))
kalendar = rata(280, 270, f'<rect x="10" y="26" width="260" height="234" rx="26" fill="#fff" {G}/><path d="M10 80V52Q10 26 36 26H244Q270 26 270 52V80Z" fill="#e2464f" {G}/><path d="M76 10V42M204 10V42" {G} stroke-width="12"/>{petak}')
folder = rata(250, 200, f'<path d="M10 40Q10 20 30 20H94L118 46H220Q240 46 240 66V170Q240 190 220 190H30Q10 190 10 170Z" fill="#ffcf5c" {G}/><path d="M10 84H240V170Q240 190 220 190H30Q10 190 10 170Z" fill="#ffe08a" {G}/>'
              f'<text x="125" y="158" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="64" fill="{INK}">?</text>')
piala = rata(300, 340, f'<path d="M70 60H24Q18 150 92 158M230 60H276Q282 150 208 158" fill="none" stroke="{INK}" stroke-width="27" stroke-linecap="round"/><path d="M70 60H24Q18 150 92 158M230 60H276Q282 150 208 158" fill="none" stroke="#ffcf5c" stroke-width="14" stroke-linecap="round"/>'
             f'<path d="M66 28H234V112Q234 206 150 212Q66 206 66 112Z" fill="#ffcf5c" {G} stroke-width="7"/><path d="M92 46V112Q94 150 116 172" fill="none" stroke="#fff3c4" stroke-width="15" stroke-linecap="round"/>'
             f'<path d="M136 210H164V262H136Z" fill="#f2b53c" {G}/><rect x="86" y="260" width="128" height="58" rx="14" fill="#5a63a3" {G}/>'
             f'<path transform="translate(158 108) scale(1.7)" d="M0 -24L7 -8L24 -6L11 5L15 22L0 13L-15 22L-11 5L-24 -6L-7 -8Z" fill="#fff" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>')
perisai = rata(260, 300, f'<path d="M130 12Q180 48 244 50V140Q244 244 130 288Q16 244 16 140V50Q80 48 130 12Z" fill="#3ec98f" {G} stroke-width="8"/><path d="M130 12Q180 48 244 50V140Q244 244 130 288Z" fill="#2fae74" opacity=".55"/><path d="M78 148L116 186L186 106" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>')
gembok = rata(220, 260, f'<path d="M58 124V84A52 52 0 0 1 162 84V124" fill="none" stroke="{INK}" stroke-width="34"/><path d="M58 124V84A52 52 0 0 1 162 84V124" fill="none" stroke="#c3c9ea" stroke-width="20"/><rect x="18" y="116" width="184" height="134" rx="30" fill="#ffcf5c" {G} stroke-width="8"/><circle cx="110" cy="172" r="17" fill="{INK}"/><path d="M110 176V206" stroke="{INK}" stroke-width="13" stroke-linecap="round"/>')
kad = rata(340, 220, f'<rect x="8" y="8" width="324" height="204" rx="24" fill="#fff" {G}/><path d="M8 66V32Q8 8 32 8H308Q332 8 332 32V66Z" fill="#b3122e" {G}/><text x="30" y="49" font-family="Fredoka" font-weight="700" font-size="30" fill="#fff">MyKUSESS</text>'
           f'<rect x="30" y="86" width="84" height="102" rx="14" fill="#ffe3d3" stroke="{INK}" stroke-width="4"/><circle cx="72" cy="122" r="18" fill="#ff9a4d"/><path d="M38 186c4-34 64-34 68 0z" fill="#5a63a3"/>' + BAR.format(134, 96, 92, "#d9dcef") + BAR.format(134, 122, 64, "#d9dcef")
           + "".join(f'<rect x="{238 + c * 14}" y="{92 + r * 14}" width="14" height="14" fill="{INK}"/>' for r in range(6) for c in range(5) if (r * 3 + c * 5 + r * c) % 4 != 1))
kadid = kad | {"svg": kad["svg"].replace("#b3122e", "#4a67e8").replace("MyKUSESS", "ID DELIMa")}
peta = rata(450, 296, f'<g stroke="{INK}" stroke-width="5" stroke-linejoin="round"><path d="M40 60L170 26L300 60L430 26V236L300 270L170 236L40 270Z" fill="#d9f6ea"/><path d="M170 26V236M300 60V270" fill="none" stroke-width="2.6" stroke="#8fc9b0"/></g>'
            '<path d="M58 210C120 160 150 220 214 176S330 150 414 92" fill="none" stroke="#6ea4ff" stroke-width="13" stroke-linecap="round"/><path d="M70 104L150 84M196 74L270 94M330 210L404 190" stroke="#ffcf5c" stroke-width="8" stroke-linecap="round"/>')
pin = rata(120, 170, f'<path d="M60 162C38 96 6 90 6 58A54 54 0 0 1 114 58C114 90 82 96 60 162Z" fill="{RED}" {G} stroke-width="8"/><circle cx="60" cy="58" r="22" fill="#fff" stroke="{INK}" stroke-width="6"/>')
sampul = rata(132, 92, f'<rect x="6" y="6" width="120" height="80" rx="12" fill="#fff1cc" {G}/><path d="M16 18L66 52L116 18" fill="none" {G}/>')
bulan = rata(150, 150, f'<path d="M98 12A64 64 0 1 0 138 100A52 52 0 0 1 98 12Z" fill="#ffcf5c" {G}/>')

ALAT = {"telefon": telefon("R"), "telefonL": telefon("L"), "tablet": telefon("L", 96, 72, 6.0, 1000), "riba": riba()}
ART = {"sekolah": sekolah(), "asrama": asrama(), "borang": dokumen("#4a67e8", "Borang"), "pdf": dokumen(RED, "PDF"), "kalendar": kalendar, "folder": folder, "piala": piala, "perisai": perisai,
       "gembok": gembok, "kad": kad, "kadid": kadid, "peta": peta, "pin": pin, "sampul": sampul, "bulan": bulan}
(HERE / "aset.js").write_text("const ALAT=" + json.dumps(ALAT) + ";\nconst ART=" + json.dumps(ART) + ";\n", encoding="utf-8")
print({k: (v["w"], v["h"], v["px"], v["py"]) for k, v in ALAT.items()}, {k: (v["w"], v["h"]) for k, v in ART.items()})
