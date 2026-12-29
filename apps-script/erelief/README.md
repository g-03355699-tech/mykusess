# API e-Relief (Apps Script)

e-Relief ialah borang ketidakhadiran guru dalam MyKUSESS: antara muka di `public/erelief/`
(https://mykusess.web.app/erelief/), log masuk melalui **Firebase Authentication (Google)**, dan `Erelief.gs`
sebagai API JSON nipis ke Google Sheet & Drive.

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: guru yang NAMANYA dalam `UsersGuru` mengandungi perkataan TPS ditolak (`guruIkutEmel_` → null; `muatAwal` memulangkan `sebab: 'PINDAH'`). Senarai nama guru untuk borang tidak ditapis. Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

| Data | Lokasi | Pemalar |
|---|---|---|
| Rekod | Google Sheet `1XU3BRvK…`, tab **e-Relief** | `ER_SPREADSHEET_ID`, `ER_TAB` |
| Jadual penggantian (dibaca sahaja) | Sheet yang sama, tab **Penggantian** | `ER_TAB_GANTI`, `ER_LAJUR_GANTI` |
| Lampiran PDF | Folder Drive `1pTDfgWY…` | `ER_FOLDER_PDF` |
| Lampiran gambar | Folder Drive `1h4j1MOt…` | `ER_FOLDER_IMEJ` |
| PDF penggantian (dibaca sahaja) | Folder Drive `1_rwn7Uy…` (lalai; admin menukarnya dalam Tetapan) | `ER_FOLDER_PDF_GANTI`, tetapan `folderPdfGanti` |
| Senarai guru | Sheet guru `167l6bqv…`, tab **UsersGuru** | `ER_GURU_SPREADSHEET_ID`, `ER_GURU_TAB` |

## Lajur tab e-Relief
Sama seperti app AppSheet sedia ada, dan dipadankan **ikut tajuk lajur** (susunan tidak penting):
`Timestamp`, `Nama`, `Mengapa tidak hadir`, `Tarikh cuti bermula`, `Tarikh cuti berakhir`, `Penganjur`, `Tempat`, `Nota:`,
`Adakah perlu direlief?`, `Alamat e-mail`, `Jenis Dokumen`, `Muat Naik Dokumen`, `Muat Naik Imej`.
- Lajur yang tiada ditambah di hujung apabila borang pertama dihantar; lajur lain dalam tab tidak disentuh.
- `Timestamp` (kunci AppSheet) sentiasa unik hingga ke saat dan ditulis dalam waktu Malaysia.
- `Nama` dalam AppSheet ialah Ref ke jadual guru. Skrip meneka lajur kunci UsersGuru daripada rekod sedia ada
  (nama, emel atau ID) dan menulis nilai yang sama jenis; paparan sentiasa menunjukkan nama guru.
- Lampiran disimpan sebagai `NamaFolder/namafail` (format AppSheet). Tiada lajur baharu untuk Bil Hari / status lewat:
  kedua-duanya dikira daripada tarikh dan Timestamp.

## Akses
| Akaun | Hasil |
|---|---|
| Mana-mana emel pada baris guru dalam tab **UsersGuru** (semua lajur: ID DELIMa, emel @kusess.edu.my) | Guru: senarai, penggantian, butiran, hantar borang (untuk diri sendiri atau bagi pihak guru lain), Rekod Saya, Analisis, Panduan |
| Emel dalam `ER_ADMIN_EMEL` (admin MyKUSESS) | Semua di atas + tab **Tetapan** + buka semua lampiran + kemas kini dan padam rekod |
| Lain-lain | Amaran "tiada dalam senarai guru"; tiada data dipulangkan |

Lampiran hanya boleh dibuka oleh guru berkenaan, pengisi borang, atau admin. Fail di luar dua folder lampiran tidak dihidangkan.

Nama pada baris UsersGuru yang sepadan dengan emel log masuk digunakan untuk semua proses (borang, Rekod Saya, lampiran,
kemas kini). Emel yang sama pada baris guru yang berlainan (cth emel pejabat) tidak dikira akaun peribadi.

### Cache senarai guru (v1.8.6)
Senarai guru dicache **6 jam** (`ER_CACHE_GURU_SAAT`; ralat bacaan 2 minit). Perubahan dalam tab UsersGuru berkuat kuasa seperti berikut:

| Perubahan | Bila berkuat kuasa |
|---|---|
| Guru baharu ditambah | Dalam masa seminit: emel yang tiada dalam salinan cache menyebabkan UsersGuru dibaca semula (paling kerap sekali seminit) sebelum akaun itu ditolak |
| Guru dibuang, nama atau nombor telefon ditukar | Apabila admin MyKUSESS menekan butang **Muat semula** dalam e-Relief (`muatAwal(true)`), atau `ereliefUji` dijalankan; selainnya dalam masa 6 jam |

Guru yang dibuang daripada UsersGuru masih boleh menggunakan e-Relief sehingga salah satu perkara itu berlaku. Jika bacaan semula
gagal (Sheet guru tidak dapat dibuka), salinan yang baik dikekalkan hingga tamat tempoh asalnya.

Cache Apps Script menolak nilai melebihi 100 KB. Senarai guru disimpan melalui `cacheSimpan_` / `cacheAmbil_`, yang memecahkannya
kepada keping 30 000 aksara (`er_guru_v4`, `er_guru_v4_1`, …). `ereliefUji` membaca UsersGuru semula dan melogkan saiz senarai,
bilangan keping, sama ada cache itu dapat dibaca semula, masa bacaan, bilangan emel yang dikenali serta sama ada admin dijumpai.

Token log masuk dicache hingga tamat tempohnya (paling lama sejam; dahulu 10 minit), jadi akaun yang dinyahaktifkan dalam Firebase
masih diterima sehingga tokennya tamat.

### Salinan terakhir dalam peranti (v1.9.3)
Antara muka menyimpan jawapan `muatAwal` yang terakhir dalam `localStorage` pelayar (`erelief_awal_v1`: uid, versi app, masa, anjakan jam
dan jawapan itu, iaitu nama pengguna, tetapan, senarai nama guru dan senarai guru tiada bagi tempoh lalai). Apabila app dibuka, salinan
itu dipaparkan serta-merta dan `muatAwal` dipanggil di latar belakang (ikon Muat semula berpusing); jawapan baharu menggantikannya
tanpa mengganggu borang yang sedang diisi (`pasangAwal(d, anjakan, penuh)`).
- Dibuang apabila log keluar, akaun bertukar, pelayan menjawab `peranan: TIADA`, versi app berubah, atau selepas 7 hari.
- Butang **Muat semula** tidak memakai salinan itu: ia sentiasa menunggu pelayan.
- Pelayan gagal dihubungi: salinan kekal dipaparkan dengan mesej yang menyatakan masanya.
- Pelayan tetap mengesahkan token dan akses bagi setiap panggilan; salinan itu hanya paparan. Diputuskan oleh pengguna (2 Dis 2026);
  Panduan dalam app menasihatkan log keluar pada peranti yang dikongsi.

## Peraturan lewat
Borang untuk cuti bermula hari H dikira **lewat** jika diisi selepas jam `jamLewat` (lalai 14:00) pada hari H-1.
Guru melihat amaran sebelum menghantar, dan namanya berwarna merah dalam senarai. Had masa boleh diubah dalam Tetapan.

## Kelajuan bacaan
Tiada fungsi yang membaca keseluruhan tab. Untuk mana-mana tempoh (hari / minggu / bulan / tahun):
1. lajur Nama dan dua lajur tarikh sahaja dibaca untuk mencari baris yang tempohnya bertindih (cuti panjang yang diisi
   lama dahulu tetap dijumpai);
2. baris yang sepadan sahaja dibaca penuh.

Senarai guru, tetapan dan zon masa dibaca sekali sahaja bagi setiap panggilan (`GURU_`, `TETAPAN_`, `ZON_`). Zon masa dan
lokaliti Sheet dicache 6 jam (`er_zon_v1`), tetapi sentiasa dibaca daripada Sheet sebelum tarikh ditulis (`keSel_`), supaya zon masa
yang baru ditukar tidak menghasilkan masa yang salah. Baris tajuk tab TIDAK dicache: tab ini dikongsi dengan AppSheet, dan peta
lajur yang lapuk boleh menyebabkan lajur yang salah dibaca.

`muatAwal` turut membawa senarai tempoh lalai, jadi app hanya memanggil pelayan sekali semasa dibuka. Setiap jawapan membawa `ms`
(masa pemprosesan pelayan), dan `ereliefUji` melogkan masa bacaan semua rekod berbanding minggu ini.

Bilangan panggilan perkhidmatan Google dalam `muatAwal` (diukur dengan Google tiruan): 12 apabila cache panas (dahulu 16), 25 apabila
cache kosong (dahulu 26). Cache kosong kini jarang berlaku: sekali setiap 6 jam untuk senarai guru, dan sekali sejam bagi setiap guru
untuk token.

## Borang
Nama guru diisi secara automatik daripada UsersGuru mengikut emel log masuk. Pautan **Tukar** membuka senarai guru untuk
mengisi bagi pihak guru lain (emel pengisi direkod). Admin yang tiada dalam UsersGuru mesti memilih nama guru.

## Kemas kini rekod
`kemaskini(id, d, fail)` berkelakuan mengikut siapa yang memanggil:

| Pemanggil | Dibenarkan |
|---|---|
| Guru berkenaan / orang yang mengisi borang itu | **Menambah** lampiran PDF atau gambar pada ruang yang masih kosong (cth surat rasmi diterima kemudian), dan memilih Jenis Dokumen jika masih kosong. Mesti menyertakan sekurang-kurangnya satu fail. Sebarang perubahan lain, atau cubaan mengganti lampiran sedia ada, ditolak |
| Admin MyKUSESS | Mengubah sebab, penganjur, tempat, relief, jenis dokumen, nota, dan mengganti lampiran |
| Guru lain | Ditolak |

Nama, tarikh, emel pengisi dan Timestamp tidak boleh diubah oleh sesiapa kerana status lewat dikira daripadanya; untuk
itu edit terus dalam Sheet. Hanya sel yang berubah ditulis. Lampiran lama tidak dipadam daripada Drive; sel menunjuk
kepada fail baharu (`eRelief_<cap masa asal>_<nama>_k<cap masa kemas kini>`). Nilai lama di luar senarai pilihan semasa
dikekalkan selagi tidak diubah. Senarai menandakan setiap rekod dengan `bolehTambahLampiran` (guru), `bolehEdit` dan
`bolehPadam` (admin).

## Padam rekod (admin sahaja)
`padam(id)` hanya untuk emel dalam `ER_ADMIN_EMEL`. Baris disalin ke tab `e-Relief Dipadam` (lajur pertama: masa dipadam,
emel admin, kemudian baris asal), dipadam daripada tab `e-Relief`, dan lampirannya dialihkan ke Tong Sampah Drive (boleh
dipulihkan dalam 30 hari). Fail yang bukan milik akaun skrip mungkin tidak dapat dialihkan; rekod tetap dipadam dan app
melaporkannya. Untuk memulihkan rekod, salin barisnya dari tab `e-Relief Dipadam` kembali ke tab `e-Relief`.

## PDF
Tab Rekod Saya dan Analisis mempunyai butang **Simpan PDF**; paparan Semua dalam tab Penggantian juga, tetapi hanya untuk admin
MyKUSESS (v1.9.1; `D.admin` dalam `lukisPenggantian` dan `pdfPenggantian`). PDF dijana dalam pelayar dengan jsPDF 4.2.1 (MIT,
`public/erelief/vendor/jspdf.umd.min.js`, dimuat hanya apabila tab itu dibuka), jadi tidak bergantung pada fungsi cetak
telefon. Di komputer fail dimuat turun terus; di telefon pilihan Muat turun / Kongsi / Buka dipaparkan.

Fon PDF ialah **Poppins** (fon antara muka), dibenamkan daripada `public/erelief/vendor/fon/Poppins-Regular.ttf` dan
`Poppins-SemiBold.ttf` (lesen SIL OFL, `OFL.txt` di folder yang sama; dikongsi dengan e-Booking). jsPDF membenamkan aksara yang
digunakan sahaja. Poppins lebih lebar daripada Helvetica, jadi saiz teks didarab `SKALA_POPPINS` (0.92) supaya susun atur yang sama
kekal muat. Jika fail fon gagal dimuat, PDF dijana dengan Helvetica terbina dalam dan tanda seperti “–” ditukar kepada “-”.

### PDF Jadual Ganti (tab Penggantian, v1.8.4)
**Simpan PDF** dalam paparan Semua (admin MyKUSESS sahaja sejak v1.9.1) menjana `Jadual-Ganti-<tarikh>.pdf`, yang meniru PDF "Jadual Ganti" Jadualku: kepala dengan dua
kotak angka, kotak **Guru tidak hadir**, jadual **Penggantian** (dikumpul mengikut guru yang tidak hadir, dengan lajur
**Tandatangan** kosong) dan **Senarai ikut guru ganti**. Hanya warna aksen dan kaki halaman berbeza (tema e-Relief;
`e-Relief MyKUSESS v<versi> · <sekolah>`). Lajur `Catatan` tidak dipaparkan.

- **Guru tidak hadir** = guru dalam tab `Penggantian` hari itu + guru dalam rekod e-Relief hari itu (`senarai(tarikh, tarikh)`), supaya
  guru yang tiada kelas untuk diganti turut tersenarai. Sebab daripada e-Relief dipendekkan kepada teks dalam kurungan
  (`Kursus (KURSUS)` → `KURSUS`); ayat "waktu ke X hingga Y" dalam Nota menjadi `slot X–Y`.
- **Fon**: Inter 4.1 (Regular, Medium, SemiBold, Bold; lesen SIL OFL, `Inter-LICENSE.txt`), subset Latin dalam
  `public/erelief/vendor/fon/Inter-*.ttf`. Fail ini hanya dipakai oleh PDF ini; PDF lain kekal Poppins.
- **Susun atur teks** (`lukisJadualGanti`): PDF contoh dijana dengan @react-pdf, jadi enjin kecil dalam app meniru tiga perkara yang
  jsPDF tidak lakukan: (1) kerning dan bentuk "case" Inter (`kesInter`; jadual `Inter-kerning.json`), (2) pemecahan baris
  Knuth–Plass, (3) rapatan baris yang lebih lebar daripada lajurnya. Teks ditulis dengan operator `TJ` mentah.
- **Had**: satu perkataan yang lebih lebar daripada lajurnya (cth kod subjek yang sangat panjang) tidak dipecahkan dan akan
  melimpah ke lajur sebelah, seperti dalam reka bentuk asal. Aksara di luar Latin-1 tidak dipaparkan. Tanpa fail fon: Helvetica,
  tanpa kerning.
- **Menjana semula fon / kerning** (jarang perlu): `tests/out/reka-bentuk/inter/` (tidak dijejak git; perlukan `Inter-<berat>.ttf`
  daripada Inter 4.1, `npm i fontkit subset-font`) → `node subset.js && node kerning.js`. `kerning.js` juga mengesahkan `kesInter`
  dan kerning terhadap fontkit bagi ±60 000 teks. `Inter-kerning.json` mesti dijana bersama fail fon (ia menyimpan id glif).

## Tidak sepanjang hari (waktu)
Di atas medan Nota, butang **Ya** membuka pemilih waktu (jadual mengikut tarikh mula, daripada
`public/waktu.js`: 2026 waktu 1 hingga 16; mulai 4 Januari 2027 waktu 0 hingga 16). Ayat `Guru tiada pada waktu ke X hingga Y (HH:MM–HH:MM).` diletakkan di hadapan Nota;
tiada lajur baharu dalam Sheet. Rekod itu masih dikira satu hari dalam Analisis.

## Penggantian (jadual guru ganti)
`penggantian(tarikh)` memulangkan jadual guru ganti bagi satu hari (lalai hari ini, waktu Malaysia) daripada tab **Penggantian**.
Tab itu **dibaca sahaja**: ia diisi oleh penyusun jadual ganti, dan skrip ini tidak menulis apa-apa ke dalamnya.

Lajur dipadankan ikut tajuk (susunan tidak penting): `Tarikh`, `Waktu`, `Masa`, `Guru Tidak Hadir`, `Kod Tidak Hadir`, `Sebab`,
`Kelas`, `Subjek`, `Bilik`, `Guru Ganti`, `Status`, `Catatan`, `ID`. `Tarikh` dan `Guru Ganti` wajib; lajur lain (`Hari`,
`Kod Ganti`) tidak digunakan. `Kod Tidak Hadir` (medan `kodTiada`, v1.8.4) hanya dipaparkan dalam PDF Jadual Ganti, di bawah nama guru. Contoh baris: `2026-12-04 | Jumaat | 1–2 | 07:30–08:30 | AZIZAH BINTI ALI | … | Ganti | | 2026-12-04|AZIZAH|0|2`.

- **Kelajuan**: lajur Tarikh sahaja dibaca untuk mencari baris hari itu, kemudian baris itu sahaja dibaca.
- **Saya**: rekod ditanda `saya` apabila nama dalam `Guru Ganti` sama dengan nama pengguna dalam UsersGuru (tanpa mengira huruf
  besar/kecil dan ruang berlebihan). Nama yang ejaannya berbeza daripada UsersGuru tidak dikenali.
- **WhatsApp**: `ws` ialah nombor guru ganti daripada lajur telefon UsersGuru (tajuk mengandungi tel / phone / hp / bimbit /
  whatsapp; bukan pejabat, rumah atau faks), dalam bentuk `wa.me` (`60…`). Kosong untuk pengguna sendiri, guru tanpa nombor
  yang sah, dan nama yang tiada dalam UsersGuru. Semua guru UsersGuru boleh melihat jadual ini, jadi nombor itu sampai kepada mereka.
- **Status**: `Ganti` ialah keadaan biasa. Nilai lain dipaparkan sebagai cip; jika `Guru Ganti` kosong, status (atau "Belum
  ditetapkan") dipaparkan dengan warna merah.
- **Kalendar**: antara muka membina pautan Google Calendar dan fail `.ics` daripada `Masa` (`HH:MM–HH:MM`); jika `Masa` kosong,
  masa diambil daripada `ERELIEF_CFG.waktu` mengikut `Waktu`.
- **Kalendar iPhone** (v1.8.5): iPhone hanya memaparkan "Tambah ke Kalendar" terus apabila `.ics` dibuka daripada URL sebenar
  dengan jenis `text/calendar`; fail blob yang dibina dalam pelayar dimuat turun. Pada iPhone / iPad butang **Kalendar iPhone**
  membuka `GET /exec?ics=1&t=tajuk&m=mula&a=tamat&l=tempat&d=catatan&u=id` (`urlIcs`). `doGet` → `icsGet_` → `teksIcs_` membina
  acara yang sama dengan `teksIcs` di antara muka (ubah kedua-duanya bersama). Tiada token dan tiada Sheet dibaca: butiran datang
  daripada pautan; aksara kawalan dibuang (tiada suntikan baris iCalendar), panjang dihadkan, `m`/`a` mesti `yyyyMMddTHHmmssZ`
  atau `yyyyMMdd`. Peranti lain masih memuat turun fail yang dibina dalam pelayar.
- Jika tab atau lajur wajib tiada, `amaran` dipulangkan dan dipaparkan dalam app. `ereliefUji` melogkan lajur yang dikesan,
  bilangan guru ganti yang dikenali dalam UsersGuru dan bilangan guru yang ada nombor WhatsApp.

## PDF penggantian (folder Google Drive, v1.9.0)
Tab Penggantian mempunyai suis **Jadual penggantian | PDF penggantian**. Paparan yang dibuka dahulu ialah tetapan `paparanGanti`
(`pdf`, lalai, atau `jadual`; admin memilihnya dalam Tetapan → Tab Penggantian, v1.9.2); pilihan guru pada suis kekal sehingga log keluar.
PDF penggantian ialah kalendar bulanan fail PDF jadual
ganti yang disimpan dalam satu folder Google Drive. Folder itu **dibaca sahaja**: skrip tidak menulis, menamakan semula atau memadam
apa-apa di dalamnya.

- **Folder**: tetapan `folderPdfGanti` (lalai `ER_FOLDER_PDF_GANTI`). Admin menampal pautan folder dalam Tetapan → PDF penggantian;
  `simpanTetapan` menolak pautan yang tidak sah dan folder yang tidak dapat dibuka. Akaun yang deploy mesti boleh **melihat** folder itu.
  Id folder hanya dihantar kepada admin.
- **`pdfGanti(segar)`** → `{kini, fail: [{id, nama, tarikh, anggaran, saiz, laporan}], amaran}`: semua fail PDF dalam folder dan subfoldernya (dua
  aras, cth tahun / bulan), mengikut tarikh. Disenaraikan melalui Drive REST jika tersedia, selainnya `DriveApp`. Dicache 5 minit
  (`er_pdfganti_v1`); `segar = true` (butang Muat semula) membaca semula, paling kerap sekali seminit.
- **Tarikh** (`tarikhNama_`): daripada nama fail, hari dahulu. Dikenali: `2026-11-11`, `11-11-2026`, `11.11.2026`, `11 Nov 2026`,
  `11 November 2026`, `20261111`, `11112026`, `11-11-26`. Nama tanpa tarikh yang sah: tarikh fail dicipta dalam Drive (waktu Malaysia),
  dengan `anggaran: true` supaya antara muka menyatakannya.
- **Laporan bulanan** (v1.11.0, `bulanLaporan_`): fail yang namanya mengandungi perkataan "laporan" dan satu bulan TANPA hari
  (`202611 NOV LAPORAN.pdf`, `Laporan 2026-11.pdf`, `Laporan Nov 2026.pdf`) membawa `laporan: "yyyy-MM"`; fail lain `laporan: ''`.
  Nama dengan tarikh penuh ialah PDF harian. Antara muka memaparkan laporan di bawah kalendar bulan itu (`#ppLaporan`, Lihat / Muat turun
  melalui `failPdfGanti`) dan tidak mengiranya pada tarikh ia dimuat naik. Medan itu dikira daripada nama fail dalam `pdfGanti`, jadi
  bentuk cache `er_pdfganti_v1` tidak berubah. `ereliefUji` melog laporan bulanan yang dikenali.
- **`failPdfGanti(id)`** → `{nama, tarikh, jenis, data (base64)}`: hanya untuk id yang ada dalam senarai folder itu, jadi fail lain
  dalam Drive (termasuk lampiran e-Relief) tidak boleh diminta melaluinya. Had 15 MB (`ER_MAKS_PDF_GANTI`).
- **Antara muka**: senarai disimpan 2 minit dan kandungan PDF dalam ingatan sahaja (`PP`); bulan ditukar tanpa memanggil pelayan.
  Menekan tarikh yang bertanda membuka popup tarikh itu (`bukaPdfHari`, `#modalPdfHari`) dengan butang **Lihat** dan **Muat turun** bagi
  setiap PDF; tarikh tanpa PDF ialah butang yang dinyahaktifkan. Tiada senarai di bawah kalendar (v1.9.2).
  **Lihat** melukis setiap halaman dengan PDF.js (`/kelasku/pustaka/`, dikongsi dengan Kelasku, dimuat bila perlu), kerana pelayar
  telefon tidak memaparkan PDF di dalam halaman. Jika PDF.js gagal, butang Muat turun dan Tab baharu kekal.
- Jika folder tidak dapat dibuka, `amaran` dipaparkan (butiran teknikal untuk admin sahaja). `ereliefUji` melogkan nama folder,
  bilangan fail PDF, cara senarai dibaca, dan berapa fail yang tarikhnya daripada nama fail.

## Rekod Saya
`rekodSaya(tahun)` memulangkan rekod guru yang log masuk (sebagai guru yang tidak hadir, termasuk yang diisi oleh orang lain
bagi pihaknya) yang bertindih dengan tahun itu. Lalai tahun semasa; anak panah menukar tahun.

## Analisis (infografik)
`analisis(tahun)` memulangkan rekod padat bagi tahun itu dan tahun sebelumnya (nama guru, sebab, tarikh, status lewat,
relief, penganjur, ada lampiran; tanpa nota, tempat, emel atau fail). Antara muka mengira sendiri untuk bulan atau
setahun yang dipilih, jadi menukar bulan tidak memanggil pelayan semula. Semua guru UsersGuru boleh melihatnya.

Cara kiraan: hari = hari kalendar dalam tempoh yang dipilih (termasuk hujung minggu, sama seperti Bil Hari); seorang guru
dikira sekali sehari walaupun ada dua rekod; purata sehari = Isnin–Jumaat, hingga hari ini jika tempoh masih berjalan,
tanpa mengecualikan cuti umum/cuti sekolah; perbandingan ▲▼ = bulan atau tahun sebelumnya.

### Analisis penggantian
`analisisGanti(tahun)` memulangkan baris padat tab **Penggantian** bagi tahun itu dan tahun sebelumnya:
`[tarikh, iTiada, iGanti (-1 = tiada guru ganti), iSebab, iKelas, iSubjek, waktuMula, waktuAkhir, iStatus]`, dengan kamus `tiada`,
`ganti`, `sebab`, `kelas`, `subjek`, `status`, serta `saya` (indeks pengguna dalam `ganti`, -1 jika tiada). Bilik, catatan, ID dan nombor
telefon tidak dihantar. Lajur Tarikh dibaca dahulu; baris di luar dua tahun itu tidak dibaca penuh. Semua guru UsersGuru boleh melihatnya.

Cara kiraan (antara muka): satu baris = satu kelas diganti; waktu = bilangan waktu daripada lajur Waktu (`1–2` = 2; tanpa nombor = 1);
guru yang mengganti disusun mengikut waktu; purata sehari = Isnin–Jumaat, hingga hari ini jika tempoh masih berjalan; perbandingan ▲▼ =
bulan atau tahun sebelumnya. Nama dipadankan dengan UsersGuru; ejaan yang berbeza dikira sebagai guru berlainan.

## Tetapan (admin MyKUSESS)
Disimpan dalam Script Properties (`ER_TETAPAN`): had masa lewat, teks amaran, paparan lalai senarai (hari/minggu/bulan; lalai minggu),
sebab yang tidak memerlukan lampiran bukti (`tanpaLampiran`; lalai kosong, iaitu semua sebab memerlukan lampiran dan rekod tanpa PDF /
gambar bertanda "Tiada lampiran" dalam tab Senarai untuk semua guru),
paparan lalai tab Penggantian (`paparanGanti`: `pdf` atau `jadual`), folder Google Drive PDF penggantian (`folderPdfGanti`, ditampal sebagai pautan),
label setiap medan, medan dipapar/wajib (Nama, Sebab dan tarikh sentiasa wajib), dan senarai pilihan Sebab, Penganjur,
Perlu relief dan Jenis Dokumen. Medan baharu (lajur baharu) tidak boleh ditambah dari Tetapan.

## Projek semasa
- Editor: https://script.google.com/d/1QEeHDe-Xj7JbliYABXMWI0X_G0VhYeoHyC0ve5AHrPMKHxy8EboqVJQY/edit (akaun `g-03355699@moe-dl.edu.my`, `.clasp.json`)
- Web app: deployment `AKfycbxPN0sRvqdoR07z-WuDYooy_LScaPl-Q8trbCOW9k338zic58Ux3sTv4DcwtF8esIEF_g` (sudah dalam `public/erelief/config.js`)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **edit** Sheet rekod dan dua folder lampiran, dan **lihat** sheet guru.
1. `clasp create --type standalone --title "e-Relief MyKUSESS API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "e-Relief API v1.8.4"` — atau tampal `Erelief.gs` + `appsscript.json` secara manual dan
   **Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone**.
2. Dalam editor, jalankan fungsi **`ereliefUji`** → benarkan akses. Log memaparkan lajur yang dikesan, bilangan guru,
   jenis kunci lajur Nama, zon masa Sheet dan nama dua folder. Sejak v1.9.3 ia juga menyenaraikan punca butang WhatsApp guru ganti
   tidak muncul: baris "WhatsApp guru ganti — nama … yang TIDAK SAMA dengan mana-mana nama UsersGuru", "guru ganti yang dikenali tetapi
   TIADA nombor telefon yang sah", "UsersGuru — guru tanpa nombor telefon yang sah" dan "nama yang ada lebih daripada satu baris".
3. Salin URL `/exec` ke `public/erelief/config.js` (`ERELIEF_CFG.apiUrl`) → `firebase deploy --only hosting`.
4. MyKUSESS → **Admin → Jubin → Tambah jubin e-Relief**.

Kemas kini skrip: `clasp push -f` → `clasp deploy -i <deploymentId> -d "…"` (URL kekal sama).

## Ujian tempatan
```
cd tests && npm install
node erelief/uji-api.js   # API, kebenaran, peraturan lewat, keserasian lajur/kunci/zon masa
node erelief/uji-ui.js    # pelayar hujung-ke-hujung (senarai, penggantian, borang, kemas kini, lampiran, rekod saya, analisis ketidakhadiran & penggantian, PDF, panduan, tetapan)
```
