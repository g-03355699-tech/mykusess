/* Ujian API Statistik MyKUSESS (apps-script/statistik/Statistik.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/statistik/uji-api.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { muatPelayan, tokenUji } = require('./mock-gas');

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
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const ADMIN = 'ibrahim.kadri@kusess.edu.my', GURU = 'g-10000001@moe-dl.edu.my';
const ta = tokenUji(ADMIN), tg = tokenUji(GURU);
/** Pelayan pada Khamis 3 Dis 2026, 10:30 pagi waktu Malaysia = Rabu 2 Dis, 6:30 petang waktu Pasifik (had ditetapkan semula 4:00 petang waktu Malaysia). */
function baharu(jam) {
  const p = muatPelayan(); p.jam = jam || '2026-12-03 10:30:00'; p.sandbox.console = { error() {}, log() {}, warn() {} };
  return p;
}
/** Portal melapor tanpa log masuk. */
const lapor = (p, d) => p.panggil('', 'catat', d);

console.log('\n== Akses ==');
{
  const p = baharu();
  uji('firestore: tanpa token, token palsu dan guru biasa ditolak', () => {
    lapor(p, { b: 30, m: 1 });
    tolak(() => p.panggil('', 'firestore'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(ADMIN, { __sig: 'palsu' }), 'firestore'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tg, 'firestore'), /^TIADA_AKSES: Hanya admin MyKUSESS/);
    assert.strictEqual(p.panggil(ta, 'firestore').hari[0].baca, 30);
  });
  uji('catat: diterima tanpa log masuk, tidak memulangkan apa-apa data (walaupun dengan token admin)', () => {
    sama([lapor(p, { b: 5 }), p.panggil(ta, 'catat', { b: 5 }), p.panggil(tg, 'catat', { b: 5 })], [null, null, null]);
    assert.strictEqual(p.fs('2026-12-03').b, 45);
  });
  uji('fungsi dalaman tidak boleh dipanggil, dengan atau tanpa token; GET memulangkan versi sahaja', () => {
    ['kemas_', 'bil_', 'bacaKira_', 'sahToken_', 'statistikUji', 'doPost', 'constructor', 'hasOwnProperty', ''].forEach((f) => {
      tolak(() => p.panggil(ta, f), /Fungsi tidak dikenali/);
      tolak(() => p.panggil('', f), /Fungsi tidak dikenali/);
    });
    sama(JSON.parse(p.doGet().teks), { ok: true, app: 'Statistik MyKUSESS API', versi: '2.0.0' });
  });
}

console.log('\n== Laporan portal (catat) ==');
{
  uji('bacaan, tulisan dan pemadaman dijumlahkan bagi hari itu (waktu Malaysia); bukaan portal dan bilangan laporan dikira', () => {
    const p = baharu();
    lapor(p, { b: 62, t: 0, p: 0, m: 1 });
    lapor(p, { b: 25, t: 3, p: 1, m: 0 });                                        // admin menyimpan sesuatu: laporan kedua bagi bukaan yang sama
    lapor(p, { b: 60, m: 1 });
    sama(p.fs('2026-12-03'), { b: 147, t: 3, p: 1, m: 2, n: 3 });
    sama(p.panggil(ta, 'firestore').hari[0], { t: '2026-12-03', baca: 147, tulis: 3, padam: 1, buka: 2, laporan: 3 });
  });
  uji('hari bertukar pada tengah malam waktu Malaysia; kiraan had bertukar pada tengah malam waktu Pasifik (4:00 petang waktu Malaysia)', () => {
    const p = baharu('2026-12-02 15:59:00');
    lapor(p, { b: 300, m: 1 });
    p.jam = '2026-12-02 16:00:30'; lapor(p, { b: 50, t: 2, m: 1 });
    p.jam = '2026-12-02 23:59:30'; lapor(p, { b: 10, m: 1 });
    p.jam = '2026-12-03 00:00:30'; lapor(p, { b: 7, p: 1, m: 1 });
    p.jam = '2026-12-03 10:30:00'; lapor(p, { b: 40, m: 1 });
    const d = p.panggil(ta, 'firestore');
    sama(d.hari.slice(0, 3), [
      { t: '2026-12-03', baca: 47, tulis: 0, padam: 1, buka: 2, laporan: 2 },
      { t: '2026-12-02', baca: 360, tulis: 2, padam: 0, buka: 3, laporan: 3 },
      { t: '2026-12-01', baca: 0, tulis: 0, padam: 0, buka: 0, laporan: 0 }]);
    sama(d.kuota, { mula: '2026-12-02T08:00:00Z', setSemula: '2026-12-03T08:00:00Z', baca: 50 + 10 + 7 + 40, tulis: 2, padam: 1 });
    sama([p.fk('2026-12-01'), p.fk('2026-12-02')], [{ b: 300, t: 0, p: 0 }, { b: 107, t: 2, p: 1 }]);
    p.jam = '2026-12-03 16:00:05';                                                 // had ditetapkan semula: kiraan had kembali sifar, jumlah hari kekal
    const e = p.panggil(ta, 'firestore');
    sama([e.kuota, e.hari[0].baca], [{ mula: '2026-12-03T08:00:00Z', setSemula: '2026-12-04T08:00:00Z', baca: 0, tulis: 0, padam: 0 }, 47]);
  });
  uji('titik akhir terbuka: setiap nilai dihadkan (400 bacaan, 100 tulisan, 100 pemadaman setiap laporan); nilai pelik menjadi sifar', () => {
    const p = baharu();
    lapor(p, { b: 999999, t: 5000, p: 1e9, m: 77 });
    sama(p.fs('2026-12-03'), { b: 400, t: 100, p: 100, m: 1, n: 1 });
    lapor(p, { b: -50, t: 'abc', p: null, m: 1 });
    lapor(p, { b: NaN, t: {}, p: [], m: 1 });
    lapor(p, { b: 0.9, t: '0', p: false });
    lapor(p, { m: 1 });                                                            // bukaan tanpa operasi tidak dikira
    sama(p.fs('2026-12-03'), { b: 400, t: 100, p: 100, m: 1, n: 1 });
    lapor(p, { b: '12', t: 2.9 });                                                 // rentetan nombor diterima; pecahan dibundar ke bawah
    sama(p.fs('2026-12-03'), { b: 412, t: 102, p: 100, m: 1, n: 2 });
  });
  uji('hujah sampah tidak menggagalkan dan tidak direkod: tiada, null, rentetan, nombor, tatasusunan', () => {
    const p = baharu();
    [[], [null], ['x'], [5], [[1, 2, 3]], [true]].forEach((args) => assert.strictEqual(p.panggil('', 'catat', ...args), null));
    sama([p.props.size, p.panggil(ta, 'firestore').sejak], [0, '']);
  });
  uji('pelayan sibuk (kunci tidak diperoleh): laporan itu tidak dikira, tiada ralat', () => {
    const p = baharu();
    p.kunciSibuk = true;
    assert.strictEqual(lapor(p, { b: 60, m: 1 }), null);
    assert.strictEqual(p.fs('2026-12-03'), null);
    p.kunciSibuk = false; lapor(p, { b: 60, m: 1 });
    assert.strictEqual(p.fs('2026-12-03').b, 60);
  });
  uji('simpanan gagal (cth kuota Script Properties): dijawab sebagai ralat biasa tanpa ranap; kiraan sedia ada tidak rosak', () => {
    const p = baharu();
    lapor(p, { b: 60, m: 1 });
    const asal = p.sandbox.PropertiesService;
    p.sandbox.PropertiesService = { getScriptProperties() { const h = asal.getScriptProperties(); h.setProperties = () => { throw new Error('Quota exceeded'); }; return h; } };
    tolak(() => lapor(p, { b: 60, m: 1 }), /Quota exceeded/);
    p.sandbox.PropertiesService = asal;
    sama(p.fs('2026-12-03'), { b: 60, t: 0, p: 0, m: 1, n: 1 });
  });
  uji('nilai simpanan yang rosak dianggap kosong, bukan ranap', () => {
    const p = baharu();
    p.props.set('FS_2026-12-03', '{rosak'); p.props.set('FK_2026-12-02', '"teks"');
    lapor(p, { b: 9, m: 1 });
    sama([p.fs('2026-12-03'), p.fk('2026-12-02')], [{ b: 9, t: 0, p: 0, m: 1, n: 1 }, { b: 9, t: 0, p: 0 }]);
  });
}

console.log('\n== Simpanan ==');
{
  uji('hari pertama direkod sekali (sejak); jumlah lebih 40 hari dan kiraan had lebih 3 hari dipadam apabila hari bertukar', () => {
    const p = baharu('2026-12-03 10:30:00');
    p.props.set('FS_2026-10-20', JSON.stringify({ b: 5, t: 0, p: 0, m: 1, n: 1 }));      // 44 hari lalu
    p.props.set('FS_2026-10-25', JSON.stringify({ b: 6, t: 0, p: 0, m: 1, n: 1 }));      // 39 hari lalu
    p.props.set('FK_2026-11-28', '{"b":1,"t":0,"p":0}'); p.props.set('FK_2026-12-01', '{"b":2,"t":0,"p":0}');
    p.props.set('LAIN', 'kekal'); p.props.set('FS_MULA', '2026-10-20');
    lapor(p, { b: 60, m: 1 });
    sama([...p.props.keys()].sort(), ['FK_2026-12-01', 'FK_2026-12-02', 'FS_2026-10-25', 'FS_2026-12-03', 'FS_MULA', 'LAIN']);
    assert.strictEqual(p.panggil(ta, 'firestore').sejak, '2026-10-20');                  // tidak ditimpa
    const q = baharu('2026-12-03 10:30:00');
    lapor(q, { b: 60, m: 1 }); q.jam = '2026-12-05 09:00:00'; lapor(q, { b: 60, m: 1 });
    assert.strictEqual(q.panggil(ta, 'firestore').sejak, '2026-12-03');
  });
  uji('firestore: 31 hari terakhir (terbaharu dahulu), sifar bagi hari tanpa laporan; ditanda sebagai anggaran dengan had percuma', () => {
    const p = baharu();
    p.props.set('FS_2026-11-03', JSON.stringify({ b: 99, t: 1, p: 0, m: 4, n: 5 }));     // hari ke-31
    p.props.set('FS_2026-11-02', JSON.stringify({ b: 12345, t: 0, p: 0, m: 1, n: 1 }));  // di luar tempoh paparan
    lapor(p, { b: 60, m: 1 });
    const d = p.panggil(ta, 'firestore');
    sama([d.sedia, d.anggaran, d.projek, d.versi, d.kini, d.hari.length, d.hari[0].t, d.hari[30], d.hari.reduce((s, h) => s + h.baca, 0)],
      [true, true, 'mykusess', '2.0.0', '2026-12-03 10:30:00', 31, '2026-12-03', { t: '2026-11-03', baca: 99, tulis: 1, padam: 0, buka: 4, laporan: 5 }, 159]);
    sama(d.had, { baca: 50000, tulis: 20000, padam: 20000 });
  });
  uji('belum ada laporan langsung: sedia dengan angka sifar dan sejak kosong', () => {
    const d = baharu().panggil(ta, 'firestore');
    sama([d.sedia, d.sejak, d.kuota.baca, d.hari.every((h) => !h.baca && !h.tulis && !h.padam && !h.buka)], [true, '', 0, true]);
  });
}

console.log('\n== Tiada akses data dan diagnosis ==');
{
  uji('skop OAuth: external_request dan userinfo.email sahaja; skrip tidak menyentuh Sheet, Drive, Firestore atau Cloud Monitoring', () => {
    const akar = path.join(__dirname, '..', '..', 'apps-script', 'statistik');
    sama(JSON.parse(fs.readFileSync(path.join(akar, 'appsscript.json'), 'utf8')).oauthScopes,
      ['https://www.googleapis.com/auth/script.external_request', 'https://www.googleapis.com/auth/userinfo.email']);
    const kod = fs.readFileSync(path.join(akar, 'Statistik.gs'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    assert.ok(!/SpreadsheetApp|DriveApp|firestore\.googleapis\.com|monitoring\.googleapis\.com|getOAuthToken/.test(kod));
  });
  uji('kiraan tidak menyimpan apa-apa selain bilangan (tiada emel, token atau medan lain daripada laporan)', () => {
    const p = baharu();
    p.panggil(ta, 'catat', { b: 5, m: 1, emel: 'x@y.z', nota: 'rahsia', url: 'https://contoh' });
    const semua = JSON.stringify([...p.props.entries()]);
    assert.ok(!/x@y\.z|rahsia|contoh|ibrahim/.test(semua), semua);
    sama(Object.keys(p.fs('2026-12-03')).sort(), ['b', 'm', 'n', 'p', 't']);
  });
  uji('statistikUji melog jumlah harian dan kiraan had, dan menyatakan bahawa ia anggaran', () => {
    const p = baharu(), log = [];
    p.sandbox.Logger = { log: (f, ...a) => { let i = 0; log.push(String(f).replace(/%s/g, () => String(a[i++]))); } };
    p.sandbox.Session = { getEffectiveUser: () => ({ getEmail: () => 'g-03355699@moe-dl.edu.my' }) };
    p.nilai('statistikUji()');
    assert.ok(/belum ada laporan/.test(log.join('\n')), log.join('\n'));
    log.length = 0; lapor(p, { b: 62, t: 1, m: 1 });
    p.nilai('statistikUji()');
    const teks = log.join('\n');
    [/Statistik MyKUSESS API v2\.0\.0 \| projek: mykusess \| akaun: g-03355699@moe-dl\.edu\.my/, /ANGGARAN yang dilaporkan oleh portal sejak 2026-12-03/, /62 bacaan \/ 50000 \| 1 tulisan \/ 20000/,
      /2026-12-03: 62 bacaan \| 1 tulisan \| 0 pemadaman \| 1 bukaan portal \| 1 laporan/, /Semakan token Firebase/].forEach((pola) => assert.ok(pola.test(teks), pola + '\n' + teks));
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
