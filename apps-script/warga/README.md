# API Wargaku (Apps Script)

Wargaku ialah direktori guru dan murid dalam MyKUSESS, **untuk guru sahaja**: antara muka di `public/warga/`
(https://mykusess.web.app/warga/), log masuk melalui **Firebase Authentication (Google)**, dan `Warga.gs` sebagai API
JSON nipis ke Google Sheet dan folder gambar Drive.

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: guru yang NAMANYA dalam `UsersGuru` mengandungi perkataan TPS ditolak (`guruIkutEmel_` → null; `muatAwal` memulangkan `sebab: 'PINDAH'`). Ini berasingan daripada **Guru yang disorok**, yang hanya mengawal paparan direktori. Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

| Data | Lokasi | Pemalar |
|---|---|---|
| Guru | Google Sheet `167l6bqv…`, tab **UsersGuru** | `WG_SPREADSHEET_ID`, `WG_TAB.guru` |
| Murid | Sheet yang sama, tab **Users** | `WG_TAB.murid` |
| Butiran APDM | Sheet yang sama, tab **APDM** (dibaca sahaja) | `WG_TAB.apdm` |
| Gambar | Folder Drive `11s7VZdT…` (murid) dan `10uSAB9n…` (guru), serta subfoldernya (2 aras) | `WG_FOLDER_GAMBAR` |
| Rekod yang dipadam | Sheet yang sama, tab **Wargaku Dipadam** (dicipta apabila rekod pertama dipadam) | `WG_TAB_DIPADAM` |
| Tetapan | Script Properties `WG_TETAPAN` (lajur, peranan, folder) dan `WG_SOROK_GURU` (guru yang disorok) | — |

## Sulit: siapa menerima apa
| Akaun | Hasil |
|---|---|
| Tanpa log masuk | Antara muka memaparkan amaran sahaja; API tidak dipanggil |
| Mana-mana emel pada baris guru dalam tab **UsersGuru** (ID DELIMa, emel @kusess.edu.my) | Guru: senarai guru, senarai murid, butiran, APDM dan gambar, **tanpa lajur yang disorok** |
| Emel dalam `WG_ADMIN_EMEL` (admin MyKUSESS) | Semua lajur (yang disorok bertanda "disorok") + tambah, ubah, padam rekod guru dan murid + tab **Admin** |
| Lain-lain (murid, ibu bapa, guru sekolah lain, Gmail) | `muatAwal` memulangkan `peranan: TIADA` tanpa data; semua fungsi lain `TIADA_AKSES:` |

Setiap lajur berada dalam satu daripada tiga keadaan (tab Admin):
- **Semua guru**: dipaparkan kepada semua guru.
- **Admin sahaja** (`sorok`): **tidak dihantar langsung** kepada guru (bukan sekadar disembunyikan dalam antara muka).
  Lalai (`WG_SOROK`): tajuk yang mengandungi `pass`, `kata laluan`, `pin`, `token`, `otp`, `idmykusess`, `id kad`.
- **Tidak dipaparkan** (`buang`): tidak dihantar kepada sesiapa, termasuk admin, dan tiada dalam borang tambah / ubah.
  Lalai (`WG_BUANG`): tajuk yang bermula dengan `qr` atau mengandungi `qrcode` (`QRcodeImgLink`, `QRmykusess` ialah
  pautan imej kod QR quickchart.io).
- Antara muka tidak menyimpan apa-apa dalam peranti (tiada localStorage); log keluar atau tukar akaun mengosongkan skrin.
- Senarai log masuk guru dicache **6 jam** (`wg_guru_v2`, dipecah kepada keping 30 000 aksara jika melebihi 100 KB) dan token hingga
  tamat tempohnya (paling lama sejam), sama seperti e-Relief v1.8.6. Emel yang tiada dalam salinan cache → UsersGuru dibaca semula,
  paling kerap sekali seminit, sebelum akaun itu ditolak (guru baharu diterima dalam masa seminit). Guru yang dibuang terus dalam
  Google Sheet hilang akses apabila admin menekan **Muat semula** (`muatAwal(true)`), `wargaUji` dijalankan, atau dalam masa 6 jam.
  Rekod guru yang ditambah / diubah / dipadam melalui Wargaku mengosongkan cache itu serta-merta (`selepasTulis_`).
- Tab Guru memaparkan guru mengikut **susunan baris dalam Sheet** (tidak disusun mengikut abjad). Murid dalam satu kelas
  disusun mengikut abjad.

## Struktur lajur tidak ditetapkan
Lajur setiap tab dibaca daripada **baris tajuk**: baris pertama dalam 10 baris teratas yang mengandungi sel bermula
"Nama". Semua lajur dipaparkan mengikut susunan dalam Sheet; tiada lajur ditambah dan tiada tab data dicipta.

Peranan lajur dikesan daripada tajuk (`WG_POLA`) dan boleh ditukar dalam tab Admin:

| Peranan | Kegunaan | Contoh tajuk yang dikesan |
|---|---|---|
| `nama` | Nama dalam senarai; sebahagian daripada ID rekod | `Nama`, `Nama Murid` |
| `tingkatan`, `kelas` (murid) | Pohon tingkatan → kelas | `Tahap/Tgkt`, `Tingkatan`; `Kelas`, `Nama Kelas` |
| `sub` (guru) | Teks kecil di bawah nama | `Jawatan`, `Opsyen` (`Gred` hanya jika tiada yang lain) |
| `gred` (guru, v1.7.0) | Gred, selepas jawatan di bawah nama dan dalam eksport | `Gred` |
| `gambar` | Nama fail atau pautan Drive gambar | `Gambar`, `Foto`, `Photo` |
| `emel`, `kp` | Padanan gambar; `kp` juga padanan APDM | `Emel`, `ID DELIMa`; `No KP`, `No. Pengenalan` |
| `qr` (murid) | Nilai yang dijadikan kod QR di sebelah gambar | `IDmykusess` |
| `jantina`, `rumah` (murid) | Medan eksport senarai kelas | `Jantina`, `Gender`; `Rumah Sukan`, `RumahSukan`, `Rumah` (bukan `Alamat Rumah`) |
| `kunci` (murid dan APDM) | Padanan Users ↔ APDM | No. KP jika kedua-dua tab ada lajurnya, selainnya nama |

ID rekod ialah `<nombor baris>|<nama>`: jika baris sudah beralih (Sheet disusun semula), rekod dicari semula mengikut
nama; jika nama itu tiada atau berulang, permintaan ditolak dan pengguna diminta memuat semula.

## Murid dan APDM
- `murid()` hanya membaca lajur nama, tingkatan dan kelas (padat: `baris: [nama, iTingkatan, iKelas, noBaris]`), jadi
  senarai panjang tetap pantas. Baris tanpa nama dilangkau.
- `butiran('murid', id)` membaca satu baris penuh dan, dalam panggilan yang sama, membawa `apdm` (rekod APDM murid itu)
  dan `qr` (nilai lajur peranan `qr`). `apdm(id)` kekal sebagai sandaran. Baris APDM dicari melalui kunci yang sepadan
  (No. KP: digit sahaja; nama: huruf dan angka sahaja, tanpa mengira huruf besar). Jika lebih daripada satu baris
  sepadan, yang terakhir dipaparkan dan bilangannya dinyatakan. Medan kosong tidak dipaparkan.

## Kod QR dan WhatsApp penjaga
- **Kod QR**: antara muka menjana kod QR daripada `qr` dengan `public/warga/vendor/qrcode.js` (qrcode-generator, MIT;
  aras pembetulan M) dan memaparkannya di sebelah gambar, sama tinggi. Tiada perkhidmatan luar dipanggil. `qr` dihantar
  kepada **semua guru** walaupun lajur IDmykusess ditetapkan Admin sahaja: teksnya tidak dipaparkan sebagai medan, tetapi
  kod QR itu mengandunginya apabila diimbas. Kosongkan peranan **Kod QR** dalam tab Admin untuk mematikannya.
- **WhatsApp**: lajur APDM yang tajuknya mengandungi `BIMBIT … PENJAGA` (`POLA_WS` dalam antara muka) mendapat butang
  `wa.me`: **WhatsApp Penjaga 1 / 2** di bawah nama murid, dan butang di sebelah nombor dalam maklumat APDM. Kod negara
  60 ditambah (juga apabila sifar di hadapan hilang dalam Sheet). WhatsApp dibuka dengan mesej sedia ditaip (`?text=`:
  salam, nama guru yang log masuk, nama dan kelas murid; untuk guru: salam, nama guru itu dan nama pengirim), yang ditakrif
  dalam antara muka (`mesejPenjaga`, `mesejGuru`). Lajur APDM yang ditetapkan Admin sahaja tidak dibawa
  kepada guru, jadi butangnya tidak muncul untuk guru.

## Gambar
1. Senarai fail gambar semua folder (`petaFail_`) dibaca melalui Drive REST (sandaran: `DriveApp`), termasuk subfolder
   2 aras, dan dicache 6 jam (`wg_fail_v1`). Kunci = nama fail tanpa sambungan, huruf kecil. Semua folder digabungkan
   menjadi satu peta (nama fail yang sama: folder terdahulu diutamakan); guru dan murid dicari dalam peta yang sama.
   Folder yang gagal dibuka tidak menghalang folder lain (cache 10 minit sahaja); `wargaUji` melog bilangan fail setiap
   folder.
2. Bagi setiap rekod, fail dicari mengikut turutan: nilai lajur gambar (pautan Drive `…/d/<id>` atau `?id=`; atau nama
   fail, cth `Users_Images/abc.Gambar.123456.jpg` daripada AppSheet), kemudian emel / ID DELIMa (dengan dan tanpa
   `@domain`), No. KP, dan nama.
3. Lakaran dijana pada lebar 160 px (senarai) atau 480 px (butiran) melalui `drive.google.com/thumbnail` dengan token
   skrip (sandaran: `DriveApp` `getThumbnail` / fail asal jika kecil), dihantar sebagai data URL dan dicache 6 jam.
   Paling banyak 24 gambar bagi satu panggilan; antara muka meminta gambar hanya apabila baris kelihatan.

Guru tidak memerlukan akses kepada folder Drive: gambar dibaca oleh akaun yang deploy.

## Kemas kini gambar (admin sahaja)
`simpanGambar(jenis, id, {data: JPEG base64})` — antara muka (borang Ubah / Tambah → **Kamera** atau **Galeri**) mengecilkan
gambar kepada sisi terpanjang 1000 px, JPEG ±300 KB, sebelum menghantarnya.
- **Folder**: AppSheet menulis lajur gambar sebagai `<nama folder>/<nama fail>` (cth `Users_Images/…jpg`). Awalan sedia
  ada (baris itu, selainnya baris lain dalam lajur yang sama) menentukan folder: folder gambar yang **namanya** sama
  dengan awalan itu. Tiada awalan atau tiada folder senama → `WG_FOLDER_SIMPAN` (murid `11s7VZdT…`, guru `10uSAB9n…`)
  dan nama folder itu dijadikan awalan.
- **Nama fail**: `<emel atau nama>.<tajuk lajur>.<HHmmss>.jpg` (cara AppSheet); nama yang sudah wujud mendapat `-2`, `-3`.
- **Rekod**: lajur gambar baris itu ditulis `<nama folder>/<nama fail>`; sel lain tidak disentuh. Jika sel gagal ditulis,
  fail yang baru dicipta dibuang. **Fail lama tidak dipadam.**
- Peta fail yang dicache dikemas kini terus, jadi gambar baharu dipaparkan tanpa membaca semula folder.
- Ditolak: bukan admin, bukan JPEG, lebih 700 000 aksara base64, tiada lajur gambar, folder tidak dapat dibuka.
- Skop `https://www.googleapis.com/auth/drive` (tulis) diperlukan; akaun yang deploy mesti **Editor** pada folder gambar.

## Tambah, ubah, padam (admin sahaja)
- `simpan(jenis, id, {tajuk: nilai})`: hanya sel yang dihantar ditulis; lajur lain pada baris itu tidak disentuh.
- `tambah(jenis, {tajuk: nilai})`: baris baharu di hujung tab; nama wajib.
- `padam(jenis, id)`: baris disalin ke tab `Wargaku Dipadam` (masa, emel admin, tab asal, nama, baris sebagai JSON)
  sebelum dibuang. Untuk memulihkan, salin nilainya kembali ke tab asal.
- Nilai yang bermula dengan `= + - @`, bermula dengan sifar, atau nombor 11 digit ke atas (No. KP, telefon) ditulis
  sebagai teks supaya Sheet tidak mentafsirnya sebagai formula atau membuang sifar di hadapan.
- Tab **APDM dibaca sahaja**. Tulisan dilindungi `LockService`.
- **Dua emel DELIMa** (v1.6.1): guru dengan akaun jawatan KPM menyimpan emel kedua dalam lajur `Emel DELIMa 2` (hujung tab). Semua emel pada satu baris
  merujuk guru yang sama, jadi guru itu boleh log masuk dengan mana-mana satu. Emel utama (peranan `emel`) kekal lajur pertama.
- **UsersGuru juga senarai log masuk** e-Relief, e-Booking dan SiDIA: memadam guru atau mengubah emelnya mengubah akses
  guru itu ke modul tersebut.

## Tetapan (tab Admin)
`simpanTetapan({folder: [pautan / id…], guru|murid|apdm: {sorok: [tajuk…], buang: [tajuk…], peranan: {…}}})`; `null`
memulihkan lalai. Selagi admin belum menyimpan (`auto: true`), lajur sulit ditetapkan Admin sahaja, pautan imej kod QR
tidak dipaparkan dan peranan dikesan secara automatik. Tetapan yang disimpan tanpa `buang` (sebelum v1.1) kekal
menggunakan lalai `WG_BUANG`. Tetapan yang disimpan sebelum v1.1.1 (tiada `v: 2`) menerima folder lalai yang belum ada
dalam senarainya (folder gambar guru); selepas itu senarai folder admin digunakan seadanya.

## Guru yang disorok (v1.4.0)
Guru yang sudah berpindah tidak perlu dipadam daripada UsersGuru. Seorang guru **disorok** jika:
- nama atau keterangannya (lajur peranan `nama` / `sub`, biasanya Jawatan) mengandungi satu **perkataan** dalam senarai `kata`.
  Lalai `WG_SOROK_KATA = ['TPS']` (telah pindah sekolah). Dipadankan sebagai perkataan penuh tanpa mengira huruf besar / kecil:
  `AHMAD BIN ALI (TPS)`, `TPS - AHMAD` dan jawatan `tps 2025` sepadan; `LATPSAH` tidak; atau
- namanya ada dalam senarai `nama` (disorok secara individu oleh admin: popup guru → **Sorok daripada senarai**).

| Pemanggil | Kesan |
|---|---|
| Guru | Guru yang disorok **tidak dihantar**: tiada dalam `muatAwal` / `guru`, `butiran('guru', id)` menjawab "Rekod tidak dijumpai", `gambar('guru', …)` melangkaunya |
| Admin | Menerima semuanya; rekod yang disorok membawa `sorok: 'kata' \| 'nama'`. Antara muka menyembunyikannya sehingga **Papar n guru yang disorok** ditekan |

- Disimpan dalam Script Property berasingan `WG_SOROK_GURU` (`{kata, nama, dikemasKini, oleh}`), jadi **Pulih tetapan lalai** (lajur)
  tidak menyentuhnya. `simpanSorokGuru({kata: [...] | 'teks dipisah koma', nama: [...]})` → `{tetapan, guru}`; `null` memulihkan lalai (TPS).
  Had: 20 perkataan (2 hingga 40 aksara, sekurang-kurangnya 2 huruf / angka), 400 nama, 9 000 aksara JSON.
- `tetapan.sorokGuru` (`{lalai, kata, nama}`) dihantar kepada admin sahaja.
- Tab UsersGuru **tidak diubah**: guru yang disorok masih boleh log masuk ke Wargaku dan modul lain, dan masih ada dalam senarai nama
  guru e-Relief / e-Booking. Ini paparan Wargaku sahaja. Murid bertanda TPS tidak terlibat.
- `wargaUji` melogkan bilangan dan nama guru yang disorok serta sebabnya (perkataan / individu).

## Eksport senarai kelas (v1.3.0)
Dalam senarai murid sesuatu kelas, butang **Eksport** menjana fail **CSV**, **Excel (.xlsx)** atau **PDF** dalam pelayar.
`eksportKelas(tingkatan, kelas)` (label daripada indeks `murid()`, tanpa mengira huruf besar / kecil) memulangkan
`{tingkatan, kelas, lajur: [{kunci, tajuk}], rekod, tiada, disorok, kini}`, dengan rekod mengikut abjad nama.

| Medan (`WG_EKSPORT`) | Sumber (tab Users) | Dihantar |
|---|---|---|
| Nama, Tahap/Tingkatan, Kelas | peranan `nama`, `tingkatan`, `kelas` | Sentiasa (sama seperti indeks `murid()`) |
| Jantina, Rumah Sukan, Emel | peranan `jantina`, `rumah`, `emel` | Hanya jika lajur itu dihantar kepada pemanggil (`lajurPapar_`) |

- Lajur **Admin sahaja** tidak dieksport kepada guru (`disorok`); lajur **Tidak dipaparkan** atau yang tidak dijumpai tidak dieksport
  kepada sesiapa (`tiada`). Antara muka menyatakan lajur yang tiada dalam mesej selepas fail dijana.
- Tiada medan lain (No. KP, IDmykusess, gambar, PIN) dihantar, dan tiada apa-apa ditulis ke Sheet.
- Lajur yang berdekatan (jarak < 16 lajur) dibaca dalam satu panggilan; selainnya satu panggilan bagi setiap lajur.
- **CSV**: UTF-8 dengan BOM, baris CRLF; sel yang bermula dengan `=`, `+`, `-`, `@` diawali `'` supaya Excel tidak mentafsirnya
  sebagai formula. **Excel**: fail ZIP tanpa mampatan yang dibina oleh antara muka (`zipTanpaMampat`, `xlsxKelas`), semua sel teks.
- **PDF** (`lukisSenaraiKelas`): reka bentuk PDF Jadual Ganti e-Relief dengan warna tema Wargaku. Enjin teks (kerning Inter, pemecahan
  baris) dan `kesInter` ialah **salinan tepat** daripada `public/erelief/index.html`; `tests/warga/uji-ui.js` gagal jika kedua-duanya
  berbeza. jsPDF dan fon Inter dimuat daripada `/erelief/vendor/` hanya apabila PDF pertama dijana; tanpa fail fon, Helvetica dipakai.
- Struktur sebenar tab Users belum disahkan: `wargaUji` melogkan baris "Eksport senarai kelas" (lajur yang dikesan bagi setiap medan).

## Eksport senarai guru (v1.6.0)
Butang **Eksport** di atas senarai tab Guru menjana **CSV**, **Excel (.xlsx)** atau **PDF**. **Tiada fungsi API baharu**: fail dijana dalam
pelayar daripada jawapan `muatAwal` / `guru` yang sudah ada dalam ingatan (`G.data`), iaitu hanya lajur (`lajurPapar_`) dan guru
(`penyorok_`) yang pelayan hantar kepada pemanggil. Kebenaran kekal dikuatkuasakan oleh `senaraiGuru_`; skrip hanya berubah pada `VERSI`.

- **Lajur** (`lajurGuru`): nama dahulu (sentiasa disertakan), kemudian lajur lain mengikut susunan Sheet. Lajur gambar (peranan `gambar`:
  nama fail sahaja) tidak ditawarkan. Lalai yang ditanda: peranan `nama`, `sub` (jawatan), `emel`, dan lajur telefon guru (`wsGuru`).
  Lajur **Admin sahaja** hanya sampai kepada admin; ia ditawarkan bertanda "admin sahaja" dan TIDAK ditanda secara lalai.
  Pilihan (`EKSPORT.pilih`) disimpan dalam ingatan halaman sahaja dan dibuang oleh `kosongkanData()`.
- **Baris**: guru yang sedang disenaraikan oleh `lukisGuru` (selepas carian; bagi admin, termasuk guru yang disorok hanya jika
  "Papar guru yang disorok" dihidupkan), mengikut susunan baris Sheet. Nama fail: `Senarai-Guru.<jenis>`, atau `Senarai-Guru-<carian>.<jenis>`.
- **CSV / Excel**: penjana yang sama dengan senarai kelas (`csvKelas`, `xlsxKelas`). Nombor telefon kekal teks dalam Excel; dalam CSV,
  Microsoft Excel sendiri membuang sifar di depan nombor apabila fail dibuka (gunakan fail Excel jika itu penting).
- **PDF** (`lukisSenaraiGuru` → `lukisSenaraiPdf`, pelukis yang sama dengan `lukisSenaraiKelas`): lebar lajur = kandungan terpanjang
  (had 240 pt bagi nama, 170 pt bagi lajur lain; tidak lebih sempit daripada tajuknya), baki lebar dibahagi mengikut nisbah. A4 menegak
  jika muat, selainnya A4 melintang; jika masih tidak muat lajur dikecilkan hingga minimum (nama 110 pt, lain 46 pt) dan teks bersambung
  ke baris seterusnya (`potong` memecah perkataan panjang seperti emel selepas `@ . - _ /`). Melebihi itu: ralat "Terlalu banyak lajur"
  dipaparkan dalam popup (`e.kekal`), yang kekal terbuka. Waktu pada kaki halaman = `kiniAnggar()` (waktu pelayan semasa app dibuka +
  masa berlalu).
- Belum disahkan dengan tab UsersGuru sebenar: lajur mana yang dikesan sebagai jawatan, emel dan telefon (lalai yang ditanda) bergantung
  pada tajuk lajur sebenar; `wargaUji` melogkan lajur dan peranan tab UsersGuru.

## Fungsi API
`muatAwal` (membawa senarai guru), `guru`, `murid`, `eksportKelas(tingkatan, kelas)`, `butiran(jenis, id)`, `apdm(id)`,
`gambar(jenis, [id…], 'kecil' | 'besar')`, `simpan`, `tambah`, `padam`, `simpanGambar(jenis, id, {data})`, `simpanTetapan`,
`simpanSorokGuru`. `muatAwal(true)` = butang Muat semula (admin: UsersGuru dibaca semula, paling kerap sekali seminit).

## Projek semasa
- Editor: https://script.google.com/d/1mlmV15PdQPaK6SKie0eMUf27giLGa5nB3z4rcMy4X3YwClhGOmg3LIY-/edit (`.clasp.json`)
- Web app: deployment `AKfycbx1AMQyMuRFTIMoSzZCICAfMDTYui1ndQ70Isq1WdDtakC4Zyr_OM9XpeBqhUda6fmzcA` (sudah dalam `public/warga/config.js`)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **EDIT** Google Sheet `167l6bqv…` dan **EDIT** folder gambar (gambar baharu disimpan di situ).
1. `clasp create --type standalone --title "MyKUSESS Warga API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "Wargaku API v1.2.0"`.
2. Dalam editor, jalankan fungsi **`wargaUji`** → benarkan akses. Selagi langkah ini belum dibuat, URL `/exec`
   memulangkan HTTP 403 dan app memaparkan "Pelayan Wargaku belum dibenarkan". Log memaparkan lajur setiap tab, peranan
   yang dikesan, lajur yang disorok, bilangan guru, bilangan fail gambar dan cara ia dibaca, berapa rekod dipadankan
   dengan gambar, sama ada lakaran contoh berjaya dijana, dan berapa murid mempunyai rekod APDM. Fungsi ini tidak menulis
   apa-apa ke Sheet.
3. Salin URL `/exec` ke `public/warga/config.js` (`WARGA_CFG.apiUrl`) → `firebase deploy --only hosting`.
4. MyKUSESS → **Admin → Jubin → Tambah jubin Wargaku**.
5. Wargaku → tab **Admin**: semak lajur yang disorok, peranan lajur dan folder gambar, kemudian **Simpan tetapan**.

Kemas kini skrip: `clasp push -f` → `clasp deploy -i <deploymentId> -d "…"`

Jika `oauthScopes` dalam `appsscript.json` berubah (cth v1.2.0: `drive.readonly` → `drive`), jalankan `wargaUji` sekali
lagi dalam editor untuk memberi kebenaran baharu; selagi belum, URL `/exec` gagal dan app memaparkan "belum dibenarkan".
