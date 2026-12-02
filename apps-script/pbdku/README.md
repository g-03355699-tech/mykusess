# API PBDku (Apps Script) — untuk PBDku edisi Firebase

PBDku kini berjalan di **Firebase**: antara muka di `public/pbdku/` (Firebase Hosting,
https://mykusess.web.app/pbdku/) dan log masuk melalui **Firebase Authentication (Google)**.
Dipindahkan daripada [g-03355699-tech/pbdku](https://github.com/g-03355699-tech/pbdku) v1.0.7.

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: murid yang kelas atau namanya dalam senarai murid mengandungi perkataan TPS mendapat `sebab: 'PINDAH'` (`cariMuridIkutEmel_`); admin masih boleh membuka laporannya. Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

`Pbdku.gs` ialah API JSON nipis ke data yang **sama** seperti versi Apps Script:

| Data | Lokasi | Pemalar |
|---|---|---|
| Rekod (tab Laporan, Admin, Log) | Google Sheet PBDku `1rmtZbfI…` | `PBD_SPREADSHEET_ID` |
| Senarai murid & ID DELIMa | Sheet guru `167l6bqv…`, tab **users** | `PBD_SENARAI_ID`, `PBD_TAB_DELIMA` |
| PDF laporan (private, subfolder ikut kelas) | Folder Drive `1N18BqXV…` | `PBD_FOLDER_ID` |

Laporan yang dimuat naik melalui versi lama kekal boleh dibuka (FileID dalam tab Laporan).

## Siapa boleh masuk
| Akaun | Hasil |
|---|---|
| Bukan `@moe-dl.edu.my` / `@kusess.edu.my`, atau token Firebase tidak sah | Ditolak |
| Emel ada dalam tab **users** (akaun DELIMa anak) | Ibu bapa: laporan murid itu sahaja (lihat & muat turun) |
| Akaun yang deploy skrip, emel dalam `PBD_ADMIN_EMEL` | Admin + pemilik (boleh tukar Sheet senarai, nampak pautan Sheet & folder) |
| Emel dalam tab **Admin** (Sheet PBDku) | Admin: muat naik, senarai & status, padam, urus admin, tutup semakan |
| Lain-lain | Skrin "akaun tidak ditemui dalam senarai murid" |

- Fail hanya dipulangkan jika FileID ada dalam tab Laporan **dan** (pengguna admin **atau** laporan itu milik
  murid yang log masuk). Setiap log masuk, lihat, muat turun dan cubaan ditolak direkod dalam tab **Log**.
- Tab **users** dicari tanpa mengira huruf besar/kecil. Hanya tab itu dibaca (tab lain seperti UsersGuru tidak
  dikira murid). Lajur dikesan ikut tajuk: Nama + Emel / ID DELIMa (+ Kelas, No. KP jika ada).
- Tiada No. KP dalam tab users → padanan PDF dibuat ikut **nama**. Pemilik boleh memilih **Tab No. KP**
  (cth tab APDM) dalam Tetapan supaya padanan dibuat ikut No. KP.
- "Tutup semakan ibu bapa" disimpan dalam skrip ini (bermula sebagai **dibuka**; tetapan versi lama tidak dibawa).

## Projek semasa
- Editor: https://script.google.com/d/12wfi3iFH3Xmw6JDF-zRFFtpRNkgExCjEU3e8gqcCYJ7605AYKj3QebIq/edit (akaun `g-03355699@moe-dl.edu.my`, `.clasp.json`)
- Web app: deployment `AKfycbzuxUmY-lw5BkOPQXyWc0cFsFhlLxSCdeslc8yruInBdsVrihVHBfaSSckDsW0X3VRG` (sudah dalam `public/pbdku/config.js`)
- Kemas kini: `clasp push -f` → `clasp deploy -i AKfycbzuxUmY-lw5BkOPQXyWc0cFsFhlLxSCdeslc8yruInBdsVrihVHBfaSSckDsW0X3VRG -d "…"` (URL kekal sama)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **edit** Sheet PBDku dan folder PDF, dan **lihat** Sheet senarai murid.
1. `clasp create --type standalone --title "PBDku MyKUSESS API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "PBDku API v2.0.0"` — atau tampal `Pbdku.gs` + `appsscript.json` secara manual dan
   **Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone**.
2. Dalam editor, jalankan fungsi **`pbdUji`** → benarkan akses. Log memaparkan Sheet, folder, bilangan murid dibaca.
3. Salin URL `/exec` ke `public/pbdku/config.js` (`PBDKU_CFG.apiUrl`) → `firebase deploy --only hosting`.
4. MyKUSESS → **Admin → Jubin → Tukar ke PBDku Firebase**.
5. Selepas ibu bapa berpindah: arkibkan deployment web app PBDku lama.

## Ujian tempatan
```
cd tests && npm install
node pbdku/uji-api.js   # API, kebenaran & Drive tiruan
node pbdku/uji-ui.js    # pelayar hujung-ke-hujung dengan PDF sebenar (pdf.js / pdf-lib)
```
