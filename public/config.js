// ===============================================
//  MyKUSESS — tetapan asas & senarai jubin LALAI
//  Selepas Firestore disediakan, jubin diurus dari tab Admin
//  (senarai di bawah hanya digunakan jika Firestore kosong / belum disediakan).
// ===============================================

const PORTAL = {
  nama: "MyKUSESS",
  versi: "1.81.0",          // naikkan setiap kali kemaskini (samakan dengan sw.js)
  tarikhVersi: "17 Dis 2026",
  sekolah: "SM Sains Kuala Selangor",
  // Teks kecil di bawah tajuk header (boleh diedit dalam Admin → Umum)
  headerBaris1: "Dashboard • Portal • Aplikasi",
  headerBaris2: "SM Sains Kuala Selangor [BEA3083]",
  // Kad sambutan di halaman Utama (Admin → Umum). {salam} = Selamat pagi/tengah hari/petang/malam ikut waktu; **teks** = tebal
  sambutTajuk: "{salam} 👋",
  sambutTeks: "Tekan jubin untuk lihat fungsi aplikasi, kemudian tekan **Masuk**.",
  sambutIkon: "hand-click",
  url: "https://mykusess.web.app",
  hubungi: "https://wa.me/60193002591",
  // Tab Panduan → "Pembangun" (keputusan pengguna, 5 Dis 2026: dibangunkan secara solo, mengambil masa yang lama)
  pembangun: { nama: "Cikgu Ibrahim bin Kadri", jawatan: "Penyelaras ICT, SM Sains Kuala Selangor" },
  // Emel yang boleh masuk tab Admin (mesti sama dengan firestore.rules)
  adminEmails: ["ibrahim.kadri@kusess.edu.my"],
  // URL Web App Apps Script Permohonan Kad (boleh juga ditetapkan dalam Admin → Permohonan Kad → Tetapan)
  kadApiUrl: "",
  // Lalai bayaran ganti kad (boleh diganti dalam Admin → Permohonan Kad → Tetapan)
  kadArahanBayaran: "Maybank: 162197295250\nNama: Ibrahim bin Kadri\nJumlah: RM10.00\nRujukan: Nama murid + GANTI KAD",
  kadQrUrl: "assets/qr-bayaran.jpg",
};

// Admin → Statistik
const STATISTIK_CFG = {
  // URL Web App (/exec) API Statistik (apps-script/statistik/Statistik.gs). Portal melaporkan bilangan dokumen Firestore yang dibaca, ditulis
  // dan dipadamnya ke sini (`catat`, tanpa log masuk); Admin → Statistik membaca jumlah harian itu (`firestore`, admin sahaja).
  // Ini ANGGARAN: angka rasmi (Cloud Monitoring) memerlukan pengebilan, dan projek ini pada pelan percuma
  apiUrl: "https://script.google.com/macros/s/AKfycbz9RM6HXSjdZ0eHOLtm--K78DtZ1Tax0zVdF1NPraDnK6C7PWemQuN0tlJY0VVksyqnNg/exec",
  // angka rasmi: Firebase Console → Usage and billing (dibuka dengan akaun pemilik projek Firebase)
  konsol: "https://console.firebase.google.com/project/mykusess/usage?authuser=ibrahim.kadri%40kusess.edu.my",
  // modul yang mengira bukaan dan pengguna harian (fungsi `statistik` dalam API masing-masing; URL API dibaca daripada <id>/config.js)
  modul: [["kelasku", "Kelasku"], ["jadualku", "Jadualku"], ["erelief", "e-Relief"], ["ebooking", "e-Booking"], ["warga", "Wargaku"],
    ["takwimku", "Takwimku"], ["delima", "ID DELIMa"], ["pbdku", "PBDku"], ["sidia", "SiDIA"], ["pdpcku", "PdPcku"], ["punchku", "Punchku"]],
};

// ---- Paparan jubin mengikut kumpulan pengguna (v1.66; Admin → Jubin → "Dipaparkan kepada") ----
// awam = tanpa log masuk; lain = log masuk Google tetapi tiada dalam senarai sekolah; murid = tab Users; guru = tab UsersGuru (guru dan staf).
// Kumpulan disahkan oleh API Jadualku (fungsi `peranan`, dengan token log masuk), bukan daripada bentuk emel: ID DELIMa baharu tidak lagi
// bermula dengan g- atau m-. Hanya ID DELIMa (@moe-dl.edu.my) dan emel @kusess.edu.my dikira: emel peribadi pada baris guru atau murid = lain. INI KAWALAN PAPARAN SAHAJA: jubin yang disorok masih boleh dibuka melalui pautannya, dan setiap modul
// menyemak aksesnya sendiri.
const KUMPULAN_LIHAT = [["awam", "Tanpa log masuk"], ["lain", "Akaun Google lain"], ["murid", "Murid"], ["guru", "Guru / staf"]];
const LIHAT_SEMUA = KUMPULAN_LIHAT.map(k => k[0]);
// Lalai bagi jubin yang belum ada medan `lihat` dalam Firestore (keputusan pengguna, 4 Dis 2026):
//   tanpa log masuk dan akaun Google lain: Takwimku, PBDku, Outing / PB, Ganti Kad, ID DELIMa, Hubungi Kami, Aplikasi luar;
//   murid: semua di atas + Jadualku, SiDIA, Enrolmen; guru / staf: semua jubin.
// Jubin lalai lain (APPS_LALAI) = guru sahaja. Jubin yang dicipta admin dan tiada di sini (termasuk sub-jubin Aplikasi luar) = semua kumpulan.
const LIHAT_LALAI = {
  takwimku: LIHAT_SEMUA, pbdku: LIHAT_SEMUA, eouting: LIHAT_SEMUA, gantikad: LIHAT_SEMUA, delima: LIHAT_SEMUA, hubungi: LIHAT_SEMUA, extapp: LIHAT_SEMUA,
  jadualku: ["murid", "guru"], sidia: ["murid", "guru"], enrolmen: ["murid", "guru"],
  kusessappv2: ["guru"],          // sub-jubin Aplikasi luar yang hanya untuk guru (keputusan pengguna, 4 Dis 2026)
};
// Jawapan `peranan` disimpan pada peranti: disemak semula selepas `segarJam`, dan tidak dipakai lagi selepas `luputHari` tanpa semakan.
const PERANAN_CFG = { modul: "jadualku", segarJam: 12, luputHari: 30 };

// Kategori jubin di halaman Utama (permintaan pengguna, 17 Dis 2026). Senarai LALAI sahaja: sejak v1.81 admin mengurusnya dalam Admin → Kategori
// (disimpan dalam Firestore settings/umum.kategori, yang mengatasi senarai ini). Pengguna memilih kategori di atas jubin; "Semua" sentiasa ada dan memaparkan
// semua jubin. Satu jubin boleh berada dalam beberapa kategori. Medan jubin `kategori: [id]` (Firestore apps) ditetapkan admin dalam Admin → Jubin;
// jubin tanpa medan itu memakai KATEGORI_LALAI, dan jubin yang tiada dalam mana-mana kategori hanya dipaparkan dalam "Semua".
const KATEGORI_JUBIN = [
  { id: "sekolah", nama: "Pengurusan Sekolah", pendek: "Sekolah", ikon: "building-community" },
  { id: "kurikulum", nama: "Pengurusan Kurikulum", pendek: "Kurikulum", ikon: "school" },
  { id: "kokurikulum", nama: "Pengurusan Kokurikulum", pendek: "Kokurikulum", ikon: "ball-football" },
  { id: "hem", nama: "Pengurusan Hal Ehwal Murid", pendek: "HEM", ikon: "users-group" },
];
const KATEGORI_LALAI = {
  punchku: ["sekolah"], takwimku: ["sekolah"], erelief: ["sekolah"], ebooking: ["sekolah"], warga: ["sekolah"], delima: ["sekolah"], enrolmen: ["sekolah"],
  guruku: ["kurikulum"], pdpcku: ["kurikulum"], jadualku: ["kurikulum"], pbdku: ["kurikulum"],
  kelasku: ["hem"], wardenku: ["hem"], sidia: ["hem"], eouting: ["hem"], gantikad: ["hem"],
};

// ikon: nama ikon Tabler — cari di https://tabler.io/icons
const APPS_LALAI = [
  {
    // Guruku: projek Firebase berasingan (hadirkusess); antara mukanya disalin ke public/guruku/ (tools/salin-guruku.js)
    id: "guruku", nama: "Guruku", ikon: "school", warna: "#B3122E",
    ringkas: "Portal harian guru & guru bertugas",
    penerangan: "Portal harian guru SM Sains Kuala Selangor: kehadiran murid, laporan guru bertugas, Program 3K, rekod klinik dan jadual guru bertugas.\n\nLog masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 2,
    pengguna: "Guru", url: "guruku/", nota: "", susunan: 1, aktif: true,
  },
  {
    // Kelasku edisi Firebase: dihoskan dalam portal ini (public/kelasku/); setiap guru ada Google Sheet + folder Drive sendiri
    id: "kelasku", nama: "Kelasku", ikon: "chalkboard", warna: "#12386B",
    ringkas: "Buku rekod guru kelas",
    penerangan: "Buku rekod guru kelas: kutipan yuran, resit dan penyata PDF, peringatan WhatsApp kepada penjaga, surat / MC murid dan senarai murid.\n\nRekod setiap guru disimpan berasingan. Log masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 4,
    pengguna: "Guru Kelas", url: "kelasku/", nota: "", susunan: 2, aktif: true,
  },
  {
    // Wardenku: projek Firebase berasingan (e-outing-kusess); antara mukanya disalin ke public/wardenku/ (tools/salin-modul.js wardenku)
    id: "wardenku", nama: "Wardenku", ikon: "home-shield", warna: "#0E5A8A",
    ringkas: "Pengurusan asrama: outing & warden bertugas",
    penerangan: "Untuk warden, guru dan pentadbir: semak dan luluskan permohonan outing dan balik bermalam, rekod pondok jaga, laporan dan jadual warden bertugas.\n\nLog masuk dengan akaun Google sekolah. Murid dan ibu bapa: guna jubin Outing / PB.",
    versiPenerangan: 3,
    pengguna: "Guru, Warden, Pentadbir", url: "wardenku/", nota: "", susunan: 3, aktif: true,
  },
  {
    // PBDku edisi Firebase: dihoskan dalam portal ini (public/pbdku/), ibu bapa log masuk dengan akaun DELIMa anak
    id: "pbdku", nama: "PBDku", ikon: "file-download", warna: "#4338CA",
    ringkas: "Laporan PBD murid",
    penerangan: "Laporan Pentaksiran Bilik Darjah (PBD) murid dalam bentuk PDF: lihat atau muat turun.\n\nLog masuk dengan ID DELIMa murid (…@moe-dl.edu.my), bukan Gmail peribadi. Lupa kata laluan? Guna jubin ID DELIMa.",
    versiPenerangan: 2,
    pengguna: "Ibu Bapa, Murid",
    url: "pbdku/", nota: "",
    susunan: 4, aktif: true,
  },
  {
    // SiDIA edisi Firebase: dihoskan dalam portal ini (public/sidia/), log masuk Google @moe-dl.edu.my / @kusess.edu.my
    id: "sidia", nama: "SiDIA", ikon: "shield-check", warna: "#B7791F",
    ringkas: "Rekod disiplin & amalan baik murid",
    penerangan: "Sistem Disiplin Asrama: lapor kesalahan dan amalan baik murid, dan semak rekod terkini.\n\nGuru log masuk dengan akaun Google sekolah. Pengawas dan Majlis Tertinggi log masuk dengan ID DELIMa dan PIN.",
    versiPenerangan: 2,
    pengguna: "Guru, Warden, LPS, MT", url: "sidia/", nota: "", susunan: 5, aktif: true,
  },
  {
    // e-Relief: dihoskan dalam portal ini (public/erelief/), hanya guru dalam tab UsersGuru
    id: "erelief", nama: "e-Relief", ikon: "calendar-user", warna: "#334155",
    ringkas: "Borang guru tidak hadir & jadual penggantian",
    penerangan: "Isi borang jika anda tidak hadir atau tidak dapat masuk kelas. Lihat jadual guru ganti, PDF penggantian, rekod anda dan analisis.\n\nBorang cuti hari berikutnya perlu diisi sebelum 2:00 petang. Log masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 6,     // naikkan apabila ringkas/penerangan diubah: Admin → Jubin menawarkan "Kemas kini penerangan" untuk jubin dalam Firestore
    pengguna: "Guru", url: "erelief/", nota: "", susunan: 6, aktif: true, baru: true,
  },
  {
    // e-Booking: dihoskan dalam portal ini (public/ebooking/), hanya guru dalam tab UsersGuru
    id: "ebooking", nama: "e-Booking", ikon: "calendar-time", warna: "#86198F",
    ringkas: "Tempahan bilik khas",
    penerangan: "Tempah bilik khas (makmal komputer, bilik kuliah, pusat media, dewan dan lain-lain) dan lihat siapa yang menempah setiap bilik.\n\nMaksimum 2 jam setiap tempahan, seawal 2 hari sebelum tarikh penggunaan. Log masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 2,
    pengguna: "Guru", url: "ebooking/", nota: "", susunan: 7, aktif: true, baru: true,
  },
  {
    // Wargaku: dihoskan dalam portal ini (public/warga/), hanya guru dalam tab UsersGuru (maklumat sulit)
    id: "warga", nama: "Wargaku", ikon: "users-group", warna: "#9A3412",
    ringkas: "Direktori guru & murid (guru sahaja)",
    penerangan: "Direktori untuk guru sahaja: maklumat perhubungan guru, senarai murid bergambar mengikut kelas dan maklumat APDM.\n\nMaklumat sulit: untuk urusan rasmi sekolah sahaja. Log masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 4,
    namaLama: ["Warga"],    // jubin dalam Firestore yang masih bernama ini dinamakan semula oleh "Kemas kini penerangan"
    pengguna: "Guru", url: "warga/", nota: "", susunan: 8, aktif: true, baru: true,
  },
  {
    // Takwimku: dihoskan dalam portal ini (public/takwimku/); dilihat oleh semua tanpa log masuk, diurus oleh pentadbir
    id: "takwimku", nama: "Takwimku", ikon: "calendar-month", warna: "#0F766E",
    ringkas: "Takwim sekolah: cuti & aktiviti",
    penerangan: "Takwim sekolah untuk guru, murid dan ibu bapa: cuti umum, cuti persekolahan dan aktiviti Pentadbiran, Akademik, HEM dan Kokurikulum.\n\nKongsi aktiviti melalui WhatsApp atau simpan ke kalendar telefon. Tiada log masuk diperlukan.",
    versiPenerangan: 3,
    pengguna: "Semua", url: "takwimku/", nota: "", susunan: 9, aktif: true, baru: true,
  },
  {
    // ID DELIMa: dihoskan dalam portal ini (public/delima/); borang terbuka tanpa log masuk, permohonan diurus oleh admin MyKUSESS.
    // Admin melihat bilangan permohonan yang menunggu sebagai lencana pada jubin ini (notisSemak dalam index.html).
    id: "delima", nama: "ID DELIMa", ikon: "key", warna: "#BE185D",
    ringkas: "Lupa kata laluan ID DELIMa",
    penerangan: "Lupa kata laluan ID DELIMa (@moe-dl.edu.my)? Isi maklumat murid atau guru. Jika sepadan dengan rekod sekolah, kata laluan sementara dipaparkan.\n\nAdmin menetapkannya secara manual, jadi ia mengambil sedikit masa. Tiada log masuk diperlukan.",
    versiPenerangan: 2,
    pengguna: "Murid, Ibu Bapa, Guru", url: "delima/", nota: "", susunan: 10, aktif: true, baru: true,
  },
  {
    id: "gantikad", nama: "Ganti Kad", ikon: "id-badge-2", warna: "#E07B00",
    ringkas: "Permohonan penggantian kad MyKUSESS",
    penerangan: "Mohon kad MyKUSESS baharu jika kad hilang atau rosak: masukkan ID DELIMa murid, isi maklumat pemohon, bayar RM10 dan muat naik resit.\n\nPemohon dimaklumkan apabila kad siap. Tiada log masuk diperlukan.",
    versiPenerangan: 2,
    pengguna: "Murid, Ibu Bapa", url: "#kad", nota: "", susunan: 11, aktif: true, baru: true,
  },
  {
    id: "enrolmen", nama: "Enrolmen", ikon: "chart-pie", warna: "#1B3A9E",
    ringkas: "Infografik enrolmen murid",
    penerangan: "Statistik terkini murid SM Sains Kuala Selangor: jumlah murid, jantina, asrama, DLP, dan taburan mengikut tingkatan serta kelas. Butang PDF menyimpan infografik ini sebagai satu halaman PDF.\n\nSumber data: APDM. Tiada log masuk diperlukan.",
    versiPenerangan: 1,
    pengguna: "Semua", url: "#enrolmen", nota: "", susunan: 12, aktif: true, baru: true,
  },
  {
    id: "hubungi", nama: "Hubungi Kami", ikon: "address-book", warna: "#0D9488",
    ringkas: "Alamat, peta, telefon & media sosial sekolah",
    penerangan: "Maklumat perhubungan SM Sains Kuala Selangor: alamat, peta lokasi (Google Maps / Waze), e-mel, laman web, telefon, faks dan media sosial rasmi sekolah. Tekan nombor telefon untuk terus mendail. Tiada log masuk diperlukan.",
    versiPenerangan: 1,
    pengguna: "Semua", url: "#hubungi", nota: "", susunan: 13, aktif: true, baru: true,
  },
  {
    // Jadualku: dihoskan dalam portal ini (public/jadualku/); jadual waktu PDF dalam satu folder Google Drive.
    // Murid (ID DELIMa murid) melihat jadual kelas sahaja; guru melihat jadual guru, kelas, bilik dan induk.
    id: "jadualku", nama: "Jadualku", ikon: "table", warna: "#166534",
    ringkas: "Jadual waktu guru, kelas & bilik",
    penerangan: "Jadual waktu dalam bentuk PDF. Murid melihat jadual kelas; guru melihat jadual semua guru, kelas, bilik dan jadual induk.\n\nBoleh dizum, dimuat turun atau dikongsi. Log masuk dengan ID DELIMa (…@moe-dl.edu.my).",
    versiPenerangan: 3,
    pengguna: "Guru, Murid", url: "jadualku/", nota: "", susunan: 14, aktif: true, baru: true,
  },
  {
    // e-Outing: portal Murid / Ibu Bapa Wardenku, dibuka terus (?buka=permohonan) tanpa laman utama peranan Wardenku.
    // public/wardenku/ ialah salinan repo Firebase-e-Outing-KUSESS (tools/salin-modul.js wardenku); data dalam projek e-outing-kusess.
    id: "eouting", nama: "Outing / PB", namaLama: ["e-Outing"], ikon: "door-exit", warna: "#0E5A8A",      // dinamakan semula oleh pengguna (3 Dis 2026); header halaman: "Outing dan Pulang Bermalam"
    ringkas: "Permohonan outing & pulang bermalam",
    penerangan: "Outing dan pulang bermalam untuk murid asrama dan ibu bapa: mohon kebenaran, maklumkan warden jika lewat kembali, semak rekod keluar masuk, jadual dan peraturan.\n\nMurid: imbas kad MyKUSESS atau log masuk ID DELIMa. Ibu bapa: akaun Google. Rekod: ID DELIMa murid.",
    versiPenerangan: 4,
    pengguna: "Murid, Ibu Bapa", url: "wardenku/?buka=permohonan", nota: "", susunan: 15, aktif: true, baru: true,
  },
  {
    // PdPcku: dihoskan dalam portal ini (public/pdpcku/); kehadiran murid dalam kelas pada setiap waktu PdPc. Guru sahaja (UsersGuru);
    // murid daripada tab APDM; rekod dalam satu Google Sheet yang dicipta oleh apps-script/pdpcku/Pdpcku.gs.
    id: "pdpcku", nama: "PdPcku", namaLama: ["PdPCku"], ikon: "clipboard-check", warna: "#5B21B6",      // ejaan dibetulkan oleh pengguna (4 Dis 2026): huruf c kecil, seperti "PdPc"
    ringkas: "Kehadiran murid setiap waktu PdPc",
    penerangan: "Semakan kehadiran murid dalam kelas pada setiap waktu PdPc, termasuk kelas bergabung seperti bahasa asing dan murid yang lewat masuk kelas. Laporan harian dan mingguan boleh dijana sebagai PDF.\n\nUntuk guru sahaja. Log masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 3,
    pengguna: "Guru", url: "pdpcku/", nota: "", susunan: 16, aktif: true, baru: true,
  },
  {
    // Punchku: dihoskan dalam portal ini (public/punchku/); kehadiran guru dan staf (masuk dan keluar) dengan pagar geografi (GPS telefon,
    // disahkan oleh pelayan). Ahli = tab UsersGuru; rekod dalam satu Google Sheet yang dicipta oleh apps-script/punchku/Punchku.gs.
    id: "punchku", nama: "Punchku", ikon: "map-pin-check", warna: "#4D7C0F",
    ringkas: "Kehadiran guru dan staf",
    penerangan: "Rekod kehadiran guru dan staf: Rekod MASUK apabila sampai dan Rekod KELUAR sebelum balik, hanya di dalam kawasan sekolah (disahkan dengan GPS telefon). Keluar sebentar direkod sebagai time slip.\n\nUntuk guru dan staf. Log masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 2,
    pengguna: "Guru, Staf", url: "punchku/", nota: "", susunan: 17, aktif: true, baru: true,
  },
];

// Penerangan terkini bagi jubin yang BUKAN jubin lalai (dicipta oleh admin dalam Admin → Jubin), mengikut id jubin dalam Firestore.
// Hanya ringkas dan penerangan: nama, pautan, ikon dan susunan jubin itu tidak disentuh. Admin → Jubin → "Kemas kini semua penerangan"
// menulisnya jika jubin itu wujud. Naikkan versiPenerangan apabila teks diubah.
const PENERANGAN_LAIN = {
  extapp: {
    ringkas: "Aplikasi dan laman lain di luar MyKUSESS",
    penerangan: "Pautan ke aplikasi dan laman lain yang digunakan oleh warga SM Sains Kuala Selangor tetapi tidak dihoskan dalam MyKUSESS. Setiap satunya mempunyai log masuk sendiri.",
    versiPenerangan: 1,
  },
  telegram: {
    ringkas: "Kumpulan Telegram mengikut tingkatan",
    penerangan: "Kumpulan Telegram SM Sains Kuala Selangor untuk makluman kepada guru dan ibu bapa.\n\nTekan tingkatan yang berkenaan di bawah untuk membuka kumpulan itu dalam aplikasi Telegram.",
    versiPenerangan: 1,
  },
  infomurid: {
    ringkas: "Maklumat murid & keputusan peperiksaan",
    penerangan: "Laman web Infomurid: ibu bapa dan murid melihat maklumat murid dan keputusan peperiksaan.\n\n1. Kod sekolah: BEA3083\n2. ID Pengguna: nama awal murid\n3. Kata laluan: nombor kad pengenalan murid tanpa tanda \"-\"\n4. Tandakan Ibu bapa / Penjaga / Murid, kemudian tekan Submit.",
    versiPenerangan: 1,
  },
  kusessappv2: {
    ringkas: "Aplikasi AppSheet untuk guru",
    penerangan: "Aplikasi AppSheet untuk guru SM Sains Kuala Selangor: mengisi relief, melihat jadual waktu, menempah bilik dan fungsi lain.\n\nRelief, tempahan bilik dan jadual waktu juga ada dalam MyKUSESS: jubin e-Relief, e-Booking dan Jadualku.",
    versiPenerangan: 1,
  },
};

// Maklumat perhubungan lalai (diurus dalam Admin → Hubungi). Kosongkan nilai = tidak dipapar.
// jenis: alamat | peta | emel | web | telefon | faks | whatsapp | facebook | instagram | youtube | tiktok | telegram | lain
const HUBUNGI_LALAI = {
  nama: "SM Sains Kuala Selangor",
  singkatan: "KUSESS",
  moto: "Berilmu · Beramal · Berbakti",
  item: [
    { jenis: "alamat", label: "Alamat", nilai: "SM Sains Kuala Selangor, Bandar Melawati, 45000 Kuala Selangor, Selangor", papar: true },
    { jenis: "peta", label: "Lokasi", nilai: "3.3225, 101.2744", papar: true },
    { jenis: "emel", label: "E-mel", nilai: "admin@kusess.edu.my", papar: true },
    { jenis: "web", label: "Laman web", nilai: "www.kusess.edu.my", papar: true },
    { jenis: "telefon", label: "Telefon", nilai: "", papar: true },
    { jenis: "faks", label: "Faks", nilai: "", papar: true },
    { jenis: "facebook", label: "Facebook", nilai: "", papar: true },
    { jenis: "instagram", label: "Instagram", nilai: "", papar: true },
    { jenis: "youtube", label: "YouTube", nilai: "", papar: true },
  ],
};

// Tetapan lalai paparan Enrolmen (boleh diubah dalam Admin → Enrolmen)
const ENROLMEN_LALAI = {
  papar: true,
  tajuk: "Enrolmen Murid " + new Date().getFullYear(),
  catatan: "",
  seksyen: { jantina: true, asrama: true, dlp: true, bidang: true, tingkatan: true, kelas: true, kaum: false, agama: false, oku: false },
  // Statistik yang diisi manual oleh admin (ikon Tabler, warna hex)
  manual: [
    { label: "Bilangan kelas", nilai: "25", sub: "5 kelas setiap tingkatan", ikon: "school", warna: "#B3122E", papar: true },
    { label: "Bilangan guru", nilai: "", sub: "", ikon: "users", warna: "#1B3A9E", papar: false },
    { label: "Bilangan dorm", nilai: "", sub: "Asrama SM Sains Kuala Selangor", ikon: "bed", warna: "#B7791F", papar: false },
  ],
};

const KONGSI_LALAI = {
  ibubapa:
`*MyKUSESS — Portal Aplikasi SM Sains Kuala Selangor*

Assalamualaikum & salam sejahtera ibu bapa/penjaga. Semua aplikasi sekolah (PBDku, Wardenku dan lain-lain) kini boleh dicapai melalui satu pautan:
👉 {url}

Tip: buka pautan, kemudian pilih "Add to Home Screen" supaya ikon MyKUSESS ada di telefon anda.

_All SMSKS apps in one place — open the link and add it to your home screen._`,
  guru:
`*MyKUSESS — Portal Aplikasi SM Sains Kuala Selangor*

Salam sejahtera warga guru. Guruku, Kelasku, Wardenku dan aplikasi sekolah lain kini dalam satu portal:
👉 {url}

Pasang di skrin utama telefon: buka pautan → menu → "Add to Home Screen".`,
};

// Templat WhatsApp kepada pemohon Ganti Kad, ikut status (boleh diedit dalam Admin → Permohonan Kad → Templat WhatsApp)
// Pemegang tempat: {pemohon} {nama} {tingkatan} {kelas} {id} {status} {catatan} {yuran} {tarikh}
const KAD_WA_LALAI = {
  "Baharu":
`Assalamualaikum {pemohon},

Permohonan ganti kad MyKUSESS untuk *{nama}* ({tingkatan} {kelas}) telah diterima.
No. permohonan: *{id}*

Bayaran RM{yuran} sedang disemak. Terima kasih.
— Unit ICT SM Sains Kuala Selangor`,
  "Diproses":
`Assalamualaikum {pemohon},

Bayaran ganti kad MyKUSESS untuk *{nama}* ({tingkatan} {kelas}) telah *disahkan*. Kad baharu sedang diproses.
No. permohonan: {id}

— Unit ICT SM Sains Kuala Selangor`,
  "Siap Dicetak":
`Assalamualaikum {pemohon},

Kad MyKUSESS baharu untuk *{nama}* ({tingkatan} {kelas}) telah *siap*. Kad boleh diambil oleh murid di Unit ICT / bilik warden.
No. permohonan: {id}

— Unit ICT SM Sains Kuala Selangor`,
  "Telah Diserahkan":
`Assalamualaikum {pemohon},

Kad MyKUSESS baharu telah *diserahkan* kepada *{nama}*. Kad lama tidak lagi sah digunakan.
Terima kasih.

— Unit ICT SM Sains Kuala Selangor`,
  "Ditolak":
`Assalamualaikum {pemohon},

Maaf, permohonan ganti kad MyKUSESS untuk *{nama}* (No. {id}) *tidak dapat diproses*.
Sebab: {catatan}

Sila hubungi Unit ICT untuk maklumat lanjut.
— Unit ICT SM Sains Kuala Selangor`,
};
