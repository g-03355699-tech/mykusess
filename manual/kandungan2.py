# -*- coding: utf-8 -*-
"""Kandungan buku manual MyKUSESS, bahagian 4 (modul guru)."""
from blok import *

BAB4 = [
  bab("04", "Pengurusan harian guru", "Kehadiran, kelas, penggantian, bilik, jadual dan direktori",
      [("Punchku", "map-pin-check", "#4D7C0F"), ("Guruku", "school", "#B3122E"), ("PdPcku", "clipboard-check", "#5B21B6"), ("Kelasku", "chalkboard", "#12386B"),
       ("e-Relief", "calendar-user", "#334155"), ("e-Booking", "calendar-time", "#86198F"), ("Jadualku", "table", "#166534"), ("Wargaku", "users-group", "#9A3412")]),

  # ---------------------------------------------------------------- PUNCHKU
  modul("punchku", "Punchku", "#4D7C0F", "map-pin-check", "Bahagian 04", "Punchku", "Rekod masuk dan keluar guru dan staf",
        apa="Rekod masa masuk dan keluar sekolah dengan telefon. Rekod hanya diterima di dalam kawasan sekolah, disahkan dengan lokasi (GPS) telefon anda.",
        pengguna=["Guru", "Staf", "Pentadbir"], masuk="ID DELIMa / @kusess.edu.my"),
  J(["Tab", "Kegunaan"], [["**Rekod**", "Rekod MASUK, KELUAR dan keluar sebentar (time slip)."], ["**Rekod Saya**", "Rekod sebulan: masa, lewat, keluar awal, time slip dan PDF."],
     ["**Laporan**", "Pentadbir dan admin: kehadiran harian dan bulanan semua guru dan staf."], ["**Panduan**", "Penerangan penuh dan cara mengatasi masalah lokasi."]], [22, 78]),
  T("Rekod MASUK dan KELUAR", [
      "Buka jubin **Punchku** apabila tiba di sekolah. Benarkan akses lokasi jika telefon bertanya.",
      "Tunggu sehingga kotak hijau **Anda di dalam kawasan sekolah** dipaparkan.",
      "Tekan **Rekod MASUK**. Masa direkod mengikut jam pelayan.",
      "Sebelum balik, buka Punchku semula dan tekan **Rekod KELUAR**.",
    ], "pk_masuk", [(8, 47, 2), (8, 59, 3)], id="t-punch", nota=("penting", "Tidak direkod secara automatik", "Anda mesti membuka Punchku dan menekan butang setiap kali masuk dan keluar.")),
  T("Keluar sebentar (time slip)", [
      "Selepas merekod masuk, tekan **Keluar sebentar (time slip)** sebelum meninggalkan sekolah.",
      "Taip sebab atau pilih cadangan, contohnya **Mesyuarat / taklimat**.",
      "Tekan **Keluar sebentar**.",
      "Apabila kembali ke sekolah, tekan **Rekod MASUK SEMULA**.",
      "Sebelum balik, tekan **Rekod KELUAR** seperti biasa.",
    ], "pk_slip", [(5, 73, 2), (95, 90, 3)], id="t-slip", nota=("info", "Rekod sahaja, bukan kelulusan", "Time slip tidak dikira lewat atau keluar awal. Ikut arahan pentadbir tentang kebenaran keluar.")),
  T("Semak rekod sendiri", [
      "Buka tab **Rekod Saya**.",
      "Gunakan anak panah untuk memilih bulan.",
      "Baca label pada setiap hari: Tepat masa, Lewat, Tiada rekod keluar, e-Relief, Time slip atau Manual.",
      "Tekan **PDF** untuk menyimpan rekod bulan itu.",
    ], "pk_saya", [(60, 20, 1), (5, 36, 2), (60, 63, 3)]),
  T("Lokasi tidak dapat dibaca", [
      "Benarkan lokasi untuk mykusess.web.app. **Android:** ikon kunci di sebelah alamat → Kebenaran → Lokasi → Benarkan. **iPhone:** Tetapan → Privasi & Keselamatan → Perkhidmatan Lokasi → Safari → Semasa Menggunakan App.",
      "Hidupkan GPS dan berdiri di kawasan terbuka atau berhampiran tingkap.",
      "Tekan **Semak lokasi semula**.",
    ], "pk_tolak", [(5, 42, 1), (5, 52, 3)], nota=("info", "Masih gagal, atau terlupa merekod?", "Maklumkan admin MyKUSESS. Admin boleh menambah rekod bagi pihak anda (ditanda **Manual**).")),
  T("Pentadbir: laporan kehadiran", [
      "Buka tab **Laporan** (pentadbir dan admin sahaja).",
      "Pilih **Harian** atau **Bulanan**, kemudian tarikh.",
      "Pilih **Guru** atau **Staf**. Semak bilangan sudah masuk, lewat dan belum masuk.",
      "Tekan **PDF** atau **Cetak**. Tekan nama seseorang untuk rekod hariannya.",
    ], "pk_lapor", [(62, 20, 1), (5, 31, 2), (5, 56, 3), (5, 74, 4)]),
  N("petua", "Bercuti, berkursus atau bertugas di luar?", "Isi **e-Relief** seperti biasa. Hari itu tidak dikira sebagai tidak hadir, dan tiada rekod diperlukan dalam Punchku."),

  # ---------------------------------------------------------------- GURUKU
  modul("guruku", "Guruku", "#B3122E", "school", "Bahagian 04", "Guruku", "Portal harian guru dan guru bertugas",
        apa="Kehadiran murid, laporan guru bertugas, Program 3K, klinik, ucapan pagi, jadual bertugas, keberadaan guru dan laporan kerosakan di satu tempat.",
        pengguna=["Guru", "Guru Bertugas", "Ketua GB", "Admin"], masuk="ID DELIMa / @kusess.edu.my"),
  T("Kenali Dashboard Guruku", [
      "**Jubin peranan:** Guru / GB, Ketua GB atau Admin, mengikut peranan anda.",
      "**Guru Bertugas:** nama dan tugasan pada tarikh yang dipilih.",
      "**Kehadiran dan Program 3K:** status setiap tingkatan. Hijau = sudah direkod, merah = belum.",
    ], "gr_dash", [(5, 16, 1), (5, 25, 2), (5, 58, 3)], jenis="bahagian", lebar=184),
  T("Rekod kehadiran murid", [
      "Dashboard → **Guru / GB** → tab **Kehadiran** → **Rekod**.",
      "Pilih **Tarikh** dan **Kelas**. Kelas hijau sudah direkod; kelas merah belum.",
      "Tandakan murid yang **tidak hadir** sahaja dan pilih sebabnya. Kelas besar? Taip nama dalam **Cari nama murid**.",
      "Tekan **Simpan**. Rekod boleh dibuka dan dikemas kini semula.",
    ], "gr_hadir", [(4, 20, 1), (5, 32, 2), (5, 92, 3)], id="t-hadir"),
  T("Hantar status kehadiran melalui WhatsApp", [
      "Tekan **Peringatan WhatsApp** untuk menghantar senarai kelas yang belum merekod kepada kumpulan guru.",
      "Untuk satu tingkatan, tekan **Status Tingkatan (WhatsApp)**.",
      "Pilih tingkatan dan semak pratonton mesej.",
      "Tekan **Hantar ke WhatsApp** dan pilih kumpulan.",
    ], "gr_tgkt", [(5, 21, 1), (5, 28, 2), (5, 41, 3)]),
  T("Cetak laporan kehadiran", [
      "Tab **Kehadiran** → **Laporan & Cetak**.",
      "Pilih **Harian** atau **Mingguan**, kemudian tarikh atau minggu, dan kelas jika perlu.",
      "Semak nama **Guru Bertugas** dalam laporan; ubah jika ada guru ganti.",
      "Tekan **Jana Laporan** untuk melihatnya, **Cetak** untuk mencetak atau **PDF** untuk memuat turun.",
    ], "gr_lapor", [(52, 32.5, 1), (5, 46, 2), (5, 79, 4)], id="t-laporhadir"),
  G([("kertas:guruku-pdf-kehadiran", "Laporan kehadiran harian"), ("kertas:guruku-laporan-mingguan", "Laporan kehadiran mingguan"), ("kertas:guruku-pdf-klinik", "Laporan klinik harian")], tajuk="Contoh PDF yang dijana oleh Guruku"),
  T("Program 3K: semak status", [
      "Buka tab **3K** → **Status** dan pilih minggu.",
      "Titik pada setiap tingkatan: hijau = sudah dinilai, jingga = separuh, merah = belum.",
      "Tingkatan bertanda **TUGASAN ANDA** ialah tugasan anda minggu itu. Tekan **Nilai Tingkatan … Sekarang**.",
    ], "gr_3k", [(28, 20, 1), (6, 61, 2), (6, 84, 3)]),
  T("Program 3K: beri markah", [
      "Pada **Semakan**, pilih Tingkatan, Minggu dan Tarikh Semakan.",
      "Tekan kotak markah kelas. Papan markah muncul bersama perkara yang disemak.",
      "Pilih tahap (contohnya **Cemerlang**), kemudian nombor markahnya. Papan terus beralih ke item seterusnya.",
      "Tekan **Simpan**, kemudian **PDF 3K** untuk laporan dan anugerah bintang.",
    ], "gr_papan", [(57, 43, 2), (4, 68, 3)], id="t-3k", nota=("info", "Rubrik 100 markah", "Kebersihan 50, maklumat asas dan penting 40, inovasi 10. Tekan **Rubrik pemarkahan** untuk melihat rubrik penuh.")),
  T("Rekod murid ke klinik", [
      "Buka tab **Klinik** dan semak tarikh.",
      "Taip sebahagian nama murid dan tekan namanya. Ulang untuk murid lain.",
      "Semak sebab setiap murid dan pilih sesi **Pagi** atau **Petang**.",
      "Tekan **Tambah … murid**. Tekan **PDF Klinik** untuk senarai harian.",
    ], "gr_klinik", [(52, 20, 1), (5, 55, 2)], id="t-klinik"),
  T("Catat ucapan pagi", [
      "Buka tab **Ucapan Pagi** dan semak tarikh perhimpunan.",
      "Isi **Nama yang berucap**, atau tekan nama guru yang bertugas Ucapan Pagi.",
      "Tulis ucapan, satu perkara sebaris, kemudian tekan **Simpan Ucapan**. Ulang bagi setiap orang yang berucap.",
      "Tekan **PDF Laporan Perhimpunan Pagi**.",
    ], "gr_ucapan", [(76, 20, 1), (5, 58, 2), (5, 93, 3)]),
  T("Lihat jadual bertugas saya", [
      "Buka tab **Jadual** dan pilih minggu.",
      "Tugasan anda ditanda **(saya)** dan berlatar kuning.",
      "Tekan **PDF Jadual** untuk memuat turun jadual minggu itu.",
      "Buka tab **Analisa** untuk melihat tugasan akan datang dan sejarah tugasan anda.",
    ], "gr_jadual", [(5, 27, 1), (5, 72, 2), (5, 57, 3)]),
  T("Semak keberadaan guru", [
      "Buka tab **Keberadaan** dan pilih tarikh.",
      "Semak senarai **Urusan Rasmi** dan **Cuti**: jenis, tempat, penganjur dan sama ada relief diperlukan.",
      "Kumpulan bertugas: tekan **PDF Mingguan**, cetak, tandatangan dan simpan dalam fail di pejabat.",
    ], "gr_ada", [(76, 27, 1), (4, 63, 2)], nota=("info", "Daripada e-Relief", "Senarai ini diambil daripada borang e-Relief secara automatik. Pembetulan dibuat dalam e-Relief.")),
  T("Lapor kerosakan", [
      "Buka tab **Kerosakan**. Pilih **Lokasi** dan taip bilik atau butiran.",
      "Pilih **Kategori** dan tulis keterangan kerosakan.",
      "Pilih tahap **Biasa** atau **Segera**. Tambah gambar jika ada.",
      "Tekan **Hantar Laporan**. Bagi laporan Segera, tekan **Maklumkan melalui WhatsApp**.",
      "Pantau status: **Baharu → Dalam Tindakan → Selesai**.",
    ], "gr_rosak", [(5, 43, 1), (5, 65, 2), (5, 99, 3)], id="t-rosak"),
  T("Ketua Guru Bertugas: bina kumpulan (sekali setahun)", [
      "Dashboard → **Ketua GB** → tab **Kumpulan**. Pilih tahun dan ahli kumpulan daripada Senarai Guru.",
      "Tandakan **Ketua turut bertugas** jika anda juga diberi tugas.",
      "Isi **Pengecualian Tugasan** bagi guru yang tidak boleh melakukan tugasan tertentu.",
      "Tekan **Simpan Kumpulan**.",
    ], "gr_kump", [(27, 19, 1), (5, 96, 4)]),
  T("Ketua Guru Bertugas: susun jadual mingguan", [
      "Buka tab **Jadual** dan pilih minggu. Tandakan **Cuti** pada hari tiada persekolahan.",
      "Tandakan guru yang ada tugas luar dalam **Guru Tidak Dapat Bertugas**.",
      "Tekan **Agih Automatik**. Tugasan diagih secara adil mengikut sejarah; tekan semula untuk cadangan lain.",
      "Semak agihan, ubah jika perlu, kemudian tekan **Simpan Jadual** dan **PDF Jadual**.",
    ], "gr_ketua", [(5, 47, 1), (8, 78.5, 3), (5, 96, 4)], nota=("petua", "Guru tidak dapat bertugas di saat akhir?", "Tandakan guru itu, kemudian tekan **Ganti Automatik**. Hanya tugasan yang terjejas diganti.")),

  # ---------------------------------------------------------------- PDPCKU
  modul("pdpcku", "PdPcku", "#5B21B6", "clipboard-check", "Bahagian 04", "PdPcku", "Kehadiran murid dalam kelas pada setiap waktu PdPc",
        apa="Kesan murid yang berada di sekolah tetapi tidak masuk kelas. Rekod ini juga menjadi eviden bahawa guru telah masuk ke kelas dan memastikan keberadaan murid.",
        pengguna=["Semua guru"], masuk="ID DELIMa / @kusess.edu.my"),
  J(["", "Guruku → Kehadiran", "PdPcku"], [["**Apa yang direkod**", "Murid hadir ke sekolah", "Murid berada di dalam kelas"], ["**Bila**", "Sekali sehari", "Setiap waktu PdPc"], ["**Siapa merekod**", "Guru yang merekod kehadiran kelas", "Guru yang mengajar pada waktu itu"]], [26, 37, 37]),
  T("Buka senarai murid", [
      "Buka tab **Semak**. Tarikh hari ini sudah diisi.",
      "Pilih tingkatan, kemudian **kelas**.",
      "Tekan **waktu** anda. Jika lebih daripada satu waktu, tekan waktu pertama, kemudian waktu terakhir.",
      "Pilih **mata pelajaran**.",
      "Tekan **Buka senarai murid**.",
    ], "pc_semak2", [(5, 21, 2), (5, 46, 3), (5, 80, 4), (5, 87.5, 5)], id="t-pdpc"),
  T("Tanda murid dan simpan", [
      "Semua murid bermula sebagai **✓ Hadir**. Tanda murid berkenaan sahaja.",
      "**✕ Tiada:** murid tiada dan anda tidak tahu sebabnya.",
      "**S Bersebab:** murid tiada dengan sebab yang diketahui. Pilih sebabnya.",
      "**L Lewat:** murid masuk selepas sesi bermula. Pilih tempoh lewat; lewat dikira hadir.",
      "Tekan **Simpan kehadiran**.",
    ], "pc_senarai", [(42, 57, 1), (55, 91.5, 2), (68, 75, 3), (89, 57, 4), (5, 99, 5)]),
  T("Murid masuk lewat selepas anda menyimpan", [
      "Dalam tab **Semak**, tekan sesi yang bertanda **Direkod** di bawah **Kelas saya**.",
      "Tekan **L** pada nama murid itu.",
      "Pilih tempoh lewat (setiap 5 minit). Butang bertanda **sekarang** ialah tempoh mengikut masa semasa.",
      "Tekan **Simpan kehadiran** semula.",
    ], "pc_lewat", [(78, 57, 3)]),
  T("Guru ganti dan catatan", [
      "Rekod kelas seperti biasa.",
      "Di bawah senarai murid, tandakan **Saya guru ganti (relief) bagi sesi ini**.",
      "Pilih nama guru yang anda ganti.",
      "Tulis **Catatan** jika perlu, contohnya kelas kotor. Semua guru boleh membacanya.",
      "Tekan **Simpan kehadiran**.",
    ], "pc_ganti", [(5, 51, 2), (5, 61, 3), (5, 73, 4), (5, 83, 5)]),
  T("Kelas bergabung (contohnya bahasa asing)", [
      "Buka tab **Kumpulan** → **Kumpulan baharu**.",
      "Isi nama kumpulan dan pilih mata pelajaran.",
      "Tekan kelas yang terlibat dan tandakan murid kumpulan itu.",
      "Tekan **Simpan**. Selepas ini, pilih **Kumpulan gabungan** semasa menyemak.",
    ], "pc_kump", [(50, 20, 1), (5, 38, 2), (5, 66, 3)], nota=("info", "Semua murid beberapa kelas bergabung?", "Tidak perlu membina kumpulan. Tekan lebih daripada satu kelas semasa memilih kelas.")),
  T("Betulkan atau padam sesi", [
      "Dalam tab **Semak**, tekan **Sesi saya (30 hari lepas)**.",
      "Tekan **Sunting** untuk membetulkan tanda murid, guru ganti atau catatan.",
      "Tersilap kelas, waktu atau mata pelajaran? Tekan **Padam** dan rekod semula.",
    ], "pc_sesi", [(5, 62, 2), (62, 62, 3)]),
  T("Lihat laporan", [
      "Buka tab **Laporan** dan pilih **Harian** (satu kelas) atau **Mingguan** (sekolah, tingkatan atau kelas).",
      "Pilih tarikh dan kelas.",
      "Semak **Perlu perhatian**: murid yang tidak masuk kelas, tiada sepanjang hari, bersebab dan lewat.",
      "Tekan **PDF** untuk menyimpan atau berkongsi laporan.",
    ], "pc_harian", [(5, 31, 1), (5, 48, 2), (5, 75, 3), (5, 64.5, 4)], nota=("info", "Maksud “Tidak masuk kelas”", "Murid ditanda Tiada pada sesuatu waktu, tetapi direkod Hadir pada waktu lain hari yang sama.")),
  N("petua", "Lebih pantas pada kali kedua", "Kelas yang pernah anda rekod muncul sebagai pintasan dalam **Kelas saya**. Satu tekan terus ke senarai murid."),

  # ---------------------------------------------------------------- KELASKU
  modul("kelasku", "Kelasku", "#12386B", "chalkboard", "Bahagian 04", "Kelasku", "Buku rekod digital guru kelas",
        apa="Yuran, resit, surat / MC dan laporan MOEIS kelas anda. Setiap guru kelas mendapat Google Sheet dan folder Drive sendiri; guru lain tidak boleh melihat rekod anda.",
        pengguna=["Guru kelas", "Rakan guru", "Pentadbir (laporan)"], masuk="ID DELIMa / @kusess.edu.my"),
  J(["Tab", "Kegunaan"], [["**Yuran**", "Kutipan, bayaran, resit, peringatan dan murid yang ditaja."], ["**Surat**", "Surat sakit / MC, surat ibu bapa dan surat rasmi."], ["**Murid**", "Senarai murid daripada APDM dan nombor telefon penjaga."],
     ["**MOEIS**", "Hantar laporan kehadiran bulanan kelas."], ["**Tetapan**", "Jenis yuran, kadar, arahan bayaran, rakan guru dan tahun baharu."]], [20, 80]),
  T("Kali pertama: sediakan kelas anda", [
      "Buka jubin **Kelasku** dan log masuk.",
      "Pilih kelas yang anda menjadi guru kelasnya.",
      "Tekan **Sediakan Kelasku**. Google Sheet, folder Drive dan senarai murid disediakan secara automatik.",
      "Buka **Tetapan** untuk menyemak jenis yuran, kadar dan arahan bayaran.",
    ], "kl_sedia", [(5, 60, 2), (5, 67, 3)], nota=("info", "Kelas tidak boleh dipilih?", "Kelas bertanda **Sudah diambil** atau **Dikunci** direkod oleh guru lain. Hubungi admin jika anda guru kelasnya.")),
  T("Rekod bayaran yuran", [
      "Tab **Yuran** → tekan nama murid → **Rekod bayaran**.",
      "Muat naik resit: **Pilih / ambil**, **Tampal** atau seret fail. Resit dibaca secara automatik.",
      "Semak tarikh, jumlah dan nombor rujukan yang diisi sendiri (medan berwarna).",
      "Tekan **Agih automatik**, atau tandakan yuran yang dibayar.",
      "Tekan **Simpan bayaran**.",
    ], "kl_bayar", [(5, 17, 3), (92, 44.5, 4), (48, 67, 5)], id="t-yuran", nota=("amaran", "Semak sebelum simpan", "Bacaan automatik boleh tersilap. Amaran dipaparkan jika nombor rujukan yang sama pernah direkod.")),
  T("Butiran murid: baki, resit dan penyata", [
      "Tekan nama murid dalam tab **Yuran** untuk melihat caj, bayaran dan baki setiap yuran.",
      "Tekan **Peringatan baki** untuk menghantar WhatsApp kepada penjaga. Mesej sudah siap ditaip.",
      "Tekan **Penyata PDF untuk ibu bapa**, atau hantar **Pautan penyata** yang dikemas kini sendiri.",
      "Pada setiap bayaran, tekan **Cetak** untuk resit penerimaan.",
    ], "kl_murid", [(5, 30, 1), (12, 64, 2), (5, 82, 3)]),
  T("Peringatan yuran secara pukal", [
      "Tab **Yuran** → **Peringatan pukal**.",
      "Semak penerima dan baki murid yang dipaparkan.",
      "Tekan **Hantar kepada Bapa / Penjaga**. WhatsApp dibuka; hantar mesej dan kembali ke Kelasku untuk murid seterusnya.",
      "Tekan **Langkau** untuk murid seterusnya atau **Berhenti** untuk menamatkan giliran.",
    ], "kl_giliran", [(4, 63, 2), (4, 78.5, 3), (4, 85, 4)]),
  T("Rekod surat / MC", [
      "Tab **Surat** → **Tambah surat / MC**, atau tekan nama murid → **Surat / MC**.",
      "Pilih **jenis surat**.",
      "Tekan **Pilih / ambil** untuk melampirkan gambar atau PDF surat. Tarikh, jenis dan catatan diisi secara automatik.",
      "Semak maklumat, kemudian tekan **Simpan surat**.",
    ], "kl_surat", [(4, 31, 2), (5, 67, 3), (52, 94, 4)], id="t-surat"),
  T("Hantar laporan MOEIS", [
      "Muat turun laporan kehadiran bulanan kelas daripada MOEIS sebagai PDF.",
      "Dalam Kelasku, buka tab **MOEIS** dan pilih bulan.",
      "Tekan kotak kelas yang bertanda **Belum**.",
      "Tekan **Pilih fail PDF** (had 10 MB), kemudian **Hantar ke Drive**. Kotak hijau bermaksud sudah dihantar.",
    ], "kl_moeis", [(5, 39, 2), (50, 85, 3)], id="t-moeis", nota=("info", "Bukan guru kelas?", "Semua guru boleh menghantar bagi mana-mana kelas melalui butang **Hantar MOEIS** pada skrin Sediakan Kelasku.")),
  T("Murid yang ditaja", [
      "Tab **Yuran** → **Murid ditaja** → **1. Isytihar murid**.",
      "Taip nama penaja dan pilih yuran yang ditaja.",
      "Tandakan murid-murid, kemudian tekan **Isytihar**.",
      "Apabila slip bayaran pukal diterima, buka **2. Bayaran penaja**, lampirkan slip sekali sahaja dan tekan **Rekod bayaran**.",
    ], "kl_isytihar", [(5, 8, 1), (4, 29, 2), (5, 73, 3)]),
  T("Pentadbir: laporan semua kelas", [
      "Buka tab **Laporan** (guru yang dibenarkan) atau **Admin**.",
      "Pilih **Yuran ikut kelas**, **Ikut jenis yuran**, **Kutipan (RM)** atau **Penggunaan**.",
      "Tekan **Kira semula** untuk angka terkini dan **Cetak** untuk mencetak.",
    ], "kl_kutip", [(62, 56, 2), (62, 38, 3)], nota=("info", "Kerahsiaan", "Laporan ini hanya ringkasan. Nama murid, No. KP, resit dan surat tidak dipaparkan.")),
  T("Tetapan kelas dan rakan guru", [
      "Buka tab **Tetapan**. Tekan **Tukar kelas** jika tersalah pilih kelas.",
      "Buka **Google Sheet saya** atau **Folder Drive saya** untuk melihat rekod asal. Jangan ubah tajuk lajur.",
      "Tambah emel **Rakan guru** (penolong guru kelas) supaya dia boleh merekod untuk kelas yang sama.",
      "Tatal ke bawah untuk jenis yuran, kadar harian, arahan bayaran, ambilan dan **Sampah** (bayaran yang dipadam).",
    ], "kl_tetap", [(65, 39, 1), (5, 48, 2), (4, 75.5, 3)]),

  # ---------------------------------------------------------------- E-RELIEF
  modul("erelief", "e-Relief", "#334155", "calendar-user", "Bahagian 04", "e-Relief", "Ketidakhadiran guru dan jadual penggantian",
        apa="Maklumkan ketidakhadiran anda, lihat siapa yang tiada, dan semak kelas yang perlu anda ganti.",
        pengguna=["Semua guru", "Admin"], masuk="ID DELIMa / @kusess.edu.my"),
  N("penting", "Isi sebelum 2:00 petang", "Borang untuk cuti hari berikutnya mesti diisi **sebelum 2:00 petang**. Borang lewat masih diterima, tetapi nama anda berwarna merah dalam senarai."),
  T("Isi borang ketidakhadiran", [
      "Buka tab **Borang**. Nama anda sudah diisi.",
      "Pilih **Sebab** dan **tarikh** mula serta akhir.",
      "Isi penganjur dan tempat jika berkursus atau bertugas rasmi.",
      "Jawab **Adakah perlu direlief?** dan lampirkan PDF atau gambar surat jika ada.",
      "Tekan **Hantar borang** di bahagian bawah dan sahkan.",
    ], "er_borang", [(39, 20, 1), (4, 46, 2), (4, 65, 3), (4, 86, 4)], id="t-relief"),
  T("Tiada untuk beberapa waktu sahaja", [
      "Di atas kotak **Nota**, tekan **Ya** (guru tidak tiada sepanjang hari).",
      "Tekan waktu **mula**, kemudian waktu **akhir**.",
      "Tekan **Masukkan ke nota**. Ayatnya ditulis secara automatik.",
    ], "er_waktu", [(48, 56, 2), (52, 95, 3)], nota=("info", "Isi tarikh dahulu", "Mulai 4 Januari 2027, masa waktu pada hari Isnin berbeza daripada hari lain.")),
  T("Semak kelas yang perlu saya ganti", [
      "Buka tab **Penggantian** → **Jadual penggantian**.",
      "**Penggantian saya** memaparkan waktu, kelas, subjek, bilik dan guru yang diganti.",
      "Tekan ikon kalendar untuk menyimpan penggantian ke kalendar telefon, dengan peringatan 10 minit.",
      "Tekan **Semua** untuk melihat semua penggantian dan menghubungi guru ganti melalui WhatsApp.",
    ], "er_ganti", [(5, 28, 1), (5, 51, 2), (6, 82, 3), (90, 51, 4)], id="t-ganti"),
  T("Lihat PDF jadual ganti", [
      "Dalam tab **Penggantian**, tekan **PDF penggantian**.",
      "Tekan tarikh yang bertanda titik.",
      "Pilih **Lihat** atau **Muat turun**. Laporan bulanan berada di bawah kalendar.",
    ], "er_pdf", [(94, 28, 1), (6, 64, 2), (5, 94, 3)]),
  T("Semak rekod dan tambah lampiran", [
      "Buka tab **Rekod Saya** untuk melihat bilangan rekod, hari tiada dan borang lewat.",
      "Surat rasmi baru diterima? Tekan rekod itu, kemudian **Tambah lampiran** → **Simpan lampiran**.",
      "Tekan **Simpan PDF** untuk menyimpan rekod tahun itu.",
    ], "er_saya", [(57, 20, 1), (5, 75, 3)], nota=("amaran", "Tersilap isi borang?", "Guru tidak boleh mengubah atau memadam rekod yang sudah dihantar. Hubungi admin MyKUSESS.")),
  T("Lihat senarai guru tiada", [
      "Buka tab **Senarai** dan pilih Hari, Minggu atau Bulan. Tekan tarikh untuk memilih hari lain.",
      "Taip nama guru atau sebab dalam kotak carian.",
      "Tekan nama untuk maklumat penuh.",
    ], "er_senarai", [(8, 30.5, 1), (5, 58, 2), (4, 76, 3)], nota=("info", "Maksud warna", "Nama **merah** = borang diisi lewat. Kotak **kuning** = rekod anda. **Tiada lampiran** = bukti belum dimuat naik.")),
  T("Lihat analisis", [
      "Buka tab **Analisis** dan pilih **Ketidakhadiran** atau **Penggantian**.",
      "Pilih bulan dan tahun, atau **Setahun**.",
      "Tekan **Simpan PDF** untuk menyimpan infografik.",
      "Semak jumlah hari guru tiada, hari kemuncak dan perbandingan dengan bulan sebelumnya.",
    ], "er_analisis", [(8, 34, 1), (24, 46.5, 2), (5, 53.5, 3), (5, 78, 4)]),

  # ---------------------------------------------------------------- E-BOOKING
  modul("ebooking", "e-Booking", "#86198F", "calendar-time", "Bahagian 04", "e-Booking", "Tempahan bilik khas",
        apa="Tempah makmal komputer, bilik kuliah, pusat media, dewan dan bilik lain, dan lihat siapa yang sudah menempahnya.",
        pengguna=["Semua guru", "Admin"], masuk="ID DELIMa / @kusess.edu.my"),
  C([("clock", "Maksimum 2 jam", "Had tempoh bagi satu tempahan."), ("calendar-event", "2 hari lebih awal", "Tempahan dibuka seawal 2 hari sebelum tarikh penggunaan."), ("shield-check", "Tiada pertindihan", "Masa yang sudah ditempah ditolak secara automatik.")]),
  T("Tempah bilik: pilih bilik dan masa", [
      "Buka tab **Tempah** dan pilih **Bilik**.",
      "Pilih **Tarikh**. Tempahan sedia ada pada hari itu dipaparkan.",
      "Tekan **Pilih masa**.",
    ], "eb_borang", [(5, 45, 1), (5, 54.5, 2), (5, 64, 3)], id="t-tempah"),
  T("Pilih waktu dan hantar", [
      "Tekan waktu **mula**, kemudian waktu **akhir**. Waktu berjalur sudah ditempah.",
      "Di luar waktu PdPc? Taip **Masa mula** dan **Masa tamat** sendiri.",
      "Tekan **Guna masa ini**.",
      "Pilih tingkatan, kelas, subjek dan tujuan, kemudian tekan **Tempah bilik**.",
    ], "eb_masa", [(5, 48, 1), (5, 77, 2), (52, 95, 3)]),
  T("Lihat tempahan bilik", [
      "Buka tab **Bilik** dan pilih Hari, Minggu atau Bulan.",
      "Tekan nama bilik untuk melihat nama guru dan masa tempahan.",
      "Tekan **Tempah** untuk terus menempah bilik itu.",
    ], "eb_bilik", [(5, 29, 1), (5, 61, 2), (90, 60, 3)]),
  T("Ubah, padam dan simpan rekod", [
      "Buka tab **Rekod Saya** dan pilih tempoh: Semasa, Minggu, Bulan atau Tahun.",
      "Tekan tempahan, kemudian **Ubah tempahan** atau **Padam tempahan**.",
      "Tekan **Simpan PDF** untuk menyimpan senarai.",
    ], "eb_saya", [(5, 37, 1), (6, 76, 2), (5, 59, 3)], nota=("petua", "Tidak jadi menggunakan bilik?", "Padam tempahan anda supaya guru lain boleh menggunakannya.")),
  T("Lihat analisis penggunaan bilik", [
      "Buka tab **Analisis** dan pilih bulan dan tahun, atau **Setahun**.",
      "Tekan **Simpan PDF** untuk laporan.",
      "Semak jumlah tempahan, bilik paling kerap digunakan, serta waktu dan hari paling sibuk.",
    ], "eb_analisis", [(20, 38.5, 1), (5, 45.5, 2), (5, 73, 3)]),

  # ---------------------------------------------------------------- JADUALKU
  modul("jadualku", "Jadualku", "#166534", "table", "Bahagian 04", "Jadualku", "Jadual waktu guru, kelas dan bilik",
        apa="Jadual waktu terkini dalam bentuk PDF: jadual anda sendiri, guru lain, kelas, bilik dan jadual induk.",
        pengguna=["Guru", "Murid (jadual kelas)"], masuk="ID DELIMa / @kusess.edu.my"),
  T("Cari dan lihat jadual", [
      "Tab **Saya** terus memaparkan jadual waktu anda.",
      "Taip nama guru, kelas atau bilik dalam kotak carian, atau buka tab **Guru**, **Kelas**, **Bilik** dan **Induk**.",
      "Tekan **Lihat** untuk membuka pemapar, atau **Muat turun** untuk menyimpan PDF.",
      "Pilih **Versi** lama jika perlu merujuk jadual terdahulu.",
    ], "jd_guru", [(5, 17, 1), (5, 43, 2), (12, 96, 3), (38, 32.5, 4)], lebar=182),
  T("Guna pemapar jadual", [
      "Tekan anak panah di atas untuk jadual sebelum atau selepas.",
      "Tekan **−** dan **+** untuk zum. Tekan ikon **Putar** supaya helaian memenuhi skrin telefon.",
      "Tekan **☆** untuk menyemat jadual yang kerap dilihat. Pintasannya muncul dalam tab Saya.",
      "Tekan **Muat turun**, **Kongsi** atau **Tab baharu**.",
    ], "jd_pemapar", [(92, 20.5, 1), (52, 89, 2), (66, 12.5, 3), (5, 96, 4)], lebar=182, nota=("info", "Jadual saya tiada?", "Nama pada fail jadual mungkin berbeza daripada senarai guru. Cari dalam tab **Guru** dan maklumkan admin.")),

  # ---------------------------------------------------------------- WARGAKU
  modul("wargaku", "Wargaku", "#9A3412", "users-group", "Bahagian 04", "Wargaku", "Direktori guru dan murid, untuk guru sahaja",
        apa="Maklumat perhubungan guru, senarai murid bergambar mengikut kelas, kod QR kad MyKUSESS dan butiran APDM.",
        pengguna=["Guru", "Admin"], masuk="ID DELIMa / @kusess.edu.my"),
  N("amaran", "Maklumat sulit", "Gunakan untuk urusan rasmi sekolah sahaja. Jangan kongsi tangkapan layar, simpan fail eksport di tempat selamat, dan log keluar daripada peranti yang dikongsi."),
  T("Cari guru", [
      "Buka tab **Guru** dan taip nama, jawatan, gred atau emel.",
      "Tekan nama untuk maklumat penuh. Butang **WhatsApp** membuka perbualan dengan guru itu.",
      "Tekan **Eksport** untuk menyimpan senarai sebagai CSV, Excel atau PDF.",
    ], "wg_guru", [(5, 41, 1), (4, 59.5, 2), (92, 52, 3)]),
  T("Cari murid dan hubungi penjaga", [
      "Buka tab **Murid** → pilih tingkatan → kelas → tekan nama murid. Atau taip sekurang-kurangnya dua huruf nama.",
      "Kod QR kad MyKUSESS murid dipaparkan di sebelah gambar.",
      "Tekan **WhatsApp Penjaga 1** atau **2**. Mesej salam sudah siap ditaip.",
      "Tekan **APDM** untuk butiran terperinci.",
    ], "wg_murid", [(94, 27, 2), (20, 47.5, 3), (5, 88, 4)], id="t-penjaga"),
  T("Eksport senarai", [
      "Dalam senarai guru atau senarai kelas, tekan **Eksport**.",
      "Tandakan lajur yang diperlukan (senarai guru).",
      "Pilih **CSV**, **Excel** atau **PDF**, kemudian muat turun atau kongsi fail.",
    ], "wg_eksport", [(5, 55, 2), (5, 67, 3)]),
]
