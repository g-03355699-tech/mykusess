// ===============================================
//  MyKUSESS — tetapan asas & senarai jubin LALAI
//  Selepas Firestore disediakan, jubin diurus dari tab Admin
//  (senarai di bawah hanya digunakan jika Firestore kosong / belum disediakan).
// ===============================================

const PORTAL = {
  nama: "MyKUSESS",
  versi: "1.40.0",          // naikkan setiap kali kemaskini (samakan dengan sw.js)
  tarikhVersi: "2 Dis 2026",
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
  // Emel yang boleh masuk tab Admin (mesti sama dengan firestore.rules)
  adminEmails: ["ibrahim.kadri@kusess.edu.my"],
  // URL Web App Apps Script Permohonan Kad (boleh juga ditetapkan dalam Admin → Permohonan Kad → Tetapan)
  kadApiUrl: "",
  // Lalai bayaran ganti kad (boleh diganti dalam Admin → Permohonan Kad → Tetapan)
  kadArahanBayaran: "Maybank: 162197295250\nNama: Ibrahim bin Kadri\nJumlah: RM10.00\nRujukan: Nama murid + GANTI KAD",
  kadQrUrl: "assets/qr-bayaran.jpg",
};

// ikon: nama ikon Tabler — cari di https://tabler.io/icons
const APPS_LALAI = [
  {
    // Guruku: projek Firebase berasingan (hadirkusess); antara mukanya disalin ke public/guruku/ (tools/salin-guruku.js)
    id: "guruku", nama: "Guruku", ikon: "school", warna: "#C8141C",
    ringkas: "Aplikasi pengurusan guru",
    penerangan: "Aplikasi untuk guru SM Sains Kuala Selangor.",
    pengguna: "Guru", url: "guruku/", nota: "", susunan: 1, aktif: true,
  },
  {
    // Kelasku edisi Firebase: dihoskan dalam portal ini (public/kelasku/); setiap guru ada Google Sheet + folder Drive sendiri
    id: "kelasku", nama: "Kelasku", ikon: "chalkboard", warna: "#12386B",
    ringkas: "Buku rekod guru kelas",
    penerangan: "Untuk guru kelas: rekod kutipan yuran murid (termasuk YMA ikut kadar harian dan penaja), simpan resit bayaran (dibaca secara automatik), jana resit dan penyata PDF, hantar peringatan baki dan pengesahan bayaran melalui WhatsApp, serta simpan surat / MC ketidakhadiran murid. Senarai murid diambil daripada APDM. Setiap guru mempunyai Google Sheet dan folder Google Drive sendiri yang tidak boleh dilihat oleh guru lain. Log masuk dengan ID DELIMa atau emel @kusess.edu.my.",
    versiPenerangan: 2,
    pengguna: "Guru Kelas", url: "kelasku/", nota: "", susunan: 2, aktif: true,
  },
  {
    id: "wardenku", nama: "Wardenku", ikon: "home-shield", warna: "#0E5A8A",
    ringkas: "Pengurusan asrama",
    penerangan: "Permohonan outing dan pulang bermalam, makluman warden, jadual bertugas dan rekod keluar-masuk asrama.",
    pengguna: "Murid, Ibu Bapa, Guru, Warden", url: "https://wardenkusess.web.app", nota: "", susunan: 3, aktif: true,
  },
  {
    // PBDku edisi Firebase: dihoskan dalam portal ini (public/pbdku/), ibu bapa log masuk dengan akaun DELIMa anak
    id: "pbdku", nama: "PBDku", ikon: "file-download", warna: "#4338CA",
    ringkas: "Laporan PBD murid",
    penerangan: "Ibu bapa melihat dan memuat turun laporan PBD anak (PDF).\n\nLog masuk dengan akaun DELIMa anak (…@moe-dl.edu.my).",
    pengguna: "Ibu Bapa, Murid",
    url: "pbdku/", nota: "",
    susunan: 4, aktif: true,
  },
  {
    // SiDIA edisi Firebase: dihoskan dalam portal ini (public/sidia/), log masuk Google @moe-dl.edu.my / @kusess.edu.my
    id: "sidia", nama: "SiDIA", ikon: "shield-check", warna: "#B7791F",
    ringkas: "Rekod disiplin & amalan baik murid",
    penerangan: "Sistem Disiplin Asrama SM Sains Kuala Selangor. Pelaporan disiplin dan amalan baik.\n\nLog masuk dengan akaun Google sekolah: ID DELIMa (@moe-dl.edu.my) atau @kusess.edu.my.",
    pengguna: "Guru, Warden, LPS, MT", url: "sidia/", nota: "", susunan: 5, aktif: true,
  },
  {
    // e-Relief: dihoskan dalam portal ini (public/erelief/), hanya guru dalam tab UsersGuru
    id: "erelief", nama: "e-Relief", ikon: "calendar-user", warna: "#334155",
    ringkas: "Borang guru tidak hadir & jadual penggantian",
    penerangan: "Untuk guru SM Sains Kuala Selangor.\n\n1. Isi borang jika anda tidak hadir ke sekolah atau tidak dapat masuk kelas (cuti, kursus, mesyuarat, urusan rasmi dan lain-lain). Jika tiada untuk beberapa waktu sahaja, pilih waktu mula dan akhir.\n2. Semak senarai guru yang tiada pada hari, minggu atau bulan semasa.\n3. Penggantian: jadual guru ganti hari ini. Lihat kelas yang anda gantikan, simpan ke kalendar telefon, dan hubungi guru ganti melalui WhatsApp. PDF penggantian: kalendar bulanan PDF jadual ganti untuk dilihat atau dimuat turun.\n4. Rekod Saya: lihat rekod anda, tambah lampiran kemudian (surat panggilan, sijil cuti sakit) dan simpan sebagai PDF.\n5. Analisis: infografik ketidakhadiran dan penggantian mengikut bulan atau tahun.\n\nBorang untuk cuti hari berikutnya perlu diisi sebelum 2:00 petang. Selepas dihantar, guru hanya boleh menambah lampiran; perubahan lain dan pemadaman dibuat oleh admin.\n\nLog masuk dengan ID DELIMa atau emel @kusess.edu.my yang didaftarkan dalam senarai guru.",
    versiPenerangan: 5,     // naikkan apabila ringkas/penerangan diubah: Admin → Jubin menawarkan "Kemas kini penerangan" untuk jubin dalam Firestore
    pengguna: "Guru", url: "erelief/", nota: "", susunan: 6, aktif: true, baru: true,
  },
  {
    // e-Booking: dihoskan dalam portal ini (public/ebooking/), hanya guru dalam tab UsersGuru
    id: "ebooking", nama: "e-Booking", ikon: "calendar-time", warna: "#86198F",
    ringkas: "Tempahan bilik khas",
    penerangan: "Untuk guru SM Sains Kuala Selangor.\n\n1. Tempah bilik khas (makmal komputer, bilik kuliah, pusat media, dewan dan lain-lain): pilih bilik, tarikh dan waktu ke-1 hingga ke-16, atau taip masa sendiri.\n2. Bilik: lihat siapa yang menempah setiap bilik mengikut hari, minggu atau bulan.\n3. Rekod Saya: tempahan anda; ubah, padam atau simpan sebagai PDF.\n4. Analisis: infografik penggunaan bilik mengikut bulan atau tahun.\n\nSatu tempahan maksimum 2 jam dan boleh dibuat seawal 2 hari sebelum tarikh penggunaan. Bilik yang sudah ditempah tidak boleh ditempah pada masa yang bertindih.\n\nLog masuk dengan ID DELIMa atau emel @kusess.edu.my yang didaftarkan dalam senarai guru.",
    versiPenerangan: 1,
    pengguna: "Guru", url: "ebooking/", nota: "", susunan: 7, aktif: true, baru: true,
  },
  {
    // Wargaku: dihoskan dalam portal ini (public/warga/), hanya guru dalam tab UsersGuru (maklumat sulit)
    id: "warga", nama: "Wargaku", ikon: "users-group", warna: "#9A3412",
    ringkas: "Direktori guru & murid (guru sahaja)",
    penerangan: "Untuk guru SM Sains Kuala Selangor sahaja. Modul ini mengandungi maklumat sulit dan peribadi.\n\n1. Guru: senarai guru dan maklumat perhubungan.\n2. Murid: pilih tingkatan, kemudian kelas, untuk senarai murid bergambar. Tekan nama untuk maklumat murid. Butang Eksport menyimpan senarai kelas sebagai CSV, Excel atau PDF.\n3. APDM: butang dalam paparan murid yang mengembangkan maklumat terperinci daripada rekod APDM.\n\nGunakan maklumat ini untuk urusan rasmi sekolah sahaja.\n\nLog masuk dengan ID DELIMa atau emel @kusess.edu.my yang didaftarkan dalam senarai guru. Akaun lain tidak dapat melihat sebarang maklumat.",
    versiPenerangan: 3,
    namaLama: ["Warga"],    // jubin dalam Firestore yang masih bernama ini dinamakan semula oleh "Kemas kini penerangan"
    pengguna: "Guru", url: "warga/", nota: "", susunan: 8, aktif: true, baru: true,
  },
  {
    // Takwimku: dihoskan dalam portal ini (public/takwimku/); dilihat oleh semua tanpa log masuk, diurus oleh pentadbir
    id: "takwimku", nama: "Takwimku", ikon: "calendar-month", warna: "#0F766E",
    ringkas: "Takwim sekolah: cuti & aktiviti",
    penerangan: "Takwim SM Sains Kuala Selangor untuk guru, murid dan ibu bapa. Tiada log masuk diperlukan.\n\n1. Kalendar bulan: nombor pada setiap hari ialah bilangan aktiviti. Tekan hari untuk melihat aktivitinya.\n2. Kalendar minggu dan Senarai aktiviti akan datang, dengan carian.\n3. Lima kalendar: Umum (cuti umum dan cuti persekolahan), Pentadbiran, Akademik, HEM dan Kokurikulum.\n4. Kongsi aktiviti melalui WhatsApp atau simpan ke kalendar telefon anda.\n\nCuti umum dan cuti persekolahan diisi secara automatik. Aktiviti lain diurus oleh pentadbir sekolah.",
    versiPenerangan: 2,
    pengguna: "Semua", url: "takwimku/", nota: "", susunan: 9, aktif: true, baru: true,
  },
  {
    // ID DELIMa: dihoskan dalam portal ini (public/delima/); borang terbuka tanpa log masuk, permohonan diurus oleh admin MyKUSESS.
    // Admin melihat bilangan permohonan yang menunggu sebagai lencana pada jubin ini (notisSemak dalam index.html).
    id: "delima", nama: "ID DELIMa", ikon: "key", warna: "#BE185D",
    ringkas: "Lupa kata laluan ID DELIMa",
    penerangan: "Untuk murid, ibu bapa dan guru SM Sains Kuala Selangor yang lupa kata laluan ID DELIMa (emel @moe-dl.edu.my). Tiada log masuk diperlukan.\n\n1. Murid / ibu bapa: isi nama penuh murid, ID DELIMa dan nombor kad pengenalan murid.\n2. Guru: isi ID DELIMa dan nombor telefon bimbit.\n3. Jika maklumat sepadan dengan rekod sekolah, kata laluan sementara dipaparkan. Ingat dan simpan kata laluan itu.\n4. Admin menetapkan kata laluan itu secara manual. Ini mengambil sedikit masa.",
    versiPenerangan: 1,
    pengguna: "Murid, Ibu Bapa, Guru", url: "delima/", nota: "", susunan: 10, aktif: true, baru: true,
  },
  {
    id: "gantikad", nama: "Ganti Kad", ikon: "id-badge-2", warna: "#E07B00",
    ringkas: "Permohonan penggantian kad MyKUSESS",
    penerangan: "Mohon kad MyKUSESS baharu jika kad hilang atau rosak.\n\n1. Masukkan ID DELIMa murid — maklumat murid diisi automatik.\n2. Isi maklumat pemohon dan sebab.\n3. Bayar RM10 dan muat naik resit.\n\nKad baharu akan dimaklumkan apabila siap.",
    pengguna: "Murid, Ibu Bapa", url: "#kad", nota: "", susunan: 11, aktif: true, baru: true,
  },
  {
    id: "enrolmen", nama: "Enrolmen", ikon: "chart-pie", warna: "#1B3A9E",
    ringkas: "Infografik enrolmen murid",
    penerangan: "Statistik terkini murid SM Sains Kuala Selangor: jumlah murid, jantina, asrama, DLP, dan taburan mengikut tingkatan serta kelas. Butang PDF menyimpan infografik ini sebagai fail PDF.\n\nSumber data: APDM.",
    pengguna: "Semua", url: "#enrolmen", nota: "", susunan: 12, aktif: true, baru: true,
  },
  {
    id: "hubungi", nama: "Hubungi Kami", ikon: "address-book", warna: "#0D9488",
    ringkas: "Alamat, peta, telefon & media sosial sekolah",
    penerangan: "Maklumat perhubungan SM Sains Kuala Selangor: alamat, peta lokasi, e-mel, laman web, telefon, faks dan media sosial rasmi sekolah.",
    pengguna: "Semua", url: "#hubungi", nota: "", susunan: 13, aktif: true, baru: true,
  },
  {
    // Jadualku: dihoskan dalam portal ini (public/jadualku/); jadual waktu PDF dalam satu folder Google Drive.
    // Murid (ID DELIMa murid) melihat jadual kelas sahaja; guru melihat jadual guru, kelas, bilik dan induk.
    id: "jadualku", nama: "Jadualku", ikon: "table", warna: "#166534",
    ringkas: "Jadual waktu guru, kelas & bilik",
    penerangan: "Jadual waktu SM Sains Kuala Selangor dalam bentuk PDF. Log masuk dengan ID DELIMa (…@moe-dl.edu.my) diperlukan.\n\n1. Murid: jadual waktu kelas anda dipaparkan terus. Jadual kelas lain boleh dilihat dalam senarai kelas.\n2. Guru: jadual waktu anda dipaparkan terus dalam tab Saya. Cari atau pilih jadual guru lain, kelas, bilik dan jadual induk.\n3. Dalam pemapar: zum, putar helaian supaya memenuhi skrin telefon, pergi ke jadual sebelum atau selepas, muat turun atau kongsi PDF.\n4. Guru boleh menyemat jadual yang kerap dilihat (kelas yang diajar, makmal) sebagai pintasan.\n\nVersi jadual semasa dipaparkan; versi lama boleh dipilih untuk rujukan. Murid tidak dapat melihat jadual guru, bilik atau jadual induk.",
    versiPenerangan: 2,
    pengguna: "Guru, Murid", url: "jadualku/", nota: "", susunan: 14, aktif: true, baru: true,
  },
];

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
    { label: "Bilangan kelas", nilai: "25", sub: "5 kelas setiap tingkatan", ikon: "school", warna: "#C8141C", papar: true },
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
