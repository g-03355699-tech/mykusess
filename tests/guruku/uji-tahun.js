/* Ujian pelayar Guruku V1.60: Sediakan tahun baharu (admin), minggu berbilang tahun dan giliran kumpulan, dengan Firebase tiruan.
 *   node tests/guruku/uji-tahun.js                      → public/guruku/
 *   node tests/guruku/uji-tahun.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { pasang } = require('./firebase-tiruan');
const AKAR = path.resolve(path.join(__dirname, '..', '..'), process.argv[2] || path.join('public', 'guruku')), OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
let lulus = 0; const gagalList = [];
async function uji(nama, fn) { try { await fn(); lulus++; console.log('  ok  ' + nama); } catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); } }
const orang = (uid, nama, role) => ({ uid, email: uid + '@kusess.edu.my', displayName: nama, role });
const ADMIN = orang('admin1', 'IBRAHIM BIN KADRI', 'admin'), KETUA = orang('ketua1', 'HASLINDA BINTI YUSOFF', 'ketua'), GURU = orang('guru1', 'AZIZAH BINTI ALI', 'guru');
const STAF = { s1: ['HASLINDA BINTI YUSOFF', 'ketua'], s2: ['NOR HAMIDAH BINTI AHMAD', 'guru'], s3: ['AZIZAH BINTI ALI', 'guru'], s4: ['NOR ALWANI BINTI SULAIMAN', 'guru'], s5: ['IBRAHIM BIN KADRI', 'admin'], s6: ['K.R.W. SHYLAJA A/P S.D. WILLIAM', 'guru'] };
function data() {
  const d = { 'meta/dataVersion': {}, 'classes/c1': { name: 'T1 Berlian' }, 'reasons/r1': { text: 'Sakit', order: 1 },
    'weeks/a': { week: 1, mondayDate: '2026-01-12' }, 'weeks/b': { week: 2, mondayDate: '2026-01-19' }, 'weeks/c': { week: 43, mondayDate: '2026-11-23' },
    'dutySettings/2026': { tugasan: ['KLINIK PAGI', 'KEHADIRAN', 'TUGAS KHAS'], catatan: 'Catatan 2026', notaKaki: 'Nota 2026' },
    'dutyRoster/2026_1': { tahun: 2026, minggu: 1, mondayDate: '2026-01-12', days: { '2026-01-12': [{ guru: 'AZIZAH BINTI ALI', tugasan: 'KEHADIRAN' }] }, threeK: {}, cuti: [], tidakHadir: {} },
    'threeK/2026_1_T1': { tingkatan: 'T1', minggu: 1, tahun: 2026, tarikhSemakan: '2026-01-14', guruBertugas: 'AZIZAH BINTI ALI', rubrik: 2, scores: { c1: { item1: 40, item2: 30, item3: 9, jumlah: 79 } } } };
  [ADMIN, KETUA, GURU].forEach((u) => { d['users/' + u.uid] = { name: u.displayName, email: u.email, role: u.role }; });
  Object.keys(STAF).forEach((id) => { d['staff/' + id] = { name: STAF[id][0], role: STAF[id][1], emails: [] }; });
  d['emailRoles/' + KETUA.email] = { staffId: 's1', role: 'ketua', name: KETUA.displayName }; d['emailRoles/' + GURU.email] = { staffId: 's3', role: 'guru', name: GURU.displayName };
  return d;
}
const SENARAI = ['Kumpulan 1 | Haslinda binti Yusoff | AZIZAH BINTI ALI; GURU TIADA', 'Kumpulan 2 | NOR HAMIDAH BINTI AHMAD | NOR AL WANI BINTI SULAIMAN; K.R.W. SHYLAJA A/P S.D. WILLIAM; IBRAHIM BIN KADRI',
  'Minggu 1 | 4/1/2027 | Kumpulan 1 | Penolong Kanan', 'Minggu 2 | 11/1/2027 | Kumpulan 2 | Penolong Kanan HEM', 'Minggu 6 | 8/2/2027 | Cuti | Awal Ramadan', 'Minggu 7 | 2027-02-15 | Kumpulan 1'].join('\n');

(async () => {
  const pelayan = http.createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (laluan === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<title>kosong</title>'); }
    const fail = path.join(AKAR, laluan === '/' ? 'index.html' : laluan);
    if (!fail.startsWith(AKAR) || !fs.existsSync(fail) || fs.statSync(fail).isDirectory()) { res.writeHead(404); return res.end('tiada'); }
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(fail)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(fs.readFileSync(fail));
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;
  let browser; for (let i = 0; i < 3 && !browser; i++) { try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); } catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); } }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await pasang(ctx);
  const page = await ctx.newPage(); page.setDefaultTimeout(9000);
  await page.clock.setFixedTime(new Date('2026-12-30T10:00:00+08:00'));          // cuti akhir tahun: minggu 2026 sudah tamat
  const ralat = [], dialog = []; page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); });
  page.on('dialog', (d) => { dialog.push(d.message()); d.accept(); });
  const isi = async (d) => { await page.goto(asas + '/__kosong'); await page.evaluate((x) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('uji_gfs', JSON.stringify(x)); }, d); };
  const masuk = async (u, laluan) => { await page.goto(asas + '/__kosong'); await page.evaluate((x) => localStorage.setItem('uji_guser', JSON.stringify(x)), u); await page.goto(asas + '/' + laluan); };
  const fsSemua = () => page.evaluate(() => JSON.parse(localStorage.getItem('uji_gfs')));
  const tangkap = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const muat = async (n) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n + ' melimpah');
  const nilai = (s) => page.$$eval(s + ' option', (x) => x.map((o) => o.textContent.trim()));
  console.log('\n== Guruku: tahun baharu (' + path.relative(path.join(__dirname, '..', '..'), AKAR) + ') ==');
  const asal = data(); await isi(asal);

  await uji('satu tahun sahaja: tiada pilihan tahun; senarai minggu seperti biasa', async () => {
    await masuk(GURU, 'guru.html?tab=jadual'); await page.click('.tab-btn[data-tab="jadual"]'); await page.waitForFunction(() => document.querySelectorAll('#jadual-week option').length === 3);
    assert.strictEqual(await page.locator('.pilih-tahun').count(), 0); await page.selectOption('#jadual-week', '1'); await page.waitForSelector('.jadual-day'); assert.strictEqual(await page.locator('#giliran-tahun').count(), 0);
  });
  await uji('admin: senarai yang salah menghalang simpanan dan tiada apa-apa ditulis', async () => {
    await masuk(ADMIN, 'admin.html'); await page.click('.tab-btn[data-tab="minggu"]'); await page.waitForSelector('.minggu-tahun .list-row');
    await page.fill('#tb-teks', 'Kumpulan 1 | ORANG LUAR | AZIZAH BINTI ALI\nMinggu 1 | 5/1/2027 | Kumpulan 1\nMinggu 2 | 11/1/2027 | Kumpulan 9\nMinggu 2 | 18/1/2027 | Cuti\nMinggu 3 | 3/1/2028 | Cuti\nentah'); await page.click('#btn-tb-semak'); await page.waitForSelector('#tb-hasil .avail-warning');
    const t = await page.innerText('#tb-hasil'); [/ketua "ORANG LUAR" tiada/, /bukan hari Isnin/, /Kumpulan 9 tiada dalam senarai/, /Minggu 2 disenaraikan dua kali/, /satu tahun/, /mesti bermula dengan/].forEach((r) => assert.ok(r.test(t), r + ' :: ' + t));
    assert.strictEqual(await page.locator('#btn-tb-simpan').count(), 0); assert.deepStrictEqual(Object.keys(await fsSemua()).filter((k) => /^(weeks|duty)/.test(k)).sort(), Object.keys(asal).filter((k) => /^(weeks|duty)/.test(k)).sort());
  });
  await uji('admin: senarai yang betul → nama dipadankan, amaran dipaparkan, minggu + kumpulan + giliran 2027 disimpan; rekod 2026 tidak berubah', async () => {
    await page.fill('#tb-teks', SENARAI); assert.strictEqual(await page.innerText('#tb-hasil'), ''); await page.click('#btn-tb-semak'); await page.waitForSelector('#btn-tb-simpan'); const t = await page.innerText('#tb-hasil');
    [/TIADA dalam Senarai Guru, ditinggalkan daripada Kumpulan 1: GURU TIADA/, /Ejaan berbeza: NOR AL WANI BINTI SULAIMAN → NOR ALWANI/, /NOR HAMIDAH BINTI AHMAD belum ada peranan Ketua GB/, /2 kumpulan/, /4 minggu · 2027/].forEach((r) => assert.ok(r.test(t), r + ' :: ' + t)); await muat('semakan'); await tangkap('guruku-30-tahun-semak');
    await page.click('#btn-tb-simpan'); await page.waitForSelector('.tb-siap'); const d = await fsSemua();
    Object.keys(asal).filter((k) => /2026|^weeks/.test(k)).forEach((k) => assert.deepStrictEqual(d[k], asal[k], k));
    assert.deepStrictEqual([d['weeks/2027_1'], d['dutyTeams/2027_s1'].members, d['dutyTeams/2027_s2'].members, d['dutyTeams/2027_s1'].name], [{ week: 1, mondayDate: '2027-01-04' }, ['s1', 's3'], ['s2', 's4', 's6', 's5'], 'Kumpulan 1']);
    assert.deepStrictEqual([d['dutySettings/2027'].tugasan, d['dutySettings/2027'].catatan, d['dutySettings/2027'].giliran.map((g) => [g.minggu, g.teamId, g.cuti])], [asal['dutySettings/2026'].tugasan, 'Catatan 2026', [[1, '2027_s1', false], [2, '2027_s2', false], [6, null, true], [7, '2027_s1', false]]]);
    assert.ok(d['meta/dataVersion'].weeks, 'versi cache minggu tidak dinaikkan'); assert.deepStrictEqual(await page.$$eval('.minggu-tahun summary', (x) => x.map((s) => s.textContent.trim())), ['2027 (4 minggu)', '2026 (3 minggu)']);
  });
  await uji('dijalankan semula: tiada minggu berganda, pengecualian tugasan kumpulan kekal', async () => {
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('uji_gfs')); d['dutyTeams/2027_s1'].tidakBoleh = { s3: ['KEHADIRAN'] }; localStorage.setItem('uji_gfs', JSON.stringify(d)); });
    await page.fill('#tb-teks', SENARAI.replace('Minggu 7 | 2027-02-15', 'Minggu 7 | 22/2/2027')); await page.click('#btn-tb-semak'); await page.click('#btn-tb-simpan'); await page.waitForSelector('.tb-siap'); const d = await fsSemua();
    assert.deepStrictEqual([Object.keys(d).filter((k) => /^weeks/.test(k)).length, d['weeks/2027_7'].mondayDate, d['dutyTeams/2027_s1'].tidakBoleh], [7, '2027-02-22', { s3: ['KEHADIRAN'] }]);
  });
  await uji('guru: tahun bertukar sendiri kepada 2027; giliran minggu, ahli dan giliran setahun; pilih 2026 membuka rekod lama', async () => {
    await masuk(GURU, 'guru.html?tab=jadual'); await page.waitForSelector('#giliran-minggu'); assert.deepStrictEqual([await page.inputValue('#jadual-week'), (await nilai('#jadual-week')).length, await nilai('#tab-jadual .pilih-tahun')], ['1', 4, ['Tahun 2026', 'Tahun 2027']]);
    const t = await page.innerText('#jadual-view'); assert.ok(/Kumpulan 1 · Pentadbir bertugas: Penolong Kanan[\s\S]*AZIZAH BINTI ALI[\s\S]*Giliran kumpulan 2027[\s\S]*giliran anda: M1, M7/.test(t), t); await page.click('#giliran-tahun summary'); await muat('giliran'); await tangkap('guruku-31-guru-giliran');
    await page.selectOption('#jadual-week', '6'); await page.waitForFunction(() => /Cuti — Awal Ramadan/.test(document.querySelector('#giliran-minggu')?.innerText || '')); assert.ok(!/belum disusun/.test(await page.innerText('#giliran-minggu')));
    await page.selectOption('#tab-jadual .pilih-tahun', '2026'); await page.waitForFunction(() => document.querySelector('#jadual-week')?.options.length === 3); assert.strictEqual(await page.locator('.tab-btn.active').getAttribute('data-tab'), 'jadual');
    await page.selectOption('#jadual-week', '1'); await page.waitForSelector('.jadual-day'); assert.ok(/KEHADIRAN/.test(await page.innerText('#jadual-view')));
  });
  await uji('Program 3K dan Laporan: minggu 1 tahun 2026 dan 2027 tidak bercampur; kod minggu mengikut tarikh laporan', async () => {
    await page.click('.tab-btn[data-tab="3k"]'); await page.click('#threek-seg .seg-btn[data-pane="semakan"]'); await page.selectOption('#threek-minggu', '1'); await page.selectOption('#threek-tingkatan', 'T1'); await page.waitForFunction(() => /sedia ada/i.test(document.querySelector('#threek-status-line').textContent));
    await page.evaluate(() => sessionStorage.clear()); await masuk(GURU, 'guru.html?tab=3k'); await page.click('#threek-seg .seg-btn[data-pane="semakan"]'); await page.waitForFunction(() => document.querySelectorAll('#threek-minggu option').length === 4); await page.selectOption('#threek-minggu', '1'); await page.selectOption('#threek-tingkatan', 'T1');
    await page.waitForFunction(() => document.querySelector('#threek-status-line').textContent !== '' && document.querySelector('#threek-results .threek-table')); assert.ok(!/sedia ada/i.test(await page.textContent('#threek-status-line')), await page.textContent('#threek-status-line'));
    const kod = async (t) => { await page.evaluate((x) => { const e = document.querySelector('#report-date'); e.value = x; e.dispatchEvent(new Event('change')); }, t); return page.inputValue('#pdf-week-code'); }; assert.deepStrictEqual([await kod('2026-01-14'), await kod('2027-01-06')], ['M01/2026', 'M01/2027']);
  });
  await uji('Ketua: kumpulan dipilih mengikut giliran, minggu cuti bertanda Cuti, simpan jadual dan tetapan tidak membuang giliran', async () => {
    await masuk(KETUA, 'ketua.html'); await page.waitForFunction(() => /Giliran minggu 1: Kumpulan 1/.test(document.querySelector('#roster-giliran')?.textContent || '')); await page.waitForFunction(() => document.querySelector('#roster-team').value === '2027_s1'); await tangkap('guruku-32-ketua-giliran'); await muat('ketua');
    await page.selectOption('#roster-week', '2'); await page.waitForFunction(() => document.querySelector('#roster-team').value === '2027_s2'); await page.selectOption('#roster-week', '6'); await page.waitForFunction(() => document.querySelectorAll('.duty-cuti:checked').length === 5);
    await page.selectOption('#roster-week', '1'); await page.waitForFunction(() => document.querySelector('#roster-team').value === '2027_s1' && !document.querySelector('.duty-cuti:checked')); await page.click('#btn-roster-auto'); await page.waitForSelector('.duty-row'); await page.click('#btn-roster-save'); await page.waitForFunction(() => /Disimpan pada/.test(document.querySelector('#roster-status').textContent));
    await page.click('.tab-btn[data-tab="tetapan"]'); assert.strictEqual(await page.inputValue('#settings-year'), '2027'); await page.click('#btn-settings-save'); await page.waitForTimeout(200); const d = await fsSemua();
    assert.deepStrictEqual([d['dutyRoster/2027_1'].teamId, d['dutyRoster/2027_1'].mondayDate, d['dutySettings/2027'].giliran.length, d['dutyRoster/2026_1']], ['2027_s1', '2027-01-04', 4, asal['dutyRoster/2026_1']]); assert.strictEqual(d['publicDuty/2027-01-04'].kumpulan, 'Kumpulan 1');
  });
  await uji('Dashboard: pilihan tahun pada Program 3K; tiada ralat JavaScript', async () => { await masuk(GURU, 'index.html'); await page.waitForFunction(() => document.querySelectorAll('#threek-week-select option').length === 4); assert.strictEqual(await page.locator('#pane-threek .pilih-tahun').count(), 1); assert.deepStrictEqual(ralat, []); });

  await browser.close(); pelayan.close(); console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal'); process.exit(gagalList.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
