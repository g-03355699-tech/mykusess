/* Pramuat (node -r) untuk ujian pelayar: tangkapan skrin buku manual.
 * Ikon Tabler dan fon Poppins sebenar, 2x resolusi, mesej sementara disorok. PNG disimpan dalam manual/tangkapan/, bukan tests/out/.
 * Fail ujian tidak diubah. Guna: node -r ./manual/alat/kait.js tests/<app>/uji-ui.js */
const path = require('path');
const fs = require('fs');
const Module = require('module');
const AKAR = path.join(__dirname, '..', '..');
const KELUAR = process.env.KELUAR || path.join(__dirname, '..', 'tangkapan');
const CACHE = path.join(__dirname, 'ikon-cache');
const FON = path.join(AKAR, 'pembentangan', 'fon');
const klien = path.join(AKAR, 'tests', 'node_modules', 'playwright-core', 'lib', 'client');
const { BrowserContext } = require(path.join(klien, 'browserContext.js'));
const { Browser } = require(path.join(klien, 'browser.js'));
const { Page } = require(path.join(klien, 'page.js'));
const { Locator } = require(path.join(klien, 'locator.js'));
const { ElementHandle } = require(path.join(klien, 'elementHandle.js'));

/* ---- PDF jadual contoh yang menyerupai jadual waktu ---- */
const JADUAL = `(() => {
  const S = ['BM','SEJ','MT','BI','SC','PI','PJK','GEO','RBT','PSV','PK'];
  const W = ['0.86 0.93 0.88','0.99 0.95 0.80','0.88 0.91 0.98','0.97 0.88 0.90','0.93 0.89 0.98'];
  let k = '';
  const hari = ['ISN','SEL','RAB','KHA','JUM'];
  for (let c = 0; c < 11; c++) k += 'BT /F1 11 Tf 0.3 0.3 0.3 rg ' + (134 + c * 60) + ' 402 Td (' + c + ') Tj ET\\n';
  for (let r = 0; r < 5; r++) {
    k += 'BT /F1 14 Tf 0.08 0.33 0.18 rg 62 ' + (356 - r * 64) + ' Td (' + hari[r] + ') Tj ET\\n';
    for (let c = 0; c < 11; c++) {
      const x = 110 + c * 60, y = 330 - r * 64, rehat = c === 5;
      k += (rehat ? '0.92 0.92 0.92' : W[(r * 2 + (c >> 1)) % 5]) + ' rg 0.6 0.7 0.64 RG ' + x + ' ' + y + ' 60 60 re B\\n';
      k += 'BT /F1 13 Tf 0.12 0.18 0.14 rg ' + (x + 13) + ' ' + (y + 25) + ' Td (' + (rehat ? 'REHAT' : S[(r * 3 + (c >> 1)) % 11]) + ') Tj ET\\n';
    }
  }
  return k;
})()`;
const asalJs = Module._extensions['.js'];
Module._extensions['.js'] = function (m, fail) {
  if (/jadualku[\\/]mock-gas\.js$/.test(fail)) {
    const s = fs.readFileSync(fail, 'utf8').replace("60 440 722 30 re f';", "60 440 722 30 re f\\n' + " + JADUAL + ';');
    return m._compile(s, fail);
  }
  return asalJs(m, fail);
};

const HIDUP = {};
async function ikon(r) {
  const u = new URL(r.request().url());
  const m = /\/tabler\/([a-z0-9-]+)\.svg$/.exec(u.pathname) || /\/tabler:([a-z0-9-]+)\.svg$/.exec(u.pathname);
  if (!m) return r.fulfill({ status: 404, body: '' });
  const fail = path.join(CACHE, m[1] + '.svg');
  if (!fs.existsSync(fail)) {
    HIDUP[m[1]] = HIDUP[m[1]] || (async () => {
      const calon = [['outline', m[1]], ['filled', m[1].replace(/-filled$/, '')]];
      for (const [jenis, nama] of calon) for (let i = 0; i < 3; i++) {
        try {
          const j = await fetch('https://unpkg.com/@tabler/icons@3.31.0/icons/' + jenis + '/' + nama + '.svg');
          if (j.ok) { fs.writeFileSync(fail, await j.text()); return; }
          if (j.status === 404) break;
        } catch (e) { await new Promise((ok) => setTimeout(ok, 500)); }
      }
      console.log('[kait] ikon tiada: ' + m[1]);
    })();
    await HIDUP[m[1]];
  }
  if (!fs.existsSync(fail)) return r.fulfill({ status: 404, body: '' }).catch(() => {});
  const warna = u.searchParams.get('color') || 'currentColor';
  const svg = fs.readFileSync(fail, 'utf8').replace(/<!--[\s\S]*?-->/, '').replace(/currentColor/g, warna).replace(/class="[^"]*"/, '').trim();
  return r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: svg }).catch(() => {});
}
const CSS_FON = [['400', 'Regular'], ['500', 'Medium'], ['600', 'SemiBold'], ['700', 'Bold'], ['800', 'ExtraBold']]
  .map(([w, n]) => `@font-face{font-family:'Poppins';font-style:normal;font-weight:${w};src:url(https://fonts.gstatic.com/kait/Poppins-${n}.ttf) format('truetype');}`).join('\n');
function fon(r) {
  const u = r.request().url(), m = /kait\/(Poppins-\w+\.ttf)/.exec(u), kepala = { 'Access-Control-Allow-Origin': '*' };
  if (m) return r.fulfill({ status: 200, contentType: 'font/ttf', headers: kepala, body: fs.readFileSync(path.join(FON, m[1])) }).catch(() => {});
  return r.fulfill({ status: 200, contentType: 'text/css', headers: kepala, body: /googleapis/.test(u) ? CSS_FON : '' }).catch(() => {});
}
const rute = BrowserContext.prototype.route;
BrowserContext.prototype.route = function (pola, fn, o) {
  if (/iconify|fonts\\?\.|googleapis\|gstatic/.test(String(pola)) && !/firebasejs/.test(String(pola))) return Promise.resolve();
  return rute.call(this, pola, fn, o);
};
const konteksBaharu = Browser.prototype.newContext;
Browser.prototype.newContext = async function (o) {
  const c = await konteksBaharu.call(this, Object.assign({}, o, { deviceScaleFactor: Math.max(2, (o && o.deviceScaleFactor) || 1) }));
  await rute.call(c, /api\.iconify\.design/, ikon);
  await rute.call(c, /fonts\.(googleapis|gstatic)\.com/, fon);
  return c;
};
const LAKARAN = '#mesej,#toast,.toast{visibility:hidden!important}*{caret-color:transparent!important}*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}';
async function sedia(page) {
  await page.evaluate(async (css) => {
    if (!document.getElementById('kaitGaya')) { const g = document.createElement('style'); g.id = 'kaitGaya'; g.textContent = css; document.head.appendChild(g); }
    const m = document.getElementById('mesej');
    if (m && getComputedStyle(m).position !== 'fixed') { m.dataset.asal = m.style.display; m.style.setProperty('display', 'none', 'important'); }
    const orang = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 80'%3E%3Crect width='60' height='80' fill='%23DCE6F2'/%3E%3Ccircle cx='30' cy='30' r='13' fill='%237B8FA8'/%3E%3Cpath d='M4 80c2-22 14-30 26-30s24 8 26 30z' fill='%237B8FA8'/%3E%3C/svg%3E";
    const resit = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'%3E%3Crect width='60' height='60' fill='%23E8EDF5'/%3E%3Cpath d='M16 8h28v44l-5-4-4 4-5-4-5 4-4-4-5 4z' fill='%23fff' stroke='%2312386B' stroke-width='2'/%3E%3Cpath d='M22 18h16M22 25h16M22 32h10' stroke='%2312386B' stroke-width='2.4'/%3E%3C/svg%3E";
    document.querySelectorAll('img').forEach((i) => {
      if (i.naturalWidth && i.naturalWidth <= 200 && (/^(data:image\/(png|jpe?g)|blob:)/.test(i.src) || !/svg|iconify|logo|ikon|icon|assets|qr/i.test(i.src)) && !i.closest('[id*=qr i],[class*=qr i],header') && i.clientWidth >= 26) i.src = /warga/.test(location.pathname) ? orang : resit;
    });
    await document.fonts.ready;
    const had = Date.now ? performance.now() + 2500 : 0;
    while (performance.now() < had && [...document.images].some((i) => i.offsetParent && !i.complete)) await new Promise((ok) => requestAnimationFrame(ok));
  }, LAKARAN).catch(() => {});
  await new Promise((ok) => setTimeout(ok, 250));
}
async function pulih(page) {
  await page.evaluate(() => {
    const g = document.getElementById('kaitGaya'); if (g) g.remove();
    const m = document.getElementById('mesej'); if (m && 'asal' in m.dataset) { m.style.display = m.dataset.asal; delete m.dataset.asal; }
  }).catch(() => {});
}
const alih = (o) => (o && o.path && /\.png$/i.test(o.path) ? Object.assign({}, o, { path: path.join(KELUAR, path.basename(o.path)) }) : o);
function balut(Kelas, halaman) {
  const asal = Kelas.prototype.screenshot;
  Kelas.prototype.screenshot = async function (o) {
    if (this.__kait) return asal.call(this, o);
    const p = halaman(this);
    if (p) await sedia(p);
    try { return await asal.call(this, alih(o)); } finally { if (p) await pulih(p); }
  };
}
balut(Page, (x) => x);
balut(Locator, (x) => x.page());
balut(ElementHandle, () => null);

/* LONGGAR=1: semakan saiz (assert.ok) tidak menghentikan tangkapan, kerana fon sebenar lebih lebar daripada fon sandaran ujian */
if (process.env.LONGGAR) require('assert').ok = () => {};
