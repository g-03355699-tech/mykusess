# API ID DELIMa (Apps Script)

ID DELIMa ialah modul MyKUSESS untuk murid, ibu bapa dan guru yang **lupa kata laluan ID DELIMa** (emel `@moe-dl.edu.my`):
antara muka di `public/delima/` (https://mykusess.web.app/delima/). Pemohon tidak boleh log masuk dengan Google (itulah kata
laluan yang dilupakan), jadi borang ini **terbuka tanpa log masuk**. `Delima.gs` menyemak maklumat pemohon dengan rekod sekolah,
menjana kata laluan sementara dan merekodkan permohonan. **Skrip ini tidak menukar kata laluan**: admin menetapkannya secara
manual dalam konsol pentadbir DELIMa, kemudian menandakan permohonan itu selesai.

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: permohonan bagi guru (nama) atau murid (kelas, tingkatan atau nama) bertanda TPS tidak dipadankan (`padanGuru_`, `padanMurid_`) dan dijawab `TIDAK_SEPADAN`. Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

| Data | Lokasi | Pemalar |
|---|---|---|
| Rekod murid, rekod guru (dibaca sahaja) | Google Sheet Wargaku `167l6bqv…` ("DataKehadiran"), tab **Users** (nama, ID DELIMa, kelas), **APDM** (No. KP) dan **UsersGuru** | `DL_SPREADSHEET_ID`, `DL_TAB` |
| Permohonan | Sheet yang sama, tab **Reset DELIMa** (dicipta oleh skrip; bukan jadual AppSheet) | `DL_TAB_MOHON`, `DL_KEPALA` |

## Lajur tab Reset DELIMa
`ID`, `Masa`, `Jenis` (Murid / Guru), `Nama`, `ID DELIMa`, `Kelas`, `Kata Laluan Sementara`, `Status` (Menunggu / Selesai /
Ditolak), `Diselesaikan Pada`, `Oleh`, `Catatan`. Dipadankan ikut tajuk lajur; lajur lain tidak disentuh.
`Nama` dan `Kelas` diambil daripada rekod sekolah (bukan apa yang ditaip). No. KP dan nombor telefon tidak direkodkan.
`Kata Laluan Sementara` **dikosongkan** apabila permohonan ditandakan selesai atau ditolak.

## Siapa boleh apa
| Siapa | Boleh |
|---|---|
| Semua, tanpa log masuk | `mohon` (borang), `muatAwal` (versi sahaja) |
| Akaun Google lain yang log masuk | Sama seperti orang awam (`admin: false`) |
| Admin MyKUSESS (`DL_ADMIN_EMEL`), dengan token ID Firebase | + `senarai`, `selesai(id, catatan)`, `tolak(id, catatan)`, `bilMenunggu` |

## Padanan (`mohon`)
- **Murid** `{jenis: 'murid', nama, idDelima, kp}` (`padanMurid_`): baris tab Users yang mengandungi ID DELIMa itu (lajur bertajuk
  emel / e-mail / delima) **dan** nama penuhnya sepadan, dengan No. KP yang sepadan. Hanya lajur emel dibaca dahulu; baris calon
  sahaja dibaca penuh. Sumber No. KP:
  1. sel No. KP baris Users itu, jika tab Users ada lajur No. KP dan sel itu berisi; selainnya
  2. tab **APDM** (`namaApdm_`, v1.0.1): mesti ada baris APDM dengan No. KP itu yang **namanya sama** dengan nama baris Users
     (`kunciNama_`). Nama itulah yang mengikat No. KP kepada ID DELIMa, jadi laluan ini ditolak jika nama itu dimiliki oleh lebih
     daripada seorang murid dalam tab Users (baris senama dengan ID DELIMa berlainan). Tab APDM hanya dibaca selepas ID dan nama sepadan.
  **Keadaan sebenar (log `delimaUji`, 2 Dis 2026)**: tab Users (1 769 baris, termasuk bekas murid) hanya ada `Nama`, `Emel`,
  `Tahap/Tgkt`, `Kelas` daripada lajur yang diperlukan: tiada No. KP, jadi semua murid disahkan melalui APDM. Murid yang tiada dalam
  APDM (bekas murid), atau yang ejaan namanya berbeza antara dua tab, tidak dapat memohon: `delimaUji` melogkan bilangan dan contohnya.
- **Guru** `{jenis: 'guru', idDelima, telefon}`: baris tab UsersGuru yang mengandungi ID DELIMa itu (mana-mana lajur) **dan** nombor
  telefon bimbitnya sepadan (`padanGuru_`; lajur telefon seperti e-Relief, tanpa pejabat / rumah / faks; sel boleh mengandungi
  beberapa nombor). Guru disahkan dengan nombor telefon sahaja: keputusan pengguna (2 Dis 2026), kerana admin sendiri yang reset.
- ID DELIMa boleh ditaip tanpa domain; domain selain `@moe-dl.edu.my` ditolak (`idDelima_`).
- Perbandingan nama (`kunciNama_`): huruf besar, tanda baca dan ruang berlebihan diabaikan; `BT` / `BTE` = `BINTI`, `B` = `BIN`,
  `A/L` = `AL`, `A/P` = `AP`. No. KP (`kunciKp_`): huruf dan angka sahaja; 11 digit dalam Sheet (sifar di hadapan hilang) dijadikan 12.
  Telefon (`kunciTel_`): tanpa `60` dan tanpa sifar di hadapan.
- Lajur dikesan daripada tajuk (`DL_POLA`, sama seperti Wargaku). Tetapan peranan lajur Wargaku (`WG_TETAPAN`) **tidak** dibaca:
  jika admin menukar peranan lajur di Wargaku, pola di sini mungkin perlu dikemas kini. `delimaUji` melogkan lajur yang dikesan.

## Kata laluan sementara (`kataLaluan_`)
Perkataan Melayu daripada `DL_KATA` (4–8 huruf) + nombor, **8–12 aksara** (keputusan pengguna): sekurang-kurangnya 2 digit, digit
pertama bukan sifar, bukan semua digit sama. Cth `kucing87`, `ayam9767`, `harimau28`, `rambutan4521`. Rawak daripada
`Utilities.getUuid()`, bukan `Math.random`.

## Keselamatan
- Jawapan kepada orang awam: `{jenis, idDelima, kataLaluan, masa, sedia}` sahaja. Tiada apa-apa daripada rekod sekolah.
- `TIDAK_SEPADAN`: satu mesej yang sama walau medan mana pun yang salah.
- Had: `DL_MAKS_GAGAL` (5) percubaan gagal bagi satu ID dalam 30 minit → ID itu disekat (`TERLALU_KERAP`), walaupun maklumat
  kemudian betul; `DL_MAKS_SEMUA` (150) permohonan setiap 10 minit bagi seluruh sistem. Kunci cache ialah cincangan ID, bukan ID itu.
- Permohonan berulang bagi ID yang masih **Menunggu** memulangkan kata laluan yang **sama** (`sedia: true`), tiada baris baharu.
  Selepas Selesai / Ditolak, permohonan baharu mendapat kata laluan baharu.
- Rekod sekolah tidak dapat dibaca (tab / lajur tiada) → `RALAT_SISTEM` tanpa butiran; butiran ke log skrip (`console.error`).
- Sesiapa yang boleh membuka Google Sheet itu boleh melihat kata laluan sementara yang masih Menunggu.
- Risiko yang diterima: sesiapa yang tahu nama penuh, ID DELIMa dan No. KP seorang murid (atau ID DELIMa dan nombor telefon
  seorang guru) boleh memohon. Kata laluan hanya bertukar apabila admin menetapkannya.

## Lencana pada jubin portal
`public/index.html` (`notisSemak`): apabila admin MyKUSESS log masuk di portal dan jubin `delima` wujud, portal memanggil
`bilMenunggu` (dengan token) dan memaparkan bilangannya pada jubin (`.role-notis`); disemak semula setiap 2 minit.

## Fungsi API
`muatAwal()`, `mohon(d)`, `senarai()`, `selesai(id, catatan?)`, `tolak(id, catatan?)`, `bilMenunggu()`.

## Projek semasa
- Editor: https://script.google.com/d/1Ce3kZ2K-vB6CfPoJPzw_qA3r5Xmp_S4c01867iVJalntVjXuPK8wzsGO/edit (`.clasp.json`)
- Web app: deployment `AKfycbx05Koj3701LJLRFlKn6K5nnQMxKrxHlePprkv-v8fTI6CMcqjvmdFGMwmnq2v1x5xO` (sudah dalam `public/delima/config.js`)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **EDIT** Google Sheet `167l6bqv…` (tab Reset DELIMa dicipta di situ).
1. `clasp create --type standalone --title "MyKUSESS ID DELIMa API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "ID DELIMa API v1.0.0"`. (Sudah dibuat pada 2 Dis 2026.)
2. Dalam editor, jalankan fungsi **`delimaUji`** → benarkan akses. Selagi belum, URL `/exec` menjawab 403 dan borang memaparkan
   "Pelayan ID DELIMa belum dibenarkan". Log memaparkan lajur yang dikesan, bilangan murid dan guru yang boleh memohon, dan contoh
   kata laluan. (Sudah dibuat oleh pengguna pada 2 Dis 2026: lajur telefon guru `NoTelefon`, 87 daripada 123 guru boleh memohon.)
3. MyKUSESS → **Admin → Jubin → Tambah jubin ID DELIMa**.

Kemas kini skrip: `clasp push -f` → `clasp deploy -i <deploymentId> -d "…"` (URL kekal sama).

## Ujian tempatan
```
cd tests && npm install
node delima/uji-api.js   # padanan murid / guru, had percubaan, admin, kata laluan
node delima/uji-ui.js    # pelayar hujung-ke-hujung: borang, kata laluan, admin, telefon, lencana jubin portal
```
