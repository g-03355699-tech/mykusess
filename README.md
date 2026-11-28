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
  css/style.css       Gaya (tema logo SMSKS, selaras Wardenku)
  config.js           Versi, emel admin, jubin LALAI, teks Kongsi lalai
  firebase-config.js  firebaseConfig projek mykusess
  manifest.json, sw.js, icons/, assets/
firestore.rules       Baca: semua · Tulis: emel admin sahaja
firebase.json
butang-home-mykusess.html   Snippet butang 🏠 untuk app lain
```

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
