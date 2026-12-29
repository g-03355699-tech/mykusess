# API PdPcku (Apps Script)

`Pdpcku.gs` ialah API JSON untuk https://mykusess.web.app/pdpcku/ (antara muka: `public/pdpcku/index.html`).

PdPcku merekod **keberadaan murid dalam kelas pada setiap waktu PdPc**: guru yang masuk ke kelas menanda murid yang tiada, supaya murid
yang ada di sekolah tetapi tidak masuk kelas bagi mata pelajaran tertentu dapat dikesan. Kehadiran ke sekolah (sekali sehari) kekal dalam
Guruku; modul ini tidak menggantikannya.

## Akses
- Token ID Firebase MyKUSESS wajib bagi setiap panggilan (`sahToken_`, salinan Kelasku).
- **Semua guru** dalam tab `UsersGuru` (Sheet KusessApp) boleh merekod dan melihat semua laporan. Guru bertanda TPS, murid dan akaun lain:
  `TIADA_AKSES`. Tiada fungsi tanpa token.
- Sesi hanya boleh diubah atau dipadam oleh guru yang merekodnya, atau admin (`PC_ADMIN_EMEL`, dikenali melalui mana-mana emel pada baris
  `UsersGuru` yang sama). Kumpulan gabungan: pemilik atau admin. Tetapan (`simpanTetapan`) dan `statistik`: admin sahaja.
- Guru boleh merekod atau membetulkan sesi sehingga `PC_HARI_BELAKANG` (30) hari ke belakang; tarikh selepas hari ini ditolak. Admin tiada
  had ke belakang.

## Data
| Data | Lokasi |
|---|---|
| Senarai guru | Sheet KusessApp `167l6bqv…`, tab **UsersGuru** |
| Senarai murid dan kelas | Sheet yang sama, tab **APDM** (murid berstatus selain BERSEKOLAH tidak dikira); dicache 10 minit |
| Rekod | Satu Google Sheet yang **dicipta oleh skrip** dalam Drive akaun deploy; id dalam Script Property `PC_SS` |
| Tetapan (waktu, mata pelajaran, sebab) | Script Property `PC_TETAPAN` |
| Statistik penggunaan | Script Properties `ST_<tarikh>` (blok yang sama dengan modul lain) |

**No. KP tidak dihantar ke antara muka dan tidak disimpan dalam rekod.** Setiap murid dikenali dengan id cincangan (`idMurid_` =
`m` + 10 aksara heks SHA-256 `pdpcku|<No KP>`), jadi id kekal selagi No. KP murid dalam APDM tidak berubah.

### Sheet rekod
- Tab **`Sesi <yyyy-MM>`** (satu bagi setiap bulan; satu baris = satu sesi), lajur `PC_HDR_SESI`: ID, Tarikh, Waktu Mula, Waktu Akhir, Mata
  Pelajaran, Jenis (`kelas` / `kumpulan`), Kelas (dipisah ` | `), Kumpulan ID, Kumpulan, Guru, Emel Guru, Bil Murid, Bil Tiada, Bil Bersebab,
  Masa Rekod, Dikemas Kini, Dipadam, **Ahli** (JSON id semua murid dalam sesi itu), **Catatan** (JSON murid yang BUKAN hadir tepat pada masanya:
  `{i, n, k, s: 't' | 'b' | 'l', c: sebab, m: minit lewat}`), **Guru Diganti** (v1.2.0: kosong, nama guru yang diganti, atau `Ya` bagi guru
  ganti / relief), **Nota Guru** (v1.2.0: catatan pilihan guru tentang sesi itu) dan **Bil Lewat** (v1.3.0: bilangan murid lewat). Lajur
  baharu ditambah di hujung; tab yang dicipta oleh versi terdahulu dilengkapkan tajuknya pada simpanan pertama dan rekod lamanya kekal sah.
- **Lewat masuk kelas** (v1.3.0, `s: 'l'`): `m` = minit lewat dalam gandaan 5, paling lama 5 minit sebelum sesi tamat. Murid lewat dikira
  **hadir**. Dalam sesi lebih daripada satu waktu, waktu pertama ditanda lewat; waktu berikutnya ditanda lewat hanya jika murid tiba selepas
  waktu itu bermula (`lewatPada_`, mengikut masa waktu dalam tetapan), selainnya hadir.
- Tab **`Kumpulan`** (`PC_HDR_KUMP`): ID, Nama, Mata Pelajaran, Kelas, Ahli (JSON id), Pemilik, Emel Pemilik, Dikemas Kini, Dipadam.
- Semua lajur berformat teks. **Jangan ubah susunan lajur.** Tiada baris dipadam: sesi dan kumpulan yang dipadam ditanda dalam lajur Dipadam.
- Sheet yang sudah didaftarkan (`PC_SS`) tetapi tidak dapat dibuka **tidak** diganti dengan Sheet baharu (ralat dipaparkan), supaya rekod
  tidak berpecah kepada dua Sheet tanpa disedari.

## Waktu
`PC_TETAPAN.waktu` = senarai `{m, t, j, j2?}` (mula, tamat, jenis `pdp` / `rehat` / `makan`). Nombor waktu = kedudukan dalam senarai, **termasuk**
rehat dan makan tengah hari.

**Rehat dan makan berbeza mengikut tingkatan (v1.1.0)**: `j` ialah jenis waktu itu bagi Tingkatan 1–3 (dan peralihan); `j2`, disimpan hanya
jika berbeza, ialah jenisnya bagi Tingkatan 4 ke atas (`aras_`, `jenis_`). Masa loceng sama bagi semua tingkatan. Seorang murid hanya
berstatus pada waktu PdPc tingkatannya; dalam sesi yang merangkumi kelas dua tingkatan, waktu pertama dan terakhir mesti PdPc bagi
kedua-duanya (`sahWaktu_`). Lalai jadual 2026: 16 waktu 30 minit dari 7:30 pagi, waktu 6 rehat dan waktu 12 makan tengah hari (nilai permulaan sahaja;
admin menetapkan masa sebenar dalam tab Admin). Rekod menyimpan nombor waktu, jadi **menukar bilangan waktu atau kedudukan rehat / makan
selepas ada rekod mengubah cara rekod lama dipaparkan**; menukar masa sahaja selamat.

**Jadual bertarikh (v1.5.0)**: Script Property `PC_JADUAL` = `[{mula, awal, isnin, biasa, jumaat, akhir}]`. `akhir` = nombor waktu terakhir
bagi tingkatan yang tamat lebih awal pada hari itu (lalai: Jumaat, Tingkatan 2 dan 3, waktu 8). Mulai 4 Januari 2027 waktu bernombor 0 hingga 16
(waktu 0 = Pembentukan Karakter; perhimpunan `himpun` pada Isnin) dengan senarai berasingan bagi Isnin, Selasa hingga Khamis (`biasa`, juga Sabtu dan
Ahad) dan Jumaat. Rekod sebelum itu memakai `PC_TETAPAN.waktu`. Lajur Waktu Mula dan Waktu Akhir menyimpan nombor waktu yang dipaparkan (0 = PK);
dalam API, `w1` / `w2` ialah kedudukan dalam senarai hari itu (bermula 1).

## Status murid
- Status seorang murid pada satu waktu diambil daripada sesi yang menyenaraikan murid itu dalam `Ahli` dan meliputi waktu itu. Jika lebih
  daripada satu, sesi yang **dikemas kini paling lewat** mengatasi (`statusHari_`). Murid yang tiada dalam `Catatan` = hadir.
- Kelas bergabung: satu sesi boleh meliputi beberapa kelas penuh, atau satu **kumpulan gabungan** (ahli dipilih daripada beberapa kelas, cth
  bahasa asing). Sesi menyimpan ahlinya sendiri, jadi mengubah atau memadam kumpulan tidak mengubah rekod lama.
- **Tidak masuk kelas** (`analisis_.ponteng`) = ada waktu berstatus Tiada **pada hari murid itu direkod hadir sekurang-kurangnya sekali**.
  **Tiada sepanjang hari** = tiada dalam semua waktu yang direkod tanpa satu pun hadir (mungkin tidak hadir ke sekolah): disenaraikan
  berasingan dan tidak dikira sebagai tidak masuk kelas. Bersebab tidak dikira.
- Waktu yang tidak direkod oleh mana-mana guru tidak dikira sebagai hadir atau tiada. Skrip tidak mengetahui jadual waktu, jadi ia tidak
  dapat mengesan guru yang terlupa merekod; laporan hanya menunjukkan bilangan waktu yang sudah direkod.

## Fungsi API (`PC_API`)
| Fungsi | Kegunaan |
|---|---|
| `muatAwal()` | Tetapan, kelas APDM, kumpulan, sesi guru itu hari ini dan pintasannya (admin: pautan Sheet rekod) |
| `bukaSesi(d)` | Senarai murid satu sesi, status mereka pada waktu lain hari itu, sesi sendiri yang sedia ada dan sesi guru lain yang bertindih |
| `simpanSesi(d)` | Simpan kehadiran; sesi guru itu sendiri bagi sasaran dan waktu yang bertindih dikemas kini, bukan diduakan. `ganti` (guru ganti / relief: `true`, `'Ya'` atau nama guru yang diganti) dan `nota` (catatan guru) adalah pilihan |
| `padamSesi(id, tarikh)` | Tanda sesi sebagai dipadam |
| `senaraiSesi(d)` | Tanpa hujah: sesi guru itu dalam 30 hari lepas (untuk Sunting / Padam). `{semua: true, tarikh}`: admin sahaja, sesi semua guru bagi satu tarikh |
| `muridKelas(kelas)` | Murid kelas yang dipilih (untuk membina kumpulan) |
| `simpanKumpulan(d)`, `padamKumpulan(id)` | Kumpulan gabungan |
| `laporanHarian(tarikh, kelas)` | Murid × waktu satu kelas, ringkasan dan senarai perlu perhatian. `kod[i]` = `+` apabila waktu itu ada lebih daripada satu mata pelajaran (kelas bergabung); `murid[].sub` = singkatan mata pelajaran murid itu pada waktu tersebut (dipaparkan di bawah tanda dalam PDF) |
| `laporanMingguan(tarikh, skop, nilai)` | Isnin hingga Ahad; skop `sekolah` / `tingkatan` / `kelas` |
| `pdfHarian`, `pdfMingguan` | PDF laporan (HTML → PDF di pelayan, dipulangkan sebagai base64; tiada fail disimpan dalam Drive) |
| `simpanTetapan(d)` | Admin: waktu, mata pelajaran, sebab |
| `statistik()` | Admin: statistik penggunaan untuk portal |

## Pasang / kemas kini
- Skrip: `1flsCPa1_9M6hXFIviqn9qSJzd2Lp7K1WD4tttsXRgRi_F2_iOE4uYyDQ`
- Deployment: `AKfycbwS-iBxCd7Sp4_11Qpd1xVn-bPkTvVVAVrt8tiZFeMA_vgFeQOugTJxzbr90IxfoYxO`
- Skop: `spreadsheets`, `script.external_request`.

```
cd apps-script/pdpcku
clasp push -f
clasp deploy -i AKfycbwS-iBxCd7Sp4_11Qpd1xVn-bPkTvVVAVrt8tiZFeMA_vgFeQOugTJxzbr90IxfoYxO -d "PdPcku API vX.Y.Z"
```
Selepas `clasp push` pertama (atau apabila skop berubah), buka editor skrip dan jalankan **`pdpckuUji`** sekali untuk memberi kebenaran.
Ia mencipta Google Sheet rekod (jika belum ada) dan melog bilangan guru, murid, kelas APDM, pautan Sheet rekod dan hasil ujian PDF.

## Ujian
`node tests/pdpcku/uji-api.js` (API di atas Google tiruan) dan `node tests/pdpcku/uji-ui.js` (pelayar; `--fon` untuk tangkapan skrin dengan
fon sebenar). Tarikh dalam ujian pelayar mesti sudah lepas: token Firebase tiruan memakai jam sebenar pelayar.
