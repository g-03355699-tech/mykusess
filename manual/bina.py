# -*- coding: utf-8 -*-
"""Penjana buku manual MyKUSESS → manual.html. Pembahagian halaman, nombor halaman dan isi kandungan dibuat dalam pelayar (alat/susun.js)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from blok import *
from kandungan1 import BAB1, BAB2, BAB3
from kandungan2 import BAB4
from kandungan3 import BAB5, BAB6, BAB7, BAB8

VERSI, EDISI = "1.110.0", "Disember 2026"
SEKOLAH = "SM Sains Kuala Selangor"
OLEH = f'<div class="kulit-oleh"><img src="../public/assets/logo-smsks.png" alt=""><div><b>Cikgu Ibrahim bin Kadri</b><span>Penyelaras ICT, {SEKOLAH}</span></div></div>'

KULIT = (f'<section class="penuh hero"><div class="hero-latar"></div><div class="baji"></div><div class="kulit"><img class="logo-putih" src="../public/icons/logo-putih.svg" alt="">'
         f'<div class="kulit-kicker">{SEKOLAH}</div><h1 class="kulit-tajuk">Buku Manual<br>Pengguna</h1>'
         f'<p class="kulit-sub">Panduan lengkap langkah demi langkah bagi setiap modul MyKUSESS, untuk guru, murid dan ibu bapa.</p>'
         f'<div class="kulit-cip"><span class="cip">mykusess.web.app</span><span class="cip">Versi {VERSI}</span><span class="cip">{EDISI}</span></div></div>'
         f'<div class="kulit-tel">{telefon("p_murid", (), 212)}{telefon("p_popup", (), 212)}{telefon("p_guru", (), 238)}</div>{OLEH}</section>')
TUTUP = (f'<section class="penuh hero"><div class="hero-latar"></div><div class="baji"></div><div class="tutup"><img class="logo-putih" src="../public/icons/logo-putih.svg" alt="">'
         f'<div class="kulit-tajuk" style="font-family:Fredoka;font-weight:600;margin-top:56px">Terima kasih</div><p class="kulit-sub">Satu portal, semua urusan digital {SEKOLAH}. Buka <b>mykusess.web.app</b> dan pasang pada skrin utama telefon anda.</p>'
         f'<div class="tutup-qr"><div class="qr" data-qr="https://mykusess.web.app"></div><b>mykusess.web.app</b></div></div>{OLEH}</section>')
contoh = ('<article class="tugas blok"><div class="t-kiri"><h3>Contoh: padankan nombor</h3><ol><li><span class="no">1</span><div>Baca langkah bernombor di sebelah kiri.</div></li>'
          '<li><span class="no">2</span><div>Cari <b>nombor kuning</b> yang sama pada gambar skrin. Itulah butang atau ruang yang dimaksudkan.</div></li>'
          '<li><span class="no">3</span><div>Langkah tanpa nombor kuning dibuat pada skrin lain, atau di luar bahagian yang dipaparkan.</div></li></ol></div>'
          + telefon("p_kongsi", [(66, 13, 1), (12, 53, 2)], 150) + "</article>")
TENTANG = [
    modul("tentang", "Tentang buku ini", "#B3122E", "book-2", "Mula di sini", "Tentang buku ini", "Cara membaca dan mencari maklumat dengan cepat"),
    P(f"Buku ini menerangkan cara menggunakan setiap modul dalam **MyKUSESS**, langkah demi langkah. Anda tidak perlu membacanya dari awal hingga akhir: "
      "buka bahagian yang berkaitan dengan peranan anda."),
    J(["Anda ialah…", "Baca bahagian"], [["**Ibu bapa / penjaga**", "02 Mula menggunakan MyKUSESS dan 03 Untuk murid & ibu bapa"], ["**Murid**", "02, 03 dan SiDIA dalam 06 (pengawas dan Majlis Tertinggi sahaja)"],
       ["**Guru**", "02, 04 Pengurusan harian guru dan 05 Kokurikulum"], ["**Warden / pondok jaga**", "02 dan 06 Disiplin & asrama"], ["**Pentadbir / admin**", "Semua bahagian, terutama 07 Pentadbiran"]], [30, 70]),
    contoh,
    H("Kotak nota"),
    '<div class="blok" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' + N("info", "Info", "Maklumat tambahan yang berguna.", True) + N("petua", "Petua", "Cara yang lebih mudah atau pantas.", True)
    + N("amaran", "Amaran", "Perkara yang perlu diberi perhatian.", True) + N("penting", "Penting", "Peraturan yang mesti dipatuhi.", True) + "</div>",
    P(f"**Tentang gambar:** nama murid dan guru, akaun, nombor dan rekod dalam gambar ialah **data contoh** untuk ilustrasi, kecuali maklumat rasmi sekolah. Rupa skrin anda mungkin sedikit berbeza mengikut telefon, peranan dan versi. "
      f"Manual ini merujuk MyKUSESS versi {VERSI} ({EDISI})."),
]
isi = "".join([KULIT, *TENTANG, '<div id="kandungan"></div>', *BAB1, *BAB2, *BAB3, *BAB4, *BAB5, *BAB6, *BAB7, *BAB8, TUTUP])
hal = f"""<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8"><title>Buku Manual Pengguna MyKUSESS</title><meta name="author" content="Cikgu Ibrahim bin Kadri, {SEKOLAH}">
<link rel="stylesheet" href="gaya.css"></head><body><div id="sumber">{isi}</div><div id="buku"></div>
<script src="../public/warga/vendor/qrcode.js"></script><script src="alat/susun.js"></script></body></html>"""
(DIR / "manual.html").write_text(hal, encoding="utf-8")
hilang = sorted({g for g in re.findall(r'src="gambar/([^"]+)"', hal) if not (GAMBAR / g).exists()})
print("gambar tiada:", hilang)
