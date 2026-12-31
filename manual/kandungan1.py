# -*- coding: utf-8 -*-
"""Kandungan buku manual MyKUSESS, bahagian 1 hingga 3. Sunting teks di sini, kemudian jalankan bina.py dan alat/jana.js.
Blok: T = tugasan berlangkah, J = jadual, N = nota, C = kad ciri, G = galeri skrin, L = skrin komputer, P = perenggan, H = tajuk kecil, S = soal jawab.
**teks** = tebal. tanda = [(x%, y%, nombor langkah)] pada gambar."""
from blok import *

BAB1 = [
  bab("01", "Pengenalan", "Apa itu MyKUSESS, siapa yang menggunakannya dan di mana hendak bermula",
      [("Apa itu MyKUSESS", "bulb", "#B3122E"), ("Siapa menggunakan apa", "users", "#1B3A9E"), ("Saya mahu… (carian pantas)", "list-check", "#E07B00")]),

  modul("pengenalan", "Pengenalan", "#B3122E", "bulb", "Bahagian 01", "Apa itu MyKUSESS", "Satu portal untuk semua urusan digital sekolah"),
  P("**MyKUSESS** ialah portal aplikasi rasmi SM Sains Kuala Selangor. Semua aplikasi sekolah dihimpunkan pada satu alamat, "
    "**mykusess.web.app**, dan dibuka dengan menekan **jubin**. Portal ini boleh digunakan pada telefon, tablet dan komputer, "
    "dan boleh dipasang pada skrin utama telefon tanpa Play Store atau App Store."),
  C([("world", "Satu alamat", "Semua aplikasi sekolah di mykusess.web.app. Tidak perlu menyimpan banyak pautan."),
     ("login-2", "Satu log masuk", "ID DELIMa atau emel @kusess.edu.my untuk guru, staf dan murid."),
     ("users", "Ikut pengguna", "Setiap kumpulan hanya melihat jubin yang berkaitan dengannya."),
     ("device-mobile", "Mesra telefon", "Direka untuk skrin telefon; paparan komputer lebih luas."),
     ("bell", "Makluman sekolah", "Tab Info dan pop-up pengumuman untuk makluman rasmi."),
     ("shield-lock", "Data terpelihara", "Setiap aplikasi menyemak sendiri siapa yang boleh melihat datanya.")]),
  H("Istilah yang digunakan dalam buku ini"),
  J(["Istilah", "Maksud"], [
     ["**Jubin**", "Kotak berikon di halaman Utama. Tekan untuk membuka aplikasi."],
     ["**Modul**", "Aplikasi di dalam MyKUSESS, contohnya Guruku, e-Relief atau PBDku."],
     ["**Tab**", "Butang menu di bahagian atas halaman, contohnya Utama, Info, Panduan."],
     ["**Pop-up**", "Kotak kecil yang muncul di atas halaman untuk penerangan atau pengesahan."],
     ["**ID DELIMa**", "Akaun Google KPM yang berakhir dengan **@moe-dl.edu.my**."],
     ["**Admin**", "Pentadbir MyKUSESS (Unit ICT) yang mengurus jubin, tetapan dan senarai pengguna."]], [24, 76]),

  modul("siapa", "Pengenalan", "#1B3A9E", "users", "Bahagian 01", "Siapa menggunakan apa", "Jubin yang dipaparkan bergantung pada akaun yang log masuk"),
  J(["Modul", "Kegunaan", "Ibu bapa / awam", "Murid", "Guru & staf"], [
     ["**Takwimku**", "Takwim, cuti dan aktiviti sekolah", "✓", "✓", "✓"],
     ["**PBDku**", "Laporan Pentaksiran Bilik Darjah", "✓", "✓", "✓"],
     ["**Outing / PB**", "Permohonan outing dan pulang bermalam", "✓", "✓", "✓"],
     ["**Ganti Kad**", "Penggantian kad MyKUSESS (RM10)", "✓", "✓", "✓"],
     ["**ID DELIMa**", "Lupa kata laluan ID DELIMa", "✓", "✓", "✓"],
     ["**Hubungi Kami**", "Alamat, telefon, peta dan pelan sekolah", "✓", "✓", "✓"],
     ["**Jadualku**", "Jadual waktu kelas, guru dan bilik", "–", "✓", "✓"],
     ["**Enrolmen**", "Infografik bilangan murid", "–", "✓", "✓"],
     ["**Koku**", "Kokurikulum, PAJSK dan sukan untuk semua", "–", "Rekod sendiri", "✓"],
     ["**SiDIA**", "Rekod disiplin dan amalan baik", "–", "Pengawas / MT", "✓"],
     ["**Punchku**", "Kehadiran guru dan staf", "–", "–", "✓"],
     ["**Guruku**", "Kehadiran murid, guru bertugas, 3K, klinik", "–", "–", "✓"],
     ["**PdPcku**", "Kehadiran murid setiap waktu PdPc", "–", "–", "✓"],
     ["**Kelasku**", "Yuran, resit, surat / MC, MOEIS", "–", "–", "✓"],
     ["**e-Relief**", "Ketidakhadiran dan penggantian guru", "–", "–", "✓"],
     ["**e-Booking**", "Tempahan bilik khas", "–", "–", "✓"],
     ["**Wargaku**", "Direktori guru dan murid", "–", "–", "✓"],
     ["**Wardenku**", "Pengurusan asrama", "–", "–", "✓"]], [17, 41, 15, 13, 14], tengah=[2, 3, 4]),
  N("info", "Melihat jubin tidak bermaksud boleh membuka datanya", "Setiap modul menyemak semula akaun anda. Contohnya, PBDku hanya memaparkan laporan murid yang log masuk, "
    "dan Wardenku memerlukan peranan yang diberi oleh admin."),

  modul("cari", "Pengenalan", "#E07B00", "list-check", "Bahagian 01", "Saya mahu…", "Cari urusan anda dan terus ke halaman yang berkaitan"),
  RUJUK("Ibu bapa dan murid", "users", [
     ("memasang MyKUSESS pada telefon", "t-pasang"), ("melihat cuti dan aktiviti sekolah", "t-takwim"), ("memuat turun laporan PBD", "t-pbd"),
     ("memohon outing atau pulang bermalam", "t-outing"), ("memaklumkan anak lewat kembali ke asrama", "t-lewat"), ("mengganti kad MyKUSESS yang hilang", "t-kad"),
     ("mendapatkan kata laluan ID DELIMa", "t-delima"), ("melihat jadual waktu kelas", "t-jadualmurid"), ("melihat markah kokurikulum saya", "t-kokumurid"), ("menghubungi sekolah", "t-hubungi")]),
  RUJUK("Guru dan staf", "school", [
     ("merekod masuk dan keluar sekolah", "t-punch"), ("keluar sebentar pada waktu bekerja", "t-slip"), ("merekod kehadiran murid", "t-hadir"),
     ("mencetak laporan kehadiran", "t-laporhadir"), ("memberi markah 3K", "t-3k"), ("merekod murid ke klinik", "t-klinik"),
     ("merekod murid tiada dalam kelas", "t-pdpc"), ("merekod bayaran yuran", "t-yuran"), ("merekod surat / MC murid", "t-surat"),
     ("menghantar laporan MOEIS", "t-moeis"), ("memaklumkan saya tidak hadir", "t-relief"), ("melihat kelas yang perlu saya ganti", "t-ganti"),
     ("menempah makmal atau bilik", "t-tempah"), ("mencari nombor telefon penjaga", "t-penjaga"), ("menghantar OPR kokurikulum", "t-opr"),
     ("melaporkan kerosakan", "t-rosak"), ("merekod kesalahan disiplin", "t-disiplin"), ("meluluskan permohonan outing", "t-lulus"),
     ("mencari dokumen kokurikulum", "t-dokkoku"), ("merekod program Sukan Untuk Semua", "t-sus")]),
  N("petua", "Baca versi digital?", "Tekan nombor halaman pada halaman ini atau dalam Isi Kandungan untuk terus ke topik tersebut."),
]

BAB2 = [
  bab("02", "Mula menggunakan MyKUSESS", "Pasang, log masuk dan kenali halaman Utama",
      [("Pasang pada telefon", "device-mobile-plus", "#1E7A3A"), ("Log masuk", "login-2", "#1B3A9E"), ("Halaman Utama & jubin", "layout-grid", "#B3122E"),
       ("Info, Kongsi dan bahasa", "speakerphone", "#E07B00"), ("Butang dalam setiap modul", "settings", "#5B21B6")]),

  modul("pasang", "Portal MyKUSESS", "#1E7A3A", "device-mobile-plus", "Bahagian 02", "Pasang pada telefon", "Buka MyKUSESS seperti aplikasi biasa, terus dari skrin utama", id="t-pasang"),
  PASANG(),
  N("petua", "Menggunakan komputer?", "Buka **mykusess.web.app** dalam Chrome atau Edge. Simpan sebagai penanda halaman (bookmark) supaya mudah dibuka semula."),
  N("info", "Ikon lama masih dipaparkan?", "Padam ikon lama daripada skrin utama, buka mykusess.web.app dalam pelayar, muat semula halaman, kemudian pasang semula."),

  modul("masuk", "Portal MyKUSESS", "#1B3A9E", "login-2", "Bahagian 02", "Log masuk", "Guru, staf dan murid log masuk untuk melihat semua jubin mereka"),
  T("Log masuk di halaman Utama", [
      "Buka MyKUSESS. Tanpa log masuk, hanya aplikasi umum dipaparkan.",
      "Tekan **Log masuk** pada kad “Guru, staf dan murid”.",
      "Pilih akaun **ID DELIMa** (…@moe-dl.edu.my) atau emel **@kusess.edu.my**. Jika akaun itu tiada dalam senarai, tekan **Gunakan akaun lain**.",
      "Nama anda dipaparkan dan jubin untuk kumpulan anda muncul. Log masuk ini diingat pada peranti tersebut.",
    ], "p_awam", [(83, 34, 2)], nota=("info", "Ibu bapa tidak perlu log masuk di sini", "Takwimku, PBDku, Outing / PB, Ganti Kad, ID DELIMa dan Hubungi Kami terus dipaparkan.")),
  N("amaran", "Peranti yang dikongsi", "Tekan **Log keluar** selepas selesai jika menggunakan komputer makmal, bilik guru atau telefon orang lain."),
  G([("p_awam", "**Tanpa log masuk:** aplikasi umum"), ("p_murid", "**Murid:** ditambah Jadualku, Koku, SiDIA dan Enrolmen"), ("p_guru", "**Guru dan staf:** semua jubin")]),

  modul("utama", "Portal MyKUSESS", "#B3122E", "layout-grid", "Bahagian 02", "Halaman Utama", "Kenali setiap bahagian pada skrin", id="t-utama"),
  T("Bahagian-bahagian halaman Utama", [
      "**BM / EN dan muat semula:** tukar bahasa arahan, atau dapatkan paparan terkini.",
      "**Tab menu:** Utama, Info, Panduan, Kongsi dan Admin (untuk admin sahaja).",
      "**Akaun anda:** nama, kumpulan pengguna dan butang Log keluar.",
      "**Kategori:** Semua, Sekolah, Kurikulum, Kokurikulum dan HEM. Pilihan anda diingat.",
      "**Jubin aplikasi:** lencana **BARU** menandakan aplikasi yang baru ditambah.",
    ], "p_guru", [(76, 4.2, 1), (4, 13, 2), (4, 33, 3), (62, 42, 4), (4, 54, 5)], jenis="bahagian", lebar=222),
  T("Tapis jubin mengikut kategori", [
      "Tekan nama kategori di atas jubin, contohnya **Kurikulum**.",
      "Hanya aplikasi dalam kategori itu dipaparkan. Nombor pada butang ialah bilangan aplikasinya.",
      "Tekan **Semua** untuk memaparkan semua jubin semula.",
    ], "p_kat", [(80, 42, 1), (4, 55, 2), (4, 42, 3)]),
  T("Buka aplikasi", [
      "Tekan jubin aplikasi, contohnya **Kelasku**.",
      "Baca penerangan ringkas: fungsi aplikasi, siapa penggunanya dan akaun yang diperlukan.",
      "Tekan butang **Masuk**.",
      "Tidak mahu melihat penerangan ini lagi? Tandakan **Jangan paparkan penerangan ini lagi**. Selepas itu, jubin terus dibuka.",
    ], "p_popup", [(6, 47, 2), (6, 69, 3), (12, 74.5, 4)],
    nota=("petua", "Lihat penerangan semula", "Tekan **(i)** di penjuru jubin untuk membuka penerangan semula atau membuang tanda tersebut.")),
  T("Buka jubin utama yang mengandungi beberapa aplikasi", [
      "Jubin yang memaparkan bilangan aplikasi, contohnya **Aplikasi luar**, ialah **jubin utama**. Tekan untuk melihat senarainya.",
      "Tekan nama aplikasi untuk terus masuk.",
      "Tekan **(i)** di sebelah kanan untuk membaca penerangannya dahulu.",
    ], "p_sub", [(8, 38, 2), (83, 38, 3)]),

  modul("info", "Portal MyKUSESS", "#E07B00", "speakerphone", "Bahagian 02", "Info, Kongsi dan bahasa", "Ikuti makluman sekolah dan kongsi portal kepada orang lain"),
  T("Baca makluman sekolah", [
      "Tekan tab **Info**. Titik kuning pada tab ini bermaksud ada makluman yang belum dibaca.",
      "Makluman bertanda **PENTING** dipaparkan dengan warna merah.",
      "Tekan **Muat semula** untuk menyemak makluman terbaharu.",
    ], "p_info", [(30, 23, 1), (6, 49, 2), (92, 38, 3)], nota=("info", "Pop-up pengumuman", "Muncul sebaik sahaja portal dibuka. Tekan **Tutup**; makluman itu kekal dalam tab Info.")),
  T("Kongsi MyKUSESS", [
      "Tekan tab **Kongsi**.",
      "Pilih **Kongsi kepada Ibu Bapa** atau **Kongsi kepada Guru**. WhatsApp dibuka dengan mesej yang sudah siap ditaip.",
      "Pilih kenalan atau kumpulan, kemudian hantar.",
      "Atau tekan **Salin pautan** untuk menampal pautan di aplikasi lain.",
    ], "p_kongsi", [(66, 13, 1), (12, 53, 2), (22, 68, 4)]),
  T("Tukar arahan kepada bahasa Inggeris", [
      "Tekan **EN** di penjuru atas. Arahan, penerangan dan butang di halaman Utama bertukar kepada bahasa Inggeris.",
      "Tekan **BM** untuk kembali kepada bahasa Melayu. Menu di dalam setiap modul kekal dalam bahasa Melayu.",
    ], "p_en", [(78, 4.2, 1)]),

  modul("butang", "Portal MyKUSESS", "#5B21B6", "settings", "Bahagian 02", "Butang dalam setiap modul", "Susunan butang yang sama digunakan dalam hampir semua modul"),
  KEPALA(),
  H("Menyimpan fail PDF pada telefon"),
  P("Apabila anda menekan butang **PDF** dalam mana-mana modul, tunggu seketika sehingga fail siap. Kebanyakan modul kemudian memberi pilihan berikut:"),
  J(["Butang", "Kegunaan"], [["**Muat turun**", "Simpan fail ke folder Downloads / Muat Turun."],
     ["**Kongsi**", "Hantar terus melalui WhatsApp, emel atau aplikasi lain."], ["**Buka PDF** / **Tab baharu**", "Lihat fail tanpa menyimpannya dahulu."],
     ["**Cetak**", "Cetak terus (paling sesuai pada komputer yang mempunyai pencetak)."]], [30, 70]),
  L("m-portal-desktop", "mykusess.web.app", "Paparan komputer: tab berada di sebelah kiri dan jubin lebih besar dengan penerangan ringkas.", nisbah=.5, lebar=84),
]

BAB3 = [
  bab("03", "Untuk murid & ibu bapa", "Urusan sekolah yang boleh diselesaikan dari rumah",
      [("Takwimku", "calendar-month", "#0F766E"), ("PBDku", "file-download", "#4338CA"), ("Outing / PB", "door-exit", "#0E5A8A"), ("Ganti Kad", "id-badge-2", "#E07B00"),
       ("ID DELIMa", "key", "#BE185D"), ("Jadualku & Koku (murid)", "table", "#166534"), ("Enrolmen & Hubungi Kami", "address-book", "#0D9488")]),

  modul("takwimku", "Takwimku", "#0F766E", "calendar-month", "Bahagian 03", "Takwimku", "Takwim sekolah: cuti dan aktiviti untuk semua",
        apa="Takwim rasmi sekolah untuk guru, murid dan ibu bapa. Cuti umum dan cuti persekolahan diisi secara automatik; aktiviti sekolah ditambah oleh pentadbir takwim.",
        pengguna=["Semua"], masuk="Tidak perlu log masuk"),
  T("Lihat aktiviti dan cuti", [
      "Buka jubin **Takwimku**. Kad di atas menunjukkan aktiviti hari ini dan cuti yang akan datang.",
      "Pilih **Bulan** atau **Minggu**. Gunakan anak panah ‹ › untuk bulan lain dan **Hari ini** untuk kembali.",
      "Tekan nama kalendar (Umum, Pentadbiran, Akademik, HEM, Kokurikulum) untuk menyorok atau memaparkannya.",
      "Tekan mana-mana hari untuk melihat aktivitinya. Nombor dalam bulatan ialah bilangan aktiviti; hari merah ialah cuti.",
    ], "tk_bulan", [(4, 25, 1), (4, 45, 2), (4, 57, 3), (93, 78, 4)], id="t-takwim", nota=("petua", "Mencari aktiviti tertentu?", "Buka tab **Senarai** dan taip tajuk, tempat atau catatan dalam kotak carian.")),
  T("Kongsi atau simpan aktiviti", [
      "Tekan hari berkenaan untuk membuka senarai aktivitinya.",
      "Tekan **Kongsi** untuk menghantar butiran melalui WhatsApp.",
      "Tekan **Simpan ke kalendar**, kemudian pilih **Google Calendar** atau **Fail kalendar (.ics)** untuk iPhone dan Outlook.",
    ], "tk_popup", [(5, 44, 1), (7, 68, 2), (88, 68, 3)], nota=("info", "Tarikh bertanda “(tentatif)”", "Tarikh seperti Hari Raya bergantung pada pengumuman rasmi dan mungkin berubah.")),

  modul("pbdku", "PBDku", "#4338CA", "file-download", "Bahagian 03", "PBDku", "Laporan Pentaksiran Bilik Darjah dalam bentuk PDF",
        apa="Ibu bapa dan murid melihat serta memuat turun laporan PBD tanpa perlu ke sekolah. Laporan hanya boleh dibuka dengan ID DELIMa murid itu sendiri.",
        pengguna=["Ibu bapa", "Murid"], masuk="ID DELIMa murid"),
  T("Log masuk dengan ID DELIMa anak", [
      "Buka jubin **PBDku** dan tekan **Masuk**.",
      "Tekan **Log masuk dengan akaun DELIMa anak**.",
      "Dalam tetingkap Google, pilih atau tambah **ID DELIMa anak** (…@moe-dl.edu.my) dan masukkan kata laluannya.",
    ], "pb_masuk", [(4, 57, 2)], nota=("amaran", "Bukan akaun Gmail peribadi", "Tersalah pilih akaun? Tekan **Tukar akaun** dan pilih semula ID DELIMa anak. Lupa kata laluan? Gunakan jubin **ID DELIMa**.")),
  T("Lihat dan muat turun laporan", [
      "Semak nama anak anda di bahagian atas.",
      "Tekan **Lihat** untuk membaca laporan pada skrin. Cubit dua jari untuk membesarkannya.",
      "Tekan **Muat turun** untuk menyimpan PDF dalam folder Downloads / Muat Turun.",
      "Ada seorang lagi anak? Tekan **Bukan anak anda? Tukar akaun** dan log masuk dengan ID DELIMa anak tersebut.",
    ], "pb_lapor", [(4, 17, 1), (12, 43, 2), (92, 43, 3), (10, 66.5, 4)], id="t-pbd"),

  modul("outing", "Outing / PB", "#0E5A8A", "door-exit", "Bahagian 03", "Outing / PB", "Permohonan outing dan pulang bermalam untuk murid asrama",
        apa="Mohon kebenaran keluar dari asrama pada tarikh yang **tiada dalam jadual**, maklumkan jika anak lewat kembali, dan semak rekod keluar masuk serta peraturan.",
        pengguna=["Murid", "Ibu bapa"], masuk="Imbas kad / ID DELIMa murid, atau akaun Google ibu bapa"),
  J(["Tab", "Kegunaan"], [["**Permohonan**", "Mohon outing atau pulang bermalam dan semak statusnya."], ["**Makluman**", "Maklumkan jika lewat atau tidak dapat kembali ke asrama."],
     ["**Rekod**", "Rekod keluar dan masuk murid melalui pondok jaga."], ["**Jadual Outing/PB**", "Tarikh outing dan pulang bermalam yang sudah ditetapkan."], ["**Peraturan**", "Peraturan lawatan, outing dan pulang bermalam."]], [26, 74]),
  T("Semak jadual dahulu", [
      "Buka tab **Jadual Outing/PB**.",
      "Kad biru menunjukkan tempoh yang sedang berlangsung dan masa kembali ke asrama.",
      "Tapis mengikut **Outing** atau **Bermalam** untuk melihat tarikh lain.",
    ], "wd_jadual", [(70, 16, 1), (5, 34, 2), (4, 78, 3)], nota=("info", "Tidak perlu memohon", "Pada tarikh dan masa dalam jadual ini, murid boleh keluar dan masuk melalui pondok jaga tanpa menghantar permohonan.")),
  T("Ibu bapa: hantar permohonan", [
      "Buka tab **Permohonan** dan pilih **Ibu Bapa**.",
      "Tekan **Log masuk dengan Google**. Mana-mana akaun Google boleh digunakan.",
      "Isi **01 Maklumat Ibu Bapa / Penjaga**. Maklumat ini diingat pada peranti anda.",
      "Isi **02 Butiran Murid**: No. kad pengenalan anak, tingkatan, kelas, kemudian pilih nama anak.",
      "Isi **03 Butiran Permohonan**: guru kelas, Outing atau Balik Bermalam, tarikh, masa, sebab dan alasan.",
      "Isi **04 Pengangkutan & Penjemputan**, lampirkan dokumen jika ada (PDF, JPG atau PNG, maksimum 2 MB), tandakan pengesahan dan tekan **Hantar**.",
    ], "wd_borang", [(4, 17, 1), (4, 55, 3)], id="t-outing"),
  T("Murid: hantar permohonan sendiri", [
      "Buka tab **Permohonan** dan pilih **Murid**.",
      "Tekan **Imbas Kad Murid** dan halakan kod QR pada kad ke kamera, **atau**",
      "tekan **Log masuk Google (DELIMA)**. Nama, kelas dan dorm diambil terus daripada rekod sekolah.",
      "Lengkapkan borang dan tekan **Hantar**.",
    ], "wd_mohon", [(38, 53, 1), (12, 61, 2), (12, 71, 3)]),
  T("Semak status permohonan", [
      "Dalam tab **Permohonan**, tekan **Status**.",
      "Baca status permohonan: **Menunggu**, **Diluluskan** atau **Ditolak**.",
      "Tekan **Muat semula** untuk status terkini. Bawa kad MyKUSESS semasa keluar dan masuk.",
    ], "wd_borang3", [], tanpaGambar=True),
  T("Maklumkan lewat atau tidak dapat kembali", [
      "Buka tab **Makluman** dan kenal pasti murid (Murid atau Ibu Bapa).",
      "Pilih jenis: lewat, tidak dapat kembali hari ini, lanjutan tempoh atau kecemasan.",
      "Isi sebab, tarikh dan anggaran masa tiba. Lampirkan surat atau dokumen sokongan (**wajib**, maksimum 10 MB).",
      "Tekan **Hantar Makluman**. Warden bertugas menerima e-mel secara automatik.",
      "Selepas anak tiba di asrama, tekan **Status** dalam tab Makluman, kemudian **Anak Saya Telah Kembali**.",
    ], "wd_maklum", [(33, 16, 1)], id="t-lewat"),
  T("Semak rekod keluar masuk", [
      "Buka tab **Rekod** dan log masuk dengan ID DELIMa murid.",
      "Setiap baris menunjukkan sebab, masa **Keluar** dan masa **Masuk**.",
      "Tekan **Muat semula** jika rekod terbaharu belum kelihatan.",
    ], "wd_rekod", [(48, 20, 1), (4, 66, 2), (92, 40, 3)]),
  N("penting", "Peraturan ringkas (jadual tahun 2026)", "Outing: Sabtu **atau** Ahad, 12:30 tengah hari hingga 6:00 petang, bersama ibu bapa. Pulang bermalam: kembali ke asrama **sebelum 6:00 petang**. "
    "Permohonan di luar jadual dibuat selewat-lewatnya **seminggu** lebih awal, kecuali kecemasan. Rujuk tab **Peraturan** untuk peraturan penuh dan terkini."),

  modul("gantikad", "Ganti Kad", "#E07B00", "id-badge-2", "Bahagian 03", "Ganti Kad", "Permohonan penggantian kad MyKUSESS (RM10)",
        apa="Mohon kad baharu apabila kad hilang, rosak atau dicuri. Sediakan **ID DELIMa murid** dan **resit bayaran RM10** sebelum bermula.",
        pengguna=["Murid", "Ibu bapa"], masuk="Tidak perlu log masuk"),
  T("Langkah 1: semak maklumat murid", [
      "Buka jubin **Ganti Kad**. Taip ID DELIMa murid (boleh tanpa @moe-dl.edu.my).",
      "Tekan **Semak**.",
      "Pastikan nama, tingkatan dan kelas yang dipaparkan adalah betul.",
    ], "kad_1", [(8, 48, 1), (92, 46, 2), (8, 61, 3)], id="t-kad"),
  T("Langkah 2: isi maklumat pemohon", [
      "Pilih **Ibu Bapa / Penjaga** atau **Murid sendiri**.",
      "Isi nama dan nombor telefon WhatsApp yang aktif.",
      "Pilih sebab: Hilang, Rosak, Dicuri atau Lain-lain.",
    ], "kad_2", [(5, 18, 1), (5, 49, 2), (5, 65, 3)]),
  T("Langkah 3: bayar dan hantar", [
      "Bayar **RM10** mengikut arahan pada skrin: tekan **Simpan QR** dan imbas dari galeri dalam aplikasi bank, atau pindah ke akaun yang tertera.",
      "Gunakan rujukan **nama murid + GANTI KAD**.",
      "Muat naik resit (gambar atau PDF; PDF tidak melebihi 3 MB).",
      "Tandakan pengesahan dan tekan **Hantar permohonan**.",
    ], "kad_3", [(5, 13, 1), (92, 17, 2), (5, 75, 3), (5, 91.5, 4)]),
  T("Selepas permohonan dihantar", [
      "**Simpan nombor permohonan** yang dipaparkan.",
      "Tunggu makluman melalui WhatsApp apabila bayaran disahkan dan kad siap.",
      "Ambil kad baharu apabila dimaklumkan. Kad lama tidak lagi sah.",
    ], "kad_4", [(5, 53, 1)], nota=("info", "Murid asrama", "Maklumkan juga kehilangan kad kepada warden.")),

  modul("delima", "ID DELIMa", "#BE185D", "key", "Bahagian 03", "ID DELIMa", "Lupa kata laluan ID DELIMa",
        apa="Dapatkan kata laluan sementara untuk akaun yang berakhir dengan **@moe-dl.edu.my**, tanpa perlu datang ke sekolah.",
        pengguna=["Murid", "Ibu bapa", "Guru"], masuk="Tidak perlu log masuk"),
  T("Mohon kata laluan sementara", [
      "Buka jubin **ID DELIMa**. Pilih **Murid / Ibu bapa** atau **Guru**.",
      "Murid: isi nama penuh seperti dalam kad pengenalan, ID DELIMa dan nombor kad pengenalan. Guru: isi ID DELIMa dan nombor telefon yang didaftarkan dengan sekolah.",
      "Tekan **Semak dan jana kata laluan sementara**.",
    ], "dl_borang", [(6, 32, 1), (6, 45, 2), (6, 83, 3)], id="t-delima",
    nota=("amaran", "Maklumat tidak sepadan?", "Semak ejaan dan nombor. Selepas **5 percubaan yang salah**, tunggu 30 minit atau hubungi Unit ICT.")),
  T("Simpan dan gunakan kata laluan", [
      "Kata laluan sementara dipaparkan. **Tangkap layar** atau tulis di tempat yang selamat.",
      "Tunggu admin menetapkannya pada akaun anda. Kata laluan **tidak bertukar serta-merta**.",
      "Log masuk dengan kata laluan sementara itu.",
    ], "dl_kata", [(6, 38, 1), (6, 77, 2)], nota=("info", "Terlupa kata laluan sementara?", "Isi borang sekali lagi. Kata laluan yang sama dipaparkan selagi permohonan belum selesai.")),

  modul("jadualmurid", "Jadualku & Koku (murid)", "#166534", "table", "Bahagian 03", "Jadualku & Koku untuk murid", "Jadual waktu kelas dan rekod kokurikulum sendiri",
        apa="Murid yang log masuk dengan ID DELIMa melihat jadual waktu kelas dalam **Jadualku**, dan rekod kokurikulum sendiri dalam **Koku**.",
        pengguna=["Murid"], masuk="ID DELIMa murid"),
  T("Lihat jadual waktu kelas", [
      "Buka jubin **Jadualku** dan log masuk dengan ID DELIMa. Jadual kelas anda dipaparkan terus.",
      "Tekan gambar jadual atau **Lihat** untuk membesarkannya. Guna **− +** untuk zum dan butang **Putar** supaya jadual memenuhi skrin telefon.",
      "Tekan **Muat turun** untuk menyimpan PDF.",
    ], "jd_murid", [(4, 38, 1), (12, 82, 2), (92, 82, 3)], id="t-jadualmurid",
    nota=("info", "Jadual tahun baharu belum ada?", "Pada awal tahun, jadual baharu dibuka kepada murid selepas sekolah mengemas kini senarai kelas.")),
  T("Lihat rekod kokurikulum dan PAJSK", [
      "Buka jubin **Koku** dan log masuk dengan ID DELIMa.",
      "Tekan **Slip kokurikulum saya** untuk memuat turun slip pencapaian (PDF).",
      "Semak markah PAJSK dan gred semasa.",
      "Tekan **Laporan PAJSK saya**, atau tatal ke bawah untuk kehadiran dan pertandingan setiap unit.",
    ], "ko_murid", [(6, 35, 2), (6, 50, 3), (6, 86.5, 4)], id="t-kokumurid",
    nota=("info", "Markah ialah anggaran", "Markah rasmi PAJSK berada dalam sistem PAJSK KPM.")),

  modul("enrolhub", "Enrolmen & Hubungi Kami", "#0D9488", "address-book", "Bahagian 03", "Enrolmen & Hubungi Kami", "Maklumat sekolah di hujung jari"),
  T("Cari lokasi dan hubungi sekolah", [
      "Buka jubin **Hubungi Kami**. Tekan **Google Maps** atau **Waze** untuk arah ke sekolah.",
      "Pada pelan sekolah 3D, seret untuk memusing dan cubit untuk zum. Pilih bangunan dalam **Cari lokasi**.",
      "Tekan e-mel, laman web atau nombor telefon untuk terus menghubungi sekolah.",
    ], None, [], id="t-hubungi"),
  L("pelan-desktop", "Pelan sekolah 3D", "Pelan sekolah 3D dalam Hubungi Kami. Tekan nama bangunan untuk mendekatinya.", nisbah=.66, lebar=64),
  T("Lihat enrolmen murid", [
      "Log masuk di halaman Utama sebagai murid, guru atau staf, kemudian buka jubin **Enrolmen**.",
      "Lihat bilangan murid mengikut jantina, tingkatan dan kelas.",
      "Tekan **PDF** untuk menyimpan infografik sebagai satu halaman A4.",
    ], "enrol", [(5, 44, 2), (92, 22, 3)]),
]
