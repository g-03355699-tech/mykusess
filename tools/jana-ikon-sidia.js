/* Jana ikon PNG SiDIA daripada public/sidia/img/favicon.svg menggunakan Edge/Chrome tanpa kepala:
 *   favicon-32.png (sudut bulat, lutsinar) dan apple-touch-icon.png / icon-192.png / icon-512.png (segi empat penuh).
 * Guna: cd tests && node ../tools/jana-ikon-sidia.js */
const fs = require('fs');
const path = require('path');
const { chromium } = require(require.resolve('playwright-core', { paths: [process.cwd(), path.join(__dirname, '..', 'tests')] }));
(async () => {
  const dir = path.join(__dirname, '..', 'public', 'sidia', 'img');
  const svg = fs.readFileSync(path.join(dir, 'favicon.svg'), 'utf8');
  const penuh = svg.replace('rx="112"', 'rx="0"');          // ikon skrin utama: sistem telefon membulatkan sudutnya sendiri
  let browser;
  for (let cuba = 0; cuba < 4 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const [nama, saiz, sumber] of [['favicon-32.png', 32, svg], ['apple-touch-icon.png', 180, penuh], ['icon-192.png', 192, penuh], ['icon-512.png', 512, penuh]]) {
    const page = await browser.newPage({ viewport: { width: saiz, height: saiz }, deviceScaleFactor: 1 });
    await page.setContent('<body style="margin:0;background:transparent">' + sumber.replace('<svg ', '<svg width="' + saiz + '" height="' + saiz + '" style="display:block" ') + '</body>');
    await page.screenshot({ path: path.join(dir, nama), omitBackground: sumber === svg, clip: { x: 0, y: 0, width: saiz, height: saiz } });
    await page.close();
  }
  await browser.close();
  console.log('ikon SiDIA dijana dalam ' + dir);
})().catch((e) => { console.error(e); process.exit(1); });
