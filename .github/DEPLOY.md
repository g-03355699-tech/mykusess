# Deploy melalui GitHub Actions

> **Status (5 Dis 2026)**: aliran kerja ini ditulis pada 1 Dis 2026 dalam sesi awan dan disimpan ke `main` atas permintaan pengguna.
> Ia **belum pernah dijalankan**, dan rahsia di bawah mungkin belum dipasang. Senarai `apps` mendahului modul yang ditambah selepas itu:
> ID DELIMa, Jadualku, PdPcku, Punchku dan Koku **belum** termasuk. Deploy sebenar setakat ini dibuat dari PC (`clasp` + `firebase deploy`).

Aliran kerja `.github/workflows/deploy.yml` ("Deploy MyKUSESS") men-deploy API Apps Script (clasp) dan Firebase Hosting tanpa PC.
Ia **dijalankan secara manual sahaja**, daripada cabang `main`:

- **Komputer**: GitHub → repo → **Actions** → **Deploy MyKUSESS** → **Run workflow**.
- **Telefon**: app GitHub → repo → **Actions** → **Deploy MyKUSESS** → **Run workflow** (atau laman github.com dalam pelayar).

## Pilihan
| Pilihan | Maksud |
|---|---|
| `apps` | API yang di-deploy, dipisah koma: `sidia, pbdku, erelief, ebooking, warga, takwimku, kelasku`, atau `semua`. Kosong = tiada API. |
| `hosting` | Deploy Firebase Hosting (`mykusess.web.app`, termasuk salinan Guruku). |
| `ujian` | `api` (lalai, ±1 minit), `penuh` (API + pelayar, ±6 minit) atau `tiada`. Deploy dibatalkan jika ujian gagal. |
| `paksa` | Lihat "Keselamatan kod dalam editor" di bawah. Biarkan `false`. |

Urutan: ujian → API → hosting → semak versi hidup (GET `/exec` setiap API dan `config.js` setiap app mesti sama dengan repo).
Ringkasan dipaparkan dalam halaman larian (Summary).

## Keselamatan kod dalam editor
Sebelum `clasp push -f`, aliran kerja menarik kod yang ada dalam editor Apps Script dan menyemak bahawa kod itu sama dengan
**salah satu versi dalam sejarah git**. Jika tidak (kod disunting terus dalam editor), deploy dihentikan dan perbezaan dipaparkan,
supaya suntingan itu tidak hilang. Salin suntingan itu ke repo dahulu, atau jalankan semula dengan `paksa = true` untuk menimpanya.
Jika skop OAuth dalam `appsscript.json` berubah, amaran dipaparkan: buka editor skrip dan tekan **Run** sekali (fungsi `…Uji`).

## Rahsia (sekali sahaja)
GitHub → repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.

### `CLASPRC_JSON` (untuk API Apps Script)
1. Di PC: `npm i -g @google/clasp`, kemudian `clasp login` dengan akaun `g-03355699@moe-dl.edu.my` (akaun yang memiliki projek Apps Script).
2. Buka fail `~/.clasprc.json` (Windows: `C:\Users\<nama>\.clasprc.json`) dan salin **seluruh** kandungannya ke rahsia `CLASPRC_JSON`.
3. Fail ini memberi akses kepada skrip dan Drive akaun itu: jangan kongsi di tempat lain. Jika `clasp logout` dijalankan atau kata laluan
   ditukar, token ini mungkin tamat: ulang langkah 1–2.

### `FIREBASE_SERVICE_ACCOUNT` (untuk hosting)
1. Buka https://console.cloud.google.com/iam-admin/serviceaccounts?project=mykusess dengan akaun admin projek `mykusess`.
2. **Create service account**, cth nama `github-deploy`. Peranan: **Firebase Hosting Admin** dan **API Keys Viewer**.
3. Buka akaun itu → **Keys** → **Add key** → **Create new key** → **JSON**. Salin seluruh kandungan fail JSON ke rahsia
   `FIREBASE_SERVICE_ACCOUNT`, kemudian padam fail itu daripada peranti.
4. Jika penciptaan kunci disekat oleh dasar organisasi, penyelenggara Google Workspace perlu membenarkannya untuk projek ini.

Siapa sahaja yang boleh menulis ke repo boleh menjalankan aliran kerja ini dan menggunakan rahsia di atas.
