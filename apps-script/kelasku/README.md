# API Kelasku (Apps Script)

Kelasku ialah buku rekod guru kelas dalam MyKUSESS (yuran murid, surat / MC ketidakhadiran): antara muka di
`public/kelasku/` (https://mykusess.web.app/kelasku/), log masuk **Firebase Authentication (Google)**. `Kelasku.gs` ialah
API JSON pusat. Dimigrasi daripada Kelasku lama (Apps Script, repo `kelasku`, v2.3.2).

> **Statistik penggunaan** (portal v1.48.0, Admin → Statistik): `doPost` memanggil `stPanggilan_` selepas `muatAwal` berjaya dan menyimpan bilangan bukaan serta pengguna berlainan setiap hari dalam Script Property `ST_<yyyy-MM-dd>` (40 hari; tiada emel atau nama disimpan). API `statistik()` (admin MyKUSESS sahaja) memulangkannya. Butiran: `apps-script/statistik/README.md`.

> **Akaun bertanda TPS (telah pindah sekolah)** tidak boleh log masuk sejak portal v1.46.0: guru yang NAMANYA dalam `UsersGuru` mengandungi perkataan TPS ditolak oleh `wajibGuru_` (`TIADA_AKSES`), tidak boleh ditambah sebagai rakan guru atau pelapor, dan tidak dikira dalam `jumlahGuru`. Ruang Kelasku mereka kekal. Baris itu kekal dalam Sheet; buang perkataan TPS untuk memulihkan akses.

## Skrip pusat, satu ruang bagi setiap guru
Skrip berjalan sebagai **akaun yang men-deploy-nya**. Kali pertama seorang guru (dalam tab `UsersGuru`) menggunakan
Kelasku, `sediaRuang` mencipta dalam Drive akaun itu:

```
Kelasku MyKUSESS/                 folder akar (tidak dikongsi)
  <NAMA GURU>/                    dikongsi (Editor) kepada semua emel guru itu sahaja
    Kelasku — <NAMA GURU>         Google Sheet rekod
    Resit/                        lampiran resit bayaran
    Surat/                        lampiran surat / MC
```

- Folder guru dikongsi kepada **semua emel peribadi guru itu** dalam `UsersGuru` (ID DELIMa dan @kusess.edu.my), tanpa emel
  pemberitahuan. Emel yang muncul pada baris guru berlainan (cth emel pejabat) tidak dikira. Emel yang ditambah kemudian
  dikongsi secara automatik pada panggilan seterusnya. Perkongsian yang gagal direkod dalam `kongsiGagal`.
- Guru lain tidak boleh melihat ruang itu: tidak dikongsi, dan API hanya membuka Sheet guru yang log masuk (`ss_()`).
- **Akaun deploy dan admin Drive itu boleh melihat semua ruang** (fail dimiliki akaun itu).
- **Satu kelas, satu ruang (v3.12.0)**: `sediaRuang`, `tukarKelas` dan `mulaTahunBaharu` menolak (`KELAS_DIAMBIL`) kelas yang
  sudah direkod oleh ruang guru lain bagi tahun persekolahan yang sama (`kelasDiambil_`, `wajibKelasBebas_`). Tidak dikira: ruang
  guru bertanda TPS atau yang sudah tiada dalam `UsersGuru`, dan ruang yang rekodnya bagi tahun lain (tahun dibaca daripada
  ringkasan `KL_L_<id>`). Dalam Tukar kelas, kelas yang memang sudah ada dalam ruang guru itu boleh dikekalkan. `muatAwal` dan
  `senaraiKelas(tahun)` memulangkan `guru` (nama pemilik) pada kelas yang sudah diambil. Guru kedua bagi kelas yang sama
  ditambah sebagai Rakan guru.
- **Lepaskan kelas (v3.13.0)**: `lepasKelas(idRuang, kelas)`, admin MyKUSESS sahaja, membuang satu kelas daripada daftar ruang
  seorang guru (`KL_R_<id>.kelas`) supaya guru lain boleh memilihnya. Sheet guru itu tidak dibuka dan tiada rekod dipadam. Kelas
  yang dilepaskan dicatat dalam `dilepas` (kelas, masa, oleh) dan dimaklumkan kepada guru itu sehingga dia menukar kelasnya.

| Data | Lokasi |
|---|---|
| Senarai guru | Sheet KusessApp `167l6bqv…`, tab **UsersGuru** (`KL_INDUK_ID`, `KL_GURU_TAB`) |
| Senarai murid rasmi | Sheet yang sama, tab **APDM** (`KL_APDM_TAB`) |
| Daftar ruang | Script Properties: `KL_AKAR` (folder akar), `KL_R_<id>` (ruang), `KL_E_<emel>` (emel → ruang sendiri), `KL_K_<emel>` (emel → ruang yang dikongsi rakan) |

## Tab dalam Sheet guru (sama dengan Kelasku lama)
`Murid`, `Yuran`, `Bayaran`, `Surat`, `Tetapan`, `ResitData`, `Log`. Lajur dipadankan **ikut tajuk** (`HDR`); jangan ubah
tajuk lajur. Bayaran: satu baris bagi setiap yuran, ID dikongsi bagi satu resit; padam lembut (lajur `Dipadam`).
`ResitData` hanya berisi lampiran rekod lama yang diimport (lampiran baharu disimpan sebagai fail Drive).

Tab **`Ringkasan`** (v3.3) ditulis oleh skrip (`kemasRingkasan_`): baris 1 tajuk dan masa kemas kini, baris 2 tajuk lajur
(`Bil, Nama, No KP, Kelas, Penaja`, kemudian `<KOD> Dikenakan / Dibayar / Tarikh` bagi setiap yuran aktif atau yang ada
bayaran, `Jumlah Baki, Baki Ibu Bapa, Baki Penaja, Status`). Status: Selesai, Menunggu penaja, Separa, Belum bayar.
Ia ditulis semula oleh `muat_()` hanya apabila kandungannya berubah (cap jari dalam `KL_RK_<id>`), jadi ia selari selepas
setiap API tulis dan selepas suntingan terus dalam Sheet (apabila app dibuka semula). Jangan taip dalam tab ini.

## Kiraan yuran
- Yuran tetap: amaun lelaki / perempuan. Yuran ikut kadar harian (cth YMA): kadar × bilangan hari.
- Kadar: kadar manual murid, selainnya kadar rendah jika pendapatan bapa + ibu < had pendapatan, selainnya kadar biasa.
- Bilangan hari: manual murid > ambilan murid (tetapan `AMBILAN`, diwarisi daripada rekod lama) > bilangan hari yuran.
- Penaja: yuran yang ditaja (semua, atau senarai `Yuran Ditaja`) tidak dituntut daripada penjaga.
- **Murid yang ditaja (v3.16.0)**, aliran kerja guru: (1) senarai murid yang ditaja diterima; (2) guru mengisytiharkan mereka:
  bayar = 0, baki penaja = caj; (3) slip bayaran pukal bank diterima; (4) guru merekodnya sekali: bayar = caj, baki = 0.
  - `tetapkanPenaja({penaja, ditaja: [kod], kp: [...]})`: isytihar pukal; hanya `Penaja` dan `Yuran Ditaja` diubah (kod tidak sah
    dan pendua dibuang; `ditaja` kosong = semua yuran). `penaja` kosong membuang penaja. **Tiada bayaran direkod atau dipadam.**
    Jawapan membawa `bilPenaja`. `simpanMurid` juga hanya menyimpan medan itu (bayaran automatik v3.15.0 dibuang).
  - `simpanBayaranPenaja({penaja, tarikh, rujukan, bank, catatan, kp: [...], kod: [...], jumlah, resit: {b64}})`: bagi setiap murid
    dalam `kp` yang penajanya `penaja` (tanpa mengira huruf besar / kecil), setiap yuran yang ditaja dan masih berbaki mendapat
    baris bayaran bagi `bakiTaja` (caj tolak yang sudah dibayar). Satu rekod (ID sendiri) bagi setiap murid, kaedah `Tajaan`,
    no. rujukan yang sama, dan **satu fail slip yang dikongsi** (`Resit ID` sama; `resitDikongsi_` menghalang fail itu dibuang
    selagi rekod lain merujuknya, termasuk rekod dalam Sampah). `kod` = yuran tertentu sahaja. `jumlah` yang tidak sama dengan
    kiraan pelayan ditolak tanpa menulis apa-apa. Jawapan membawa `penajaBayar: {bil, jumlah, id}`. Merekod semula slip yang sama
    ditolak (`Tiada baki penaja`).
- `kira_` memulangkan `baki` (dituntut daripada penjaga; yuran ditaja = 0) dan `bakiTaja` (menunggu penaja). Status **ditaja** =
  tiada baki penjaga tetapi `bakiTaja > 0` (sama dengan `Menunggu penaja` dalam tab Ringkasan); **selesai** = kedua-duanya 0.

## Akses dan keselamatan
- Token ID Firebase wajib bagi setiap panggilan; emel disemak dalam `UsersGuru` (`wajibGuru_`). Akaun lain: `TIADA_AKSES`.
- Lampiran hanya dibaca / dibuang jika dirujuk dalam Sheet guru itu **dan** failnya berada dalam folder ruang guru itu
  (`dalamRuang_`), jadi ID fail guru lain yang ditaip ke dalam Sheet sendiri tidak berguna.
- Jenis lampiran ditentukan daripada bait sebenar (PDF / JPG / PNG sahaja, ≤ 5 MB).
- Teks yang bermula dengan `=`, `+`, `-`, `@` ditulis sebagai teks (`selamat_`), tidak pernah menjadi formula.
- Admin MyKUSESS (`KL_ADMIN_EMEL`): dikenali melalui mana-mana emel peribadinya pada baris `UsersGuru` yang sama (ID DELIMa
  atau @kusess.edu.my). Hanya admin boleh memanggil `senaraiRuang`, `tetapanAdmin` dan `simpanTetapanAdmin`. Selain itu, admin
  ialah guru biasa dengan ruangnya sendiri.
- Guru dalam **Akses laporan** (`KL_ADMIN.pelapor`) boleh memanggil `laporanYuran` sahaja.

## Surat / MC: bacaan automatik (v3.20.0)
`bacaSurat(fail, kp)` → `{ok, isi}`; `huraiSurat_` memulangkan `mula`, `akhir`, `hari`, `jenis` (salah satu daripada empat jenis surat),
`klinik`, `sebab`, `namaPadan`, dan sejak v3.20.0 bagi surat yang BUKAN surat sakit: `perkara` (baris `Perkara:` / `Tajuk:`, atau tajuk
HURUF BESAR surat rasmi yang menamakan program), `tempat` (`Tempat:` / `Lokasi:` / `Venue:`) dan `penganjur` (`Anjuran:` / `Penganjur:`).
Antara muka menggabungkannya ke dalam Catatan (`sebab · klinik · perkara · Tempat: … · Anjuran: …`) hanya jika Catatan masih kosong.
Tiada perubahan pada `simpanSurat` atau bentuk rekod.

## Hantar MOEIS (v3.19.0)
Dipindahkan daripada Guruku (`HantarMoeis.gs` dalam repo HadirKUSESS). Laporan kehadiran bulanan setiap kelas (PDF) disimpan dalam
folder Google Drive sekolah dengan susunan dan nama fail yang SAMA seperti Guruku:
`{folder induk} / TINGKATAN {n} / {n}{KELAS}… / "T{n} {KELAS} - {BULAN} {TAHUN}.pdf"`.
- **Akses**: `statusMoeis` dan `hantarMoeis` hanya memanggil `wajibGuru_()` (BUKAN `akses_()`): mana-mana guru dalam `UsersGuru`, termasuk
  guru tanpa ruang, boleh menghantar bagi mana-mana kelas dan melihat status semua kelas (keputusan pengguna, 9 Dis 2026). Kedua-duanya
  tidak terikat pada arkib: antara muka menghantar `tahun: ''` (`FN_ADMIN`).
- **Folder induk**: `KL_MOEIS_FOLDER`, atau `KL_ADMIN.moeisFolder` (`simpanTetapanAdmin({moeisFolder})`: pautan atau ID; disahkan boleh
  ditulis oleh akaun deploy sebelum disimpan; `''` = folder terbina). Akaun deploy mesti **Editor** folder itu.
- **Kelas** daripada `kelasApdm_()` selepas `kunciKelas_` (`1 BERLIAN (DLP)` → `1 BERLIAN`). Folder dipadankan seperti Guruku
  (`moeisAnak_`): nama tanpa simbol (`kunciMoeis_`) sama tepat, atau yang pertama bermula dengan awalan (`TINGKATAN1`, `1BERLIAN`);
  dicipta jika tiada.
- **Status dibaca terus daripada Drive** (`moeisStatus_`; tiada tab atau Sheet). `moeisFolder_` menyenaraikan folder `TINGKATAN n` dan
  folder kelas di bawahnya (cache 6 jam `kl_moeis_f2_<id>`); `moeisData_` menyenaraikan SEMUA fail setiap folder kelas (cache 10 minit,
  satu kunci `kl_moeis_d1_<idTingkatan>` bagi satu folder tingkatan), jadi satu bacaan meliputi semua bulan. Satu kelas sudah dihantar
  jika folder kelasnya (nama tanpa simbol bermula dengan `{n}{KELAS}`, cth. `1BERLIAN-HUSNA`) mengandungi fail bagi bulan itu.
- **Bulan dikenal pasti daripada nama fail** (`moeisHurai_`, v3.19.1), kerana guru juga memuat naik terus ke Drive dengan nama bebas:
  (1) perkataan bulan penuh / singkatan / Inggeris sebagai perkataan penuh (`NOVEMBER`, `NOV`, `DIS`, `DEC`, `MAC`, `MARCH`, `JULY` …;
  sempadan huruf-nombor dipisahkan: `December2026Kehadiran`, `bulan6`, `5M`); (2) jika tiada, `BULAN 11` / `BLN 11`; (3) jika tiada,
  nombor di pangkal nama apabila jelas ia bulan (`03 …`, `10 …`, `3. …`, `11.pdf`); `1 DELIMA …` ialah tingkatan, bukan bulan. Tahun hanya
  daripada empat digit. `moeisPadan_`: nama bertahun mesti sama tahun; nama tanpa tahun dikira bagi bulan itu yang paling hampir sebelum
  fail dicipta (dicipta dalam setahun dari permulaan bulan, kelonggaran 3 hari). Diuji dengan 300 nama fail sebenar folder sekolah
  (299 dikenali; yang satu lagi bukan laporan). Apa-apa jenis fail dikira, bukan PDF sahaja.
- **JANGAN gabungkan beberapa `'x' in parents` dengan OR** dalam satu pertanyaan Drive: hasilnya TIDAK LENGKAP tanpa ralat (disahkan pada
  folder sebenar: 2 daripada 25 folder kelas, 0 daripada 36 fail). `moeisIsi_` menghantar satu pertanyaan bagi satu folder, serentak,
  dengan `UrlFetchApp.fetchAll` ke Drive REST v3 (`supportsAllDrives`, token `ScriptApp.getOAuthToken()`). Mock ujian melontar ralat jika
  pertanyaan mengandungi lebih daripada satu `in parents`.
- Fail terbaharu bagi bulan itu dipaparkan (`bil` = bilangan fail). Nama penghantar (`moeisOleh_`): daripada keterangan fail
  (`Dihantar melalui … oleh NAMA (emel) pada …`), selainnya nama pemilik fail dalam Drive; emel tidak dihantar ke antara muka.
  `statusMoeis({segar: true})` membaca semula folder dan fail sekarang.
- **`hantarMoeis({kelas, tahun, bulan, b64})`**: PDF sahaja (bait `%PDF`), had 10 MB, bulan akan datang ditolak, kunci skrip 30 saat.
  **Satu kelas sekali sebulan**: jika folder kelas sudah ada fail bulan itu (apa-apa nama, `moeisPadan_`), penghantaran ditolak
  (`SUDAH_DIHANTAR`, dengan nama penghantar dan nama fail). Fail yang tersilap dibuang dalam Drive, kemudian dihantar semula. Jawapan membawa `status` bulan itu dengan kelas tersebut
  sudah bertanda (senarai Drive mungkin belum membawa fail yang baru dicipta).
- **Semakan**: `doGet ?semak=moeis` → `{baca, tulis, tingkatan, kelas}` tanpa log masuk (bilangan folder sahaja; tiada nama, ID atau
  fail); `tetapanAdmin().moeis` (kad Folder MOEIS) dan `kelaskuUji().moeis` membawa butiran penuh.
- Guruku sendiri menyimpan status dalam Firestore `hadirkusess` (`moeis/{tahun}_{bulan}_{classId}`); Kelasku tidak membaca atau menulisnya.

## Kunci guru kelas (v3.18.0)
- **Sumber**: tab `MENTOR` dalam Sheet `KL_MENTOR_ID` (`16SfEroeC1PDWBjzB8cIC2za9R0SuaLZYJNdZJvTWzlg`, gid `1682467590`), fail yang
  BERLAINAN daripada Sheet KusessApp. Tajuk baris pertama: `KELAS | NAMA KELAS | GURU KELAS (short aSc) | NAMA PENUH`; hanya
  **NAMA KELAS** dan **NAMA PENUH** dibaca (baris tajuk dicari dalam 10 baris pertama). Sheet itu mesti dikongsi (Viewer) kepada
  akaun yang men-deploy skrip; tiada skop OAuth baharu. `mentor_()` menyimpannya dalam cache 10 minit (`kl_mentor_v1`).
- **Padanan nama sahaja** (keputusan pengguna, 9 Dis 2026): NAMA PENUH dipadankan dengan nama dalam `UsersGuru` selepas
  `kunciNama_` (huruf besar, tanda baca dibuang). Tiada padanan, dua guru bernama sama, atau guru bertanda TPS = kelas itu tiada
  guru kelas yang dikenal pasti. Nama kelas dipadankan selepas `kunciKelas_` (catatan dalam kurungan dibuang: `1 BERLIAN (DLP)` =
  `1 BERLIAN`).
- **Senarai itu untuk satu tahun persekolahan** (v3.18.1): `tahunGuruKelas_()` = `KL_ADMIN.tahunGuru`, lalai `KL_MENTOR_TAHUN` (2027;
  pengguna: senarai dalam Sheet itu untuk 2027). `kunciGuru_(tahun)` benar hanya jika kunci hidup DAN `tahun` = tahun senarai: pendaftaran
  bagi tahun lain (cth. 2026 selagi 2027 belum dibuka) tidak dikunci. `simpanTetapanAdmin({tahunGuru})` menukarnya.
- **Kunci** (`KL_ADMIN.kunciGuru`, lalai mati; `simpanTetapanAdmin({kunciGuru})`, admin sahaja). Apabila berkuat kuasa,
  `wajibGuruKelas_` menolak (`BUKAN_GURU_KELAS`) dalam `sediaRuang`, `tukarKelas` (kelas yang baharu ditambah; kelas sedia ada
  boleh dikekalkan) dan `mulaTahunBaharu` bagi kelas yang guru kelasnya bukan pemanggil. Admin juga tertakluk. Tab MENTOR tidak
  terbaca semasa kunci hidup = tiada sesiapa boleh mendaftar. **Ruang yang sudah wujud tidak dikunci atau dipadam.**
- `muatAwal` (guru tanpa ruang) dan `senaraiKelas` menanda kelas yang tidak boleh dipilih dengan `bukan: 1` dan membawa `kunciGuru`
  (+ `ralatGuruKelas`). `muatAwal` juga membawa `kelasBerguru` (`ringkasKelasGuru_`): kelas yang sudah ada ruang, nama guru, `murid`,
  `selesai` dan `yuran: [{nama, siap}]`: **bilangan sahaja**, tiada RM, nama murid, No. KP atau emel (ada ujian API).
- `tetapanAdmin(segar)` memulangkan `guruKelas: {kunci, tahun, ralat, emelPelayan, kelas: [{nama, bil, guru, padan, direkod, beza}]}`
  (`direkod` / `beza` = rekod tahun senarai itu sahaja);
  `segar = true` membaca tab MENTOR semula sekarang. `kelaskuUji` melog `mentor: {ralat, kelas, padan, tiadaPadanan}`.

## Tab Admin: laporan semua kelas (`laporanYuran`, v3.9.0)
Untuk admin MyKUSESS dan guru dalam Akses laporan. Memulangkan **agregat** bagi setiap kelas setiap ruang:
`{kini, sejak, tertunda, jumlahGuru, ruang: [{id, guru, kelas, rakan, dicipta, tahun, masa, aktif, guna: {resit, surat, akhir},
ralat, menunggu, baris: [{kelas, murid, selesai, taja, separa, belum, bayar, baki, yuran: [{kod, nama, siap, taja, separa,
belum, bayar, baki, kadar: [{k, murid, bil, bayar}]}]}]}], ralatApdm, tiadaRuang: [{kelas, murid}]}`. Tiada nama murid, No. KP, rujukan resit, surat, emel guru
atau pautan Sheet.

- Status sama dengan tab Yuran: **selesai** = tiada baki penjaga dan tiada baki penaja, **taja** = tiada baki penjaga tetapi penaja belum membayar penuh (v3.16.0), **separa** = ada bayaran tetapi masih
  berbaki, **belum** = tiada bayaran. `bayar` = jumlah dikutip (RM), `baki` = jumlah tertunggak (RM; yuran ditaja tidak dikira).
- Bagi setiap jenis yuran aktif: `siap` = murid yang yuran itu sudah selesai (bayar penuh, ditaja atau tiada caj), `taja` =
  antaranya yang ditaja dan belum dibayar penuh oleh penaja, `separa` / `belum` = murid yang masih berbaki.
- **Pecahan kadar (v3.14.0)**: yuran **ikut kadar harian** (cth. YMA) membawa `kadar`, satu unsur bagi setiap kadar murid, kadar
  tertinggi dahulu: `k` = RM sehari (`kadar_`: kadar manual murid, selainnya kadar rendah / biasa ikut pendapatan), `murid` =
  murid pada kadar itu, `bil` = antaranya yang telah membayar (penuh atau separa), `bayar` = RM yang mereka bayar. Jumlah
  `kadar[].bayar` = `bayar` yuran itu. Yuran tetap tidak membawa `kadar`. Antara muka memaparkannya sebagai
  `RM 3 × 15 murid = RM 10,640.00` (laporan Kutipan (RM); tab Yuran guru mengira perkara yang sama dengan `kutipanYuran`).
  Kumpulan kadar dengan seorang pembayar sama dengan amaun murid itu, tanpa nama atau No. KP (diterima pengguna, 9 Dis 2026).
- `guna` = bilangan resit dan surat / MC yang direkod dan tarikh rekod terakhir; `aktif` = kali terakhir guru itu sendiri membuka
  atau merekod (ketepatan sejam); `dicipta` = tarikh ruang disediakan; `jumlahGuru` = bilangan guru dalam `UsersGuru`.
- Ringkasan setiap ruang disimpan dalam Script Property `KL_L_<id ruang>` (`v: 5`) dan dikemas kini oleh `muat_()` setiap kali
  guru itu membuka atau mengubah rekodnya (ditulis hanya apabila berubah, atau selepas sejam).
- Ruang tanpa ringkasan, atau dengan ringkasan bentuk lama (v3.8.0; `v: 2` tanpa `kadar`, v3.13.0 dan sebelumnya; `v: 3` / `v: 4`, v3.14.0 / v3.15.0: maksud `taja` berlainan), dikira terus daripada Sheet guru itu oleh
  `kiraLaporanRuang_`, **baca sahaja**: tiada tab dicipta, tiada lajur ditambah, tab `Ringkasan` tidak disentuh.
- `laporanYuran(true)` = kira semula semua ruang daripada Sheet. Satu panggilan mengira ±20 saat; jika `tertunda > 0`, panggil
  lagi dengan `sejak` yang dipulangkan sehingga `tertunda` menjadi 0 (antara muka melakukannya sendiri).
- `tiadaRuang` = kelas dalam tab `APDM` yang belum ada dalam mana-mana ruang.

## Tab Admin: tetapan (`tetapanAdmin`, `simpanTetapanAdmin`, v3.9.0)
Disimpan dalam Script Property `KL_ADMIN`: `{pelapor: [emel], lalai: {had, kadarRendah, kadarBiasa, arahan}, yuran: [...], tahun,
masa, oleh}`. `simpanTetapanAdmin(d)` hanya mengubah medan yang dihantar.

| Medan | Kesan |
|---|---|
| `pelapor` | Guru (mesti ada dalam `UsersGuru`, maksimum 10) yang boleh melihat laporan semua kelas. Mereka tidak boleh mengubah tetapan atau membuka rekod guru lain |
| `lalai` | Nilai permulaan tab `Tetapan` (had pendapatan, kadar harian rendah / biasa, arahan bayaran) bagi ruang guru **baharu** |
| `yuran` | Jenis yuran permulaan bagi ruang guru **baharu** (maksimum 12); senarai kosong memulihkan `YURAN_LALAI` terbina |
| `tahun` | Tahun persekolahan yang **dibuka** (v3.10.0; lalai `KL_TAHUN_MULA` = 2026, maksimum tahun kalendar + 1). `mulaTahunBaharu` dan `simpanTetapan` menolak tahun selepas ini (`TAHUN_DIKUNCI`), dan ruang baharu bermula dengan tahun ini. Buka tahun baharu hanya selepas tab `APDM` dikemas kini |

Ruang guru sedia ada tidak disentuh oleh tetapan ini; setiap guru masih mengubah jenis yuran dan kadarnya sendiri di tab Tetapan.

## Import Kelasku lama (`semakLama`, `importLama`)
> **v3.9.1: antara muka import sudah dibuang** (hanya admin pernah menggunakan Kelasku lama). Fungsi pelayan di bawah masih ada
> tetapi tidak dipanggil oleh antara muka; ia boleh dibuang selepas admin mengesahkan importnya lengkap. Rekod yang sudah diimport
> ialah salinan dalam Sheet ruang guru (lampiran dalam tab `ResitData`) dan tidak bergantung pada fungsi ini atau Sheet lama.

Cara ia berfungsi semasa antara muka masih ada:
1. Guru mengongsi Google Sheet Kelasku lamanya kepada **emel akaun deploy** (Viewer). Emel itu dipaparkan di tab Tetapan.
2. Tetapan → Import Kelasku lama: tampal pautan → **Semak** → pilih kelas → **Import rekod**.

Murid digabung ikut No KP (nilai lama mengatasi), jenis yuran ikut kod, bayaran ikut ID + kod yuran, surat ikut ID,
lampiran `ResitData` ikut ID + bahagian. Import boleh diulang tanpa pendua; Sheet lama tidak diubah. Guru mesti pemilik /
editor / pembaca Sheet itu, dan Sheet itu bukan ruang guru lain. Fail lampiran lama dalam Drive guru sendiri **tidak
disalin**; hanya data `ResitData`. Penyata PDF dan tarikh peringatan sistem lama tidak dibawa.

## Pasang / kemas kini
- Skrip: `1pp6UqZzjsd5VP0R1iDarspnBe__lXwgnOzZ_D8HZmAgjouL3Uugo9cpd`
- Deployment: `AKfycbxaiGDLFHEGvZc2dyWHSuNgza2YD20Fq_ND3dJuAUXbMFrI8lRSqEWrmyYxeDU7EQ87`
- Perkhidmatan lanjutan **Drive API v3** diaktifkan dalam `appsscript.json` (perkongsian tanpa emel pemberitahuan).

```
cd apps-script/kelasku
clasp push -f
clasp deploy -i AKfycbxaiGDLFHEGvZc2dyWHSuNgza2YD20Fq_ND3dJuAUXbMFrI8lRSqEWrmyYxeDU7EQ87 -d "Kelasku API vX.Y.Z"
```
Selepas `clasp push` pertama (atau apabila skop berubah), buka editor skrip dan jalankan **`kelaskuUji`** sekali untuk
memberi kebenaran (Sheets, Drive, permintaan luar). Ia mencipta folder akar dan melaporkan bilangan guru, kelas APDM dan
bilangan ruang.

## Peringkat 2 (v3.1)
- **Baca resit automatik** (`bacaResit`): gambar / PDF resit ditukar kepada teks oleh OCR Google Drive (fail Doc sementara
  dipadam serta-merta), kemudian `huraiResit_` mencari jumlah, tarikh, no. rujukan, bank dan kaedah. Antara muka hanya
  mengisi medan yang masih kosong dan guru menyemak sebelum simpan. No. akaun penerima dalam resit dipadankan dengan
  akaun bayaran yuran (`yuranAkaun`) supaya amaun diagih kepada yuran yang betul.
- **Pratonton resit** (`resitCetak`, v3.2): HTML resit penerimaan (`htmlResit_`, gaya sebaris, jumlah dalam perkataan,
  No. KP separa) bersama lampiran resit pembayaran sebagai gambar; antara muka memaparkannya untuk dicetak. `resitPdf`
  menukar HTML yang sama kepada PDF. Lampiran berformat PDF tidak dibenamkan (nota sahaja).
- **Resit PDF** (`resitPdf`) dan **penyata PDF untuk ibu bapa** (`penyataPdf`): dijana daripada HTML atas permintaan dan
  dipulangkan kepada guru untuk dimuat turun atau dikongsi (Web Share pada telefon). **Tiada fail atau pautan awam
  dicipta**, berbeza dengan Kelasku lama yang menyimpan penyata dalam Drive dengan pautan terbuka.
- **Peringatan pukal**: senarai murid berbaki dengan butang WhatsApp setiap penjaga; setiap klik dicatat
  (`tandaPeringatan` → lajur `Peringatan Terakhir` dan Log) dan murid itu dilangkau untuk beberapa hari.
- **Ambilan** (`simpanAmbilan`): bilangan hari berbeza bagi yuran ikut kadar harian; disimpan dalam tetapan `AMBILAN`.
- **Rakan guru** (`tambahRakan`, `buangRakan`): pemilik ruang menambah guru lain (mesti dalam `UsersGuru`, maksimum 3).
  Folder dikongsi kepada emel rakan dan `KL_K_<emel>` menyenaraikan ruang yang dikongsi kepadanya. Rakan boleh merekod
  bayaran, surat, murid dan yuran; **tukar kelas, import, tahun baharu dan urusan rakan hanya untuk pemilik**
  (`wajibPemilik_`). Guru yang ada lebih daripada satu ruang memilihnya dalam Tetapan; antara muka menghantar `ruang`
  (id) dengan setiap panggilan dan pelayan hanya menerimanya jika guru itu pemilik atau rakan ruang tersebut.
- **Tahun baharu** (`mulaTahunBaharu`): Sheet semasa dinamakan semula sebagai arkib (kekal dalam folder guru, direkod
  dalam `arkib` ruang) dan Sheet baharu dicipta dengan jenis yuran dan tetapan yang sama; murid kelas baharu disegerak
  daripada APDM dan bayaran bermula kosong. Tunggakan tahun lama tidak dibawa.

v3.4: `bacaLog` (log perubahan, 300 terbaharu, boleh ditapis ikut murid), `padamKekalBayaran` (dari Sampah, pemilik
sahaja, lampiran dibuang), `suratCetak` / `suratPdf` (rekod surat dengan lampiran untuk dicetak).

v3.5: `bacaSurat` (OCR surat: `huraiSurat_` mencari tarikh, bilangan hari, jenis, klinik, sebab dan memadankan nama
murid), `tambahMuridPukal` dan `importTelefon` (tampal teks; baris dilangkau dipulangkan), dan lampiran PDF dalam
dokumen bercetak: `resitCetak` / `suratCetak` memulangkan `pdf: {indeks: dataUrl}`, pelayar menukarnya kepada gambar
halaman dengan PDF.js (`public/kelasku/pustaka/`, dimuat apabila perlu) dan menghantarnya semula kepada `resitPdf` /
`suratPdf` sebagai `gambar`; `gambarSah_` hanya menerima data URL JPEG base64 yang sah.

v3.6: `tetapkanAmbilan(kps, id)` (ambilan untuk ramai murid). Peringatan pukal gaya giliran dan makluman WhatsApp
tentang surat dibuat di antara muka sahaja (tiada API baharu; giliran memakai `tandaPeringatan`).

v3.7:
- `bacaFailMurid` / `importMuridFail`: fail senarai murid APDM ditukar kepada Google Sheet sementara (dipadam serta-merta),
  dihurai dengan `huraiMurid_`; antara muka menghantar semula murid kelas yang dipilih dan pelayan mengesahkannya.
- **Arkib tahun lama**: permintaan boleh membawa `tahun`; `pilihArkib_` menetapkan `ARKIB_` supaya `ss_()` membuka Sheet
  tahun itu, dan `doPost` hanya membenarkan fungsi dalam `KL_BACA`. Arkib tidak pernah ditulis (tab Ringkasan pun tidak).
- **Pautan penyata** (`janaPenyata`, `batalPenyata`): fail PDF dalam subfolder `Penyata` guru dengan akses "sesiapa yang
  ada pautan" (satu-satunya fail yang dikongsi secara awam), ID-nya dalam lajur `Penyata ID`. Dikemas kini di tempat
  (`Drive.Files.update`, pautan kekal) oleh `kemasPenyataSenyap_` selepas bayaran atau butiran murid berubah; jika gagal,
  fail baharu dicipta dan guru diberi amaran bahawa pautan bertukar. Penyata memaparkan No. KP separa dan tiada
  pendapatan. Jika domain akaun deploy melarang perkongsian awam, ralat yang jelas dipulangkan.

Semua fungsi Kelasku lama kini ada, kecuali kod sertai dan senarai guru (digantikan oleh Rakan guru).

## Ujian
`node tests/kelasku/uji-api.js` (API di atas Google tiruan) dan `node tests/kelasku/uji-ui.js` (pelayar).
