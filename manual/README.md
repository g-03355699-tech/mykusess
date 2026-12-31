# Buku Manual Pengguna MyKUSESS

Buku manual A4 bagi semua modul MyKUSESS. Tema, fon (Fredoka, Poppins) dan ikon sama dengan `pembentangan/`. Disediakan 31 Dis 2026; dikemas kini untuk portal v1.110.0 (Koku 1.14.0).
Folder ini **tidak dihoskan** (hanya `public/` di-deploy).

| Fail | Kegunaan |
|---|---|
| `Buku-Manual-MyKUSESS.pdf` | Hasil akhir (pautan, penanda buku, teks boleh dicari) |
| `kandungan1.py`, `kandungan2.py`, `kandungan3.py` | **Sunting teks di sini**: bahagian 1-3, 4 dan 5-8 |
| `blok.py` | Blok reka letak; `POTONG` = bahagian gambar yang dipaparkan |
| `bina.py` | Kulit, halaman "Tentang buku ini" dan penjana `manual.html` (versi dan edisi di sini) |
| `gaya.css` | Reka bentuk |
| `alat/susun.js`, `alat/jana.js` | Pembahagian halaman + isi kandungan; `manual.html` ke PDF |
| `alat/kait.js`, `alat/tambahan.js`, `alat/koku.js` | Tangkapan skrin dengan ikon dan fon sebenar (data contoh ujian) |
| `gambar/` | Gambar yang dipakai |

## Jana semula
```
python manual/bina.py          # Python dengan Pillow
node manual/alat/jana.js       # tutup PDF dahulu jika sedang dibuka
```
Tangkapan skrin baharu: `node -r ./manual/alat/kait.js tests/<app>/uji-ui.js` (atau `manual/alat/tambahan.js portal|guruku|wardenku`) menyimpan PNG ke
`tangkapan/`; potong dan simpan sebagai JPG 640 px lebar dalam `gambar/`. Set `LONGGAR=1` bagi e-Relief dan Kelasku.
