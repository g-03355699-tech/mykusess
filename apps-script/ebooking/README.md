# API e-Booking (Apps Script)

e-Booking ialah tempahan bilik khas dalam MyKUSESS: antara muka di `public/ebooking/`
(https://mykusess.web.app/ebooking/), log masuk melalui **Firebase Authentication (Google)**, dan `Ebooking.gs`
sebagai API JSON nipis ke Google Sheet. Ia berkongsi data dengan app AppSheet sedia ada: tempahan yang dibuat di satu
tempat muncul di tempat yang lain.

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: guru yang NAMANYA dalam `UsersGuru` mengandungi perkataan TPS ditolak (`guruIkutEmel_` → null; `muatAwal` memulangkan `sebab: 'PINDAH'`). Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

| Data | Lokasi | Pemalar |
|---|---|---|
| Tempahan | Google Sheet `167l6bqv…`, tab **DataBooking** | `EB_SPREADSHEET_ID`, `EB_TAB` |
| Senarai guru | Sheet yang sama, tab **UsersGuru** | `EB_GURU_TAB` |
| Tempahan yang dipadam | Sheet yang sama, tab **DataBooking Dipadam** (dicipta apabila tempahan pertama dipadam) | `EB_TAB_DIPADAM` |
| Tetapan | Script Properties `EB_TETAPAN` | — |

## Lajur tab DataBooking
Sama seperti app AppSheet, dan dipadankan **ikut tajuk lajur** (susunan tidak penting):
`KeyID`, `TimeStamp`, `Nama`, `Bilik`, `Tarikh`, `Masa Mula`, `Masa Tamat`, `Tingkatan`, `Kelas`, `Subjek`, `Tujuan`, `Nota`,
`Durasi Penggunaan`, `Emel`.
- **Tab tidak dicipta dan tiada lajur ditambah** (AppSheet perlu "regenerate structure" jika lajur berubah). `Nama`,
  `Bilik`, `Tarikh`, `Masa Mula` dan `Masa Tamat` wajib ada; lajur lain ditulis hanya jika wujud.
- Hanya lajur yang dikenali ditulis; lajur lain pada baris itu (cth lajur formula) tidak disentuh.
- `KeyID` baharu: 8 aksara heks seperti `UNIQUEID()` AppSheet, sentiasa mengandungi huruf a–d / f supaya Sheet tidak
  menukarnya kepada nombor. Tanpa lajur `KeyID`, tempahan dikenal pasti melalui `TimeStamp`.
- `Nama` dalam AppSheet ialah Ref ke jadual guru. Skrip meneka lajur kunci UsersGuru daripada rekod sedia ada
  (nama, emel atau ID) dan menulis nilai yang sama jenis; paparan sentiasa menunjukkan nama guru.
- `Kelas` ialah medan **berbilang pilihan** (EnumList AppSheet): guru boleh memilih lebih daripada satu kelas dan nilainya
  ditulis dipisah koma mengikut susunan senarai, cth `BERLIAN , INTAN`. Senarai pilihan Kelas hanya mengandungi kelas
  asas: gabungan dalam rekod (`BERLIAN , INTAN`, `BERLIAN, INTAN`) atau dalam tetapan yang disimpan dipecahkan secara
  automatik. Tingkatan, Subjek dan Tujuan kekal satu pilihan.
- `Emel` diisi untuk tempahan baharu: emel yang sama seperti tempahan terdahulu guru itu (600 baris terakhir, supaya
  sepadan dengan cara AppSheet merekodnya); jika tiada, emel log masuk (tempahan sendiri) atau emel pertama guru itu
  dalam UsersGuru (admin menempah bagi pihaknya). Kemas kini tidak mengubah lajur ini, dan emel tidak dihantar ke
  antara muka. Pemilikan tempahan kekal ditentukan oleh lajur `Nama`.
- `ebookingUji` melog **lajur lain** dalam tab yang tidak dikenali (dan oleh itu tidak ditulis).
- `Tarikh` ditulis sebagai tarikh sebenar; `Masa Mula` / `Masa Tamat` sebagai teks `HH:mm:ss`; `Durasi Penggunaan`
  sebagai `H:mm:ss`.
- Masa DIBACA daripada teks yang dipaparkan dalam Sheet (`7:30:00 AM`, `07:30`, `7:30 PG`, `2:00 PTG`), jadi zon masa
  Sheet tidak menjejaskan bacaan. Tempahan yang masanya tidak dapat dibaca, atau tamat sebelum mula, dipaparkan
  seperti dalam Sheet, dikira 0 jam, dan tidak menghalang tempahan lain.

## Akses
| Akaun | Hasil |
|---|---|
| Mana-mana emel pada baris guru dalam tab **UsersGuru** (ID DELIMa, emel @kusess.edu.my) | Guru: senarai bilik dan tempahan, menempah untuk diri sendiri, mengubah dan memadam tempahan **sendiri**, Rekod Saya, Analisis, Panduan |
| Emel dalam `EB_ADMIN_EMEL` (admin MyKUSESS) | Semua di atas + tab **Admin** + menempah bagi pihak guru lain + mengubah dan memadam **mana-mana** tempahan + dikecualikan daripada had tempoh dan had hari |
| Lain-lain | Amaran "tiada dalam senarai guru"; tiada data dipulangkan |

Pemilikan ditentukan oleh lajur `Nama` (tiada lajur emel dalam DataBooking): tempahan milik guru yang namanya sepadan
dengan baris UsersGuru akaun yang log masuk.

### Cache senarai guru (v1.0.4)
Sama seperti e-Relief v1.8.6 (kod `kepingCache_` / `cacheSimpan_` / `cacheAmbil_` disalin daripada `Erelief.gs`):
- Senarai guru dicache **6 jam** (`eb_guru_v2`; ralat bacaan 2 minit), dipecah kepada keping 30 000 aksara jika melebihi 100 KB.
- Token log masuk dicache hingga tamat tempohnya (paling lama sejam; dahulu 10 minit).
- Guru baharu yang ditambah dalam UsersGuru diterima dalam masa seminit: emel yang tiada dalam salinan cache menyebabkan UsersGuru
  dibaca semula (paling kerap sekali seminit) sebelum akaun itu ditolak.
- Guru yang dibuang atau nama yang ditukar berkuat kuasa apabila admin MyKUSESS menekan **Muat semula** (`muatAwal(true)`),
  `ebookingUji` dijalankan, atau dalam masa 6 jam.
- `ebookingUji` membaca UsersGuru semula dan melogkan baris "Cache senarai guru" (saiz, bilangan keping, sama ada tersimpan, masa).

## Peraturan tempahan (dikuatkuasakan oleh pelayan)
| Peraturan | Lalai | Siapa |
|---|---|---|
| **Bertindih**: bilik sama, tarikh sama, masa bertindih → ditolak (`BERTINDIH:` menamakan penempah sedia ada). Bersambung tepat (tamat = mula) dibenarkan | — | Semua, termasuk admin |
| **Tempoh maksimum** satu tempahan (`maksMinit`) → `HAD_TEMPOH:` | 120 minit | Guru sahaja |
| **Hari awal** (`hariAwal`): tempahan hanya untuk hari ini hingga N hari kalendar akan datang → `HAD_TARIKH:` | 2 hari | Guru sahaja |
| Tarikh yang sudah berlalu → `HAD_TARIKH:` | — | Guru sahaja |
| Bilik yang ditutup (tidak aktif) | — | Guru sahaja |

Semasa `kemaskini`, had guru dan semakan bertindih hanya dibuat semula jika bilik, tarikh atau masa berubah; nilai lama
di luar senarai pilihan semasa dikekalkan selagi tidak diubah, dan hanya sel yang berubah ditulis. Nama penempah tidak
boleh diubah. Tulisan dilindungi `LockService`; hantaran berulang dengan `cid` yang sama tidak mencipta tempahan kedua.

## Padam
`padam(id)` (pemilik atau admin): baris disalin ke tab `DataBooking Dipadam` (masa dipadam, emel pemadam, kemudian baris
asal) sebelum dibuang daripada `DataBooking`. Untuk memulihkan, salin barisnya kembali ke `DataBooking`.

## Tetapan (tab Admin)
Disimpan dalam Script Properties (`EB_TETAPAN`): `maksMinit` (15–720), `hariAwal` (0–365), paparan lalai
(hari / minggu / bulan), senarai bilik `[{nama, aktif}]` dan pilihan Tingkatan, Kelas, Subjek, Tujuan.

**Sebelum admin menyimpan apa-apa** (`auto: true`), senarai dijana daripada rekod sebenar supaya ejaan sama dengan
AppSheet: bilik = semua bilik dalam DataBooking (paling kerap dahulu) + bilik lalai; subjek = nilai dalam rekod (≥ 2
kali, mengikut abjad; senarai lalai disertakan jika rekod ada kurang daripada 5 subjek); tingkatan / kelas / tujuan =
senarai lalai + nilai lain dalam rekod (gabungan kelas dipecahkan). Nilai dalam rekod dicache 6 jam (`eb_nilai_v2`; dikosongkan apabila tetapan
disimpan). Selepas disimpan, `bilikLain` menyenaraikan bilik yang ada dalam rekod tetapi tiada dalam senarai admin.

Jadual waktu mengikut tarikh (2026: ke-1 hingga ke-16; mulai 4 Januari 2027: ke-0 hingga ke-16, Isnin berbeza) berada dalam `public/waktu.js`, dikongsi dengan e-Relief.

## Kelajuan bacaan
Tiada fungsi yang membaca keseluruhan tab untuk senarai: lajur Nama, Bilik dan Tarikh dibaca dahulu untuk mencari baris
dalam tempoh yang diminta, kemudian baris itu sahaja dibaca penuh (nilai + teks paparan). `muatAwal` membawa senarai
tempoh lalai, jadi app hanya memanggil pelayan sekali semasa dibuka. Setiap jawapan membawa `ms`.

Senarai guru, tetapan dan zon masa dibaca sekali sahaja bagi setiap panggilan (`GURU_`, `TETAPAN_`, `ZON_`). Zon masa dan lokaliti
Sheet dicache 6 jam (`eb_zon_v1`), tetapi sentiasa dibaca daripada Sheet sebelum tarikh ditulis (`keSel_`).

## Fungsi API
`muatAwal`, `senarai(dari, hingga)`, `rekodSaya(dari, hingga)`, `analisis(tahun)` (tahun itu + tahun sebelumnya, baris
padat tanpa nota), `tempah(d)`, `kemaskini(id, d)`, `padam(id)`, `simpanTetapan(t | null)`.

## Projek semasa
- Editor: https://script.google.com/d/1K1lxyrCWVCE2hBbE1K-q3SV_aizGl3gd79soFUsbgwBWTTl3hywwfPns/edit (`.clasp.json`)
- Web app: deployment `AKfycbxtGc8r1t9Jxu7dFbk8ysnfKQ6mkNmig97eYELrmf_YQ6rBwVYlOnsu8UrzhKeTAkN1ZQ` (sudah dalam `public/ebooking/config.js`)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **EDIT** Google Sheet `167l6bqv…` (bukan sekadar lihat).
1. `clasp create --type standalone --title "MyKUSESS e-Booking API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "e-Booking API v1.0.3"`.
2. Dalam editor, jalankan fungsi **`ebookingUji`** → benarkan akses. Selagi langkah ini belum dibuat, URL `/exec`
   memulangkan HTTP 403 dan app memaparkan "Pelayan e-Booking belum dibenarkan". Log memaparkan lajur yang dikesan,
   sama ada akaun boleh menulis, contoh baris yang dibaca, bilik dan pilihan dalam rekod, bilangan guru dan jenis kunci
   lajur Nama. Fungsi ini tidak menulis apa-apa ke Sheet.
3. Salin URL `/exec` ke `public/ebooking/config.js` (`EBOOKING_CFG.apiUrl`) → `firebase deploy --only hosting`.
4. MyKUSESS → **Admin → Jubin → Tambah jubin e-Booking**.

Kemas kini skrip: `clasp push -f` → `clasp deploy -i <deploymentId> -d "…"`
