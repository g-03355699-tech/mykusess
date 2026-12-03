# API e-Outing (Apps Script): rekod outing dan balik bermalam

`Eouting.gs` membekalkan data untuk **tab Rekod** dalam portal Murid & Ibu Bapa Wardenku (jubin **e-Outing** MyKUSESS,
https://mykusess.web.app/wardenku/?buka=rekod). Rekod dibaca terus daripada tab **Kehadiran** Google Sheet e-Outing; tiada apa-apa
disalin atau ditulis.

Skrip ini **berasingan daripada Apps Script Wardenku** (permohonan, makluman, analisis). Ia milik akaun MyKUSESS
(`g-03355699@moe-dl.edu.my`) dan di-deploy dengan clasp seperti API MyKUSESS lain, supaya tab Rekod boleh ditambah tanpa menyentuh
skrip Wardenku yang sedang berjalan. Antara mukanya pula berada dalam repo Wardenku (`public/index.html`, pemalar `REKOD_URL`).

| Perkara | Nilai |
|---|---|
| Editor skrip | https://script.google.com/d/1EDYKR_QG0o8spKFte3wBC7kG2yQFuaThHBGrl7iC3V7s1jrDaLQAr1kG/edit |
| Deployment (Web app) | `AKfycbwHrhtdLbph46YIEmfvIRBvvaOkOdPnyRU8vgertMvw-vPttNtmOEmcwZxYMarN6iHm` |
| Google Sheet (dibaca sahaja) | `EO_SPREADSHEET_ID` = `1-ZVnd5e8…`, tab `Kehadiran` dan `Users` |
| Token log masuk | Firebase projek Wardenku `e-outing-kusess` (bukan `mykusess`) |

## Akses
Setiap panggilan membawa token ID Firebase (log masuk Google dalam Wardenku). Skrip mengesahkan token dengan Google
(`accounts:lookup`; sandaran: Firestore REST), kemudian menentukan peranan:

| Peranan | Syarat | Apa yang dipulangkan |
|---|---|---|
| `guru` | Emel ada peranan `guru`, `warden`, `suwarden`, `pentadbir` atau `admin` dalam `staffRoles/{emel}` Firestore Wardenku (dibaca dengan token pengguna sendiri; dicache 5 minit) | `hari` = setiap tarikh dan bilangan rekodnya (terbaharu dahulu) dan `jumlahSemua`, serta salah satu: `q` = carian nama murid (≥ 3 aksara; `mula` = halaman, 100 rekod setiap panggilan); `tarikh` = semua rekod satu tarikh; tanpa kedua-duanya = rekod tarikh terkini. `nama: true` menambah senarai nama murid yang ada rekod (cadangan carian) |
| `murid` | ID DELIMa (`…@moe-dl.edu.my`) pada lajur `Emel` tab `Users` | Rekod murid itu sahaja (padanan `IDapdm` / `Data QR Murid` dengan `IDapdm` / `IDmykusess` / `QRmykusess`; nama hanya dipakai jika rekod itu tiada sebarang ID) |
| `TIADA` | Akaun lain (ibu bapa, peranti pondok jaga), atau murid bertanda TPS (`sebab: 'PINDAH'`) | Tiada rekod |

## Tab Kehadiran
Lajur dicari mengikut tajuk baris pertama: `Data QR Murid`, `IDapdm`, `Nama`, `Tingkatan`, `Kelas`, `Sebab`, `Tarikh Keluar`,
`Masa Keluar`, `Tarikh Masuk`, `Masa Masuk`. Tarikh dibaca sebagai `h-b-tttt` (cth `26-11-2026`, `3-12-2026`; juga `/`, `.` dan
`tttt-bb-hh`), masa sebagai `12:37:53 pm` / `13:05` / `5:51 PTG`. Baris tanpa nama, atau tanpa sebarang tarikh yang dikenali,
dilangkau. Rekod disusun mengikut tarikh dan masa keluar (atau masuk, jika tiada rekod keluar), terbaharu dahulu.

Tarikh kumpulan sesuatu rekod = tarikh keluar, atau tarikh masuk jika tiada rekod keluar (`hari_`); antara muka memakai takrif yang sama.

Jawapan `rekod()`: `{versi, sekolah, peranan, emel, jumlah, rekod: [{nama, kelas, sebab, dK, mK, dM, mM}], …}` (tarikh `yyyy-MM-dd`,
masa `HH:mm`, kosong jika tiada). ID kad dan kod QR tidak pernah dihantar ke pelayar.

## Pasang / kemas kini
1. `cd apps-script/eouting && clasp push -f && clasp deploy -i AKfycbwHrhtdLbph46YIEmfvIRBvvaOkOdPnyRU8vgertMvw-vPttNtmOEmcwZxYMarN6iHm -d "<versi>"` (URL kekal).
2. **Sekali sahaja**: buka editor (pautan di atas) dengan akaun `g-03355699@moe-dl.edu.my`, pilih fungsi **`eoutingUji`**, tekan
   **Run** dan luluskan kebenaran. Tanpa langkah ini Web app menjawab 403 dan tab Rekod memaparkan "Rekod tidak dapat dihubungi".
   Log `eoutingUji` melaporkan bilangan baris yang dibaca dan dilangkau (tiada nama murid dilog).
3. Akaun itu mesti boleh **membuka** Google Sheet e-Outing (sekurang-kurangnya Viewer). Pada 3 Dis 2026 Sheet itu boleh dibaca oleh
   sesiapa yang ada pautan; jika perkongsian itu ditutup, kongsi Sheet dengan akaun ini secara terus.

## Ujian
`node tests/eouting/uji-api.js` (19 ujian, Google tiruan `tests/eouting/mock-gas.js`). Antara muka: `node tests/wardenku/uji-terus.js`
(blok "Tab Rekod", API tiruan).

## Belum ada
Blok statistik penggunaan (`st*_`, Admin → Statistik) belum ditambah ke skrip ini.
