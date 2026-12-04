/* Ujian API Punchku (apps-script/punchku/Punchku.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/punchku/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiInduk, tokenUji, SEKOLAH, di } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.stack) || e).split('\n').slice(0, 10).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const AMINAH = 'g-11111111@moe-dl.edu.my', AMINAH2 = 'aminah@kusess.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', SITI = 'g-33333333@moe-dl.edu.my',
  JAMILAH = 'jamilah@kusess.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const tA = tokenUji(AMINAH), tA2 = tokenUji(AMINAH2), tB = tokenUji(BADRUL), tS = tokenUji(SITI), tJ = tokenUji(JAMILAH), tAdmin = tokenUji(ADMIN);
const HARI = '2026-12-03';          // Khamis, hari bekerja (cuti akhir persekolahan bermula 5 Dis)
const KAWASAN = { lat: SEKOLAH.lat, lng: SEKOLAH.lng, jejari: 200, ketepatan: 100 };
function baharu(jam) { const p = isiInduk(muatPelayan()); p.jam = HARI + ' ' + (jam || '07:18:05'); return p; }
/** Pelayan dengan kawasan sekolah sudah ditetapkan; JAMILAH = staf, CHE SITI = pentadbir. */
function sedia(jam) {
  const p = baharu(jam);
  p.panggil(tAdmin, 'simpanTetapan', { kawasan: KAWASAN, mula: '2026-11-01', orang: { staf: ['JAMILAH BINTI KASSIM'], pentadbir: ['CHE SITI BINTI YUSOF'] } });
  return p;
}
const buku = (p) => p.buku.get(p.props.get('PK_SS'));
const baris = (p, bulan) => buku(p).sheets['Rekod ' + (bulan || '2026-12')].d.slice(1);
const pukul = (p, jam, tarikh) => { p.jam = (tarikh || HARI) + ' ' + jam; };
const html = (r) => Buffer.from(r.b64, 'base64').toString('utf8');

console.log('\n== Akses ==');
{
  const p = baharu();
  uji('tanpa token, akaun luar, murid dan akaun bertanda TPS ditolak; fungsi dalaman tidak boleh dipanggil', () => {
    tolak(() => p.panggil('', 'muatAwal'), /SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji('g-99999999@moe-dl.edu.my'), 'muatAwal'), /TIADA_AKSES.*tiada dalam senarai guru dan staf/);
    tolak(() => p.panggil(tokenUji('m-1234567@moe-dl.edu.my'), 'rekod', Object.assign({ jenis: 'masuk' }, di(10))), /TIADA_AKSES/);
    tolak(() => p.panggil(tokenUji('g-44444444@moe-dl.edu.my'), 'muatAwal'), /TIADA_AKSES.*TPS/);
    ['guru_', 'buku_', 'tab_', 'bacaBulan_', 'tulisRekod_', 'punchkuUji', 'cuti_', 'relief_', 'tetapan_', 'hitungHarian_'].forEach((f) => tolak(() => p.panggil(tAdmin, f), /Fungsi tidak dikenali/));
    ['rekodSaya', 'laporanHarian', 'laporanBulanan', 'pdfSaya', 'pdfHarian', 'pdfBulanan', 'simpanTetapan', 'rekodManual', 'statistik'].forEach((f) =>
      tolak(() => p.panggil(tokenUji('m-1234567@moe-dl.edu.my'), f, {}), /TIADA_AKSES/));
  });
  uji('muatAwal: nilai lalai (guru 7:30–2:30), kawasan belum ditetapkan, hari bekerja; tiada Sheet dicipta dengan hanya membaca', () => {
    const d = p.panggil(tA, 'muatAwal');
    sama([d.peranan, d.saya, d.hariIni, d.jam, d.kawasan, d.waktu, d.jenisHari, d.ralatTakwim, d.rekod, 'admin' in d],
      ['GURU', { emel: AMINAH, nama: 'AMINAH BINTI ALI', admin: false, pentadbir: false, kump: 'guru' }, HARI, '07:18:05', { lat: null, lng: null, jejari: 200, ketepatan: 100 },
        { m: '07:30', b: '14:30' }, { bekerja: true, sebab: '' }, '', null, false]);
    p.panggil(tA, 'rekodSaya', '2026-12');
    sama([p.props.has('PK_SS'), p.buku.size], [false, 0]);
  });
  uji('admin (mana-mana emelnya) menerima tetapan penuh dan senarai ahli tanpa emel; guru dengan dua emel dikenali sebagai orang yang sama', () => {
    const d = p.panggil(tokenUji('g-03355699@moe-dl.edu.my'), 'muatAwal');
    sama([d.saya.admin, d.saya.pentadbir, d.admin.orang, d.admin.pilihan, d.admin.bukuUrl, d.admin.tetapan.waktu],
      [true, true, ['AMINAH BINTI ALI', 'BADRUL BIN HASSAN', 'CHE SITI BINTI YUSOF', 'IBRAHIM BIN KADRI', 'JAMILAH BINTI KASSIM'].map((nama) => ({ nama, kump: 'guru', pentadbir: false })),
        { jejari: [50, 100, 150, 200, 300, 500, 1000], ketepatan: [30, 50, 100, 200, 500], amaranTiadaMasuk: [0, 2, 3, 4, 5, 6, 8, 10] }, '', { guru: { m: '07:30', b: '14:30', bj: '12:00' }, staf: { m: '08:00', b: '17:00', bj: '17:00' } }]);
    sama([d.admin.tetapan.amaranTiadaMasuk, d.admin.amaran], [3, { had: 3, bulan: '2026-12', orang: [] }]);          // lalai: amaran pada 3 kali sebulan
    assert.ok(JSON.stringify(d.admin).indexOf('@') < 0, 'emel dalam senarai ahli');
    sama(p.panggil(tA2, 'muatAwal').saya.nama, 'AMINAH BINTI ALI');
  });
  uji('guru biasa tidak boleh melihat laporan, mengubah tetapan atau menambah rekod manual', () => {
    tolak(() => p.panggil(tA, 'laporanHarian', HARI), /AKSES_DITOLAK.*pentadbir dan admin/);
    tolak(() => p.panggil(tA, 'laporanBulanan', '2026-12'), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tA, 'pdfHarian', HARI, 'guru'), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tA, 'pdfBulanan', '2026-12', 'guru'), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tA, 'simpanTetapan', { kawasan: KAWASAN }), /AKSES_DITOLAK.*Hanya admin/);
    tolak(() => p.panggil(tA, 'rekodManual', { nama: 'AMINAH BINTI ALI', tarikh: HARI, masuk: '07:00', sebab: 'terlupa' }), /AKSES_DITOLAK.*Hanya admin/);
    tolak(() => p.panggil(tA, 'rekodSaya', '2026-12', 'BADRUL BIN HASSAN'), /AKSES_DITOLAK.*rekod kehadiran anda sendiri/);
    tolak(() => p.panggil(tA, 'statistik'), /TIADA_AKSES/);
  });
}

console.log('\n== Kawasan sekolah dan pagar geografi ==');
{
  const p = baharu();
  uji('tiada rekod boleh dibuat sebelum admin menetapkan titik sekolah; koordinat, jejari dan ketepatan disahkan', () => {
    tolak(() => p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(10))), /Kawasan sekolah belum ditetapkan/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { kawasan: { lat: 'abc', lng: 101, jejari: 200, ketepatan: 100 } }), /Koordinat titik sekolah tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { kawasan: { lat: 95, lng: 101, jejari: 200, ketepatan: 100 } }), /Koordinat/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { kawasan: { lat: '', lng: '', jejari: 200, ketepatan: 100 } }), /Koordinat/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { kawasan: { lat: 0, lng: 0, jejari: 200, ketepatan: 100 } }), /Koordinat/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { kawasan: Object.assign({}, KAWASAN, { jejari: 5000 }) }), /Jejari tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { kawasan: Object.assign({}, KAWASAN, { ketepatan: 1 }) }), /ketepatan GPS tidak sah/);
    assert.strictEqual(p.props.has('PK_TETAPAN'), false);
    const a = p.panggil(tAdmin, 'simpanTetapan', { kawasan: { lat: '3.33890004', lng: 101.2562, jejari: 200, ketepatan: 100 } });
    sama([a.tetapan.lat, a.tetapan.lng, a.tetapan.jejari, a.tetapan.oleh, p.panggil(tA, 'muatAwal').kawasan], [3.3389, 101.2562, 200, 'IBRAHIM BIN KADRI', KAWASAN]);
  });
  uji('lokasi tidak sah, GPS kabur dan di luar jejari ditolak OLEH PELAYAN, dengan jarak dalam mesej; tiada Sheet dicipta', () => {
    const masuk = (o) => p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, o));
    tolak(() => p.panggil(tA, 'rekod', Object.assign({ jenis: 'pulang' }, di(10))), /Jenis rekod tidak sah/);
    tolak(() => masuk({}), /Lokasi tidak diterima/);
    tolak(() => masuk({ lat: '3.3389', lng: 101.2562, ketepatan: 10 }), /Lokasi tidak diterima/);
    tolak(() => masuk({ lat: 3.3389, lng: 101.2562 }), /Lokasi tidak diterima/);
    tolak(() => masuk({ lat: 3.3389, lng: 181, ketepatan: 10 }), /Lokasi tidak diterima/);
    tolak(() => masuk(di(10, 180)), /LOKASI_KABUR.*±180 m; had ±100 m/);
    tolak(() => masuk(di(260)), /LUAR_KAWASAN: Anda berada 260 m dari titik sekolah.*jejari 200 m/);
    tolak(() => masuk(di(1400)), /LUAR_KAWASAN: Anda berada 1\.4 km/);
    sama([p.props.has('PK_SS'), p.buku.size], [false, 0]);
  });
  uji('di dalam jejari: rekod masuk dengan jam PELAYAN; baris teks tanpa koordinat; tepat masa', () => {
    const r = p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(62, 11.6)));
    sama([r.jenis, r.hariIni, r.jam, r.rekod], ['masuk', HARI, '07:18:05', { tarikh: HARI, masuk: '07:18:05', keluar: '', lewat: 0, awal: 0, jarakMasuk: 62, jarakKeluar: null,
      hadMasuk: '07:30', hadBalik: '14:30', manual: false, catatan: '', slip: [] }]);
    const ss = buku(p), b = baris(p)[0];
    sama([Object.keys(ss.sheets), ss.sheets['Rekod 2026-12'].d[0].slice(18), b.slice(1, 20)],
      [['Rekod 2026-12'], ['Time Slip', 'Time Slip (minit)'], [HARI, 'AMINAH BINTI ALI', AMINAH, 'guru', '07:18:05', '62', '12', '', '', '', '07:30', '14:30', '0', '0', '', '', HARI + ' 07:18:05', '', '']]);
    assert.ok(b.every((x) => typeof x === 'string') && JSON.stringify(ss.sheets['Rekod 2026-12'].d).indexOf('3.33') < 0 && JSON.stringify(ss.sheets['Rekod 2026-12'].d).indexOf('101.25') < 0, 'sel teks, tiada koordinat');
    sama(p.panggil(tA2, 'muatAwal').rekod.masuk, '07:18:05');          // emel kedua orang yang sama melihat rekod yang sama
  });
  uji('masuk hanya sekali sehari; keluar sebelum waktu balik dikira awal; keluar boleh diulang dan masa terakhir dipakai', () => {
    tolak(() => p.panggil(tA2, 'rekod', Object.assign({ jenis: 'masuk' }, di(10))), /sudah merekod masuk pada 7:18 pagi/);
    pukul(p, '14:10:00');
    sama(p.panggil(tA, 'rekod', Object.assign({ jenis: 'keluar' }, di(150))).rekod, { tarikh: HARI, masuk: '07:18:05', keluar: '14:10:00', lewat: 0, awal: 20, jarakMasuk: 62, jarakKeluar: 150,
      hadMasuk: '07:30', hadBalik: '14:30', manual: false, catatan: '', slip: [] });
    pukul(p, '14:41:30');
    const r = p.panggil(tA, 'rekod', Object.assign({ jenis: 'keluar' }, di(40))).rekod;
    sama([r.keluar, r.awal, r.jarakKeluar, baris(p).length, baris(p)[0].slice(8, 11)], ['14:41:30', 0, 40, 1, ['14:41:30', '40', '12']]);
  });
  uji('lewat dikira dalam minit daripada waktu masuk kumpulan itu; keluar tanpa masuk dibenarkan, tetapi masuk selepas itu ditolak', () => {
    pukul(p, '07:42:59');
    sama(p.panggil(tB, 'rekod', Object.assign({ jenis: 'masuk' }, di(5))).rekod.lewat, 12);
    pukul(p, '07:30:59');
    sama(p.panggil(tS, 'rekod', Object.assign({ jenis: 'masuk' }, di(5))).rekod.lewat, 0);
    pukul(p, '15:00:00');
    const r = p.panggil(tAdmin, 'rekod', Object.assign({ jenis: 'keluar' }, di(5))).rekod;
    sama([r.masuk, r.keluar, r.awal, baris(p).length], ['', '15:00:00', 0, 4]);
    tolak(() => p.panggil(tAdmin, 'rekod', Object.assign({ jenis: 'masuk' }, di(5))), /Rekod keluar hari ini sudah ada \(3:00 petang\)/);
  });
}

console.log('\n== Guru, staf dan pentadbir ==');
{
  const p = baharu();
  p.panggil(tAdmin, 'simpanTetapan', { kawasan: KAWASAN });
  uji('admin menetapkan staf dan pentadbir daripada senarai UsersGuru; nama tidak dikenali atau bertanda TPS ditolak', () => {
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { orang: { staf: ['ORANG LUAR'], pentadbir: [] } }), /"ORANG LUAR" tiada dalam senarai/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { orang: { staf: [], pentadbir: ['TPS ZAINAL BIN OMAR'] } }), /tiada dalam senarai/);
    const a = p.panggil(tAdmin, 'simpanTetapan', { orang: { staf: ['jamilah  binti kassim', 'JAMILAH BINTI KASSIM'], pentadbir: ['CHE SITI BINTI YUSOF'] } });
    sama([a.orang.filter((o) => o.kump === 'staf').map((o) => o.nama), a.orang.filter((o) => o.pentadbir).map((o) => o.nama), JSON.parse(p.props.get('PK_TETAPAN')).staf],
      [['JAMILAH BINTI KASSIM'], ['CHE SITI BINTI YUSOF'], ['JAMILAH BINTI KASSIM']]);
    sama(p.panggil(tAdmin, 'muatAwal').kawasan, KAWASAN);          // bahagian lain tetapan tidak terusik
  });
  uji('staf memakai waktu staf (8:00–5:00): 7:50 pagi tepat masa bagi staf, lewat 20 minit bagi guru', () => {
    pukul(p, '07:50:00');
    const d = p.panggil(tJ, 'muatAwal');
    sama([d.peranan, d.saya.kump, d.saya.pentadbir, d.waktu], ['STAF', 'staf', false, { m: '08:00', b: '17:00' }]);
    sama([p.panggil(tJ, 'rekod', Object.assign({ jenis: 'masuk' }, di(20))).rekod.lewat, p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(20))).rekod.lewat], [0, 20]);
    sama(baris(p).map((b) => [b[2].split(' ')[0], b[4], b[11], b[12]]), [['JAMILAH', 'staf', '08:00', '17:00'], ['AMINAH', 'guru', '07:30', '14:30']]);
    pukul(p, '16:40:00');
    sama(p.panggil(tJ, 'rekod', Object.assign({ jenis: 'keluar' }, di(20))).rekod.awal, 20);
  });
  uji('pentadbir boleh melihat laporan dan rekod orang lain, tetapi bukan tetapan; staf biasa tidak boleh', () => {
    sama([p.panggil(tS, 'muatAwal').saya.pentadbir, p.panggil(tS, 'laporanHarian', HARI).orang.length, p.panggil(tS, 'rekodSaya', '2026-12', 'aminah binti ali').nama, 'admin' in p.panggil(tS, 'muatAwal')],
      [true, 5, 'AMINAH BINTI ALI', false]);
    tolak(() => p.panggil(tS, 'simpanTetapan', { hariKerja: [1] }), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tS, 'rekodManual', { nama: 'AMINAH BINTI ALI', tarikh: HARI, keluar: '14:30', sebab: 'terlupa' }), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tJ, 'laporanHarian', HARI), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tS, 'rekodSaya', '2026-12', 'TIADA ORANG'), /tiada dalam senarai/);
  });
  uji('waktu bekerja dan hari bekerja: admin mengubahnya; input tidak sah ditolak; rekod lama mengekalkan had asalnya', () => {
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: { guru: { m: '07:30', b: '07:00' }, staf: { m: '08:00', b: '17:00' } } }), /Waktu bekerja guru tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: { guru: { m: '07:30', b: '14:30' }, staf: { m: '8 pagi', b: '17:00' } } }), /Waktu bekerja staf tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { hariKerja: [9, 'x'] }), /sekurang-kurangnya satu hari bekerja/);
    const a = p.panggil(tAdmin, 'simpanTetapan', { waktu: { guru: { m: '07:20', b: '14:40' }, staf: { m: '08:00', b: '17:00' } }, hariKerja: [5, 1, 2, 3, 4, 4] });
    sama([a.tetapan.waktu.guru, a.tetapan.hariKerja, p.panggil(tA, 'muatAwal').waktu, p.panggil(tA, 'muatAwal').rekod.lewat, baris(p)[1].slice(11, 14)],
      [{ m: '07:20', b: '14:40', bj: '12:00' }, [1, 2, 3, 4, 5], { m: '07:20', b: '14:40' }, 20, ['07:30', '14:30', '20']]);
  });
}

console.log('\n== Tarikh mula ==');
{
  const p = baharu('08:00:00');
  uji('tarikh mula diisi sendiri apabila kawasan pertama kali disimpan; hari sebelum itu tidak dikira tidak hadir; admin boleh mengubahnya', () => {
    sama(p.panggil(tAdmin, 'muatAwal').admin.tetapan.mula, '');
    sama(p.panggil(tAdmin, 'simpanTetapan', { kawasan: KAWASAN }).tetapan.mula, HARI);
    const d = p.panggil(tA, 'rekodSaya', '2026-12');
    sama([d.hari.map((x) => x.t), d.ringkas.hariBekerja, d.ringkas.tidakHadir, p.panggil(tAdmin, 'laporanBulanan', '2026-12').hariBekerja, p.panggil(tAdmin, 'laporanHarian', '2026-12-02').jenisHari.guru],
      [[HARI], 1, 0, { guru: 1, staf: 1 }, { bekerja: false, sebab: 'Sebelum Punchku mula digunakan' }]);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { mula: 'semalam' }), /Tarikh mula tidak sah/);
    tolak(() => p.panggil(tA, 'simpanTetapan', { mula: '2026-12-01' }), /AKSES_DITOLAK/);
    sama(p.panggil(tAdmin, 'simpanTetapan', { mula: '2026-12-01' }).tetapan.mula, '2026-12-01');
    const e = p.panggil(tA, 'rekodSaya', '2026-12');
    sama([e.hari.map((x) => x.t), e.ringkas.hariBekerja, e.ringkas.tidakHadir], [[HARI, '2026-12-02', '2026-12-01'], 3, 2]);
    sama(p.panggil(tAdmin, 'simpanTetapan', { kawasan: Object.assign({}, KAWASAN, { jejari: 300 }) }).tetapan.mula, '2026-12-01');          // menyimpan kawasan semula tidak menukar tarikh mula
  });
}

console.log('\n== Hari Jumaat ==');
{
  const p = sedia();
  const JUMAAT = '2026-12-04';          // Jumaat, hari bekerja (cuti akhir persekolahan bermula 5 Dis)
  const keluar = (tok, jam) => { p.jam = JUMAAT + ' ' + jam; return p.panggil(tok, 'rekod', Object.assign({ jenis: 'keluar' }, di(20))).rekod; };
  uji('lalai: guru balik 12:00 tengah hari pada hari Jumaat, staf seperti hari lain; hari lain tidak berubah', () => {
    p.jam = JUMAAT + ' 07:20:00';
    const g = p.panggil(tA, 'muatAwal'), s = p.panggil(tJ, 'muatAwal');
    sama([g.waktu, g.waktuSemua, s.waktu, s.waktuSemua], [{ m: '07:30', b: '12:00' }, { m: '07:30', b: '14:30', bj: '12:00' }, { m: '08:00', b: '17:00' }, { m: '08:00', b: '17:00', bj: '17:00' }]);
    p.jam = HARI + ' 07:20:00';
    sama(p.panggil(tA, 'muatAwal').waktu, { m: '07:30', b: '14:30' });
  });
  uji('keluar pada hari Jumaat dibandingkan dengan waktu balik hari Jumaat; Had Balik baris itu ialah waktu Jumaat', () => {
    p.jam = JUMAAT + ' 07:25:00';
    sama(p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(20))).rekod.hadBalik, '12:00');
    sama([keluar(tA, '11:40:00').awal, keluar(tA, '12:05:00').awal, keluar(tJ, '12:05:00').awal, baris(p).map((b) => [b[2].split(' ')[0], b[11], b[12], b[14]])],
      [20, 0, 295, [['AMINAH', '07:30', '12:00', '0'], ['JAMILAH', '08:00', '17:00', '295']]]);
    const L = p.panggil(tS, 'laporanHarian', JUMAAT);
    sama([L.waktu, p.panggil(tS, 'laporanHarian', HARI).waktu], [{ guru: { m: '07:30', b: '12:00' }, staf: { m: '08:00', b: '17:00' } }, { guru: { m: '07:30', b: '14:30' }, staf: { m: '08:00', b: '17:00' } }]);
    const h = html(p.panggil(tS, 'pdfHarian', JUMAAT, 'guru')), s = html(p.panggil(tA, 'pdfSaya', '2026-12'));
    assert.ok(h.indexOf('7:30 pagi – 12:00 tgh hari') >= 0 && s.indexOf('7:30 pagi – 2:30 petang</b><br>Jumaat hingga 12:00 tgh hari') >= 0, 'waktu Jumaat dalam PDF');
  });
  uji('admin menetapkan waktu balik hari Jumaat bagi guru dan staf; mesti selepas waktu masuk; tanpa bj nilai sedia ada dikekalkan', () => {
    const w = (o) => ({ waktu: Object.assign({ guru: { m: '07:30', b: '14:30' }, staf: { m: '08:00', b: '17:00' } }, o) });
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', w({ guru: { m: '07:30', b: '14:30', bj: '07:00' } })), /Waktu balik hari Jumaat guru tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', w({ staf: { m: '08:00', b: '17:00', bj: 'tengah hari' } })), /Waktu balik hari Jumaat staf tidak sah/);
    tolak(() => p.panggil(tA, 'simpanTetapan', w({})), /AKSES_DITOLAK/);
    const a = p.panggil(tAdmin, 'simpanTetapan', w({ guru: { m: '07:30', b: '14:30', bj: '12:15' }, staf: { m: '08:00', b: '17:00', bj: '12:30' } }));
    sama(a.tetapan.waktu, { guru: { m: '07:30', b: '14:30', bj: '12:15' }, staf: { m: '08:00', b: '17:00', bj: '12:30' } });
    p.jam = JUMAAT + ' 12:20:00';
    sama([p.panggil(tA, 'muatAwal').waktu.b, p.panggil(tJ, 'muatAwal').waktu.b, p.panggil(tA, 'muatAwal').rekod.hadBalik], ['12:15', '12:30', '12:00']);          // rekod yang sudah dibuat mengekalkan had asalnya
    sama(p.panggil(tAdmin, 'simpanTetapan', w({})).tetapan.waktu.guru, { m: '07:30', b: '14:30', bj: '12:15' });
    // rekod manual pada hari Jumaat memakai waktu Jumaat: Badrul keluar 12:00, 15 minit lebih awal daripada 12:15
    sama(p.panggil(tAdmin, 'rekodManual', { nama: 'BADRUL BIN HASSAN', tarikh: JUMAAT, masuk: '07:20', keluar: '12:00', sebab: 'Terlupa merekod' }).awal, 15);
  });
  uji('tetapan lama tanpa waktu Jumaat: guru memakai 12:00 dan staf memakai waktu balik biasanya', () => {
    const t = JSON.parse(p.props.get('PK_TETAPAN'));
    t.waktu = { guru: { m: '07:30', b: '14:30' }, staf: { m: '08:30', b: '16:30' } };
    p.props.set('PK_TETAPAN', JSON.stringify(t));
    sama(p.panggil(tAdmin, 'muatAwal').admin.tetapan.waktu, { guru: { m: '07:30', b: '14:30', bj: '12:00' }, staf: { m: '08:30', b: '16:30', bj: '16:30' } });
  });
}

console.log('\n== Hari cuti (Takwimku) ==');
{
  const p = sedia();
  const jenis = (tok, tarikh) => { p.jam = tarikh + ' 07:00:00'; return p.panggil(tok, 'muatAwal').jenisHari; };
  uji('cuti umum = cuti bagi guru dan staf; cuti persekolahan dan "Cuti …" lain = guru sahaja; acara bukan cuti dan kalendar lain diabaikan', () => {
    sama([jenis(tA, '2026-12-25'), jenis(tJ, '2026-12-25')], [{ bekerja: false, sebab: 'Hari Krismas' }, { bekerja: false, sebab: 'Hari Krismas' }]);
    sama([jenis(tA, '2026-12-07'), jenis(tJ, '2026-12-07')], [{ bekerja: false, sebab: 'Cuti Akhir Persekolahan' }, { bekerja: true, sebab: '' }]);
    sama([jenis(tA, '2026-11-20'), jenis(tJ, '2026-11-20'), jenis(tA, '2026-11-23'), jenis(tJ, '2026-11-23')],
      [{ bekerja: false, sebab: 'Cuti Peristiwa' }, { bekerja: true, sebab: '' }, { bekerja: false, sebab: 'Cuti umum ganti (Selangor)' }, { bekerja: false, sebab: 'Cuti umum ganti (Selangor)' }]);
    sama([jenis(tA, '2026-12-01'), jenis(tA, '2027-01-04'), jenis(tJ, '2026-12-05'), jenis(tA, '2026-11-28')],
      [{ bekerja: true, sebab: '' }, { bekerja: true, sebab: '' }, { bekerja: false, sebab: 'Bukan hari bekerja (Sabtu)' }, { bekerja: false, sebab: 'Bukan hari bekerja (Sabtu)' }]);
    sama(p.panggilanLuar.filter((x) => x.modul === 'takwimku').map((x) => [x.fn, x.args, x.token]).slice(0, 2), [['senarai', ['2026-12-01', '2026-12-31'], ''], ['senarai', ['2026-11-01', '2026-11-30'], '']]);
    assert.strictEqual(p.panggilanLuar.filter((x) => x.modul === 'takwimku').length, 3, 'jawapan Takwimku dicache mengikut bulan');
  });
  uji('rekod pada hari cuti diterima tetapi tidak dikira lewat', () => {
    p.jam = '2026-12-07 09:30:00';
    sama([p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(10))).rekod.lewat, p.panggil(tJ, 'rekod', Object.assign({ jenis: 'masuk' }, di(10))).rekod.lewat], [0, 90]);
  });
  uji('Takwimku tidak menjawab: Punchku tetap berfungsi, hari biasa dikira bekerja dan ralatnya dimaklumkan', () => {
    p.cache.clear(); p.takwimGagal = true;
    p.jam = '2026-12-25 07:00:00';
    const d = p.panggil(tA, 'muatAwal');
    sama([d.jenisHari, /HTTP 500/.test(d.ralatTakwim)], [{ bekerja: true, sebab: '' }, true]);
    sama(p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(10))).rekod.masuk, '07:00:00');
    p.takwimGagal = false; p.cache.clear();
  });
}

console.log('\n== Rekod saya, laporan dan e-Relief ==');
{
  const p = sedia();
  // Isnin 30 Nov hingga Khamis 3 Dis. Aminah: hadir setiap hari (lewat pada 2 Dis, tiada keluar pada 1 Dis). Badrul: e-Relief 2–3 Dis, tiada rekod 1 Dis.
  const masuk = (tok, tarikh, jam, m) => { p.jam = tarikh + ' ' + jam; return p.panggil(tok, 'rekod', Object.assign({ jenis: 'masuk' }, di(m || 30))); };
  const keluar = (tok, tarikh, jam) => { p.jam = tarikh + ' ' + jam; return p.panggil(tok, 'rekod', Object.assign({ jenis: 'keluar' }, di(30))); };
  masuk(tA, '2026-12-01', '07:10:00'); masuk(tB, '2026-11-30', '07:25:00'); keluar(tB, '2026-11-30', '14:35:00');
  masuk(tA, '2026-12-02', '07:42:00'); keluar(tA, '2026-12-02', '14:36:00');
  masuk(tA, HARI, '07:18:00', 62); masuk(tS, HARI, '07:52:00', 110); masuk(tJ, HARI, '07:55:00');
  p.relief = [{ nama: 'BADRUL BIN HASSAN', mula: '2026-12-02', hingga: '2026-12-03', sebab: 'Cuti Rehat Khas' }, { nama: 'aminah binti ali', mula: '2026-12-02', hingga: '2026-12-02', sebab: 'Kursus' }];
  p.jam = HARI + ' 08:05:00';
  uji('rekod saya: hari bekerja bulan itu sehingga hari ini (terbaharu dahulu), lewat, tiada rekod keluar; makluman e-Relief hanya pada hari tanpa rekod', () => {
    const d = p.panggil(tA, 'rekodSaya', '2026-12');
    sama([d.nama, d.kump, d.waktu, d.hari.map((x) => [x.t, x.masuk, x.keluar, x.lewat, x.relief]), d.ringkas, d.ralatRelief],
      ['AMINAH BINTI ALI', 'guru', { m: '07:30', b: '14:30', bj: '12:00' }, [[HARI, '07:18:00', '', 0, ''], ['2026-12-02', '07:42:00', '14:36:00', 12, ''], ['2026-12-01', '07:10:00', '', 0, '']],
        { hariBekerja: 3, dikira: 3, hadir: 3, lewat: 1, minit: 12, tiadaMasuk: 0, tiadaKeluar: 1, tidakHadir: 0, relief: 0, slip: 0, slipMinit: 0, peratus: 100 }, '']);
    const b = p.panggil(tB, 'rekodSaya', '2026-12');
    sama([b.hari.map((x) => [x.t, x.masuk, x.relief]), b.ringkas], [[[HARI, '', 'Cuti Rehat Khas'], ['2026-12-02', '', 'Cuti Rehat Khas'], ['2026-12-01', '', '']],
      { hariBekerja: 3, dikira: 1, hadir: 0, lewat: 0, minit: 0, tiadaMasuk: 0, tiadaKeluar: 0, tidakHadir: 1, relief: 1, slip: 0, slipMinit: 0, peratus: 0 }]);
    sama(p.panggil(tB, 'rekodSaya', '2026-11').hari.map((x) => [x.t, x.masuk, x.keluar]).slice(0, 2), [['2026-11-30', '07:25:00', '14:35:00'], ['2026-11-27', '', '']]);
    tolak(() => p.panggil(tA, 'rekodSaya', '2026-13'), /Bulan tidak sah/);
    sama(p.panggil(tA, 'rekodSaya', '2027-01').hari, []);
  });
  uji('e-Relief dipanggil dengan token pemanggil; hanya nama, tarikh dan sebab diambil (tiada emel atau nota dalam jawapan)', () => {
    const luar = p.panggilanLuar.filter((x) => x.modul === 'erelief');
    assert.ok(luar.length >= 1 && luar.every((x) => x.fn === 'senarai' && x.token === tA || x.token === tB), JSON.stringify(luar.map((x) => [x.fn, x.args])));
    sama(luar[0].args, ['2026-12-01', '2026-12-31']);
    const semua = JSON.stringify([p.panggil(tS, 'laporanHarian', HARI), p.panggil(tS, 'laporanBulanan', '2026-12'), p.panggil(tB, 'rekodSaya', '2026-12')]);
    assert.ok(semua.indexOf('rahsia@') < 0 && semua.indexOf('nota sulit') < 0 && semua.indexOf('@') < 0, 'data e-Relief yang tidak diperlukan terdedah');
  });
  uji('laporan harian: status setiap ahli (hadir, lewat, e-Relief, belum), ringkasan guru dan staf berasingan', () => {
    const L = p.panggil(tS, 'laporanHarian', HARI);
    sama([L.tarikh, L.hariIni, L.jam, L.jenisHari, L.ringkas, L.ralatRelief, L.ralatTakwim],
      [HARI, HARI, '08:05', { guru: { bekerja: true, sebab: '' }, staf: { bekerja: true, sebab: '' } },
        { guru: { bil: 4, masuk: 2, lewat: 1, tiadaMasuk: 0, belum: 1, relief: 1, slip: 0, luar: 0 }, staf: { bil: 1, masuk: 1, lewat: 0, tiadaMasuk: 0, belum: 0, relief: 0, slip: 0, luar: 0 } }, '', '']);
    sama(L.orang.map((o) => [o.nama.split(' ')[0], o.kump, o.status, o.masuk, o.lewat, o.jarak, o.relief]),
      [['AMINAH', 'guru', 'hadir', '07:18:00', 0, 62, ''], ['BADRUL', 'guru', 'relief', '', 0, null, 'Cuti Rehat Khas'], ['CHE', 'guru', 'lewat', '07:52:00', 22, 110, ''],
        ['IBRAHIM', 'guru', 'belum', '', 0, null, ''], ['JAMILAH', 'staf', 'hadir', '07:55:00', 0, 30, '']]);
    tolak(() => p.panggil(tS, 'laporanHarian', '2026-12-04'), /tidak boleh selepas hari ini/);
    tolak(() => p.panggil(tS, 'laporanHarian', 'semalam'), /Tarikh tidak sah/);
    const cuti = p.panggil(tS, 'laporanHarian', '2026-11-28');
    sama([cuti.jenisHari.guru, cuti.ringkas.guru.belum], [{ bekerja: false, sebab: 'Bukan hari bekerja (Sabtu)' }, 4]);
  });
  uji('laporan bulanan: hari bekerja setakat hari ini, hadir, lewat, tiada keluar, tidak hadir dan e-Relief setiap ahli; peratus tidak mengira hari e-Relief', () => {
    const L = p.panggil(tAdmin, 'laporanBulanan', '2026-12');
    sama([L.bulan, L.hariBekerja, L.orang.map((o) => [o.nama.split(' ')[0], o.hariBekerja, o.hadir, o.lewat, o.minit, o.tiadaKeluar, o.tidakHadir, o.relief, o.peratus])],
      ['2026-12', { guru: 3, staf: 3 }, [['AMINAH', 3, 3, 1, 12, 1, 0, 0, 100], ['BADRUL', 3, 0, 0, 0, 0, 1, 1, 0], ['CHE', 3, 1, 1, 22, 0, 2, 0, 33], ['IBRAHIM', 3, 0, 0, 0, 0, 2, 0, 0], ['JAMILAH', 3, 1, 0, 0, 0, 2, 0, 33]]]);
    // guru: hadir 3 + 0 + 1 + 0 = 4 daripada hari yang dikira 3 + 1 + 3 + 2 = 9 → 44%
    sama(L.ringkas, { guru: { bil: 4, pernahLewat: 2, peratus: 44, tiadaMasuk: 0, tiadaKeluar: 1, tidakHadir: 5, lewat: 2, slip: 0, slipMinit: 0 }, staf: { bil: 1, pernahLewat: 0, peratus: 33, tiadaMasuk: 0, tiadaKeluar: 0, tidakHadir: 2, lewat: 0, slip: 0, slipMinit: 0 } });
    tolak(() => p.panggil(tAdmin, 'laporanBulanan', '2027-01'), /belum tiba/);
    tolak(() => p.panggil(tAdmin, 'laporanBulanan', '2026-1'), /Bulan tidak sah/);
  });
  uji('e-Relief dibaca SEKALI bagi setiap bulan: laporan harian (mana-mana tarikh), laporan bulanan dan rekod saya berkongsi cache yang sama', () => {
    p.cache.clear(); p.panggilanLuar.length = 0;
    const status = (L, awal) => L.orang.filter((o) => o.nama.indexOf(awal) === 0).map((o) => [o.status, o.relief])[0];
    sama([status(p.panggil(tS, 'laporanHarian', HARI), 'BADRUL'), status(p.panggil(tS, 'laporanHarian', '2026-12-02'), 'BADRUL'), status(p.panggil(tS, 'laporanHarian', '2026-12-01'), 'BADRUL')],
      [['relief', 'Cuti Rehat Khas'], ['relief', 'Cuti Rehat Khas'], ['belum', '']]);
    p.panggil(tB, 'rekodSaya', '2026-12'); p.panggil(tAdmin, 'laporanBulanan', '2026-12'); p.panggil(tS, 'pdfHarian', HARI, 'guru');
    sama(p.panggilanLuar.filter((x) => x.modul === 'erelief').map((x) => x.args), [['2026-12-01', '2026-12-31']]);
    p.panggil(tS, 'laporanHarian', '2026-11-30');          // bulan lain = satu panggilan lagi
    sama(p.panggilanLuar.filter((x) => x.modul === 'erelief').map((x) => x.args), [['2026-12-01', '2026-12-31'], ['2026-11-01', '2026-11-30']]);
  });
  uji('e-Relief tidak menjawab: laporan tetap dijana, ahli tanpa rekod bertanda belum, dan ralatnya dimaklumkan', () => {
    p.cache.clear(); p.reliefGagal = true;
    const L = p.panggil(tS, 'laporanHarian', HARI);
    sama([L.orang.filter((o) => o.nama.indexOf('BADRUL') === 0)[0].status, L.ringkas.guru.belum, /e-Relief tidak dapat dibuka/.test(L.ralatRelief)], ['belum', 2, true]);
    sama(p.panggil(tB, 'rekodSaya', '2026-12').ringkas.tidakHadir, 2);
    p.reliefGagal = false; p.cache.clear();
  });
  uji('PDF rekod saya, harian dan bulanan: nama fail, kandungan dan tiada emel', () => {
    const s = p.panggil(tA, 'pdfSaya', '2026-12'), hs = html(s);
    sama(s.nama, 'Punchku AMINAH BINTI ALI 2026-12.pdf');
    ['REKOD KEHADIRAN DISEMBER 2026', 'AMINAH BINTI ALI', '7:30 pagi – 2:30 petang', '3 daripada 3 hari bekerja', '1 kali (12 minit)', '7:42 pagi', '2:36 petang', 'Tiada rekod keluar', 'SM SAINS KUALA SELANGOR']
      .forEach((x) => assert.ok(hs.indexOf(x) >= 0, 'PDF saya tiada: ' + x));
    const h = p.panggil(tS, 'pdfHarian', HARI, 'guru'), hh = html(h);
    sama(h.nama, 'Punchku Harian Guru ' + HARI + '.pdf');
    ['LAPORAN KEHADIRAN HARIAN GURU', 'Khamis, 3 Disember 2026', '<b>2 daripada 4</b> (1 lewat)', 'Tiada rekod, tiada makluman (1)', 'IBRAHIM BIN KADRI', 'Belum masuk setakat 8:05 pagi',
      'dimaklumkan dalam e-Relief (1)', 'Cuti Rehat Khas', 'Lewat (1)', 'CHE SITI BINTI YUSOF', '<td class="m">22</td>', 'Hadir tepat masa (1)'].forEach((x) => assert.ok(hh.indexOf(x) >= 0, 'PDF harian tiada: ' + x));
    assert.ok(hh.indexOf('JAMILAH') < 0 && html(p.panggil(tS, 'pdfHarian', HARI, 'staf')).indexOf('JAMILAH BINTI KASSIM') >= 0, 'guru dan staf berasingan');
    const b = p.panggil(tAdmin, 'pdfBulanan', '2026-12', 'guru'), hb = html(b);
    sama(b.nama, 'Punchku Bulanan Guru 2026-12.pdf');
    ['LAPORAN KEHADIRAN BULANAN GURU · DISEMBER 2026', '<b>3 hari</b>', '<b>44%</b>', '2 daripada 4 orang', 'AMINAH BINTI ALI</td><td class="c">3 / 3'].forEach((x) => assert.ok(hb.indexOf(x) >= 0, 'PDF bulanan tiada: ' + x));
    assert.ok([hs, hh, hb].every((x) => x.indexOf('@') < 0), 'emel dalam PDF');
    sama(html(p.panggil(tS, 'pdfSaya', '2026-12', 'BADRUL BIN HASSAN')).indexOf('e-Relief: Cuti Rehat Khas') >= 0, true);
    tolak(() => p.panggil(tA, 'pdfSaya', '2026-12', 'BADRUL BIN HASSAN'), /AKSES_DITOLAK/);
  });
}

console.log('\n== Time slip (keluar sebentar dan masuk semula) ==');
{
  const p = sedia('07:20:00');
  const slipKeluar = (tok, jam, sebab, m) => { pukul(p, jam); return p.panggil(tok, 'rekod', Object.assign({ jenis: 'slipKeluar', sebab }, di(m === undefined ? 40 : m))); };
  const slipMasuk = (tok, jam, m) => { pukul(p, jam); return p.panggil(tok, 'rekod', Object.assign({ jenis: 'slipMasuk' }, di(m === undefined ? 35 : m))); };
  const barisNama = (awal) => baris(p).filter((b) => b[2].indexOf(awal) === 0)[0];
  p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(30)));
  uji('keluar sebentar: perlu rekod masuk, sebab dan berada di dalam kawasan; direkod dengan jam pelayan tanpa mengubah lewat atau awal', () => {
    tolak(() => slipKeluar(tB, '10:00:00', 'Mesyuarat PPD'), /Rekod masuk dahulu/);
    tolak(() => slipKeluar(tA, '10:00:00', '  '), /Nyatakan sebab/);
    tolak(() => slipKeluar(tA, '10:00:00', 'Mesyuarat PPD', 900), /LUAR_KAWASAN/);
    tolak(() => slipMasuk(tA, '10:00:00'), /Tiada time slip yang sedang terbuka/);
    const r = slipKeluar(tA, '10:30:10', '  Mesyuarat   PPD ');
    sama([r.jenis, r.jam, r.rekod.slip, r.rekod.keluar, r.rekod.lewat, r.rekod.awal], ['slipKeluar', '10:30:10', [{ k: '10:30:10', m: '', s: 'Mesyuarat PPD', min: 0 }], '', 0, 0]);
    sama([barisNama('AMINAH')[18], barisNama('AMINAH')[19]], ['[{"k":"10:30:10","jk":40,"m":"","jm":null,"s":"Mesyuarat PPD"}]', '0']);
    tolak(() => slipKeluar(tA, '10:40:00', 'Sekali lagi'), /sedang keluar sebentar sejak 10:30 pagi/);
    tolak(() => p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(30))), /sudah merekod masuk/);
    sama(p.panggil(tA, 'muatAwal').rekod.slip, [{ k: '10:30:10', m: '', s: 'Mesyuarat PPD', min: 0 }]);
  });
  uji('masuk semula menutup time slip dan mengira tempohnya; beberapa time slip sehari; selepas rekod keluar (balik) tiada time slip lagi', () => {
    tolak(() => slipMasuk(tA, '11:45:30', 900), /LUAR_KAWASAN/);
    const r = slipMasuk(tA, '11:45:30');
    sama([r.jenis, r.rekod.slip], ['slipMasuk', [{ k: '10:30:10', m: '11:45:30', s: 'Mesyuarat PPD', min: 75 }]]);
    sama([JSON.parse(barisNama('AMINAH')[18]), barisNama('AMINAH')[19]], [[{ k: '10:30:10', jk: 40, m: '11:45:30', jm: 35, s: 'Mesyuarat PPD' }], '75']);
    slipKeluar(tA, '12:00:00', '=HYPERLINK("http://x") <b>bank</b>');
    slipMasuk(tA, '12:20:59');
    sama([barisNama('AMINAH')[18][0], barisNama('AMINAH')[19], JSON.stringify(baris(p)).indexOf('3.33')], ['[', '95', -1]);          // sel bermula dengan [ (bukan formula); tiada koordinat
    pukul(p, '14:35:00');
    const k = p.panggil(tA, 'rekod', Object.assign({ jenis: 'keluar' }, di(30))).rekod;
    sama([k.keluar, k.awal, k.lewat, k.slip.map((x) => x.min)], ['14:35:00', 0, 0, [75, 20]]);
    tolak(() => slipKeluar(tA, '14:40:00', 'Lagi'), /Rekod keluar hari ini sudah ada/);
  });
  uji('time slip yang tidak ditutup: orang itu dipaparkan sedang di luar; rekod keluar (balik) tetap diterima dan time slip kekal tanpa masa masuk semula', () => {
    pukul(p, '07:25:00');
    p.panggil(tB, 'rekod', Object.assign({ jenis: 'masuk' }, di(30)));
    slipKeluar(tB, '09:00:00', 'Mengiringi murid ke klinik');
    pukul(p, '09:30:00');
    let L = p.panggil(tS, 'laporanHarian', HARI);
    const org = (awal) => L.orang.filter((o) => o.nama.indexOf(awal) === 0)[0];
    sama([org('BADRUL').luar, org('BADRUL').slip, org('BADRUL').status, org('AMINAH').luar, org('AMINAH').slip.length, L.ringkas.guru.slip, L.ringkas.guru.luar, L.ringkas.staf.slip],
      [true, [{ k: '09:00:00', m: '', s: 'Mengiringi murid ke klinik', min: 0 }], 'hadir', false, 2, 2, 1, 0]);
    pukul(p, '14:40:00');
    const k = p.panggil(tB, 'rekod', Object.assign({ jenis: 'keluar' }, di(30))).rekod;
    sama([k.keluar, k.slip], ['14:40:00', [{ k: '09:00:00', m: '', s: 'Mengiringi murid ke klinik', min: 0 }]]);
    tolak(() => slipMasuk(tB, '14:45:00'), /Rekod keluar hari ini sudah ada/);
    L = p.panggil(tS, 'laporanHarian', HARI);
    sama([org('BADRUL').luar, L.ringkas.guru.luar, L.ringkas.guru.slip], [false, 0, 2]);
  });
  uji('rekod saya, laporan bulanan dan PDF memaparkan time slip; kiraan hadir dan peratus tidak berubah', () => {
    const d = p.panggil(tA, 'rekodSaya', '2026-12');
    sama([d.hari[0].t, d.hari[0].slip, d.ringkas.slip, d.ringkas.slipMinit, d.ringkas.hadir, d.ringkas.lewat, d.hari[1].slip],
      [HARI, [{ k: '10:30:10', m: '11:45:30', s: 'Mesyuarat PPD', min: 75 }, { k: '12:00:00', m: '12:20:59', s: '=HYPERLINK("http://x") <b>bank</b>', min: 20 }], 2, 95, 1, 0, []]);
    const B = p.panggil(tAdmin, 'laporanBulanan', '2026-12');
    sama([B.orang.map((o) => [o.nama.split(' ')[0], o.slip, o.slipMinit]), B.ringkas.guru.slip, B.ringkas.guru.slipMinit, B.ringkas.staf.slip],
      [[['AMINAH', 2, 95], ['BADRUL', 1, 0], ['CHE', 0, 0], ['IBRAHIM', 0, 0], ['JAMILAH', 0, 0]], 3, 95, 0]);
    const saya = html(p.panggil(tA, 'pdfSaya', '2026-12')), harian = html(p.panggil(tS, 'pdfHarian', HARI, 'guru')), bulanan = html(p.panggil(tAdmin, 'pdfBulanan', '2026-12', 'guru'));
    assert.ok(/Time slip<\/td><td><b>2 kali \(95 minit di luar\)/.test(saya) && saya.indexOf('Time slip 10:30 pagi – 11:45 pagi (75 min): Mesyuarat PPD') > 0, 'PDF saya');
    assert.ok(saya.indexOf('<b>bank') < 0 && saya.indexOf('&lt;b&gt;bank') > 0, 'sebab dilepaskan dalam PDF');
    assert.ok(harian.indexOf('Time slip 9:00 pagi – tiada rekod masuk semula: Mengiringi murid ke klinik') > 0 && /Time slip<\/td><td><b>2 orang/.test(harian), 'PDF harian');
    assert.ok(/Time slip<\/th>/.test(bulanan) && bulanan.indexOf('2 (95 min)') > 0 && bulanan.indexOf('1 (0 min)') > 0, 'PDF bulanan');
  });
  uji('had enam time slip sehari; rekod manual admin mengekalkan time slip; tab lama tanpa lajur Time Slip dibaca dan dinaik taraf apabila ditulis', () => {
    pukul(p, '07:50:00');
    p.panggil(tJ, 'rekod', Object.assign({ jenis: 'masuk' }, di(30)));
    for (let i = 0; i < 6; i++) { slipKeluar(tJ, '08:' + (10 + i * 5) + ':00', 'Urusan ' + (i + 1)); slipMasuk(tJ, '08:' + (12 + i * 5) + ':00'); }
    tolak(() => slipKeluar(tJ, '09:00:00', 'Ketujuh'), /Had 6 time slip sehari/);
    sama([p.panggil(tJ, 'muatAwal').rekod.slip.length, barisNama('JAMILAH')[19]], [6, '12']);
    pukul(p, '15:00:00');
    p.panggil(tAdmin, 'rekodManual', { nama: 'JAMILAH BINTI KASSIM', tarikh: HARI, keluar: '14:50', sebab: 'Terlupa rekod keluar' });
    sama([JSON.parse(barisNama('JAMILAH')[18]).length, barisNama('JAMILAH')[8]], [6, '14:50:00']);
    // tab yang dicipta sebelum v1.3.0: 18 lajur sahaja
    const q = sedia('07:20:00');
    q.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(30)));
    const sh = buku(q).sheets['Rekod 2026-12'];
    sh.d = sh.d.map((b) => b.slice(0, 18));
    sama([q.panggil(tA, 'muatAwal').rekod.slip, q.panggil(tA, 'rekodSaya', '2026-12').ringkas.slip], [[], 0]);
    q.jam = HARI + ' 10:00:00';
    q.panggil(tA, 'rekod', Object.assign({ jenis: 'slipKeluar', sebab: 'Taklimat' }, di(30)));
    sama([sh.d[0].slice(17), sh.d[1].slice(17, 20).map((x, i) => (i === 0 ? typeof x : x))], [['Dikemas Kini', 'Time Slip', 'Time Slip (minit)'], ['string', '[{"k":"10:00:00","jk":30,"m":"","jm":null,"s":"Taklimat"}]', '0']]);
  });
}

console.log('\n== Tiada rekod masuk (rekod keluar sahaja) ==');
{
  const p = sedia('07:20:00');
  const keluar = (tok, tarikh, jam) => { p.jam = tarikh + ' ' + jam; return p.panggil(tok, 'rekod', Object.assign({ jenis: 'keluar' }, di(30))); };
  // Badrul terlupa merekod masuk pada 2 dan 3 Dis (rekod keluar sahaja); Aminah merekod kedua-duanya pada 3 Dis
  keluar(tB, '2026-12-02', '14:35:00');
  p.jam = HARI + ' 07:20:00';
  p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(30)));
  keluar(tA, HARI, '14:32:00'); keluar(tB, HARI, '14:40:00');
  p.jam = HARI + ' 15:00:00';
  const org = (L, awal) => L.orang.filter((o) => o.nama.indexOf(awal) === 0)[0];
  uji('laporan harian: rekod keluar tanpa rekod masuk berstatus tiadaMasuk (bukan hadir tepat masa) dan dikira berasingan; orang itu tetap dikira hadir', () => {
    const L = p.panggil(tS, 'laporanHarian', HARI);
    sama([org(L, 'BADRUL').status, org(L, 'BADRUL').masuk, org(L, 'BADRUL').keluar, org(L, 'BADRUL').lewat, org(L, 'AMINAH').status, L.ringkas.guru],
      ['tiadaMasuk', '', '14:40:00', 0, 'hadir', { bil: 4, masuk: 2, lewat: 0, tiadaMasuk: 1, belum: 2, relief: 0, slip: 0, luar: 0 }]);
  });
  uji('laporan bulanan dan rekod saya mengira hari tiada rekod masuk; hadir dan peratus tidak berubah', () => {
    const B = p.panggil(tAdmin, 'laporanBulanan', '2026-12');
    sama([B.orang.map((o) => [o.nama.split(' ')[0], o.hadir, o.lewat, o.tiadaMasuk, o.tiadaKeluar]), B.ringkas.guru.tiadaMasuk, B.ringkas.staf.tiadaMasuk],
      [[['AMINAH', 1, 0, 0, 0], ['BADRUL', 2, 0, 2, 0], ['CHE', 0, 0, 0, 0], ['IBRAHIM', 0, 0, 0, 0], ['JAMILAH', 0, 0, 0, 0]], 2, 0]);
    const d = p.panggil(tB, 'rekodSaya', '2026-12');
    sama([d.ringkas.tiadaMasuk, d.ringkas.hadir, d.ringkas.lewat, d.ringkas.tiadaKeluar, d.hari.map((x) => [x.t, x.masuk, x.keluar])],
      [2, 2, 0, 0, [[HARI, '', '14:40:00'], ['2026-12-02', '', '14:35:00'], ['2026-12-01', '', '']]]);
  });
  uji('PDF harian, bulanan dan rekod saya memaparkan tiada rekod masuk', () => {
    const harian = html(p.panggil(tS, 'pdfHarian', HARI, 'guru')), bulanan = html(p.panggil(tAdmin, 'pdfBulanan', '2026-12', 'guru')), saya = html(p.panggil(tB, 'pdfSaya', '2026-12'));
    assert.ok(/<h3>Tiada rekod masuk \(rekod keluar sahaja\) \(1\)<\/h3>/.test(harian) && /0 lewat, 1 tiada rekod masuk/.test(harian) && /<h3>Hadir tepat masa \(1\)<\/h3>/.test(harian), 'PDF harian');
    assert.ok(/Tiada masuk<\/th>/.test(bulanan) && /Tiada rekod masuk<\/td><td><b>2 kali/.test(bulanan) && /BADRUL BIN HASSAN<\/td><td class="c">2 \/ 3<\/td><td class="c">0<\/td><td class="c">0<\/td><td class="m">2<\/td>/.test(bulanan), 'PDF bulanan');
    assert.ok(/Tiada rekod masuk<\/td><td><b>2 hari/.test(saya) && (saya.match(/<td>Tiada rekod masuk<\/td><\/tr>/g) || []).length === 2, 'PDF saya');
  });
  uji('admin menambah masa masuk melalui rekod manual: status menjadi lewat atau hadir dan kiraan tiada rekod masuk berkurang', () => {
    p.panggil(tAdmin, 'rekodManual', { nama: 'BADRUL BIN HASSAN', tarikh: HARI, masuk: '07:45', sebab: 'Terlupa rekod masuk, disahkan PK' });
    const L = p.panggil(tS, 'laporanHarian', HARI);
    sama([org(L, 'BADRUL').status, org(L, 'BADRUL').lewat, org(L, 'BADRUL').keluar, L.ringkas.guru.tiadaMasuk, L.ringkas.guru.lewat, p.panggil(tB, 'rekodSaya', '2026-12').ringkas.tiadaMasuk],
      ['lewat', 15, '14:40:00', 0, 1, 1]);
  });
}

console.log('\n== Amaran admin: tiada rekod masuk yang kerap ==');
{
  const p = sedia('07:20:00');
  const keluar = (tok, tarikh, jam) => { p.jam = tarikh + ' ' + jam; return p.panggil(tok, 'rekod', Object.assign({ jenis: 'keluar' }, di(30))); };
  // Badrul: rekod keluar sahaja pada 1, 2 dan 3 Dis (tiga hari bekerja). Jamilah (staf): 2 dan 3 Dis. Aminah: sekali (3 Dis).
  ['2026-12-01', '2026-12-02', HARI].forEach((t) => keluar(tB, t, '14:35:00'));
  ['2026-12-02', HARI].forEach((t) => keluar(tJ, t, '17:05:00'));
  keluar(tA, HARI, '14:40:00');
  p.jam = HARI + ' 17:10:00';
  const BADRUL3 = { nama: 'BADRUL BIN HASSAN', kump: 'guru', bil: 3 }, JAMILAH2 = { nama: 'JAMILAH BINTI KASSIM', kump: 'staf', bil: 2 };
  uji('lalai 3 kali sebulan: admin menerima amaran semasa membuka app, dan laporan bulanan membawa amaran yang sama; guru dan pentadbir biasa tidak menerimanya dalam muatAwal', () => {
    const a = p.panggil(tAdmin, 'muatAwal');
    sama([a.admin.amaran, p.panggil(tAdmin, 'laporanBulanan', '2026-12').amaran, p.panggil(tS, 'laporanBulanan', '2026-12').amaran.orang.length],
      [{ had: 3, bulan: '2026-12', orang: [BADRUL3] }, { had: 3, bulan: '2026-12', orang: [BADRUL3] }, 1]);
    sama(['admin' in p.panggil(tA, 'muatAwal'), 'admin' in p.panggil(tS, 'muatAwal'), JSON.stringify(p.panggil(tS, 'muatAwal')).indexOf('amaran')], [false, false, -1]);
    assert.ok(JSON.stringify(a.admin.amaran).indexOf('@') < 0);
  });
  uji('admin menetapkan had amaran: 2 kali menambah staf itu (paling banyak dahulu), 4 kali tiada sesiapa, 0 mematikan amaran; nilai lain ditolak', () => {
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { amaran: { tiadaMasuk: 1 } }), /Had amaran tiada rekod masuk tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { amaran: {} }), /Had amaran tiada rekod masuk tidak sah/);
    tolak(() => p.panggil(tS, 'simpanTetapan', { amaran: { tiadaMasuk: 2 } }), /Hanya admin MyKUSESS/);
    const dua = p.panggil(tAdmin, 'simpanTetapan', { amaran: { tiadaMasuk: 2 } });
    sama([dua.tetapan.amaranTiadaMasuk, dua.amaran, dua.tetapan.waktu.guru.m, JSON.parse(p.props.get('PK_TETAPAN')).amaranTiadaMasuk],
      [2, { had: 2, bulan: '2026-12', orang: [BADRUL3, JAMILAH2] }, '07:30', 2]);
    sama(p.panggil(tAdmin, 'laporanBulanan', '2026-12').amaran.orang, [BADRUL3, JAMILAH2]);
    const pdfGuru = html(p.panggil(tAdmin, 'pdfBulanan', '2026-12', 'guru')), pdfStaf = html(p.panggil(tAdmin, 'pdfBulanan', '2026-12', 'staf'));
    assert.ok(/Amaran: tiada rekod masuk 2 kali atau lebih<\/b>: BADRUL BIN HASSAN \(3\)\./.test(pdfGuru) && /<\/b>: JAMILAH BINTI KASSIM \(2\)\./.test(pdfStaf), 'PDF bulanan');
    sama(p.panggil(tAdmin, 'simpanTetapan', { amaran: { tiadaMasuk: 4 } }).amaran, { had: 4, bulan: '2026-12', orang: [] });
    sama([p.panggil(tAdmin, 'simpanTetapan', { amaran: { tiadaMasuk: 0 } }).amaran, p.panggil(tAdmin, 'laporanBulanan', '2026-12').amaran, /Amaran:/.test(html(p.panggil(tAdmin, 'pdfBulanan', '2026-12', 'guru')))],
      [{ had: 0, bulan: '2026-12', orang: [] }, { had: 0, bulan: '2026-12', orang: [] }, false]);
    // menyimpan bahagian lain tidak mengubah had amaran
    sama(p.panggil(tAdmin, 'simpanTetapan', { hariKerja: [1, 2, 3, 4, 5] }).tetapan.amaranTiadaMasuk, 0);
    p.panggil(tAdmin, 'simpanTetapan', { amaran: { tiadaMasuk: 3 } });
  });
  uji('hanya hari bekerja dikira; apabila admin menambah masa masuk melalui rekod manual, amaran yang dipulangkan sudah dikemas kini', () => {
    // 28 Nov ialah Sabtu (bukan hari bekerja); 5 Dis bermula cuti persekolahan bagi guru, tetapi staf bekerja pada 7 Dis
    keluar(tJ, '2026-12-07', '17:02:00'); keluar(tB, '2026-12-07', '14:31:00');
    p.jam = '2026-12-07 17:10:00';
    sama([p.panggil(tAdmin, 'muatAwal').admin.amaran.orang, p.panggil(tAdmin, 'laporanBulanan', '2026-12').amaran.orang],
      [[BADRUL3, Object.assign({}, JAMILAH2, { bil: 3 })], [BADRUL3, Object.assign({}, JAMILAH2, { bil: 3 })]]);
    const r = p.panggil(tAdmin, 'rekodManual', { nama: 'BADRUL BIN HASSAN', tarikh: HARI, masuk: '07:25', sebab: 'Terlupa rekod masuk' });
    sama([r.amaran.orang, p.panggil(tAdmin, 'muatAwal').admin.amaran.orang], [[Object.assign({}, JAMILAH2, { bil: 3 })], [Object.assign({}, JAMILAH2, { bil: 3 })]]);
  });
}

console.log('\n== Rekod manual (admin) ==');
{
  const p = sedia('10:00:00');
  uji('input disahkan: nama dalam senarai, tarikh, masa, sebab wajib, masa yang belum tiba', () => {
    const m = (o) => p.panggil(tAdmin, 'rekodManual', Object.assign({ nama: 'BADRUL BIN HASSAN', tarikh: HARI, masuk: '07:20', sebab: 'Terlupa merekod' }, o));
    tolak(() => m({ nama: 'ORANG LUAR' }), /Pilih nama daripada senarai/);
    tolak(() => m({ tarikh: '2026-12-04' }), /tidak boleh selepas hari ini/);
    tolak(() => m({ tarikh: '3 Dis' }), /Tarikh tidak sah/);
    tolak(() => m({ masuk: '7.20' }), /Masa tidak sah/);
    tolak(() => m({ masuk: '', keluar: '' }), /Isi masa masuk atau masa keluar/);
    tolak(() => m({ sebab: ' x ' }), /Nyatakan sebab/);
    tolak(() => m({ masuk: '10:30' }), /belum tiba/);
    assert.strictEqual(p.props.has('PK_SS'), false);
  });
  uji('rekod masuk ditambah bagi pihak guru: ditanda manual dengan nama admin dan sebab; lewat dikira; tanpa jarak', () => {
    const r = p.panggil(tAdmin, 'rekodManual', { nama: 'badrul bin hassan', tarikh: HARI, masuk: '07:45', sebab: '  Telefon rosak,   disahkan PK  ' });
    sama(r, { nama: 'BADRUL BIN HASSAN', tarikh: HARI, masuk: '07:45:00', keluar: '', lewat: 15, awal: 0, jarakMasuk: null, jarakKeluar: null, hadMasuk: '07:30', hadBalik: '14:30', manual: true,
      catatan: 'Telefon rosak, disahkan PK', slip: [], amaran: { had: 3, bulan: '2026-12', orang: [] } });
    const b = baris(p)[0];
    sama([b.slice(2, 8), b[15], b[16]], [['BADRUL BIN HASSAN', '', 'guru', '07:45:00', '', ''], 'IBRAHIM BIN KADRI · ' + HARI + ' 10:00:00', 'Telefon rosak, disahkan PK']);
    sama(p.panggil(tB, 'muatAwal').rekod.manual, true);
    tolak(() => p.panggil(tB, 'rekod', Object.assign({ jenis: 'masuk' }, di(5))), /sudah merekod masuk pada 7:45 pagi/);
  });
  uji('rekod sedia ada dibetulkan: masa yang tidak dihantar dikekalkan; keluar sebelum masuk ditolak; teks formula dineutralkan', () => {
    pukul(p, '15:00:00');
    tolak(() => p.panggil(tAdmin, 'rekodManual', { nama: 'BADRUL BIN HASSAN', tarikh: HARI, keluar: '07:00', sebab: 'silap' }), /Masa keluar mesti selepas masa masuk \(7:45 pagi\)/);
    const r = p.panggil(tAdmin, 'rekodManual', { nama: 'BADRUL BIN HASSAN', tarikh: HARI, keluar: '14:10', sebab: '=HYPERLINK("x")' });
    sama([r.masuk, r.keluar, r.lewat, r.awal, baris(p).length, baris(p)[0][16]], ['07:45:00', '14:10:00', 15, 20, 1, '=HYPERLINK("x")']);          // ditulis dengan awalan ' supaya Sheets menyimpannya sebagai teks, bukan formula
    const lama = p.panggil(tAdmin, 'rekodManual', { nama: 'JAMILAH BINTI KASSIM', tarikh: '2026-11-30', masuk: '07:58', keluar: '17:05', sebab: 'Rekod buku kehadiran' });
    sama([lama.lewat, lama.awal, Object.keys(buku(p).sheets).sort(), p.panggil(tS, 'laporanHarian', '2026-11-30').orang.filter((o) => o.manual).map((o) => [o.nama.split(' ')[0], o.catatan])],
      [0, 0, ['Rekod 2026-11', 'Rekod 2026-12'], [['JAMILAH', 'Rekod buku kehadiran']]]);
  });
}

console.log('\n== Statistik, Sheet rekod ==');
{
  const p = sedia();
  uji('setiap bukaan app dikira mengikut peranan (GURU / STAF); hanya admin MyKUSESS boleh membaca statistik', () => {
    p.panggil(tA, 'muatAwal'); p.panggil(tA, 'muatAwal'); p.panggil(tJ, 'muatAwal');
    const s = p.panggil(tAdmin, 'statistik');
    sama([s.modul, s.hari[0].buka.GURU, s.hari[0].buka.STAF, s.hari[0].pengguna], ['punchku', 2, 1, { GURU: 1, STAF: 1 }]);
  });
  uji('Sheet rekod yang didaftarkan tetapi tidak dapat dibuka tidak diganti dengan Sheet baharu', () => {
    p.panggil(tA, 'rekod', Object.assign({ jenis: 'masuk' }, di(5)));
    const id = p.props.get('PK_SS');
    buku(p).tiadaAkses = true;
    tolak(() => p.panggil(tB, 'rekod', Object.assign({ jenis: 'masuk' }, di(5))), /Google Sheet rekod Punchku tidak dapat dibuka/);
    sama([p.props.get('PK_SS'), p.buku.size], [id, 1]);
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
