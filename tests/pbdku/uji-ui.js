/* Ujian hujung-ke-hujung PBDku edisi Firebase: pelayar sebenar (Edge/Chrome) + antara muka sebenar
 * (public/pbdku/index.html, pdf.js & pdf-lib sebenar) + API sebenar (Pbdku.gs) di atas Google Sheet,
 * Drive & Firebase Auth tiruan. Guna: cd tests && npm install && node pbdku/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const { muatPelayan, isiData, ID_FOLDER } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const AHMAD = 'm-1000001@moe-dl.edu.my', IMAN = 'm-1000004@moe-dl.edu.my', LUAR = 'm-9999999@moe-dl.edu.my';
const ADMIN_TAB = 'cikgu.dua@kusess.edu.my';

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 3).join('\n      ')); }
}

/** PDF laporan: setiap entri = satu halaman; baris teks seperti pelaporan PBD sebenar. */
async function binaPdf(halaman) {
  const doc = await PDFDocument.create();
  const fon = await doc.embedFont(StandardFonts.Helvetica);
  for (const baris of halaman) {
    const p = doc.addPage([595, 842]);
    baris.forEach((t, i) => p.drawText(t, { x: 50, y: 780 - i * 26, size: 13, font: fon }));
  }
  return Buffer.from(await doc.save());
}
const halMurid = (nama, kp) => ['PELAPORAN PENTAKSIRAN BILIK DARJAH 2026', 'NAMA MURID : ' + nama, 'ID PENGENALAN : ' + kp,
  'TINGKATAN / TAHUN : TINGKATAN SATU (AMANAH)', 'BAHASA MELAYU : TP5', 'MATEMATIK : TP4'];

(async () => {
  /* ---- data: Sheet & Drive tiruan, satu laporan lama dengan PDF sebenar ---- */
  const p = muatPelayan();
  const { failLama } = isiData(p);
  const pdfLama = await binaPdf([['PELAPORAN PBD PERTENGAHAN TAHUN 2026', 'NAMA MURID : NUR IMAN BINTI HASSAN', 'ID PENGENALAN : 120404-10-1234']]);
  p.drive.fail.get(failLama).bait = p.sandbox.Utilities.base64Decode(pdfLama.toString('base64'));
  const pdfKelas = await binaPdf([
    halMurid('AHMAD BIN ALI', '130101-10-1231'), ['ULASAN GURU KELAS', 'Murid menunjukkan prestasi yang baik.'],
    halMurid('SITI AISYAH BINTI OMAR', '130202-10-1232'), halMurid('ORANG BAHARU BIN LUAR', '130909-10-1239')]);
  const failKelas = path.join(OUT, 'pbd-1-amanah.pdf');
  fs.writeFileSync(failKelas, pdfKelas);

  /* ---- pelayan: public/ + API tiruan ---- */
  const panggilan = [];
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api' && req.method === 'POST') {
      let badan = '';
      req.on('data', (c) => { badan += c; });
      req.on('end', () => {
        try { panggilan.push(JSON.parse(badan).fn); } catch (e) {}
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(p.doPostMentah(badan));
      });
      return;
    }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    if (fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/pbdku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    if (fail === '/sw.js') isi = Buffer.from('/* tiada service worker semasa ujian */');
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;

  let browser;
  try { browser = await chromium.launch({ channel: 'msedge', headless: true }); }
  catch (e) { browser = await chromium.launch({ channel: 'chrome', headless: true }); }
  const nm = path.join(__dirname, '..', 'node_modules');
  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    // pustaka PDF yang sama (versi tetap) dihidangkan dari node_modules
    await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/*', (r) => r.fulfill({
      contentType: 'text/javascript', body: fs.readFileSync(path.join(nm, 'pdfjs-dist', 'build', path.basename(new URL(r.request().url()).pathname))) }));
    await ctx.route('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: fs.readFileSync(path.join(nm, 'pdf-lib', 'dist', 'pdf-lib.min.js')) }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => ralat.push(String(e)));
    return { ctx, page, ralat };
  }
  const nampak = (page, sel) => page.locator(sel).isVisible();
  async function logGoogle(page, emel) {
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click('#btnLogMasuk');
  }
  const tangkap = (page, nama) => page.screenshot({ path: path.join(OUT, nama + '.png') });
  /** Ikon rumah di header: kelihatan, butang pertama, menghala ke MyKUSESS, dan header tidak melimpah ke sisi. */
  async function semakRumah(page) {
    assert.ok(await nampak(page, 'header #btnRumah'));
    assert.strictEqual(await page.getAttribute('#btnRumah', 'href'), '/');
    assert.strictEqual(await page.getAttribute('#btnRumah', 'aria-label'), 'Kembali ke MyKUSESS');
    const k = await page.evaluate(() => {
      const b = document.getElementById('btnRumah').getBoundingClientRect();
      // butang pertama yang KELIHATAN: ← (btnKepalaKembali) hanya muncul apabila pengguna bukan di paparan lalai
      return { pertama: ([...document.querySelector('header .kanan-h').children].find((x) => x.offsetParent) || {}).id, ikon: !!document.querySelector('#btnRumah svg'),
        kiri: b.left, kanan: b.right, skrin: document.documentElement.clientWidth,
        limpah: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    assert.ok(k.pertama === 'btnRumah' && k.ikon, JSON.stringify(k));
    assert.ok(k.kiri >= 0 && k.kanan <= k.skrin && k.limpah <= 0, JSON.stringify(k));
  }

  /* ---------------- Ibu bapa (telefon) ---------------- */
  console.log('\n== Ibu bapa: log masuk dengan akaun DELIMa anak ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await uji('halaman dibuka: minta log masuk DELIMa, tiada data dimuat', async () => {
    await t.page.goto(asas + '/pbdku/');
    await t.page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.strictEqual(await t.page.textContent('#tiadaTajuk'), 'Sila log masuk dengan akaun DELIMa');
    assert.ok(/Log masuk dengan akaun DELIMa anak/.test(await t.page.textContent('#btnLogMasuk')));
    assert.ok(!(await nampak(t.page, '#btnKeluar')));
    assert.deepStrictEqual(panggilan, []);
    await tangkap(t.page, 'pbdku-01-log-masuk');
  });
  await uji('ikon rumah di header (telefon, belum log masuk) → pautan ke MyKUSESS', async () => semakRumah(t.page));
  await uji('akaun Gmail peribadi: ditolak di klien dengan penjelasan, tiada panggilan pelayan', async () => {
    await logGoogle(t.page, 'ibubapa@gmail.com');
    await t.page.waitForFunction(() => document.getElementById('tiadaTajuk').textContent === 'Akaun ini bukan akaun DELIMa');
    assert.ok((await t.page.textContent('#tiadaEmel')).includes('ibubapa@gmail.com'));
    assert.deepStrictEqual(panggilan, []);
  });
  await uji('akaun DELIMa di luar senarai murid: skrin "tidak ditemui" + butang tukar akaun', async () => {
    await logGoogle(t.page, LUAR);
    await t.page.waitForFunction(() => document.getElementById('tiadaTajuk').textContent === 'Akaun tidak ditemui dalam senarai murid');
    assert.ok((await t.page.textContent('#tiadaEmel')).includes(LUAR));
    assert.ok(/Tukar kepada akaun DELIMa anak/.test(await t.page.textContent('#btnLogMasuk')));
    assert.ok(await nampak(t.page, '#btnKeluar'));
  });
  await uji('akaun DELIMa anak: nama murid & laporan anak itu sahaja', async () => {
    await logGoogle(t.page, IMAN);
    await t.page.waitForSelector('#vIbuBapa:not(.tersembunyi)');
    assert.strictEqual(await t.page.textContent('#ibNama'), 'NUR IMAN BINTI HASSAN');
    assert.ok((await t.page.textContent('#ibLencana')).includes(IMAN));
    assert.strictEqual(await t.page.locator('#ibSenarai .laporan-kad').count(), 1);
    assert.ok(/PBD Pertengahan Tahun 2026/.test(await t.page.textContent('#ibSenarai')));
    assert.strictEqual(await t.page.textContent('#versi'), 'v2.2.0');
    await tangkap(t.page, 'pbdku-02-ibu-bapa');
  });
  await uji('Lihat: PDF dipaparkan dalam app (pdf.js)', async () => {
    await t.page.locator('#ibSenarai .laporan-kad button', { hasText: 'Lihat' }).click();
    await t.page.waitForSelector('#pHalaman canvas');
    await t.page.waitForFunction(() => { const c = document.querySelector('#pHalaman canvas'); return c && c.width > 300; });
    assert.ok(/1 halaman/.test(await t.page.textContent('#pKet')));
    await tangkap(t.page, 'pbdku-03-lihat-pdf');
    await t.page.click('#pemapar .btn-p[title="Tutup"]');
  });
  await uji('Muat turun: fail PDF sebenar diterima pelayar', async () => {
    const [muat] = await Promise.all([
      t.page.waitForEvent('download'),
      t.page.locator('#ibSenarai .laporan-kad button', { hasText: 'Muat turun' }).click(),
    ]);
    assert.ok(/NUR_IMAN_BINTI_HASSAN\.pdf$/.test(muat.suggestedFilename()));
    const simpan = path.join(OUT, 'muat-turun-iman.pdf');
    await muat.saveAs(simpan);
    assert.ok(fs.readFileSync(simpan).equals(pdfLama));
  });
  await uji('muat semula halaman → kekal log masuk; log keluar → kembali ke skrin log masuk', async () => {
    await t.page.reload();
    await t.page.waitForSelector('#vIbuBapa:not(.tersembunyi)');
    await semakRumah(t.page);   // dengan butang Log keluar turut dipaparkan (4 butang pada telefon)
    await tangkap(t.page, 'pbdku-ikon-rumah');
    await t.page.click('#btnKeluar');
    await t.page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.strictEqual(await t.page.textContent('#tiadaTajuk'), 'Sila log masuk dengan akaun DELIMa');
    assert.ok(!(await nampak(t.page, '#vIbuBapa')));
  });
  await uji('tiada ralat JavaScript (ibu bapa)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Admin (komputer) ---------------- */
  console.log('\n== Admin: muat naik PDF kelas, status, tetapan ==');
  const a = await konteks({ viewport: { width: 1100, height: 950 } });
  a.page.on('dialog', (d) => d.accept());
  await uji('admin (tab Admin) log masuk → paparan admin', async () => {
    await a.page.goto(asas + '/pbdku/');
    await a.page.waitForSelector('#vTiada:not(.tersembunyi)');
    await logGoogle(a.page, ADMIN_TAB);
    await a.page.waitForSelector('#vAdmin:not(.tersembunyi)');
    assert.ok(/Cikgu Dua · Admin/.test(await a.page.textContent('#subTajuk')));
    assert.strictEqual(await a.page.textContent('#bilLaporan'), '1');
    assert.ok(!(await nampak(a.page, '#kadTiadaSenarai')));
  });
  await uji('pilih PDF kelas → dipecah ikut murid, dipadankan dengan senarai DELIMa', async () => {
    await a.page.setInputFiles('#pilihFail', failKelas);
    await a.page.waitForSelector('#senaraiKumpulan .kumpulan .stat3');
    const k = a.page.locator('#senaraiKumpulan .kumpulan');
    assert.strictEqual(await k.locator('input').nth(0).inputValue(), 'PBD 2026');
    assert.strictEqual(await k.locator('input').nth(1).inputValue(), '1 AMANAH');
    assert.deepStrictEqual((await k.locator('.stat3 b').allTextContents()).map(Number), [3, 2, 1]);
    assert.ok(/Hal\. 1–2/.test(await k.locator('.rekod').nth(0).textContent()));       // halaman sambungan digabung
    assert.ok(/Tiada dalam senarai/.test(await k.locator('.rekod').nth(2).textContent()));
    await tangkap(a.page, 'pbdku-04-admin-muat-naik');
  });
  await uji('Muat naik → 3 PDF murid disimpan dalam folder kelas; PDF Ahmad mengandungi 2 halamannya sahaja', async () => {
    await a.page.click('#btnNaik');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => /Selesai! 3 laporan/.test(document.getElementById('mesej').textContent));
    const baris = p.ss.sheets.Laporan.d.slice(2);
    assert.strictEqual(baris.length, 3);
    assert.deepStrictEqual(baris.map((r) => r[4]), ['AHMAD BIN ALI', 'SITI AISYAH BINTI OMAR', 'ORANG BAHARU BIN LUAR']);
    assert.deepStrictEqual(baris.map((r) => r[5]), [AHMAD, 'm-1000002@moe-dl.edu.my', '']);
    assert.ok(baris.every((r) => r[1] === 'PBD 2026' && r[2] === '1 AMANAH' && r[8] === ADMIN_TAB));
    const f = p.drive.fail.get(baris[0][6]);
    assert.strictEqual(p.drive.folder.get(f.folder).nama, '1 AMANAH');
    assert.strictEqual(p.drive.folder.get(f.folder).induk, ID_FOLDER);
    const doc = await PDFDocument.load(Uint8Array.from(f.bait.map((b) => b & 255)));
    assert.strictEqual(doc.getPageCount(), 2);
    assert.strictEqual((await PDFDocument.load(Uint8Array.from(p.drive.fail.get(baris[1][6]).bait.map((b) => b & 255)))).getPageCount(), 1);
    assert.strictEqual(await a.page.textContent('#bilLaporan'), '4');
  });
  await uji('tab Laporan: kumpulan kelas & status ibu bapa', async () => {
    await a.page.click('.tab-modul button[data-tab="Laporan"]');
    await a.page.waitForSelector('#senaraiLaporan details');
    assert.strictEqual(await a.page.locator('#senaraiLaporan details').count(), 2);
    const stat = await a.page.locator('#statLaporan b').allTextContents();
    assert.ok(/^1 /.test(stat[0]));                 // Iman sudah lihat/muat turun
    assert.strictEqual(stat[3].trim(), '1');        // seorang tiada ID DELIMa
    await tangkap(a.page, 'pbdku-05-admin-laporan');
  });
  await uji('tab Tetapan: pautan ibu bapa = mykusess.web.app/pbdku/; bukan pemilik tidak nampak kad Sheet/Data', async () => {
    await a.page.click('.tab-modul button[data-tab="Tetapan"]');
    assert.strictEqual(await a.page.textContent('#pautanApp'), 'https://mykusess.web.app/pbdku/');
    assert.ok(!(await nampak(a.page, '#kadSenarai')) && !(await nampak(a.page, '#kadData')));
  });
  await uji('uji sebagai ibu bapa (pratonton) → kembali ke admin', async () => {
    await a.page.fill('#cariPratonton', 'AHMAD BIN ALI');
    await a.page.click('#btnPratonton');
    await a.page.waitForSelector('#bannerPratonton:not(.tersembunyi)');
    assert.strictEqual(await a.page.textContent('#ibNama'), 'AHMAD BIN ALI');
    assert.strictEqual(await a.page.locator('#ibSenarai .laporan-kad').count(), 1);
    await a.page.click('#bannerPratonton button');
    await a.page.waitForSelector('#vAdmin:not(.tersembunyi)');
  });
  await uji('log keluar admin → ibu bapa Ahmad log masuk pada pelayar sama: hanya laporan Ahmad, PDF 2 halaman', async () => {
    await a.page.click('#btnKeluar');
    await a.page.waitForSelector('#vTiada:not(.tersembunyi)');
    await logGoogle(a.page, AHMAD);
    await a.page.waitForSelector('#vIbuBapa:not(.tersembunyi)');
    assert.ok(!(await nampak(a.page, '#vAdmin')));
    assert.strictEqual(await a.page.locator('#ibSenarai .laporan-kad').count(), 1);
    assert.ok(/PBD 2026/.test(await a.page.textContent('#ibSenarai')));
    await a.page.locator('#ibSenarai .laporan-kad button', { hasText: 'Lihat' }).click();
    await a.page.waitForFunction(() => document.querySelectorAll('#pHalaman canvas').length === 2);
    assert.ok(/2 halaman/.test(await a.page.textContent('#pKet')));
    await a.page.keyboard.press('Escape');
  });
  await uji('tiada ralat JavaScript (admin)', async () => assert.deepStrictEqual(a.ralat, []));
  await a.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin PBDku ==');
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin PBDku → butang Masuk menghala ke /pbdku/ dalam tab yang sama; tiada nota Incognito', async () => {
    await m.page.goto(asas + '/');
    await m.page.waitForSelector('.role-card');
    await m.page.locator('.role-card', { hasText: 'PBDku' }).click();
    const masuk = m.page.locator('.pw-kad a.btn-masuk');
    await masuk.waitFor();
    assert.strictEqual(await masuk.getAttribute('href'), 'pbdku/');
    assert.strictEqual(await masuk.getAttribute('target'), null);
    assert.strictEqual(await m.page.locator('.pw-kad .pw-nota').count(), 0);
    await masuk.click();
    await m.page.waitForURL('**/pbdku/');
    await m.page.waitForSelector('#vTiada:not(.tersembunyi)');
    await m.page.click('footer a[href="/"]');
    await m.page.waitForSelector('.role-card');
  });
  await uji('tiada ralat JavaScript (portal)', async () => assert.deepStrictEqual(m.ralat, []));
  await m.ctx.close();

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
