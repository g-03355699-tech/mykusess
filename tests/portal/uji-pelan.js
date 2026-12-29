/* Pelan sekolah dalam halaman Hubungi Kami (public/pelan.js, public/pelan3d.js): model 3D, ilustrasi, paparan penuh, telefon, BI dan sandaran tanpa WebGL.
 * Portal sebenar dalam pelayar sebenar; Firebase tiruan. Guna: node tests/portal/uji-pelan.js   (tangkapan skrin: tests/out/pelan-*.png) */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');
const { FIRESTORE_TIRUAN } = require('./firestore-tiruan');

const AKAR = path.join(__dirname, '..', '..', 'public'), OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
let lulus = 0; const gagal = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagal.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 6).join('\n      ')); }
}
const tunggu = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Tunggu syarat dipenuhi: WebGL perisian melukis perlahan, jadi tempoh tetap tidak boleh dipercayai. */
async function hingga(syarat, mesej) { for (let i = 0; i < 40; i++) { if (await syarat()) return; await tunggu(200); } assert.fail(mesej); }

(async () => {
  const pelayan = http.createServer((req, res) => {
    let f = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html';
    const p = path.join(AKAR, f);
    if (!p.startsWith(AKAR) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': (JENIS[path.extname(p)] || 'application/octet-stream') + (/\.(css|html|js)$/.test(p) ? '; charset=utf-8' : ''), 'Cache-Control': 'no-store' });
    res.end(f === '/sw.js' ? '/* tiada */' : fs.readFileSync(p));
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;
  // WebGL perisian (SwiftShader): ujian tidak bergantung pada kad grafik
  const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  let browser;
  for (const channel of ['msedge', 'msedge', 'chrome', 'msedge']) { if (!browser) { try { browser = await chromium.launch({ channel, headless: true, args }); } catch (e) { await tunggu(1500); } } }
  if (!browser) throw new Error('Edge/Chrome tidak dapat dibuka');

  async function buka(opts, { tanpaWebGL = false, bahasa = 'ms' } = {}) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur' }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN + FIRESTORE_TIRUAN : '/* tiruan */' }));
    if (process.argv.indexOf('--fon') < 0) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/api\.iconify\.design/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#888" stroke-width="2"/></svg>' }));
    await ctx.route(/(script|maps|www)\.google\.com/, (r) => r.fulfill({ contentType: 'text/html', body: '' }));
    await ctx.addInitScript(`localStorage.setItem('mk_bahasa','${bahasa}');localStorage.setItem('bahasa','${bahasa}');localStorage.setItem('kusess_lang','${bahasa}')`);
    if (tanpaWebGL) await ctx.addInitScript('const g0=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:g0.call(this,t,...a)}');
    const page = await ctx.newPage(); page.ralat = [];
    page.on('pageerror', (e) => page.ralat.push(String(e)));
    await page.goto(asas + '/#hubungi'); await page.waitForSelector('.p3d', { timeout: 15000 });
    await page.evaluate(() => { const e = document.querySelector('.p3d'), h = document.querySelector('header'); scrollTo({ top: e.getBoundingClientRect().top + scrollY - (h ? h.offsetHeight : 0) - 8, behavior: 'instant' }); });
    return page;
  }
  const keadaan = (page) => page.evaluate(async () => (await import('./pelan.js')).semasa().api.keadaan());
  const nampak = (page) => page.locator('.p3d-label').evaluateAll((s) => s.filter((e) => e.style.display !== 'none').length);
  const siap = async (page) => { await page.waitForSelector('.p3d-kanvas canvas', { timeout: 60000 }); await tunggu(4500); };
  const gambar = (page, n) => page.locator('.p3d').screenshot({ path: path.join(OUT, 'pelan-' + n + '.png') });

  const d = await buka({ viewport: { width: 1280, height: 960 } });
  await uji('model 3D dimuat dalam Hubungi Kami, semua lokasi dalam senarai', async () => {
    await siap(d); await gambar(d, 'desktop');
    const k = await keadaan(d); console.log('      ' + JSON.stringify(k));
    assert.ok(k.segi > 5000); assert.strictEqual(await d.locator('.p3d-cari option').count(), 25);
    const n = await nampak(d); console.log('      label ' + n); assert.ok(n > 15);
  });
  await uji('seret memusing model, butang zum mendekatkan, reset mengembalikan paparan', async () => {
    const a = await keadaan(d), b = await d.locator('.p3d-kanvas canvas').boundingBox();
    await d.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await d.mouse.down(); await d.mouse.move(b.x + b.width / 2 + 260, b.y + b.height / 2 + 20, { steps: 8 }); await d.mouse.up(); await tunggu(1200);
    const c = await keadaan(d); assert.ok(Math.hypot(a.kamera[0] - c.kamera[0], a.kamera[2] - c.kamera[2]) > 40, 'tidak berpusing'); await gambar(d, 'pusing');
    await d.click('[data-buat="tambah"]'); await hingga(async () => (await keadaan(d)).jarak < c.jarak * .8, 'tidak mengezum: ' + c.jarak);
    await d.click('[data-buat="semula"]'); await hingga(async () => Math.hypot(...(await keadaan(d)).kamera.map((x, i) => x - a.kamera[i])) < .5, 'reset');
  });
  await uji('nama bangunan: ketukan mendekati bangunan, seretan yang bermula di atasnya memusing model', async () => {
    const b = await d.locator('.p3d-label:not(.titik) span', { hasText: 'Aspuri' }).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, a = await keadaan(d);
    await d.mouse.move(x, y); await d.mouse.down(); await d.mouse.move(x + 200, y, { steps: 6 }); await d.mouse.up();
    await hingga(async () => { const k = await keadaan(d); return k.dipilih < 0 && Math.hypot(a.kamera[0] - k.kamera[0], a.kamera[2] - k.kamera[2]) > 40; }, 'seretan pada label');
    await d.click('[data-buat="semula"]'); await tunggu(2500); await d.mouse.click(x, y); await hingga(async () => (await keadaan(d)).dipilih === 14 && (await keadaan(d)).jarak < 75, 'ketukan pada label');
    await d.click('[data-buat="semula"]'); await tunggu(1500);
  });
  await uji('pilih lokasi mendekati bangunan itu', async () => {
    for (const n of ['Dewan Prima', 'Surau Al-Arif', 'Blok Akademik', 'Aspura', 'Pintu A (Masuk)', 'Taska Guru', 'Padang Hoki']) {
      await d.selectOption('.p3d-cari', { label: n }); await tunggu(1700); await gambar(d, 'fokus-' + n.split(' ')[0].toLowerCase());
      assert.strictEqual(await d.locator('.p3d-label.pilih span').textContent(), n); assert.ok((await keadaan(d)).jarak < 75);
    }
  });
  await uji('paparan penuh dan Escape; nama boleh disorok', async () => {
    await d.click('[data-buat="semula"]'); await tunggu(1400); await d.click('[data-buat="penuh"]'); await tunggu(1200);
    const b = await d.locator('.p3d-kanvas canvas').boundingBox(); assert.ok(b.width > 1200 && b.height > 650, JSON.stringify(b)); await d.screenshot({ path: path.join(OUT, 'pelan-penuh.png') });
    await d.click('[data-buat="label"]'); await tunggu(300); assert.strictEqual(await nampak(d), 0); await d.click('[data-buat="label"]');
    await d.keyboard.press('Escape'); await tunggu(500); assert.ok(!(await d.locator('.p3d.penuh').count()));
  });
  await uji('ilustrasi boleh dizum dan diseret', async () => {
    await d.click('[data-mod="gambar"]'); await tunggu(900); await gambar(d, 'ilustrasi');
    await d.click('[data-buat="tambah"]'); await d.click('[data-buat="tambah"]'); await tunggu(400); const b = await d.locator('.p3d-gambar').boundingBox();
    await d.mouse.move(b.x + 500, b.y + 200); await d.mouse.down(); await d.mouse.move(b.x + 350, b.y + 160, { steps: 5 }); await d.mouse.up();
    const k = await d.evaluate(async () => (await import('./pelan.js')).semasa().gambar.keadaan()); assert.ok(k.z > 2 && k.x < -100, JSON.stringify(k)); await gambar(d, 'ilustrasi-zum'); await d.click('[data-mod="3d"]');
  });
  await uji('keluar ke halaman lain dan kembali: model sama, tiada ralat JS', async () => {
    await d.click('[data-buat="penuh"]'); await d.evaluate(() => setTab('utama')); await tunggu(500);
    assert.ok(!(await d.evaluate(() => document.documentElement.classList.contains('p3d-kunci'))), 'halaman masih terkunci');
    await d.evaluate(() => setTab('hubungi')); await d.waitForSelector('.p3d-kanvas canvas'); assert.strictEqual(await d.locator('.p3d').count(), 1); assert.deepStrictEqual(d.ralat, []);
  });
  await d.context().close();

  const t = await buka({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await uji('telefon: pelan muat, tiada limpahan, paparan penuh', async () => {
    await siap(t); await gambar(t, 'telefon'); assert.ok(await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'limpahan');
    await t.tap('[data-buat="penuh"]'); await tunggu(2500); assert.ok(await t.locator('.p3d-label').evaluateAll((s) => s.every((e) => e.style.display === 'none' || +e.style.zIndex > 0)), 'label di belakang kanvas'); await t.screenshot({ path: path.join(OUT, 'pelan-telefon-penuh.png') }); await t.tap('[data-buat="penuh"]'); assert.deepStrictEqual(t.ralat, []);
  });
  await t.context().close();

  const n = await buka({ viewport: { width: 900, height: 800 } }, { tanpaWebGL: true });
  await uji('tanpa WebGL: ilustrasi dipaparkan secara automatik', async () => {
    await n.waitForSelector('.p3d-gambar:not([hidden]) img', { timeout: 15000 }); assert.ok(await n.locator('[data-mod="3d"]').isDisabled()); await gambar(n, 'tanpa-webgl');
  });
  await n.context().close();

  await browser.close(); pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagal.length + ' gagal'); if (gagal.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
