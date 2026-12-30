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
const SUMBER_LAMAN = fs.readFileSync(path.join(WARDENKU, 'index.html'), 'utf8');
const VERSI = (/const APP_VERSION = '([^']+)'/.exec(SUMBER_LAMAN) || [])[1];
const REKOD_URL = (/const REKOD_URL = '([^']+)'/.exec(SUMBER_LAMAN) || [])[1];

/* ---- API Rekod tiruan (apps-script/eouting/Eouting.gs sebenar diuji dalam tests/eouting/uji-api.js) ---- */
const GURU = 'cikgu@kusess.edu.my', AHMAD = 'm-1000001@moe-dl.edu.my', IBU = 'ibu.ahmad@gmail.com';
const HARI_INI = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);          // tarikh hari ini, waktu Malaysia
const tambahHari = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const REKOD_SEMUA = [
  { nama: 'SITI BINTI ABU', kelas: '5 NILAM', sebab: 'Keluar ke bandar (KKB)', dK: HARI_INI, mK: '12:30', dM: '', mM: '' },          // keluar hari ini, belum masuk
  { nama: 'AHMAD BIN ALI', kelas: '4 BESTARI', sebab: 'Klinik', dK: '', mK: '', dM: '2026-11-29', mM: '09:15' },
  { nama: 'AHMAD BIN ALI', kelas: '4 BESTARI', sebab: 'Outing/Lawatan - November', dK: '2026-11-28', mK: '13:02', dM: '2026-11-28', mM: '17:55' },
  { nama: 'SITI BINTI ABU', kelas: '5 NILAM', sebab: 'Outing/Lawatan - November', dK: '2026-11-28', mK: '12:31', dM: '', mM: '' },
  { nama: 'AHMAD BIN ALI', kelas: '4 BESTARI', sebab: 'Pulang Bermalam 13 (Cuti Akhir Persekolahan)', dK: '2026-11-20', mK: '14:10', dM: '2026-11-22', mM: '18:15' },
  { nama: 'SITI BINTI ABU', kelas: '5 NILAM', sebab: 'Pulang Bermalam 13 (Cuti Akhir Persekolahan)', dK: '2026-11-20', mK: '14:05', dM: '2026-11-22', mM: '17:40' },
].concat(Array.from({ length: 125 }, (_, i) => ({ nama: 'MURID ' + String(i).padStart(3, '0'), kelas: '1 DELIMA', sebab: 'Pulang Bermalam 11 (Cuti Deepavali)',
  dK: '2026-11-' + String(14 - Math.floor(i / 25)).padStart(2, '0'), mK: '12:30', dM: '2026-11-16', mM: '17:00' })));
/** Jawapan API bagi satu permintaan {fn, args, idToken}; token tiruan = "token-<emel>". Bentuk jawapan = Eouting.gs v1.1.0. */
function jawabRekod(badan) {
  const emel = String(badan.idToken || '').replace(/^token-/, ''), p = (badan.args || [])[0] || {};
  const asas = { versi: '1.1.0', sekolah: 'SM Sains Kuala Selangor', emel };
  if (badan.fn !== 'rekod') return { ok: false, error: 'Fungsi tidak dikenali: ' + badan.fn };
  if (!badan.idToken) return { ok: false, error: 'SESI_TAMAT: Sila log masuk dengan akaun Google anda.' };
  if (emel === AHMAD) { const r = REKOD_SEMUA.filter((x) => x.nama === 'AHMAD BIN ALI'); return { ok: true, data: Object.assign(asas, { peranan: 'murid', murid: { nama: 'AHMAD BIN ALI', kelas: '4 BESTARI' }, jumlah: r.length, rekod: r }) }; }
  if (emel !== GURU) return { ok: true, data: Object.assign(asas, { peranan: 'TIADA', sebab: 'BUKAN_WARGA' }) };
  const hari = [];
  REKOD_SEMUA.forEach((x) => { const h = x.dK || x.dM, k = hari[hari.length - 1]; if (k && k.t === h) k.bil++; else hari.push({ t: h, bil: 1 }); });
  const out = Object.assign(asas, { peranan: 'guru', jumlahSemua: REKOD_SEMUA.length, hari });
  if (p.nama === true) out.nama = [...new Set(REKOD_SEMUA.map((x) => x.nama))].sort();
  const q = String(p.q || '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (q) { const tapis = REKOD_SEMUA.filter((x) => x.nama.includes(q)), mula = Number(p.mula) || 0; return { ok: true, data: Object.assign(out, { q, jumlah: tapis.length, mula, had: 100, rekod: tapis.slice(mula, mula + 100) }) }; }
  const tarikh = p.tarikh || hari[0].t, milik = REKOD_SEMUA.filter((x) => (x.dK || x.dM) === tarikh);
  return { ok: true, data: Object.assign(out, { q: '', tarikh, jumlah: milik.length, rekod: milik }) };
}

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 12).join('\n      ')); }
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
    // tiada panggilan ujian boleh sampai ke Apps Script sebenar. API Rekod (REKOD_URL) dijawab oleh jawabRekod; `rekod.mod` meniru kegagalan.
    const luar = [], rekod = { panggilan: [], mod: 'ok', lengah: 0 };          // lengah = kelewatan jawapan (ms), meniru Apps Script sebenar
    await ctx.route('https://script.google.com/**', (r) => {
      const url = r.request().url();
      luar.push(url);
      if (url !== REKOD_URL) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'tiruan' }) });
      let badan = {}; try { badan = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      rekod.panggilan.push(badan);
      if (rekod.mod === 'html') return r.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><title>Authorization needed</title>' });      // skrip belum diberi kebenaran
      if (rekod.mod === 'putus') return r.abort();
      return new Promise((ok) => setTimeout(ok, rekod.lengah)).then(() => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(jawabRekod(badan)) }));
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    page.on('dialog', (d) => d.accept());
    return { ctx, page, ralat, luar, rekod };
  }
  const DATA = {
    // jadual: dua yang lepas, satu sedang berlangsung (semalam hingga esok, pada bila-bila masa ujian dijalankan), tiga akan datang
    schedules: {
      l1: { label: 'Outing/Lawatan - Lama', dateStart: '2020-01-11', timeStart: '12:30', dateEnd: '2020-01-11', timeEnd: '18:00' },
      l2: { label: 'Pulang Bermalam Lama', dateStart: '2020-02-01', timeStart: '00:00', dateEnd: '2020-02-03', timeEnd: '23:59' },
      a1: { label: 'Pulang Bermalam Ujian', dateStart: tambahHari(HARI_INI, -1), timeStart: '12:00', dateEnd: tambahHari(HARI_INI, 1), timeEnd: '18:00' },
      d1: { label: 'Outing/Lawatan - Depan', dateStart: tambahHari(HARI_INI, 3), timeStart: '12:30', dateEnd: tambahHari(HARI_INI, 3), timeEnd: '18:00' },
      d2: { label: 'Cuti Khas', dateStart: tambahHari(HARI_INI, 10), timeStart: '00:00', dateEnd: tambahHari(HARI_INI, 10), timeEnd: '23:59' },
      d3: { label: 'Pulang Bermalam Akhir Tahun', dateStart: '2099-12-18', timeStart: '14:00', dateEnd: '2099-12-20', timeEnd: '18:00' },
    },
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
    // logo gaya modul (SVG sebaris 44 px dengan lencana bulat): Wardenku kelihatan, logo Outing tersorok; tiada ikon header daripada Iconify
    const logo = () => g.page.evaluate(() => ['logoWardenku', 'logoOuting'].map((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), e.querySelectorAll('circle').length]; }).concat([document.querySelectorAll('.top-bar .brand img').length]));
    assert.deepStrictEqual(await logo(), [[44, 44, 1], [0, 0, 1], 0]);
    assert.ok(/^Wardenku /.test(await g.page.title()));
  });
  await uji('di akar domain (seperti wardenkusess.web.app) jubin Murid & Ibu Bapa kekal dan berfungsi: empat tab, Tukar peranan kembali ke laman utama', async () => {
    await buka(g.page, B.asas + '/');
    await g.page.waitForSelector('.role-grid .role-card');
    assert.strictEqual(await g.page.$eval('.role-grid .role-name', (n) => n.textContent.trim()), 'Murid & Ibu Bapa');
    await g.page.click('.role-grid .role-card:has-text("Murid & Ibu Bapa")');
    await g.page.waitForSelector('.kenal-card');
    assert.deepStrictEqual(await tab(g.page), ['Permohonan', 'Makluman', 'Rekod', 'Jadual Outing/PB', 'Peraturan']);
    assert.deepStrictEqual(await kepala(g.page), { nama: 'Wardenku', versi: VERSI, pengguna: 'Murid & Ibu Bapa', rumah: 0, tukar: 1 });
    await g.page.click('#roleIndicator button[title="Tukar peranan"]');
    await g.page.waitForSelector('.role-grid .role-card');
  });
  await uji('?buka=permohonan: terus ke borang Kenal Pasti Murid tanpa laman utama peranan; header "Outing dan Pulang Bermalam", tiada Tukar peranan', async () => {
    await buka(g.page, A.asas + '/wardenku/?buka=permohonan');
    await g.page.waitForSelector('.kenal-card');
    assert.strictEqual(await g.page.locator('.role-grid').count(), 0);
    assert.deepStrictEqual([await tab(g.page), await tabAktif(g.page)], [['Permohonan', 'Makluman', 'Rekod', 'Jadual Outing/PB', 'Peraturan'], 'Permohonan']);
    assert.deepStrictEqual(await kepala(g.page), { nama: 'Outing dan Pulang Bermalam', versi: VERSI, pengguna: 'Murid & Ibu Bapa', rumah: 1, tukar: 0 });
    // dua cara kenal pasti: imbas kad, log masuk DELIMA. Tiada medan taip ID kad (ID kad hanya wujud sebagai kod QR)
    assert.ok(/Kenal Pasti Murid/.test(await g.page.textContent('#app')));
    assert.deepStrictEqual([await g.page.locator('.kenal-card .qr-btn, .kenal-card .google-btn').count(), await g.page.locator('.kenal-card input[type=text], #kpId').count(),
      await g.page.$$eval('.kenal-card .kl-no', (x) => x.map((n) => n.textContent)), /ID kad|ID APDM/.test(await g.page.textContent('.kenal-card'))], [2, 0, ['1', '2'], false]);
    // penerangan ringkas kegunaan tab, di atas kad Kenal Pasti
    const terang = bersih(await g.page.textContent('#portalTerang'));
    assert.ok(/^Permohonan Outing \/ Pulang Bermalam/.test(terang) && /keluar dari asrama pada tarikh yang tiada dalam jadual/.test(terang) && /diluluskan/.test(terang), terang);
    assert.strictEqual(bersih(await g.page.textContent('.kenal-card .pemohon-pilih > span')), 'Dimohon oleh');
    assert.ok(/^Outing dan Pulang Bermalam — SM Sains Kuala Selangor$/.test(await g.page.title()));
    // mod terus: logo Outing (pintu + anak panah) menggantikan logo Wardenku
    assert.deepStrictEqual(await g.page.evaluate(() => ['logoWardenku', 'logoOuting'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().width))), [0, 44]);
    await tangkap(g.page, 'wardenku-01-terus-permohonan');
  });
  await uji('?buka=makluman / jadual / peraturan membuka tab itu; Jadual memaparkan jadual daripada Firestore; tab boleh ditukar seperti biasa', async () => {
    await buka(g.page, A.asas + '/wardenku/?buka=makluman');
    await g.page.waitForSelector('.kenal-card');
    assert.strictEqual(await tabAktif(g.page), 'Makluman');
    // tab Makluman: penerangan sendiri (bukan permohonan), kekal apabila pemohon ditukar kepada Ibu Bapa
    const terang = bersih(await g.page.textContent('#portalTerang'));
    assert.ok(/^Makluman Kembali ke Asrama/.test(terang) && /lewat atau tidak dapat kembali ke asrama/.test(terang) && /bukan permohonan untuk keluar/.test(terang), terang);
    assert.strictEqual(bersih(await g.page.textContent('.kenal-card .pemohon-pilih > span')), 'Dimaklumkan oleh');
    await tangkap(g.page, 'wardenku-08-penerangan-makluman');
    await g.page.click('.kenal-card .pemohon-pilih label:has-text("Ibu Bapa")');
    await g.page.waitForFunction(() => /Log Masuk Ibu Bapa/.test(document.getElementById('app').textContent));
    assert.ok(/^Makluman Kembali ke Asrama/.test(bersih(await g.page.textContent('#portalTerang'))));
    await g.page.click('.kenal-card .pemohon-pilih label:has-text("Murid")');
    await buka(g.page, A.asas + '/wardenku/?buka=jadual');
    await g.page.waitForSelector('.jd-row');
    assert.strictEqual(await tabAktif(g.page), 'Jadual Outing/PB');
    await buka(g.page, A.asas + '/wardenku/?buka=peraturan');
    await g.page.waitForSelector('details.acc');
    assert.ok(await tabAktif(g.page) === 'Peraturan' && /Peraturan Pulang Bermalam/.test(await g.page.textContent('#app')));
    await g.page.click('#app nav button:has-text("Permohonan")');
    await g.page.waitForSelector('.kenal-card');
    assert.deepStrictEqual([await tabAktif(g.page), (await kepala(g.page)).nama], ['Permohonan', 'Outing dan Pulang Bermalam']);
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
    assert.deepStrictEqual([await tabAktif(g.page), await g.page.locator('.role-grid').count(), (await kepala(g.page)).nama], ['Permohonan', 0, 'Outing dan Pulang Bermalam']);
    await g.page.click('#btnRumah');
    await g.page.waitForURL(A.asas + '/');
    assert.ok(/MyKUSESS/.test(await g.page.title()));
  });
  await uji('mod terus tidak menimpa menu staf yang diingat (wk_sesi); laman biasa selepas itu masih mengingatinya', async () => {
    const sesi = JSON.stringify({ role: 'warden', wardenTab: 'permohonan' });
    await buka(g.page, A.asas + '/wardenku/?buka=jadual', { wk_sesi: sesi });
    await g.page.waitForSelector('.jd-row');
    await g.page.click('#app nav button:has-text("Peraturan")');
    assert.strictEqual(await g.page.evaluate(() => localStorage.getItem('wk_sesi')), sesi);
  });
  await uji('murid dikenal pasti dengan imbasan kad dalam mod terus (tanpa medan taip ID): nama murid dipaparkan dan borang permohonan dibuka', async () => {
    await buka(g.page, A.asas + '/wardenku/?buka=permohonan');
    // tetingkap Imbas Kad Murid: kamera dan muat naik gambar sahaja, tanpa medan taip ID
    await g.page.click('.kenal-card .qr-btn');
    await g.page.waitForSelector('#scanModal');
    assert.deepStrictEqual([await g.page.locator('#scanModal input[type=file]').count(), await g.page.locator('#scanModal input[type=text], #qrManualId').count(),
      await g.page.$$eval('#scanModal .modal-actions button', (x) => x.map((b) => b.textContent.trim()))], [1, 0, ['Batal']]);
    await g.page.evaluate(() => handleScanResult('pelajar', 'abc1234'));          // seperti kod QR kad yang berjaya dibaca oleh kamera
    await g.page.waitForFunction(() => state.loginName === 'ALI BIN ABU');
    assert.strictEqual(await g.page.locator('#scanModal').count(), 0);
    assert.ok(/ALI BIN ABU/.test(await g.page.textContent('#app')));
    assert.deepStrictEqual([(await kepala(g.page)).nama, await g.page.locator('.kenal-card, #portalTerang').count()], ['Outing dan Pulang Bermalam', 0]);      // selepas dikenal pasti: borang (nota sendiri), tanpa penerangan tab
  });
  await uji('di akar domain (seperti wardenkusess.web.app): tiada butang rumah; ?buka=jadual berfungsi dan Tukar peranan kembali ke laman utama Wardenku', async () => {
    await buka(g.page, B.asas + '/');
    await g.page.waitForSelector('.role-grid .role-card');
    assert.deepStrictEqual(await kepala(g.page), { nama: 'Wardenku', versi: VERSI, pengguna: '', rumah: 0, tukar: 0 });
    await buka(g.page, B.asas + '/?buka=jadual');
    await g.page.waitForSelector('.jd-row');
    assert.deepStrictEqual(await kepala(g.page), { nama: 'Outing dan Pulang Bermalam', versi: VERSI, pengguna: 'Murid & Ibu Bapa', rumah: 0, tukar: 1 });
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

  /* ---------------- Tab Jadual Outing/PB ---------------- */
  console.log('\n== Tab Jadual ==');
  const j = await konteks({ viewport: { width: 420, height: 900 } });
  const label = (page, sel) => page.$$eval(sel + ' .jd-row .jd-isi b', (x) => x.map((b) => b.textContent.trim()));
  await uji('kad atas: jadual yang sedang berlangsung dengan masa wajib kembali, dan jadual seterusnya dengan kiraan hari', async () => {
    await buka(j.page, A.asas + '/wardenku/?buka=jadual');
    await j.page.waitForSelector('#jdAtas .jd-kad');
    const kad = await j.page.$$eval('#jdAtas .jd-kad', (x) => x.map((k) => [k.className.replace('jd-kad ', ''), k.textContent.replace(/\s+/g, ' ').trim()]));
    assert.deepStrictEqual(kad.map((k) => k[0]), ['pb aktif', 'outing akan']);
    assert.ok(/^Sedang berlangsung Pulang Bermalam Ujian Kembali ke asrama sebelum \S+, \d+ \S+ \d{4} · 6:00 ptg Tamat esok$/.test(kad[0][1]), kad[0][1]);
    assert.ok(/^Seterusnya · 3 hari lagi Outing\/Lawatan - Depan \S+, \d+ \S+ · 12:30 ptg – 6:00 ptg$/.test(kad[1][1]), kad[1][1]);       // kad: hari dan tarikh penuh
  });
  await uji('senarai bermula dengan jadual semasa dan akan datang, di bawah tajuk bulan; jadual lepas dilipat di bawah', async () => {
    assert.deepStrictEqual(await label(j.page, '#jdDepan'), ['Pulang Bermalam Ujian', 'Outing/Lawatan - Depan', 'Cuti Khas', 'Pulang Bermalam Akhir Tahun']);
    assert.deepStrictEqual(await j.page.$$eval('#jdDepan .jd-row', (x) => x.map((r) => r.className.replace('jd-row ', '') + '|' + ((r.querySelector('.jd-tag') || {}).textContent || ''))),
      ['pb aktif|Sedang berlangsung', 'outing akan|3 hari lagi', 'lain akan|10 hari lagi', 'pb akan|']);
    const bulan = await j.page.$$eval('#jdDepan .jd-bulan', (x) => x.map((b) => b.textContent));
    assert.ok(bulan.length >= 2 && bulan[bulan.length - 1] === 'Disember 2099' && bulan.every((b) => /^\S+ \d{4}$/.test(b)), bulan.join());
    // tempoh yang mudah dibaca: sehari dengan masa, sehari penuh, beberapa hari dengan bilangan hari
    const tempoh = await j.page.$$eval('#jdDepan .jd-row .jd-isi span', (x) => x.map((s) => s.textContent));
    assert.ok(/ → .* · 3 hari$/.test(tempoh[0]) && /^\S+ · 12:30 ptg – 6:00 ptg$/.test(tempoh[1]) && /^\S+ · sepanjang hari$/.test(tempoh[2]) && /18 Dis, 2:00 ptg → .*20 Dis, 6:00 ptg · 3 hari$/.test(tempoh[3]), tempoh.join(' | '));
    assert.deepStrictEqual([await j.page.evaluate(() => document.getElementById('jdLepas').open), bersih(await j.page.textContent('#jdLepas summary')), await j.page.locator('#jdLepas .jd-row').first().isVisible()], [false, 'Jadual lepas 2', false]);
    await j.page.click('#jdLepas summary');
    assert.deepStrictEqual([await label(j.page, '#jdLepas'), await j.page.locator('#jdLepas .jd-row').first().isVisible(), (await j.page.$$eval('#jdLepas .jd-row .jd-isi span', (x) => x.map((s) => s.textContent)))[0].replace(/^.*· /, '')],
      [['Pulang Bermalam Lama', 'Outing/Lawatan - Lama'], true, '3 hari']);                             // terbaharu dahulu; 00:00 → 23:59 tanpa masa
    await tangkap(j.page, 'wardenku-11-jadual', true);
  });
  await uji('tapisan Outing / Pulang Bermalam: bilangan pada butang, senarai dan jadual lepas ditapis; kad atas tidak berubah; pilihan kekal apabila tab ditukar', async () => {
    assert.deepStrictEqual(await j.page.$$eval('#jdTapis .jd-cip', (x) => x.map((b) => b.querySelector('b').textContent + ' ' + b.querySelector('span').textContent + (b.classList.contains('active') ? '*' : ''))), ['Semua 6*', 'Outing 2', 'Pulang Bermalam 3']);                 // "Pulang " disorok pada telefon sempit sahaja
    await j.page.click('#jdTapis .jd-cip:has-text("Outing")');
    assert.deepStrictEqual([await label(j.page, '#jdDepan'), await label(j.page, '#jdLepas'), bersih(await j.page.textContent('#jdLepas summary')), await j.page.locator('#jdAtas .jd-kad').count(), await j.page.evaluate(() => document.getElementById('jdLepas').open)],
      [['Outing/Lawatan - Depan'], ['Outing/Lawatan - Lama'], 'Jadual lepas 1', 2, true]);
    await j.page.click('#jdTapis .jd-cip:has-text("Pulang Bermalam")');
    assert.deepStrictEqual(await label(j.page, '#jdDepan'), ['Pulang Bermalam Ujian', 'Pulang Bermalam Akhir Tahun']);
    await j.page.click('#app nav button:has-text("Peraturan")');
    await j.page.click('#app nav button:has-text("Jadual")');
    assert.deepStrictEqual(await j.page.$$eval('#jdTapis .jd-cip.active', (x) => x.map((b) => b.querySelector('b').textContent + ' ' + b.querySelector('span').textContent)), ['Pulang Bermalam 3']);
    await j.page.click('#jdTapis .jd-cip:has-text("Semua")');
    assert.strictEqual((await label(j.page, '#jdDepan')).length, 4);
  });
  await uji('tiada jadual langsung, atau tiada yang akan datang: makluman yang sesuai, tanpa ralat', async () => {
    await j.page.evaluate(() => { state.schedules = []; render(); });
    assert.ok(/Tiada jadual berjadual ditetapkan/.test(await j.page.textContent('#app')) && (await j.page.locator('#jdAtas, #jdTapis').count()) === 0);
    await j.page.evaluate(() => { state.schedules = [{ id: 'x', label: 'Outing/Lawatan - Lama', dateStart: '2020-01-11', timeStart: '12:30', dateEnd: '2020-01-11', timeEnd: '18:00' }]; render(); });
    assert.ok(/Tiada outing atau pulang bermalam berjadual akan datang/.test(await j.page.textContent('#jdAtas')) && /Tiada jadual akan datang/.test(await j.page.textContent('#jdDepan')));
    assert.strictEqual(bersih(await j.page.textContent('#jdLepas summary')), 'Jadual lepas 1');
  });
  await uji('telefon (360 px): kad, butang tapis dan baris jadual muat tanpa limpah; label panjang tidak terpotong', async () => {
    await j.page.setViewportSize({ width: 360, height: 740 });
    await buka(j.page, A.asas + '/wardenku/?buka=jadual');
    await j.page.waitForSelector('.jd-row');
    await j.page.evaluate(() => { state.schedules = state.schedules.concat([{ id: 'p', label: 'Pulang Bermalam 5 (Cuti Pertengahan Tahun & Hari Raya Aidiladha)', dateStart: '2099-05-22', timeStart: '00:00', dateEnd: '2099-06-07', timeEnd: '23:59' }]); render(); });
    const ukur = await j.page.evaluate(() => {
      const dalam = (e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; };
      return { lebar: document.documentElement.scrollWidth <= window.innerWidth + 1, baris: [...document.querySelectorAll('.jd-row, .jd-kad, .jd-cip, .jd-tag')].every(dalam),
        teks: [...document.querySelectorAll('.jd-isi b, .jd-isi span')].every((e) => e.scrollWidth <= e.clientWidth + 1), cip: [...document.querySelectorAll('.jd-cip')].every((b) => b.getBoundingClientRect().height >= 36) };
    });
    assert.deepStrictEqual(ukur, { lebar: true, baris: true, teks: true, cip: true });
    await tangkap(j.page, 'wardenku-12-jadual-telefon', true);
  });
  await uji('tiada ralat JavaScript (tab Jadual)', async () => assert.deepStrictEqual(j.ralat, []));
  await j.ctx.close();

  /* ---------------- Tab Rekod (rekod outing & pulang bermalam) ---------------- */
  console.log('\n== Tab Rekod ==');
  const k = await konteks({ viewport: { width: 420, height: 900 } });
  const teksToast = (page) => page.evaluate(() => { const e = document.getElementById('toast'); return e.classList.contains('show') ? e.textContent : ''; });
  const hari = (page) => page.$$eval('#rkSenarai .rk-hari', (x) => x.map((h) => h.querySelector('b').textContent.trim() + ' ' + h.querySelector('.rk-bil').textContent.trim()));
  const baris = (page, skop) => page.$$eval((skop || '#rkSenarai') + ' .rk-row', (x) => x.map((r) => [...r.querySelectorAll('.rk-siapa b, .rk-siapa span, .gatelog-tag')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | ')));
  const kump = (tarikh) => '#rkSenarai .rk-kump[data-tarikh="' + tarikh + '"]';
  const argumen = () => k.rekod.panggilan.map((p) => p.args[0]);
  await uji('?buka=rekod membuka tab Rekod (antara Makluman dan Jadual); tanpa log masuk hanya kad log masuk dipaparkan dan tiada panggilan API', async () => {
    await buka(k.page, A.asas + '/wardenku/?buka=rekod');
    await k.page.waitForSelector('#rkMasuk');
    assert.deepStrictEqual([await tabAktif(k.page), (await kepala(k.page)).nama, bersih(await k.page.textContent('#rkMasuk button.primary')), await k.page.locator('#rkSenarai, #rkCari').count(), k.rekod.panggilan],
      ['Rekod', 'Outing dan Pulang Bermalam', 'Log masuk dengan Google', 0, []]);
    assert.deepStrictEqual(await tab(k.page), ['Permohonan', 'Makluman', 'Rekod', 'Jadual Outing/PB', 'Peraturan']);
    assert.ok(/Murid: log masuk dengan ID DELIMA sendiri/.test(bersih(await k.page.textContent('#rkMasuk'))));
  });
  await uji('murid log masuk: rekod sendiri sahaja di bawah tajuk tarikh (terbaharu dahulu) dengan masa keluar dan masuk; tiada carian nama atau tarikh', async () => {
    await k.page.evaluate((e) => localStorage.setItem('uji_wemel', e), AHMAD);
    await k.page.click('#rkMasuk button.primary');
    await k.page.waitForSelector('#rkSenarai .rk-row');
    assert.deepStrictEqual(k.rekod.panggilan, [{ fn: 'rekod', args: [{ nama: true }], idToken: 'token-' + AHMAD }]);
    assert.deepStrictEqual([bersih(await k.page.textContent('#rkMurid')), bersih(await k.page.textContent('#rkBil')), await k.page.locator('#rkCari, #rkTarikh, #rkLagi, button.rk-hari').count()], ['AHMAD BIN ALI · 4 BESTARI', '3 rekod', 0]);
    assert.deepStrictEqual(await hari(k.page), ['Ahad, 29 Nov 2026 1 rekod', 'Sabtu, 28 Nov 2026 1 rekod', 'Jumaat, 20 Nov 2026 1 rekod']);
    assert.deepStrictEqual(await baris(k.page), [
      'Klinik | Tiada rekod keluar | Masuk 9:15 pg',
      'Outing/Lawatan - November | Keluar 1:02 ptg | Masuk 5:55 ptg',
      'Pulang Bermalam 13 (Cuti Akhir Persekolahan) | Keluar 2:10 ptg | Masuk 22 Nov 6:15 ptg']);       // masuk pada hari lain: tarikh masuk dipaparkan
    assert.ok(/Murid: m-1000001@moe-dl\.edu\.my/.test(bersih(await k.page.textContent('.akaun-card'))));
    await tangkap(k.page, 'wardenku-04-rekod-murid');
  });
  await uji('Log keluar: sesi Google ditamatkan dan kad log masuk dipaparkan semula; tab lain tidak terjejas', async () => {
    await k.page.click('.akaun-card button');
    await k.page.waitForSelector('#rkMasuk');
    assert.deepStrictEqual([await k.page.evaluate(() => localStorage.getItem('uji_wuser')), await tabAktif(k.page), await k.page.locator('#rkSenarai').count()], [null, 'Rekod', 0]);
    await k.page.click('#app nav button:has-text("Permohonan")');
    await k.page.waitForSelector('.kenal-card');
    await k.page.click('#app nav button:has-text("Rekod")');
    await k.page.waitForSelector('#rkMasuk');
  });
  await uji('guru log masuk: senarai tarikh dengan bilangan rekod, terbaharu dahulu; hanya tarikh terkini terbuka', async () => {
    k.rekod.panggilan.length = 0;
    await k.page.evaluate((e) => localStorage.setItem('uji_wemel', e), GURU);
    await k.page.click('#rkMasuk button.primary');
    await k.page.waitForSelector('#rkSenarai .rk-row');
    assert.deepStrictEqual(argumen(), [{ nama: true }]);
    assert.deepStrictEqual([bersih(await k.page.textContent('#rkBil')), await k.page.locator('#rkSenarai button.rk-hari').count(), await k.page.locator('#rkCari, #rkTarikh').count()], ['131 rekod · 9 hari', 9, 2]);
    assert.deepStrictEqual((await hari(k.page)).slice(1), ['Ahad, 29 Nov 2026 1 rekod', 'Sabtu, 28 Nov 2026 2 rekod', 'Jumaat, 20 Nov 2026 2 rekod', 'Sabtu, 14 Nov 2026 25 rekod',
      'Jumaat, 13 Nov 2026 25 rekod', 'Khamis, 12 Nov 2026 25 rekod', 'Rabu, 11 Nov 2026 25 rekod', 'Selasa, 10 Nov 2026 25 rekod']);
    assert.deepStrictEqual(await k.page.$$eval('#rkSenarai button.rk-hari', (x) => x.map((b) => b.getAttribute('aria-expanded'))), ['true', 'false', 'false', 'false', 'false', 'false', 'false', 'false', 'false']);
    // tanpa imbasan masuk: "Belum masuk" bagi keluar hari ini
    assert.deepStrictEqual(await baris(k.page), ['SITI BINTI ABU | 5 NILAM · Keluar ke bandar (KKB) | Keluar 12:30 ptg | Belum masuk']);
    assert.ok(/Guru: cikgu@kusess\.edu\.my/.test(bersih(await k.page.textContent('.akaun-card'))));
  });
  await uji('tekan satu tarikh: rekod tarikh itu dimuat dan dipaparkan di bawahnya; tekan lagi menutupnya; membuka semula tidak memuat lagi', async () => {
    k.rekod.panggilan.length = 0;
    await k.page.click(kump('2026-11-28') + ' button.rk-hari');
    await k.page.waitForSelector(kump('2026-11-28') + ' .rk-row');
    assert.deepStrictEqual(argumen(), [{ tarikh: '2026-11-28' }]);
    assert.deepStrictEqual(await baris(k.page, kump('2026-11-28')), [
      'AHMAD BIN ALI | 4 BESTARI · Outing/Lawatan - November | Keluar 1:02 ptg | Masuk 5:55 ptg',
      'SITI BINTI ABU | 5 NILAM · Outing/Lawatan - November | Keluar 12:31 ptg | Tiada rekod masuk']);       // rekod lama tanpa imbasan masuk
    await k.page.click(kump('2026-11-14') + ' button.rk-hari');
    await k.page.waitForFunction((s) => document.querySelectorAll(s + ' .rk-row').length === 25, kump('2026-11-14'));
    assert.strictEqual(await k.page.locator('#rkSenarai .rk-row').count(), 1 + 2 + 25);                 // hari ini + 28 Nov + 14 Nov
    await tangkap(k.page, 'wardenku-05-rekod-guru');
    await k.page.click(kump('2026-11-14') + ' button.rk-hari');
    assert.deepStrictEqual([await k.page.locator(kump('2026-11-14') + ' .rk-row').count(), await k.page.getAttribute(kump('2026-11-14') + ' button.rk-hari', 'aria-expanded')], [0, 'false']);
    await k.page.click(kump('2026-11-14') + ' button.rk-hari');
    assert.deepStrictEqual([await k.page.locator(kump('2026-11-14') + ' .rk-row').count(), argumen()], [25, [{ tarikh: '2026-11-28' }, { tarikh: '2026-11-14' }]]);
    await k.page.click(kump('2026-11-14') + ' button.rk-hari');
  });
  await uji('carian nama dengan cadangan: nama yang sepadan muncul semasa menaip; menekan satu cadangan terus mencari murid itu', async () => {
    k.rekod.panggilan.length = 0;
    const cadangan = () => k.page.$$eval('#rkCadang:not([hidden]) .rk-cadang-item', (x) => x.map((b) => b.textContent));
    await k.page.click('#rkCari');
    await k.page.keyboard.type('s');
    assert.deepStrictEqual(await cadangan(), []);                                                       // satu huruf: belum ada cadangan
    await k.page.keyboard.type('iti');
    assert.deepStrictEqual(await cadangan(), ['SITI BINTI ABU']);
    await k.page.fill('#rkCari', 'bin');
    assert.deepStrictEqual(await cadangan(), ['AHMAD BIN ALI', 'SITI BINTI ABU']);                      // padanan di tengah nama
    await k.page.fill('#rkCari', 'murid 0');
    assert.deepStrictEqual([(await cadangan()).length, (await cadangan())[3], k.rekod.panggilan.length], [8, 'MURID 003', 0]);       // lapan teratas; menaip tidak memanggil API
    await k.page.click('#rkCadang .rk-cadang-item >> nth=3');
    await k.page.waitForFunction(() => /rekod untuk/.test(document.getElementById('rkBil').textContent));
    assert.deepStrictEqual([argumen(), bersih(await k.page.textContent('#rkBil')), await k.page.inputValue('#rkCari'), await baris(k.page), await hari(k.page), await k.page.locator('#rkSenarai button.rk-hari').count()],
      [[{ q: 'MURID 003', mula: 0 }], '1 rekod untuk "MURID 003" Papar semua', 'MURID 003',
        ['MURID 003 | 1 DELIMA · Pulang Bermalam 11 (Cuti Deepavali) | Keluar 12:30 ptg | Masuk 16 Nov 5:00 ptg'], ['Sabtu, 14 Nov 2026 1 rekod'], 0]);
  });
  await uji('carian nama dengan Enter atau butang Cari: 100 rekod dahulu dan "Papar lagi"; kurang 3 huruf ditolak tanpa panggilan; "Papar semua" kembali ke senarai tarikh', async () => {
    k.rekod.panggilan.length = 0;
    await k.page.fill('#rkCari', 'mu');
    await k.page.click('#rkCariBtn');
    assert.deepStrictEqual([await teksToast(k.page), k.rekod.panggilan.length], ['Taip sekurang-kurangnya 3 huruf nama murid.', 0]);
    await k.page.fill('#rkCari', '  murid  ');
    await k.page.press('#rkCari', 'Enter');
    await k.page.waitForFunction(() => document.querySelectorAll('#rkSenarai .rk-row').length === 100);
    assert.deepStrictEqual([bersih(await k.page.textContent('#rkBil')), bersih(await k.page.textContent('#rkLagi')), await k.page.inputValue('#rkCari')], ['125 rekod untuk "murid" Papar semua', 'Papar lagi (25 lagi)', 'murid']);
    await k.page.click('#rkLagi');
    await k.page.waitForFunction(() => document.querySelectorAll('#rkSenarai .rk-row').length === 125);
    assert.deepStrictEqual([await k.page.locator('#rkLagi').count(), argumen()], [0, [{ q: 'murid', mula: 0 }, { q: 'murid', mula: 100 }]]);
    await k.page.fill('#rkCari', 'tiada orang');
    await k.page.click('#rkCariBtn');
    await k.page.waitForFunction(() => /Tiada rekod untuk carian ini/.test((document.getElementById('rkSenarai') || {}).textContent || ''));
    await k.page.click('#rkSemua');
    assert.deepStrictEqual([bersih(await k.page.textContent('#rkBil')), await k.page.inputValue('#rkCari'), await k.page.locator('#rkSenarai button.rk-hari').count(), await k.page.locator('#rkSenarai .rk-row').count()],
      ['131 rekod · 9 hari', '', 9, 3]);                                                                  // kumpulan yang dibuka tadi (hari ini, 28 Nov) kekal terbuka
  });
  await uji('carian tarikh: hanya rekod tarikh yang dipilih; tarikh tanpa rekod memaklumkannya; mengosongkan tarikh atau "Papar semua" kembali ke senarai tarikh', async () => {
    k.rekod.panggilan.length = 0;
    assert.deepStrictEqual([await k.page.getAttribute('#rkTarikh', 'min'), await k.page.getAttribute('#rkTarikh', 'max')], ['2026-11-10', HARI_INI]);
    await k.page.fill('#rkTarikh', '2026-11-20');
    await k.page.waitForSelector(kump('2026-11-20') + ' .rk-row');
    assert.deepStrictEqual([argumen(), bersih(await k.page.textContent('#rkBil')), await hari(k.page), (await baris(k.page)).map((b) => b.split(' | ')[0]), await k.page.inputValue('#rkTarikh')],
      [[{ tarikh: '2026-11-20' }], '2 rekod pada Jumaat, 20 Nov 2026 Papar semua', ['Jumaat, 20 Nov 2026 2 rekod'], ['AHMAD BIN ALI', 'SITI BINTI ABU'], '2026-11-20']);
    await k.page.fill('#rkTarikh', '2026-11-28');                                                       // sudah dimuat tadi: tiada panggilan baharu
    await k.page.waitForSelector(kump('2026-11-28') + ' .rk-row');
    assert.strictEqual(k.rekod.panggilan.length, 1);
    await k.page.fill('#rkTarikh', '2026-11-25');
    await k.page.waitForFunction(() => /Tiada rekod pada tarikh ini/.test(document.getElementById('rkSenarai').textContent));
    assert.strictEqual(bersih(await k.page.textContent('#rkBil')), '0 rekod pada Rabu, 25 Nov 2026 Papar semua');
    await k.page.fill('#rkTarikh', '');
    await k.page.waitForSelector('#rkSenarai button.rk-hari');
    assert.deepStrictEqual([bersih(await k.page.textContent('#rkBil')), await k.page.locator('#rkSenarai button.rk-hari').count()], ['131 rekod · 9 hari', 9]);
  });
  await uji('menekan satu tarikh hanya melukis semula tarikh itu: tarikh lain, kotak carian dan kotak tarikh kekal sebagai elemen yang sama', async () => {
    await k.page.evaluate(() => {
      document.querySelector('#rkSenarai .rk-kump[data-tarikh="2026-11-28"]').dataset.tanda = 'kekal';
      document.getElementById('rkCari').dataset.tanda = 'kekal'; document.getElementById('rkTarikh').dataset.tanda = 'kekal';
    });
    await k.page.click(kump('2026-11-13') + ' button.rk-hari');
    await k.page.waitForFunction((s) => document.querySelectorAll(s + ' .rk-row').length === 25, kump('2026-11-13'));
    await k.page.click(kump('2026-11-13') + ' button.rk-hari');
    assert.deepStrictEqual(await k.page.evaluate(() => [document.querySelector('#rkSenarai .rk-kump[data-tarikh="2026-11-28"]').dataset.tanda, document.getElementById('rkCari').dataset.tanda, document.getElementById('rkTarikh').dataset.tanda,
      document.querySelectorAll('#rkSenarai button.rk-hari img').length, document.querySelectorAll('#rkSenarai button.rk-hari svg').length]), ['kekal', 'kekal', 'kekal', 0, 9]);
  });
  await uji('tarikh yang sedang dimuat tidak tertutup jika ditekan lagi (dwiketik / tidak sabar): rekodnya tetap muncul', async () => {
    k.rekod.panggilan.length = 0; k.rekod.lengah = 900;
    await k.page.click(kump('2026-11-11') + ' button.rk-hari');
    await k.page.waitForSelector(kump('2026-11-11') + ' button.rk-hari[aria-busy="true"]');
    assert.ok(/Memuatkan rekod/.test(await k.page.textContent(kump('2026-11-11'))));
    await k.page.click(kump('2026-11-11') + ' button.rk-hari');                                  // tekanan kedua semasa memuat
    await k.page.click(kump('2026-11-11') + ' button.rk-hari');
    assert.strictEqual(await k.page.getAttribute(kump('2026-11-11') + ' button.rk-hari', 'aria-expanded'), 'true');
    await k.page.waitForFunction((s) => document.querySelectorAll(s + ' .rk-row').length === 25, kump('2026-11-11'));
    k.rekod.lengah = 0;
    assert.deepStrictEqual([argumen(), await k.page.getAttribute(kump('2026-11-11') + ' button.rk-hari', 'aria-busy')], [[{ tarikh: '2026-11-11' }], null]);
    await k.page.click(kump('2026-11-11') + ' button.rk-hari');                                  // selepas dimuat: tekan = tutup seperti biasa
    assert.strictEqual(await k.page.locator(kump('2026-11-11') + ' .rk-row').count(), 0);
  });
  await uji('carian tarikh dengan papan kekunci: tiada carian sehingga tarikh lengkap dan dalam julat rekod; kotak tarikh tidak hilang fokus semasa menaip', async () => {
    k.rekod.panggilan.length = 0;
    await k.page.focus('#rkCariBtn');
    await k.page.keyboard.press('Tab');                                                          // bahagian hari kotak tarikh
    for (const digit of '2011202') { await k.page.keyboard.type(digit); await k.page.waitForTimeout(120); }
    await k.page.waitForTimeout(700);                                                            // "20/11/0202": lengkap tetapi di luar julat
    assert.deepStrictEqual([await k.page.inputValue('#rkTarikh'), await k.page.evaluate(() => [rk.mod, document.activeElement.id]), k.rekod.panggilan.length, await teksToast(k.page), await k.page.locator('#rkSenarai button.rk-hari').count()],
      ['0202-11-20', ['hari', 'rkTarikh'], 0, '', 9]);
    // taip semula keseluruhan tarikh tanpa berhenti (digit tahun berturut-turut hanya menghantar peristiwa `input`)
    await k.page.focus('#rkCariBtn'); await k.page.keyboard.press('Tab');
    for (const digit of '20112026') { await k.page.keyboard.type(digit); await k.page.waitForTimeout(120); }
    await k.page.waitForSelector(kump('2026-11-20') + ' .rk-row');
    assert.deepStrictEqual([await k.page.inputValue('#rkTarikh'), await k.page.evaluate(() => [rk.mod, rk.tarikh, document.activeElement.id]), argumen().length <= 1, bersih(await k.page.textContent('#rkBil'))],
      ['2026-11-20', ['tarikh', '2026-11-20', 'rkTarikh'], true, '2 rekod pada Jumaat, 20 Nov 2026 Papar semua']);
    // tarikh di luar julat rekod (dipilih dengan sengaja): makluman julat, paparan tidak berubah
    await k.page.fill('#rkTarikh', '2026-01-15');
    await k.page.waitForFunction(() => /Rekod hanya ada dari/.test(document.getElementById('toast').textContent) && document.getElementById('toast').classList.contains('show'));
    assert.deepStrictEqual(await k.page.evaluate(() => [rk.mod, rk.tarikh]), ['tarikh', '2026-11-20']);
    await k.page.click('#rkSemua');
    assert.deepStrictEqual([await k.page.inputValue('#rkTarikh'), await k.page.locator('#rkSenarai button.rk-hari').count()], ['', 9]);
  });
  await uji('satu tarikh gagal dimuat (sambungan putus): ralat pada tarikh itu sahaja dengan Cuba lagi; senarai lain kekal', async () => {
    k.rekod.mod = 'putus';
    await k.page.click(kump('2026-11-12') + ' button.rk-hari');
    await k.page.waitForSelector(kump('2026-11-12') + ' .qr-scan-error');
    assert.ok(/tidak dapat dihubungi/.test(await k.page.textContent(kump('2026-11-12') + ' .qr-scan-error')) && (await k.page.locator('#rkSenarai button.rk-hari').count()) === 9);
    k.rekod.mod = 'ok';
    await k.page.click(kump('2026-11-12') + ' .qr-scan-error button');
    await k.page.waitForFunction((s) => document.querySelectorAll(s + ' .rk-row').length === 25, kump('2026-11-12'));
  });
  await uji('akaun yang bukan murid atau guru (cth ibu bapa): makluman tanpa rekod, dengan butang guna akaun lain', async () => {
    await k.page.click('.akaun-card button');
    await k.page.waitForSelector('#rkMasuk');
    await k.page.evaluate((e) => localStorage.setItem('uji_wemel', e), IBU);
    await k.page.click('#rkMasuk button.primary');
    await k.page.waitForSelector('#rkTiada');
    assert.ok(/Akaun ini tiada dalam senarai murid atau guru/.test(bersih(await k.page.textContent('#rkTiada'))) && /log masuk ID DELIMA anak/.test(bersih(await k.page.textContent('#rkTiada'))));
    assert.deepStrictEqual([await k.page.locator('#rkSenarai, #rkCari').count(), await k.page.locator('#rkPane button.google-btn').count()], [0, 1]);
  });
  await uji('sesi Google yang tersimpan daripada lawatan lepas tidak dipakai secara automatik: "Teruskan sebagai …" mesti ditekan dahulu', async () => {
    await buka(k.page, A.asas + '/wardenku/?buka=rekod', { uji_wuser: AHMAD });
    await k.page.waitForSelector('#rkMasuk');
    k.rekod.panggilan.length = 0;
    await k.page.waitForTimeout(400);
    assert.deepStrictEqual([bersih(await k.page.textContent('#rkMasuk button.primary')), k.rekod.panggilan.length, await k.page.locator('#rkMasuk button.google-btn').count()], ['Teruskan sebagai ' + AHMAD, 0, 1]);
    await k.page.click('#rkMasuk button.primary');
    await k.page.waitForSelector('#rkSenarai .rk-row');
    assert.strictEqual(bersih(await k.page.textContent('#rkBil')), '3 rekod');
    // berpindah tab dan kembali: rekod yang sudah dimuat kekal tanpa panggilan baharu
    await k.page.click('#app nav button:has-text("Peraturan")');
    await k.page.click('#app nav button:has-text("Rekod")');
    await k.page.waitForSelector('#rkSenarai .rk-row');
    assert.strictEqual(k.rekod.panggilan.length, 1);
  });
  await uji('API tidak menjawab dengan betul (skrip belum diberi kebenaran, atau sambungan putus): mesej yang jelas dan butang Cuba lagi', async () => {
    await buka(k.page, A.asas + '/wardenku/?buka=rekod', { uji_wuser: AHMAD });
    await k.page.waitForSelector('#rkMasuk');
    k.rekod.mod = 'html';
    await k.page.click('#rkMasuk button.primary');
    await k.page.waitForSelector('#rkRalat');
    assert.strictEqual(bersih(await k.page.textContent('#rkRalat')), 'Rekod belum tersedia buat masa ini. Cuba lagi kemudian.');
    k.rekod.mod = 'putus';
    await k.page.click('#rkPane button:has-text("Cuba lagi")');
    await k.page.waitForFunction(() => /tidak dapat dihubungi/.test((document.getElementById('rkRalat') || {}).textContent || ''));
    k.rekod.mod = 'ok';
    await k.page.click('#rkPane button:has-text("Cuba lagi")');
    await k.page.waitForSelector('#rkSenarai .rk-row');
  });
  await uji('tiada ralat JavaScript (tab Rekod)', async () => assert.deepStrictEqual(k.ralat.filter((r) => !/Failed to fetch/.test(r)), []));
  await k.ctx.close();

  /* ---------------- Kalendar Outing/PB: tambah banyak sekali gus (v3.20.0) ---------------- */
  console.log('\n== Kalendar Outing/PB: tambah banyak sekali gus ==');
  const kb = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const bukaKalendar = (role) => kb.page.evaluate((r) => { state.role = r; state.adminTab = 'kalendar'; state.wardenTab = 'kalendar'; document.getElementById('app').innerHTML = scheduleSectionHtml('Admin', '01'); }, role);
  const jadualDb = () => kb.page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('uji_wfs') || '{}').schedules || {}));
  await uji('senarai disemak dahulu: baris salah menghalang simpanan, jadual sedia ada dilangkau, tempoh bertindih diberi amaran; label dilepaskan daripada HTML', async () => {
    await buka(kb.page, A.asas + '/wardenku/?buka=jadual'); await kb.page.waitForFunction(() => typeof jadualPukalHurai === 'function' && !!document.querySelector('#app nav'));
    await kb.page.evaluate(() => { state.schedules = [{ id: 'a', label: 'Pulang Bermalam 13', dateStart: '2027-01-01', timeStart: '08:00', dateEnd: '2027-01-02', timeEnd: '18:00' }]; });
    await bukaKalendar('admin'); await kb.page.click('#schPukal summary');
    await kb.page.fill('#schPukalTeks', 'Outing | 31/2/2027 | 12:30 | 9/1/2027 | 18:00\nOuting | 9/1/2027 | 25:00 | 9/1/2027 | 18:00\nOuting | 9/1/2027 | 18:00 | 9/1/2027 | 12:30\nOuting 9/1/2027\n\nOuting | 9/1/2027 | 12.30 | 2027-01-09 | 18:00');
    await kb.page.click('#schPukalSemak'); const t1 = await kb.page.innerText('#schPukalHasil');
    assert.ok(/Baris 1: tarikh tidak sah[\s\S]*Baris 2: masa tidak sah[\s\S]*Baris 3: tamat mesti selepas mula[\s\S]*Baris 4: perlu 5 bahagian/.test(t1), t1); assert.strictEqual(await kb.page.locator('#schPukalSimpan').count(), 0);
    await kb.page.fill('#schPukalTeks', 'pulang  bermalam 13 | 1/1/2027 | 12:30 | 2/1/2027 | 18:00\nOuting <img src=x onerror=alert(1)> | 2/1/2027 | 12:30 | 2/1/2027 | 18:00\nOuting\t2027-01-09\t12:30\t2027-01-09\t18:00'); assert.strictEqual(await kb.page.innerText('#schPukalHasil'), '');
    await kb.page.click('#schPukalSemak'); const t2 = await kb.page.innerText('#schPukalHasil');
    assert.ok(/1 jadual sudah ada, jadi dilangkau/.test(t2) && /bertindih dengan Pulang Bermalam 13/.test(t2) && /Tambah 2 jadual/.test(t2), t2); assert.strictEqual(await kb.page.locator('#schPukalHasil img').count(), 0);
  });
  await uji('simpan: semua jadual ditulis dengan struktur sedia ada, dan boleh dibaca oleh tab Jadual; Pentadbir tidak ditawarkan borang ini', async () => {
    await kb.page.fill('#schPukalTeks', 'Outing/Lawatan - Januari | 9/1/2027 | 12:30 | 9/1/2027 | 18:00\nPulang Bermalam 1 (Wajib) - Sambutan Thaipusam | 21/1/2027 | 16:30 | 24/1/2027 | 18:00'); await kb.page.click('#schPukalSemak'); await tangkap(kb.page, 'wardenku-20-jadual-pukal');
    assert.ok(await kb.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); const asal = (await jadualDb()).length;
    await kb.page.evaluate(() => { window.render = () => {}; }); await kb.page.click('#schPukalSimpan'); await kb.page.waitForFunction(() => /2 jadual ditambah/.test(document.body.innerText));
    const d = await jadualDb(), p1 = d.find((x) => /Thaipusam/.test(x.label)); assert.strictEqual(d.length, asal + 2);
    assert.deepStrictEqual([Object.keys(p1).sort(), p1.dateStart, p1.timeStart, p1.dateEnd, p1.timeEnd, p1.createdBy, typeof p1.createdAt], [['createdAt', 'createdBy', 'dateEnd', 'dateStart', 'label', 'timeEnd', 'timeStart'], '2027-01-21', '16:30', '2027-01-24', '18:00', 'Admin', 'number']);
    assert.deepStrictEqual(await kb.page.evaluate(() => [jadualJenis({ label: 'Pulang Bermalam 1 (Wajib) - Sambutan Thaipusam' }), jadualJenis({ label: 'Lawatan - Mac' }), jadualPukal.teks]), ['pb', 'outing', '']);
    await bukaKalendar('pentadbir'); assert.strictEqual(await kb.page.locator('#schPukal').count(), 0); assert.deepStrictEqual(kb.ralat, []);
  });
  await kb.ctx.close();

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
    assert.strictEqual(await t.page.locator('#app nav button').count(), 5);
    assert.ok(await t.page.evaluate(() => { const b = document.querySelector('.top-bar .brand-text').getBoundingClientRect(), r = document.getElementById('roleIndicator').getBoundingClientRect(); return b.right <= r.left + 1; }));      // nama header yang panjang tidak menindih butang
    await tangkap(t.page, 'wardenku-02-terus-telefon');
  });
  await uji('telefon: tab Rekod guru muat tanpa limpah; kotak carian, tarikh, kumpulan tarikh dan cadangan nama berada dalam skrin', async () => {
    await buka(t.page, A.asas + '/wardenku/?buka=rekod', { uji_wemel: GURU });
    await t.page.click('#rkMasuk button.primary');
    await t.page.waitForSelector('#rkSenarai .rk-row');
    await t.page.click('#rkSenarai .rk-kump[data-tarikh="2026-11-14"] button.rk-hari');
    await t.page.waitForFunction(() => document.querySelectorAll('#rkSenarai .rk-row').length === 26);
    await t.page.fill('#rkCari', 'mur');
    await t.page.waitForSelector('#rkCadang:not([hidden]) .rk-cadang-item');
    const ukur = await t.page.evaluate(() => {
      const dalam = (e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1 && r.width > 0; };
      return { lebar: document.documentElement.scrollWidth <= window.innerWidth + 1,
        baris: [...document.querySelectorAll('#rkSenarai .rk-row')].slice(0, 12).every((r) => dalam(r) && [...r.querySelectorAll('.gatelog-tag')].every((g) => g.scrollWidth <= g.clientWidth + 1)),
        kawalan: ['#rkCari', '#rkCariBtn', '#rkTarikh', '#rkCadang'].every((s) => dalam(document.querySelector(s))),
        tajuk: [...document.querySelectorAll('#rkSenarai button.rk-hari')].every((b) => dalam(b) && b.getBoundingClientRect().height >= 44),
        cadang: [...document.querySelectorAll('#rkCadang .rk-cadang-item')].every((b) => b.getBoundingClientRect().height >= 40) };
    });
    assert.deepStrictEqual(ukur, { lebar: true, baris: true, kawalan: true, tajuk: true, cadang: true });
    await tangkap(t.page, 'wardenku-06-rekod-guru-telefon');
  });
  await uji('telefon: tetingkap Imbas Kad Murid — paparan kamera kecil (≤ 240 px lebar) supaya mesej imbasan dan butang Batal kekal dalam skrin', async () => {
    await buka(t.page, A.asas + '/wardenku/?buka=permohonan');
    await t.page.click('.kenal-card .qr-btn');
    await t.page.waitForSelector('#scanModal #qrErrorBox .qr-scan-error');                  // tiada kamera dalam ujian: mesej dipaparkan
    // tiru video potret 3:4 daripada kamera telefon (memenuhi lebar bekasnya, seperti html5-qrcode)
    await t.page.evaluate(() => { document.getElementById('qrReaderBox').innerHTML = '<video style="width:100%; aspect-ratio:3/4; background:#234;"></video>'; });
    await t.page.waitForTimeout(300);
    const ukur = await t.page.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect(), kam = r('#qrReaderBox'), mesej = r('#qrErrorBox .qr-scan-error'), batal = r('#scanModal .modal-actions button');
      return { lebar: Math.round(kam.width), tinggi: Math.round(kam.height), tengah: Math.abs((kam.left + kam.right) / 2 - window.innerWidth / 2) < 2,
        mesejDiBawahKamera: mesej.top >= kam.bottom && mesej.top < r('#qrFileInput').top, mesejKelihatan: mesej.bottom <= window.innerHeight, batalKelihatan: batal.bottom <= window.innerHeight };
    });
    assert.deepStrictEqual(ukur, { lebar: 240, tinggi: 320, tengah: true, mesejDiBawahKamera: true, mesejKelihatan: true, batalKelihatan: true });
    await tangkap(t.page, 'wardenku-10-imbas-kad-telefon');
    await t.page.click('#scanModal .modal-actions button');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  await browser.close();
  A.s.close(); B.s.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
