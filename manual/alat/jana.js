/* manual.html → Buku-Manual-MyKUSESS.pdf (A4, penanda buku dan pautan). Guna: node manual/alat/jana.js [fail.pdf] */
const path = require('path');
module.paths.push(path.join(__dirname, '..', '..', 'tests', 'node_modules'));
const { chromium } = require('playwright-core');
(async () => {
  let browser;
  for (const c of ['chrome', 'msedge', 'chrome']) { if (browser) break; try { browser = await chromium.launch({ channel: c, headless: true }); } catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); } }
  const page = await browser.newPage({ viewport: { width: 794, height: 1122 } });
  page.on('pageerror', (e) => console.log('RALAT ' + e));
  await page.goto('file:///' + path.join(__dirname, '..', 'manual.html').replace(/\\/g, '/'));
  await page.waitForFunction(() => document.body.dataset.sedia === '1', null, { timeout: 60000 });
  console.log(JSON.stringify(await page.evaluate(() => Object.assign({ rosak: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src) }, window.LAPORAN)), null, 1));
  await page.pdf({ path: process.argv[2] || path.join(__dirname, '..', 'Buku-Manual-MyKUSESS.pdf'), preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
