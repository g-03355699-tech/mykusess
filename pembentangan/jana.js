/* Jana PDF dan PNG setiap slaid daripada slaid.html.  Guna: node pembentangan/jana.js [png] */
const path = require('path');
const fs = require('fs');
module.paths.push(path.join(__dirname, '..', 'tests', 'node_modules'));
const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto('file:///' + path.join(__dirname, 'slaid.html').replace(/\\/g, '/'));
  await page.waitForFunction(() => document.body.dataset.sedia === '1');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; })))));
  const rosak = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
  if (rosak.length) console.log('GAMBAR ROSAK:', rosak);
  // limpahan: unsur kandungan yang melepasi sempadan .isi atau slaid
  const limpah = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.s').forEach((s, n) => {
      const sr = s.getBoundingClientRect();
      s.querySelectorAll('.isi, .kepala').forEach((isi) => {
        const r = isi.getBoundingClientRect();
        isi.querySelectorAll('*').forEach((el) => {
          const b = el.getBoundingClientRect();
          if (!b.width || el.closest('.skrin')) return;
          if (b.bottom > r.bottom + 2 || b.right > r.right + 2 || b.bottom > sr.bottom) out.push((n + 1) + ': ' + el.tagName + '.' + el.className + ' ' + Math.round(b.bottom - r.bottom) + 'px');
        });
      });
      if (isiTinggi(s)) out.push((n + 1) + ': tinggi');
    });
    function isiTinggi(s) { return s.scrollHeight > 1080 || s.scrollWidth > 1920; }
    return out.slice(0, 60);
  });
  if (limpah.length) console.log('LIMPAH:\n' + limpah.join('\n'));
  if (process.argv[2] === 'png') {
    const dir = path.join(__dirname, 'png');
    fs.mkdirSync(dir, { recursive: true });
    fs.readdirSync(dir).forEach((f) => fs.unlinkSync(path.join(dir, f)));
    const s = await page.$$('section.s');
    for (let i = 0; i < s.length; i++) await s[i].screenshot({ path: path.join(dir, 'slaid-' + String(i + 1).padStart(2, '0') + '.png') });
  }
  // PDF selepas PNG: jika fail PDF sedang dibuka (EBUSY), PNG tetap dijana
  await page.pdf({ path: path.join(__dirname, 'Pembentangan-MyKUSESS.pdf'), width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true });
  console.log('siap: ' + (await page.$$eval('section.s', (x) => x.length)) + ' slaid');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
