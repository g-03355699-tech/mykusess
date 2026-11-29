# CLAUDE.md

Panduan untuk pembantu AI yang bekerja dalam repo ini. Baca fail ini dahulu, kemudian `README.md` dan
`apps-script/<app>/README.md` bagi app yang disentuh.

## Projek
**MyKUSESS** ialah portal aplikasi SM Sains Kuala Selangor (https://mykusess.web.app, projek Firebase `mykusess`,
repo `g-03355699-tech/mykusess`, cabang `main`). Portal memaparkan jubin; tiga app dihoskan di dalamnya:

| App | Antara muka | API (Apps Script) | Data |
|---|---|---|---|
| SiDIA (disiplin murid) | `public/sidia/` | `apps-script/sidia/Sidia.gs` | Google Sheet SiDIA |
| PBDku (laporan PBD) | `public/pbdku/` | `apps-script/pbdku/Pbdku.gs` | Sheet PBDku + folder Drive PDF |
| e-Relief (ketidakhadiran guru) | `public/erelief/` | `apps-script/erelief/Erelief.gs` | tab `e-Relief` + 2 folder Drive lampiran |

## Bahasa
Pengguna (admin sekolah) berbahasa Melayu. Semua teks antara muka, dokumen, komen kod, nama fungsi / pemboleh ubah
baharu, mesej commit dan jawapan kepada pengguna ditulis dalam **Bahasa Melayu**.

## Seni bina (sama untuk setiap app)
- **Antara muka**: satu fail statik `public/<app>/index.html` (HTML + CSS + JS sebaris, tanpa rangka kerja dan tanpa
  langkah bina) + `config.js` (versi, `apiUrl`). Firebase compat 10.13.0 dimuat dari gstatic; `/firebase-config.js` dikongsi.
- **Log masuk**: Firebase Authentication (Google). Setiap panggilan API membawa token ID Firebase.
- **API**: Apps Script standalone, `doPost {fn, args, idToken}` → `{ok, data}` / `{ok:false, error}`. Token disahkan
  melalui `accounts:lookup` (sandaran: Firestore REST). Web app: Execute as *Me*, akses *Anyone*. Hanya fungsi dalam
  jadual API (cth `ER_API`) boleh dipanggil. Ralat berkod: `SESI_TAMAT:`, `AKSES_DITOLAK:`, `TIADA_AKSES:`.
- **Data kekal dalam Google Sheet / Drive pengguna**; Firestore hanya untuk portal (jubin `apps`, makluman, tetapan).
- **Kebenaran dikuatkuasakan di pelayan** (`.gs`), bukan di antara muka. Setiap peraturan akses mesti ada ujian API.
- Tiada pustaka luar dalam antara muka, kecuali `public/erelief/vendor/jspdf.umd.min.js` (PDF; dimuat bila perlu).

## Perintah
```
cd tests && npm install              # sekali sahaja (playwright-core, pdf-lib, pdfjs-dist)
node erelief/uji-api.js              # ujian API satu app (Google tiruan: tests/<app>/mock-gas.js)
node erelief/uji-ui.js               # ujian pelayar (Edge/Chrome tanpa kepala); tangkapan skrin → tests/out/
npm run api | npm run ui | npm test  # semua app

firebase deploy --only hosting --project mykusess
cd apps-script/<app> && clasp push -f && clasp deploy -i <ID deployment> -d "<app> API vX.Y.Z"
```
ID deployment ada dalam `apps-script/<app>/README.md`; sentiasa guna `-i` supaya URL `/exec` kekal.
Ujian UI mengambil ±1 minit; jalankan dengan had masa yang cukup.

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
- Skop OAuth baharu dalam `.gs` memerlukan pengguna menekan **Run** sekali di editor skrip.
- Jangan tambah lajur pada tab yang juga dibaca AppSheet tanpa bertanya (AppSheet perlu "regenerate structure").
- Jangan padam data pengguna (baris Sheet, fail Drive) kecuali diminta; utamakan salinan / Tong Sampah.

## e-Relief: peraturan semasa (v1.6)
- **Akses**: emel log masuk dicari pada semua lajur tab `UsersGuru` (sheet guru); nama pada baris itu digunakan untuk
  borang, Rekod Saya dan lampiran. Emel pada baris guru yang berlainan (cth emel pejabat) ditolak. Admin = `ER_ADMIN_EMEL`.
- **Lewat**: borang untuk cuti bermula hari H lewat jika diisi selepas `jamLewat` (lalai 14:00) pada H-1; dikira
  daripada Timestamp, tiada lajur tambahan.
- **Guru**: hantar borang (nama automatik; **Tukar** untuk mengisi bagi pihak guru lain) dan **menambah lampiran** pada
  ruang yang masih kosong dalam rekod sendiri (serta Jenis Dokumen jika kosong). Tiada pengubahan atau pemadaman lain.
- **Admin**: Tetapan, kemas kini butiran rekod (bukan nama / tarikh), ganti lampiran, padam rekod (baris → tab
  `e-Relief Dipadam`, lampiran → Tong Sampah Drive).
- **Bacaan**: jangan baca seluruh tab; guna `cariBaris_` (lajur Nama & tarikh) kemudian `bacaBaris_`. Zon masa Sheet
  ditanya sekali setiap panggilan. `muatAwal` membawa senarai tempoh lalai (minggu).
- **Tidak sepanjang hari**: ayat "Guru tiada pada waktu ke X hingga Y (masa)." di hadapan Nota; jadual waktu dalam
  `ERELIEF_CFG.waktu`.
- **PDF**: dijana dalam pelayar (`alatPdf`, `pdfRekodSaya`, `pdfAnalisis`); jangan guna `window.print()`.

## Gaya kod
- Ikut gaya fail sedia ada: nama BM ringkas, fungsi pembantu `.gs` berakhir dengan `_`, tiada pustaka baharu tanpa sebab.
- Tema: portal merah / biru logo SMSKS, SiDIA `#B7791F`, PBDku indigo `#4338CA`, e-Relief slate `#334155` + aksen ambar.
- Mesra telefon dahulu: sasaran sentuh ≥ 44 px, tiada tatal mendatar pada 360 px (ujian UI menyemaknya).
