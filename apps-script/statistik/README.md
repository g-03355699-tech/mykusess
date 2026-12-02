# API Statistik MyKUSESS (Apps Script)

Portal MyKUSESS (https://mykusess.web.app) → **Admin → Statistik** memaparkan dua perkara:

1. **Penggunaan modul**: bilangan kali setiap modul dibuka dan bilangan pengguna berlainan setiap hari, mengikut peranan. Angka ini
   dikira oleh API setiap modul sendiri (fungsi `statistik` dalam `Kelasku.gs`, `Jadualku.gs`, `Erelief.gs`, `Ebooking.gs`,
   `Warga.gs`, `Takwimku.gs`, `Delima.gs`, `Pbdku.gs`, `Sidia.gs`). **Skrip dalam folder ini tidak terlibat.**
2. **Firestore (anggaran)**: bilangan bacaan, tulisan dan pemadaman Firestore projek Firebase `mykusess` setiap hari berbanding had
   percuma harian, dan bilangan kali portal dibuka. Portal sendiri mengira operasi Firestore yang dibuatnya dan melaporkannya kepada
   `Statistik.gs`, yang menjumlahkannya.

| Perkara | Nilai |
|---|---|
| Fail | `apps-script/statistik/Statistik.gs`, `apps-script/statistik/appsscript.json` |
| Script ID | `1IcId0-56ItO9OYio9Y_6WREv8h0WgZx_VKS5A7gbnEZTTXmRGQr7FrI1` |
| Editor | https://script.google.com/d/1IcId0-56ItO9OYio9Y_6WREv8h0WgZx_VKS5A7gbnEZTTXmRGQr7FrI1/edit (dibuka dengan akaun pemilik skrip, `g-03355699@moe-dl.edu.my`) |
| ID deployment | `AKfycbz9RM6HXSjdZ0eHOLtm--K78DtZ1Tax0zVdF1NPraDnK6C7PWemQuN0tlJY0VVksyqnNg` |
| URL `/exec` | `public/config.js` → `STATISTIK_CFG.apiUrl` |
| Skop | `script.external_request` (pengesahan token admin), `userinfo.email` |

Skrip ini **tidak** membuka Firestore, Google Sheet atau Drive. Ia hanya menyimpan bilangan dalam Script Properties sendiri.
Tiada persediaan diperlukan selain deploy.

## Mengapa anggaran, bukan angka rasmi
Angka rasmi disimpan oleh Google dalam Cloud Monitoring. v1 skrip ini memanggil Cloud Monitoring API dan tidak pernah berfungsi:
Google menjawab `403 This API method requires billing to be enabled` kerana projek `mykusess` berada pada pelan percuma (Spark) tanpa
akaun pengebilan (log `statistikUji` pengguna, 3 Dis 2026). Pilihan yang ada ialah menaikkan projek ke pelan Blaze (memerlukan kad
kredit) atau mengira sendiri. Pengguna memilih mengira sendiri.

Angka rasmi sentiasa ada, secara manual, di Firebase Console → Usage and billing (`STATISTIK_CFG.konsol`), atau Firestore → tab Usage.

## Cara kiraan
- Portal ialah satu-satunya pelanggan biasa Firestore projek ini (koleksi `apps`, `info`, `settings`). Dalam `public/index.html`,
  `db = fsKiraDb(firebase.firestore())` membalut setiap operasi:
  | Operasi | Dikira sebagai |
  |---|---|
  | `doc.get()` | 1 bacaan (walaupun dokumen tidak wujud) |
  | `collection / query.get()` | bilangan dokumen yang dipulangkan, sekurang-kurangnya 1 |
  | `set`, `update`, `add` | 1 tulisan |
  | `delete` | 1 pemadaman |
  | `batch().commit()` | jumlah `set` + `update` (tulisan) dan `delete` (pemadaman) dalam batch itu |
  Jawapan daripada cache SDK (`metadata.fromCache`) tidak dikira. Ini mengikut cara Firestore mengebil.
- Bilangan dikumpul dan dihantar sebagai satu laporan 3 saat selepas operasi terakhir, atau serta-merta apabila halaman ditutup atau
  disembunyikan: `POST {fn: 'catat', args: [{b, t, p, m}]}`, tanpa token. `m` = 1 hanya bagi laporan pertama satu bukaan portal.
- Satu bukaan portal oleh pelawat = 1 (`settings/umum`) + bilangan jubin (`apps`) + bilangan makluman (`info`, hingga 50, sekurang-
  kurangnya 1). Tab Kongsi, Ganti Kad, Enrolmen dan Hubungi masing-masing menambah 1 apabila dibuka kali pertama.

**Apa yang tidak dikira** (angka sebenar mungkin lebih tinggi sedikit):
- bukaan yang gagal melapor: sambungan terputus, pelayar menyekat permintaan, atau pelayan sibuk (kunci tidak diperoleh dalam 5 saat);
- bacaan yang dibuat dalam Firebase Console;
- semakan sandaran API modul (`sahToken_` membaca `settings/umum` melalui REST hanya apabila `accounts:lookup` gagal) dan
  `kadSahkanAdmin_` Ganti Kad (`settings/kad`, tindakan admin sahaja).

Titik akhir `catat` terbuka, jadi sesiapa yang mengetahui URL-nya boleh menaikkan angka. Setiap laporan dihadkan (`ST_MAKS`: 400
bacaan, 100 tulisan, 100 pemadaman). Ia tidak boleh membaca atau mengubah apa-apa selain bilangan itu.

## API
`doPost {fn, args, idToken}` → `{ok, data}` / `{ok:false, error}`. `doGet` memulangkan `{ok, app, versi}`.

| Fungsi | Siapa | Pulangan |
|---|---|---|
| `catat({b, t, p, m})` | Sesiapa, tanpa log masuk (`ST_AWAM`) | `null`. Nilai yang bukan integer positif menjadi 0; medan lain diabaikan |
| `firestore()` | Admin MyKUSESS (`ST_ADMIN_EMEL`) dengan token ID Firebase | `{sedia: true, anggaran: true, versi, projek, kini, sejak, had, kuota, hari}` |

- `hari`: 31 hari terakhir mengikut **waktu Malaysia**, terbaharu dahulu: `{t, baca, tulis, padam, buka (bukaan portal), laporan}`.
  Hari tanpa laporan = sifar. `sejak` = hari pertama yang dikira (`''` jika belum ada laporan).
- `kuota`: jumlah sejak had harian ditetapkan semula, iaitu **tengah malam waktu Pasifik (AS)**, kira-kira 3 atau 4 petang waktu
  Malaysia: `{mula, setSemula, baca, tulis, padam}`. Inilah angka yang dibandingkan dengan had; ia tidak sama dengan jumlah "hari ini"
  waktu Malaysia.
- `had`: `ST_HAD` = 50 000 bacaan, 20 000 tulisan, 20 000 pemadaman sehari (pelan percuma Spark). Ubah `ST_HAD` jika pelan bertukar.

## Simpanan (Script Properties)
| Kunci | Kandungan |
|---|---|
| `FS_<yyyy-MM-dd>` (waktu Malaysia) | `{b: bacaan, t: tulisan, p: pemadaman, m: bukaan portal, n: bilangan laporan}`; dipadam selepas 40 hari |
| `FK_<yyyy-MM-dd>` (waktu Pasifik) | `{b, t, p}` bagi tempoh had harian Google; dipadam selepas 3 hari |
| `FS_MULA` | hari pertama yang dikira |

Tiada emel, nama, alamat IP atau kandungan dokumen disimpan. Kiraan bermula pada hari v2.0.0 di-deploy; tiada sejarah sebelum itu.

## Kiraan penggunaan dalam setiap modul
Blok `Statistik penggunaan` di hujung setiap `.gs` modul (sama dalam semua modul; **modul baharu mesti menyalinnya**):

- `doPost` memanggil `stPanggilan_(fn, hasil)` selepas panggilan berjaya. Hanya `muatAwal` (SiDIA: `getBootstrap`) dikira, iaitu
  **satu bukaan app**. Panggilan lain tidak dikira.
- `stCatat_(peranan, emel)` menyimpan Script Property `ST_<yyyy-MM-dd>` (waktu Malaysia) = `{b: {PERANAN: bukaan}, u: {PERANAN:
  pengguna}, s: {PERANAN: 'cincangan …'}}`. `s` ialah cincangan 5 aksara bagi tarikh + emel, hanya supaya orang yang sama tidak dikira
  dua kali pada hari itu; ia dibuang apabila hari bertukar. **Tiada emel, nama atau rekod disimpan.**
- Pelawat tanpa log masuk (Takwimku, ID DELIMa) dikira sebagai bukaan sahaja, bukan pengguna.
- Kiraan disimpan 40 hari (`ST_SIMPAN_HARI`). Kegagalan mengira tidak pernah menggagalkan panggilan asal (cuba-tangkap; kunci
  `tryLock(800)`: jika sibuk, bukaan itu tidak dikira).
- `statistik()` (admin tetap modul itu sahaja) → `{modul, versi, hariIni, hari: [{t, buka, pengguna}]}`.
- "Pengguna" dikira bagi setiap modul dan setiap peranan secara berasingan: seorang guru yang membuka tiga modul dikira sekali dalam
  setiap modul itu. Kiraan bermula 3 Dis 2026; tiada sejarah sebelum itu.

## Ujian
```
cd tests && node statistik/uji-api.js     # Google tiruan: tests/statistik/mock-gas.js
node portal/uji-ui.js                     # blok "Anggaran Firestore: laporan portal (catat)" dan "Admin → Statistik"
```
Ujian pelayar portal memintas `https://script.google.com/macros/s/**`, jadi laporan ujian tidak sampai ke API sebenar.
`statistikUji` (Run dalam editor) melog jumlah tujuh hari terakhir.

## Deploy
```
cd apps-script/statistik
clasp push -f
clasp deploy -i AKfycbz9RM6HXSjdZ0eHOLtm--K78DtZ1Tax0zVdF1NPraDnK6C7PWemQuN0tlJY0VVksyqnNg -d "Statistik API vX.Y.Z"
```
