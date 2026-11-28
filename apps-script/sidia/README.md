# API SiDIA (Apps Script) — untuk SiDIA edisi Firebase

SiDIA kini berjalan di **Firebase**: antara muka di `public/sidia/` (Firebase Hosting,
https://mykusess.web.app/sidia/) dan log masuk melalui **Firebase Authentication (Google)**.
Data kekal dalam **Google Sheet SiDIA yang sama** (`13MwxgUaWbBmWaxJuB9vRFFoJKllOFoPtYSEHeBfsu9s`).

`Sidia.gs` ialah API JSON nipis antara Firebase dan Google Sheet itu — corak yang sama dengan
`../KadMyKusess.gs`. Ia projek Apps Script **berasingan (standalone)**; skrip lama yang terikat pada
Sheet (menu *SiDIA › Mula di sini*, wizard murid) tidak disentuh dan masih boleh digunakan.

## Siapa boleh masuk
| Keadaan | Hasil |
|---|---|
| Bukan akaun `@moe-dl.edu.my` / `@kusess.edu.my`, atau token Firebase tidak sah | Ditolak |
| Emel dalam `SIDIA_ADMIN_EMEL` | Admin, tanpa PIN |
| Emel ada dalam tab **PENGGUNA** | Nama & peranan daripada tab itu, tanpa PIN |
| Tab PENGGUNA berisi, emel tiada | Ditolak |
| Tab PENGGUNA kosong | Pilih peranan + **PIN** kumpulan (tab TETAPAN), seperti dahulu |
| Akaun murid DELIMa (`m-…@moe-dl.edu.my`) dalam mod PIN | Pengawas / Majlis Tertinggi sahaja; tidak boleh guna PIN Admin |

`moe-dl.edu.my` ialah domain semua sekolah KPM, jadi PIN (atau tab PENGGUNA) **wajib**: peranan yang
PIN-nya kosong tidak boleh dimasuki. 10 PIN salah → akaun itu disekat 15 minit.
Emel pelapor dalam tab REKOD kini diisi daripada akaun Google yang disahkan pelayan.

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
| `SIDIA_HAD_CUBAAN_PIN`, `SIDIA_TEMPOH_SEKAT` | Sekatan cubaan PIN |
| `SIDIA_VERSION` | Samakan dengan `SIDIA_CFG.versi` |

## Ujian tempatan
```
cd tests && npm install
node sidia/uji-api.js   # API + pengesahan token, dengan Google tiruan
node sidia/uji-ui.js    # pelayar (Edge/Chrome) hujung-ke-hujung; tangkapan skrin dalam tests/out/
```
