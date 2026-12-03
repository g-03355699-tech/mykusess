
/* Tangkapan skrin halaman Guruku (Firebase tiruan) untuk perbandingan reka bentuk.
 * Guna: node tests/guruku/tangkap-laman.js <folder Guruku> <awalan nama fail> [lebar skrin, lalai 390]
 * Turut melaporkan label tab yang terpotong (dengan fon Poppins sebenar; ujian biasa memakai fon sandaran). */
require('../pelindung');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const { pasang } = require('./firebase-tiruan');
const AKAR = path.resolve(path.join(__dirname, '..', '..'), process.argv[2] || path.join('public', 'guruku'));
const AWALAN = process.argv[3] || 'guruku-rupa';
const OUT = path.join(__dirname, '..', 'out');
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.ttf': 'font/ttf' };
const GURU = { uid: 'u1', email: 'ibrahim.kadri@kusess.edu.my', displayName: 'IBRAHIM BIN KADRI' };
const NAMA = ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM'];
function data() {
  const d = { 'users/u1': { name: GURU.displayName, email: GURU.email, role: 'admin' }, 'meta/dataVersion': {}, 'reasons/r1': { text: 'Sakit', order: 1 }, 'reasons/r2': { text: 'Lain-lain', order: 2 },
    'weeks/w43': { week: 43, mondayDate: '2026-11-23' }, 'weeks/w44': { week: 44, mondayDate: '2026-11-30' }, 'weeks/w45': { week: 45, mondayDate: '2026-12-07' },
    'publicDuty/2026-12-03': { date: '2026-12-03', tahun: 2026, minggu: 44, kumpulan: 'Kumpulan K.Jie', ketua: 'NORHAYATI BINTI MOHAMED YUSOF', entries: [{ guru: 'IBRAHIM BIN KADRI', tugasan: 'PINTU PAGAR' }, { guru: 'AMINAH BINTI ALI', tugasan: 'KANTIN' }, { guru: 'ZAINAB BINTI OMAR', tugasan: 'KLINIK' }] } };
  [1, 2, 3, 4, 5].forEach((t) => NAMA.forEach((n, i) => { d['classes/c' + t + i] = { name: 'T' + t + ' ' + n, studentCount: 29 + ((t + i) % 3) }; }));
  ['c10', 'c11', 'c12', 'c20'].forEach((id, i) => { d['attendance/' + id + '_2026-12-03'] = { classId: id, date: '2026-12-03', presentCount: 28 - i, totalCount: 30, absentees: [], savedBy: 'u1' }; });
  ['ADAM BIN ZAKI', 'BALQIS BINTI AZMAN', 'CHONG WEI', 'DANIA BINTI ISA'].forEach((n, i) => { d['students/s' + i] = { name: n, classId: 'c10', idNumber: 'M' + i }; });
  return d;
}
const document_fonts = (page) => page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {});
(async () => {
  const pelayan = http.createServer((req, res) => {
    const l = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (l === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('x'); }
    const f = path.join(AKAR, l === '/' ? 'index.html' : l);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const ctx = await browser.newContext({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', viewport: { width: Number(process.argv[4]) || 390, height: 800 } });
  await pasang(ctx);
  // fon dan ikon sebenar supaya rupa sama seperti di telefon (ujian biasa memakai tiruan).
  // Ikon Tabler dimuat turun sekali dan disimpan dalam tests/out/ikon-cache/ (API iconify menghadkan permintaan berturut-turut).
  await ctx.unroute(/fonts\.(googleapis|gstatic)\.com/);
  const gagalIkon = new Set();
  const CACHE = path.join(OUT, 'ikon-cache');
  fs.mkdirSync(CACHE, { recursive: true });
  const ambil = async (url) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(url); if (r.ok) return await r.text(); } catch (e) {} await new Promise((ok) => setTimeout(ok, 600 * (i + 1))); } return null; };
  await ctx.route(/api\.iconify\.design/, async (r) => {
    const fail = path.join(CACHE, encodeURIComponent(new URL(r.request().url()).pathname + new URL(r.request().url()).search) + '.svg');
    if (!fs.existsSync(fail)) { const svg = await ambil(r.request().url()); if (svg) fs.writeFileSync(fail, svg); }
    if (!fs.existsSync(fail)) gagalIkon.add(r.request().url());
    return fs.existsSync(fail) ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: fs.readFileSync(fail) }) : r.abort();
  });
  const page = await ctx.newPage();
  const ralat = [], terpotong = {};
  page.on('pageerror', (e) => ralat.push(String(e).slice(0, 200)));
  page.on('dialog', (d) => d.accept());
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00+08:00'));
  for (const [laman, nama, penuh] of [['index.html', 'dashboard', true], ['guru.html', 'guru', false], ['guru.html?tab=3k', 'guru-3k', false], ['ketua.html', 'ketua', false], ['admin.html', 'admin', false], ['panduan.html', 'panduan', false]]) {
    await page.goto(asas + '/__kosong');
    await page.evaluate(([d, u]) => { localStorage.clear(); localStorage.setItem('uji_gfs', JSON.stringify(d)); localStorage.setItem('uji_guser', JSON.stringify(u)); }, [data(), GURU]);
    await page.goto(asas + '/' + laman);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1200);
    await page.waitForFunction(() => [...document.images].filter((i) => i.offsetParent).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    await document_fonts(page);
    await page.screenshot({ path: path.join(OUT, AWALAN + '-' + nama + '.png'), fullPage: penuh });
    const potong = await page.evaluate(() => [...document.querySelectorAll('.tabs .tab-btn:not([hidden])')].filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.textContent.trim()));
    if (potong.length) terpotong[nama] = potong;
  }
  console.log(JSON.stringify({ ralat, ikonGagal: [...gagalIkon], tabTerpotong: terpotong }));
  await browser.close(); pelayan.close();
})();
