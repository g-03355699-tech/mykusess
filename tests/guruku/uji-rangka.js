/* Ujian pelayar rangka halaman Guruku (kepala laman dan bar tab), seragam dengan modul MyKUSESS lain. Firebase tiruan.
 *   node tests/guruku/uji-rangka.js                      → public/guruku/
 *   node tests/guruku/uji-rangka.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { pasang } = require('./firebase-tiruan');

const AKAR = path.resolve(path.join(__dirname, '..', '..'), process.argv[2] || path.join('public', 'guruku'));
const VERSI = (/class="versi">([^<]+)</.exec(fs.readFileSync(path.join(AKAR, 'index.html'), 'utf8')) || [])[1];
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.ttf': 'font/ttf' };

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
}
const ADMIN = { uid: 'u1', email: 'ibrahim.kadri@kusess.edu.my', displayName: 'IBRAHIM BIN KADRI' };
function data(tambah) {
  const d = { 'users/u1': { name: ADMIN.displayName, email: ADMIN.email, role: 'admin' }, 'meta/dataVersion': {}, 'weeks/w44': { week: 44, mondayDate: '2026-11-30' }, 'reasons/r1': { text: 'Sakit', order: 1 } };
  ['BERLIAN', 'DELIMA', 'INTAN'].forEach((n, i) => { d['classes/c' + i] = { name: 'T1 ' + n, studentCount: 30 }; });
  return Object.assign(d, tambah || {});
}
/** [halaman, nama halaman pada kepala, perlu log masuk] */
const LAMAN = [['index.html', 'Portal Harian Guru · SM Sains Kuala Selangor', true], ['guru.html', 'Guru / GB', true], ['ketua.html', 'Ketua Guru Bertugas', true], ['admin.html', 'Panel Admin', true],
  ['panduan.html', 'Panduan Pengguna', false], ['pengenalan.html', 'Pengenalan', false]];

(async () => {
  const pelayan = http.createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (laluan === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<title>kosong</title>'); }
    const fail = path.join(AKAR, laluan === '/' ? 'index.html' : laluan);
    if (!fail.startsWith(AKAR) || !fs.existsSync(fail) || fs.statSync(fail).isDirectory()) { res.writeHead(404); return res.end('tiada'); }
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(fail)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(fail));
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;
  let browser;
  for (let cuba = 0; cuba < 3 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  async function konteks(lebar) {
    const ctx = await browser.newContext({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', viewport: { width: lebar, height: 740 } });
    await pasang(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e).slice(0, 300)); });
    page.on('dialog', (d) => d.accept());
    return { ctx, page, ralat };
  }
  async function buka(page, laman, dok) {
    await page.goto(asas + '/__kosong');
    await page.evaluate(([d, u]) => { localStorage.clear(); localStorage.setItem('uji_gfs', JSON.stringify(d)); localStorage.setItem('uji_guser', JSON.stringify(u)); }, [dok || data(), ADMIN]);
    await page.goto(asas + '/' + laman);
    await page.waitForFunction(() => !document.querySelector('.tabs') || document.querySelector('.tabs').style.visibility !== 'hidden');
    await page.waitForTimeout(700);
  }
  const kepala = (page) => page.evaluate(() => { const h = document.querySelector('header.top-bar');
    return { tajuk: h.querySelector('h1').childNodes[0].textContent.trim(), versi: h.querySelector('.versi').textContent.trim(), sub: h.querySelector('.brand-sub').textContent.trim(),
      pengguna: (h.querySelector('.brand-user') || { textContent: null }).textContent, logo: !!h.querySelector('svg.logo-modul'), kedudukan: getComputedStyle(h).position,
      butang: [...h.querySelectorAll('.btn-h')].filter((b) => b.offsetParent).map((b) => [b.title, b.getAttribute('href') || 'butang', Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height), !!b.querySelector('svg.ik-h')]),
      limpah: document.documentElement.scrollWidth > innerWidth + 1, tinggi: Math.round(h.getBoundingClientRect().height) }; });
  /** Bar tab: label setiap tab yang dipapar mengikut baris, sama ada bar atau mana-mana label terpotong, tinggi tab terkecil. */
  const bar = (page) => page.evaluate(() => { const b = document.querySelector('.tabs'), tab = [...b.querySelectorAll('.tab-btn:not([hidden])')], baris = {};
    tab.forEach((t) => { const y = Math.round(t.getBoundingClientRect().top); (baris[y] = baris[y] || []).push(t.textContent.replace(/\s+/g, ' ').trim()); });
    return { baris: Object.keys(baris).map(Number).sort((a, c) => a - c).map((y) => baris[y]), terpotong: b.scrollWidth > b.clientWidth + 1 || tab.some((t) => t.scrollWidth > t.clientWidth + 1),
      tinggi: Math.min(...tab.map((t) => Math.round(t.getBoundingClientRect().height))), padat: b.classList.contains('padat'), aktif: (b.querySelector('.tab-btn.active') || { dataset: {} }).dataset.tab,
      ikonAtasLabel: tab.every((t) => getComputedStyle(t).flexDirection === 'column' && t.querySelector('.icon')) }; });

  console.log('\n== Rangka Guruku: ' + path.relative(path.join(__dirname, '..', '..'), AKAR) + ' ==');
  const t = await konteks(360), k = await konteks(1100);
  await uji('kepala laman sama pada keenam-enam halaman: logo modul, "Guruku" + versi yang sama, nama halaman, butang ikon 40 px; tidak melekat; tiada limpah pada 360 px', async () => {
    for (const [laman, nama, masuk] of LAMAN) {
      await buka(t.page, laman);
      const h = await kepala(t.page);
      // susunan seragam MyKUSESS: ← (tiada pada Dashboard, paparan lalai) · rumah · muat semula · log keluar
      const jangka = laman === 'index.html' ? [['MyKUSESS', 'https://mykusess.web.app/', 40, 40, true], ['Muat semula', 'butang', 40, 40, true], ['Log Keluar', 'butang', 40, 40, true]]
        : [['Dashboard', 'index.html', 40, 40, true], ['MyKUSESS', 'https://mykusess.web.app/', 40, 40, true], ['Muat semula', 'butang', 40, 40, true]].concat(masuk ? [['Log Keluar', 'butang', 40, 40, true]] : []);
      assert.deepStrictEqual([h.tajuk, h.versi, h.sub, h.pengguna, h.logo, h.kedudukan, h.butang, h.limpah], ['Guruku', VERSI, nama, masuk ? ADMIN.displayName : null, true, 'static', jangka, false], laman + ': ' + JSON.stringify(h));
      assert.ok(h.tinggi <= 112, laman + ': tinggi kepala ' + h.tinggi);
      // favicon = logo kepala laman (topi graduasi + lencana emas) di atas latar merah marun
      const ikon = await t.page.evaluate(() => { const f = decodeURIComponent(document.querySelector('link[rel="icon"]').getAttribute('href')), topi = document.querySelector('svg.logo-modul path').getAttribute('d');
        return [document.querySelectorAll('link[rel="icon"]').length, f.includes('d="' + topi + '"'), /<rect[^>]*fill="#7b1e3a"/.test(f), /<circle[^>]*fill="#c9a24a"/.test(f)]; });
      assert.deepStrictEqual(ikon, [1, true, true, true], laman + ': favicon ' + JSON.stringify(ikon));     // 360 px dengan empat butang: lencana versi turun ke baris sendiri
    }
    assert.deepStrictEqual(t.ralat, []);
  });
  await uji('telefon: semua tab kelihatan serentak dengan ikon di atas label; lebih 6 tab dibahagi kepada dua baris (Guru 5 + 4, Admin 6 + 5); Ketua satu baris', async () => {
    await buka(t.page, 'guru.html');
    let b = await bar(t.page);
    assert.deepStrictEqual([b.baris, b.terpotong, b.padat, b.ikonAtasLabel, b.aktif], [[['Kehadiran', 'Laporan', '3K', 'Klinik', 'Ucapan Pagi'], ['Jadual', 'Analisa', 'Kerosakan', 'Keberadaan']], false, false, true, 'kehadiran'], JSON.stringify(b));
    assert.ok(b.tinggi >= 54);
    await t.page.screenshot({ path: path.join(OUT, 'guruku-rangka-01-guru-telefon.png') });
    await buka(t.page, 'ketua.html');
    b = await bar(t.page);
    assert.deepStrictEqual([b.baris, b.terpotong, b.padat], [[['Jadual', 'Kumpulan', 'Analisa', 'Senarai Guru', 'Tetapan']], false, false], JSON.stringify(b));
    await buka(t.page, 'admin.html');
    b = await bar(t.page);
    assert.deepStrictEqual([b.baris.map((r) => r.length), b.terpotong, b.padat, b.ikonAtasLabel], [[6, 5], false, true, true], JSON.stringify(b));
    assert.deepStrictEqual(b.baris[0].concat(b.baris[1]), ['Kelas & Murid', 'Guru', 'Sebab', 'Sebab Klinik', 'Minggu', 'Laporan', 'WhatsApp', 'Kerosakan', 'e-Relief', 'Menu', 'Log']);
    await t.page.screenshot({ path: path.join(OUT, 'guruku-rangka-02-admin-telefon.png') });
    assert.ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  });
  await uji('butang muat semula: anak panah berpusing sebaik ditekan dan halaman dimuat semula', async () => {
    await buka(t.page, 'guru.html');
    await t.page.evaluate(() => { window.__belumMuatSemula = true; });
    const [pusing] = await Promise.all([t.page.evaluate(() => { const b = document.getElementById('btn-segar'); b.click(); return [b.classList.contains('pusing'), getComputedStyle(b.querySelector('.ik-h')).animationName]; }), t.page.waitForNavigation()]);
    assert.deepStrictEqual(pusing, [true, 'putar']);
    await t.page.waitForSelector('#btn-segar');
    assert.deepStrictEqual(await t.page.evaluate(() => [window.__belumMuatSemula, document.getElementById('btn-segar').classList.contains('pusing')]), [undefined, false]);
  });
  await uji('tab masih berfungsi: tekan tab di baris kedua membuka panelnya', async () => {
    await buka(t.page, 'guru.html');
    await t.page.click('.tab-btn[data-tab="keberadaan"]');
    assert.deepStrictEqual([(await bar(t.page)).aktif, await t.page.isVisible('#tab-keberadaan'), await t.page.isVisible('#tab-kehadiran')], ['keberadaan', true, false]);
  });
  await uji('Hantar MOEIS sudah berpindah ke Kelasku (V1.56): tiada tab, panel, popup atau skripnya pada halaman Guru dan Admin; Panduan menunjuk ke Kelasku', async () => {
    for (const laman of ['guru.html', 'admin.html']) {
      await buka(t.page, laman);
      assert.deepStrictEqual(await t.page.evaluate(() => [document.querySelectorAll('[data-tab="moeis"], #tab-moeis, #mo-pop, [id^="moeis-"]').length, /moeis/i.test(document.querySelector('.tabs').textContent)]), [0, false], laman);
    }
    assert.strictEqual((await t.page.request.get(new URL('js/moeis.js', t.page.url()).href)).status(), 404);
    await buka(t.page, 'panduan.html');
    const panduan = await t.page.locator('#moeis + details').evaluate((x) => x.textContent.replace(/\s+/g, ' '));
    assert.ok(/Hantar MOEIS: kini dalam Kelasku/.test(panduan) && /Kelasku → tab MOEIS/.test(panduan), panduan);
    assert.strictEqual(await t.page.locator('#moeis + details a[href="https://mykusess.web.app/kelasku/"]').count(), 1);
  });
  await uji('tab yang disorok dan disusun oleh Admin (tab Menu): lajur dikira semula; 5 tab yang tinggal muat sebaris mengikut susunan Admin; id tab yang sudah dibuang (moeis) dalam tetapan lama diabaikan', async () => {
    const menu = ['3k', 'kehadiran', 'klinik', 'laporan', 'jadual'].map((id) => ({ id, papar: true })).concat(['analisa', 'kerosakan', 'keberadaan', 'ucapan', 'moeis'].map((id) => ({ id, papar: false })));
    await buka(t.page, 'guru.html', data({ 'meta/menuTab': { guru: menu } }));
    const b = await bar(t.page);
    assert.deepStrictEqual([b.baris, b.terpotong, b.aktif], [[['3K', 'Kehadiran', 'Klinik', 'Laporan', 'Jadual']], false, '3k'], JSON.stringify(b));
  });
  await uji('tablet 1000 px: semua tab dalam satu baris (Guru 9, Admin 11); kepala berpusat selebar kandungan', async () => {
    await k.page.setViewportSize({ width: 1000, height: 800 });
    await buka(k.page, 'guru.html');
    let b = await bar(k.page);
    assert.deepStrictEqual([b.baris.map((r) => r.length), b.terpotong], [[9], false], JSON.stringify(b));
    await buka(k.page, 'admin.html');
    b = await bar(k.page);
    assert.deepStrictEqual([b.baris.map((r) => r.length), b.terpotong], [[11], false], JSON.stringify(b));
    assert.deepStrictEqual(await k.page.evaluate(() => { const d = document.querySelector('.top-bar-dalam').getBoundingClientRect(), c = document.querySelector('.container').getBoundingClientRect(); return [Math.round(d.width), Math.round(d.left) === Math.round((innerWidth - d.width) / 2), Math.round(c.width)]; }), [760, true, 760]);
    assert.deepStrictEqual(k.ralat, []);
  });
  await uji('komputer 1366 px (V1.59): bar tab menjadi bar sisi menegak di kiri kandungan; Dashboard tanpa bar tab kekal di tengah', async () => {
    await k.page.setViewportSize({ width: 1366, height: 860 });
    for (const [hal, n] of [['guru.html', 9], ['admin.html', 11]]) {
      await buka(k.page, hal);
      const u = await k.page.evaluate(() => {
        const t = document.querySelector('.tabs').getBoundingClientRect(), b = [...document.querySelectorAll('.tabs .tab-btn')].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect());
        const isi = [...document.querySelector('.container').children].find((x) => !x.classList.contains('tabs') && x.offsetParent);
        return { bil: b.length, menegak: b.every((x, i) => !i || x.top >= b[i - 1].bottom - 1), sisi: !!isi && t.right <= isi.getBoundingClientRect().left, lebar: document.documentElement.scrollWidth <= innerWidth + 1 };
      });
      assert.deepStrictEqual(u, { bil: n, menegak: true, sisi: true, lebar: true }, hal);
    }
    await k.page.screenshot({ path: path.join(OUT, 'guruku-rangka-03-admin-komputer.png') });
    await buka(k.page, 'index.html');
    assert.ok(await k.page.evaluate(() => { const c = document.querySelector('.container').getBoundingClientRect(); return Math.round(c.width) === 1000 && Math.abs(c.left - (innerWidth - c.width) / 2) < 2; }));
    assert.deepStrictEqual(k.ralat, []);
  });
  await uji('butang Log Keluar pada halaman Guru: pengguna dilog keluar dan dibawa ke Dashboard; butang ← kembali ke Dashboard', async () => {
    await buka(t.page, 'ketua.html');
    await t.page.click('.btn-h[title="Dashboard"]');
    await t.page.waitForURL(/\/index\.html$/);
    await buka(t.page, 'guru.html');
    await t.page.click('#btn-logout');
    await t.page.waitForURL(/\/index\.html$/);
    assert.strictEqual(await t.page.evaluate(() => localStorage.getItem('uji_guser')), null);
    assert.deepStrictEqual(t.ralat, []);
  });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/guruku-rangka-*');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
