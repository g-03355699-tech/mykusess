# API Warga (Apps Script)

Warga ialah direktori guru dan murid dalam MyKUSESS, **untuk guru sahaja**: antara muka di `public/warga/`
(https://mykusess.web.app/warga/), log masuk melalui **Firebase Authentication (Google)**, dan `Warga.gs` sebagai API
JSON nipis ke Google Sheet dan folder gambar Drive.

| Data | Lokasi | Pemalar |
|---|---|---|
| Guru | Google Sheet `167l6bqv…`, tab **UsersGuru** | `WG_SPREADSHEET_ID`, `WG_TAB.guru` |
| Murid | Sheet yang sama, tab **Users** | `WG_TAB.murid` |
| Butiran APDM | Sheet yang sama, tab **APDM** (dibaca sahaja) | `WG_TAB.apdm` |
| Gambar | Folder Drive `11s7VZdT…` dan subfoldernya (2 aras) | `WG_FOLDER_GAMBAR` |
| Rekod yang dipadam | Sheet yang sama, tab **Warga Dipadam** (dicipta apabila rekod pertama dipadam) | `WG_TAB_DIPADAM` |
| Tetapan | Script Properties `WG_TETAPAN` | — |

## Sulit: siapa menerima apa
| Akaun | Hasil |
|---|---|
| Tanpa log masuk | Antara muka memaparkan amaran sahaja; API tidak dipanggil |
| Mana-mana emel pada baris guru dalam tab **UsersGuru** (ID DELIMa, emel @kusess.edu.my) | Guru: senarai guru, senarai murid, butiran, APDM dan gambar, **tanpa lajur yang disorok** |
| Emel dalam `WG_ADMIN_EMEL` (admin MyKUSESS) | Semua lajur (yang disorok bertanda "disorok") + tambah, ubah, padam rekod guru dan murid + tab **Admin** |
| Lain-lain (murid, ibu bapa, guru sekolah lain, Gmail) | `muatAwal` memulangkan `peranan: TIADA` tanpa data; semua fungsi lain `TIADA_AKSES:` |

- Lajur yang disorok **tidak dihantar langsung** kepada guru (bukan sekadar disembunyikan dalam antara muka). Lalai
  (`WG_SOROK`): tajuk yang mengandungi `pass`, `kata laluan`, `pin`, `token`, `otp`, `idmykusess`, `id kad`.
- Antara muka tidak menyimpan apa-apa dalam peranti (tiada localStorage); log keluar atau tukar akaun mengosongkan skrin.
- Senarai guru dicache 10 minit (`wg_guru_v1`).

## Struktur lajur tidak ditetapkan
Lajur setiap tab dibaca daripada **baris tajuk**: baris pertama dalam 10 baris teratas yang mengandungi sel bermula
"Nama". Semua lajur dipaparkan mengikut susunan dalam Sheet; tiada lajur ditambah dan tiada tab data dicipta.

Peranan lajur dikesan daripada tajuk (`WG_POLA`) dan boleh ditukar dalam tab Admin:

| Peranan | Kegunaan | Contoh tajuk yang dikesan |
|---|---|---|
| `nama` | Nama dalam senarai; sebahagian daripada ID rekod | `Nama`, `Nama Murid` |
| `tingkatan`, `kelas` (murid) | Pohon tingkatan → kelas | `Tahap/Tgkt`, `Tingkatan`; `Kelas`, `Nama Kelas` |
| `sub` (guru) | Teks kecil di bawah nama | `Jawatan`, `Gred`, `Opsyen` |
| `gambar` | Nama fail atau pautan Drive gambar | `Gambar`, `Foto`, `Photo` |
| `emel`, `kp` | Padanan gambar; `kp` juga padanan APDM | `Emel`, `ID DELIMa`; `No KP`, `No. Pengenalan` |
| `kunci` (murid dan APDM) | Padanan Users ↔ APDM | No. KP jika kedua-dua tab ada lajurnya, selainnya nama |

ID rekod ialah `<nombor baris>|<nama>`: jika baris sudah beralih (Sheet disusun semula), rekod dicari semula mengikut
nama; jika nama itu tiada atau berulang, permintaan ditolak dan pengguna diminta memuat semula.

## Murid dan APDM
- `murid()` hanya membaca lajur nama, tingkatan dan kelas (padat: `baris: [nama, iTingkatan, iKelas, noBaris]`), jadi
  senarai panjang tetap pantas. Baris tanpa nama dilangkau.
- `butiran('murid', id)` membaca satu baris penuh; `apdm(id)` mencari baris APDM yang kuncinya sepadan (No. KP: digit
  sahaja; nama: huruf dan angka sahaja, tanpa mengira huruf besar). Jika lebih daripada satu baris sepadan, yang terakhir
  dipaparkan dan bilangannya dinyatakan. Medan kosong tidak dipaparkan.

## Gambar
1. Senarai fail gambar semua folder (`petaFail_`) dibaca melalui Drive REST (sandaran: `DriveApp`), termasuk subfolder
   2 aras, dan dicache 6 jam (`wg_fail_v1`). Kunci = nama fail tanpa sambungan, huruf kecil.
2. Bagi setiap rekod, fail dicari mengikut turutan: nilai lajur gambar (pautan Drive `…/d/<id>` atau `?id=`; atau nama
   fail, cth `Users_Images/abc.Gambar.123456.jpg` daripada AppSheet), kemudian emel / ID DELIMa (dengan dan tanpa
   `@domain`), No. KP, dan nama.
3. Lakaran dijana pada lebar 160 px (senarai) atau 480 px (butiran) melalui `drive.google.com/thumbnail` dengan token
   skrip (sandaran: `DriveApp` `getThumbnail` / fail asal jika kecil), dihantar sebagai data URL dan dicache 6 jam.
   Paling banyak 24 gambar bagi satu panggilan; antara muka meminta gambar hanya apabila baris kelihatan.

Guru tidak memerlukan akses kepada folder Drive: gambar dibaca oleh akaun yang deploy.

## Tambah, ubah, padam (admin sahaja)
- `simpan(jenis, id, {tajuk: nilai})`: hanya sel yang dihantar ditulis; lajur lain pada baris itu tidak disentuh.
- `tambah(jenis, {tajuk: nilai})`: baris baharu di hujung tab; nama wajib.
- `padam(jenis, id)`: baris disalin ke tab `Warga Dipadam` (masa, emel admin, tab asal, nama, baris sebagai JSON)
  sebelum dibuang. Untuk memulihkan, salin nilainya kembali ke tab asal.
- Nilai yang bermula dengan `= + - @`, bermula dengan sifar, atau nombor 11 digit ke atas (No. KP, telefon) ditulis
  sebagai teks supaya Sheet tidak mentafsirnya sebagai formula atau membuang sifar di hadapan.
- Tab **APDM dibaca sahaja**. Tulisan dilindungi `LockService`.
- **UsersGuru juga senarai log masuk** e-Relief, e-Booking dan SiDIA: memadam guru atau mengubah emelnya mengubah akses
  guru itu ke modul tersebut.

## Tetapan (tab Admin)
`simpanTetapan({folder: [pautan / id…], guru|murid|apdm: {sorok: [tajuk…], peranan: {…}}})`; `null` memulihkan lalai.
Selagi admin belum menyimpan (`auto: true`), lajur sulit disorok dan peranan dikesan secara automatik.

## Fungsi API
`muatAwal` (membawa senarai guru), `guru`, `murid`, `butiran(jenis, id)`, `apdm(id)`, `gambar(jenis, [id…], 'kecil' | 'besar')`,
`simpan`, `tambah`, `padam`, `simpanTetapan`.

## Projek semasa
- Editor: https://script.google.com/d/1mlmV15PdQPaK6SKie0eMUf27giLGa5nB3z4rcMy4X3YwClhGOmg3LIY-/edit (`.clasp.json`)
- Web app: deployment `AKfycbx1AMQyMuRFTIMoSzZCICAfMDTYui1ndQ70Isq1WdDtakC4Zyr_OM9XpeBqhUda6fmzcA` (sudah dalam `public/warga/config.js`)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **EDIT** Google Sheet `167l6bqv…` dan **LIHAT** folder gambar.
1. `clasp create --type standalone --title "MyKUSESS Warga API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "Warga API v1.0.0"`.
2. Dalam editor, jalankan fungsi **`wargaUji`** → benarkan akses. Selagi langkah ini belum dibuat, URL `/exec`
   memulangkan HTTP 403 dan app memaparkan "Pelayan Warga belum dibenarkan". Log memaparkan lajur setiap tab, peranan
   yang dikesan, lajur yang disorok, bilangan guru, bilangan fail gambar dan cara ia dibaca, berapa rekod dipadankan
   dengan gambar, sama ada lakaran contoh berjaya dijana, dan berapa murid mempunyai rekod APDM. Fungsi ini tidak menulis
   apa-apa ke Sheet.
3. Salin URL `/exec` ke `public/warga/config.js` (`WARGA_CFG.apiUrl`) → `firebase deploy --only hosting`.
4. MyKUSESS → **Admin → Jubin → Tambah jubin Warga**.
5. Warga → tab **Admin**: semak lajur yang disorok, peranan lajur dan folder gambar, kemudian **Simpan tetapan**.

Kemas kini skrip: `clasp push -f` → `clasp deploy -i <deploymentId> -d "…"`
