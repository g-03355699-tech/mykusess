/* Tangkapan skrin portal MyKUSESS untuk slaid pembentangan.
 * public/ dihidang secara tempatan; Firebase tiruan (tests/) dengan jubin SEBENAR yang dibaca daripada Firestore awam (koleksi apps),
 * ikon dan fon sebenar. Pengguna ujian dipaparkan sebagai guru (tiada data peribadi). API Apps Script dipintas: tiada panggilan sebenar.
 * Guna: node pembentangan/tangkap-portal.js */
const path = require('path');
const fs = require('fs');
const http = require('http');
const T = path.join(__dirname, '..', 'tests');
module.paths.push(path.join(T, 'node_modules'));
require(path.join(T, 'pelindung'));
const { chromium } = require('playwright-core');
const { FIREBASE_TIRUAN } = require(path.join(T, 'sidia', 'pelayan'));
const { FIRESTORE_TIRUAN } = require(path.join(T, 'portal', 'firestore-tiruan'));

const AKAR = path.join(__dirname, '..', 'public');
const OUT = path.join(__dirname, 'gambar');
fs.mkdirSync(OUT, { recursive: true });
const CACHE = path.join(__dirname, 'ikon-cache');
fs.mkdirSync(CACHE, { recursive: true });
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.ico': 'image/x-icon', '.ttf': 'font/ttf' };

/** Nilai Firestore REST → nilai JS biasa. */
function nilai(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(nilai);
  if ('mapValue' in v) { const o = {}; Object.entries(v.mapValue.fields || {}).forEach(([k, x]) => { o[k] = nilai(x); }); return o; }
  return null;
}

(async () => {
  const r = await fetch('https://firestore.googleapis.com/v1/projects/mykusess/databases/(default)/documents/apps?pageSize=100');
  const j = await r.json();
  const apps = {};
  (j.documents || []).forEach((d) => { const o = {}; Object.entries(d.fields || {}).forEach(([k, x]) => { o[k] = nilai(x); }); apps[d.name.split('/').pop()] = o; });
  console.log('jubin sebenar:', Object.keys(apps).length);

  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!DOCTYPE html><html><body></body></html>'); return; }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh) || fs.statSync(penuh).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/sw.js') isi = Buffer.from('/* tiada */');
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur' }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (q) => q.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(q.request().url()) ? FIREBASE_TIRUAN + FIRESTORE_TIRUAN : '/* tiruan */' }));
    await ctx.route('https://script.google.com/macros/s/**', (q) => {
      let b = {}; try { b = JSON.parse(q.request().postData() || '{}'); } catch (e) {}
      const data = b.fn === 'peranan' ? { peranan: 'GURU', nama: 'CIKGU CONTOH', sebab: '' } : null;
      q.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, data }) });
    });
    // ikon Iconify (tabler): dibina daripada fail ikon Tabler (unpkg, dicache ke cakera) dengan warna yang diminta, kerana
    // api.iconify.design mengehadkan permintaan (HTTP 429) bagi IP ini
    await ctx.route(/api\.iconify\.design/, async (q) => {
      const u = new URL(q.request().url()), m = /\/tabler\/([a-z0-9-]+)\.svg$/.exec(u.pathname);
      if (!m) return q.fulfill({ status: 404, body: '' });
      const fail = path.join(CACHE, m[1] + '.svg');
      for (let cuba = 0; cuba < 3 && !fs.existsSync(fail); cuba++) {
        try { const r = await fetch('https://unpkg.com/@tabler/icons@3.31.0/icons/outline/' + m[1] + '.svg'); if (r.ok) fs.writeFileSync(fail, await r.text()); }
        catch (e) { await new Promise((ok) => setTimeout(ok, 800)); }
      }
      if (!fs.existsSync(fail)) return q.fulfill({ status: 404, body: '' });
      const warna = u.searchParams.get('color') || 'currentColor';
      q.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' },
        body: fs.readFileSync(fail, 'utf8').replace(/currentColor/g, warna).replace(/class="[^"]*"/, '') });
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    return { ctx, page };
  }
  async function buka(page, emel, hash) {
    await page.goto(asas + '/__kosong');
    await page.evaluate(([a, e]) => {
      localStorage.clear();
      localStorage.setItem('uji_fs', JSON.stringify({ apps: a }));
      if (e) {
        localStorage.setItem('uji_emel', e); localStorage.setItem('uji_fb', e);
        localStorage.setItem('mk_peranan', JSON.stringify({ uid: 'uid-' + e, kump: 'guru', nama: 'CIKGU CONTOH', masa: Date.now() }));
      }
    }, [apps, emel || '']);
    await page.goto(asas + '/' + (hash || ''));
    await page.waitForSelector(hash ? '#app' : '.role-card');
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);                                  // ikon dan fon sebenar
  }
  const ambil = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });

  // komputer: guru dan pelawat
  let k = await konteks({ viewport: { width: 1280, height: 860 } });
  await buka(k.page, 'cikgu.contoh@moe-dl.edu.my');
  await ambil(k.page, 'portal-komputer-guru');
  await buka(k.page, '');
  await ambil(k.page, 'portal-komputer-awam');
  for (const [h, n] of [['#panduan', 'portal-komputer-panduan'], ['#hubungi', 'portal-komputer-hubungi']]) {
    await buka(k.page, '', h); await ambil(k.page, n);
  }
  await k.ctx.close();

  // telefon
  k = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await buka(k.page, 'cikgu.contoh@moe-dl.edu.my');
  await ambil(k.page, 'portal-telefon-guru');
  await ambil(k.page, 'portal-telefon-guru-penuh', true);
  await k.page.locator('.role-card', { hasText: 'Kelasku' }).first().click();
  await k.page.waitForSelector('.pw-kad');
  await k.page.waitForTimeout(1200);
  await ambil(k.page, 'portal-telefon-popup');
  await buka(k.page, '');
  await ambil(k.page, 'portal-telefon-awam');
  for (const [h, n] of [['#hubungi', 'portal-telefon-hubungi'], ['#panduan', 'portal-telefon-panduan']]) {
    await buka(k.page, '', h); await ambil(k.page, n);
  }
  await k.ctx.close();

  // modul awam yang hidup (tanpa log masuk): Takwimku dan ID DELIMa, terus dari mykusess.web.app
  k = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await k.ctx.unroute('https://script.google.com/macros/s/**');
  await k.page.goto('https://mykusess.web.app/takwimku/');
  await k.page.waitForTimeout(6000);
  await ambil(k.page, 'takwimku-hidup-telefon');
  await k.ctx.close();
  await browser.close();
  pelayan.close();
  console.log('siap');
})().catch((e) => { console.error(e); process.exit(1); });
