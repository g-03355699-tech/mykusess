/* Ujian API Jadualku (apps-script/jadualku/Jadualku.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/jadualku/uji-api.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { muatPelayan, isiData, tambahFail, tokenUji, ID_FOLDER, ID_FOLDER_LAIN, FAIL_UJI } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
  return err.message;
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const ADMIN = 'ibrahim.kadri@kusess.edu.my', HAMIDAH = 'g-10000001@moe-dl.edu.my', HAZLIZA = 'hazliza@kusess.edu.my', SALIZA = 'g-10000003@moe-dl.edu.my';
const AHMAD = 'm-1000001@moe-dl.edu.my', IMAN = 'm-1000004@moe-dl.edu.my', ALUMNI = 'm-0900006@moe-dl.edu.my', LUAR = 'orang.luar@gmail.com';
const ta = tokenUji(ADMIN), tg = tokenUji(HAMIDAH), tm = tokenUji(AHMAD);
function baharu(opts) { const p = muatPelayan(); isiData(p, opts); p.jam = '2026-12-02 10:00:00'; p.sandbox.console = { error() {}, log() {}, warn() {} }; return p; }
const idFail = (p, nama) => p.failJadual[nama].getId();
const ikut = (d, jenis) => d.jadual.filter((b) => b.jenis === jenis).map((b) => b.nama);
const bait = (p, nama) => Buffer.from(Uint8Array.from(p.failJadual[nama].bait.map((b) => b & 255))).toString('base64');
const majuJam = (p, saat) => { const d = new Date(Date.parse(p.jam.replace(' ', 'T') + '+08:00') + saat * 1000 + 8 * 3600000); p.jam = d.toISOString().slice(0, 19).replace('T', ' '); };
const tetapkan = (p, t) => p.panggil(ta, 'simpanTetapan', Object.assign({ folder: ID_FOLDER }, t));

console.log('\n== Akses: log masuk wajib ==');
{
  const p = baharu();
  uji('tanpa token, token palsu atau token projek lain: semua fungsi ditolak', () => {
    [['muatAwal'], ['fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')], ['simpanTetapan', {}]].forEach((a) => {
      tolak(() => p.panggil('', ...a), /^SESI_TAMAT/);
      tolak(() => p.panggil(tokenUji(HAMIDAH, { __sig: 'palsu' }), ...a), /^SESI_TAMAT/);
      tolak(() => p.panggil(tokenUji(HAMIDAH, { aud: 'projek-lain' }), ...a), /^AKSES_DITOLAK/);
      tolak(() => p.panggil(tokenUji(HAMIDAH, { firebase: { sign_in_provider: 'password' } }), ...a), /^AKSES_DITOLAK/);
    });
    sama(p.stat.failDibaca, []);
  });
  uji('fungsi dalaman tidak boleh dipanggil', () => {
    ['siapa_', 'murid_', 'guru_', 'senaraiFail_', 'kelaskan_', 'jadualUntuk_', 'versiBoleh_', 'bolehLihat_', 'tetapan_', 'kemasTetapan_', 'jadualkuUji', 'doPost', 'constructor', ''].forEach((f) =>
      tolak(() => p.panggil(ta, f), /Fungsi tidak dikenali/));
  });
  uji('akaun yang bukan guru dan bukan murid: peranan TIADA tanpa sebarang jadual; fail ditolak tanpa membaca Drive', () => {
    const d = p.panggil(tokenUji(LUAR), 'muatAwal');
    sama(d, { versi: '1.4.2', sekolah: 'SM Sains Kuala Selangor', url: 'https://mykusess.web.app/jadualku/', peranan: 'TIADA', emel: LUAR, sebab: 'BUKAN_WARGA' });
    tolak(() => p.panggil(tokenUji(LUAR), 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /^TIADA_AKSES: Akaun orang\.luar@gmail\.com tiada dalam senarai guru atau murid/);
    tolak(() => p.panggil(tokenUji(LUAR), 'simpanTetapan', {}), /^TIADA_AKSES: Hanya admin/);
    sama(p.stat.failDibaca, []);
  });
  uji('peranan (untuk portal): GURU, MURID atau LAIN dengan nama daripada senarai; tanpa emel, tanpa membaca jadual, tidak dikira dalam statistik; token tetap wajib', () => {
    const q = baharu();
    sama([q.panggil(tg, 'peranan').peranan, q.panggil(tm, 'peranan').peranan, q.panggil(ta, 'peranan').peranan, q.panggil(tokenUji(HAZLIZA), 'peranan').peranan],
      ['GURU', 'MURID', 'GURU', 'GURU']);
    sama(q.panggil(tokenUji(LUAR), 'peranan'), { peranan: 'LAIN', nama: '', sebab: 'BUKAN_WARGA' });
    sama(q.panggil(tokenUji('m-1100007@moe-dl.edu.my'), 'peranan'), { peranan: 'LAIN', nama: '', sebab: 'PINDAH' });          // murid bertanda TPS
    const g = q.panggil(tg, 'peranan'), m = q.panggil(tm, 'peranan');
    sama([Object.keys(g).sort(), typeof g.nama, g.nama.length > 3, m.nama.length > 3, JSON.stringify([g, m]).indexOf('@')], [['nama', 'peranan', 'sebab'], 'string', true, true, -1]);
    // emel peribadi pada baris guru (Gmail) dan ID DELIMa format baharu (tanpa g-): hanya domain sekolah dikira; Jadualku sendiri tidak berubah
    const r = baharu();
    r.ss.sheets.UsersGuru.d.push(['G020', 'ROHANA BINTI SALLEH', 'rohana.salleh@moe-dl.edu.my, rohana.peribadi@gmail.com', 'Guru', '', '', '']);
    sama([r.panggil(tokenUji('rohana.salleh@moe-dl.edu.my'), 'peranan'), r.panggil(tokenUji('rohana.peribadi@gmail.com'), 'peranan'), r.panggil(tokenUji('rohana.peribadi@gmail.com'), 'muatAwal').peranan],
      [{ peranan: 'GURU', nama: 'ROHANA BINTI SALLEH', sebab: '' }, { peranan: 'LAIN', nama: '', sebab: 'DOMAIN' }, 'GURU']);
    tolak(() => q.panggil('', 'peranan'), /^SESI_TAMAT/);
    tolak(() => q.panggil(tokenUji(HAMIDAH, { aud: 'projek-lain' }), 'peranan'), /^AKSES_DITOLAK/);
    sama([q.stat.failDibaca, q.panggil(ta, 'statistik').hari], [[], []]);
  });
  uji('GET /exec memulangkan versi sahaja', () => {
    sama(JSON.parse(p.doGet().teks), { ok: true, app: 'Jadualku MyKUSESS API', versi: '1.4.2' });
  });
}

console.log('\n== Murid (ID DELIMa murid): jadual kelas sahaja ==');
{
  const p = baharu();
  uji('murid menerima jadual KELAS sahaja (versi terkini), dengan kelas sendiri sebagai milik; tiada nama guru, bilik atau induk dalam jawapan', () => {
    const d = p.panggil(tm, 'muatAwal');
    sama([d.peranan, d.nama, d.admin, d.kelas, d.lihat, d.versiJadual], ['MURID', 'AHMAD BIN ALI', false, '1 BERLIAN', 'semua', '2026 V4.16']);
    sama(ikut(d, 'kelas'), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP']);
    sama(d.jadual.length, 5);
    sama(d.milik, idFail(p, '2026 V4.16 1 BERLIAN.pdf'));
    const teks = JSON.stringify(d);
    ['HAMIDAH', 'HAZLIZA', 'SALIZA', 'ZAINAB', 'TAN MEI', 'MAKMAL', 'KULIAH', 'PSS', 'INDUK', 'DEWAN', 'tetapan', 'semakan', ID_FOLDER, '.pdf'].forEach((x) =>
      assert.ok(teks.indexOf(x) < 0, 'jawapan murid mengandungi "' + x + '"'));
    sama(Object.keys(d.jadual[0]).sort(), ['id', 'jenis', 'k', 'kelas', 'kemas', 'nama', 'saiz', 'tkt']);
  });
  uji('murid boleh membuka jadual kelas sendiri dan kelas lain: kandungan PDF yang betul', () => {
    const f = p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'));
    sama([f.nama, f.jenis, f.data], ['2026 V4.16 1 BERLIAN.pdf', 'application/pdf', bait(p, '2026 V4.16 1 BERLIAN.pdf')]);
    sama(p.panggil(tm, 'fail', idFail(p, '2026 V4.16 5 NILAM DLP.pdf')).data, bait(p, '2026 V4.16 5 NILAM DLP.pdf'));
  });
  uji('murid TIDAK boleh mengambil jadual guru, bilik, induk, versi lama atau fail luar folder walaupun mengetahui id fail; Drive tidak dibaca', () => {
    p.stat.failDibaca.length = 0;
    ['2026 V4.16 NOR HAMIDAH BINTI AHMAD.pdf', '2026 V4.16 ZAINAB BINTI OMAR.pdf', '2026 V4.16 TAN MEI LING.pdf', '2026 V4.16 MAKMAL FIZIK 1.pdf', '2026 V4.16 PSS.pdf',
      '2026 V4.16 JADUAL INDUK GURU.pdf', '2026 V4.16 JADUAL INDUK KELAS.pdf', '2026 V4.16 DEWAN BESAR.pdf', '2026 V4.9 1 BERLIAN.pdf', '2025 V5.2 1 BERLIAN.pdf',
      'nota.docx', 'rahsia.pdf'].forEach((n) => tolak(() => p.panggil(tm, 'fail', idFail(p, n)), /tidak dijumpai atau tidak dibenarkan/));
    [null, 12345, '', 'x', '../../etc', 'a'.repeat(200), { id: 1 }].forEach((id) => tolak(() => p.panggil(tm, 'fail', id), /Jadual tidak sah/));
    sama(p.stat.failDibaca, []);
  });
  uji('kelas murid dipadankan walaupun nama fail membawa tambahan (INTAN → 2 INTAN DLP)', () => {
    const d = p.panggil(tokenUji(IMAN), 'muatAwal');
    sama([d.nama, d.kelas, d.milik], ['NUR IMAN BINTI HASSAN', '2 INTAN', idFail(p, '2026 V4.16 2 INTAN DLP.pdf')]);
  });
  uji('bekas murid (T5 [2024], tanpa tingkatan semasa): boleh melihat senarai kelas tetapi tiada kelas sendiri', () => {
    const d = p.panggil(tokenUji(ALUMNI), 'muatAwal');
    sama([d.peranan, d.kelas, d.milik, d.jadual.length], ['MURID', '', '', 5]);
  });
  uji('murid bertanda TPS (telah pindah sekolah): tiada akses; tiada jadual dalam jawapan; fail ditolak tanpa membaca Drive', () => {
    const tt = tokenUji('m-1100007@moe-dl.edu.my'), d = p.panggil(tt, 'muatAwal');
    sama(d, { versi: '1.4.2', sekolah: 'SM Sains Kuala Selangor', url: 'https://mykusess.web.app/jadualku/', peranan: 'TIADA', emel: 'm-1100007@moe-dl.edu.my', sebab: 'PINDAH' });
    p.stat.failDibaca.length = 0;
    tolak(() => p.panggil(tt, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /^TIADA_AKSES: Akaun m-1100007@moe-dl\.edu\.my bertanda TPS \(telah pindah sekolah\)/);
    sama(p.stat.failDibaca, []);
  });
  uji('murid tidak boleh menyimpan tetapan', () => {
    tolak(() => p.panggil(tm, 'simpanTetapan', { folder: ID_FOLDER, lihat: 'semua' }), /^TIADA_AKSES: Hanya admin/);
    sama(JSON.parse(p.props.get('JW_TETAPAN')), { folder: ID_FOLDER });
  });
}

console.log('\n== Murid: tetapan admin "kelas sendiri sahaja" ==');
{
  const p = baharu();
  uji('lihat = sendiri: murid menerima jadual kelasnya sahaja dan tidak boleh membuka kelas lain', () => {
    sama(tetapkan(p, { lihat: 'sendiri' }).tetapan.lihat, 'sendiri');
    const d = p.panggil(tm, 'muatAwal');
    sama([d.lihat, ikut(d, 'kelas'), d.milik], ['sendiri', ['1 BERLIAN'], idFail(p, '2026 V4.16 1 BERLIAN.pdf')]);
    sama(p.panggil(tm, 'fail', d.milik).nama, '2026 V4.16 1 BERLIAN.pdf');
    p.stat.failDibaca.length = 0;
    ['2026 V4.16 1 DELIMA.pdf', '2026 V4.16 2 INTAN DLP.pdf', '2026 V4.16 NOR HAMIDAH BINTI AHMAD.pdf'].forEach((n) =>
      tolak(() => p.panggil(tm, 'fail', idFail(p, n)), /tidak dijumpai atau tidak dibenarkan/));
    sama(p.stat.failDibaca, []);
  });
  uji('lihat = sendiri: murid tanpa kelas yang sepadan tidak menerima sebarang jadual', () => {
    const d = p.panggil(tokenUji(ALUMNI), 'muatAwal');
    sama([d.peranan, d.jadual, d.milik], ['MURID', [], '']);
    tolak(() => p.panggil(tokenUji(ALUMNI), 'fail', idFail(p, '2026 V4.16 5 NILAM DLP.pdf')), /tidak dijumpai atau tidak dibenarkan/);
  });
  uji('guru tidak terjejas oleh tetapan itu', () => {
    sama(ikut(p.panggil(tg, 'muatAwal'), 'kelas').length, 5);
  });
}

console.log('\n== Guru (ID DELIMa guru): semua jadual ==');
{
  const p = baharu();
  let d;
  uji('guru menerima jadual guru, kelas, bilik dan induk versi terkini; jenis dikenali daripada nama fail', () => {
    d = p.panggil(tg, 'muatAwal');
    sama([d.peranan, d.nama, d.admin, d.versiJadual, d.kini], ['GURU', 'NOR HAMIDAH BINTI AHMAD', false, '2026 V4.16', '2026-12-02 10:00:00']);
    sama(ikut(d, 'guru'), ['HAZLIZA BINTI ABD HALIM', 'NOR HAMIDAH BINTI AHMAD', 'SALIZA BINTI ABDUL GHANI', 'ZAINAB BINTI OMAR']);
    sama(ikut(d, 'kelas'), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP']);
    sama(ikut(d, 'bilik'), ['BILIK KULIAH 2', 'DEWAN BESAR', 'MAKMAL FIZIK 1', 'PSS', 'TAN MEI LING']);
    sama(ikut(d, 'induk'), ['JADUAL INDUK GURU', 'JADUAL INDUK KELAS']);
    sama(d.jadual.length, 16);
    assert.ok(!('tetapan' in d) && !('semakan' in d) && !('lihat' in d));
    assert.ok(JSON.stringify(d).indexOf(ID_FOLDER) < 0);
  });
  uji('"Jadual saya": nama fail yang sama dengan UsersGuru; BT = BINTI; nama tanpa BINTI dipadankan secara longgar', () => {
    sama(d.milik, idFail(p, '2026 V4.16 NOR HAMIDAH BINTI AHMAD.pdf'));
    sama(p.panggil(tokenUji(HAZLIZA), 'muatAwal').milik, idFail(p, '2026 V4.16 HAZLIZA BT ABD HALIM.pdf'));
    sama(p.panggil(tokenUji(SALIZA), 'muatAwal').milik, idFail(p, '2026 V4.16 SALIZA ABDUL GHANI.pdf'));
  });
  uji('guru boleh membuka mana-mana jadual; nama fail asal untuk muat turun', () => {
    ['2026 V4.16 NOR HAMIDAH BINTI AHMAD.pdf', '2026 V4.16 HAZLIZA BT ABD HALIM.pdf', '2026 V4.16 1 DELIMA.pdf', '2026 V4.16 MAKMAL FIZIK 1.pdf', '2026 V4.16 JADUAL INDUK GURU.pdf',
      '2026 V4.16 DEWAN BESAR.pdf'].forEach((n) => sama(p.panggil(tg, 'fail', idFail(p, n)), { id: idFail(p, n), nama: n, jenis: 'application/pdf', data: bait(p, n) }));
  });
  uji('guru juga tidak boleh mengambil versi lama, fail bukan PDF atau fail di luar folder jadual', () => {
    p.stat.failDibaca.length = 0;
    ['2026 V4.9 1 BERLIAN.pdf', '2026 V4.9 NOR HAMIDAH BINTI AHMAD.pdf', '2025 V5.2 1 BERLIAN.pdf', 'nota.docx', 'rahsia.pdf'].forEach((n) =>
      tolak(() => p.panggil(tg, 'fail', idFail(p, n)), /tidak dijumpai atau tidak dibenarkan/));
    sama(p.stat.failDibaca, []);
  });
  uji('guru bukan admin tidak boleh menyimpan tetapan', () => {
    tolak(() => p.panggil(tg, 'simpanTetapan', { folder: ID_FOLDER_LAIN }), /^TIADA_AKSES: Hanya admin/);
    sama(JSON.parse(p.props.get('JW_TETAPAN')), { folder: ID_FOLDER });
  });
  uji('emel yang dikongsi oleh dua guru berlainan bukan akaun peribadi: ditolak', () => {
    const q = baharu();
    q.ss.sheets.UsersGuru.d.push(['G010', 'GURU SATU', 'pejabat@kusess.edu.my', 'Guru', '', '', ''], ['G011', 'GURU DUA', 'pejabat@kusess.edu.my', 'Guru', '', '', '']);
    sama(q.panggil(tokenUji('pejabat@kusess.edu.my'), 'muatAwal').peranan, 'TIADA');
  });
  uji('guru yang baru ditambah ke UsersGuru dikenali selepas seminit (senarai guru dicache)', () => {
    const q = baharu();
    sama(q.panggil(tokenUji('g-10000099@moe-dl.edu.my'), 'muatAwal').peranan, 'TIADA');
    q.ss.sheets.UsersGuru.d.push(['G099', 'GURU BAHARU BIN ALI', 'g-10000099@moe-dl.edu.my', 'Guru', '', '', '']);
    sama(q.panggil(tokenUji('g-10000099@moe-dl.edu.my'), 'muatAwal').peranan, 'TIADA');
    majuJam(q, 61);
    [...q.cache.keys()].filter((k) => k.indexOf('jw_m_') === 0).forEach((k) => q.cache.delete(k));
    const d2 = q.panggil(tokenUji('g-10000099@moe-dl.edu.my'), 'muatAwal');
    sama([d2.peranan, d2.nama, d2.milik], ['GURU', 'GURU BAHARU BIN ALI', '']);
  });
}

console.log('\n== Versi jadual (awalan nama fail) ==');
{
  uji('nama fail dipecahkan kepada tahun, versi dan nama; versi dibanding mengikut bahagian nombor (4.16 > 4.9)', () => {
    const p = baharu(), h = p.nilai('huraiNama_'), b = p.nilai('bandingVersi_');
    sama(h('2026 V4.16 4 NILAM DLP.pdf'), { tahun: 2026, versi: '4.16', tag: '2026 V4.16', nama: '4 NILAM DLP' });
    sama(h('2026  v4.16   ADLIN FARAHIN BINTI ABU KHIR.PDF'), { tahun: 2026, versi: '4.16', tag: '2026 V4.16', nama: 'ADLIN FARAHIN BINTI ABU KHIR' });
    sama(h('MAKMAL FIZIK 1.pdf'), { tahun: 0, versi: '', tag: '', nama: 'MAKMAL FIZIK 1' });
    sama(h('2026 4 DELIMA.pdf'), { tahun: 0, versi: '', tag: '', nama: '2026 4 DELIMA' });
    assert.ok(b({ tahun: 2026, versi: '4.16' }, { tahun: 2026, versi: '4.9' }) > 0 && b({ tahun: 2025, versi: '5.2' }, { tahun: 2026, versi: '4.9' }) < 0 && b({ tahun: 2026, versi: '4.16' }, { tahun: 2026, versi: '4.16' }) === 0);
  });
  uji('admin memilih versi lain: versi itu sahaja dipaparkan; kembali ke automatik = versi terkini', () => {
    const p = baharu();
    let d = tetapkan(p, { versi: '2026 V4.9' });
    sama([d.versiJadual, d.tetapan.versi, d.jadual.map((b) => b.nama)], ['2026 V4.9', '2026 V4.9', ['NOR HAMIDAH BINTI AHMAD', '1 BERLIAN']]);
    sama(d.semakan.versiAda, [{ tag: '2026 V4.16', bil: 16 }, { tag: '2026 V4.9', bil: 2 }, { tag: '2025 V5.2', bil: 1 }]);
    sama(p.panggil(tg, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf')).nama, '2026 V4.9 1 BERLIAN.pdf');
    tolak(() => p.panggil(tg, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /tidak dijumpai atau tidak dibenarkan/);
    d = tetapkan(p, { versi: 'auto' });
    sama([d.versiJadual, d.tetapan.versi, d.jadual.length], ['2026 V4.16', 'auto', 16]);
    sama(tetapkan(p, { versi: '2030 V9.9' }).versiJadual, '2026 V4.16');            // versi yang tiada dalam folder: versi terkini dipakai
  });
  uji('fail tanpa awalan versi sentiasa dipaparkan; dua fail bagi jadual yang sama: yang diubah paling akhir', () => {
    const p = baharu();
    tambahFail(p, ID_FOLDER, '3 ZAMRUD.pdf', '2026-11-20');
    const lama = tambahFail(p, ID_FOLDER, '2026 V4.16 1 DELIMA (1).pdf', '2026-11-10'), salinan = tambahFail(p, ID_FOLDER, '2026 V4.16  1  delima.pdf', '2026-11-25');
    const d = p.panggil(tg, 'muatAwal');
    sama(ikut(d, 'kelas'), ['1 BERLIAN', '1 DELIMA', '1 DELIMA (1)', '2 INTAN DLP', '2 NILAM', '3 ZAMRUD', '5 NILAM DLP']);
    sama(d.jadual.filter((b) => b.nama === '1 DELIMA')[0].id, salinan.getId());
    assert.ok(lama.getId() !== salinan.getId());
  });
}

console.log('\n== Versi lama sebagai rujukan ==');
{
  const V416 = '2026 V4.16', V49 = '2026 V4.9', V52 = '2025 V5.2';
  const lama = (p, t, versi) => p.panggil(t, 'muatAwal', false, versi);
  uji('lalai: guru dan murid ditawarkan versi semasa dan semua versi yang lebih lama; versi semasa dipulangkan jika tiada versi diminta', () => {
    const p = baharu(), g = p.panggil(tg, 'muatAwal'), m = p.panggil(tm, 'muatAwal');
    sama([g.versiJadual, g.versiSemasa, g.versiAda, g.versiLama], [V416, V416, [V416, V49, V52], false]);
    sama([m.versiJadual, m.versiSemasa, m.versiAda, m.versiLama], [V416, V416, [V416, V49, V52], false]);
  });
  uji('guru memilih versi lama: jadual versi itu sahaja, jadual sendiri versi itu sebagai milik, tiada tanda Baharu; failnya boleh dibuka dengan menyatakan versi', () => {
    const p = baharu(), d = lama(p, tg, V49);
    sama([d.versiJadual, d.versiSemasa, d.versiLama, d.jadual.map((b) => b.nama), d.jadual.filter((b) => b.baharu)], [V49, V416, true, ['NOR HAMIDAH BINTI AHMAD', '1 BERLIAN'], []]);
    sama(d.milik, idFail(p, '2026 V4.9 NOR HAMIDAH BINTI AHMAD.pdf'));
    sama(p.panggil(tg, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf'), V49).nama, '2026 V4.9 1 BERLIAN.pdf');
    sama(p.panggil(tg, 'fail', idFail(p, '2025 V5.2 1 BERLIAN.pdf'), V52).data, bait(p, '2025 V5.2 1 BERLIAN.pdf'));
    // id fail mesti milik versi yang dinyatakan: tanpa versi = versi semasa sahaja
    tolak(() => p.panggil(tg, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf')), /tidak dijumpai atau tidak dibenarkan/);
    tolak(() => p.panggil(tg, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf'), V52), /tidak dijumpai atau tidak dibenarkan/);
    tolak(() => p.panggil(tg, 'fail', idFail(p, '2026 V4.16 1 DELIMA.pdf'), V49), /tidak dijumpai atau tidak dibenarkan/);
  });
  uji('murid dalam versi lama: jadual KELAS versi itu sahaja; jadual guru versi lama tetap ditolak', () => {
    const p = baharu(), d = lama(p, tm, V49);
    sama([d.versiJadual, d.versiLama, d.jadual.map((b) => [b.jenis, b.nama]), d.milik], [V49, true, [['kelas', '1 BERLIAN']], idFail(p, '2026 V4.9 1 BERLIAN.pdf')]);
    assert.ok(JSON.stringify(d).indexOf('HAMIDAH') < 0);
    sama(p.panggil(tm, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf'), V49).nama, '2026 V4.9 1 BERLIAN.pdf');
    p.stat.failDibaca.length = 0;
    tolak(() => p.panggil(tm, 'fail', idFail(p, '2026 V4.9 NOR HAMIDAH BINTI AHMAD.pdf'), V49), /tidak dijumpai atau tidak dibenarkan/);
    sama(p.stat.failDibaca, []);
  });
  uji('tetapan versiLama = guru: murid hanya menerima versi semasa (permintaan versi lama diabaikan, fail ditolak); guru masih boleh', () => {
    const p = baharu();
    sama(tetapkan(p, { versiLama: 'guru' }).tetapan.versiLama, 'guru');
    const m = lama(p, tm, V49);
    sama([m.versiAda, m.versiJadual, m.versiLama, m.jadual.length], [[V416], V416, false, 5]);
    tolak(() => p.panggil(tm, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf'), V49), /tidak dijumpai atau tidak dibenarkan/);
    sama([lama(p, tg, V49).versiJadual, p.panggil(tg, 'muatAwal').versiAda], [V49, [V416, V49, V52]]);
  });
  uji('tetapan versiLama = tiada: guru dan murid hanya versi semasa; admin sentiasa boleh melihat semua versi', () => {
    const p = baharu();
    tetapkan(p, { versiLama: 'tiada' });
    [tg, tm].forEach((t) => {
      const d = lama(p, t, V49);
      sama([d.versiAda, d.versiJadual, d.versiLama], [[V416], V416, false]);
      tolak(() => p.panggil(t, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf'), V49), /tidak dijumpai atau tidak dibenarkan/);
    });
    const a = lama(p, ta, V49);
    sama([a.versiAda, a.versiJadual, a.versiLama, a.jadual.length], [[V416, V49, V52], V49, true, 2]);
    sama(tetapkan(p, { versiLama: 'entah' }).tetapan.versiLama, 'semua');
  });
  uji('versi yang LEBIH BAHARU daripada versi semasa (admin memaparkan versi lama) tidak ditawarkan atau dihidangkan kepada guru dan murid', () => {
    const p = baharu();
    tetapkan(p, { versi: V49 });
    [tg, tm].forEach((t) => {
      const d = lama(p, t, V416);
      sama([d.versiSemasa, d.versiAda, d.versiJadual, d.versiLama], [V49, [V49, V52], V49, false]);
      tolak(() => p.panggil(t, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'), V416), /tidak dijumpai atau tidak dibenarkan/);
    });
    const a = lama(p, ta, V416);
    sama([a.versiAda, a.versiJadual, a.versiLama, a.jadual.length], [[V416, V49, V52], V416, true, 16]);
    sama(p.panggil(ta, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'), V416).nama, '2026 V4.16 1 BERLIAN.pdf');
  });
  uji('versi yang tiada dalam folder atau nilai yang bukan teks: versi semasa dipulangkan', () => {
    const p = baharu();
    ['2030 V9.9', '', null, 42, { a: 1 }, '2026 V4.9; DROP'].forEach((v) => sama([lama(p, tg, v).versiJadual, lama(p, tg, v).versiLama], [V416, false]));
    sama(lama(p, tg, '  2026   v4.9 ').versiJadual, V49);
  });
  uji('jadual yang disorok juga disorok dalam versi lama; fail tanpa awalan versi muncul dalam setiap versi', () => {
    const p = baharu();
    tambahFail(p, ID_FOLDER, 'DEWAN MAKAN.pdf', '2026-11-20');
    tetapkan(p, { sorok: { '1 BERLIAN': 1 } });
    const d = lama(p, tg, V49);
    sama(d.jadual.map((b) => b.nama), ['NOR HAMIDAH BINTI AHMAD', 'DEWAN MAKAN']);
    tolak(() => p.panggil(tg, 'fail', idFail(p, '2026 V4.9 1 BERLIAN.pdf'), V49), /tidak dijumpai atau tidak dibenarkan/);
  });
  uji('admin yang melihat versi lama: semakan dan bilangan tetap bagi versi SEMASA', () => {
    const p = baharu(), a = lama(p, ta, V49);
    sama([a.jadual.length, a.semakan.versiDipakai, a.semakan.bil, a.semakan.fail.length], [2, V416, { guru: 4, kelas: 5, bilik: 5, induk: 2, sorok: 0 }, 16]);
  });
  uji('versi baharu tahun berikutnya (2027 V1.00) menjadi versi semasa; versi 2026 kekal boleh dirujuk', () => {
    const p = baharu();
    ['2027 V1.00 1 BERLIAN.pdf', '2027 V1.00 NOR HAMIDAH BINTI AHMAD.pdf'].forEach((n) => tambahFail(p, ID_FOLDER, n, '2026-12-02'));
    majuJam(p, 61);
    const d = p.panggil(tg, 'muatAwal', true);
    sama([d.versiJadual, d.versiSemasa, d.versiAda, d.jadual.map((b) => b.nama)], ['2027 V1.00', '2027 V1.00', ['2027 V1.00', V416, V49, V52], ['NOR HAMIDAH BINTI AHMAD', '1 BERLIAN']]);
    const lamaD = lama(p, tg, V416);
    sama([lamaD.versiLama, lamaD.jadual.length, lamaD.milik], [true, 16, idFail(p, '2026 V4.16 NOR HAMIDAH BINTI AHMAD.pdf')]);
  });
}

console.log('\n== Jadual tahun baharu: guru dahulu, murid selepas admin membuka tahun itu (tab Users) ==');
{
  const V416 = '2026 V4.16', V49 = '2026 V4.9', V52 = '2025 V5.2', V27 = '2027 V1.00';
  const F27 = ['2027 V1.00 1 BERLIAN.pdf', '2027 V1.00 2 BERLIAN.pdf', '2027 V1.00 NOR HAMIDAH BINTI AHMAD.pdf'];
  /** Folder dengan jadual 2027 yang baru dimuat naik; tab Users belum dikemas kini (AHMAD masih 1 BERLIAN). */
  const tambah27 = (p) => F27.forEach((n) => { p.failJadual[n] = tambahFail(p, ID_FOLDER, n, '2026-12-02'); });
  function dengan2027() { const p = baharu(); tambah27(p); majuJam(p, 61); p.panggil(ta, 'muatAwal', true); return p; }
  uji('jadual 2027 dimuat naik: guru terus melihat 2027; murid KEKAL pada versi 2026 terkini dengan kelas sendirinya, dan diberitahu tahun 2027 sedang menunggu', () => {
    const p = dengan2027(), g = p.panggil(tg, 'muatAwal'), m = p.panggil(tm, 'muatAwal');
    sama([g.versiJadual, g.versiSemasa, g.versiAda, g.tahunMenunggu], [V27, V27, [V27, V416, V49, V52], null]);
    sama([m.versiJadual, m.versiSemasa, m.versiLama, m.versiAda, m.tahunMenunggu, m.kelas, m.milik], [V416, V416, false, [V416, V49, V52], 2027, '1 BERLIAN', idFail(p, '2026 V4.16 1 BERLIAN.pdf')]);
    sama(ikut(m, 'kelas'), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP']);
    assert.ok(JSON.stringify(m).indexOf('2027 V') < 0 && JSON.stringify(m).indexOf('2 BERLIAN') < 0, 'jawapan murid menyebut versi atau kelas 2027');
  });
  uji('murid tidak boleh meminta versi 2027 atau mengambil fail 2027 walaupun mengetahui id failnya', () => {
    const p = dengan2027(), m = p.panggil(tm, 'muatAwal', false, V27);
    sama([m.versiJadual, m.versiLama, m.jadual.length], [V416, false, 5]);
    p.stat.failDibaca.length = 0;
    tolak(() => p.panggil(tm, 'fail', idFail(p, F27[0])), /tidak dijumpai atau tidak dibenarkan/);
    tolak(() => p.panggil(tm, 'fail', idFail(p, F27[0]), V27), /tidak dijumpai atau tidak dibenarkan/);
    tolak(() => p.panggil(tm, 'fail', idFail(p, F27[1]), V27), /tidak dijumpai atau tidak dibenarkan/);
    sama(p.stat.failDibaca, []);
    sama(p.panggil(tg, 'fail', idFail(p, F27[0])).nama, F27[0]);                     // guru boleh
    sama(p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')).nama, '2026 V4.16 1 BERLIAN.pdf');
  });
  uji('admin diberitahu apa yang dilihat murid; hanya admin boleh membuka tahun; tahun mesti antara 2026 dan tahun kalendar + 1', () => {
    const p = dengan2027(), a = p.panggil(ta, 'muatAwal');
    sama(a.murid, { tahun: 2026, tahunMula: 2026, tahunMaks: 2027, versi: V416, versiGuru: V27, tahunGuru: 2027, menunggu: true });
    tolak(() => p.panggil(tg, 'simpanTetapan', { folder: ID_FOLDER, tahunMurid: 2027 }), /Hanya admin MyKUSESS/);
    tolak(() => p.panggil(tm, 'simpanTetapan', { folder: ID_FOLDER, tahunMurid: 2027 }), /Hanya admin MyKUSESS/);
    [2025, 2028, '2027.5', 'abc', -1].forEach((x) => tolak(() => tetapkan(p, { tahunMurid: x }), /Tahun jadual untuk murid mesti antara 2026 dan 2027/));
    sama(p.panggil(tm, 'muatAwal').versiJadual, V416);
  });
  uji('admin membuka 2027 kepada murid (selepas tab Users dikemas kini): murid melihat 2027 dengan kelas baharunya; boleh dikunci semula', () => {
    const p = dengan2027();
    // admin mengemas kini tab Users: AHMAD naik ke 2 BERLIAN
    const u = p.ss.sheets.Users.d, h = u[0], iE = h.indexOf('Emel'), iT = h.indexOf('Tahap/Tgkt'), baris = u.find((r) => r[iE] === AHMAD);
    assert.strictEqual(baris[iT], 'T1');
    baris[iT] = 'T2';
    p.cache.clear();
    const d = tetapkan(p, { tahunMurid: 2027 });
    sama([d.tetapan.tahunMurid, d.murid.menunggu, d.murid.versi], [2027, false, V27]);
    const m = p.panggil(tm, 'muatAwal');
    sama([m.versiJadual, m.versiSemasa, m.tahunMenunggu, m.kelas, m.milik, m.versiAda], [V27, V27, null, '2 BERLIAN', idFail(p, F27[1]), [V27, V416, V49, V52]]);
    sama(p.panggil(tm, 'fail', idFail(p, F27[1])).nama, F27[1]);
    // tetapan lain yang disimpan tanpa tahunMurid (cth halaman lama dalam cache pelayar) tidak mengunci semula
    sama(tetapkan(p, { versiLama: 'guru' }).tetapan.tahunMurid, 2027);
    sama(tetapkan(p, { tahunMurid: 2026 }).murid, { tahun: 2026, tahunMula: 2026, tahunMaks: 2027, versi: V416, versiGuru: V27, tahunGuru: 2027, menunggu: true });
    sama(p.panggil(tm, 'muatAwal').versiJadual, V416);
  });
  uji('admin menetapkan versi 2026 untuk semua (tetapan versi): tiada apa yang menunggu; menetapkan versi 2027 tetap tidak sampai kepada murid', () => {
    const p = dengan2027();
    let d = tetapkan(p, { versi: V416 });
    sama([d.murid.menunggu, d.murid.versi, d.murid.versiGuru, p.panggil(tg, 'muatAwal').versiJadual, p.panggil(tm, 'muatAwal').tahunMenunggu], [false, V416, V416, V416, null]);
    d = tetapkan(p, { versi: V27 });
    sama([d.murid.menunggu, d.murid.versi, p.panggil(tm, 'muatAwal').versiJadual, p.panggil(tm, 'muatAwal').tahunMenunggu], [true, V416, V416, 2027]);
  });
  uji('tiada lagi versi 2026 dalam folder: murid tidak menerima jadual 2027 (hanya fail tanpa awalan versi), bukan jadual kelas yang salah', () => {
    const p = baharu();
    Object.keys(p.failJadual).filter((n) => /^20(25|26) V/.test(n)).forEach((n) => { p.failJadual[n].dibuang = true; });
    tambah27(p);
    majuJam(p, 61);
    const a = p.panggil(ta, 'muatAwal', true), m = p.panggil(tm, 'muatAwal');
    sama([a.versiJadual, a.murid.versi, a.murid.menunggu], [V27, '', true]);
    sama([m.versiJadual, m.versiSemasa, m.versiAda, m.tahunMenunggu, m.jadual.filter((b) => /BERLIAN/.test(b.nama)).length, m.milik], ['', '', [], 2027, 0, '']);
    tolak(() => p.panggil(tm, 'fail', idFail(p, F27[0])), /tidak dijumpai atau tidak dibenarkan/);
  });
  uji('tetapan lama tanpa tahunMurid (sebelum v1.4.0) dibaca sebagai 2026; nilai rosak diabaikan', () => {
    const p = dengan2027();
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER, lihat: 'semua', versi: 'auto', versiLama: 'semua' }));
    sama([p.panggil(ta, 'muatAwal').tetapan.tahunMurid, p.panggil(tm, 'muatAwal').versiJadual], [2026, V416]);
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER, tahunMurid: '9999' }));
    sama(p.panggil(ta, 'muatAwal').tetapan.tahunMurid, 2026);
  });
}

console.log('\n== Admin: tetapan, pengelasan dan padanan ==');
{
  const p = baharu();
  uji('admin menerima tetapan dan semakan: versi, bilangan mengikut jenis, fail yang diteka, guru tanpa jadual', () => {
    const d = p.panggil(ta, 'muatAwal');
    sama([d.peranan, d.admin, d.nama], ['GURU', true, 'IBRAHIM BIN KADRI']);
    sama(d.tetapan, { folder: ID_FOLDER, lihat: 'semua', kuasa: '', versi: 'auto', versiLama: 'semua', tahunMurid: 2026, makluman: '', jenis: {}, milik: {}, sorok: {} });
    sama(d.murid, { tahun: 2026, tahunMula: 2026, tahunMaks: 2027, versi: '2026 V4.16', versiGuru: '2026 V4.16', tahunGuru: 2026, menunggu: false });
    sama(d.semakan.bil, { guru: 4, kelas: 5, bilik: 5, induk: 2, sorok: 0 });
    sama(d.semakan.fail.filter((f) => f.agak).map((f) => f.nama), ['PSS', 'TAN MEI LING']);
    sama(d.semakan.fail.filter((f) => !f.padan).map((f) => f.nama), ['ZAINAB BINTI OMAR']);
    sama(d.semakan.guruTanpa, ['IBRAHIM BIN KADRI']);
    sama(d.semakan.guru, ['NOR HAMIDAH BINTI AHMAD', 'HAZLIZA BINTI ABD HALIM', 'SALIZA BINTI ABDUL GHANI', 'IBRAHIM BIN KADRI']);
    sama(d.milik, '');
  });
  uji('admin menetapkan jenis fail (TAN MEI LING → guru) dan menyorok PSS: guru tidak melihatnya dan tidak boleh membukanya; admin masih boleh', () => {
    const d = tetapkan(p, { jenis: { 'TAN MEI LING': 'guru', 'ENTAH APA': 'jenis-palsu' }, sorok: { pss: 1 } });
    sama([d.tetapan.jenis, d.tetapan.sorok], [{ 'TAN MEI LING': 'guru' }, { PSS: 1 }]);
    sama(d.semakan.bil, { guru: 5, kelas: 5, bilik: 3, induk: 2, sorok: 1 });
    const g = p.panggil(tg, 'muatAwal');
    sama([ikut(g, 'guru').indexOf('TAN MEI LING') >= 0, ikut(g, 'bilik')], [true, ['BILIK KULIAH 2', 'DEWAN BESAR', 'MAKMAL FIZIK 1']]);
    assert.ok(JSON.stringify(g).indexOf('PSS') < 0);
    tolak(() => p.panggil(tg, 'fail', idFail(p, '2026 V4.16 PSS.pdf')), /tidak dijumpai atau tidak dibenarkan/);
    sama(p.panggil(ta, 'fail', idFail(p, '2026 V4.16 PSS.pdf')).nama, '2026 V4.16 PSS.pdf');
    assert.ok(ikut(p.panggil(ta, 'muatAwal'), 'bilik').indexOf('PSS') < 0);          // disorok: tiada dalam senarai jadual admin, hanya dalam semakan
  });
  uji('jenis yang ditetapkan admin tidak membuka jadual guru kepada murid: murid tetap menerima jenis kelas sahaja', () => {
    const d = p.panggil(tm, 'muatAwal');
    sama(d.jadual.map((b) => b.jenis).filter((j) => j !== 'kelas'), []);
    tolak(() => p.panggil(tm, 'fail', idFail(p, '2026 V4.16 TAN MEI LING.pdf')), /tidak dijumpai atau tidak dibenarkan/);
  });
  uji('admin memadankan fail dengan guru (milik): fail itu menjadi "Jadual saya" guru tersebut dan memakai nama UsersGuru', () => {
    const d = tetapkan(p, { jenis: { 'TAN MEI LING': 'guru' }, milik: { 'ZAINAB BINTI OMAR': 'Ibrahim bin Kadri', 'TAN MEI LING': 'TIADA GURU INI' } });
    sama(d.milik, idFail(p, '2026 V4.16 ZAINAB BINTI OMAR.pdf'));
    sama(d.semakan.guruTanpa, []);
    sama(ikut(d, 'guru'), ['HAZLIZA BINTI ABD HALIM', 'IBRAHIM BIN KADRI', 'NOR HAMIDAH BINTI AHMAD', 'SALIZA BINTI ABDUL GHANI', 'TAN MEI LING']);
    sama(d.semakan.fail.filter((f) => !f.padan).map((f) => f.nama), ['TAN MEI LING']);
  });
  uji('tarikh berkuat kuasa dan makluman disimpan dan dihantar kepada semua; nilai tidak sah ditolak atau dibuang', () => {
    const d = tetapkan(p, { kuasa: '2026-11-30', makluman: '  Jadual   baharu  selepas cuti.  ', lihat: 'entah', kunciPalsu: 1 });
    sama([d.kuasa, d.makluman, d.tetapan.lihat, 'kunciPalsu' in d.tetapan], ['2026-11-30', 'Jadual baharu selepas cuti.', 'semua', false]);
    const m = p.panggil(tm, 'muatAwal');
    sama([m.kuasa, m.makluman], ['2026-11-30', 'Jadual baharu selepas cuti.']);
    tolak(() => tetapkan(p, { kuasa: '2026-02-31' }), /Tarikh berkuat kuasa tidak sah/);
  });
  uji('folder: pautan Google Drive diterima; pautan tidak sah dan folder yang tidak boleh dibuka ditolak tanpa mengubah tetapan', () => {
    const sebelum = p.props.get('JW_TETAPAN');
    tolak(() => p.panggil(ta, 'simpanTetapan', { folder: 'https://contoh.com/bukan-folder' }), /Pautan folder Google Drive tidak sah/);
    tolak(() => p.panggil(ta, 'simpanTetapan', { folder: 'https://drive.google.com/drive/folders/folder-tiada-wujud-xxxxxxxxxxxx' }), /Folder itu tidak dapat dibuka/);
    sama(p.props.get('JW_TETAPAN'), sebelum);
    const d = p.panggil(ta, 'simpanTetapan', { folder: 'https://drive.google.com/drive/folders/' + ID_FOLDER + '?usp=sharing' });
    sama([d.tetapan.folder, d.jadual.length], [ID_FOLDER, 16]);
  });
  uji('folder ditukar: jadual folder baharu dipaparkan serta-merta dan fail folder lama tidak lagi dihidangkan', () => {
    const d = p.panggil(ta, 'simpanTetapan', { folder: ID_FOLDER_LAIN });
    sama(d.jadual.map((b) => b.nama), ['RAHSIA']);
    tolak(() => p.panggil(tg, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /tidak dijumpai atau tidak dibenarkan/);
  });
}

console.log('\n== Jadual yang disorok oleh admin ==');
{
  const SOROK = { '1 DELIMA': 1, 'NOR HAMIDAH BINTI AHMAD': 1, 'MAKMAL FIZIK 1': 1, 'JADUAL INDUK GURU': 1 };
  const FAIL_SOROK = ['2026 V4.16 1 DELIMA.pdf', '2026 V4.16 NOR HAMIDAH BINTI AHMAD.pdf', '2026 V4.16 MAKMAL FIZIK 1.pdf', '2026 V4.16 JADUAL INDUK GURU.pdf'];
  uji('jadual yang disorok (guru, kelas, bilik, induk) tiada dalam senarai guru dan murid, dan failnya ditolak tanpa membaca Drive', () => {
    const p = baharu();
    const a = tetapkan(p, { sorok: SOROK });
    sama(a.tetapan.sorok, SOROK);
    const g = p.panggil(tokenUji(HAZLIZA), 'muatAwal'), m = p.panggil(tm, 'muatAwal');
    sama([ikut(g, 'guru'), ikut(g, 'kelas'), ikut(g, 'bilik'), ikut(g, 'induk')],
      [['HAZLIZA BINTI ABD HALIM', 'SALIZA BINTI ABDUL GHANI', 'ZAINAB BINTI OMAR'], ['1 BERLIAN', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP'], ['BILIK KULIAH 2', 'DEWAN BESAR', 'PSS', 'TAN MEI LING'], ['JADUAL INDUK KELAS']]);
    sama(ikut(m, 'kelas'), ['1 BERLIAN', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP']);
    ['MAKMAL FIZIK', 'INDUK GURU', '1 DELIMA', 'NOR HAMIDAH'].forEach((x) => assert.ok(JSON.stringify(g).indexOf(x) < 0 && JSON.stringify(m).indexOf(x) < 0, x));
    p.stat.failDibaca.length = 0;
    FAIL_SOROK.forEach((n) => [tokenUji(HAZLIZA), tg, tm].forEach((t) => tolak(() => p.panggil(t, 'fail', idFail(p, n)), /tidak dijumpai atau tidak dibenarkan/)));
    sama(p.stat.failDibaca, []);
  });
  uji('admin: jadual yang disorok tiada dalam senarai jadual tetapi bertanda dalam semakan; bilangan = yang dipaparkan; admin masih boleh membukanya', () => {
    const p = baharu(), a = tetapkan(p, { sorok: SOROK });
    sama(a.jadual.length, 12);
    sama(a.semakan.bil, { guru: 3, kelas: 4, bilik: 4, induk: 1, sorok: 4 });
    sama(a.semakan.fail.filter((f) => f.sorok).map((f) => [f.kunci, f.jenis]), [['NOR HAMIDAH BINTI AHMAD', 'guru'], ['1 DELIMA', 'kelas'], ['MAKMAL FIZIK 1', 'bilik'], ['JADUAL INDUK GURU', 'induk']]);
    sama(a.semakan.fail.length, 16);
    sama(p.panggil(ta, 'fail', idFail(p, FAIL_SOROK[0])).nama, FAIL_SOROK[0]);
  });
  uji('jadual sendiri yang disorok bukan lagi "Jadual saya" / "Kelas saya"; dengan lihat = sendiri murid kelas itu tidak menerima apa-apa', () => {
    const p = baharu();
    tetapkan(p, { sorok: { 'NOR HAMIDAH BINTI AHMAD': 1, '1 BERLIAN': 1 } });
    sama([p.panggil(tg, 'muatAwal').milik, p.panggil(tm, 'muatAwal').milik, ikut(p.panggil(tm, 'muatAwal'), 'kelas').indexOf('1 BERLIAN')], ['', '', -1]);
    tetapkan(p, { sorok: { '1 BERLIAN': 1 }, lihat: 'sendiri' });
    sama([p.panggil(tm, 'muatAwal').jadual, p.panggil(tm, 'muatAwal').milik], [[], '']);
    tolak(() => p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /tidak dijumpai atau tidak dibenarkan/);
  });
  uji('pilihan sorok mengikut nama jadual: kekal apabila versi baharu dimuat naik (id fail berubah); BT = BINTI', () => {
    const p = baharu();
    tetapkan(p, { sorok: { 'makmal fizik 1': 1, 'Hazliza bt. Abd Halim': 1 } });
    sama(JSON.parse(p.props.get('JW_TETAPAN')).sorok, { 'MAKMAL FIZIK 1': 1, 'HAZLIZA BINTI ABD HALIM': 1 });
    const baru = ['2026 V4.17 MAKMAL FIZIK 1.pdf', '2026 V4.17 HAZLIZA BINTI ABD HALIM.pdf', '2026 V4.17 1 BERLIAN.pdf'].map((n) => tambahFail(p, ID_FOLDER, n, '2026-12-02'));
    majuJam(p, 61);
    const g = p.panggil(tg, 'muatAwal', true);
    sama([g.versiJadual, g.jadual.map((b) => b.nama)], ['2026 V4.17', ['1 BERLIAN']]);
    tolak(() => p.panggil(tg, 'fail', baru[0].getId()), /tidak dijumpai atau tidak dibenarkan/);
  });
  uji('jadual yang disorok tidak dikira dalam tanda Baharu dan tarikh kemas kini terakhir', () => {
    const p = baharu();
    tetapkan(p, { sorok: { '2 INTAN DLP': 1, 'HAZLIZA BINTI ABD HALIM': 1 } });
    const g = p.panggil(tg, 'muatAwal');
    sama([g.kemasTerakhir, g.jadual.filter((b) => b.baharu)], ['2026-11-20', []]);
  });
  uji('tetapan lama (jenis "sorok", v1.0) dibaca sebagai senarai sorok; nilai tidak sah dibuang; papar semula = buang daripada senarai', () => {
    const p = baharu();
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER, jenis: { PSS: 'sorok', 'TAN MEI LING': 'guru' } }));
    let a = p.panggil(ta, 'muatAwal');
    sama([a.tetapan.jenis, a.tetapan.sorok, a.semakan.bil.sorok], [{ 'TAN MEI LING': 'guru' }, { PSS: 1 }, 1]);
    assert.ok(ikut(p.panggil(tg, 'muatAwal'), 'bilik').indexOf('PSS') < 0);
    a = tetapkan(p, { sorok: { PSS: 0, 'BILIK KULIAH 2': 'ya', '': 1, 'DEWAN BESAR': false } });
    sama(a.tetapan.sorok, { 'BILIK KULIAH 2': 1 });
    a = tetapkan(p, { sorok: {} });
    sama([a.tetapan.sorok, a.jadual.length, a.semakan.bil.sorok], [{}, 16, 0]);
  });
  uji('guru dan murid tidak boleh menyorok jadual', () => {
    const p = baharu();
    [tg, tm].forEach((t) => tolak(() => p.panggil(t, 'simpanTetapan', { folder: ID_FOLDER, sorok: { '1 DELIMA': 1 } }), /^TIADA_AKSES: Hanya admin/));
    sama(ikut(p.panggil(tg, 'muatAwal'), 'kelas').length, 5);
  });
}

console.log('\n== Folder: belum ditetapkan, tidak dapat dibuka, cache ==');
{
  uji('folder belum ditetapkan: tiada jadual; amaran berbeza untuk admin dan pengguna lain', () => {
    const p = baharu({ tetapan: false });
    const a = p.panggil(ta, 'muatAwal'), g = p.panggil(tg, 'muatAwal'), m = p.panggil(tm, 'muatAwal');
    sama([a.jadual, g.jadual, m.jadual, m.milik], [[], [], [], '']);
    assert.ok(/Buka tab Admin dan tampal pautan folder/.test(a.amaran) && /Hubungi admin MyKUSESS/.test(g.amaran) && /Hubungi admin MyKUSESS/.test(m.amaran));
    sama(p.bilRest, 0);
  });
  uji('folder tidak dapat dibuka: amaran, tiada jadual, id folder tidak didedahkan kepada guru', () => {
    const p = baharu();
    p.drive.folder.get(ID_FOLDER).tiadaAkses = true;
    const g = p.panggil(tg, 'muatAwal'), a = p.panggil(ta, 'muatAwal');
    sama(g.jadual, []);
    assert.ok(/tidak dapat dibuka\. Hubungi admin/.test(g.amaran) && JSON.stringify(g).indexOf(ID_FOLDER) < 0);
    assert.ok(/pastikan folder itu dikongsi/.test(a.amaran));
  });
  uji('senarai folder dicache: panggilan berikutnya tidak membaca Drive; Muat semula membaca semula selepas seminit', () => {
    const p = baharu();
    p.panggil(tg, 'muatAwal');
    const n = p.bilRest;
    assert.ok(n >= 2);                                   // folder + subfolder
    p.panggil(tg, 'muatAwal'); p.panggil(tm, 'muatAwal'); p.panggil(tg, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'));
    sama(p.bilRest, n);
    const baru = tambahFail(p, ID_FOLDER, '2026 V4.16 3 ZAMRUD.pdf', '2026-12-02');
    sama(ikut(p.panggil(tg, 'muatAwal', true), 'kelas').indexOf('3 ZAMRUD'), -1);        // belum seminit: salinan cache
    sama(p.bilRest, n);
    majuJam(p, 61);
    const d = p.panggil(tg, 'muatAwal', true);
    assert.ok(ikut(d, 'kelas').indexOf('3 ZAMRUD') >= 0 && p.bilRest > n);
    sama(p.panggil(tg, 'fail', baru.getId()).nama, '2026 V4.16 3 ZAMRUD.pdf');
  });
  uji('fail yang baru dimuat naik boleh dibuka walaupun senarai cache belum memuatnya (selepas seminit)', () => {
    const p = baharu();
    p.panggil(tg, 'muatAwal');
    const baru = tambahFail(p, ID_FOLDER, '2026 V4.16 3 ZAMRUD.pdf', '2026-12-02');
    tolak(() => p.panggil(tg, 'fail', baru.getId()), /tidak dijumpai atau tidak dibenarkan/);
    majuJam(p, 61);
    sama(p.panggil(tg, 'fail', baru.getId()).nama, '2026 V4.16 3 ZAMRUD.pdf');
  });
  uji('Drive REST tidak tersedia: senarai dibaca melalui DriveApp dengan hasil yang sama', () => {
    const p = baharu();
    p.rest = false;
    const d = p.panggil(tg, 'muatAwal');
    sama([d.jadual.length, d.kemasTerakhir, ikut(d, 'bilik').indexOf('DEWAN BESAR') >= 0], [16, '2026-11-30', true]);
  });
  uji('murid dikenali daripada cache: tab Users tidak dibaca semula pada panggilan berikutnya', () => {
    const p = baharu(), u = p.ss.sheets.Users;
    p.panggil(tm, 'muatAwal');
    const n = u.bilBacaan;
    assert.ok(n > 0);
    p.panggil(tm, 'muatAwal'); p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'));
    sama(u.bilBacaan, n);
  });
  uji('guru tidak menyebabkan tab Users dibaca', () => {
    const p = baharu();
    p.panggil(tg, 'muatAwal'); p.panggil(ta, 'muatAwal');
    sama(p.ss.sheets.Users.bilBacaan, 0);
  });
  uji('tab Users tidak dapat dibaca: guru tetap berfungsi; akaun lain mendapat SEMAK_GAGAL (bukan "tiada dalam senarai")', () => {
    const p = baharu();
    p.ss.deleteSheet(p.ss.sheets.Users);
    sama(p.panggil(tg, 'muatAwal').peranan, 'GURU');
    sama([p.panggil(tm, 'muatAwal').peranan, p.panggil(tm, 'muatAwal').sebab], ['TIADA', 'SEMAK_GAGAL']);
    tolak(() => p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /^TIADA_AKSES: Senarai guru dan murid tidak dapat disemak/);
  });
  uji('PDF melebihi 15 MB tidak dihidangkan', () => {
    const p = baharu();
    const besar = tambahFail(p, ID_FOLDER, '2026 V4.16 JADUAL INDUK BILIK.pdf', '2026-11-20', { bait: Buffer.alloc(15 * 1024 * 1024 + 1, 37) });
    tolak(() => p.panggil(tg, 'fail', besar.getId()), /terlalu besar/);
  });
}

console.log('\n== Google Sheet sekolah tidak dapat dibaca (cth kebenaran skrip belum cukup) ==');
{
  const RALAT = 'Specified permissions are not sufficient to call SpreadsheetApp.openById. Required permissions: https://www.googleapis.com/auth/spreadsheets';
  function tanpaSheet() {
    const p = baharu();
    p.sandbox.SpreadsheetApp.openById = () => { throw new Error(RALAT); };
    return p;
  }
  uji('admin tetap masuk dan diberitahu punca serta tindakannya; fail guru TIDAK ditandakan "tiada dalam senarai guru"', () => {
    const p = tanpaSheet(), d = p.panggil(ta, 'muatAwal');
    sama([d.peranan, d.admin, d.jadual.length], ['GURU', true, 16]);
    assert.ok(/Senarai guru \(Google Sheet sekolah\) tidak dapat dibaca/.test(d.amaran) && /jalankan fungsi jadualkuUji dan benarkan SEMUA akses/.test(d.amaran) && d.amaran.indexOf(RALAT) > 0, d.amaran);
    sama(d.semakan.ralatGuru, d.amaran);
    sama(d.semakan.fail.filter((f) => !f.padan), []);
    // jenis masih dikenali daripada nama fail sahaja: nama orang (BIN / BINTI) = guru; yang lain tanpa tanda diteka sebagai bilik
    sama(d.semakan.fail.filter((f) => f.agak).map((f) => f.nama), ['PSS', 'SALIZA ABDUL GHANI', 'TAN MEI LING']);
    sama([d.semakan.guru, d.semakan.guruTanpa, d.milik], [[], [], '']);
  });
  uji('guru dan murid tidak dapat disahkan: SEMAK_GAGAL tanpa jadual (bukan "tiada dalam senarai"), fail ditolak', () => {
    const p = tanpaSheet();
    [tg, tm].forEach((t) => {
      const d = p.panggil(t, 'muatAwal');
      sama([d.peranan, d.sebab, 'jadual' in d, 'amaran' in d], ['TIADA', 'SEMAK_GAGAL', false, false]);
      tolak(() => p.panggil(t, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /^TIADA_AKSES: Senarai guru dan murid tidak dapat disemak/);
    });
    sama(p.stat.failDibaca, []);
  });
  uji('selepas Sheet boleh dibaca semula, admin menekan Muat semula: amaran hilang dan fail guru dipadankan', () => {
    const p = tanpaSheet(), asal = p.sandbox.SpreadsheetApp.openById;
    p.panggil(ta, 'muatAwal');
    p.sandbox.SpreadsheetApp.openById = () => p.ss;
    const d = p.panggil(ta, 'muatAwal', true);
    sama(['amaran' in d, d.semakan.ralatGuru, d.semakan.fail.filter((f) => !f.padan).map((f) => f.nama), d.semakan.guruTanpa], [false, '', ['ZAINAB BINTI OMAR'], ['IBRAHIM BIN KADRI']]);
    sama(p.panggil(tg, 'muatAwal').peranan, 'GURU');
    assert.ok(asal);
  });
  const denganLog = (p) => { const log = []; p.sandbox.Logger.log = (...a) => { let i = 1; log.push(String(a[0]).replace(/%s/g, () => a[i++])); }; return log; };
  uji('jadualkuUji: Sheet tidak dapat dibuka atas sebab lain (cth tidak dikongsi) → ralat dilog dan folder tetap disemak', () => {
    const p = baharu(), log = denganLog(p);
    p.sandbox.SpreadsheetApp.openById = () => { throw new Error('Document 167l6bqv is missing (perhaps it was deleted?)'); };
    p.nilai('jadualkuUji')();
    const teks = log.join('\n');
    assert.ok(/Sheet: RALAT: Document 167l6bqv is missing/.test(teks) && /Guru \(tab UsersGuru\): 0 orang \| RALAT/.test(teks) && /Folder jadual: "Jadual Waktu 2026"/.test(teks), teks);
  });
  uji('jadualkuUji: kebenaran Sheet belum diberi → berhenti dengan arahan yang jelas, tidak diteruskan dengan senyap', () => {
    const p = tanpaSheet(), log = denganLog(p);
    assert.throws(() => p.nilai('jadualkuUji')(), /Kebenaran untuk membuka Google Sheet belum diberi\. Run jadualkuUji sekali lagi dan benarkan SEMUA akses.*myaccount\.google\.com\/permissions/);
    sama(log, []);
  });
  uji('jadualkuUji: kebenaran belum lengkap (skop baharu) → pautan kebenaran dilog dan requireAllScopes dipanggil sebelum apa-apa lagi', () => {
    const p = baharu(), log = denganLog(p), panggil = [];
    Object.assign(p.sandbox.ScriptApp, {
      AuthMode: { FULL: 'FULL' }, AuthorizationStatus: { REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED' },
      getAuthorizationInfo: (mod) => ({ getAuthorizationStatus: () => 'REQUIRED', getAuthorizationUrl: () => 'https://accounts.google.com/o/oauth2/contoh?mod=' + mod }),
      requireAllScopes: (mod) => { panggil.push(mod); throw new Error('Authorization is required to perform that action.'); },      // sebenar: menamatkan pelaksanaan dan memaparkan tetingkap kebenaran
    });
    assert.throws(() => p.nilai('jadualkuUji')(), /Authorization is required/);
    sama(panggil, ['FULL']);
    assert.ok(log.length === 1 && /^KEBENARAN BELUM LENGKAP\. Benarkan SEMUA akses.*https:\/\/accounts\.google\.com\/o\/oauth2\/contoh\?mod=FULL$/.test(log[0]), log.join('\n'));
    sama(p.ss.sheets.UsersGuru.bilBacaan, 0);
  });
  uji('jadualkuUji: semua kebenaran sudah diberi → tiada permintaan kebenaran, semakan berjalan seperti biasa', () => {
    const p = baharu(), log = denganLog(p);
    Object.assign(p.sandbox.ScriptApp, {
      AuthMode: { FULL: 'FULL' }, AuthorizationStatus: { REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED' },
      getAuthorizationInfo: () => ({ getAuthorizationStatus: () => 'NOT_REQUIRED', getAuthorizationUrl: () => null }),
      requireAllScopes: () => { throw new Error('tidak patut dipanggil'); },
    });
    p.nilai('jadualkuUji')();
    assert.ok(!/KEBENARAN|RALAT/.test(log.join('\n')) && /Dikelaskan: 4 guru/.test(log.join('\n')));
  });
}

console.log('\n== Tanda Baharu dan tarikh kemas kini ==');
{
  uji('fail yang diubah dalam 7 hari bertanda baharu, selagi itu bukan kebanyakan fail; kemasTerakhir = tarikh ubah paling akhir', () => {
    const p = baharu(), d = p.panggil(tg, 'muatAwal');
    sama(d.jadual.filter((b) => b.baharu).map((b) => b.nama), ['HAZLIZA BINTI ABD HALIM', '2 INTAN DLP']);
    sama([d.kemasTerakhir, d.jadual.filter((b) => b.nama === '1 BERLIAN')[0].kemas, d.jadual.filter((b) => b.nama === '2 INTAN DLP')[0].kemas], ['2026-11-30', '2026-11-20', '2026-11-30']);
    const m = p.panggil(tm, 'muatAwal');
    sama(m.jadual.filter((b) => b.baharu).map((b) => b.nama), ['2 INTAN DLP']);
  });
  uji('versi baharu dimuat naik sekali gus (semua fail baru diubah): tiada tanda baharu', () => {
    const p = baharu();
    Object.keys(p.failJadual).forEach((n) => { p.failJadual[n].diubah = new Date('2026-12-01T04:00:00Z').getTime(); });
    sama(p.panggil(tg, 'muatAwal').jadual.filter((b) => b.baharu), []);
  });
}

console.log('\n== Pengelasan nama (fungsi dalaman) ==');
{
  const p = baharu();
  uji('tingkatan semasa daripada sel Tahap/Tgkt; rekod lama dan TPS bukan tingkatan semasa', () => {
    const t = p.nilai('tingkatan_');
    sama(['T4', '4', 'Tingkatan 4', 'TINGKATAN EMPAT', 'T5 [2024]', 'TPS', '', 'T7', '14'].map(t), [4, 4, 4, 4, 0, 0, 0, 0, 0]);
  });
  uji('kelas murid: tingkatan dalam sel Kelas dibuang daripada nama kelas', () => {
    const k = p.nilai('kelasMurid_');
    sama([k('T4', 'NILAM DLP'), k('', '4 Nilam'), k('T4', '4 NILAM'), k('T5 [2024]', 'NILAM')],
      [{ tkt: 4, kelas: 'NILAM DLP' }, { tkt: 4, kelas: 'NILAM' }, { tkt: 4, kelas: 'NILAM' }, { tkt: 0, kelas: 'NILAM' }]);
  });
  uji('nama kelas dalam nama fail bermula dengan tingkatan; nama guru dan bilik bukan kelas', () => {
    const k = p.nilai('kelasNama_');
    sama([k('4 NILAM DLP'), k('T4 nilam'), k('5BERLIAN'), k('ADLIN FARAHIN BINTI ABU KHIR'), k('MAKMAL FIZIK 1'), k('TAN WEI JIAN'), k('7 X')],
      [{ tkt: 4, kelas: 'NILAM DLP' }, { tkt: 4, kelas: 'NILAM' }, { tkt: 5, kelas: 'BERLIAN' }, null, null, null, null]);
  });
  uji('padanan longgar guru hanya apabila seorang sahaja yang sepadan', () => {
    const g = { kunci: ['NOR HAMIDAH BINTI AHMAD', 'NOR HAMIDAH BINTI AHMAD ZAKI', 'SITI BINTI ALI'] }, f = p.nilai('padanGuru_');
    sama([f(g, 'NOR HAMIDAH BINTI AHMAD'), f(g, 'HAMIDAH AHMAD'), f(g, 'CG SITI ALI'), f(g, 'SITI'), f(g, 'ORANG LAIN BIN ALI')], [0, -1, 2, -1, -1]);
  });
}

console.log('\n== Dibaca sahaja dan diagnosis ==');
{
  uji('skop OAuth: Sheet `spreadsheets` (SpreadsheetApp.openById menolak spreadsheets.readonly), Drive readonly; skrip tidak memanggil sebarang kaedah tulis pada Sheet atau Drive', () => {
    const akar = path.join(__dirname, '..', '..', 'apps-script', 'jadualku');
    const manifes = JSON.parse(fs.readFileSync(path.join(akar, 'appsscript.json'), 'utf8')), kod = fs.readFileSync(path.join(akar, 'Jadualku.gs'), 'utf8');
    // Skop yang diterima oleh setiap kaedah (rujukan rasmi Apps Script): jangan tukar kepada spreadsheets.readonly, ia gagal pada pelayan sebenar (v1.0.0)
    sama(manifes.oauthScopes, ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive.readonly', 'https://www.googleapis.com/auth/script.external_request']);
    sama([manifes.webapp.executeAs, manifes.webapp.access], ['USER_DEPLOYING', 'ANYONE_ANONYMOUS']);
    sama(kod.match(/\.(setValues?|appendRow|deleteRow|insertSheet|createFile|setTrashed|setName|moveTo|setSharing|addEditor|clearContent)\(/g), null);
  });
  uji('data sekolah tidak diubah oleh mana-mana panggilan', () => {
    const p = baharu(), sebelum = JSON.stringify([p.ss.sheets.Users.d, p.ss.sheets.UsersGuru.d]), bilFail = p.drive.fail.size;
    p.panggil(ta, 'muatAwal', true); p.panggil(tg, 'muatAwal'); p.panggil(tm, 'muatAwal'); p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'));
    tetapkan(p, { lihat: 'sendiri', jenis: { PSS: 'sorok' } });
    sama([JSON.stringify([p.ss.sheets.Users.d, p.ss.sheets.UsersGuru.d]) === sebelum, p.drive.fail.size, Object.keys(p.ss.sheets).sort()], [true, bilFail, ['APDM', 'Users', 'UsersGuru']]);
  });
  uji('jadualkuUji melog folder, versi, pengelasan, fail guru tanpa padanan dan kelas murid tanpa fail', () => {
    const p = baharu(), log = [];
    p.sandbox.Logger.log = (...a) => { let i = 1; log.push(String(a[0]).replace(/%s/g, () => a[i++])); };
    p.nilai('jadualkuUji')();
    const teks = log.join('\n');
    [/Folder jadual: "Jadual Waktu 2026".*19 fail PDF/, /Versi dalam folder: 2026 V4\.16 = 16 fail ; 2026 V4\.9 = 2 fail ; 2025 V5\.2 = 1 fail \| dipaparkan: 2026 V4\.16/,
      /Dikelaskan: 4 guru \| 5 kelas \| 5 bilik \| 2 induk \| 0 disorok/, /TIDAK SAMA dengan mana-mana nama UsersGuru.*ZAINAB BINTI OMAR/, /TANPA fail jadual \(tidak termasuk TPS\): IBRAHIM BIN KADRI/, /1 murid bertanda TPS \(telah pindah sekolah\): TIDAK boleh log masuk/, /Guru bertanda TPS \(telah pindah sekolah\): 0 orang/,
      /Bilik: .*PSS \(diteka\).*TAN MEI LING \(diteka\)/, /TANPA fail jadual kelas yang sepadan: tiada/, /Semakan token Firebase/].forEach((pola) => assert.ok(pola.test(teks), pola + '\n' + teks));
    assert.ok(!/RALAT/.test(teks), teks);
  });
  uji('jadualkuUji sebelum folder ditetapkan: menyatakan folder belum ditetapkan, tanpa ralat', () => {
    const p = baharu({ tetapan: false }), log = [];
    p.sandbox.Logger.log = (...a) => { let i = 1; log.push(String(a[0]).replace(/%s/g, () => a[i++])); };
    p.nilai('jadualkuUji')();
    assert.ok(/Folder jadual: BELUM DITETAPKAN/.test(log.join('\n')) && !/RALAT/.test(log.join('\n')));
  });
}

console.log('\n== Akaun bertanda TPS (telah pindah sekolah): tidak boleh log masuk ==');
{
  const namakan = (p, lama, baharu) => { const d = p.ss.sheets.UsersGuru.d, b = d.find((r) => r[1] === lama); b[1] = baharu; p.cache.clear(); };
  const barisMurid = (p, emel) => { const u = p.ss.sheets.Users.d, iE = u[0].indexOf('Emel'); return [u[0], u.find((r) => r[iE] === emel)]; };
  uji('guru bertanda TPS: peranan TIADA dengan sebab PINDAH, tiada jadual; fail ditolak; admin tidak lagi menyenaraikannya sebagai "guru tanpa jadual"', () => {
    const p = baharu();
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'muatAwal').peranan, 'GURU');
    namakan(p, 'SALIZA BINTI ABDUL GHANI', 'TPS SALIZA BINTI ABDUL GHANI');
    const d = p.panggil(tokenUji(SALIZA), 'muatAwal');
    sama([d.peranan, d.sebab, d.jadual, d.nama], ['TIADA', 'PINDAH', null, null]);
    tolak(() => p.panggil(tokenUji(SALIZA), 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /bertanda TPS \(telah pindah sekolah\).*Jadualku sudah ditamatkan/);
    const a = p.panggil(ta, 'muatAwal');
    // fail jadual lamanya masih dipadankan dengan namanya (rekod), tetapi dia tidak dikira "guru tanpa jadual"
    sama([a.semakan.guruTanpa, a.semakan.guruAda, a.semakan.guru.length], [['IBRAHIM BIN KADRI'], 3, 4]);
    assert.strictEqual(p.panggil(tg, 'muatAwal').peranan, 'GURU');
  });
  uji('guru TPS tanpa fail jadual tidak disenaraikan sebagai "guru tanpa jadual"', () => {
    const p = baharu();
    namakan(p, 'IBRAHIM BIN KADRI', 'TPS IBRAHIM BIN KADRI');
    sama(p.panggil(ta, 'muatAwal').semakan.guruTanpa, []);            // admin tetap masuk melalui JW_ADMIN_EMEL
  });
  uji('murid yang kelasnya ditukar kepada TPS (tingkatan kekal): akses ditamatkan selepas cache dikosongkan; dibuang tandanya = masuk semula', () => {
    const p = baharu(), [h, b] = barisMurid(p, AHMAD), iK = h.indexOf('Kelas');
    assert.strictEqual(p.panggil(tm, 'muatAwal').peranan, 'MURID');
    b[iK] = 'TPS'; p.cache.clear();
    const d = p.panggil(tm, 'muatAwal');
    sama([d.peranan, d.sebab, d.jadual], ['TIADA', 'PINDAH', null]);
    tolak(() => p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf')), /bertanda TPS/);
    b[iK] = 'BERLIAN'; p.cache.clear();
    sama([p.panggil(tm, 'muatAwal').peranan, p.panggil(tm, 'muatAwal').kelas], ['MURID', '1 BERLIAN']);
  });
  uji('ID DELIMa pada dua baris (satu TPS, satu semasa): baris semasa dipakai', () => {
    const p = baharu(), u = p.ss.sheets.Users.d, [h, b] = barisMurid(p, AHMAD), salinan = b.slice();
    salinan[h.indexOf('Kelas')] = 'TPS';
    u.splice(2, 0, salinan); p.cache.clear();                     // baris TPS mendahului baris semasa
    sama([p.panggil(tm, 'muatAwal').peranan, p.panggil(tm, 'muatAwal').kelas], ['MURID', '1 BERLIAN']);
  });
  uji('murid yang kelasnya sekadar mengandungi huruf TPS (cth "ATPS") tidak disekat', () => {
    const p = baharu(), [h, b] = barisMurid(p, AHMAD);
    b[h.indexOf('Kelas')] = 'ATPS'; p.cache.clear();
    assert.strictEqual(p.panggil(tm, 'muatAwal').peranan, 'MURID');
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  const ringkas = (h) => [h.t, h.buka, h.pengguna];
  uji('setiap bukaan app dikira mengikut peranan; pengguna yang sama dikira sekali sehari; hanya admin MyKUSESS boleh membaca statistik', () => {
    const p = baharu();
    p.panggil(tg, 'muatAwal'); p.panggil(tm, 'muatAwal'); p.panggil(tm, 'muatAwal'); p.panggil(tokenUji(LUAR), 'muatAwal'); p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'));
    const s = p.panggil(ta, 'statistik');
    assert.deepStrictEqual([s.modul.length > 0, s.hariIni, s.hari.length], [true, '2026-12-02', 1]);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ringkas(s.hari[0]))), ['2026-12-02', { GURU: 1, MURID: 2, TIADA: 1 }, { GURU: 1, MURID: 1, TIADA: 1 }]);
    tolak(() => p.panggil(tg, 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    ['stCatat_', 'stBaca_', 'stKemas_', 'stPanggilan_', 'stTarikh_'].forEach((f) => tolak(() => p.panggil(ta, f), /Fungsi tidak dikenali/));
  });
  uji('tiada emel atau nama disimpan: hanya kiraan dan cincangan pendek; hari bertukar = cincangan dibuang, kiraan kekal; lebih 40 hari = dipadam', () => {
    const p = baharu();
    p.panggil(tg, 'muatAwal'); p.panggil(tm, 'muatAwal'); p.panggil(tm, 'muatAwal'); p.panggil(tokenUji(LUAR), 'muatAwal'); p.panggil(tm, 'fail', idFail(p, '2026 V4.16 1 BERLIAN.pdf'));
    const kunci = 'ST_2026-12-02', simpan = p.props.get(kunci);
    assert.ok(!/@|moe-dl|kusess/i.test(simpan), simpan);
    assert.ok(/^\{"b":\{.*"s":\{/.test(simpan) && simpan.length < 400, simpan);
    majuJam(p, 86400);
    p.panggil(ta, 'muatAwal');
    const lama = JSON.parse(p.props.get(kunci));
    assert.deepStrictEqual([lama.s, JSON.parse(JSON.stringify(lama.b))], [undefined, { GURU: 1, MURID: 2, TIADA: 1 }]);
    const s = p.panggil(ta, 'statistik');
    assert.deepStrictEqual(s.hari.map((h) => h.t).slice(1), ['2026-12-02']);
    assert.ok(s.hari[0].t > '2026-12-02');
    p.props.set('ST_2020-01-01', JSON.stringify({ b: { GURU: 9 }, u: { GURU: 9 } }));
    p.props.set('ST_' + s.hari[0].t, '');                                    // hari ini belum direkod: kemasan berjalan pada catatan seterusnya
    p.panggil(ta, 'muatAwal');
    assert.strictEqual(p.props.has('ST_2020-01-01'), false);
  });
  uji('kiraan gagal (cth Script Properties penuh) tidak menggagalkan app', () => {
    const p = baharu();
    const asal = p.sandbox.PropertiesService;
    p.sandbox.PropertiesService = { getScriptProperties: () => { const x = asal.getScriptProperties(); return Object.assign({}, x, { setProperty(k, v) { if (/^ST_/.test(k)) throw new Error('kuota'); return x.setProperty(k, v); } }); } };
    assert.ok(p.panggil(ta, 'muatAwal'));
    p.sandbox.PropertiesService = asal;
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
