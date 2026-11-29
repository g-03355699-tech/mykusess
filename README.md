# MyKUSESS

Portal aplikasi **SM Sains Kuala Selangor** — satu pintu masuk untuk guru, warden, ibu bapa dan murid.

🌐 https://mykusess.web.app

## Tab
- **Utama** — jubin aplikasi. Tekan jubin → popup penerangan + butang **Masuk**.
- **Info** — papan informasi & makluman (dari Firestore).
- **Kongsi** — popup kongsi pautan MyKUSESS melalui WhatsApp (Ibu Bapa / Guru).
- **Admin** — log masuk Google (emel admin sahaja): urus jubin, siar makluman, edit teks Kongsi.

## Struktur
```
public/
  index.html          Aplikasi portal
  sidia/              SiDIA (rekod disiplin murid) — edisi Firebase, lihat di bawah
  pbdku/              PBDku (laporan PBD untuk ibu bapa) — edisi Firebase, lihat di bawah
  erelief/            e-Relief (borang ketidakhadiran guru), lihat di bawah
  css/style.css       Gaya (tema logo SMSKS, selaras Wardenku)
  config.js           Versi, emel admin, jubin LALAI, teks Kongsi lalai
  firebase-config.js  firebaseConfig projek mykusess
  manifest.json, sw.js, icons/, assets/
firestore.rules       Baca: semua · Tulis: emel admin sahaja
firebase.json
butang-home-mykusess.html   Snippet butang 🏠 untuk app lain
apps-script/          Backend Apps Script (Ganti Kad, Enrolmen, sidia/, pbdku/, erelief/ = API setiap app)
tests/                Ujian tempatan SiDIA, PBDku & e-Relief (API tiruan + pelayar)
tools/                Skrip pembantu (jana ikon)
```

## SiDIA (rekod disiplin murid)
Dipindahkan daripada web app Apps Script ([g-03355699-tech/sidia](https://github.com/g-03355699-tech/sidia) v1.10.0) ke Firebase:
- **Antara muka**: `public/sidia/` → https://mykusess.web.app/sidia/ (jubin **SiDIA**).
- **Log masuk**: Firebase Authentication (Google) — akaun `@moe-dl.edu.my` atau `@kusess.edu.my` sahaja,
  kemudian peranan + PIN (atau emel dalam tab PENGGUNA tanpa PIN).
- **Data**: Google Sheet SiDIA yang sama, melalui API `apps-script/sidia/Sidia.gs`.

Cara pasang, peraturan akses dan ujian: `apps-script/sidia/README.md`.
Versi SiDIA: `SIDIA_CFG.versi` (`public/sidia/config.js`) dan `SIDIA_VERSION` (`Sidia.gs`).

## PBDku (laporan PBD untuk ibu bapa)
Dipindahkan daripada web app Apps Script ([g-03355699-tech/pbdku](https://github.com/g-03355699-tech/pbdku) v1.0.7) ke Firebase:
- **Antara muka**: `public/pbdku/` → https://mykusess.web.app/pbdku/ (jubin **PBDku**).
- **Log masuk**: Firebase Authentication (Google) — ibu bapa dengan akaun DELIMa anak; admin dengan akaun dalam tab Admin.
- **Data**: Google Sheet PBDku, tab `users` sheet guru dan folder Drive PDF yang sama, melalui API `apps-script/pbdku/Pbdku.gs`.

Cara pasang, peraturan akses dan ujian: `apps-script/pbdku/README.md`.

## e-Relief (borang ketidakhadiran guru)
- **Antara muka**: `public/erelief/` → https://mykusess.web.app/erelief/ (jubin **e-Relief**). Tab Senarai (guru tiada di sekolah), Borang, Rekod Saya (rekod guru itu bagi tahun semasa, boleh dikemas kini dan disimpan sebagai PDF), Analisis (infografik ikut bulan/tahun, boleh disimpan sebagai PDF), Panduan, dan Tetapan (admin MyKUSESS).
- **Log masuk**: Firebase Authentication (Google) — hanya emel dalam tab UsersGuru.
- **Data**: tab `e-Relief` dalam Google Sheet sedia ada (lajur sama seperti AppSheet) dan dua folder Drive lampiran, melalui API `apps-script/erelief/Erelief.gs`.

Lajur, peraturan lewat, cara kiraan analisis, tetapan dan cara pasang: `apps-script/erelief/README.md`.

## Permohonan Ganti Kad
Backend Apps Script dalam folder `apps-script/` — lihat `apps-script/README.md` untuk cara pasang.

## Penyediaan Firebase (sekali sahaja)
1. Firebase Console → projek **mykusess** → **Build → Firestore Database** → Create database (`asia-southeast1`, production mode).
2. **Build → Authentication** → Get started → aktifkan **Google**.
3. ⚙️ **Project settings → Your apps → Web (</>)** → daftar app → salin `firebaseConfig` ke `public/firebase-config.js`.
4. `firebase deploy` (hosting + peraturan Firestore).
5. Buka tab **Admin** → log masuk → **Salin ke Firestore** (jubin dari config.js disalin, kemudian boleh diedit).

## Tambah admin
Tambah emel dalam `firestore.rules` **dan** `PORTAL.adminEmails` dalam `public/config.js`, kemudian `firebase deploy`.

## Kemaskini versi
1. Naikkan `versi` & `tarikhVersi` dalam `public/config.js`
2. Tukar `VERSI` dalam `public/sw.js` kepada nombor yang sama
3. Catat dalam `CHANGELOG.md`

## Deploy
```
firebase deploy
```
