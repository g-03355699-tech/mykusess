# API Statistik MyKUSESS (Apps Script)

Portal MyKUSESS (https://mykusess.web.app) → **Admin → Statistik** memaparkan dua perkara:

1. **Penggunaan modul**: bilangan kali setiap modul dibuka dan bilangan pengguna berlainan setiap hari, mengikut peranan. Angka ini
   dikira oleh API setiap modul sendiri (fungsi `statistik` dalam `Kelasku.gs`, `Jadualku.gs`, `Erelief.gs`, `Ebooking.gs`,
   `Warga.gs`, `Takwimku.gs`, `Delima.gs`, `Pbdku.gs`, `Sidia.gs`). **Skrip dalam folder ini tidak terlibat.**
2. **Firestore dan Hosting**: bilangan bacaan, tulisan dan pemadaman Firestore projek Firebase `mykusess` setiap hari berbanding had
   percuma harian, dan bait yang dihantar oleh Firebase Hosting. Angka ini disimpan oleh Google dalam **Cloud Monitoring** (bukan
   dalam Firestore), jadi pelayar tidak boleh membacanya. `Statistik.gs` mengambilnya dengan kebenaran akaun yang men-deploy-nya.

| Perkara | Nilai |
|---|---|
| Fail | `apps-script/statistik/Statistik.gs`, `apps-script/statistik/appsscript.json` |
| Script ID | `1IcId0-56ItO9OYio9Y_6WREv8h0WgZx_VKS5A7gbnEZTTXmRGQr7FrI1` |
| Editor | https://script.google.com/d/1IcId0-56ItO9OYio9Y_6WREv8h0WgZx_VKS5A7gbnEZTTXmRGQr7FrI1/edit |
| ID deployment | `AKfycbz9RM6HXSjdZ0eHOLtm--K78DtZ1Tax0zVdF1NPraDnK6C7PWemQuN0tlJY0VVksyqnNg` |
| URL `/exec` | `public/config.js` → `STATISTIK_CFG.apiUrl` |
| Projek dipantau | `mykusess` (`ST_PROJEK`). Guruku (`hadirkusess`) dan Wardenku berada dalam projek lain dan **tidak** dikira |
| Skop | `monitoring.read` (baca metrik sahaja), `script.external_request`, `userinfo.email` |

Skrip ini **tidak** membuka Firestore, Google Sheet atau Drive dan tidak menyimpan apa-apa selain cache jawapan 10 minit.

## Persediaan (sekali sahaja)
Dua akaun terlibat: skrip ini dimiliki oleh **`g-03355699@moe-dl.edu.my`** (akaun DELIMa, sama seperti API modul lain) dan berjalan
sebagai akaun itu; projek Firebase `mykusess` dimiliki oleh **`ibrahim.kadri@kusess.edu.my`**. Selagi persediaan belum lengkap, portal
memaparkan kad "Belum sedia" dengan petunjuk.

1. Buka editor skrip (pautan di atas) dengan akaun **pemilik skrip** (`g-03355699@moe-dl.edu.my`). Akaun lain tidak akan menjumpai fail itu.
2. Pilih fungsi **`statistikUji`** dan tekan **Run**. Dalam tetingkap kebenaran, benarkan **semua** akses.
3. Baca log (Execution log):
   - `SEDIA. Metrik: …` diikuti angka tujuh hari terakhir → selesai.
   - `BELUM SEDIA (kod …)` → baris `APA PERLU DIBUAT` menyatakan langkahnya, dan `PAUTAN` (jika ada) membuka halaman yang betul.
     Punca biasa:
     | Log | Apa perlu dibuat |
     |---|---|
     | Cloud Monitoring API belum dihidupkan | Buka pautan dalam log, tekan **Enable**, tunggu seminit, Run sekali lagi |
     | Kebenaran membaca metrik belum diberi | Run `statistikUji` sekali lagi dan benarkan semua akses |
     | Akaun skrip belum diberi kebenaran pada projek `mykusess` | Dengan akaun **pemilik projek Firebase**: https://console.cloud.google.com/iam-admin/iam?project=mykusess → **Grant access** → emel akaun skrip → dua peranan: **Monitoring Viewer** dan **Service Usage Consumer** → Save. Tunggu seminit, Run sekali lagi |
     | Projek tidak dijumpai | Skrip di-deploy dengan akaun yang bukan pemilik projek Firebase itu |
4. Kembali ke portal → Admin → Statistik → **Muat semula**.

Skrip memanggil Cloud Monitoring dengan pengepala `X-Goog-User-Project: mykusess`, supaya API itu hanya perlu hidup dalam projek
`mykusess` (bukan dalam projek Cloud tersembunyi skrip). Jika akaun tidak dibenarkan memakai projek itu sebagai projek kuota
(tiada peranan Service Usage Consumer), cubaan kedua dibuat tanpa pengepala itu; jika itu juga gagal, penolakan pertama yang
dilaporkan. (v1.0.0 melaporkan ralat cubaan kedua: "Cloud Monitoring API has not been used in project 542079212138", iaitu projek
tersembunyi skrip yang tidak boleh dibuka. Pautan itu boleh diabaikan.)

## API
`doPost {fn, args, idToken}` → `{ok, data}` / `{ok:false, error}`. Hanya admin MyKUSESS (`ST_ADMIN_EMEL`) dengan token ID Firebase.
Akaun lain mendapat `TIADA_AKSES:`. `doGet` memulangkan `{ok, app, versi}`.

| Fungsi | Pulangan |
|---|---|
| `firestore(segar)` | `{sedia: true, versi, projek, kini, had, kuota, hari, metrik, lewatMinit}` atau `{sedia: false, ralat: {kod, mesej, petunjuk, pautan}}`. `segar === true` melangkau cache |

- `hari`: 31 hari terakhir mengikut **waktu Malaysia**, terbaharu dahulu: `{t: 'yyyy-MM-dd', baca, tulis, padam, hosting (bait)}`.
- `kuota`: jumlah sejak had harian ditetapkan semula, iaitu **tengah malam waktu Pasifik (AS)**, kira-kira 3 atau 4 petang waktu
  Malaysia: `{mula, setSemula, baca, tulis, padam}`. Inilah angka yang dibandingkan dengan had; ia tidak sama dengan jumlah "hari ini"
  waktu Malaysia.
- `had`: `ST_HAD` = 50 000 bacaan, 20 000 tulisan, 20 000 pemadaman sehari (pelan percuma Spark). Ubah `ST_HAD` jika pelan bertukar.
- Metrik (`ST_METRIK`): `firestore.googleapis.com/document/read_ops_count`, `write_ops_count`, `delete_ops_count`, dengan nama lama
  (`read_count` dsb.) sebagai sandaran; `firebasehosting.googleapis.com/network/sent_bytes_count` untuk Hosting (pilihan: jika tiada,
  lajur Hosting kosong tanpa ralat). `metrik` dalam jawapan menyatakan nama yang dipakai.
- Siri diambil sejam sekali (sejajar dengan jam UTC) bagi 31 hari, dan seminit sekali bagi jam semasa. Metrik Google sendiri lewat
  beberapa minit (`lewatMinit`), jadi angka ini ialah anggaran yang sangat hampir, bukan bil rasmi. Angka rasmi: Firebase Console →
  Firestore → Usage.

## Kiraan penggunaan dalam setiap modul
Blok `Statistik penggunaan` di hujung setiap `.gs` modul (sama dalam semua modul; **modul baharu mesti menyalinnya**):

- `doPost` memanggil `stPanggilan_(fn, hasil)` selepas panggilan berjaya. Hanya `muatAwal` (SiDIA: `getBootstrap`) dikira, iaitu
  **satu bukaan app**. Panggilan lain tidak dikira.
- `stCatat_(peranan, emel)` menyimpan Script Property `ST_<yyyy-MM-dd>` (waktu Malaysia) = `{b: {PERANAN: bukaan}, u: {PERANAN:
  pengguna}, s: {PERANAN: 'cincangan …'}}`. `s` ialah cincangan 5 aksara bagi tarikh + emel, hanya supaya orang yang sama tidak dikira
  dua kali pada hari itu; ia dibuang apabila hari bertukar. **Tiada emel, nama atau rekod disimpan.**
- Pelawat tanpa log masuk (Takwimku, ID DELIMa) dikira sebagai bukaan sahaja, bukan pengguna.
- Kiraan disimpan 40 hari (`ST_SIMPAN_HARI`). Kegagalan mengira tidak pernah menggagalkan panggilan asal (cuba-tangkap; kunci
  `tryLock(800)`: jika sibuk, bukaan itu tidak dikira).
- `statistik()` (admin tetap modul itu sahaja) → `{modul, versi, hariIni, hari: [{t, buka, pengguna}]}`.
- "Pengguna" dikira bagi setiap modul dan setiap peranan secara berasingan: seorang guru yang membuka tiga modul dikira sekali dalam
  setiap modul itu. Kiraan bermula pada hari versi ini di-deploy; tiada sejarah sebelum itu.

## Ujian
```
cd tests && node statistik/uji-api.js     # Cloud Monitoring tiruan: tests/statistik/mock-gas.js
node portal/uji-ui.js                     # blok "Admin → Statistik"
```

## Deploy
```
cd apps-script/statistik
clasp push -f
clasp deploy -i AKfycbz9RM6HXSjdZ0eHOLtm--K78DtZ1Tax0zVdF1NPraDnK6C7PWemQuN0tlJY0VVksyqnNg -d "Statistik API vX.Y.Z"
```
Jika skop dalam `appsscript.json` berubah, `statistikUji` mesti dijalankan semula dalam editor.
