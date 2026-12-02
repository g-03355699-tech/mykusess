/* Ujian API PBDku (apps-script/pbdku/Pbdku.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/pbdku/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiData, tokenUji, pdfUji, ID_PBDKU, ID_SENARAI, ID_FOLDER, PEMILIK } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n')[0]); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
}

const AHMAD = 'm-1000001@moe-dl.edu.my', SITI = 'm-1000002@moe-dl.edu.my', DANIAL = 'm-1000003@moe-dl.edu.my', IMAN = 'm-1000004@moe-dl.edu.my';
const LUAR = 'm-9999999@moe-dl.edu.my', GURU = 'g-11111111@moe-dl.edu.my';
const ADMIN_TETAP = 'ibrahim.kadri@kusess.edu.my', ADMIN_TAB = 'cikgu.dua@kusess.edu.my';

console.log('\n== Token & akses ==');
{
  const p = muatPelayan(); const { failLama } = isiData(p);
  uji('tiada token / tandatangan palsu / domain luar ditolak', () => {
    tolak(() => p.panggil('', 'muatAwal'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(ADMIN_TETAP, { __sig: 'palsu' }), 'muatAwal'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji('ibubapa@gmail.com'), 'muatAwal'), /^AKSES_DITOLAK.*akaun DELIMa anak/);
    tolak(() => p.panggil(tokenUji(AHMAD, { aud: 'projek-lain' }), 'muatAwal'), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tokenUji(AHMAD, { email_verified: false }), 'muatAwal'), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tokenUji(AHMAD, { firebase: { sign_in_provider: 'password' } }), 'muatAwal'), /^AKSES_DITOLAK/);
  });
  uji('fungsi dalaman tidak boleh dipanggil', () => {
    ['ambilLaporan_', 'bacaLaporan_', 'senaraiMurid_', 'folderUtama_', 'sahToken_', 'log_', 'pbdUji', 'doPost', 'constructor', '__proto__', ''].forEach((f) =>
      tolak(() => p.panggil(tokenUji(ADMIN_TETAP), f, failLama), /Fungsi tidak dikenali/));
    assert.strictEqual(JSON.parse(p.doPostMentah('bukan json')).ok, false);
  });

  console.log('\n== Ibu bapa (akaun DELIMa anak) ==');
  uji('murid dalam tab "Users" (pemalar "users", tidak peka huruf): nampak laporan sendiri sahaja', () => {
    const d = p.panggil(tokenUji(IMAN), 'muatAwal');
    assert.strictEqual(d.peranan, 'IBUBAPA'); assert.strictEqual(d.murid.nama, 'NUR IMAN BINTI HASSAN');
    assert.strictEqual(d.url, 'https://mykusess.web.app/pbdku/'); assert.strictEqual(d.versi, '2.2.0');
    assert.deepStrictEqual(d.laporan.map((l) => l.id), [failLama]);
    assert.strictEqual(d.tetapan, undefined); assert.strictEqual(d.ringkasan, undefined);
    assert.deepStrictEqual([...new Set(p.stat.dibuka)].sort(), [ID_SENARAI, ID_PBDKU].sort());
  });
  uji('laporan lama (versi Apps Script) boleh dilihat & dimuat turun oleh ibu bapa murid itu; direkod dalam Log', () => {
    const r = p.panggil(tokenUji(IMAN), 'muatTurun', failLama);
    assert.ok(/^PBD_Pertengahan_Tahun_2026_NUR_IMAN_BINTI_HASSAN\.pdf$/.test(r.namaFail));
    assert.ok(Buffer.from(r.data, 'base64').toString().startsWith('%PDF'));
    p.panggil(tokenUji(IMAN), 'lihatLaporan', failLama);
    const log = p.ss.sheets.Log.d.slice(1).map((x) => x[1] + '|' + x[2]);
    assert.deepStrictEqual(log, [IMAN + '|LOG_MASUK', IMAN + '|MUAT_TURUN', IMAN + '|LIHAT']);
  });
  uji('ibu bapa murid LAIN tidak boleh membuka fail itu (dan cubaan direkod)', () => {
    tolak(() => p.panggil(tokenUji(AHMAD), 'muatTurun', failLama), /tidak dibenarkan membuka laporan/);
    tolak(() => p.panggil(tokenUji(AHMAD), 'lihatLaporan', failLama), /tidak dibenarkan membuka laporan/);
    assert.ok(p.ss.sheets.Log.d.some((x) => x[1] === AHMAD && x[2] === 'DITOLAK' && x[3] === failLama));
    assert.strictEqual(p.panggil(tokenUji(AHMAD), 'muatAwal').laporan.length, 0);
  });
  uji('ID fail yang tiada dalam tab Laporan tidak boleh dibaca melalui API (walaupun oleh admin)', () => {
    const rahsia = p.sandbox.DriveApp.getFolderById(ID_FOLDER).createFile(p.sandbox.Utilities.newBlob([37, 80, 68, 70], 'application/pdf', 'rahsia.pdf')).getId();
    const sebelum = p.stat.failDibaca.length;
    tolak(() => p.panggil(tokenUji(IMAN), 'muatTurun', rahsia), /Laporan tidak dijumpai/);
    tolak(() => p.panggil(tokenUji(ADMIN_TETAP), 'lihatLaporan', rahsia), /Laporan tidak dijumpai/);
    assert.strictEqual(p.stat.failDibaca.length, sebelum);
  });
  uji('emel dengan huruf besar & ID tanpa @ dalam Sheet dipadankan', () => {
    assert.strictEqual(p.panggil(tokenUji(SITI), 'muatAwal').murid.nama, 'SITI AISYAH BINTI OMAR');
    assert.strictEqual(p.panggil(tokenUji(DANIAL), 'muatAwal').murid.kelas, 'AMANAH');
  });
  uji('akaun DELIMa di luar senarai, dan guru dalam tab UsersGuru, BUKAN murid (hanya tab users dibaca)', () => {
    assert.strictEqual(p.panggil(tokenUji(LUAR), 'muatAwal').sebab, 'TIADA_MURID');
    const g = p.panggil(tokenUji(GURU), 'muatAwal');
    assert.strictEqual(g.peranan, 'TIADA'); assert.strictEqual(g.sebab, 'TIADA_MURID'); assert.strictEqual(g.laporan, undefined);
    tolak(() => p.panggil(tokenUji(GURU), 'muatTurun', failLama), /tidak dibenarkan/);
  });
  uji('ibu bapa tidak boleh memanggil fungsi admin', () => {
    const pdf = pdfUji();
    [['senaraiLaporan'], ['senaraiPratonton'], ['lihatSebagaiIbuBapa', 'AHMAD'], ['padankan', [{ kp: '', nama: 'AHMAD BIN ALI' }]], ['semakSedia', 'X', 'Y'],
      ['simpanLaporan', { tajuk: 'X', kelas: '1 A', nama: 'AHMAD BIN ALI', data: pdf }], ['padamLaporan', [failLama]],
      ['simpanTetapan', { admin: [{ emel: IMAN, nama: 'Saya' }] }], ['simpanTetapan', { tutup: false }], ['ujiSenarai']]
      .forEach(([fn, ...a]) => tolak(() => p.panggil(tokenUji(IMAN), fn, ...a), /^TIADA_AKSES/));
    assert.strictEqual(p.ss.sheets.Laporan.d.length, 2);
    assert.strictEqual(p.ss.sheets.Admin.d.length, 2);
  });

  console.log('\n== Admin ==');
  uji('pemilik skrip, admin tetap dan emel dalam tab Admin = admin; pemilik sahaja melihat pautan data', () => {
    const a = p.panggil(tokenUji(PEMILIK), 'muatAwal');
    assert.strictEqual(a.peranan, 'ADMIN'); assert.strictEqual(a.pemilik, true);
    assert.ok(a.tetapan.dataUrl && /1N18BqXVjoO7wCzT2Gmcb98R_SrtMbjAL/.test(a.tetapan.folderUrl));
    assert.strictEqual(a.tetapan.tabDelima, 'users'); assert.ok(a.tetapan.senaraiUrl.includes(ID_SENARAI));
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TETAP), 'muatAwal').pemilik, true);
    const b = p.panggil(tokenUji(ADMIN_TAB), 'muatAwal');
    assert.strictEqual(b.peranan, 'ADMIN'); assert.strictEqual(b.pemilik, false); assert.strictEqual(b.nama, 'Cikgu Dua');
    assert.strictEqual(b.tetapan.dataUrl, ''); assert.strictEqual(b.tetapan.folderUrl, ''); assert.strictEqual(b.tetapan.senaraiUrl, '');
    assert.deepStrictEqual(a.ringkasan.map((r) => r.kelas + ':' + r.bil), ['2 BESTARI:1']);
  });
  uji('padankan: ikut nama (tab users tiada No. KP) → ID DELIMa & kelas daripada senarai', () => {
    const r = p.panggil(tokenUji(ADMIN_TAB), 'padankan', [{ kp: '130101101231', nama: 'AHMAD BIN ALI' }, { kp: '', nama: 'SITI AISYAH BT OMAR' }, { kp: '', nama: 'ORANG LAIN' }]);
    assert.deepStrictEqual(r.map((x) => x.jumpa), [true, true, false]);
    assert.strictEqual(r[0].delima, AHMAD); assert.strictEqual(r[1].delima, SITI); assert.strictEqual(r[0].kelasSenarai, 'AMANAH');
  });
  let idAhmad;
  uji('simpanLaporan: PDF disimpan dalam folder yang ditetapkan (subfolder kelas) dan baris ditambah', () => {
    const r = p.panggil(tokenUji(ADMIN_TAB), 'simpanLaporan', { tajuk: 'PBD Akhir Tahun 2026', kelas: '1 amanah', kp: '130101-10-1231', nama: 'Ahmad bin Ali', delima: AHMAD, data: pdfUji('ahmad v1') });
    idAhmad = r.fileId;
    const f = p.drive.fail.get(idAhmad), folder = p.drive.folder.get(f.folder);
    assert.strictEqual(folder.nama, '1 AMANAH'); assert.strictEqual(folder.induk, ID_FOLDER);
    assert.strictEqual(f.nama, '130101101231_PBD_Akhir_Tahun_2026.pdf');
    const baris = p.ss.sheets.Laporan.d[2];
    assert.deepStrictEqual(Array.from(baris.slice(1, 7)), ['PBD Akhir Tahun 2026', '1 AMANAH', '130101101231', 'AHMAD BIN ALI', AHMAD, idAhmad]);
    assert.strictEqual(baris[8], ADMIN_TAB);
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TAB), 'semakSedia', 'PBD Akhir Tahun 2026', '1 AMANAH'), 1);
  });
  uji('muat naik semula tajuk + murid yang sama menggantikan fail lama (lama ke Trash, baris tidak berganda)', () => {
    const r = p.panggil(tokenUji(PEMILIK), 'simpanLaporan', { tajuk: 'PBD Akhir Tahun 2026', kelas: '1 AMANAH', kp: '130101101231', nama: 'AHMAD BIN ALI', delima: AHMAD, data: pdfUji('ahmad v2') });
    assert.notStrictEqual(r.fileId, idAhmad);
    assert.strictEqual(p.drive.fail.get(idAhmad).dibuang, true);
    assert.strictEqual(p.ss.sheets.Laporan.d.length, 3); assert.strictEqual(p.ss.sheets.Laporan.d[2][6], r.fileId);
    assert.strictEqual([...p.drive.folder.values()].filter((f) => f.nama === '1 AMANAH').length, 1);
    idAhmad = r.fileId;
  });
  uji('bukan PDF, data kosong atau terlalu besar ditolak', () => {
    const asas = { tajuk: 'PBD Akhir Tahun 2026', kelas: '1 AMANAH', kp: '', nama: 'SITI AISYAH BINTI OMAR', delima: SITI };
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'simpanLaporan', Object.assign({ data: Buffer.from('<html>bukan pdf</html>').toString('base64') }, asas)), /bukan PDF yang sah/);
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'simpanLaporan', Object.assign({ data: '' }, asas)), /tidak lengkap/);
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'simpanLaporan', Object.assign({ data: Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(10 * 1024 * 1024)]).toString('base64') }, asas)), /terlalu besar/);
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'simpanLaporan'), /tidak lengkap/);
    assert.strictEqual(p.ss.sheets.Laporan.d.length, 3);
  });
  uji('ibu bapa Ahmad kini nampak laporan baharu; ibu bapa lain tidak boleh membukanya', () => {
    p.panggil(tokenUji(ADMIN_TAB), 'simpanLaporan', { tajuk: 'PBD Akhir Tahun 2026', kelas: '1 AMANAH', kp: '', nama: 'SITI AISYAH BINTI OMAR', delima: SITI, data: pdfUji('siti') });
    const d = p.panggil(tokenUji(AHMAD), 'muatAwal');
    assert.deepStrictEqual(d.laporan.map((l) => l.id), [idAhmad]);
    assert.ok(Buffer.from(p.panggil(tokenUji(AHMAD), 'lihatLaporan', idAhmad).data, 'base64').toString().includes('ahmad v2'));
    tolak(() => p.panggil(tokenUji(SITI), 'muatTurun', idAhmad), /tidak dibenarkan/);
    tolak(() => p.panggil(tokenUji(IMAN), 'muatTurun', idAhmad), /tidak dibenarkan/);
  });
  uji('senaraiLaporan: status ibu bapa dikira daripada Log', () => {
    const l = p.panggil(tokenUji(ADMIN_TAB), 'senaraiLaporan');
    assert.strictEqual(l.length, 3);
    const ahmad = l.find((x) => x.delima === AHMAD), siti = l.find((x) => x.delima === SITI), iman = l.find((x) => x.delima === IMAN);
    assert.strictEqual(ahmad.bilLihat, 1); assert.ok(ahmad.bilMasuk >= 2);
    assert.strictEqual(siti.bilLihat + siti.bilMuatTurun, 0); assert.ok(siti.bilMasuk >= 1);
    assert.strictEqual(iman.bilMuatTurun, 1); assert.strictEqual(iman.bilLihat, 1);
  });
  uji('pratonton admin sebagai ibu bapa (nama / ID DELIMa); admin boleh membuka mana-mana laporan', () => {
    const r = p.panggil(tokenUji(ADMIN_TAB), 'lihatSebagaiIbuBapa', 'm-1000001');
    assert.strictEqual(r.pratonton, true); assert.strictEqual(r.murid.nama, 'AHMAD BIN ALI'); assert.deepStrictEqual(r.laporan.map((x) => x.id), [idAhmad]);
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TAB), 'senaraiPratonton').length, 4);
    assert.ok(p.panggil(tokenUji(ADMIN_TAB), 'muatTurun', idAhmad).data);
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'lihatSebagaiIbuBapa', 'TIADA ORANG INI'), /tidak dijumpai/);
  });
  uji('tutup semakan: ibu bapa disekat (senarai & muat turun), admin tidak terjejas; buka semula', () => {
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TAB), 'simpanTetapan', { tutup: true }).tutup, true);
    assert.strictEqual(p.panggil(tokenUji(AHMAD), 'muatAwal').sebab, 'DITUTUP');
    tolak(() => p.panggil(tokenUji(AHMAD), 'muatTurun', idAhmad), /telah ditutup/);
    assert.ok(p.panggil(tokenUji(ADMIN_TAB), 'muatTurun', idAhmad).data);
    p.panggil(tokenUji(ADMIN_TAB), 'simpanTetapan', { tutup: false });
    assert.strictEqual(p.panggil(tokenUji(AHMAD), 'muatAwal').peranan, 'IBUBAPA');
  });
  uji('senarai admin: admin boleh menambah admin; admin baharu terus ada akses; dibuang → hilang akses', () => {
    const t = p.panggil(tokenUji(ADMIN_TAB), 'simpanTetapan', { admin: [{ emel: ADMIN_TAB, nama: 'Cikgu Dua' }, { emel: ' G-11111111@moe-dl.edu.my ', nama: 'Cikgu Satu' }, { emel: 'bukan emel', nama: 'x' }] });
    assert.deepStrictEqual(t.admin.map((a) => a.emel), [ADMIN_TAB, GURU]);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'muatAwal').peranan, 'ADMIN');
    p.panggil(tokenUji(PEMILIK), 'simpanTetapan', { admin: [{ emel: ADMIN_TAB, nama: 'Cikgu Dua' }] });
    assert.strictEqual(p.panggil(tokenUji(GURU), 'muatAwal').peranan, 'TIADA');
    tolak(() => p.panggil(tokenUji(GURU), 'senaraiLaporan'), /^TIADA_AKSES/);
  });
  uji('hanya pemilik boleh menukar / menguji Sheet senarai murid', () => {
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'simpanTetapan', { senaraiUrl: 'https://docs.google.com/spreadsheets/d/' + ID_PBDKU + '/edit' }), /Hanya pemilik/);
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'simpanTetapan', { tabDelima: 'UsersGuru' }), /Hanya pemilik/);
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'ujiSenarai'), /Hanya pemilik/);
    const u = p.panggil(tokenUji(ADMIN_TETAP), 'ujiSenarai');
    assert.strictEqual(u.bil, 4); assert.deepStrictEqual(u.tab, ['Users']); assert.strictEqual(u.adaKp, false);
    assert.deepStrictEqual(u.semuaTab.map((x) => x.nama + ':' + x.jenis), ['Users:delima', 'UsersGuru:delima', 'APDM:kp']);
  });
  uji('pemilik memilih tab No. KP (APDM): No. KP digabung ikut nama → padanan ikut No. KP', () => {
    p.panggil(tokenUji(PEMILIK), 'simpanTetapan', { tabDelima: 'users', tabKp: 'apdm' });
    const u = p.panggil(tokenUji(PEMILIK), 'ujiSenarai');
    assert.strictEqual(u.bil, 4); assert.strictEqual(u.kpDigabung, 4); assert.strictEqual(u.tanpaKp, 0); assert.deepStrictEqual(u.tabKp, ['APDM']);
    const r = p.panggil(tokenUji(ADMIN_TAB), 'padankan', [{ kp: '130202101232', nama: 'NAMA DIEJA LAIN' }]);
    assert.strictEqual(r[0].delima, SITI);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'muatAwal').sebab, 'TIADA_MURID');   // UsersGuru masih tidak dibaca
  });
  uji('padamLaporan: fail ke Trash, baris dibuang, ibu bapa tidak lagi nampak; ID luar senarai diabaikan', () => {
    const r = p.panggil(tokenUji(ADMIN_TAB), 'padamLaporan', [idAhmad, 'fail-tiada', null]);
    assert.strictEqual(r.bil, 1); assert.strictEqual(p.drive.fail.get(idAhmad).dibuang, true);
    assert.strictEqual(p.ss.sheets.Laporan.d.length, 3);
    assert.strictEqual(p.panggil(tokenUji(AHMAD), 'muatAwal').laporan.length, 0);
    tolak(() => p.panggil(tokenUji(AHMAD), 'muatTurun', idAhmad), /Laporan tidak dijumpai/);
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TAB), 'padamLaporan', 'bukan senarai').bil, 0);
  });
}

console.log('\n== Sheet senarai: nama tab & kegagalan ==');
{
  const p = muatPelayan(); isiData(p, { namaTab: 'users' });
  uji('tab bernama tepat "users" dibaca', () => assert.strictEqual(p.panggil(tokenUji(AHMAD), 'muatAwal').peranan, 'IBUBAPA'));
}
{
  const p = muatPelayan(); isiData(p, { namaTab: 'Murid2026' });
  uji('tab "users" tiada: tiada murid dibaca (tab lain seperti UsersGuru tidak digunakan sebagai ganti)', () => {
    assert.strictEqual(p.panggil(tokenUji(AHMAD), 'muatAwal').sebab, 'TIADA_MURID');
    assert.strictEqual(p.panggil(tokenUji(GURU), 'muatAwal').sebab, 'TIADA_MURID');
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TETAP), 'ujiSenarai').bil, 0);
  });
}
{
  const p = muatPelayan(); isiData(p);
  p.ssSenarai.tiadaAkses = true;
  uji('Sheet senarai tidak dapat dibuka: ibu bapa mendapat ralat (bukan data orang lain); admin masih boleh masuk', () => {
    tolak(() => p.panggil(tokenUji(AHMAD), 'muatAwal'), /permission/);
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TETAP), 'muatAwal').peranan, 'ADMIN');
  });
}

console.log('\n== ID DELIMa ditambah SELEPAS laporan dimuat naik ==');
{
  const p = muatPelayan(); isiData(p, { namaTab: 'users' });
  const BARU = 'm-7000001@moe-dl.edu.my', ADMIN = tokenUji(ADMIN_TETAP);
  const tab = p.ssSenarai.sheets.users;
  // laporan dimuat naik ketika murid ini belum ada dalam senarai (lajur ID DELIMa kosong); PDF ada No. KP, tab users tiada No. KP
  const id = p.panggil(ADMIN, 'simpanLaporan', { tajuk: 'PBD Akhir Tahun 2026', kelas: '1 AMANAH', kp: '130909-10-1239', nama: 'Zara Binti Yusof', delima: '', data: pdfUji('zara') }).fileId;
  uji('sebelum ID ditambah: dikira "tiada ID DELIMa"', () => {
    const l = p.panggil(ADMIN, 'senaraiLaporan').find((x) => x.id === id);
    assert.strictEqual(l.delima, '');
    assert.strictEqual(p.panggil(ADMIN, 'muatAwal').ringkasan.find((x) => x.tajuk === 'PBD Akhir Tahun 2026').tanpaDelima, 1);
  });
  uji('ID ditambah dalam Sheet users: cache 10 minit masih lama, tetapi "segar" membacanya semula', () => {
    tab.d.push(tab.d[0].map((h) => (h === 'Nama' ? 'ZARA  BINTI YUSOF' : h === 'Emel' ? BARU : h === 'Kelas' ? '1 AMANAH' : '')));
    assert.strictEqual(p.panggil(ADMIN, 'senaraiLaporan').find((x) => x.id === id).delima, '');
    assert.strictEqual(p.panggil(ADMIN, 'senaraiLaporan', true).find((x) => x.id === id).delima, BARU);
    assert.strictEqual(p.panggil(ADMIN, 'muatAwal').ringkasan.find((x) => x.tajuk === 'PBD Akhir Tahun 2026').tanpaDelima, 0);
  });
  uji('ibu bapa murid itu kini nampak dan boleh membuka laporan yang dimuat naik lebih awal', () => {
    const d = p.panggil(tokenUji(BARU), 'muatAwal');
    assert.deepStrictEqual([d.peranan, d.laporan.map((x) => x.id)], ['IBUBAPA', [id]]);
    assert.ok(Buffer.from(p.panggil(tokenUji(BARU), 'muatTurun', id).data, 'base64').toString().startsWith('%PDF'));
    tolak(() => p.panggil(tokenUji(AHMAD), 'muatTurun', id), /tidak dibenarkan membuka laporan/);
    const l = p.panggil(ADMIN, 'senaraiLaporan').find((x) => x.id === id);
    assert.ok(l.bilMasuk >= 1 && l.bilMuatTurun === 1);
  });
  uji('nama yang dikongsi dua murid ber-ID berlainan tidak dipadankan ikut nama', () => {
    const id2 = p.panggil(ADMIN, 'simpanLaporan', { tajuk: 'PBD Akhir Tahun 2026', kelas: '1 BESTARI', kp: '130808-10-1238', nama: 'Kembar Bin Sama', delima: '', data: pdfUji('kembar') }).fileId;
    ['m-7000002@moe-dl.edu.my', 'm-7000003@moe-dl.edu.my'].forEach((e) => tab.d.push(tab.d[0].map((h) => (h === 'Nama' ? 'KEMBAR BIN SAMA' : h === 'Emel' ? e : ''))));
    assert.strictEqual(p.panggil(ADMIN, 'senaraiLaporan', true).find((x) => x.id === id2).delima, '');
    assert.deepStrictEqual(p.panggil(tokenUji('m-7000002@moe-dl.edu.my'), 'muatAwal').laporan, []);
    tolak(() => p.panggil(tokenUji('m-7000002@moe-dl.edu.my'), 'muatTurun', id2), /tidak dibenarkan membuka laporan/);
  });
}

console.log('\n== Murid bertanda TPS (telah pindah sekolah): tidak boleh log masuk ==');
{
  const sediakan = (kelas) => { const p = muatPelayan(); const x = isiData(p); p.ssSenarai.sheets.Users.d[4][2] = kelas; p.cache.clear(); return { p, failLama: x.failLama }; };
  uji('murid yang kelasnya TPS: peranan TIADA dengan sebab PINDAH, tiada laporan; laporannya tidak boleh dilihat atau dimuat turun', () => {
    const { p, failLama } = sediakan('TPS');
    const d = p.panggil(tokenUji(IMAN), 'muatAwal');
    assert.deepStrictEqual([d.peranan, d.sebab, d.laporan, d.murid], ['TIADA', 'PINDAH', undefined, undefined]);
    tolak(() => p.panggil(tokenUji(IMAN), 'lihatLaporan', failLama), /tidak dibenarkan membuka laporan ini/);
    tolak(() => p.panggil(tokenUji(IMAN), 'muatTurun', failLama), /tidak dibenarkan membuka laporan ini/);
    assert.strictEqual(p.panggil(tokenUji(AHMAD), 'muatAwal').peranan, 'IBUBAPA');                 // murid lain tidak terjejas
  });
  uji('admin masih boleh membuka laporan murid TPS (rekod kekal), termasuk melalui Lihat sebagai ibu bapa', () => {
    const { p, failLama } = sediakan('TPS');
    assert.ok(p.panggil(tokenUji(ADMIN_TETAP), 'muatTurun', failLama).data);
    assert.strictEqual(p.panggil(tokenUji(ADMIN_TETAP), 'lihatSebagaiIbuBapa', 'm-1000004@moe-dl.edu.my').murid.nama, 'NUR IMAN BINTI HASSAN');
  });
  uji('kelas yang sekadar mengandungi huruf TPS tidak disekat; akaun yang tiada dalam senarai kekal TIADA_MURID', () => {
    const { p } = sediakan('ATPS');
    assert.strictEqual(p.panggil(tokenUji(IMAN), 'muatAwal').peranan, 'IBUBAPA');
    assert.strictEqual(p.panggil(tokenUji(LUAR), 'muatAwal').sebab, 'TIADA_MURID');
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  uji('bukaan dikira mengikut peranan (IBUBAPA, ADMIN, TIADA); pengguna yang sama sekali sehari; hanya admin tetap membaca statistik', () => {
    const p = muatPelayan(); isiData(p);
    p.panggil(tokenUji(IMAN), 'muatAwal'); p.panggil(tokenUji(IMAN), 'muatAwal'); p.panggil(tokenUji(AHMAD), 'muatAwal');
    p.panggil(tokenUji(LUAR), 'muatAwal'); p.panggil(tokenUji(ADMIN_TETAP), 'muatAwal'); p.panggil(tokenUji(ADMIN_TETAP), 'senaraiLaporan');
    const s = p.panggil(tokenUji(ADMIN_TETAP), 'statistik');
    assert.deepStrictEqual([s.modul, s.hari.length, s.hari[0].t === s.hariIni, JSON.parse(JSON.stringify(s.hari[0].buka)), JSON.parse(JSON.stringify(s.hari[0].pengguna))],
      ['pbdku', 1, true, { IBUBAPA: 3, TIADA: 1, ADMIN: 1 }, { IBUBAPA: 2, TIADA: 1, ADMIN: 1 }]);
    tolak(() => p.panggil(tokenUji(IMAN), 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    tolak(() => p.panggil(tokenUji(ADMIN_TAB), 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);      // admin PBDku dalam tab Admin bukan admin MyKUSESS
    assert.ok(!/@|IMAN|AHMAD/.test(p.props.get('ST_' + s.hariIni)));
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
