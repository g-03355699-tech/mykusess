"""Ilustrasi rata (sekolah, asrama, dokumen, piala dan lain-lain) dan warna bar status setiap skrin. Keluaran: aset.js. Peranti (iPhone, iPad, MacBook) dilukis dengan CSS dalam video.html."""
import json
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
INK, RED = "#2b2d5b", "#e2464f"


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



def pokok(x, y, s=1, warna="#3ec98f"):
    gelap = {"#3ec98f": "#2fae74", "#7fd6b0": "#55bd92"}[warna]
    return (f'<g transform="translate({x} {y}) scale({s})"><path d="M-7 0C-5 -30 -5 -46 -7 -64H7C5 -46 5 -30 7 0Z" fill="#9a6a48" {G} stroke-width="5"/>'
            f'<path d="M-46 -74C-60 -112 -30 -128 -26 -132C-20 -166 28 -166 32 -130C62 -122 62 -84 40 -68C20 -48 -28 -48 -46 -74Z" fill="{warna}" {G} stroke-width="5"/>'
            f'<path d="M-30 -82C-8 -62 30 -66 44 -92" fill="none" stroke="{gelap}" stroke-width="9" stroke-linecap="round"/></g>')


def tingkap(x, y, w=44, h=58, isi="#bfe0ff"):
    return (f'<path d="M{x} {y + h}V{y + w / 2}A{w / 2} {w / 2} 0 0 1 {x + w} {y + w / 2}V{y + h}Z" fill="{isi}" {G} stroke-width="5"/>'
            f'<path d="M{x + w / 2} {y + 3}V{y + h}M{x} {y + h * .56}H{x + w}" stroke="{INK}" stroke-width="3.5"/><path d="M{x + 9} {y + h * .5}L{x + 17} {y + h * .3}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>')


tanah = lambda w, y: f'<path d="M20 {y}C120 {y - 34} {w - 120} {y - 34} {w - 20} {y}C{w - 60} {y + 44} 60 {y + 44} 20 {y}Z" fill="#a9e2c6" {G}/>'
sekolah = rata(820, 600, tanah(820, 530)
               + f'<path d="M96 520V300Q96 278 118 278H702Q724 278 724 300V520Z" fill="#fff6e6" {G}/>'
               + f'<path d="M70 292Q66 270 88 252L128 220Q140 212 156 212H664Q680 212 692 220L732 252Q754 270 750 292Q748 304 734 304H86Q72 304 70 292Z" fill="#ff7a6b" {G}/><path d="M110 262H710" stroke="#ffab9f" stroke-width="9" stroke-linecap="round" stroke-dasharray="70 26"/>'
               + "".join(tingkap(x, y) for x in (126, 196, 580, 650) for y in (322, 418))
               + f'<path d="M284 520V214Q284 196 300 186L394 122Q410 112 426 122L520 186Q536 196 536 214V520Z" fill="#ffffff" {G} stroke-width="7"/>'
               + f'<path d="M262 214Q252 200 268 188L394 98Q410 88 426 98L552 188Q568 200 558 214Q548 226 534 216L410 130L286 216Q272 226 262 214Z" fill="#e2464f" {G}/>'
               + f'<circle cx="410" cy="216" r="34" fill="#fff1cc" {G}/><path d="M410 196V216L424 226" fill="none" {G}/>'
               + f'<rect x="318" y="268" width="184" height="44" rx="22" fill="#4a67e8" {G} stroke-width="5"/><text x="410" y="300" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="29" fill="#fff" letter-spacing="1.5">SEKOLAH</text>'
               + tingkap(312, 334) + tingkap(464, 334) + tingkap(312, 430) + tingkap(464, 430)
               + f'<path d="M370 520V404A40 40 0 0 1 450 404V520Z" fill="#ffb56b" {G}/><path d="M410 366V520" stroke="{INK}" stroke-width="5"/><circle cx="399" cy="452" r="5" fill="{INK}"/><circle cx="421" cy="452" r="5" fill="{INK}"/>'
               + f'<path d="M352 520H468L484 544H336Z" fill="#e6e3ff" {G}/>'
               + f'<path d="M410 92V28" {G}/><path d="M413 30C436 18 452 44 478 32V64C452 76 436 50 413 62Z" fill="#ffcf5c" {G} stroke-width="5"/>'
               + pokok(58, 534, .95) + pokok(768, 536, 1.05, "#7fd6b0") + f'<path d="M236 524C232 496 262 490 268 504C280 488 302 500 296 524Z" fill="#3ec98f" {G} stroke-width="5"/><path d="M528 524C524 496 554 490 560 504C572 488 594 500 588 524Z" fill="#7fd6b0" {G} stroke-width="5"/>')
asrama = rata(640, 600, tanah(640, 536)
              + f'<path d="M110 526V176Q110 150 136 150H504Q530 150 530 176V526Z" fill="#eeeaff" {G} stroke-width="7"/>'
              + f'<path d="M86 164Q82 142 102 128L150 92Q162 84 178 84H462Q478 84 490 92L538 128Q558 142 554 164Q552 178 536 178H104Q88 178 86 164Z" fill="#6f7bd8" {G}/><path d="M128 136H512" stroke="#a5aef0" stroke-width="9" stroke-linecap="round" stroke-dasharray="64 26"/>'
              + "".join(tingkap(x, y, 46, 60, "#ffe08a" if (x + y) % 3 else "#cfd6ff") for y in (204, 300) for x in (144, 222, 300, 378, 450)) + tingkap(144, 398, 46, 60, "#ffe08a") + tingkap(450, 398, 46, 60, "#ffe08a")
              + f'<path d="M262 526V430A58 58 0 0 1 378 430V526Z" fill="#4a67e8" {G}/><path d="M320 374V526" stroke="{INK}" stroke-width="5"/><circle cx="308" cy="468" r="5" fill="#fff"/><circle cx="332" cy="468" r="5" fill="#fff"/>'
              + f'<path d="M232 404Q236 372 262 372H378Q404 372 408 404Z" fill="#ff9a4d" {G}/>' + pokok(58, 540, 1.0) + pokok(586, 542, .9, "#7fd6b0"))

ART = {"sekolah": sekolah, "asrama": asrama, "borang": dokumen("#4a67e8", "Borang"), "pdf": dokumen(RED, "PDF"), "kalendar": kalendar, "folder": folder, "piala": piala, "perisai": perisai,
       "gembok": gembok, "kad": kad, "kadid": kadid, "peta": peta, "pin": pin, "sampul": sampul, "bulan": bulan}
# warna bar status = warna baris paling atas setiap tangkapan skrin
WARNA = {}
for p in sorted((HERE / "skrin").glob("*.jpg")):
    r, g, bb = Image.open(p).convert("RGB").getpixel((12, 2))
    WARNA[p.stem] = f"#{r:02x}{g:02x}{bb:02x}"
(HERE / "aset.js").write_text("const ART=" + json.dumps(ART) + ";\nconst WARNA=" + json.dumps(WARNA) + ";\n", encoding="utf-8")
print({k: (v["w"], v["h"]) for k, v in ART.items()}, WARNA)
