# Video penerangan MyKUSESS (120 saat)

Dua versi dengan gambar yang sama (1080 x 1350, 30 fps, H.264 + AAC, -14 LUFS; MP4 tidak disimpan dalam git):
- `MyKUSESS-Penerangan-120s-A-Emma.mp4`: suara en-US-EmmaMultilingualNeural.
- `MyKUSESS-Penerangan-120s-B-Yasmin.mp4`: suara ms-MY-YasminNeural.

Tema, fon (Fredoka, Poppins), enjin animasi dan muzik mengikut video Murai Cardputer (`D:\Projects\murai\video`). Maklum balas pengguna (29 Dis 2026): peranti mesti
kelihatan seperti iPhone dan MacBook dari hadapan dengan skrin yang jelas; jangan guna peranti isometrik berbentuk kotak. Suara ms-MY-OsmanNeural ditolak (tidak natural).

Bina semula dalam folder `kerja/`:
1. `skrip.json`: [babak, ayat]. `sebutan.json`: ejaan untuk disebut bagi setiap suara (kapsyen kekal dengan ejaan asal).
2. `venv/Scripts/python suara.py <ffmpeg> <folder suara> <suara Edge> [kadar]`: satu perenggan setiap babak supaya nada bersambung. Edge TTS perlu internet dan kerap
   memutuskan sambungan: jalankan semula, babak yang sudah siap diambil daripada `suara-cache/`. Emma memakai kadar +5%.
3. `bina_aset.py` (perlu Pillow): ilustrasi dan warna bar status ke `aset.js`. Peranti (iPhone, iPad, MacBook) ialah CSS dalam `video.html`.
4. `venv/Scripts/python bina_data.py <folder suara>`: garis masa 120 saat, masa setiap kata, ikon jubin dan kod QR ke `data.js`.
5. `venv/Scripts/python adun.py`: muzik, kesan bunyi dan suara ke `campuran.wav`.
6. `node tangkap.js video.html bingkai julat 0 3600`, kemudian ffmpeg bersama `campuran.wav`. Semak satu masa: `node tangkap.js video.html semak masa 41.5`.
`semak_suara.py <folder suara>` dan `uji_nama.py` menyemak sebutan dengan Whisper (pakej faster-whisper).

Pakej venv: edge-tts, soundfile, scipy, numpy, segno, faster-whisper.
Skrin dalam `kerja/skrin/` ialah tangkapan ujian UI dengan data rekaan. Jangan guna tangkapan data murid atau guru sebenar.
