/* Ujian pelayar Wardenku dalam MyKUSESS: pautan terus ?buka=… ke portal Murid / Ibu Bapa (jubin e-Outing), butang rumah ke portal,
 * dan bahawa laman biasa (tanpa ?buka=) serta laman di akar domain (seperti wardenkusess.web.app) tidak berubah.
 * Pelayar sebenar + laman Wardenku sebenar; Firebase digantikan dengan tiruan (tests/wardenku/firebase-tiruan.js).
 * Guna: node tests/wardenku/uji-terus.js [folder repo Wardenku]     (tanpa hujah: menguji salinan public/wardenku/)
 *       node tests/wardenku/uji-terus.js _migrasi/Wardenku          (menguji repo sumber SEBELUM disalin) */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { FIREBASE_WARDENKU_TIRUAN } = require('./firebase-tiruan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const WARDENKU = process.argv[2] ? path.join(path.resolve(process.argv[2]), 'public') : path.join(AKAR, 'wardenku');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const VERSI = (/const APP_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(WARDENKU, 'index.html'), 'utf8')) || [])[1];

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 6).join('\n      ')); }
}

/** Pelayan fail statik: `petakan(laluan)` memulangkan fail pada cakera, atau '' jika tiada. */
function pelayan(petakan) {
  const s = http.createServer((req, res) => {
    let laluan = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (laluan.endsWith('/')) laluan += 'index.html';
    const penuh = petakan(laluan);
    if (!penuh || !fs.existsSync(penuh) || fs.statSync(penuh).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    const isi = laluan === '/sw.js' ? Buffer.from('/* tiada service worker semasa ujian */') : fs.readFileSync(penuh);
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ s, asas: 'http://127.0.0.1:' + s.address().port })));
}
const dalam = (akar, rel) => { const p = path.join(akar, rel); return p.startsWith(akar) ? p : ''; };

(async () => {
  // A = MyKUSESS (public/), dengan Wardenku di /wardenku/ ;  B = Wardenku di akar domain, seperti wardenkusess.web.app
  const A = await pelayan((l) => (l.startsWith('/wardenku/') ? dalam(WARDENKU, l.slice('/wardenku'.length)) : dalam(AKAR, l)));
  const B = await pelayan((l) => dalam(WARDENKU, l));

  let browser;
  for (let cuba = 0; cuba < 3 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });

  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur' }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_WARDENKU_TIRUAN : '/* tiruan */' }));
    await ctx.route(/cdnjs\.cloudflare\.com/, (r) => r.fulfill({ contentType: 'text/javascript', body: '/* pustaka imbasan / QR tidak dimuat dalam ujian */' }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await ctx.route(/api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#888" stroke-width="2"/></svg>' }));
    // tiada panggilan ujian boleh sampai ke Apps Script sebenar
    const luar = [];
    await ctx.route('https://script.google.com/**', (r) => { luar.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'tiruan' }) }); });
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    page.on('dialog', (d) => d.accept());
    return { ctx, page, ralat, luar };
  }
  const HARI_INI = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const DATA = {
    schedules: { s1: { label: 'Outing Disember', type: 'outing', dateStart: HARI_INI, timeStart: '12:30', dateEnd: HARI_INI, timeEnd: '18:00' },
      s2: { label: 'Pulang Bermalam Akhir Tahun', type: 'bermalam', dateStart: '2099-12-18', timeStart: '14:00', dateEnd: '2099-12-20', timeEnd: '18:00' } },
    students: { a1: { id: 'abc1234', name: 'ALI BIN ABU', klass: '4 Bestari', dorm: 'A1' } },
    staffRoles: { 'warden@kusess.edu.my': { roles: ['warden'], name: 'Cikgu Warden' } },
    requests: {}, settings: {},
  };
  /** Isi Firestore tiruan (dan pilihan localStorage lain), kemudian buka `url`. */
  async function buka(page, url, storan) {
    const asal = new URL(url).origin;
    await page.goto(asal + '/pengenalan.html');
    await page.evaluate(([d, s]) => {
      localStorage.clear();
      localStorage.setItem('uji_wfs', JSON.stringify(d));
      Object.keys(s || {}).forEach((k) => localStorage.setItem(k, s[k]));
    }, [DATA, storan || null]);
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('app') && document.getElementById('app').children.length > 0);
  }
  const bersih = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const tab = (page) => page.$$eval('#app nav button', (x) => x.map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
  const tabAktif = (page) => page.$eval('#app nav button.active', (b) => b.textContent.replace(/\s+/g, ' ').trim());
  const kepala = async (page) => ({ nama: bersih(await page.textContent('#brandNama')), versi: bersih(await page.textContent('#appVersion')), pengguna: bersih(await page.textContent('#brandUser')),
    rumah: await page.locator('#btnRumah').count(), tukar: await page.locator('#roleIndicator button[title="Tukar peranan"]').count() });

  console.log('\n== Wardenku ' + VERSI + ' · ' + path.relative(path.join(AKAR, '..'), WARDENKU) + ' ==');
  const g = await konteks({ viewport: { width: 420, height: 900 } });

  await uji('tanpa ?buka=: laman utama peranan staf; dalam MyKUSESS tiada jubin Murid & Ibu Bapa (ada jubin e-Outing) dan header ada butang rumah ke portal', async () => {
    await buka(g.page, A.asas + '/wardenku/');
    await g.page.waitForSelector('.role-grid .role-card');
    const nama = await g.page.$$eval('.role-grid .role-name', (x) => x.map((n) => n.textContent.trim()));
    assert.deepStrictEqual(nama, ['Guru', 'Warden', 'SU Warden', 'Pentadbir', 'Admin Sistem', 'Peranti Pondok Jaga', 'Kongsi'], nama.join());
    await tangkap(g.page, 'wardenku-03-laman-utama-dalam-mykusess');
    assert.deepStrictEqual(await kepala(g.page), { nama: 'Wardenku', versi: VERSI, pengguna: '', rumah: 1, tukar: 0 });
    assert.strictEqual(await g.page.getAttribute('#btnRumah', 'href'), '../');
    assert.ok(/^Wardenku /.test(await g.page.title()));
  });
  await uji('di akar domain (seperti wardenkusess.web.app) jubin Murid & Ibu Bapa kekal dan berfungsi: empat tab, Tukar peranan kembali ke laman utama', async () => {
    await buka(g.page, B.asas + '/');
    await g.page.waitForSelector('.role-grid .role-card');
    assert.strictEqual(await g.page.$eval('.role-grid .role-name', (n) => n.textContent.trim()), 'Murid & Ibu Bapa');
    await g.page.click('.role-grid .role-card:has-text("Murid & Ibu Bapa")');
    await g.page.waitForSelector('.kenal-card');
    assert.deepStrictEqual(await tab(g.page), ['Permohonan', 'Makluman', 'Jadual Outing/PB', 'Peraturan']);
    assert.deepStrictEqual(await kepala(g.page), { nama: 'Wardenku', versi: VERSI, pengguna: 'Murid & Ibu Bapa', rumah: 0, tukar: 1 });
    await g.page.click('#roleIndicator button[title="Tukar peranan"]');
    await g.page.waitForSelector('.role-grid .role-card');
  });
  await uji('?buka=permohonan: terus ke borang Kenal Pasti Murid tanpa laman utama peranan; header "e-Outing", tiada Tukar peranan', async () => {
    await buka(g.page, A.asas + '/wardenku/?buka=permohonan');
    await g.page.waitForSelector('.kenal-card');
    assert.strictEqual(await g.page.locator('.role-grid').count(), 0);
    assert.deepStrictEqual([await tab(g.page), await tabAktif(g.page)], [['Permohonan', 'Makluman', 'Jadual Outing/PB', 'Peraturan'], 'Permohonan']);
    assert.deepStrictEqual(await kepala(g.page), { nama: 'e-Outing', versi: VERSI, pengguna: 'Murid & Ibu Bapa', rumah: 1, tukar: 0 });
    assert.ok(/Kenal Pasti Murid/.test(await g.page.textContent('#app')) && (await g.page.locator('#kpId, .qr-btn, .google-btn').count()) === 3);
    assert.ok(/^e-Outing /.test(await g.page.title()));
    await tangkap(g.page, 'wardenku-01-terus-permohonan');
  });
  await uji('?buka=makluman / jadual / peraturan membuka tab itu; Jadual memaparkan jadual daripada Firestore; tab boleh ditukar seperti biasa', async () => {
    await buka(g.page, A.asas + '/wardenku/?buka=makluman');
    await g.page.waitForSelector('.kenal-card');
    assert.strictEqual(await tabAktif(g.page), 'Makluman');
    await buka(g.page, A.asas + '/wardenku/?buka=jadual');
    await g.page.waitForSelector('.gatelog-row');
    assert.strictEqual(await tabAktif(g.page), 'Jadual Outing/PB');
    assert.deepStrictEqual((await g.page.$$eval('.gatelog-row .ga-name', (x) => x.map((n) => n.textContent))).sort(), ['Outing Disember', 'Pulang Bermalam Akhir Tahun']);
    await buka(g.page, A.asas + '/wardenku/?buka=peraturan');
    await g.page.waitForSelector('details.acc');
    assert.ok(await tabAktif(g.page) === 'Peraturan' && /Peraturan Pulang Bermalam/.test(await g.page.textContent('#app')));
    await g.page.click('#app nav button:has-text("Permohonan")');
    await g.page.waitForSelector('.kenal-card');
    assert.deepStrictEqual([await tabAktif(g.page), (await kepala(g.page)).nama], ['Permohonan', 'e-Outing']);
  });
  await uji('nilai ?buka= yang tidak dikenali (cth admin, warden) diabaikan: laman utama biasa, tiada paparan staf', async () => {
    for (const nilai of ['admin', 'warden', 'pondok', 'x']) {
      await buka(g.page, A.asas + '/wardenku/?buka=' + nilai);
      await g.page.waitForSelector('.role-grid .role-card');
      assert.deepStrictEqual([(await kepala(g.page)).nama, await g.page.evaluate(() => state.role)], ['Wardenku', null], nilai);
    }
  });
  await uji('mod terus: klik jenama kekal dalam portal (tab Permohonan); butang rumah membuka portal MyKUSESS', async () => {
    await buka(g.page, A.asas + '/wardenku/?buka=peraturan');
    await g.page.waitForSelector('details.acc');
    await g.page.click('.top-bar .brand');
    await g.page.waitForSelector('.kenal-card');
    assert.deepStrictEqual([await tabAktif(g.page), await g.page.locator('.role-grid').count(), (await kepala(g.page)).nama], ['Permohonan', 0, 'e-Outing']);
    await g.page.click('#btnRumah');
    await g.page.waitForURL(A.asas + '/');
    assert.ok(/MyKUSESS/.test(await g.page.title()));
  });
  await uji('mod terus tidak menimpa menu staf yang diingat (wk_sesi); laman biasa selepas itu masih mengingatinya', async () => {
    const sesi = JSON.stringify({ role: 'warden', wardenTab: 'permohonan' });
    await buka(g.page, A.asas + '/wardenku/?buka=jadual', { wk_sesi: sesi });
    await g.page.waitForSelector('.gatelog-row');
    await g.page.click('#app nav button:has-text("Peraturan")');
    assert.strictEqual(await g.page.evaluate(() => localStorage.getItem('wk_sesi')), sesi);
  });
  await uji('murid dikenal pasti dengan ID kad dalam mod terus: nama murid dipaparkan dan borang permohonan dibuka', async () => {
    await buka(g.page, A.asas + '/wardenku/?buka=permohonan');
    await g.page.waitForSelector('#kpId');
    await g.page.fill('#kpId', 'abc1234');
    await g.page.click('#kpIdBtn');
    await g.page.waitForFunction(() => state.loginName === 'ALI BIN ABU');
    assert.ok(/ALI BIN ABU/.test(await g.page.textContent('#app')));
    assert.deepStrictEqual([(await kepala(g.page)).nama, await g.page.locator('.kenal-card').count()], ['e-Outing', 0]);
  });
  await uji('di akar domain (seperti wardenkusess.web.app): tiada butang rumah; ?buka=jadual berfungsi dan Tukar peranan kembali ke laman utama Wardenku', async () => {
    await buka(g.page, B.asas + '/');
    await g.page.waitForSelector('.role-grid .role-card');
    assert.deepStrictEqual(await kepala(g.page), { nama: 'Wardenku', versi: VERSI, pengguna: '', rumah: 0, tukar: 0 });
    await buka(g.page, B.asas + '/?buka=jadual');
    await g.page.waitForSelector('.gatelog-row');
    assert.deepStrictEqual(await kepala(g.page), { nama: 'e-Outing', versi: VERSI, pengguna: 'Murid & Ibu Bapa', rumah: 0, tukar: 1 });
    await g.page.click('#roleIndicator button[title="Tukar peranan"]');
    await g.page.waitForSelector('.role-grid .role-card');
    assert.deepStrictEqual([(await kepala(g.page)).nama, JSON.parse(await g.page.evaluate(() => localStorage.getItem('wk_sesi'))).role], ['Wardenku', null]);
  });
  await uji('kiosk.html, panduan.html dan pengenalan.html turut dihidang di bawah /wardenku/; versi kiosk sepadan', async () => {
    for (const h of ['kiosk.html', 'panduan.html', 'pengenalan.html']) {
      const r = await g.page.request.get(A.asas + '/wardenku/' + h);
      assert.strictEqual(r.status(), 200, h);
    }
    assert.strictEqual((/const APP_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(WARDENKU, 'kiosk.html'), 'utf8')) || [])[1], VERSI);
  });
  await uji('tiada ralat JavaScript', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  console.log('\n== Telefon (360 px) ==');
  const t = await konteks({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await uji('telefon: mod terus muat tanpa limpah; butang rumah cukup besar; empat tab kelihatan', async () => {
    await buka(t.page, A.asas + '/wardenku/?buka=permohonan');
    await t.page.waitForSelector('.kenal-card');
    const ukur = await t.page.evaluate(() => {
      const r = document.getElementById('btnRumah').getBoundingClientRect();
      return { lebar: document.documentElement.scrollWidth <= window.innerWidth + 1, rumah: r.width >= 38 && r.height >= 38 && r.right <= window.innerWidth,
        tab: [...document.querySelectorAll('#app nav button')].every((b) => { const k = b.getBoundingClientRect(); return k.left >= 0 && k.right <= window.innerWidth + 1; }) };
    });
    assert.deepStrictEqual(ukur, { lebar: true, rumah: true, tab: true });
    await tangkap(t.page, 'wardenku-02-terus-telefon');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  await browser.close();
  A.s.close(); B.s.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
