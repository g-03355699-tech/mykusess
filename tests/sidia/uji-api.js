/* Ujian API SiDIA (apps-script/sidia/Sidia.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/sidia/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiData, tokenUji } = require('./mock-gas');

let lulus = 0;
const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String(e && e.message || e).split('\n')[0]); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
}

const GURU = 'g-11111111@moe-dl.edu.my', GURU2 = 'cikgu.aminah@kusess.edu.my';
const MURID = 'm-2222222@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const GURU_LUAR = 'g-99999999@moe-dl.edu.my';   // guru sekolah lain: tiada dalam UsersGuru
const STAF = 'staf.pejabat@kusess.edu.my';   // @kusess.edu.my tetapi tiada dalam UsersGuru → mod PIN
const ctxStaf = { nama: 'Staf Pejabat', peranan: 'Guru', pin: '1234' };
const ctxGuru = { nama: 'Cikgu Satu', peranan: 'Guru', pin: '1234' };
const ctxWarden = { nama: 'Cikgu Aminah', peranan: 'Warden', pin: '1234' };
const ctxPengawas = { nama: 'Pengawas Haziq', peranan: 'Pengawas', pin: '5678' };
const ctxMT = { nama: 'MT Aiman', peranan: 'Majlis Tertinggi', pin: '4321' };

console.log('\n== Token & akses ==');
{
  const p = muatPelayan(); const murid = isiData(p);
  const id = (i) => murid[i][2];

  uji('Sheet dibuka dengan ID yang ditetapkan', () => {
    p.panggil(tokenUji(GURU), 'getConfig');
    assert.strictEqual(p.stat.dibuka[0], '13MwxgUaWbBmWaxJuB9vRFFoJKllOFoPtYSEHeBfsu9s');
    assert.ok(p.stat.dibuka.every((id) => id === '13MwxgUaWbBmWaxJuB9vRFFoJKllOFoPtYSEHeBfsu9s' || id === p.ID_GURU));
  });
  uji('tiada token ditolak', () => tolak(() => p.panggil('', 'getConfig'), /^SESI_TAMAT/));
  uji('tandatangan palsu ditolak', () => tolak(() => p.panggil(tokenUji(ADMIN, { __sig: 'palsu' }), 'getBootstrap', {}), /^SESI_TAMAT/));
  uji('token projek lain ditolak', () => tolak(() => p.panggil(tokenUji(GURU, { aud: 'projek-lain' }), 'getConfig'), /^AKSES_DITOLAK/));
  uji('pengeluar token lain ditolak', () => tolak(() => p.panggil(tokenUji(GURU, { iss: 'https://securetoken.google.com/lain' }), 'getConfig'), /^AKSES_DITOLAK/));
  uji('token tamat ditolak', () => tolak(() => p.panggil(tokenUji(GURU, { exp: Math.floor(Date.now() / 1000) - 10 }), 'getConfig'), /^SESI_TAMAT/));
  uji('domain lain (gmail) ditolak', () => tolak(() => p.panggil(tokenUji('orang@gmail.com'), 'getConfig'), /^AKSES_DITOLAK.*tidak dibenarkan/));
  uji('domain hampir sama ditolak', () => tolak(() => p.panggil(tokenUji('x@jahat-moe-dl.edu.my'), 'getConfig'), /^AKSES_DITOLAK/));
  uji('emel belum disahkan ditolak', () => tolak(() => p.panggil(tokenUji(GURU2, { email_verified: false }), 'getConfig'), /^AKSES_DITOLAK.*belum disahkan/));
  uji('log masuk bukan Google ditolak', () => tolak(() => p.panggil(tokenUji(GURU2, { firebase: { sign_in_provider: 'password' } }), 'getConfig'), /^AKSES_DITOLAK/));
  uji('akaun dinyahaktifkan ditolak', () => tolak(() => p.panggil(tokenUji(GURU2, { __disabled: true }), 'getConfig'), /^AKSES_DITOLAK.*dinyahaktifkan/));
  uji('fungsi dalaman tidak boleh dipanggil', () => {
    ['savePins_', 'getSettings_', 'auth_', 'ss_', 'sahToken_', 'setSetting_', 'doPost', 'sidiaUji', 'constructor', 'toString', '__proto__', ''].forEach((f) =>
      tolak(() => p.panggil(tokenUji(ADMIN), f, {}), /Fungsi tidak dikenali/));
  });
  uji('badan bukan JSON → ralat kemas', () => {
    const j = JSON.parse(p.doPostMentah('bukan json'));
    assert.strictEqual(j.ok, false);
  });
  uji('token sah dicache (lookup sekali sahaja)', () => {
    const t = tokenUji('g-33333333@moe-dl.edu.my');
    const awal = p.stat.lookup;
    p.panggil(t, 'getConfig'); p.panggil(t, 'getConfig'); p.panggil(t, 'getConfig');
    assert.strictEqual(p.stat.lookup - awal, 1);
  });
  uji('token palsu tidak pernah dicache', () => {
    const t = tokenUji(ADMIN, { __sig: 'palsu' });
    const awal = p.stat.lookup;
    tolak(() => p.panggil(t, 'getConfig'), /^SESI_TAMAT/); tolak(() => p.panggil(t, 'getConfig'), /^SESI_TAMAT/);
    assert.strictEqual(p.stat.lookup - awal, 2);
  });

  console.log('\n== Akaun guru: tanpa PIN ==');
  uji('getConfig: g-…@moe-dl.edu.my dalam UsersGuru → tiada PIN, peranan Guru / Guru Disiplin / Warden', () => {
    const c = p.panggil(tokenUji(GURU), 'getConfig');
    assert.strictEqual(c.needPin, false); assert.strictEqual(c.userListMode, false); assert.strictEqual(c.akaunGuru, true);
    assert.strictEqual(c.email, GURU); assert.strictEqual(c.akaunMurid, false); assert.strictEqual(c.ditolak, '');
    assert.deepStrictEqual(c.peranan, ['Guru', 'Guru Disiplin', 'Warden']);
    assert.strictEqual(c.versi, '2.4.0');
  });
  uji('guru g-… masuk tanpa PIN dengan peranan pilihan; nama daripada borang atau akaun Google', () => {
    const d = p.panggil(tokenUji(GURU), 'getBootstrap', { nama: 'Cikgu Satu', peranan: 'warden' });
    assert.strictEqual(d.user.peranan, 'Warden'); assert.strictEqual(d.user.group, 'guru'); assert.strictEqual(d.user.isAdmin, false);
    assert.strictEqual(d.user.email, GURU); assert.strictEqual(d.students.length, 800);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }).user.nama, 'CIKGU SATU BIN ALI');
  });
  uji('emel dalam tab UsersGuru (@kusess.edu.my, huruf besar/kecil): tanpa PIN, nama daripada sheet', () => {
    const c = p.panggil(tokenUji(GURU2), 'getConfig');
    assert.strictEqual(c.needPin, false); assert.strictEqual(c.akaunGuru, true); assert.strictEqual(c.nama, 'AMINAH BINTI ALI');
    assert.strictEqual(p.panggil(tokenUji(GURU2), 'getBootstrap', { peranan: 'Guru Disiplin' }).user.nama, 'AMINAH BINTI ALI');
  });
  uji('Guru Disiplin pilihan sendiri BUKAN admin (menu Admin masih perlu PIN Admin)', () => {
    const ctx = { nama: 'Cikgu Disiplin', peranan: 'Guru Disiplin' };
    const d = p.panggil(tokenUji(GURU), 'getBootstrap', ctx);
    assert.strictEqual(d.user.isAdmin, false); assert.strictEqual(d.user.canReport, false);
    tolak(() => p.panggil(tokenUji(GURU), 'getAdminInfo', ctx), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(GURU), 'tukarPin', ctx, { guru: '1111', murid: '2222', mt: '3333', admin: '4444' }), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(GURU), 'getReport', ctx, '2000-01-01', '2100-01-01'), /^ADMIN_DIPERLUKAN/);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getAdminInfo', Object.assign({ adminPin: '9999' }, ctx)).guru.senarai, 4);
  });
  uji('akaun guru tidak boleh memilih peranan lain (Admin, Pengawas, Majlis Tertinggi, rekaan)', () => {
    ['Admin', 'Pengawas', 'Majlis Tertinggi', 'Pengetua', ''].forEach((r) =>
      tolak(() => p.panggil(tokenUji(GURU), 'getBootstrap', { nama: 'Cikgu Satu', peranan: r, pin: '9999' }), /^KOD_SALAH: Sila pilih peranan/));
  });
  uji('g-…@moe-dl.edu.my di LUAR UsersGuru: getConfig memulangkan amaran bukan warga, tiada borang', () => {
    const c = p.panggil(tokenUji(GURU_LUAR), 'getConfig');
    assert.strictEqual(c.bukanWarga, true); assert.strictEqual(c.akaunGuru, false);
    assert.ok(/^AMARAN: Akaun g-99999999@moe-dl\.edu\.my bukan warga SM Sains Ujian/.test(c.ditolak));
    assert.ok(/Akses ditolak/.test(c.ditolak));
  });
  uji('guru luar ditolak sepenuhnya: tiada peranan, PIN Guru, PIN Admin atau adminPin yang membuka akses', () => {
    const t = tokenUji(GURU_LUAR), pola = /^AKSES_DITOLAK: AMARAN: .*bukan warga/;
    tolak(() => p.panggil(t, 'getBootstrap', { nama: 'Guru Luar', peranan: 'Guru' }), pola);
    tolak(() => p.panggil(t, 'getBootstrap', { nama: 'Guru Luar', peranan: 'Guru', pin: '1234' }), pola);
    tolak(() => p.panggil(t, 'getBootstrap', { nama: 'Guru Luar', peranan: 'Admin', pin: '9999' }), pola);
    tolak(() => p.panggil(t, 'getBootstrap', { nama: 'Guru Luar', peranan: 'Pengawas', pin: '5678' }), pola);
    tolak(() => p.panggil(t, 'getAdminInfo', { nama: 'Guru Luar', peranan: 'Guru', pin: '1234', adminPin: '9999' }), pola);
    tolak(() => p.panggil(t, 'getRecent', ctxGuru, {}), pola);
    tolak(() => p.panggil(t, 'getStudentReport', ctxGuru, murid[1][2]), pola);
    tolak(() => p.panggil(t, 'saveRecords', ctxGuru, { kod: 'R01', tarikh: p.sandbox.todayStr_(), ids: [murid[1][2]] }), pola);
    tolak(() => p.panggil(t, 'getAmalan', ctxGuru), pola);
    assert.strictEqual(p.sheets.REKOD.d.length, 1);
  });
  uji('@kusess.edu.my yang TIADA dalam UsersGuru: masih perlu PIN', () => {
    const c = p.panggil(tokenUji(STAF), 'getConfig');
    assert.strictEqual(c.needPin, true); assert.strictEqual(c.akaunGuru, false);
    assert.ok(c.peranan.includes('Guru') && c.peranan.includes('Admin'));
    tolak(() => p.panggil(tokenUji(STAF), 'getBootstrap', { nama: 'Staf Pejabat', peranan: 'Guru' }), /^KOD_SALAH: PIN tidak sah/);
    assert.strictEqual(p.panggil(tokenUji(STAF), 'getBootstrap', ctxStaf).user.group, 'guru');
  });
  uji('akaun murid m-… kekal perlu PIN walaupun tersenarai dalam UsersGuru', () => {
    const t = tokenUji('m-7777777@moe-dl.edu.my');
    const c = p.panggil(t, 'getConfig');
    assert.strictEqual(c.needPin, true); assert.strictEqual(c.akaunGuru, false); assert.deepStrictEqual(c.peranan, ['Pengawas', 'Majlis Tertinggi']);
    tolak(() => p.panggil(t, 'getBootstrap', { nama: 'Murid', peranan: 'Guru' }), /^AKSES_DITOLAK.*Akaun murid/);
    tolak(() => p.panggil(t, 'getBootstrap', { nama: 'Murid', peranan: 'Pengawas' }), /^KOD_SALAH: PIN tidak sah/);
  });
  uji('tab UsersGuru dibaca sekali dan dicache', () => {
    const awal = p.stat.dibuka.filter((id) => id === p.ID_GURU).length;
    p.panggil(tokenUji(GURU2), 'getConfig'); p.panggil(tokenUji(STAF), 'getConfig'); p.panggil(tokenUji(GURU2), 'getBootstrap', { peranan: 'Guru' });
    assert.strictEqual(p.stat.dibuka.filter((id) => id === p.ID_GURU).length, awal);
    assert.strictEqual(awal, 1);
  });

  console.log('\n== Mod PIN (murid & akaun lain) ==');
  uji('getConfig: akaun murid hanya nampak peranan Pengawas/MT', () => {
    const c = p.panggil(tokenUji(MURID), 'getConfig');
    assert.deepStrictEqual(c.peranan, ['Pengawas', 'Majlis Tertinggi']); assert.strictEqual(c.akaunMurid, true);
  });
  uji('guru + PIN betul: masuk, emel daripada token (bukan ctx)', () => {
    const d = p.panggil(tokenUji(GURU), 'getBootstrap', Object.assign({ email: ADMIN, em: ADMIN }, ctxGuru));
    assert.strictEqual(d.user.email, GURU); assert.strictEqual(d.user.group, 'guru'); assert.strictEqual(d.user.isAdmin, false);
    assert.strictEqual(d.user.canReport, false); assert.strictEqual(d.students.length, 800); assert.strictEqual(d.offenses.length, 4);
  });
  uji('tanpa peranan ditolak', () => tolak(() => p.panggil(tokenUji(GURU), 'getBootstrap', {}), /^KOD_SALAH/));
  uji('PIN salah ditolak', () => tolak(() => p.panggil(tokenUji(MURID), 'getBootstrap', { nama: 'X Y Z', peranan: 'Pengawas', pin: '0000' }), /^KOD_SALAH: PIN tidak sah/));
  uji('PIN kosong ditolak', () => tolak(() => p.panggil(tokenUji(MURID), 'getBootstrap', { nama: 'X Y Z', peranan: 'Majlis Tertinggi' }), /^KOD_SALAH/));
  uji('PIN guru tidak membuka peranan Admin', () => tolak(() => p.panggil(tokenUji(STAF), 'getBootstrap', { nama: 'X Y Z', peranan: 'Admin', pin: '1234' }), /^KOD_SALAH/));
  uji('peranan Admin + PIN Admin: admin', () => {
    const d = p.panggil(tokenUji(STAF), 'getBootstrap', { nama: 'Cikgu Admin', peranan: 'Admin', pin: '9999' });
    assert.strictEqual(d.user.isAdmin, true); assert.strictEqual(d.user.group, 'admin');
  });
  uji('guru + PIN Admin (adminPin): admin; adminPin salah: bukan admin', () => {
    assert.ok(p.panggil(tokenUji(GURU), 'getAdminInfo', Object.assign({ adminPin: '9999' }, ctxGuru)).pins.admin === '9999');
    tolak(() => p.panggil(tokenUji(GURU), 'getAdminInfo', Object.assign({ adminPin: '1111' }, ctxGuru)), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(GURU), 'getAdminInfo', ctxGuru), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(GURU), 'getPins', ctxGuru), /^ADMIN_DIPERLUKAN/);
  });
  uji('akaun murid tidak boleh jadi Guru/Admin walaupun tahu PIN', () => {
    tolak(() => p.panggil(tokenUji(MURID), 'getBootstrap', { nama: 'Murid Nakal', peranan: 'Guru', pin: '1234' }), /^AKSES_DITOLAK.*Akaun murid/);
    tolak(() => p.panggil(tokenUji(MURID), 'getBootstrap', { nama: 'Murid Nakal', peranan: 'Admin', pin: '9999' }), /^AKSES_DITOLAK.*Akaun murid/);
    tolak(() => p.panggil(tokenUji(MURID), 'getBootstrap', { nama: 'Murid Nakal', peranan: 'Warden', pin: '1234' }), /^AKSES_DITOLAK/);
  });
  uji('akaun murid sebagai Pengawas: masuk, PIN Admin tidak diterima', () => {
    const d = p.panggil(tokenUji(MURID), 'getBootstrap', Object.assign({ adminPin: '9999' }, ctxPengawas));
    assert.strictEqual(d.user.group, 'murid'); assert.strictEqual(d.user.isAdmin, false);
    tolak(() => p.panggil(tokenUji(MURID), 'getAdminInfo', Object.assign({ adminPin: '9999' }, ctxPengawas)), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(MURID), 'getReport', ctxPengawas, '2000-01-01', '2100-01-01'), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(MURID), 'getOffensesEdit', ctxPengawas), /^AKSES_DITOLAK/);
  });
  uji('Majlis Tertinggi: boleh lihat laporan, bukan admin', () => {
    const t = tokenUji('m-4444444@moe-dl.edu.my');
    assert.strictEqual(p.panggil(t, 'getBootstrap', ctxMT).user.canReport, true);
    assert.strictEqual(p.panggil(t, 'getReport', ctxMT, '2000-01-01', '2100-01-01').jumlahKes, 0);
    tolak(() => p.panggil(t, 'writeReport', ctxMT, '2000-01-01', '2100-01-01'), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(t, 'getAdminInfo', ctxMT), /^ADMIN_DIPERLUKAN/);
  });
  uji('admin tetap (emel portal): Admin tanpa PIN', () => {
    const c = p.panggil(tokenUji(ADMIN), 'getConfig');
    assert.strictEqual(c.needPin, false); assert.strictEqual(c.userListMode, true);
    const d = p.panggil(tokenUji(ADMIN), 'getBootstrap', {});
    assert.strictEqual(d.user.isAdmin, true); assert.strictEqual(d.user.peranan, 'Admin');
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'getAdminInfo', {}).stat.murid, 800);
  });

  console.log('\n== Rekod kesalahan ==');
  const hari = p.sandbox.todayStr_();
  let batch1;
  uji('simpan rekod: emel pelapor = emel token, ID murid kekal 12 digit', () => {
    const r = p.panggil(tokenUji(GURU), 'saveRecords', ctxGuru, { kod: 'R01', tarikh: hari, masa: '05:45', lokasi: 'Surau', catatan: 'Subuh', ids: [id(1), id(2), id(3)], cid: 'abc123def456' });
    assert.strictEqual(r.disimpan, 3); batch1 = r.batch;
    const baris = p.sheets.REKOD.d[1];
    assert.strictEqual(baris[13], GURU); assert.strictEqual(baris[12], 'Cikgu Satu'); assert.strictEqual(baris[14], 'Guru');
    assert.strictEqual(baris[4], id(1)); assert.strictEqual(baris[8], 'R01'); assert.strictEqual(baris[11], 3); assert.strictEqual(baris[17], 'abc123def456');
    assert.strictEqual(p.sheets.REKOD.d.length, 4);
    assert.deepStrictEqual(r.kiraan[id(1)], [1, 1]);
  });
  uji('hantar semula cid yang sama tidak menggandakan rekod', () => {
    const r = p.panggil(tokenUji(GURU), 'saveRecords', ctxGuru, { kod: 'R01', tarikh: hari, ids: [id(1), id(2), id(3)], cid: 'abc123def456' });
    assert.strictEqual(r.sudahDiterima, true); assert.strictEqual(p.sheets.REKOD.d.length, 4);
  });
  uji('pendua (murid + kesalahan + tarikh) dilangkau', () => {
    const r = p.panggil(tokenUji(GURU2), 'saveRecords', ctxWarden, { kod: 'R01', tarikh: hari, ids: [id(3), id(4)] });
    assert.strictEqual(r.disimpan, 1); assert.strictEqual(r.pendua.length, 1);
  });
  uji('pengawas boleh merekod; Terkini hanya rekod sendiri', () => {
    const r = p.panggil(tokenUji(MURID), 'saveRecords', ctxPengawas, { kod: 'R28', tarikh: hari, ids: [id(10), id(11)] });
    assert.strictEqual(r.disimpan, 2);
    const t = p.panggil(tokenUji(MURID), 'getRecent', ctxPengawas, {});
    assert.strictEqual(t.batches.length, 1); assert.strictEqual(t.batches[0].murid.length, 2);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getRecent', ctxGuru, {}).batches.length, 3);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getRecent', ctxGuru, { milikSaya: true }).batches.length, 1);
  });
  uji('pemilikan ikut emel: nama sama tetapi akaun lain tidak boleh padam', () => {
    tolak(() => p.panggil(tokenUji(GURU2), 'deleteBatch', { nama: 'Cikgu Satu', peranan: 'Guru', pin: '1234' }, batch1), /tidak dibenarkan memadam/);
    tolak(() => p.panggil(tokenUji(MURID), 'deleteBatch', Object.assign({}, ctxPengawas, { nama: 'Cikgu Satu' }), batch1), /tidak dibenarkan memadam/);
    assert.strictEqual(p.sheets.REKOD.d.length, 7);
  });
  uji('pemilik boleh padam rekod sendiri; admin boleh padam semua', () => {
    assert.strictEqual(p.panggil(tokenUji(GURU), 'deleteBatch', ctxGuru, batch1).dipadam, 3);
    const semua = p.panggil(tokenUji(ADMIN), 'getRecent', {}, {}).batches;
    assert.strictEqual(semua.length, 2); assert.ok(semua.every((b) => b.canDelete));
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'deleteBatch', {}, semua[0].batch).dipadam, 2);
    assert.strictEqual(p.sheets.REKOD.d.length, 2);
  });
  uji('laporan: guru biasa ditolak, admin dapat mata rumah', () => {
    tolak(() => p.panggil(tokenUji(GURU), 'getReport', ctxGuru, '2000-01-01', '2100-01-01'), /^ADMIN_DIPERLUKAN/);
    p.panggil(tokenUji(GURU), 'saveRecords', ctxGuru, { kod: 'B02', tarikh: hari, ids: [id(20)] });
    const r = p.panggil(tokenUji(ADMIN), 'getReport', {}, '2000-01-01', '2100-01-01');
    assert.strictEqual(r.jumlahKes, 2); assert.strictEqual(r.rumah.length, 4); assert.strictEqual(r.rumah.reduce((a, x) => a + x.mata, 0), 33);
    const lm = p.panggil(tokenUji(GURU), 'getStudentReport', ctxGuru, id(20));
    assert.strictEqual(lm.jumlahMata, 30); assert.strictEqual(lm.rekod[0].pelapor, 'Cikgu Satu');
    assert.ok(/gid=/.test(p.panggil(tokenUji(ADMIN), 'writeReport', {}, '2000-01-01', '2100-01-01').url));
    assert.ok(p.sheets.LAPORAN.d.length > 5);
  });

  console.log('\n== Senarai kesalahan, amalan baik, tetapan ==');
  uji('guru boleh tambah kesalahan; kod berganda & pengawas ditolak', () => {
    const r = p.panggil(tokenUji(GURU), 'saveOffense', ctxGuru, { kod: 'r31', kesalahan: 'Bising di dorm', kategori: 'Ringan', mata: 2, aktif: true, pantas: true }, '');
    assert.strictEqual(r.kod, 'R31'); assert.strictEqual(r.offenses.length, 5);
    tolak(() => p.panggil(tokenUji(GURU), 'saveOffense', ctxGuru, { kod: 'R01', kesalahan: 'Pendua kod', kategori: 'Ringan', mata: 2 }, ''), /sudah digunakan/);
    tolak(() => p.panggil(tokenUji(MURID), 'saveOffense', ctxPengawas, { kod: 'R40', kesalahan: 'Cubaan pengawas', kategori: 'Ringan', mata: 2 }, ''), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tokenUji(GURU), 'deleteOffense', ctxGuru, 'B02'), /sudah digunakan dalam 1 rekod/);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'deleteOffense', ctxGuru, 'R31').offenses.length, 4);
  });
  uji('amalan baik: guru simpan, pengawas lihat sahaja', () => {
    const r = p.panggil(tokenUji(GURU), 'saveAmalan', ctxGuru, { kod: 'AB01', tarikh: hari, catatan: 'Dompet', ids: [id(5), id(6)], cid: 'amalan00001' });
    assert.strictEqual(r.disimpan, 2); assert.strictEqual(p.sheets.REKOD_AMALAN.d[1][11], GURU);
    tolak(() => p.panggil(tokenUji(MURID), 'saveAmalan', ctxPengawas, { kod: 'AB01', tarikh: hari, ids: [id(7)] }), /^AKSES_DITOLAK/);
    const a = p.panggil(tokenUji(MURID), 'getAmalan', ctxPengawas);
    assert.strictEqual(a.bolehTambah, false); assert.strictEqual(a.rekod.length, 1); assert.strictEqual(a.jenis.length, 18);
    tolak(() => p.panggil(tokenUji(GURU2), 'deleteAmalan', ctxWarden, 'amalan00001'), /tidak dibenarkan memadam/);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'deleteAmalan', ctxGuru, 'amalan00001').dipadam, 2);
  });
  uji('tetapan sekolah & tukar PIN: admin sahaja; PIN lama terus tidak sah', () => {
    tolak(() => p.panggil(tokenUji(GURU), 'saveTetapanSekolah', ctxGuru, { NAMA_SEKOLAH: 'X', LOKASI: 'A', HAD_PADAM_JAM: '1' }), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(GURU), 'tukarPin', ctxGuru, { guru: '1111', murid: '2222', mt: '3333', admin: '4444' }), /^ADMIN_DIPERLUKAN/);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'saveTetapanSekolah', {}, { NAMA_SEKOLAH: 'SM Sains Kuala Selangor', LOKASI: 'Surau,Asrama', HAD_PADAM_JAM: '48' }), true);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'getConfig').namaSekolah, 'SM Sains Kuala Selangor');
    const pins = p.panggil(tokenUji(ADMIN), 'tukarPin', {}, { guru: '2468', murid: '5678', mt: '4321', admin: '9999' });
    assert.strictEqual(pins.guru, '2468');
    tolak(() => p.panggil(tokenUji(STAF), 'getBootstrap', ctxStaf), /^KOD_SALAH/);
    assert.strictEqual(p.panggil(tokenUji(STAF), 'getBootstrap', Object.assign({}, ctxStaf, { pin: '2468' })).user.group, 'guru');
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getBootstrap', ctxGuru).user.group, 'guru');   // akaun guru tidak bergantung pada PIN
    tolak(() => p.panggil(tokenUji(ADMIN), 'tukarPin', {}, { guru: '2468', murid: '2468', mt: '4321', admin: '9999' }), /mesti berbeza/);
  });
}

console.log('\n== Sekatan cubaan PIN ==');
{
  const p = muatPelayan(); isiData(p);
  uji('10 PIN salah → akaun itu disekat walaupun PIN betul; akaun lain tidak terjejas', () => {
    const t = tokenUji(MURID);
    for (let i = 0; i < 10; i++) tolak(() => p.panggil(t, 'getBootstrap', { nama: 'Penceroboh', peranan: 'Pengawas', pin: String(1000 + i) }), /^KOD_SALAH: PIN tidak sah/);
    tolak(() => p.panggil(t, 'getBootstrap', ctxPengawas), /^KOD_SALAH: Terlalu banyak cubaan/);
    tolak(() => p.panggil(t, 'getBootstrap', ctxMT), /^KOD_SALAH: Terlalu banyak cubaan/);
    assert.strictEqual(p.panggil(tokenUji(GURU2), 'getBootstrap', ctxWarden).user.group, 'guru');
  });
  uji('10 PIN Admin salah → adminPin betul pun tidak diterima (akses guru kekal)', () => {
    const t = tokenUji(GURU2);
    for (let i = 0; i < 10; i++) tolak(() => p.panggil(t, 'getAdminInfo', Object.assign({ adminPin: String(2000 + i) }, ctxWarden)), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(t, 'getAdminInfo', Object.assign({ adminPin: '9999' }, ctxWarden)), /^ADMIN_DIPERLUKAN/);
    assert.strictEqual(p.panggil(t, 'getBootstrap', Object.assign({ adminPin: '9999' }, ctxWarden)).user.isAdmin, false);
  });
}

console.log('\n== PIN belum ditetapkan ==');
{
  const p = muatPelayan(); isiData(p, { pin: { guru: '', murid: '', mt: '', admin: '' } });
  uji('tanpa PIN: murid dan akaun bukan guru TIDAK boleh masuk; akaun guru masuk tetapi bukan admin', () => {
    tolak(() => p.panggil(tokenUji(MURID), 'getBootstrap', { nama: 'Murid Luar', peranan: 'Pengawas', pin: '' }), /^KOD_SALAH.*belum ditetapkan/);
    tolak(() => p.panggil(tokenUji(STAF), 'getBootstrap', { nama: 'Staf Luar', peranan: 'Admin' }), /^KOD_SALAH.*belum ditetapkan/);
    tolak(() => p.panggil(tokenUji(STAF), 'getAdminInfo', { nama: 'Staf Luar', peranan: 'Guru' }), /^KOD_SALAH/);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }).user.isAdmin, false);
    tolak(() => p.panggil(tokenUji(GURU), 'getAdminInfo', { peranan: 'Guru', adminPin: '' }), /^ADMIN_DIPERLUKAN/);
  });
  uji('admin tetap boleh masuk dan menetapkan PIN', () => {
    const pins = p.panggil(tokenUji(ADMIN), 'tukarPin', {}, { guru: '1357', murid: '2468', mt: '', admin: '8642' });
    assert.strictEqual(pins.admin, '8642');
    assert.strictEqual(p.panggil(tokenUji(STAF), 'getBootstrap', { nama: 'Staf Pejabat', peranan: 'Guru', pin: '1357' }).user.group, 'guru');
    tolak(() => p.panggil(tokenUji(MURID), 'getBootstrap', { nama: 'MT Aiman', peranan: 'Majlis Tertinggi', pin: '' }), /^KOD_SALAH.*belum ditetapkan/);
  });
}

console.log('\n== Mod senarai (tab PENGGUNA berisi) ==');
{
  const p = muatPelayan();
  const murid = isiData(p, { pengguna: [[GURU, 'Cikgu Senarai', 'Warden'], ['Cikgu.Disiplin@KUSESS.edu.my', 'Cikgu Disiplin', 'Guru Disiplin'], [MURID, 'Haziq', 'Pengawas']] });
  uji('emel dalam senarai: masuk tanpa PIN dengan peranan senarai', () => {
    const c = p.panggil(tokenUji(GURU), 'getConfig');
    assert.strictEqual(c.userListMode, true); assert.strictEqual(c.needPin, false); assert.strictEqual(c.listedUser.peranan, 'Warden');
    const d = p.panggil(tokenUji(GURU), 'getBootstrap', { nama: 'Nama Palsu', peranan: 'Admin' });
    assert.strictEqual(d.user.nama, 'Cikgu Senarai'); assert.strictEqual(d.user.peranan, 'Warden'); assert.strictEqual(d.user.isAdmin, false);
  });
  uji('peranan admin dalam senarai (Guru Disiplin) = admin; emel tidak peka huruf besar', () => {
    assert.strictEqual(p.panggil(tokenUji('cikgu.disiplin@kusess.edu.my'), 'getBootstrap', {}).user.isAdmin, true);
  });
  uji('pengawas dalam senarai: kumpulan murid', () => {
    const d = p.panggil(tokenUji(MURID), 'getBootstrap', {});
    assert.strictEqual(d.user.group, 'murid'); assert.strictEqual(d.user.isAdmin, false);
    assert.strictEqual(p.panggil(tokenUji(MURID), 'saveRecords', {}, { kod: 'R01', tarikh: p.sandbox.todayStr_(), ids: [murid[1][2]] }).disimpan, 1);
    assert.strictEqual(p.sheets.REKOD.d[1][12], 'Haziq');
  });
  uji('emel tiada dalam senarai ditolak walaupun tahu PIN', () => {
    const c = p.panggil(tokenUji(GURU2), 'getConfig');
    assert.ok(/tiada dalam senarai/.test(c.ditolak));
    tolak(() => p.panggil(tokenUji(GURU2), 'getBootstrap', ctxWarden), /^AKSES_DITOLAK.*tiada dalam senarai/);
    tolak(() => p.panggil(tokenUji(GURU2), 'getBootstrap', { nama: 'X Y Z', peranan: 'Admin', pin: '9999' }), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tokenUji(GURU2), 'getRecent', Object.assign({ adminPin: '9999' }, ctxWarden), {}), /^AKSES_DITOLAK/);
  });
  uji('admin tetap masuk walaupun tiada dalam senarai', () => {
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'getBootstrap', {}).user.isAdmin, true);
  });
}

console.log('\n== Akaun admin tambahan (Admin › Akaun admin) ==');
{
  const p = muatPelayan(); isiData(p);
  const BARU = 'g-11111111@moe-dl.edu.my', BARU2 = 'cikgu.aminah@kusess.edu.my';
  uji('hanya admin boleh mengurus senarai admin', () => {
    tolak(() => p.panggil(tokenUji(BARU), 'saveAdminEmel', { peranan: 'Guru Disiplin' }, [BARU]), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(MURID), 'saveAdminEmel', ctxPengawas, [MURID]), /^ADMIN_DIPERLUKAN/);
    tolak(() => p.panggil(tokenUji(STAF), 'saveAdminEmel', ctxStaf, [STAF]), /^ADMIN_DIPERLUKAN/);
    assert.deepStrictEqual(p.panggil(tokenUji(ADMIN), 'getAdminInfo', {}).adminEmel, { tetap: [ADMIN], tambahan: [], had: 30 });
  });
  uji('admin menambah emel → akaun itu terus admin tanpa PIN (emel dinormalkan, pendua & admin tetap dibuang)', () => {
    const r = p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, [' G-11111111@MOE-DL.edu.my ', BARU, ADMIN, '']);
    assert.deepStrictEqual(r.tambahan, [BARU]); assert.deepStrictEqual(r.tetap, [ADMIN]);
    assert.strictEqual(p.sheets.TETAPAN.d.filter((x) => x[0] === 'EMEL_ADMIN')[0][1], BARU);
    const c = p.panggil(tokenUji(BARU), 'getConfig');
    assert.strictEqual(c.userListMode, true); assert.strictEqual(c.needPin, false);
    const d = p.panggil(tokenUji(BARU), 'getBootstrap', {});
    assert.strictEqual(d.user.isAdmin, true); assert.strictEqual(d.user.peranan, 'Admin'); assert.strictEqual(d.user.canReport, true);
    assert.strictEqual(p.panggil(tokenUji(BARU), 'getPins', {}).admin, '9999');
  });
  uji('admin tambahan boleh menambah admin lain', () => {
    const r = p.panggil(tokenUji(BARU), 'saveAdminEmel', {}, [BARU, BARU2]);
    assert.deepStrictEqual(r.tambahan, [BARU, BARU2]);
    assert.strictEqual(p.panggil(tokenUji(BARU2), 'getBootstrap', {}).user.isAdmin, true);
  });
  uji('emel tidak sah, domain luar dan akaun murid ditolak; senarai tidak berubah', () => {
    tolak(() => p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, [BARU, 'bukan-emel']), /Emel tidak sah/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, [BARU, 'orang@gmail.com']), /bukan akaun @moe-dl\.edu\.my atau @kusess\.edu\.my/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, [BARU, MURID]), /Akaun murid .* tidak boleh dijadikan admin/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, 'a@kusess.edu.my'), /tidak sah/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, Array.from({ length: 31 }, (_, i) => 'guru' + i + '@kusess.edu.my')), /Terlalu banyak admin/);
    assert.deepStrictEqual(p.panggil(tokenUji(ADMIN), 'getAdminInfo', {}).adminEmel.tambahan, [BARU, BARU2]);
  });
  uji('akaun murid yang ditulis terus dalam Sheet (EMEL_ADMIN) tetap bukan admin', () => {
    p.sheets.TETAPAN.d.filter((x) => x[0] === 'EMEL_ADMIN')[0][1] = BARU + ', ' + MURID;
    tolak(() => p.panggil(tokenUji(MURID), 'getAdminInfo', ctxPengawas), /^ADMIN_DIPERLUKAN/);
    assert.strictEqual(p.panggil(tokenUji(MURID), 'getConfig').needPin, true);
    assert.strictEqual(p.panggil(tokenUji(BARU), 'getBootstrap', {}).user.isAdmin, true);
  });
  uji('dibuang daripada senarai → serta-merta kembali menjadi akaun guru biasa; admin tetap tidak boleh dibuang', () => {
    const r = p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, []);
    assert.deepStrictEqual(r.tambahan, []); assert.deepStrictEqual(r.tetap, [ADMIN]);
    tolak(() => p.panggil(tokenUji(BARU), 'getAdminInfo', {}), /^KOD_SALAH: Sila pilih peranan/);
    assert.strictEqual(p.panggil(tokenUji(BARU), 'getBootstrap', { peranan: 'Guru' }).user.isAdmin, false);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'getBootstrap', {}).user.isAdmin, true);
  });
}
{
  const p = muatPelayan(); isiData(p, { pengguna: [['g-11111111@moe-dl.edu.my', 'Cikgu Senarai', 'Warden']] });
  p.sheets.TETAPAN.d = p.sheets.TETAPAN.d.filter((x) => x[0] !== 'EMEL_ADMIN');   // Sheet lama: tiada baris EMEL_ADMIN
  uji('Sheet tanpa baris EMEL_ADMIN: baris ditambah; tab PENGGUNA berisi: admin tambahan tetap boleh masuk', () => {
    p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, ['cikgu.aminah@kusess.edu.my', 'g-11111111@moe-dl.edu.my']);
    assert.strictEqual(p.sheets.TETAPAN.d.filter((x) => x[0] === 'EMEL_ADMIN').length, 1);
    assert.strictEqual(p.panggil(tokenUji('cikgu.aminah@kusess.edu.my'), 'getBootstrap', {}).user.isAdmin, true);
    const d = p.panggil(tokenUji('g-11111111@moe-dl.edu.my'), 'getBootstrap', {});   // ada dalam PENGGUNA sebagai Warden + admin tambahan
    assert.strictEqual(d.user.peranan, 'Warden'); assert.strictEqual(d.user.isAdmin, true);
    tolak(() => p.panggil(tokenUji(STAF), 'getBootstrap', ctxStaf), /^AKSES_DITOLAK/);
  });
}

console.log('\n== Guru luar: pengecualian yang sah & sheet guru tidak dapat dibaca ==');
{
  const p = muatPelayan(); isiData(p);
  uji('guru luar yang ditambah sebagai admin tambahan oleh admin: dibenarkan', () => {
    tolak(() => p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', {}), /^AKSES_DITOLAK: AMARAN/);
    p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, [GURU_LUAR]);
    assert.strictEqual(p.panggil(tokenUji(GURU_LUAR), 'getConfig').ditolak, '');
    assert.strictEqual(p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', {}).user.isAdmin, true);
    p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, []);
    tolak(() => p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', {}), /^AKSES_DITOLAK: AMARAN/);
  });
  uji('guru ditambah ke tab UsersGuru → boleh masuk selepas cache senarai tamat', () => {
    p.ssGuru.sheets.UsersGuru.d.push([9, 'GURU BAHARU', GURU_LUAR]);
    tolak(() => p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', { peranan: 'Guru' }), /^AKSES_DITOLAK: AMARAN/);   // masih dicache
    p.cache.delete('sidia_guru_v2');
    assert.strictEqual(p.panggil(tokenUji(GURU_LUAR), 'getConfig').bukanWarga, false);
    assert.strictEqual(p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', { peranan: 'Guru' }).user.nama, 'GURU BAHARU');
  });
}
{
  const p = muatPelayan(); isiData(p, { pengguna: [[GURU_LUAR, 'Guru Jemputan', 'Warden']] });
  uji('guru luar yang disenaraikan dalam tab PENGGUNA: dibenarkan dengan peranan senarai', () => {
    assert.strictEqual(p.panggil(tokenUji(GURU_LUAR), 'getConfig').ditolak, '');
    assert.strictEqual(p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', {}).user.peranan, 'Warden');
  });
}
{
  const p = muatPelayan(); isiData(p);
  p.ssGuru.tiadaAkses = true;
  uji('sheet guru tidak dapat dibaca: SEMUA g-… ditolak (selamat secara lalai) dengan mesej berasingan, bukan amaran warga', () => {
    const c = p.panggil(tokenUji(GURU), 'getConfig');
    assert.strictEqual(c.bukanWarga, false); assert.ok(/tidak dapat disemak/.test(c.ditolak));
    tolak(() => p.panggil(tokenUji(GURU), 'getBootstrap', ctxGuru), /^AKSES_DITOLAK: Senarai guru .* tidak dapat disemak/);
    tolak(() => p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', ctxGuru), /^AKSES_DITOLAK: Senarai guru/);
  });
  uji('sheet guru tidak dapat dibaca: @kusess.edu.my jatuh ke mod PIN; murid & admin tidak terjejas; ralat dilaporkan kepada admin', () => {
    assert.strictEqual(p.panggil(tokenUji(GURU2), 'getConfig').needPin, true);
    tolak(() => p.panggil(tokenUji(GURU2), 'getBootstrap', { nama: 'Cikgu Aminah', peranan: 'Guru' }), /^KOD_SALAH: PIN tidak sah/);
    assert.strictEqual(p.panggil(tokenUji(GURU2), 'getBootstrap', ctxWarden).user.group, 'guru');
    assert.strictEqual(p.panggil(tokenUji(MURID), 'getBootstrap', ctxPengawas).user.group, 'murid');
    assert.ok(/permission/.test(p.panggil(tokenUji(ADMIN), 'getAdminInfo', {}).guru.ralat));
  });
}

console.log('\n== Sandaran pengesahan (kunci API disekat) & Sheet lama ==');
{
  const p = muatPelayan(); isiData(p, { amalan: false });
  p.net.lookupKod = 403;
  uji('lookup disekat → Firestore mengesahkan token sah', () => {
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getBootstrap', ctxGuru).user.email, GURU);
    assert.ok(p.stat.firestore >= 1);
  });
  uji('lookup disekat → token palsu masih ditolak', () => {
    tolak(() => p.panggil(tokenUji(ADMIN, { __sig: 'palsu' }), 'getBootstrap', {}), /^SESI_TAMAT/);
  });
  uji('Sheet tanpa tab Amalan Baik: tab dicipta dengan senarai lalai', () => {
    const a = p.panggil(tokenUji(GURU), 'getAmalan', ctxGuru);
    assert.strictEqual(a.jenis.length, 18); assert.strictEqual(a.bolehTambah, true);
    assert.ok(p.sheets.AMALAN_BAIK && p.sheets.REKOD_AMALAN);
  });
}

console.log('\n== Guru bertanda TPS (telah pindah sekolah): tidak boleh masuk ==');
{
  const dengan = (usersGuru) => { const p = muatPelayan(); isiData(p, { usersGuru }); return p; };
  const ASAL = [['CIKGU SATU BIN ALI', GURU], ['AMINAH BINTI ALI', 'Cikgu.Aminah@kusess.edu.my'], ['ZAKI BIN OMAR', 'g-55555555@moe-dl.edu.my']];
  uji('g-…@moe-dl.edu.my bertanda TPS: ditolak sepenuhnya dengan mesej yang menyatakannya; tiada laluan peranan atau PIN', () => {
    const p = dengan([['TPS CIKGU SATU BIN ALI', GURU]].concat(ASAL.slice(1)));
    const c = p.panggil(tokenUji(GURU), 'getConfig');
    assert.ok(/bertanda TPS \(telah pindah sekolah\).*akses ke SiDIA sudah ditamatkan/.test(c.ditolak), c.ditolak);
    assert.strictEqual(c.akaunGuru, false);
    tolak(() => p.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }), /^AKSES_DITOLAK: AMARAN: Akaun g-11111111@moe-dl\.edu\.my bertanda TPS/);
    tolak(() => p.panggil(tokenUji(GURU), 'getBootstrap', ctxGuru), /^AKSES_DITOLAK: .*bertanda TPS/);          // PIN guru yang betul pun tidak membantu
    assert.strictEqual(p.panggil(tokenUji(GURU2), 'getBootstrap', { peranan: 'Warden' }).user.peranan, 'Warden');   // guru lain tidak terjejas
  });
  uji('@kusess.edu.my bertanda TPS: juga ditolak (dahulu jatuh ke laluan peranan + PIN)', () => {
    const p = dengan([ASAL[0], ['AMINAH BINTI ALI (TPS)', 'Cikgu.Aminah@kusess.edu.my'], ASAL[2]]);
    tolak(() => p.panggil(tokenUji(GURU2), 'getBootstrap', ctxWarden), /^AKSES_DITOLAK: .*bertanda TPS/);
    assert.ok(/bertanda TPS/.test(p.panggil(tokenUji(GURU2), 'getConfig').ditolak));
    assert.strictEqual(p.panggil(tokenUji(STAF), 'getBootstrap', ctxStaf).user.peranan, 'Guru');                    // akaun lain dengan PIN: seperti dahulu
  });
  uji('admin tambahan dan emel dalam tab PENGGUNA tetap masuk walaupun barisnya bertanda TPS (senarai yang diurus admin diutamakan)', () => {
    const p = dengan([['TPS CIKGU SATU BIN ALI', GURU]].concat(ASAL.slice(1)));
    p.panggil(tokenUji(ADMIN), 'saveAdminEmel', {}, [GURU]);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getBootstrap', {}).user.isAdmin, true);
    const q = muatPelayan(); isiData(q, { usersGuru: [['TPS CIKGU SATU BIN ALI', GURU]], pengguna: [[GURU, 'Cikgu Satu', 'Warden']] });
    assert.strictEqual(q.panggil(tokenUji(GURU), 'getBootstrap', {}).user.peranan, 'Warden');
  });
  uji('emel yang sama pada baris TPS dan baris semasa: baris semasa dipakai (tidak tersekat), tanpa mengira susunan baris', () => {
    [[['TPS ORANG LAMA', GURU], ['CIKGU SATU BIN ALI', GURU]], [['CIKGU SATU BIN ALI', GURU], ['TPS ORANG LAMA', GURU]]].forEach((senarai) => {
      const p = dengan(senarai);
      assert.strictEqual(p.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }).user.nama, 'CIKGU SATU BIN ALI');
    });
  });
  uji('nama yang sekadar mengandungi huruf TPS tidak disekat; tanda dibuang = masuk semula selepas cache tamat', () => {
    const p = dengan([['LATPSAH BIN ALI', GURU]]);
    assert.strictEqual(p.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }).user.nama, 'LATPSAH BIN ALI');
    const q = dengan([['TPS CIKGU SATU BIN ALI', GURU]]);
    tolak(() => q.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }), /bertanda TPS/);
    q.ssGuru.sheets.UsersGuru.d[2][1] = 'CIKGU SATU BIN ALI'; q.cache.delete('sidia_guru_v2');
    assert.strictEqual(q.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }).user.nama, 'CIKGU SATU BIN ALI');
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  uji('setiap log masuk yang berjaya (getBootstrap) dikira mengikut kumpulan; log masuk yang ditolak dan getConfig tidak dikira; hanya admin tetap membaca statistik', () => {
    const p = muatPelayan(); isiData(p);
    p.panggil(tokenUji(GURU), 'getConfig');
    p.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Guru' }); p.panggil(tokenUji(GURU), 'getBootstrap', { peranan: 'Warden' });
    p.panggil(tokenUji(GURU2), 'getBootstrap', { peranan: 'Guru' });
    p.panggil(tokenUji(MURID), 'getBootstrap', ctxPengawas);
    tolak(() => p.panggil(tokenUji(GURU_LUAR), 'getBootstrap', { peranan: 'Guru' }), /^AKSES_DITOLAK/);
    p.panggil(tokenUji(ADMIN), 'getBootstrap', {});
    const s = p.panggil(tokenUji(ADMIN), 'statistik'), h = s.hari[0];
    assert.deepStrictEqual([s.modul, s.versi, s.hari.length, h.t === s.hariIni], ['sidia', '2.4.0', 1, true]);
    assert.deepStrictEqual([h.buka.GURU, h.pengguna.GURU, h.buka.ADMIN, h.pengguna.ADMIN, Object.keys(h.buka).length, Object.values(h.buka).reduce((a, b) => a + b, 0)], [3, 2, 1, 1, 3, 5]);
    tolak(() => p.panggil(tokenUji(GURU), 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    assert.ok(!/@/.test(p.props.get('ST_' + s.hariIni)));
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
