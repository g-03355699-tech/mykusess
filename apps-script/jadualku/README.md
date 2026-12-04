# API Jadualku (Apps Script)

Jadualku ialah modul MyKUSESS yang memaparkan **jadual waktu guru, kelas dan bilik** (serta jadual induk) sebagai PDF: antara muka
di `public/jadualku/` (https://mykusess.web.app/jadualku/). Semua jadual ialah fail PDF dalam **satu folder Google Drive**; jenis
setiap jadual dikenali daripada **nama fail**. `Jadualku.gs` menentukan siapa pengguna itu (guru atau murid), menyenaraikan jadual
yang boleh dilihatnya dan menghidangkan PDF.

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: guru (nama dalam `UsersGuru`) dan murid (Kelas, Tahap/Tgkt atau nama dalam `Users`) bertanda TPS mendapat `peranan: 'TIADA'`, `sebab: 'PINDAH'`. Guru TPS tidak disenaraikan sebagai "guru tanpa jadual". Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

| Data | Lokasi | Pemalar / tetapan |
|---|---|---|
| Jadual waktu (PDF, dibaca sahaja) | Satu folder Google Drive; subfolder satu aras turut diimbas | tetapan `folder` (admin: tab Admin); lalai `JW_FOLDER` (kosong) |
| Guru, murid (dibaca sahaja) | Google Sheet rekod sekolah `167l6bqv…` ("DataKehadiran"), tab **UsersGuru** dan **Users** | `JW_SPREADSHEET_ID`, `JW_TAB_GURU`, `JW_TAB_MURID` |
| Tetapan | Script Properties `JW_TETAPAN` | `JW_TETAPAN_LALAI` |

Skrip ini **tidak menulis** ke Sheet atau Drive (ujian API menolak sebarang kaedah tulis dalam `Jadualku.gs`). Skop OAuth:
`drive.readonly` dan `spreadsheets`. Skop Sheet terpaksa penuh: `SpreadsheetApp.openById` **menolak** `spreadsheets.readonly`
("Specified permissions are not sufficient to call SpreadsheetApp.openById"). v1.0.0 memakai readonly, jadi senarai guru dan murid
tidak dapat dibaca langsung: hanya admin dapat masuk dan semua fail guru ditanda tiada padanan. Dibetulkan dalam v1.0.1.
Jangan tukar skop tanpa menyemak baris "Authorization" setiap kaedah dalam rujukan rasmi Apps Script.

## Nama fail → jenis jadual
Bentuk nama fail sebenar (tangkapan skrin pengguna, 2 Dis 2026): `2026 V4.16 4 NILAM DLP.pdf`,
`2026 V4.16 ADLIN FARAHIN BINTI ABU KHIR.pdf`, `2026 V4.16 AYU DALILA BT KASIM.pdf`.

1. **Awalan versi** `<tahun> V<versi>` (`huraiNama_`): **versi semasa** = versi terkini (`bandingVersi_`: tahun dahulu, kemudian
   setiap bahagian nombor, jadi 2027 V1.00 lebih baharu daripada 2026 V4.16, dan V4.16 daripada V4.9), atau versi yang dipilih admin
   (tetapan `versi`). Fail tanpa awalan versi muncul dalam setiap versi.
   **Versi lama untuk rujukan** (v1.2.0): pengguna boleh memilih versi yang LEBIH LAMA daripada versi semasa (`versiBoleh_`, tetapan
   `versiLama`: `semua` = guru dan murid, `guru`, `tiada`; admin sentiasa melihat semua versi). Versi yang lebih baharu daripada versi
   semasa (cth jadual tahun depan yang sudah dimuat naik tetapi belum dipaparkan) tidak ditawarkan atau dihidangkan kepada pengguna
   lain. Dalam versi lama peraturan yang sama terpakai: murid kelas sahaja, jadual yang disorok tetap disorok, tiada tanda Baharu.
2. **Jenis** (`kelaskan_`), mengikut susunan:
   | Susunan | Syarat pada nama (selepas awalan versi) | Jenis |
   |---|---|---|
   | 1 | Admin menetapkan jenis fail itu (tetapan `jenis`) | guru / kelas / bilik / induk |
   | 2 | Mengandungi `INDUK`, `MASTER` atau `KESELURUHAN` | induk |
   | 3 | Bermula dengan tingkatan 1–6: `4 NILAM DLP`, `T4 NILAM`, `4NILAM` (`kelasNama_`) | kelas |
   | 4 | Sama dengan nama seorang guru dalam UsersGuru (`kunciNama_`: `BT` = `BINTI`, `B` = `BIN`, `A/L` = `AL`) | guru |
   | 5 | Mengandungi kata bilik: `MAKMAL`, `BILIK`, `DEWAN`, `BENGKEL`, `PUSAT`, `SURAU`, … (`JW_KATA_BILIK`) | bilik |
   | 6 | Nama orang: mengandungi `BIN`, `BINTI`, `A/L`, `A/P`, `ANAK` | guru |
   | 7 | Padanan longgar dengan seorang guru sahaja (`padanGuru_`: perkataan inti yang sama, tanpa BIN / BINTI / gelaran) | guru |
   | 8 | Selainnya | bilik (**diteka**: admin menyemaknya dalam tab Admin) |
3. **"Jadual saya"**: fail guru yang dipadankan dengan baris UsersGuru guru itu (padanan tepat, longgar, atau tetapan `milik` oleh
   admin). Fail guru tanpa padanan tetap boleh dicari oleh semua guru, tetapi tidak muncul sebagai "Jadual saya" sesiapa.
4. **"Kelas saya"** (murid, `kelasSaya_`): tingkatan daripada lajur `Tahap/Tgkt` (`T4`, `4`, `TINGKATAN 4`; nilai seperti `T5 [2024]`
   dan `TPS` bukan tingkatan semasa) dan nama kelas daripada lajur `Kelas`. Nama kelas mesti sama dengan fail; jika tiada, satu-satunya
   kelas tingkatan itu yang perkataan pertamanya sama diguna (`NILAM` → `4 NILAM DLP`).
5. Dua fail bagi jadual yang sama (cth salinan): yang diubah paling akhir dikekalkan.
6. **Disorok** (tetapan `sorok`, v1.1.0): jadual yang admin pilih untuk tidak dipaparkan. Jenisnya tetap dikenali (butir `sorok: true`),
   tetapi ia tidak dihantar kepada guru atau murid (senarai dan kandungan fail), bukan "Jadual saya" / "Kelas saya" sesiapa, dan tidak
   dikira dalam tanda Baharu atau tarikh kemas kini. Admin melihatnya dalam `semakan.fail` dan masih boleh membukanya.

## Siapa boleh apa
Setiap panggilan mesti membawa token ID Firebase (log masuk Google). Tiada fungsi awam.

| Siapa | Dikenali melalui | Boleh |
|---|---|---|
| Guru | Emel pada satu baris tab UsersGuru (ID DELIMa atau emel lain pada baris itu) | Semua jadual: guru, kelas, bilik, induk |
| Admin MyKUSESS | `JW_ADMIN_EMEL` | + `simpanTetapan`, `tetapan` dan `semakan` dalam `muatAwal`; boleh membuka jadual yang disorok |
| Murid | ID DELIMa dalam lajur emel tab Users | Jadual **kelas** sahaja: semua kelas, atau kelas sendiri sahaja (tetapan `lihat`) |
| Akaun lain | — | Tiada data (`peranan: TIADA`) |

- Guru disemak dahulu, kemudian murid. Emel yang muncul pada baris guru yang berlainan (cth emel pejabat) bukan akaun peribadi.
- Bekas murid dan murid tanpa tingkatan semasa dikenali sebagai MURID tanpa "Kelas saya": mereka melihat senarai kelas jika
  `lihat` = `semua`, dan tiada apa-apa jika `lihat` = `sendiri`.
- **`bolehLihat_`** ialah satu-satunya pintu: `muatAwal` (senarai) dan `fail` (kandungan PDF) kedua-duanya melaluinya. Murid tidak
  boleh mengambil jadual guru, bilik atau induk walaupun mengetahui id fail Drive. Jangan hidangkan fail tanpa melalui fungsi ini.
- `fail(id, versi?)` hanya menghidang id yang ada dalam senarai folder jadual, dalam versi semasa atau versi lama yang dibenarkan, ≤ 15 MB.

## Tetapan (`JW_TETAPAN`, admin: tab Admin)
| Kunci | Nilai | Lalai |
|---|---|---|
| `folder` | id folder Drive (admin menampal pautan folder) | kosong: "Folder jadual waktu belum ditetapkan" |
| `lihat` | `semua` (murid melihat semua kelas) atau `sendiri` (kelas sendiri sahaja) | `semua` |
| `versi` | versi semasa: `auto` (versi terkini) atau cth `2026 V4.16` | `auto` |
| `versiLama` | siapa boleh merujuk versi yang lebih lama: `semua`, `guru` atau `tiada` | `semua` |
| `tahunMurid` | tahun jadual tertinggi yang dipaparkan kepada **murid** (v1.3.0). Jadual tahun selepasnya dipaparkan kepada guru sahaja; murid kekal pada versi terkini dalam had ini. Buka tahun baharu selepas tab `Users` dikemas kini. Julat: 2026 hingga tahun kalendar + 1 | `2026` |
| `kuasa` | tarikh berkuat kuasa `yyyy-MM-dd` (pilihan; dipaparkan di bahagian atas) | kosong |
| `makluman` | teks ringkas di bahagian atas (≤ 300 aksara) | kosong |
| `jenis` | `{kunci nama fail: jenis}`: jenis yang ditetapkan admin | `{}` |
| `milik` | `{kunci nama fail: nama guru}`: fail itu "Jadual saya" guru tersebut | `{}` |
| `sorok` | `{kunci nama fail: 1}`: jadual yang tidak dipaparkan kepada sesiapa (tab Admin → Jadual yang disorok) | `{}` |

Kunci nama fail = nama selepas awalan versi (`kunciNama_`), jadi tetapan `jenis`, `milik` dan `sorok` kekal apabila versi baharu dimuat
naik. Tetapan v1.0 yang menyimpan jenis `sorok` dibaca sebagai senarai `sorok` (`kemasTetapan_`).

## Cache
| Apa | Tempoh | Nota |
|---|---|---|
| Senarai fail folder (`jw_fail_v1`) | 5 minit (ralat: 1 minit) | Butang Muat semula membaca semula, paling kerap sekali seminit; dipecah melalui `cacheSimpan_` |
| Senarai guru (`jw_guru_v1`) | 6 jam | Emel tidak dikenali → UsersGuru dibaca semula, paling kerap sekali seminit; admin Muat semula → dibaca semula |
| Murid mengikut emel (`jw_m_<cincang>`) | 6 jam jika dikenali, 2 minit jika tidak | Hanya lajur emel tab Users dibaca; baris yang sepadan sahaja dibaca penuh |
| Token | hingga tamat tempoh (≤ sejam) | |

Murid yang bertukar kelas dalam tab Users melihat kelas lamanya sebagai "Kelas saya" sehingga 6 jam.
Tanda **Baharu** = fail diubah dalam 7 hari (`JW_HARI_BAHARU`), selagi itu bukan lebih separuh daripada semua fail (versi baharu yang
dimuat naik sekali gus tidak menandakan semuanya).

## Sheet sekolah tidak dapat dibaca
Jika tab UsersGuru tidak dapat dibaca (kebenaran skrip, Sheet tidak dikongsi dengan akaun deploy): guru dan murid mendapat
`peranan: TIADA` / `SEMAK_GAGAL`; admin (dikenali melalui `JW_ADMIN_EMEL`, tanpa Sheet) tetap masuk dan menerima `amaran` dengan
tindakan yang perlu (`amaranGuru_`), juga dalam `semakan.ralatGuru`. Dalam keadaan itu `semakan.fail[].padan` kekal `true`
(padanan tidak diketahui), supaya tab Admin tidak menyenaraikan setiap fail guru sebagai "perlu semakan".

## Fungsi API
`muatAwal(segar?, versi?)`, `fail(id, versi?)`, `simpanTetapan(t)`. `versi` = versi lain yang hendak dilihat; diabaikan (versi semasa
dipulangkan) jika pengguna tidak dibenarkan. `fail` tanpa `versi` hanya menghidang fail versi semasa: id fail versi lama mesti disertai
versinya. `muatAwal` memulangkan `versiJadual`, `versiSemasa`, `versiAda` (yang boleh dipilih pengguna itu) dan `versiLama`.
`semakan` (admin) sentiasa bagi versi semasa.

`peranan()` (v1.4.1) dipanggil oleh **portal MyKUSESS**, bukan oleh antara muka Jadualku: ia memulangkan
`{peranan: 'GURU' | 'MURID' | 'LAIN', nama, sebab}` bagi akaun yang log masuk (`siapa_()`; `LAIN` = tiada dalam UsersGuru atau Users,
bertanda TPS, emel peribadi pada baris guru atau murid (sebab `DOMAIN`: hanya `moe-dl.edu.my` dan `kusess.edu.my` dikira, v1.4.2), atau
senarai tidak dapat disemak). Portal memakainya untuk memilih jubin yang dipaparkan di halaman Utama. Ia tidak
membaca jadual, tidak memulangkan emel dan tidak dikira dalam statistik.

## Projek semasa
- Editor: https://script.google.com/d/1qfFECvC23JL6Lpfpm62Xuad9o_1O5EqOOjjkDR4IjJtCu5ujhT8jQjx_/edit (`.clasp.json`)
- Web app: deployment `AKfycbyKTx4dzcv3aquqxtm7FgQ6F-s_On1GwhX5E2KuLtW8fXsU1A9kMG2uCdwpmiA4MgvF3A` (sudah dalam `public/jadualku/config.js`)

## Pasang (sekali sahaja)
Akaun yang deploy mesti boleh **membuka** Google Sheet `167l6bqv…` dan folder jadual (akses lihat sahaja sudah cukup).
1. `clasp create --type standalone --title "MyKUSESS Jadualku API"` (simpan `appsscript.json` folder ini dahulu),
   `clasp push -f`, `clasp deploy -d "Jadualku API v1.0.0"`. (Sudah dibuat pada 2 Dis 2026.)
2. Dalam editor, jalankan fungsi **`jadualkuUji`** → benarkan akses. Selagi belum, URL `/exec` menjawab 403 dan app memaparkan
   "Tiada sambungan ke pelayan Jadualku" / "belum dibenarkan". **Ulang langkah ini setiap kali skop dalam `appsscript.json`
   berubah** (v1.0.1 menukar skop Sheet): kebenaran lama tidak meliputi skop baharu. Sejak "granular OAuth consent", Run dalam editor
   **tidak** meminta kebenaran bagi skop yang baru ditambah: skrip berjalan dengan kebenaran lama dan panggilan itu gagal dengan
   "You do not have permission to call …" (berlaku pada v1.0.1). Sebab itu `jadualkuUji` bermula dengan `mintaKebenaran_`
   (`ScriptApp.requireAllScopes`; pautan kebenaran juga dilog). Jalan terakhir: buang akses "MyKUSESS Jadualku API" di
   https://myaccount.google.com/permissions, kemudian Run semula.
3. MyKUSESS → **Admin → Jubin → Tambah jubin Jadualku**.
4. Buka Jadualku sebagai admin → tab **Admin** → tampal **pautan folder Google Drive** jadual waktu → **Simpan tetapan**.
5. Jalankan `jadualkuUji` sekali lagi dan semak log: bilangan fail mengikut jenis, fail guru yang tidak sama dengan UsersGuru, guru
   tanpa jadual, dan kelas murid tanpa fail jadual yang sepadan.

Kemas kini skrip: `clasp push -f` → `clasp deploy -i <deploymentId> -d "…"` (URL kekal sama).

## Ujian tempatan
```
cd tests && npm install
node jadualku/uji-api.js   # akses guru / murid / akaun lain, pengelasan nama fail, versi, tetapan admin, cache, dibaca sahaja
node jadualku/uji-ui.js    # pelayar hujung-ke-hujung: guru, murid (telefon), admin, pemapar PDF.js, jubin portal
```
Folder dan PDF ujian: `tests/jadualku/mock-gas.js` (`FAIL_UJI`, `pdfKecil`).
