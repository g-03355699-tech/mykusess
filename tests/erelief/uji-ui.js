/* Ujian hujung-ke-hujung e-Relief: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/erelief/index.html)
 * + API sebenar (Erelief.gs) di atas Google Sheet, Drive & Firebase Auth tiruan. Jam pelayan ditetapkan supaya
 * peraturan LEWAT boleh diuji. Guna: cd tests && npm install && node erelief/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiData, isiGanti, isiTelefon, PDF_UJI, JPG_UJI, ID_PDF, ID_IMEJ } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const HAMIDAH = 'g-10000001@moe-dl.edu.my', LUAR = 'g-99999999@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const MERAH = 'rgb(198, 40, 40)';
// PNG 2x2 yang sah (untuk muat naik gambar; pelayar menukarnya kepada JPEG)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8Dwn4GBgYmBgYGBAQAOCAEDcbNKRAAAAABJRU5ErkJggg==', 'base64');

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, process.env.RALAT_PENUH ? 60 : 3).join('\n      ')); }
}

(async () => {
  /* ---- data: jam pelayan Isnin 15 Jun 2026, 10:00 pagi ---- */
  const p = muatPelayan();
  isiData(p, { rekod: false });
  p.jam = '2026-06-15 10:00:00';
  const sh = p.ss.sheets['e-Relief'];
  sh.d.push(['5/26/2026 8:00:00', 'NOR FAWAZZAHIN BIN SHAARI', 'Kursus (KURSUS)', '5/28/2026', '5/28/2026', 'JPN', 'Shah Alam', '', 'Ya', 'g-10000004@moe-dl.edu.my', '', '', '']);
  sh.d.push(['6/8/2026 9:00:00', 'HAZLIZA BINTI ABD HALIM', 'Pengawas Peperiksaan Awam (INVIGILATE)', '6/10/2026', '6/12/2026', 'KPM', '', '', 'Ya', 'hazliza@kusess.edu.my', '', '', '']);
  sh.d.push(['6/12/2026 9:00:00', 'NOR HAMIDAH BINTI AHMAD', 'Urusan Rasmi di Luar (EXT PROG)', '6/15/2026', '6/15/2026', 'PPD', 'PPD Kuala Selangor', 'Mesyuarat kurikulum', 'Ya', HAMIDAH, 'Surat Panggilan', 'e-Relief_Files_/lama1.pdf', '']);
  sh.d.push(['6/15/2026 7:30:00', 'SALIZA BINTI ABDUL GHANI', 'Appointment/time slip (APPO)', '6/15/2026', '6/15/2026', '', 'Hospital Tanjong Karang', '', 'Ya', 'g-10000003@moe-dl.edu.my', '', '', 'e-Relief_Images/lama2.jpg']);
  // tab Penggantian: Hamidah menggantikan dua kelas hari ini; satu kelas belum ada guru ganti; esok tiada penggantian untuknya
  isiTelefon(p, { 'NOR HAMIDAH BINTI AHMAD': '0123456701', 'HAZLIZA BINTI ABD HALIM': '019-345 6702' });
  isiGanti(p, [
    ['2026-06-15', '1–2', '07:30–08:30', 'SALIZA BINTI ABDUL GHANI', 'APPO', 'T2', 'FOL', 'BK.2N', 'NOR HAMIDAH BINTI AHMAD', 'Ganti', 'Latihan dalam Classroom'],
    ['2026-06-15', '5–6', '09:30–10:30', 'SALIZA BINTI ABDUL GHANI', 'APPO', 'T4', 'BM', 'BK.4N', 'HAZLIZA BINTI ABD HALIM'],
    ['2026-06-15', '7', '10:30–11:00', 'AZIZAH BINTI ALI', 'INVIGILATE', 'T1', 'SEJ', 'BK.1A', 'NOR HAMIDAH BINTI AHMAD'],
    ['2026-06-15', '9–10', '11:30–12:30', 'AZIZAH BINTI ALI', 'INVIGILATE', 'T3', 'SEJ', 'BK.3B', ''],
    ['2026-06-15', '11', '12:30–13:00', 'AZIZAH BINTI ALI', 'INVIGILATE', 'T5', 'SEJ', 'BK.5C', 'NOR FAWAZZAHIN BIN SHAARI'],
    ['2026-06-16', '3', '08:30–09:00', 'AZIZAH BINTI ALI', 'INVIGILATE', 'T2', 'SEJ', 'BK.2N', 'NOR FAWAZZAHIN BIN SHAARI'],
    // Mei: dua kelas, untuk perbandingan bulan lepas dalam Analisis penggantian
    ['2026-05-20', '1–2', '07:30–08:30', 'AZIZAH BINTI ALI', 'MC', 'T1', 'BM', 'BK.1A', 'NOR HAMIDAH BINTI AHMAD'],
    ['2026-05-21', '3', '08:30–09:00', 'AZIZAH BINTI ALI', 'MC', 'T2', 'BM', 'BK.2N', 'HAZLIZA BINTI ABD HALIM'],
    // 18 Jun: senarai panjang (13 kelas, 5 guru tiada) untuk kumpulan yang boleh dilipat dan PDF
    ['2026-06-18', '1–2', '07:30–08:30', 'MAIZATUL ILMA BINTI ISMAIL', 'CTR', '4B', 'BML', 'BK.4B', 'AINA ARRYSHAH BINTI MOHD FAIRUZ'],
    ['2026-06-18', '5–6', '09:30–10:30', 'MAIZATUL ILMA BINTI ISMAIL', 'CTR', '3K', 'BML', 'BK.3K', 'HAZLIZA BINTI ABD HALIM'],
    ['2026-06-18', '11–12', '12:30–13:30', 'MAIZATUL ILMA BINTI ISMAIL', 'CTR', '5M', 'BML', 'BK.5M', 'NURUL SYAKILLA BINTI RAMAI NOR'],
    ['2026-06-18', '1–2', '07:30–08:30', 'ANIS SYAHMI BINTI MOHD ASRI', 'INT PROG', '4I', 'HIS', 'BK.4I', 'AHMAD ABQORY BIN ABDUL MUHAEMIN'],
    ['2026-06-18', '9', '11:30–12:00', 'ANIS SYAHMI BINTI MOHD ASRI', 'INT PROG', '2A', 'HIS', 'BK.2A', 'NOR FAWAZZAHIN BIN SHAARI'],
    ['2026-06-18', '3–4', '08:30–09:30', 'HASLINDA BINTI YUSOFF', 'TAKLIMAT', '4D', 'ADM', 'BADDMATH', 'HAZLIZA BINTI ABD HALIM'],
    ['2026-06-18', '7–8', '10:30–11:30', 'HASLINDA BINTI YUSOFF', 'TAKLIMAT', '5D', 'ADM', 'BADDMATH', ''],
    ['2026-06-18', '13', '14:00–14:30', 'HASLINDA BINTI YUSOFF', 'TAKLIMAT', '3D', 'MM', 'BK.3D', 'NOR FAWAZZAHIN BIN SHAARI'],
    ['2026-06-18', '3–4', '08:30–09:30', 'SALIZA BINTI ABDUL GHANI', 'CTR', '4I', 'BML', 'BK.4I', 'AINA ARRYSHAH BINTI MOHD FAIRUZ'],
    ['2026-06-18', '7', '10:30–11:00', 'SALIZA BINTI ABDUL GHANI', 'CTR', '1Z', 'BML', 'BK.1Z', 'NOR HAMIDAH BINTI AHMAD', 'Ganti', 'Bawa buku teks'],
    ['2026-06-18', '5', '09:30–10:00', 'AZIZAH BINTI ALI', 'INVIGILATE', 'T1', 'SEJ', 'BK.1A', 'NOR FAWAZZAHIN BIN SHAARI'],
    ['2026-06-18', '10', '12:00–12:30', 'AZIZAH BINTI ALI', 'INVIGILATE', 'T2', 'SEJ', 'BK.2N', 'HAZLIZA BINTI ABD HALIM'],
    ['2026-06-18', '15–16', '15:00–16:00', 'AZIZAH BINTI ALI', 'INVIGILATE', 'T3', 'SEJ', 'BK.3B', 'AHMAD ABQORY BIN ABDUL MUHAEMIN'],
  ]);
  const blob = (b64, jenis, nama) => p.sandbox.Utilities.newBlob(p.sandbox.Utilities.base64Decode(b64), jenis, nama);
  p.sandbox.DriveApp.getFolderById(ID_PDF).createFile(blob(PDF_UJI, 'application/pdf', 'lama1.pdf'));
  p.sandbox.DriveApp.getFolderById(ID_IMEJ).createFile(blob(JPG_UJI, 'image/jpeg', 'lama2.jpg'));
  /* ---- folder PDF penggantian (Google Drive tiruan): PDF sebenar dijana dengan pdf-lib supaya boleh dipaparkan ---- */
  const ID_GANTI = '1_rwn7UyhVVfHQ87av9hn5sG96QeEGwbh', ID_GANTI_BAHARU = '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';
  const { PDFDocument, StandardFonts } = require('pdf-lib');
  async function pdfContoh(tajuk, halaman) {
    const doc = await PDFDocument.create(), fon = await doc.embedFont(StandardFonts.HelveticaBold);
    for (let i = 1; i <= (halaman || 1); i++) {
      const h = doc.addPage([595, 842]);
      h.drawRectangle({ x: 0, y: 837, width: 595, height: 5 });
      h.drawText(tajuk, { x: 40, y: 770, size: 22, font: fon });
      h.drawText('Halaman ' + i, { x: 40, y: 740, size: 12, font: fon });
    }
    return Buffer.from(await doc.save());
  }
  const bait = (buf) => Array.from(buf).map((b) => (b > 127 ? b - 256 : b));
  const letakPdf = (folder, nama, buf) => folder.createFile(p.sandbox.Utilities.newBlob(bait(buf), 'application/pdf', nama));
  const folderGanti = p.buatFolder(ID_GANTI, 'PDF Jadual Ganti'), folderBaharu = p.buatFolder(ID_GANTI_BAHARU, 'PDF Jadual Ganti 2027');
  const PDF_GANTI = {
    hariIni: await pdfContoh('Jadual Ganti 15 Jun 2026', 2), pindaan: await pdfContoh('Jadual Ganti 15 Jun 2026 (pindaan)'), jumaat: await pdfContoh('Jadual Ganti 12 Jun 2026'),
    mei: await pdfContoh('Jadual Ganti 28 Mei 2026'), memo: await pdfContoh('Memo relief'), baharu: await pdfContoh('Jadual Ganti 4 Januari 2027'),
    laporanJun: await pdfContoh('Laporan Relief Jun 2026', 3), laporanMei: await pdfContoh('Laporan Relief Mei 2026')
  };
  letakPdf(folderGanti, 'Jadual-Ganti-2026-06-15.pdf', PDF_GANTI.hariIni);
  letakPdf(folderGanti, 'Jadual-Ganti-2026-06-15 (pindaan).pdf', PDF_GANTI.pindaan);
  letakPdf(folderGanti, 'Jadual Ganti 12.6.2026.pdf', PDF_GANTI.jumaat);
  letakPdf(folderGanti, 'Jadual-Ganti-2026-05-28.pdf', PDF_GANTI.mei);
  letakPdf(folderGanti, 'Memo relief.pdf', PDF_GANTI.memo).dicipta = Date.UTC(2026, 5, 3, 2, 0);          // nama tanpa tarikh: 3 Jun 2026 (tarikh dimuat naik)
  letakPdf(folderGanti, 'Jadual-Ganti-2026-06-16.pdf', Buffer.from('ini bukan fail PDF yang sah'));
  letakPdf(folderBaharu, 'Jadual-Ganti-2027-01-04.pdf', PDF_GANTI.baharu);
  // laporan bulanan (nama fail sebenar: "202611 NOV LAPORAN.pdf"): dipaparkan di bawah kalendar bulan dalam namanya, bukan pada tarikh ia dimuat naik
  letakPdf(folderGanti, '202606 JUN LAPORAN.pdf', PDF_GANTI.laporanJun).dicipta = Date.UTC(2026, 5, 15, 1, 0);          // dimuat naik 15 Jun (hari ini, sudah ada 2 PDF)
  letakPdf(folderGanti, '202605 MAY LAPORAN.pdf', PDF_GANTI.laporanMei).dicipta = Date.UTC(2026, 5, 2, 1, 0);           // dimuat naik 2 Jun (tarikh tanpa PDF)
  const failPdf = path.join(OUT, 'surat-panggilan.pdf'), failPng = path.join(OUT, 'gambar-uji.png');
  fs.writeFileSync(failPdf, Buffer.from(PDF_UJI, 'base64')); fs.writeFileSync(failPng, PNG);

  /* ---- pelayan: public/ + API tiruan ---- */
  const lengah = {}, bilJawab = {};
  const panggilan = [], argAwal = [], argPdf = [];          // argAwal / argPdf: argumen setiap panggilan muatAwal / pdfGanti ([true] = butang Muat semula)
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api' && req.method === 'POST') {
      let badan = '';
      req.on('data', (c) => { badan += c; });
      req.on('end', () => {
        let fn = '';
        try { const j = JSON.parse(badan); fn = j.fn; panggilan.push(j.fn); if (j.fn === 'muatAwal') argAwal.push(j.args); if (j.fn === 'pdfGanti') argPdf.push(j.args); } catch (e) {}
        // lengah[fn] = ms: pelayan lambat menjawab (untuk menguji paparan daripada salinan terakhir); permintaan diproses apabila dijawab
        setTimeout(() => {
          bilJawab[fn] = (bilJawab[fn] || 0) + 1;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(p.doPostMentah(badan));
        }, lengah[fn] || 0);
      });
      return;
    }
    if (url.pathname === '/__api' && req.method === 'GET') {          // fail .ics untuk iPhone (doGet ?ics=1)
      panggilan.push('GET:' + (url.searchParams.get('ics') ? 'ics' : ''));
      const r = p.doGet(Object.fromEntries(url.searchParams));
      res.writeHead(200, { 'Content-Type': r.jenis === 'ical' ? 'text/calendar; charset=utf-8' : 'application/json' });
      res.end(r.teks);
      return;
    }
    if (url.pathname === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><html><body style="margin:8px;background:#888"></body></html>'); return; }
    if (url.pathname.startsWith('/__pdfjs/')) {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'build', path.basename(url.pathname))));
      return;
    }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    if (fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/erelief/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    if (fail === '/sw.js') isi = Buffer.from('/* tiada service worker semasa ujian */');
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;

  let browser;
  for (let cuba = 0; cuba < 3 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    return { ctx, page, ralat };
  }
  const nampak = (page, sel) => page.locator(sel).isVisible();
  /** Buka PDF yang dijana dengan pdf.js: bilangan halaman, teks setiap halaman, dan tangkapan skrin semua halaman. */
  async function lakarPdf(failPdf, namaPng) {
    const k = await konteks({ viewport: { width: 880, height: 1200 } });
    await k.page.goto(asas + '/__kosong');
    await k.page.addScriptTag({ url: asas + '/__pdfjs/pdf.js' });
    const hasil = await k.page.evaluate(async (b64) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/__pdfjs/pdf.worker.js';
      const pdf = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise;
      const teks = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const hal = await pdf.getPage(i), vp = hal.getViewport({ scale: 1.45 });
        const cv = document.createElement('canvas');
        cv.width = vp.width; cv.height = vp.height; cv.style.cssText = 'display:block;margin:0 0 8px;background:#fff';
        document.body.appendChild(cv);
        await hal.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        teks.push((await hal.getTextContent()).items.map((x) => x.str).join(' ').replace(/\s+/g, ' '));
      }
      return { halaman: pdf.numPages, teks };
    }, fs.readFileSync(failPdf).toString('base64'));
    await k.page.screenshot({ path: path.join(OUT, namaPng + '.png'), fullPage: true });
    await k.ctx.close();
    return hasil;
  }
  /** Halaman e-Relief sementara dengan seorang pengguna log masuk; panggilannya tidak dikira oleh ujian lain. */
  async function denganPengguna(emel, fn) {
    const awal = panggilan.length, k = await konteks({ viewport: { width: 1000, height: 900 } });
    try {
      await k.page.goto(asas + '/erelief/');
      await k.page.waitForSelector('#vMasuk:not(.tersembunyi)');
      await logGoogle(k.page, emel);
      await k.page.waitForSelector('#vApp:not(.tersembunyi)');
      await fn(k.page);
      assert.deepStrictEqual(k.ralat, [], 'ralat JavaScript (' + emel + ')');
    } finally { await k.ctx.close(); panggilan.splice(awal); }
  }
  /** Admin MyKUSESS (cth butang Simpan PDF jadual ganti hanya untuk admin). */
  const denganAdmin = (fn) => denganPengguna(ADMIN, fn);
  /** Buka tab Penggantian pada paparan Jadual penggantian (paparan lalai tab itu ialah PDF penggantian). */
  async function keJadualGanti(page) {
    await page.click('.tab-modul [data-tab="Penggantian"]');
    if (!(await page.$eval('#pgMod [data-mod="jadual"]', (b) => b.classList.contains('on')))) await page.click('#pgMod [data-mod="jadual"]');
  }
  /** Tekan butang yang memuat turun fail; simpan ke tests/out dan pulangkan laluannya. */
  async function muatTurun(page, sel) {
    const [muat] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
    const ke = path.join(OUT, muat.suggestedFilename());
    await muat.saveAs(ke);
    return { nama: muat.suggestedFilename(), laluan: ke };
  }
  async function logGoogle(page, emel, sel) {
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click(sel || '#btnLogMasuk');
  }
  /**
   * Bar tab mesti muat dalam kad. Fon Google disekat dalam ujian dan fon gantian lebih sempit daripada Poppins, jadi ukuran
   * dibuat dengan Verdana, yang hampir selebar Poppins (lihat tests/out/reka-bentuk/ukur-tab.js untuk ukuran dengan Poppins sebenar).
   */
  async function semakBarTab(page, bilTab, lebarSenarai) {
    const asal = page.viewportSize();
    const fonLebar = await page.addStyleTag({ content: 'body, button { font-family: Verdana, sans-serif !important; }' });
    for (const lebar of lebarSenarai) {
      await page.setViewportSize({ width: lebar, height: asal.height });
      const u = await page.evaluate(() => {
        const bar = document.querySelector('.tab-modul'), butang = [...bar.querySelectorAll('button')].filter((b) => b.offsetParent), kad = bar.getBoundingClientRect();
        const luar = Math.max(...butang.map((b) => b.getBoundingClientRect().right)) - kad.right, limpah = bar.scrollWidth - bar.clientWidth;
        butang.forEach((b) => { b.style.flex = '0 0 auto'; });
        const gaya = getComputedStyle(bar);
        const perlu = butang.reduce((j, b) => j + b.getBoundingClientRect().width, 0) + (parseFloat(gaya.columnGap) || 0) * (butang.length - 1) + parseFloat(gaya.paddingLeft) + parseFloat(gaya.paddingRight);
        butang.forEach((b) => { b.style.flex = ''; });
        return { tab: butang.length, limpah, luar, ruang: Math.round(kad.width - perlu), halaman: document.documentElement.scrollWidth - window.innerWidth };
      });
      assert.ok(u.tab === bilTab && u.limpah <= 0 && u.luar <= 0 && u.halaman <= 0 && u.ruang >= 8, 'bar tab pada lebar ' + lebar + ' px: ' + JSON.stringify(u));
    }
    await fonLebar.evaluate((el) => el.remove());
    await page.setViewportSize(asal);
  }
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const barisAkhir = () => sh.d[sh.d.length - 1];

  /* ---------------- Guru (komputer) ---------------- */
  console.log('\n== Akses & senarai ==');
  const g = await konteks({ viewport: { width: 1000, height: 900 } });
  await uji('halaman dibuka: skrin log masuk, tiada data dimuat', async () => {
    await g.page.goto(asas + '/erelief/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.ok(!(await nampak(g.page, '#vApp')) && !(await nampak(g.page, '#btnKeluar')));
    assert.deepStrictEqual(panggilan, []);
  });
  await uji('bukan guru UsersGuru: AMARAN dipaparkan, tiada tab/senarai/borang, hanya muatAwal dipanggil', async () => {
    await logGoogle(g.page, LUAR);
    await g.page.waitForSelector('#vTiada:not(.tersembunyi)');
    const teks = await g.page.textContent('#tiadaTeks');
    assert.ok(/^AMARAN: Akaun ini tiada dalam senarai guru SM Sains Kuala Selangor/.test(teks) && /hanya untuk kegunaan guru sekolah ini/.test(teks));
    assert.strictEqual(await g.page.textContent('#tiadaTajuk'), 'Akses ditolak');
    assert.ok((await g.page.textContent('#tiadaEmel')).includes(LUAR));
    assert.ok(!(await nampak(g.page, '#vApp')) && !(await nampak(g.page, '#btnCubaLagi')));
    assert.deepStrictEqual(panggilan, ['muatAwal']);
    assert.deepStrictEqual(argAwal, [[false]]);                                        // pembukaan biasa: pelayan tidak diminta membaca semula senarai guru
    await tangkap(g.page, 'erelief-01-amaran-bukan-guru');
  });
  await uji('guru UsersGuru: paparan lalai = tab Senarai MINGGU semasa, tanpa panggilan kedua ke pelayan', async () => {
    await logGoogle(g.page, HAMIDAH, '#vTiada .btn');
    await g.page.waitForSelector('#vApp:not(.tersembunyi)');
    await g.page.waitForSelector('#senarai .rekod');
    assert.ok(await nampak(g.page, '#tabSenarai')); assert.ok(!(await nampak(g.page, '#tabBtnTetapan')));
    assert.strictEqual(await g.page.textContent('#labelTempoh'), '15 Jun – 21 Jun 2026'); assert.strictEqual(await g.page.textContent('#labelTempohKecil'), 'Minggu ini');
    assert.ok(await g.page.locator('#segTempoh [data-mod="minggu"]').evaluate((b) => b.classList.contains('on')));
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .nama').allTextContents(), ['SALIZA BINTI ABDUL GHANI', 'NOR HAMIDAH BINTI AHMADSaya']);
    // rekod pengguna sendiri: kotak berlatar aksen + cip "Saya"; rekod guru lain tidak
    const milik = await g.page.locator('#senarai .rekod').evaluateAll((els) => els.map((b) => [b.classList.contains('milik'), !!b.querySelector('.cip.saya'), getComputedStyle(b).backgroundColor]));
    assert.deepStrictEqual(milik.map((x) => x.slice(0, 2)), [[false, false], [true, true]]);
    assert.strictEqual(milik[1][2], 'rgb(255, 244, 220)'); assert.notStrictEqual(milik[0][2], milik[1][2]);
    assert.ok(await nampak(g.page, '#legendaSaya'));
    assert.deepStrictEqual((await g.page.locator('#statSenarai b').allTextContents()).map(Number), [2, 2, 1]);
    assert.deepStrictEqual(panggilan, ['muatAwal', 'muatAwal']);                       // senarai minggu tiba bersama muatAwal
    await g.page.click('#segTempoh [data-mod="bulan"]');
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 3);
    assert.strictEqual(await g.page.textContent('#labelTempoh'), 'Jun 2026'); assert.strictEqual(await g.page.textContent('#labelTempohKecil'), 'Bulan ini');
    assert.deepStrictEqual(panggilan, ['muatAwal', 'muatAwal', 'senarai']);
    const tajuk = await g.page.locator('#senarai .kump-tajuk').allTextContents();
    assert.strictEqual(tajuk.length, 2);
    assert.ok(/Isnin, 15 Jun 2026\s*2\s*Hari ini/.test(tajuk[0].replace(/\s+/g, ' ')), tajuk[0]);
    assert.ok(/Rabu, 10 Jun 2026\s*1/.test(tajuk[1].replace(/\s+/g, ' ')), tajuk[1]);
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .nama').allTextContents(), ['SALIZA BINTI ABDUL GHANI', 'NOR HAMIDAH BINTI AHMADSaya', 'HAZLIZA BINTI ABD HALIM']);
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .hari').allTextContents(), ['1', '1', '3']);
    assert.strictEqual(await g.page.locator('#senarai .rekod .hingga').nth(2).textContent(), '12 Jun 2026');
    assert.deepStrictEqual((await g.page.locator('#statSenarai b').allTextContents()).map(Number), [3, 2, 1]);
    assert.ok((await g.page.textContent('#subTajuk')).includes('NOR HAMIDAH BINTI AHMAD'));
  });
  await uji('guru yang lewat mengisi borang: nama berwarna MERAH dalam senarai; yang lain tidak', async () => {
    const warna = (i) => g.page.locator('#senarai .rekod .nama').nth(i).evaluate((el) => getComputedStyle(el).color);
    assert.strictEqual(await warna(0), MERAH);                    // Saliza: diisi 7:30 pagi hari cuti
    assert.notStrictEqual(await warna(1), MERAH); assert.notStrictEqual(await warna(2), MERAH);
    assert.strictEqual(await g.page.textContent('#tabSenarai .legenda:not(#legendaSaya):not(#legendaLampiran)'), 'Nama berwarna merah bermaksud borang diisi lewat, iaitu selepas jam 2:00 petang pada hari sebelum cuti bermula.');
    assert.strictEqual(await g.page.locator('#tabSenarai .legenda:not(#legendaSaya):not(#legendaLampiran) > *').count(), 2);          // petak warna + satu blok teks (tidak terpecah kepada lajur)
    await tangkap(g.page, 'erelief-02-senarai');
  });
  await uji('tekan nama → maklumat penuh; lampiran guru lain tidak boleh dibuka', async () => {
    await g.page.locator('#senarai .rekod').nth(0).click();
    await g.page.waitForSelector('#modalRekod:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#mrNama'), 'SALIZA BINTI ABDUL GHANI');
    assert.ok(/Lewat diisi/.test(await g.page.textContent('#mrStatus')));
    const b = await g.page.textContent('#mrButiran');
    assert.ok(/Appointment\/time slip \(APPO\)/.test(b) && /Hospital Tanjong Karang/.test(b) && /15 Jun 2026, 7:30 pagi/.test(b) && /g-10000003@moe-dl\.edu\.my/.test(b));
    assert.strictEqual(await g.page.locator('#mrLampiran [data-lamp]').count(), 0);
    assert.ok(/hanya boleh dibuka oleh guru berkenaan dan admin/.test(await g.page.textContent('#mrLampiran')));
    assert.strictEqual(await g.page.locator('#mrPadam').count(), 0);                // guru tidak boleh memadam
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalRekod')));
  });
  await uji('rekod sendiri: lampiran PDF boleh dimuat turun', async () => {
    await g.page.locator('#senarai .rekod').nth(1).click();
    await g.page.waitForSelector('#mrLampiran [data-lamp="dokumen"]');
    assert.ok(/Diisi dalam tempoh/.test(await g.page.textContent('#mrStatus')));
    assert.strictEqual(await g.page.locator('#mrPadam').count(), 0);                // rekod sendiri pun tidak boleh dipadam oleh guru
    const [muat] = await Promise.all([g.page.waitForEvent('download'), g.page.click('#mrLampiran [data-lamp="dokumen"]')]);
    assert.strictEqual(muat.suggestedFilename(), 'lama1.pdf');
    await g.page.click('#modalRekod .btn.sekunder');
  });
  await uji('navigasi tempoh: bulan sebelum, mod Hari & Minggu, carian', async () => {
    await g.page.click('.nav-tempoh .ikon-btn >> nth=0');
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Mei 2026');
    await g.page.waitForSelector('#senarai .rekod');
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .nama').allTextContents(), ['NOR FAWAZZAHIN BIN SHAARI']);
    await g.page.click('#segTempoh [data-mod="hari"]');
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Isnin, 15 Jun 2026');
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 2);
    await g.page.click('#segTempoh [data-mod="minggu"]');
    await g.page.waitForFunction(() => /15 Jun – 21 Jun 2026/.test(document.getElementById('labelTempoh').textContent));
    await g.page.click('.nav-tempoh .ikon-btn >> nth=0');
    await g.page.waitForFunction(() => /8 Jun – 14 Jun 2026/.test(document.getElementById('labelTempoh').textContent));
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 1);
    await g.page.click('#segTempoh [data-mod="bulan"]');
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 3);
    await g.page.fill('#cari', 'hazliza');
    assert.strictEqual(await g.page.locator('#senarai .rekod').count(), 1);
    await g.page.fill('#cari', '');
  });
  await uji('rekod tanpa lampiran bukti (tiada PDF dan tiada gambar) bertanda "Tiada lampiran"; rekod yang ada lampiran tidak', async () => {
    // Jun: Saliza (gambar) dan Hamidah (PDF) ada lampiran; Hazliza tiada
    const tanda = () => g.page.locator('#senarai .rekod').evaluateAll((els) => els.map((b) => [b.querySelector('.nama').textContent.replace(/Saya$/, '').split(' ')[0], !!b.querySelector('.sebab .tiada-lamp')]));
    assert.deepStrictEqual(await tanda(), [['SALIZA', false], ['NOR', false], ['HAZLIZA', true]]);
    assert.strictEqual(await g.page.textContent('#senarai .tiada-lamp'), 'Tiada lampiran');
    assert.ok(await nampak(g.page, '#legendaLampiran'));
    assert.strictEqual(await g.page.textContent('#legendaLampiran'), '1 rekod dalam tempoh ini bertanda “Tiada lampiran”: belum ada PDF atau gambar bukti.');
    assert.notStrictEqual(await g.page.locator('#senarai .tiada-lamp').evaluate((el) => getComputedStyle(el).color), MERAH);       // ambar, bukan merah (merah = lewat)
    await tangkap(g.page, 'erelief-33-senarai-tiada-lampiran', true);
    await g.page.click('#segTempoh [data-mod="minggu"]');                       // minggu ini: kedua-dua rekod ada lampiran
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 2);
    assert.strictEqual(await g.page.locator('#senarai .tiada-lamp').count(), 0); assert.ok(!(await nampak(g.page, '#legendaLampiran')));
    await g.page.click('#segTempoh [data-mod="bulan"]');
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 3);
  });
  await uji('tab Senarai: tekan teks tarikh → kalendar peranti; paparan melompat ke hari, minggu atau bulan yang mengandungi tarikh itu', async () => {
    await g.page.evaluate(() => { window.__pemilih = 0; HTMLInputElement.prototype.showPicker = function () { window.__pemilih++; }; });
    const bilSenarai = () => panggilan.filter((x) => x === 'senarai').length, sebelum = bilSenarai();
    assert.strictEqual(await g.page.inputValue('#sPilih'), '2026-06-15');
    const kotak = await g.page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('#tabSenarai .pilih-tarikh'), b = r('#sPilih');
      return [Math.abs(a.width - b.width) <= 2, Math.abs(a.height - b.height) <= 2, a.height >= 40, getComputedStyle(document.querySelector('#sPilih')).opacity]; });
    assert.deepStrictEqual(kotak, [true, true, true, '0']);
    await g.page.click('#labelTempoh', { force: true });
    assert.strictEqual(await g.page.evaluate(() => window.__pemilih), 1);
    // Bulan: 28 Mei → Mei 2026
    await g.page.fill('#sPilih', '2026-05-28');
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Mei 2026' && document.querySelectorAll('#senarai .rekod').length === 1);
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .nama').allTextContents(), ['NOR FAWAZZAHIN BIN SHAARI']);
    assert.strictEqual(bilSenarai(), sebelum);                                                 // bulan yang sudah dimuat: daripada simpanan
    // Hari: 10 Jun
    await g.page.click('#segTempoh [data-mod="hari"]');
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Isnin, 15 Jun 2026');
    assert.strictEqual(await g.page.inputValue('#sPilih'), '2026-06-15');                     // menukar tempoh kembali ke hari ini
    await g.page.fill('#sPilih', '2026-06-10');
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Rabu, 10 Jun 2026' && document.querySelectorAll('#senarai .rekod').length === 1);
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .nama').allTextContents(), ['HAZLIZA BINTI ABD HALIM']);
    assert.strictEqual(await g.page.textContent('#labelTempohKecil'), '');
    await g.page.click('#tabSenarai .nav-tempoh .ikon-btn >> nth=1');
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Khamis, 11 Jun 2026');
    assert.strictEqual(await g.page.inputValue('#sPilih'), '2026-06-11');                     // anak panah dan kalendar seiring
    // Minggu: mana-mana hari dalam minggu itu
    await g.page.click('#segTempoh [data-mod="minggu"]');
    await g.page.fill('#sPilih', '2026-06-11');
    await g.page.waitForFunction(() => /^8 Jun – 14 Jun 2026$/.test(document.getElementById('labelTempoh').textContent) && document.querySelectorAll('#senarai .rekod').length === 1);
    await g.page.fill('#sPilih', '');                                                          // butang Kosongkan dalam kalendar: diabaikan
    assert.strictEqual(await g.page.inputValue('#sPilih'), '2026-06-11'); assert.strictEqual(await g.page.textContent('#labelTempoh'), '8 Jun – 14 Jun 2026');
    await g.page.click('#segTempoh [data-mod="bulan"]');
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 3);
    assert.strictEqual(await g.page.textContent('#labelTempoh'), 'Jun 2026');
  });

  await uji('paparan Hari: hanya tarikh yang dipilih menjadi tajuk; cuti berbilang hari yang bermula lebih awal bertanda "sejak …"', async () => {
    const tajuk = () => g.page.locator('#senarai .kump-tajuk').evaluateAll((els) => els.map((el) => [...el.children].map((x) => x.textContent.trim()).join(' ')));
    await g.page.click('#segTempoh [data-mod="hari"]');
    await g.page.fill('#sPilih', '2026-06-11');                                // Hazliza bercuti 10–12 Jun
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Khamis, 11 Jun 2026' && document.querySelectorAll('#senarai .rekod').length === 1);
    assert.deepStrictEqual(await tajuk(), ['Khamis, 11 Jun 2026 1']);          // dahulu: "Rabu, 10 Jun 2026" (tarikh mula cuti)
    assert.strictEqual(await g.page.textContent('#senarai .rekod .nama'), 'HAZLIZA BINTI ABD HALIMsejak 10 Jun 2026');
    assert.strictEqual(await g.page.textContent('#senarai .rekod .hingga'), '12 Jun 2026');
    await tangkap(g.page, 'erelief-32-senarai-hari-sejak');
    await g.page.click('#tabSenarai .nav-tempoh .ikon-btn >> nth=0');          // 10 Jun: hari cuti bermula, tiada catatan "sejak"
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Rabu, 10 Jun 2026');
    assert.deepStrictEqual(await tajuk(), ['Rabu, 10 Jun 2026 1']); assert.strictEqual(await g.page.locator('#senarai .sejak').count(), 0);
    await g.page.click('#segTempoh [data-mod="hari"]');                         // hari ini: satu tajuk bertanda Hari ini
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Isnin, 15 Jun 2026' && document.querySelectorAll('#senarai .rekod').length === 2);
    assert.deepStrictEqual(await tajuk(), ['Isnin, 15 Jun 2026 2 Hari ini']);
    // Minggu / Bulan: cuti yang bermula sebelum tempoh itu dikumpul di bawah "Bermula sebelum …", bukan di bawah tarikh di luar tempoh
    const hasil = await g.page.evaluate(() => {
      const simpan = { mod: S.mod, sauh: S.sauh, data: S.data };
      const rekod = (id, nama, mula, hingga) => ({ id, nama, mula, hingga, sebab: 'Kursus (KURSUS)', hari: 1, lewat: false });
      const lukis = (mod, sauh) => { S.mod = mod; S.sauh = sauh; S.data = { rekod: [rekod('a', 'GURU A', '2026-06-12', '2026-06-16'), rekod('b', 'GURU B', '2026-06-16', '2026-06-17'), rekod('c', 'GURU C', '2026-05-29', '2026-06-15')] };
        lukisSenarai();
        return [...document.querySelectorAll('#senarai .kump-tajuk, #senarai .rekod .nama')].map((el) => (el.classList.contains('kump-tajuk') ? [...el.children].map((x) => x.textContent.trim()).join(' ') : el.textContent.replace(/\s+/g, ' ').trim())); };
      const keluar = { minggu: lukis('minggu', '2026-06-15'), bulan: lukis('bulan', '2026-06-15'), hari: lukis('hari', '2026-06-16') };
      Object.assign(S, simpan);
      return keluar;
    });
    assert.deepStrictEqual(hasil.minggu, ['Selasa, 16 Jun 2026 1', 'GURU B', 'Bermula sebelum 15 Jun 2026 2', 'GURU Asejak 12 Jun 2026', 'GURU Csejak 29 Mei 2026']);
    assert.deepStrictEqual(hasil.bulan, ['Selasa, 16 Jun 2026 1', 'GURU B', 'Jumaat, 12 Jun 2026 1', 'GURU A', 'Bermula sebelum 1 Jun 2026 1', 'GURU Csejak 29 Mei 2026']);
    assert.deepStrictEqual(hasil.hari, ['Selasa, 16 Jun 2026 3', 'GURU Asejak 12 Jun 2026', 'GURU B', 'GURU Csejak 29 Mei 2026']);
    await g.page.click('#segTempoh [data-mod="bulan"]');
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 3);
    assert.deepStrictEqual(await tajuk(), ['Isnin, 15 Jun 2026 2 Hari ini', 'Rabu, 10 Jun 2026 1']);        // dalam bulan yang sama: seperti dahulu
  });

  /* ---------------- Salinan terakhir dalam peranti ---------------- */
  console.log('\n== Salinan terakhir dalam peranti: app dibuka serta-merta, kemudian dikemas kini ==');
  await uji('pembukaan pertama menunggu pelayan dan menyimpan jawapan; muat semula halaman → app dipaparkan TERUS daripada salinan, kemudian senarai dikemas kini apabila pelayan menjawab', async () => {
    await denganPengguna(HAMIDAH, async (page) => {
      const simpanan = () => page.evaluate(() => JSON.parse(localStorage.getItem('erelief_awal_v1')));
      const s1 = await simpanan();
      assert.deepStrictEqual([s1.uid, s1.d.peranan, s1.d.nama, s1.versi === s1.d.versi, s1.d.senaraiAwal.rekod.length > 0], ['uid-' + HAMIDAH, 'GURU', 'NOR HAMIDAH BINTI AHMAD', true, true]);
      await page.waitForSelector('#senarai .rekod');
      const bil = await page.locator('#senarai .rekod').count();
      // pelayan lambat (1.5 s) dan satu rekod baharu sudah ada dalam Sheet
      lengah.muatAwal = 1500;
      sh.d.push(['6/15/2026 9:59:00', 'SALIZA BINTI ABDUL GHANI', 'Cuti Sakit (MC)', '6/16/2026', '6/16/2026', '', '', 'rekod baharu selepas salinan', 'Ya', 'g-10000003@moe-dl.edu.my', '', '', '']);
      try {
        const dijawab = bilJawab.muatAwal || 0;
        await page.reload();
        await page.waitForSelector('#senarai .rekod');
        assert.deepStrictEqual([await nampak(page, '#vApp'), await nampak(page, '#vMuat'), await page.locator('#senarai .rekod').count(), bilJawab.muatAwal || 0,
          await page.$eval('#btnSegar', (b) => b.classList.contains('sibuk'))], [true, false, bil, dijawab, true], 'app dipaparkan daripada salinan sebelum pelayan menjawab');
        assert.ok(/NOR HAMIDAH BINTI AHMAD/.test(await page.textContent('#subTajuk')));
        await page.waitForFunction((n) => document.querySelectorAll('#senarai .rekod').length === n, bil + 1);
        assert.deepStrictEqual([bilJawab.muatAwal, await page.$eval('#btnSegar', (b) => b.classList.contains('sibuk'))], [dijawab + 1, false]);
        const s2 = await simpanan();
        assert.ok(s2.pada > s1.pada && s2.d.senaraiAwal.rekod.length === s1.d.senaraiAwal.rekod.length + 1, 'salinan dikemas kini');
        // borang yang sedang diisi tidak diganggu apabila jawapan tiba, walaupun tetapan berubah di pelayan
        p.props.set('ER_TETAPAN', JSON.stringify({ jamLewat: 15, skema: 2 }));
        await page.reload();
        await page.waitForSelector('#vApp:not(.tersembunyi)');
        await page.click('.tab-modul [data-tab="Borang"]');
        await page.fill('#fNota', 'sedang menaip');
        await page.waitForFunction(() => !document.getElementById('btnSegar').classList.contains('sibuk') && T.jamLewat === 15);
        assert.strictEqual(await page.inputValue('#fNota'), 'sedang menaip');
        // butang Muat semula sentiasa menunggu pelayan (tiada salinan dipaparkan)
        const dijawab2 = bilJawab.muatAwal;
        await page.click('#btnSegar');
        await page.waitForSelector('#vMuat:not(.tersembunyi)');
        assert.deepStrictEqual([await nampak(page, '#vApp'), bilJawab.muatAwal], [false, dijawab2]);
        await page.waitForSelector('#vApp:not(.tersembunyi)');
      } finally { lengah.muatAwal = 0; sh.d.pop(); p.props.delete('ER_TETAPAN'); }
    });
  });
  await uji('pelayan tidak dapat dihubungi: salinan terakhir kekal dipaparkan dengan mesej; akses ditarik balik: amaran dipaparkan dan salinan dibuang', async () => {
    await denganPengguna(HAMIDAH, async (page) => {
      await page.waitForSelector('#senarai .rekod');
      await page.route('**/__api', (r) => r.abort());
      await page.reload();
      await page.waitForFunction(() => /Pelayan tidak dapat dihubungi, jadi data terakhir \(.*\) dipaparkan/.test(document.getElementById('mesej').textContent));
      assert.ok((await nampak(page, '#vApp')) && (await page.locator('#senarai .rekod').count()) > 0 && !(await page.$eval('#btnSegar', (b) => b.classList.contains('sibuk'))));
      await page.unroute('**/__api');
      // guru dibuang daripada UsersGuru: salinan dipaparkan sekejap, kemudian amaran; salinan dalam peranti dibuang
      const guruTab = p.ssGuru.sheets.UsersGuru.d, baris = guruTab.find((b) => b.indexOf(HAMIDAH) >= 0), asal = baris.slice();
      baris[baris.indexOf(HAMIDAH)] = 'lain@moe-dl.edu.my'; p.cache.delete('er_guru_v4');
      try {
        await page.reload();
        await page.waitForSelector('#vTiada:not(.tersembunyi)');
        assert.deepStrictEqual([await nampak(page, '#vApp'), await page.evaluate(() => localStorage.getItem('erelief_awal_v1'))], [false, null]);
      } finally { baris.splice(0, baris.length, ...asal); p.cache.delete('er_guru_v4'); }
    });
  });
  await uji('log keluar membuang salinan; salinan pengguna lain dalam peranti yang sama tidak dipaparkan', async () => {
    await denganPengguna(HAMIDAH, async (page) => {
      assert.ok(await page.evaluate(() => !!localStorage.getItem('erelief_awal_v1')));
      await page.click('#btnKeluar');
      await page.waitForSelector('#vMasuk:not(.tersembunyi)');
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('erelief_awal_v1')), null);
      await page.evaluate(() => localStorage.setItem('erelief_awal_v1', JSON.stringify({ uid: 'uid-orang-lain', versi: ERELIEF_CFG.versi, pada: Date.now(), anjakan: 0,
        d: { peranan: 'GURU', nama: 'ORANG LAIN', sekolah: 'X', versi: ERELIEF_CFG.versi, guru: [], tetapan: T, senaraiAwal: null } })));
      lengah.muatAwal = 800;
      try {
        await logGoogle(page, HAMIDAH);
        await page.waitForSelector('#vMuat:not(.tersembunyi)');
        assert.ok(!(await nampak(page, '#vApp')) && !/ORANG LAIN/.test(await page.textContent('header')));
        await page.waitForSelector('#vApp:not(.tersembunyi)');
        assert.ok(/NOR HAMIDAH BINTI AHMAD/.test(await page.textContent('#subTajuk')));
        assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('erelief_awal_v1')).uid), 'uid-' + HAMIDAH);
      } finally { lengah.muatAwal = 0; }
    });
  });

  console.log('\n== Penggantian ==');
  const bilGanti = () => panggilan.filter((x) => x === 'penggantian').length;
  await uji('tab Penggantian: hari ini, paparan lalai Penggantian saya dengan bilangan pada suis', async () => {
    await keJadualGanti(g.page);
    await g.page.waitForSelector('#pgSaya .pg-baris');
    await g.page.evaluate(() => { document.getElementById('mesej').className = 'mesej'; });      // mesej ujian terdahulu: tidak perlu dalam tangkapan skrin
    assert.strictEqual(await g.page.textContent('#pgLabel'), 'Isnin, 15 Jun 2026'); assert.strictEqual(await g.page.textContent('#pgLabelKecil'), 'Hari ini');
    assert.deepStrictEqual(await g.page.locator('#pgSuis button').evaluateAll((els) => els.map((b) => [b.dataset.paparan, b.classList.contains('on'), b.querySelector('.bil').textContent])),
      [['saya', true, '2'], ['semua', false, '5']]);
    assert.ok(await nampak(g.page, '#pgKadSaya')); assert.ok(!(await nampak(g.page, '#pgKadSemua')));
    assert.strictEqual((await g.page.textContent('#pgRingkasan')).replace(/\s+/g, ' '), '5 kelas perlu diganti · 2 guru tiada · 1 belum ada guru ganti');
    assert.strictEqual(await g.page.textContent('#pgSaya .pg-ringkas'), 'Anda menggantikan 2 kelas (3 waktu) pada hari ini.');
    const baris = await g.page.locator('#pgSaya .pg-baris').evaluateAll((els) => els.map((b) => [b.querySelector('.pg-waktu b').textContent, b.querySelector('.pg-waktu small').textContent,
      b.querySelector('.pg-kelas b').textContent, b.querySelector('.pg-kelas span').textContent, b.querySelector('.pg-ganti b').textContent, b.classList.contains('milik')]));
    assert.deepStrictEqual(baris, [['Waktu 1–2', '07:30–08:30', 'T2', 'FOL · BK.2N', 'SALIZA BINTI ABDUL GHANI', true], ['Waktu 7', '10:30–11:00', 'T1', 'SEJ · BK.1A', 'AZIZAH BINTI ALI', true]]);
    assert.ok(/Catatan: Latihan dalam Classroom/.test(await g.page.locator('#pgSaya .pg-baris').nth(0).textContent()));
    // ikon kalendar kecil di bawah waktu bagi setiap penggantian saya; tiada ikon WhatsApp dalam paparan ini
    assert.strictEqual(await g.page.locator('#pgSaya .pg-waktu .pg-ikon[data-kal]').count(), 2); assert.strictEqual(await g.page.locator('#pgSaya .pg-ikon.ws').count(), 0);
    assert.ok(await g.page.locator('#pgSaya .pg-waktu').first().evaluate((w) => w.querySelector('.pg-ikon').getBoundingClientRect().top >= w.querySelector('small').getBoundingClientRect().bottom));
    assert.strictEqual(bilGanti(), 1);
    await tangkap(g.page, 'erelief-19-penggantian-saya');
  });
  await uji('ikon kalendar → Simpan ke kalendar: pautan Google Calendar dan fail .ics dengan masa Malaysia yang betul', async () => {
    await g.page.locator('#pgSaya .pg-ikon[data-kal]').first().click();
    await g.page.waitForSelector('#modalKalendar:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#skAkt'), 'Ganti kelas T2 · FOL · Isnin, 15 Jun 2026 · 07:30–08:30');
    const u = new URL(await g.page.getAttribute('#skGoogle', 'href'));
    assert.strictEqual(u.origin + u.pathname, 'https://calendar.google.com/calendar/render');
    assert.deepStrictEqual([u.searchParams.get('action'), u.searchParams.get('text'), u.searchParams.get('dates'), u.searchParams.get('location')],
      ['TEMPLATE', 'Ganti kelas T2 · FOL', '20260614T233000Z/20260615T003000Z', 'BK.2N']);              // 07:30–08:30 waktu Malaysia = 23:30–00:30 UTC
    const butiran = u.searchParams.get('details');
    assert.ok(/^Menggantikan: SALIZA BINTI ABDUL GHANI \(APPO\)\nWaktu 1–2 \(07:30–08:30\)\nBilik: BK\.2N\nCatatan: Latihan dalam Classroom\n\ne-Relief SM Sains Kuala Selangor:\nhttps:\/\/mykusess\.web\.app\/erelief\/$/.test(butiran), butiran);
    const ics = await muatTurun(g.page, '#skIcs');
    assert.strictEqual(ics.nama, 'Ganti-kelas-T2-FOL-2026-06-15.ics');
    const teks = fs.readFileSync(ics.laluan, 'utf8');
    ['BEGIN:VCALENDAR\r\n', 'UID:2026-06-15-SALIZA-0-1@erelief.mykusess\r\n', 'DTSTART:20260614T233000Z\r\n', 'DTEND:20260615T003000Z\r\n', 'SUMMARY:Ganti kelas T2 · FOL\r\n', 'LOCATION:BK.2N\r\n',
      'DESCRIPTION:Menggantikan: SALIZA BINTI ABDUL GHANI (APPO)\\nWaktu 1–2 (07:30–08:30)', 'BEGIN:VALARM\r\n', 'TRIGGER:-PT10M\r\n', 'END:VEVENT\r\nEND:VCALENDAR\r\n']
      .forEach((x) => assert.ok(teks.includes(x), 'tiada dalam .ics: ' + JSON.stringify(x) + '\n' + teks));
    assert.ok(!(await nampak(g.page, '#modalKalendar')));
    // penggantian kedua (satu waktu): 10:30–11:00
    await g.page.locator('#pgSaya .pg-ikon[data-kal]').nth(1).click();
    assert.strictEqual(new URL(await g.page.getAttribute('#skGoogle', 'href')).searchParams.get('dates'), '20260615T023000Z/20260615T030000Z');
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalKalendar')));
  });
  await uji('iPhone: Kalendar iPhone membuka .ics daripada API (URL sebenar, text/calendar), bukan fail yang dibina dalam pelayar', async () => {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
    const awal = panggilan.length;        // panggilan konteks ini tidak dikira dalam ujian seterusnya (bilGanti)
    const i = await konteks({ viewport: { width: 390, height: 844 }, userAgent: ua, hasTouch: true, isMobile: true });
    await i.page.goto(asas + '/erelief/');
    await logGoogle(i.page, HAMIDAH);
    await i.page.waitForSelector('#vApp:not(.tersembunyi)');
    await keJadualGanti(i.page);
    await i.page.waitForSelector('#pgSaya .pg-ikon[data-kal]');
    await i.page.locator('#pgSaya .pg-ikon[data-kal]').first().click();
    await i.page.waitForSelector('#modalKalendar:not(.tersembunyi)');
    assert.strictEqual((await i.page.textContent('#skIcs')).trim(), 'Kalendar iPhone');
    assert.ok(/Membuka acara ini dalam kalendar iPhone/.test(await i.page.textContent('#skIcsNota')));
    // pilihan iPhone di atas Google Calendar, dan butang utama (tidak bergaris)
    assert.ok(await i.page.evaluate(() => document.getElementById('skBlokIcs').getBoundingClientRect().top < document.getElementById('skBlokGoogle').getBoundingClientRect().top));
    assert.ok(!(await i.page.locator('#skIcs').evaluate((b) => b.classList.contains('garis'))));
    await tangkap(i.page, 'erelief-19b-iphone-simpan-kalendar');
    const [muat] = await Promise.all([i.page.waitForEvent('download'), i.page.click('#skIcs')]);
    const u = new URL(muat.url());
    assert.strictEqual(u.pathname, '/__api');
    assert.deepStrictEqual([u.searchParams.get('ics'), u.searchParams.get('t'), u.searchParams.get('m'), u.searchParams.get('a'), u.searchParams.get('l')],
      ['1', 'Ganti kelas T2 · FOL', '20260614T233000Z', '20260615T003000Z', 'BK.2N']);
    const ke = path.join(OUT, 'erelief-iphone.ics'); await muat.saveAs(ke);
    const teks = fs.readFileSync(ke, 'utf8');
    ['BEGIN:VCALENDAR\r\n', 'UID:2026-06-15-SALIZA-0-1@erelief.mykusess\r\n', 'DTSTART:20260614T233000Z\r\n', 'DTEND:20260615T003000Z\r\n', 'SUMMARY:Ganti kelas T2 · FOL\r\n',
      'LOCATION:BK.2N\r\n', 'DESCRIPTION:Menggantikan: SALIZA BINTI ABDUL GHANI (APPO)\\nWaktu 1–2 (07:30–08:30)', 'TRIGGER:-PT10M\r\n', 'END:VEVENT\r\nEND:VCALENDAR\r\n']
      .forEach((x) => assert.ok(teks.includes(x), 'tiada dalam .ics: ' + JSON.stringify(x) + '\n' + teks));
    assert.ok(panggilan.includes('GET:ics'));
    assert.ok(!(await nampak(i.page, '#modalKalendar')) && (await nampak(i.page, '#vApp')));        // app kekal dibuka
    await i.ctx.close();
    panggilan.splice(awal);
  });
  await uji('paparan Semua: dikumpul mengikut guru yang tiada; kelas saya bertanda; ikon WhatsApp hanya untuk guru ganti lain yang ada nombor', async () => {
    await g.page.click('#pgSuis [data-paparan="semua"]');
    assert.ok(await nampak(g.page, '#pgKadSemua')); assert.ok(!(await nampak(g.page, '#pgKadSaya')));
    // satu kumpulan bagi setiap guru yang tiada: nama, bilangan kelas, tanda Saya, bilangan tanpa guru ganti, sebab. Senarai pendek: semua terbuka
    assert.deepStrictEqual(await g.page.locator('#pgSenarai .pg-kump').evaluateAll((els) => els.map((d) => [d.querySelector('.nm').textContent, d.querySelector('.bil').textContent,
      !!d.querySelector('summary .cip.saya'), (d.querySelector('.tiada-g') || {}).textContent || '', d.querySelector('.sbb').textContent, d.open])),
    [['SALIZA BINTI ABDUL GHANI', '2', true, '', 'APPO', true], ['AZIZAH BINTI ALI', '3', true, '1 belum ada guru ganti', 'INVIGILATE', true]]);
    assert.strictEqual(await g.page.textContent('#pgLipat'), 'Tutup semua');
    assert.ok(!(await nampak(g.page, '#btnPdfGanti')), 'butang Simpan PDF hanya untuk admin');
    const baris = await g.page.locator('#pgSenarai .pg-baris').evaluateAll((els) => els.map((b) => [b.querySelector('.pg-waktu b').textContent, b.querySelector('.pg-kelas b').textContent,
      (b.querySelector('.pg-ganti b') || b.querySelector('.pg-ganti .belum')).textContent, b.classList.contains('milik'), !!b.querySelector('.cip.saya'), b.classList.contains('kosong-g'), !!b.querySelector('.pg-ikon.ws')]));
    assert.deepStrictEqual(baris, [
      ['Waktu 1–2', 'T2', 'NOR HAMIDAH BINTI AHMAD', true, true, false, false],             // saya: tiada ikon WhatsApp
      ['Waktu 5–6', 'T4', 'HAZLIZA BINTI ABD HALIM', false, false, false, true],
      ['Waktu 7', 'T1', 'NOR HAMIDAH BINTI AHMAD', true, true, false, false],
      ['Waktu 9–10', 'T3', 'Belum ditetapkan', false, false, true, false],
      ['Waktu 11', 'T5', 'NOR FAWAZZAHIN BIN SHAARI', false, false, false, false]]);         // tiada nombor telefon: tiada ikon
    assert.strictEqual(await g.page.locator('#pgSenarai [data-kal]').count(), 0);            // ikon kalendar hanya dalam Penggantian saya
    const ws = g.page.locator('#pgSenarai .pg-ikon.ws');
    const pautan = new URL(await ws.getAttribute('href'));
    assert.strictEqual(pautan.origin + pautan.pathname, 'https://wa.me/60193456702');
    assert.strictEqual(pautan.searchParams.get('text'), 'Assalamualaikum dan salam sejahtera, HAZLIZA BINTI ABD HALIM.\n\nMakluman penggantian kelas pada Isnin, 15 Jun 2026:\n' +
      'Waktu: 5–6 (09:30–10:30)\nKelas: T4\nSubjek: BM\nBilik: BK.4N\nMenggantikan: SALIZA BINTI ABDUL GHANI\n\nDaripada NOR HAMIDAH BINTI AHMAD, SM Sains Kuala Selangor.');
    assert.deepStrictEqual([await ws.getAttribute('target'), await ws.getAttribute('aria-label')], ['_blank', 'Hantar WhatsApp kepada HAZLIZA BINTI ABD HALIM']);
    assert.strictEqual(await g.page.locator('#pgSenarai .pg-baris.milik').first().evaluate((b) => getComputedStyle(b).backgroundColor), 'rgb(255, 244, 220)');
    assert.strictEqual(await g.page.locator('#pgSenarai .pg-baris.kosong-g .belum').evaluate((b) => getComputedStyle(b).color), MERAH);
    assert.ok(await nampak(g.page, '#pgLegenda'));
    await tangkap(g.page, 'erelief-20-penggantian-semua', true);
    await g.page.fill('#pgCari', 'sej');
    assert.strictEqual(await g.page.locator('#pgSenarai .pg-baris').count(), 3);
    await g.page.fill('#pgCari', 'tiada padanan');
    assert.strictEqual(await g.page.textContent('#pgSenarai .kosong'), 'Tiada padanan untuk carian ini.');
    await g.page.fill('#pgCari', '');
    assert.strictEqual(bilGanti(), 1);                                                        // tukar paparan & carian: tiada panggilan pelayan
  });
  await uji('hari lain: anak panah, tiada penggantian saya, Kembali ke hari ini tanpa panggilan pelayan baharu', async () => {
    await g.page.click('#tabPenggantian .nav-tempoh .ikon-btn >> nth=1');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '1');
    assert.strictEqual(await g.page.textContent('#pgLabel'), 'Selasa, 16 Jun 2026'); assert.strictEqual(await g.page.textContent('#pgLabelKecil'), 'Kembali ke hari ini');
    assert.strictEqual(await g.page.textContent('#pgBilSaya'), '0');
    assert.strictEqual(await g.page.locator('#pgSenarai .pg-baris').count(), 1); assert.ok(!(await nampak(g.page, '#pgLegenda')));
    await g.page.click('#pgSuis [data-paparan="saya"]');
    assert.strictEqual(await g.page.textContent('#pgSaya .kosong'), 'Anda tiada penggantian pada 16 Jun 2026.');
    await g.page.click('#tabPenggantian .nav-tempoh .ikon-btn >> nth=1');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '0');
    assert.strictEqual(await g.page.textContent('#pgRingkasan'), '');
    await g.page.click('#pgSuis [data-paparan="semua"]');
    assert.strictEqual(await g.page.textContent('#pgSenarai .kosong'), 'Tiada penggantian direkodkan pada 17 Jun 2026.');
    assert.strictEqual(bilGanti(), 3);
    await g.page.click('#pgLabelKecil .pg-kini');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '5');
    assert.strictEqual(await g.page.textContent('#pgLabelKecil'), 'Hari ini'); assert.strictEqual(bilGanti(), 3);
    // tab ditinggalkan dan dibuka semula: kekal pada paparan yang dipilih
    await g.page.click('.tab-modul [data-tab="Senarai"]'); await g.page.click('.tab-modul [data-tab="Penggantian"]');
    assert.ok(await nampak(g.page, '#pgKadSemua')); assert.strictEqual(await g.page.locator('#pgSenarai .pg-baris').count(), 5);
  });
  await uji('tekan teks tarikh → kalendar peranti; tarikh yang dipilih terus dimuat; nilai kosong diabaikan', async () => {
    await g.page.evaluate(() => { window.__pemilih = 0; HTMLInputElement.prototype.showPicker = function () { window.__pemilih++; }; });
    assert.strictEqual(await g.page.inputValue('#pgPilih'), '2026-06-15');
    // input tarikh lut sinar menutup seluruh butang tarikh, jadi sentuhan di mana-mana pada teks membuka kalendar
    const kotak = await g.page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('#tabPenggantian .pilih-tarikh'), b = r('#pgPilih');
      return [Math.abs(a.width - b.width) <= 2, Math.abs(a.height - b.height) <= 2, a.height >= 40, getComputedStyle(document.querySelector('#pgPilih')).opacity]; });
    assert.deepStrictEqual(kotak, [true, true, true, '0']);
    await g.page.click('#pgLabel', { force: true });
    assert.strictEqual(await g.page.evaluate(() => window.__pemilih), 1);                     // komputer: showPicker() dipanggil
    await g.page.fill('#pgPilih', '2026-06-16');
    await g.page.waitForFunction(() => document.getElementById('pgLabel').textContent === 'Selasa, 16 Jun 2026');
    assert.strictEqual(await g.page.textContent('#pgBilSemua'), '1'); assert.strictEqual(bilGanti(), 3);              // hari yang baru dilihat: daripada simpanan
    await g.page.fill('#pgPilih', '2026-07-01');
    await g.page.waitForFunction(() => document.getElementById('pgLabel').textContent === 'Rabu, 1 Jul 2026' && document.getElementById('pgBilSemua').textContent === '0');
    assert.strictEqual(await g.page.textContent('#pgLabelKecil'), 'Kembali ke hari ini'); assert.strictEqual(bilGanti(), 4);
    await g.page.fill('#pgPilih', '');                                                         // butang Kosongkan dalam kalendar
    assert.strictEqual(await g.page.inputValue('#pgPilih'), '2026-07-01'); assert.strictEqual(await g.page.textContent('#pgLabel'), 'Rabu, 1 Jul 2026');
    assert.strictEqual(bilGanti(), 4);
    await g.page.click('#tabPenggantian .nav-tempoh .ikon-btn >> nth=1');
    await g.page.waitForFunction(() => document.getElementById('pgLabel').textContent === 'Khamis, 2 Jul 2026');
    assert.strictEqual(await g.page.inputValue('#pgPilih'), '2026-07-02');                    // anak panah dan kalendar sentiasa seiring
    await g.page.click('#pgLabelKecil .pg-kini');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '5');
    assert.strictEqual(await g.page.inputValue('#pgPilih'), '2026-06-15');
    await tangkap(g.page, 'erelief-24-penggantian-pilih-tarikh');
  });
  await uji('senarai panjang: kumpulan bermula tertutup (kecuali kelas saya); tekan nama, Buka semua / Tutup semua, carian', async () => {
    const terbuka = () => g.page.locator('#pgSenarai .pg-kump').evaluateAll((els) => els.filter((d) => d.open).map((d) => d.dataset.nama.split(' ')[0]));
    const barisNampak = () => g.page.locator('#pgSenarai .pg-baris:visible').count();
    await g.page.fill('#pgPilih', '2026-06-18');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '13');
    assert.strictEqual((await g.page.textContent('#pgRingkasan')).replace(/\s+/g, ' '), '13 kelas perlu diganti · 5 guru tiada · 1 belum ada guru ganti');
    assert.deepStrictEqual(await g.page.locator('#pgSenarai .pg-kump .nm').allTextContents(),
      ['MAIZATUL ILMA BINTI ISMAIL', 'ANIS SYAHMI BINTI MOHD ASRI', 'HASLINDA BINTI YUSOFF', 'SALIZA BINTI ABDUL GHANI', 'AZIZAH BINTI ALI']);
    assert.deepStrictEqual(await terbuka(), ['SALIZA']);                     // lebih 10 kelas: hanya kumpulan yang ada kelas saya terbuka
    assert.strictEqual(await barisNampak(), 2);
    assert.ok(await nampak(g.page, '#pgAlat')); assert.strictEqual(await g.page.textContent('#pgLipat'), 'Buka semua');
    assert.strictEqual(await g.page.locator('#pgSenarai .pg-kump[data-nama="HASLINDA BINTI YUSOFF"] .tiada-g').textContent(), '1 belum ada guru ganti');
    const tinggiTertutup = await g.page.evaluate(() => document.getElementById('pgSenarai').getBoundingClientRect().height);
    await g.page.click('#pgSenarai .pg-kump[data-nama="MAIZATUL ILMA BINTI ISMAIL"] summary');
    assert.deepStrictEqual(await terbuka(), ['MAIZATUL', 'SALIZA']); assert.strictEqual(await barisNampak(), 5);
    await g.page.fill('#pgCari', 'abqory');                                     // carian membuka padanan sahaja
    assert.deepStrictEqual(await terbuka(), ['ANIS', 'AZIZAH']); assert.strictEqual(await barisNampak(), 2); assert.ok(!(await nampak(g.page, '#pgAlat')));
    await g.page.fill('#pgCari', '');
    assert.deepStrictEqual(await terbuka(), ['MAIZATUL', 'SALIZA']);           // pilihan pengguna dikekalkan selepas carian
    await g.page.click('#pgLipat');
    assert.strictEqual((await terbuka()).length, 5); assert.strictEqual(await barisNampak(), 13); assert.strictEqual(await g.page.textContent('#pgLipat'), 'Tutup semua');
    const tinggiTerbuka = await g.page.evaluate(() => document.getElementById('pgSenarai').getBoundingClientRect().height);
    assert.ok(tinggiTertutup < tinggiTerbuka / 2, tinggiTertutup + ' vs ' + tinggiTerbuka);
    await tangkap(g.page, 'erelief-25-penggantian-senarai-panjang', true);
    await g.page.click('#pgLipat');
    assert.deepStrictEqual(await terbuka(), []); assert.strictEqual(await barisNampak(), 0); assert.strictEqual(await g.page.textContent('#pgLipat'), 'Buka semua');
    await g.page.click('#pgSenarai .pg-kump[data-nama="AZIZAH BINTI ALI"] summary');
    assert.deepStrictEqual(await terbuka(), ['AZIZAH']);
    await tangkap(g.page, 'erelief-26-penggantian-tertutup', true);
  });
  await uji('Simpan PDF (admin sahaja) di bawah senarai Semua: PDF "Jadual Ganti" (reka bentuk Jadualku, fon Inter), semua kelas walaupun kumpulan tertutup; guru tidak melihat butang itu', async () => {
    // guru: butang tersembunyi, dan fungsinya tidak menjana apa-apa walaupun dipanggil terus
    assert.ok(!(await nampak(g.page, '#btnPdfGanti')), 'guru tidak boleh melihat butang Simpan PDF');
    assert.strictEqual(await g.page.evaluate(async () => { const s = pdfSedia; await pdfPenggantian(document.getElementById('btnPdfGanti')); return pdfSedia === s; }), true);
    await denganAdmin(async (page) => {
      await keJadualGanti(page);
      await page.fill('#pgPilih', '2026-06-18');
      await page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '13');
      await page.click('#pgSuis [data-paparan="semua"]');
      assert.strictEqual(await page.locator('#pgSenarai .pg-kump[open]').count(), 0, 'senarai panjang: semua kumpulan tertutup untuk admin');
      assert.ok(await nampak(page, '#btnPdfGanti'));
      assert.ok(await page.evaluate(() => document.getElementById('btnPdfGanti').getBoundingClientRect().top >= document.getElementById('pgSenarai').getBoundingClientRect().bottom));      // butang PDF di bawah senarai
      const pdf = await muatTurun(page, '#btnPdfGanti');
      assert.strictEqual(pdf.nama, 'Jadual-Ganti-2026-06-18.pdf');
      // fon PDF = Inter (empat berat, seperti PDF Jadualku), dibenamkan sebagai subset: fail kekal kecil
      const mentah = fs.readFileSync(pdf.laluan);
      ['Regular', 'Medium', 'SemiBold', 'Bold'].forEach((b) => assert.ok(mentah.includes('/BaseFont /Inter-' + b), 'Inter-' + b + ' tidak dibenamkan'));
      assert.ok(!mentah.includes('/BaseFont /Poppins')); assert.ok(mentah.length < 120000, 'saiz PDF: ' + mentah.length);
      const hasil = await lakarPdf(pdf.laluan, 'erelief-27-pdf-penggantian');
      assert.strictEqual(hasil.halaman, 2);
      const teks = hasil.teks.join(' '), padat = teks.replace(/\s+/g, '');                       // tajuk berjarak huruf diekstrak dengan ruang: banding tanpa ruang
      ['SM SAINS KUALA SELANGOR', 'Jadual Ganti', 'Khamis, 18 Jun 2026', '5 GURU TIDAK HADIR', '13 WAKTU DIGANTI', 'PENGGANTIAN', 'TIDAK HADIR', 'WAKTU', 'SEBAB', 'SUBJEK', 'KELAS', 'GURU GANTI',
        'TANDATANGAN', 'SENARAI IKUT GURU GANTI', 'MASA', 'BILIK', 'MENGGANTI', '07:30–08:30', 'BADDMATH', 'Belum ditetapkan', 'NOR HAMIDAH BINTI AHMAD', 'MAIZATUL ILMA BINTI ISMAIL CTR',
        'AZIZAH BINTI ALI INVIGILATE', 'ANIS SYAHMI BINTI MOHD ASRI INT PROG', '4 slot', 'Dijana 15 Jun 2026', 'Halaman 1 daripada 2', 'Halaman 2 daripada 2']
        .forEach((x) => assert.ok(padat.includes(x.replace(/\s+/g, '')), 'tiada dalam PDF: ' + x + '\n' + teks));
      assert.ok(/e-ReliefMyKUSESSv\d+\.\d+\.\d+·SMSainsKualaSelangor/.test(padat), teks);    // kaki: nama dan versi modul
      assert.strictEqual((teks.match(/BK\.|BADDMATH/g) || []).length, 13 + 12);                  // 13 baris penggantian + 12 baris dalam senarai ikut guru ganti (1 belum ada guru ganti)
      // bentuk "case" Inter (ciri calt, seperti PDF contoh): tanda antara digit / huruf besar dinaikkan; antara huruf kecil kekal
      assert.deepStrictEqual(await page.evaluate(() => ['08:30–09:30', '3–4', 'e-Relief', '(GPK 1)', '(abC)', 'A - B', 'a-b', '10:07 PG']
        .map((s) => [...kesInter(s)].map((c, i) => (c === s[i] ? '.' : 'K')).join(''))), ['..K..K..K..', '.K.', '........', 'K.....K', '.....', '..K..', '...', '..K.....']);
      await page.fill('#pgPilih', '2026-06-17');
      await page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '0');
      assert.ok(!(await nampak(page, '#btnPdfGanti')), 'admin: tiada penggantian → tiada butang');
    });
    await g.page.fill('#pgPilih', '2026-06-17');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '0');
    assert.ok(!(await nampak(g.page, '#btnPdfGanti'))); assert.ok(!(await nampak(g.page, '#pgAlat')));
    await g.page.click('#pgLabelKecil .pg-kini');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '5');
    assert.strictEqual(await g.page.locator('#pgSenarai .pg-kump[open]').count(), 2);          // hari lain: lipatan ditetapkan semula; senarai pendek terbuka
    assert.strictEqual(await g.page.textContent('#pgLipat'), 'Tutup semua');
  });
  await uji('tab Penggantian tiada dalam Sheet: amaran dipaparkan, app tidak rosak', async () => {
    const tab = p.ss.sheets.Penggantian;
    delete p.ss.sheets.Penggantian;
    await g.page.click('#tabPenggantian .nav-tempoh .ikon-btn >> nth=0');
    await g.page.waitForFunction(() => /tidak dijumpai/.test(document.getElementById('pgRingkasan').textContent));
    assert.strictEqual(await g.page.textContent('#pgRingkasan'), 'Tab "Penggantian" tidak dijumpai dalam Google Sheet e-Relief.');
    assert.strictEqual(await g.page.locator('#pgRingkasan').evaluate((b) => getComputedStyle(b).color), MERAH);
    p.ss.sheets.Penggantian = tab;
    await g.page.click('#pgLabelKecil .pg-kini');
    await g.page.waitForFunction(() => document.getElementById('pgBilSemua').textContent === '5');
    await g.page.click('#pgSuis [data-paparan="saya"]');
  });

  /* ---------------- PDF penggantian ---------------- */
  console.log('\n== PDF penggantian (kalendar bulanan, folder Google Drive) ==');
  const bilPP = (fn) => panggilan.filter((x) => x === fn).length;
  const tarikhAda = (page) => page.$$eval('#ppKalendar button.ada', (x) => x.map((b) => b.dataset.t + (b.querySelector('.bil') ? '×' + b.querySelector('.bil').textContent : '')));
  const failPopup = (page) => page.$$eval('#phSenarai .pp-fail .nm b', (x) => x.map((b) => b.textContent));
  /** Tekan satu tarikh bertanda dalam kalendar dan tunggu popupnya. */
  async function bukaTarikh(page, t) { await page.click('#ppKalendar [data-t="' + t + '"]'); await page.waitForSelector('#modalPdfHari:not(.tersembunyi)'); }
  await uji('paparan lalai tab Penggantian = PDF penggantian (tetapan lalai); pilihan pengguna pada suis kekal selepas Muat semula', async () => {
    await denganPengguna(HAMIDAH, async (page) => {
      const bilJadual = bilPP('penggantian');
      await page.click('.tab-modul [data-tab="Penggantian"]');
      await page.waitForSelector('#ppKalendar button');
      assert.deepStrictEqual(await page.$$eval('#pgMod button', (x) => x.map((b) => [b.textContent.trim(), b.classList.contains('on')])), [['Jadual penggantian', false], ['PDF penggantian', true]]);
      assert.ok(!(await nampak(page, '#pgJadual')) && (await nampak(page, '#pgPdf')));
      assert.strictEqual(bilPP('penggantian'), bilJadual, 'jadual tidak dimuat selagi tidak dibuka');
      await page.click('#pgMod [data-mod="jadual"]');
      await page.waitForSelector('#pgSaya .pg-baris');
      await page.click('#btnSegar');
      await page.waitForSelector('#pgSaya .pg-baris');
      assert.ok((await nampak(page, '#pgJadual')) && !(await nampak(page, '#pgPdf')), 'pilihan pengguna kekal selepas Muat semula');
    });
  });
  await uji('PDF penggantian: kalendar bulan ini, tanda pada tarikh yang ada PDF, tarikh lain tidak boleh ditekan; tiada kotak senarai di bawah kalendar', async () => {
    await keJadualGanti(g.page);
    await g.page.click('#pgMod [data-mod="pdf"]');
    await g.page.waitForSelector('#ppKalendar button');
    assert.ok(!(await nampak(g.page, '#pgJadual')) && (await nampak(g.page, '#pgPdf')));
    assert.deepStrictEqual([await g.page.textContent('#ppLabel'), await g.page.textContent('#ppLabelKecil'), await g.page.locator('#ppKalendar button').count()], ['Jun 2026', 'Bulan ini', 30]);
    assert.deepStrictEqual(await g.page.$$eval('#ppKalendar .hd', (x) => x.map((b) => b.textContent)), ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Ahd']);
    assert.strictEqual(await g.page.$eval('#ppKalendar', (k) => [...k.children].indexOf(k.querySelector('[data-t="2026-06-01"]')) % 7), 0, '1 Jun 2026 ialah Isnin');
    assert.deepStrictEqual(await tarikhAda(g.page), ['2026-06-03', '2026-06-12', '2026-06-15×2', '2026-06-16']);
    assert.deepStrictEqual(await g.page.$eval('#ppKalendar [data-t="2026-06-15"]', (b) => [b.classList.contains('kini'), b.disabled, b.getAttribute('aria-label')]), [true, false, '15 Jun 2026, hari ini, 2 PDF']);
    assert.deepStrictEqual(await g.page.$$eval('#ppKalendar button', (x) => [x.filter((b) => b.disabled).length, x.filter((b) => b.disabled && b.classList.contains('ada')).length]), [26, 0]);
    assert.deepStrictEqual(await g.page.$eval('#ppKalendar [data-t="2026-06-13"]', (b) => [b.disabled, b.getAttribute('aria-label')]), [true, '13 Jun 2026, tiada PDF']);
    assert.strictEqual(await g.page.textContent('#ppRingkasan'), '5 PDF pada Jun 2026');
    assert.strictEqual(await g.page.locator('#pgPdf .kad').count(), 1, 'satu kad sahaja: kalendar');
    assert.ok(!(await nampak(g.page, '#modalPdfHari')) && (await g.page.locator('#ppHari').count()) === 0);
    assert.strictEqual(await g.page.$$eval('#pgPdf .pp-fail', (x) => x.filter((e) => !e.closest('#ppLaporan')).length), 0, 'tiada senarai PDF harian di bawah kalendar (hanya bahagian Laporan bulanan)');
    assert.strictEqual(bilPP('failPdfGanti'), 0, 'kandungan PDF hanya diminta apabila Lihat atau Muat turun ditekan');
    await tangkap(g.page, 'erelief-32-pdf-penggantian-kalendar', true);
  });
  await uji('tekan tarikh bertanda → popup tarikh itu dengan Lihat dan Muat turun bagi setiap PDF; Escape / Tutup; bulan lain tanpa panggilan pelayan baharu', async () => {
    const bilSenarai = bilPP('pdfGanti');
    await bukaTarikh(g.page, '2026-06-12');
    assert.deepStrictEqual([await g.page.textContent('#phTarikh'), await failPopup(g.page)], ['Jumaat, 12 Jun 2026', ['Jadual Ganti 12.6.2026.pdf']]);
    assert.deepStrictEqual(await g.page.$$eval('#phSenarai .pp-fail .btn', (x) => x.map((b) => b.textContent.trim())), ['Lihat', 'Muat turun']);
    await tangkap(g.page, 'erelief-37-pdf-penggantian-popup');
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalPdfHari')));
    assert.strictEqual(await g.page.evaluate(() => document.activeElement.dataset.t), '2026-06-12', 'fokus kembali ke tarikh yang ditekan');
    await bukaTarikh(g.page, '2026-06-15');
    assert.deepStrictEqual([await g.page.textContent('#phTarikh'), await failPopup(g.page)], ['Isnin, 15 Jun 2026', ['Jadual-Ganti-2026-06-15 (pindaan).pdf', 'Jadual-Ganti-2026-06-15.pdf']]);
    assert.ok(/2 PDF jadual ganti/.test(await g.page.textContent('#phBil')));
    await g.page.click('#phTutup');
    await bukaTarikh(g.page, '2026-06-03');
    assert.ok(/Memo relief\.pdf/.test(await g.page.textContent('#phSenarai')) && /tarikh mengikut masa fail dimuat naik/.test(await g.page.textContent('#phSenarai .pp-fail small')));
    await g.page.mouse.click(5, 5);                                           // tekan di luar popup
    assert.ok(!(await nampak(g.page, '#modalPdfHari')));
    await g.page.click('#pgPdf .nav-tempoh .ikon-btn >> nth=0');
    assert.deepStrictEqual([await g.page.textContent('#ppLabel'), await tarikhAda(g.page), await g.page.textContent('#ppRingkasan')], ['Mei 2026', ['2026-05-28'], '1 PDF pada Mei 2026']);
    assert.strictEqual(await g.page.$eval('#ppKalendar', (k) => [...k.children].indexOf(k.querySelector('[data-t="2026-05-01"]')) % 7), 4, '1 Mei 2026 ialah Jumaat');
    await g.page.click('#pgPdf .nav-tempoh .ikon-btn >> nth=0');
    assert.deepStrictEqual([await g.page.textContent('#ppLabel'), await tarikhAda(g.page), await g.page.textContent('#ppRingkasan')], ['April 2026', [], 'Tiada PDF pada April 2026']);
    await g.page.click('#ppLabelKecil .pg-kini');
    assert.deepStrictEqual([await g.page.textContent('#ppLabel'), await g.page.textContent('#ppLabelKecil')], ['Jun 2026', 'Bulan ini']);
    assert.deepStrictEqual([bilPP('pdfGanti'), bilPP('failPdfGanti')], [bilSenarai, 0]);
  });
  await uji('popup → Lihat: popup ditutup dan PDF dipaparkan dalam app (setiap halaman dilukis); muat turun daripada pemapar ialah fail asal; dibuka semula tanpa memanggil pelayan', async () => {
    await bukaTarikh(g.page, '2026-06-15');
    await g.page.locator('#phSenarai .pp-fail', { hasText: 'Jadual-Ganti-2026-06-15.pdf' }).locator('[data-buat="lihat"]').click();
    await g.page.waitForSelector('#modalPdfLihat:not(.tersembunyi)');
    assert.ok(!(await nampak(g.page, '#modalPdfHari')), 'popup tarikh ditutup apabila PDF dibuka');
    await g.page.waitForFunction(() => document.querySelectorAll('#plIsi canvas').length === 2);
    const lukisan = () => g.page.$$eval('#plIsi canvas', (x) => x.map((cv) => {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, Math.round(cv.height * 0.2)).data;
      let gelap = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 200) gelap++;
      return [cv.width > 500, cv.getBoundingClientRect().width <= cv.parentElement.clientWidth, gelap > 300, cv.getAttribute('aria-label')];
    }));
    await g.page.waitForFunction(() => { const cv = document.querySelectorAll('#plIsi canvas')[1], d = cv.getContext('2d').getImageData(0, 0, cv.width, 40).data; return d[0] + d[1] + d[2] < 200; });
    assert.deepStrictEqual(await lukisan(), [[true, true, true, 'Halaman 1 daripada 2'], [true, true, true, 'Halaman 2 daripada 2']]);
    assert.strictEqual(await g.page.textContent('#plNama'), 'Jadual-Ganti-2026-06-15.pdf');
    assert.ok(/^blob:/.test(await g.page.getAttribute('#plBuka', 'href')) && (await g.page.getAttribute('#plBuka', 'target')) === '_blank');
    await tangkap(g.page, 'erelief-33-pdf-penggantian-pemapar');
    const f = await muatTurun(g.page, '#plMuat');
    assert.strictEqual(f.nama, 'Jadual-Ganti-2026-06-15.pdf');
    assert.ok(fs.readFileSync(f.laluan).equals(PDF_GANTI.hariIni), 'fail yang dimuat turun mesti sama dengan fail dalam Drive');
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalPdfLihat')) && !(await nampak(g.page, '#modalPdfHari')) && (await g.page.locator('#plIsi canvas').count()) === 0);
    assert.strictEqual(bilPP('failPdfGanti'), 1);
    await bukaTarikh(g.page, '2026-06-15');
    await g.page.locator('#phSenarai .pp-fail', { hasText: 'Jadual-Ganti-2026-06-15.pdf' }).locator('[data-buat="lihat"]').click();
    await g.page.waitForFunction(() => document.querySelectorAll('#plIsi canvas').length === 2);
    await g.page.click('#plTutup');
    assert.strictEqual(bilPP('failPdfGanti'), 1, 'PDF yang sudah dibuka tidak diminta semula');
  });
  await uji('popup → Muat turun: fail asal dimuat turun dan popup ditutup; fail yang bukan PDF sah → mesej jelas dalam pemapar, butang muat turun kekal', async () => {
    await bukaTarikh(g.page, '2026-06-15');
    const f = await muatTurun(g.page, '#phSenarai .pp-fail:has-text("pindaan") [data-buat="muat"]');
    assert.strictEqual(f.nama, 'Jadual-Ganti-2026-06-15 (pindaan).pdf');
    assert.ok(fs.readFileSync(f.laluan).equals(PDF_GANTI.pindaan));
    await g.page.waitForFunction(() => /PDF disimpan: Jadual-Ganti-2026-06-15 \(pindaan\)\.pdf/.test(document.getElementById('mesej').textContent));
    assert.ok(!(await nampak(g.page, '#modalPdfHari')) && !(await nampak(g.page, '#modalPdf')), 'komputer: muat turun terus');
    await bukaTarikh(g.page, '2026-06-16');
    await g.page.click('#phSenarai .pp-fail [data-buat="lihat"]');
    await g.page.waitForSelector('#plIsi .kosong');
    assert.ok(/tidak dapat dipaparkan di sini/.test(await g.page.textContent('#plIsi')) && (await nampak(g.page, '#plMuat')));
    await g.page.click('#plTutup');
    assert.deepStrictEqual(g.ralat, []);
  });
  await uji('Laporan bulanan: di bawah kalendar bulan itu dengan Lihat dan Muat turun; tidak dikira pada tarikh ia dimuat naik; bulan tanpa laporan → "belum ada"', async () => {
    const laporan = (page) => page.evaluate(() => [document.getElementById('ppLaporanTajuk').textContent, document.getElementById('ppLaporanNota').textContent,
      [...document.querySelectorAll('#ppLaporanSenarai .pp-fail')].map((x) => [x.querySelector('.nm b').textContent, [...x.querySelectorAll('.btn')].map((b) => b.textContent.trim())])]);
    const bilSenarai = bilPP('pdfGanti'), bilFail = bilPP('failPdfGanti');
    assert.ok(await nampak(g.page, '#ppLaporan'));
    assert.deepStrictEqual(await laporan(g.page), ['Laporan bulanan Jun 2026', 'Pilih Lihat untuk memaparkan laporan di sini, atau Muat turun untuk menyimpannya.', [['202606 JUN LAPORAN.pdf', ['Lihat', 'Muat turun']]]]);
    // laporan Jun dimuat naik pada 15 Jun dan laporan Mei pada 2 Jun: kedua-duanya tidak dikira dalam kalendar Jun
    assert.deepStrictEqual([await tarikhAda(g.page), await g.page.textContent('#ppRingkasan')], [['2026-06-03', '2026-06-12', '2026-06-15×2', '2026-06-16'], '5 PDF pada Jun 2026']);
    assert.ok(await g.page.$eval('#ppLaporan', (x) => x.getBoundingClientRect().top >= document.getElementById('ppLegenda').getBoundingClientRect().bottom), 'di bawah kalendar dan petunjuknya');
    await tangkap(g.page, 'erelief-38-pdf-penggantian-laporan-bulanan', true);
    await g.page.click('#ppLaporanSenarai [data-buat="lihat"]');
    await g.page.waitForFunction(() => document.querySelectorAll('#plIsi canvas').length === 3);
    assert.strictEqual(await g.page.textContent('#plNama'), '202606 JUN LAPORAN.pdf');
    await tangkap(g.page, 'erelief-39-laporan-bulanan-pemapar');
    await g.page.click('#plTutup');
    assert.deepStrictEqual(await g.page.$$eval('#ppLaporanSenarai .btn', (x) => x.map((b) => [b.disabled, b.textContent.trim()])), [[false, 'Lihat'], [false, 'Muat turun']], 'butang kembali seperti asal');
    const f = await muatTurun(g.page, '#ppLaporanSenarai [data-buat="muat"]');
    assert.strictEqual(f.nama, '202606 JUN LAPORAN.pdf');
    assert.ok(fs.readFileSync(f.laluan).equals(PDF_GANTI.laporanJun), 'fail yang dimuat turun mesti sama dengan fail dalam Drive');
    await g.page.waitForFunction(() => /PDF disimpan: 202606 JUN LAPORAN\.pdf/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(bilPP('failPdfGanti'), bilFail + 1, 'laporan diambil daripada pelayan sekali sahaja untuk Lihat dan Muat turun');
    await g.page.click('#pgPdf .nav-tempoh .ikon-btn >> nth=0');
    const mei = await laporan(g.page);
    assert.deepStrictEqual([mei[0], mei[2].map((x) => x[0]), await tarikhAda(g.page)], ['Laporan bulanan Mei 2026', ['202605 MAY LAPORAN.pdf'], ['2026-05-28']]);
    await g.page.click('#pgPdf .nav-tempoh .ikon-btn >> nth=0');
    assert.deepStrictEqual(await laporan(g.page), ['Laporan bulanan April 2026', 'Laporan bulanan April 2026 belum ada.', []]);
    assert.ok(await nampak(g.page, '#ppLaporan'));
    await g.page.click('#ppLabelKecil .pg-kini');
    assert.strictEqual((await laporan(g.page))[0], 'Laporan bulanan Jun 2026');
    assert.strictEqual(bilPP('pdfGanti'), bilSenarai, 'menukar bulan tidak memanggil pelayan');
    assert.deepStrictEqual(g.ralat, []);
  });
  await uji('fail dibuang daripada folder selepas senarai dimuat: popup ditutup dengan mesej ralat yang jelas', async () => {
    const sementara = letakPdf(folderGanti, 'Jadual-Ganti-2026-06-19.pdf', PDF_GANTI.jumaat);
    try {
    p.jam = '2026-06-15 10:03:00';
    await g.page.click('#btnSegar');
    await g.page.waitForSelector('#ppKalendar [data-t="2026-06-19"].ada');
    assert.deepStrictEqual([argPdf[0], argPdf[argPdf.length - 1], await nampak(g.page, '#pgPdf')], [[false], [true], true], 'Muat semula: pdfGanti(true), tab kekal pada PDF penggantian');
    sementara.dibuang = true; p.drive.fail.delete(sementara.id); p.cache.delete('er_pdfganti_v1'); p.jam = '2026-06-15 10:06:00';
    await bukaTarikh(g.page, '2026-06-19');
    await g.page.click('#phSenarai .pp-fail [data-buat="lihat"]');
    await g.page.waitForFunction(() => /Fail PDF tidak dijumpai dalam folder PDF penggantian/.test(document.getElementById('mesej').textContent));
    assert.ok(!(await nampak(g.page, '#modalPdfHari')) && !(await nampak(g.page, '#modalPdfLihat')));
    await g.page.click('#btnSegar');
    await g.page.waitForSelector('#ppKalendar [data-t="2026-06-19"]:not(.ada)');
    } finally { p.jam = '2026-06-15 10:00:00'; sementara.dibuang = true; p.cache.delete('er_pdfganti_v1'); }
    await g.page.click('#pgMod [data-mod="jadual"]');
    await g.page.waitForSelector('#pgSaya .pg-baris');
    assert.ok((await nampak(g.page, '#pgJadual')) && !(await nampak(g.page, '#pgPdf')));
  });

  console.log('\n== Borang ==');
  await uji('tab Borang: nama diisi AUTOMATIK daripada UsersGuru (tiada dropdown), tarikh lalai esok, Bil Hari dikira', async () => {
    await g.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await g.page.textContent('#fNamaTeks'), 'NOR HAMIDAH BINTI AHMAD');
    assert.strictEqual(await g.page.locator('#fNama').count(), 0);
    assert.strictEqual(await g.page.textContent('#btnTukarNama'), 'Tukar');
    assert.strictEqual(await g.page.inputValue('#fMula'), '2026-06-16'); assert.strictEqual(await g.page.inputValue('#fHingga'), '2026-06-16');
    assert.strictEqual(await g.page.textContent('#fHari'), '1');
    assert.strictEqual(await g.page.textContent('#fEmelTeks'), HAMIDAH);
    assert.strictEqual(await g.page.locator('#fSebab option').count(), 24);
    assert.deepStrictEqual((await g.page.locator('#fPenganjur option').allTextContents()).slice(1),
      ['KPM', 'JPN', 'PPD', 'LAIN-LAIN AGENSI KERAJAAN', 'LAIN-LAIN AGENSI BUKAN KERAJAAN', 'SEKOLAH', 'PERSATUAN GURU']);
    assert.deepStrictEqual(await g.page.locator('[data-kumpulan="relief"] button').allTextContents(), ['Ya', 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)']);
    assert.deepStrictEqual((await g.page.locator('#fJenis option').allTextContents()).slice(1), ['Surat Panggilan', 'Sijil Cuti Sakit', 'Tangkap Layar Permohonan', 'Jadual Bertugas', 'Lain-lain eviden']);
    assert.ok(!(await nampak(g.page, '#bannerLewat')));
  });
  await uji('pilih cuti hari ini → amaran lewat muncul; tukar ke lusa → hilang; Hingga mengikut & Bil Hari dikira', async () => {
    await g.page.fill('#fMula', '2026-06-15'); await g.page.dispatchEvent('#fMula', 'change');
    await g.page.waitForSelector('#bannerLewat:not(.tersembunyi)');
    assert.ok(/Amaran lewat/.test(await g.page.textContent('#teksLewat')) && /sebelum jam 2:00 petang/.test(await g.page.textContent('#teksLewat')));
    await g.page.fill('#fMula', '2026-06-17'); await g.page.dispatchEvent('#fMula', 'change');
    assert.ok(!(await nampak(g.page, '#bannerLewat')));
    assert.strictEqual(await g.page.inputValue('#fHingga'), '2026-06-17');
    await g.page.fill('#fHingga', '2026-06-19'); await g.page.dispatchEvent('#fHingga', 'change');
    assert.strictEqual(await g.page.textContent('#fHari'), '3');
  });
  await uji('tidak sepanjang hari: Ya → tekan waktu mula & akhir → ayat masuk ke Nota; nota manual dikekalkan; Tukar & Buang', async () => {
    assert.strictEqual(await g.page.textContent('#separaTeks'), 'Jika keberadaan guru tidak sepanjang hari tekan Ya');
    assert.strictEqual(await g.page.textContent('#btnSepara'), 'Ya');
    assert.ok(await g.page.evaluate(() => document.getElementById('separa').compareDocumentPosition(document.getElementById('fNota')) & Node.DOCUMENT_POSITION_FOLLOWING));   // di atas Nota
    await g.page.click('#btnSepara');
    await g.page.waitForSelector('#modalWaktu:not(.tersembunyi)');
    assert.strictEqual(await g.page.locator('#wGrid button').count(), 16);
    assert.deepStrictEqual([0, 11, 15].map((i) => i), [0, 11, 15]);
    assert.strictEqual(await g.page.locator('#wGrid button').nth(0).textContent(), '107:30–08:00');
    assert.strictEqual(await g.page.locator('#wGrid button').nth(11).textContent(), '1213:00–14:00');
    assert.strictEqual(await g.page.locator('#wGrid button').nth(15).textContent(), '1615:30–16:00');
    assert.ok(await g.page.locator('#wOk').isDisabled()); assert.ok(!(await nampak(g.page, '#wBuang')));
    await g.page.click('#wGrid [data-waktu="3"]');
    assert.ok(/waktu ke 3 · 08:30–09:00/.test(await g.page.textContent('#wRingkas'))); assert.ok(!(await g.page.locator('#wOk').isDisabled()));
    await g.page.click('#wGrid [data-waktu="6"]');
    assert.strictEqual(await g.page.locator('#wGrid button.hujung').count(), 2); assert.strictEqual(await g.page.locator('#wGrid button.dalam').count(), 2);
    assert.ok(/waktu ke 3 hingga 6 · 08:30–10:30 · 4 waktu/.test(await g.page.textContent('#wRingkas')));
    await tangkap(g.page, 'erelief-24-pemilih-waktu');
    await g.page.click('#wOk');
    assert.ok(!(await nampak(g.page, '#modalWaktu')));
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Guru tiada pada waktu ke 3 hingga 6 (08:30–10:30).');
    assert.strictEqual(await g.page.textContent('#separaTeks'), 'Tidak sepanjang hari: waktu ke 3 hingga 6 (08:30–10:30)');
    assert.strictEqual(await g.page.textContent('#btnSepara'), 'Tukar');
    await g.page.fill('#fNota', 'Guru tiada pada waktu ke 3 hingga 6 (08:30–10:30). Temu janji klinik gigi');      // guru menaip nota sendiri
    await g.page.click('#btnSepara');
    assert.strictEqual(await g.page.locator('#wGrid button.hujung').count(), 2); assert.ok(await nampak(g.page, '#wBuang'));    // pilihan sedia ada ditanda
    await g.page.click('#wGrid [data-waktu="14"]'); await g.page.click('#wGrid [data-waktu="12"]');             // susunan terbalik pun diterima
    assert.ok(/waktu ke 12 hingga 14 · 13:00–15:00 · 3 waktu/.test(await g.page.textContent('#wRingkas')));
    await g.page.click('#wOk');
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Guru tiada pada waktu ke 12 hingga 14 (13:00–15:00). Temu janji klinik gigi');
    await g.page.click('#btnSepara'); await g.page.click('#wGrid [data-waktu="16"]'); await g.page.click('#wOk');   // satu waktu sahaja
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Guru tiada pada waktu ke 16 (15:30–16:00). Temu janji klinik gigi');
    assert.strictEqual(await g.page.textContent('#separaTeks'), 'Tidak sepanjang hari: waktu ke 16 (15:30–16:00)');
    await g.page.click('#btnSepara'); await g.page.click('#wBuang');
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Temu janji klinik gigi');
    assert.strictEqual(await g.page.textContent('#btnSepara'), 'Ya');
    await g.page.click('#btnSepara'); await g.page.click('#wGrid [data-waktu="2"]'); await g.page.keyboard.press('Escape');   // batal: nota tidak berubah
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Temu janji klinik gigi');
    await g.page.fill('#fNota', '');
  });
  await uji('jadual 2027: waktu 0 hingga 16; masa Isnin berbeza daripada Selasa; ayat Nota dan penggantian mengikut tarikh', async () => {
    const asal = await g.page.evaluate(() => [B.mula, B.hingga, G.data, G.tarikh]);
    const tarikh = async (id, v) => { await g.page.fill(id, v); await g.page.locator(id).dispatchEvent('change'); };
    await tarikh('#fHingga', '2027-01-05'); await tarikh('#fMula', '2027-01-05');
    await g.page.click('#btnSepara');
    const butang = () => g.page.locator('#wGrid button').allTextContents();
    let t = await butang();
    assert.deepStrictEqual([t.length, t[0], t[1], t[12], t[16]], [17, '007:30–07:45', '107:45–08:15', '1213:15–14:15', '1615:45–16:15']);
    await g.page.click('#wGrid [data-waktu="0"]'); await g.page.click('#wGrid [data-waktu="2"]');
    assert.ok(/waktu ke 0 hingga 2 · 07:30–08:45 · 3 waktu/.test(await g.page.textContent('#wRingkas')), await g.page.textContent('#wRingkas'));
    await tangkap(g.page, 'erelief-waktu-2027');
    await g.page.click('#wOk');
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Guru tiada pada waktu ke 0 hingga 2 (07:30–08:45).');
    await tarikh('#fMula', '2027-01-04');                                       // Isnin hingga Selasa: masa tidak sama, jadi tidak ditulis
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Guru tiada pada waktu ke 0 hingga 2.');
    await tarikh('#fHingga', '2027-01-04');
    assert.strictEqual(await g.page.inputValue('#fNota'), 'Guru tiada pada waktu ke 0 hingga 2 (07:30–09:00).');
    await g.page.click('#btnSepara'); t = await butang();
    assert.deepStrictEqual([t[0], t[11], t[12]], ['007:30–08:00', '1113:00–14:00', '1214:00–14:30']);
    await g.page.click('#wBuang');
    const r = await g.page.evaluate(() => {
      const d = { tiada: ['A'], ganti: ['B'], sebab: ['K'], kelas: ['4 NILAM'], subjek: ['MAT'], status: [''], saya: -1,
        baris: [['2027-01-05', 0, 0, 0, 0, 0, 0, 0, 0], ['2027-01-05', 0, 0, 0, 0, 0, 0, 1, 0], ['2027-01-05', 0, 0, 0, 0, 0, -1, -1, 0]] };
      const k = kiraGanti(d, '2027-01-01', '2027-01-31', '2027-01-06'), lama = kiraGanti(d, '2026-01-01', '2026-12-31', '2027-01-06');
      return [k.slot.slice(0, 3), k.slotAwal, k.slotMaks, k.waktu, lama.slotAwal, lama.slotMaks,
        teksMasaGanti({ waktu: 'PK' }, '2027-01-05'), teksMasaGanti({ waktu: '3–4' }, '2027-01-04'), teksMasaGanti({ waktu: '3–4' }, '2027-01-05'), teksMasaGanti({ waktu: '3–4' }, '2026-12-01')];
    });
    assert.deepStrictEqual(r, [[2, 1, 0], 0, 0, 4, 1, -1, '07:30–07:45', '09:00–10:00', '08:45–09:45', '08:30–09:30']);
    await tarikh('#fMula', asal[0]); await tarikh('#fHingga', asal[1]);
    await g.page.fill('#fNota', '');
  });
  await uji('medan wajib kosong → mesej ralat, tiada apa-apa dihantar', async () => {
    const sebelum = sh.d.length;
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#mesej.ralat');
    assert.ok(/Sila pilih "Sebab"/.test(await g.page.textContent('#mesej')));
    await g.page.selectOption('#fSebab', 'Kursus (KURSUS)');
    await g.page.click('#btnHantar');
    await g.page.waitForFunction(() => /Adakah perlu direlief/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(sh.d.length, sebelum);
  });
  await uji('isi & hantar dengan PDF + gambar → baris baharu dalam Sheet, fail dalam folder yang betul, kembali ke Senarai', async () => {
    await g.page.selectOption('#fPenganjur', 'JPN');
    await g.page.fill('#fTempat', 'IPG Kampus Ipoh');
    await g.page.click('[data-kumpulan="relief"] button >> nth=0');
    await g.page.selectOption('#fJenis', 'Surat Panggilan');
    await g.page.setInputFiles('#fDokumen', failPdf);
    await g.page.waitForSelector('#kotakDokumen .fail-dipilih');
    await g.page.setInputFiles('#fImej', failPng);
    await g.page.waitForSelector('#kotakImej .fail-dipilih img');
    await g.page.fill('#fNota', 'Kursus pentaksiran');
    await tangkap(g.page, 'erelief-03-borang', true);
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#sahTajuk'), 'Hantar borang ini?');
    assert.ok(/3 hari/.test(await g.page.textContent('#sahIsi')));
    await g.page.click('#sahOk');
    await g.page.waitForFunction(() => /Borang dihantar: NOR HAMIDAH BINTI AHMAD, 17 Jun 2026 \(3 hari\)/.test(document.getElementById('mesej').textContent));
    const b = barisAkhir();
    assert.deepStrictEqual(JSON.parse(JSON.stringify([b[1], b[2], b[5], b[6], b[7], b[8], b[9], b[10]])),
      ['NOR HAMIDAH BINTI AHMAD', 'Kursus (KURSUS)', 'JPN', 'IPG Kampus Ipoh', 'Kursus pentaksiran', 'Ya', HAMIDAH, 'Surat Panggilan']);
    assert.strictEqual(p.nilai('teksMasa_')(b[0]), '2026-06-15 10:00:00'); assert.strictEqual(p.nilai('teksTarikh_')(b[3]), '2026-06-17'); assert.strictEqual(p.nilai('teksTarikh_')(b[4]), '2026-06-19');
    const pdf = [...p.drive.fail.values()].find((f) => f.nama === b[11].split('/')[1]), imej = [...p.drive.fail.values()].find((f) => f.nama === b[12].split('/')[1]);
    assert.strictEqual(pdf.folder, ID_PDF); assert.strictEqual(imej.folder, ID_IMEJ);
    assert.ok(/\.jpg$/.test(imej.nama)); assert.strictEqual(imej.bait[0] & 255, 0xFF); assert.strictEqual(imej.bait[1] & 255, 0xD8);   // PNG ditukar kepada JPEG dalam pelayar
    assert.ok(await nampak(g.page, '#tabSenarai'));
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 3);      // minggu 15–21 Jun
    assert.strictEqual(await g.page.textContent('#labelTempoh'), '15 Jun – 21 Jun 2026');
    assert.ok(/Rabu, 17 Jun 2026/.test(await g.page.locator('#senarai .kump-tajuk').first().textContent()));
    assert.strictEqual(await g.page.locator('#senarai .rekod.lewat').count(), 1);
  });
  await uji('gambar yang dimuat naik boleh dilihat semula oleh pengisi', async () => {
    await g.page.locator('#senarai .rekod').nth(0).click();
    await g.page.click('#mrLampiran [data-lamp="imej"]');
    await g.page.waitForSelector('#mrPratonton img');
    assert.ok(await g.page.locator('#mrPratonton img').evaluate((i) => new Promise((ok) => { if (i.complete) ok(i.naturalWidth > 0); else i.onload = () => ok(i.naturalWidth > 0); })));
    await g.page.click('#modalRekod .btn.sekunder');
  });
  await uji('selepas 2:00 petang: borang untuk esok memaparkan amaran, pengesahan LEWAT, dan nama merah dalam senarai', async () => {
    p.jam = '2026-06-15 14:30:00';
    await g.page.click('#btnSegar');
    await g.page.waitForSelector('#senarai .rekod');
    assert.deepStrictEqual(argAwal[argAwal.length - 1], [true]);                       // butang Muat semula: muatAwal(true) (admin → UsersGuru dibaca semula)
    await g.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await g.page.inputValue('#fMula'), '2026-06-16');
    await g.page.waitForSelector('#bannerLewat:not(.tersembunyi)');
    await g.page.selectOption('#fSebab', 'Cuti Kecemasan  (EL)');
    await g.page.click('[data-kumpulan="relief"] button >> nth=1');
    await g.page.click('#btnSepara'); await g.page.click('#wGrid [data-waktu="1"]'); await g.page.click('#wGrid [data-waktu="4"]'); await g.page.click('#wOk');
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#sahTajuk'), 'Borang ini LEWAT. Hantar juga?');
    await tangkap(g.page, 'erelief-04-amaran-lewat');
    await g.page.click('#sahOk');
    await g.page.waitForFunction(() => /direkod sebagai LEWAT/.test(document.getElementById('mesej').textContent));
    const b = barisAkhir();
    assert.strictEqual(b[2], 'Cuti Kecemasan  (EL)'); assert.strictEqual(b[8], 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)');
    assert.strictEqual(b[7], 'Guru tiada pada waktu ke 1 hingga 4 (07:30–09:30).');                  // waktu tersimpan dalam lajur Nota
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 4);
    const baris = g.page.locator('#senarai .rekod', { hasText: 'Cuti Kecemasan' });
    assert.strictEqual(await baris.locator('.nama').evaluate((el) => getComputedStyle(el).color), MERAH);
    assert.strictEqual(await g.page.locator('#senarai .rekod.lewat').count(), 2);
  });
  await uji('“Tukar” → pilih guru lain → dihantar atas nama guru itu, emel pengisi direkod; “Guna nama saya” memulihkan nama sendiri', async () => {
    await g.page.click('.tab-modul [data-tab="Borang"]');
    await g.page.click('#btnTukarNama');
    assert.strictEqual(await g.page.inputValue('#fNama'), 'NOR HAMIDAH BINTI AHMAD');
    await g.page.selectOption('#fNama', 'NOR FAWAZZAHIN BIN SHAARI');
    assert.strictEqual(await g.page.textContent('#fNamaTeks'), 'NOR FAWAZZAHIN BIN SHAARI');
    assert.strictEqual(await g.page.textContent('#fEmelTeks'), 'Diisi oleh ' + HAMIDAH);
    await g.page.click('#btnTukarNama');
    assert.strictEqual(await g.page.textContent('#fNamaTeks'), 'NOR HAMIDAH BINTI AHMAD'); assert.strictEqual(await g.page.locator('#fNama').count(), 0);
    await g.page.click('#btnTukarNama');
    await g.page.selectOption('#fNama', 'NOR FAWAZZAHIN BIN SHAARI');
    await g.page.selectOption('#fSebab', 'Cuti Sakit (MC)');
    await g.page.fill('#fMula', '2027-01-04'); await g.page.dispatchEvent('#fMula', 'change');      // tahun lain: tidak mengganggu angka ujian Analisis 2026
    await g.page.click('[data-kumpulan="relief"] button >> nth=0');
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/NOR FAWAZZAHIN BIN SHAARI/.test(await g.page.textContent('#sahIsi')));
    await g.page.click('#sahOk');
    await g.page.waitForFunction(() => /NOR FAWAZZAHIN BIN SHAARI, 4 Jan 2027/.test(document.getElementById('mesej').textContent));
    const b = barisAkhir();
    assert.strictEqual(b[1], 'NOR FAWAZZAHIN BIN SHAARI'); assert.strictEqual(b[9], HAMIDAH);
    await g.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await g.page.textContent('#fNamaTeks'), 'NOR HAMIDAH BINTI AHMAD'); assert.strictEqual(await g.page.locator('#fNama').count(), 0);   // borang baharu kembali kepada nama sendiri
  });

  console.log('\n== Rekod Saya ==');
  await uji('tab Rekod Saya: rekod guru yang log masuk untuk tahun semasa, jumlah hari & bilangan lewat', async () => {
    await g.page.click('.tab-modul [data-tab="RekodSaya"]');
    await g.page.waitForSelector('#rsSenarai .rs-baris');
    assert.strictEqual(await g.page.textContent('#rsTahun'), 'Tahun 2026'); assert.strictEqual(await g.page.textContent('#rsTahunKecil'), 'Tahun semasa');
    assert.strictEqual(await g.page.textContent('#rsNama'), 'NOR HAMIDAH BINTI AHMAD');
    assert.deepStrictEqual((await g.page.locator('#rsStat b').allTextContents()).map(Number), [3, 5, 1]);
    assert.deepStrictEqual((await g.page.locator('#rsSenarai .rs-baris .tk').allTextContents()).map((x) => x.trim()), ['17 Jun 2026 – 19 Jun 2026', '16 Jun 2026', '15 Jun 2026']);
    assert.ok(/Jun 2026\s*3/.test((await g.page.textContent('#rsSenarai .kump-tajuk')).replace(/\s+/g, ' ')));
    assert.strictEqual(await g.page.locator('#rsSenarai .rs-baris.lewat').count(), 1);
    assert.strictEqual(await g.page.locator('#rsSenarai .rs-baris.lewat .tk').evaluate((el) => getComputedStyle(el).color), MERAH);
    assert.deepStrictEqual(await g.page.locator('#rsCarta .lajur .l b').allTextContents(), ['5']);              // semua 5 hari dalam bulan Jun
    assert.deepStrictEqual((await g.page.locator('#rsSebab .atas').allTextContents()).map((x) => x.replace(/\s+/g, ' ').trim()),
      ['Kursus (KURSUS)3 hari · 1 rekod', 'Cuti Kecemasan (EL)1 hari · 1 rekod', 'Urusan Rasmi di Luar (EXT PROG)1 hari · 1 rekod']);
    await tangkap(g.page, 'erelief-10-rekod-saya', true);
  });
  await uji('Rekod Saya: tekan rekod → maklumat penuh dengan lampiran sendiri; tahun lain kosong', async () => {
    await g.page.locator('#rsSenarai .rs-baris').nth(0).click();
    await g.page.waitForSelector('#modalRekod:not(.tersembunyi)');
    assert.ok(/IPG Kampus Ipoh/.test(await g.page.textContent('#mrButiran')));
    assert.strictEqual(await g.page.locator('#mrLampiran [data-lamp]').count(), 2);
    await g.page.click('#modalRekod .btn.sekunder');
    await g.page.click('#tabRekodSaya .nav-tempoh .ikon-btn >> nth=0');
    await g.page.waitForFunction(() => /Tiada rekod ketidakhadiran anda untuk tahun 2025/.test(document.getElementById('rsSenarai').textContent));
    assert.strictEqual(await g.page.textContent('#rsTahunKecil'), '');
    assert.deepStrictEqual((await g.page.locator('#rsStat b').allTextContents()).map(Number), [0, 0, 0]);
    await g.page.click('#tabRekodSaya .nav-tempoh .ikon-btn >> nth=1');
    await g.page.waitForSelector('#rsSenarai .rs-baris');
  });

  console.log('\n== Tambah lampiran (guru) & PDF Rekod Saya ==');
  await uji('Rekod Saya → Tambah lampiran: guru hanya boleh menambah lampiran; butiran lain dipaparkan sahaja dan kekal dalam Sheet', async () => {
    await g.page.locator('#rsSenarai .rs-baris', { hasText: '16 Jun 2026' }).click();            // cuti kecemasan: belum ada lampiran
    await g.page.waitForSelector('#mrEdit');
    assert.strictEqual((await g.page.textContent('#mrEdit')).trim(), 'Tambah lampiran');
    assert.strictEqual(await g.page.locator('#mrLampiran [data-lamp]').count(), 0); assert.strictEqual(await g.page.locator('#mrPadam').count(), 0);
    await g.page.click('#mrEdit');
    await g.page.waitForSelector('#tabBorang:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#tajukBorang'), 'Tambah lampiran');
    assert.strictEqual(await g.page.textContent('#btnHantarTeks'), 'Simpan lampiran');
    assert.strictEqual(await g.page.textContent('#fNamaTeks'), 'NOR HAMIDAH BINTI AHMAD');
    // tiada medan yang boleh diubah selain lampiran (dan Jenis Dokumen yang masih kosong)
    for (const sel of ['#fSebab', '#fMula', '#fHingga', '#fPenganjur', '#fTempat', '#fNota', '#btnSepara', '#btnTukarNama', '#fNama', '[data-kumpulan="relief"]']) assert.strictEqual(await g.page.locator(sel).count(), 0, sel);
    const ringkas = (await g.page.textContent('#ringkasEdit')).replace(/\s+/g, ' ');
    assert.ok(/Cuti Kecemasan \(EL\)/.test(ringkas) && /Selasa, 16 Jun 2026 \(1 hari\)/.test(ringkas) && /Guru tiada pada waktu ke 1 hingga 4/.test(ringkas) && /Jual beli kelas/.test(ringkas), ringkas);
    assert.strictEqual(await g.page.locator('#fJenis').count(), 1);
    assert.ok(/Tambah PDF/.test(await g.page.textContent('#kotakDokumen')) && /Tambah gambar/.test(await g.page.textContent('#kotakImej')));
    assert.ok(/hanya boleh menambah lampiran/.test(await g.page.textContent('#medanBorang')));
    assert.ok(!(await nampak(g.page, '#bannerLewat')));
    await tangkap(g.page, 'erelief-22-tambah-lampiran', true);
    const bilBaris = sh.d.length, asal = sh.d.find((x) => x[2] === 'Cuti Kecemasan  (EL)' && x[1] === 'NOR HAMIDAH BINTI AHMAD').slice();
    await g.page.click('#btnHantar');                                                           // tanpa fail: ditolak di pelayar
    await g.page.waitForFunction(() => /Pilih fail PDF atau gambar untuk ditambah/.test(document.getElementById('mesej').textContent));
    await g.page.setInputFiles('#fDokumen', failPdf);
    await g.page.waitForSelector('#kotakDokumen .fail-dipilih');
    await g.page.selectOption('#fJenis', 'Sijil Cuti Sakit');
    await g.page.click('#btnHantar');
    await g.page.waitForFunction(() => /1 lampiran ditambah pada rekod/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(sh.d.length, bilBaris);                                                  // tiada baris baharu
    const b = sh.d.find((x) => x[2] === 'Cuti Kecemasan  (EL)' && x[1] === 'NOR HAMIDAH BINTI AHMAD');
    assert.ok(/^e-Relief_Files_\/eRelief_.*_k\d{8}_\d{6}\.pdf$/.test(b[11]), b[11]); assert.strictEqual(b[10], 'Sijil Cuti Sakit');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(b.slice(0, 10).concat(b[12]))), JSON.parse(JSON.stringify(asal.slice(0, 10).concat(asal[12]))));   // semua medan lain kekal
    await g.page.waitForSelector('#tabRekodSaya:not(.tersembunyi)');
    await g.page.waitForSelector('#rsSenarai .rs-baris');
    await g.page.locator('#rsSenarai .rs-baris', { hasText: '16 Jun 2026' }).click();
    await g.page.waitForSelector('#mrLampiran [data-lamp="dokumen"]');
    assert.strictEqual((await g.page.textContent('#mrEdit')).trim(), 'Tambah lampiran');         // ruang gambar masih kosong
    assert.ok(/Lewat diisi/.test(await g.page.textContent('#mrStatus')));                         // status lewat tidak berubah
    await g.page.click('#mrEdit');
    assert.ok(/Sudah ada PDF/.test(await g.page.textContent('#medanBorang')));                    // PDF sedia ada tidak boleh diganti oleh guru
    assert.strictEqual(await g.page.locator('#fDokumen').count(), 0); assert.strictEqual(await g.page.locator('#fImej').count(), 1);
    assert.strictEqual(await g.page.locator('#fJenis').count(), 0);                               // Jenis Dokumen sudah diisi: dikunci
    await g.page.click('#btnBatalEdit');
    await g.page.waitForSelector('#tabRekodSaya:not(.tersembunyi)');
  });
  await uji('rekod yang sudah ada PDF & gambar: tiada butang untuk guru; Batal memulihkan borang baharu yang sedang diisi; rekod guru lain tiada butang', async () => {
    await g.page.click('.tab-modul [data-tab="Borang"]');
    await g.page.fill('#fTempat', 'Draf belum dihantar');
    await g.page.click('.tab-modul [data-tab="RekodSaya"]');
    await g.page.waitForSelector('#rsSenarai .rs-baris');
    await g.page.locator('#rsSenarai .rs-baris').nth(0).click();                                 // kursus 17–19 Jun: sudah ada PDF dan gambar
    await g.page.waitForSelector('#mrLampiran [data-lamp="imej"]');
    assert.strictEqual(await g.page.locator('#mrEdit').count(), 0);
    await g.page.click('#modalRekod .btn.sekunder');
    await g.page.locator('#rsSenarai .rs-baris', { hasText: '16 Jun 2026' }).click();
    await g.page.click('#mrEdit');
    assert.strictEqual(await g.page.textContent('#tajukBorang'), 'Tambah lampiran');
    await g.page.click('#btnBatalEdit');
    await g.page.waitForSelector('#tabRekodSaya:not(.tersembunyi)');
    await g.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await g.page.textContent('#tajukBorang'), 'Borang ketidakhadiran');
    assert.strictEqual(await g.page.inputValue('#fTempat'), 'Draf belum dihantar');
    assert.ok(!(await nampak(g.page, '#btnBatalEdit')) && !(await g.page.locator('#fMula').isDisabled()));
    await g.page.fill('#fTempat', '');
    await g.page.click('.tab-modul [data-tab="Senarai"]');
    await g.page.click('#segTempoh [data-mod="minggu"]');
    await g.page.waitForSelector('#senarai .rekod >> text=SALIZA');
    await g.page.locator('#senarai .rekod', { hasText: 'SALIZA' }).click();
    await g.page.waitForSelector('#modalRekod:not(.tersembunyi)');
    assert.strictEqual(await g.page.locator('#mrEdit').count(), 0);
    await g.page.click('#modalRekod .btn.sekunder');
    await g.page.click('.tab-modul [data-tab="RekodSaya"]');
    await g.page.waitForSelector('#rsSenarai .rs-baris');
  });
  await uji('Rekod Saya → Simpan PDF: fail PDF dimuat turun dengan ringkasan, carta dan jadual rekod', async () => {
    const f = await muatTurun(g.page, '#btnPdfRekod');
    assert.strictEqual(f.nama, 'Rekod-Saya-2026-NOR-HAMIDAH-BINTI-AHMAD.pdf');
    const pdf = await lakarPdf(f.laluan, 'erelief-21-pdf-rekod-saya');
    assert.strictEqual(pdf.halaman, 1);
    ['REKOD KETIDAKHADIRAN GURU', 'NOR HAMIDAH BINTI AHMAD', 'Tahun 2026 - SM Sains Kuala Selangor', 'Rekod tahun 2026', 'Jumlah hari tiada', 'Borang diisi lewat', 'Hari tiada mengikut bulan',
      'Mengikut sebab', 'Senarai rekod', '17 Jun 2026 - 19 Jun 2026', 'Kursus (KURSUS)', 'IPG Kampus Ipoh', 'PDF, Gambar', '(LEWAT)', 'Guru tiada pada waktu ke 1 hingga 4 (07:30–09:30)',
      'Dijana daripada e-Relief MyKUSESS pada 15 Jun 2026', 'Halaman 1 / 1'].forEach((t) => assert.ok(pdf.teks[0].includes(t), 'PDF tiada teks: ' + t));
    assert.ok(/PDF disimpan: Rekod-Saya-2026/.test(await g.page.textContent('#mesej')));
  });

  console.log('\n== Analisis ==');
  const teksA = async (sel) => (await g.page.textContent(sel)).replace(/\s+/g, ' ').trim();
  const tajukA = (teks) => g.page.waitForFunction((t) => { const el = document.getElementById('aTajuk'); return !!el && el.textContent === t; }, teks);
  await uji('tab Analisis: lalai bulan semasa; KPI dikira daripada rekod Sheet; perbandingan dengan bulan lepas', async () => {
    await g.page.click('.tab-modul [data-tab="Analisis"]');
    await g.page.waitForSelector('#analisisIsi .an-hero');
    assert.strictEqual(await g.page.textContent('#aTajuk'), 'Jun 2026');
    assert.strictEqual(await g.page.inputValue('#aBulan'), '6'); assert.strictEqual(await g.page.inputValue('#aTahun'), '2026');
    assert.strictEqual(await teksA('#aRekod'), '5'); assert.strictEqual(await teksA('#aGuruHari'), '9');
    assert.strictEqual(await teksA('#aGuru'), '3 / 4'); assert.strictEqual(await teksA('#aPuncak'), '2');
    assert.strictEqual(await teksA('#aLewat'), '2 (40%)'); assert.strictEqual(await teksA('#aRelief'), '4 (80%)');
    assert.strictEqual(await teksA('#aLampiran'), '4 (80%)'); assert.strictEqual(await teksA('#aPurata'), '0.5');   // 5 hari guru ÷ 11 hari Isnin–Jumaat (1–15 Jun)
    const kpi = await teksA('.an-kpi');
    assert.ok(/▲ 400% berbanding Mei 2026/.test(kpi) && /▲ 800% berbanding Mei 2026/.test(kpi) && /15 Jun/.test(kpi), kpi);
    const sorotan = await teksA('#aSorotan');
    assert.ok(/Isnin, 15 Jun 2026: 2 guru \(50% daripada semua guru\)/.test(sorotan), sorotan);
    assert.ok(/Sebab utama ialah (Kursus \(KURSUS\)|Pengawas Peperiksaan Awam \(INVIGILATE\)): 3 hari \(33%/.test(sorotan), sorotan);
    assert.ok(/2 daripada 5 borang \(40%\) diisi lewat, naik berbanding 0% pada Mei 2026/.test(sorotan), sorotan);
    assert.ok(/4 rekod \(80%\) memerlukan guru ganti/.test(sorotan), sorotan);
  });
  await uji('Analisis bulan: carta harian 30 lajur, sebab, bila borang diisi, relief, hari minggu, tempoh, penganjur & guru', async () => {
    assert.strictEqual(await g.page.locator('#aTrend .lajur .l').count(), 30);
    assert.deepStrictEqual(await g.page.locator('#aTrend .lajur .l b').allTextContents(), ['1', '1', '1', '2', '1', '1', '1', '1']);
    assert.strictEqual(await g.page.locator('#aTrend .lajur .l.kini').count(), 1);
    assert.strictEqual(await g.page.locator('#aTrend .lajur .l.hm').count(), 8);                                  // 4 Sabtu + 4 Ahad dalam Jun 2026
    assert.strictEqual(await g.page.locator('#aSebab .b').count(), 5);
    const bila = await teksA('#aBila');
    assert.ok(/60%\s*dalam tempoh/.test(bila) && /2 hari atau lebih awal3/.test(bila) && /Lewat: sehari sebelum, selepas 2:00 petang1/.test(bila) && /Lewat: pada hari cuti bermula1/.test(bila), bila);
    assert.ok(/80%\s*perlu relief/.test(await teksA('#aDonatRelief')));
    assert.deepStrictEqual(await g.page.locator('#aHari .lajur-label span').allTextContents(), ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Ahd']);
    assert.ok(/1 hari3 \(60%\)/.test(await teksA('#aTempoh')) && /2–3 hari2 \(40%\)/.test(await teksA('#aTempoh')));
    assert.deepStrictEqual((await g.page.locator('#aPenganjur .atas').allTextContents()).map((x) => x.replace(/\s+/g, ' ').trim()).sort(), ['JPN1 rekod', 'KPM1 rekod', 'PPD1 rekod']);
    assert.deepStrictEqual((await g.page.locator('#aGuruSenarai .atas').allTextContents()).map((x) => x.replace(/\s+/g, ' ').trim()),
      ['1NOR HAMIDAH BINTI AHMAD5 hari · 3 rekod · 1 lewat', '2HAZLIZA BINTI ABD HALIM3 hari · 1 rekod', '3SALIZA BINTI ABDUL GHANI1 hari · 1 rekod · 1 lewat']);
    assert.strictEqual(await g.page.locator('#aHaba').count(), 0);
  });
  await uji('Analisis: pilih Setahun → lajur bulan & kalendar haba; tekan lajur Mei → analisis Mei; anak panah & pilihan tahun', async () => {
    const sebelum = panggilan.filter((x) => x === 'analisis').length;
    await g.page.selectOption('#aBulan', '0');
    await tajukA('Tahun 2026');
    assert.strictEqual(await teksA('#aRekod'), '6'); assert.strictEqual(await teksA('#aGuruHari'), '10'); assert.strictEqual(await teksA('#aGuru'), '4 / 4');
    assert.strictEqual(await g.page.locator('#aTrend .lajur .l').count(), 12);
    assert.deepStrictEqual(await g.page.locator('#aTrend .lajur .l b').allTextContents(), ['1', '9']);
    assert.strictEqual(await g.page.locator('#aHaba i:not(.t)').count(), 365);
    assert.strictEqual(await g.page.locator('#aHaba i.h4').count(), 1);                                           // 15 Jun: 2 guru
    assert.ok(/Bulan paling banyak ketidakhadiran ialah Jun: 9 hari guru tiada/.test(await teksA('#aSorotan')));
    await g.page.locator('#aTrend .lajur .l').nth(4).click();
    await tajukA('Mei 2026');
    assert.strictEqual(await teksA('#aRekod'), '1'); assert.strictEqual(await g.page.inputValue('#aBulan'), '5');
    assert.strictEqual(panggilan.filter((x) => x === 'analisis').length, sebelum);                                // tukar bulan/tahun yang sama: tiada panggilan pelayan baharu
    await g.page.click('#tabAnalisis .nav-tempoh .ikon-btn >> nth=0');
    await tajukA('April 2026');
    assert.ok(/Tiada rekod ketidakhadiran dalam April 2026/.test(await teksA('#analisisIsi')));
    assert.ok((await g.page.locator('#aTahun option').allTextContents()).includes('2025'));
    await g.page.selectOption('#aTahun', '2025');
    await tajukA('April 2025');
    assert.strictEqual(panggilan.filter((x) => x === 'analisis').length, sebelum + 1);
    await g.page.selectOption('#aTahun', '2026'); await g.page.selectOption('#aBulan', '6');
    await tajukA('Jun 2026');
  });

  /* data contoh yang lebih banyak (20 guru, setahun) supaya infografik boleh diperiksa secara visual */
  await uji('Analisis dengan data setahun (20 guru): bulan & setahun dilukis tanpa ralat; Simpan PDF menjana infografik', async () => {
    const guruTab = p.ssGuru.sheets.UsersGuru;
    const namaTambah = ['AHMAD FAUZI BIN ISMAIL', 'SITI NURHALIZA BINTI RAZAK', 'TAN MEI LING', 'RAJESWARI A/P MUTHU', 'MOHD HAFIZ BIN ZAINAL', 'NURUL AIN BINTI KAMAL', 'LIM CHEE KEONG',
      'ZURAIDAH BINTI OSMAN', 'KHAIRUL ANUAR BIN SALLEH', 'FARAH NADIA BINTI YUSOF', 'ROSLAN BIN HASHIM', 'AMINAH BINTI DAUD', 'SYED AZMAN BIN SYED ALI', 'NORLIZA BINTI MAT ISA', 'WONG SIEW FUN', 'HASNAH BINTI IBRAHIM'];
    namaTambah.forEach((n, i) => guruTab.d.push(['G1' + ('0' + i).slice(-2), n, 'g-2000' + ('000' + i).slice(-4) + '@moe-dl.edu.my', 'Guru']));
    p.cache.delete('er_guru_v4');
    const semuaNama = ['NOR HAMIDAH BINTI AHMAD', 'HAZLIZA BINTI ABD HALIM', 'SALIZA BINTI ABDUL GHANI', 'NOR FAWAZZAHIN BIN SHAARI'].concat(namaTambah);
    const sebabList = ['Kursus (KURSUS)', 'Kursus (KURSUS)', 'Cuti Sakit (MC)', 'Cuti Sakit (MC)', 'Cuti Sakit (MC)', 'Mesyuarat Di Luar (MEETING EXT)', 'Guru Pengiring Pelajar (IRING)', 'Guru Pengiring Pelajar (IRING)',
      'Cuti Rehat Khas (CRK)', 'Bengkel (BENGKEL)', 'Taklimat (TAKLIMAT)', 'Urusan Rasmi di Luar (EXT PROG)', 'Appointment/time slip (APPO)', 'Cuti Kecemasan  (EL)', 'Pengawas Peperiksaan Awam (INVIGILATE)', 'Lawatan Penandaarasan (VISIT)'];
    const penganjurList = ['KPM', 'JPN', 'JPN', 'PPD', 'PPD', 'SEKOLAH', 'LAIN-LAIN AGENSI KERAJAAN', ''];
    let benih = 20260615;
    const rawak = (n) => { benih = (benih * 1103515245 + 12345) % 2147483648; return Math.floor(benih / 2147483648 * n); };
    const dua = (n) => ('0' + n).slice(-2);
    for (let i = 0; i < 230; i++) {
      const hariKe = rawak(165) + (rawak(4) === 0 ? rawak(30) : 0);                                           // 1 Jan – pertengahan Jun 2026
      const mula = new Date(Date.UTC(2026, 0, 1 + hariKe)), tempoh = [1, 1, 1, 1, 2, 2, 3, 5][rawak(8)];
      const hingga = new Date(mula.getTime() + (tempoh - 1) * 86400000);
      const awal = [0, 0, 1, 1, 1, 2, 3, 5, 7][rawak(9)], jamIsi = awal === 1 ? [9, 11, 13, 15, 16][rawak(5)] : 7 + rawak(9);
      const isi = new Date(mula.getTime() - awal * 86400000);
      const sebab = sebabList[rawak(sebabList.length)], rasmi = /KURSUS|MEETING|IRING|BENGKEL|TAKLIMAT|PROG|INVIGILATE|VISIT/.test(sebab);
      const tk = (d) => (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '/' + d.getUTCFullYear();
      sh.d.push([tk(isi) + ' ' + jamIsi + ':' + dua(rawak(60)) + ':' + dua(i % 60), semuaNama[rawak(rawak(3) ? 20 : 8)], sebab, tk(mula), tk(hingga), rasmi ? penganjurList[rawak(penganjurList.length)] : '', '', '',
        rawak(5) ? 'Ya' : 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)', HAMIDAH, '', rawak(3) ? 'e-Relief_Files_/x.pdf' : '', '']);
    }
    await g.page.click('#btnSegar');
    await g.page.waitForSelector('#analisisIsi .an-stat');
    assert.strictEqual(await g.page.textContent('#aTajuk'), 'Jun 2026');                                         // butang muat semula mengekalkan tempoh yang dipilih
    assert.ok(Number(await teksA('#aRekod')) > 20);
    assert.ok(/ \/ 20$/.test(await teksA('#aGuru')));
    assert.strictEqual(await g.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await tangkap(g.page, 'erelief-11-analisis-bulan', true);
    await g.page.selectOption('#aBulan', '0');
    await g.page.waitForSelector('#aHaba');
    assert.ok(Number(await teksA('#aRekod')) > 200);
    assert.strictEqual(await g.page.locator('#aSebab .b').count(), 9);                                           // 8 teratas + Lain-lain
    assert.ok(/Lain-lain \(\d+ sebab\)/.test(await teksA('#aSebab')));
    assert.strictEqual(await g.page.locator('#aGuruSenarai .b').count(), 10);
    await g.page.click('#aSemuaGuru');
    assert.strictEqual(await g.page.locator('#aGuruSenarai .b').count(), 20);
    await g.page.click('#aSemuaGuru');
    await tangkap(g.page, 'erelief-12-analisis-tahun', true);
    assert.strictEqual(await g.page.locator('#btnCetak').count(), 0);                                             // butang cetak dibuang
    const f = await muatTurun(g.page, '#btnPdfAnalisis');
    assert.strictEqual(f.nama, 'Analisis-e-Relief-2026.pdf');
    const pdf = await lakarPdf(f.laluan, 'erelief-19-pdf-analisis-tahun');
    assert.ok(pdf.halaman >= 2 && pdf.halaman <= 4, pdf.halaman + ' halaman');
    const semua = pdf.teks.join(' ');
    ['ANALISIS KETIDAKHADIRAN GURU', 'Tahun 2026', 'SM Sains Kuala Selangor', 'Rekod ketidakhadiran', 'Hari guru tiada', 'Sorotan', 'Hari guru tiada setiap bulan', 'Mengapa guru tiada',
      'Bila borang diisi', 'Keperluan relief', 'Purata guru tiada mengikut hari', 'Tempoh setiap ketidakhadiran', 'Penganjur', 'Kalendar 2026', 'Guru mengikut hari tiada', 'RAJESWARI A/P MUTHU',
      'Cara kiraan', 'Halaman 1 / ' + pdf.halaman].forEach((t) => assert.ok(semua.includes(t), 'PDF tiada teks: ' + t));
    assert.ok(semua.includes(await teksA('#aRekod')) && /Dijana daripada e-Relief MyKUSESS pada 15 Jun 2026/.test(semua));
    assert.ok(/PDF disimpan: Analisis-e-Relief-2026\.pdf/.test(await g.page.textContent('#mesej')));
    await g.page.selectOption('#aBulan', '6');
    await tajukA('Jun 2026');
    const fb = await muatTurun(g.page, '#btnPdfAnalisis');
    assert.strictEqual(fb.nama, 'Analisis-e-Relief-2026-06.pdf');
    const pdfB = await lakarPdf(fb.laluan, 'erelief-20-pdf-analisis-bulan');
    assert.ok(/Jun 2026/.test(pdfB.teks[0]) && /Guru tiada setiap hari/.test(pdfB.teks.join(' ')) && !/Kalendar 2026/.test(pdfB.teks.join(' ')));
    assert.ok(/berbanding Mei 2026/.test(pdfB.teks[0]), pdfB.teks[0].slice(0, 300));
    await g.page.selectOption('#aBulan', '0');
    await tajukA('Tahun 2026');
  });

  await uji('Analisis: suis Ketidakhadiran | Penggantian; Penggantian dikira daripada tab Penggantian dan dibandingkan dengan bulan lepas', async () => {
    await g.page.selectOption('#aTahun', '2026'); await g.page.selectOption('#aBulan', '6');
    await g.page.waitForFunction(() => document.getElementById('aTajuk') && document.getElementById('aTajuk').textContent === 'Jun 2026');
    assert.deepStrictEqual(await g.page.locator('#segAnalisis button').evaluateAll((els) => els.map((b) => [b.textContent, b.classList.contains('on')])), [['Ketidakhadiran', true], ['Penggantian', false]]);
    assert.strictEqual(await g.page.textContent('#aKepala'), 'Analisis ketidakhadiran guru'); assert.ok(await g.page.locator('#aRekod').count());
    const sebelum = panggilan.filter((x) => x === 'analisisGanti').length;
    await g.page.click('#segAnalisis [data-jenis="ganti"]');
    await g.page.waitForSelector('#gKelas');
    assert.strictEqual(await g.page.textContent('#aKepala'), 'Analisis penggantian guru'); assert.strictEqual(await g.page.textContent('.an-hero .kicker'), 'Analisis penggantian guru');
    assert.strictEqual(await g.page.textContent('#aTajuk'), 'Jun 2026'); assert.strictEqual(await g.page.locator('#aRekod').count(), 0);
    // Jun: 15 Jun (5 kelas, 8 waktu) + 16 Jun (1, 1) + 18 Jun (13, 21) = 19 kelas, 30 waktu; Mei: 2 kelas, 3 waktu
    const kpi = await g.page.locator('.an-kpi > div').evaluateAll((els) => els.map((d) => d.textContent.replace(/\s+/g, ' ').trim()));
    assert.deepStrictEqual(kpi, ['19Kelas diganti▲ 850% berbanding Mei 2026', '30Waktu diganti▲ 900% berbanding Mei 2026', '6 / 20Guru mengganti (30%)', '13Kemuncak kelas diganti sehari (18 Jun)']);
    const stat = async (id) => (await g.page.textContent(id)).replace(/\s+/g, ' ').trim();
    assert.deepStrictEqual([await stat('#gBelum'), await stat('#gTiada'), await stat('#gPurata'), await stat('#gPurataGuru')], ['2 (11%)', '5', '0.5', '4.3']);        // purata: 5 kelas / 11 hari bekerja (1–15 Jun); 26 waktu / 6 guru
    assert.strictEqual(panggilan.filter((x) => x === 'analisisGanti').length, sebelum + 1);
    const sorotan = await g.page.locator('#gSorotan li').allTextContents();
    assert.ok(/Paling banyak penggantian pada Khamis, 18 Jun 2026: 13 kelas\./.test(sorotan[0]), sorotan[0]);
    assert.ok(/Guru yang paling banyak mengganti ialah HAZLIZA BINTI ABD HALIM: 7 waktu \(4 kelas\)\./.test(sorotan[1]), sorotan[1]);
    assert.ok(/Anda mengganti 4 waktu \(3 kelas\): kedudukan ke-3 daripada 6 guru yang mengganti\./.test(sorotan[2]), sorotan[2]);
    assert.ok(sorotan.some((x) => /Sebab utama kelas perlu diganti ialah INVIGILATE: 7 kelas \(37%\)\./.test(x)), sorotan.join(' | '));
    assert.ok(sorotan.some((x) => /2 kelas \(11%\) belum ada guru ganti\./.test(x)), sorotan.join(' | '));
    assert.ok(sorotan.some((x) => /Waktu yang paling kerap diganti ialah waktu ke-\d+ \(\d\d:\d\d–\d\d:\d\d\): \d+ kali\./.test(x)), sorotan.join(' | '));
  });
  await uji('Analisis penggantian: carta harian, guru ganti bertanda Saya, guru tidak hadir, sebab, waktu, hari, kelas & subjek', async () => {
    assert.strictEqual(await g.page.locator('#gTrend .lajur .l').count(), 30);
    assert.deepStrictEqual(await g.page.locator('#gTrend .lajur .l b').allTextContents(), ['5', '1', '13']);
    assert.strictEqual(await g.page.locator('#gTrend .lajur .l.kini').count(), 1);
    const ganti = await g.page.locator('#gGantiSenarai .b').evaluateAll((els) => els.map((b) => b.querySelector('.atas').textContent.replace(/\s+/g, ' ').trim()));
    assert.deepStrictEqual(ganti, ['1HAZLIZA BINTI ABD HALIM7 waktu · 4 kelas', '2NOR FAWAZZAHIN BIN SHAARI5 waktu · 5 kelas', '3NOR HAMIDAH BINTI AHMADSaya4 waktu · 3 kelas',
      '4AHMAD ABQORY BIN ABDUL MUHAEMIN4 waktu · 2 kelas', '5AINA ARRYSHAH BINTI MOHD FAIRUZ4 waktu · 2 kelas', '6NURUL SYAKILLA BINTI RAMAI NOR2 waktu · 1 kelas']);
    assert.strictEqual(await g.page.locator('#gGantiSenarai .cip.saya').count(), 1);
    const tiada = await g.page.locator('#gTiadaSenarai .b .atas').evaluateAll((els) => els.map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
    assert.deepStrictEqual(tiada.slice(0, 2), ['1AZIZAH BINTI ALI7 kelas · 9 waktu · 3 hari', '2SALIZA BINTI ABDUL GHANI4 kelas · 7 waktu · 2 hari']);
    assert.strictEqual(tiada.length, 5);
    assert.deepStrictEqual((await g.page.locator('#gSebab .b .atas').allTextContents()).map((x) => x.replace(/\s+/g, ' ').trim()),
      ['INVIGILATE7 kelas · 9 waktu', 'CTR5 kelas · 9 waktu', 'TAKLIMAT3 kelas · 5 waktu', 'APPO2 kelas · 4 waktu', 'INT PROG2 kelas · 3 waktu']);
    assert.strictEqual(await g.page.locator('#gSlot .lajur .l').count(), 16); assert.strictEqual(await g.page.locator('#gHari .lajur .l').count(), 7);
    assert.ok(await g.page.locator('#gKelasSenarai .b').count() >= 8); assert.ok(await g.page.locator('#gSubjek .b').count() >= 5);
    assert.strictEqual(await g.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await tangkap(g.page, 'erelief-28-analisis-penggantian', true);
  });
  await uji('Analisis penggantian: Setahun → lajur bulan, tekan Mei; bulan tanpa data; kembali ke Ketidakhadiran tanpa panggilan baharu', async () => {
    const bilG = () => panggilan.filter((x) => x === 'analisisGanti').length, bilA = () => panggilan.filter((x) => x === 'analisis').length, g0 = bilG(), a0 = bilA();
    await g.page.selectOption('#aBulan', '0');
    await g.page.waitForFunction(() => document.getElementById('aTajuk').textContent === 'Tahun 2026');
    assert.strictEqual(await g.page.textContent('#gKelas'), '21'); assert.strictEqual(await g.page.locator('#gTrend .lajur .l').count(), 12);
    assert.deepStrictEqual(await g.page.locator('#gTrend .lajur .l b').allTextContents(), ['2', '19']);
    await g.page.locator('#gTrend .lajur .l[data-klik="5"]').click();
    await g.page.waitForFunction(() => document.getElementById('aTajuk').textContent === 'Mei 2026');
    assert.strictEqual(await g.page.textContent('#gKelas'), '2'); assert.strictEqual((await g.page.textContent('#gBelum')).replace(/\s+/g, ' ').trim(), '0 (0%)');
    assert.ok((await g.page.locator('#gSorotan li').allTextContents()).some((x) => /Semua kelas dalam tempoh ini ada guru ganti\./.test(x)));
    await g.page.selectOption('#aBulan', '3');
    await g.page.waitForFunction(() => document.getElementById('aTajuk').textContent === 'Mac 2026');
    assert.strictEqual(await g.page.textContent('#analisisIsi .kosong'), 'Tiada penggantian direkodkan dalam Mac 2026.');
    assert.strictEqual(bilG(), g0);                                             // tukar bulan dalam tahun yang sama: tiada panggilan pelayan
    await g.page.click('#segAnalisis [data-jenis="hadir"]');
    await g.page.waitForSelector('#aRekod');
    assert.strictEqual(await g.page.textContent('#aKepala'), 'Analisis ketidakhadiran guru'); assert.strictEqual(await g.page.textContent('#aTajuk'), 'Mac 2026');
    assert.strictEqual(await g.page.locator('#gKelas').count(), 0); assert.strictEqual(bilA(), a0);
    await g.page.click('#segAnalisis [data-jenis="ganti"]'); await g.page.selectOption('#aBulan', '6');
    await g.page.waitForFunction(() => document.getElementById('gKelas') && document.getElementById('gKelas').textContent === '19');
  });
  await uji('Analisis penggantian → Simpan PDF: infografik penggantian dengan senarai guru ganti', async () => {
    const pdf = await muatTurun(g.page, '#btnPdfAnalisis');
    assert.strictEqual(pdf.nama, 'Analisis-Penggantian-2026-06.pdf');
    const hasil = await lakarPdf(pdf.laluan, 'erelief-29-pdf-analisis-penggantian');
    const teks = hasil.teks.join(' ');
    ['ANALISIS PENGGANTIAN GURU', 'Jun 2026', 'Kelas diganti', 'Waktu diganti', 'Guru mengganti', 'naik 850%', 'Kelas belum ada guru ganti', 'Sorotan',
      'Paling banyak penggantian pada Khamis, 18 Jun 2026: 13 kelas.', 'Kelas diganti setiap hari', 'Mengikut waktu', 'Purata kelas diganti mengikut hari', 'Mengapa kelas perlu diganti',
      'Kelas yang paling kerap diganti', 'Subjek', 'Guru yang mengganti', 'HAZLIZA BINTI ABD HALIM', 'Guru tidak hadir yang kelasnya diganti', 'MAIZATUL ILMA BINTI ISMAIL', 'Cara kiraan']
      .forEach((x) => assert.ok(teks.includes(x), 'tiada dalam PDF: ' + x));
    assert.ok(hasil.halaman >= 1 && hasil.halaman <= 3, 'halaman: ' + hasil.halaman);
    // kembali ke Ketidakhadiran: PDF ketidakhadiran seperti biasa
    await g.page.click('#segAnalisis [data-jenis="hadir"]');
    await g.page.waitForSelector('#aRekod');
    assert.strictEqual((await muatTurun(g.page, '#btnPdfAnalisis')).nama, 'Analisis-e-Relief-2026-06.pdf');
  });

  await uji('fail fon tidak dapat dimuat (cth tiada internet): PDF tetap dijana dengan Helvetica; tanpa jadual kerning: Inter tetap dipakai', async () => {
    await denganAdmin(async (page) => {
      await page.route('**/erelief/vendor/fon/**', (r) => r.abort());
      await page.evaluate(() => { janjiFonPdf = null; janjiFonInter = null; });
      await keJadualGanti(page); await page.click('#pgSuis [data-paparan="semua"]');
      await page.waitForSelector('#btnPdfGanti:not(.tersembunyi)');
      const pdf = await muatTurun(page, '#btnPdfGanti');
      const mentah = fs.readFileSync(pdf.laluan);
      assert.ok(!mentah.includes('/BaseFont /Inter') && !mentah.includes('/BaseFont /Poppins'), 'fon benaman tidak sepatutnya ada');
      const hasil = await lakarPdf(pdf.laluan, 'erelief-31-pdf-tanpa-fon');
      assert.ok(/Jadual Ganti/.test(hasil.teks[0]) && /07:30-08:30/.test(hasil.teks[0]), hasil.teks[0].slice(0, 300));          // tanda "–" ditukar kepada "-" untuk Helvetica
      await page.unroute('**/erelief/vendor/fon/**');
      await page.route('**/erelief/vendor/fon/Inter-kerning.json', (r) => r.abort());
      await page.evaluate(() => { janjiFonPdf = null; janjiFonInter = null; });
      const tanpaKerning = await muatTurun(page, '#btnPdfGanti');
      assert.ok(fs.readFileSync(tanpaKerning.laluan).includes('/BaseFont /Inter-Bold'));        // fon dicuba semula pada PDF berikutnya
      assert.ok(/07:30–08:30/.test((await lakarPdf(tanpaKerning.laluan, 'erelief-31-pdf-tanpa-kerning')).teks[0]));
      await page.unroute('**/erelief/vendor/fon/Inter-kerning.json');
      await page.evaluate(() => { janjiFonInter = null; });
    });
  });

  console.log('\n== Panduan ==');
  await uji('tab Panduan: bahagian boleh dibuka; had masa lewat mengikut tetapan; tiada bahagian admin untuk guru', async () => {
    await g.page.click('.tab-modul [data-tab="Panduan"]');
    assert.strictEqual(await g.page.locator('#panduanIsi details').count(), 10);
    assert.strictEqual(await g.page.locator('#panduanIsi details[open]').count(), 1);
    assert.ok(!/Untuk admin MyKUSESS/.test(await g.page.textContent('#panduanIsi')));
    await g.page.locator('#panduanIsi summary', { hasText: 'Peraturan lewat' }).click();
    const lewat = g.page.locator('#panduanIsi details', { hasText: 'Peraturan lewat' }).locator('.isi');
    assert.ok(await lewat.isVisible());
    assert.ok(/jam 2:00 petang pada hari sebelum cuti bermula/.test(await lewat.textContent()));
    await g.page.locator('#panduanIsi summary', { hasText: 'Cara mengisi borang' }).click();
    assert.ok(/“Adakah perlu direlief\?”/.test(await g.page.textContent('#panduanIsi')));
    await tangkap(g.page, 'erelief-13-panduan', true);
  });
  await uji('tiada ralat JavaScript (guru)', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  /* ---------------- Admin MyKUSESS ---------------- */
  console.log('\n== Tetapan (admin MyKUSESS) ==');
  const a = await konteks({ viewport: { width: 1000, height: 1000 } });
  await uji('admin MyKUSESS: tab Tetapan dipaparkan dengan nilai semasa', async () => {
    await a.page.goto(asas + '/erelief/');
    await a.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(a.page, ADMIN);
    await a.page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.ok(await nampak(a.page, '#tabBtnTetapan'));
    await a.page.click('#tabBtnTetapan');
    assert.strictEqual(await a.page.inputValue('#tJam'), '14'); assert.strictEqual(await a.page.inputValue('#tTempoh'), 'minggu');
    assert.strictEqual((await a.page.inputValue('#tPilSebab')).split('\n').length, 23);
    assert.strictEqual(await a.page.locator('#tMedan .baris-medan').count(), 11);
    assert.ok(await a.page.locator('#tMedan [data-medan="nama"] [data-jenis="wajib"]').isDisabled());
    await tangkap(a.page, 'erelief-05-tetapan', true);
  });
  await uji('Tetapan → Lampiran bukti: lalai tiada pengecualian; admin mengecualikan satu sebab → tanda "Tiada lampiran" hilang bagi sebab itu sahaja', async () => {
    assert.strictEqual(await a.page.locator('#tTanpaLampiran input').count(), 23); assert.strictEqual(await a.page.locator('#tTanpaLampiran input:checked').count(), 0);
    assert.strictEqual(await a.page.textContent('#tTanpaLampiranNota'), 'Tiada pengecualian: semua sebab memerlukan lampiran.');
    const tanda = async () => { await a.page.click('.tab-modul [data-tab="Senarai"]'); await a.page.click('#segTempoh [data-mod="bulan"]');
      await a.page.waitForSelector('#senarai .rekod');
      return a.page.locator('#senarai .rekod').evaluateAll((els) => els.map((b) => [b.querySelector('.sebab').firstChild.textContent, !!b.querySelector('.tiada-lamp')])); };
    const sebelum = await tanda(), bertanda = sebelum.filter((x) => x[1]);
    assert.ok(bertanda.length >= 2, 'rekod bertanda: ' + JSON.stringify(sebelum));
    const sebab = bertanda[0][0], bilSebab = bertanda.filter((x) => x[0] === sebab).length;
    assert.ok(bilSebab < bertanda.length, 'perlu sekurang-kurangnya dua sebab berbeza yang bertanda');
    assert.strictEqual(await a.page.textContent('#bilTiadaLampiran'), String(bertanda.length));
    await a.page.click('#tabBtnTetapan');
    await a.page.locator('#tTanpaLampiran .semak', { hasText: sebab }).locator('input').check();
    assert.strictEqual(await a.page.textContent('#tTanpaLampiranNota'), '1 sebab dikecualikan. Tekan Simpan tetapan untuk menguatkuasakannya.');
    await tangkap(a.page, 'erelief-34-tetapan-lampiran-bukti', true);
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /Tetapan disimpan/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual(JSON.parse(p.props.get('ER_TETAPAN')).tanpaLampiran, [sebab]);
    const selepas = await tanda();
    assert.deepStrictEqual(selepas.filter((x) => x[0] === sebab).map((x) => x[1]), sebelum.filter((x) => x[0] === sebab).map(() => false));       // sebab itu: tiada tanda lagi
    assert.deepStrictEqual(selepas.filter((x) => x[0] !== sebab), sebelum.filter((x) => x[0] !== sebab));                                      // sebab lain: tidak berubah
    assert.strictEqual(await a.page.textContent('#bilTiadaLampiran'), String(bertanda.length - bilSebab));
    // pulihkan: buang pengecualian
    await a.page.click('#tabBtnTetapan');
    assert.strictEqual(await a.page.locator('#tTanpaLampiran input:checked').count(), 1);
    await a.page.locator('#tTanpaLampiran input:checked').uncheck();
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => JSON.stringify((D.tetapan || {}).tanpaLampiran) === '[]');
    assert.deepStrictEqual(await tanda(), sebelum);
    await a.page.click('#segTempoh [data-mod="minggu"]');
    await a.page.click('#tabBtnTetapan');
  });
  await uji('ubah had masa, label, pilihan & sembunyikan medan → disimpan dan borang terus berubah', async () => {
    await a.page.selectOption('#tJam', '12');
    await a.page.selectOption('#tTempoh', 'bulan');
    await a.page.fill('#tMedan [data-medan="sebab"] input[type=text]', 'Sebab tidak hadir');
    await a.page.uncheck('#tMedan [data-medan="penganjur"] [data-jenis="papar"]');
    await a.page.check('#tMedan [data-medan="tempat"] [data-jenis="wajib"]');
    await a.page.fill('#tPilSebab', (await a.page.inputValue('#tPilSebab')) + '\nProgram Sekolah (PROG)\n\n');
    await a.page.fill('#tPilJenis', 'Surat Panggilan\nMemo');
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /Tetapan disimpan/.test(document.getElementById('mesej').textContent));
    const t = JSON.parse(p.props.get('ER_TETAPAN'));
    assert.strictEqual(t.jamLewat, 12); assert.strictEqual(t.tempoh, 'bulan'); assert.strictEqual(t.pilihan.sebab.length, 24);
    assert.strictEqual(t.medan.penganjur.papar, false); assert.strictEqual(t.medan.tempat.wajib, true); assert.strictEqual(t.oleh, ADMIN);
    assert.ok(/Kali terakhir disimpan/.test(await a.page.textContent('#tMaklumat')));
    await a.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await a.page.locator('#fPenganjur').count(), 0);
    assert.strictEqual(await a.page.locator('#fNama').count(), 1); assert.strictEqual(await a.page.locator('#btnTukarNama').count(), 0);   // admin di luar UsersGuru: mesti memilih nama guru
    assert.strictEqual(await a.page.textContent('#fNamaTeks'), 'Pilih nama guru di bawah');
    assert.ok(/Sebab tidak hadir\*/.test(await a.page.locator('label[for="fSebab"]').textContent()));
    assert.ok(/Tempat\*/.test(await a.page.locator('label[for="fTempat"]').textContent()));
    assert.ok((await a.page.locator('#fSebab option').allTextContents()).includes('Program Sekolah (PROG)'));
    assert.deepStrictEqual((await a.page.locator('#fJenis option').allTextContents()).slice(1), ['Surat Panggilan', 'Memo']);
    await a.page.click('.tab-modul [data-tab="Senarai"]');
    assert.ok(/12:00 tengah hari/.test(await a.page.textContent('.legenda')));
  });
  await uji('admin: Panduan menunjukkan had masa & label baharu serta bahagian admin; 7 tab muat pada skrin telefon', async () => {
    await a.page.click('.tab-modul [data-tab="Panduan"]');
    const teks = await a.page.textContent('#panduanIsi');
    assert.ok(/jam 12:00 tengah hari pada hari sebelum cuti bermula/.test(teks) && /“Sebab tidak hadir”/.test(teks) && /Untuk admin MyKUSESS: tab Tetapan/.test(teks));
    assert.strictEqual(await a.page.locator('#panduanIsi details').count(), 11);
    await a.page.setViewportSize({ width: 360, height: 780 });
    assert.strictEqual(await a.page.locator('.tab-modul button:visible').count(), 7);
    assert.strictEqual(await a.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    assert.ok(await a.page.evaluate(() => [...document.querySelectorAll('.tab-modul button')].every((b) => b.scrollWidth <= b.clientWidth + 1)));
    await semakBarTab(a.page, 7, [320, 360, 390, 414, 480, 700, 799, 800, 1000]);
    await a.page.setViewportSize({ width: 360, height: 780 });
    await tangkap(a.page, 'erelief-14-admin-7-tab-telefon');
    await a.page.click('.tab-modul [data-tab="RekodSaya"]');
    await a.page.waitForFunction(() => /tiada dalam senarai guru sekolah/.test(document.getElementById('rsSenarai').textContent));
    await a.page.setViewportSize({ width: 1000, height: 1000 });
  });
  await uji('senarai pilihan kosong ditolak; pulih lalai mengembalikan tetapan asal', async () => {
    await a.page.click('#tabBtnTetapan');
    await a.page.fill('#tPilRelief', '  \n ');
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /tidak boleh kosong/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(JSON.parse(p.props.get('ER_TETAPAN')).pilihan.relief.length, 2);
    await a.page.click('#tabTetapan .btn.sekunder');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => /Tetapan lalai dipulihkan/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(p.props.has('ER_TETAPAN'), false);
    assert.strictEqual(await a.page.inputValue('#tJam'), '14');
    assert.strictEqual(await a.page.inputValue('#tMedan [data-medan="sebab"] input[type=text]'), 'Sebab');
  });
  await uji('Tetapan → Tab Penggantian: paparan lalai (PDF / Jadual) disimpan dan terus dipakai oleh guru; pautan folder tidak sah ditolak; folder baharu dibaca; pulih lalai', async () => {
    await a.page.click('#tabBtnTetapan');
    assert.deepStrictEqual([await a.page.inputValue('#tPaparanGanti'), await a.page.inputValue('#tFolderPdf')], ['pdf', 'https://drive.google.com/drive/folders/' + ID_GANTI]);
    await a.page.selectOption('#tPaparanGanti', 'jadual');
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /Tetapan disimpan/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(JSON.parse(p.props.get('ER_TETAPAN')).paparanGanti, 'jadual');
    await a.page.click('.tab-modul [data-tab="Penggantian"]');
    await a.page.waitForFunction(() => document.querySelector('#pgMod [data-mod="jadual"]').classList.contains('on'));
    assert.ok((await nampak(a.page, '#pgJadual')) && !(await nampak(a.page, '#pgPdf')), 'admin: paparan lalai baharu terus dipakai');
    await denganPengguna(HAMIDAH, async (page) => {
      await page.click('.tab-modul [data-tab="Penggantian"]');
      await page.waitForSelector('#pgSaya .pg-baris');
      assert.ok((await nampak(page, '#pgJadual')) && !(await nampak(page, '#pgPdf')), 'guru: tab dibuka pada Jadual penggantian');
    });
    await a.page.click('#tabBtnTetapan');
    assert.strictEqual(await a.page.inputValue('#tPaparanGanti'), 'jadual');
    await a.page.fill('#tFolderPdf', 'folder saya');
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /Pautan folder PDF penggantian tidak sah/.test(document.getElementById('mesej').textContent));
    await a.page.fill('#tFolderPdf', 'https://drive.google.com/drive/folders/1FolderTanpaAksesXXXXXXXXXXXXXXXXX');
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /tidak dapat dibuka oleh e-Relief/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(JSON.parse(p.props.get('ER_TETAPAN')).folderPdfGanti, ID_GANTI);
    await a.page.fill('#tFolderPdf', 'https://drive.google.com/drive/folders/' + ID_GANTI_BAHARU + '?usp=drive_link');
    await a.page.selectOption('#tPaparanGanti', 'pdf');
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /Tetapan disimpan/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual([JSON.parse(p.props.get('ER_TETAPAN')).folderPdfGanti, JSON.parse(p.props.get('ER_TETAPAN')).paparanGanti], [ID_GANTI_BAHARU, 'pdf']);
    assert.strictEqual(await a.page.inputValue('#tFolderPdf'), 'https://drive.google.com/drive/folders/' + ID_GANTI_BAHARU);
    await a.page.click('.tab-modul [data-tab="Penggantian"]');
    await a.page.waitForSelector('#ppKalendar button');
    assert.ok(await nampak(a.page, '#pgPdf'), 'paparan lalai kembali kepada PDF penggantian');
    assert.deepStrictEqual([await a.page.textContent('#ppRingkasan'), await a.page.locator('#ppKalendar button.ada').count()], ['Tiada PDF pada Jun 2026', 0]);
    for (let i = 0; i < 7; i++) await a.page.click('#pgPdf .nav-tempoh .ikon-btn >> nth=1');
    assert.deepStrictEqual([await a.page.textContent('#ppLabel'), await a.page.$$eval('#ppKalendar button.ada', (x) => x.map((b) => b.dataset.t))], ['Januari 2027', ['2027-01-04']]);
    await a.page.click('#tabBtnTetapan');
    await a.page.click('#tabTetapan .btn.sekunder');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => /Tetapan lalai dipulihkan/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual([await a.page.inputValue('#tPaparanGanti'), await a.page.inputValue('#tFolderPdf')], ['pdf', 'https://drive.google.com/drive/folders/' + ID_GANTI]);
  });
  await uji('admin: Kemas kini rekod → borang penuh (nama & tarikh dikunci) → ubah nota, ganti PDF → Sheet dikemas kini', async () => {
    await a.page.click('.tab-modul [data-tab="Senarai"]');
    await a.page.click('#segTempoh [data-mod="bulan"]');
    await a.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Jun 2026' && document.querySelectorAll('#senarai .rekod').length > 5);
    const id = await a.page.evaluate(() => S.data.rekod.find((r) => r.tempat === 'IPG Kampus Ipoh').id);
    const pdfLama = sh.d.find((x) => x[6] === 'IPG Kampus Ipoh')[11];
    await a.page.click(`#senarai .rekod[data-id="${id}"]`);
    await a.page.waitForSelector('#mrEdit');
    assert.strictEqual((await a.page.textContent('#mrEdit')).trim(), 'Kemas kini rekod'); assert.strictEqual(await a.page.locator('#mrPadam').count(), 1);
    await a.page.click('#mrEdit');
    await a.page.waitForSelector('#tabBorang:not(.tersembunyi)');
    assert.strictEqual(await a.page.textContent('#tajukBorang'), 'Kemas kini rekod'); assert.strictEqual(await a.page.textContent('#btnHantarTeks'), 'Simpan perubahan');
    assert.strictEqual(await a.page.textContent('#fNamaTeks'), 'NOR HAMIDAH BINTI AHMAD');
    assert.ok(await a.page.locator('#fMula').isDisabled() && await a.page.locator('#fHingga').isDisabled());
    assert.strictEqual(await a.page.inputValue('#fSebab'), 'Kursus (KURSUS)'); assert.strictEqual(await a.page.inputValue('#fTempat'), 'IPG Kampus Ipoh');
    assert.ok(/Ganti PDF/.test(await a.page.textContent('#kotakDokumen')) && /Ganti gambar/.test(await a.page.textContent('#kotakImej')));
    await tangkap(a.page, 'erelief-27-admin-kemas-kini', true);
    await a.page.fill('#fNota', 'Disemak oleh admin');
    await a.page.selectOption('#fPenganjur', 'KPM');
    await a.page.setInputFiles('#fDokumen', failPdf);
    await a.page.waitForSelector('#kotakDokumen .fail-dipilih');
    await a.page.click('#btnHantar');
    await a.page.waitForFunction(() => /Rekod dikemas kini dan 1 lampiran disimpan/.test(document.getElementById('mesej').textContent));
    const b = sh.d.find((x) => x[6] === 'IPG Kampus Ipoh');
    assert.deepStrictEqual([b[1], b[2], b[5], b[7], b[9]], ['NOR HAMIDAH BINTI AHMAD', 'Kursus (KURSUS)', 'KPM', 'Disemak oleh admin', HAMIDAH]);
    assert.notStrictEqual(b[11], pdfLama); assert.strictEqual(p.nilai('teksTarikh_')(b[3]), '2026-06-17');
    await a.page.waitForSelector('#tabSenarai:not(.tersembunyi)');
  });
  await uji('admin: Padam rekod → pengesahan → baris dipindahkan ke tab "e-Relief Dipadam", lampiran ke Tong Sampah, senarai dikemas kini', async () => {
    await a.page.click('.tab-modul [data-tab="Senarai"]');
    await a.page.click('#segTempoh [data-mod="bulan"]');
    await a.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'Jun 2026' && document.querySelectorAll('#senarai .rekod').length > 5);
    const id = await a.page.evaluate(() => S.data.rekod.find((r) => r.tempat === 'IPG Kampus Ipoh').id);
    const bilSebelum = await a.page.locator('#senarai .rekod').count(), bilBaris = sh.d.length;
    const b = sh.d.find((x) => x[6] === 'IPG Kampus Ipoh');
    const pdf = [...p.drive.fail.values()].find((f) => f.nama === b[11].split('/')[1]), imej = [...p.drive.fail.values()].find((f) => f.nama === b[12].split('/')[1]);
    assert.ok(pdf && imej && !pdf.dibuang && !imej.dibuang);
    await a.page.click(`#senarai .rekod[data-id="${id}"]`);
    await a.page.waitForSelector('#mrPadam');
    await a.page.click('#mrPadam');
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.strictEqual(await a.page.textContent('#sahTajuk'), 'Padam rekod ini?');
    const isi = await a.page.textContent('#sahIsi');
    assert.ok(/NOR HAMIDAH BINTI AHMAD/.test(isi) && /e-Relief Dipadam/.test(isi) && /2 lampiran dialihkan ke Tong Sampah Drive/.test(isi), isi);
    await tangkap(a.page, 'erelief-26-padam-rekod');
    await a.page.click('#sahBatal');
    await a.page.waitForSelector('#modalRekod:not(.tersembunyi)');                    // batal: kembali ke maklumat rekod, tiada apa-apa dipadam
    assert.strictEqual(sh.d.length, bilBaris); assert.strictEqual(p.ss.sheets['e-Relief Dipadam'], undefined);
    await a.page.click('#mrPadam');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => /Rekod dipadam: NOR HAMIDAH BINTI AHMAD, 17 Jun 2026\. 2 lampiran dialihkan ke Tong Sampah Drive/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(sh.d.length, bilBaris - 1); assert.ok(!sh.d.some((x) => x[6] === 'IPG Kampus Ipoh'));
    const arkib = p.ss.sheets['e-Relief Dipadam'].d;
    assert.strictEqual(arkib.length, 2); assert.strictEqual(arkib[0][0], 'Dipadam pada'); assert.strictEqual(arkib[1][1], ADMIN); assert.strictEqual(arkib[1][8], 'IPG Kampus Ipoh');
    assert.ok(pdf.dibuang && imej.dibuang);
    await a.page.waitForFunction((n) => document.querySelectorAll('#senarai .rekod').length === n - 1, bilSebelum);
    assert.strictEqual(await a.page.locator(`#senarai .rekod[data-id="${id}"]`).count(), 0);
    assert.ok(/Padam rekod/.test(await a.page.evaluate(() => { tukarTab('Panduan'); return document.getElementById('panduanIsi').textContent; })));
  });
  await uji('tiada ralat JavaScript (admin)', async () => assert.deepStrictEqual(a.ralat, []));
  await a.ctx.close();

  /* ---------------- Telefon ---------------- */
  console.log('\n== Telefon ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await uji('paparan telefon: senarai padat & borang boleh digunakan', async () => {
    await t.page.goto(asas + '/erelief/');
    await t.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await tangkap(t.page, 'erelief-06-telefon-log-masuk');
    await logGoogle(t.page, HAMIDAH);
    await t.page.waitForSelector('#senarai .rekod');
    assert.ok(!(await nampak(t.page, '.kepala-jadual')));
    assert.ok(await t.page.evaluate(() => { const r = document.querySelector('#tabSenarai .pilih-tarikh').getBoundingClientRect(); return r.height >= 40 && r.height <= 42 && r.right <= window.innerWidth; }));
    assert.strictEqual(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await tangkap(t.page, 'erelief-07-telefon-senarai');
    await t.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    const tinggiBorang = await t.page.evaluate(() => document.getElementById('tabBorang').getBoundingClientRect().height);
    console.log('      tinggi borang pada telefon 390 px (dengan amaran lewat & baris waktu): ' + Math.round(tinggiBorang) + ' px');
    await tangkap(t.page, 'erelief-08-telefon-borang', true);
    await t.page.click('#btnSepara');
    await t.page.waitForSelector('#modalWaktu:not(.tersembunyi)');
    await t.page.click('#wGrid [data-waktu="3"]'); await t.page.click('#wGrid [data-waktu="8"]');
    assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('#wGrid button')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 48 && r.width >= 70 && r.right <= window.innerWidth; })));
    assert.ok(await t.page.evaluate(() => { const k = document.querySelector('#modalWaktu .kotak').getBoundingClientRect(); return k.bottom <= window.innerHeight + 1 && k.top >= 0; }));   // muat tanpa menatal
    await tangkap(t.page, 'erelief-25-telefon-pemilih-waktu');
    await t.page.click('#modalWaktu .btn.sekunder');
    assert.ok(tinggiBorang < 1070, 'borang masih panjang: ' + tinggiBorang);       // termasuk amaran lewat (±125 px)
    assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('#medanBorang select, #medanBorang input:not(.tersembunyi), #medanBorang button, #btnHantar')].every((el) => el.getBoundingClientRect().height >= 38)));
    await tangkap(t.page, 'erelief-08-telefon-borang', true);
    const tiadaLimpah = () => t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    // petunjuk di bawah senarai (telefon): satu perenggan yang mengalir di sebelah petak merah, bukan beberapa lajur
    await t.page.click('.tab-modul [data-tab="Senarai"]');
    await t.page.waitForSelector('#tabSenarai .legenda:not(#legendaSaya):not(#legendaLampiran)');
    const lg = await t.page.evaluate(() => {
      const el = document.querySelector('#tabSenarai .legenda:not(#legendaSaya):not(#legendaLampiran)'), sp = el.querySelector('span').getBoundingClientRect();
      return { anak: el.children.length, lebarTeks: sp.width, lebar: el.getBoundingClientRect().width };
    });
    assert.ok(lg.anak === 2 && lg.lebarTeks > lg.lebar * 0.85, JSON.stringify(lg));
    await t.page.locator('#tabSenarai .legenda:not(#legendaSaya):not(#legendaLampiran)').screenshot({ path: path.join(OUT, 'erelief-26-telefon-petunjuk.png') });
    await t.page.locator('#tabSenarai section.kad').nth(1).screenshot({ path: path.join(OUT, 'erelief-27-telefon-senarai-saya.png') });
    await t.page.click('.tab-modul [data-tab="RekodSaya"]');
    await t.page.waitForSelector('#rsSenarai .rs-baris');
    assert.strictEqual(await tiadaLimpah(), true);
    await tangkap(t.page, 'erelief-15-telefon-rekod-saya', true);
    await t.page.click('.tab-modul [data-tab="Analisis"]');
    await t.page.waitForSelector('#analisisIsi .an-stat');
    assert.strictEqual(await tiadaLimpah(), true);
    await tangkap(t.page, 'erelief-16-telefon-analisis-bulan', true);
    await t.page.selectOption('#aBulan', '0');
    await t.page.waitForSelector('#aHaba');
    assert.strictEqual(await tiadaLimpah(), true);
    await tangkap(t.page, 'erelief-17-telefon-analisis-tahun', true);
    await t.page.click('#btnPdfAnalisis');                                               // telefon: tiada cetak; PDF dijana dan pilihan dipaparkan
    await t.page.waitForSelector('#modalPdf:not(.tersembunyi)');
    assert.ok(/Analisis-e-Relief-2026\.pdf · \d+ KB/.test(await t.page.textContent('#pdfNama')));
    assert.ok(/^blob:/.test(await t.page.getAttribute('#pdfBuka', 'href')));
    await tangkap(t.page, 'erelief-23-telefon-pdf-sedia');
    const ft = await muatTurun(t.page, '#btnPdfMuatTurun');
    assert.strictEqual(ft.nama, 'Analisis-e-Relief-2026.pdf'); assert.ok(fs.statSync(ft.laluan).size > 5000);
    await t.page.click('#modalPdf .btn.sekunder');
    await t.page.click('.tab-modul [data-tab="RekodSaya"]');
    await t.page.waitForSelector('#rsSenarai .rs-baris');
    await t.page.click('#btnPdfRekod');
    await t.page.waitForSelector('#modalPdf:not(.tersembunyi)');
    assert.ok(/Rekod-Saya-2026-NOR-HAMIDAH-BINTI-AHMAD\.pdf/.test(await t.page.textContent('#pdfNama')));
    await t.page.click('#modalPdf .btn.sekunder');
    await t.page.click('.tab-modul [data-tab="Panduan"]');
    assert.strictEqual(await tiadaLimpah(), true);
    await tangkap(t.page, 'erelief-18-telefon-panduan');
    await t.page.click('#btnKeluar');
    await t.page.waitForSelector('#vMasuk:not(.tersembunyi)');
  });
  await uji('telefon: tab Penggantian muat tanpa limpahan; ikon kalendar dan WhatsApp cukup besar untuk disentuh', async () => {
    const tiadaLimpah = () => t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    await logGoogle(t.page, HAMIDAH);
    await t.page.waitForSelector('#vApp:not(.tersembunyi)');
    await keJadualGanti(t.page);
    await t.page.waitForSelector('#pgSaya .pg-baris');
    await t.page.evaluate(() => { document.getElementById('mesej').className = 'mesej'; });
    assert.ok(await t.page.locator('#pgSuis [data-paparan="saya"]').evaluate((b) => b.classList.contains('on')));     // lalai selepas log masuk semula
    assert.strictEqual(await tiadaLimpah(), true);
    assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('.tab-modul button, #pgSuis button')].every((b) => b.scrollWidth <= b.clientWidth + 1)));
    assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('#pgSuis button')].every((b) => b.getBoundingClientRect().height <= 44)));          // label suis satu baris
    assert.ok(!(await nampak(t.page, '.pg-kepala')));
    await semakBarTab(t.page, 6, [320, 340, 360, 390, 430]);                    // guru: 6 tab
    await t.page.evaluate(() => { window.__pemilih = 0; HTMLInputElement.prototype.showPicker = function () { window.__pemilih++; }; });
    await t.page.tap('#pgLabel', { force: true });
    assert.deepStrictEqual(await t.page.evaluate(() => [window.__pemilih, document.activeElement.id]), [0, 'pgPilih']);          // telefon: input disentuh terus, kalendar peranti dibuka oleh pelayar
    await t.page.evaluate(() => document.activeElement.blur());
    assert.ok(await t.page.evaluate(() => { const r = document.querySelector('#tabPenggantian .pilih-tarikh').getBoundingClientRect(); return r.height >= 40 && r.height <= 42 && r.right <= window.innerWidth; }));
    const sasaran = (sel) => t.page.locator(sel).first().evaluate((b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b, '::after'); return [r.width - 2 * parseFloat(s.left), r.height - 2 * parseFloat(s.top)]; });
    assert.deepStrictEqual(await sasaran('#pgSaya .pg-ikon[data-kal]'), [44, 44]);
    await tangkap(t.page, 'erelief-21-telefon-penggantian-saya', true);
    await t.page.locator('#pgSaya .pg-ikon[data-kal]').first().click();
    await t.page.waitForSelector('#modalKalendar:not(.tersembunyi)');
    await tangkap(t.page, 'erelief-22-telefon-simpan-kalendar');
    await t.page.click('#modalKalendar .btn.sekunder');
    await t.page.click('#pgSuis [data-paparan="semua"]');
    assert.strictEqual(await tiadaLimpah(), true);
    assert.deepStrictEqual(await sasaran('#pgSenarai .pg-ikon.ws'), [44, 44]);
    // baris padat: dua baris teks sahaja (tanpa catatan), jauh lebih rendah daripada kad Penggantian saya
    const tinggiBaris = await t.page.locator('#pgSenarai .pg-baris').evaluateAll((els) => els.filter((b) => !b.querySelector('.pg-catatan')).map((b) => Math.round(b.getBoundingClientRect().height)));
    assert.ok(tinggiBaris.length === 4 && tinggiBaris.every((h) => h <= 60), 'tinggi baris padat: ' + tinggiBaris.join());
    assert.ok(await t.page.locator('#pgSenarai .pg-baris.ada-ws').first().evaluate((b) => { const i = b.querySelector('.pg-ikon.ws').getBoundingClientRect(), k = b.querySelector('.pg-ganti b').getBoundingClientRect(); return i.left >= k.right - 1 && i.right <= b.getBoundingClientRect().right; }));
    assert.ok(!(await nampak(t.page, '#btnPdfGanti')), 'guru: tiada butang Simpan PDF');
    assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('#pgSenarai .pg-baris')].every((b) => b.getBoundingClientRect().right <= window.innerWidth)));
    await tangkap(t.page, 'erelief-23-telefon-penggantian-semua', true);
    // Analisis → Penggantian pada telefon: suis dua pilihan dan infografik muat tanpa limpahan
    await t.page.click('.tab-modul [data-tab="Analisis"]');
    await t.page.click('#segAnalisis [data-jenis="ganti"]');
    await t.page.waitForSelector('#gKelas');
    assert.strictEqual(await tiadaLimpah(), true);
    assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('#segAnalisis button')].every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height <= 44)));
    await tangkap(t.page, 'erelief-30-telefon-analisis-penggantian', true);
  });
  await uji('telefon: PDF penggantian — suis dan kalendar muat tanpa limpahan, tarikh cukup besar untuk disentuh; popup tarikh; pemapar memenuhi skrin; Muat turun → pilihan fail sedia', async () => {
    const tiadaLimpah = () => t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    await t.page.click('.tab-modul [data-tab="Penggantian"]');
    assert.ok(await t.page.$$eval('#pgMod button', (x) => x.every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height >= 44)), 'teks suis mesti muat');
    await t.page.click('#pgMod [data-mod="pdf"]');
    await t.page.waitForSelector('#ppKalendar button.ada');
    assert.strictEqual(await tiadaLimpah(), true);
    const sel = await t.page.$$eval('#ppKalendar button', (x) => x.map((b) => b.getBoundingClientRect()).map((r) => [r.height >= 44, r.width >= 36]));
    assert.ok(sel.length === 30 && sel.every((s) => s[0] && s[1]), JSON.stringify(sel.slice(0, 3)));
    const lap = await t.page.evaluate(() => { const k = document.getElementById('ppLaporan').getBoundingClientRect(), nama = document.querySelector('#ppLaporanSenarai .nm b');
      return [document.getElementById('ppLaporanTajuk').textContent, k.left >= 0 && k.right <= window.innerWidth, nama.scrollWidth <= nama.clientWidth + 1,
        [...document.querySelectorAll('#ppLaporanSenarai .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= k.right && b.scrollWidth <= b.clientWidth + 1; })]; });
    assert.deepStrictEqual(lap, ['Laporan bulanan Jun 2026', true, true, true], 'telefon: bahagian Laporan bulanan muat dan butangnya cukup besar untuk disentuh');
    await tangkap(t.page, 'erelief-35-telefon-pdf-penggantian', true);
    await t.page.click('#ppKalendar [data-t="2026-06-15"]');
    await t.page.waitForSelector('#modalPdfHari:not(.tersembunyi)');
    const popup = await t.page.evaluate(() => { const k = document.querySelector('#modalPdfHari .kotak').getBoundingClientRect();
      return [k.width <= window.innerWidth, k.bottom <= window.innerHeight + 1, document.querySelector('#modalPdfHari .kotak').scrollWidth <= document.querySelector('#modalPdfHari .kotak').clientWidth + 1,
        [...document.querySelectorAll('#modalPdfHari .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= k.right && b.scrollWidth <= b.clientWidth + 1; })]; });
    assert.deepStrictEqual(popup, [true, true, true, true]);
    await tangkap(t.page, 'erelief-34-telefon-popup-tarikh');
    await t.page.locator('#phSenarai .pp-fail', { hasText: 'Jadual-Ganti-2026-06-15.pdf' }).locator('[data-buat="lihat"]').click();
    await t.page.waitForFunction(() => document.querySelectorAll('#plIsi canvas').length === 2);
    const pemapar = await t.page.evaluate(() => { const k = document.querySelector('#modalPdfLihat .kotak').getBoundingClientRect(), cv = document.querySelector('#plIsi canvas').getBoundingClientRect();
      return [k.width <= window.innerWidth, k.bottom <= window.innerHeight + 1, cv.width <= k.width, cv.width >= k.width - 40,
        [...document.querySelectorAll('#modalPdfLihat .pl-kaki .btn:not(.tersembunyi), #plTutup')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.height <= 50 && b.scrollWidth <= b.clientWidth + 1 && r.right <= k.right && r.bottom <= window.innerHeight + 1; })]; });
    assert.deepStrictEqual(pemapar, [true, true, true, true, true], 'butang pemapar mesti satu baris dan muat dalam kotak');
    await tangkap(t.page, 'erelief-36-telefon-pemapar-pdf');
    await t.page.click('#plTutup');
    await t.page.click('#ppKalendar [data-t="2026-06-15"]');
    await t.page.locator('#phSenarai .pp-fail', { hasText: 'Jadual-Ganti-2026-06-15.pdf' }).locator('[data-buat="muat"]').click();
    await t.page.waitForSelector('#modalPdf:not(.tersembunyi)');
    assert.ok(/^Jadual-Ganti-2026-06-15\.pdf · \d+ KB$/.test(await t.page.textContent('#pdfNama')) && !(await nampak(t.page, '#modalPdfHari')));
    await t.page.click('#modalPdf .btn.sekunder');
    await t.page.click('#pgMod [data-mod="jadual"]');
    assert.strictEqual(await tiadaLimpah(), true);
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin e-Relief ==');
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin e-Relief → popup penerangan → Masuk membuka /erelief/ dalam tab yang sama', async () => {
    await m.page.goto(asas + '/');
    // jubin ini tidak dipaparkan kepada pelawat tanpa log masuk (portal v1.66): portal dibuka sebagai guru yang sudah log masuk, dengan
    // kumpulannya sudah diketahui (mk_peranan), supaya tiada panggilan pelayan dibuat untuk menyemaknya
    await m.page.evaluate(() => { const e = 'guru.ujian@moe-dl.edu.my'; localStorage.setItem('uji_fb', e);
      localStorage.setItem('mk_peranan', JSON.stringify({ uid: 'uid-' + e, kump: 'guru', nama: 'GURU UJIAN', masa: Date.now() })); });
    await m.page.reload();
    await m.page.waitForSelector('.role-card');
    await m.page.locator('.role-card', { hasText: 'e-Relief' }).click();
    assert.ok(/Isi borang jika anda tidak hadir atau tidak dapat masuk kelas/.test(await m.page.textContent('.pw-kad .pw-penerangan')));          // teks diringkaskan dalam v1.49.1
    const masuk = m.page.locator('.pw-kad a.btn-masuk');
    assert.strictEqual(await masuk.getAttribute('href'), 'erelief/'); assert.strictEqual(await masuk.getAttribute('target'), null);
    await tangkap(m.page, 'erelief-09-portal-jubin');
    await m.page.evaluate(() => localStorage.removeItem('uji_fb'));          // modul dibuka tanpa log masuk (paparan log masuknya yang diuji)
    await masuk.click();
    await m.page.waitForURL('**/erelief/');
    await m.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await m.page.click('header a[href="/"]');
    await m.page.waitForSelector('.role-card');
  });
  await uji('tiada ralat JavaScript (portal)', async () => assert.deepStrictEqual(m.ralat, []));
  await m.ctx.close();

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
