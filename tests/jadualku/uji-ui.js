/* Ujian hujung-ke-hujung Jadualku: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/jadualku/index.html)
 * + API sebenar (Jadualku.gs) di atas Google Sheet, Google Drive & Firebase Auth tiruan. PDF ujian dilukis oleh PDF.js sebenar.
 * Guna: cd tests && npm install && node jadualku/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright-core');
const { muatPelayan, isiData, tambahFail, ID_FOLDER } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');
const { FIRESTORE_TIRUAN } = require('../portal/firestore-tiruan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const ADMIN = 'ibrahim.kadri@kusess.edu.my', HAMIDAH = 'g-10000001@moe-dl.edu.my', AHMAD = 'm-1000001@moe-dl.edu.my', LUAR = 'orang.luar@gmail.com';

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) {
    gagalList.push(nama);
    console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, process.env.RALAT_PENUH ? 40 : 6).join('\n      '));
  }
}

(async () => {
  const p = muatPelayan();
  isiData(p);
  p.jam = '2026-12-02 10:00:00';       // jam pelayan tiruan mesti lebih awal daripada jam sebenar: token tiruan pelayar tamat sejam selepas jam sebenar
  p.sandbox.console = { error() {}, log() {}, warn() {} };
  const idFail = (nama) => p.failJadual[nama].getId();
  const tetapan = () => JSON.parse(p.props.get('JW_TETAPAN'));

  /* ---- pelayan: public/ + API tiruan ---- */
  const panggilan = [];
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api' && req.method === 'POST') {
      let badan = '';
      req.on('data', (c) => { badan += c; });
      req.on('end', () => {
        try { const j = JSON.parse(badan); panggilan.push(j.fn); } catch (e) {}
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(p.doPostMentah(badan));
      });
      return;
    }
    if (url.pathname === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><title>kosong</title>'); return; }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    if (fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/jadualku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    if (fail === '/sw.js') isi = Buffer.from('/* tiada service worker semasa ujian */');
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;

  let browser;
  for (let cuba = 0; cuba < 3 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN + FIRESTORE_TIRUAN : '/* tiruan */' }));
    await ctx.route(/api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#888" stroke-width="2"/></svg>' }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    return { ctx, page, ralat };
  }
  const TELEFON = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const nampak = (page, sel) => page.locator(sel).first().isVisible();
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const tiadaLimpah = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const tungguMesej = (page, teks, jenis) => page.waitForFunction(([x, j]) => { const m = document.getElementById('mesej'); return new RegExp('\\b' + j + '\\b').test(m.className) && m.textContent.indexOf(x) >= 0; }, [teks, jenis || 'ok']);
  const tab = (page) => page.$$eval('#tabModul button', (x) => x.map((b) => b.textContent.trim()));
  /** Tekan Simpan tetapan dan tunggu jawapannya. Mesej lama dibuang dahulu (ia kekal 4.5 saat) supaya yang ditunggu ialah simpanan INI. */
  async function simpanAdmin(page, ketuk) {
    await page.evaluate(() => { const m = document.getElementById('mesej'); m.className = 'mesej'; m.textContent = ''; });
    if (ketuk) await page.tap('#btnSimpanTetapan'); else await page.click('#btnSimpanTetapan');
    await tungguMesej(page, 'Tetapan Jadualku disimpan.');
  }
  const keTab = async (page, nama) => { await page.click('#tabModul button[data-tab="' + nama + '"]'); await page.waitForSelector('#tabModul button[data-tab="' + nama + '"].on'); };
  /** Log masuk "Google" tiruan dengan emel ini dan tunggu app (atau paparan akaun tidak dikenali). */
  async function masuk(page, emel, tunggu) {
    await page.goto(asas + '/jadualku/');
    await page.waitForSelector('#btnLogMasuk');
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click('#btnLogMasuk');
    await page.waitForSelector(tunggu || '#vApp:not(.tersembunyi)');
  }
  /** Kanvas dalam pemapar: [lebar piksel, tinggi piksel, lebar CSS, ada kandungan PDF (jalur hijau contoh)]. */
  const kanvas = (page, sel) => page.$$eval(sel || '#plIsi canvas', (cs) => cs.map((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let hijau = 0;
    for (let i = 0; i < d.length; i += 40) if (d[i + 1] > d[i] + 30 && d[i + 1] > d[i + 2] + 20) hijau++;
    return [c.width, c.height, Math.round(c.getBoundingClientRect().width), hijau > 20];
  }));
  const tungguPemapar = async (page, nama) => {
    await page.waitForSelector('#modalPdfLihat:not(.tersembunyi) #plIsi canvas');
    if (nama) await page.waitForFunction((n) => document.getElementById('plNama').textContent === n && !document.getElementById('plMuat').disabled, nama);
  };

  /* ---------------- Guru (komputer) ---------------- */
  console.log('\n== Guru (komputer) ==');
  const g = await konteks({ viewport: { width: 1000, height: 900 } });
  await uji('tanpa log masuk: penerangan dan butang Log masuk dengan ID DELIMa; pelayan tidak dipanggil', async () => {
    await g.page.goto(asas + '/jadualku/');
    await g.page.waitForSelector('#btnLogMasuk');
    assert.strictEqual(await g.page.textContent('#versi'), 'v1.4.1');
    const teks = await g.page.textContent('#vMasuk');
    assert.ok(/ID DELIMa murid untuk melihat jadual waktu kelas/.test(teks) && /ID DELIMa guru untuk melihat semua jadual/.test(teks));
    for (const sel of ['#vApp', '#btnKeluar', '#btnSegar']) assert.ok(!(await nampak(g.page, sel)), sel);
    assert.deepStrictEqual(panggilan, []);
    await tangkap(g.page, 'jadualku-01-log-masuk');
  });
  await uji('guru log masuk: enam tab; tab Saya memaparkan versi jadual, jadual sendiri dengan lakaran halaman pertama dan kotak carian', async () => {
    await masuk(g.page, HAMIDAH);
    assert.deepStrictEqual(await tab(g.page), ['Saya', 'Guru', 'Kelas', 'Bilik', 'Induk', 'Panduan']);
    assert.strictEqual(await g.page.textContent('#subTajuk'), 'NOR HAMIDAH BINTI AHMAD');
    const kuasa = await g.page.textContent('#kadKuasa');
    assert.ok(/Jadual waktu 2026 · V4\.16\./.test(kuasa) && /Kemas kini terakhir: 30 Nov 2026 \(2 jadual berubah, bertanda Baharu\)/.test(kuasa), kuasa);
    await g.page.waitForSelector('#lakar.sedia canvas');
    const lakar = await kanvas(g.page, '#lakar canvas');
    assert.ok(lakar[0][0] > lakar[0][1] && lakar[0][3], JSON.stringify(lakar));               // A4 melintang, ada kandungan
    assert.ok(/NOR HAMIDAH BINTI AHMAD/.test(await g.page.textContent('#kadMilik')) && /Jadual waktu guru · dikemas kini 20 Nov 2026/.test(await g.page.textContent('#kadMilik')));
    assert.deepStrictEqual(panggilan, ['muatAwal', 'fail']);
    assert.ok(await nampak(g.page, '#btnKeluar') && await nampak(g.page, '#btnSegar'));
    await tangkap(g.page, 'jadualku-02-guru-saya', true);
  });
  await uji('carian merentas guru, kelas dan bilik; tiada padanan → mesej; kosongkan carian → jadual sendiri kembali', async () => {
    await g.page.fill('#cari', 'makmal');
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-buka b', (x) => x.map((b) => b.textContent.trim())), ['MAKMAL FIZIK 1']);
    assert.ok(/Bilik · Dikemas kini 20 Nov 2026/.test(await g.page.textContent('#hasil')) && !(await nampak(g.page, '#kadMilik')));
    await g.page.fill('#cari', 'nilam');
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-buka b', (x) => x.map((b) => b.textContent.trim())), ['2 NILAM', '5 NILAM DLP']);
    await g.page.fill('#cari', 'hali haz');                                                     // semua perkataan, mana-mana susunan
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-buka b', (x) => x.map((b) => b.textContent.trim())), ['HAZLIZA BINTI ABD HALIM Baharu']);
    await tangkap(g.page, 'jadualku-03-guru-carian');
    await g.page.fill('#cari', 'zzz');
    assert.ok(/Tiada jadual yang sepadan dengan “zzz”/.test(await g.page.textContent('#hasil')));
    assert.strictEqual(await g.page.evaluate(() => document.activeElement.id), 'cari');
    await g.page.fill('#cari', '');
    assert.ok(await nampak(g.page, '#kadMilik') && await nampak(g.page, '#lakar canvas'));
  });
  await uji('semat: bintang menambah pintasan dalam tab Saya; kekal selepas halaman dimuat semula; disimpan mengikut nama jadual, bukan id fail', async () => {
    assert.ok(/0 jadual/.test(await g.page.textContent('#kadSemat')));
    await g.page.fill('#cari', 'makmal');
    await g.page.click('#hasil .jw-semat');
    assert.strictEqual(await g.page.getAttribute('#hasil .jw-semat', 'aria-pressed'), 'true');
    await keTab(g.page, 'Kelas');
    await g.page.click('.jw-kls[aria-label="5 NILAM DLP"]');
    await tungguPemapar(g.page, '5 NILAM DLP');
    await g.page.click('#plSemat');
    assert.strictEqual(await g.page.getAttribute('#plSemat', 'aria-pressed'), 'true');
    await g.page.keyboard.press('Escape');
    assert.ok(await nampak(g.page, '.jw-kls[aria-label="5 NILAM DLP"] .semat-titik'));
    await g.page.reload();
    await g.page.waitForSelector('#kadSemat .jw-pintas');
    assert.deepStrictEqual(await g.page.$$eval('#kadSemat .jw-pintas button', (x) => x.map((b) => b.textContent.trim())), ['MAKMAL FIZIK 1', '5 NILAM DLP']);
    const simpan = await g.page.evaluate(() => localStorage.getItem('jadualku_semat_v1'));
    assert.deepStrictEqual(JSON.parse(simpan), { ['uid-' + HAMIDAH]: ['bilik:MAKMAL FIZIK 1', 'kelas:5 NILAM DLP'] });
    await tangkap(g.page, 'jadualku-04-guru-semat', true);
    await g.page.click('#kadSemat .jw-pintas button >> nth=0');
    await tungguPemapar(g.page, 'MAKMAL FIZIK 1');
    await g.page.click('#plSemat');                                                               // buang semat dari dalam pemapar
    await g.page.click('#plTutup');
    assert.deepStrictEqual(await g.page.$$eval('#kadSemat .jw-pintas button', (x) => x.map((b) => b.textContent.trim())), ['5 NILAM DLP']);
  });
  await uji('tab Guru: senarai mengikut abjad dengan huruf pemisah, baris sendiri bertanda Saya, jadual yang berubah bertanda Baharu; carian nama', async () => {
    await keTab(g.page, 'Guru');
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-huruf', (x) => x.map((b) => b.textContent)), ['H', 'N', 'S', 'Z']);
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-buka b', (x) => x.map((b) => b.textContent.trim().replace(/\s+/g, ' '))),
      ['HAZLIZA BINTI ABD HALIM Baharu', 'NOR HAMIDAH BINTI AHMAD Saya', 'SALIZA BINTI ABDUL GHANI', 'ZAINAB BINTI OMAR']);
    assert.strictEqual(await g.page.$$eval('#hasil .jw-baris.saya', (x) => x.length), 1);
    await g.page.fill('#cari', 'saliza');
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-buka b', (x) => x.map((b) => b.textContent.trim())), ['SALIZA BINTI ABDUL GHANI']);
    await g.page.fill('#cari', '');
    await tangkap(g.page, 'jadualku-05-guru-senarai', true);
  });
  await uji('tab Kelas: kelas dikumpul mengikut tingkatan; tekan kelas → pemapar melukis PDF; anak panah sebelum / selepas mengikut susunan senarai', async () => {
    await keTab(g.page, 'Kelas');
    assert.deepStrictEqual(await g.page.$$eval('#kadKelas .jw-tkt h3', (x) => x.map((b) => b.textContent)), ['Tingkatan 1', 'Tingkatan 2', 'Tingkatan 5']);
    assert.deepStrictEqual(await g.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP']);
    assert.deepStrictEqual(await g.page.$$eval('#kadKelas .jw-kls.baharu', (x) => x.map((b) => b.getAttribute('aria-label'))), ['2 INTAN DLP']);
    await tangkap(g.page, 'jadualku-06-guru-kelas', true);
    await g.page.click('.jw-kls[aria-label="1 BERLIAN"]');
    await tungguPemapar(g.page, '1 BERLIAN');
    assert.strictEqual(await g.page.textContent('#plSub'), 'Kelas · dikemas kini 20 Nov 2026');
    assert.strictEqual(await g.page.textContent('#plKira'), 'Kelas 1 / 5');
    assert.deepStrictEqual([await g.page.isDisabled('#plSblm'), await g.page.textContent('#plSlpsNama')], [true, '1 DELIMA']);
    const k = await kanvas(g.page);
    assert.ok(k.length === 1 && k[0][0] > k[0][1] && k[0][3], JSON.stringify(k));
    assert.ok(!(await nampak(g.page, '#plPetua')));                                              // komputer: helaian sudah cukup besar
    await tangkap(g.page, 'jadualku-07-pemapar-komputer');
    await g.page.click('#plSlps');
    await tungguPemapar(g.page, '1 DELIMA');
    assert.deepStrictEqual([await g.page.textContent('#plKira'), await g.page.textContent('#plSblmNama'), await g.page.textContent('#plSlpsNama')], ['Kelas 2 / 5', '1 BERLIAN', '2 INTAN DLP']);
    await g.page.keyboard.press('ArrowLeft');
    await tungguPemapar(g.page, '1 BERLIAN');
  });
  await uji('pemapar: zum membesarkan helaian; Putar memusingkan helaian 90°; Escape menutup', async () => {
    const asal = (await kanvas(g.page))[0];
    await g.page.click('#plBesar'); await g.page.click('#plBesar');
    await g.page.waitForFunction(() => document.getElementById('plPeratus').textContent === '150%');
    await g.page.waitForFunction((l) => { const c = document.querySelector('#plIsi canvas'); return c && c.getBoundingClientRect().width > l * 1.4; }, asal[2]);
    assert.ok(await g.page.evaluate(() => { const i = document.getElementById('plIsi'); return i.scrollWidth > i.clientWidth; }));      // boleh ditatal ke sisi
    await g.page.click('#plPutar');
    await g.page.waitForFunction(() => { const c = document.querySelector('#plIsi canvas'); return c && c.height > c.width && document.getElementById('plPeratus').textContent === '100%'; });
    assert.strictEqual(await g.page.getAttribute('#plPutar', 'aria-pressed'), 'true');
    assert.ok((await kanvas(g.page))[0][3]);
    await g.page.click('#plPutar');
    await g.page.waitForFunction(() => { const c = document.querySelector('#plIsi canvas'); return c && c.width > c.height; });
    for (let i = 0; i < 2; i++) await g.page.click('#plKecil');                                    // 100% → 75% → 50% (had bawah)
    assert.ok(await g.page.isDisabled('#plKecil') && (await g.page.textContent('#plPeratus')) === '50%');
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalPdfLihat')));
    assert.strictEqual(await g.page.evaluate(() => document.body.style.overflow), '');
  });
  await uji('Muat turun dalam pemapar menyimpan PDF asal dengan nama fail asal; PDF yang sama tidak diambil dua kali daripada pelayan', async () => {
    panggilan.length = 0;
    await g.page.click('.jw-kls[aria-label="1 BERLIAN"]');
    await tungguPemapar(g.page, '1 BERLIAN');
    assert.deepStrictEqual(panggilan, []);                                                       // sudah dalam ingatan
    const [muat] = await Promise.all([g.page.waitForEvent('download'), g.page.click('#plMuat')]);
    assert.strictEqual(muat.suggestedFilename(), '2026 V4.16 1 BERLIAN.pdf');
    const simpan = path.join(OUT, 'jadualku-muat-turun.pdf');
    await muat.saveAs(simpan);
    assert.ok(fs.readFileSync(simpan).equals(Buffer.from(Uint8Array.from(p.failJadual['2026 V4.16 1 BERLIAN.pdf'].bait.map((b) => b & 255)))));
    assert.ok(/^blob:/.test(await g.page.getAttribute('#plBuka', 'href')));
    await g.page.click('#plTutup');
  });
  await uji('tab Bilik (grid dengan carian) dan tab Induk (Lihat / Muat turun terus pada komputer)', async () => {
    await keTab(g.page, 'Bilik');
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-kls', (x) => x.map((b) => b.textContent.trim())), ['BILIK KULIAH 2', 'DEWAN BESAR', 'MAKMAL FIZIK 1', 'PSS', 'TAN MEI LING']);
    await g.page.fill('#cari', 'dewan');
    assert.deepStrictEqual(await g.page.$$eval('#hasil .jw-kls', (x) => x.map((b) => b.textContent.trim())), ['DEWAN BESAR']);
    await g.page.fill('#cari', '');
    await tangkap(g.page, 'jadualku-08-guru-bilik', true);
    await keTab(g.page, 'Induk');
    assert.deepStrictEqual(await g.page.$$eval('.jw-induk .atas b', (x) => x.map((b) => b.textContent.trim())), ['JADUAL INDUK GURU', 'JADUAL INDUK KELAS']);
    const [muat] = await Promise.all([g.page.waitForEvent('download'), g.page.click('.jw-induk [data-muat] >> nth=1')]);
    assert.strictEqual(muat.suggestedFilename(), '2026 V4.16 JADUAL INDUK KELAS.pdf');
    await tungguMesej(g.page, 'PDF disimpan: 2026 V4.16 JADUAL INDUK KELAS.pdf');
    await g.page.click('.jw-induk [data-buka] >> nth=0');
    await tungguPemapar(g.page, 'JADUAL INDUK GURU');
    assert.strictEqual(await g.page.textContent('#plKira'), 'Induk 1 / 2');
    await g.page.click('#plTutup');
    await tangkap(g.page, 'jadualku-09-guru-induk', true);
  });
  await uji('versi lama untuk rujukan: senarai Versi di bahagian atas; pilih versi lama → jadual versi itu, jalur peringatan pada setiap tab; Versi semasa → kembali', async () => {
    await keTab(g.page, 'Saya');
    assert.deepStrictEqual(await g.page.$$eval('#pilihVersi option', (x) => x.map((o) => o.textContent)), ['2026 · V4.16 (semasa)', '2026 · V4.9', '2025 · V5.2']);
    assert.ok(!(await nampak(g.page, '#jalurVersi')));
    panggilan.length = 0;
    await g.page.selectOption('#pilihVersi', '2026 V4.9');
    await g.page.waitForSelector('#jalurVersi:not(.tersembunyi)');
    assert.ok(/Anda sedang melihat versi lama 2026 · V4\.9, untuk rujukan sahaja\./.test(await g.page.textContent('#jalurVersi')));
    assert.ok(/Jadual waktu 2026 · V4\.9 \(versi lama\)\./.test(await g.page.textContent('#kadKuasa')) && (await g.page.inputValue('#pilihVersi')) === '2026 V4.9');
    assert.deepStrictEqual(await tab(g.page), ['Saya', 'Guru', 'Kelas', 'Bilik', 'Panduan']);              // versi itu tiada jadual induk
    await g.page.waitForSelector('#lakar.sedia canvas');                                           // jadual sendiri versi lama
    assert.deepStrictEqual(panggilan, ['muatAwal', 'fail']);
    await tangkap(g.page, 'jadualku-24-versi-lama', true);
    await keTab(g.page, 'Kelas');
    assert.ok(await nampak(g.page, '#jalurVersi'));
    assert.deepStrictEqual(await g.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN']);
    await g.page.click('.jw-kls[aria-label="1 BERLIAN"]');
    await tungguPemapar(g.page, '1 BERLIAN');
    const [muat] = await Promise.all([g.page.waitForEvent('download'), g.page.click('#plMuat')]);
    assert.strictEqual(muat.suggestedFilename(), '2026 V4.9 1 BERLIAN.pdf');                        // fail versi lama, bukan versi semasa
    await g.page.click('#plTutup');
    await g.page.click('#jalurVersi button');
    await g.page.waitForFunction(() => document.getElementById('jalurVersi').classList.contains('tersembunyi') && document.querySelectorAll('#kadKelas .jw-kls').length === 5);
    assert.deepStrictEqual(await tab(g.page), ['Saya', 'Guru', 'Kelas', 'Bilik', 'Induk', 'Panduan']);
    await g.page.click('.jw-kls[aria-label="1 BERLIAN"]');
    await tungguPemapar(g.page, '1 BERLIAN');
    const [muat2] = await Promise.all([g.page.waitForEvent('download'), g.page.click('#plMuat')]);
    assert.strictEqual(muat2.suggestedFilename(), '2026 V4.16 1 BERLIAN.pdf');
    await g.page.click('#plTutup');
  });
  await uji('fail yang tidak dapat dibuka: mesej dalam pemapar dengan Cuba lagi; butang muat turun tidak aktif', async () => {
    const f = p.failJadual['2026 V4.16 BILIK KULIAH 2.pdf'], asal = f.getBlob;
    f.getBlob = () => { throw new Error('Drive sibuk'); };
    await keTab(g.page, 'Bilik');
    await g.page.click('#hasil .jw-kls >> nth=0');
    await g.page.waitForSelector('#plIsi .kosong');
    assert.ok(/Fail jadual tidak dapat dibuka\. Muat semula dan cuba lagi\./.test(await g.page.textContent('#plIsi')));
    assert.ok(await g.page.isDisabled('#plMuat') && !(await nampak(g.page, '#plBuka')));
    f.getBlob = asal;
    await g.page.click('#plIsi [data-buka]');
    await tungguPemapar(g.page, 'BILIK KULIAH 2');
    await g.page.click('#plTutup');
  });
  await uji('guru bukan admin tiada tab Admin; Panduan guru; tiada ralat JavaScript', async () => {
    assert.ok((await tab(g.page)).indexOf('Admin') < 0);
    await keTab(g.page, 'Panduan');
    assert.ok(/Semat jadual yang kerap dilihat/.test(await g.page.textContent('#isiTab')));
    assert.deepStrictEqual(g.ralat, []);
  });
  await uji('log keluar: jadual dibuang daripada skrin dan paparan log masuk kembali', async () => {
    await g.page.click('#btnKeluar');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.strictEqual(await g.page.evaluate(() => document.getElementById('isiTab').innerHTML + document.getElementById('tabModul').innerHTML), '');
    assert.ok(!/HAMIDAH/.test(await g.page.textContent('body')));
  });
  await uji('akaun yang bukan guru dan bukan murid: "Akaun ini tidak dikenali" dengan emelnya; tiada jadual', async () => {
    await g.page.evaluate((e) => localStorage.setItem('uji_emel', e), LUAR);
    await g.page.click('#btnLogMasuk');
    await g.page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#tiadaTajuk'), 'Akaun ini tidak dikenali');
    assert.ok(/tiada dalam senarai murid atau senarai guru/.test(await g.page.textContent('#tiadaTeks')) && (await g.page.textContent('#tiadaEmel')).trim() === LUAR);
    assert.ok(!(await nampak(g.page, '#vApp')) && !(await nampak(g.page, '#btnCubaLagi')));
    await tangkap(g.page, 'jadualku-10-akaun-tidak-dikenali');
  });
  await uji('akaun bertanda TPS (telah pindah sekolah): "Akses sudah ditamatkan"; tiada jadual dan tiada butang Cuba lagi', async () => {
    await g.page.evaluate((e) => localStorage.setItem('uji_emel', e), 'm-1100007@moe-dl.edu.my');          // murid ujian: Tahap/Tgkt dan Kelas = TPS
    await g.page.click('#vTiada .btn');
    await g.page.waitForFunction(() => document.getElementById('tiadaTajuk').textContent === 'Akses sudah ditamatkan');
    assert.ok(/bertanda TPS \(telah pindah sekolah\)/.test(await g.page.textContent('#tiadaTeks')) && (await g.page.textContent('#tiadaEmel')).trim() === 'm-1100007@moe-dl.edu.my');
    assert.ok(!(await nampak(g.page, '#vApp')) && !(await nampak(g.page, '#btnCubaLagi')));
    assert.strictEqual(await g.page.evaluate(() => document.getElementById('isiTab').innerHTML), '');
    await tangkap(g.page, 'jadualku-10b-akaun-tps');
  });
  await g.ctx.close();

  /* ---------------- Murid (telefon) ---------------- */
  console.log('\n== Murid (telefon) ==');
  const m = await konteks(TELEFON);
  await uji('murid log masuk: tab Kelas dan Panduan sahaja; Kelas saya dengan lakaran; semua kelas di bawah; tiada bintang semat', async () => {
    panggilan.length = 0;
    await masuk(m.page, AHMAD);
    assert.deepStrictEqual(await tab(m.page), ['Kelas', 'Panduan']);
    assert.strictEqual(await m.page.textContent('#subTajuk'), 'AHMAD BIN ALI · 1 BERLIAN');
    await m.page.waitForSelector('#lakar.sedia canvas');
    assert.ok(/Kelas saya/.test(await m.page.textContent('#kadMilik')) && /1 BERLIAN/.test(await m.page.textContent('#kadMilik')));
    assert.deepStrictEqual(await m.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP']);
    assert.deepStrictEqual(await m.page.$$eval('#kadKelas .jw-kls.saya', (x) => x.map((b) => b.textContent.trim())), ['BERLIANKelas saya']);
    assert.strictEqual(await m.page.$$eval('.jw-semat, .semat-titik, #cari', (x) => x.length), 0);
    assert.deepStrictEqual(panggilan, ['muatAwal', 'fail']);
    assert.ok(await tiadaLimpah(m.page));
    await tangkap(m.page, 'jadualku-11-telefon-murid', true);
  });
  await uji('murid tidak menerima nama guru, bilik atau jadual induk di mana-mana dalam halaman', async () => {
    const teks = await m.page.evaluate(() => document.documentElement.outerHTML + JSON.stringify(D));
    ['HAMIDAH', 'HAZLIZA', 'ZAINAB', 'MAKMAL', 'KULIAH', 'INDUK GURU', 'DEWAN BESAR'].forEach((x) => assert.ok(teks.indexOf(x) < 0, x));
    await keTab(m.page, 'Panduan');
    assert.ok(/Murid \(ID DELIMa murid\) boleh melihat jadual waktu kelas sahaja/.test(await m.page.textContent('#isiTab')));
    await keTab(m.page, 'Kelas');
  });
  await uji('pemapar pada telefon: helaian melintang muat lebar dengan petua Putar; Putar → helaian menegak memenuhi lebar skrin; tiada butang semat', async () => {
    await m.page.click('#kadMilik .jw-lakar');
    await tungguPemapar(m.page, '1 BERLIAN');
    assert.ok(await nampak(m.page, '#plPetua') && !(await nampak(m.page, '#plSemat')));
    const k = (await kanvas(m.page))[0];
    assert.ok(k[0] > k[1] && k[2] > 330 && k[2] <= 390 && k[3], JSON.stringify(k));
    assert.ok(k[0] >= k[2] * 2 - 2);                                                             // dilukis pada resolusi skrin (2x), bukan kabur
    await tangkap(m.page, 'jadualku-12-telefon-pemapar');
    await m.page.tap('#plPutar');
    await m.page.waitForFunction(() => { const c = document.querySelector('#plIsi canvas'); return c && c.height > c.width; });
    const pusing = (await kanvas(m.page))[0];
    assert.ok(pusing[2] > 330 && pusing[2] <= 390 && pusing[3] && !(await nampak(m.page, '#plPetua')), JSON.stringify(pusing));
    assert.ok(await tiadaLimpah(m.page));
    await tangkap(m.page, 'jadualku-13-telefon-pemapar-putar');
    await m.page.tap('#plSlps');
    await tungguPemapar(m.page, '1 DELIMA');
    assert.strictEqual(await m.page.getAttribute('#plPutar', 'aria-pressed'), 'false');
    await m.page.tap('#plTutup');
  });
  await uji('Muat turun pada telefon: popup Muat turun / Buka PDF dengan nama dan saiz fail', async () => {
    await m.page.tap('#kadMilik [data-muat]');
    await m.page.waitForSelector('#modalFail:not(.tersembunyi)');
    assert.ok(/^2026 V4\.16 1 BERLIAN\.pdf · \d+ KB$/.test(await m.page.textContent('#failNama')));
    assert.ok(/^blob:/.test(await m.page.getAttribute('#failBuka', 'href')));
    await tangkap(m.page, 'jadualku-14-telefon-muat-turun');
    const [muat] = await Promise.all([m.page.waitForEvent('download'), m.page.tap('#btnFailMuatTurun')]);
    assert.strictEqual(muat.suggestedFilename(), '2026 V4.16 1 BERLIAN.pdf');
    await m.page.tap('#modalFail .btn.sekunder');
    assert.ok(!(await nampak(m.page, '#modalFail')));
  });
  await uji('murid boleh merujuk versi lama (kelas sahaja); jika admin mengehadkannya kepada guru, senarai Versi hilang dan versi semasa dipaparkan', async () => {
    assert.deepStrictEqual(await m.page.$$eval('#pilihVersi option', (x) => x.map((o) => o.value)), ['2026 V4.16', '2026 V4.9', '2025 V5.2']);
    await m.page.selectOption('#pilihVersi', '2026 V4.9');
    await m.page.waitForSelector('#jalurVersi:not(.tersembunyi)');
    await m.page.waitForSelector('#lakar.sedia canvas');
    assert.deepStrictEqual(await m.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN']);
    assert.ok(!/HAMIDAH/.test(await m.page.evaluate(() => document.documentElement.outerHTML + JSON.stringify(D))));
    assert.ok(await tiadaLimpah(m.page));
    await tangkap(m.page, 'jadualku-25-telefon-murid-versi-lama', true);
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER, versiLama: 'guru' }));
    await m.page.tap('#btnSegar');
    await m.page.waitForFunction(() => !!D && D.versiJadual === '2026 V4.16' && document.getElementById('jalurVersi').classList.contains('tersembunyi') && document.querySelectorAll('#kadKelas .jw-kls').length === 5);
    assert.strictEqual(await m.page.$$eval('#pilihVersi', (x) => x.length), 0);
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER }));
  });
  await uji('tetapan "kelas sendiri sahaja": selepas muat semula murid hanya melihat Kelas saya', async () => {
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER, lihat: 'sendiri' }));
    await m.page.tap('#btnSegar');
    await m.page.waitForSelector('.jw-kuasa.kunci');
    await m.page.waitForSelector('#lakar.sedia canvas');
    assert.ok(/hanya boleh melihat jadual waktu kelas sendiri/.test(await m.page.textContent('.jw-kuasa.kunci')));
    assert.strictEqual(await m.page.$$eval('#kadKelas, .jw-kls', (x) => x.length), 0);
    await m.page.tap('#kadMilik [data-buka] >> nth=1');
    await tungguPemapar(m.page, '1 BERLIAN');
    assert.ok(!(await nampak(m.page, '#plLangkah')));                                            // satu jadual sahaja: tiada sebelum / selepas
    await m.page.tap('#plTutup');
    await tangkap(m.page, 'jadualku-15-telefon-murid-kelas-sendiri', true);
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER }));
    assert.deepStrictEqual(m.ralat, []);
  });
  await m.ctx.close();

  /* ---------------- Admin ---------------- */
  console.log('\n== Admin ==');
  const a = await konteks({ viewport: { width: 1000, height: 1000 } });
  await uji('admin: tujuh tab; tab Admin memaparkan folder, bilangan mengikut jenis, versi dan fail yang perlu semakan', async () => {
    await masuk(a.page, ADMIN);
    assert.deepStrictEqual(await tab(a.page), ['Saya', 'Guru', 'Kelas', 'Bilik', 'Induk', 'Panduan', 'Admin']);
    assert.ok(/tidak dijumpai dalam folder jadual/.test(await a.page.textContent('#kadMilik')));          // admin tiada fail jadual sendiri
    await keTab(a.page, 'Admin');
    assert.strictEqual(await a.page.inputValue('#aFolder'), 'https://drive.google.com/drive/folders/' + ID_FOLDER);
    assert.deepStrictEqual(await a.page.$$eval('.jw-status:not(.tiga) b', (x) => x.map((b) => b.textContent)), ['4', '5', '5', '2']);
    assert.deepStrictEqual(await a.page.$$eval('#aVersi option', (x) => x.map((o) => o.textContent.trim())),
      ['Automatik: versi terkini (2026 V4.16)', '2026 V4.16 · 16 fail', '2026 V4.9 · 2 fail', '2025 V5.2 · 1 fail']);
    assert.deepStrictEqual(await a.page.$$eval('#aPerlu .nf b', (x) => x.map((b) => b.textContent)), ['2026 V4.16 ZAINAB BINTI OMAR.pdf', '2026 V4.16 PSS.pdf', '2026 V4.16 TAN MEI LING.pdf']);
    assert.deepStrictEqual(await a.page.$$eval('.jw-status.tiga b', (x) => x.map((b) => b.textContent)), ['3', '3', '1']);
    assert.ok(!(await nampak(a.page, '#btnSimpanTetapan')));                                     // butang Simpan hanya muncul apabila ada perubahan
    await tangkap(a.page, 'jadualku-16-admin', true);
  });
  await uji('admin membetulkan jenis fail dan memadankan fail dengan guru; Simpan → jadual berubah serta-merta', async () => {
    await a.page.selectOption('select[data-jenis="TAN MEI LING"]', 'guru');
    assert.deepStrictEqual(await a.page.$$eval('select[data-jenis="PSS"] option', (x) => x.map((o) => o.value)), ['guru', 'kelas', 'bilik', 'induk']);
    await a.page.fill('#aCariSorok', 'pss');                                                      // sorok satu jadual: cari, kemudian tandakan
    assert.deepStrictEqual(await a.page.$$eval('#aSenaraiSorok .jw-pilih b', (x) => x.map((b) => b.textContent)), ['PSS']);
    await a.page.check('#aSenaraiSorok input[data-sorok="PSS"]');
    assert.strictEqual(await a.page.evaluate(() => document.activeElement.id === 'aCariSorok' || document.getElementById('aCariSorok').value), 'pss');
    await a.page.selectOption('select[data-milik="ZAINAB BINTI OMAR"]', 'IBRAHIM BIN KADRI');
    assert.ok(!(await a.page.isDisabled('#btnSimpanTetapan')));
    await simpanAdmin(a.page);
    const t = tetapan();
    assert.deepStrictEqual([t.jenis, t.milik, t.sorok], [{ 'TAN MEI LING': 'guru' }, { 'ZAINAB BINTI OMAR': 'IBRAHIM BIN KADRI' }, { PSS: 1 }]);
    assert.deepStrictEqual(await a.page.$$eval('.jw-status:not(.tiga) b', (x) => x.map((b) => b.textContent)), ['5', '5', '3', '2']);
    assert.deepStrictEqual(await a.page.$$eval('#aPerlu .nf b', (x) => x.map((b) => b.textContent)), ['2026 V4.16 TAN MEI LING.pdf']);
    await keTab(a.page, 'Saya');
    await a.page.waitForSelector('#lakar.sedia canvas');                                          // fail ZAINAB kini "Jadual saya" admin
    assert.ok(/IBRAHIM BIN KADRI/.test(await a.page.textContent('#kadMilik')));
    await keTab(a.page, 'Bilik');
    assert.deepStrictEqual(await a.page.$$eval('#hasil .jw-kls', (x) => x.map((b) => b.textContent.trim())), ['BILIK KULIAH 2', 'DEWAN BESAR', 'MAKMAL FIZIK 1']);
  });
  await uji('admin menetapkan capaian murid, tarikh berkuat kuasa dan makluman; semua fail boleh dibuka dalam senarai lipat', async () => {
    await keTab(a.page, 'Admin');
    await a.page.click('#aLihat [data-lihat="sendiri"]');
    assert.strictEqual(await a.page.getAttribute('#aLihat [data-lihat="sendiri"]', 'aria-pressed'), 'true');
    assert.strictEqual(await a.page.getAttribute('#aVersiLama [data-versilama="semua"]', 'aria-pressed'), 'true');
    await a.page.click('#aVersiLama [data-versilama="guru"]');
    assert.strictEqual(await a.page.getAttribute('#aVersiLama [data-versilama="guru"]', 'aria-pressed'), 'true');
    await a.page.fill('#aKuasa', '2026-11-30');
    await a.page.fill('#aMakluman', 'Jadual baharu selepas cuti penggal.');
    await a.page.click('#aSemua summary');
    await a.page.waitForSelector('#aSemua .jw-padan');
    assert.strictEqual(await a.page.$$eval('#aSemua .jw-padan', (x) => x.length), 16);
    assert.strictEqual(await a.page.inputValue('#aMakluman'), 'Jadual baharu selepas cuti penggal.');          // lukisan semula tidak membuang apa yang ditaip
    await simpanAdmin(a.page);
    const t = tetapan();
    assert.deepStrictEqual([t.lihat, t.kuasa, t.makluman, t.folder, t.versiLama], ['sendiri', '2026-11-30', 'Jadual baharu selepas cuti penggal.', ID_FOLDER, 'guru']);
    await keTab(a.page, 'Saya');
    const kuasa = await a.page.textContent('#kadKuasa');
    assert.ok(/Berkuat kuasa mulai 30 Nov 2026\./.test(kuasa) && /Jadual baharu selepas cuti penggal\./.test(kuasa), kuasa);
  });
  await uji('Jadual yang disorok: penapis jenis dengan bilangan, carian, Sorok semua dalam senarai; selepas Simpan guru tidak lagi melihatnya', async () => {
    await keTab(a.page, 'Admin');
    await a.page.fill('#aCariSorok', '');
    assert.strictEqual(await a.page.textContent('#aBilSorok'), '1 daripada 16 disorok');
    assert.deepStrictEqual(await a.page.$$eval('#aTapisSorok button', (x) => x.map((b) => b.textContent)), ['Semua16', 'Guru5', 'Kelas5', 'Bilik4', 'Induk2', 'Disorok1']);
    assert.strictEqual(await a.page.$$eval('#aSenaraiSorok .jw-pilih', (x) => x.length), 16);
    await a.page.click('#aTapisSorok [data-tapis="kelas"]');
    assert.strictEqual(await a.page.$$eval('#aSenaraiSorok .jw-pilih', (x) => x.length), 5);
    await a.page.locator('#aCariSorok').pressSequentially('nilam');
    assert.strictEqual(await a.page.evaluate(() => document.activeElement.id), 'aCariSorok');                 // kotak carian tidak dilukis semula semasa menaip
    assert.deepStrictEqual(await a.page.$$eval('#aSenaraiSorok .jw-pilih b', (x) => x.map((b) => b.textContent)), ['2 NILAM', '5 NILAM DLP']);
    assert.strictEqual((await a.page.textContent('#aSorokSemua')).trim(), 'Sorok semua dalam senarai (2)');
    assert.ok(await a.page.isDisabled('#aPaparSemua'));
    await a.page.click('#aSorokSemua');
    assert.deepStrictEqual(await a.page.$$eval('#aSenaraiSorok .jw-pilih', (x) => x.map((b) => [b.classList.contains('sorok'), b.querySelector('input').checked, b.querySelector('small').textContent])),
      [[true, true, 'Kelas · disorok'], [true, true, 'Kelas · disorok']]);
    assert.strictEqual(await a.page.textContent('#aBilSorok'), '3 daripada 16 disorok');
    await tangkap(a.page, 'jadualku-23-admin-sorok', true);
    await simpanAdmin(a.page);
    assert.deepStrictEqual(tetapan().sorok, { PSS: 1, '2 NILAM': 1, '5 NILAM DLP': 1 });
    assert.deepStrictEqual(await a.page.$$eval('.jw-status:not(.tiga) b', (x) => x.map((b) => b.textContent)), ['5', '3', '3', '2']);
    await keTab(a.page, 'Kelas');
    assert.deepStrictEqual(await a.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP']);
    const g2 = await konteks({ viewport: { width: 1000, height: 900 } });
    await masuk(g2.page, HAMIDAH);
    await keTab(g2.page, 'Kelas');
    assert.deepStrictEqual(await g2.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP']);
    await g2.ctx.close();
  });
  await uji('papar semula: penapis Disorok menyenaraikan yang disorok; buang tanda satu jadual, atau Papar semua dalam senarai', async () => {
    await keTab(a.page, 'Admin');
    assert.strictEqual(await a.page.inputValue('#aCariSorok'), 'nilam');                           // carian dan penapis kekal selepas Simpan
    await a.page.fill('#aCariSorok', '');
    await a.page.click('#aTapisSorok [data-tapis="sorok"]');
    assert.deepStrictEqual(await a.page.$$eval('#aSenaraiSorok .jw-pilih b', (x) => x.map((b) => b.textContent)), ['2 NILAM', '5 NILAM DLP', 'PSS']);
    await a.page.uncheck('#aSenaraiSorok input[data-sorok="2 NILAM"]');
    assert.deepStrictEqual(await a.page.$$eval('#aSenaraiSorok .jw-pilih', (x) => x.map((b) => b.classList.contains('sorok'))), [false, true, true]);      // baris kekal di tempatnya
    assert.strictEqual(await a.page.textContent('#aBilSorok'), '2 daripada 16 disorok');
    await a.page.fill('#aCariSorok', 'nilam');
    assert.strictEqual((await a.page.textContent('#aPaparSemua')).trim(), 'Papar semua dalam senarai (1)');
    await a.page.click('#aPaparSemua');
    assert.ok(/Tiada jadual yang sepadan/.test(await a.page.textContent('#aSenaraiSorok')));
    await simpanAdmin(a.page);
    assert.deepStrictEqual(tetapan().sorok, { PSS: 1 });
    await a.page.fill('#aCariSorok', '');
    await a.page.click('#aTapisSorok [data-tapis="semua"]');
    await keTab(a.page, 'Kelas');
    assert.strictEqual(await a.page.$$eval('#kadKelas .jw-kls', (x) => x.length), 5);
  });
  await uji('pautan folder yang tidak sah: mesej ralat, tetapan tidak berubah, apa yang ditaip kekal', async () => {
    await keTab(a.page, 'Admin');
    const sebelum = p.props.get('JW_TETAPAN');
    await a.page.fill('#aFolder', 'https://contoh.com/bukan-folder');
    await a.page.click('#btnSimpanTetapan');
    await tungguMesej(a.page, 'Pautan folder Google Drive tidak sah', 'ralat');
    assert.strictEqual(p.props.get('JW_TETAPAN'), sebelum);
    assert.strictEqual(await a.page.inputValue('#aFolder'), 'https://contoh.com/bukan-folder');
    assert.deepStrictEqual(a.ralat, []);
  });
  await uji('Google Sheet sekolah tidak dapat dibaca: amaran dengan tindakan di bahagian atas dan dalam Padanan nama fail; fail guru tidak disenaraikan sebagai perlu semakan', async () => {
    const asal = p.sandbox.SpreadsheetApp.openById;
    p.sandbox.SpreadsheetApp.openById = () => { throw new Error('Specified permissions are not sufficient to call SpreadsheetApp.openById. Required permissions: https://www.googleapis.com/auth/spreadsheets'); };
    [...p.cache.keys()].filter((k) => k.indexOf('jw_guru') === 0).forEach((k) => p.cache.delete(k));
    await a.page.click('#btnSegar');
    await a.page.waitForSelector('#amaran:not(.tersembunyi)');
    assert.ok(/Senarai guru \(Google Sheet sekolah\) tidak dapat dibaca/.test(await a.page.textContent('#amaran')) && /jalankan fungsi jadualkuUji dan benarkan SEMUA akses/.test(await a.page.textContent('#amaran')));
    await keTab(a.page, 'Admin');
    assert.ok(/jalankan fungsi jadualkuUji/.test(await a.page.textContent('#aRalatGuru')));
    assert.deepStrictEqual(await a.page.$$eval('.jw-status.tiga b', (x) => x.map((b) => b.textContent)), ['–', '1', '–']);
    assert.ok(!/Nama tiada dalam senarai guru/.test(await a.page.textContent('#aPerlu')));
    assert.strictEqual(await a.page.$$eval('#aPerlu select[data-milik]', (x) => x.length), 0);
    await tangkap(a.page, 'jadualku-22-admin-sheet-tidak-dibaca', true);
    p.sandbox.SpreadsheetApp.openById = asal;
    [...p.cache.keys()].filter((k) => k.indexOf('jw_guru') === 0).forEach((k) => p.cache.delete(k));
    await a.page.click('#btnSegar');
    await a.page.waitForFunction(() => document.getElementById('amaran').classList.contains('tersembunyi') && !!document.getElementById('aPerlu') && !document.getElementById('aRalatGuru'));
    assert.deepStrictEqual(a.ralat, []);
  });
  /* ---------------- Jadual tahun baharu: murid menunggu sehingga admin membuka tahun itu ---------------- */
  console.log('\n== Jadual tahun baharu (2027) sebelum tab Users dikemas kini ==');
  const F27 = ['2027 V1.00 1 BERLIAN.pdf', '2027 V1.00 2 BERLIAN.pdf', '2027 V1.00 NOR HAMIDAH BINTI AHMAD.pdf'];
  const segarFolder = () => { [...p.cache.keys()].filter((k) => k.indexOf('jw_fail') === 0).forEach((k) => p.cache.delete(k)); };
  const m27 = await konteks(TELEFON);
  await uji('jadual 2027 dimuat naik: admin diberi amaran di bahagian atas dan dalam tab Admin bahawa murid masih pada jadual 2026', async () => {
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER }));
    F27.forEach((n) => { p.failJadual[n] = tambahFail(p, ID_FOLDER, n, '2026-12-02'); });
    segarFolder();
    await a.page.click('#btnSegar');
    await a.page.waitForSelector('#jalurMurid:not(.tersembunyi)');
    const atas = await a.page.textContent('#jalurMurid');
    assert.ok(/Murid belum melihat jadual 2027/.test(atas) && /Guru melihat 2027 · V1\.00/.test(atas) && /murid masih melihat 2026 · V4\.16/.test(atas), atas);
    await keTab(a.page, 'Admin');
    assert.ok(/Jadual 2027 belum dibuka kepada murid/.test(await a.page.textContent('#aMuridMenunggu')) && /dibuka: 2026/.test(await a.page.textContent('#kadTahunMurid h2')));
    assert.deepStrictEqual(await a.page.$$eval('#aTahunMurid button', (x) => x.map((b) => [b.textContent, b.classList.contains('on')])), [['2026', true], ['2027', false]]);
    assert.strictEqual((await a.page.$$eval('#aVersi option', (x) => x.map((o) => o.textContent.trim())))[0], 'Automatik: versi terkini (2027 V1.00)');
    assert.ok(!(await nampak(a.page, '#btnSimpanTetapan')) && !(await nampak(a.page, '#aTahunAmaran')));
    await a.page.locator('#kadTahunMurid').scrollIntoViewIfNeeded();
    await tangkap(a.page, 'jadualku-26-admin-tahun-murid');
  });
  await uji('murid: makluman "Jadual 2027 belum dibuka kepada murid"; jadual 2026 dan Kelas saya yang betul dipaparkan; tiada jadual 2027 dalam halaman', async () => {
    await masuk(m27.page, AHMAD);
    await m27.page.waitForSelector('#lakar.sedia canvas');
    const j = await m27.page.textContent('#jalurMurid');
    assert.ok(await nampak(m27.page, '#jalurMurid') && /Jadual 2027 belum dibuka kepada murid/.test(j) && /jadual 2026 · V4\.16/.test(j), j);
    assert.deepStrictEqual(await m27.page.evaluate(() => [D.versiJadual, D.versiSemasa, D.tahunMenunggu, D.jadual.length]), ['2026 V4.16', '2026 V4.16', 2027, 5]);
    assert.ok(/1 BERLIAN/.test(await m27.page.textContent('#kadMilik')));
    assert.deepStrictEqual(await m27.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN', '1 DELIMA', '2 INTAN DLP', '2 NILAM', '5 NILAM DLP']);
    assert.ok(!/2027 V|2027 · V|2 BERLIAN/.test(await m27.page.evaluate(() => document.body.innerText + JSON.stringify(D))));
    const tolak = await m27.page.evaluate((id) => run('fail', id, '2027 V1.00').then(() => 'DIBENARKAN', (e) => e.message), p.failJadual[F27[0]].getId());
    assert.ok(/tidak dijumpai atau tidak dibenarkan/.test(tolak), tolak);
    assert.ok(await tiadaLimpah(m27.page));
    await tangkap(m27.page, 'jadualku-27-telefon-murid-tahun-menunggu', true);
  });
  await uji('admin memilih 2027: amaran tab Users dipaparkan sebelum Simpan; selepas Simpan murid melihat jadual 2027 dan makluman hilang', async () => {
    await a.page.click('#aTahunMurid button[data-tahunmurid="2027"]');
    assert.ok(await nampak(a.page, '#btnSimpanTetapan') && /pastikan tab Users sudah dikemas kini dengan tingkatan dan kelas 2027/.test(await a.page.textContent('#aTahunAmaran')));
    await a.page.locator('#kadTahunMurid').scrollIntoViewIfNeeded();
    await tangkap(a.page, 'jadualku-28-admin-buka-2027');
    await simpanAdmin(a.page);
    assert.deepStrictEqual([tetapan().tahunMurid, await nampak(a.page, '#jalurMurid')], [2027, false]);
    await keTab(a.page, 'Admin');
    assert.ok(/dibuka: 2027/.test(await a.page.textContent('#kadTahunMurid h2')) && (await a.page.$$eval('#aMuridMenunggu', (x) => x.length)) === 0);
    await m27.page.tap('#btnSegar');
    await m27.page.waitForFunction(() => !!D && D.versiJadual === '2027 V1.00' && document.getElementById('jalurMurid').classList.contains('tersembunyi'));
    assert.deepStrictEqual(await m27.page.$$eval('#kadKelas .jw-kls', (x) => x.map((b) => b.getAttribute('aria-label'))), ['1 BERLIAN', '2 BERLIAN']);
    // kunci semula: murid kembali kepada 2026
    await a.page.click('#aTahunMurid button[data-tahunmurid="2026"]');
    assert.strictEqual(await a.page.$$eval('#aTahunAmaran', (x) => x.length), 0);
    await simpanAdmin(a.page);
    assert.deepStrictEqual([tetapan().tahunMurid, await nampak(a.page, '#jalurMurid')], [2026, true]);
    assert.deepStrictEqual(a.ralat.concat(m27.ralat), []);
    // pulihkan folder ujian untuk ujian seterusnya
    F27.forEach((n) => { p.failJadual[n].dibuang = true; delete p.failJadual[n]; });
    p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER }));
    segarFolder();
  });
  await m27.ctx.close();
  await a.ctx.close();

  const at = await konteks(TELEFON);
  await uji('admin pada telefon: bar tujuh tab dan tab Admin muat tanpa limpahan; folder belum ditetapkan → amaran dengan arahan', async () => {
    p.props.delete('JW_TETAPAN');
    [...p.cache.keys()].filter((k) => k.indexOf('jw_fail') === 0).forEach((k) => p.cache.delete(k));
    await masuk(at.page, ADMIN);
    assert.ok(/Folder jadual waktu belum ditetapkan\. Buka tab Admin/.test(await at.page.textContent('#amaran')));
    assert.ok(await tiadaLimpah(at.page));
    const lebar = await at.page.$$eval('#tabModul button', (x) => x.map((b) => b.scrollWidth - b.clientWidth));
    assert.ok(lebar.every((n) => n <= 1), 'label tab terpotong: ' + lebar.join(','));
    await keTab(at.page, 'Admin');
    assert.strictEqual(await at.page.inputValue('#aFolder'), '');
    assert.ok(await tiadaLimpah(at.page));
    await at.page.fill('#aFolder', 'https://drive.google.com/drive/folders/' + ID_FOLDER + '?usp=drive_link');
    await simpanAdmin(at.page, true);
    assert.ok(!(await nampak(at.page, '#amaran')));
    assert.deepStrictEqual(await at.page.$$eval('.jw-status:not(.tiga) b', (x) => x.map((b) => b.textContent)), ['4', '5', '5', '2']);
    assert.ok(await tiadaLimpah(at.page));
    await tangkap(at.page, 'jadualku-17-telefon-admin', true);
    assert.deepStrictEqual(at.ralat, []);
  });
  await at.ctx.close();

  /* ---------------- Guru (telefon) ---------------- */
  console.log('\n== Guru (telefon) ==');
  const gt = await konteks(TELEFON);
  await uji('guru pada telefon: tab Saya, Kelas dan pemapar muat tanpa limpahan', async () => {
    await masuk(gt.page, HAMIDAH);
    await gt.page.waitForSelector('#lakar.sedia canvas');
    assert.ok(await tiadaLimpah(gt.page));
    await tangkap(gt.page, 'jadualku-18-telefon-guru-saya', true);
    await keTab(gt.page, 'Kelas');
    assert.ok(await tiadaLimpah(gt.page));
    await tangkap(gt.page, 'jadualku-19-telefon-guru-kelas', true);
    await keTab(gt.page, 'Guru');
    await gt.page.tap('#hasil .jw-buka >> nth=0');
    await tungguPemapar(gt.page, 'HAZLIZA BINTI ABD HALIM');
    assert.ok(await nampak(gt.page, '#plSemat') && (await gt.page.textContent('#plKira')) === 'Guru 1 / 4');
    assert.ok(await tiadaLimpah(gt.page));
    await tangkap(gt.page, 'jadualku-20-telefon-guru-pemapar');
    assert.deepStrictEqual(gt.ralat, []);
  });
  await gt.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin Jadualku ==');
  const po = await konteks({ viewport: { width: 420, height: 900 } });
  const jubinJadualku = (page) => page.locator('.role-grid .role-card', { has: page.locator('.role-name', { hasText: /^Jadualku$/ }) });
  await uji('jubin Jadualku dalam portal: popup penerangan → Masuk membuka /jadualku/ (paparan log masuk); portal tidak memanggil API Jadualku', async () => {
    panggilan.length = 0;
    await po.page.goto(asas + '/__kosong');
    await po.page.evaluate(() => localStorage.clear());
    await po.page.goto(asas + '/');
    // jubin ini tidak dipaparkan kepada pelawat tanpa log masuk (portal v1.66): portal dibuka sebagai guru yang sudah log masuk, dengan
    // kumpulannya sudah diketahui (mk_peranan), supaya tiada panggilan pelayan dibuat untuk menyemaknya
    await po.page.evaluate(() => { const e = 'guru.ujian@moe-dl.edu.my'; localStorage.setItem('uji_fb', e);
      localStorage.setItem('mk_peranan', JSON.stringify({ uid: 'uid-' + e, kump: 'guru', nama: 'GURU UJIAN', masa: Date.now() })); });
    await po.page.reload();
    await po.page.waitForSelector('.role-card');
    await jubinJadualku(po.page).click();
    const teks = await po.page.textContent('.pw-kad .pw-penerangan');
    assert.ok(/Log masuk dengan ID DELIMa/.test(teks) && /Murid melihat jadual kelas; guru melihat jadual semua guru, kelas, bilik dan jadual induk/.test(teks), teks);          // teks diringkaskan dalam v1.49.1
    const masukBtn = po.page.locator('.pw-kad a.btn-masuk');
    assert.strictEqual(await masukBtn.getAttribute('href'), 'jadualku/');
    await po.page.waitForTimeout(450);
    await tangkap(po.page, 'jadualku-21-portal-jubin');
    await po.page.evaluate(() => localStorage.removeItem('uji_fb'));          // modul dibuka tanpa log masuk (paparan log masuknya yang diuji)
    await masukBtn.click();
    await po.page.waitForURL('**/jadualku/');
    await po.page.waitForSelector('#btnLogMasuk');
    assert.deepStrictEqual(panggilan, []);
  });
  await uji('Admin → Jubin: jubin Jadualku tiada dalam Firestore → "Tambah jubin Jadualku" menambahnya dan halaman utama memaparkannya', async () => {
    const LALAI = vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;APPS_LALAI'), apps = {};
    LALAI.filter((x) => x.id !== 'jadualku' && x.id !== 'delima').forEach((x) => { const y = JSON.parse(JSON.stringify(x)); delete y.id; apps[x.id] = y; });
    await po.page.goto(asas + '/__kosong');
    await po.page.evaluate(([j, e]) => { localStorage.clear(); localStorage.setItem('uji_fs', JSON.stringify({ apps: j })); localStorage.setItem('uji_emel', e); localStorage.setItem('uji_fb', e); }, [apps, ADMIN]);
    await po.page.goto(asas + '/');
    await po.page.waitForFunction(() => state.sumberJubin === 'firestore');
    assert.strictEqual(await jubinJadualku(po.page).count(), 0);
    await po.page.click('.tab-btn:has-text("Admin")');
    await po.page.waitForSelector('#adminIsi .adm-row');
    await po.page.click('#adminIsi .note-line button:has-text("Tambah jubin Jadualku")');
    await po.page.waitForFunction(() => state.apps.some((x) => x.id === 'jadualku'));
    const d = await po.page.evaluate(() => JSON.parse(localStorage.getItem('uji_fs')).apps.jadualku);
    assert.deepStrictEqual([d.nama, d.url, d.aktif, d.ikon, d.warna, d.pengguna], ['Jadualku', 'jadualku/', true, 'table', '#166534', 'Guru, Murid']);
    await po.page.click('.tab-btn:has-text("Utama")');
    assert.strictEqual(await jubinJadualku(po.page).count(), 1);
    assert.deepStrictEqual(po.ralat, []);
  });
  await po.ctx.close();

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
