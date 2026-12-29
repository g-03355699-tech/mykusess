// Tangkap bingkai: node tangkap.js <html> <folder keluaran> masa t1 t2 ...   |   node tangkap.js <html> <folder> julat <mula> <tamat> [fps]
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { chromium } = require(require.resolve('playwright-core', { paths: [path.join(__dirname, '..', '..', 'tests')] }));
(async () => {
  const [html, keluar, mod, ...x] = process.argv.slice(2);
  fs.mkdirSync(keluar, { recursive: true });
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--allow-file-access-from-files', '--hide-scrollbars'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('RALAT', String(e.stack || e).slice(0, 400)));
  await p.goto(pathToFileURL(path.resolve(html)).href);
  if (await p.evaluate(() => window.ready) !== true) throw new Error('halaman belum sedia');
  const ambil = async (t, f) => {
    await p.evaluate((t) => { seek(t); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))); }, t);
    await p.screenshot({ path: f, type: 'jpeg', quality: 95 });
  };
  if (mod === 'masa') for (const t of x) await ambil(+t, path.join(keluar, 't' + (+t).toFixed(2).padStart(7, '0') + '.jpg'));
  else { const fps = +(x[2] || 30); for (let n = +x[0]; n < +x[1]; n++) { const f = path.join(keluar, String(n).padStart(5, '0') + '.jpg'); if (!fs.existsSync(f)) await ambil(n / fps, f); } }
  await b.close(); console.log('SIAP');
})().catch((e) => { console.error(e); process.exit(1); });
