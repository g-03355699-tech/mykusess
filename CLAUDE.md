# CLAUDE.md

Panduan untuk pembantu AI yang bekerja dalam repo ini. Baca fail ini dahulu, kemudian `README.md` dan
`apps-script/<app>/README.md` bagi app yang disentuh.

## Projek
**MyKUSESS** ialah portal aplikasi SM Sains Kuala Selangor (https://mykusess.web.app, projek Firebase `mykusess`,
repo `g-03355699-tech/mykusess`, cabang `main`). Portal memaparkan jubin; app berikut dihoskan di dalamnya (dan ID DELIMa), serta salinan
antara muka Guruku (`public/guruku/`, daripada repo lain: lihat "Guruku dalam MyKUSESS"):

| App | Antara muka | API (Apps Script) | Data |
|---|---|---|---|
| SiDIA (disiplin murid) | `public/sidia/` | `apps-script/sidia/Sidia.gs` | Google Sheet SiDIA |
| PBDku (laporan PBD) | `public/pbdku/` | `apps-script/pbdku/Pbdku.gs` | Sheet PBDku + folder Drive PDF |
| e-Relief (ketidakhadiran guru) | `public/erelief/` | `apps-script/erelief/Erelief.gs` | tab `e-Relief` + 2 folder Drive lampiran; tab `Penggantian` dan folder Drive PDF penggantian (dibaca sahaja) |
| e-Booking (tempahan bilik khas) | `public/ebooking/` | `apps-script/ebooking/Ebooking.gs` | tab `DataBooking` (sheet guru; dikongsi dengan AppSheet) |
| Wargaku (direktori guru & murid, guru sahaja) | `public/warga/` | `apps-script/warga/Warga.gs` | tab `UsersGuru`, `Users`, `APDM` (sheet guru) + folder gambar Drive |
| Takwimku (takwim sekolah, untuk semua) | `public/takwimku/` | `apps-script/takwimku/Takwimku.gs` | Sheet Takwimku, tab `Takwim` + kalendar cuti Google (ICS) |
| Kelasku (buku rekod guru kelas) | `public/kelasku/` | `apps-script/kelasku/Kelasku.gs` | satu Sheet + folder Drive bagi setiap guru (dicipta skrip); murid dari tab `APDM`; guru kelas dari tab `MENTOR` (Sheet berasingan, dibaca sahaja) |
| PdPcku (kehadiran murid setiap waktu PdPc) | `public/pdpcku/` | `apps-script/pdpcku/Pdpcku.gs` | satu Sheet rekod (dicipta skrip, `PC_SS`); murid dari tab `APDM`, guru dari `UsersGuru` |
| Punchku (kehadiran guru dan staf, pagar geografi) | `public/punchku/` | `apps-script/punchku/Punchku.gs` | satu Sheet rekod (dicipta skrip, `PK_SS`); ahli dari `UsersGuru`; cuti dari API Takwimku, sebab tidak hadir dari API e-Relief |
| Jadualku (jadual waktu guru, kelas, bilik; guru dan murid) | `public/jadualku/` | `apps-script/jadualku/Jadualku.gs` | satu folder Drive PDF jadual (dibaca sahaja); tab `UsersGuru` dan `Users` (dibaca sahaja) |
| Koku (kokurikulum; guru, dan murid untuk rekod sendiri) | `public/koku/` | `apps-script/koku/Koku.gs` | satu Sheet rekod + satu folder Drive (dicipta skrip, `KO_SS`, `KO_FOLDER`); guru `UsersGuru`, murid `APDM`, rumah sukan `Users` |

## Sambung kerja di PC lain
1. **Klon**: `git clone https://github.com/g-03355699-tech/mykusess` (cabang `main`). Semua kerja sudah di-push; tiada apa yang
   hanya ada di PC lama kecuali folder `tests/out/` (tidak dijejak git, tidak diperlukan): tangkapan skrin dan fail yang dijana ujian,
   `tests/out/diagnosis/` (skrip sekali guna, cth `kira-panggilan.js` yang mengira panggilan perkhidmatan Google dalam `muatAwal`
   e-Relief) dan `tests/out/clasp-semak/` (salinan `clasp pull` untuk dibandingkan sebelum push).
2. **Ujian**: `cd tests && npm install` (diuji dengan Node 24). Amaran npm bahawa skrip pasang `canvas` disekat boleh diabaikan:
   semua ujian lulus tanpanya. `npm test` mengambil ±5 minit; kali terakhir (2 Dis 2026, v1.37.0) 510 ujian API dan 326 ujian pelayar
   (v1.37.1 menambah 4 ujian API dan 1 ujian pelayar Jadualku; hanya ujian Jadualku dan portal dijalankan semula),
   semua lulus. `npm test` berhenti pada fail ujian pertama yang gagal; jalankan fail itu sendiri dengan `RALAT_PENUH=1` untuk mesej penuh.
3. **Firebase**: `npm i -g firebase-tools`, kemudian `firebase login` dengan akaun admin projek `mykusess`
   (`ibrahim.kadri@kusess.edu.my`). Semak: `firebase login:list`.
4. **clasp** (hanya jika fail `.gs` berubah): `npm i -g @google/clasp`, kemudian `clasp login` dengan akaun yang boleh membuka projek
   Apps Script (`g-03355699@moe-dl.edu.my`); Apps Script API mesti dihidupkan di script.google.com/home/usersettings.
   Dengan clasp 3.x, `clasp deploy -i <ID> -d "..."` dan `clasp list-deployments` berfungsi seperti dalam README app.
   **Sebelum `clasp push -f`**: salin `.clasp.json` ke folder sementara, `clasp pull` di situ dan bandingkan dengan `git show HEAD:<fail .gs>`,
   supaya suntingan yang dibuat terus dalam editor tidak ditimpa; bandingkan juga `oauthScopes` (skop baharu = pengguna perlu Run).
5. **Git**: projek ini sentiasa memakai akaun GitHub `g-03355699-tech` (arahan pengguna 2 Dis 2026), tanpa meminta pengguna memilih
   akaun. Tetapan itu disimpan dalam `.git/config` setiap repo (tidak ikut ke PC lain), jadi pada PC baharu jalankan sekali dalam
   folder projek dan dalam `_migrasi/HadirKUSESS`:
   `git config --local credential.https://github.com.username g-03355699-tech`,
   `git config --local user.name g-03355699-tech` dan `git config --local user.email g-03355699@moe-dl.edu.my`.
   Tanpa tetapan pertama, `git push` membuka tetingkap Git Credential Manager "Select an account" jika PC itu menyimpan lebih daripada
   satu akaun GitHub, dan push menunggu sehingga pengguna memilih. Akaun itu mesti sudah log masuk sekali dalam Git Credential Manager.
6. **Guruku** (hanya jika perlu menyalin semula antara mukanya): `git clone https://github.com/g-03355699-tech/HadirKUSESS _migrasi/HadirKUSESS`
   (cabang `master`; folder `_migrasi/` diabaikan git), kemudian `node tools/salin-guruku.js`. Klon pada PC ini (`D:\Project\mykusess`)
   masih pada `261c49e` (V1.48) sedangkan `origin/master` ialah `c057b12` (V1.49, yang hidup): `git pull` dahulu sebelum menyalin semula.
   **Wardenku**: `git clone https://github.com/g-03355699-tech/Firebase-e-Outing-KUSESS _migrasi/Wardenku`, `git switch mykusess`, kemudian
   `node tools/salin-modul.js wardenku` (`tools/salin-guruku.js` kini pintasan kepada `tools/salin-modul.js guruku`).
7. **Kebenaran pengguna** (arahan 2 Dis 2026): apa yang pengguna minta terus di-deploy, di-commit dan di-push **tanpa bertanya**,
   kecuali pengguna meminta pratonton dahulu. Tetap laporkan keadaan (sudah di-deploy? di-commit? di-push?) dengan jelas selepas
   setiap kerja. Perkara lain yang memerlukan keputusan pengguna (cth data sulit, lajur AppSheet, memadam data) masih ditanya.

## Status semasa (kemas kini 30 Dis 2026)
**Versi hidup**: portal 1.110.0 (1.110.0: Koku 1.14.0, jubin **Pengurusan Kokurikulum** dan **Sukan Untuk Semua** (permintaan pengguna; fungsinya cadangan saya); 1.109.0: Guruku V1.66 (repo HadirKUSESS `d8a96b3`), nama Ketua Guru Bertugas dan nota kaki baharu dalam PDF jadual (permintaan pengguna); 1.108.0: Guruku V1.65 (repo HadirKUSESS `48fad8a`), tab Laporan digabungkan ke tab Kehadiran dengan laporan harian / mingguan dan butang Cetak (permintaan pengguna; ujian `tests/guruku/uji-laporan.js`); 1.107.0: Guruku V1.64 (repo HadirKUSESS `880f6a5`), PDF jadual guru bertugas dengan kumpulan, tarikh, pentadbir dan catatan vi (asrama); Ucapan Perhimpunan Rasmi dibuang daripada tugasan mingguan mulai 2027 (permintaan pengguna; ujian `tests/guruku/uji-jadual.js`); 1.106.0: Guruku V1.63 (repo HadirKUSESS `dd655fd`), tab **Ucapan Pagi** (permintaan pengguna; koleksi `ucapanPagi`, peraturan Firestore projek `hadirkusess` dikeluarkan bersama; ujian `tests/guruku/uji-ucapan.js` dan `uji-peraturan.js`, yang kedua dalam emulator; `firebase mcp` dari dalam folder ini sentiasa memakai projek `mykusess`); 1.105.0: Guruku V1.62 (repo HadirKUSESS `8bfb871`), butang **Tukar ketua** dalam Ketua → Kumpulan (Admin sahaja; permintaan pengguna; ujian `tests/guruku/uji-ketua.js`) dan baris T5 2026 (tamat) sehingga 1/2/2027 (tarikh pengguna); 1.104.0: Guruku V1.61 (repo HadirKUSESS `7231f45`), kelas "T2026 …" (Tingkatan 5 yang tamat; APDM memberi tahun sebagai tingkatan) diasingkan oleh `js/kelas.js` dan dipaparkan sebagai "T5 2026 (tamat)" (laporan pengguna); dokumen kelas tidak dinamakan semula, ujian `tests/guruku/uji-kelas.js`; 1.103.0: Guruku V1.60 (repo HadirKUSESS `2678592`), berbilang tahun, Sediakan tahun baharu dan giliran kumpulan (permintaan pengguna), lihat CLAUDE.md Guruku; 1.102.0: Wardenku v3.20.0, tambah banyak jadual Outing / PB sekali gus (`jadualPukalHurai`, `#schPukal` dalam `scheduleSectionHtml`; satu `db.batch`, struktur `schedules` tidak berubah); 1.101.0: Wargaku 1.7.0 (deployment @13), gred di bawah nama guru (permintaan pengguna), lihat "Gred" di bawah Wargaku; 1.100.0: Koku 1.13.0 (deployment @16), mana-mana guru boleh menambah diri sendiri atau guru lain sebagai guru penasihat (permintaan pengguna), lihat "Tambah guru penasihat" di bawah Koku; 1.99.0: Koku 1.12.0 (deployment @15), jubin **Belum Berunit** (permintaan pengguna: mengenal pasti murid tanpa kelab, unit beruniform atau sukan), lihat "Murid belum berunit" di bawah Koku; 1.98.0: Koku 1.11.0 (deployment @14), butiran penuh PAJSK dan laporan PDF (permintaan pengguna); 1.97.0: Koku 1.10.0 (deployment @13), pangkat badan beruniform (`KO_PANGKAT`) dan markah pingat (`denganPingat_`); 1.96.0: Koku 1.9.0 (deployment @12), PAJSK KPM 110 markah dan penilaian guru, lihat "PAJSK KPM" di bawah Koku; 1.95.0: Koku 1.8.0 (deployment @11), jadual markah rasmi sekolah daripada tangkapan skrin sistem lama (pengguna, 30 Dis 2026), lihat "Jadual markah" di bawah Koku; 1.94.0: Koku 1.7.0 (deployment @10), jubin **Pemantauan** (permintaan pengguna: penyelaras dan PK menyemak status pengisian setiap unit), lihat "Pemantauan" di bawah Koku; 1.93.2: warna rumah sukan dalam Koku ditetapkan pengguna: Perdana kuning, Satria hijau, Waja merah, Wira biru (`WARNA_RUMAH`, `public/koku/index.html`; antara muka sahaja, Koku kekal 1.6.0); 1.93.1: Padang Hoki menggantikan padang bola dalam pelan 3D (pembetulan pengguna; ilustrasi asal masih memaparkan padang bola di tempat lama); Wargaku 1.6.1 (deployment @12): emel DELIMa kedua dipaparkan dalam senarai guru (`subGuru`). Lima akaun jawatan KPM (`sekolah-1929-cm3…cm6`, `pgb`) masuk ke lajur `Emel DELIMa 2` tab UsersGuru melalui skrip sekali guna `tambahEmelKedua` (fail `EmelKedua` dalam projek Apps Script Wargaku, sumber `tests/out/emel-kedua/`, tidak dalam git): sudah dijalankan pengguna dan fail itu sudah dibuang daripada projek (30 Dis 2026); 1.93.0: pelan sekolah 3D dan ilustrasi dalam Hubungi Kami (permintaan pengguna), lihat "Pelan sekolah"; 1.92.3: e-Booking 1.2.2, BAHASA CINA ditambah (`denganSubjekTambah_`; dihormati jika admin menyimpan senarai sendiri); 1.92.2: e-Booking 1.2.1, subjek bahasa asing dipaparkan dengan nama Melayu (`namaSubjek`; laporan pengguna); 1.92.1: PdPcku 1.5.1, waktu terakhir mengikut tingkatan (`akhir`; Jumaat T2 dan T3 waktu 8) dan Isnin tanpa waktu 16 (pengesahan pengguna); 1.92.0: jadual waktu 2027 V1.72 mulai 4 Januari 2027 (permintaan pengguna): PdPcku 1.5.0, e-Relief 1.12.0, e-Booking 1.2.0, fail kongsi `public/waktu.js`; lihat "Jadual waktu sekolah"; 1.91.0: PdPcku 1.4.0 dan Kelasku 3.20.1, kesan APDM dinaikkan ke 2027 sebelum tahun 2026 selesai (permintaan pengguna): PdPcku `muridPada_(tarikh, sesi)` = kelas murid pada tarikh itu (daripada sesi satu kelas; **laporan dan sesi mesti memakainya, bukan `apdm_()`**); Kelasku `segerak_` menolak jika kebanyakan murid ruang itu sudah naik tingkatan dalam APDM; 1.90.1: PdPcku 1.3.4, kelas tanpa nombor tingkatan (Tingkatan 5 yang tamat) dan TPS tidak ditawarkan selepas APDM dinaikkan ke 2027 (`kelasAktif_`; laporan pengguna); 1.90.0: Koku 1.6.0, salin guru penasihat dan tempoh kemas kini tahun lepas (permintaan pengguna), deployment @9; 1.89.0: Koku 1.5.0, jubin Slip Koku (permintaan pengguna), deployment @8; 1.88.0: Koku 1.4.0, muat turun senarai ahli PDF / Excel / CSV (permintaan pengguna; `eksportAhli`, `xlsxJadual` disalin daripada Wargaku), deployment @7; 1.87.0: Koku 1.3.0, tab Guru penasihat, Laporan tahunan, Visi misi & logo, Perlembagaan (permintaan pengguna), deployment @6; 1.86.0: Koku 1.2.0, medan Isu dalam OPR pertandingan (permintaan pengguna), deployment @5; 1.85.0: Koku 1.1.0, kelas mengikut tahun kokurikulum; 1.84.1: Koku 1.0.1, singkatan rumah sukan; 1.84.0: **modul baharu Koku** (pengurusan kokurikulum, deployment @2; `kokuUji` sudah dijalankan pengguna 29 Dis 2026; jubin sudah ditambah pengguna; lihat "Koku: peraturan semasa"); 1.83.0: **butang halaman Utama juga EN** dalam mod EN (tab, bar akaun, kategori, nama jubin bukan jenama, popup, kaki; modul kekal BM); 1.82.0: **arahan dan penerangan BM / EN** di portal (lihat "Portal: bahasa arahan"); 1.81.0: **kategori diurus dari Admin → Kategori** (settings/umum.kategori); 1.80.0: **kategori jubin** di halaman Utama (permintaan pengguna 17 Dis 2026; lihat "Portal: kategori jubin"); 1.79.0: **paparan desktop semua modul** (blok `<desktop-seragam>`, SiDIA berasingan, Guruku V1.59 dan Wardenku v3.19.0; versi modul lain tidak dinaikkan; permintaan pengguna 17 Dis 2026); 1.78.0: **paparan desktop portal** (skrin ≥ 1100 px: bar sisi tab, jubin besar dengan penerangan ringkas, sepanduk sambutan; telefon / tablet tidak berubah; permintaan pengguna 17 Dis 2026); 1.77.0: Wargaku 1.6.0, **eksport senarai guru** (CSV, Excel, PDF; butang Eksport di atas senarai tab Guru, lajur pilihan pengguna; antara muka sahaja, permintaan pengguna 15 Dis 2026); 1.76.0: Kelasku 3.20.0, dua cara merekod surat / MC (butiran murid tab Yuran → Surat / MC; tab Surat → Tambah surat / MC) dan borang surat mengikut tangkapan skrin Kelasku lama yang diberi pengguna; 1.75.1: Guruku V1.58, favicon Guruku = logo kepala laman (permintaan pengguna); 1.75.0: **butang kepala laman seragam** pada sepuluh modul dalam repo ini + Guruku V1.57 (permintaan pengguna, 9 Dis 2026; **SiDIA dan Wardenku BELUM**: tanya pengguna sebelum meneruskan); versi modul TIDAK dinaikkan kerana hanya kepala laman yang berubah; 1.74.2: Guruku V1.56, **tab Hantar MOEIS dan tab Admin → MOEIS dibuang daripada Guruku** atas permintaan pengguna ("buangkan menu hantar moeis di guruku", 9 Dis 2026) selepas fungsi itu hidup dalam Kelasku; 1.74.1: Kelasku 3.19.1, pembetulan Hantar MOEIS: semua kelas bertanda Belum walaupun fail sudah ada (pengguna, 9 Dis 2026); bulan kini dikenal daripada nama fail bebas dan Drive ditanya satu folder satu pertanyaan; 1.74.0: Kelasku 3.19.0, **Hantar MOEIS dipindahkan daripada Guruku ke Kelasku** (pengguna, 9 Dis 2026: "fungsinya lebih kepada guru kelas/mentor"; keputusan: semua guru boleh hantar termasuk bukan guru kelas, semua nampak status semua kelas, folder `1tgG0ccmrOzKEzlnp4eIqrYHJsLO_5kNg`, "terus bina dan deploy supaya saya terus uji"); tab Hantar MOEIS dalam Guruku dibuang kemudian dalam 1.74.2 (Guruku V1.56); 1.73.1: Kelasku 3.18.1, kunci guru kelas hanya bagi tahun senarai tab MENTOR, lalai 2027 (pengguna: "senarai guru kelas di google sheet tadi adalah untuk tahun 2027. tak perlu kunci dahulu rekod sedia ada"); 1.73.0: Kelasku 3.18.0, **kunci guru kelas** daripada tab MENTOR dengan padanan nama (permintaan pengguna; pratonton 9 Dis 2026, kemudian "deploy dan commit semua yang tertangguh"); **kunci lalai MATI: admin perlu menghidupkannya di Admin → Tetapan → Guru kelas, dan Sheet MENTOR mesti boleh dibaca oleh akaun deploy (belum disahkan)**; 1.72.0: Kelasku 3.17.0, borang Rekod bayaran disusun semula mengikut tangkapan skrin Kelasku lama yang diberi pengguna; 1.71.1: Kelasku 3.16.1, cadangan nama penaja (`<datalist id="oPenajaAda">`, `penajaAda()`) dalam Butiran murid, permintaan pengguna; 1.71.0: Kelasku 3.16.0, **Murid ditaja**: isytihar pukal dan bayaran pukal penaja mengikut aliran kerja yang ditetapkan pengguna, 9 Dis 2026; **bayaran automatik v3.15.0 dibuang**; 1.70.0: Kelasku 3.15.0, bayaran penaja automatik apabila Butiran murid disimpan (hidup kira-kira sejam sahaja, digantikan oleh 1.71.0); 1.69.0: Kelasku 3.14.0, jumlah dibayar mengikut jenis yuran dan pecahan kadar yuran makan (permintaan pengguna, pratonton diluluskan 9 Dis 2026); 1.68.0: laporan bulanan dalam PDF penggantian e-Relief; 1.67.2: ikon baharu "mk" dan warna tema `#B3122E`; **tab Panduan** di halaman utama: tujuan, cara guna, pembangun, soalan lazim (`renderPanduan`; permintaan pengguna); 1.67.1: latar belakang KusessAppV2 (`#pdSejarah`); 1.66.2: popup penerangan: pilihan "Jangan paparkan penerangan ini lagi" (`mk_terus`, `tekanJubin`, butang `.role-info`; permintaan pengguna); 1.66.1: **jubin mengikut kumpulan pengguna**: `lihat` pada setiap jubin (awam / lain / murid / guru), log masuk di halaman Utama, kumpulan disahkan oleh API Jadualku `peranan` (**Jadualku 1.4.2**; hanya domain `moe-dl.edu.my` / `kusess.edu.my` dikira guru atau murid); **commit `47f0874` (sesi awan, "v1.66.0 jubin guru" melalui Wargaku `aksesPortal`) TIDAK pernah di-deploy dan digantikan oleh pelaksanaan ini: Wargaku kekal 1.5.0**; lalai `LIHAT_LALAI`; pratonton diluluskan pengguna 5 Dis 2026; tanpa log masuk hanya jubin umum dipaparkan: **pengguna sudah memaklumkan guru dan staf supaya log masuk, dan mengesahkan pilihan "Jangan paparkan penerangan ini lagi" berfungsi (5 Dis 2026)**; Punchku 1.4.0: amaran admin apabila seseorang tiada rekod masuk `amaranTiadaMasuk` kali atau lebih sebulan (lalai 3; `amaranBulan_`, `D.admin.amaran`, `#kadAmaran`, `#lpAmaran`; permintaan pengguna); 1.3.1: rekod keluar tanpa rekod masuk diasingkan (status harian `tiadaMasuk`, kiraan `tiadaMasuk` dalam bulanan / Rekod saya / PDF; kelemahan yang saya maklumkan, diluluskan pengguna); 1.3.0: **time slip** (keluar sebentar dengan sebab → masuk semula; `rekod` jenis `slipKeluar` / `slipMasuk`; dua lajur baharu di hujung Sheet; permintaan pengguna); 1.2.2: Rekod Saya dan Laporan dimuat di latar belakang (`pramuat`), data lama dikemas kini tanpa dikosongkan, satu cache e-Relief bagi setiap bulan (`reliefBulan_`); 1.2.1: pembetulan peta kelabu apabila tab Admin dibuka dengan titik yang sudah disimpan; 1.2.0: waktu balik hari Jumaat (`bj`; lalai guru 12:00, staf 17:00; admin menetapkannya dalam kad Waktu bekerja; permintaan pengguna); 1.1.0: peta OpenStreetMap (Leaflet) dalam tab Admin untuk menetapkan titik sekolah: pin boleh diseret, bulatan jejari, carian tempat; 1.0.0: modul baharu, kehadiran guru dan staf dengan pagar geografi; skrip baharu, deployment @1; **`/exec` sudah menjawab 200 (pengguna sudah Run `punchkuUji`); pengguna mengesahkan pada 4 Dis 2026 bahawa Punchku sudah berfungsi dan diuji (jubin `punchku` sudah ditambah)**; PdPcku 1.3.3: L dan S membuka popup pilihan (`#modalPilih`: butang minit / sebab, satu tekan; permintaan pengguna); 1.3.2: ejaan jenama ditukar daripada "PdPCku" kepada **PdPcku** (huruf c kecil; keputusan pengguna 4 Dis 2026) di semua teks, dokumen dan ujian; 1.3.1: panduan + bahagian "Kepentingan menggunakan PdPcku" (teks formal, permintaan pengguna) dan cap masa; 1.3.0: status keempat **Lewat** (`s: 'l'`, `m` minit gandaan 5, dikira hadir; lajur `Bil Lewat` di hujung; `lewatPada_`, `hadLewat_`); 1.2.1: panduan lengkap (`lukisPanduan()` berkumpulan, bahagian "Untuk admin" admin sahaja; akordion PdPcku dalam `public/panduan.html`); 1.2.0: Sesi saya (`senaraiSesi`; admin: semua guru), guru ganti dan catatan guru (lajur `Guru Diganti`, `Nota Guru`); 1.1.1: PDF harian menulis singkatan mata pelajaran di bawah tanda murid pada waktu bertanda `+`, + jadual Sesi yang direkod; **pengguna sudah Run `pdpckuUji` dan PDF sebenar berfungsi (tangkapan skrin 4 Dis 2026, kelas 2 INTAN, 30 murid)**; 1.1.0: rehat / makan berbeza bagi Tingkatan 1–3 dan 4–5 (`j` / `j2`); 1.0.0: modul baharu, **pengguna perlu Run `pdpckuUji` sekali dan menekan Admin → Jubin → Tambah jubin PdPcku**; Kelasku 3.13.0: admin `lepasKelas` di Tetapan admin → Ruang guru; 3.12.0: satu kelas satu ruang, `KELAS_DIAMBIL`, amaran kelas berganda dalam laporan admin; Wardenku v3.18.0: tab Jadual Outing/PB direka semula, pratonton diluluskan; v3.17.3: pembetulan kotak tarikh dan baris tarikh tab Rekod; v3.17.2: paparan kamera Imbas Kad Murid dikecilkan, belum disahkan pada iPhone sebenar; v3.17.1: logo header gaya modul; v3.17.0: medan taip ID kad dibuang, murid dikenal pasti dengan imbasan kad atau log masuk DELIMA; penerangan jubin `eouting` versi 4, **pengguna perlu menekan Kemas kini semua penerangan**; v3.16.1: penerangan ringkas tab Permohonan dan Makluman di atas kad Kenal Pasti; jubin `eouting` kini bernama **Outing / PB**, header "Outing dan Pulang Bermalam"; tab Rekod: kumpulan tarikh boleh dibuka, carian nama dengan cadangan, carian tarikh; Wardenku v3.16.0 + skrip e-Outing 1.1.0 deployment @2; **tab Rekod**: sejak Wardenku v3.15 + skrip e-Outing, sudah diberi kebenaran oleh pengguna dan menjawab sejak 3 Dis 2026 14:26; belum diuji dengan log masuk guru / murid sebenar; Wardenku v3.14.1: laman utama dalam MyKUSESS tanpa jubin Murid & Ibu Bapa; penerangan jubin Wardenku versi 3, **pengguna perlu menekan Kemas kini semua penerangan**; jubin lalai **Wardenku** kini `wardenku/`, seperti Guruku; **pengguna perlu menekan Admin → Jubin → Buka Wardenku dalam MyKUSESS**; jubin **e-Outing** = portal Murid / Ibu Bapa Wardenku v3.14.0 yang disalin ke `public/wardenku/`, sudah ditambah oleh pengguna (disahkan 3 Dis 2026); butang muat semula dalam kepala laman + muat semula automatik selepas 30 minit di latar belakang; Admin → Info: makluman boleh dipaparkan sebagai **pop-up pengumuman** semasa portal dibuka, dengan tempoh paparan dan masa nyahaktif; Guruku V1.55: kepala laman dan menu tab seragam dengan modul lain; Hantar MOEIS hanya melalui kotak kelas sejak V1.54; semua PDF dalam Fredoka + Quicksand sejak V1.52, PDF 3K = Laporan Semakan; jubin Guru / GB sejak V1.51; rubrik 3K baharu sejak V1.50; popup jubin: butang Masuk sentiasa kelihatan, penerangan 12 jubin diringkaskan; **pengguna perlu menekan Admin → Jubin → Kemas kini semua penerangan**; Admin → Statistik: penggunaan modul + **anggaran** Firestore yang dikira oleh portal sendiri, kerana Cloud Monitoring memerlukan pengebilan; lihat bahagian Statistik; Admin → Info: makluman boleh diubah sejak 1.47.0; akaun bertanda TPS disekat sejak 1.46.0) · Statistik 2.0.0 (API sahaja, deployment @3) · Kelasku 3.18.1 (antara muka dan API, deployment @23; kunci guru kelas `KL_MENTOR_ID`, tahun senarai 2027; Murid ditaja: `tetapkanPenaja` + `simpanBayaranPenaja`; tab Yuran: Jumlah dibayar mengikut jenis yuran; ringkasan laporan `KL_L_` v5 dengan pecahan `kadar`; tab Admin: empat laporan semua kelas + tetapan admin; kunci tahun baharu, **tahun dibuka = 2026 sehingga pengguna menekan Buka tahun 2027**; antara muka Import Kelasku lama dibuang) · penerangan semua jubin ditulis semula dalam 1.41.0 (butang Kemas kini semua penerangan) · Jadualku 1.4.0 (antara muka dan API, deployment @8; jadual yang disorok, versi lama untuk rujukan, **tahun jadual untuk murid = 2026 sehingga pengguna membuka 2027 dalam tab Admin**; **kebenaran Sheet sudah diberi**: log `jadualkuUji` v1.3.0 pengguna, 2 Dis 2026 10:48 mlm: Sheet DataKehadiran terbaca, 120 guru, 764 murid ber-ID (semua tingkatan semasa), folder "PDF Jadual" 141 PDF `2026 V4.16` = 61 guru, 25 kelas, 20 bilik, 3 induk, 32 disorok; satu fail guru tanpa padanan: CHOI HAE HYUNG; 60 nama UsersGuru tanpa fail, banyak berawalan TPS; kelas murid `1`–`5 TPS` (39 murid) tiada fail kelas) · ID DELIMa 1.1.0 (antara muka dan API, deployment @4; sudah dibenarkan oleh pengguna) · e-Relief 1.11.0 (antara muka dan API, deployment @25; laporan bulanan di bawah kalendar PDF penggantian; PDF penggantian sebagai kalendar bulanan dan paparan lalai tab Penggantian, cache pelayan, salinan terakhir dalam peranti) · Wargaku 1.6.0 (antara muka dan API, deployment @11; eksport senarai kelas dan senarai guru, guru yang disorok, cache pelayan) · e-Booking 1.1.0 (antara muka dan API, deployment @8; cache pelayan) · Takwimku 1.3.0 (antara muka dan API, deployment @4; kalendar Pentadbiran) · SiDIA 2.4.0 (deployment @6) · PBDku 2.2.0 (deployment @5) ·
Guruku V1.59 di `mykusess.web.app/guruku/` dan di `gurukusess.web.app` (fail yang sama) · app lain tidak berubah sejak v1.30.1.
`main` = hosting = GitHub (semua kerja hingga 31 Dis 2026, portal 1.110.0 / Guruku V1.60 / Wardenku v3.20.0 (cabang `mykusess`) / Koku 1.14.0 (@17) / Wargaku 1.7.0 (@13) / e-Booking 1.2.2 (@11) / PdPcku 1.5.1 (@14) / e-Relief 1.12.0 (@26) / Kelasku 3.20.1 / Guruku V1.66; versi hidup portal dan Koku disahkan; hanya cabang `main` wujud); semak `git status` untuk commit yang belum di-push;
Guruku: kod HadirKUSESS `14921aa` (V1.58, 9 Dis 2026) pada kedua-dua alamat; `ed3a896` (2 Dis 2026) hanya mengubah `firebase.json` hos lama supaya fail `.md` tidak dihoskan.

**Belum selesai / menunggu pengguna** (kemas kini 30 Dis 2026; perkara 9 hingga 12 daripada sesi terkini; baca ini dahulu sebelum menyambung kerja):
1. **Kepala laman seragam (1.75.0)**: **SiDIA dan Wardenku belum diseragamkan**; soalan "mahu saya teruskan?" belum dijawab. SiDIA memakai
   `.hbtn` + `#hdrWho` (butang nama pengguna yang membuka menu akaun dan log keluar), jadi menukarnya mengubah cara log keluar; Wardenku berada
   dalam repo lain (cabang `mykusess`). Andaian saya bahawa **tab lain dikira "paparan lain"** (← muncul pada tab selain tab pertama) belum
   disahkan pengguna: jika pengguna mahu ← hanya untuk paparan seperti Admin / MOEIS, ubah `lain` dalam blok `tools/kepala-seragam.js.txt`
   dan salin ke kesepuluh modul. Versi modul tidak dinaikkan untuk perubahan itu (portal sahaja).
2. **Hantar MOEIS (Kelasku 3.19.x)**: pengguna belum mengesahkan status selepas pembetulan 3.19.1 (jangkaan daripada 300 nama fail sebenar:
   Jan hingga Nov 2026 = 25/25, Dis = 23/25; 3 MUTIARA dan 4 BERLIAN tiada fail Dis), dan **belum ada penghantaran sebenar melalui Kelasku**
   yang disahkan. `GET {apiUrl}?semak=moeis` (tanpa log masuk; bilangan folder sahaja) dikekalkan; pengguna dimaklumkan dan belum membantah.
   Web App `HantarMoeis.gs` Guruku masih di-deploy (tidak lagi dipanggil): hanya pengguna boleh mengarkibkannya.
3. **Guruku V1.56**: tab Admin → MOEIS turut dibuang (melebihi permintaan literal "buangkan menu hantar moeis"); pengguna dimaklumkan dan
   belum meminta ia dipulihkan.
4. **Kunci guru kelas (Kelasku 3.18.x)**: lalai MATI; pengguna perlu menghidupkannya sendiri (Admin → Tetapan → Guru kelas). Akses akaun
   deploy kepada Sheet MENTOR belum disahkan (kad Guru kelas memaparkan ralat jika tidak terbaca).
5. **Surat / MC (Kelasku 3.20.0)**: OCR `perkara` / `tempat` / `penganjur` diuji dengan teks contoh sahaja; minta contoh surat sebenar jika
   pengguna melaporkan catatan tidak terisi. Hanya surat PERTAMA yang dilampirkan dibaca.
6. `tests/portal/uji-enrolmen.js` gagal 10/12 pada permulaan sesi 9 Dis 2026 (sebelum apa-apa perubahan hari itu; tidak berkaitan dan belum
   disiasat). Ujian lain pada akhir sesi: Kelasku API 167, Kelasku pelayar 79, portal 79, `uji-kepala` 10, Guruku rangka 8 / 3K 14 / PDF 9.
7. **Eksport senarai guru (Wargaku 1.6.0, sesi 15 Dis 2026)**: belum diuji pengguna dengan senarai sebenar. Empat keputusan saya belum disahkan: pilihan lajur dengan lalai
   nama / jawatan / emel / telefon; carian dihormati; lajur Admin sahaja ditawarkan kepada admin (tidak ditanda); susunan baris Sheet. Jika lalai yang ditanda tidak
   tepat pada data sebenar, minta tangkapan skrin popup itu (tajuk lajur UsersGuru sebenar tidak diketahui).
8. (Selesai dalam 1.84.0) `tests/package.json` tidak lagi memanggil `guruku/uji-moeis.js` yang sudah dipadam.
9. **Koku: data (sesi 29 hingga 30 Dis 2026)**: menunggu pengguna mengisi Tetapan (akses guru, maklumat umum) dan membuka 2027 (Tetapan → Tahun kokurikulum). Ahli dan guru 2026 sudah diimport daripada folder Drive (1,911 keahlian, 158 penetapan guru) dan jawatan daripada carta organisasi (716); skrip sementara sudah dibuang daripada projek. Nama yang belum diputuskan: `tests/out/reka-bentuk/koku/semakan-jawatan-2026.xlsx` dan `semakan-ahli-2026.xlsx` (tidak dijejak git). Visi, misi, logo dan perlembagaan sudah diimport (pengguna mengesahkan, 29 Dis 2026; lognya tidak dilihat); perkara yang perlu dilengkapkan guru penasihat ada di bawah "Import profil unit". Versi 3 dalam sejarah projek Apps Script Koku masih mengandungi nama murid (skrip import): pengguna diminta memadamnya melalui Project History.
10. **Koku: markah (v1.8.0 hingga v1.11.0)**: jadual markah sudah diterima dan dibina. **Masih menunggu**: markah rumah bagi tempat keempat dan kelima (pengguna: "belum ditentukan lagi"); nilai pingat (saya samakan emas = johan, perak = naib, gangsa = ketiga); markah saguhati; pengesahan takrif "lengkap" dalam Pemantauan (`PERKARA`) dan sama ada halaman itu untuk semua guru (kini ya). Belum diuji pengguna dengan rekod sebenar: laporan PAJSK PDF, Penilaian PAJSK, pangkat, eksport Pemantauan. Rekod pertandingan lama di luar peringkat sekolah mungkin tidak bertanda "Kira markah rumah" (sebelum v1.8.0 kotak itu kosong bagi peringkat lain).
11. **Wargaku: emel DELIMa kedua**: pengguna memaklumkan `tambahEmelKedua` sudah dijalankan (30 Dis 2026); **lognya tidak dilihat**, jadi lima baris DITAMBAH belum disahkan. Fail `EmelKedua` sudah dibuang daripada projek Apps Script Wargaku (disahkan dengan `clasp pull`; sumber kekal di `tests/out/emel-kedua/`), jadi `clasp push` Wargaku tidak lagi tertahan. Deployment kekal @12. `clasp pull` memulangkan zon masa `Asia/Singapore` walaupun git menghantar `Asia/Kuala_Lumpur` (Google menukarnya; disahkan dengan Koku @15): bukan suntingan orang lain, abaikan semasa membandingkan. `clasp push -f` 3.x melangkau push jika fail setempat tidak berubah, walaupun editor ada fail tambahan: sahkan dengan `clasp pull`. Lajur baharu `Emel DELIMa 2` mungkin memerlukan "Regenerate schema" dalam AppSheet (pengguna dimaklumkan).
    **Koku: guru penasihat 2027** (permintaan pengguna, 30 Dis 2026, daripada Manual Pengurusan sekolah 4.13): pengguna mengesahkan `tetapkanPenasihat2027` berjaya; **lognya tidak dilihat**, jadi nama TIADA PADANAN (jika ada) belum diketahui. Skrip sudah dibuang daripada projek (disahkan dengan `clasp pull`; sumber dan ujian di `tests/out/penasihat-2027/`), jadi `clasp push` Koku tidak lagi tertahan. 44 unit termasuk unit baharu KASPA. Penyelaras 2027 dalam manual (Siti Nurazniah: uniform, Nurul Syahida: kelab, Armiza: sukan) belum ditetapkan: penyelaras dalam Tetapan tidak mengikut tahun.
    **Takwimku: takwim sekolah 2027** (permintaan pengguna, 30 Dis 2026, daripada Manual Pengurusan sekolah bahagian 15): 189 aktiviti sudah ditambah dan disahkan melalui bacaan awam `senarai` (lajur Sumber `manual:2027`). Keputusan pengguna: pendaftaran Tingkatan 1 = 6 Januari; SPA 1/2027 dua kali (April dan Jun) dan SPA 2/2027 (27 hingga 30 Ogos) kekal; 8 Februari dan 8 Jun = cuti gantian. **Selesai**: pembetulan dijalankan dan disahkan (222 acara 2027), kedua-dua skrip sekali guna sudah dibuang daripada projek, jadi `clasp push` Takwimku tidak tertahan. Sumber: `tests/out/takwim-2027/`.
    **Wargaku: gred 2027** (permintaan pengguna, 30 Dis 2026, daripada Direktori Staf, Manual Pengurusan sekolah muka surat 4 hingga 6): **selesai**, pengguna memaklumkan `isiGred` berjaya (log `semakGred`: 78 sepadan + ROSLI; log `isiGred` tidak dilihat). Skrip `Gred` sudah dibuang daripada projek (sumber `tests/out/gred/`), jadi `clasp push` Wargaku tidak tertahan. Skrip itu turut menukar nama ROSLI kepada ROSLI BIN ABDUL SAMAD (permintaan pengguna): Punchku mengenali orang melalui nama, jadi pengguna perlu menanda **Staf** semula dan menyatukan rekod lama (dimaklumkan). Tiada dalam UsersGuru: Muhammad Kamal bin Salmi (DG9), Afifah binti Rauyan (H1), Juwita binti Mat Dris (W19); tidak ditambah kerana UsersGuru memberi akses log masuk. Lajur `Gred` mungkin memerlukan "Regenerate schema" dalam AppSheet.
    **Wardenku: jadual Outing / PB 2027** (permintaan pengguna, 30 Dis 2026, daripada poster sekolah): 59 jadual (39 hari outing, 20 PB) disediakan dalam `tests/out/wardenku-2027/jadual-outing-pb-2027.txt`; **sudah disimpan oleh pengguna dan disahkan** melalui bacaan awam `schedules` (59 daripada 59). Masa (keputusan pengguna): outing 12:30 hingga 18:00, PB mula Jumaat 12:30, tamat 18:00 hari terakhir; PB 1, 2 dan 17 (bukan Jumaat) 16:30 = andaian saya. Semak tanpa log masuk: bacaan awam `schedules`. Poster berbeza daripada Manual / Takwimku: PB 30 Julai tiada dalam poster; lima hujung minggu outing dalam Takwimku ialah PB dalam poster; Mesyuarat Agung PIBG 27 Februari (poster) lawan 27 Mac (manual).
    **Guruku: guru bertugas 2027** (permintaan pengguna, 30 Dis 2026, daripada Manual Pengurusan sekolah bahagian 12): 44 minggu, 6 kumpulan (40 guru) dan giliran dalam `tests/out/guruku-2027/guru-bertugas-2027.txt`; pengguna perlu menampalnya di Guruku → Admin → Minggu → Sediakan tahun baharu. Firestore `hadirkusess` tidak boleh dibaca oleh pembantu: hasilnya perlu disahkan oleh pengguna. Ketua dimasukkan sebagai ahli yang turut bertugas (andaian; suis dalam Ketua GB → Kumpulan). Klon `_migrasi/HadirKUSESS` boleh ketinggalan: `git fetch` + `git pull` SEBELUM menyunting.
12. **Lain-lain (29 Dis 2026)**: video penerangan ada dua versi suara (`video/MyKUSESS-Penerangan-120s-A-Emma.mp4`, `…-B-Yasmin.mp4`, tidak dalam git), pengguna belum memilih. Pelan sekolah: tab Ilustrasi masih memaparkan padang bola di tempat lama (menunggu gambar yang dibetulkan); label Rumah Warden dan Rumah Pengetua kelihatan kepada orang awam (ditanya, belum dijawab). Pelan 3D dan Koku belum diuji pada telefon sebenar oleh saya (pelayar komputer dengan saiz telefon sahaja).

**Keluaran 2 Dis 2026** (semuanya hidup, di-commit dan di-push; butiran dalam `CHANGELOG.md`):
| Versi portal | App | Perubahan |
|---|---|---|
| 1.35.6 | e-Relief 1.8.6 | Pembukaan lebih pantas: cache senarai guru 6 jam (dipecah jika > 100 KB), token hingga tamat tempoh, bacaan sekali setiap panggilan |
| 1.35.7 | Wargaku 1.3.0 | Butang Eksport dalam senarai kelas: CSV, Excel dan PDF (reka bentuk PDF Jadual Ganti) |
| 1.35.8 | e-Relief 1.9.0 | Tab Penggantian: suis Jadual penggantian / PDF penggantian (kalendar bulanan PDF dalam folder Drive; folder ditetapkan admin) |
| 1.35.9 | e-Relief 1.9.1 | Butang Simpan PDF jadual ganti hanya untuk admin |
| 1.35.10 | e-Relief 1.9.2 | Paparan lalai tab Penggantian = PDF penggantian (admin boleh menukarnya); tekan tarikh → popup Lihat / Muat turun, tanpa kotak senarai di bawah kalendar |
| 1.35.11 | Wargaku 1.4.0, e-Relief 1.9.3, e-Booking 1.0.4 | Wargaku: admin menyorok guru yang sudah berpindah (perkataan TPS atau secara individu). e-Relief: app dibuka serta-merta daripada salinan terakhir; `ereliefUji` menyenaraikan punca butang WhatsApp guru ganti tiada. Cache pelayan e-Relief diport ke e-Booking dan Wargaku. Guruku: `.md` tidak lagi dihoskan |
| 1.36.0 | ID DELIMa 1.0.0 (modul baharu) | Borang awam reset kata laluan ID DELIMa: murid (nama + ID + No. KP) / guru (ID + telefon) → kata laluan sementara 8–12 aksara; admin menanda selesai; lencana bilangan menunggu pada jubin portal |
| 1.36.1 | ID DELIMa 1.0.1 | Pembetulan: tab `Users` sebenar tiada No. KP, jadi No. KP murid kini disemak dalam tab `APDM` melalui nama yang sama |
| 1.36.2 | Portal (Enrolmen) | Butang PDF: infografik Enrolmen sebagai satu halaman A4 yang sama dengan paparan (`lukisDom` + `pdfKanvas`, tanpa pustaka) |
| 1.77.0 | Wargaku 1.6.0 (deployment @11; API hanya nombor versi) | **Eksport senarai guru** (pengguna, 15 Dis 2026: "buatkan pada modul wargaku, senarai guru ada butang export untuk pdf,xlsx dan csv"). Antara muka sahaja, **tiada fungsi API baharu**: fail dijana daripada `G.data` (jawapan `senaraiGuru_`), jadi hanya lajur dan guru yang pelayan hantar kepada pengguna itu. `#btnEksportGuru` dalam `.kepala-senarai` baharu di atas `#gSenarai` (`#gTajuk`; `lukisGuru`) → `bukaEksportGuru(rekod, carian)`; popup `#modalEksport` kini dikongsi (`EKSPORT.mod` = `kelas` / `guru`; `#ekLajurKotak` / `#ekLajur` = kotak tanda lajur, `#ekNota`, `#ekRalat`); `lajurGuru`, `dataEksportGuru`, `kiniAnggar` (`MASA_AWAL`), `eksport` (satu fungsi untuk kedua-dua mod); PDF: `lukisSenaraiKelas` / `lukisSenaraiGuru` → `lukisSenaraiPdf(JsPDF, fon, d, o)` (`o.guru`, `o.melintang`, `potong`). **Keputusan saya (pengguna hanya meminta butang dan tiga format; dimaklumkan, belum disahkan)**: pengguna memilih lajur (lalai nama, jawatan, emel, telefon); fail = guru yang sedang disenaraikan (carian dihormati), susunan baris Sheet; lajur gambar tidak ditawarkan; lajur Admin sahaja ditawarkan kepada admin bertanda "admin sahaja" tanpa ditanda. Dideploy terus tanpa pratonton (arahan tetap). Ujian: API 66, UI 42 (8 baharu), portal 79, `uji-kepala` 10. **Belum disahkan dengan tab UsersGuru sebenar** |
| 1.76.0 | Kelasku 3.20.0 (deployment @27) | **Dua cara merekod surat / MC + borang baharu** (pengguna: "buatkan 2 cara untuk muatnaik dan merekod surat sakit, surat rasmi, surat pertandingan dan lain-lain: 1. melalui senarai nama pada tab yuran, tab lalai yuran, tab pilihan surat sakit/mc; 2. melalui tab surat → tambah surat/MC → pilih murid. Borang seperti gambar 1. Boleh ocr dan isi tarikh automatik. Jika ada sebab sakit atau maklumat tambahan, isikan di catatan"). Antara muka: `#muSegmen` (`tukarMuTab`, `MU_TAB`, `bukaMurid(kp, idBuka, kekalTab)`), `#muYuran` / `#muSurat` + `#btnMuSurat`; `#btnTambahSurat`; borang `#modalSurat`: `#suSiapa` (nama · kelas apabila murid ditentukan; `#suMuridKotak` disorok), jenis sebagai cip (`.cip-jenis`), `.zon-muat#suZon` dengan `#btnPilihSurat` / `#btnTampalSurat` (`terimaFailSurat`, `tampalSurat`, `jatuhSurat`, pendengar `paste`), kemudian Catatan / mesej ibu bapa; butang "Simpan surat". API: `huraiSurat_` menambah `perkara` / `tempat` / `penganjur` bagi surat bukan sakit. Bentuk rekod surat tidak berubah |
| 1.75.1 | Guruku V1.58 (repo HadirKUSESS `14921aa`) | **Favicon Guruku = logo kepala laman** (pengguna: "selaraskan favicon guruku dengan logo di header"): `<link rel="icon">` data-URI SVG pada enam halaman kini topi graduasi putih + lencana emas (`svg.logo-modul`) di atas segi empat bulat `#7b1e3a`, menggantikan ikon lencana bertanda semak. `tests/guruku/uji-rangka.js` membandingkan laluan topi favicon dengan logo |
| 1.75.0 | Portal; Guruku V1.57 (repo HadirKUSESS `8b937e0`); versi modul lain tidak berubah | **Butang kepala laman seragam** (pengguna: "standardkan semua paparan pada header: ← untuk kembali ke paparan lalai jika berada di paparan lain, butang home, butang refresh … (anak panah berpusing), butang log out"). Sepuluh modul (delima, ebooking, erelief, jadualku, kelasku, pbdku, pdpcku, punchku, takwimku, warga): `#btnKepalaKembali` (ikon `anakKiri`) sebagai butang pertama `.kanan-h`, CSS `.btn-h.pusing .ik`, dan **blok JS yang SAMA** (`tools/kepala-seragam.js.txt`; `tests/portal/uji-kepala.js` gagal jika mana-mana modul berbeza). Blok itu membalut `paparan`, `tukarTab` dan `mula`: ← kelihatan apabila paparan bukan `utama` atau tab bukan tab lalai (tab yang aktif kali pertama paparan utama dibuka); `#btnSegar` mendapat `.pusing` selagi janji `mula()` belum selesai dan kekal kelihatan semasa `vMuat`. Kelainan modul: `window.KEPALA_MODUL` (Kelasku: `utama ['vApp','vSedia']`, `tutup` / `segar` bagi `vAdmin` dan `vMoeis`, butang muat semula memanggil `kepalaSegar()`; PBDku dan Takwimku: `segarSentiasa`). Guruku: `#btn-segar` (`location.reload()` + `.pusing`) pada enam halaman. Andaian saya: tab lain juga dikira "paparan lain". **Belum**: SiDIA (`.hbtn` / `#hdrWho`) dan Wardenku (repo lain) |
| 1.74.2 | Guruku V1.56 (repo HadirKUSESS `7e20acb`) | **Tab Hantar MOEIS dibuang daripada Guruku** (permintaan pengguna, selepas fungsi itu dipindahkan ke Kelasku 3.19.x). Dibuang: tab + panel `#tab-moeis` + popup `#mo-pop` (`guru.html`), `js/moeis.js`, `initMoeis` (`js/guru.js`), entri `moeis` dalam `MENU_TABS.guru` (`js/menu-tab.js`; id itu dalam `meta/menuTab` yang tersimpan diabaikan), blok CSS `.moeis-*` / `.mo-*`, dan **tab Admin → MOEIS** (`admin.html`, `js/admin.js`: tetapan `meta/moeisSumber` yang hanya digunakan oleh tab itu). Panduan Guruku: bahagian `#moeis` kini menunjuk ke Kelasku. Bar tab: Guru 8 (telefon 4 + 4), Admin 11 (telefon 6 + 5). TIDAK disentuh: `firestore.rules`, dokumen `moeis/…` dan `meta/moeisSumber`, `apps-script/HantarMoeis.gs` (Web App masih di-deploy tetapi tidak lagi dipanggil; pengguna boleh mengarkibkannya). `tests/guruku/uji-moeis.js` dipadam; `uji-rangka.js` kini mengesahkan tab itu tiada |
| 1.74.1 | Kelasku 3.19.1 (deployment @26; @25 = semakan diagnosis sementara) | **Pembetulan Hantar MOEIS** (pengguna: "kenapa semua kelas masih belum hantar sedangkan sebenarnya fail itu sudah ada di folder itu"). Folder sebenar: 25 folder kelas `{n}{KELAS}-{NAMA GURU}` dengan fail bernama bebas yang dimuat naik terus (`NOVEMBER.pdf`, `BULAN 11.pdf`, `11 NOV 2026 kehadiran_kelas_sebulan.pdf`, `nov.pdf`, `11 5M NOV.pdf`). (1) `moeisHurai_` / `moeisPadan_`: bulan (dan tahun 4 digit) daripada nama fail; kelas = folder; nama tanpa tahun ikut tarikh cipta. (2) `Drive.Files.list` dengan beberapa `in parents` digabung OR memulangkan hasil TIDAK LENGKAP (2/25 folder, 0/36 fail; disahkan dengan `?semak=moeisdiag` sementara, kini dibuang) → `moeisIsi_`: satu pertanyaan satu folder, serentak (`UrlFetchApp.fetchAll`, Drive REST). `moeisData_`: semua fail setiap folder kelas dicache 10 minit (`kl_moeis_d1_<idTingkatan>`), meliputi semua bulan; cache status sebulan dibuang; `moeisOleh_` = keterangan fail atau nama pemilik. `hantarMoeis` menolak jika folder kelas sudah ada fail bulan itu (apa-apa nama). Pengesan diuji dengan 300 nama sebenar (299 dikenali) |
| 1.74.0 | Kelasku 3.19.0 (deployment @24) | **Hantar MOEIS dipindahkan daripada Guruku** (permintaan pengguna). API: `KL_MOEIS_FOLDER`, `statusMoeis({tahun, bulan, segar})`, `hantarMoeis({kelas, tahun, bulan, b64})` (kedua-duanya `wajibGuru_()` sahaja: mana-mana guru, tanpa ruang pun boleh), `moeisKelas_`, `moeisFolder_` (cache 6 jam `kl_moeis_f1_<id>`), `moeisStatus_` (cache 10 minit `kl_moeis_s1_…`), `moeisAnak_`, `moeisSemak_`, `kunciMoeis_`, `idFolderDrive_`, `simpanTetapanAdmin({moeisFolder})`, `tetapanAdmin().moeis`, `doGet ?semak=moeis`. Status dibaca terus daripada folder Drive dengan `Drive.Files.list` (fail Guruku dikira); satu kelas sekali sebulan (`SUDAH_DIHANTAR`). Antara muka: `#tabBtnMoeis`, `#btnSdMoeis`, `#vMoeis` (`MO`, `bukaMoeis`, `muatMoeis`, `lukisMoeis`, `.mo-grid` / `.mo-st`), `#modalMoeis` (`bukaKelasMoeis`, `lukisPopMoeis`, `hantarMoeis`), kad admin `#adMoeis`; `statusMoeis` / `hantarMoeis` dalam `FN_ADMIN` (tidak terikat arkib). Mock: `Drive.Files.list` / `get` tiruan dan `isiMoeis` dalam `tests/kelasku/mock-gas.js`. **Guruku tidak disentuh** |
| 1.73.1 | Kelasku 3.18.1 (deployment @23) | **Kunci guru kelas hanya bagi tahun senarai itu** (pengguna: senarai tab MENTOR untuk 2027; rekod sedia ada tidak perlu dikunci dahulu). `KL_MENTOR_TAHUN` = 2027, `tahunGuruKelas_()` (`KL_ADMIN.tahunGuru`), **`kunciGuru_(tahun)`**: setiap pemanggil menghantar tahun pendaftaran (`sediaRuang` / `muatAwal`: `tahunDibuka_()`; `tukarKelas`: tahun ruang; `mulaTahunBaharu`: tahun baharu; `senaraiKelas(tahun)`). Kad admin: `#adTahunGuru`, `#adKunciStatus`; `direkod` / `beza` hanya bagi rekod tahun senarai. Selagi tahun dibuka = 2026, tiada apa dikunci walaupun kunci hidup. Rekod sedia ada kekal tidak dikunci (kini disahkan pengguna) |
| 1.73.0 | Kelasku 3.18.0 (deployment @22) | **Kunci guru kelas** (pengguna: "saya risau ada guru yang bukan guru kelas yang masuk menu kelasku dan cuba-cuba untuk daftar kelas … hanya guru kelas sebenar sahaja yang boleh buka senarai kelas mereka. guru yang bukan guru kelas hanya boleh lihat senarai kelas yang telah mempunyai guru kelas serta melihat bilangan murid yang telah membayar yuran sahaja"; pratonton dengan senarai yang ditetapkan admin ditunjukkan 9 Dis 2026; pengguna kemudian menetapkan sumber = tab MENTOR, **padanan nama sahaja**, nama kelas seperti `1 BERLIAN (DLP)`, dan meminta semuanya di-deploy). API: `KL_MENTOR_ID / _TAB / _TAB_GID`, `mentor_`, `kunciKelas_`, `kunciNama_`, `guruKelasPeta_`, `kelasGuru_`, `wajibGuruKelas_`, `tandaBukan_`, `ringkasKelasGuru_`, `guruKelasKlien_`, `tetapanAdmin(segar)`, `simpanTetapanAdmin({kunciGuru})`. Antara muka: `#sdKunci` (`#sdBukanGuru`, `#sdGuruKelas`, `#sdRalatGuru`), `#sdBerguru` (`lukisKelasBerguru`), `butangKelas` (`k.bukan`), kad admin `#adGuruKelas` (`muatSemulaGuruKelas`, `simpanGuruKelas`). Tiga soalan pratonton yang tidak dijawab kekal seperti pratonton: rekod sedia ada tidak dikunci; senarai bilangan murid dipaparkan kepada semua guru tanpa rekod; "murid selesai" = selesai + ditaja. Ujian `isiMentor` (`tests/kelasku/mock-gas.js`). **Belum disahkan dengan Sheet sebenar: pembantu tidak dapat membaca tab MENTOR; pengguna perlu membuka kad Guru kelas untuk melihat sama ada ia terbaca dan nama mana yang tidak sepadan** |
| 1.72.0 | Kelasku 3.17.0 (deployment @21; API hanya nombor versi) | **Borang Rekod bayaran disusun semula** (permintaan pengguna dengan dua tangkapan skrin: "Buatkan supaya Paparan rekod bayaran (gambar 2) mengikut (Gambar 1)", Gambar 1 = borang Kelasku lama). `#modalBayar`: zon `.zon-muat` `#bZon` (`lukisResit`) dengan `#btnPilihResit` dan `#btnTampalResit` (`tampalResit`: `navigator.clipboard.read`), seret fail (`jatuhResit`); semua cara masuk melalui `terimaResit(fail)` → `bacaResitAuto`. Agihan: `.agih-baris` dengan kotak tanda `#bS_<kod>` (`semakYuran`; `jumlahItem` menyelaraskan tanda dengan amaun), medan `.medan-rm`, nota baki + akaun (bank dan 4 digit terakhir). **`medanAmaun()` = `#bItem input[data-kod]`**: jangan pilih `#bItem input` (kini termasuk kotak tanda). ID medan (`bA_<kod>`, `bJumlah`, `bRujukan`, …) tidak berubah; bar Batal / Simpan bayaran kekal melekat (Gambar 1 tiada Batal; dikekalkan untuk telefon). Alat pratonton menambah `<awalan>-rekod-bayaran.png`. |
| 1.71.1 | Kelasku 3.16.1 (deployment @20; API hanya nombor versi) | Medan **Penaja** dalam Butiran murid mencadangkan nama penaja yang sudah digunakan (`list="oPenajaAda"`, daripada `penajaAda()`, sama dengan `#pnNamaAda` dalam popup Murid ditaja), supaya ejaan penaja yang sama tidak berbeza (permintaan pengguna selepas bertanya sama ada nama penaja auto-lengkap). Senarai = penaja dalam ruang guru itu sahaja, bukan seluruh sekolah |
| 1.71.0 | Kelasku 3.16.0 (deployment @19) | **Murid ditaja: isytihar pukal dan bayaran pukal penaja** (pengguna, selepas melihat v3.15.0: "adatak cara mudah untuk guru merekod yuran murid tersebut tanpa perlu masuk ke butiran murid", dengan aliran kerja: guru menerima senarai murid yang ditaja → mengisytiharkan mereka (baki = caj, bayar = 0) → menerima slip bayaran pukal bank → merekodnya (bayar = caj, baki = 0)). **Bayaran automatik v3.15.0 (`bayarTajaan_`) DIBUANG**; rekod yang sempat dicipta olehnya tidak disentuh. API baharu `tetapkanPenaja`, `simpanBayaranPenaja`, `resitDikongsi_`; `kira_` + `bakiTaja`; status `taja` = tiada baki penjaga tetapi `bakiTaja > 0`; `KL_VERSI_LAPORAN` 4 → 5. Antara muka: butang `#btnPenaja`, popup `#modalPenaja` (`PN`, `bukaPenaja`, `lukisIsytiharPenaja`, `lukisBayarPenaja`, `isytiharPenaja`, `buangPenajaPukal`, `simpanBayaranPenaja`), `#yPenaja`, baki penaja dalam butiran yuran murid. Butiran dalam "Kelasku: peraturan semasa". **Dideploy terus tanpa pratonton (pengguna tidak memintanya); belum disahkan dengan data sebenar** |
| 1.70.0 | Kelasku 3.15.0 (deployment @18) | **Bayaran penaja automatik** (permintaan pengguna dengan tangkapan skrin borang Butiran murid: "untuk murid yang ditaja, guru akan pilih jenis yuran yang ditaja. kemudian bila tekan simpan, semua yuran akan terus ditanda bayar"; ditanya dahulu, pengguna memilih **pilihan 1: rekod bayaran automatik atas nama penaja**, bukan status sahaja). API: `simpanMurid` → `bayarTajaan_(g, kp)` (kaedah `KL_KAEDAH_TAJAAN`), jawapan `tajaan: {id, bil, jumlah}`; status `taja` = semua yuran ditaja dan penaja belum membayar penuh (`ringkasYuran_`, `kira`); `KL_VERSI_LAPORAN` 3 → 4. Antara muka: nota `#oNotaTaja`, mesej selepas simpan, kad bayaran penaja dibuka terus. **Digantikan oleh 1.71.0 pada hari yang sama: bayaran automatik itu bukan aliran kerja sebenar guru dan sudah dibuang** |
| 1.69.0 | Kelasku 3.14.0 (deployment @17) | **Jumlah dibayar mengikut jenis yuran; yuran makan dipecahkan mengikut kadar** (permintaan pengguna: "jumlah RM yang telah membayar untuk setiap jenis yuran. untuk yuran makan pula pecahkan kepada 2 jenis bayaran. contohnya RM3 x (bil murid) = RMYYYYY.YY, RM1 x (bil murid) = RMZZZZ.ZZ"; pratonton diluluskan 9 Dis 2026). API: `ringkasYuran_` menambah `kadar: [{k, murid, bil, bayar}]` pada yuran ikut kadar harian, `KL_VERSI_LAPORAN` 2 → 3 (ringkasan lama dikira semula daripada Sheet apabila laporan dibuka). Antara muka: `kutipanYuran(semua)`, `barisKadar`, `rmKadar`, `#yKutip` / `#yKutipJadual` dalam tab Yuran; `agregatLaporan` menggabung `kadar` mengikut nilai; laporan Kutipan (RM): baris `tr.sub-kadar` (sekolah, setiap kelas, jadual cetakan). **bil murid = murid pada kadar itu yang telah membayar (penuh atau separa)**; pengguna menerima bahawa kumpulan kadar dengan seorang pembayar menunjukkan amaun murid itu tanpa nama. Alat pratonton `tests/kelasku/tangkap-laman.js`. Butiran dalam "Kelasku: peraturan semasa". **`tests/portal/uji-enrolmen.js` gagal 10 / 12 pada PC ini, sama seperti pada `94230c3` sebelum perubahan ini (`#enrIsi .enr-sumber` tidak muncul): belum disiasat** |
| 1.68.0 | e-Relief 1.11.0 (deployment @25) | **Laporan bulanan dalam PDF penggantian** (permintaan pengguna dengan tangkapan skrin folder: "laporan bulanan itu boleh dilihat dan dimuatturun di modul e-relief - PDF penggantian"; pratonton ditunjukkan 6 Dis 2026, pengguna meminta ujian, panduan dan versi dilengkapkan). API: `bulanLaporan_(nama)` (perkataan "laporan" + bulan tanpa hari; nama sebenar `202611 NOV LAPORAN.pdf`, `202612 DEC LAPORAN.pdf`), `pdfGanti` menambah `laporan: 'yyyy-MM'` pada setiap fail (dikira daripada nama, cache `er_pdfganti_v1` tidak berubah), baris log baharu dalam `ereliefUji`. Antara muka: `#ppLaporan` di bawah `#ppLegenda` (`lukisLaporanBulan`, `laporanBulan`), `pdfTarikh` mengecualikan laporan, `tindakPdf` dikongsi oleh popup tarikh dan bahagian laporan. Disahkan pengguna (6 Dis 2026, jangan tanya lagi): laporan berada dalam folder PDF penggantian, dan semua guru boleh melihatnya. Di-deploy 6 Dis 2026 (kod editor Apps Script disahkan sama dengan git sebelum `clasp push -f`; GET `/exec` → 1.11.0; hosting 1.68.0 disahkan). Belum disahkan dengan folder sebenar: minta log `ereliefUji` (baris "Laporan bulanan") atau tangkapan skrin pengguna. Ujian: API 115, UI 68 |
| 1.67.2 | – | **Ikon baharu dan warna tema `#B3122E`** (permintaan pengguna; pek ikon "mk" yang diekstrak ke root, 6 Dis 2026; commit `d795f74`, di-push dan di-deploy 6 Dis 2026, disahkan pada laman hidup). Fail ikon dipindahkan ke `public/icons/` (`favicon.ico`, `favicon.svg`, `favicon-16/32.png`, `apple-touch-icon.png`, `icon-192/512.png`, `icon-maskable-512.png`, `icon.svg`, `logo*.svg/png`); `<head>` empat halaman portal, `public/manifest.json` dan senarai pra-cache `public/sw.js` merujuknya; ikon header (`.brand-ikon` dalam `public/index.html` dan `public/halaman.js`) = `icons/icon.svg`. Tema: `--primary` `#C8141C` → `#B3122E`, `--primary-dark` dan hujung gradien hero `#951016` → `#7A0C1F`, pangkal gradien `#D81E26` → `#C81433`, `theme-color` / `theme_color`, dan semua `#C8141C` yang ditulis terus dalam fail portal (termasuk warna lalai jubin Guruku dalam `APPS_LALAI`; jubin dalam Firestore tidak berubah). Ikon lama (`public/icons/mykusess-*.png`, `public/assets/ikon-mykusess-128.png`) dan `tools/jana-ikon.py` dikekalkan tetapi tidak lagi dirujuk. `manifest.json` dan `PANDUAN.md` daripada pek itu kekal di root sebagai rujukan (di-commit 16 Dis 2026 atas permintaan pengguna; tidak dihoskan: manifest yang dipakai ialah `public/manifest.json`). Ujian: `portal/uji-ui.js` 79 lulus; `portal/uji-enrolmen.js` 2 lulus / 10 gagal, sama seperti pada `0c3eba5` sebelum perubahan ini (`#enrolmen` kini meminta log masuk bagi pelawat) |
| 1.67.1 | – | **Tab Panduan: latar belakang KusessAppV2** (permintaan pengguna: "sebelum ini kusess menggunakan KusessAppV2 dalam mode prototype hampir 8 tahun dan dapat membantu warga kusess terutama dikalangan guru"). Perenggan pembuka `#pdSejarah` dalam bahagian "Mengapa MyKUSESS diwujudkan" (`renderPanduan`); perenggan selepasnya kini bermula "Dalam tempoh itu juga, …". Tiada butiran lain tentang KusessAppV2 ditambah (ia masih sub-jubin Aplikasi luar; tidak dinyatakan bahawa MyKUSESS menggantikannya). Hosting sahaja, tiada perubahan API. Ujian portal 79 (penegasan teks `#pdSejarah`) |
| 1.67.0 | – | **Tab Panduan** (permintaan pengguna; isi kandungan yang diminta: kenapa portal diwujudkan (arahan pentadbir, memudahkan guru, capaian setempat / one stop centre, 100% disesuaikan untuk KUSESS, + tambahan saya), panduan lengkap penggunaan portal, pembangun (solo, masa yang lama, + tambahan saya), FAQ; "ayat yang formal dan menarik pembaca"). `renderPanduan()` dalam `public/index.html`, tab kelima (`TABS`, `.tabs` 5 lajur), `#panduan`; `PORTAL.pembangun` (nama dan jawatan daripada `pengenalan.html`). Tambahan saya dimaklumkan kepada pengguna untuk disemak: enam sebab lain, "tiada vendor luar", senarai teknologi, "tidak dikenakan bayaran". Kaki laman: "Panduan aplikasi" → `panduan.html`. Ujian portal 79 |
| 1.66.2 | – | **"Jangan paparkan penerangan ini lagi"** (permintaan pengguna: "pada popup penerangan tu ada pilihan tick untuk tidak paparkan lagi pop up tu"): kotak semak `#pwTerus` di bawah butang Masuk; `localStorage.mk_terus = {id: {v, nota}}` (setiap jubin, pada peranti); `tekanJubin` → `terusJubin(a)` ? `masukJubin(a)` : `bukaJubin(id)`. Andaian saya: bagi setiap jubin (bukan semua sekali gus), butang (i) `.role-info` pada jubin untuk membuka penerangan semula, dan popup muncul semula apabila `versiPenerangan` atau `nota` berubah. Jubin kini dibalut `div.role-sel` (jubin + butang (i)). Ujian portal 76 |
| 1.66.1 | Jadualku 1.4.2 (deployment @10) | **Penyelarasan dengan sesi awan.** Semasa push v1.66.0, `origin/main` didapati sudah membawa dua commit sesi awan (4 Dis 2026, 7 malam): `6f7fb2e` (dokumen) dan `47f0874` ("v1.66.0: jubin guru hanya untuk guru yang log masuk", medan `akses`, Wargaku 1.6.0 `aksesPortal`), di-push tetapi TIDAK di-deploy (Wargaku hidup = 1.5.0 tanpa `aksesPortal`). Digabung dengan strategi `ours` (`4f9a2c1`): pelaksanaan kumpulan pengguna (diluluskan melalui pratonton) dikekalkan, Wargaku kekal 1.5.0. Dibawa masuk daripada commit itu: keputusan pengguna bahawa **emel peribadi pada baris guru tidak dikira guru** (`JW_DOMAIN_PORTAL`, sebab `DOMAIN`; saya pakai juga bagi murid), **KusessAppV2 guru sahaja** (`LIHAT_LALAI`), pengesahan sebelum log keluar (`logKeluar`: sesi dikongsi dengan modul), dan fakta dokumen `6f7fb2e`. **Sebelum bekerja: `git fetch` dan semak `origin/main`.** Pengguna memadam sesi awan itu pada 5 Dis 2026 dan memakai sesi ini sahaja; cabang `claude/…` sudah dipadam (aliran kerja GitHub Actions daripada cabang 1 Dis disimpan ke `main`). |
| 1.66.0 | Jadualku 1.4.1 | **Jubin mengikut kumpulan pengguna** (permintaan pengguna: admin menetapkan jubin yang dilihat oleh pelawat tanpa log masuk, akaun Google yang bukan murid atau guru, murid dan guru; pratonton diluluskan 5 Dis 2026). Keputusan pengguna: kumpulan dikenali melalui emel + senarai Users / UsersGuru (**ID DELIMa baharu tidak lagi bermula dengan g- atau m-**, jadi bentuk emel TIDAK boleh dipakai); lalai awam dan lain = Takwimku, PBDku, Outing / PB, Ganti Kad, ID DELIMa, Hubungi Kami, Aplikasi luar; murid = itu + Jadualku, SiDIA, Enrolmen; guru = semua. Jadualku: fungsi API `peranan()` (bungkusan `siapa_`; LAIN bagi TIADA; tidak dikira statistik). Portal: `KUMPULAN_LIHAT`, `LIHAT_LALAI`, `PERANAN_CFG` (`config.js`); `P`, `lihatJubin`, `bolehLihat`, `semakPeranan`, `kadAkaun` (`#akaunBar`), `halamanDisekat` / `renderSekat` (`#kadSekat`), `lihatSebagai` (`#lihatPra`), borang `.jLihat`. Ujian portal 70, API Jadualku 90 |
| 1.65.0 | Punchku 1.4.0 (deployment @8) | **Amaran admin** (pengguna: "Tambah amaran admin jika bilangan Tiada rekod masuk tinggi bulanan"): tetapan `PK_TETAPAN.amaranTiadaMasuk` (pilihan `PK_AMARAN_TM` = 0, 2, 3, 4, 5, 6, 8, 10; lalai 3 = andaian saya; 0 = dimatikan), `simpanTetapan({amaran: {tiadaMasuk}})`. `amaranBulan_(bulan)` (tanpa e-Relief; kiraan sama dengan `kira_`) → `tetapanAdmin_().amaran` (jadi `muatAwal` admin dan `simpanTetapan` membawanya), `rekodManual` memulangkan `amaran` terkini, `laporanBulanan().amaran` (`amaranSusun_`, untuk pentadbir juga). Antara muka: kad `#kadAmaran` pada tab Rekod (admin sahaja) + `bukaBulanan`, banner `#lpAmaran` dan `small.tm.amaran`, kad `#adAmaran` dalam tab Admin; nota amaran dalam PDF bulanan. Ujian API 45, UI 20 |
| 1.64.1 | Punchku 1.3.1 (deployment @7) | **Tiada rekod masuk** (pengguna: "Ya, asingkan dalam kad 'Tiada rekod masuk' dan kira dalam bulanan"): sebelum ini orang yang hanya merekod keluar berstatus `hadir` (lewat 0) dan tersenarai di bawah "Hadir tepat masa", jadi lewat boleh dielak dengan tidak merekod masuk. Kini `hitungHarian_` memberi status `tiadaMasuk` + `ringkas.tiadaMasuk` (masih dikira dalam `ringkas.masuk`), `kira_` mengira `tiadaMasuk`, laporan bulanan `orang[].tiadaMasuk` + `ringkas.tiadaMasuk`. Antara muka: kad `#lpTiadaMasuk`, `#lpTiadaMasukNota`, `#lpTiadaMasukBulan`, `small.tm` di bawah nama, `#rsTiadaMasuk`. PDF harian (jadual), bulanan (lajur "Tiada masuk"), saya. Hadir dan peratus tidak berubah. Ujian API 42, UI 19 |
| 1.64.0 | Punchku 1.3.0 (deployment @6) | **Time slip** (permintaan pengguna: "buatkan fungsi time slip iaitu guru keluar sebentar disebabkan tugasan lain. guru masuk → keluar → masuk semula → keluar (habis waktu bertugas). Ianya direkodkan"): `rekod({jenis: 'slipKeluar', sebab})` dan `'slipMasuk'`, kedua-duanya melalui pagar geografi; lajur `Time Slip` (JSON `[{k, jk, m, jm, s}]`) dan `Time Slip (minit)` di hujung `PK_HDR` (20 lajur); `slipBaca_` / `slipBuka_` / `slipKlien_` / `slipTeks_`; `kira_` menambah `slip` dan `slipMinit` tanpa mengubah hadir / lewat / peratus; laporan harian `orang[].slip`, `.luar`, `ringkas.slip`, `.luar`. Antara muka: `#btnSlipKeluar` → `bukaSlip` / `simpanSlip` (`#modalBorang`), `#btnSlipMasuk`, `#slipBuka`, `#slipHariIni`, `#rsSlip`, `#lpSlip`, `#lpLuar`. Dibina terus tanpa pratonton (arahan tetap); andaian saya: sebab wajib, tiada kelulusan pentadbir (rekod sahaja), had 6 sehari, rekod keluar dengan time slip terbuka dibenarkan. Jubin: `versiPenerangan` 2. Ujian API 38, UI 19 |
| 1.63.4 | Punchku 1.2.2 (deployment @5) | **Tab lambat** (laporan pengguna: "bila tekan tab laporan, loading ambik masa lama. begitu juga dengan rekod saya"). Diukur dari luar: setiap panggilan Apps Script ≈ 1.2–1.5 s walaupun kosong; Takwimku `senarai` 1.4–3.1 s; panggilan e-Relief dengan token TIDAK dapat diukur (saya tidak boleh log masuk), dianggarkan 2–4 s, dan sebelum ini dibuat berasingan bagi laporan harian (`[tarikh, tarikh]`) dan Rekod saya (`[bulan]`). Pembetulan: (1) `reliefBulan_`: semua paparan memakai julat bulan → satu cache 5 minit; (2) antara muka `pramuat()` selepas `terima`, `rekod` dan rekod manual: laporan harian (pentadbir) kemudian Rekod saya, berturutan, di latar belakang; (3) `RS.masa` / `L.masa` / `L.bmasa` + `SEGAR_MS` (2 minit): data lama dipaparkan dan dimuat semula (`#rsKemas` / `#lpKemas`). Ujian API 33, UI 18 |
| 1.63.3 | Punchku 1.2.1 (deployment @4) | **Pepijat peta kelabu** (laporan pengguna: "bila buka tab admin, peta tak nampak langsung. Bila taip kusess dan cari barulah nampak"): pada bukaan pertama dengan titik yang SUDAH disimpan, `kemasPeta` memanggil `PETA.bulat.getBounds()` sebelum peta ada paparan; `L.Circle.getBounds()` melontar `TypeError` (`layerPointToLatLng`), jadi `fitBounds` tidak berjalan dan peta tiada paparan (carian memanggil `setView`, sebab itu ia "membaiki" peta). Kini had dikira dengan `LF.latLng(t).toBounds(AD.jejari * 2)`. Ujian lama hanya membuka peta kali pertama TANPA titik; ujian baharu membuka konteks baharu dengan titik tersimpan. Tiada perubahan API (`VERSI` sahaja). Ujian UI 17 |
| 1.63.2 | Punchku 1.2.0 (deployment @3) | **Waktu balik hari Jumaat** (permintaan pengguna: "untuk hari jumaat, waktu keluar guru ialah 12 tengahhari untuk lalai dan admin boleh tetapkan"): `PK_TETAPAN.waktu[kump].bj` (lalai guru `12:00`, staf `17:00` = sama seperti hari lain; andaian saya bagi staf), `waktuHari_(t, kump, tarikh)` memilih `bj` pada hari Jumaat (`PK_JUMAAT = 5`) dan dipakai oleh `muatAwal`, `rekod`, `rekodManual`, `hitungHarian_`; `simpanTetapan` menerima `bj` pilihan (mesti selepas waktu masuk). Tab Admin: baris `#adJumaat`. Ujian API 32, UI 16 |
| 1.63.1 | Punchku 1.1.0 (deployment @2) | **Peta kawasan sekolah** (permintaan pengguna: "guna google map dan overlaykan radius… admin boleh ubah kedudukan pin"): Google Maps memerlukan kunci API + akaun pengebilan, jadi dibina dengan **Leaflet 1.9.4 + jubin OpenStreetMap** (`public/punchku/vendor/leaflet/`, SRI rasmi disahkan; dimuat hanya apabila tab Admin dibuka). `pasangPeta` / `kemasPeta` / `setTitik` / `kemasKawasan` / `cariTempat` (Nominatim: peta dialihkan sahaja, pin TIDAK dipindahkan, kerana "SM Sains Kuala Selangor" mengembalikan SM Sains Banting; "KUSESS" mengembalikan sekolah yang betul). Tiada perubahan API (`VERSI` sahaja). Ujian UI 16 (seret pin dengan tetikus sebenar; `--peta` = jubin sebenar) |
| 1.63.0 | Punchku 1.0.0 (modul baharu; skrip baharu, deployment @1) | **Punchku** (permintaan pengguna; pratonton diluluskan 4 Dis 2026; nama dipilih pengguna): kehadiran guru dan staf, masuk dan keluar, pagar geografi disahkan pelayan; butiran dalam bahagian "Punchku: peraturan semasa". Jubin lalai `punchku` (+ `APP_FIREBASE`), `STATISTIK_CFG.modul` 11 modul (`ST_PERANAN.STAF`), akordion dalam `public/panduan.html`. Ujian: API 28, UI 16; portal 59 |
| 1.62.3 | PdPcku 1.3.3 | **L dan S dalam popup** (permintaan pengguna: "terus keluar pop up, pengguna cuma pilih keypad"): `tanda(id, 'l' | 'b')` → `bukaPilih` (`#modalPilih`, dalam `MODAL` supaya Esc / butang Kembali telefon menutupnya; tekan latar juga menutup); `.pad-minit` (butang 5..`hadLewat`, dikumpulkan mengikut waktu yang ditanda lewat (`waktuLewat`), `.cadang` + label "sekarang" daripada `cadangLewat()` yang memulangkan 0 jika tiada), `.pad-sebab`; `pilihLewat(minit)` / `pilihSebab(i)` → `tetapPilihan`. **Status hanya berubah apabila satu butang ditekan** (Batal = tiada perubahan; tiada lagi nilai lalai senyap). Pilihan sebaris `.lewat-pilih` / `.sebab-pilih` dibuang; ringkasan `small.lwt` / `small.sbb` di bawah nama. Tiada perubahan API. Ujian UI 27 |
| 1.62.2 | PdPcku 1.3.2 | **Ejaan jenama PdPcku** (permintaan pengguna: huruf c kecil, seperti "PdPc"): semua kemunculan ejaan lama "PdPCku" dalam repo diganti (antara muka, `.gs`, PDF, manifest, panduan, statistik, dokumen, ujian; termasuk entri lama log ini). Pengecam tidak berubah (`pdpcku`, `Pdpcku.gs`, `PDPCKU_CFG`, `PC_*`). Jubin: `namaLama: ["PdPCku"]` + `versiPenerangan` 3 supaya "Kemas kini penerangan" menamakan semula jubin dalam Firestore. `PC_NAMA_BUKU_LAMA`: `muatAwal` oleh admin menamakan semula fail Sheet rekod jika masih bernama lalai lama (cuba-tangkap). Tajuk projek Apps Script ("MyKUSESS PdPCku API") hanya boleh ditukar oleh pengguna dalam editor. **Jangan tulis "PdPCku" lagi** kecuali dalam dua pemalar nama lama itu. Ujian API 51 |
| 1.62.1 | PdPcku 1.3.1 | **Kepentingan menggunakan PdPcku** dalam `lukisPanduan()` (kumpulan Pengenalan, ikon baharu `perisai`; tiga kumpulan: kepada guru / murid / pihak sekolah; ayat formal mengikut permintaan pengguna: eviden guru masuk kelas, tanggungjawab memastikan keberadaan murid, perlindungan guru jika berlaku insiden). Panduan admin: cap masa (`Masa Rekod` = simpanan pertama, `Dikemas Kini` = simpanan terakhir). Tiada perubahan API. Belum dibuat: memaparkan masa rekod dalam laporan harian / PDF (ditawarkan kepada pengguna) |
| 1.62.0 | PdPcku 1.3.0 | **Murid lewat masuk kelas** (permintaan pengguna: tempoh setiap 5 minit; waktu pertama sesi sahaja lewat, kecuali murid tiba selepas waktu berikutnya bermula): status `l` dalam `Catatan` dengan `m` (minit, dibundarkan kepada gandaan `PC_LANGKAH_LEWAT`, had `hadLewat_` = tempoh sesi − 5); `statusHari_` menanda `l` hanya pada waktu yang `lewatPada_`; `analisis_` → `l`, `lewat[]` (`h` termasuk lewat); lajur ke-22 `Bil Lewat` (bacaan ringan membaca 3 lajur ekor); `bukaSesi` → `hadLewat`, `jam`; `hitungHarian_` → `ringkas.lewat`, perhatian `jenis: 'lewat'` + `minit`; `hitungMingguan_` → `lewat[]`, `ringkas.lewat/kaliLewat`, `kelas[].lewat`; PDF: sel `L`, jadual murid lewat. Antara muka: butang L keempat (40 px di bawah 380 px), `.lewat-pilih` (select minit, lalai = jam pelayan − mula sesi), kad `#lpLewat`. `versiPenerangan` jubin PdPcku 2. Ujian API 50, UI 27 |
| 1.61.1 | PdPcku 1.2.1 | **Panduan lengkap** (permintaan pengguna): `lukisPanduan()` ditulis semula dalam bahagian berkumpulan (Pengenalan, Merekod kehadiran, Membetulkan rekod, Laporan, Lain-lain, Untuk admin (admin sahaja)); nilai seperti bilangan waktu dan `hariBelakang` diambil daripada `D`; akordion PdPcku baharu dalam `public/panduan.html` (bahagian guru). Tiada perubahan API (`VERSI` sahaja). Apabila ciri PdPcku berubah, kemas kini kedua-dua panduan. Ujian UI 26 (panduan: ≥ 16 bahagian, tajuk wajib, tiada limpahan 360 px, admin melihat "Untuk admin") |
| 1.61.0 | PdPcku 1.2.0 | **Sesi saya, guru ganti, catatan guru** (permintaan pengguna): API `senaraiSesi`; lajur baharu `Guru Diganti` dan `Nota Guru` di hujung `PC_HDR_SESI` (tab lama dilengkapkan oleh `tab_`); `simpanSesi` menerima `ganti`, `nota`; laporan harian / PDF memaparkannya; antara muka `SS`, `lukisSesiSaya`, `#butiranSesi` |
| 1.60.1 | PdPcku 1.1.1 | PDF harian (permintaan pengguna, kelas bergabung): `hitungHarian_` memulangkan `murid[].sub` (singkatan mata pelajaran murid itu pada waktu yang `kod` = `+`) dan `sesi[].kod`; `htmlHarian_` menulisnya di bawah tanda dan menambah jadual "Sesi yang direkod" |
| 1.60.0 | PdPcku 1.1.0 | **Rehat dan makan berbeza mengikut tingkatan** (maklum balas pengguna: rehat Tingkatan 1–3 dan 4–5 tidak sama): `aras_`, `jenis_`, `sahWaktu_`; `waktu[i].j2`; antara muka `arasBorang`, `jenisBorang`, `betulkanWaktu`, borang Murid → Waktu → Mata pelajaran, admin `#adJenisSenarai` |
| 1.59.0 | PdPcku 1.0.0 (modul baharu; skrip baharu, deployment @1) | **PdPcku** (permintaan pengguna; pratonton diluluskan 4 Dis 2026; nama dipilih pengguna): kehadiran murid dalam kelas setiap waktu PdPc, kelas bergabung / kumpulan gabungan, laporan harian dan mingguan + PDF, 16 waktu (1 rehat, 1 makan) boleh ditetapkan admin. Jubin lalai `pdpcku` (+ `APP_FIREBASE`), `STATISTIK_CFG.modul` kini 10. Butiran dalam "PdPcku: peraturan semasa" |
| 1.58.0 | Kelasku 3.13.0 | **Butang Lepaskan kelas** (permintaan pengguna): API admin `lepasKelas(idRuang, kelas)`, `senaraiRuang_()` (+ `tahun`, `dilepas`), `ruang.dilepas` dalam `muat_`; antara muka `lukisRuang`, `lepasKelas(btn)`, makluman `#kelasDilepas`. Butiran dalam "Kelasku: peraturan semasa" |
| 1.57.0 | Kelasku 3.12.0 | **Satu kelas, satu ruang** (permintaan pengguna selepas bertanya apa jadi jika dua guru memilih kelas yang sama): `kelasDiambil_`, `tandaDiambil_`, `wajibKelasBebas_` (`KELAS_DIAMBIL`) dalam `sediaRuang`, `tukarKelas`, `mulaTahunBaharu`; `muatAwal` dan `senaraiKelas(tahun)` memulangkan `guru` pada kelas yang sudah diambil; antara muka `butangKelas` (`.diambil`), `notaDiambil`; laporan admin `kelasBerganda`, `#lpGanda`, cip `.ganda`. Butiran dalam "Kelasku: peraturan semasa" |
| 1.56.0 | Wardenku v3.18.0 (cabang `mykusess` `5959b8e`) | **Tab Jadual Outing/PB direka semula** (cadangan 1 hingga 5 diminta pengguna, pratonton diluluskan): butiran dalam bahagian "Outing / PB: tab Jadual". Alat `tests/wardenku/tangkap-laman.js`; blok ujian "Tab Jadual" |
| 1.55.5 | Wardenku v3.17.3 (cabang `mykusess` `39aace4`) | **Pembetulan tarikh tab Rekod** (laporan pengguna: "kelakuan aneh apabila butang tarikh ditekan"; diulang dengan API tiruan berkelewatan 1.5 s). (1) `<input type=date>` menghantar `input` + `change` setiap kali nilainya lengkap, termasuk di tengah menaip (digit pertama tahun = `0002-…`), dan `rekodLukis` dahulu mengganti kotak itu: kini `rekodTarikhUbah` (nyahlantun 500 ms, `oninput` + `onchange`), `rekodTarikh` mengabaikan tarikh di luar `rekodJulat()`, dan `rekodLukis` hanya mengganti `#rkBawah` (kawalan `#rkKawalan` kekal). (2) `rekodTogol` mengabaikan tekanan semasa `memuatHari[t]`. (3) `rekodLukisHari(t)` mengganti satu `.rk-kump` sahaja. Anak panah = SVG sebaris. **Jangan lukis semula kotak carian / tarikh semasa pengguna berada di dalamnya.** |
| 1.55.4 | Wardenku v3.17.2 (cabang `mykusess` `df538ed`) | **Paparan kamera Imbas Kad Murid dikecilkan** (laporan pengguna dengan tangkapan skrin iPhone: video potret ±460 × 615 px menolak mesej imbasan dan butang ke luar skrin): `#qrReaderBox` `max-width:240px` di tengah, `qrbox` 180 (dahulu 200), `#qrErrorBox` dipindah ke bawah kamera. Tiada `aspectRatio` dalam konfigurasi html5-qrcode (dokumentasinya memberi amaran video mungkin tidak muncul) dan tiada `object-fit` (pemetaan petak imbasan html5-qrcode mengandaikan seluruh bingkai dipaparkan). Ujian hanya meniru video 3:4; kamera sebenar tidak dapat diuji di sini |
| 1.55.3 | Wardenku v3.17.1 (cabang `mykusess` `8ed4b04`) | **Logo header gaya modul** (permintaan pengguna: seragam dengan modul lain): dua SVG sebaris `.logo-modul` 44 px (viewBox 64, garisan `currentColor` 2.3, lencana bulat di (46,46) r 12 berisi `#E0A526` bersempadan `#0E5A8A`): `#logoWardenku` (asrama + semak) dan `#logoOuting` (pintu + anak panah; dipaparkan apabila `modTerus()`), ditukar dalam `renderRoleIndicator`. `.brand-logo` + ikon Iconify dibuang daripada header `index.html`, `panduan.html`, `pengenalan.html` |
| 1.55.2 | Wardenku v3.17.0 (cabang `mykusess` `0130cc2`) | **Medan taip ID kad dibuang** (permintaan pengguna: ID kad MyKusess hanya wujud sebagai kod QR, murid tidak tahu teksnya): `#kpId` / `sahkanIdManual` dibuang daripada `kenalPastiHtml`; `#qrManualId` / `submitManualId` dibuang daripada `openScanModal` (keputusan Claude: sebab yang sama). Tinggal: Imbas Kad Murid (kamera / muat naik gambar → `handleScanResult`) dan Log masuk Google (DELIMA). `murid_cari` Apps Script kekal. **Jangan tambah semula medan taip ID.** |
| 1.55.1 | Wardenku v3.16.1 (cabang `mykusess` `052d50a`) | **Penerangan ringkas tab Permohonan dan Makluman** (permintaan pengguna: murid dan ibu bapa tidak faham beza kedua-duanya; sebelum dikenal pasti kedua-dua tab hanya memaparkan kad Kenal Pasti yang sama): `PORTAL_TERANG`, `portalTerangHtml(tab)`, `kenalPastiHtml(tab)`, `.portal-terang`; `pemohonToggleHtml(label)` → "Dimaklumkan oleh" pada tab Makluman. Selepas murid dikenal pasti, nota sedia ada dalam borang yang dipaparkan |
| 1.55.0 | Wardenku v3.16.0 (cabang `mykusess` `a12e506`), e-Outing 1.1.0 (deployment @2) | **Tab Rekod mengikut tarikh + carian** (permintaan pengguna): API `rekod` memulangkan `hari` [{t, bil}], `tarikh` (satu tarikh / terkini), `nama` (jika `{nama: true}`); `q` kekal berhalaman. Antara muka: `rk.mod` (`hari` / `cari` / `tarikh`), `rekodTogol`, `rekodMuatHari`, `rekodCadang` / `rekodPilihNama`, `rekodTarikh`, `rekodSemua`. Tab Rekod dipindah ke antara Makluman dan Jadual. `NAMA_TERUS` = "Outing dan Pulang Bermalam". Jubin lalai `eouting`: `nama` "Outing / PB" (nama yang pengguna sudah tetapkan dalam Firestore), `namaLama` ["e-Outing"], `versiPenerangan` 3 |
| 1.54.1 | Wardenku v3.15.1 (cabang `mykusess` `a26429d`) | Tab Rekod: tanpa imbasan masuk → "Belum masuk" hanya jika `dK` ≥ semalam, selainnya "Tiada rekod masuk" (log `eoutingUji` pengguna: 1,095 daripada 6,838 rekod tiada imbasan masuk) |
| 1.54.0 | Wardenku v3.15.0 (cabang `mykusess` `92dc0ec`), e-Outing 1.0.0 (skrip baharu, deployment @1) | **Tab Rekod dalam e-Outing** (permintaan pengguna: rekod outing dan balik bermalam daripada tab Kehadiran; guru semua rekod + carian murid; murid log masuk dan melihat rekod sendiri): `apps-script/eouting/Eouting.gs` (`rekod`), antara muka dalam repo Wardenku (`renderPortalRekod`, `rk`, `REKOD_URL`, `?buka=rekod`). Butiran: bahagian "e-Outing: tab Rekod". Ujian `tests/eouting/uji-api.js` (17), blok "Tab Rekod" dalam `tests/wardenku/uji-terus.js` |
| 1.53.1 | Wardenku v3.14.1 (cabang `mykusess` `50b9980`) | **Tiada jubin Murid & Ibu Bapa dalam laman utama Wardenku di MyKUSESS** (permintaan pengguna: sudah ada jubin e-Outing): `renderLanding` membuang `'pelajar'` daripada `order` apabila `DALAM_PORTAL`; di akar domain (`wardenkusess.web.app`) jubin itu kekal. Jubin lalai `wardenku`: penerangan untuk staf (`versiPenerangan` 3), `pengguna` "Guru, Warden, Pentadbir" (medan `pengguna` jubin Firestore tidak ditukar oleh Kemas kini penerangan) |
| 1.53.0 | Portal | **Jubin Wardenku dalam MyKUSESS, seperti Guruku** (permintaan pengguna): `url` jubin lalai `wardenku` = `wardenku/`; `wardenku` ditambah ke `APP_PINDAH` (nota + butang **Buka Wardenku dalam MyKUSESS** dalam Admin → Jubin selagi jubin Firestore masih `https://wardenkusess.web.app`; alamat lama → `urlLama`). Tiada perubahan kod Wardenku. Ujian: satu ujian baharu dalam blok "Jubin e-Outing" |
| 1.52.0 | Portal + Wardenku v3.14.0 (repo Firebase-e-Outing-KUSESS, cabang `mykusess` `d38537c`) | **Jubin e-Outing** (permintaan pengguna: ibu bapa / murid terus membuat permohonan dan makluman dari MyKUSESS tanpa masuk ke Wardenku): salinan Wardenku di `public/wardenku/` (`tools/salin-modul.js wardenku`); jubin lalai `eouting` → `wardenku/?buka=permohonan`; `eouting` dalam `APP_FIREBASE` (butang Tambah jubin). Jubin `wardenku` TIDAK diubah (masih `https://wardenkusess.web.app`, belum dalam `APP_PINDAH`). Butiran: bahagian "Wardenku dan e-Outing dalam MyKUSESS". Ujian `tests/wardenku/uji-terus.js` (13) + blok "Jubin e-Outing" dalam `tests/portal/uji-ui.js` |
| 1.51.0 | Portal | **Butang muat semula + muat semula automatik** (permintaan pengguna: web app iOS di Home Screen tiada cara memuat semula; tanpa ini pop-up pengumuman tidak muncul selagi app tidak ditutup): bahagian MUAT SEMULA dalam `public/index.html`. `#btnSegar` (`.hdr-btn`, SVG sebaris) dalam `.top-bar` → `muatSemula()` = `location.reload()` (fail portal `no-cache` + service worker rangkaian dahulu, jadi reload = versi terkini; hash tab dikekalkan). `semakSegar()` pada `visibilitychange` (kelihatan) dan `pageshow` `persisted`: jika `tersorokSejak` ≥ `SEGAR_AUTO_MINIT` (30) → `muatSemula(true)`. **Tidak automatik** jika luar talian, `state.tab` ialah `admin` atau `kad`, atau `adaIsianBelumSimpan()` (nilai medan ≠ nilai asal dalam `#app` / `.pw-latar`); butang manual pula `confirm` dahulu. Belum diuji pada iPhone sebenar. Modul lain tidak disentuh. Ujian: blok "Muat semula" dalam `tests/portal/uji-ui.js` (6 ujian) |
| 1.50.0 | Portal | **Pop-up pengumuman** (permintaan pengguna: "flash screen" untuk pengumuman sangat penting; admin menetapkan tempoh paparan dan masa nyahaktif): medan dokumen `info` `flash` (boolean), `flashSaat` (saat; 0 = sehingga ditutup; pilihan `FLASH_SAAT`), `flashHingga` (ms). `flashAktif(m)`, `paparFlash()` dipanggil sekali pada penghujung blok MULA selepas `muatInfo()` (tiada bacaan Firestore tambahan); `popup(html, 'jubin flash')`, kiraan undur `#flBaki`, tertutup sendiri; tidak menggantikan popup lain yang sedang terbuka. Pengguna boleh menutupnya lebih awal (keputusan Claude; pengguna belum diminta mengesahkan). `adminInfo`: `#iFlash`, `#iFlashPilihan`, `#iFlashSaat`, `#iFlashHingga` (`datetime-local`, waktu peranti; `masaTempatan`, `flashLalai` = 3 hari); `simpanInfo` menolak masa nyahaktif yang bukan akan datang. `.tag-flash` pada kad admin sahaja. Pop-up hanya dalam portal, bukan dalam modul. `.check input` kini `flex:0 0 18px`; `input[type=datetime-local]` digayakan seperti input lain. Ujian: blok "Pop-up pengumuman" dalam `tests/portal/uji-ui.js` (10 ujian) |
| 1.49.7 | Guruku V1.55 (repo HadirKUSESS `2360012`) | **Rangka seragam dengan modul lain** (permintaan pengguna, pratonton diluluskan; tab dua baris atas pilihan pengguna): kepala laman `.top-bar-dalam` pada enam halaman, `js/rangka.js` (log keluar + lajur bar tab `--tab-cols` / `--tab-cols-m`), `.tabs` grid gaya modul. Ujian `tests/guruku/uji-rangka.js` |
| 1.49.6 | Guruku V1.54 (repo HadirKUSESS `8c400f9`) | **Hantar MOEIS tanpa borang** (permintaan pengguna): borang Tingkatan / Kelas / fail dibuang, penghantaran hanya melalui popup kotak kelas; `#moeis-folder` di bawah `#moeis-status`. Pengguna dimaklumkan bahawa kelas hijau tidak lagi boleh menghantar semula dari Guruku |
| 1.49.5 | Guruku V1.53 (repo HadirKUSESS `0e1dfac`) | **Hantar MOEIS** (permintaan pengguna): butang ‹ › pada Bulan (`alihBulan`); kotak kelas yang belum dihantar ialah butang yang membuka popup `#mo-pop` (pilih PDF → `hantarPdf`); kotak hijau `div` tanpa klik; borang atas dikekalkan untuk hantar semula. Ujian `tests/guruku/uji-moeis.js` (Apps Script dipintas). Ujian Guruku kini membaca versi daripada `index.html` |
| 1.49.4 | Guruku V1.52 (repo HadirKUSESS `cbd3bba`) | **Fon PDF**: Fredoka (tajuk) + Quicksand (teks lain) dalam kesemua lapan PDF; PDF 3K "Laporan Semakan" (permintaan pengguna, selepas pratonton diluluskan); `fon/` disalin dan dicache 30 hari; `tests/guruku/uji-pdf.js` |
| 1.49.3 | Guruku V1.51 (repo HadirKUSESS `916ca8b`) | Jubin `#btn-guru` pada Dashboard Guruku: "Guru" → **"Guru / GB"** (permintaan pengguna); Panduan Guruku dikemas kini; peranan dan halaman tidak berubah |
| 1.49.2 | Guruku V1.50 (repo HadirKUSESS `2bfc3e3`) | **Rubrik 3K baharu** (permintaan pengguna, daripada gambar Borang Semakan Item 3K Kelas 2026): `js/threek-rubrik.js` dengan rubrik bernombor (1 = 9 item / 65 markah, 2 = 3 item 50 + 40 + 10); rekod `threeK` menyimpan `rubrik`, rekod tanpa medan itu = rubrik 1; papan markah memilih tahap dahulu bagi item lebih 20 markah; PDF dua baris setiap item. Ujian: `tests/guruku/uji-3k.js` + `tests/guruku/firebase-tiruan.js` |
| 1.49.1 | Portal | **Butang Masuk sentiasa kelihatan dalam popup jubin** (permintaan pengguna: penerangan terlalu panjang pada telefon): `popup(html, 'jubin')` → `.pw-kad.jubin` flex lajur, hanya `.pw-penerangan` bergulung (bayang gulung); `.pw-kad` `max-height:min(90dvh, 100%)`. Penerangan 12 jubin lalai diringkaskan (≤ 270 aksara, diuji; `versiPenerangan` dinaikkan). **Penerangan jubin mesti kekal pendek**: dua perenggan (fungsi utama; cara log masuk), butiran dalam Panduan app |
| 1.49.0 | Statistik 2.0.0 | **Anggaran Firestore oleh portal** (pilihan pengguna selepas Cloud Monitoring ditolak kerana tiada pengebilan): `fsKiraDb`, `fsCatat`, `fsHantar` dalam portal; `catat` (terbuka) + `firestore` (admin) dalam skrip, simpanan `FS_` / `FK_`; kod Cloud Monitoring dan skop `monitoring.read` dibuang; `STATISTIK_CFG.konsol` menggantikan `editor` / `akaun` |
| 1.48.1 | Statistik 1.0.1 | Log `statistikUji` pengguna: skrip berjalan sebagai `g-03355699@moe-dl.edu.my`, projek kuota `mykusess` ditolak, cubaan tanpa pengepala gagal dalam projek tersembunyi skrip (`542079212138`). `ambilSiri_` kini melaporkan penolakan pertama (`tolakProjek`); `petunjukIam_()` + `ST_PAUTAN_IAM`; portal: `STATISTIK_CFG.akaun`, pautan editor dengan `authuser` |
| 1.48.0 | Statistik 1.0.0 (skrip baharu), Kelasku 3.11.0, Jadualku 1.4.0, e-Relief 1.10.0, e-Booking 1.1.0, Wargaku 1.5.0, Takwimku 1.3.0, ID DELIMa 1.1.0, PBDku 2.2.0, SiDIA 2.4.0 | **Admin → Statistik** (permintaan pengguna: bacaan harian Firestore + statistik penggunaan): blok `st*_` + API `statistik()` dalam sembilan skrip; `apps-script/statistik/Statistik.gs` (`firestore(segar)` membaca Cloud Monitoring); portal: segmen Admin `statistik`, `STATISTIK_CFG`, `ST`, `muatStatistik`, `stKadFirestore`, `stKadModul`, `adminStatistik`, kelas `.st-*`. Peraturan: bahagian "Statistik" di bawah |
| 1.47.0 | Portal | **Makluman tab Info boleh diubah** (permintaan pengguna): `state.infoEdit`, `ubahInfo(id)`, `batalInfo()`, `simpanInfo()` (`update` dengan `diubah` / `diubahOleh`; `tarikh` kekal kecuali `#iBaharu` ditanda); `kadInfo(m, admin)` mesti dipanggil `map(m => kadInfo(m))` (dahulu `map(kadInfo)` menghantar indeks sebagai `admin` dan butang Padam terpapar kepada umum) |
| 1.46.0 | Kelasku 3.10.1, Jadualku 1.3.1, e-Relief 1.9.4, e-Booking 1.0.5, Wargaku 1.4.1, SiDIA 2.3.1, PBDku 2.1.2, ID DELIMa 1.0.2 | **Akaun bertanda TPS (telah pindah sekolah) disekat** (permintaan pengguna): `tps_()` dalam setiap skrip; guru = perkataan TPS pada NAMA UsersGuru (`guruIkutEmel_` memulangkan null, `guruPindah_` untuk mesej; SiDIA: `tolakGuruLuar_` / `akaunGuru_`); murid = TPS pada Kelas / Tahap/Tgkt / nama (`murid_` Jadualku → `{pindah: 1}`, `cariMuridIkutEmel_` PBDku, `padanMurid_` ID DELIMa); sebab `PINDAH` di antara muka |
| 1.45.0 | Jadualku 1.3.0 | **Tahun jadual untuk murid** (permintaan pengguna: elak murid mendapat jadual 2027 sebelum tab `Users` dikemas kini): tetapan `tahunMurid` (lalai `JW_TAHUN_MULA` 2026); `versiSemasa_(versiAda, t, tahunMaks)`; `kelaskan_(…, tahunMaks)`; murid kekal pada versi terkini dalam had tahun, guru tidak terjejas; `out.tahunMenunggu` (murid), `out.murid` (admin); `#jalurMurid`, `kadTahunMurid` |
| 1.44.0 | Kelasku 3.10.0 | **Kunci tahun baharu** (permintaan pengguna: APDM belum dikemas kini untuk 2027): `tahunDibuka_()` = `KL_ADMIN.tahun`, lalai `KL_TAHUN_MULA` (2026); `mulaTahunBaharu` dan `simpanTetapan` menolak tahun selepas itu (`TAHUN_DIKUNCI`); ruang baharu bermula dengan tahun dibuka, bukan tahun kalendar; tab Admin → Tetapan → Tahun persekolahan (Buka tahun / Kunci semula); `muat_()` memulangkan `tahunDibuka` |
| 1.43.1 | Kelasku 3.9.1 | Antara muka **Import Kelasku lama** dibuang (permintaan pengguna: hanya admin pernah menggunakan Kelasku lama); `semakLama` / `importLama` kekal di pelayan tanpa antara muka sehingga pengguna mengesahkan importnya lengkap, kemudian boleh dibuang bersama ujiannya |
| 1.43.0 | Kelasku 3.9.0 | Tab **Admin** (permintaan pengguna: tetapan dan laporan): laporan Yuran ikut kelas, Ikut jenis yuran, Kutipan (RM), Penggunaan; Tetapan admin `KL_ADMIN` (Akses laporan = `pelapor`, kadar dan jenis yuran permulaan untuk ruang baharu, senarai ruang guru); admin dikenali melalui ID DELIMa juga; ringkasan `KL_L_` v2 (amaun + penggunaan) |
| 1.42.0 | Kelasku 3.8.0 | Laporan yuran semua kelas untuk admin MyKUSESS (permintaan pengguna): `laporanYuran(sejak)` memulangkan BILANGAN murid mengikut status bagi setiap kelas setiap ruang; ringkasan `KL_L_<id ruang>` ditulis oleh `muat_()`; `kiraLaporanRuang_` membaca Sheet ruang lain secara baca sahaja (`BACA_SAHAJA_`); antara muka `#vLaporan` (tab Laporan untuk admin, susunan, Kira semula berperingkat, Cetak) |
| 1.41.0 | Portal | Penerangan popup semua jubin ditulis semula (`APPS_LALAI`, `versiPenerangan` dinaikkan) + `PENERANGAN_LAIN` untuk jubin ciptaan admin (`extapp`, `telegram`, `infomurid`, `kusessappv2`); Admin → Jubin → **Kemas kini semua penerangan** (`kemasSemuaPenerangan`) |
| 1.40.0 | Takwimku 1.2.0 | Kalendar kelima **Pentadbiran** (ungu); `versiPenerangan` jubin Takwimku 2 |
| 1.39.0 | Jadualku 1.2.0 | Versi lama untuk rujukan (permintaan pengguna: `2027 V1.00` dalam folder yang sama): senarai **Versi** + jalur peringatan; tetapan `versiLama` (semua / guru / tiada); `muatAwal(segar, versi)`, `fail(id, versi)`; `versiPenerangan` jubin 2 |
| 1.38.0 | Jadualku 1.1.0 | Admin memilih jadual yang tidak dipaparkan: tetapan `sorok` + kad **Jadual yang disorok** (carian, penapis jenis, sorok / papar semua dalam senarai). Permintaan pengguna selepas melihat 55 bilik (25 daripadanya `BILIK KELAS …`) |
| 1.37.2 | Jadualku 1.0.2 | `jadualkuUji` meminta kebenaran yang belum diberi (`mintaKebenaran_`: `ScriptApp.requireAllScopes` + pautan dalam log); berhenti dengan arahan jika kebenaran Sheet tiada |
| 1.37.1 | Jadualku 1.0.1 | Pembetulan: skop Sheet `spreadsheets.readonly` ditolak oleh `SpreadsheetApp.openById` (senarai guru dan murid tidak terbaca; 62 fail guru "perlu semakan"). Skop kini `spreadsheets`; amaran `amaranGuru_` untuk admin; fail guru tidak ditanda apabila senarai guru tidak terbaca |
| 1.37.0 | Jadualku 1.0.0 (modul baharu) | Jadual waktu guru, kelas, bilik dan induk daripada PDF dalam satu folder Drive; jenis daripada nama fail; murid melihat kelas sahaja, guru semua; pemapar dengan zum / putar / sebelum-selepas; semat; tab Admin (folder, versi, capaian murid, padanan nama fail) |

**Jubin hidup (Firestore)**: jubin `jadualku` dan `punchku` sudah ditambah (Jadualku dan Punchku disahkan berfungsi oleh pengguna, 4 Dis 2026; dicatat oleh sesi awan, commit `6f7fb2e`). Guruku sudah menghala ke `guruku/` (ujian pengguna pada iPhone lulus). Satu jubin utama
`extapp` dengan sub-jubin Telegram, Infomurid dan KusessAppV2, dicipta oleh pengguna: ciri jubin utama berfungsi dengan Firestore
sebenar. Wardenku masih `https://wardenkusess.web.app`.

**Keputusan pengguna 2 Dis 2026** (jangan tanya lagi): PDF penggantian tanpa tarikh dalam nama fail kekal pada tarikh ia dimuat naik;
kumpulan dalam paparan Semua (tab Penggantian) bermula tertutup apabila lebih 10 kelas; senarai guru yang mengganti dalam Analisis penggantian
kelihatan kepada semua guru; e-Relief boleh menyimpan salinan terakhir `muatAwal` dalam peranti; fail `.md` Guruku ditutup daripada umum.

**Menunggu pengesahan pengguna (daripada kerja 2 Dis 2026)**:
- **Jadualku: DISAHKAN BERFUNGSI DAN DIUJI oleh pengguna (4 Dis 2026).** Catatan di bawah ialah sejarah; butiran "masih belum disahkan"
  hanya relevan jika masalah timbul.
- **Jadualku 1.0.0** (dibina 2 Dis 2026 selepas pratonton reka bentuk dipersetujui; pratonton dan penjananya dalam
  `tests/out/reka-bentuk/jadualku/`, tidak dijejak git). Pengguna sudah membenarkan v1.0.0, menambah jubin dan menetapkan folder (tangkapan
  skrin tab Admin, 2 Dis 2026: folder terbaca, 62 fail guru bernama `… BIN / BINTI …`). v1.0.0 gagal membaca Sheet (skop readonly), dibaiki
  dalam v1.0.1. Pengguna Run `jadualkuUji` v1.0.1 (3:42 ptg): tiada tetingkap kebenaran muncul dan Sheet masih tidak terbaca (granular
  consent), jadi v1.0.2 menambah `mintaKebenaran_`. **Pengguna perlu Run `jadualkuUji` v1.0.2 dan membenarkan semua akses**; kemudian minta
  log itu semula. **Log sebenar 2 Dis 2026 (tanpa senarai guru)**: folder "PDF Jadual", 141 PDF, semuanya `2026 V4.16`, melalui Drive REST;
  25 kelas (`1 BERLIAN DLP` … `5 NILAM DLP`: T1–T3 BERLIAN DLP, T4–T5 NILAM DLP); 3 induk (`INDUK BILIK`, `INDUK GURU`, `INDUK KELAS`); 55
  bilik, termasuk 25 `BILIK KELAS <tingkatan> <kelas>` (bilik darjah sebagai bilik), `BENGKEL RBT1`–`3`, `BILIK ADD MATH`, `DEWAN MAKAN A`,
  dan nama tanpa tanda yang diteka (`CHOI HAE HYUNG` = guru, `DATARAN GEMILANG` = tempat); 58 fail guru dengan BIN / BINTI / BT, ada yang
  berawalan gelaran (`EN MOHD FAIROL ANUAR BIN HASSAN`, `… BIN HAJI AHMAD`). **Masih belum disahkan**: bilangan
  fail mengikut jenis; nama fail bilik dan jadual induk sebenar (tangkapan skrin pengguna hanya menunjukkan fail kelas dan guru:
  `2026 V4.16 4 NILAM DLP.pdf`, `2026 V4.16 AYU DALILA BT KASIM.pdf`), jadi kata kunci bilik / induk ialah tekaan dan fail tanpa tanda
  jatuh ke Bilik (diteka); fail guru yang tidak sama dengan UsersGuru; kelas murid dalam tab `Users` (nilai sebenar lajur `Kelas`, cth
  sama ada `NILAM` atau `NILAM DLP`) lawan fail kelas; sama ada versi `V4.16` memang lebih baharu daripada `V4.9` (dibanding mengikut
  bahagian nombor). Saiz dan orientasi PDF sebenar (A4 / A3) tidak diketahui: pemapar diuji dengan PDF A4 melintang rekaan sahaja.
  Belum diuji pada iPhone / Android sebenar. Keputusan pengguna: murid melihat semua kelas atau kelas sendiri = tetapan admin (lalai
  semua kelas); semua fail dalam satu folder, dibezakan oleh nama fail; senarai semat disimpan dalam peranti.
- **ID DELIMa** (dibenarkan oleh pengguna pada 2 Dis 2026; log `delimaUji` v1.0.1 diterima): Sheet bernama "DataKehadiran"; tab `Users`
  1 769 baris (`Nama`, `Emel`, `Tahap/Tgkt`, `Kelas`; TIADA No. KP), 730 murid ada ID DELIMa; tab `APDM` 726 murid (`NAMA`,
  `NO. PENGENALAN`, semua 12 digit). **719 daripada 730 murid boleh memohon** melalui nama yang sama dalam `APDM`; 11 tidak (bekas murid
  atau ejaan nama berbeza antara dua tab; pengguna dimaklumkan: betulkan ejaan dalam Sheet), 0 nama berulang. `UsersGuru` 123 guru, lajur
  telefon `NoTelefon`, 87 boleh memohon. Jubin `delima` sudah ada dalam Firestore; API hidup disahkan. Masih menunggu: satu permohonan
  sebenar hujung-ke-hujung (mohon → lencana → Tandakan selesai). Jangan longgarkan padanan nama tanpa berbincang dengan pengguna: nama
  ialah satu-satunya pengikat No. KP kepada ID DELIMa.
- **Belum disahkan dengan data sebenar** (pembantu tidak boleh membaca Sheet / Drive; minta log daripada pengguna):
  - **TPS = telah pindah sekolah** (disahkan pengguna, 2 Dis 2026, daripada log `jadualkuUji`): guru yang sudah berpindah atau bersara
    ditulis dengan awalan TPS pada NAMA dalam UsersGuru (cth `TPS JUNAIDAH BINTI ABDULLAH`). Murid yang sudah berpindah berada dalam kelas
    `TPS` (cth `3 TPS`; 39 murid) dengan tingkatan asal. **Sejak v1.46.0 akaun bertanda TPS tidak boleh log masuk** (permintaan pengguna):
    setiap skrip ada `tps_(teks)` (perkataan penuh TPS, tanpa mengira huruf; `LATPSAH` tidak sepadan). Guru: `guruIkutEmel_` memulangkan
    null dan `guruPindah_` memberi mesej / sebab `PINDAH` (Kelasku, Jadualku, e-Relief, e-Booking, Wargaku); SiDIA: `akaunGuru_` dan
    `tolakGuruLuar_` (semua domain; tab PENGGUNA dan admin tambahan tetap diutamakan; emel yang sama pada baris TPS dan baris semasa =
    baris semasa). Murid: `murid_` Jadualku (`{pindah: 1}` hanya jika SEMUA baris ID itu TPS; kunci cache `jw_m2_`), `cariMuridIkutEmel_`
    PBDku (admin masih boleh membuka laporan), `padanMurid_` / `padanGuru_` ID DELIMa (dijawab TIDAK_SEPADAN). Barisnya kekal dalam Sheet
    dan senarai nama (cth pilihan guru e-Relief, padanan fail Jadualku) TIDAK ditapis: hanya log masuk yang disekat. **Modul baharu yang
    membaca UsersGuru / Users mesti menyalin semakan ini.** Belum diliputi: Guruku dan Wardenku (repo lain), Ganti Kad (`KadMyKusess.gs`,
    ditampal sendiri oleh pengguna), Takwimku (pentadbir mengikut emel), murid SiDIA melalui PIN pengawas.
    Kaunselor (cth MAIZIRA BINTI MAKHTAR, NOR ALWANI BINTI SULAIMAN) memang tiada jadual waktu. Fail jadual `CHOI HAE HYUNG` ialah guru luar
    yang tidak menggunakan MyKUSESS: bukan ralat padanan.
  - **Eksport Wargaku**: tajuk sebenar lajur jantina dan rumah sukan dalam tab `Users` tidak diketahui (dikesan daripada tajuk; jika tiada,
    fail dijana tanpa lajur itu dan mesej menyatakannya; admin memilih lajur dalam Admin → Peranan lajur). Minta baris log "Eksport senarai
    kelas" daripada `wargaUji`. Fail Excel belum dibuka dalam Microsoft Excel sebenar (disahkan dengan openpyxl sahaja).
  - **Kelajuan**: kesan sebenar belum diukur. Minta baris log "Cache senarai guru" daripada `ereliefUji` / `ebookingUji` / `wargaUji`
    (mengesahkan senarai guru muat dalam cache) dan nilai `ms` permintaan `exec` bagi `muatAwal` (Chrome → F12 → Network).
  - **Guru ganti tanpa butang WhatsApp** (pengguna bertanya tentang seorang guru, 2 Dis 2026; pengguna kata "sudah" semak tetapi tidak
    menyatakan puncanya): `ereliefUji` v1.9.3 kini menyenaraikan NAMA guru ganti yang tidak sama dengan UsersGuru, guru tanpa nombor sah
    dan nama dengan lebih satu baris. Minta log itu jika soalan ini timbul lagi. `nomborWs_` hanya memecah dua nombor pada `/ , ;` dan "atau".
  - Aliran telefon (pemapar PDF penggantian, pilihan fail eksport Wargaku, salinan terakhir e-Relief) diuji dalam pelayar simulasi sahaja,
    belum pada iPhone / Android sebenar.
- **Kelajuan e-Relief, baki kerja**: lantai tetap Apps Script ±1.2–1.5 s setiap panggilan (diukur pada `/exec`) tidak boleh dikurangkan;
  salinan terakhir (v1.9.3) menyembunyikannya semasa app dibuka. Belum dibaiki: `cariBaris_` membaca lajur Nama dan tarikh semua baris tab
  `e-Relief` setiap kali (membesar dengan bilangan rekod; bilangan baris sebenar tidak diketahui). e-Booking dan Wargaku belum ada salinan
  terakhir dalam peranti (Wargaku sengaja tidak: data sulit).
- **Penerangan jubin dalam Firestore** (dibaca 2 Dis 2026, 4:44 ptg): 18 jubin hidup. Lapuk berbanding `config.js` v1.41.0: `guruku`,
  `kelasku` (2→3), `wardenku`, `pbdku`, `sidia`, `gantikad`, `enrolmen`, `hubungi`, `takwimku` (1→2), `jadualku` (1→2) dan jubin ciptaan
  admin `extapp`, `telegram`, `infomurid`, `kusessappv2` (`PENERANGAN_LAIN`). `erelief` (5), `ebooking`, `warga` (3), `delima` sudah terkini.
  Hanya admin boleh menulisnya: Admin → Jubin → **Kemas kini semua penerangan** (v1.41.0). Semak semula melalui bacaan awam Firestore.

**Kerja tertangguh yang lebih lama**:
0. **e-Relief 1.7 (tab Penggantian), hidup sejak 1 Dis 2026**: pengguna sudah melihat rekod sebenar dipaparkan (25 Nov 2026: 25 kelas), tetapi
   padanan nama guru ganti, nombor WhatsApp dan kalendar telefon belum disahkan. Minta pengguna menjalankan
   `ereliefUji` (log lajur tab `Penggantian` yang dikesan, bilangan nama guru ganti yang dikenali dalam UsersGuru dan bilangan guru
   yang ada nombor WhatsApp), dan menguji simpan ke kalendar pada iPhone dan Android sebenar. Nilai lajur `Status` selain `Ganti`
   belum diketahui: kini dipaparkan sebagai cip, dan sebagai teks merah jika `Guru Ganti` kosong. Dua keputusan reka bentuk disahkan pengguna pada 2 Dis 2026:
   kumpulan dalam paparan Semua bermula tertutup apabila lebih 10 kelas (`G_PANJANG`), dan senarai guru yang mengganti
   dalam Analisis penggantian kelihatan kepada semua guru. Analisis penggantian (v1.8.0) juga belum disahkan dengan Sheet sebenar.
1. **Wardenku dalam MyKUSESS** (v1.52 e-Outing, v1.53 jubin Wardenku). Belum dibuat / disahkan: (a) pengguna menekan **Buka Wardenku dalam
   MyKUSESS** (jubin e-Outing sudah ditambah); (b) ujian pengguna pada telefon sebenar di alamat baharu: ID kad, Imbas Kad, log masuk
   Google (DELIMA / ibu bapa / staf), hantar permohonan dan makluman, paparan Warden / Admin; (c) gabung cabang `mykusess` ke `master` repo
   Wardenku (**push ke `master` = deploy automatik ke `wardenkusess.web.app`**; hanya dengan kebenaran pengguna). Selagi belum digabung,
   `wardenkusess.web.app` kekal v3.13.0 dan keluaran Wardenku seterusnya mesti dibuat di atas cabang `mykusess`, bukan `master` lama.
   Peranti pondok jaga, `kiosk.html` dan `outingkusess.exe` kekal di alamat lama: `mykusess.web.app/wardenku/kiosk.html` wujud tetapi
   membukanya di situ mendaftarkan peranti baharu (ID peranti dalam localStorage terikat pada alamat).
2. **Hos lama Guruku**: pengguna memilih untuk mengemas kini hos lama (bukan melencongkannya). `gurukusess.web.app` dikemas kini
   pada 30 Nov 2026 (V1.48, kemudian V1.49) dengan `firebase deploy --only hosting:utama --project hadirkusess` dari `_migrasi/HadirKUSESS`;
   26 fail hidup disahkan sama dengan repo. Kedua-dua alamat kekal hidup: **selepas setiap keluaran Guruku, deploy kedua-duanya**
   (hos lama, kemudian `node tools/salin-guruku.js` + hosting MyKUSESS). `firebase.json` Guruku kini mengabaikan `**/*.md` pada
   kedua-dua sasaran hosting (commit HadirKUSESS `ed3a896`, 2 Dis 2026): `gurukusess.web.app/CLAUDE.md` menjawab 404.
3. **Takwimku, simpan ke kalendar**: hanya pilihan Google Calendar (pautan) dan fail .ics yang dibina. Dua cadangan belum dibina:
   fail .ics dihidang oleh API (`doGet`) supaya iPhone memaparkan "Tambah ke Kalendar" (e-Relief sudah melakukannya sejak v1.8.5:
   `icsGet_`, boleh dijadikan contoh), dan langganan seluruh takwim (`webcal://`).
   Pautan Google Calendar belum disahkan oleh pengguna pada telefon sebenar.
4. **Kecil**: `npm audit` dalam `tests/` melaporkan 3 kelemahan (kebergantungan ujian sahaja, belum disentuh). Bahagian
   "Kelasku: peraturan semasa" di bawah bertajuk v3.1 sedangkan Kelasku sudah 3.10.0 (hanya butir tab Admin dan kunci tahun ditambah; antara muka import Kelasku lama sudah dibuang dalam v3.9.1): semak kod sebelum bergantung padanya.

**Selesai (disahkan pengguna 30 Nov 2026)**: Wargaku, kemas kini gambar. Ralat "You do not have permission to call
DriveApp.Folder.createFile" berpunca daripada kebenaran akaun deploy yang masih lama; ia hilang selepas pengguna menjalankan
`wargaUji` dan membenarkan akses. Jika berulang selepas skop berubah: jalankan `wargaUji` semula.

## Bahasa
**Pengecualian (v1.82, keputusan pengguna 17 Dis 2026: "untuk EN tu hanya arahan dan penerangan sahaja. Bukan keseluruhan"; v1.83: "button pada
jubin utama juga perlu dialih bahasa")**: portal ada butang BM / EN untuk teks arahan dan penerangan, serta butang dan label halaman Utama portal;
lihat "Portal: bahasa arahan". Semua yang lain (modul, Admin) kekal BM.

Pengguna (admin sekolah) berbahasa Melayu. Semua teks antara muka, dokumen, komen kod, nama fungsi / pemboleh ubah
baharu, mesej commit dan jawapan kepada pengguna ditulis dalam **Bahasa Melayu**.

## Seni bina (sama untuk setiap app)
- **Antara muka**: satu fail statik `public/<app>/index.html` (HTML + CSS + JS sebaris, tanpa rangka kerja dan tanpa
  langkah bina) + `config.js` (versi, `apiUrl`). Firebase compat 10.13.0 dimuat dari gstatic; `/firebase-config.js` dikongsi; `/waktu.js` (jadual waktu sekolah) dikongsi oleh e-Relief dan e-Booking.
- **Log masuk**: Firebase Authentication (Google). Setiap panggilan API membawa token ID Firebase.
- **API**: Apps Script standalone, `doPost {fn, args, idToken}` → `{ok, data}` / `{ok:false, error}`. Token disahkan
  melalui `accounts:lookup` (sandaran: Firestore REST). Web app: Execute as *Me*, akses *Anyone*. Hanya fungsi dalam
  jadual API (cth `ER_API`) boleh dipanggil. Ralat berkod: `SESI_TAMAT:`, `AKSES_DITOLAK:`, `TIADA_AKSES:`.
- **Data kekal dalam Google Sheet / Drive pengguna**; Firestore hanya untuk portal (jubin `apps`, makluman, tetapan).
- **Kebenaran dikuatkuasakan di pelayan** (`.gs`), bukan di antara muka. Setiap peraturan akses mesti ada ujian API.
- Tiada pustaka luar dalam antara muka, kecuali `public/erelief/vendor/jspdf.umd.min.js` (PDF; dimuat bila perlu;
  dikongsi oleh e-Relief, e-Booking dan Wargaku), fon PDF `public/erelief/vendor/fon/` (Poppins, dikongsi oleh e-Relief dan
  e-Booking; Inter dan `Inter-kerning.json` untuk PDF Jadual Ganti e-Relief dan PDF senarai kelas Wargaku) dan
  `public/warga/vendor/qrcode.js` (kod QR; dimuat bila perlu), PDF.js `public/kelasku/pustaka/` (Kelasku; juga pemapar PDF
  penggantian e-Relief) dan Leaflet 1.9.4 `public/punchku/vendor/leaflet/` (peta kawasan dalam tab Admin Punchku; dimuat bila perlu).
- e-Booking dibina daripada e-Relief: CSS, ikon, utiliti, log masuk, carta dan alat PDF adalah salinan yang sama dengan
  warna tema ditukar. Pembetulan pada bahagian kongsi itu patut dibuat dalam kedua-dua fail.
- Ujian e-Booking, Wargaku, Takwimku, ID DELIMa, Jadualku dan Kelasku menggunakan Google tiruan e-Relief (`tests/erelief/mock-gas.js`, pilihan `skrip`,
  `satuSheet` dan cangkuk `tambah`); `tests/warga/mock-gas.js` menambah Drive REST dan titik akhir lakaran tiruan;
  `tests/kelasku/mock-gas.js` menambah `SpreadsheetApp.create`, folder bersarang, perkongsian dan Sheet Kelasku lama.

## Jadual waktu sekolah (v1.92.0)
Sumber: jadual kelas 2027 V1.72 (tangkapan skrin pengguna: 1 BERLIAN, 4 BERLIAN), berkuat kuasa **4 Januari 2027**. Rekod sebelum tarikh itu kekal memakai jadual 2026.
- Selasa hingga Jumaat: waktu 0 (PK) 07:30–07:45, waktu 1 dari 07:45, 30 minit setiap satu; waktu 12 = makan 13:15–14:15; waktu 16 tamat 16:15.
- Isnin: waktu 0 (perhimpunan) 07:30–08:00, waktu 1 dari 08:00; waktu 11 = makan 13:00–14:00; waktu 16 tamat 16:30.
- Rehat T1–3 / T4–5: waktu 5 / 7; Jumaat waktu 3 / 5. Jumaat tiada makan dan tamat waktu 9 (12:15) bagi T1, T4 dan T5, waktu 8 (11:45) bagi **T2 dan T3**.
- Disahkan pengguna 29 Dis 2026: T1–3 rehat pertama (RS1), T4–5 rehat kedua (RS2); waktu 16 Isnin (16:00–16:30) tiada kelas, jadi PdPcku berhenti pada waktu 15. `/waktu.js` mengekalkannya supaya bilik boleh ditempah.
- Dua salinan: `public/waktu.js` (e-Relief, e-Booking) dan PdPcku (`jadualLalai_` / tab Admin). Kemas kini kedua-duanya jika jadual berubah; jadual tahun baharu = set bertarikh baharu, jangan ubah set lama.
- Punchku tidak terjejas (waktu bekerja, bukan waktu PdPc). Jadualku hanya memaparkan PDF.

## Perintah
```
cd tests && npm install              # sekali sahaja (playwright-core, pdf-lib, pdfjs-dist)
node erelief/uji-api.js              # ujian API satu app (Google tiruan: tests/<app>/mock-gas.js)
node erelief/uji-ui.js               # ujian pelayar (Edge/Chrome tanpa kepala); tangkapan skrin → tests/out/
node portal/uji-ui.js                # ujian pelayar portal (Firestore tiruan: tests/portal/firestore-tiruan.js)
node portal/uji-enrolmen.js          # modul Enrolmen portal: butang PDF, PDF lawan paparan piksel demi piksel
node portal/uji-kepala.js            # statik: blok kepala laman seragam SAMA dalam sepuluh modul (tools/kepala-seragam.js.txt)
node guruku/uji-rangka.js [repo]     # Guruku: kepala laman, bar tab, favicon (juga uji-3k.js, uji-pdf.js); dari akar: node tests/guruku/… _migrasi/HadirKUSESS
npm run api | npm run ui | npm test  # semua app + portal

firebase deploy --only hosting --project mykusess
cd apps-script/<app> && clasp push -f && clasp deploy -i <ID deployment> -d "<app> API vX.Y.Z"
```
ID deployment ada dalam `apps-script/<app>/README.md`; sentiasa guna `-i` supaya URL `/exec` kekal.
**GitHub Actions** (`.github/workflows/deploy.yml`, panduan `.github/DEPLOY.md`; **disimpan ke `main` pada 5 Dis 2026 daripada cabang sesi awan
`claude/awesome-sagan-hu7gbi` (1 Dis 2026) atas permintaan pengguna; BELUM pernah dijalankan, rahsianya mungkin belum dipasang, dan senarai
`apps` belum merangkumi delima, jadualku, pdpcku dan punchku**; deploy sebenar masih dari PC): deploy manual (workflow_dispatch) daripada `main`
tanpa PC: ujian → `clasp push` + `clasp deploy -i` (ID daripada `public/<app>/config.js`) → hosting → semak versi hidup. Menolak push
jika kod dalam editor Apps Script tiada dalam sejarah git (pilihan `paksa`). Rahsia `CLASPRC_JSON` dan `FIREBASE_SERVICE_ACCOUNT`.
Pembantu boleh memulakannya dengan `gh api -X POST repos/g-03355699-tech/mykusess/actions/workflows/deploy.yml/dispatches -f ref=main
-f 'inputs[apps]=erelief'` — tetapi hanya selepas pengguna meluluskan deploy itu.
**Sebelum `clasp push -f`**: `clasp pull` ke `tests/out/clasp-semak/<app>` dan bandingkan dengan `git show HEAD:apps-script/<app>/<App>.gs`; push hanya jika sama
(atau bezanya hanya perubahan pembantu sendiri). Selepas `firebase deploy`, CDN mungkin masih menghidang versi lama beberapa saat: semak semula sebelum
menyimpulkan deploy gagal.
**Menyunting fail**: hampir semua fail teks dalam salinan kerja ini berakhiran CRLF (`public/**`, `apps-script/**`, `tests/**`, `*.md`). Baca sebagai LF, sunting
dengan penggantian tepat (gagal jika teks lama tidak dijumpai tepat sekali), tulis semula sebagai CRLF; jangan tulis LF ke fail yang asalnya CRLF.
Ujian UI mengambil ±1 minit; jalankan dengan had masa yang cukup. Jangan jalankan beberapa ujian pelayar serentak: `waitForFunction` boleh tamat masa
(kegagalan palsu `uji-rangka` pada 9 Dis 2026). Setiap `uji-ui.js` memuat `tests/pelindung.js`
(Edge 158+ dengan playwright-core 1.49: `TargetClosedError` dalaman semasa muat turun diabaikan).

## Aliran kerja selepas setiap perubahan
1. Kemas kini / tambah ujian (`tests/<app>/uji-api.js`, `uji-ui.js`) dan pastikan semuanya lulus.
2. Naikkan versi: app (`public/<app>/config.js` **dan** pemalar versi dalam `.gs`), portal (`public/config.js` `versi`,
   `public/sw.js` `VERSI`), dan catat dalam `CHANGELOG.md`.
3. Kemas kini dokumen yang terjejas: Panduan dalam app, `public/panduan.html`, penerangan jubin dalam
   `public/config.js` (naikkan `versiPenerangan`), `README.md`, `apps-script/<app>/README.md`, fail ini.
4. Deploy: `clasp push` + `clasp deploy -i` jika `.gs` berubah, kemudian `firebase deploy --only hosting`.
5. Sahkan versi hidup (GET `/exec` memulangkan versi; muat `https://mykusess.web.app/<app>/config.js`).
6. `git add -A`, commit `vX.Y.Z: <ringkasan dalam BM>` (tanpa trailer Co-Authored-By), `git push origin main`.

## Had yang perlu diingat
- Pembantu **tidak boleh membaca** Google Sheet / Drive pengguna dan tidak boleh menulis Firestore. Kelakuan dengan
  data sebenar tidak dapat disahkan; nyatakan ini dalam laporan dan sediakan fungsi `…Uji` dalam `.gs` untuk dilog.
- Jubin sebenar disimpan dalam Firestore `apps` dan hanya admin boleh mengubahnya (Admin → Jubin). Nilai dalam
  `public/config.js` ialah lalai sahaja.
- Yang BOLEH disemak tanpa akaun (bacaan awam): jubin hidup melalui
  `https://firestore.googleapis.com/v1/projects/mykusess/databases/(default)/documents/apps`; versi hidup melalui `config.js` setiap app
  dan GET `/exec`; domain log masuk yang dibenarkan sesuatu projek Firebase melalui
  `https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=<apiKey projek itu>`.
- Skop OAuth baharu dalam `.gs` memerlukan pengguna menekan **Run** sekali di editor skrip.
- Jangan tambah lajur pada tab yang juga dibaca AppSheet tanpa bertanya (AppSheet perlu "regenerate structure").
- Jangan padam data pengguna (baris Sheet, fail Drive) kecuali diminta; utamakan salinan / Tong Sampah.

## Portal: jubin utama dan sub-jubin (v1.32)
- **Data** (Firestore `apps`): jubin utama `kumpulan: true`; sub-jubin `induk: <id jubin utama>`. Dua aras sahaja: `indukJubin`
  mengabaikan induk yang tiada atau bukan jubin utama (jubin itu kembali ke halaman Utama), dan `induk` pada jubin utama.
- **Halaman Utama** (`renderUtama`): sub-jubin tidak dipaparkan; jubin utama tanpa sub-jubin aktif disorok; jubin utama
  yang tersembunyi menyorok sub-jubinnya. Lencana BARU jubin utama = miliknya atau mana-mana sub-jubin (`subJubin`).
- **Terus masuk (v1.66.2)**: jubin di halaman Utama memanggil `tekanJubin(id)`, bukan `bukaJubin`. Jika pengguna menanda "Jangan paparkan
  penerangan ini lagi" (`#pwTerus` → `setTerus`; `mk_terus` pada peranti), `masukJubin` terus membuka destinasi (`#tab` → `setTab`, pautan
  dalaman → tab yang sama, selainnya `window.open`). Hanya bagi jubin dengan SATU destinasi (`bolehTerus`: bukan jubin utama, tiada pautan
  berbilang, URL ada) dan bukan dalam popup sub-jubin. Tanda disimpan bersama `versiPenerangan` dan `nota`: jika salah satu berubah, popup
  dipaparkan semula (**naikkan `versiPenerangan` apabila penerangan penting berubah**). Butang `.role-info` (di luar `button.role-card`,
  dalam pembalut `div.role-sel`) membuka penerangan bagi jubin yang terus dibuka.
- **Popup** (`bukaKumpulan`, `barisSub`): baris terus masuk jika jubin ada satu URL (`atributMasuk`); pautan berbilang atau
  tiada URL membuka penerangan. Butang (i) → `bukaJubin(id, dari)` dengan butang kembali `.pw-balik`.
- **Admin → Jubin**: senarai mengikut `susunJubin` (sub-jubin di bawah induknya); `alihJubin` menukar tempat dalam aras yang
  sama dan menomborkan semula semua `susunan`. `simpanJubin` dan `padamJubin` menulis dalam satu batch supaya `induk`
  sub-jubin dikemas kini bersama. Jangan letak jubin utama dalam `APPS_LALAI`: ujian portal app lain menekan jubin lalai terus.
- **Jubin lalai baharu** (cth `delima`, v1.36): tambah ke `APPS_LALAI` (`public/config.js`) dan ke `APP_FIREBASE` (`public/index.html`) supaya
  Admin → Jubin menawarkan **Tambah jubin …** apabila jubin itu tiada dalam Firestore. Ujian kumpulan portal (`berkumpulan()`) mengecualikan
  jubin baharu supaya senarai yang diharapkan tidak berubah.
- **Penerangan jubin** (v1.41.0): `peneranganTerkini(id)` = entri `APPS_LALAI`, atau `PENERANGAN_LAIN[id]` (`config.js`) bagi jubin ciptaan
  admin. `peneranganLama(id)` membandingkan `versiPenerangan`; `jubinPeneranganLama()` → nota `#notaPenerangan` dalam Admin → Jubin dengan
  **Kemas kini semua penerangan** (`kemasSemuaPenerangan`, satu batch) dan cip setiap jubin (`kemasPeneranganJubin`, teks dipaparkan dalam
  pengesahan). Hanya `ringkas`, `penerangan`, `versiPenerangan` (dan `nama` bagi `namaLama`) ditulis. Teks jubin ciptaan admin dalam
  `PENERANGAN_LAIN` mengekalkan fakta yang ditaip pengguna (cth cara log masuk Infomurid): jangan reka fakta baharu tentang aplikasi luar.
  Apabila fungsi sesuatu app berubah: kemas kini teksnya dan naikkan `versiPenerangan`.
- **Ujian**: `tests/portal/uji-ui.js` (Firestore tiruan `FIRESTORE_TIRUAN`, data dalam `localStorage.uji_fs`).

## Portal dan modul: paparan desktop (v1.78, modul v1.79)
- Permintaan pengguna 17 Dis 2026: "versi desktop yang lebih mesra untuk dipaparkan di skrin pc" (sebelum ini PC memaparkan lajur telefon 920 px).
  Automatik mengikut lebar (`@media (min-width:1100px)` di hujung `public/css/style.css`), tiada suis. **Hanya portal** (`<body class="portal">`,
  `index.html`); modul (Wargaku, Kelasku dll.) dan halaman statik (`halaman.js`) belum, kecuali kepala laman portal yang diselaraskan.
- `.portal .wrap` = grid `240px | 1fr` (maks 1480 px); `#tabs` = bar sisi melekat; `render()` menetapkan `body[data-tab]` dan tab selain `utama`
  dihadkan 1000 px. Jubin: `minmax(180px, 1fr)`, `.role-ringkas` (= `ringkas` jubin, bukan bagi jubin utama) hanya dipaparkan pada desktop.
  `.landing-head` menjadi sepanduk merah. **Jangan ubah susun atur < 1100 px** tanpa permintaan (ujian telefon / tablet menyemaknya).
- Ujian: blok "Paparan desktop" dalam `tests/portal/uji-ui.js` (1366 px, tab Panduan 1000 px, 420 / 1000 px kekal asal).
- **Modul (v1.79)**: blok CSS `/* <desktop-seragam> */` yang SAMA dalam `<style>` pertama sepuluh modul (delima, ebooking, erelief, jadualku, kelasku,
  pbdku, pdpcku, punchku, takwimku, warga), selepas peraturan asas `.tab-modul`: sunting `tools/desktop-seragam.css.txt`, salin ke semua modul,
  jalankan `node tests/portal/uji-kepala.js` (menyemak blok itu sama). Ia memakai `:has()`: induk yang mempunyai `.tab-modul` kelihatan (bukan
  `.tersembunyi`) menjadi grid `236px | 1fr`, `.tab-modul` = bar sisi melekat, anak lain di lajur 2. `main` 1000 px, 1480 px apabila bar tab
  kelihatan; `.kad.hero` 680 px. **Modul baharu dengan `.tab-modul`: salin blok ini.** SiDIA: blok sendiri (`nav.tabs` tetap → bar sisi tetap,
  `main` dianjak; `.savebar` di bawah). Guruku V1.59 (`.container:has(> .tabs)`, repo HadirKUSESS, kedua-dua hos sudah di-deploy) dan
  Wardenku v3.19.0 (`.wrap:has(> .tabs)`, cabang `mykusess` `112a42f`; `master` / wardenkusess.web.app tidak disentuh). Versi modul dalam repo ini
  tidak dinaikkan (seperti 1.75.0). `tests/guruku/uji-rangka.js`: satu baris tab kini diuji pada 1000 px, bar sisi pada 1366 px.

## Portal: kategori jubin (v1.80)
- Permintaan pengguna 17 Dis 2026: admin menetapkan kategori jubin; pengguna memilih kategori dan hanya jubin berkaitan dipaparkan; satu jubin boleh dalam
  beberapa kategori. **Sejak v1.81 senarai kategori diurus admin** (segmen Admin → Kategori, `adminKategori`, `borangKategori`, `simpanKategori`,
  `alihKategori`, `padamKategori`, `jubinKategori` / `simpanJubinKategori`) dan disimpan dalam Firestore `settings/umum.kategori`
  `[{id, nama, pendek, ikon}]`; `senaraiKategori()` = senarai itu (tatasusunan kosong = tiada bar), selainnya lalai `KATEGORI_JUBIN` (`config.js`).
  Id kategori baharu = `k` + masa (base 36), supaya tiada jubin lama tersilap masuk. Padam = id dibuang daripada medan `kategori` jubin yang
  menyimpannya (satu batch); id yang tiada dalam senarai diabaikan. "Semua" sentiasa ada (bukan kategori). Medan jubin `kategori: [id]` (Firestore `apps`, ditulis oleh `simpanJubin` setiap kali
  borang disimpan; `[]` = Semua sahaja), selainnya `KATEGORI_LALAI` (pemetaan pengguna). Menambah / menamakan semula kategori = ubah `config.js`
  (admin belum boleh dari antara muka; tidak diminta). `kategoriJubin`, `kategoriSah`, `barKategori`, `pilihKategori`, `teksKategori`; pilihan
  pengguna `localStorage.mk_kategori` (id yang sudah dipadam → Semua). Jubin utama (kumpulan) memakai kategorinya sendiri; sub-jubin tidak dipaparkan di Utama. Penapis ini
  bergabung dengan kumpulan pengguna (`bolehLihat`): bilangan pada setiap butang = jubin yang boleh dilihat pengguna itu. Kokurikulum kosong =
  mesej "Belum ada aplikasi dalam kategori ini." Ujian: blok "Kategori jubin" dalam `tests/portal/uji-ui.js`.

## Portal: bahasa arahan BM / EN (v1.82, butang halaman Utama sejak v1.83)
- Skop (keputusan pengguna): arahan dan penerangan ada versi Inggeris (v1.82). Sejak v1.83 ("button pada jubin utama juga perlu dialih bahasa")
  BUTANG dan LABEL halaman Utama portal juga: tab (`TABS` unsur ke-4), bar akaun (`namaKump`, `KUMP_NAMA_EN`), bar kategori (`labelKategori`:
  medan kategori `nama_en` / `pendek_en`, Admin → Kategori; lalai `KATEGORI_JUBIN` selagi nama BM sama), nama jubin (`teksJubin(a, 'nama')`: medan
  `nama_en`, Admin → Jubin; lalai `nama_en` dalam config.js hanya untuk jubin bukan jenama dan hanya jika nama BM = nama lalai / `namaLama`),
  lencana NEW, popup jubin / kumpulan / Kongsi / pengumuman, tab Info, bar Pasang, kaki laman dan aria muat semula (elemen statik: atribut
  `data-en` / `data-en-label`, dilukis oleh `lukisBahasa`), `renderSekat`, pautan "‹ Back to Home". KEKAL BM: modul, Admin, borang Ganti Kad /
  Enrolmen / Hubungi, data (makluman, label pautan) dan mesej WhatsApp Kongsi. Panduan EN menyebut label EN halaman Utama (Open, Sign in, Share)
  dan label BM bagi butang di dalam modul.
- `BAHASA` / `enAktif()` / `L(ms, en)` / `tukarBahasa` / `lukisBahasa` (`public/index.html`), `localStorage.mk_bahasa` ('ms' | 'en'; lalai BM), suis
  `#bhsSuis` dalam kepala laman (≤ 480 px: satu butang 40 px bagi bahasa yang boleh ditukar). Dalam mod EN: `teksJubin(a, medan)` = medan
  `ringkas_en` / `penerangan_en` / `pengguna_en` jubin (Firestore, Admin → Jubin), selainnya lalai `_en` dalam `APPS_LALAI` / `PENERANGAN_LAIN`
  (`config.js`), selainnya teks BM; `sambutNilaiEn` (Admin → Umum: `sambutTajuk_en`, `sambutTeks_en`; lalai `PORTAL.sambutTajuk_en`, `sambutTeks_en`);
  `salam()` Inggeris; penjelasan bar akaun (`kadAkaun`); `renderPanduanEn` (id yang sama dengan `renderPanduan`). `kemasSemuaPenerangan`
  mengosongkan `ringkas_en` / `penerangan_en` supaya lalai Inggeris yang sepadan dipakai. **Apabila penerangan jubin lalai atau tab Panduan
  diubah, kemas kini teks Inggerisnya juga.**
- `public/panduan-en.html` = terjemahan `panduan.html` (bilangan `details.acc` sama, 34; ujian menyemaknya). **Ubah kedua-duanya bersama.**
  `halaman.js`: suis BM / EN hanya pada halaman panduan; `panduan.html` melencong ke `panduan-en.html` (dengan hash) jika `mk_bahasa = en`;
  pautan panduan (`a[data-panduan]`, `#pdAplikasi`, `hal-nav`, kaki) mengikut bahasa. Pengenalan dan Privasi & Terma kekal BM.
- Ujian: blok "Bahasa arahan BM / EN" dalam `tests/portal/uji-ui.js`. Ujian kepala laman 360 px kini menerima nama portal ≥ 120 px (dahulu 150).

## Portal: tab Panduan (v1.67)
- `renderPanduan()`: teks statik, formal. Bahagian `#pdKenapa`, `#pdGuna`, `#pdPembangun`, `#pdFaq` (butang `.pd-lompat`); akordion
  `details.acc` (gaya dikongsi dengan `panduan.html`). **Panduan setiap aplikasi kekal dalam `public/panduan.html`** (`#pdAplikasi`):
  jangan salin kandungannya ke tab ini. Apabila ciri portal berubah (log masuk, jubin, Info, Kongsi), kemas kini bahagian `#pdGuna` dan FAQ.
- **Latar belakang (`#pdSejarah`, fakta daripada pengguna, 5 Dis 2026)**: sebelum MyKUSESS, KUSESS menggunakan KusessAppV2 dalam mod prototaip
  hampir 8 tahun, dan ia membantu warga KUSESS terutamanya guru. Jangan tambah butiran lain tentang KusessAppV2 (cth bahawa MyKUSESS
  menggantikannya): KusessAppV2 masih ada sebagai sub-jubin Aplikasi luar.
- **Fakta tentang pembangun datang daripada pengguna** (`PORTAL.pembangun`; dibangunkan secara solo; mengambil masa yang lama). Jangan tambah
  dakwaan baharu tentang dirinya, kos, anugerah atau tempoh tanpa bertanya.

## Portal: jubin mengikut kumpulan pengguna (v1.66)
- **Kumpulan** (`KUMPULAN_LIHAT`): `awam` (tanpa log masuk), `lain` (log masuk Google, tiada dalam senarai sekolah atau bertanda TPS), `murid`
  (tab Users), `guru` (tab UsersGuru: guru DAN staf; admin portal sentiasa `guru`). Medan jubin `lihat: [kumpulan]` (Firestore `apps`).
  Tanpa medan itu: `LIHAT_LALAI[id]`, selainnya jubin dalam `APPS_LALAI` = `['guru']`, jubin ciptaan admin yang tidak dikenali = semua
  (`lihatJubin`). Lalai ialah keputusan pengguna; **jubin lalai baharu tanpa entri `LIHAT_LALAI` hanya dilihat guru**: putuskan semasa menambahnya.
- **Hanya ID DELIMa dan emel sekolah** (keputusan pengguna 4 Dis 2026, dicatat oleh sesi awan): `peranan` memulangkan LAIN + sebab `DOMAIN`
  bagi emel di luar `JW_DOMAIN_PORTAL` (`moe-dl.edu.my`, `kusess.edu.my`) walaupun emel itu tertulis pada baris guru atau murid (cth Gmail
  guru; tab Users juga ada lajur emel lain). Jadualku sendiri (`muatAwal`) TIDAK berubah: peraturan domain ini untuk portal sahaja.
- **Zon waktu ujian**: dua ujian Pop-up pengumuman portal gagal jika Node berjalan dalam UTC (cth sesi awan): jalankan dengan
  `TZ=Asia/Kuala_Lumpur`.
- **Kumpulan disahkan oleh pelayan**, bukan bentuk emel (ID DELIMa baharu tiada awalan g- / m-): `semakPeranan` memanggil API Jadualku
  `peranan` (URL daripada `jadualku/config.js`, `PERANAN_CFG.modul`) dengan token log masuk. Jawapan disimpan dalam `localStorage.mk_peranan`
  (`{uid, kump, nama, sebab, masa}`): dipakai serta-merta (juga sebelum Firebase Auth menjawab, supaya jubin tidak "muncul kemudian"),
  disemak semula selepas `segarJam` (12), dibuang selepas `luputHari` (30) atau apabila log keluar. Pelayan gagal: salinan lama kekal;
  tanpa salinan = jubin awam + butang Cuba lagi (`status: 'gagal'`). `SEMAK_GAGAL` tidak disimpan.
- **KAWALAN PAPARAN SAHAJA**: dokumen `apps` boleh dibaca umum dan jubin tersorok masih boleh dibuka melalui pautannya. Jangan gambarkan
  ini sebagai kawalan akses; setiap modul menyemak aksesnya sendiri. Sudah dimaklumkan kepada pengguna.
- **Paparan**: `renderUtama` dan `subJubin` menapis dengan `bolehLihat` (jubin utama tanpa sub-jubin yang boleh dilihat disorok);
  `bukaJubin` mengabaikan jubin yang tidak boleh dilihat. `kadAkaun()` = bar `#akaunBar` (`data-kump`, `data-status`): Log masuk (hanya
  jika ada jubin yang disorok daripada `awam`), nama + kumpulan + Log keluar, penjelasan bagi `lain`, atau pratonton admin.
- **Pelan sekolah** (v1.93, `#hubungi`, selepas peta Google): `public/pelan.js` (UI: tab 3D / Ilustrasi, Cari lokasi, butang, paparan penuh; satu elemen dikekalkan
  antara render; `window.tinggalPelan` dipanggil oleh `render()`) memuatkan `public/pelan3d.js` secara malas (three.js 0.160.1 dalam `public/vendor/three/`, MIT). Data
  model = `BANGUNAN` / `LOKASI` / `JALAN` / `LALUAN` / `TAMAN` dalam **piksel pelan lantai 2023** (Buku Pengurusan); warna dan rupa mengikut ilustrasi pengguna. Tinggi
  bangunan = anggaran. Tambah bangunan: satu baris `BANGUNAN` + satu baris `LOKASI`. Ilustrasi: `public/assets/pelan-sekolah.webp` (latar kuning, tajuk dan logo dibuang).
  Dalam halaman `touch-action: pan-y` (seretan menegak menatal halaman) dan roda tetikus aktif hanya selepas pelan ditekan; paparan penuh = kawalan penuh. Paparan asal
  dikira oleh `awal()` (penjuru model diunjurkan + `setViewOffset`). Tiada WebGL → tab Ilustrasi. Ujian: `node tests/portal/uji-pelan.js` (9; jangan jalankan serentak dengan ujian lain).
- **Halaman dalam portal** (`#kad`, `#enrolmen`, `#hubungi`): `halamanDisekat()` mencari jubin aktif yang `url`-nya `#<tab>`; jika kumpulan
  itu tidak melihatnya, `renderSekat` (`#kadSekat`) dipaparkan. Data halaman itu (Firestore `settings`) tetap boleh dibaca umum.
  `lukisKump` melukis semula halaman lain HANYA jika sekatannya berubah, supaya borang Ganti Kad yang sedang diisi tidak dikosongkan.
- **Admin → Jubin**: borang `.jLihat` (sekurang-kurangnya satu kumpulan jika jubin dipaparkan; jubin baharu = semua), `teksLihat` dalam
  senarai, `lihatSebagai(k)` = pratonton halaman Utama sebagai kumpulan itu (`P.sebagai`, admin sahaja; tamat apabila log keluar).
- **Log masuk dikongsi dengan modul** yang dihoskan di `mykusess.web.app` dan memakai projek Firebase `mykusess` (origin yang sama): log
  masuk atau log keluar di portal juga berlaku pada modul itu, dan sebaliknya. Guruku dan Wardenku (projek Firebase lain) tidak terlibat.
- **Ujian modul lain yang menekan jubinnya di portal** (e-Booking, e-Relief, SiDIA, Wargaku, Jadualku): jubin itu tidak lagi dipaparkan
  tanpa log masuk, jadi ujian menyemai `uji_fb` + `mk_peranan` (guru, segar) sebelum membuka portal, dan membuang `uji_fb` sebelum menekan
  Masuk (paparan log masuk modul yang diuji). Ujian yang membuka portal dengan pengguna bukan admin mesti menghalang `script.google.com`
  (lihat `tests/delima/uji-ui.js`), jika tidak portal memanggil API Jadualku SEBENAR. Semasa kerja ini, empat penegasan lama tentang teks
  penerangan jubin (diringkaskan dalam v1.49.1) didapati sudah gagal sejak itu dan dibetulkan: jalankan ujian UI modul selepas mengubah `config.js`.
- **Ujian** (`tests/portal/uji-ui.js`): `jubin()` memberi `lihat` semua kumpulan (ujian lama bukan tentang paparan); `jubinLalai()` = tanpa
  medan `lihat` (lalai config). `peranan` tiruan mengikut emel dalam token (`PERANAN_UJI`). **Ikon sentiasa tiruan**: ujian meminta ribuan
  ikon dan `api.iconify.design` mengehadkan permintaan (HTTP 429) bagi IP yang sama dengan pengguna sebenar; `--fon` = fon sebenar sahaja.

## Portal: PDF Enrolmen (v1.36.2)
- **Permintaan pengguna**: PDF mesti sama 100% dengan paparan. Jadi PDF ialah IMEJ paparan itu, bukan susun atur yang dilukis semula secara
  berasingan. Jangan gantikan dengan jsPDF vektor atau `window.print()` tanpa persetujuan pengguna.
- **Aliran** (`public/index.html`): butang `#btnEnrPdf` → `enrPdf` → `enrKanvas()` menyalin `#enrIsi` (hero hingga baris sumber) ke bekas luar
  skrin `.enr-pdf` selebar `ENR_PDF_LEBAR` 880 px (susun atur komputer; CSS `.enr-pdf …` mengulang peraturan `@media (min-width:640px)` kerana
  media query mengikut lebar skrin, bukan bekas) dan menetapkan nombor akhir (bukan animasi kiraan) → `lukisDom()` → `pdfKanvas()` → `serahPdf()`.
- **`lukisDom(akar, o)`**: membaca `getBoundingClientRect`, `getComputedStyle` dan `Range.getClientRects` (setiap aksara) daripada pelayar dan
  melukis ke kanvas pada skala ≤ 3 (had 12 juta piksel). Disokong: latar pejal, `linear-gradient`, `border-radius` (elips, 999px), sempadan
  satu warna (bentuk luar tolak kotak padding), `box-shadow` luar, `overflow` tersembunyi (klip), `opacity`, `<img>` (dimuat semula dengan
  CORS), `<svg>` sebaris, teks (`letter-spacing`, `text-transform`, `text-overflow: ellipsis`), pseudo-unsur kotak (`position:absolute`, atau
  item pertama bekas flex), dan susunan lukisan ringkas (unsur berposisi selepas kandungan biasa, mengikut `z-index`: sebab itu bayang hero
  jatuh di atas kad di bawahnya). TIDAK disokong: `radial-gradient`, imej latar, `transform`, sempadan berbilang warna, teks menegak, klip
  bagi unsur berposisi di dalam bekas `overflow` yang bukan konteksnya. **Jika CSS `enr-*` / `form-card` / `section-title` berubah, jalankan
  `node portal/uji-enrolmen.js`**: ujian "SAMA DENGAN PAPARAN" membandingkan kanvas dengan tangkapan skrin pelayar dan gagal jika ada gaya
  yang tidak disokong.
- **Lekatan piksel**: seperti pelayar, tepi kotak dan bahagian atas baris teks dilekatkan pada petak (`petak`, lalai satu piksel kanvas);
  garis dasar teks = atas baris (dilekatkan) + `fontBoundingBoxAscent` yang dibundarkan. Kanvas mesti berskala seragam (`ctx.scale(skala, skala)`):
  regangan kecil pun menghasilkan tepi kabur.
- **`pdfKanvas(kanvas, o)`**: menulis PDF 1.4 terus (tanpa jsPDF): satu halaman A4 berlatar warna halaman, imej RGB tanpa kehilangan
  (`FlateDecode` + penapis PNG "Sub", melalui `CompressionStream`); pelayar tanpa `CompressionStream` (Safari < 16.4) menerima JPEG 0.95.
  Imej muat lebar (jidar 20 pt) dan dikecilkan jika terlalu tinggi. ±0.7 MB bagi paparan lalai.
- **`serahPdf`**: komputer → muat turun terus; telefon (`perantiSentuh`) → popup Muat turun / Kongsi / Buka PDF.
- **Ujian**: `tests/portal/uji-enrolmen.js` (12 ujian; Poppins tempatan menggantikan Google Fonts; API enrolmen dan ikon tiruan). Belum diuji
  pada iPhone / Android sebenar.

## Guruku dalam MyKUSESS (v1.33; ujian pengguna pada iPhone lulus 30 Nov 2026)
- `public/guruku/` ialah **salinan** antara muka Guruku (repo `g-03355699-tech/HadirKUSESS`, projek Firebase `hadirkusess`).
  **Jangan sunting di sini**: ubah dalam repo HadirKUSESS, kemudian `node tools/salin-guruku.js [folder repo]` (lalai
  `_migrasi/HadirKUSESS`, folder yang diabaikan git) dan deploy hosting MyKUSESS. Guruku ada versi, CLAUDE.md dan changelog sendiri.
- **Kepala laman** (Guruku V1.49): `index.html` Guruku mengikut corak modul di sini: logo SVG garisan + lencana bulat (`.logo-modul`) dan
  butang rumah ikon sahaja (`.ik-h`) ke `https://mykusess.web.app/`. Ikon rumah hanya bermaksud MyKUSESS; halaman dalam Guruku memakai
  anak panah kembali ke Dashboard.
- Tujuan: alamat yang sama dengan portal, supaya iPhone tidak membukanya dalam pelayar dalaman (bar x / alamat / anak panah).
- Guruku berada dalam subfolder di sini: kodnya mesti memakai laluan relatif (`new URL("...", location.href)`), bukan
  `location.origin + "/"`; skrip salinan menolak kod sebegitu. Log masuk Google memerlukan `mykusess.web.app` dalam Authorized
  domains projek `hadirkusess` (hanya pengguna boleh menambahnya). Sesi dan cache terikat pada alamat: guru log masuk semula sekali.
- `gurukusess.web.app` masih hidup (versi yang sama dengan salinan di sini). Jubin lalai dan jubin sebenar (Firestore) kini menghala ke `guruku/`; pertukaran dibuat
  oleh admin dengan butang **Buka Guruku dalam MyKUSESS** dalam Admin → Jubin (`APP_PINDAH`, `jubinLuar`, `tukarJubinDalaman`; alamat lama → `urlLama`).
  Aplikasi lain yang dipindahkan dengan cara yang sama (cth Wardenku) ditambah ke `APP_PINDAH`.
- **Ujian pelayar Guruku** (sejak 1.49.2; `uji-pdf.js` sejak 1.49.4; `uji-moeis.js` = tab Hantar MOEIS, 1.49.5 hingga 1.74.1, dipadam bersama tab itu dalam 1.74.2; `uji-rangka.js` = kepala laman dan bar tab sejak 1.49.7): `tests/guruku/uji-3k.js` menguji aliran Program 3K (Semakan, papan markah, Status, Dashboard,
  PDF) dengan Firebase tiruan. Guruku memuat SDK Firebase sebagai modul ES dari gstatic.com; `tests/guruku/firebase-tiruan.js` memintas
  tiga URL itu (Firestore tiruan dalam `localStorage.uji_gfs`, pengguna dalam `uji_guser`) dan menghidangkan jsPDF + autoTable dari
  `tests/guruku/vendor/`. `node tests/guruku/uji-3k.js _migrasi/HadirKUSESS` menguji repo sumber SEBELUM disalin; tanpa hujah ia menguji
  `public/guruku/`. Bahagian Guruku yang lain (Kehadiran, Klinik, Jadual, Kerosakan, Ketua, Admin) belum ada ujian: tulis ujian
  dengan Firebase tiruan yang sama sebelum mengubahnya.
- **Aliran keluaran Guruku**: ubah dalam `_migrasi/HadirKUSESS` → uji → naikkan versi (`index.html` `.versi`, `APP_VERSION` dalam
  `js/report-pdf.js`, changelog dalam `README.md` Guruku, `CLAUDE.md` Guruku) → commit + `git push origin master` → `firebase deploy --only
  hosting:utama --project hadirkusess` (dari folder repo itu) → `node tools/salin-guruku.js` → uji `public/guruku/` → deploy hosting MyKUSESS.
- **Rangka Guruku seragam dengan modul lain** (V1.55, diluluskan pengguna 3 Dis 2026 selepas pratonton): kepala laman yang sama pada semua
  halaman (logo modul, "Guruku" + versi, nama halaman, nama pengguna; butang ikon ← Dashboard, rumah MyKUSESS, log keluar; tidak melekat) dan
  bar tab gaya `.tab-modul` (ikon atas label). **Pengguna memilih dua baris, bukan baris yang digeser**: semua tab mesti kelihatan serentak
  (telefon: lebih 6 tab → dua baris sama panjang; komputer: satu baris); jangan tukar kepada tatal mendatar. Versi Guruku kini tertulis dalam
  ENAM fail HTML + `APP_VERSION` (`js/report-pdf.js`); `tests/guruku/uji-rangka.js` gagal jika berbeza. Butiran: CLAUDE.md Guruku ("Page shell").
  Alat pratonton: `node tests/guruku/tangkap-laman.js <folder> <awalan> [lebar]` (fon Poppins sebenar; ikon Tabler dicache dalam
  `tests/out/ikon-cache/`; melaporkan label tab yang terpotong, yang tidak dapat dikesan oleh ujian biasa kerana fonnya tiruan).
- **Fon PDF Guruku** (V1.52, diluluskan pengguna 3 Dis 2026 selepas pratonton): tajuk Fredoka, teks lain Quicksand dalam kesemua lapan
  PDF; PDF 3K bertajuk "Laporan Semakan Item 3K Kelas". Fail TTF dalam `fon/` repo Guruku, disalin ke `public/guruku/fon/` (`FOLDER` dalam
  `tools/salin-guruku.js`) dan dihidang dengan cache 30 hari (`firebase.json` kedua-dua repo: ganti fon dengan NAMA FAIL BAHARU). Butiran
  (corak `tungguFon` / `pasangFonPdf`, skala jadual 0.92) dalam CLAUDE.md Guruku. Ujian: `tests/guruku/uji-pdf.js` memanggil setiap penjana
  terus dengan data contoh; jalankan dengan `_migrasi/HadirKUSESS` sebelum menyalin.
- **Rubrik 3K** (Guruku V1.50): lihat `js/threek-rubrik.js` dan CLAUDE.md Guruku. Rubrik bernombor; jangan ubah rubrik yang sudah dipakai.
  Rekod lama (tanpa `rubrik`) kekal 9 item / 65 markah. Saya tidak boleh membaca Firestore `hadirkusess`, jadi bilangan rekod lama dan
  sama ada guru sudah mengisi minggu 37 ke atas dengan rubrik lama tidak diketahui.

## Wardenku dan e-Outing dalam MyKUSESS (v1.52 / v1.53; belum diuji pengguna pada telefon sebenar)
- `public/wardenku/` ialah **salinan** laman Wardenku (repo `g-03355699-tech/Firebase-e-Outing-KUSESS`, projek Firebase `e-outing-kusess`,
  laman dalam folder `public/` repo itu). **Jangan sunting di sini**: ubah dalam klon `_migrasi/Wardenku` (cabang **`mykusess`**), uji
  dengan `node tests/wardenku/uji-terus.js _migrasi/Wardenku`, commit + `git push origin mykusess`, kemudian
  `node tools/salin-modul.js wardenku`, uji `node tests/wardenku/uji-terus.js`, naikkan versi portal dan deploy hosting MyKUSESS.
- **AWAS deploy automatik**: `.github/workflows/deploy-hosting.yml` repo Wardenku menerbitkan setiap push ke **`master`** terus ke
  `wardenkusess.web.app` (dan lencongan `e-outing-kusess.web.app`). Cabang `mykusess` tidak diterbitkan. Jangan push / gabung ke `master`
  tanpa kebenaran pengguna. `master` kini v3.13.0; `mykusess` = `master` + v3.14.0 hingga v3.20.0. Workflow itu juga menolak jika `APP_VERSION` dalam
  `index.html` dan `kiosk.html` berbeza: naikkan kedua-duanya bersama.
- Folder pengguna `D:\Project\Firebase-e-Outing-KUSESS` masih pada v3.7.0 (cabang `claude/loving-heisenberg-g7s5vx`, 14 commit di
  belakang). Tidak disentuh; kerja dibuat dalam `_migrasi/Wardenku`. `git clone` repo itu dari GitHub tergantung pada PC ini (tetingkap
  Git Credential Manager); klon dibina dengan `git init` + `git fetch <folder pengguna> refs/remotes/origin/master:…` dan
  `credential.https://github.com.username` ditetapkan sebelum push.
- **Wardenku v3.14.1**: laman utama (`renderLanding`) tidak memaparkan jubin Murid & Ibu Bapa apabila `DALAM_PORTAL` (pilihan pengguna: murid dan
  ibu bapa masuk melalui jubin e-Outing); jubin itu kekal di akar domain. Jangan buang jubin itu untuk semua alamat.
- **Wardenku v3.14.0** (perubahan kecil, tambahan sahaja): `DALAM_PORTAL` (laluan `/wardenku/…`) → butang rumah `#btnRumah` (`../`) dalam
  header; `BUKA_TERUS` = `?buka=permohonan|makluman|jadual|peraturan` → `setRole('pelajar', tab)` semasa `init`, mendahului pemulihan menu
  staf; `state.terus` / `modTerus()`: header "e-Outing" (`#brandNama`), tiada "Tukar peranan" dan klik jenama kekal dalam portal (hanya
  dalam MyKUSESS), `wk_sesi` tidak ditimpa. Nilai `buka` lain diabaikan (tiada jalan pintas ke paparan staf). Di akar domain
  (`wardenkusess.web.app`) tiada butang rumah dan "Tukar peranan" kekal.
- **Jubin**: `eouting` (lalai, `wardenku/?buka=permohonan`, untuk Murid / Ibu Bapa) ditambah oleh admin dengan butang **Tambah jubin
  e-Outing** (`APP_FIREBASE`; sudah ditambah). Jubin `wardenku` (staf): lalai `wardenku/` sejak v1.53; jubin Firestore ditukar oleh admin dengan butang
  **Buka Wardenku dalam MyKUSESS** (`APP_PINDAH`), sama seperti Guruku. Sesi staf terikat pada alamat: log masuk semula sekali.
- **Yang tidak boleh diubah tanpa menyemak kiosk**: `outingkusess.exe` (repo `g-03355699-tech/outingkusess-exe`, klon rujukan dalam
  `_migrasi/outingkusess-exe`) membaca Firestore `e-outing-kusess` terus melalui REST: koleksi `requests` dan `students` (medan
  **`syncAt`** = `serverTimestamp` pada SETIAP tulisan, untuk delta-sync), `schedules`, `settings`, dan menulis `gatelogs` / `kioskStatus`.
  Log masuk kiosk memakai `localhost` dalam Authorized domains. Jangan bina borang berasingan yang menulis `requests` tanpa `syncAt`.
- **Authorized domains** `e-outing-kusess` (disahkan 3 Dis 2026 melalui konfigurasi projek awam): `localhost`, `e-outing-kusess.firebaseapp.com`,
  `e-outing-kusess.web.app`, `wardenku.web.app`, `wardenkusess.web.app`, `mykusess.web.app`. Kunci API tidak dihadkan mengikut perujuk.
- **Ujian**: `tests/wardenku/uji-terus.js` (37 ujian, termasuk blok "Tab Rekod" dengan API Rekod tiruan `jawabRekod`; Firebase compat tiruan `tests/wardenku/firebase-tiruan.js`: Firestore dalam
  `localStorage.uji_wfs`, pengguna `uji_wuser`; dua pelayan: MyKUSESS dengan Wardenku di `/wardenku/`, dan Wardenku di akar domain).
  Ia hanya meliputi pautan terus, header dan pengenalan murid melalui Firestore; borang permohonan / makluman (Apps Script
  `PermohonanWardenku.gs` / `MaklumanWardenku.gs`), paparan staf dan kiosk belum ada ujian. Saya tidak boleh membaca Firestore atau Sheet
  Wardenku, dan tidak boleh log masuk: log masuk Google di alamat baharu belum disahkan dengan akaun sebenar.

## Outing / PB: tab Jadual (Wardenku v3.18.0, portal v1.56; pratonton diluluskan pengguna 4 Dis 2026)
- **Reka bentuk yang diluluskan** (jangan ubah tanpa permintaan): kad "Sedang berlangsung" (masa wajib kembali, "Berbaki N hari") dan
  "Seterusnya · N hari lagi" di atas; senarai bermula dengan jadual semasa / akan datang di bawah tajuk bulan; "Jadual lepas (N)" dilipat
  (`<details>`, terbaharu dahulu, `state.jadualLepasBuka`); Outing (kuning, ikon walk) dan Pulang Bermalam (biru, ikon moon) dengan butang
  tapis (`state.jadualTapis`; butang ketiga "Bermalam" di telefon ≤ 480 px); lencana tarikh di kiri; tanda status di bawah teks di telefon.
- **Kod** (repo Wardenku): `JADUAL_JENIS`, `jadualJenis` (daripada LABEL: dokumen `schedules` tiada medan jenis; label tanpa "outing" /
  "lawatan" / "bermalam" / "pb" = `lain`, kelabu), `jadualMasa` (00:00 dan 23:59 = sepanjang hari, tidak dipaparkan), `jadualTempoh`,
  `jadualJarak`, `jadualKadHtml`, `jadualBarisHtml`, `jadualBulanHtml`, `renderPortalJadual`; CSS `.jd-*`. Status dikira daripada
  `scheduleBounds` dan jam peranti. Kalendar Outing/PB untuk Warden / Admin (`scheduleSectionHtml`) tidak disentuh.
- **Ujian**: blok "Tab Jadual" dalam `tests/wardenku/uji-terus.js` (jadual ujian relatif kepada hari ini, jadi tidak bergantung pada masa).
  Alat pratonton: `node tests/wardenku/tangkap-laman.js <folder | -> <awalan> jadual 390 1020` (fon dan ikon sebenar, ikon dicache;
  jadual awam sebenar dalam `tests/out/jadual-sebenar.json`; `TARIKH=2026-08-30T10:00:00+08:00` untuk rupa pada tarikh lain).
- Pada 4 Dis 2026 hanya satu jadual semasa (Pulang Bermalam 13 hingga 2 Jan 2027) dan tiada yang akan datang: jadual 2027 belum dimasukkan.

## e-Outing: tab Rekod (portal v1.54, Wardenku v3.15.0, skrip e-Outing v1.0.0)
- **Apa**: tab ketiga portal Murid & Ibu Bapa Wardenku (`PORTAL_TABS`: Permohonan, Makluman, **Rekod**, Jadual Outing/PB, Peraturan;
  `?buka=rekod`). Rekod keluar / masuk daripada tab **Kehadiran** Google Sheet e-Outing (`1-ZVnd5e8…`, ±6,800 baris sejak Jul 2026;
  lajur `Data QR Murid`, `IDapdm`, `Nama`, `Tingkatan`, `Kelas`, `Sebab`, `Tarikh Keluar`, `Masa Keluar`, `Tarikh Masuk`, `Masa Masuk`;
  tarikh `h-b-tttt` tanpa sifar di depan, masa `12:37:53 pm`). Senarai murid: tab `Users` Sheet yang sama (`Emel`, `IDapdm`,
  `IDmykusess`, `QRmykusess`).
- **Dua repo**: API = `apps-script/eouting/Eouting.gs` di sini (skrip `1EDYKR_QG0o8spKFte3wBC7kG2yQFuaThHBGrl7iC3V7s1jrDaLQAr1kG`, deployment
  `AKfycbwHrhtdLbph46YIEmfvIRBvvaOkOdPnyRU8vgertMvw-vPttNtmOEmcwZxYMarN6iHm`, akaun `g-03355699@moe-dl.edu.my`, clasp). Antara muka = repo Wardenku
  (`_migrasi/Wardenku/public/index.html`: `REKOD_URL`, `rk`, `rekodCall`, `rekodMuat`, `rekodMount`, `rekodIsiHtml`, `renderPortalRekod`;
  CSS `.rk-*`), disalin ke `public/wardenku/`.
- **Mengapa skrip berasingan, bukan Apps Script Wardenku**: skrip Wardenku (web app `AKfycbxJeEHE…`, satu projek untuk permohonan,
  makluman, analisis, laporan) tidak dapat dicapai oleh clasp akaun DELIMa, dan deploy semula oleh akaun lain menukar "Execute as" lalu
  boleh memutuskan permohonan / makluman. Pengguna berulang kali meminta sistem sedia ada tidak terganggu. Skrip "e-outing Firestore…"
  dalam `clasp list` ialah skrip segerak murid, BUKAN web app itu. Jangan pindahkan `rekod` ke skrip Wardenku tanpa sebab yang kuat.
- **Akses** (dikuatkuasakan dalam skrip): token ID Firebase projek **`e-outing-kusess`** (bukan `mykusess`), disahkan dengan
  `accounts:lookup` (kunci awam Wardenku; sandaran Firestore `settings/kiosk`). `guru` = peranan guru / warden / suwarden / pentadbir /
  admin dalam `staffRoles/{emel}`, dibaca melalui Firestore REST **dengan token pengguna sendiri** (peraturan Firestore: dokumen emel
  sendiri sahaja; 404 = bukan staf; cache 5 minit) → semua rekod, `q` (≥ 3 aksara) dan `mula` (100 setiap halaman). `murid` = ID
  DELIMa pada lajur `Emel` tab Users → rekod sendiri (padanan ID; nama hanya jika rekod tiada ID, supaya murid senama tidak bercampur).
  `TIADA` = akaun lain (ibu bapa, pondok jaga) atau murid bertanda TPS. ID kad / kod QR tidak dihantar ke pelayar.
- **Paparan guru** (v3.16.0 / API 1.1.0, permintaan pengguna): senarai TARIKH (`rk.hari`, terbaharu dahulu, bilangan rekod); tekan tarikh →
  `rekodMuatHari(t)` memuat rekod tarikh itu (`{tarikh}`), disimpan dalam `rk.rekodHari` (membuka semula tidak memuat lagi); tarikh terkini
  terbuka semasa mula (keputusan Claude: pengguna hanya meminta kumpulan yang boleh dibuka). Carian nama: `rekodCadang` mencadangkan hingga 8
  nama daripada `rk.nama` (≥ 2 huruf, tiada panggilan API semasa menaip); menekan cadangan atau Enter / Cari → `{q}` berhalaman 100, hasil
  di bawah tajuk tarikh biasa. Carian tarikh: `<input type=date>` (min / max = julat `hari`) → mod `tarikh`, satu kumpulan sentiasa terbuka.
  `rk.taip` = teks kotak carian (dikemas kini oleh `oninput`; `rekodLukis` melukis semula seluruh panel dan memulihkan fokus). Paparan
  murid tidak berubah (senarai rata di bawah tajuk tarikh). Tarikh kumpulan = `dK || dM` di kedua-dua belah (`hari_` dalam skrip).
- **Nama**: pengguna menamakan jubin `eouting` "Outing / PB" dalam Firestore dan meminta header "Outing dan Pulang Bermalam" (`NAMA_TERUS`;
  kelas `h1.panjang` mengecilkan tulisan di telefon). Dokumen lama masih menyebut "jubin e-Outing": itu jubin yang sama.
- **Antara muka**: tanpa log masuk → kad log masuk. Sesi Google yang tersimpan daripada lawatan lepas TIDAK dipakai automatik ("Teruskan
  sebagai …"); automatik hanya jika `state.portalAuth` (log masuk dalam sesi halaman ini) atau `currentStaffUser`. "Log keluar" (bukan
  staf) = `auth.signOut()` + `portalLogout()`; staf: "Tukar akaun" tanpa log keluar. Carian / muat semula mengekalkan senarai semasa
  sehingga jawapan tiba. Rekod dikumpulkan mengikut tarikh keluar (atau masuk); masa `h:mm pg/ptg` seperti Analisis Wardenku.
- **Kebenaran skrip**: pengguna menjalankan `eoutingUji` pada 3 Dis 2026 14:26 (log: Sheet "Sistem Outing dan Pulang Bermalam"; Kehadiran 6,855
  baris, 6,838 rekod dibaca, 17 dilangkau, 1,095 belum masuk, 0 tanpa ID, 1 Jul hingga 3 Dis 2026; Users 728 murid, 720 ada ID DELIMa, 1 TPS).
  Web app disahkan menjawab JSON dengan CORS (`GET` versi; `rekod` tanpa token → `SESI_TAMAT`). Skrip MyKUSESS yang baharu dicipta
  sentiasa memerlukan langkah ini sekali: sebelum itu Web app menjawab 403 HTML tanpa CORS.
- **Tanpa imbasan masuk** (±16% rekod): "Belum masuk" hanya jika keluar hari ini atau semalam; selainnya "Tiada rekod masuk" (v3.15.1).
- **PRIVASI (dimaklumkan kepada pengguna 3 Dis 2026)**: Google Sheet e-Outing boleh dibaca oleh SESIAPA yang ada pautan / ID (eksport
  CSV tanpa log masuk berjaya), termasuk tab Users (nama, ID DELIMa, ID kad semua murid). Skrip ini hanya memerlukan akaun DELIMa
  sebagai Viewer; jika pengguna menutup perkongsian umum, Sheet mesti dikongsi terus dengan akaun itu (dan akaun skrip Wardenku /
  AppSheet yang sedia memakainya).
- **Ikon semasa ujian**: jangan jalankan tangkapan skrin berulang dengan ikon Iconify sebenar. Pada 3 Dis 2026 beberapa larian berturut-turut
  menyebabkan `api.iconify.design` menjawab **429** kepada IP PC ini (ikon rosak buat sementara bagi sesiapa pada rangkaian yang sama).
  Ujian biasa memakai ikon tiruan; untuk pratonton dengan ikon sebenar, cache ikon ke cakera dahulu (seperti `tests/guruku/tangkap-laman.js`).
- **Belum ada / belum disahkan**: blok statistik `st*_`; ujian dengan akaun sebenar (saya tidak boleh log masuk); sama ada semua guru
  ada peranan dalam `staffRoles` Wardenku (guru tanpa peranan mendapat `TIADA`); sama ada lajur `Emel` tab Users lengkap.

## e-Relief: peraturan semasa (v1.9)
- **Akses**: emel log masuk dicari pada semua lajur tab `UsersGuru` (sheet guru); nama pada baris itu digunakan untuk
  borang, Rekod Saya dan lampiran. Emel pada baris guru yang berlainan (cth emel pejabat) ditolak. Admin = `ER_ADMIN_EMEL`.
- **Lewat**: borang untuk cuti bermula hari H lewat jika diisi selepas `jamLewat` (lalai 14:00) pada H-1; dikira
  daripada Timestamp, tiada lajur tambahan.
- **Guru**: hantar borang (nama automatik; **Tukar** untuk mengisi bagi pihak guru lain) dan **menambah lampiran** pada
  ruang yang masih kosong dalam rekod sendiri (serta Jenis Dokumen jika kosong). Tiada pengubahan atau pemadaman lain.
- **Admin**: Tetapan, kemas kini butiran rekod (bukan nama / tarikh), ganti lampiran, padam rekod (baris → tab
  `e-Relief Dipadam`, lampiran → Tong Sampah Drive).
- **Kumpulan Senarai** (v1.8.2): paparan Hari = satu kumpulan bagi hari yang dipilih; Minggu / Bulan = mengikut tarikh mula, dan cuti yang
  bermula sebelum tempoh itu di bawah "Bermula sebelum …". Rekod yang bermula lebih awal daripada tajuknya bertanda `.sejak`.
- **Tiada lampiran** (v1.8.3): rekod tanpa PDF dan tanpa gambar bertanda `.tiada-lamp` dalam tab Senarai untuk SEMUA guru (keputusan
  pengguna), kecuali sebab dalam `tetapan.tanpaLampiran` (admin: Tetapan → Lampiran bukti; lalai kosong). Dikira di antara muka
  (`tiadaLampiran`, `sebabTanpaLampiran`); sebab dibandingkan tanpa mengira huruf dan ruang berlebihan.
- **Bacaan**: jangan baca seluruh tab; guna `cariBaris_` (lajur Nama & tarikh) kemudian `bacaBaris_`. `muatAwal` membawa senarai
  tempoh lalai (minggu).
- **Cache pelayan** (v1.8.6): `guru_()`, `tetapan_()` dan `zon_()` dibaca sekali bagi setiap panggilan (`GURU_`, `TETAPAN_`, `ZON_`,
  dikosongkan dalam `doPost`; `simpanTetapan` mengosongkan `TETAPAN_`). Senarai guru dicache 6 jam melalui `cacheSimpan_` /
  `cacheAmbil_` (keping 30 000 aksara, kerana CacheService menolak nilai > 100 KB): guna dua fungsi itu untuk sebarang nilai cache yang
  boleh membesar. Emel tidak dikenali → `kenalGuru_` membaca UsersGuru semula (paling kerap sekali seminit, `guruBasi_`); admin menekan
  Muat semula → `muatAwal(true)` → `guru_(true)`. Guru yang dibuang kekal ada akses hingga itu berlaku atau 6 jam. Token dicache hingga
  tamat tempoh (≤ sejam). Zon masa / lokaliti dicache 6 jam, tetapi `keSel_` (tulisan) memaksa bacaan daripada Sheet. Baris tajuk tab
  sengaja TIDAK dicache (tab dikongsi dengan AppSheet). Belum disahkan dengan Sheet sebenar: minta log `ereliefUji` (baris "Cache senarai
  guru") dan `ms` panggilan `muatAwal`. Corak yang sama diport ke e-Booking 1.0.4 dan Wargaku 1.4.0 (pembantu cache disalin; jika satu
  dibaiki, baiki ketiga-tiganya).
- **Salinan terakhir dalam peranti** (v1.9.3, keputusan pengguna): jawapan `muatAwal` terakhir disimpan dalam `localStorage`
  (`erelief_awal_v1`: uid, versi, masa, anjakan jam, data) dan dipaparkan dahulu oleh `mula()`; `muatAwal` kemudian dipanggil di latar
  belakang (`tandaSegar`: ikon Muat semula berpusing) dan `pasangAwal(d, anjakan, penuh=false)` mengemas kini di tempatnya tanpa mengganggu
  borang yang sedang diisi. Dibuang apabila log keluar, akaun bertukar, `peranan: TIADA`, versi berubah atau selepas 7 hari. `mula(true)`
  (butang Muat semula) tidak memakainya. `sesiMula` membatalkan jawapan panggilan `mula()` yang lebih lama. Hanya `muatAwal` disimpan:
  jangan simpan lampiran, Rekod Saya atau data lain tanpa keputusan pengguna.
- **Tidak sepanjang hari**: ayat "Guru tiada pada waktu ke X hingga Y (masa)." di hadapan Nota; jadual waktu daripada
  `/waktu.js` mengikut tarikh mula; masa dikira semula apabila tarikh ditukar (`kemasMasaNota`) dan tidak ditulis jika hari-hari itu masanya berbeza.
- **PDF**: dijana dalam pelayar (`alatPdf`, `pdfRekodSaya`, `pdfAnalisis`, `pdfPenggantian`); jangan guna `window.print()`.
- **Fon PDF** (v1.8.1, juga e-Booking 1.0.3): Poppins dibenamkan (`muatFonPdf`, fail dalam `public/erelief/vendor/fon/`, lesen OFL);
  semua teks melalui `P.fon`, yang mendarab saiz dengan `SKALA_POPPINS` (0.92) kerana Poppins lebih lebar. `teksPdf` menapis aksara
  mengikut fon semasa (`PDF_POPPINS`); fail fon gagal dimuat → Helvetica. Poppins tiada ▲ ▼ →. Selepas mengubah PDF, lihat tangkapan
  `tests/out/erelief-*-pdf-*.png` dan `ebooking-*-pdf-*.png`. Belum ditukar: SiDIA, Guruku (repo HadirKUSESS) dan Kelasku (PDF pelayan).
- **PDF Jadual Ganti** (v1.8.4; `pdfPenggantian` → `lukisJadualGanti`; butang `#btnPdfGanti` hanya untuk admin sejak v1.9.1, keputusan
  pengguna: disorok di antara muka sahaja kerana PDF dijana dalam pelayar daripada data `penggantian` yang memang dihantar kepada semua guru): mesti SAMA dengan PDF "Jadual Ganti" Jadualku (fon Inter,
  ukuran, kedudukan setiap huruf); hanya warna aksen (`W.utama`, `W.aksen`) dan kaki berbeza. Tidak memakai `alatPdf`: unit pt, enjin
  teks sendiri yang meniru @react-pdf/textkit (larian + `kesInter` + kerning `Inter-kerning.json`, Knuth–Plass `pecah`, `rapatkan`),
  teks ditulis dengan `TJ` mentah. Lebar bekas lajur (`L1`, `L2`) = jarak lajur − 10; jangan ubah tanpa membandingkan semula.
  Pengesahan (fail contoh dan alat dalam `tests/out/reka-bentuk/`, tidak dijejak git kerana mengandungi nama guru sebenar):
  `node out/reka-bentuk/banding-jadual-ganti.js` (dalam `tests/`) menjana PDF dengan data contoh; bandingkan kedudukan glif
  dengan pypdf (sasaran: semua glif badan ≤ 0.001 pt) dan PNG. `... banding-jadual-ganti.js sukar` = data had (nama panjang, medan
  kosong). Fon / kerning dijana oleh `tests/out/reka-bentuk/inter/subset.js` dan `kerning.js` (lihat README e-Relief).
- **Penggantian** (v1.7): `penggantian(tarikh)` membaca tab `Penggantian` (lajur `ER_LAJUR_GANTI`, dipadankan ikut tajuk) bagi satu
  hari; tab itu DIBACA SAHAJA (diisi oleh penyusun jadual ganti, bukan oleh app ini). `saya` = nama `Guru Ganti` sama dengan nama
  pengguna dalam UsersGuru; `ws` = nombor WhatsApp guru ganti daripada lajur telefon UsersGuru (`guru_().tel`). Antara muka:
  objek `G`, paparan lalai `saya`, jawapan disimpan 2 minit sahaja (`G_SEGAR_MS`), kalendar dibina dalam pelayar seperti Takwimku
  (`pautanGoogle`, `teksIcs`). Data ujian: `isiGanti` dan `isiTelefon` dalam `tests/erelief/mock-gas.js`. Tarikh dipilih melalui input
  tarikh lut sinar di atas teks tarikh (`.pilih-tarikh`, `bukaPemilih`; `showPicker()` hanya pada komputer): `pilihTarikhG` dalam
  Penggantian dan `pilihTarikhS` dalam Senarai (v1.7.2; melompat ke hari / minggu / bulan yang mengandungi tarikh itu).
- **Paparan Semua** (v1.7.3): kumpulan `<details class="pg-kump">` bagi setiap guru yang tiada (`kumpulGanti`); lebih daripada `G_PANJANG` (10)
  kelas → bermula tertutup kecuali kumpulan yang ada kelas pengguna; pilihan pengguna dalam `G.lipat` / `G.semuaBuka`, ditetapkan semula
  apabila hari bertukar. Baris `.pg-baris.padat` (dua baris pada telefon). `tests/out/reka-bentuk/tangkap-penggantian.js` menangkap
  senarai 25 kelas dengan Poppins sebenar.
- **Kalendar iPhone** (v1.8.5): pada iPhone / iPad butang `#skIcs` membuka `urlIcs(a)` (GET `/exec?ics=1&…`; `doGet` → `icsGet_` →
  `teksIcs_`, jenis `text/calendar`) supaya iPhone terus memaparkan Tambah ke Kalendar; fail blob dimuat turun sahaja. `teksIcs_` (.gs) dan
  `teksIcs` (antara muka) mesti sama. Belum disahkan pada iPhone sebenar (Safari dan Chrome).
- **Analisis penggantian** (v1.8.0): suis `#segAnalisis` (`A.jenis` = `hadir` | `ganti`); `analisisGanti(tahun)` memulangkan baris padat tab
  `Penggantian` (tahun dipilih + tahun sebelumnya; tanpa bilik, catatan, telefon). Kiraan dalam pelayar: `kiraGanti`, paparan
  `lukisAnalisisGanti`, PDF `pdfAnalisisGanti`; cache berasingan `A.cacheG`. Satu baris = satu kelas; waktu daripada lajur Waktu.
- **PDF penggantian** (v1.9.0): suis `#pgMod` di atas tab Penggantian (`PP.mod` = `jadual` | `pdf`; `muatTabGanti`). Paparan lalai =
  tetapan `paparanGanti` (`pdf` lalai; admin: Tetapan → Tab Penggantian, v1.9.2); `PP.dipilih` = pengguna sudah menekan suis (kekal selepas
  Muat semula; ditetapkan semula apabila akaun bertukar atau tetapan disimpan). Tekan tarikh bertanda → popup `#modalPdfHari`
  (`bukaPdfHari`, `tindakPdfHari`: Lihat / Muat turun); tiada lagi senarai di bawah kalendar (keputusan pengguna). Folder Drive
  `ER_FOLDER_PDF_GANTI` (tetapan `folderPdfGanti`; admin menampal pautan dalam Tetapan, id hanya dihantar kepada admin) DIBACA SAHAJA.
  `pdfGanti(segar)` = semua PDF dalam folder + subfolder dua aras (`senaraiPdfGanti_`: Drive REST → `DriveApp`; cache 5 minit, dipecah
  melalui `cacheSimpan_`); tarikh daripada nama fail (`tarikhNama_`, hari dahulu), selainnya tarikh fail dicipta (`anggaran`).
  `failPdfGanti(id)` hanya menghidang id yang ada dalam senarai folder itu (≤ 15 MB): jangan longgarkan semakan ini. Antara muka:
  kalendar `#ppKalendar` (Isnin dahulu, `lukisPdfGanti`), pemapar `#modalPdfLihat` melukis halaman dengan PDF.js
  (`/kelasku/pustaka/`, dikongsi dengan Kelasku), `serahBlobPdf` untuk muat turun pada telefon; `lupakanPdfGanti()` dalam
  `kosongkanCache`. Ujian memakai PDF sebenar yang dijana dengan pdf-lib; ujian yang memerlukan Jadual penggantian memakai
  `keJadualGanti(page)`. Disahkan dengan folder sebenar (tangkapan skrin pengguna, 2 Dis 2026): folder boleh dibaca dan nama fail berbentuk
  `20261130 MON.pdf` (yyyymmdd + hari) dikenali.
  **Laporan bulanan** (v1.11.0): fail yang namanya ada perkataan "laporan" dan bulan tanpa hari (`bulanLaporan_`; cth `202611 NOV LAPORAN.pdf`)
  membawa `laporan: 'yyyy-MM'` dalam `pdfGanti`; antara muka memaparkannya dalam `#ppLaporan` di bawah kalendar bulan itu (Lihat / Muat turun,
  `tindakPdf`) dan `pdfTarikh` tidak mengiranya pada tarikh ia dimuat naik. Nama dengan tarikh penuh kekal PDF harian. Bahagian itu sentiasa
  dipaparkan ("belum ada" jika tiada). "Tiada senarai di bawah kalendar" (keputusan pengguna) masih terpakai bagi PDF harian.
- **Bar tab** (v1.7.1): 6 tab, 7 untuk admin (`.tab-modul.tujuh`). Ujian menyekat fon Google dan fon gantian lebih sempit daripada
  Poppins, jadi limpahan tidak kelihatan di sana: `semakBarTab` (uji-ui.js) mengukur dengan Verdana, dan
  `node out/reka-bentuk/ukur-tab.js` (dalam `tests/`, perlu internet) mengukur dengan Poppins sebenar. Jalankan selepas menambah tab.

## e-Booking: peraturan semasa (v1.0)
- **Kelas berbilang pilihan** (`EB_BERBILANG`): borang memaparkan kelas asas sahaja dan guru boleh memilih lebih daripada
  satu; ditulis `BERLIAN , INTAN` (EnumList AppSheet). Jangan senaraikan gabungan sebagai pilihan: `bahagian_` (pelayan)
  dan `pecahKelas` (klien) memecahkannya. "TANPA KELAS" tidak digabungkan dengan kelas lain dalam borang.
- **Akses**: sama seperti e-Relief (UsersGuru; admin = `EB_ADMIN_EMEL`). Pemilikan tempahan ditentukan oleh lajur `Nama`
  (tiada lajur emel dalam DataBooking).
- **Cache pelayan** (v1.0.4): sama seperti e-Relief v1.8.6 (`eb_guru_v2` 6 jam berkeping, token hingga tamat tempoh, `eb_zon_v1`,
  `GURU_` / `TETAPAN_` / `ZON_` sekali setiap panggilan, `kenalGuru_`, `muatAwal(true)` untuk admin). `ebookingUji` melog "Cache senarai guru".
- **Lajur Emel** (`emelTempahan_`): diisi dengan emel tempahan terdahulu guru itu, jika tiada emel log masuk / UsersGuru.
  Tab sebenar mungkin ada lajur yang belum dikenali; `ebookingUji` melog "Lajur lain" — tanya pengguna sebelum meneka.
- **Tab dikongsi dengan AppSheet**: jangan cipta tab, jangan tambah lajur, tulis hanya lajur yang dikenali
  (`tulisBaris_`), `KeyID` 8 heks dengan huruf a–d / f. Tarikh sebagai tarikh sebenar, masa sebagai teks `HH:mm:ss`.
- **Masa dibaca daripada teks paparan** (`getDisplayValues`, `minitSel_`): AM/PM, 24 jam, PG/PTG. Jangan guna nilai Date
  masa (1899) kerana ofset zon masa lama tidak tepat.
- **Peraturan** (pelayan): bertindih ditolak untuk semua (`tindih_`); guru: `maksMinit` (lalai 120), `hariAwal` (lalai 2
  hari kalendar), tiada tarikh lalu, bilik aktif sahaja. Admin dikecualikan daripada had guru, bukan daripada bertindih.
- **Guru**: tempah / ubah / padam tempahan sendiri. **Admin**: tempah bagi pihak guru lain (**Tukar**), ubah / padam
  mana-mana tempahan, tab Admin. Padam → salinan ke tab `DataBooking Dipadam`.
- **Tetapan**: Script Properties `EB_TETAPAN`. Sebelum disimpan (`auto`), bilik dan pilihan dijana daripada rekod
  (`nilaiData_`, cache 6 jam) + senarai lalai, kerana senarai sebenar AppSheet tidak diketahui.
- **Subjek bahasa asing** (v1.2.1): rekod AppSheet memakai tulisan asal (日本語, 한국어, Deutsch, Arab). Nilai itu kekal dalam Sheet, tetapan dan API; setiap paparan subjek
  mesti melalui `namaSubjek(v)`, dan borang memakai `pilihanSubjek()`.
- **Antara muka**: tab Bilik (senarai bilik → tempahan), Tempah (pemilih waktu `waktuPada(tarikh)` daripada `/waktu.js` + masa ditaip),
  Rekod Saya (semasa / minggu / bulan / tahun; lalai minggu), Analisis, Panduan, Admin. `halangan()` dalam borang
  mencerminkan peraturan pelayan supaya amaran muncul sebelum hantar.

## ID DELIMa: peraturan semasa (v1.0)
- **Tujuan**: murid, ibu bapa dan guru yang lupa kata laluan ID DELIMa (`@moe-dl.edu.my`) memohon reset. Pemohon tidak boleh log masuk
  dengan Google, jadi `mohon` ialah **satu-satunya fungsi tulis tanpa token** dalam semua modul: jangan jadikan ia contoh untuk modul lain.
- **Pengecam**: laluan `/delima/`, id jubin `delima`, `Delima.gs`, `DELIMA_CFG`, `DL_*`, `delimaUji`, tab `Reset DELIMa`, tema `#BE185D`.
- **Padanan** (pelayan sahaja): murid = nama penuh + ID DELIMa pada satu baris tab `Users`, dan No. KP pada baris itu atau (keadaan
  sebenar: tab `Users` tiada No. KP) pada baris tab `APDM` yang namanya sama (`padanMurid_`, `namaApdm_`; ditolak jika nama itu dimiliki
  lebih daripada seorang murid dalam `Users`); guru = ID DELIMa +
  nombor telefon pada satu baris `UsersGuru` (`padanGuru_`). Guru tanpa No. KP: keputusan pengguna (admin sendiri yang reset). Perbandingan
  melalui `kunciNama_` / `kunciKp_` / `kunciTel_`. Lajur dikesan daripada tajuk (`DL_POLA`); tetapan peranan lajur Wargaku tidak dibaca.
- **Jangan dedahkan rekod sekolah kepada orang awam**: jawapan `mohon` hanya `{jenis, idDelima, kataLaluan, masa, sedia}`; `TIDAK_SEPADAN`
  ialah satu mesej yang sama walau medan mana pun yang salah; ralat bacaan Sheet menjadi `RALAT_SISTEM` tanpa butiran. Setiap perubahan pada
  `mohon` mesti ada ujian API yang menyemak perkara ini.
- **Had**: 5 percubaan gagal bagi satu ID dalam 30 minit (`TERLALU_KERAP`), 150 permohonan setiap 10 minit bagi seluruh sistem (CacheService).
- **Kata laluan sementara** (`kataLaluan_`): perkataan Melayu `DL_KATA` (4–8 huruf) + nombor, **8–12 aksara** (keputusan pengguna, 2 Dis 2026).
  Skrip TIDAK menukar kata laluan DELIMa: admin menetapkannya secara manual dalam konsol pentadbir DELIMa.
- **Permohonan**: tab `Reset DELIMa` dalam Sheet Wargaku (dicipta oleh skrip; bukan jadual AppSheet). Mohon semula semasa `Menunggu` →
  kata laluan yang sama (`sedia`). `selesai` / `tolak` (admin) mengosongkan lajur kata laluan. Nama dan kelas diambil daripada rekod, bukan
  daripada apa yang ditaip. No. KP dan telefon tidak direkodkan.
- **Antara muka**: orang awam melihat borang serta-merta tanpa panggilan pelayan (`mula()` hanya memanggil `muatAwal` jika log masuk). Tiada
  localStorage. `tamat()` membuang kata laluan dan borang daripada skrin. Admin: pautan **Admin** di kaki halaman → tab Permohonan.
- **Lencana jubin** (portal, v1.36): `notisSemak` dalam `public/index.html` memuat `delima/config.js`, memanggil `bilMenunggu` dengan token
  admin dan mengisi `state.notis.delima`; `notisJubin(a, sub)` memaparkan `.role-notis` (menggantikan lencana BARU) pada jubin dan pada jubin
  utamanya. Hanya untuk `isAdmin()`, hanya jika jubin `delima` wujud, selepas jubin Firestore dimuat (`state.jubinDimuat`), dan setiap 2 minit.
  Modul lain yang perlukan lencana: tambah sumbernya ke `notisSemak`.
- **Ujian**: `tests/delima/` memakai data ujian Wargaku (`tests/warga/mock-gas.js`). Dalam `uji-ui.js`, `p.jam` mesti lebih awal daripada jam
  sebenar: token tiruan pelayar tamat sejam selepas jam sebenar, jadi jam pelayan tiruan pada masa hadapan membuat token "tamat tempoh".
  `tests/portal/firestore-tiruan.js` (Firestore tiruan) kini dikongsi oleh ujian portal dan ujian ID DELIMa.

## Wargaku: peraturan semasa (v1.4)
- **Jenama**: modul ini bernama **Wargaku** (dahulu Warga, ditukar pada v1.2.1). Gunakan Wargaku dalam semua teks yang
  dilihat pengguna. Pengecam teknikal kekal `warga`: laluan `/warga/`, id jubin, folder, `Warga.gs`, `WARGA_CFG`, `WG_*`,
  `wargaUji`, tajuk projek Apps Script "MyKUSESS Warga API".
- **Data sulit**: hanya guru `UsersGuru` (dan `WG_ADMIN_EMEL`) menerima data. Bukan guru: `muatAwal` → `peranan: TIADA`
  tanpa data, fungsi lain `TIADA_AKSES:`. Tanpa log masuk antara muka hanya memaparkan amaran dan tidak memanggil API.
- **Tiga keadaan lajur** (`lajurPapar_`): semua guru; `sorok` = admin sahaja (lalai `WG_SOROK`, termasuk IDmykusess);
  `buang` = tiada sesiapa (lalai `WG_BUANG`: QRcodeImgLink, QRmykusess). Jangan tapis di antara muka sahaja.
- **Kod QR**: `butiran('murid')` membawa `qr` (lajur peranan `qr` = IDmykusess) kepada semua guru walaupun lajur itu
  `sorok` — keputusan pengguna: teks disorok, kod QR dipaparkan. Dijana dalam pelayar (`svgQr`,
  `public/warga/vendor/qrcode.js`); jangan guna quickchart.io atau perkhidmatan luar lain.
- **APDM bersama butiran**: `butiran('murid')` membawa `apdm` (`apdm_`), supaya butang WhatsApp penjaga muncul tanpa
  panggilan kedua; `apdm(id)` kekal sebagai sandaran.
  Setiap fungsi baharu yang memulangkan data mesti melalui `wajibGuru_` dan `lajurPapar_`, dengan ujian API.
- **Gred** (v1.7.0): peranan `gred` (tajuk bermula "Gred"; boleh ditukar atau disorok admin) dipaparkan selepas `sub` oleh `subGuru` dan ditanda secara lalai dalam eksport guru. `sub` hanya memakai lajur Gred jika tiada lajur jawatan / opsyen.
- **Tiada data dalam peranti**: tiada localStorage / cache klien; `kosongkanData()` dipanggil apabila akaun bertukar. Jangan tiru
  salinan terakhir e-Relief di sini (data sulit).
- **Guru yang disorok** (v1.4.0, permintaan pengguna: guru yang sudah berpindah): `sorokGuru_()` membaca Script Property `WG_SOROK_GURU`
  (`{kata, nama}`; lalai `WG_SOROK_KATA = ['TPS']`, telah pindah sekolah). `penyorok_` memadankan `kata` sebagai perkataan penuh pada nama
  atau lajur peranan `sub` (jawatan), dan `nama` secara tepat. `senaraiGuru_`, `butiran('guru')` dan `gambar('guru')` TIDAK menghantar guru
  itu kepada guru; admin menerimanya dengan `sorok: 'kata' | 'nama'`. Jangan tapis di antara muka sahaja. Admin: kad **Guru yang disorok**
  dalam tab Admin (`lukisSorok`, `simpanSorok`), butang **Sorok daripada senarai** / **Papar semula** dalam popup guru (`sorokOrang`), dan
  pautan **Papar n guru yang disorok** dalam tab Guru (`SOROK.papar`). `simpanSorokGuru` memulangkan `{tetapan, guru}`. UsersGuru tidak
  diubah: guru itu masih boleh log masuk dan masih ada dalam senarai nama modul lain. Murid bertanda TPS tidak terlibat (tidak diminta).
- **Cache pelayan** (v1.4.0): sama seperti e-Relief v1.8.6 (`wg_guru_v2` 6 jam berkeping, token hingga tamat tempoh, `GURU_` / `TETAPAN_` /
  `SOROK_` sekali setiap panggilan, `kenalGuru_`, `muatAwal(true)` untuk admin). `selepasTulis_('guru')` mengosongkan cache senarai log masuk.
  `tetapan_()` masih membaca baris tajuk tiga tab pada setiap panggilan (sengaja tidak dicache: tab dikongsi dengan AppSheet).
- **Struktur tidak ditetapkan**: lajur dibaca daripada baris tajuk (`jadual_`), peranan dikesan (`WG_POLA`) dan boleh
  ditukar admin (`WG_TETAPAN`). Struktur sebenar UsersGuru / Users / APDM belum disahkan: `wargaUji` melog lajur,
  peranan, padanan gambar dan padanan APDM — minta log itu daripada pengguna sebelum mengubah pola.
- **ID rekod** `baris|nama` (`barisIkutId_`): baris disemak dengan nama; jika beralih, nama mesti unik.
- **Susunan**: senarai guru mengikut baris Google Sheet (permintaan pengguna; jangan susun mengikut abjad). Senarai murid
  disusun mengikut abjad di antara muka.
- **Guru melihat sahaja. Admin**: `simpan` / `tambah` / `padam` (guru dan murid sahaja; APDM dibaca sahaja). Hanya sel
  yang dihantar ditulis (`tulisSel_`, `nilaiSel_` memaksa teks untuk No. KP / telefon / formula). Padam → tab
  `Wargaku Dipadam` (satu sel JSON). Jangan tambah lajur atau cipta tab data.
- **Kemas kini gambar** (`simpanGambar`, admin): antara muka mengecilkan gambar (`sediaGambar`: 1000 px, JPEG ±300 KB) dan
  menghantarnya selepas `simpan` / `tambah`. Pelayan memilih folder mengikut awalan lajur gambar (`sasaranGambar_`:
  nama folder Drive = awalan AppSheet, selainnya `WG_FOLDER_SIMPAN`), menamakan fail cara AppSheet dan menulis
  `<folder>/<fail>`. Fail lama tidak dipadam. Skop `drive` penuh: perubahan skop memerlukan `wargaUji` dijalankan semula.
- **UsersGuru dikongsi** dengan log masuk e-Relief, e-Booking dan SiDIA: perubahan di sini mengubah akses modul itu.
- **Gambar**: dua folder lalai (`WG_FOLDER_GAMBAR`: murid, guru) digabung menjadi satu peta nama fail. `petaFail_` (Drive REST → `DriveApp`, subfolder 2 aras, cache 6 jam) → `failRekod_` (lajur gambar, emel,
  No. KP, nama) → `lakaran_` (160 / 480 px, data URL, cache 6 jam). Antara muka meminta gambar apabila baris kelihatan
  (`IntersectionObserver`), 12 sekali, 3 permintaan serentak.
- **WhatsApp** (klien sahaja): lajur APDM yang tajuknya sepadan `POLA_WS` (`bimbit … penjaga`) mendapat butang `wa.me`
  di bawah nama murid (`butangPenjaga`) dan di sebelah nombor dalam maklumat APDM (`butangWs`); `nomborWs` menambah 60.
  Paparan guru: lajur telefon guru (`wsGuru`: `POLA_TEL` kecuali pejabat / rumah / faks) mendapat butang di bawah nama dan
  di sebelah nombor. Lajur telefon lain hanya pautan `tel:`. Semua butang membawa mesej sedia ditaip (`?text=`): `TEKS_WS`
  ditetapkan oleh `mesejPenjaga` / `mesejGuru` apabila rekod dibuka (ayat lalai dipilih oleh pembantu, bukan pengguna).
- **Eksport senarai kelas** (v1.3.0; butang `#btnEksport` dalam paparan kelas sahaja → `modalEksport` → CSV / Excel / PDF):
  `eksportKelas(tingkatan, kelas)` memulangkan enam medan `WG_EKSPORT` sahaja (nama, tahap/tingkatan, kelas, jantina, rumah sukan,
  emel). Nama / tingkatan / kelas sentiasa dihantar (seperti `murid()`); jantina, rumah dan emel melalui `lajurPapar_` (`disorok` =
  admin sahaja, `tiada` = tidak dijumpai / dibuang). Peranan baharu `jantina` dan `rumah` (`WG_POLA`, boleh ditukar dalam tab Admin).
  Jangan tambah medan lain pada eksport tanpa bertanya pengguna. Fail dijana dalam pelayar: `csvKelas`, `xlsxKelas` (ZIP tanpa
  mampatan, `zipTanpaMampat`, tiada pustaka), `lukisSenaraiKelas` (reka bentuk PDF Jadual Ganti; warna `W.utama` / `W.aksen` Wargaku).
  Blok `<enjin-pdf-inter>` dan `<kes-inter>` dalam `public/warga/index.html` ialah SALINAN TEPAT daripada e-Relief (ujian UI Wargaku
  membandingkannya): ubah di e-Relief dahulu, kemudian salin. `EKSPORT` dan `failSedia` (URL blob) dikosongkan oleh `kosongkanData()`.
  `serahFail`: komputer muat turun terus; telefon `modalFail`. Tajuk sebenar lajur jantina / rumah sukan dalam tab Users belum
  disahkan: minta baris log "Eksport senarai kelas" daripada `wargaUji`.
- **Eksport senarai guru** (v1.6.0; butang `#btnEksportGuru` di atas senarai tab Guru → `#modalEksport` dalam mod `guru`): **tiada fungsi API**; fail dijana
  daripada `G.data`, iaitu apa yang `senaraiGuru_` hantar kepada pemanggil (lajur melalui `lajurPapar_`, guru melalui `penyorok_`). **Jangan tambah
  sumber data lain kepada eksport ini di antara muka**: jika lajur lain diperlukan, ia mesti datang melalui pelayan dengan `lajurPapar_` dan ujian API.
  `lajurGuru()` = nama dahulu, kemudian susunan Sheet, tanpa lajur peranan `gambar`; `kunci` = `nama | sub | emel | tel (wsGuru) | lain`. Lalai yang
  ditanda = semua kecuali `lain` dan lajur `sorok` (lajur Admin sahaja hanya sampai kepada admin, bertanda "admin sahaja", tidak ditanda). Nama sentiasa
  disertakan (kotak tanda dimatikan). `EKSPORT.pilih` (kunci = tajuk lajur) dan `EKSPORT.guru` (`{rekod, carian}`) dalam ingatan sahaja, dibuang oleh
  `kosongkanData()`. Baris = `rekod` yang dilukis `lukisGuru` (selepas carian dan `SOROK.papar`), **mengikut susunan baris Sheet** (jangan susun abjad).
  Popup `#modalEksport` dikongsi dengan senarai kelas: `bukaEksport` / `bukaEksportGuru` MESTI menetapkan `EKSPORT.mod`, `#ekTajuk`, `#ekNota` dan
  keterlihatan `#ekLajurKotak`. PDF: `lukisSenaraiPdf(JsPDF, fon, d, o)` ialah satu pelukis bagi kedua-dua senarai (`lukisSenaraiKelas`, `lukisSenaraiGuru`
  ialah pembalut); mod kelas (lajur tetap `SPEK`) TIDAK berubah. Mod guru: lebar lajur daripada kandungan (had nama 240 pt, lain 170 pt; tidak lebih
  sempit daripada tajuknya, kerana tajuk lajur tidak bersambung), menegak → melintang (panggilan kedua dengan `o.melintang`) → dikecilkan hingga minimum
  (nama 110, lain 46) → ralat `e.kekal` (dipaparkan dalam `#ekRalat`, popup kekal terbuka). `potong` memecah perkataan yang lebih lebar daripada lajurnya
  (emel). Kaki PDF memakai `kiniAnggar()` (`D.kini` + masa sejak `MASA_AWAL`), bukan jam peranti. CSV: Excel membuang sifar di depan nombor telefon
  apabila membuka CSV (fail .xlsx menyimpannya sebagai teks). Tajuk sebenar lajur UsersGuru (jawatan / emel / telefon yang dikesan) belum disahkan.
- **Antara muka**: tab Guru, Murid (pohon tingkatan → kelas → senarai; carian ≥ 2 huruf merentas tingkatan; butang APDM
  dalam butiran), Panduan, Admin. Paparan maklumat (`modalOrang`) ada butang tutup terapung (`.tutup-apung`, sticky). Dibina daripada e-Booking (CSS, ikon, utiliti, log masuk).

## Jadualku: peraturan semasa (v1.0; v1.4.1 menambah `peranan` untuk portal)
- **`peranan()` (v1.4.1, untuk PORTAL)**: `{peranan: 'GURU' | 'MURID' | 'LAIN', nama, sebab}` daripada `siapa_()` (TIADA → LAIN; tidak melontar
  bagi akaun di luar senarai; tanpa emel; tidak dikira statistik). Portal memakainya untuk memilih jubin yang dipaparkan (lihat "Portal:
  jubin mengikut kumpulan pengguna"). **Jika deployment Jadualku bertukar ID, portal mengikut `public/jadualku/config.js` secara automatik.**
  Jangan ubah bentuk jawapan ini tanpa mengemas kini `semakPeranan` dalam `public/index.html`.
- **Pengecam**: laluan `/jadualku/`, id jubin `jadualku`, `Jadualku.gs`, `JADUALKU_CFG`, `JW_*`, `jadualkuUji`, Script Property `JW_TETAPAN`,
  tema hijau zamrud `#166534` + aksen ambar `#B45309`. "Jadualku" juga nama app penyusun jadual pengguna yang menjana PDF itu (dan PDF
  Jadual Ganti yang ditiru e-Relief): modul ini hanya MEMAPARKAN PDF, ia tidak membaca atau menjana kandungan jadual.
- **Akses** (`siapa_`): guru = emel pada baris `UsersGuru` atau `JW_ADMIN_EMEL`; murid = ID DELIMa dalam lajur emel tab `Users`
  (`murid_`, cache mengikut emel); selainnya `peranan: TIADA` tanpa data. Guru disemak dahulu. Tiada fungsi tanpa token.
- **Satu pintu**: `bolehLihat_(siapa, jadual, tetapan)` menentukan butir yang boleh dilihat, dan dipakai oleh `muatAwal` (senarai) DAN
  `fail` (kandungan PDF). Murid: jenis `kelas` sahaja; `lihat: 'sendiri'` → kelas sendiri sahaja. Fungsi baharu yang memulangkan jadual
  mesti melaluinya, dengan ujian API bahawa murid tidak menerima jadual guru / bilik / induk (senarai, nama dan id fail).
  `butirPapar_` sengaja tidak menghantar nama fail asal atau id folder.
- **Jenis daripada nama fail** (`kelaskan_`; jadual susunan dalam `apps-script/jadualku/README.md`): awalan `<tahun> V<versi>` =
  versi (`huraiNama_`, `bandingVersi_`; versi semasa = versi terkini atau tetapan `versi`); tetapan `jenis` admin → INDUK → bermula dengan
  tingkatan 1–6 = kelas → nama UsersGuru = guru → kata bilik → nama orang (BIN / BINTI) = guru → padanan longgar guru → bilik
  (`agak`). Jangan jadikan fail tanpa tanda sebagai `kelas`: itu satu-satunya jenis yang dilihat murid.
- **Kunci** `k` = jenis + nama tanpa awalan versi (`kunciNama_`): dipakai oleh tetapan `jenis` / `milik` / `sorok` dan oleh senarai semat
  di peranti, supaya kekal apabila versi baharu dimuat naik (id fail Drive berubah).
- **Versi lama untuk rujukan** (v1.2.0, permintaan pengguna): `jadualUntuk_(siapa, tagMinta, segar)` → `{J0 (versi semasa), J, boleh}` ialah
  satu-satunya cara memilih versi; `versiBoleh_` = versi semasa + yang LEBIH LAMA jika `versiLama` membenarkan (admin: semua). Jangan
  tawarkan versi yang lebih baharu daripada versi semasa kepada bukan admin (jadual tahun depan yang belum diumumkan). `fail(id, versi)`:
  id fail versi lama mesti disertai versinya. `semakan` admin sentiasa `J0`. Antara muka: `S.versi` ('' = semasa), `tukarVersi`,
  `#pilihVersi` dalam `kadKuasa`, `#jalurVersi` pada setiap tab; `pasang(d)` mengambil `S.versi` daripada jawapan pelayan.
- **Tahun jadual untuk murid** (v1.3.0, permintaan pengguna): kelas murid datang daripada tab `Users`, jadi jadual tahun baharu tidak
  boleh sampai kepada murid sebelum admin mengemas kini tab itu. Tetapan `tahunMurid` (lalai `JW_TAHUN_MULA` = 2026; **bukan** tahun
  kalendar dan bukan "versi terkini") ialah tahun jadual tertinggi untuk MURID. `versiSemasa_(versiAda, t, tahunMaks)` memilih versi
  semasa; `jadualUntuk_` menghantar had itu hanya bagi `peranan === 'MURID'`, jadi `versiBoleh_`, `bolehLihat_` dan `fail()` menolak
  versi tahun yang belum dibuka tanpa kod tambahan. Guru dan admin tidak dihadkan. `simpanTetapan` tanpa `tahunMurid` mengekalkan nilai
  sedia ada (halaman lama dalam cache tidak mengunci semula); julat sah: `JW_TAHUN_MULA` hingga tahun kalendar + 1. Jawapan:
  `tahunMenunggu` (murid), `murid: {tahun, versi, versiGuru, tahunGuru, menunggu, …}` (admin). Jangan dedahkan tag atau fail versi yang
  menunggu kepada murid (ujian menyemaknya).
- **Disorok** (v1.1.0, permintaan pengguna): tetapan `sorok: {kunci: 1}` → butir `sorok: true` (jenisnya kekal). `bolehLihat_` menapisnya
  untuk guru dan murid; `kelasSaya_`, `milik`, tanda Baharu dan `kemasTerakhir` tidak mengiranya; admin masih boleh `fail(id)`. Jenis
  `'sorok'` v1.0 sudah tiada: `kemasTetapan_` memindahkannya ke `sorok`. Antara muka: `kadSorok` / `lukisSorok` / `lukisKepalaSorok`
  (`S.sorokCari`, `S.sorokTapis`, draf `A.sorok`); menanda satu kotak hanya mengemas kini baris itu (senarai tidak melompat).
- **Dibaca sahaja**: ujian API menolak sebarang kaedah tulis dalam `.gs`; skop `drive.readonly` + `spreadsheets`. Jangan tambah tulisan
  ke Sheet / Drive di sini; tetapan disimpan dalam Script Properties. **Jangan guna `spreadsheets.readonly`**: `SpreadsheetApp.openById`
  menolaknya pada pelayan sebenar (kesilapan v1.0.0; Google tiruan dalam ujian tidak menyemak skop). Sebelum menukar skop mana-mana
  modul, semak baris "Authorization" setiap kaedah yang dipanggil dalam rujukan rasmi Apps Script; perubahan skop = pengguna Run semula.
  **Run sahaja tidak cukup** (granular OAuth consent): skop baharu tidak diminta, skrip berjalan dengan kebenaran lama dan panggilan itu
  gagal dengan "You do not have permission to call …". Fungsi `…Uji` mesti memanggil `ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL)`
  dahulu (`mintaKebenaran_` dalam `Jadualku.gs`) dan JANGAN menelan ralat kebenaran dengan `try/catch`. Modul lain belum ada pembantu ini:
  salin apabila skop modul itu berubah.
- **Sheet tidak terbaca** (`guru_().ralat`): admin tetap masuk (`JW_ADMIN_EMEL`) dengan `amaran` + `semakan.ralatGuru` (`amaranGuru_`);
  `semakan.fail[].padan` kekal `true` supaya tab Admin tidak menyenaraikan semua fail guru; guru dan murid mendapat `SEMAK_GAGAL`.
- **Cache**: senarai fail 5 minit (`senaraiFail_`; Muat semula paling kerap sekali seminit), senarai guru 6 jam, murid mengikut emel
  6 jam (bukan murid: 2 minit). Pembantu cache disalin daripada e-Relief (`cacheSimpan_` / `cacheAmbil_`).
- **Antara muka** (`public/jadualku/index.html`, CSS asas dan corak log masuk daripada Wargaku, pemapar daripada e-Relief): guru: tab
  Saya (`kadMilik` + lakaran halaman pertama `lukisLakar`, carian merentas semua `lukisHasil`, `kadSemat`) · Guru · Kelas · Bilik · Induk
  (disorok jika tiada fail induk) · Panduan · Admin; murid: Kelas · Panduan. Peristiwa melalui atribut `data-buka`, `data-semat`,
  `data-muat`, `data-tab` (satu pendengar `click`). Kotak carian tidak dilukis semula semasa menaip (hanya `#hasil`).
- **Pemapar** (`buka`, `lukisHalaman`, `lukisKanvas`): PDF.js `/kelasku/pustaka/`; zum 50–400% = lebar CSS kanvas, dilukis semula pada
  resolusi itu (had 4096 px lebar, 12 juta piksel); **Putar** = `rotation` PDF.js (+90°), bukan CSS transform; `langkah` = jadual
  sebelum / selepas dalam jenis yang sama. Saiz semula tetingkap hanya melukis semula jika LEBAR berubah (bar alamat telefon).
  PDF disimpan dalam ingatan (`FAIL`, had 30, `lupakanFail` apabila akaun bertukar / Muat semula); tiada PDF dalam localStorage.
- **Semat**: `localStorage.jadualku_semat_v1` = `{uid: [k…]}` (keputusan pengguna); guru sahaja.
- **Tab Admin**: draf `A` (salinan `D.tetapan`), butang `#btnSimpanTetapan` muncul apabila `S.kotor`; `simpanTetapan` memulangkan
  `muatAwal` baharu → `pasang(d)`. `semakan.fail` = semua fail versi semasa dengan `auto`, `agak`, `padan`.
- **Ujian**: `tests/jadualku/mock-gas.js` (data Wargaku + folder `FAIL_UJI`; `pdfKecil` menjana PDF sah untuk PDF.js; Drive REST dengan
  `modifiedTime`), `uji-api.js`, `uji-ui.js` (termasuk jubin portal). `p.jam` mesti lebih awal daripada jam sebenar (token tiruan).

## Takwimku: peraturan semasa (v1.2)
- **Untuk semua**: `muatAwal` dan `senarai` terbuka (tiada token). Jangan letak data peribadi dalam takwim. Tulisan
  (`simpan`, `padam`) hanya pentadbir dalam `TK_TETAPAN.pentadbir` dan `TK_ADMIN_EMEL`; tetapan dan `segerak` admin sahaja.
- **Lima kalendar** tetap: `umum`, `pentadbiran` (v1.2.0, permintaan pengguna; ungu `#7E22CE`), `akademik`, `hem`, `kokurikulum`
  (`TK_KALENDAR`; nama dan warna di `TAKWIMKU_CFG`). Menambah kalendar = id baharu di kedua-dua tempat itu; antara muka melukis
  penapis, pilihan borang dan panduan daripada `TAKWIMKU_CFG.kalendar`. Aktiviti sedia ada tidak dipindahkan secara automatik.
- **Sheet milik skrip**: tab `Takwim` dicipta dan lajur yang hilang ditambah (`tab_`); tarikh `yyyy-mm-dd` dan masa `HH:mm`
  sebagai teks. Baris yang ditaip tangan dibaca dengan longgar (`tarikh_`, `masa_`).
- **Kalendar Umum automatik** (`segerak_`): cuti umum daripada ICS kalendar cuti Malaysia Google (ditapis: seluruh negara
  + `TK_NEGERI`), cuti persekolahan daripada `TK_KPM` (disalin daripada PDF rasmi KPM Kumpulan B; **tambah tahun baharu
  dengan menyemak PDF rasmi, jangan guna laman pihak ketiga**). Lajur `Sumber` (`auto:` / `diubah:`) dan `TK_AUTO_PADAM`
  memastikan suntingan dan pemadaman pentadbir tidak ditimpa. Pencetus mingguan `takwimSegerak` dipasang oleh `takwimkuUji`.
- **Antara muka**: tab Kalendar (bulan / minggu, tapis kalendar, popup hari `modalHari`, `?t=yyyy-mm-dd` membuka hari itu),
  Senarai, Panduan, Tetapan. Acara dimuat mengikut tahun (`A.tahun`, `perluTahun`) dan disalin ke localStorage
  (`takwimku_v1`) untuk paparan segera dan luar talian. Minggu bermula Isnin (`TAKWIMKU_CFG.mingguMula`).
- **Simpan ke kalendar** (klien sahaja): `pilihKalendar` membuka `modalKalendar` di atas popup hari (`tutupModal` mengekalkan
  kunci tatal selagi ada popup lain; Escape menutup popup teratas sahaja). Dua pilihan: `pautanGoogle` (pautan
  `calendar.google.com/calendar/render?action=TEMPLATE`) dan fail .ics (`teksIcs`). Kedua-duanya mengambil masa daripada
  `julatKal` (UTC, Malaysia = UTC+8; sepanjang hari = tarikh sahaja dengan tarikh tamat tidak termasuk): ubah di satu tempat itu.

## Statistik: peraturan semasa (portal v1.48, Statistik v1.0)
Portal → Admin → Statistik (admin sahaja). Dua sumber yang berasingan; butiran penuh dalam `apps-script/statistik/README.md`.

**1. Penggunaan modul (dikira oleh API setiap modul)**
- Blok `Statistik penggunaan` di hujung setiap `.gs` (sidia, pbdku, erelief, ebooking, warga, takwimku, delima, jadualku, kelasku, pdpcku, punchku, koku) adalah
  **salinan yang sama**: `ST_SIMPAN_HARI` (40), `stTarikh_`, `stCatat_(peranan, emel)`, `stKemas_`, `stBaca_`, `stPanggilan_(fn, hasil)`,
  `statistik()`. Pembetulan pada blok itu mesti dibuat dalam kesemua dua belas fail. **Modul baharu mesti menyalinnya**, memanggil
  `stPanggilan_(fn, hasil)` dalam `doPost` selepas `hasil` diperoleh, mendaftarkan `statistik` dalam peta API dan ditambah ke
  `STATISTIK_CFG.modul` (`public/config.js`).
- Hanya `muatAwal` (SiDIA: `getBootstrap`) dikira = satu bukaan app. Peranan diambil daripada `hasil.peranan` (SiDIA: `hasil.user.group`;
  ID DELIMa: `ADMIN` / `AWAM`; Kelasku: sentiasa `GURU`). Label peranan di portal: `ST_PERANAN` dalam `public/index.html`.
- Simpanan: Script Property `ST_<yyyy-MM-dd>` (waktu Malaysia) = `{b, u, s}`; `s` = cincangan 5 aksara tarikh + emel, dibuang apabila hari
  bertukar (`stKemas_`). **Tiada emel atau nama disimpan; jangan ubah ini tanpa persetujuan pengguna.** Pelawat tanpa log masuk
  (Takwimku, ID DELIMa) dikira sebagai bukaan sahaja.
- Kiraan tidak boleh menggagalkan panggilan asal: semuanya dalam cuba-tangkap, kunci `tryLock(800)` (jika sibuk, bukaan itu tidak dikira).
  e-Relief, e-Booking, Wargaku, Jadualku dan Kelasku ada ujian "kiraan gagal (cth Script Properties penuh) tidak menggagalkan app".
- `statistik()` hanya untuk admin tetap modul itu (bukan admin tambahan atau pelapor); ada ujian API bagi setiap modul.
- Ujian yang mengira Script Properties (`props.size` dsb.) mesti menapis kunci berawalan `ST_`. Mock: `getProperties`, `tryLock`
  (`tests/erelief/mock-gas.js`, `tests/pbdku/mock-gas.js`, `tests/sidia/mock-gas.js`).
- Portal memanggil `statistik` setiap modul secara selari; URL API dibaca daripada `<id>/config.js` modul itu (`stUrlModul`). Modul yang
  gagal dibaca ditunjukkan sebagai baris ralat tanpa menjejaskan yang lain.
- Tiada sejarah sebelum 3 Dis 2026. "Pengguna" dikira bagi setiap modul dan setiap peranan secara berasingan.

**2. Firestore: ANGGARAN yang dikira oleh portal (`apps-script/statistik/Statistik.gs` v2.0, portal v1.49)**
- **Mengapa anggaran**: Cloud Monitoring API (sumber angka rasmi) memerlukan akaun pengebilan pada projek pengguna API; `mykusess`
  berada pada pelan Spark. Log `statistikUji` v1 pengguna (3 Dis 2026): `403 This API method requires billing to be enabled … project
  #835602416475`. v1.0.x (Cloud Monitoring) tidak pernah berfungsi. Pengguna memilih anggaran portal berbanding naik ke Blaze. **Jangan
  cadangkan semula Cloud Monitoring kecuali projek dinaikkan ke Blaze.**
- **Portal** (`public/index.html`, bahagian FIREBASE): `db = fsKiraDb(firebase.firestore())`. Pembalut itu mengira setiap `get` (dokumen:
  1; pertanyaan: bilangan dokumen, sekurang-kurangnya 1; `fromCache` tidak dikira), `set` / `update` / `add` (1 tulisan), `delete`
  (1 pemadaman) dan `batch().commit()`. **Semua akses Firestore mesti melalui `db`**; kaedah Firestore baharu (cth `onSnapshot`,
  `where` sudah ada) mesti ditambah ke pembalut dan ke `tests/portal/firestore-tiruan.js`. `fsCatat` mengumpul, `fsHantar` menghantar
  `{fn: 'catat', args: [{b, t, p, m}]}` tanpa token 3 saat selepas operasi terakhir dan pada `pagehide` / tab disembunyikan
  (`keepalive`); `m` = 1 hanya bagi laporan pertama satu bukaan. Kegagalan diabaikan (bilangan itu hilang, tidak dihantar semula).
- **Skrip**: `catat(d)` ialah satu-satunya fungsi terbuka (`ST_AWAM`); nilai dihadkan `ST_MAKS` (400 / 100 / 100) dan apa-apa yang bukan
  integer positif menjadi 0; tiada data dipulangkan. Simpanan Script Properties: `FS_<tarikh waktu Malaysia>` = `{b, t, p, m, n}`,
  `FK_<tarikh waktu Pasifik>` = `{b, t, p}` (tempoh had harian Google), `FS_MULA`. Kunci `tryLock(5000)`; `kemas_` memadam `FS_` > 40
  hari dan `FK_` > 3 hari. `firestore()` (admin `ST_ADMIN_EMEL` sahaja) → `{sedia: true, anggaran: true, sejak, had, kuota, hari:
  [{t, baca, tulis, padam, buka, laporan}]}`. `had` = `ST_HAD` 50k / 20k / 20k (**andaian pelan Spark**).
- Skop: `script.external_request`, `userinfo.email` sahaja (`monitoring.read` dibuang dalam v2.0.0; `/exec` disahkan masih menjawab
  selepas skop dikurangkan). Skrip tidak menyentuh Firestore, Sheet atau Drive.
- **Tidak dikira**: bukaan yang gagal melapor, bacaan dari Firebase Console, sandaran `sahToken_` modul (Firestore REST `settings/umum`
  apabila `accounts:lookup` gagal) dan `kadSahkanAdmin_` Ganti Kad (`settings/kad`). Titik akhir terbuka boleh disalah guna untuk
  menaikkan angka (dihadkan setiap laporan sahaja).
- Skrip standalone: scriptId `1IcId0-56ItO9OYio9Y_6WREv8h0WgZx_VKS5A7gbnEZTTXmRGQr7FrI1`, deployment
  `AKfycbz9RM6HXSjdZ0eHOLtm--K78DtZ1Tax0zVdF1NPraDnK6C7PWemQuN0tlJY0VVksyqnNg` (sentiasa `clasp deploy -i`). Dimiliki
  `g-03355699@moe-dl.edu.my` seperti semua skrip lain (`clasp show-authorized-user`); projek Firebase `mykusess` (nombor `835602416475`)
  dimiliki `ibrahim.kadri@kusess.edu.my` (`firebase login:list`).
- Pengguna telah memberi akaun DELIMa peranan Monitoring Viewer + Service Usage Consumer pada projek `mykusess` semasa mencuba v1; ia
  tidak lagi diperlukan (pengguna dimaklumkan boleh membuangnya). Jangan ubah IAM projek pengguna tanpa persetujuannya.
- Ujian: `tests/statistik/uji-api.js` (16), `tests/portal/uji-ui.js` blok "Anggaran Firestore: laporan portal (catat)" dan "Admin →
  Statistik". `konteks()` dalam kedua-dua ujian portal memintas `https://script.google.com/macros/s/**` supaya laporan ujian tidak sampai
  ke API sebenar; **ujian pelayar baharu yang memuat portal mesti berbuat sama**.
- Pautan angka rasmi: `STATISTIK_CFG.konsol` (`console.firebase.google.com/project/mykusess/usage`; belum disahkan oleh pengguna bahawa
  ia membuka halaman yang betul).

## Kelasku: peraturan semasa (v3.1, dikemas kini hingga v3.20.0)
- **Skrip pusat, satu ruang bagi setiap guru**: `sediaRuang` mencipta folder `Kelasku MyKUSESS/<nama guru>` dan satu Sheet
  dalam Drive akaun deploy, dikongsi (Editor, tanpa emel notis) kepada emel peribadi guru itu sahaja. Daftar dalam Script
  Properties (`KL_AKAR`, `KL_R_<id>`, `KL_E_<emel>`). **Semua bacaan dan tulisan rekod mesti melalui `ss_()`** (Sheet guru
  yang log masuk, ditetapkan oleh `akses_()`); jangan sekali-kali membuka Sheet mengikut ID yang dihantar klien, kecuali
  `bukaLama_` yang menolak ruang guru lain dan menyemak guru itu ada akses kepada Sheet lama.
- **Struktur Sheet = Kelasku lama (v2.3.2)**: tab dan tajuk lajur dalam `HDR` tidak boleh diubah (import bergantung
  padanya). Pembantu `sh_`, `baca_`, `tulisBaris_` dan seumpamanya disalin daripada Kelasku lama.
- **Kiraan yuran** ada di dua tempat dan mesti sama: `kadar_ / hari_ / caj_ / ditaja_` (`Kelasku.gs`) dan
  `kadar / bilHari / caj / ditaja` (`public/kelasku/index.html`). Antara muka yang mengira; pelayan menyimpan rekod.
- **Surat / MC (v3.20.0)**: dua pintu ke borang yang sama (`#modalSurat`, `bukaSurat(id, kp)`): (1) butiran murid daripada senarai tab Yuran
  (`bukaMurid` → segmen `#muSegmen`: **Yuran lalai**, Surat / MC pilihan dengan bilangan surat murid itu → `#btnMuSurat`), (2) tab Surat →
  `#btnTambahSurat` → pilih murid. `bukaMurid(kp, idBuka, kekalTab)`: tanpa `kekalTab` bahagian kembali ke Yuran; `simpanSurat` / `padamSurat`
  memanggilnya dengan `true` supaya guru kekal di senarai surat murid itu. Murid yang sudah ditentukan (kp diberi, atau rekod sedia ada):
  `#suSiapa` (nama · kelas) dipaparkan dan `#suMuridKotak` disorok, tetapi `<select id="suMurid">` KEKAL dalam DOM (nilai borang dan ujian
  membacanya). Susunan borang mengikut tangkapan skrin Kelasku lama yang diberi pengguna: tarikh → jenis (cip) → kotak muat naik → Catatan /
  mesej ibu bapa → "Simpan surat". Semua lampiran masuk melalui `terimaFailSurat` (Pilih / ambil, `tampalSurat`, `jatuhSurat`, pendengar
  `paste` yang hanya bertindak apabila `#modalSurat` ialah popup teratas dan papan klip membawa FAIL: teks yang ditampal ke Catatan tidak
  disentuh). OCR (`bacaSuratAuto`) hanya untuk rekod baharu dan surat pertama; Catatan diisi **hanya jika kosong** (`sebab · klinik · perkara ·
  Tempat: … · Anjuran: …`), tarikh dan jenis hanya jika guru belum mengubahnya (`SU.tarikhDiubah`, `SU.jenisDiubah`). Butang dalam arkib:
  `#btnMuSurat` disorok oleh `body.mod-arkib`. Empat jenis surat (`JENIS_SURAT`) mesti sama dengan nilai `jenis` yang dipulangkan `huraiSurat_`.
- **Kepala laman seragam (portal 1.75.0)**: butang kepala setiap modul mengikut susunan ← · rumah · muat semula · log keluar, dengan maksud yang sama.
  Blok JS "Kepala laman seragam MyKUSESS" mesti SAMA dalam setiap modul: sunting `tools/kepala-seragam.js.txt`, salin ke semua modul, dan jalankan
  `node tests/portal/uji-kepala.js`. Modul baharu: letak `#btnKepalaKembali` (tersorok) sebagai butang pertama `.kanan-h`, ikon `anakKiri`, CSS
  `.btn-h.pusing .ik`, dan blok itu SEBELUM `pasangIkon()` yang terakhir. Paparan lain (cth `vAdmin`) didaftarkan dalam `window.KEPALA_MODUL.tutup`
  dan `.segar`. Jangan guna id `btnKembali` (sudah dipakai dalam kandungan Wargaku). Pada 360 px dengan empat butang, lencana versi turun ke baris
  sendiri (kepala ±12 px lebih tinggi): diterima.
- **Hantar MOEIS (v3.19.0, dipindahkan daripada Guruku)**: PDF laporan kehadiran bulanan disimpan sebagai `{folder} / TINGKATAN n / {n}{KELAS}… /
  T{n} {KELAS} - {BULAN} {TAHUN}.pdf`, SAMA seperti Guruku (`_migrasi/HadirKUSESS/apps-script/HantarMoeis.gs`): **jangan ubah susunan folder
  atau nama fail**, kerana status dibaca TERUS daripada folder Drive dan fail lama mesti terus dikira. **Guru juga memuat naik terus ke
  folder kelas dengan nama bebas** (`NOVEMBER.pdf`, `BULAN 11.pdf`, `11 NOV 2026 …`; folder kelas bernama `1BERLIAN-HUSNA`), jadi sejak
  v3.19.1 kelas = FOLDER (awalan `{n}{KELAS}`) dan bulan dikenal daripada nama fail (`moeisHurai_` / `moeisPadan_`; nama tanpa tahun ikut
  tarikh cipta). Jangan kembali kepada padanan awalan `T{n}{KELAS}{BULAN}{TAHUN}` sahaja. **Jangan gabungkan beberapa `in parents` dengan
  OR dalam satu pertanyaan Drive: hasilnya tidak lengkap tanpa ralat** (2 daripada 25 folder); guna `moeisIsi_` (satu folder satu pertanyaan,
  `fetchAll`). Folder yang terbuka kepada sesiapa dengan pautan boleh disemak tanpa log masuk di
  `https://drive.google.com/embeddedfolderview?id=<ID>#list` (begitulah susunan sebenar ditemui). Tiada tab / Sheet untuk MOEIS. **Semua guru** dalam UsersGuru boleh
  menghantar dan melihat semua kelas (keputusan pengguna): `statusMoeis` / `hantarMoeis` memanggil `wajibGuru_()`, BUKAN `akses_()`, dan di
  antara muka kedua-duanya dalam `FN_ADMIN` supaya `tahun: ''` dihantar (jika tidak, pelayan menolaknya semasa arkib dilihat). `Drive.Files.list`
  bagi folder tanpa akses memulangkan senarai KOSONG, bukan ralat: `moeisFolder_` membuka folder induk dengan `Drive.Files.get` dahulu.
  Pelayan menolak penghantaran kedua bagi kelas + bulan yang sama (antara muka juga tidak menawarkannya); fail tersilap dibuang dalam Drive.
  CSS arkib (`body.mod-arkib .zon-muat`, `.baris.lekat .btn`) dikecualikan bagi `#modalMoeis`. Akaun deploy mesti Editor folder itu;
  semak dengan `GET {apiUrl}?semak=moeis`. Tab Hantar MOEIS dalam Guruku sudah dibuang (Guruku V1.56, portal 1.74.2); Kelasku kini satu-satunya tempat menghantar.
- **Kunci guru kelas (v3.18.0)**: guru kelas setiap kelas = tab `MENTOR` dalam Sheet `KL_MENTOR_ID` (fail BERLAINAN daripada KusessApp; baris 1:
  `KELAS | NAMA KELAS | GURU KELAS (short aSc) | NAMA PENUH`). Hanya NAMA KELAS dan NAMA PENUH dibaca (`mentor_`, cache 10 minit `kl_mentor_v1`).
  **Padanan nama sahaja** (keputusan pengguna): `kunciNama_` (huruf besar, tanda baca dibuang) lawan nama `UsersGuru`; tiada padanan, nama berganda
  atau TPS = `indeks -1` = tiada sesiapa boleh mendaftar kelas itu. Kelas dipadankan dengan `kunciKelas_` (kurungan dibuang: `1 BERLIAN (DLP)` →
  `1 BERLIAN`); **jangan bandingkan dengan `normKelas_` sahaja**. Kunci = `KL_ADMIN.kunciGuru` (lalai mati). **Senarai itu untuk SATU tahun
  persekolahan** (v3.18.1; `tahunGuruKelas_()` = `KL_ADMIN.tahunGuru`, lalai `KL_MENTOR_TAHUN` 2027): `kunciGuru_(tahun)` benar hanya bagi
  pendaftaran tahun itu, jadi **setiap pemanggil mesti menghantar tahun pendaftaran**; pendaftaran tahun lain tidak dikunci. Apabila sekolah
  mengemas kini tab MENTOR untuk tahun berikutnya, admin menukar tahun senarai dalam kad Guru kelas. Setiap fungsi yang menetapkan `r.kelas`
  mesti memanggil `wajibGuruKelas_(saya, kelas, kekal)` SEBELUM `wajibKelasBebas_`: `sediaRuang` (kekal `[]`), `tukarKelas` (kekal = kelas sedia ada,
  supaya rekod lama tidak terkunci), `mulaTahunBaharu` (kekal `[]`). Admin tidak dikecualikan. Tab MENTOR tidak terbaca + kunci hidup = semua
  ditolak (selamat secara lalai). **Kunci tidak menyekat pembukaan ruang yang sudah wujud** (disahkan pengguna 9 Dis 2026: "tak perlu kunci dahulu rekod
  sedia ada"; `lepasKelas` sedia ada untuk admin). `kelasBerguru` (`ringkasKelasGuru_`, dalam `muatAwal` bagi guru tanpa ruang, kunci hidup atau mati): bilangan sahaja daripada `KL_L_`;
  jangan tambah RM, nama murid atau emel (ada ujian). Ujian: `isiMentor(p, baris)`; tanpanya Sheet itu "tiada kebenaran".
- **Murid ditaja (v3.16.0; aliran kerja ditetapkan pengguna 9 Dis 2026)**: (1) guru menerima senarai murid yang ditaja; (2) guru
  mengisytiharkan mereka: **bayar = 0, baki penaja = caj**; (3) guru menerima slip bayaran pukal bank; (4) guru merekodnya sekali:
  **bayar = caj, baki = 0**. **Mengisytihar tidak sekali-kali merekod bayaran** (bayaran automatik v3.15.0 ialah salah faham dan sudah
  dibuang: jangan pulihkannya). `tetapkanPenaja({penaja, ditaja, kp})` hanya mengubah `Penaja` / `Yuran Ditaja` (penaja kosong = buang).
  `simpanBayaranPenaja({penaja, tarikh, rujukan, bank, catatan, kp, kod, jumlah, resit})`: satu rekod (ID sendiri, `idUnik`) bagi setiap
  murid penaja itu yang ada `bakiTaja`, kaedah `KL_KAEDAH_TAJAAN`, satu fail slip yang DIKONGSI (`Resit ID` sama). Setiap tempat yang
  membuang lampiran bayaran mesti menyemak `resitDikongsi_(resitId, idBayaran)` dahulu (`simpanBayaran`, `padamKekalBayaran`).
  `jumlah` daripada klien yang tidak sama dengan kiraan pelayan ditolak sebelum apa-apa ditulis atau disimpan. `kira_` / `kira`:
  `baki` = dituntut daripada penjaga (yuran ditaja: 0; dipakai oleh Tertunggak, peringatan WhatsApp, penyata), `bakiTaja` = menunggu
  penaja. Status `taja` = `baki <= 0` dan `bakiTaja > 0`; `selesai` = kedua-duanya 0 (`kira`, `ringkasYuran_`; sama dengan
  `Menunggu penaja` dalam tab Ringkasan). Antara muka: `#btnPenaja` → `#modalPenaja` (dibuka pada langkah 2 jika ada baki penaja),
  keadaan `PN`; senarai langkah 1 mengikut tapisan kelas (`muridTapis`), langkah 2 semua murid penaja itu; `#yPenaja` = jumlah
  menunggu penaja (tidak masuk Tertunggak). Kedua-dua API bukan `KL_BACA` (ditolak semasa arkib).
- **Jumlah dibayar mengikut jenis yuran (v3.14.0)**: `kutipanYuran(semua)` di antara muka (tab Yuran, `#yKutipJadual`) dan `ringkasYuran_` di
  pelayan (laporan admin) mesti memberi angka yang sama. Yuran `ikutKadar` dipecahkan mengikut `kadar(m)` / `kadar_(m, t)`:
  `{k: RM sehari, murid: murid pada kadar itu, bil: antaranya yang telah membayar (bayar > 0), bayar: RM}`, kadar tertinggi dahulu.
  Dipaparkan sebagai `RM 3 × <bil> murid = RM …` (`barisKadar`; **bil, bukan murid**: keputusan pengguna 9 Dis 2026). Tab Yuran sentiasa
  menyenaraikan `kadarBiasa` dan `kadarRendah` walaupun kosong; pelayan hanya kadar yang ada muridnya. Kadar manual = baris sendiri.
  Jumlah `kadar[].bayar` = `bayar` yuran itu, dan jumlah semua yuran = angka Dikutip (ada ujian). Bentuk `KL_L_` berubah →
  naikkan `KL_VERSI_LAPORAN` (kini 5; 4 dan 5 = maksud `taja` berubah dalam v3.15.0 dan v3.16.0). Pratonton dengan data contoh (tab Yuran, popup Murid ditaja, laporan Kutipan): `node tests/kelasku/tangkap-laman.js [awalan] [lebar]`.
- **Lampiran**: fail baharu ke subfolder `Resit` / `Surat` guru (jenis daripada bait sebenar). `lihatLampiran` dan
  `buangFail_` hanya menyentuh fail yang dirujuk dalam Sheet guru DAN berada dalam folder ruangnya (`dalamRuang_`).
  Lampiran rekod lama dibaca daripada tab `ResitData`.
- **APDM**: `huraiMurid_` membaca tajuk gaya APDM (NAMA, NO. PENGENALAN, TAHUN / TINGKATAN, NAMA KELAS, STATUS PENGAJIAN,
  penjaga 1 / 2). Segerak hanya menambah murid dan mengisi medan kosong; tiada yang dipadam atau ditimpa.
- **Setiap API tulis memulangkan `muat_()` penuh**; antara muka memanggil `terima(d)`. Tiada rekod dalam localStorage.
  `muat_()` juga mengemas kini tab `Ringkasan` (`kemasRingkasan_`, hanya apabila cap jarinya berubah), jadi API tulis baharu
  yang menjejaskan yuran mesti terus memulangkan `muat_()`.
- **Ruang yang dibuka** ditentukan oleh `pilihRuang_`: id `ruang` daripada klien diterima hanya jika guru itu pemilik atau
  rakan (`KL_K_<emel>` + `rakan` dalam ruang); selainnya ruang sendiri. Fungsi urusan ruang (`tukarKelas`, `importLama`,
  `mulaTahunBaharu`, `tambahRakan`, `buangRakan`) mesti memanggil `wajibPemilik_`.
- **PDF** (`penyataPdf`, `resitPdf`) dijana atas permintaan dan dipulangkan sebagai base64; jangan simpan dalam Drive atau
  buat pautan awam. HTML PDF mesti melalui `eh_` (data murid) dan kiraan `kira_` (sama dengan `kira` di antara muka).
- **OCR** (`bacaResit`, `bacaSurat`) hanya mencadangkan: antara muka mengisi medan kosong sahaja dan guru menyemak. `huraiResit_`,
  `ocrTeks_`, `eksportTeks_` disalin daripada Kelasku lama.
- **Dokumen bercetak** (`htmlResit_`, `htmlSurat_`) dijana di pelayan dengan gaya sebaris dan `eh_`; pratonton, cetakan dan
  PDF memakai HTML yang sama. Lampiran PDF ditukar kepada gambar di pelayar (PDF.js dalam `public/kelasku/pustaka/`) dan
  dihantar semula melalui `gambar`; pelayan mesti menapisnya dengan `gambarSah_`.
- **Tahun baharu** menukar `ss` ruang kepada Sheet baharu dan menyimpan yang lama dalam `arkib`. Arkib dilihat dengan `tahun`
  dalam permintaan (baca sahaja): fungsi baharu yang hanya membaca mesti ditambah ke `KL_BACA`; yang menulis jangan.
- **Pautan penyata** ialah satu-satunya fail yang dikongsi secara awam (subfolder `Penyata`). Jangan masukkan pendapatan atau
  No. KP penuh ke dalam `penyataBahan_`; fungsi yang mengubah bayaran murid mesti memanggil `kemasPenyataSenyap_`.
- **Satu kelas, satu ruang (v3.12.0)**: kelas yang sudah ada dalam `kelas` ruang guru LAIN bagi tahun persekolahan yang sama tidak
  boleh dipilih. `kelasDiambil_(tahun, kecualiId)` → `{NAMA KELAS: nama guru}`; **tidak dikira**: ruang guru itu sendiri, ruang yang
  pemiliknya bukan lagi guru aktif (TPS atau tiada dalam UsersGuru; supaya guru pengganti tidak tersekat), dan ruang yang tahun
  rekodnya LAIN (`tahunRuang_` membaca `KL_L_<id>.tahun`; tahun belum diketahui = dikira). `wajibKelasBebas_(kelas, tahun,
  kecualiId, kekal)` melontar `KELAS_DIAMBIL` dan mesti dipanggil oleh setiap fungsi yang menetapkan `r.kelas`: `sediaRuang`
  (tahun dibuka; dalam kunci skrip), `tukarKelas` (tahun ruang; `kekal` = kelas sedia ada, supaya pertindihan lama tidak mengunci
  guru) dan `mulaTahunBaharu` (tahun baharu; SEBELUM Sheet baharu dicipta). `muatAwal` (belum sedia) dan `senaraiKelas(tahun)`
  menanda kelas dengan `guru` (nama sahaja, tiada emel); kelas bebas kekal `{nama, bil}`. Antara muka: `butangKelas` melukis
  `button.diambil` (`aria-disabled`, tanpa `data-k`, ditekan = `kelasDiambil` memaparkan sebab) dan `notaDiambil`; Tukar kelas
  menghantar `D.tetapan.tahun`, Tahun baharu menghantar tahun baharu.
- **Lepaskan kelas (v3.13.0, admin sahaja)**: `lepasKelas(idRuang, kelas)` membuang satu kelas daripada `KL_R_<id>.kelas` (dalam kunci
  skrip) dan memulangkan `senaraiRuang_()`. **Hanya daftar ruang yang diubah: Sheet guru itu tidak dibuka dan tiada rekod dipadam**
  (jangan tambah `log_` atau tulisan lain ke Sheet guru lain di sini), jadi baris kelas itu kekal dalam laporan selagi muridnya
  masih ada. Ruang boleh tinggal dengan `kelas: []` (antara muka memaparkan "Buku rekod guru kelas" / "Belum dipilih"; `kelasSah_`
  tetap mewajibkan sekurang-kurangnya satu kelas apabila guru memilih semula). `r.dilepas` = 6 terakhir `{kelas, masa, oleh}`:
  dipulangkan dalam `muat_().ruang.dilepas`, dipaparkan kepada guru sebagai `#kelasDilepas` (14 hari) dan dibuang oleh
  `tukarKelas` / `mulaTahunBaharu`. Bukan `KL_BACA` (ditolak semasa arkib); dalam `FN_ADMIN` di antara muka. Antara muka:
  `lukisRuang(s)` dalam Tetapan admin → Ruang guru, butang `button[data-lepas]`, `lepasKelas(btn)` dengan `sahkan`, kemudian
  `LP.data = null` supaya `tukarBahagian('laporan')` memuat semula laporan.
- **Kelas berganda dalam laporan (v3.12.0, antara muka sahaja)**: `kelasBerganda(d)` menanda kelas yang ada dalam lebih daripada
  satu ruang dengan tahun rekod yang sama (atau tahun salah satunya kosong). Kelas ruang = kelas BARISNYA (murid yang ada; murid
  kelas lama kekal selepas Tukar kelas), atau `r.kelas` jika tiada baris. `lpGanda(A)` (amaran `#lpGanda`, di atas `lpRingkas`,
  turut dicetak), cip `.cip.ganda` dan "(berganda)" dalam jadual cetakan. Jumlah keseluruhan TIDAK dinyahganda.
- **Tab Admin (v3.9.0)**: `#vAdmin` dengan bahagian Laporan dan Tetapan. `saya.admin` = mana-mana emel peribadi pada baris
  UsersGuru yang sama ada dalam `KL_ADMIN_EMEL` (jadi ID DELIMa admin juga admin); `saya.pelapor` = admin, atau guru dalam
  `KL_ADMIN.pelapor` (`bolehLapor_`). Pelapor hanya boleh memanggil `laporanYuran`; `tetapanAdmin`, `simpanTetapanAdmin` dan
  `senaraiRuang` kekal admin sahaja. Antara muka menghantar `tahun: ''` bagi fungsi dalam `FN_ADMIN` (tidak terikat pada arkib).
- **Laporan semua kelas** (`laporanYuran(sejak)`): **agregat sahaja** mengikut kelas (`ringkasYuran_`: murid, selesai, taja,
  separa, belum, `bayar`, `baki`, dan bagi setiap yuran aktif `siap / taja / separa / belum / bayar / baki`, + `kadar` bagi yuran ikut kadar harian sejak v3.14.0) dan penggunaan
  setiap ruang (`gunaRuang_`: bilangan resit, surat, tarikh rekod terakhir; `aktif` = kali terakhir GURU itu membuka atau
  merekod; `dicipta`; bilangan rakan). Jangan tambah nama murid, No. KP, rujukan resit, emel guru atau pautan Sheet (ada ujian
  API yang menyemaknya). Ringkasan setiap ruang disimpan dalam Script Property `KL_L_<id ruang>` (`v: KL_VERSI_LAPORAN`;
  naikkan versi itu apabila bentuknya berubah supaya ringkasan lama dikira semula) oleh `muat_()` melalui `simpanLaporan_`
  (ditulis hanya apabila berubah atau cap `aktifMs` sudah lebih sejam), jadi laporan biasanya tidak membuka Sheet sesiapa.
  `kiraLaporanRuang_` ialah **satu-satunya pengecualian** kepada "semua bacaan melalui `ss_()` ruang sendiri": ia menukar
  `RUANG_ / SS_ / ARKIB_` sementara, menetapkan `BACA_SAHAJA_` (dengannya `sh_()` tidak mencipta tab dan `baca_()` tidak
  menambah lajur) dan memulihkan semuanya dalam `finally`; ia mengekalkan `aktif` lama. Satu panggilan mengira ±20 saat
  (`KL_MASA_LAPORAN`) dan memulangkan `tertunda`; antara muka (`muatLaporan`) menyambung dengan `sejak` yang sama.
- **Antara muka laporan**: `agregatLaporan(d)` (jenis yuran digabung mengikut NAMA), empat pelukis `laporanKelas`,
  `laporanYuranJenis`, `laporanKutipan`, `laporanGuna`, masing-masing memulangkan `{bil, ringkas, senarai, jadual}` (`jadual` =
  jadual cetakan, disorok pada skrin). Status mesti sama dengan `kira`. Kelas jalur `j-selesai / j-taja / j-separa / j-belum`
  (bukan `.separa`, yang sudah dipakai oleh borang). Keadaan `LP`, `AD`, `YL` dikosongkan oleh `kosongAdmin()` apabila akaun
  bertukar.
- **Tetapan admin** (Script Property `KL_ADMIN`: `{pelapor, lalai, yuran, masa, oleh}`): `yuranLalai_()` dan `tetapanLalai_()`
  memberi nilai permulaan kepada `sediaTab_` (ruang BAHARU sahaja; `tetapan_()` ruang sedia ada masih memakai `TETAPAN_LALAI`
  terbina sebagai sandaran). Nilai teks melalui `selamat_` sebelum ditulis ke Sheet. `simpanTetapanAdmin(d)` hanya mengubah
  medan yang dihantar; `yuran: []` memulihkan `YURAN_LALAI`.
- **Kunci tahun (v3.10.0)**: `tahunDibuka_()` = `KL_ADMIN.tahun`, atau `KL_TAHUN_MULA` (2026) jika belum ditetapkan. **Jangan
  sekali-kali memakai tahun kalendar** sebagai tahun persekolahan lalai: senarai murid datang daripada tab `APDM` yang dikemas
  kini oleh admin, jadi tahun baharu hanya sah selepas admin membukanya. `mulaTahunBaharu` dan `simpanTetapan` (apabila tahun
  diubah) menolak tahun selepas itu dengan `TAHUN_DIKUNCI`; `tetapanLalai_()` dan sandaran `tetapan_()` memakai tahun dibuka.
  Admin boleh menetapkan `tahun` antara `KL_TAHUN_MULA` dan tahun kalendar + 1, dan boleh menurunkannya semula (ruang yang sudah
  memulakan tahun itu tidak disentuh). Antara muka: `D.tahunDibuka`, banner `#tahunDikunci`, kad `#adTahun`.

## PdPcku: peraturan semasa (v1.0)
- **Ejaan jenama: PdPcku** (huruf c kecil, seperti "PdPc"; dibetulkan oleh pengguna pada 4 Dis 2026, v1.3.2). Jangan tulis ejaan lama dengan C besar
  dalam teks, dokumen atau mesej commit.
- **Pengecam**: laluan `/pdpcku/`, id jubin `pdpcku`, `Pdpcku.gs`, `PDPCKU_CFG`, `PC_*`, `pdpckuUji`, Script Properties `PC_SS` (id Sheet rekod)
  dan `PC_TETAPAN`, tema ungu nila `#5B21B6` + aksen ambar. Skrip `1flsCPa1_9M6hXFIviqn9qSJzd2Lp7K1WD4tttsXRgRi_F2_iOE4uYyDQ`, deployment
  `AKfycbwS-iBxCd7Sp4_11Qpd1xVn-bPkTvVVAVrt8tiZFeMA_vgFeQOugTJxzbr90IxfoYxO`. Nama modul dipilih pengguna ("PdPcku"); istilah dalam teks: "PdPc".
- **Tujuan**: keberadaan murid DALAM KELAS pada setiap waktu (mengesan murid yang ada di sekolah tetapi tidak masuk kelas). Bukan kehadiran
  ke sekolah: itu Guruku → Kehadiran (projek Firebase `hadirkusess`, sekali sehari). Jangan gabungkan kedua-duanya tanpa diminta.
- **Akses** (keputusan pengguna): SEMUA guru `UsersGuru` merekod dan melihat semua laporan; murid tiada akses; tiada fungsi tanpa token.
  Sesi diubah / dipadam oleh perekodnya atau admin; kumpulan oleh pemiliknya atau admin; `simpanTetapan` dan `statistik` admin sahaja.
  `PC_HARI_BELAKANG` = 30 hari (admin tiada had); tarikh selepas hari ini ditolak.
- **Murid dari APDM** (keputusan pengguna), bukan `Users`. **No. KP tidak pernah keluar daripada skrip**: antara muka dan rekod memakai
  `idMurid_` (cincangan). Ada ujian API yang menyemak tiada No. KP dalam jawapan, baris Sheet dan PDF: jangan tambah No. KP atau emel murid.
- **Simpanan**: satu Sheet dicipta oleh skrip (`buku_(true)`, hanya di dalam kunci skrip dan hanya oleh fungsi tulis); tab `Sesi <yyyy-MM>`
  (satu baris = satu sesi; `Ahli` = id semua murid sesi itu, `Catatan` = yang bukan hadir sahaja) dan `Kumpulan`. Semua lajur teks; tiada baris
  dipadam (lajur `Dipadam`). Membaca sahaja tidak mencipta Sheet. Sheet `PC_SS` yang tidak dapat dibuka TIDAK diganti (ralat), supaya rekod
  tidak berpecah. `bacaSesi_(bulan, penuh)`: `penuh = false` membaca 17 lajur pertama sahaja (tanpa Ahli / Catatan) untuk `muatAwal`.
- **Aras tingkatan (v1.1.0)**: rehat dan makan tengah hari TIDAK sama bagi semua tingkatan (maklum balas pengguna). `waktu[i].j` = jenis
  bagi aras `a` (tingkatan 1–3, peralihan); `j2` (disimpan hanya jika berbeza) = jenis bagi aras `b` (tingkatan 4 ke atas). `aras_(kelas)` =
  nombor pertama nama kelas ≥ 4; `jenis_(w, aras)`. Masa loceng satu set sahaja (belum ada jadual berasingan mengikut hari, cth Jumaat).
  **Setiap semakan "waktu PdPc" mesti melalui `jenis_` dengan aras murid / kelas itu**: `statusHari_` (aras murid daripada APDM; murid yang
  sudah tiada memakai aras kelas pertama sesi), `rentetan_`, `analisis_`, `waktuPdp_`, `bukanPdp_`, `sahWaktu_` (waktu pertama dan terakhir
  mesti PdPc bagi SETIAP aras dalam sasaran; mesej menamakan arasnya). Antara muka: `arasKelas`, `jenis`, `arasBorang(b)`, `jenisBorang(w, b)`,
  `waktuKini(b)`, `betulkanWaktu()` (waktu terpilih yang menjadi rehat selepas kelas bertukar ditukar kepada waktu sekarang), nota
  `#bWaktuAras` hanya apabila ada `j2`; admin: `#adWaktuSenarai` (masa) dan `#adJenisSenarai` (`select[data-k="j" | "j2"]`).
- **Waktu**: `PC_TETAPAN.waktu` = `[{m, t, j: pdp | rehat | makan, j2?}]`; nombor waktu = kedudukan (termasuk rehat dan makan). Lalai 16 waktu
  (keputusan pengguna: 16 termasuk 1 rehat dan 1 makan tengah hari; masa lalai hanyalah nilai permulaan). Rekod menyimpan NOMBOR waktu:
  menukar bilangan atau kedudukan rehat / makan mengubah tafsiran rekod lama (antara muka memberi amaran); jangan "betulkan" rekod lama.
  Waktu pertama dan terakhir satu sesi mesti `pdp`; rehat di tengah julat dibenarkan dan tidak berstatus.
- **Jadual bertarikh (v1.5.0)**: `PC_TETAPAN.waktu` ialah jadual 2026; `PC_JADUAL` = `[{mula, awal, isnin, biasa, jumaat}]` (lalai `jadualLalai_`) berkuat kuasa
  mulai `mula`. **Sentiasa ambil jadual melalui `tPada_(tetapan_(), tarikh)`** (klien: `jadualPada(tarikh)`), bukan `tetapan_().waktu`. `w1` / `w2` dalam kod
  dan API ialah KEDUDUKAN (bermula 1); Sheet dan paparan memakai NOMBOR waktu (kedudukan − 1 + `awal`), ditukar hanya dalam `sesiDariBaris_`, `simpanSesi` dan
  `no_` / `julatT_` (klien: `noW`, `julat(a, b, tarikh)`). Jenis `himpun` = perhimpunan, tidak direkod.
  `akhir` = `{isnin, biasa, jumaat: {'<tingkatan>': nombor waktu terakhir}}` (v1.5.1): `tPada_` menandanya sebagai `tamat` pada waktu selepasnya dan `jenis_` memulangkan 'tamat'.
  Sebab itu `aras_` memulangkan huruf aras DAN tingkatan ('a2', 'b4'): banding huruf dengan `aras[0]`, jangan `aras === 'b'`. Subjek PK disuntik oleh `tetapan_` sehingga admin menyimpan senarai mata pelajaran (`pk: 1`).
- **Status** (`statusHari_`): bagi setiap murid dan waktu, sesi yang menyenaraikannya dan dikemas kini paling lewat mengatasi. `analisis_`:
  `ponteng` = ada Tiada pada hari murid itu ada sekurang-kurangnya satu Hadir; `sepanjang` = Tiada tanpa satu pun Hadir (mungkin tidak hadir
  ke sekolah; TIDAK dikira "tidak masuk kelas"). Laporan harian (`hitungHarian_`), mingguan (`hitungMingguan_`: Isnin hingga Ahad; Sabtu /
  Ahad hanya jika ada sesi; `jangka` hanya mengira hari yang sudah tiba) dan PDF memakai fungsi yang sama: ubah takrif di satu tempat itu.
- **Lajur baharu hanya di HUJUNG `PC_HDR_SESI`** (sudah ada rekod sebenar sejak 4 Dis 2026): `tab_(…, cipta = true)` melengkapkan tajuk dan
  format teks tab lama pada tulisan pertama; bacaan mesti menerima baris yang lebih pendek. `PC_LAJUR_RINGKAS` (17) kekal; `Guru Diganti`,
  `Nota Guru` dan `Bil Lewat` (lajur 20–22, dari `PC_LAJUR_GANTI`) dibaca berasingan oleh `bacaSesi_(bulan, false)`. Jangan sisip lajur di tengah atau menyusun semula.
- **Guru ganti dan catatan (v1.2.0)**: `Guru Diganti` = '' | nama guru yang diganti (mesti dalam UsersGuru dan bukan perekod) | 'Ya'; `Nota Guru`
  ≤ 300 aksara, pilihan. `simpanSesi`: medan yang TIDAK dihantar mengekalkan nilai sedia ada (antara muka lama yang dicache); '' mengosongkannya.
  Sesi guru ganti tidak menjadi pintasan (`ringkasSaya_`) dan bukan kelas lalai laporan (`kelasLalai`). Laporan harian: `sesi[].ganti / nota`,
  bahagian "Catatan guru" (skrin `#lpCatatan`, PDF). `muatAwal.guru` = nama guru bukan TPS sahaja (tiada emel) untuk pilihan "Menggantikan".
- **Lewat masuk kelas (v1.3.0)**: status keempat `l` dalam `Catatan` = `{i, n, k, s: 'l', c: '', m: minit}`; `m` gandaan 5 (`PC_LANGKAH_LEWAT`),
  dihadkan kepada `hadLewat_` (tempoh sesi − 5 minit; murid yang tidak masuk langsung = Tiada). **Lewat ialah HADIR**: `analisis_.h` termasuk
  waktu lewat, jadi ia menyumbang kepada `ponteng` (ada di sekolah) dan peratus kehadiran; ia TIDAK dikira "tidak masuk kelas". Peraturan waktu
  (keputusan pengguna): waktu pertama sesi sentiasa `l`; waktu berikutnya `l` hanya jika murid tiba SELEPAS waktu itu bermula
  (`lewatPada_`: `minitKe_(w1, w) < m`, ikut masa loceng termasuk rehat di tengah; tanpa masa sah = 30 minit setiap waktu), selainnya `h`.
  Hanya `m` disimpan, jadi menukar masa waktu mengubah waktu mana yang ditanda lewat bagi rekod lama. `Bil Lewat` = lajur ke-22 (bilangan
  murid lewat; bacaan ringan membaca 3 lajur dari `PC_LAJUR_GANTI`). Kiraan dalam antara muka EKSKLUSIF: hadir = `bil − tiada − sebab − lewat`.
  Antara muka meniru peraturan pelayan (`minitKe`, `waktuLewat`); minit dipilih dalam popup `#modalPilih` (v1.3.3), dengan cadangan
  (`cadangLewat`) = `S.jam` (jam pelayan daripada `bukaSesi`) + masa sejak dibuka − mula sesi, hanya bagi sesi hari ini dan dalam had; selainnya tiada. Laporan: harian `perhatian.jenis = 'lewat'` + `minit`,
  `ringkas.lewat`; mingguan `lewat[] = {kali (bilangan sesi), minit, hari, subjek}`, `kelas[].lewat` (kali).
- **Sesi saya (v1.2.0)**: `senaraiSesi()` = sesi guru itu dalam `PC_HARI_BELAKANG` hari lepas; `senaraiSesi({semua: true, tarikh})` = admin sahaja,
  semua guru bagi SATU tarikh (jangan pulangkan 30 hari semua guru: beribu baris). Antara muka: `SS` (paparan dalam tab Semak; `lukisSemak` →
  `S` dahulu, kemudian `SS`), `suntingSesi` → `terimaSesi(s, 'senarai')` supaya simpan / padam / Kembali pulang ke senarai. Kelas, waktu dan
  mata pelajaran sesi yang sudah disimpan tidak boleh ditukar melalui antara muka (padam dan rekod semula).
- **Kelas bergabung**: beberapa kelas penuh dalam satu sesi, atau kumpulan gabungan (ahli dipilih). Sesi menyimpan ahlinya sendiri, jadi
  memadam / mengubah kumpulan tidak mengubah rekod lama. `sesiSendiri_`: guru yang sama + sasaran sama (`kunciSasaran_`) + waktu bertindih
  = baris yang sama dikemas kini (tidak diduakan).
- **Skrip tidak mengetahui jadual waktu** (Jadualku hanya PDF): guru memilih waktu, mata pelajaran dan kelas; pintasan dibina daripada sesi
  guru itu dalam bulan ini dan bulan lepas (`ringkasSaya_`). "Waktu direkod" hanya liputan, bukan pematuhan jadual.
- **PDF**: `pdf_` (HTML jadual dengan gaya `PC_CSS_PDF` → `getAs('application/pdf')`, base64; tiada fail Drive). Semua teks melalui `eh_`.
- **Antara muka**: rangka (log masuk, `run`, modal, CSS asas) ialah salinan Kelasku dengan warna ditukar; keadaan `D` (muatAwal), `B` (borang),
  `S` (sesi terbuka; `S.st[id] = {s, c}`), `L` (laporan), `KE` (kumpulan disunting), `AD` (tetapan admin); `kosongkan()` apabila akaun bertukar.
  Dalam atribut `onclick` yang dijana daripada templat JS, jangan tulis `'\n'` (ia menjadi baris baharu sebenar dalam atribut = SyntaxError apabila ditekan); guna ungkapan nalar `/\\n/` dalam sumber, seperti pada `#adSebabTeks`.
- **Ujian**: `tests/pdpcku/mock-gas.js` (Google tiruan Kelasku dengan `opts.skrip`), `uji-api.js` (42), `uji-ui.js` (26; `--fon` = fon sebenar).
  **Tarikh ujian pelayar mesti sudah lepas**: token Firebase tiruan memakai jam sebenar pelayar, jadi jam pelayan tiruan di hadapannya =
  `SESI_TAMAT` dan log masuk kelihatan gagal.
- **Disahkan dengan data sebenar (4 Dis 2026, tangkapan skrin pengguna)**: APDM terbaca (kelas 2 INTAN, 30 murid), Sheet rekod dicipta, sesi
  disimpan dan PDF harian dijana oleh Apps Script sebenar. **Belum disahkan**: kelajuan apabila tab bulan sudah beribu baris, laporan mingguan
  dan PDF mingguan dengan data sebenar, dan paparan pada telefon guru.

## Punchku: peraturan semasa (v1.4)
- **Pengecam**: laluan `/punchku/`, id jubin `punchku`, `Punchku.gs`, `PUNCHKU_CFG`, `PK_*`, `punchkuUji`, Script Properties `PK_SS` (id Sheet rekod)
  dan `PK_TETAPAN`, tema hijau zaitun `#4D7C0F` + aksen ambar. Skrip `1FbajUBeiVX7TXHIW8trqq1VdxWp8H54CWvWG_EsSwAEHj6hf_DIXGL4c`, deployment
  `AKfycbxDvgmr0U9oz2SIiTInWyg7ZtR0Wm32edX2rkBk1fDE5sVZaWc-MJrXTm6bxRmZlye9Uw`. Nama modul dipilih pengguna ("Punchku").
- **Tujuan** (keputusan pengguna 4 Dis 2026): rekod dalaman kehadiran guru DAN staf ke sekolah (masuk / keluar); mungkin menggantikan mesin
  cap jari kelak. Bukan kehadiran murid (Guruku) dan bukan PdPcku. **Lokasi boleh dipalsukan** (fake GPS) dan laman web tidak dapat
  mengesannya: sudah dimaklumkan kepada pengguna; jangan gambarkan Punchku sebagai kalis penipuan. Tiada rekod automatik / latar belakang.
- **Ahli**: semua baris `UsersGuru` bukan TPS (pengguna: staf memang ada dalam tab itu). `PK_TETAPAN.staf` dan `.pentadbir` = senarai NAMA
  (seorang boleh ada beberapa emel); selainnya guru. `orang_()`, `wajibOrang_()` (`kump`, `pentadbir`), `wajibPentadbir_()`, `wajibAdmin_()`.
- **Akses**: semua orang → `muatAwal`, `rekod`, `rekodSaya`, `pdfSaya` (rekod sendiri sahaja); pentadbir + admin → laporan, PDF laporan dan
  `rekodSaya(bulan, nama)`; admin → `simpanTetapan`, `rekodManual`, `statistik`. Setiap peraturan ada ujian API.
- **Pagar geografi dikuatkuasakan di PELAYAN** (`rekod`): `lat` / `lng` / `ketepatan` mesti nombor; `ketepatan` ≤ had (`LOKASI_KABUR`); jarak
  haversine (`jarak_`) ≤ jejari (`LUAR_KAWASAN`); `lat === null` (belum ditetapkan) = tiada rekod. Antara muka mengira jarak yang sama
  (`jarakM`) untuk paparan sahaja dan mematikan butang, tetapi itu bukan kawalan. **Koordinat tidak disimpan** (janji kepada pengguna; ada
  ujian): hanya jarak dan ketepatan. Jangan tambah lajur koordinat tanpa bertanya.
- **Masa = jam pelayan** (`masaKini_`). Masuk sekali sehari; keluar boleh diulang (masa terakhir) dan boleh tanpa masuk; masuk selepas keluar
  ditolak. `lewat` / `awal` (minit, perbandingan `HH:mm`) disimpan bersama `Had Masuk` / `Had Balik` semasa rekod dibuat; 0 pada bukan hari bekerja.
- **Waktu balik hari Jumaat (v1.2.0)**: `waktu[kump] = {m, b, bj}`; `bj` = waktu balik hari Jumaat (lalai guru `12:00`, staf `17:00`;
  keputusan pengguna bagi guru, andaian saya bagi staf). **Jangan baca `t.waktu[kump].b` terus**: guna `waktuHari_(t, kump, tarikh)`, yang
  memulangkan `{m, b}` bagi tarikh itu (`PK_JUMAAT = 5` → `b = bj`). Waktu MASUK hari Jumaat sama seperti hari lain (tidak diminta).
  Tetapan lama tanpa `bj` mendapat lalai (`jumaatLalai_`); `simpanTetapan` tanpa `bj` mengekalkan nilai sedia ada. `muatAwal` memberi
  `waktu` (hari ini) dan `waktuSemua` (termasuk `bj`); antara muka: `jumaat()`, baris `#adJumaat` (input `data-k="bj"`). Rekod lama
  mengekalkan `Had Balik` yang disimpan bersamanya; menukar `bj` tidak mengira semula rekod lepas.
- **Time slip (v1.3.0)** = keluar sebentar atas urusan tugas atau urusan lain, kemudian masuk semula (istilah pengguna: "time slip").
  Ia **rekod sahaja**: tiada permohonan atau kelulusan pentadbir (tidak diminta; jangan tambah tanpa bertanya). `rekod` jenis `slipKeluar`
  (`sebab` wajib ≥ 3 aksara, ≤ `PK_MAKS_SEBAB_SLIP`; perlu rekod masuk, tiada rekod keluar, tiada time slip terbuka, < `PK_MAKS_SLIP` = 6)
  dan `slipMasuk` (menutup time slip terbuka; ditolak selepas rekod keluar). Kedua-duanya melalui pagar geografi yang sama. Disimpan dalam
  lajur `Time Slip` sebagai JSON `[{k, jk, m, jm, s}]` (jarak, bukan koordinat) + `Time Slip (minit)` (jumlah yang sudah ditutup; untuk
  bacaan manusia, kiraan sentiasa daripada JSON). **Time slip tidak mengubah lewat, awal, hadir atau peratus** (ada ujian). Rekod keluar
  (balik) dengan time slip terbuka DITERIMA (orang yang terlupa menekan Rekod MASUK SEMULA): time slip itu kekal tanpa `m` dan dipaparkan
  "tiada rekod masuk semula" (hari ini tanpa rekod keluar: "belum masuk semula"; laporan harian `luar = true`). Tab yang dicipta sebelum
  v1.3.0 (18 lajur) dibaca seperti biasa dan dinaik taraf oleh `tab_(…, true)` apabila ditulis. **Belum ada**: admin membetulkan atau
  menutup time slip melalui rekod manual (rekod manual mengekalkan time slip sedia ada; pembetulan hanya terus dalam Sheet).
- **Simpanan**: tab `Rekod <yyyy-MM>`, satu baris = seorang pada satu tarikh (`PK_HDR`, indeks `PK_L`); dicari melalui lajur Tarikh + Nama
  (`rekodOrang_`, kunci `kunciNama_`). Lajur baharu hanya di hujung. Sheet dicipta hanya oleh fungsi tulis di dalam kunci skrip; `PK_SS` yang
  tidak dapat dibuka tidak diganti.
- **Hari bekerja** (`jenisHari_(tarikh, kump, t, cuti)`): sebelum `t.mula` = bukan; cuti Takwimku = bukan; selainnya ikut `hariKerja`.
  `cuti_` memanggil API Takwimku `senarai` (terbuka; cache sejam mengikut julat): kalendar `umum` sahaja; `auto === 'cuti'` atau tajuk
  "Cuti umum…" = semua; tajuk lain bermula "Cuti" (cuti persekolahan `kpm`, cuti peristiwa) = **guru sahaja**, staf bekerja (andaian saya,
  dimaklumkan dalam panduan; belum disahkan pengguna). Had: cuti umum automatik yang disunting pentadbir Takwimku kehilangan `auto`.
- **Tarikh mula** (`t.mula`): diisi apabila kawasan pertama kali disimpan; admin mengubahnya dalam kad Waktu bekerja. Tanpanya bulan pertama
  penuh "tidak hadir".
- **e-Relief** (keputusan pengguna: yang tidak hadir "dipaparkan sahaja", sebabnya sudah ada dalam e-Relief): `relief_` memanggil API
  e-Relief `senarai(dari, hingga)` dengan TOKEN PEMANGGIL (`TOKEN_`), cache 5 minit; hanya nama, tarikh dan sebab diambil. Sebab hanya
  dipaparkan pada hari TANPA rekod; hari itu = `relief`, tidak dikira dalam peratus. URL kedua-dua API dalam `PK_URL_TAKWIMKU` /
  `PK_URL_ERELIEF`: **kemas kini jika deployment modul itu bertukar ID**. Kegagalan mana-mana satu tidak menggagalkan Punchku
  (`ralatTakwim`, `ralatRelief`).
- **Kelajuan (v1.2.2)**: panggilan ke API e-Relief ialah bahagian paling perlahan. **Sentiasa guna `reliefBulan_(bulan)`**, bukan
  `relief_(tarikh, tarikh)`: semua paparan berkongsi satu cache 5 minit bagi setiap bulan (ada ujian yang mengira panggilan). Antara muka:
  `pramuat()` memuat laporan harian (pentadbir / admin) kemudian Rekod saya di latar belakang, BERTURUTAN (panggilan pertama mengisi cache
  e-Relief); dipanggil selepas `terima`, selepas `rekod` berjaya dan selepas rekod manual. Tab yang datanya lebih lama daripada `SEGAR_MS`
  (2 minit) memaparkan data lama + `#rsKemas` / `#lpKemas` sementara dimuat semula; penunjuk besar (`#rsMuat` / `#lpMuat`) hanya apabila
  tiada data. Kesan: setiap bukaan app = 2 panggilan pelayan (3 bagi pentadbir), bukan 1; makluman e-Relief baharu muncul dalam ≤ 5 minit.
- **Kiraan** di satu tempat: `kira_` (hadir, lewat, minit, tiadaMasuk, tiadaKeluar, tidakHadir, relief, slip, slipMinit; hari ini tanpa rekod
  belum dikira) dipakai oleh `hitungSaya_`, `hitungBulanan_` dan PDF; `hitungHarian_` memberi status
  `hadir | lewat | tiadaMasuk | relief | belum`. **`tiadaMasuk` (v1.3.1)** = rekod keluar tanpa rekod masuk: dikira hadir (`ringkas.masuk`,
  `hadir`, peratus), tetapi JANGAN senaraikan sebagai "tepat masa": tanpa masa masuk, lewat tidak dapat ditentukan. Admin menambah masa
  masuk melalui rekod manual, lalu statusnya menjadi `lewat` / `hadir`.
- **Amaran admin (v1.4.0)**: `{had, bulan, orang: [{nama, kump, bil}]}` = ahli yang `tiadaMasuk >= had` dalam bulan itu, paling banyak dahulu.
  Dua laluan yang MESTI memberi kiraan yang sama (ada ujian yang membandingkannya): `amaranBulan_` (cepat, tanpa e-Relief; dalam
  `tetapanAdmin_`, jadi hanya admin menerimanya dalam `muatAwal`) dan `hitungBulanan_` (`laporanBulanan().amaran`, pentadbir juga). Hanya
  hari bekerja kumpulan orang itu dan ahli dalam senarai semasa. Amaran pada tab Rekod sentiasa bagi BULAN SEMASA; ia hanya dikira semula
  apabila admin membuka / memuat semula app, menyimpan tetapan atau menambah rekod manual (bukan apabila orang lain merekod).
- **Rekod manual** (admin): `rekodManual({nama, tarikh, masuk?, keluar?, sebab})`; masa kosong dikekalkan; `Manual Oleh` = nama admin + masa.
- **Antara muka**: rangka (log masuk, `run`, modal, CSS asas) = salinan PdPcku dengan warna ditukar; keadaan `D`, `LOK` (bacaan lokasi),
  `RS` (Rekod saya), `L` (laporan), `AD` (admin). `bacaLokasi(senyap)` / `lokasiSegar()` (bacaan > 20 saat dibaca semula sebelum dihantar);
  `keadaanLokasi()` → `#lokKotak[data-lok]`. Jam berjalan daripada `D.jam` + masa berlalu (`saatKini`). Keluar sebelum waktu balik meminta
  pengesahan (elak tertekan selepas masuk). **Nama orang dihantar melalui `data-nama` + `this.dataset`, bukan dalam `onclick`** (nama dengan
  apostrof, cth A'ISYAH, merosakkan atribut). ID butang rekod bermula `btnPunch…` kerana `#btnKeluar` ialah butang log keluar.
- **Peta kawasan (v1.1.0)**: tab Admin sahaja. Leaflet dimuat bila perlu (`muatLeaflet`); ia mentakrifkan `window.L`, sedangkan dalam fail ini
  `L` ialah keadaan Laporan, jadi **Leaflet dirujuk sebagai `LF`**. Unsur peta (`PETA.el`) dikekalkan apabila `lukisAdmin` melukis semula dan
  dipasang semula ke `#adPetaBekas` (`pasangPeta`); `.peta` mempunyai `isolation: isolate` supaya lapisan Leaflet tidak menutup popup.
  Pin diseret / peta ditekan → `setTitik` (melukis semula tab); medan koordinat, jejari dan had ketepatan → `kemasKawasan` (TIDAK melukis
  semula tab, supaya medan yang sedang ditaip tidak hilang fokus). `lukisAdmin(true)` / `kemasPeta(true)` = laraskan paparan kepada bulatan.
  Carian (`cariTempat`, Nominatim, satu permintaan setiap tekan) hanya mengalihkan peta; jangan letak pin secara automatik daripada carian.
  **Jangan panggil `getBounds()` pada bulatan / lapisan sebelum peta ada paparan** (`map._loaded`): ia melontar ralat dan peta kekal kelabu
  (pepijat v1.2.0 dan sebelumnya); kira had daripada titik + jejari (`LF.latLng(t).toBounds(2 × jejari)`).
  Jubin `tile.openstreetmap.org` (atribusi wajib kekal; penggunaan ringan, admin sahaja). Imej satelit dan Google Maps memerlukan kunci
  berbayar / berdaftar: tidak dibuat. Peta gagal dimuat → `#adPetaGagal`, medan koordinat dan "Letak pin di lokasi saya" tetap berfungsi.
- **Ujian**: `tests/punchku/mock-gas.js` (Google tiruan Kelasku + API Takwimku / e-Relief tiruan melalui `p.ambilUrl`; `di(meter, ketepatan)`),
  `uji-api.js` (45), `uji-ui.js` (20; lokasi pelayar melalui `geolocation` Playwright). Tarikh ujian pelayar mesti sudah lepas.
- **Belum disahkan dengan data sebenar**: semuanya. Pengguna perlu Run `punchkuUji`, menambah jubin, menetapkan titik sekolah di sekolah
  dengan telefon sebenar, dan menguji jejari / ketepatan GPS di dalam bangunan. Panggilan pelayan-ke-pelayan ke API Takwimku dan e-Relief
  (`UrlFetchApp` POST → ubah hala Apps Script) belum pernah dijalankan di Apps Script sebenar.

## Koku: peraturan semasa (v1.14.0, 31 Dis 2026; pratonton v1.0 diluluskan pengguna)
- **Pengecam**: laluan `/koku/`, id jubin `koku`, `Koku.gs`, `KOKU_CFG`, `KO_*`, `kokuUji`, Script Properties `KO_SS` (Sheet) dan `KO_FOLDER` (folder Drive), tema biru
  kobalt `#1E40AF` + aksen ambar. Skrip `1AVIx7uldR_YElcfFrnkya9aAVv9IdUaQm4yoX07jHOGT3TOgmft4vfEe`, deployment
  `AKfycbyXUHQYgY380WtEZ3ez_GPnomtIjItAJoDTwCg02y9NAIC1J7C7G_ZN1-ZlUr6rqon4`. Nama dipilih pengguna.
- **Keputusan pengguna (29 Dis 2026, jangan tanya lagi)**: rekod dalam Google Sheet dan fail dalam Google Drive sahaja; markah rumah dikira bagi SETIAP murid
  mengikut rumahnya; rumah daripada tab `Users`; penyelaras boleh menyemak dahulu (tidak wajib); murid boleh melihat PAJSK sendiri; ahli daripada APDM atau import tahun
  sebelumnya; jadual markah rumah dan slip boleh diubah dalam Tetapan, dan admin memberi akses kepada guru tertentu; halaman utama mesti berjubin.
- **Jadual markah** (v1.8.0; daripada pengguna, 30 Dis 2026): `KO_MARKAH_ARAS` (penglibatan: sekolah 8, zon / daerah 11, negeri 14, kebangsaan 17, antarabangsa 20), johan = markah penglibatan, setiap tempat
  berikutnya kurang 1. Dipakai selagi jadual itu belum disimpan dalam Tetapan (`berisi_`); selepas disimpan, nilai Sheet yang dipakai. `mRumah` = `{sertai: {peringkat}, capai: {peringkat: {pencapaian}}}`; bentuk
  lama `{johan: n}` diabaikan. **Dua skala berasingan**: (1) **slip sekolah** = `tetapan.pajsk` (nama kunci lama), `kiraKoko_`, 100 markah: 50 + 10 + 20 + 20, disahkan oleh slip contoh (50 + 10 + 17 + 8 = 85);
  (2) **PAJSK KPM** = `KO_KPM`, `kiraPajsk_`, 110 markah (lihat di bawah). Jangan campurkan.
  Rumah = penglibatan + tempat bagi setiap penyertaan (**disahkan pengguna**, 30 Dis 2026). Lajur "Kumpulan" dalam sistem lama semuanya 0, jadi tidak dibina.
  **Pingat** memberi markah rumah dan slip (pengguna: ya); nilainya belum diberi, jadi `denganPingat_` mengisi emas = johan, perak = naib, gangsa = ketiga (**andaian saya**) selagi tiada satu pun markah pingat dalam jadual itu.
  **Belum ditentukan sekolah, jangan isi sendiri** (kosong ≠ 0): tempat keempat dan kelima bagi rumah (pengguna: "belum ditentukan lagi"); saguhati.
  Gred A 80, B 60, C 40, D 20, E 0 disahkan sama dengan sistem lama.
- **Akses** di pelayan (`siapa_`, `wajibKoku_`, `wajibUnit_`): lihat jadual dalam `apps-script/koku/README.md`. Murid hanya boleh memanggil `muatAwal` dan `slipSaya`; ujian menyemak setiap fungsi lain.
- **Tahun**: `KO_TAHUN_MULA` 2026; admin membuka tahun baharu dalam Tetapan selepas APDM dikemas kini (jangan guna tahun kalendar). Tulisan untuk tahun semasa, dan tahun
  lepas sehingga `tetapan.kemasHingga` (v1.6.0; `bolehTulis_`). Antara muka menghantar `tahun` yang dibuka pada setiap panggilan (`TAHUN_`); **fungsi menulis mesti memakai `tahunKerja_()`,
  bukan `tetapan_().tahun`**. Senarai murid bagi tahun t = `muridTahun_(t)`. Guru penasihat dan ahli bermula kosong setiap tahun; disalin dengan `salinPenasihat` dan `importAhli`.
- **Satu murid satu unit bagi setiap komponen** (`ahliLain_`; andaian saya). Senarai ahli sesuatu perjumpaan dibekukan dalam rekod itu (lajur `Ahli`).
- **Status** `draf → hantar → semak → sah`, `pulang`: sebarang suntingan mengembalikan rekod kepada draf; `sah` dikunci sehingga pengesah memulangkannya. Rumah dan PAJSK
  mengira pertandingan `hantar / semak / sah` sahaja (`DIKIRA_`); kehadiran dikira daripada semua perjumpaan yang disimpan, termasuk draf.
- **OPR** = satu pelukis jsPDF (`binaOpr`, `jadualOpr`, `gambarOpr`) dan pratonton dalam app ialah PDF itu sendiri melalui PDF.js. Saiz teks dikecilkan supaya kekal satu halaman; lebih
  8 penyertaan → senarai pada halaman lampiran. `simpanPdf` menggantikan fail lama. Jata `public/koku/aset/jata.png` diambil daripada templat OPR sekolah.
- **Antara muka**: halaman mengikut `location.hash` (`lukis`, `pergi`, `indukHalaman`), bukan bar tab; ← kepala laman melalui `KEPALA_MODUL.tutup.vApp`. Borang (`F`) kekal dalam
  ingatan jika guru keluar sebelum menyimpan. Pemilih guru dilukis semula dengan `setTimeout` (membuang kotak yang difokus di dalam `change` mencetuskan ralat).
- **Kelas mengikut tahun** (v1.1.0): APDM sudah dinaikkan ke kelas 2027 pada Dis 2026 (Tingkatan 5 menjadi nama kelas tanpa nombor), jadi kelas bagi sesuatu tahun
  dibaca daripada lajur Kelas tab `Ahli <tahun>` (`kelasTahun_`); APDM hanya sandaran bagi murid tanpa unit. `segerakKelas` (pengurus, butang dalam Tetapan) menyamakan
  kelas dengan APDM dan menolak jika APDM sudah naik setahun. PAJSK kelas menyenaraikan ahli sahaja.
- **Lajur baharu** (v1.2.0): tambah di hujung `hdr` selepas `Dipadam` dan tanda tab itu `tambahan: true`; `luaskan_` menambah tajuk pada tab lama. `Dipadam` dicari dengan nama,
  bukan lajur terakhir.
- **Profil unit** (v1.3.0): tab Sheet `Profil` (satu baris bagi setiap unit, ID = ID unit, TIDAK tahunan): visi, misi, logo (PNG 480 px), fail perlembagaan (PDF / Word, jenis
  disahkan daripada bait pertama). Fail dalam folder Drive `Profil unit`. Dimuat hanya apabila tab dibuka (`DATA_TAB`).
- **Laporan tahunan** (v1.3.0): bahagian A–E mengikut borang sekolah (Google Docs `1RngePwDsOpTJvc3Op5ZPWF6KDDvyH9tS`), tema OPR. Teks automatik dibina di klien
  (`teksLaporan`, `catatanAuto`) daripada rekod `DIKIRA_`; tab `Laporan <tahun>` menyimpan HANYA teks yang diubah (kosong = automatik). Suntingan dalam `LT`, bukan `F`. Dirancang =
  bilangan baris Perancangan, atau sasaran sekolah jika kosong. `aliranPdf` = pembantu PDF berbilang halaman. Kehadiran guru (`hadirGuru`) juga mengira rekod `DIKIRA` sahaja.
- **PAJSK KPM** (v1.9.0; pengguna memilih garis panduan KPM TERKINI, 30 Dis 2026: `GARIS PANDUAN PAJSK SR, SM DAN STAM TERKINI.pdf` di moe.gov.my, Jadual 3, 6 hingga 10 dan 12). Jadual pertama pengguna (setiausaha 8, komitmen
  5 ciri, khidmat 10 / 6 / 3, pelibatan II antarabangsa 10) ialah versi LAMA: jangan kembali kepadanya. Kehadiran = 40 × min(12, kali hadir) / 12 (tetap 12, bukan sasaran). Jawatan `KO_MARKAH_JAWATAN` (dikongsi dengan slip; boleh
  diubah dalam Tetapan); `Ahli` menjadi `Ahli Aktif` secara automatik jika hadir ≥ 6 kali atau ≥ 50%. Pelibatan I / II / III daripada pencapaian peserta (`pel2`, `pel3`; selainnya I), markah tertinggi sahaja; peringkat sekolah
  tiada markah pelibatan, tetapi memberi khidmat automatik (`KHIDMAT_SEKOLAH_`), yang tertinggi antara itu dan penilaian guru. Komitmen dan khidmat = tab Sheet `Penilaian <tahun>` (`penilaian`, `simpanPenilaian`, tab unit `nilai`).
  Pingat tidak dikira. Jumlah = purata dua peratus terbaik (÷ 110) + ekstra kurikulum (markah bonus slip), had 100. `pel2` dan `pel3` tidak memberi markah rumah atau slip (andaian saya). **Pangkat** (v1.10.0,
  permintaan pengguna): `KO_PANGKAT` (Jadual 3A, 3D, 3F, 3G, 3I; unit dikenali melalui nama; Pandu Puteri memakai jawatan biasa), lajur `Pangkat` di hujung tab `Ahli <tahun>`, `ubahPangkat` (ramai) dan `ubahJawatan(id, jawatan, pangkat)`.
  Markah = tertinggi antara jawatan dan pangkat (Jadual 3 terkini merangkumi badan beruniform). Unit baharu dengan pangkat lain (cth PKBM, St. John): tambah satu baris `KO_PANGKAT`.
- **Butiran PAJSK** (v1.11.0): `kiraPajsk_` membawa `hd` ([indeks, h / t / b, sebab]; indeks merujuk `jumpa[id unit]` dalam jawapan yang sama), `td` (penyertaan dengan markah masing-masing), `nSertai` / `nCapai` / `nKhidmat` (nama
  pertandingan yang memberi markah itu) dan `lain` (penyertaan bagi komponen yang murid itu bukan ahli: dipaparkan, tidak dikira). `rincianPajsk` dikongsi oleh paparan (`pecahanPajsk`) dan PDF (`binaPdfPajsk`): ubah di situ sahaja.
  Pratonton PDF melebihi 36 halaman memaparkan 12 halaman pertama (`paparPdf`); fail yang dimuat turun lengkap.
- **Tambah guru penasihat** (v1.13.0, keputusan pengguna): `tambahPenasihat(idUnit, [nama])` boleh dipanggil oleh mana-mana guru, bagi mana-mana unit, diri sendiri atau guru lain; MENAMBAH sahaja. Membuang = `simpanUnit` (pengurus). Lajur `Ditambah Oleh`
  di hujung tab `Penasihat <tahun>` diisi HANYA oleh fungsi ini: `salinPenasihat` menganggap unit "sudah ditetapkan" jika ada baris tanpa nilai itu, jadi guru yang menambah diri sebelum salinan tahun baharu tidak menghalang penasihat lama disalin.
- **Pengurusan Kokurikulum** (v1.14.0, `#urus`; pengguna meminta jubinnya dan mencadangkan simpanan dokumen, butirannya **andaian saya**): tab Sheet `Dokumen` (TIDAK tahunan; lajur Tahun kosong bagi kategori `kekal`), fail dalam folder
  `Pengurusan Kokurikulum`. Kategori, jenis dan `teras` (13 dokumen yang disemak, disesuaikan daripada instrumen pemantauan JPN Pulau Pinang) dalam `KO_DOK`. Jenis fail disahkan daripada bait pertama. Dokumen `Terhad` tidak pernah dihantar
  kepada guru biasa (`dokumen`, `failDokumen`), dan semakan fail hanya untuk pengurusan (`urus`) kerana kiraan guru biasa tidak merangkumi dokumen terhad.
- **Sukan Untuk Semua** (v1.14.0, `#sus`; fungsinya **andaian saya**, asas: Buku Panduan Dasar 1Murid 1Sukan, KPM 2011): tab `Sukan Untuk Semua <tahun>`, satu baris setiap program; `Murid` = ID yang menyertai, `Kelas` = kelas yang sudah direkod.
  Populasi = `muridAktif_` (dikongsi dengan `belumUnit`). Program akan datang tidak boleh direkod penyertaannya. TIDAK memberi markah rumah, slip atau PAJSK. SEGAK sengaja tidak dimasukkan (direkod dalam sistem PAJSK KPM).
- **Murid belum berunit** (v1.12.0, `#belum`): API `belumUnit(tahun)` = murid yang belum ada unit bagi sekurang-kurangnya satu komponen, dengan nama unit yang sudah ada; semua guru boleh melihat, murid tidak, tanpa No. KP.
  Populasi = `muridTahun_(tahun)` tolak yang tiada dalam APDM, bertanda TPS, atau kelas tanpa nombor tingkatan (tamat Tingkatan 5); `keluar` = bilangan ahli antara mereka. Memasukkan murid memakai `tambahAhli` sedia ada (`unitMasuk`: pengurus
  semua unit, penasihat unit sendiri). Data `C.belum` dibuang oleh `terimaUnit`; tapisan dalam `BU` kekal selepas menulis. **Belum disahkan dengan data sebenar.**
- **Pemantauan** (v1.7.0, `#pantau`): API `pantau(tahun)` memulangkan bilangan dan ya / tidak setiap unit (**tiada nama murid**); semua guru boleh melihat. Tahap lengkap / sebahagian / belum
  ditentukan oleh antara muka (`PERKARA`, 11 perkara sejak v1.9.0: + Penilaian PAJSK; andaian saya, belum disahkan pengguna): perancangan dan perjumpaan = sasaran sekolah, carta = pengerusi atau ketua + setiausaha + bendahari,
  OPR = tiada draf / dipulangkan, laporan tahunan = PDF sudah dijana. Pertandingan dan kehadiran tidak dikira. `PT.d` dibuang oleh `run()` selepas setiap fungsi menulis (awalan nama fungsi:
  simpan / tambah / import / ubah / buang / padam / tindakan / salin / segerak; fungsi menulis baharu mesti mengikut awalan ini). `asalUnit` = ← daripada unit kembali ke Pemantauan.
- **Slip Koku** (v1.5.0, mengikut slip contoh pengguna): `slip`, `slipSaya` (satu-satunya fungsi lain yang boleh dipanggil murid; identiti daripada token), `simpanBonus` (tab `Bonus <tahun>`).
  Jumlah = floor(purata dua komponen terbaik + bonus), had 100; komponen tanpa unit = 0. `KO_GRED` dan `KO_BONUS_MAKS` daripada Garis Panduan PAJSK KPM. Lajur Agihan (50/10/20/20) hanya paparan dan
  boleh diubah dalam Tetapan. No. KP: `kpMurid_` membaca APDM semasa diminta, tidak dicache atau disimpan; penuh untuk pengurus / pengesah / `ubahPajsk` dan murid itu sendiri sahaja.
- **Import 2026** (permintaan pengguna): baris ber-`Oleh` "Import Drive 2026", ID berawalan A26 / B26 / C26 / D26 (ahli; D26 = ahli daripada carta organisasi), G26 / H26 / I26 (guru). Data murid tidak dijejak git.
- **Import profil unit** (permintaan pengguna, 29 Dis 2026; `Oleh` "Import Drive 2026"; skrip `ImportProfil2026.gs` sudah dibuang daripada projek dan tidak dijejak git): data yang disediakan = visi dan misi
  41 unit (ditaip semula daripada poster / dokumen, ejaan dikemaskan), perlembagaan 39, logo 14. **Belum ada**: Kelab Seni Teater dan Usahawan Muda (tiada fail langsung); perlembagaan Bola Sepak
  (fail dalam Drive ialah milik Badminton) dan Pencegahan Jenayah (buku KPJ 90 MB, melebihi had 8 MB); logo 29 unit. Sejarah, Scrabble dan Sofbol memakai visi / misi sekolah atau kokurikulum;
  visi Pengakap masih menyebut 2023; Hoki ada dua versi visi (versi Word digunakan).
- **Rujukan**: folder Drive kokurikulum sekolah `1T42Xa0qAcEUcodZ-yLlmyemMhikZx7UP` (terbuka kepada sesiapa yang ada pautan, termasuk No. KP murid: pengguna dimaklumkan 29 Dis 2026).
- **Log `kokuUji` v1.0.0 pengguna (29 Dis 2026)**: 120 guru, 726 murid, 26 kelas (Jadualku: 25 kelas; kelas tambahan belum dikenal pasti), 43 unit; rumah Waja 181, Satria 175, Perdana 182, Wira 175,
  10 murid dengan singkatan (`KO_RUMAH_SINGKAT` sejak v1.0.1) dan 3 tanpa rumah. Pengguna sudah merekod dan menghantar satu pertandingan dari telefon (tangkapan skrin v1.1.0). **Belum disahkan dengan log masuk sebenar**: laporan tahunan, slip, muat turun senarai ahli, akaun murid, peralihan tahun. Belum ada: import perjumpaan, OPR dan perancangan 2026 yang sudah ada dalam Drive, perkara PAJSK yang dinilai manual (cth komitmen, khidmat sumbangan), markah rumah bukan pertandingan.

## Video penerangan (`video/`, 29 Dis 2026)
Video 120 saat (4:5) dengan gaya video Murai Cardputer; suara dan kapsyen Bahasa Melayu. Cara bina semula: `video/README.md`. MP4 tidak disimpan dalam git dan tidak dihoskan.
Tangkapan skrin daripada ujian UI yang berulang boleh dihadkan oleh api.iconify.design (429): guna salinan ikon setempat, jangan ulang permintaan.

## Pembentangan (`pembentangan/`, 16 Dis 2026)
Slaid pembentangan MyKUSESS (49 slaid, PDF + PowerPoint bergambar) diminta pengguna: fon Fredoka + Poppins, tema portal. Tidak dihoskan.
Teks dalam `pembentangan/kandungan.py`, susunan dalam `bina.py`; cara jana semula dalam `pembentangan/README.md`. Keputusan pengguna: nota
"lokasi boleh dipalsukan" dibuang daripada slaid Punchku (jangan tambah semula dalam pembentangan). Angka dalam slaid (21 jubin, 13 modul,
800+ ujian, 165 keluaran) ialah keadaan v1.77.0: kemas kini jika pembentangan dijana semula untuk versi lain.

## Gaya kod
- Ikut gaya fail sedia ada: nama BM ringkas, fungsi pembantu `.gs` berakhir dengan `_`, tiada pustaka baharu tanpa sebab.
- Tema: portal merah / biru logo SMSKS, SiDIA `#B7791F`, PBDku indigo `#4338CA`, e-Relief slate `#334155` + aksen ambar,
  e-Booking ungu plum `#86198F` + aksen sian `#0891B2`, Wargaku coklat bata `#9A3412` + aksen sian `#0E7490`,
  Takwimku hijau teal `#0F766E` + aksen ambar `#B45309`, Kelasku biru laut `#12386B` + aksen ambar `#B45309`,
  ID DELIMa merah jambu `#BE185D`, Jadualku hijau zamrud `#166534` + aksen ambar `#B45309`, PdPcku ungu nila `#5B21B6` + aksen ambar `#B45309`, Punchku hijau zaitun `#4D7C0F` + aksen ambar `#B45309`, Koku biru kobalt `#1E40AF` + aksen ambar `#B45309`.
- Mesra telefon dahulu: sasaran sentuh ≥ 44 px, tiada tatal mendatar pada 360 px (ujian UI menyemaknya).
