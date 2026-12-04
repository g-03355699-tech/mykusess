# API Punchku (Apps Script)

`Punchku.gs` ialah API JSON untuk https://mykusess.web.app/punchku/ (antara muka: `public/punchku/index.html`).

Punchku merekod **kehadiran guru dan staf ke sekolah** (masuk dan keluar) dengan **pagar geografi**: telefon menghantar lokasi GPS apabila
butang ditekan, dan pelayan ini mengira jarak dari titik sekolah serta menolak rekod di luar jejari yang ditetapkan admin. Masa rekod ialah
jam pelayan (waktu Malaysia).

**Batasan yang diketahui**: lokasi yang dihantar pelayar boleh dipalsukan (aplikasi "fake GPS"), dan laman web tidak dapat mengesannya.
Punchku ialah rekod dalaman, bukan bukti kalis penipuan. Tiada rekod automatik: pengguna mesti membuka jubin dan menekan butang.

## Akses
- Token ID Firebase MyKUSESS wajib bagi setiap panggilan (`sahToken_`, salinan Kelasku / PdPcku). Tiada fungsi tanpa token.
- **Ahli** = semua orang dalam tab `UsersGuru` (Sheet KusessApp), kecuali yang bertanda TPS. Guru dan staf berada dalam tab yang sama;
  admin menetapkan siapa **staf** (selainnya **guru**) dan siapa **pentadbir** dalam tab Admin (disimpan sebagai nama).
- Setiap orang merekod dan melihat **rekod sendiri** sahaja (`rekod`, `rekodSaya`, `pdfSaya`).
- **Pentadbir dan admin**: laporan semua orang (`laporanHarian`, `laporanBulanan`, `pdfHarian`, `pdfBulanan`) dan rekod bulanan orang lain
  (`rekodSaya(bulan, nama)`).
- **Admin** (`PK_ADMIN_EMEL`, dikenali melalui mana-mana emel pada baris `UsersGuru` yang sama): `simpanTetapan`, `rekodManual`, `statistik`.

## Data
| Data | Lokasi |
|---|---|
| Senarai guru dan staf | Sheet KusessApp `167l6bqv…`, tab **UsersGuru** (dicache 10 minit) |
| Rekod | Satu Google Sheet yang **dicipta oleh skrip** dalam Drive akaun deploy; id dalam Script Property `PK_SS` |
| Tetapan (titik sekolah, jejari, waktu, staf, pentadbir, tarikh mula, had amaran) | Script Property `PK_TETAPAN` |
| Hari cuti | API Takwimku (`senarai`, bacaan terbuka), dicache sejam mengikut bulan |
| Sebab tidak hadir | API e-Relief (`senarai`), dipanggil dengan token pemanggil sendiri, sentiasa bagi satu bulan penuh (`reliefBulan_`) dan dicache 5 minit: laporan harian, laporan bulanan dan Rekod saya berkongsi cache itu |
| Statistik penggunaan | Script Properties `ST_<tarikh>` (blok yang sama dengan modul lain; peranan `GURU` / `STAF`) |

### Sheet rekod
- Tab **`Rekod <yyyy-MM>`** (satu bagi setiap bulan). **Satu baris = seorang pada satu tarikh.** Lajur `PK_HDR`: ID, Tarikh, Nama, Emel,
  Kumpulan (`guru` / `staf`), Masuk, Jarak Masuk (m), Ketepatan Masuk (m), Keluar, Jarak Keluar (m), Ketepatan Keluar (m), Had Masuk,
  Had Balik, Lewat (minit), Awal (minit), Manual Oleh, Catatan, Dikemas Kini, **Time Slip**, **Time Slip (minit)** (dua yang terakhir sejak
  v1.3.0; tab yang dicipta sebelum itu mendapat lajur ini apabila rekod seterusnya ditulis).
- **Time Slip** = JSON `[{"k": "10:30:00", "jk": 40, "m": "11:45:00", "jm": 35, "s": "Mesyuarat PPD"}]`: `k` masa keluar sebentar, `m` masa masuk
  semula (`""` = belum / tiada), `jk` / `jm` jarak dari titik sekolah (m), `s` sebab. **Time Slip (minit)** = jumlah minit time slip yang
  sudah ditutup; ia untuk bacaan sahaja (kiraan dalam laporan dibuat daripada JSON).
- **Koordinat tidak disimpan**: hanya jarak dari titik sekolah dan ketepatan GPS, supaya rekod yang meragukan boleh disemak tanpa menjejak
  pergerakan sesiapa.
- `Had Masuk` / `Had Balik` = waktu bekerja orang itu **semasa rekod dibuat**; menukar tetapan kemudian tidak mengubah kiraan lewat rekod lama.
- Semua lajur berformat teks. **Jangan ubah susunan lajur**; lajur baharu hanya ditambah di hujung. Sheet `PK_SS` yang tidak dapat dibuka
  **tidak** diganti dengan Sheet baharu (ralat dipaparkan).

## Peraturan
- **Pagar geografi** (`rekod`): `lat`, `lng` dan `ketepatan` mesti nombor; ketepatan GPS mesti ≤ had (`LOKASI_KABUR`); jarak haversine dari titik
  sekolah mesti ≤ jejari (`LUAR_KAWASAN`). Tiada rekod boleh dibuat sebelum admin menetapkan titik sekolah.
- **Masuk** sekali sehari. **Keluar** boleh diulang (masa terakhir dipakai) dan boleh direkod tanpa masuk (orang yang terlupa); masuk selepas
  ada keluar ditolak (admin menambahnya dengan rekod manual).
- **Time slip** (`rekod` jenis `slipKeluar` / `slipMasuk`): keluar sebentar memerlukan rekod masuk hari itu, sebab (3–120 aksara), tiada rekod
  keluar dan tiada time slip yang masih terbuka; paling banyak 6 sehari. Masuk semula menutup time slip yang terbuka. Kedua-duanya melalui
  pagar geografi. Time slip **tidak** mengubah lewat, awal, hadir atau peratus. Rekod keluar (balik) dengan time slip terbuka diterima;
  time slip itu kekal tanpa masa masuk semula. Ia rekod sahaja: tiada permohonan atau kelulusan.
- **Lewat** = minit selepas `Had Masuk`; **awal** = minit sebelum `Had Balik`. Kedua-duanya 0 pada hari yang bukan hari bekerja.
- **Waktu bekerja** (`PK_TETAPAN.waktu`): setiap kumpulan ada `m` (masuk), `b` (balik) dan `bj` (**balik hari Jumaat**). Lalai guru
  07:30 / 14:30 / Jumaat 12:00; staf 08:00 / 17:00 / Jumaat 17:00. `waktuHari_(t, kump, tarikh)` memilih waktu bagi sesuatu tarikh; waktu
  masuk hari Jumaat sama seperti hari lain. Tetapan lama tanpa `bj` mendapat nilai lalai.
- **Hari bekerja** (`jenisHari_`): bukan sebelum tarikh mula, bukan cuti, dan termasuk dalam `hariKerja` (lalai Isnin hingga Jumaat).
  - Cuti umum (acara automatik `auto: 'cuti'` Takwimku, atau tajuk bermula "Cuti umum") = cuti bagi guru **dan** staf.
  - Acara lain dalam kalendar Umum Takwimku yang tajuknya bermula "Cuti" (cuti persekolahan KPM, cuti peristiwa) = cuti bagi **guru** sahaja.
  - Had: cuti umum automatik yang **disunting** oleh pentadbir Takwimku kehilangan tanda `auto`; ia hanya dikenali jika tajuknya bermula "Cuti".
- **Tarikh mula** (`mula`): diisi sendiri apabila kawasan pertama kali disimpan; admin boleh mengubahnya. Hari sebelum itu tidak dikira.
- **Tiada rekod masuk** (`tiadaMasuk`): hari yang hanya ada rekod keluar. Ia dikira hadir, tetapi dilaporkan berasingan (status harian
  `tiadaMasuk`, kiraan bulanan) kerana lewat tidak dapat ditentukan tanpa masa masuk. Admin menambah masa masuk melalui `rekodManual`.
- **Amaran admin** (`PK_TETAPAN.amaranTiadaMasuk`, lalai 3; 0 = dimatikan): ahli yang tiada rekod masuk sebanyak itu atau lebih dalam satu
  bulan disenaraikan dalam `amaran` (`{had, bulan, orang: [{nama, kump, bil}]}`): bagi bulan semasa dalam `muatAwal` admin
  (`admin.amaran`), dan bagi bulan laporan dalam `laporanBulanan`. Hanya hari bekerja dikira.
- **Kiraan** (`kira_`, dikongsi oleh Rekod saya, laporan dan PDF): hadir = hari bekerja yang ada rekod masuk atau keluar; tidak hadir = hari
  bekerja yang sudah lepas tanpa rekod dan tanpa makluman e-Relief; hari yang dimaklumkan dalam e-Relief tidak dikira dalam peratus; hari ini
  tanpa rekod belum dikira.
- **Takwimku atau e-Relief tidak menjawab**: Punchku tetap berfungsi; `ralatTakwim` / `ralatRelief` dipulangkan dan antara muka memaklumkannya.

## Fungsi API (`PK_API`)
| Fungsi | Kegunaan |
|---|---|
| `muatAwal()` | Pemanggil (nama, kumpulan, pentadbir, admin), kawasan, waktu bekerjanya hari ini (`waktu`) dan penuh (`waktuSemua`), jenis hari ini, rekod hari ini. Admin: tetapan penuh + senarai ahli |
| `rekod({jenis, lat, lng, ketepatan, sebab?})` | `jenis`: `masuk`, `keluar`, `slipKeluar` (keluar sebentar, `sebab` wajib) atau `slipMasuk` (masuk semula). Pagar geografi disahkan di sini |
| `rekodSaya(bulan, nama?)` | Rekod bulanan sendiri; `nama` = orang lain (pentadbir / admin) |
| `laporanHarian(tarikh)` | Status semua ahli pada satu tarikh (hadir, lewat, tiadaMasuk, e-Relief, belum), time slip, guru dan staf berasingan |
| `laporanBulanan(bulan)` | Hadir, lewat, minit, tiada masuk, tiada keluar, tidak hadir, e-Relief dan time slip setiap ahli |
| `pdfSaya`, `pdfHarian(tarikh, kump)`, `pdfBulanan(bulan, kump)` | PDF (HTML → PDF di pelayan, base64; tiada fail disimpan dalam Drive) |
| `simpanTetapan(d)` | Admin: `kawasan`, `waktu` (`{guru: {m, b, bj}, staf: {m, b, bj}}`; `bj` pilihan), `hariKerja`, `mula`, `amaran` (`{tiadaMasuk}`), `orang` (hanya bahagian yang dihantar diubah) |
| `rekodManual(d)` | Admin: tambah / betulkan masa masuk atau keluar bagi pihak seseorang, dengan sebab (ditanda dalam lajur Manual Oleh) |
| `statistik()` | Admin: statistik penggunaan untuk portal |

## Pasang / kemas kini
- Skrip: `1FbajUBeiVX7TXHIW8trqq1VdxWp8H54CWvWG_EsSwAEHj6hf_DIXGL4c`
- Deployment: `AKfycbxDvgmr0U9oz2SIiTInWyg7ZtR0Wm32edX2rkBk1fDE5sVZaWc-MJrXTm6bxRmZlye9Uw`
- Skop: `spreadsheets`, `script.external_request`.

```
cd apps-script/punchku
clasp push -f
clasp deploy -i AKfycbxDvgmr0U9oz2SIiTInWyg7ZtR0Wm32edX2rkBk1fDE5sVZaWc-MJrXTm6bxRmZlye9Uw -d "Punchku API vX.Y.Z"
```
Selepas `clasp push` pertama (atau apabila skop berubah), buka editor skrip dan jalankan **`punchkuUji`** sekali untuk memberi kebenaran.
Ia mencipta Google Sheet rekod (jika belum ada) dan melog bilangan ahli, titik sekolah, waktu, hasil ujian PDF dan jawapan Takwimku.
Selagi kebenaran belum diberi, `/exec` menjawab HTTP 403 dan antara muka memaparkan makluman. (Sudah dibuat pada 4 Dis 2026.)

**Selepas itu, admin mesti**: (1) Admin → Jubin → Tambah jubin Punchku dalam portal; (2) dalam Punchku → tab Admin, letakkan pin di
tengah kawasan sekolah pada peta (cari "KUSESS", atau guna lokasi sendiri semasa di sekolah), pilih jejari sehingga bulatan meliputi semua
bangunan, dan simpan; (3) tandakan staf dan pentadbir.

Peta dalam tab Admin (v1.1.0) ialah Leaflet 1.9.4 (`public/punchku/vendor/leaflet/`, lesen BSD-2) dengan jubin OpenStreetMap; ia hanya alat
untuk memilih koordinat. Pelayan menerima `lat` / `lng` seperti sebelum ini.

## Ujian
`node tests/punchku/uji-api.js` (API di atas Google, Takwimku dan e-Relief tiruan) dan `node tests/punchku/uji-ui.js` (pelayar; lokasi GPS
ditetapkan oleh ujian; `--fon` untuk tangkapan skrin dengan fon sebenar). Tarikh dalam ujian pelayar mesti sudah lepas: token Firebase tiruan
memakai jam sebenar pelayar.
