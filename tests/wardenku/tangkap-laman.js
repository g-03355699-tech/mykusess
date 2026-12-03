/* Tangkapan skrin pratonton Wardenku dengan fon Poppins sebenar dan ikon Tabler sebenar (bukan tiruan seperti dalam uji-terus.js).
 * Firebase tetap tiruan; koleksi `schedules` diisi daripada jadual awam sebenar (label dan tarikh sahaja) yang dibaca sekali
 * melalui Firestore REST dan disimpan dalam tests/out/jadual-sebenar.json. Ikon dicache dalam tests/out/ikon-cache/ kerana
 * api.iconify.design menghadkan permintaan berturut-turut (429).
 * Guna: node tests/wardenku/tangkap-laman.js <folder repo Wardenku | - untuk public/wardenku> <awalan fail> <tab: jadual|permohonan|…> [lebar ...]
 *       Pemboleh ubah persekitaran TARIKH (cth 2026-08-30T10:00:00+08:00) menetapkan jam halaman, untuk melihat rupa pada tarikh lain. */
require('../pelindung');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { FIREBASE_WARDENKU_TIRUAN } = require('./firebase-tiruan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const [, , folder, awalan, tab, ...lebarArg] = process.argv;
if (!awalan || !tab) { console.error('Guna: node tests/wardenku/tangkap-laman.js <folder | -> <awalan> <tab> [lebar ...]'); process.exit(1); }
const WARDENKU = folder && folder !== '-' ? path.join(path.resolve(folder), 'public') : path.join(AKAR, 'wardenku');
const OUT = path.join(__dirname, '..', 'out');
const CACHE = path.join(OUT, 'ikon-cache');
fs.mkdirSync(CACHE, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const ambil = async (url) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(url); if (r.ok) return await r.text(); } catch (e) {} await new Promise((ok) => setTimeout(ok, 800 * (i + 1))); } return null; };

(async () => {
  // jadual awam sebenar (dibaca sekali)
  const failJadual = path.join(OUT, 'jadual-sebenar.json');
  if (!fs.existsSync(failJadual)) {
    const kunci = /apiKey:\s*"([^"]+)"/.exec(fs.readFileSync(path.join(WARDENKU, 'index.html'), 'utf8'))[1];
    const j = JSON.parse(await ambil('https://firestore.googleapis.com/v1/projects/e-outing-kusess/databases/(default)/documents/schedules?pageSize=200&key=' + kunci));
    const s = {};
    (j.documents || []).forEach((d) => { const f = d.fields, v = (k) => (f[k] || {}).stringValue || ''; s[d.name.split('/').pop()] = { label: v('label'), dateStart: v('dateStart'), timeStart: v('timeStart'), dateEnd: v('dateEnd'), timeEnd: v('timeEnd') }; });
    fs.writeFileSync(failJadual, JSON.stringify(s));
  }
  const data = { schedules: JSON.parse(fs.readFileSync(failJadual, 'utf8')), students: {}, staffRoles: {}, requests: {}, settings: {} };

  const pelayan = http.createServer((req, res) => {
    let l = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (l.endsWith('/')) l += 'index.html';
    const penuh = l.startsWith('/wardenku/') ? path.join(WARDENKU, l.slice('/wardenku'.length)) : path.join(AKAR, l);
    if (!fs.existsSync(penuh) || fs.statSync(penuh).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(penuh));
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;

  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] });
  const gagalIkon = new Set();
  for (const lebar of (lebarArg.length ? lebarArg.map(Number) : [390, 1020])) {
    const telefon = lebar < 600;
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', viewport: { width: lebar, height: telefon ? 800 : 900 } }, telefon ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_WARDENKU_TIRUAN : '/* tiruan */' }));
    await ctx.route(/cdnjs\.cloudflare\.com/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await ctx.route('https://script.google.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'tiruan' }) }));
    await ctx.route(/api\.iconify\.design/, async (r) => {
      const u = new URL(r.request().url()), fail = path.join(CACHE, encodeURIComponent(u.pathname + u.search) + '.svg');
      if (!fs.existsSync(fail)) { const svg = await ambil(r.request().url()); if (svg) fs.writeFileSync(fail, svg); }
      if (!fs.existsSync(fail)) { gagalIkon.add(u.pathname); return r.abort(); }
      return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: fs.readFileSync(fail) });
    });
    const page = await ctx.newPage();
    if (process.env.TARIKH) await page.clock.setFixedTime(new Date(process.env.TARIKH));      // cth TARIKH=2026-08-30T10:00:00+08:00: rupa pada tarikh itu
    const ralat = [];
    page.on('pageerror', (e) => ralat.push(String(e).slice(0, 200)));
    await page.goto(asas + '/wardenku/pengenalan.html');
    await page.evaluate((d) => { localStorage.clear(); localStorage.setItem('uji_wfs', JSON.stringify(d)); }, data);
    await page.goto(asas + '/wardenku/?buka=' + tab);
    await page.waitForSelector('#app nav button.active');
    await page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {});
    await page.waitForTimeout(1500);
    const limpah = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fail = path.join(OUT, awalan + '-' + lebar + '.png');
    await page.screenshot({ path: fail, fullPage: true });
    console.log(lebar + ' px → ' + path.relative(path.join(__dirname, '..', '..'), fail) + ' · limpah ' + limpah + ' px · ralat ' + JSON.stringify(ralat));
    await ctx.close();
  }
  if (gagalIkon.size) console.log('Ikon gagal dimuat (cuba lagi kemudian): ' + [...gagalIkon].join(', '));
  await browser.close();
  pelayan.close();
})().catch((e) => { console.error(e); process.exit(1); });
