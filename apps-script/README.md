# Apps Script — Permohonan Ganti Kad MyKUSESS

Backend borang **Ganti Kad** dalam MyKUSESS.

- Murid dicari dalam tab **Users** (Google Sheet *Sistem Outing dan Pulang Bermalam*) melalui lajur **Emel** (ID DELIMa).
- Permohonan direkod dalam tab **Permohonan Kad** (dicipta automatik, di hujung; tab lain tidak disentuh).
- Resit disimpan dalam folder Drive **MyKUSESS - Resit Ganti Kad** (dicipta automatik dalam Drive pemilik skrip).
- E-mel notifikasi kepada `KAD_EMEL_NOTIFIKASI` bagi setiap permohonan baharu.
- Tindakan admin (senarai, status, lihat resit) disahkan dengan token log masuk Google MyKUSESS (emel dalam `KAD_ADMIN`).

## Pasang (sekali sahaja)
1. Guna akaun Google yang boleh **edit** Google Sheet e-Outing dan boleh deploy Web App kepada *Anyone*
   (akaun yang sama dengan Apps Script Wardenku).
2. [script.google.com](https://script.google.com) → **New project** → namakan `MyKUSESS Kad`.
3. Tampal kandungan `KadMyKusess.gs` ke `Code.gs`.
4. ⚙️ Project Settings → tandakan *Show "appsscript.json"* → gantikan dengan `appsscript.json` folder ini.
5. Pilih fungsi **`kadUjiAkses`** → **Run** → benarkan akses. Log memaparkan tab, lajur dan URL folder resit.
6. **Deploy → New deployment → Web app** → *Execute as:* **Me** → *Who has access:* **Anyone** → Deploy.
7. Salin URL `/exec` → MyKUSESS → **Admin → Permohonan Kad → Tetapan** → tampal, isi arahan bayaran → **Simpan tetapan**.
8. Jika jubin belum ada: Admin → Permohonan Kad → **Tambah jubin**.

## Kemas kini skrip
Deploy → **Manage deployments** → ✏️ → Version: **New version** → Deploy (URL kekal sama).

## Tetapan dalam skrip
| Pemalar | Maksud |
|---|---|
| `KAD_YURAN` | Bayaran (RM) |
| `KAD_FOLDER_RESIT` | ID folder Drive tertentu (kosong = auto) |
| `KAD_ADMIN` | Emel admin (samakan dgn `firestore.rules`) |
| `KAD_EMEL_NOTIFIKASI` | Penerima e-mel notifikasi (`[]` = tiada) |
| `KAD_SEBAB`, `KAD_STATUS` | Pilihan sebab & status |
