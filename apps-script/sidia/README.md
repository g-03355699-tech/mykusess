# API SiDIA (Apps Script) — untuk SiDIA edisi Firebase

SiDIA kini berjalan di **Firebase**: antara muka di `public/sidia/` (Firebase Hosting,
https://mykusess.web.app/sidia/) dan log masuk melalui **Firebase Authentication (Google)**.
Data kekal dalam **Google Sheet SiDIA yang sama** (`13MwxgUaWbBmWaxJuB9vRFFoJKllOFoPtYSEHeBfsu9s`).

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `getBootstrap` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: guru yang NAMANYA dalam `UsersGuru` mengandungi perkataan TPS ditolak sepenuhnya (`tolakGuruLuar_`, `akaunGuru_`), apa jua domain emelnya; emel dalam tab PENGGUNA atau senarai admin tambahan tetap diutamakan. Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

`Sidia.gs` ialah API JSON nipis antara Firebase dan Google Sheet itu — corak yang sama dengan
`../KadMyKusess.gs`. Ia projek Apps Script **berasingan (standalone)**; skrip lama yang terikat pada
Sheet (menu *SiDIA › Mula di sini*, wizard murid) tidak disentuh dan masih boleh digunakan.

## Siapa boleh masuk
| Keadaan | Hasil |
|---|---|
| Bukan akaun `@moe-dl.edu.my` / `@kusess.edu.my`, atau token Firebase tidak sah | Ditolak |
| Emel dalam `SIDIA_ADMIN_EMEL` (admin tetap) atau **admin tambahan** | Admin, tanpa PIN |
| Emel ada dalam tab **PENGGUNA** (Sheet SiDIA) | Nama & peranan daripada tab itu, tanpa PIN |
| Tab PENGGUNA berisi, emel tiada | Ditolak |
| **Akaun guru**: emel dalam tab **UsersGuru** (sheet guru `167l6bqv-…`) | Terus masuk **tanpa PIN**; pilih peranan Guru / Guru Disiplin / Warden |
| `g-…@moe-dl.edu.my` yang **tiada** dalam UsersGuru (guru sekolah lain) | **Ditolak sepenuhnya** dengan amaran "bukan warga sekolah"; tiada laluan PIN |
| **Akaun murid**: `m-…@moe-dl.edu.my` | Pilih Pengawas / Majlis Tertinggi + **PIN** (tab TETAPAN). Tidak boleh guna PIN Admin |
| Akaun lain (cth `@kusess.edu.my` yang tiada dalam UsersGuru) | Peranan + PIN, seperti dahulu |

- **Admin tambahan**: admin menambah/membuang emel dalam web app (**Admin › Akaun admin**). Disimpan dalam
  tab TETAPAN › `EMEL_ADMIN` (pisah dengan koma). Hanya akaun domain dibenarkan, bukan akaun murid; maksimum 30.
  Admin tetap hanya boleh diubah dalam skrip.
- Peranan pilihan sendiri (termasuk Guru Disiplin) **tidak** memberi kuasa admin. Menu Admin dibuka dengan
  PIN Admin, atau oleh emel dalam `SIDIA_ADMIN_EMEL` / peranan admin dalam tab PENGGUNA.
- `moe-dl.edu.my` ialah domain semua sekolah KPM, jadi akaun `g-…` hanya diterima jika emelnya ada dalam tab
  UsersGuru (atau disenaraikan secara jelas dalam tab PENGGUNA / Akaun admin). Guru baharu: tambah emelnya dalam
  tab UsersGuru; berkuat kuasa dalam 5 minit (cache).
- Tab UsersGuru: semua emel dalam tab itu dikira (mana-mana lajur), nama daripada lajur "Nama".
  Akaun yang deploy skrip mesti boleh **melihat** sheet guru. Jika tidak, **semua akaun `g-…` ditolak** (selamat
  secara lalai, mesej "senarai guru tidak dapat disemak") dan emel `@kusess.edu.my` jatuh ke mod PIN; ralat
  dipaparkan dalam Admin › Sistem dan log `sidiaUji`.
- 10 PIN salah → akaun itu disekat 15 minit. Peranan yang PIN-nya kosong tidak boleh dimasuki.
- Emel pelapor dalam tab REKOD diisi daripada akaun Google yang disahkan pelayan.

## Projek semasa
- Editor: https://script.google.com/d/1uZgvLtoyTeYqWQmUqrwT50fSqCRRtH_kwONeo2OESYKXe0gEEi-f7amY/edit (akaun `g-03355699@moe-dl.edu.my`, `.clasp.json`)
- Web app: deployment `AKfycbyE4OkW0NrLem04fUJh-84sSRJo3ACFsPzhFeFXwN_U0cy4ClqHF_RFRk-NlDL6iNDM` (sudah dalam `public/sidia/config.js`)
- Kemas kini: `clasp push -f` → `clasp deploy -i AKfycbyE4OkW0NrLem04fUJh-84sSRJo3ACFsPzhFeFXwN_U0cy4ClqHF_RFRk-NlDL6iNDM -d "…"`

## Pasang (sekali sahaja)
Guna akaun Google yang boleh **edit** Google Sheet SiDIA.

**Dengan clasp** (dari folder ini):
```
clasp create --type standalone --title "SiDIA MyKUSESS API"   # simpan appsscript.json folder ini dahulu
clasp push -f
clasp deploy -d "SiDIA API v2.0.0"
```
**Atau manual:** [script.google.com](https://script.google.com) → New project → tampal `Sidia.gs` →
⚙️ Project Settings → *Show "appsscript.json"* → gantikan dengan `appsscript.json` folder ini →
**Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone**.

Kemudian:
1. Dalam editor, pilih fungsi **`sidiaUji`** → **Run** → benarkan akses. Log memaparkan nama Sheet,
   bilangan murid/rekod dan sama ada PIN sudah ditetapkan.
2. Salin URL `/exec` ke `public/sidia/config.js` (`SIDIA_CFG.apiUrl`) → `firebase deploy --only hosting`.
3. MyKUSESS → **Admin → Jubin → Tukar ke SiDIA Firebase**.
4. Selepas semua pengguna berpindah: arkibkan deployment web app SiDIA lama (yang hanya guna PIN).

## Kemas kini skrip
`clasp push -f` kemudian `clasp deploy -i <deploymentId> -d "…"` (URL kekal sama), atau
Deploy → Manage deployments → ✏️ → New version.

## Tetapan dalam skrip
| Pemalar | Maksud |
|---|---|
| `SIDIA_SPREADSHEET_ID` | Google Sheet SiDIA |
| `SIDIA_DOMAIN` | Domain akaun Google dibenarkan (samakan dengan `public/sidia/config.js`) |
| `SIDIA_ADMIN_EMEL` | Admin tetap (samakan dengan `firestore.rules` & `public/config.js`) |
| `SIDIA_GURU_SPREADSHEET_ID`, `SIDIA_GURU_TAB` | Sheet guru & tab senarai emel guru (UsersGuru) |
| `SIDIA_NAMA_SEKOLAH` | Nama sekolah dalam amaran jika TETAPAN › NAMA_SEKOLAH kosong |
| `SIDIA_PERANAN_GURU` | Peranan yang boleh dipilih akaun guru |
| `SIDIA_HAD_CUBAAN_PIN`, `SIDIA_TEMPOH_SEKAT` | Sekatan cubaan PIN |
| `SIDIA_VERSION` | Samakan dengan `SIDIA_CFG.versi` |

## Ujian tempatan
```
cd tests && npm install
node sidia/uji-api.js   # API + pengesahan token, dengan Google tiruan
node sidia/uji-ui.js    # pelayar (Edge/Chrome) hujung-ke-hujung; tangkapan skrin dalam tests/out/
```
