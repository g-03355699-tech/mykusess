# Pembentangan MyKUSESS

Slaid pembentangan web app MyKUSESS (49 slaid, 1920 × 1080): ciri, fungsi dan cara penggunaan setiap modul, dan manfaatnya kepada sekolah.
Fon Fredoka (tajuk) dan Poppins (teks), tema portal (merah `#B3122E`, gelap `#7A0C1F`, kuning `#F5C400`, biru `#1B3A9E`).
Disediakan 16 Dis 2026 untuk portal v1.77.0. Folder ini **tidak dihoskan** (hanya `public/` di-deploy).

| Fail | Kegunaan |
|---|---|
| `Pembentangan-MyKUSESS.pdf` | Hasil akhir (teks boleh dipilih) |
| `Pembentangan-MyKUSESS.pptx` | PowerPoint: setiap slaid ialah satu gambar penuh (teks tidak boleh disunting dalam PowerPoint) |
| `kandungan.py` | Teks modul (apa, pengguna, ciri, langkah, manfaat, tangkapan skrin) dan halaman portal: **sunting teks di sini** |
| `bina.py` | Penjana `slaid.html`: susunan slaid, slaid pengenalan, seni bina, pentadbiran, penutup |
| `gaya.css` | Reka bentuk |
| `jana.js` | `slaid.html` → `png/slaid-NN.png` dan PDF (menyemak gambar rosak dan limpahan) |
| `jana-pptx.js` | `png/` → PowerPoint (pptxgenjs) |
| `tangkap-portal.js` | Tangkapan skrin portal (jubin sebenar daripada Firestore awam, pengguna contoh, API dipintas) dan Takwimku hidup |
| `gambar/` | Tangkapan skrin yang dipakai (kebanyakannya data contoh ujian, bukan data sebenar) |
| `fon/`, `ikon/` | Fon (SIL OFL, lesen dalam `fon/`) dan ikon Tabler (MIT) |

## Jana semula
```
# selepas mengubah kandungan.py / bina.py / gaya.css (Python dengan Pillow; dari akar repo)
python pembentangan/bina.py
node pembentangan/jana.js png          # PNG dahulu, kemudian PDF (tutup PDF jika sedang dibuka)
cd pembentangan/.alat && npm init -y && npm install pptxgenjs@3.12.0 && cd ../..   # sekali sahaja
node pembentangan/jana-pptx.js
```
Tangkapan skrin baharu: jalankan ujian pelayar modul (`node tests/<app>/uji-ui.js`) dan salin fail daripada `tests/out/` ke `gambar/`;
Guruku dengan ikon sebenar: `node tests/guruku/tangkap-laman.js public/guruku pbtg 390`; portal: `node pembentangan/tangkap-portal.js`.
**Jangan ambil ikon terus daripada api.iconify.design berulang kali** (HTTP 429): `tangkap-portal.js` membina ikon Tabler daripada unpkg.
