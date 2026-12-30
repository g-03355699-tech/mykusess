# MyKUSESS

Portal aplikasi **SM Sains Kuala Selangor** — satu pintu masuk untuk guru, warden, ibu bapa dan murid.

🌐 https://mykusess.web.app

## Tab
- **Utama** — jubin aplikasi. Tekan jubin → popup penerangan + butang **Masuk** (pengguna boleh menanda **Jangan paparkan penerangan ini lagi**: jubin itu kemudian terus dibuka, dan butang **(i)** di penjurunya membuka penerangan semula). **Jubin utama** (kumpulan) membuka
  senarai sub-jubin: tekan baris untuk terus masuk, atau **(i)** untuk penerangan. Admin → Jubin: tanda **Jubin utama**
  dan pilih sub-jubinnya (medan Firestore `kumpulan: true` pada jubin utama, `induk: <id>` pada sub-jubin).
  **Jubin mengikut kumpulan pengguna** (v1.66): setiap jubin dipaparkan kepada kumpulan dalam medan `lihat` (tanpa log masuk, akaun Google
  lain, murid, guru / staf); Admin → Jubin → Edit → **Dipaparkan kepada**, dan **Pratonton halaman utama sebagai**. Guru, staf dan murid
  menekan **Log masuk** di halaman Utama; kumpulan disahkan dengan senarai sekolah oleh API Jadualku (`peranan`). Lalai: `LIHAT_LALAI`
  dalam `public/config.js`. Ini kawalan paparan sahaja, bukan kawalan akses.
- **Info** — papan informasi & makluman (dari Firestore). Makluman yang ditanda admin sebagai pop-up muncul sebaik sahaja portal dibuka, sehingga masa nyahaktif yang ditetapkan.
- **Panduan** (v1.67) — mengapa MyKUSESS diwujudkan, panduan penggunaan portal, pembangun dan soalan lazim (`renderPanduan`; panduan setiap aplikasi kekal dalam `public/panduan.html`).
- **Kongsi** — popup kongsi pautan MyKUSESS melalui WhatsApp (Ibu Bapa / Guru).
- **Admin** — log masuk Google (emel admin sahaja): urus jubin, siar dan ubah makluman (termasuk pop-up pengumuman: tempoh paparan dan masa nyahaktif), edit teks Kongsi.
  **Admin → Statistik**: anggaran bacaan, tulisan dan pemadaman Firestore setiap hari berbanding had percuma (dikira oleh portal
  sendiri sejak v1.49.0, kerana angka rasmi Google memerlukan pengebilan), bilangan bukaan portal, dan bilangan bukaan serta
  pengguna setiap modul. Butiran: `apps-script/statistik/README.md`.

**Muat semula**: butang di kanan kepala laman memuat semula portal (web app di Home Screen iPhone tiada butang muat semula pelayar).
Portal juga dimuat semula sendiri apabila dibuka kembali selepas 30 minit atau lebih di latar belakang, kecuali pada tab Admin dan
Ganti Kad, atau jika ada isian yang belum disimpan.

## Struktur
```
public/
  index.html          Aplikasi portal
  sidia/              SiDIA (rekod disiplin murid) — edisi Firebase, lihat di bawah
  pbdku/              PBDku (laporan PBD untuk ibu bapa) — edisi Firebase, lihat di bawah
  erelief/            e-Relief (borang ketidakhadiran guru), lihat di bawah
  ebooking/           e-Booking (tempahan bilik khas), lihat di bawah
  warga/              Wargaku (direktori guru dan murid, guru sahaja), lihat di bawah
  pelan.js, pelan3d.js  Pelan sekolah 3D dan ilustrasi dalam Hubungi Kami (vendor/three = three.js, MIT)
  takwimku/           Takwimku (takwim sekolah untuk semua), lihat di bawah
  delima/             ID DELIMa (permohonan reset kata laluan ID DELIMa, tanpa log masuk), lihat di bawah
  jadualku/           Jadualku (jadual waktu guru, kelas dan bilik; PDF dalam folder Drive), lihat di bawah
  kelasku/            Kelasku (buku rekod guru kelas), lihat di bawah
  pdpcku/             PdPcku (kehadiran murid dalam kelas setiap waktu PdPc), lihat di bawah
  punchku/            Punchku (kehadiran guru dan staf dengan pagar geografi), lihat di bawah
  koku/               Koku (pengurusan kokurikulum: unit, OPR, pertandingan, rumah sukan, PAJSK), lihat di bawah
  css/style.css       Gaya (tema logo SMSKS, selaras Wardenku)
  config.js           Versi, emel admin, jubin LALAI, teks Kongsi lalai
  firebase-config.js  firebaseConfig projek mykusess
  manifest.json, sw.js, icons/, assets/
firestore.rules       Baca: semua · Tulis: emel admin sahaja
firebase.json
butang-home-mykusess.html   Snippet butang 🏠 untuk app lain
apps-script/          Backend Apps Script (Ganti Kad, Enrolmen, sidia/, pbdku/, erelief/, ebooking/, warga/, takwimku/, delima/, jadualku/, kelasku/, pdpcku/, punchku/, koku/ = API setiap app; statistik/ = anggaran penggunaan Firestore untuk Admin → Statistik)
tests/                Ujian tempatan SiDIA, PBDku, e-Relief, e-Booking, Wargaku, Takwimku, ID DELIMa, Jadualku, Kelasku, PdPcku, Punchku & Koku (API tiruan + pelayar), Statistik (API tiruan), portal (pelayar), Guruku (pelayar, Program 3K), Wardenku (pelayar, pautan terus e-Outing dan tab Rekod) dan e-Outing (API tiruan)
tools/                Skrip pembantu (jana ikon; salin-modul.js <guruku|wardenku> = salin antara muka Guruku / Wardenku ke public/guruku/ dan public/wardenku/)
CLAUDE.md             Panduan untuk pembantu AI (seni bina, perintah, konvensyen)
CHANGELOG.md          Log perubahan setiap versi
```

## SiDIA (rekod disiplin murid)
Dipindahkan daripada web app Apps Script ([g-03355699-tech/sidia](https://github.com/g-03355699-tech/sidia) v1.10.0) ke Firebase:
- **Antara muka**: `public/sidia/` → https://mykusess.web.app/sidia/ (jubin **SiDIA**).
- **Log masuk**: Firebase Authentication (Google) — akaun `@moe-dl.edu.my` atau `@kusess.edu.my` sahaja.
  Guru (emel dalam tab `UsersGuru`) terus masuk tanpa PIN dan memilih peranan; `g-…@moe-dl.edu.my` di luar
  `UsersGuru` ditolak; murid (`m-…`) memilih Pengawas / Majlis Tertinggi dan memasukkan PIN.
- **Data**: Google Sheet SiDIA yang sama, melalui API `apps-script/sidia/Sidia.gs`.

Cara pasang, peraturan akses dan ujian: `apps-script/sidia/README.md`.
Versi SiDIA: `SIDIA_CFG.versi` (`public/sidia/config.js`) dan `SIDIA_VERSION` (`Sidia.gs`).

## PBDku (laporan PBD untuk ibu bapa)
Dipindahkan daripada web app Apps Script ([g-03355699-tech/pbdku](https://github.com/g-03355699-tech/pbdku) v1.0.7) ke Firebase:
- **Antara muka**: `public/pbdku/` → https://mykusess.web.app/pbdku/ (jubin **PBDku**).
- **Log masuk**: Firebase Authentication (Google) — ibu bapa dengan akaun DELIMa anak; admin dengan akaun dalam tab Admin.
- **Data**: Google Sheet PBDku, tab `users` sheet guru dan folder Drive PDF yang sama, melalui API `apps-script/pbdku/Pbdku.gs`.

Cara pasang, peraturan akses dan ujian: `apps-script/pbdku/README.md`.

## e-Relief (borang ketidakhadiran guru)
Menggantikan app AppSheet e-Relief; rekod kekal dalam Google Sheet dan folder Drive yang sama.
- **Antara muka**: `public/erelief/` → https://mykusess.web.app/erelief/ (jubin **e-Relief**).
- **Log masuk**: Firebase Authentication (Google). Emel log masuk dicari pada semua lajur tab `UsersGuru`
  (ID DELIMa `@moe-dl.edu.my` atau `@kusess.edu.my`); nama pada baris itu digunakan untuk semua proses. Akaun lain ditolak.
- **Data**: tab `e-Relief` dalam Google Sheet sedia ada (lajur sama seperti AppSheet) dan dua folder Drive lampiran,
  melalui API `apps-script/erelief/Erelief.gs`. Tab `Penggantian` dalam Sheet yang sama dibaca sahaja (jadual guru ganti).

| Tab | Kegunaan |
|---|---|
| Senarai | Guru yang tiada di sekolah mengikut hari, minggu (lalai) atau bulan. Nama merah = borang diisi lewat |
| Penggantian | Jadual guru ganti satu hari (lalai hari ini) daripada tab `Penggantian`. **Penggantian saya** (lalai) dengan ikon simpan ke kalendar; **Semua** (kumpulan mengikut guru yang tiada, boleh dilipat) dengan ikon WhatsApp guru ganti dan **Simpan PDF** (Jadual Ganti: reka bentuk Jadualku, fon Inter, lajur tandatangan) |
| Borang | Nama diisi automatik; sebab, tarikh, penganjur, tempat, relief, lampiran PDF / gambar, nota. Butang **Ya** memilih waktu (1–16) jika tidak sepanjang hari |
| Rekod Saya | Rekod guru itu bagi tahun semasa; **Tambah lampiran**; **Simpan PDF** |
| Analisis | Infografik mengikut bulan atau setahun, dua pilihan: **Ketidakhadiran** (tab `e-Relief`) dan **Penggantian** (tab `Penggantian`); **Simpan PDF** |
| Panduan | Cara guna setiap tab |
| Tetapan | Admin sahaja: had masa lewat, label & medan borang, senarai pilihan |

| Siapa | Boleh |
|---|---|
| Guru (emel dalam `UsersGuru`) | Isi borang (untuk diri sendiri atau, melalui **Tukar**, bagi pihak guru lain), lihat Senarai / Penggantian / Analisis, dan **menambah lampiran** pada rekod sendiri. Butiran lain rekod tidak boleh diubah selepas dihantar |
| Admin MyKUSESS (`ER_ADMIN_EMEL` dalam `Erelief.gs`) | Semua di atas + Tetapan, **kemas kini** butiran rekod, ganti lampiran, dan **padam** rekod (baris dipindahkan ke tab `e-Relief Dipadam`, lampiran ke Tong Sampah Drive) |

Peraturan lewat: borang untuk cuti hari berikutnya mesti diisi sebelum jam 2:00 petang (boleh diubah dalam Tetapan).
Nama, tarikh dan Timestamp rekod tidak boleh diubah dari app; ubah terus dalam Sheet jika perlu.

Lajur, kelajuan bacaan, cara kiraan analisis, PDF, tetapan dan cara pasang: `apps-script/erelief/README.md`.
Versi e-Relief: `ERELIEF_CFG.versi` (`public/erelief/config.js`) dan `VERSI` (`Erelief.gs`). Jadual waktu: `ERELIEF_CFG.waktu`.

## e-Booking (tempahan bilik khas)
Berjalan seiring dengan app AppSheet sedia ada; tempahan kekal dalam tab `DataBooking` Google Sheet yang sama.
- **Antara muka**: `public/ebooking/` → https://mykusess.web.app/ebooking/ (jubin **e-Booking**), tema ungu plum `#86198F`.
- **Log masuk**: sama seperti e-Relief — emel log masuk dicari pada semua lajur tab `UsersGuru`; akaun lain ditolak.
- **Data**: tab `DataBooking` (lajur sama seperti AppSheet, dipadankan ikut tajuk; tiada lajur ditambah) melalui API
  `apps-script/ebooking/Ebooking.gs`.

| Tab | Kegunaan |
|---|---|
| Bilik | Senarai bilik dengan bilangan tempahan mengikut hari, minggu (lalai) atau bulan. Tekan bilik → nama guru, masa mula dan masa tamat mengikut tarikh |
| Tempah | Nama diisi automatik; bilik, tarikh, masa (pemilih waktu mengikut jadual tarikh itu (2026: ke-1 hingga ke-16; 2027: ke-0 hingga ke-16) atau masa ditaip sendiri), tingkatan, kelas, subjek, tujuan, nota |
| Rekod Saya | Tempahan guru itu: semasa, minggu (lalai), bulan atau tahun; ubah, padam, **Simpan PDF** |
| Analisis | Infografik mengikut bulan atau setahun; **Simpan PDF** |
| Panduan | Cara guna setiap tab dan peraturan semasa |
| Admin | Admin sahaja: tempoh maksimum, hari awal, senarai bilik, pilihan borang |

| Siapa | Boleh |
|---|---|
| Guru (emel dalam `UsersGuru`) | Menempah untuk diri sendiri; mengubah dan memadam tempahan **sendiri** |
| Admin MyKUSESS (`EB_ADMIN_EMEL` dalam `Ebooking.gs`) | Menempah bagi pihak guru lain; mengubah dan memadam **mana-mana** tempahan; Tetapan; dikecualikan daripada had tempoh dan had hari |

Peraturan (dikuatkuasakan oleh pelayan): tempahan yang bertindih ditolak untuk semua; satu tempahan maksimum 2 jam dan
hanya boleh dibuat seawal 2 hari sebelum tarikh penggunaan (kedua-duanya boleh diubah dalam tab Admin; admin dikecualikan).
Tempahan yang dipadam disalin ke tab `DataBooking Dipadam`.

Lajur, peraturan, tetapan automatik dan cara pasang: `apps-script/ebooking/README.md`.
Versi e-Booking: `EBOOKING_CFG.versi` (`public/ebooking/config.js`) dan `VERSI` (`Ebooking.gs`). Jadual waktu: `EBOOKING_CFG.waktu`.

## Wargaku (direktori guru dan murid, guru sahaja)
Mengandungi maklumat sulit dan peribadi: hanya guru dalam tab `UsersGuru` menerima data.
- **Antara muka**: `public/warga/` → https://mykusess.web.app/warga/ (jubin **Wargaku**), tema coklat bata `#9A3412`.
- **Log masuk**: sama seperti e-Relief. Tanpa log masuk hanya amaran dipaparkan; akaun yang tiada dalam `UsersGuru`
  (murid, ibu bapa, guru sekolah lain) ditolak tanpa sebarang data.
- **Data**: tab `UsersGuru`, `Users` dan `APDM` (Sheet guru) + folder gambar Drive (murid dan guru), melalui API
  `apps-script/warga/Warga.gs`. Lajur dibaca daripada baris tajuk; struktur tidak ditetapkan dalam kod.

| Tab | Kegunaan |
|---|---|
| Guru | Senarai guru daripada `UsersGuru` mengikut susunan baris Sheet, carian, tekan nama → maklumat penuh, gambar dan butang **WhatsApp**; butang **Eksport** (CSV, Excel, PDF) |
| Murid | Senarai tingkatan → tekan untuk kelas → tekan kelas untuk senarai murid bergambar. Tekan murid → maklumat `Users`, gambar lebih besar dengan **kod QR IDmykusess** di sebelahnya, dan butang **WhatsApp Penjaga 1 / 2**; butang **APDM** mengembangkan butiran daripada tab `APDM`. Carian merentas tingkatan |
| Panduan | Cara guna dan peringatan kerahsiaan |
| Admin | Admin sahaja: lajur yang dipaparkan kepada guru, peranan lajur, folder gambar |

| Siapa | Boleh |
|---|---|
| Guru (emel dalam `UsersGuru`) | Melihat sahaja; lajur **Admin sahaja** (lalai: kata laluan, PIN, token, IDmykusess, ID kad) tidak dihantar kepadanya |
| Admin MyKUSESS (`WG_ADMIN_EMEL` dalam `Warga.gs`) | Melihat semua lajur; **menambah, mengubah dan memadam** rekod guru dan murid; **mengemas kini gambar** (kamera atau galeri → folder gambar Drive); Tetapan |

Lajur pautan imej kod QR (`QRcodeImgLink`, `QRmykusess`) tidak dipaparkan kepada sesiapa; kod QR dijana dalam pelayar
daripada `IDmykusess`. Rekod yang dipadam disalin ke tab `Wargaku Dipadam`. Tab `APDM` dibaca sahaja. Tiada data disimpan
dalam peranti, kecuali fail yang guru eksport sendiri: butang **Eksport** dalam senarai kelas menyimpan nama, tahap/tingkatan, kelas,
jantina, rumah sukan dan emel murid kelas itu sebagai CSV, Excel atau PDF (lajur **Admin sahaja** tidak dieksport kepada guru), dan butang
**Eksport** di atas senarai guru menyimpan guru yang sedang disenaraikan dengan lajur yang ditanda (lalai: nama, jawatan, emel, telefon;
dijana dalam pelayar daripada senarai yang sudah dihantar kepada pengguna itu, jadi lajur **Admin sahaja** tidak sampai kepada guru).
`UsersGuru` juga senarai log masuk modul lain, jadi perubahan padanya mengubah akses guru.

Lajur, padanan gambar dan APDM, serta cara pasang: `apps-script/warga/README.md`.
Versi Wargaku: `WARGA_CFG.versi` (`public/warga/config.js`) dan `VERSI` (`Warga.gs`).

## Takwimku (takwim sekolah untuk semua)
- **Antara muka**: `public/takwimku/` → https://mykusess.web.app/takwimku/ (jubin **Takwimku**), tema hijau teal `#0F766E`.
- **Akses**: guru, murid dan ibu bapa melihat tanpa log masuk. Pentadbir (emel yang ditetapkan admin) log masuk dengan
  Google untuk menambah, mengubah dan memadam aktiviti.
- **Data**: Google Sheet Takwimku, tab `Takwim` (dicipta oleh skrip), melalui API `apps-script/takwimku/Takwimku.gs`.

| Tab | Kegunaan |
|---|---|
| Kalendar | Bulan (lalai): nombor pada kotak hari = bilangan aktiviti; tekan hari → popup aktiviti. Minggu: tujuh hari dengan aktivitinya. Lima kalendar boleh ditapis: Umum, Pentadbiran, Akademik, HEM, Kokurikulum |
| Senarai | Aktiviti akan datang, bulan ini atau tahun ini, dengan carian |
| Panduan | Cara guna untuk semua, pentadbir dan admin |
| Tetapan | Admin sahaja: emel pentadbir, paparan lalai, cuti automatik, segerak cuti |

Kalendar **Umum** diisi secara automatik setiap minggu: cuti umum (seluruh negara + Selangor) daripada kalendar cuti
Malaysia Google, dan cuti persekolahan Kumpulan B daripada Kalendar Akademik KPM (jadual `TK_KPM` dalam skrip; tambah
tahun baharu apabila diumumkan). Setiap aktiviti boleh dikongsi (WhatsApp) atau disimpan ke kalendar
sendiri: terus ke Google Calendar (pautan siap diisi) atau sebagai fail .ics.
Salinan takwim disimpan dalam peranti supaya ia dibuka serta-merta dan boleh dilihat tanpa internet.

Lajur, peranan, segerak cuti dan cara pasang: `apps-script/takwimku/README.md`.
Versi Takwimku: `TAKWIMKU_CFG.versi` (`public/takwimku/config.js`) dan `VERSI` (`Takwimku.gs`).

## ID DELIMa (lupa kata laluan ID DELIMa)
- **Antara muka**: `public/delima/` → https://mykusess.web.app/delima/ (jubin **ID DELIMa**), tema merah delima `#BE185D`.
- **Akses**: borang terbuka tanpa log masuk (pemohon lupa kata laluan akaun Google sekolahnya). Admin MyKUSESS log masuk dengan
  Google untuk melihat permohonan.
- **Aliran**: murid / ibu bapa mengisi nama penuh, ID DELIMa dan No. KP; guru mengisi ID DELIMa dan nombor telefon. Jika sepadan
  dengan tab `Users` / `UsersGuru`, kata laluan sementara (perkataan Melayu + nombor, 8–12 aksara) dipaparkan dan permohonan
  direkodkan dalam tab `Reset DELIMa`. Admin menetapkan kata laluan itu secara manual dalam konsol DELIMa dan menekan
  **Tandakan selesai**. Admin melihat bilangan permohonan yang menunggu sebagai lencana pada jubin portal.
- **Data**: Google Sheet rekod sekolah (sama dengan Wargaku), melalui API `apps-script/delima/Delima.gs`.

Padanan, had percubaan, keselamatan dan cara pasang: `apps-script/delima/README.md`.
Versi ID DELIMa: `DELIMA_CFG.versi` (`public/delima/config.js`) dan `VERSI` (`Delima.gs`).

## Jadualku (jadual waktu guru, kelas dan bilik)
- **Antara muka**: `public/jadualku/` → https://mykusess.web.app/jadualku/ (jubin **Jadualku**), tema hijau zamrud `#166534`.
- **Akses**: log masuk Google wajib. **Guru** (emel dalam tab `UsersGuru`) melihat jadual guru, kelas, bilik dan induk. **Murid**
  (ID DELIMa dalam tab `Users`) melihat jadual **kelas** sahaja: semua kelas, atau kelas sendiri sahaja (tetapan admin). Akaun lain
  tidak menerima sebarang jadual. Semua ini dikuatkuasakan oleh API, termasuk kandungan PDF.
- **Data**: fail PDF dalam **satu folder Google Drive** (dibaca sahaja; admin menampal pautan folder dalam tab Admin). Jenis jadual
  dikenali daripada nama fail: `2026 V4.16 4 NILAM DLP.pdf` = kelas, `2026 V4.16 <NAMA GURU>.pdf` = guru (nama yang sama dengan
  `UsersGuru` menjadi "Jadual saya"), nama dengan MAKMAL / BILIK / DEWAN … = bilik, nama dengan INDUK = jadual induk. Awalan
  `<tahun> V<versi>` ialah versi: versi terkini dipaparkan, dan versi lama boleh dipilih untuk rujukan (tetapan admin).
- **Tahun baharu**: jadual tahun baharu (cth `2027 V1.00`) dipaparkan kepada guru sebaik sahaja dimuat naik, tetapi murid kekal pada
  jadual tahun yang dibuka sehingga admin menukar **Admin → Tahun jadual untuk murid**, selepas tab `Users` dikemas kini.
- **Tab**: guru: Saya (jadual sendiri, carian merentas semua, pintasan yang disemat) · Guru · Kelas · Bilik · Induk · Panduan;
  murid: Kelas · Panduan; admin: + Admin (folder, versi, capaian murid, tarikh berkuat kuasa, jadual yang disorok, padanan nama fail).
- **Pemapar**: halaman PDF dilukis dengan PDF.js (`public/kelasku/pustaka/`): zum, **Putar** (helaian melintang memenuhi skrin
  telefon), jadual sebelum / selepas, muat turun, kongsi, tab baharu.
- **Dalam peranti**: hanya senarai jadual yang disemat (`localStorage`, nama jadual sahaja). PDF kekal dalam ingatan halaman.

Pengelasan nama fail, peraturan akses, tetapan dan cara pasang: `apps-script/jadualku/README.md`.
Versi Jadualku: `JADUALKU_CFG.versi` (`public/jadualku/config.js`) dan `VERSI` (`Jadualku.gs`).

## PdPcku (kehadiran murid setiap waktu PdPc)
- **Antara muka**: `public/pdpcku/` → https://mykusess.web.app/pdpcku/ (jubin **PdPcku**), tema ungu nila `#5B21B6`.
- **Akses**: semua guru dalam tab `UsersGuru` (ID DELIMa atau @kusess.edu.my) merekod dan melihat laporan. Murid dan akaun lain tiada akses.
- **Data**: API `apps-script/pdpcku/Pdpcku.gs`. Senarai murid daripada tab `APDM`; rekod dalam satu Google Sheet yang dicipta oleh skrip dalam
  Drive akaun deploy (satu tab bagi setiap bulan). No. KP murid tidak dipaparkan dan tidak disimpan dalam rekod.

| Tab | Kegunaan |
|---|---|
| Semak | Pilih kelas (atau kumpulan gabungan), waktu dan mata pelajaran; tandakan murid yang Tiada, Bersebab atau Lewat (tempoh lewat setiap 5 minit; dikira hadir); tanda guru ganti (relief) dan catatan pilihan; pintasan kepada kelas yang pernah direkod; **Sesi saya** (30 hari lepas: sunting / padam; admin: sesi semua guru) |
| Laporan | Harian (satu kelas: murid × waktu, perlu perhatian, murid lewat) dan Mingguan (seluruh sekolah / tingkatan / kelas: murid paling kerap tidak masuk kelas, murid lewat masuk kelas, ikut kelas dan mata pelajaran); PDF |
| Kumpulan | Kumpulan gabungan (cth. bahasa asing): murid dipilih daripada beberapa kelas |
| Panduan | Cara guna |
| Admin (admin MyKUSESS) | Waktu sehari: jadual 2026, dan jadual mulai 4 Januari 2027 bagi Isnin, Selasa hingga Khamis dan Jumaat (waktu 0 = PK; rehat dan makan ditetapkan berasingan bagi Tingkatan 1–3 dan 4–5), mata pelajaran, senarai sebab, pautan Google Sheet rekod |

"Tidak masuk kelas" = murid berstatus Tiada pada hari dia direkod hadir sekurang-kurangnya sekali. PdPcku tidak menggantikan kehadiran harian
ke sekolah (Guruku). Butiran: `apps-script/pdpcku/README.md`. Versi: `PDPCKU_CFG.versi` (`public/pdpcku/config.js`) dan `VERSI` (`Pdpcku.gs`).

## Koku (pengurusan kokurikulum)
- **Antara muka**: `public/koku/` → https://mykusess.web.app/koku/ (jubin **Koku**), tema biru kobalt `#1E40AF`. Halaman utama = jubin bagi setiap modul.
- **Akses**: guru dalam `UsersGuru` melihat semua dan boleh menambah diri sendiri atau guru lain sebagai guru penasihat; guru penasihat mengubah unitnya; murid (tab `Users`) melihat rekod sendiri sahaja.
- **Data**: satu Google Sheet dan satu folder Google Drive yang dicipta oleh `apps-script/koku/Koku.gs`. OPR ialah PDF A4 yang dijana dalam pelayar
  (jsPDF) dan disimpan dalam Drive apabila dihantar dan apabila disahkan.
- **Pengurusan Kokurikulum** (v1.14.0): dokumen peringkat sekolah (fail atau pautan) mengikut kategori, dokumen terhad, dan semakan dokumen teras.
- **Sukan Untuk Semua** (v1.14.0): program sukan sekolah (Dasar 1Murid 1Sukan), penyertaan mengikut kelas, murid yang belum menyertai, laporan PDF. Tiada kesan pada markah rumah, slip atau PAJSK.
- Butiran akses, kiraan dan penyediaan: `apps-script/koku/README.md`. Versi: `KOKU_CFG.versi` (`public/koku/config.js`) dan `VERSI` (`Koku.gs`).

## Punchku (kehadiran guru dan staf)
- **Antara muka**: `public/punchku/` → https://mykusess.web.app/punchku/ (jubin **Punchku**), tema hijau zaitun `#4D7C0F`.
- **Akses**: semua orang dalam tab `UsersGuru` (ID DELIMa atau @kusess.edu.my). Admin menetapkan siapa staf dan siapa pentadbir. Setiap orang
  melihat rekod sendiri; laporan semua orang untuk pentadbir dan admin sahaja.
- **Pagar geografi**: pelayar membaca lokasi GPS apabila butang ditekan; pelayan (`apps-script/punchku/Punchku.gs`) mengira jarak dari titik
  sekolah dan menolak rekod di luar jejari. Koordinat tidak disimpan (hanya jarak dan ketepatan GPS). Lokasi boleh dipalsukan oleh aplikasi
  "fake GPS": Punchku ialah rekod dalaman, bukan bukti kalis penipuan.
- **Data**: rekod dalam satu Google Sheet yang dicipta oleh skrip (satu tab bagi setiap bulan). Hari cuti daripada Takwimku; sebab tidak
  hadir daripada e-Relief.

| Tab | Kegunaan |
|---|---|
| Rekod | Jam, status lokasi (dalam / luar kawasan, ketepatan GPS), butang Rekod MASUK dan Rekod KELUAR, **Keluar sebentar (time slip)** dan Rekod MASUK SEMULA, rekod hari ini |
| Rekod Saya | Rekod bulanan sendiri: masuk, keluar, lewat, keluar awal, tiada rekod keluar, time slip, makluman e-Relief; PDF |
| Laporan (pentadbir, admin) | Harian (sudah masuk, lewat, tiada rekod masuk, belum masuk dengan sebab e-Relief, time slip dan siapa yang sedang keluar sebentar) dan Bulanan (ringkasan setiap orang), guru dan staf berasingan; PDF |
| Panduan | Cara guna dan penyelesaian masalah lokasi |
| Admin (admin MyKUSESS) | Titik sekolah dan jejari pada peta OpenStreetMap (pin boleh diseret, bulatan jejari, carian tempat), had ketepatan GPS, waktu bekerja guru dan staf, hari bekerja, tarikh mula, had amaran tiada rekod masuk, staf dan pentadbir, rekod manual, pautan Google Sheet rekod |

Waktu lalai: guru 7:30 pagi – 2:30 petang (Jumaat balik 12:00 tengah hari), staf 8:00 pagi – 5:00 petang; waktu balik hari Jumaat
ditetapkan admin secara berasingan. **Time slip** (v1.3.0): keluar sebentar dengan sebab, kemudian masuk semula; rekod sahaja (tiada
kelulusan), tidak mengubah kiraan lewat atau hadir. Butiran: `apps-script/punchku/README.md`. Versi: `PUNCHKU_CFG.versi`
(`public/punchku/config.js`) dan `VERSI` (`Punchku.gs`).

## Kelasku (buku rekod guru kelas)
- **Antara muka**: `public/kelasku/` → https://mykusess.web.app/kelasku/ (jubin **Kelasku**), tema biru laut `#12386B`.
- **Akses**: guru dalam tab `UsersGuru` sahaja (ID DELIMa atau @kusess.edu.my). Akaun lain mendapat amaran.
- **Data**: skrip pusat `apps-script/kelasku/Kelasku.gs`. Setiap guru mendapat satu Google Sheet dan satu folder Drive
  sendiri di dalam `Kelasku MyKUSESS/<nama guru>` (Drive akaun deploy), dikongsi kepada emel guru itu sahaja. Senarai murid
  disegerak daripada tab `APDM`.

| Tab | Kegunaan |
|---|---|
| Yuran | Ringkasan kutipan dan tertunggak; **jumlah dibayar mengikut jenis yuran** (v3.14.0; yuran ikut kadar harian dipecahkan mengikut kadar: RM 3 × n murid, RM 1 × n murid); **Murid ditaja** (v3.16.0): isytihar murid yang ditaja secara pukal, kemudian rekod satu slip bayaran pukal penaja untuk ramai murid; senarai murid dengan status; rekod bayaran (satu resit → beberapa yuran, lampiran resit dibaca automatik), resit dan penyata PDF, peringatan baki (seorang atau pukal) dan pengesahan bayaran melalui WhatsApp |
| Surat | Surat / MC ketidakhadiran mengikut bulan, dengan lampiran gambar atau PDF. Dua cara merekod (v3.20.0): butiran murid di tab Yuran → **Surat / MC** → Tambah, atau tab Surat → **Tambah surat / MC** → pilih murid. OCR mengisi tarikh, jenis dan catatan (sebab, klinik, atau perkara / tempat / penganjur surat rasmi) |
| Murid | Senarai dan butiran murid (penjaga, pendapatan, penaja, kadar manual); segerak dari APDM. |
| MOEIS | **Hantar MOEIS** (v3.19.0, dipindahkan daripada Guruku): laporan kehadiran bulanan setiap kelas (PDF) dihantar ke folder Google Drive sekolah; status semua kelas mengikut bulan. Semua guru boleh menghantar, termasuk guru tanpa rekod Kelasku (butang pada skrin Sediakan Kelasku) |
| Panduan | Cara guna |
| Tetapan | Kelas saya, rakan guru, jenis yuran, kadar dan arahan bayaran, ambilan, tahun baharu, Sampah, pautan Sheet dan folder |
| Admin (admin MyKUSESS; guru yang dibenarkan admin melihat Laporan sahaja) | **Laporan** seluruh sekolah: yuran ikut kelas, ikut jenis yuran, kutipan dan tertunggak (RM; yuran ikut kadar harian dipecahkan mengikut kadar sejak v3.14.0), penggunaan Kelasku oleh guru; setiap satu boleh dicetak. Ringkasan sahaja: tiada nama murid, No. KP, resit atau surat. **Tetapan**: tahun persekolahan yang dibuka (kunci Mula tahun baharu), akses laporan, kadar dan jenis yuran permulaan untuk guru baharu, senarai ruang guru |

Satu kelas hanya boleh direkod oleh seorang guru (v3.12.0): kelas yang sudah diambil ditanda dalam senarai kelas dan ditolak oleh
pelayan; penolong guru kelas ditambah sebagai Rakan guru. Laporan admin memberi amaran jika satu kelas direkod oleh lebih
daripada seorang guru. Admin boleh melepaskan kelas daripada rekod seorang guru (v3.13.0: Admin → Tetapan → Ruang guru →
Lepaskan); rekod guru itu tidak dipadam.

**Kunci guru kelas (v3.18.0)**: senarai guru kelas dibaca daripada tab `MENTOR` (Sheet berasingan, `KL_MENTOR_ID`; lajur NAMA KELAS dan
NAMA PENUH) dan dipadankan dengan `UsersGuru` melalui nama sahaja. Apabila admin menghidupkan kunci (Admin → Tetapan → Guru kelas), hanya
guru kelas itu boleh mendaftar kelasnya; guru lain hanya melihat senarai kelas yang sudah ada guru kelas dan bilangan murid yang telah
membayar. Sheet itu mesti dikongsi (Viewer) kepada akaun yang men-deploy skrip Kelasku.

**Hantar MOEIS (v3.19.0)**: fail disimpan sebagai `{folder MOEIS} / TINGKATAN n / {n}{KELAS}… / T{n} {KELAS} - {BULAN} {TAHUN}.pdf`, sama
seperti tab Hantar MOEIS dalam Guruku, dan status dibaca terus daripada folder Drive itu (tiada Sheet). Laporan yang dimuat naik terus
ke folder kelas dengan nama bebas (`NOVEMBER.pdf`, `BULAN 11.pdf`, `11 NOV 2026 …`) atau dihantar melalui Guruku turut dikira: bulan
dikenal pasti daripada nama fail (v3.19.1). Folder lalai `KL_MOEIS_FOLDER`; admin boleh menukarnya (Admin → Tetapan → Folder MOEIS). Akaun yang
men-deploy skrip Kelasku mesti menjadi Editor folder itu. Semakan tanpa log masuk: `GET {apiUrl}?semak=moeis` memulangkan
`{baca, tulis, tingkatan, kelas}` (bilangan folder sahaja).

Import rekod Kelasku lama (Apps Script) dibuang daripada antara muka dalam v3.9.1 (rekod yang sudah diimport kekal dalam Sheet
guru). Struktur ruang, kiraan yuran, keselamatan dan cara pasang: `apps-script/kelasku/README.md`.
Versi Kelasku: `KELASKU_CFG.versi` (`public/kelasku/config.js`) dan `VERSI` (`Kelasku.gs`).

## Outing / PB (e-Outing) dan Wardenku (asrama)
`public/wardenku/` ialah **salinan** laman Wardenku (repo `g-03355699-tech/Firebase-e-Outing-KUSESS`, cabang `mykusess`; projek Firebase
`e-outing-kusess`). Jangan sunting di sini: ubah dalam repo itu, kemudian `node tools/salin-modul.js wardenku`.

- Jubin **Outing / PB** (id `eouting`, `wardenku/?buka=permohonan`; kepala laman "Outing dan Pulang Bermalam") membuka terus portal Murid /
  Ibu Bapa: Permohonan, Makluman, Rekod, Jadual Outing/PB, Peraturan.
- Tab **Jadual Outing/PB**: kad jadual semasa dan seterusnya, senarai mengikut bulan, jadual lepas dilipat, tapisan Outing / Pulang Bermalam.
- Tab **Rekod** (rekod outing dan pulang bermalam daripada tab Kehadiran Sheet e-Outing): guru melihat senarai tarikh (tekan untuk membuka
  rekod tarikh itu), carian nama murid dengan cadangan dan carian tarikh; murid (ID DELIMa dalam tab Users) melihat rekod sendiri.
  API: `apps-script/eouting/Eouting.gs` (skrip MyKUSESS, bukan skrip Wardenku).
- Jubin **Wardenku** (warden, guru, pentadbir) membuka `wardenku/` dalam tab yang sama (sejak v1.53.0; jubin lama ditukar dengan butang
  **Buka Wardenku dalam MyKUSESS** dalam Admin → Jubin). `https://wardenkusess.web.app` kekal hidup untuk kiosk dan pondok jaga.
- Data, peraturan Firestore, Apps Script dan program kiosk `outingkusess.exe` tidak berubah; kedua-dua alamat memakai pangkalan data yang sama.

## Permohonan Ganti Kad
Backend Apps Script dalam folder `apps-script/` — lihat `apps-script/README.md` untuk cara pasang.

## Penyediaan Firebase (sekali sahaja)
1. Firebase Console → projek **mykusess** → **Build → Firestore Database** → Create database (`asia-southeast1`, production mode).
2. **Build → Authentication** → Get started → aktifkan **Google**.
3. ⚙️ **Project settings → Your apps → Web (</>)** → daftar app → salin `firebaseConfig` ke `public/firebase-config.js`.
4. `firebase deploy` (hosting + peraturan Firestore).
5. Buka tab **Admin** → log masuk → **Salin ke Firestore** (jubin dari config.js disalin, kemudian boleh diedit).

## Tambah admin
Tambah emel dalam `firestore.rules` **dan** `PORTAL.adminEmails` dalam `public/config.js`, kemudian `firebase deploy`.

## Kemaskini versi
1. Naikkan `versi` & `tarikhVersi` dalam `public/config.js`
2. Tukar `VERSI` dalam `public/sw.js` kepada nombor yang sama
3. Jika app (SiDIA / PBDku / e-Relief / e-Booking / Wargaku / Takwimku / ID DELIMa / Jadualku / Kelasku / PdPcku / Punchku / Koku) berubah: naikkan versinya dalam `public/<app>/config.js` dan fail `.gs`
4. Jika ringkasan / penerangan jubin lalai diubah: naikkan `versiPenerangan` jubin itu dalam `public/config.js`;
   Admin → Jubin akan menawarkan **Kemas kini semua penerangan** dan cip bagi setiap jubin (jubin sebenar disimpan dalam Firestore).
   Jubin yang dicipta oleh admin: teksnya dalam `PENERANGAN_LAIN` (`public/config.js`), mengikut id jubin
5. Catat dalam `CHANGELOG.md`

## Ujian
```
cd tests
npm install            # sekali sahaja
npm run api            # API SiDIA, PBDku, e-Relief, e-Booking, Wargaku, Takwimku, ID DELIMa, Jadualku, Kelasku, PdPcku, Punchku, Koku, Statistik (Google tiruan, tanpa internet)
npm run ui             # pelayar hujung-ke-hujung (Edge / Chrome), termasuk portal (tests/portal/); tangkapan skrin ke tests/out/
```

## Deploy
```
firebase deploy --only hosting --project mykusess      # antara muka (public/)
cd apps-script/erelief                                 # atau sidia / pbdku / ebooking / warga / takwimku / delima / jadualku / kelasku / statistik — hanya jika fail .gs berubah
clasp push -f
clasp deploy -i <ID deployment sedia ada> -d "<nama> API vX.Y.Z"
```
ID deployment setiap API ada dalam `apps-script/<app>/README.md`. Gunakan `-i` supaya URL `/exec` tidak berubah.
