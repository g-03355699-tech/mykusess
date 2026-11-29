/* Jana ikon PNG (32/180/192/512, sudut lutsinar) daripada <folder>/ikon.svg menggunakan Edge/Chrome tanpa kepala.
 * Guna dari folder tests (playwright-core dipasang di situ):
 *   cd tests && node ../tools/jana-ikon-app.js ../public/erelief/ikon */
const fs = require('fs');
const path = require('path');
const { chromium } = require(require.resolve('playwright-core', { paths: [process.cwd(), path.join(__dirname, '..', 'tests')] }));
(async () => {
  const dir = path.resolve(process.argv[2] || '.');
  const svg = fs.readFileSync(path.join(dir, 'ikon.svg'), 'utf8');
  let browser;
  for (let cuba = 0; cuba < 3 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  // Viewport tetap 512 px (Edge baharu tergantung pada viewport sekecil 32 px); saiz diambil melalui 'clip'.
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  for (const saiz of [32, 180, 192, 512]) {
    await page.setContent('<body style="margin:0;background:transparent">' + svg.replace('<svg ', '<svg width="' + saiz + '" height="' + saiz + '" style="display:block" ') + '</body>');
    await page.screenshot({ path: path.join(dir, 'ikon-' + saiz + '.png'), omitBackground: true, clip: { x: 0, y: 0, width: saiz, height: saiz } });
  }
  await page.close();
  await browser.close();
  console.log('ikon dijana dalam ' + dir);
})().catch((e) => { console.error(e); process.exit(1); });
