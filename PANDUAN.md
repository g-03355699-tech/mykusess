# Ikon & Logo MyKUSESS

## Fail
| Fail | Guna |
|---|---|
| favicon.ico | Favicon (16, 32, 48 px) — letak di root |
| favicon.svg | Favicon vektor untuk pelayar moden |
| favicon-16.png, favicon-32.png | Favicon PNG |
| apple-touch-icon.png | Ikon skrin utama iPhone/iPad (180 px) |
| icon-192.png, icon-512.png | Ikon PWA (manifest) |
| icon-maskable-512.png | Ikon Android (adaptive/maskable) |
| icon.svg | Ikon induk vektor |
| logo.svg, logo.png | Logo penuh untuk latar cerah |
| logo-putih.svg | Logo penuh untuk latar merah/gelap |
| manifest.json | Web app manifest |

## Susun dalam repo mykusess (folder public)
```
public/
  favicon.ico
  manifest.json
  icons/  (semua fail lain)
```

## Tambah dalam <head> setiap halaman
```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#B3122E">
<meta name="apple-mobile-web-app-title" content="MyKUSESS">
```

## Warna
Merah #B3122E · Marun #7A0C1F · Kuning #F5B800 · Krim #FFF8E6 · Dakwat #1F1A17
Fon: Baloo 2 (logo/tajuk) — semua teks logo dalam SVG sudah ditukar kepada bentuk (path), tidak perlu pasang fon.
