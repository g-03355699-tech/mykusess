# MyKUSESS

Portal aplikasi **SM Sains Kuala Selangor** — satu pintu masuk untuk guru, warden, ibu bapa dan murid ke aplikasi Guruku, Kelasku, Wardenku dan SiDIA.

🌐 https://mykusess.web.app

## Struktur
```
public/
  index.html      Halaman portal
  config.js       Senarai aplikasi (edit di sini untuk tambah app)
  manifest.json   Tetapan PWA (Add to Home Screen)
  sw.js           Service worker
  icons/          Ikon aplikasi
firebase.json     Tetapan Firebase Hosting
butang-home-mykusess.html   Snippet butang 🏠 untuk dimasukkan ke setiap app
```

## Tambah aplikasi baharu
Salin satu blok `{ ... }` dalam `public/config.js`, ubah `nama`, `url`, `ikon` dan `peranan`
(`guru`, `warden`, `ibubapa`, `murid`), kemudian deploy.

## Kemaskini versi
Setiap kali ada perubahan:
1. Naikkan `versi` dan `tarikhVersi` dalam `public/config.js`
2. Tukar `VERSI` dalam `public/sw.js` kepada nombor yang sama
3. Catat perubahan dalam `CHANGELOG.md`

## Deploy
```
firebase deploy --only hosting
```
