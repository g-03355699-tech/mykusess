/* Ujian API Statistik MyKUSESS (apps-script/statistik/Statistik.gs) dalam Node dengan Google tiruan (termasuk Cloud Monitoring).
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
const BACA = 'firestore.googleapis.com/document/read_ops_count', TULIS = 'firestore.googleapis.com/document/write_ops_count', PADAM = 'firestore.googleapis.com/document/delete_ops_count';
const BACA_LAMA = 'firestore.googleapis.com/document/read_count', HOSTING = 'firebasehosting.googleapis.com/network/sent_bytes_count';
const myt = (teks) => Date.parse(teks.replace(' ', 'T') + '+08:00');
/** Pelayan pada Khamis 3 Dis 2026, 10:30 pagi waktu Malaysia = Rabu 2 Dis, 6:30 petang waktu Pasifik (had ditetapkan semula 4:00 petang waktu Malaysia). */
function baharu() {
  const p = muatPelayan(); p.jam = '2026-12-03 10:30:00'; p.sandbox.console = { error() {}, log() {}, warn() {} };
  p.titik[BACA] = [[myt('2026-12-03 10:20:10'), 40], [myt('2026-12-03 09:15:00'), 300], [myt('2026-12-03 00:05:00'), 60], [myt('2026-12-02 23:55:00'), 1000],
    [myt('2026-12-02 16:00:30'), 500], [myt('2026-12-02 15:59:00'), 7000], [myt('2026-12-01 12:00:00'), 12000], [myt('2026-11-03 12:00:00'), 99], [myt('2026-10-20 12:00:00'), 12345]];
  p.titik[TULIS] = [[myt('2026-12-03 08:00:00'), 12], [myt('2026-12-02 10:00:00'), 30]];
  p.titik[PADAM] = [[myt('2026-12-02 20:00:00'), 3]];
  p.titik[HOSTING] = [[myt('2026-12-03 09:00:00'), 5 * 1048576], [myt('2026-12-02 09:00:00'), 20 * 1048576]];
  return p;
}

console.log('\n== Akses ==');
{
  const p = baharu();
  uji('tanpa token, token palsu dan guru biasa ditolak; Cloud Monitoring tidak dipanggil', () => {
    tolak(() => p.panggil('', 'firestore'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(ADMIN, { __sig: 'palsu' }), 'firestore'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tg, 'firestore'), /^TIADA_AKSES: Hanya admin MyKUSESS/);
    sama(p.mon, []);
  });
  uji('fungsi dalaman tidak boleh dipanggil; GET memulangkan versi sahaja', () => {
    ['ambilSiri_', 'sahToken_', 'statistikUji', 'huraiRalat_', 'doPost', 'constructor'].forEach((f) => tolak(() => p.panggil(ta, f), /Fungsi tidak dikenali/));
    sama(JSON.parse(p.doGet().teks), { ok: true, app: 'Statistik MyKUSESS API', versi: '1.0.1' });
  });
}

console.log('\n== Penggunaan Firestore ==');
{
  uji('jumlah harian mengikut waktu Malaysia (31 hari, terbaharu dahulu); jam semasa yang belum lengkap disertakan; data di luar tempoh diabaikan', () => {
    const p = baharu(), d = p.panggil(ta, 'firestore');
    sama([d.sedia, d.projek, d.versi, d.kini, d.hari.length, d.hari[0].t, d.hari[30].t], [true, 'mykusess', '1.0.1', '2026-12-03 10:30:00', 31, '2026-12-03', '2026-11-03']);
    sama(d.hari.slice(0, 3), [
      { t: '2026-12-03', baca: 400, tulis: 12, padam: 0, hosting: 5 * 1048576 },
      { t: '2026-12-02', baca: 8500, tulis: 30, padam: 3, hosting: 20 * 1048576 },
      { t: '2026-12-01', baca: 12000, tulis: 0, padam: 0, hosting: 0 }]);
    sama([d.hari[30].baca, d.hari.reduce((s, h) => s + h.baca, 0)], [99, 400 + 8500 + 12000 + 99]);
    sama(d.metrik, { baca: BACA, tulis: TULIS, padam: PADAM });
  });
  uji('kiraan had: sejak tengah malam waktu Pasifik (4:00 petang semalam waktu Malaysia), bukan sejak tengah malam Malaysia', () => {
    const p = baharu(), d = p.panggil(ta, 'firestore');
    sama(d.had, { baca: 50000, tulis: 20000, padam: 20000 });
    sama(d.kuota, { mula: '2026-12-02T08:00:00Z', setSemula: '2026-12-03T08:00:00Z', baca: 400 + 1000 + 500, tulis: 12, padam: 3 });
  });
  uji('permintaan kepada Cloud Monitoring: projek mykusess sebagai projek kuota, token skrip, jumlah setiap jam yang sejajar dengan jam, dan seminit bagi jam semasa', () => {
    const p = baharu();
    p.panggil(ta, 'firestore');
    assert.ok(p.mon.length >= 8 && p.mon.every((m) => m.projekKuota === 'mykusess' && m.token === 'Bearer token-oauth-uji' && m.penjajar === 'ALIGN_SUM' && m.pengurang === 'REDUCE_SUM'), JSON.stringify(p.mon.slice(0, 2)));
    const jam = p.mon.filter((m) => m.metrik === BACA && m.saat === 3600)[0], minit = p.mon.filter((m) => m.metrik === BACA && m.saat === 60)[0];
    sama([new Date(jam.tamat).toISOString(), (jam.tamat - jam.mula) / 86400000, new Date(minit.mula).toISOString(), new Date(minit.tamat).toISOString()],
      ['2026-12-03T02:00:00.000Z', 31, '2026-12-03T02:00:00.000Z', '2026-12-03T02:30:00.000Z']);
    assert.strictEqual(p.stat.fetchAll, 1);                                        // semua metrik dalam satu kumpulan panggilan selari
  });
  uji('jawapan dicache 10 minit; segar = true mengambil semula', () => {
    const p = baharu();
    p.panggil(ta, 'firestore');
    const bil = p.mon.length;
    p.titik[BACA].push([myt('2026-12-03 10:25:00'), 1000]);
    sama([p.panggil(ta, 'firestore').hari[0].baca, p.mon.length], [400, bil]);
    sama([p.panggil(ta, 'firestore', true).hari[0].baca, p.mon.length > bil], [1400, true]);
  });
  uji('nama metrik lama dipakai jika nama semasa tiada data (atau tidak dikenali)', () => {
    const p = baharu();
    p.titik[BACA_LAMA] = p.titik[BACA]; delete p.titik[BACA];
    const d = p.panggil(ta, 'firestore');
    sama([d.sedia, d.metrik.baca, d.hari[0].baca, d.kuota.baca], [true, BACA_LAMA, 400, 1900]);
  });
  uji('tiada data langsung (cth portal belum digunakan) dan Hosting tidak tersedia: sedia dengan angka sifar, bukan ralat', () => {
    const p = baharu();
    p.titik = { [BACA]: [], [TULIS]: [], [PADAM]: [] };
    const d = p.panggil(ta, 'firestore');
    sama([d.sedia, d.hari.every((h) => !h.baca && !h.tulis && !h.padam && !h.hosting), d.kuota.baca], [true, true, 0]);
  });
}

console.log('\n== Persediaan belum lengkap: petunjuk untuk admin ==');
{
  const cuba = (kod, badan) => { const p = baharu(); p.ralatMon = { kod, badan }; return p.panggil(ta, 'firestore'); };
  uji('Cloud Monitoring API belum dihidupkan: petunjuk dan pautan Enable daripada Google', () => {
    const d = cuba(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Cloud Monitoring API has not been used in project 123456 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/monitoring.googleapis.com/overview?project=123456 then retry.' } });
    sama([d.sedia, d.ralat.kod, /belum dihidupkan/.test(d.ralat.petunjuk), d.ralat.pautan, d.hari], [false, 403, true, 'https://console.developers.google.com/apis/api/monitoring.googleapis.com/overview?project=123456', null]);
  });
  uji('skop belum diberi: arahan menjalankan statistikUji', () => {
    const d = cuba(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Request had insufficient authentication scopes.' } });
    assert.ok(!d.sedia && /jalankan fungsi statistikUji dan benarkan SEMUA akses/.test(d.ralat.petunjuk));
  });
  uji('akaun tiada kebenaran melihat metrik: arahan memberi dua peranan kepada akaun skrip, dengan pautan IAM projek mykusess', () => {
    const d = cuba(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Permission monitoring.timeSeries.list denied (or the resource may not exist).' } });
    assert.ok(!d.sedia && /Monitoring Viewer dan Service Usage Consumer/.test(d.ralat.petunjuk), d.ralat.petunjuk);
    assert.strictEqual(d.ralat.pautan, 'https://console.cloud.google.com/iam-admin/iam?project=mykusess');
  });
  uji('skrip dimiliki akaun lain (log pengguna 3 Dis 2026): projek kuota ditolak DAN cubaan tanpa pengepala gagal dalam projek tersembunyi skrip → petunjuk IAM dengan emel akaun skrip, bukan pautan Enable projek tersembunyi itu', () => {
    const p = baharu(); p.ralatProjekKuota = true;
    p.sandbox.Session = { getEffectiveUser: () => ({ getEmail: () => 'g-03355699@moe-dl.edu.my' }) };
    p.ralatTanpaProjek = { kod: 403, badan: { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Cloud Monitoring API has not been used in project 542079212138 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/monitoring.googleapis.com/overview?project=542079212138 then retry.' } } };
    const d = p.panggil(ta, 'firestore');
    sama([d.sedia, d.ralat.kod, d.ralat.pautan, p.stat.fetchAll], [false, 403, 'https://console.cloud.google.com/iam-admin/iam?project=mykusess', 2]);
    assert.ok(/\(g-03355699@moe-dl\.edu\.my\) belum diberi kebenaran pada projek mykusess/.test(d.ralat.petunjuk) && /Monitoring Viewer dan Service Usage Consumer/.test(d.ralat.petunjuk), d.ralat.petunjuk);
    assert.ok(!/542079212138/.test(d.ralat.pautan + d.ralat.petunjuk) && /serviceusage/.test(d.ralat.mesej), JSON.stringify(d.ralat));
  });
  uji('jawapan bukan JSON (cth 500): ralat dipaparkan tanpa ranap; jawapan gagal tidak dicache', () => {
    const p = baharu(); p.ralatMon = { kod: 500, badan: '<html>Server Error</html>' };
    const d = p.panggil(ta, 'firestore');
    sama([d.sedia, d.ralat.kod, /Server Error/.test(d.ralat.mesej)], [false, 500, true]);
    p.ralatMon = null;
    assert.strictEqual(p.panggil(ta, 'firestore').sedia, true);
  });
  uji('akaun tidak boleh memakai projek sebagai projek kuota: cubaan kedua tanpa pengepala itu berjaya', () => {
    const p = baharu(); p.ralatProjekKuota = true;
    const d = p.panggil(ta, 'firestore');
    sama([d.sedia, d.hari[0].baca, p.stat.fetchAll, p.mon.some((m) => !m.projekKuota)], [true, 400, 2, true]);
  });
  uji('UrlFetchApp melontar ralat (kebenaran skrip belum diberi langsung): petunjuk, bukan ranap', () => {
    const p = baharu();
    p.sandbox.UrlFetchApp.fetchAll = () => { throw new Error('You do not have permission to call UrlFetchApp.fetchAll'); };
    const d = p.panggil(ta, 'firestore');
    assert.ok(!d.sedia && /statistikUji/.test(d.ralat.petunjuk) && /permission/.test(d.ralat.mesej));
  });
}

console.log('\n== Baca sahaja dan diagnosis ==');
{
  uji('skop OAuth: monitoring.read, external_request dan userinfo.email sahaja; skrip tidak menyentuh Sheet, Drive atau Firestore', () => {
    const akar = path.join(__dirname, '..', '..', 'apps-script', 'statistik');
    sama(JSON.parse(fs.readFileSync(path.join(akar, 'appsscript.json'), 'utf8')).oauthScopes,
      ['https://www.googleapis.com/auth/monitoring.read', 'https://www.googleapis.com/auth/script.external_request', 'https://www.googleapis.com/auth/userinfo.email']);
    const kod = fs.readFileSync(path.join(akar, 'Statistik.gs'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    assert.ok(!/SpreadsheetApp|DriveApp|firestore\.googleapis\.com\/v1|PropertiesService/.test(kod));
  });
  uji('statistikUji melog jumlah harian dan kiraan had; apabila belum sedia, melog apa yang perlu dibuat dan pautannya', () => {
    const p = baharu(), log = [];
    p.sandbox.Logger = { log: (f, ...a) => { let i = 0; log.push(String(f).replace(/%s/g, () => String(a[i++]))); } };
    p.sandbox.Session = { getEffectiveUser: () => ({ getEmail: () => ADMIN }) };
    p.sandbox.ScriptApp.getAuthorizationInfo = () => ({ getAuthorizationStatus: () => 'NOT_REQUIRED' });
    p.sandbox.ScriptApp.AuthMode = { FULL: 'FULL' }; p.sandbox.ScriptApp.AuthorizationStatus = { REQUIRED: 'REQUIRED' };
    p.nilai('statistikUji()');
    const teks = log.join('\n');
    [/Statistik MyKUSESS API v1\.0\.1 \| projek dipantau: mykusess/, /SEDIA\. Metrik:/, /1900 bacaan \/ 50000/, /2026-12-02: 8500 bacaan \| 30 tulisan \| 3 pemadaman \| Hosting 20\.0 MB/, /Semakan token Firebase/].forEach((pola) => assert.ok(pola.test(teks), pola + '\n' + teks));
    log.length = 0; p.cache.clear();
    p.ralatMon = { kod: 403, badan: { error: { status: 'PERMISSION_DENIED', message: 'Cloud Monitoring API has not been used in project 1 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/monitoring.googleapis.com/overview?project=1 then retry.' } } };
    p.nilai('statistikUji()');
    assert.ok(/BELUM SEDIA \(kod 403\)/.test(log.join('\n')) && /APA PERLU DIBUAT: Cloud Monitoring API belum dihidupkan/.test(log.join('\n')) && /PAUTAN: https:\/\/console\.developers/.test(log.join('\n')), log.join('\n'));
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
