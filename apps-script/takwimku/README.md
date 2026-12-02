# API Takwimku (Apps Script)

Takwimku ialah takwim sekolah dalam MyKUSESS untuk **semua** (guru, murid, ibu bapa): antara muka di `public/takwimku/`
(https://mykusess.web.app/takwimku/), dibaca **tanpa log masuk**. Pentadbir log masuk melalui **Firebase Authentication
(Google)** untuk mengurus aktiviti. `Takwimku.gs` ialah API JSON nipis ke Google Sheet.

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

| Data | Lokasi | Pemalar |
|---|---|---|
| Aktiviti | Google Sheet `1O2TY5aH…`, tab **Takwim** (dicipta oleh skrip) | `TK_SPREADSHEET_ID`, `TK_TAB` |
| Aktiviti yang dipadam | Sheet yang sama, tab **Takwim Dipadam** (dicipta apabila aktiviti pertama dipadam) | `TK_TAB_DIPADAM` |
| Tetapan (pentadbir, paparan lalai, cuti automatik) | Script Properties `TK_TETAPAN` | — |
| Maklumat segerak, cuti automatik yang dipadam | Script Properties `TK_SEGERAK`, `TK_AUTO_PADAM` | — |

## Lajur tab Takwim
`ID`, `Kalendar`, `Tajuk`, `Tarikh Mula`, `Tarikh Akhir`, `Masa Mula`, `Masa Tamat`, `Tempat`, `Catatan`, `Sumber`,
`Dikemas Kini Oleh`, `Dikemas Kini`. Dipadankan **ikut tajuk lajur**; lajur lain boleh ditambah dan tidak disentuh.
- `Kalendar`: `umum`, `pentadbiran` (sejak v1.2.0), `akademik`, `hem` atau `kokurikulum` (`TK_KALENDAR`; nama dan warna dalam
  `TAKWIMKU_CFG.kalendar`). Untuk menambah kalendar: tambah id ke `TK_KALENDAR` dan satu entri ke `TAKWIMKU_CFG.kalendar` (id yang sama).
- Tarikh ditulis sebagai teks `yyyy-mm-dd` dan masa `HH:mm` (tiada isu zon masa). Baris yang ditaip terus dalam Sheet juga
  dibaca: tarikh `d/m/yyyy`, masa `8:30 AM` / `2.00 ptg`. Baris tanpa tajuk, tarikh mula atau kalendar yang sah dilangkau.
- `Sumber`: kosong = ditaip pentadbir; `auto:<kunci>` = diisi oleh segerak; `diubah:<kunci>` = aktiviti automatik yang
  telah diubah pentadbir (tidak ditimpa lagi).

## Akses
| Siapa | Boleh |
|---|---|
| Semua, tanpa log masuk | `muatAwal`, `senarai`: melihat takwim |
| Pentadbir (emel dalam tetapan) | + `simpan` (tambah / ubah), `padam` |
| Admin MyKUSESS (`TK_ADMIN_EMEL`) | + `simpanTetapan` (senarai pentadbir, paparan lalai, cuti automatik), `segerak` |

Token ID Firebase pilihan untuk bacaan (menentukan peranan) dan wajib untuk tulisan. Akaun lain yang log masuk kekal
sebagai pengguna awam. Senarai semua acara dicache 10 minit (`tk_acara_v1`; dikosongkan apabila ditulis).

## Kalendar Umum automatik (`segerak_`)
Dijalankan oleh pencetus mingguan `takwimSegerak` (Isnin, 5 pagi; dipasang oleh `takwimkuUji`) dan butang **Segerakkan
cuti sekarang** (admin). Meliputi awal tahun ini hingga hujung tahun hadapan.
- **Cuti umum**: kalendar cuti Malaysia Google dalam format ICS (`TK_ICS_URL`). Hanya acara "Cuti umum" seluruh negara
  dan yang menamakan `TK_NEGERI` (Selangor) diambil; perayaan (bukan cuti) dan cuti negeri lain dibuang. Ini **bukan
  sumber kerajaan** (kerajaan tidak menyediakan API atau ICS); tarikh perayaan Islam bertanda "(tentatif)".
- **Cuti persekolahan**: jadual `TK_KPM` dalam skrip, disalin daripada PDF rasmi Kalendar Akademik KPM Kumpulan B
  (2026 dan 2027: cuti penggal, cuti perayaan tambahan KPM, hari pertama persekolahan). **Tambah tahun baharu ke dalam
  `TK_KPM`** apabila KPM mengumumkannya.
- Acara dikenali melalui `Sumber`: yang berubah dikemas kini, yang baharu ditambah, cuti umum akan datang yang hilang
  daripada sumber dibuang. Acara yang diubah atau dipadam pentadbir tidak disentuh. Jika kalendar Google tidak dapat
  dibaca, cuti sedia ada kekal dan ralatnya dipaparkan dalam tab Tetapan.

## Fungsi API
`muatAwal(dari?, hingga?)` (peranan, tetapan paparan, acara tahun semasa), `senarai(dari, hingga)`, `simpan(acara)`,
`padam(id)`, `simpanTetapan(t)`, `segerak()`.

## Projek semasa
- Editor: https://script.google.com/d/1EjgzY64O77b-J5d2T5kV2sz2woBmCBQGntWP0F7YlA08Hn46tyQCZuu4/edit (`.clasp.json`)
- Web app: deployment `AKfycbzOanQSLRFCQVPSfEi7Y5JwPH8eDtVPkcc09IuRA-t4CFMxWtbPKBhvChUuyiKHMgp-8Q` (sudah dalam `public/takwimku/config.js`)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **EDIT** Google Sheet `1O2TY5aH…`.
1. `clasp create --type standalone --title "MyKUSESS Takwimku API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "Takwimku API v1.0.0"`.
2. Dalam editor, jalankan fungsi **`takwimkuUji`** → benarkan akses. Ia mencipta tab Takwim, mengisi cuti umum dan cuti
   persekolahan, dan memasang pencetus mingguan. Selagi belum, URL `/exec` gagal dan app memaparkan "belum dibenarkan".
3. Salin URL `/exec` ke `public/takwimku/config.js` (`TAKWIMKU_CFG.apiUrl`) → `firebase deploy --only hosting`.
4. MyKUSESS → **Admin → Jubin → Tambah jubin Takwimku**.
5. Takwimku → log masuk (ikon orang) → tab **Tetapan**: isi emel pentadbir.

Kemas kini skrip: `clasp push -f` → `clasp deploy -i <deploymentId> -d "…"`
