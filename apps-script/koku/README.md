# API Koku (Apps Script)

`Koku.gs` ialah API JSON untuk https://mykusess.web.app/koku/ (antara muka: `public/koku/index.html`): pengurusan kokurikulum SM Sains Kuala
Selangor. Ahli, carta organisasi, perancangan, perjumpaan (kehadiran + OPR) setiap unit; pertandingan (peserta, pencapaian, OPR); markah rumah
sukan; PAJSK.

- Skrip: `1AVIx7uldR_YElcfFrnkya9aAVv9IdUaQm4yoX07jHOGT3TOgmft4vfEe` (tajuk "MyKUSESS Koku API", akaun `g-03355699@moe-dl.edu.my`)
- Deployment: `AKfycbyXUHQYgY380WtEZ3ez_GPnomtIjItAJoDTwCg02y9NAIC1J7C7G_ZN1-ZlUr6rqon4` (sentiasa `clasp deploy -i` supaya URL kekal)

## Data (permintaan pengguna: Google Sheet dan Google Drive sahaja)
| Data | Lokasi |
|---|---|
| Guru | Sheet KusessApp, tab `UsersGuru` (dibaca sahaja) |
| Murid | Sheet KusessApp, tab `APDM` (dibaca sahaja); dicache 10 minit |
| Rumah sukan, emel murid | Sheet KusessApp, tab `Users` (dibaca sahaja); dipadankan dengan APDM melalui nama, dan kelas jika nama berulang |
| Semua rekod dan tetapan | Satu Google Sheet yang **dicipta oleh skrip** (`KO_SS`): tab `Tetapan`, `Unit`, `Profil` (visi, misi, logo, perlembagaan), `Dokumen` (Pengurusan Kokurikulum), dan bagi setiap tahun `Bonus`, `Penilaian`, `Laporan`, `Penasihat`, `Ahli`, `Perancangan`, `Perjumpaan`, `Pertandingan`, `Peserta`, `Sukan Untuk Semua` |
| Gambar dan PDF OPR | Satu folder Drive yang **dicipta oleh skrip** (`KO_FOLDER`): `<tahun>/<komponen>/<unit>/Perjumpaan`, `Pertandingan` atau `Laporan`; logo dan perlembagaan dalam `Profil unit/<komponen>/<unit>`; dokumen dalam `Pengurusan Kokurikulum/<tahun atau Rujukan>/<kategori>` |

- Semua lajur ialah teks; lajur baharu hanya di hujung (`KO_TAB`). Baris tidak dibuang: lajur `Dipadam` diisi cap masa.
- **No. KP tidak disimpan**, dan dihantar untuk slip kokurikulum sahaja (penuh: pengurus, pengesah, guru akses PAJSK, murid sendiri; guru lain empat digit akhir): murid = `idMurid_` (cincangan), kekal sama walaupun kelas bertukar tahun.
- **Kelas mengikut tahun**: kelas murid bagi tahun kokurikulum dibaca daripada lajur Kelas tab `Ahli <tahun>`; APDM hanya bagi murid yang belum menjadi ahli.
  Butang *Kemas kini kelas ahli daripada APDM* dalam Tetapan (`segerakKelas`, pengurus) mengemas kininya; ditolak jika APDM sudah dinaikkan ke tahun berikutnya.
- Markah tidak disimpan pada rekod; ia dikira daripada jadual markah semasa. Menukar jadual mengubah semua kiraan.

## Akses
| Siapa | Boleh |
|---|---|
| Admin (`KO_ADMIN_EMEL`) | Semua; tahun, pengurus, pengesah, dan siapa boleh mengubah markah |
| Pengurus kokurikulum | Semua unit dan rekod, guru penasihat, penyelaras, maklumat umum |
| Guru penasihat (setiap tahun) | Unit sendiri: ahli, perancangan, perjumpaan, pertandingan |
| Penyelaras komponen | Tanda OPR sudah disemak, pulangkan |
| Pengesah (PK Kokurikulum) | Sahkan (dengan atau tanpa semakan penyelaras), pulangkan |
| Admin, pengurus, pengesah, penyelaras | Pengurusan Kokurikulum: memuat naik dan melihat dokumen terhad (`simpanDokumen`, `padamDokumen`; penyelaras mengubah miliknya sendiri sahaja). Guru lain membaca dokumen yang tidak terhad |
| Admin, pengurus, penyelaras sukan | Sukan Untuk Semua: menambah dan memadam program (`simpanSus`, `padamSus`) |
| Guru bertugas program | Sukan Untuk Semua: menanda penyertaan setiap kelas, laporan dan gambar program itu (`simpanSusKelas`, `simpanSus`) |
| Guru yang diberi akses | Jadual markah rumah dan / atau PAJSK sahaja |
| Guru lain | Melihat semua unit, rekod, rumah, PAJSK, pemantauan (`pantau`: bilangan sahaja) dan murid belum berunit (`belumUnit`: nama, kelas dan unit; tanpa No. KP); menambah diri sendiri atau guru lain sebagai guru penasihat mana-mana unit (`tambahPenasihat`; membuang: pengurus sahaja) |
| Murid | `muatAwal` dan `slipSaya` sahaja: rekod, PAJSK dan slip sendiri |

## Kiraan
- **Rumah**: setiap penyertaan memberi markah penglibatan (mengikut peringkat) + markah tempat kepada rumah murid itu (bukan sekali bagi satu pasukan). Hanya pertandingan yang ditanda *Kira rumah*.
- **PAJSK** (garis panduan KPM terkini): setiap komponen 110 = kehadiran 40 (12 kali) + jawatan 10 + pelibatan 20 + komitmen 10 + khidmat sumbangan 10 + pencapaian 20. Pelibatan dan pencapaian mengambil markah
  tertinggi. Komitmen dan khidmat dinilai oleh guru penasihat (tab Sheet `Penilaian <tahun>`). Jumlah = purata dua peratus terbaik + ekstra kurikulum, maksimum 100. Draf dan rekod yang dipulangkan belum dikira.
- **Pangkat badan beruniform** (`KO_PANGKAT`, garis panduan KPM): markah jawatan = yang lebih tinggi antara jawatan dan pangkat, bagi PAJSK dan slip.
- **Slip sekolah** (skala berasingan, 100): kehadiran 50 (nisbah hadir) + jawatan 10 + penglibatan 20 + pencapaian 20.
- Jadual rasmi sekolah (30 Dis 2026) terbina dalam skrip (`KO_MARKAH_ARAS`) dan dipakai selagi belum disimpan dalam Tetapan. Pingat: emas = johan, perak = naib johan, gangsa = ketiga selagi tiada markah pingat diisi. Tempat keempat dan kelima (rumah) dan saguhati belum ditentukan sekolah.

## Penyediaan (sekali)
1. Buka https://script.google.com/d/1AVIx7uldR_YElcfFrnkya9aAVv9IdUaQm4yoX07jHOGT3TOgmft4vfEe/edit, pilih `kokuUji`, tekan **Run** dan benarkan **semua** akses.
2. Semak log: bilangan guru, murid, kelas, bilangan murid setiap rumah, pautan Sheet dan folder yang dicipta.
3. Portal → Admin → Jubin → **Tambah jubin Koku**.
4. Koku → Tetapan: akses guru, maklumat umum, jadual markah. Guru penasihat ditetapkan pada setiap unit (butang pensel).

## Deploy
```
cd apps-script/koku && clasp push -f && clasp deploy -i AKfycbyXUHQYgY380WtEZ3ez_GPnomtIjItAJoDTwCg02y9NAIC1J7C7G_ZN1-ZlUr6rqon4 -d "Koku API vX.Y.Z"
```
Ujian: `node tests/koku/uji-api.js` (43) dan `node tests/koku/uji-ui.js` (30).
