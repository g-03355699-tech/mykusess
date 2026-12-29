# Video penerangan MyKUSESS (120 saat)

`MyKUSESS-Penerangan-120s.mp4` (1080 x 1350, 30 fps, H.264 + AAC, -14 LUFS; tidak disimpan dalam git) dan `MyKUSESS-Penerangan-muka-depan.png`.
Tema, fon (Fredoka, Poppins), enjin animasi, alat lukis 2.5D dan muzik mengikut video Murai Cardputer (`D:\Projects\murai\video`).

Bina semula dalam folder `kerja/`:
1. `skrip.json`: [babak, teks yang disebut, kapsyen].
2. `venv/Scripts/python suara.py <ffmpeg> [nombor ayat ...]`: suara ms-MY-OsmanNeural (Edge TTS, perlu internet). Pakej: edge-tts, soundfile, scipy, segno.
3. `bina_aset.py` (perlu shapely): ilustrasi ke `aset.js`.
4. `bina_data.py`: garis masa 120 saat, masa setiap kata, ikon jubin dan kod QR ke `data.js`.
5. `adun.py`: muzik, kesan bunyi dan suara ke `campuran.wav`.
6. `node tangkap.js video.html bingkai julat 0 3600`, kemudian ffmpeg bersama `campuran.wav`. Semak satu masa: `node tangkap.js video.html semak masa 41.5`.

Skrin dalam `kerja/skrin/` ialah tangkapan ujian UI dengan data rekaan. Jangan guna tangkapan data murid atau guru sebenar.
