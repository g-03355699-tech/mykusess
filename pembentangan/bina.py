# -*- coding: utf-8 -*-
"""Penjana slaid pembentangan MyKUSESS → slaid.html (1920 × 1080 setiap slaid). PDF / PNG dijana oleh jana.js."""
import html as H
import re
from pathlib import Path

DIR = Path(__file__).resolve().parent
exec((DIR / "kandungan.py").read_text(encoding="utf-8"))
from PIL import Image

MERAH, GELAP, KUNING, BIRU = "#B3122E", "#7A0C1F", "#F5C400", "#1B3A9E"
SEKOLAH = "SM Sains Kuala Selangor"
e = H.escape

# ---------------------------------------------------------------- ikon Tabler (sebaris)
_IK = {}
def ik(nama, kelas="ik"):
    if nama not in _IK:
        s = (DIR / "ikon" / (nama + ".svg")).read_text(encoding="utf-8")
        s = re.sub(r"\s(width|height|class)=\"[^\"]*\"", "", s)
        s = re.sub(r"\s+", " ", s).replace("<svg ", "<svg class=\"%s\" ", 1)
        _IK[nama] = s
    return _IK[nama].replace("%s", kelas)

def bingkai(fail, jenis=None, url=""):
    """Tangkapan skrin dalam bingkai pelayar atau telefon (ikut nisbah gambar jika jenis tidak ditetapkan)."""
    im = Image.open(DIR / "gambar" / fail)
    if jenis is None:
        jenis = "telefon" if im.width / im.height < 0.75 or im.width <= 900 else "pelayar"
    if jenis == "telefon":
        return f'<div class="telefon"><div class="skrin"><img src="gambar/{fail}"></div></div>'
    return (f'<div class="pelayar"><div class="bar"><i></i><i></i><i></i><span>{ik("lock", "ik kecil")}{e(url or "mykusess.web.app")}</span></div>'
            f'<div class="skrin"><img src="gambar/{fail}"></div></div>')

SLAID = []
def slaid(isi, kelas="", gaya=""):
    SLAID.append((kelas, gaya, isi))

def kepala(kicker, tajuk, sub="", ikon=None, warna=MERAH):
    lenc = f'<div class="lenc">{ik(ikon)}</div>' if ikon else ""
    return (f'<header class="kepala">{lenc}<div><div class="kicker">{e(kicker)}</div><h1>{tajuk}</h1>'
            + (f'<div class="sub">{sub}</div>' if sub else "") + "</div></header>")

def cip(teks, ikon=None):
    return f'<span class="cip">{ik(ikon) if ikon else ""}{e(teks)}</span>'

# ======================================================================================= 1. KULIT
slaid(f"""
<div class="hero-latar"></div><div class="baji"></div>
<div class="kulit-kiri">
  <img class="logo-putih" src="../public/icons/logo-putih.svg">
  <div class="kulit-kicker">Pembentangan Sistem</div>
  <h1 class="kulit-tajuk">Portal Aplikasi Digital<br>{SEKOLAH}</h1>
  <p class="kulit-sub">Satu portal, semua urusan digital sekolah: ciri, fungsi dan cara penggunaan setiap modul MyKUSESS.</p>
  <div class="kulit-cip">{cip("mykusess.web.app", "world")}{cip("Versi 1.77.0", "sparkles")}{cip("Disember 2026", "calendar-event")}</div>
  <div class="kulit-oleh"><img src="../public/assets/logo-smsks.png"><div><b>Cikgu Ibrahim bin Kadri</b><span>Penyelaras ICT, {SEKOLAH}</span></div></div>
</div>
<div class="kulit-kanan">
  <div class="tel-a">{bingkai("portal-telefon-guru.png", "telefon")}</div>
  <div class="tel-b">{bingkai("portal-telefon-popup.png", "telefon")}</div>
</div>""", "hero kulit")

# ======================================================================================= 2. KANDUNGAN
BAB = [
    ("bulb", "Pengenalan", "Latar belakang, tujuan dan MyKUSESS dalam angka"),
    ("server", "Seni bina & capaian", "Cara sistem berfungsi dan siapa melihat apa"),
    ("layout-grid", "Portal MyKUSESS", "Halaman Utama, jubin, makluman dan cara bermula"),
    ("chalkboard", "Modul pengurusan guru", "Guruku, Kelasku, PdPcku, Punchku, e-Relief, e-Booking, Jadualku, Wargaku"),
    ("home-shield", "Disiplin & asrama", "SiDIA, Wardenku dan Outing / PB"),
    ("users", "Murid & ibu bapa", "PBDku, Takwimku, ID DELIMa, Ganti Kad, Enrolmen, Hubungi Kami"),
    ("report-analytics", "Pentadbiran & data", "Admin, laporan, kerahsiaan data dan manfaat kepada sekolah"),
]
kad = "".join(f'<div class="bab"><div class="bab-no">{i+1:02d}</div><div class="bab-ik">{ik(b[0])}</div><div><h3>{e(b[1])}</h3><p>{e(b[2])}</p></div></div>'
              for i, b in enumerate(BAB))
slaid(kepala("Kandungan", "Agenda pembentangan", "Tujuh bahagian, daripada gambaran besar hingga setiap modul") + f'<div class="isi"><div class="bab-grid">{kad}</div></div>')

# ======================================================================================= 3. LATAR BELAKANG
slaid(kepala("Pengenalan", "Latar belakang", "Daripada prototaip kepada portal sekolah yang lengkap", "history") + f"""
<div class="isi latar">
  <div class="kad sebelum">
    <div class="tag kelabu">Sebelum</div>
    <h3>KusessAppV2 dan pelbagai sistem berasingan</h3>
    <p class="besar">KUSESS menggunakan <b>KusessAppV2</b> dalam mod prototaip selama hampir <b>lapan tahun</b>. Ia banyak membantu warga KUSESS, terutamanya guru.</p>
    <ul class="senarai-x">
      <li>{ik("alert-triangle")}Setiap sistem mempunyai pautan, kaedah log masuk dan rupa yang tersendiri</li>
      <li>{ik("alert-triangle")}Guru perlu menyimpan pelbagai pautan untuk urusan harian</li>
      <li>{ik("alert-triangle")}Ibu bapa dan murid sukar mencari di mana sesuatu urusan boleh dibuat</li>
      <li>{ik("alert-triangle")}Banyak urusan masih bergantung pada borang kertas dan kerja berulang</li>
    </ul>
  </div>
  <div class="anak-panah">{ik("arrow-right")}</div>
  <div class="kad kini">
    <div class="tag">Kini: MyKUSESS</div>
    <h3>Satu portal untuk semua urusan digital sekolah</h3>
    <ul class="senarai-ok">
      <li>{ik("world")}<span><b>Satu alamat</b>: mykusess.web.app untuk guru, murid dan ibu bapa</span></li>
      <li>{ik("login-2")}<span><b>Satu log masuk</b>: ID DELIMa atau emel @kusess.edu.my</span></li>
      <li>{ik("layout-grid")}<span><b>Rupa seragam</b>: semua modul memakai kepala laman dan butang yang sama</span></li>
      <li>{ik("users")}<span><b>Ikut pengguna</b>: setiap kumpulan melihat aplikasi yang berkaitan dengannya</span></li>
      <li>{ik("device-mobile")}<span><b>Mesra telefon</b>: dipasang di skrin utama tanpa gedung aplikasi</span></li>
      <li>{ik("database")}<span><b>Data sekolah kekal</b> dalam Google Sheet dan Drive sekolah</span></li>
    </ul>
  </div>
</div>""")

# ======================================================================================= 4. MENGAPA
SEBAB = [
    ("building", "Hasrat pentadbiran", "Diwujudkan atas arahan pentadbir sekolah, selaras dengan pendigitalan pengurusan sekolah."),
    ("heart-handshake", "Meringankan tugas guru", "Kehadiran, penggantian, tempahan bilik dan rekod kelas selesai dalam beberapa ketikan."),
    ("world", "Capaian setempat", "One stop centre: semua aplikasi sekolah di bawah satu alamat yang mudah diingat."),
    ("target", "Dibina khusus untuk KUSESS", "Setiap modul direka mengikut proses kerja dan budaya sekolah ini, bukan perisian umum."),
    ("database", "Satu sumber maklumat", "Semua modul merujuk senarai guru dan murid yang sama, jadi maklumat sentiasa selaras."),
    ("users", "Dekat dengan ibu bapa", "Takwim, laporan PBD, outing dan ganti kad boleh diurus dari rumah, bila-bila masa."),
    ("speakerphone", "Makluman pantas", "Pengumuman di tab Info, dan pop-up bagi makluman yang sangat penting."),
    ("device-mobile", "Mesra telefon", "Direka untuk skrin telefon dahulu dan boleh dipasang seperti aplikasi biasa."),
    ("user-shield", "Capaian ikut peranan", "Pelawat, murid, guru dan staf melihat aplikasi yang berkaitan sahaja."),
    ("trending-up", "Sentiasa berkembang", "Modul baharu ditambah dan modul sedia ada ditambah baik mengikut keperluan sekolah."),
]
kad = "".join(f'<div class="kad sebab"><div class="ik-bulat">{ik(a)}</div><h3>{e(b)}</h3><p>{e(c)}</p></div>' for a, b, c in SEBAB)
slaid(kepala("Pengenalan", "Mengapa MyKUSESS diwujudkan", "Sepuluh sebab utama", "bulb") + f'<div class="isi"><div class="grid-sebab">{kad}</div></div>')

# ======================================================================================= 5. DALAM ANGKA
ANGKA = [
    ("1", "alamat", "mykusess.web.app untuk semua urusan digital sekolah", "world"),
    ("21", "jubin aplikasi", "di halaman Utama, termasuk aplikasi luar (Telegram, Infomurid, KusessAppV2)", "layout-grid"),
    ("13", "modul dibina khusus", "dan 3 halaman portal (Enrolmen, Ganti Kad, Hubungi Kami)", "puzzle"),
    ("4", "kumpulan pengguna", "pelawat, akaun lain, murid, guru & staf: jubin dipaparkan mengikut kumpulan", "users"),
    ("0", "aplikasi untuk dimuat turun", "dipasang terus di skrin utama Android dan iPhone", "device-mobile-plus"),
    ("100%", "data di akaun sekolah", "rekod kekal dalam Google Sheet dan Google Drive sekolah", "cloud-lock"),
    ("800+", "ujian automatik", "API dan pelayar dijalankan sebelum setiap keluaran", "list-check"),
    ("165", "keluaran tercatat", "dalam log perubahan: penambahbaikan berterusan", "rocket"),
]
kad = "".join(f'<div class="kad angka"><div class="ik-bulat">{ik(d)}</div><div class="nombor">{a}</div><div class="unit">{e(b)}</div><p>{e(c)}</p></div>' for a, b, c, d in ANGKA)
slaid(kepala("Pengenalan", "MyKUSESS dalam angka", "Versi 1.77.0, 15 Disember 2026", "chart-bar") + f'<div class="isi"><div class="grid-angka">{kad}</div></div>')

# ======================================================================================= 6. SENI BINA
LANGKAH_SB = [
    ("device-mobile", "Pengguna", "Telefon atau komputer; MyKUSESS dipasang di skrin utama (PWA)"),
    ("world", "Portal", "mykusess.web.app di Firebase Hosting: jubin, makluman, panduan"),
    ("login-2", "Log masuk Google", "Firebase Authentication: ID DELIMa atau emel @kusess.edu.my"),
    ("server", "API setiap modul", "Google Apps Script: semua kebenaran disemak di pelayan"),
    ("database", "Data sekolah", "Google Sheet dan Google Drive milik sekolah"),
]
aliran = f'<div class="panah-kecil">{ik("arrow-right")}</div>'.join(
    f'<div class="sb"><div class="ik-bulat besar">{ik(a)}</div><h3>{e(b)}</h3><p>{e(c)}</p></div>' for a, b, c in LANGKAH_SB)
CIRI_SB = [
    ("shield-lock", "Kebenaran di pelayan", "Setiap permintaan membawa token log masuk yang disahkan dengan Google; hanya fungsi yang didaftarkan boleh dipanggil."),
    ("users", "Senarai rasmi sekolah", "Guru dikenali melalui tab UsersGuru, murid melalui tab Users dan APDM: satu sumber untuk semua modul."),
    ("user-shield", "Akaun TPS disekat", "Guru dan murid yang bertanda TPS (telah pindah sekolah) tidak lagi boleh log masuk."),
    ("cloud", "Tiada pelayan untuk diselenggara", "Dibina atas Google Workspace dan Firebase yang sedia digunakan sekolah; data tidak berpindah ke pihak ketiga."),
]
bawah = "".join(f'<div class="kad kecil-kad">{ik(a)}<div><h4>{e(b)}</h4><p>{e(c)}</p></div></div>' for a, b, c in CIRI_SB)
slaid(kepala("Seni bina & capaian", "Bagaimana MyKUSESS berfungsi", "Antara muka di Firebase, logik di Google Apps Script, data di Google Sheet dan Drive sekolah", "server")
      + f'<div class="isi"><div class="aliran">{aliran}</div><div class="grid-4">{bawah}</div></div>')

# ======================================================================================= 7. SIAPA MELIHAT APA
CAP = [  # modul, warna, ikon, [awam/ibu bapa, murid, guru & staf, pentadbir/admin], nota
    ("Guruku", "#B3122E", "school", "··✓✓", "Peranan Guru / GB, Ketua GB, Admin"),
    ("Kelasku", "#12386B", "chalkboard", "··✓✓", "Rekod guru kelas sendiri; admin melihat laporan agregat"),
    ("PdPcku", "#5B21B6", "clipboard-check", "··✓✓", "Semua guru merekod dan melihat laporan"),
    ("Punchku", "#4D7C0F", "map-pin-check", "··✓✓", "Guru dan staf; laporan untuk pentadbir"),
    ("e-Relief", "#334155", "calendar-user", "··✓✓", "Admin mengurus dan membetulkan rekod"),
    ("e-Booking", "#86198F", "calendar-time", "··✓✓", "Admin menetapkan bilik dan had"),
    ("Jadualku", "#166534", "table", "·✓✓✓", "Murid: jadual kelas sahaja"),
    ("Wargaku", "#9A3412", "users-group", "··✓✓", "Data sulit: guru sahaja"),
    ("SiDIA", "#B7791F", "shield-check", "·✓✓✓", "Murid: Pengawas / Majlis Tertinggi dengan PIN"),
    ("Wardenku", "#0E5A8A", "home-shield", "··✓✓", "Warden, pentadbir, pondok jaga, SU Warden"),
    ("Outing / PB", "#0E5A8A", "door-exit", "✓✓··", "Permohonan, makluman, rekod dan jadual"),
    ("PBDku", "#4338CA", "file-download", "✓✓·✓", "Ibu bapa log masuk dengan ID DELIMa anak"),
    ("Takwimku", "#0F766E", "calendar-month", "✓✓✓✓", "Tanpa log masuk; pentadbir takwim menambah aktiviti"),
    ("ID DELIMa", "#BE185D", "key", "✓✓✓✓", "Borang awam; admin memproses permohonan"),
    ("Ganti Kad", "#E07B00", "id-badge-2", "✓✓·✓", "Permohonan kad MyKUSESS baharu"),
    ("Enrolmen", "#1B3A9E", "chart-pie", "·✓✓✓", "Selepas log masuk sebagai murid, guru atau staf"),
    ("Hubungi Kami", "#0D9488", "address-book", "✓✓✓✓", "Terbuka kepada semua"),
]
def sel(c):
    return f'<td class="ya">{ik("circle-check")}</td>' if c == "✓" else '<td class="tidak">–</td>'
baris = "".join(f'<tr><td class="mod" style="--w:{w}"><span class="ik-kecil">{ik(i)}</span>{e(n)}</td>{"".join(sel(c) for c in k)}<td class="nota">{e(t)}</td></tr>'
                for n, w, i, k, t in CAP)
slaid(kepala("Seni bina & capaian", "Siapa menggunakan apa", "Jubin dipaparkan mengikut kumpulan pengguna; setiap modul tetap menyemak akses penggunanya sendiri", "user-check")
      + f'<div class="isi"><table class="matriks"><thead><tr><th>Modul</th><th>Ibu bapa / awam</th><th>Murid</th><th>Guru & staf</th><th>Pentadbir / admin</th><th>Catatan</th></tr></thead><tbody>{baris}</tbody></table></div>')

# ======================================================================================= PEMBAHAGI
def pembahagi(no, tajuk, sub, butir):
    senarai = "".join(f'<div class="pb-item" style="--w:{w}"><span>{ik(i)}</span>{e(n)}</div>' for n, w, i in butir)
    slaid(f"""<div class="hero-latar"></div><div class="baji"></div>
<div class="pb-kiri"><div class="pb-no">{no}</div><div class="pb-kicker">Bahagian {no}</div><h1 class="pb-tajuk">{tajuk}</h1><p class="pb-sub">{sub}</p></div>
<div class="pb-kanan">{senarai}</div>""", "hero pembahagi")

pembahagi("03", "Portal MyKUSESS", "Pintu masuk kepada semua aplikasi sekolah",
          [("Halaman Utama & jubin", MERAH, "layout-grid"), ("Log masuk & kumpulan pengguna", BIRU, "login-2"), ("Info & pop-up pengumuman", "#E07B00", "speakerphone"),
           ("Kongsi, Panduan, pasang di telefon", "#0D9488", "share"), ("Cara bermula", "#166534", "rocket")])

# ======================================================================================= PORTAL 1: UTAMA
TITIK_UTAMA = [
    ("layout-grid", "Jubin aplikasi", "Tekan jubin → popup menerangkan fungsi dan penggunanya → Masuk."),
    ("login-2", "Log masuk sekali", "ID DELIMa atau @kusess.edu.my; diingat pada peranti itu."),
    ("sparkles", "Lencana BARU", "Menandakan aplikasi yang baru ditambah."),
    ("layers-subtract", "Jubin utama", "Himpunan beberapa aplikasi, cth Aplikasi luar (Telegram, Infomurid, KusessAppV2)."),
    ("bolt", "Terus masuk", "Tandakan Jangan paparkan penerangan ini lagi; butang (i) membuka penerangan semula."),
]
t = "".join(f'<li>{ik(a)}<div><b>{e(b)}</b><span>{e(c)}</span></div></li>' for a, b, c in TITIK_UTAMA)
slaid(kepala("Portal MyKUSESS", "Halaman Utama", "Semua aplikasi sekolah dalam bentuk jubin, mengikut pengguna yang log masuk", "layout-grid")
      + f'<div class="isi dua-lajur lebar-kiri"><div>{bingkai("portal-komputer-guru.png", "pelayar", "mykusess.web.app")}</div><ul class="titik">{t}</ul></div>')

# ======================================================================================= PORTAL 2: KUMPULAN
KUMP = [
    ("world", "Awam", "Tanpa log masuk: ibu bapa dan pelawat", "Takwimku, PBDku, Outing / PB, Ganti Kad, ID DELIMa, Hubungi Kami, Aplikasi luar"),
    ("user", "Akaun lain", "Log masuk Google yang tiada dalam senarai sekolah, atau bertanda TPS", "Sama seperti awam"),
    ("school", "Murid", "ID DELIMa dalam tab Users", "Jubin awam + Jadualku, SiDIA, Enrolmen"),
    ("users", "Guru & staf", "Akaun dalam tab UsersGuru (admin sentiasa guru)", "Semua jubin"),
]
k = "".join(f'<div class="kad kump"><div class="ik-bulat">{ik(a)}</div><h3>{e(b)}</h3><p class="kecil">{e(c)}</p><p><b>Melihat:</b> {e(d)}</p></div>' for a, b, c, d in KUMP)
slaid(kepala("Portal MyKUSESS", "Jubin mengikut kumpulan pengguna", "Kumpulan disahkan oleh pelayan, bukan oleh bentuk alamat emel", "users")
      + f"""<div class="isi tiga-lajur-k"><div class="tel-pasang"><div>{bingkai("portal-telefon-awam.png", "telefon")}<div class="label">Pelawat / ibu bapa</div></div>
<div>{bingkai("portal-telefon-guru.png", "telefon")}<div class="label">Guru log masuk</div></div></div>
<div class="kump-grid">{k}<div class="nota-kad">{ik("alert-triangle")}<span>Ini kawalan <b>paparan</b>: setiap modul tetap menyemak sendiri siapa yang boleh membuka datanya. Admin boleh menetapkan kumpulan bagi setiap jubin dan melihat halaman Utama sebagai kumpulan lain (pratonton).</span></div></div></div>""")

# ======================================================================================= PORTAL 3: CIRI
CIRI_P = [
    ("speakerphone", "Tab Info", "Papan kenyataan rasmi. Titik kuning = makluman belum dibaca; makluman PENTING berwarna merah."),
    ("bell", "Pop-up pengumuman", "Makluman sangat penting dipaparkan sebaik portal dibuka, dengan tempoh paparan dan masa tamat yang ditetapkan admin."),
    ("share", "Tab Kongsi", "Hantar pautan MyKUSESS melalui WhatsApp dengan teks sedia ada untuk ibu bapa atau guru."),
    ("books", "Tab Panduan", "Tujuan portal, cara guna, pembangun dan soalan lazim; panduan setiap aplikasi mengikut peranan."),
    ("refresh", "Sentiasa terkini", "Butang muat semula, dan muat semula automatik apabila dibuka semula selepas 30 minit."),
    ("layout-grid", "Kepala laman seragam", "Semua modul: ← kembali, rumah (MyKUSESS), muat semula dan log keluar di tempat yang sama."),
]
k = "".join(f'<div class="kad ciri"><div class="ik-bulat">{ik(a)}</div><div><h3>{e(b)}</h3><p>{e(c)}</p></div></div>' for a, b, c in CIRI_P)
slaid(kepala("Portal MyKUSESS", "Ciri-ciri portal", "Makluman, perkongsian dan panduan di satu tempat", "sparkles")
      + f'<div class="isi dua-lajur lebar-kanan"><div class="grid-ciri dua">{k}</div><div>{bingkai("portal-telefon-popup.png", "telefon")}</div></div>')

# ======================================================================================= PORTAL 4: CARA BERMULA
LANGKAH_M = [
    ("device-mobile", "Android (Chrome)", ["Buka <b>mykusess.web.app</b> dalam Chrome", "Tekan <b>Pasang</b> di halaman Utama, atau menu ⋮ → <b>Add to Home screen</b>", "Ikon MyKUSESS muncul di skrin utama"]),
    ("device-mobile", "iPhone / iPad (Safari)", ["Buka <b>mykusess.web.app</b> dalam Safari", "Tekan butang <b>Kongsi</b> (petak dengan anak panah)", "Pilih <b>Add to Home Screen</b> → <b>Add</b>"]),
    ("login-2", "Log masuk", ["Tekan <b>Log masuk</b> di halaman Utama", "Pilih <b>ID DELIMa</b> atau emel <b>@kusess.edu.my</b>", "Ibu bapa tidak perlu log masuk: aplikasi umum sentiasa dipaparkan"]),
]
def kad_langkah(a, b, c):
    li = "".join(f"<li><span>{x}</span></li>" for x in c)
    return f'<div class="kad mula"><div class="ik-bulat">{ik(a)}</div><h3>{e(b)}</h3><ol>{li}</ol></div>'
k = "".join(kad_langkah(*x) for x in LANGKAH_M)
slaid(kepala("Portal MyKUSESS", "Cara bermula", "Pasang MyKUSESS di skrin utama seperti aplikasi biasa, tanpa gedung aplikasi", "rocket")
      + f'<div class="isi mula-grid">{k}<div class="kad qr-kad"><div class="qr" data-qr="https://mykusess.web.app"></div><b>mykusess.web.app</b><span>Imbas untuk membuka MyKUSESS</span></div></div>')

# ======================================================================================= MODUL
def modul_slaid(m, no_bab):
    w = m["warna"]
    fail, jenis, url = m["gambarA"]
    jenisA = jenis
    tel = jenisA == "telefon"
    chip = "".join(cip(x) for x in m["pengguna"])
    n = len(m["ciri"])
    kolum = 3 if tel and n >= 6 else 2
    if n <= 4: kolum = 2
    ciri = "".join(f'<div class="kad ciri-m"><div class="ik-bulat">{ik(a)}</div><div><h3>{e(b)}</h3><p>{e(c)}</p></div></div>' for a, b, c in m["ciri"])
    slaid(kepala(f"Bahagian {no_bab} · {m['ringkas']}", e(m["nama"]), "", m["ikon"]) + f"""
<div class="isi mod-a {'tel' if tel else 'pel'}">
  <div class="kiri">
    <p class="apa">{e(m['apa'])}</p>
    <div class="meta"><div><span class="meta-l">{ik("users")}Pengguna</span>{chip}</div><div><span class="meta-l">{ik("login-2")}Log masuk</span>{cip(m['masuk'])}</div></div>
    <div class="grid-ciri k{kolum}">{ciri}</div>
  </div>
  <div class="kanan">{bingkai(fail, jenisA, url)}</div>
</div>""", "mod", f"--w:{w}")

    langkah = "".join(f'<li><div class="no">{i+1}</div><div><h3>{e(a)}</h3><p>{e(b)}</p></div></li>' for i, (a, b) in enumerate(m["langkah"]))
    manfaat = "".join(f"<li>{ik('circle-check')}<span>{e(x)}</span></li>" for x in m["manfaat"])
    gb = bingkai(*m["gambarB"]) if m.get("gambarB") else ""
    slaid(kepala(f"{m['nama']} · cara penggunaan", "Cara menggunakan " + e(m["nama"]), "", m["ikon"]) + f"""
<div class="isi mod-b">
  <ol class="langkah{' sedikit' if len(m['langkah']) <= 4 else ''}">{langkah}</ol>
  <div class="tengah">{gb}</div>
  <div class="kad manfaat"><div class="manfaat-tj">{ik("target")}Manfaat kepada sekolah</div><ul>{manfaat}</ul></div>
</div>""", "mod", f"--w:{w}")

pembahagi("04", "Modul pengurusan guru", "Urusan harian guru: kehadiran, kelas, penggantian, bilik, jadual dan direktori",
          [(m["nama"], m["warna"], m["ikon"]) for m in MODUL if m["bahagian"] == "guru"])
for m in MODUL:
    if m["bahagian"] == "guru": modul_slaid(m, "04")

pembahagi("05", "Disiplin & asrama", "Rekod disiplin murid serta pengurusan outing dan pulang bermalam",
          [(m["nama"], m["warna"], m["ikon"]) for m in MODUL if m["bahagian"] == "asrama"] + [("Outing / PB (murid & ibu bapa)", "#0E5A8A", "door-exit")])
for m in MODUL:
    if m["bahagian"] == "asrama": modul_slaid(m, "05")

pembahagi("06", "Murid & ibu bapa", "Perkhidmatan sekolah yang boleh diurus dari rumah",
          [(m["nama"], m["warna"], m["ikon"]) for m in MODUL if m["bahagian"] == "awam"] + [(p["nama"], p["warna"], p["ikon"]) for p in PORTAL_HALAMAN])
for m in MODUL:
    if m["bahagian"] == "awam": modul_slaid(m, "06")

# ----- Ganti Kad, Enrolmen, Hubungi Kami
def kad_hal(p):
    li = "".join(f"<li>{ik('check')}<span>{e(x)}</span></li>" for x in p["titik"])
    return f'<div class="kad hal" style="--w:{p["warna"]}"><div class="hal-tj"><div class="lenc kecil">{ik(p["ikon"])}</div><div><h3>{e(p["nama"])}</h3><span>{e(p["ringkas"])}</span></div></div><ul>{li}</ul></div>'
slaid(kepala("Bahagian 06 · Halaman dalam portal", "Ganti Kad, Enrolmen & Hubungi Kami", "Perkhidmatan yang dibuka terus di dalam portal", "building-community")
      + f'<div class="isi hal-grid"><div class="hal-kol">{"".join(kad_hal(p) for p in PORTAL_HALAMAN)}</div>'
        f'<div class="tel-pasang">{bingkai("enrolmen-04-telefon.png", "telefon")}{bingkai("portal-telefon-hubungi.png", "telefon")}</div></div>')

# ======================================================================================= PENTADBIRAN
pembahagi("07", "Pentadbiran & data", "Pengurusan portal, laporan, kerahsiaan data dan manfaat kepada sekolah",
          [("Admin MyKUSESS", MERAH, "settings"), ("Laporan untuk pentadbir", BIRU, "report-analytics"), ("Kerahsiaan & keselamatan data", "#166534", "shield-lock"),
           ("Manfaat kepada sekolah", "#E07B00", "heart-handshake"), ("Penambahbaikan berterusan", "#5B21B6", "trending-up")])

ADMIN = [
    ("layout-grid", "Urus jubin", "Tambah, susun, kumpulkan dan sorok jubin; tetapkan kumpulan yang melihatnya; pratonton sebagai murid / pelawat."),
    ("speakerphone", "Makluman", "Tulis, ubah dan padam makluman tab Info; pilih untuk dipaparkan sebagai pop-up pengumuman."),
    ("chart-bar", "Statistik", "Bilangan bukaan dan pengguna setiap modul sehari, dan anggaran bacaan Firestore berbanding had percuma."),
    ("id-badge-2", "Permohonan kad", "Semak bayaran dan kemas kini status permohonan ganti kad."),
    ("key", "Lencana ID DELIMa", "Bilangan permohonan reset kata laluan yang menunggu dipaparkan pada jubin."),
    ("settings", "Tetapan setiap modul", "Tab Admin dalam modul: had tempahan, waktu bekerja, kunci guru kelas, tahun persekolahan dan lain-lain."),
]
k = "".join(f'<div class="kad ciri"><div class="ik-bulat">{ik(a)}</div><div><h3>{e(b)}</h3><p>{e(c)}</p></div></div>' for a, b, c in ADMIN)
slaid(kepala("Bahagian 07 · Pentadbiran", "Admin MyKUSESS", "Portal diurus sendiri oleh sekolah, tanpa bergantung pada vendor luar", "settings")
      + f'<div class="isi dua-lajur lebar-kanan"><div class="grid-ciri dua">{k}</div><div>{bingkai("portal-22-admin-statistik.png", "telefon")}</div></div>')

LAPORAN = [
    ("Guruku", "#B3122E", "Laporan guru bertugas, Program 3K, klinik, keberadaan guru, kerosakan", "PDF"),
    ("Kelasku", "#12386B", "Yuran ikut kelas dan jenis yuran, kutipan (RM), penggunaan Kelasku, status MOEIS", "Skrin / cetak"),
    ("PdPcku", "#5B21B6", "Kehadiran harian kelas, mingguan sekolah / tingkatan / kelas, murid lewat", "PDF"),
    ("Punchku", "#4D7C0F", "Kehadiran harian dan bulanan guru dan staf, time slip, amaran tiada rekod masuk", "PDF"),
    ("e-Relief", "#334155", "Analisis ketidakhadiran dan penggantian, PDF jadual ganti, laporan bulanan", "PDF"),
    ("e-Booking", "#86198F", "Analisis penggunaan bilik khas bulanan atau tahunan", "PDF"),
    ("SiDIA", "#B7791F", "Laporan disiplin rasmi, kedudukan rumah, laporan kesalahan murid", "PDF / CSV"),
    ("Wardenku", "#0E5A8A", "Laporan warden, analisis outing, keluar hari ini, papan pantau", "Skrin / PDF"),
    ("Wargaku", "#9A3412", "Senarai kelas dan senarai guru", "CSV / Excel / PDF"),
    ("Enrolmen", "#1B3A9E", "Infografik enrolmen murid (APDM)", "PDF"),
]
baris = "".join(f'<tr><td class="mod" style="--w:{w}"><span class="tanda"></span>{e(n)}</td><td>{e(l)}</td><td class="fmt">{e(f)}</td></tr>' for n, w, l, f in LAPORAN)
slaid(kepala("Bahagian 07 · Pentadbiran", "Laporan untuk pentadbir", "Data dikumpul semasa kerja harian; laporan dijana tanpa kiraan manual", "report-analytics")
      + f'<div class="isi dua-lajur lap"><table class="jadual-lap"><thead><tr><th>Modul</th><th>Laporan</th><th>Format</th></tr></thead><tbody>{baris}</tbody></table>'
        f'<div class="lap-gambar">{bingkai("kelasku-36-contoh-kutipan-desktop.png", "pelayar", "mykusess.web.app/kelasku/")}{bingkai("erelief-11-analisis-bulan.png", "pelayar", "mykusess.web.app/erelief/")}</div></div>')

RAHSIA = [
    ("database", "Data kekal milik sekolah", "Rekod disimpan dalam Google Sheet dan Drive sekolah. MyKUSESS tidak menyimpan kata laluan."),
    ("shield-lock", "Kebenaran di pelayan", "Lajur sulit (cth kata laluan, PIN) tidak dihantar langsung kepada guru, bukan sekadar disorok di skrin."),
    ("eye-off", "Tiada data sulit dalam peranti", "Wargaku dan Kelasku tidak menyimpan rekod dalam telefon; log keluar mengosongkan skrin."),
    ("report-analytics", "Laporan agregat", "Laporan pentadbir Kelasku tanpa nama murid, No. KP, resit atau surat. PdPcku tidak mengeluarkan No. KP."),
    ("map-pin", "Privasi lokasi", "Punchku hanya menyimpan jarak dari sekolah dan ketepatan GPS, bukan koordinat."),
    ("chart-bar", "Statistik tanpa identiti", "Statistik penggunaan menyimpan bilangan sahaja: tiada emel atau nama."),
    ("user-shield", "Akaun berpindah disekat", "Akaun bertanda TPS ditolak oleh setiap modul secara automatik."),
    ("lock", "Had percubaan", "Borang awam (ID DELIMa) dihadkan: 5 percubaan salah = tunggu 30 minit; rekod sekolah tidak didedahkan."),
]
k = "".join(f'<div class="kad ciri"><div class="ik-bulat">{ik(a)}</div><div><h3>{e(b)}</h3><p>{e(c)}</p></div></div>' for a, b, c in RAHSIA)
slaid(kepala("Bahagian 07 · Data", "Kerahsiaan & keselamatan data", "Maklumat warga sekolah dilindungi pada setiap lapisan", "shield-lock")
      + f'<div class="isi"><div class="grid-ciri empat">{k}</div></div>')

PIHAK = [
    ("building", "Pentadbir", ["Gambaran serta-merta: kehadiran murid, guru tiada, yuran, disiplin", "Laporan PDF format rasmi tanpa kiraan manual", "Makluman sampai kepada semua melalui Info dan pop-up", "Keputusan berdasarkan data, bukan anggaran"]),
    ("chalkboard", "Guru", ["Kurang borang kertas dan kerja berulang", "Semua urusan harian dari telefon, satu log masuk", "Hubungi penjaga dan rakan dengan satu tekan", "Eviden tugas (PdPc, bertugas, kelas) tersimpan rapi"]),
    ("school", "Murid", ["Jadual waktu kelas sentiasa terkini", "Laporan PBD dan rekod outing sendiri", "Reset kata laluan ID DELIMa tanpa menunggu", "Takwim aktiviti dan cuti sekolah"]),
    ("heart-handshake", "Ibu bapa", ["Mohon outing / pulang bermalam dari rumah", "Muat turun laporan PBD anak", "Mohon ganti kad dan bayar dalam talian", "Takwim, makluman dan maklumat perhubungan sekolah"]),
]
k = "".join(f'<div class="kad pihak"><div class="pihak-tj"><div class="ik-bulat besar">{ik(a)}</div><h3>{e(b)}</h3></div><ul>{"".join(f"<li>{ik('check')}<span>{e(x)}</span></li>" for x in c)}</ul></div>' for a, b, c in PIHAK)
slaid(kepala("Bahagian 07 · Impak", "Manfaat kepada sekolah", "Setiap pihak dalam komuniti KUSESS mendapat manfaat", "heart-handshake")
      + f'<div class="isi"><div class="grid-pihak">{k}</div></div>')

GARIS = [
    ("28 Nov", "Portal 1.0", "Portal jubin dan modul pertama"),
    ("2 Dis", "ID DELIMa & Jadualku", "Reset kata laluan dan jadual waktu PDF"),
    ("3 Dis", "Statistik", "Penggunaan modul dan anggaran Firestore"),
    ("4 Dis", "PdPcku & Punchku", "Kehadiran PdPc dan kehadiran guru / staf"),
    ("5 Dis", "Kumpulan pengguna", "Jubin mengikut pelawat, murid dan guru"),
    ("6 Dis", "Identiti baharu", "Ikon mk dan tema merah #B3122E"),
    ("9 Dis", "Rupa seragam", "Kepala laman seragam; MOEIS dalam Kelasku"),
    ("15 Dis", "Eksport guru", "Senarai guru ke CSV, Excel dan PDF"),
]
k = "".join(f'<div class="gm"><div class="gm-tarikh">{e(a)}</div><div class="gm-titik"></div><h4>{e(b)}</h4><p>{e(c)}</p></div>' for a, b, c in GARIS)
slaid(kepala("Bahagian 07 · Pembangunan", "Penambahbaikan berterusan", "Contoh keluaran utama sepanjang 2026; versi semasa 1.77.0", "trending-up")
      + f"""<div class="isi"><div class="garis-masa">{k}</div>
<div class="grid-4 bawah-gm">
<div class="kad kecil-kad">{ik("rocket")}<div><h4>165 keluaran</h4><p>Setiap perubahan dicatat dalam log perubahan dengan nombor versi.</p></div></div>
<div class="kad kecil-kad">{ik("list-check")}<div><h4>Ujian automatik</h4><p>Lebih 800 ujian API dan pelayar dijalankan sebelum keluaran.</p></div></div>
<div class="kad kecil-kad">{ik("users")}<div><h4>Maklum balas pengguna</h4><p>Ciri baharu dibina berdasarkan permintaan guru dan pentadbir.</p></div></div>
<div class="kad kecil-kad">{ik("device-mobile")}<div><h4>Diuji di telefon</h4><p>Setiap skrin disemak pada lebar telefon 360–390 px tanpa tatal mendatar.</p></div></div>
</div></div>""")

# ======================================================================================= PENUTUP
slaid(f"""<div class="hero-latar"></div><div class="baji"></div>
<div class="tutup">
  <img class="logo-putih" src="../public/icons/logo-putih.svg">
  <h1 class="kulit-tajuk">Terima kasih</h1>
  <p class="kulit-sub">Satu portal, semua urusan digital {SEKOLAH}.<br>Mulakan hari ini: buka <b>mykusess.web.app</b> dan pasang di skrin utama telefon anda.</p>
  <div class="kulit-oleh"><img src="../public/assets/logo-smsks.png"><div><b>Cikgu Ibrahim bin Kadri</b><span>Penyelaras ICT, {SEKOLAH} · Pembangun MyKUSESS</span></div></div>
</div>
<div class="tutup-qr"><div class="qr" data-qr="https://mykusess.web.app"></div><b>mykusess.web.app</b></div>""", "hero penutup")

# ======================================================================================= HTML
CSS = (DIR / "gaya.css").read_text(encoding="utf-8")
jumlah = len(SLAID)
bahagian = []
for i, (kelas, gaya, isi) in enumerate(SLAID, 1):
    kaki = "" if "hero" in kelas else (f'<footer class="kaki"><img src="../public/icons/logo.svg"><span>Pembentangan MyKUSESS · {SEKOLAH}</span>'
                                        f'<span class="no">{i:02d} <small>/ {jumlah}</small></span></footer>')
    bahagian.append(f'<section class="s {kelas}" style="{gaya}">{isi}{kaki}</section>')
dok = f"""<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8"><title>Pembentangan MyKUSESS</title><style>{CSS}</style></head>
<body>{''.join(bahagian)}
<script src="../public/warga/vendor/qrcode.js"></script>
<script>
document.querySelectorAll('.qr[data-qr]').forEach(function (el) {{
  var q = qrcode(0, 'M'); q.addData(el.dataset.qr); q.make();
  var n = q.getModuleCount(), d = '';
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 2) + ' ' + (r + 2) + 'h1v1h-1z';
  el.innerHTML = '<svg viewBox="0 0 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#2A1A1A" d="' + d + '"/></svg>';
}});
document.body.dataset.sedia = '1';
</script></body></html>"""
(DIR / "slaid.html").write_text(dok, encoding="utf-8")
print("slaid:", jumlah)
