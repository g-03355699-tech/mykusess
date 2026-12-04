/* Ujian hujung-ke-hujung ID DELIMa: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/delima/index.html)
 * + API sebenar (Delima.gs) di atas Google Sheet & Firebase Auth tiruan; portal dengan Firestore tiruan (lencana jubin).
 * Guna: cd tests && npm install && node delima/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright-core');
const { muatPelayan, isiData, tokenUji } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');
const { FIRESTORE_TIRUAN } = require('../portal/firestore-tiruan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const ADMIN = 'ibrahim.kadri@kusess.edu.my', HAMIDAH = 'g-10000001@moe-dl.edu.my';
const POLA_KL = /^[a-z]{4,8}[1-9]\d{1,5}$/;

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 6).join('\n      ')); }
}

(async () => {
  const p = muatPelayan();
  isiData(p);
  p.jam = '2026-11-30 10:00:00';       // jam pelayan tiruan mesti lebih awal daripada jam sebenar: token tiruan pelayar tamat sejam selepas jam sebenar
  p.sandbox.console = { error() {}, log() {}, warn() {} };
  const tab = (n) => p.ss.sheets[n];
  const barisMohon = () => (tab('Reset DELIMa') ? tab('Reset DELIMa').d.slice(1) : []);

  /* ---- pelayan: public/ + API tiruan ---- */
  const panggilan = [];
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api' && req.method === 'POST') {
      let badan = '';
      req.on('data', (c) => { badan += c; });
      req.on('end', () => {
        try { const j = JSON.parse(badan); panggilan.push(j.fn + (j.idToken ? '+token' : '')); } catch (e) {}
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(p.doPostMentah(badan));
      });
      return;
    }
    if (url.pathname === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><title>kosong</title>'); return; }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    if (fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/delima/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    if (fail === '/sw.js') isi = Buffer.from('/* tiada service worker semasa ujian */');
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;

  let browser;
  for (let cuba = 0; cuba < 3 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', permissions: ['clipboard-read', 'clipboard-write'] }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN + FIRESTORE_TIRUAN : '/* tiruan */' }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    // portal v1.66 menyemak kumpulan pengguna yang log masuk melalui API Jadualku: tiada panggilan ujian boleh sampai ke pelayan sebenar
    await ctx.route('https://script.google.com/macros/s/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, error: 'tiada pelayan dalam ujian' }) }));
    await ctx.route(/api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#888" stroke-width="2"/></svg>' }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    return { ctx, page, ralat };
  }
  const nampak = (page, sel) => page.locator(sel).isVisible();
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const tiadaLimpah = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const tungguMesej = (page, teks, jenis) => page.waitForFunction(([x, j]) => { const m = document.getElementById('mesej'); return new RegExp('\\b' + j + '\\b').test(m.className) && m.textContent.indexOf(x) >= 0; }, [teks, jenis || 'ok']);
  async function isiMurid(page, nama, id, kp) { await page.fill('#bNama', nama); await page.fill('#bId', id); await page.fill('#bKp', kp); }
  async function hantarTunggu(page) { await page.click('#btnHantar'); await page.waitForSelector('#vHasil:not(.tersembunyi)'); return page.textContent('#hKl'); }

  /* ---------------- Borang awam ---------------- */
  console.log('\n== Borang (tanpa log masuk) ==');
  const g = await konteks({ viewport: { width: 1000, height: 900 } });
  await uji('dibuka tanpa log masuk: borang murid dipaparkan serta-merta tanpa memanggil pelayan; tiada tab admin', async () => {
    await g.page.goto(asas + '/delima/');
    await g.page.waitForSelector('#btnHantar');
    assert.strictEqual(await g.page.textContent('#versi'), 'v1.1.0');
    for (const sel of ['#bNama', '#bId', '#bKp', '#btnAdmin']) assert.ok(await nampak(g.page, sel), sel);
    for (const sel of ['#bTel', '#tabModul', '#tabMohon', '#btnKeluar', '#btnSegar', '#vHasil']) assert.ok(!(await nampak(g.page, sel)), sel);
    assert.deepStrictEqual(panggilan, []);
    await tangkap(g.page, 'delima-01-borang-murid', true);
  });
  await uji('nama ditaip menjadi huruf besar; medan kosong dan ID bukan @moe-dl.edu.my ditandakan tanpa memanggil pelayan', async () => {
    await g.page.click('#btnHantar');
    assert.deepStrictEqual(await g.page.$$eval('.ralat-medan:not(.tersembunyi)', (x) => x.map((e) => e.id)), ['rNama', 'rId', 'rKp']);
    assert.strictEqual(await g.page.evaluate(() => document.activeElement.id), 'bNama');
    await g.page.locator('#bNama').pressSequentially('ahmad bin ali');
    assert.strictEqual(await g.page.inputValue('#bNama'), 'AHMAD BIN ALI');
    await g.page.fill('#bId', 'ahmad@gmail.com'); await g.page.fill('#bKp', '130101101231');
    await g.page.click('#btnHantar');
    assert.deepStrictEqual(await g.page.$$eval('.ralat-medan:not(.tersembunyi)', (x) => x.map((e) => e.textContent)), ['ID DELIMa mesti berakhir dengan @moe-dl.edu.my.']);
    assert.deepStrictEqual(panggilan, []);
  });
  await uji('maklumat tidak sepadan: mesej jelas, borang kekal terisi, tiada kata laluan', async () => {
    await isiMurid(g.page, 'AHMAD BIN ALI', 'm-1000001@moe-dl.edu.my', '130101101299');
    await g.page.click('#btnHantar');
    await tungguMesej(g.page, 'Maklumat yang diisi tidak sepadan dengan rekod sekolah', 'ralat');
    assert.ok(!/TIDAK_SEPADAN/.test(await g.page.textContent('#mesej')));
    assert.deepStrictEqual([await g.page.inputValue('#bNama'), await nampak(g.page, '#vHasil'), barisMohon().length], ['AHMAD BIN ALI', false, 0]);
    assert.deepStrictEqual(panggilan, ['mohon']);                      // borang awam tidak membawa token
    await tangkap(g.page, 'delima-02-tidak-sepadan');
  });
  let klAhmad = '';
  await uji('maklumat sepadan: kata laluan sementara dipaparkan dengan peringatan simpan dan makluman reset manual; Selesai hanya aktif selepas ditanda', async () => {
    await g.page.fill('#bKp', '130101-10-1231');
    klAhmad = await hantarTunggu(g.page);
    assert.ok(POLA_KL.test(klAhmad) && klAhmad.length >= 8 && klAhmad.length <= 12, klAhmad);
    assert.deepStrictEqual([await g.page.textContent('#hTajuk'), await g.page.textContent('#hId'), await nampak(g.page, '#vBorang')], ['Maklumat sepadan', 'm-1000001@moe-dl.edu.my', false]);
    const teks = await g.page.textContent('#vHasil');
    assert.ok(/Ingat dan simpan kata laluan ini sekarang/.test(teks) && /menetapkannya secara manual/.test(teks) && /mengambil sedikit masa/.test(teks) && /belum bertukar/.test(teks));
    assert.strictEqual(await g.page.isDisabled('#btnTamat'), true);
    assert.deepStrictEqual(barisMohon().map((r) => [r[2], r[3], r[4], r[5], r[6], r[7]]), [['Murid', 'AHMAD BIN ALI', 'm-1000001@moe-dl.edu.my', 'T1 BERLIAN', klAhmad, 'Menunggu']]);
    await g.page.click('#btnSalinKl');
    assert.strictEqual(await g.page.evaluate(() => navigator.clipboard.readText()), klAhmad);
    await tangkap(g.page, 'delima-03-kata-laluan', true);
  });
  await uji('Selesai: kata laluan dan borang dikosongkan daripada skrin; tiada apa-apa disimpan dalam peranti', async () => {
    await g.page.check('#hSimpan');
    await g.page.click('#btnTamat');
    assert.deepStrictEqual([await nampak(g.page, '#vHasil'), await g.page.inputValue('#bNama'), await g.page.inputValue('#bId'), await g.page.inputValue('#bKp'), await g.page.textContent('#hKl')], [false, '', '', '', '']);
    const simpan = await g.page.evaluate(() => JSON.stringify([Object.keys(localStorage), Object.keys(sessionStorage)]));
    assert.ok(simpan.indexOf(klAhmad) < 0 && !/delima|1000001/i.test(simpan), simpan);
  });
  await uji('permohonan berulang semasa menunggu: kata laluan yang sama dipaparkan semula ("masih menunggu"), tiada baris baharu', async () => {
    await isiMurid(g.page, 'ahmad  bin ali', 'M-1000001', '130101101231');
    assert.strictEqual(await hantarTunggu(g.page), klAhmad);
    assert.strictEqual(await g.page.textContent('#hTajuk'), 'Permohonan anda masih menunggu');
    assert.ok(/Dihantar pada 30 Nov 2026, 10:00 pagi/.test(await g.page.textContent('#hSub')));
    assert.strictEqual(barisMohon().length, 1);
    await g.page.check('#hSimpan'); await g.page.click('#btnTamat');
  });
  await uji('guru: hanya ID DELIMa dan nombor telefon diminta; nombor salah ditolak; nombor betul → kata laluan sementara', async () => {
    await g.page.click('#segGuru');
    for (const sel of ['#bNama', '#bKp']) assert.ok(!(await nampak(g.page, sel)), sel);
    assert.ok(await nampak(g.page, '#bTel'));
    assert.strictEqual(await g.page.getAttribute('#bId', 'placeholder'), 'g-12345678@moe-dl.edu.my');
    await g.page.fill('#bId', HAMIDAH); await g.page.fill('#bTel', '012-999 0000');
    await tangkap(g.page, 'delima-04-borang-guru', true);
    await g.page.click('#btnHantar');
    await tungguMesej(g.page, 'Semak ID DELIMa dan nombor telefon yang didaftarkan dengan sekolah', 'ralat');
    await g.page.fill('#bTel', '012-345 6701');
    const kl = await hantarTunggu(g.page);
    assert.ok(POLA_KL.test(kl));
    assert.deepStrictEqual(barisMohon().map((r) => [r[2], r[3], r[7]]), [['Murid', 'AHMAD BIN ALI', 'Menunggu'], ['Guru', 'NOR HAMIDAH BINTI AHMAD', 'Menunggu']]);
    assert.ok(!/HAMIDAH/.test(await g.page.textContent('#vHasil')), 'nama daripada rekod tidak dipaparkan kepada pemohon');
    await g.page.check('#hSimpan'); await g.page.click('#btnTamat');
    assert.ok(panggilan.every((x) => x === 'mohon'), panggilan.join());
  });

  /* ---------------- Admin ---------------- */
  console.log('\n== Admin MyKUSESS: permohonan ==');
  const logMasuk = async (page, emel) => { await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel); await page.click('#btnAdmin'); };
  await uji('guru yang log masuk bukan admin: borang sahaja, tiada senarai permohonan', async () => {
    await logMasuk(g.page, HAMIDAH);
    await g.page.waitForSelector('#akaunNota:not(.tersembunyi)');
    assert.ok(/bukan admin MyKUSESS/.test(await g.page.textContent('#akaunNota')));
    for (const sel of ['#tabModul', '#tabMohon', '#btnSegar']) assert.ok(!(await nampak(g.page, sel)), sel);
    assert.ok(await nampak(g.page, '#btnKeluar') && await nampak(g.page, '#btnHantar'));
    await g.page.click('#btnKeluar');
    await g.page.waitForSelector('#btnAdmin');
  });
  await uji('admin log masuk: terus ke tab Permohonan dengan dua permohonan menunggu (paling lama dahulu), kata laluan sementara dan butang Salin', async () => {
    await logMasuk(g.page, ADMIN);
    await g.page.waitForSelector('#aMenunggu .mohon');
    assert.deepStrictEqual([await g.page.textContent('#bilTab'), await g.page.textContent('#aBil'), await nampak(g.page, '#tabBorang')], ['2', '2 permohonan', false]);
    assert.deepStrictEqual(await g.page.$$eval('#aMenunggu .mohon', (x) => x.map((m) => [m.querySelector('.nm').textContent.trim(), m.querySelector('.sub').textContent.trim()])),
      [['AHMAD BIN ALI Murid', 'T1 BERLIAN · Dimohon 30 Nov 2026, 10:00 pagi'], ['NOR HAMIDAH BINTI AHMAD Guru', 'Dimohon 30 Nov 2026, 10:00 pagi']]);
    assert.strictEqual(await g.page.textContent('#aMenunggu .mohon:first-child .salin-baris:nth-of-type(4) b'), klAhmad);
    await g.page.click('#aMenunggu .mohon:first-child [data-salin="' + klAhmad + '"]');
    assert.strictEqual(await g.page.evaluate(() => navigator.clipboard.readText()), klAhmad);
    await g.page.waitForTimeout(1700);
    await tangkap(g.page, 'delima-05-admin-permohonan', true);
  });
  await uji('Tandakan selesai: pengesahan dahulu; permohonan berpindah ke "Selesai dan ditolak"; kata laluan dipadam daripada Sheet', async () => {
    p.jam = '2026-11-30 14:30:00';
    await g.page.click('#aMenunggu .mohon:first-child [data-selesai]');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/m-1000001@moe-dl\.edu\.my/.test(await g.page.textContent('#sahIsi')));
    await tangkap(g.page, 'delima-06-admin-sahkan');
    await g.page.click('#sahBatal');
    assert.strictEqual(barisMohon()[0][7], 'Menunggu');
    await g.page.click('#aMenunggu .mohon:first-child [data-selesai]');
    await g.page.fill('#sahCatatan', 'Direset dalam konsol');
    await g.page.click('#sahOk');
    await tungguMesej(g.page, 'Ditandakan selesai: AHMAD BIN ALI');
    assert.deepStrictEqual(barisMohon()[0].slice(6), ['', 'Selesai', '2026-11-30 14:30:00', ADMIN, 'Direset dalam konsol']);
    assert.deepStrictEqual([await g.page.locator('#aMenunggu .mohon').count(), await g.page.textContent('#bilTab')], [1, '1']);
    await g.page.click('#aLamaLipat summary');
    const lama = await g.page.textContent('#aLama');
    assert.ok(/AHMAD BIN ALI\s*Selesai/.test(lama) && /selesai 30 Nov 2026, 2:30 petang oleh ibrahim\.kadri@kusess\.edu\.my · Direset dalam konsol/.test(lama), lama);
    assert.ok(lama.indexOf(klAhmad) < 0);
  });
  await uji('Tolak dengan sebab; senarai menunggu kosong; lencana tab hilang', async () => {
    await g.page.click('#aMenunggu .mohon [data-tolak]');
    await g.page.fill('#sahCatatan', 'Guru sudah ingat kata laluan');
    await g.page.click('#sahOk');
    await tungguMesej(g.page, 'Permohonan ditolak: NOR HAMIDAH BINTI AHMAD');
    assert.deepStrictEqual([barisMohon()[1][6], barisMohon()[1][7], barisMohon()[1][10]], ['', 'Ditolak', 'Guru sudah ingat kata laluan']);
    assert.ok(/Tiada permohonan yang menunggu/.test(await g.page.textContent('#aMenunggu')) && !(await nampak(g.page, '#bilTab')));
    await tangkap(g.page, 'delima-07-admin-selesai', true);
  });
  await uji('admin masih boleh menggunakan borang (tab Borang); log keluar mengosongkan senarai daripada skrin', async () => {
    await g.page.click('#tabModul [data-tab="Borang"]');
    assert.ok(await nampak(g.page, '#btnHantar'));
    await g.page.click('#btnKeluar');
    await g.page.waitForSelector('#btnAdmin');
    assert.deepStrictEqual([await nampak(g.page, '#tabModul'), await g.page.innerHTML('#aMenunggu'), await g.page.innerHTML('#aLama')], [false, '', '']);
  });
  await uji('tiada ralat JavaScript (komputer)', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  /* ---------------- Telefon ---------------- */
  console.log('\n== Telefon (390 px) ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  let klSiti = '';
  await uji('telefon: borang muat tanpa limpah; medan dan butang ≥ 44 px; papan kekunci yang sesuai', async () => {
    await t.page.goto(asas + '/delima/');
    await t.page.waitForSelector('#btnHantar');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    assert.ok(await t.page.$$eval('#bNama, #bId, #bKp, #btnHantar, #segMurid, #segGuru, #btnAdmin', (x) => x.every((e) => e.getBoundingClientRect().height >= 44)));
    assert.deepStrictEqual([await t.page.getAttribute('#bKp', 'inputmode'), await t.page.getAttribute('#bId', 'inputmode'), await t.page.getAttribute('#bNama', 'autocapitalize')], ['numeric', 'email', 'characters']);
    await tangkap(t.page, 'delima-08-telefon-borang', true);
  });
  await uji('telefon: kata laluan sementara muat dalam kotak; tiada limpah', async () => {
    await isiMurid(t.page, 'Siti Aisyah bt Omar', 'm-1000002', '130202101232');
    klSiti = await hantarTunggu(t.page);
    assert.ok(POLA_KL.test(klSiti));
    assert.strictEqual(await tiadaLimpah(t.page), true);
    assert.ok(await t.page.$eval('#hKl', (e) => e.getBoundingClientRect().right <= e.closest('.kl-kotak').getBoundingClientRect().right && e.getBoundingClientRect().height < 60), 'kata laluan pada satu baris');
    assert.ok(await t.page.$$eval('#btnSalinKl, #btnTamat, .semak-kotak', (x) => x.every((e) => e.getBoundingClientRect().height >= 44)));
    await tangkap(t.page, 'delima-09-telefon-kata-laluan', true);
    await t.page.check('#hSimpan'); await t.page.click('#btnTamat');
  });
  await uji('telefon (admin): senarai permohonan muat tanpa limpah; butang ≥ 44 px', async () => {
    await logMasuk(t.page, ADMIN);
    await t.page.waitForSelector('#aMenunggu .mohon');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    assert.ok(await t.page.$$eval('#aMenunggu .btn, #aMenunggu .btn-salin, #tabModul button', (x) => x.every((e) => e.getBoundingClientRect().height >= 44)));
    await tangkap(t.page, 'delima-10-telefon-admin', true);
    await t.page.click('#btnKeluar');
    await t.page.waitForSelector('#btnAdmin');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin ID DELIMa dan lencana admin ==');
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  const jubinDelima = (page) => page.locator('.role-grid .role-card', { has: page.locator('.role-name', { hasText: /^ID DELIMa$/ }) });
  async function bukaPortal(page, emel) {
    await page.goto(asas + '/__kosong');
    await page.evaluate((e) => { localStorage.clear(); if (e) { localStorage.setItem('uji_emel', e); localStorage.setItem('uji_fb', e); } }, emel || '');
    await page.goto(asas + '/');
    await page.waitForSelector('.role-card');
  }
  await uji('orang awam: jubin ID DELIMa tanpa lencana; popup penerangan → Masuk membuka /delima/; pelayan tidak dipanggil oleh portal', async () => {
    panggilan.length = 0;
    await bukaPortal(m.page, '');
    assert.strictEqual(await jubinDelima(m.page).locator('.role-notis').count(), 0);
    await jubinDelima(m.page).click();
    assert.ok(/lupa kata laluan ID DELIMa/i.test(await m.page.textContent('.pw-kad .pw-penerangan')));          // teks diringkaskan dalam v1.49.1 (huruf besar L)
    const masukBtn = m.page.locator('.pw-kad a.btn-masuk');
    assert.strictEqual(await masukBtn.getAttribute('href'), 'delima/');
    await m.page.waitForTimeout(450);
    await tangkap(m.page, 'delima-11-portal-jubin');
    await masukBtn.click();
    await m.page.waitForURL('**/delima/');
    await m.page.waitForSelector('#btnHantar');
    assert.deepStrictEqual(panggilan, []);
  });
  await uji('admin: lencana pada jubin = bilangan permohonan yang menunggu (1: Siti); guru bukan admin tidak melihat lencana', async () => {
    await bukaPortal(m.page, ADMIN);
    await m.page.waitForSelector('.role-grid .role-notis');
    assert.strictEqual(await jubinDelima(m.page).locator('.role-notis').textContent(), '1');
    assert.strictEqual(await m.page.locator('.role-grid .role-notis').count(), 1);
    assert.deepStrictEqual(panggilan, ['bilMenunggu+token']);
    assert.strictEqual(await tiadaLimpah(m.page), true);
    await tangkap(m.page, 'delima-12-portal-lencana');
    panggilan.length = 0;
    await bukaPortal(m.page, HAMIDAH);
    await m.page.waitForTimeout(600);
    assert.deepStrictEqual([await m.page.locator('.role-notis').count(), panggilan], [0, []]);
  });
  await uji('admin menekan jubin berlencana → Masuk → terus ke senarai permohonan; selepas selesai lencana hilang', async () => {
    await bukaPortal(m.page, ADMIN);
    await m.page.waitForSelector('.role-grid .role-notis');
    await jubinDelima(m.page).click();
    await m.page.locator('.pw-kad a.btn-masuk').click();
    await m.page.waitForSelector('#aMenunggu .mohon');
    assert.ok(/SITI AISYAH BINTI OMAR/.test(await m.page.textContent('#aMenunggu')));
    p.panggil(tokenUji(ADMIN), 'selesai', p.panggil(tokenUji(ADMIN), 'senarai').menunggu[0].id);
    await bukaPortal(m.page, ADMIN);
    await m.page.waitForFunction(() => state.notis && state.notis.delima === 0);
    assert.strictEqual(await m.page.locator('.role-notis').count(), 0);
    assert.ok(await jubinDelima(m.page).locator('.role-baru').count() === 1, 'lencana BARU kembali apabila tiada yang menunggu');
  });
  await uji('Admin → Jubin: jubin ID DELIMa tiada dalam Firestore → "Tambah jubin ID DELIMa" menambahnya dan halaman utama memaparkannya', async () => {
    const LALAI = vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;APPS_LALAI'), apps = {};
    LALAI.filter((a) => a.id !== 'delima').forEach((a) => { const x = JSON.parse(JSON.stringify(a)); delete x.id; apps[a.id] = x; });
    await m.page.goto(asas + '/__kosong');
    await m.page.evaluate(([a, e]) => { localStorage.clear(); localStorage.setItem('uji_fs', JSON.stringify({ apps: a })); localStorage.setItem('uji_emel', e); localStorage.setItem('uji_fb', e); }, [apps, ADMIN]);
    panggilan.length = 0;
    await m.page.goto(asas + '/');
    await m.page.waitForFunction(() => state.sumberJubin === 'firestore');
    assert.strictEqual(await jubinDelima(m.page).count(), 0);
    await m.page.click('.tab-btn:has-text("Admin")');
    await m.page.waitForSelector('#adminIsi .adm-row');
    await m.page.click('#adminIsi .note-line button:has-text("Tambah jubin ID DELIMa")');
    await m.page.waitForFunction(() => state.apps.some((a) => a.id === 'delima'));
    const d = await m.page.evaluate(() => JSON.parse(localStorage.getItem('uji_fs')).apps.delima);
    assert.deepStrictEqual([d.nama, d.url, d.aktif, d.ikon, d.warna], ['ID DELIMa', 'delima/', true, 'key', '#BE185D']);
    assert.deepStrictEqual(panggilan, [], 'tanpa jubin ID DELIMa, portal tidak memanggil API itu');
    await m.page.click('.tab-btn:has-text("Utama")');
    assert.strictEqual(await jubinDelima(m.page).count(), 1);
  });
  await uji('tiada ralat JavaScript (portal)', async () => assert.deepStrictEqual(m.ralat, []));
  await m.ctx.close();

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
