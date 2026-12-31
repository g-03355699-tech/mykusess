# -*- coding: utf-8 -*-
"""Blok reka letak buku manual: setiap fungsi memulangkan HTML. Reka bentuk mengikut slaid pembentangan (pembentangan/gaya.css)."""
import re, html
from pathlib import Path
DIR = Path(__file__).parent
AKAR = DIR.parent
IKON = [AKAR / "pembentangan" / "ikon", DIR / "alat" / "ikon-cache"]
GAMBAR = DIR / "gambar"
SEKARANG = {"warna": "#B3122E"}
_bil = {"t": 0}


def teks(s):
    s = html.escape(s, quote=False)
    return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)


def ik(nama):
    for d in IKON:
        f = d / (nama + ".svg")
        if f.exists():
            s = f.read_text("utf-8")
            s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
            isi = re.search(r"<svg[^>]*>(.*)</svg>", s, re.S).group(1)
            return ('<svg class="ik" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
                    'stroke-linejoin="round">' + isi.strip() + "</svg>")
    raise FileNotFoundError("ikon " + nama)


def bab(no, tajuk, sub, item):
    li = "".join(f'<div class="pb-item" style="--w:{w}"><span>{ik(i)}</span>{teks(n)}</div>' for n, i, w in item)
    return (f'<section class="penuh hero" data-bab="{no}" data-tajuk="{html.escape(tajuk)}"><div class="hero-latar"></div><div class="baji"></div>'
            f'<div class="pb"><div class="pb-no">{no}</div><div class="pb-kicker">Bahagian {no}</div><h1 class="pb-tajuk">{teks(tajuk)}</h1>'
            f'<p class="pb-sub">{teks(sub)}</p><div class="pb-senarai">{li}</div></div></section>')


def modul(kod, nama, warna, ikon, kicker, tajuk, ringkas, apa=None, pengguna=None, masuk=None, id=None):
    SEKARANG["warna"] = warna
    cip = ""
    if pengguna:
        cip += f'<span class="lab">{ik("users")} Pengguna</span>' + "".join(f'<span class="cip">{teks(p)}</span>' for p in pengguna)
    if masuk:
        cip += f'<br><span class="lab">{ik("login-2")} Log masuk</span><span class="cip">{teks(masuk)}</span>'
    return (f'<header class="mula" id="{id or "m-" + kod}" data-nama="{html.escape(nama)}" data-tajuk="{html.escape(tajuk)}" data-warna="{warna}" data-kicker="{kicker}" '
            f'data-ringkas="{html.escape(ringkas)}" style="--w:{warna}"><div class="kepala"><div class="lenc">{ik(ikon)}</div><div><div class="kicker">{kicker}</div>'
            f'<h2>{teks(tajuk)}</h2><div class="sub">{teks(ringkas)}</div></div></div>'
            + (f'<div class="apa"><p>{teks(apa)}</p>' + (f'<div class="cips">{cip}</div>' if cip else "") + "</div>" if apa or cip else "") + "</header>")


def N(jenis, tajuk, isi, dalam=False):
    ikon = {"info": "info-circle", "petua": "bulb", "amaran": "alert-triangle", "penting": "bell"}[jenis]
    return f'<div class="nota {jenis}{"" if dalam else " blok"}"><span class="n-ik">{ik(ikon)}</span><div><b class="n-t">{teks(tajuk)}</b><p>{teks(isi)}</p></div></div>'


# Bahagian gambar yang dipaparkan dalam tugasan (peratus atas, peratus bawah); selebihnya dipotong supaya gambar jelas dan padat
POTONG = {k: (int(a), int(b)) for k, a, b in (x.split() for x in """gr_dash 0 62|gr_hadir 18 94|eb_analisis 14 100|er_analisis 14 100|kl_tetap 14 100|sd_rekod 11 88|tk_bulan 0 86|p_awam 0 82|p_popup 17 81|p_kat 0 74|p_sub 17 84|p_kongsi 0 72|p_en 0 38|tk_popup 38 89|pb_masuk 0 68|pb_lapor 0 80
wd_borang 0 80|wd_mohon 0 82|wd_jadual 0 88|wd_maklum 0 74|wd_rekod 0 84|kad_1 0 72|dl_borang 0 88|dl_kata 12 82|jd_murid 0 90|ko_murid 16 91|hubungi 8 88|enrol 8 78
pk_masuk 0 70|pk_slip 48 100|pk_saya 12 100|pk_tolak 0 69|pk_lapor 14 100|gr_tgkt 0 94|gr_lapor 14 90|gr_3k 14 92|gr_papan 36 100|gr_klinik 14 100|gr_ucapan 14 100|gr_jadual 14 90|gr_ada 14 92
gr_rosak 14 100|gr_kump 14 100|gr_ketua 14 100|pc_semak2 0 94|pc_senarai 12 100|pc_lewat 38 100|pc_ganti 16 90|pc_kump 14 96|pc_sesi 12 88|pc_harian 14 100
kl_sedia 0 78|kl_bayar 0 72|kl_murid 9 95|kl_giliran 44 100|kl_surat 7 100|kl_moeis 14 100|kl_isytihar 0 91|kl_kutip 14 100|er_borang 14 91|er_waktu 42 99|er_ganti 14 95|er_pdf 14 100|er_saya 14 84|er_senarai 12 94
eb_borang 14 88|eb_masa 22 100|eb_bilik 10 92|eb_saya 14 92|jd_guru 8 100|jd_pemapar 8 100|wg_guru 10 91|wg_murid 16 95|wg_eksport 33 100|ko_guru 50 95|ko_unit 13 84|ko_hadir2 0 93|ko_opr 8 87|ko_tanding 12 92
ko_nilai 7 100|ko_pajsk 11 88|ko_pantau 12 90|ko_belum 13 100|ko_utama 0 70|ko_dok 8 86|ko_dokborang 11 100|ko_sus 8 69|ko_susborang 8 59|ko_suskelas 8 67|ko_susbelum 24 64|sd_pin 0 72|sd_murid 8 100|wr_mohon 0 86|wr_maklum 0 70|wr_segera 8 100|wr_pondok 0 75|wr_su 10 97|ad_jubin 10 97|ad_info 10 100|ad_delima 14 80|pk_manual 33 100""".replace("\n", "|").split("|"))}


def telefon(img, tanda=(), lebar=200, potong=False):
    a, b = POTONG.get(img, (0, 100)) if potong else (0, 100)
    j = b - a
    tanda = [(0 if x <= 12 else 100 if x >= 88 else x, y, n) for x, y, n in tanda]      # di tepi bingkai supaya teks tidak terlindung
    # nombor pada tab modul diletakkan di bucu atas tab supaya labelnya kelihatan
    if a >= 12 and img[:3] in ("er_", "eb_", "pk_", "gr_", "pc_", "kl_"):
        tanda = [(x, a + 1.2 if 12 < x < 88 and 16 <= y <= 21.5 else y - 3 if 12 < x < 88 and 26 <= y <= 28 and img[:3] == "gr_" else y, n) for x, y, n in tanda]
    t = "".join(f'<i class="tanda" style="left:{x}%;top:{(y - a) / j * 100:.1f}%">{n}</i>' for x, y, n in tanda)
    for x, y, n in tanda:
        assert a <= y <= b, (img, y, a, b)
    from PIL import Image
    w, h = Image.open(GAMBAR / (img + ".jpg")).size
    kelas = "tel" + (" pa" if a else "") + (" pb_" if b < 100 else "")
    return (f'<div class="{kelas}" style="width:{lebar}px"><div class="skrin"><div class="potong" style="aspect-ratio:{w}/{h * j / 100:.0f}">'
            f'<img src="gambar/{img}.jpg" alt="" style="margin-top:{-a / 100 * h / w * 100:.2f}%"></div>{t}</div></div>')


def T(tajuk, langkah, img, tanda=(), nota=None, id=None, jenis="langkah", lebar=208, tanpaGambar=False):
    _bil["t"] += 1
    li = "".join(f'<li><span class="no">{i}</span><div>{teks(s)}</div></li>' for i, s in enumerate(langkah, 1))
    ada = img and not tanpaGambar
    kelas = "tugas blok" + ("" if ada else " tiada-gambar") + (" bahagian" if jenis == "bahagian" else "")
    return (f'<article class="{kelas}" id="{id or "t%03d" % _bil["t"]}"><div class="t-kiri"><h3>{teks(tajuk)}</h3><ol>{li}</ol>'
            + (N(*nota, dalam=True) if nota else "") + "</div>" + (telefon(img, tanda, lebar, True) if ada else "") + "</article>")


def J(kepala, baris, lebar, tengah=()):
    col = "".join(f'<col style="width:{w}%">' for w in lebar)
    def sel(c, i):
        k = " class='tg'" if i in tengah else ""
        if c == "✓":
            return f"<td class='tg'><span class='ya'>{ik('check')}</span></td>"
        if c == "–":
            return "<td class='tg tdk'>–</td>"
        return f"<td{k}>{teks(c)}</td>"
    th = "".join(f"<th{' class=tg' if i in tengah else ''}>{teks(k)}</th>" for i, k in enumerate(kepala))
    tr = "".join("<tr>" + "".join(sel(c, i) for i, c in enumerate(r)) + "</tr>" for r in baris)
    return f'<table class="jad blok"><colgroup>{col}</colgroup><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'


def C(item, tajuk=None):
    k = "".join(f'<div class="ciri"><span class="ik-bulat">{ik(i)}</span><div><b>{teks(t)}</b><p>{teks(s)}</p></div></div>' for i, t, s in item)
    return f'<div class="blok">{"<h4>" + teks(tajuk) + "</h4>" if tajuk else ""}<div class="ciris">{k}</div></div>'


def P(s): return f'<p class="para blok">{teks(s)}</p>'
def H(s): return f'<h4 class="blok ikut">{teks(s)}</h4>'


def G(item, tajuk=None):
    out = ""
    for g, k in item:
        if g.startswith("kertas:"):
            out += f'<figure><div class="kertas"><img src="gambar/{g[7:]}.jpg" alt=""></div><figcaption>{teks(k)}</figcaption></figure>'
        else:
            out += f'<figure>{telefon(g, (), 170)}<figcaption>{teks(k)}</figcaption></figure>'
    return f'<div class="blok galeri">{"<h4>" + teks(tajuk) + "</h4>" if tajuk else ""}<div class="g-baris">{out}</div></div>'


def L(img, url, kapsyen, nisbah=.6, lebar=100, atas=0):
    return (f'<figure class="blok lebar"><div class="pelayar" style="width:{lebar}%"><div class="bar"><i></i><i></i><i></i><span>{ik("lock")}{html.escape(url)}</span></div>'
            f'<div class="p-skrin" style="aspect-ratio:1/{nisbah}"><img src="gambar/{img}.jpg" alt="" style="object-position:0 {atas}%"></div></div><figcaption>{teks(kapsyen)}</figcaption></figure>')


def RUJUK(tajuk, ikon, item):
    li = "".join(f'<a class="ruj" href="#{i}"><span>{teks(t)}</span><b data-ref="{i}"></b></a>' for t, i in item)
    return f'<div class="blok rujuk"><h4>{ik(ikon)}{teks(tajuk)}</h4><div class="ruj-grid">{li}</div></div>'


def S(item):
    return "".join(f'<div class="soal blok"><b><i>S</i>{teks(q)}</b><p>{teks(a)}</p></div>' for q, a in item)


def KEPALA():
    b = [("arrow-left", "Kembali", "Kembali ke halaman utama modul. Butang ini muncul apabila anda berada di tab atau paparan lain."),
         ("home", "MyKUSESS", "Keluar dari modul dan kembali ke halaman Utama MyKUSESS."),
         ("refresh", "Muat semula", "Dapatkan data terkini. Ikon berpusing semasa data sedang dimuat."),
         ("logout", "Log keluar", "Tamatkan sesi anda. Wajib ditekan pada peranti yang dikongsi.")]
    btn = "".join(f"<span>{ik(i)}</span>" for i, _, _ in b)
    li = "".join(f'<div class="ciri"><span class="ik-bulat">{ik(i)}</span><div><b>{n}</b><p>{t}</p></div></div>' for i, n, t in b)
    return (f'<div class="blok"><div class="mock-kepala"><div class="mk-l">{ik("clipboard-check")}</div><div><b>Nama modul</b><small>NAMA ANDA</small></div><div class="mk-b">{btn}</div></div>'
            f'<div class="ciris dua">{li}</div></div>')


def PASANG():
    def senarai(x):
        return "<ol>" + "".join(f'<li><span class="no">{i}</span><div>{teks(s)}</div></li>' for i, s in enumerate(x, 1)) + "</ol>"
    ikon = '<img class="mk-ikon" src="../public/icons/icon.svg" alt="">'
    android = ('<div class="mini"><div class="mini-bar"><span>mykusess.web.app</span><em>⋮</em></div><div class="mini-menu"><p>Tab baharu</p><p>Penanda halaman</p><p>Kongsi…</p>'
               f'<p class="pilih">{ik("device-mobile-plus")}Tambah ke skrin utama</p><p>Tetapan</p></div></div>')
    iphone = (f'<div class="mini ip"><div class="mini-helai"><div class="helai-atas">{ikon}<div><b>MyKUSESS</b><small>mykusess.web.app</small></div></div><p>Salin <em>{ik("file-text")}</em></p>'
              f'<p>Tambah Penanda <em>{ik("star")}</em></p><p class="pilih">Tambah ke Skrin Utama <em>{ik("device-mobile-plus")}</em></p></div><div class="mini-bawah">{ik("share-2")}</div></div>')
    utama = '<div class="mini laman"><div class="ikon-grid">' + "".join(f'<i style="background:{c}"></i>' for c in ["#9bb7d4", "#c8d6a9", "#e3c08f", "#b9a7d3", "#8fc1b5"]) + f'<div>{ikon}<small>MyKUSESS</small></div></div></div>'
    return (f'<div class="blok pasang"><div class="ps-kad"><h3>Android (Chrome)</h3><div class="ps-isi">{senarai(["Buka **mykusess.web.app** dalam Chrome.", "Tekan **Pasang** di halaman Utama, atau menu **⋮** → **Tambah ke skrin utama** (Add to Home screen / Install app).", "Tekan **Pasang** atau **Tambah** untuk mengesahkan.", "Ikon MyKUSESS muncul pada skrin utama."])}{android}</div></div>'
            f'<div class="ps-kad"><h3>iPhone / iPad (Safari)</h3><div class="ps-isi">{senarai(["Buka **mykusess.web.app** dalam **Safari**.", "Tekan butang **Kongsi** (petak dengan anak panah ke atas).", "Pilih **Tambah ke Skrin Utama** (Add to Home Screen).", "Tekan **Tambah** (Add)."])}{iphone}</div></div>'
            f'<div class="ps-kad qr-kad"><div class="qr" data-qr="https://mykusess.web.app"></div><div><h3>Imbas untuk membuka</h3><p>Halakan kamera telefon pada kod QR ini untuk terus ke <b>mykusess.web.app</b>.</p></div>{utama}</div></div>')


def WAKTU():
    def bina(minit0, makan):
        out, k = [], 450
        for n in range(17):
            t = k + (minit0 if n == 0 else 60 if n == makan else 30)
            out.append("%d:%02d – %d:%02d" % (k // 60, k % 60, t // 60, t % 60))
            k = t
        return out
    isnin, biasa = bina(30, 11), bina(15, 12)
    def jad(a, z):
        return J(["Waktu", "Isnin", "Selasa – Jumaat"], [["**%d**" % n, isnin[n], biasa[n]] for n in range(a, z)], [20, 40, 40], tengah=[0, 1, 2]).replace(" blok", "")
    return f'<div class="blok dua-jad">{jad(0, 9)}{jad(9, 17)}</div>'


def CATATAN():
    return '<div class="blok catat"><h4>Catatan saya</h4>' + "<div></div>" * 7 + "</div>"
