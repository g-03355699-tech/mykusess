/* Ujian pelayar modul Enrolmen portal MyKUSESS: butang PDF. Pelayar sebenar (Edge/Chrome) + portal sebenar (public/index.html);
 * Firestore dan API enrolmen digantikan dengan tiruan. PDF mesti sama dengan paparan: kanvas yang dilukis oleh lukisDom() dibandingkan
 * piksel demi piksel dengan tangkapan skrin pelayar bagi unsur yang sama. Guna: cd tests && npm install && node portal/uji-enrolmen.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const zlib = require('zlib');
const { chromium } = require('playwright-core');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');
const { FIRESTORE_TIRUAN } = require('./firestore-tiruan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };

/* ---- data: angka dalam tangkapan skrin pengguna (2 Dis 2026) ---- */
const kelas = (a, b, c, d, e) => ({ BERLIAN: { jumlah: a, L: 0, P: 0 }, DELIMA: { jumlah: b, L: 0, P: 0 }, INTAN: { jumlah: c, L: 0, P: 0 }, MUTIARA: { jumlah: d, L: 0, P: 0 }, NILAM: { jumlah: e, L: 0, P: 0 } });
const DATA = { jumlah: 726, jantina: { L: 363, P: 363 }, asrama: { ya: 726, tidak: 0 }, dlp: { ya: 201, tidak: 525 }, bidang: { SAINS: 288 }, kaum: { MELAYU: 695, CINA: 16, INDIA: 10, 'BUMIPUTERA SABAH DAN SARAWAK': 5 }, agama: { ISLAM: 705, 'LAIN-LAIN': 21 }, oku: 0,
  tingkatan: { 1: { jumlah: 148, L: 75, P: 73, kelas: kelas(32, 29, 29, 29, 29) }, 2: { jumlah: 147, L: 73, P: 74, kelas: kelas(31, 30, 30, 30, 26) }, 3: { jumlah: 143, L: 72, P: 71, kelas: kelas(29, 34, 32, 31, 17) },
    4: { jumlah: 144, L: 73, P: 71, kelas: kelas(29, 30, 30, 30, 25) }, 5: { jumlah: 144, L: 70, P: 74, kelas: kelas(30, 31, 29, 29, 25) } }, dikemaskini: '2026-12-02T04:29:00.000Z' };
const tetapan = (seksyen) => ({ kad: { apiUrl: '/__enr' }, enrolmen: { papar: true, tajuk: 'Enrolmen Murid 2026',
  seksyen: Object.assign({ jantina: true, asrama: false, dlp: true, bidang: true, tingkatan: true, kelas: true, kaum: false, agama: false, oku: false }, seksyen || {}),
  manual: [{ label: 'Bilangan kelas', nilai: '25', sub: '5 kelas setiap tingkatan', ikon: 'school', warna: '#C8141C', papar: true }, { label: 'Bilangan guru', nilai: '66', sub: '', ikon: 'users', warna: '#1B3A9E', papar: true },
    { label: 'Bilangan dorm', nilai: '50', sub: 'Asrama SM Sains Kuala Selangor', ikon: 'bed', warna: '#B7791F', papar: true }, { label: 'Kakitangan sokongan', nilai: '24', sub: '', ikon: 'info-circle', warna: '#1B3A9E', papar: true }] } });
// fon Poppins tempatan (public/erelief/vendor/fon/) menggantikan Google Fonts supaya teks dilukis dengan fon sebenar tanpa internet
const FON = [[400, 'Regular'], [500, 'Regular'], [600, 'SemiBold'], [700, 'SemiBold']];

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 6).join('\n      ')); }
}

/** Butiran PDF yang ditulis oleh pdfKanvas: halaman, kotak media, imej (lebar, tinggi, piksel RGB yang dinyahmampat), kedudukan imej. */
function bacaPdf(buf) {
  const t = buf.toString('latin1');
  const media = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(t), im = /\/Subtype \/Image \/Width (\d+) \/Height (\d+) \/ColorSpace \/DeviceRGB \/BitsPerComponent 8 (.*?) \/Length (\d+) >>\nstream\n/.exec(t);
  const cm = /q ([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm \/Im0 Do Q/.exec(t), latar = /^([\d.]+) ([\d.]+) ([\d.]+) rg 0 0 595\.28 841\.89 re f/m.exec(t);
  const W = +im[1], H = +im[2], mula = im.index + im[0].length, mentah = zlib.inflateSync(buf.subarray(mula, mula + +im[4]));
  // nyahpenapis PNG "Sub"
  const baris = W * 3 + 1, rgb = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    assert.strictEqual(mentah[y * baris], 1, 'penapis baris');
    for (let x = 0; x < W * 3; x++) rgb[y * W * 3 + x] = (mentah[y * baris + 1 + x] + (x >= 3 ? rgb[y * W * 3 + x - 3] : 0)) & 255;
  }
  return { halaman: (t.match(/\/Type \/Page /g) || []).length, media: [+media[1], +media[2]], W, H, penapis: im[3], rgb, tajuk: (/\/Title \((.*?)\)/.exec(t) || [])[1],
    imej: { w: +cm[1], h: +cm[2], x: +cm[3], y: +cm[4] }, latar: latar.slice(1, 4).map(Number), panjangMentah: mentah.length, betulPanjang: mentah.length === baris * H };
}
const jumlahSemak = (rgb) => { let s = 0; for (let i = 0; i < rgb.length; i++) s = (s + rgb[i] * ((i % 251) + 1)) >>> 0; return s; };

(async () => {
  let corsIkon = true;
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__enr') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, data: DATA })); return; }
    if (url.pathname === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><title>kosong</title>'); return; }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh) || fs.statSync(penuh).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    const isi = fail === '/sw.js' ? Buffer.from('/* tiada service worker semasa ujian */') : fs.readFileSync(penuh);
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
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
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN + FIRESTORE_TIRUAN : '/* tiruan */' }));
    await ctx.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css',
      body: FON.map((f) => `@font-face{font-family:'Poppins';font-weight:${f[0]};src:url(${asas}/erelief/vendor/fon/Poppins-${f[1]}.ttf)}`).join('\n') }));
    await ctx.route(/fonts\.gstatic\.com/, (r) => r.fulfill({ status: 404, body: '' }));
    // ikon Tabler tiruan, berwarna seperti yang diminta; api.iconify.design sebenar menghantar access-control-allow-origin: *
    // (Playwright menambah pengepala CORS sendiri apabila memenuhi permintaan, jadi "tiada CORS" disimulasi dengan menggagalkan permintaan
    // CORS: <img crossorigin> yang dibuat oleh imejKanvas membawa pengepala Origin, <img> biasa dalam halaman tidak)
    await ctx.route(/api\.iconify\.design/, (r) => { const w = decodeURIComponent((/color=([^&]+)/.exec(r.request().url()) || [0, '%23888'])[1]);
      if (!corsIkon && r.request().headers().origin) return r.abort();
      r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' },
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><g fill="none" stroke="${w}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/></g></svg>` }); });
    // laporan Firestore portal (`catat`) tidak boleh sampai ke API Statistik sebenar
    await ctx.route('https://script.google.com/macros/s/**', (r) => r.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, data: null }) }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    return { ctx, page, ralat };
  }
  async function buka(page, seksyen) {
    await page.goto(asas + '/__kosong');
    await page.evaluate((t) => { localStorage.clear(); localStorage.setItem('uji_fs', JSON.stringify({ settings: t })); }, tetapan(seksyen));
    await page.goto(asas + '/#enrolmen');
    await page.waitForSelector('#enrIsi .enr-sumber');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1100);                     // animasi kiraan nombor tamat
  }
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  async function muatTurun(page, sel) {
    const [muat] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
    const ke = path.join(OUT, 'uji-' + muat.suggestedFilename());
    await muat.saveAs(ke);
    return { nama: muat.suggestedFilename(), buf: fs.readFileSync(ke) };
  }
  /** Kanvas PDF (enrKanvas) sebagai {w, h, lebar, tinggi, semak} — jumlah semak dikira dalam halaman dengan formula jumlahSemak. */
  const kanvasPdf = (page) => page.evaluate(async () => {
    const h = await enrKanvas(), d = h.kanvas.getContext('2d').getImageData(0, 0, h.kanvas.width, h.kanvas.height).data;
    let s = 0, i = 0;
    for (let p = 0; p < d.length; p += 4) { s = (s + d[p] * ((i % 251) + 1)) >>> 0; i++; s = (s + d[p + 1] * ((i % 251) + 1)) >>> 0; i++; s = (s + d[p + 2] * ((i % 251) + 1)) >>> 0; i++; }
    return { w: h.kanvas.width, h: h.kanvas.height, lebar: h.lebar, tinggi: h.tinggi, skala: h.skala, semak: s };
  });

  /** Salinan infografik semasa dilukis oleh pelayar (tangkapan skrin) dan oleh lukisDom() pada kedudukan yang sama → {sama, purata, maks, lebih16}. */
  async function bandingPaparan(page, nama) {
    // salinan yang sama dipaparkan pada koordinat bulat di atas halaman, ditangkap oleh pelayar, kemudian dilukis oleh lukisDom (petak 1 px
    // CSS: pelayar ujian melekatkan tepi kotak pada piksel CSS)
    const t = await page.evaluate(async () => {
      const latar = getComputedStyle(document.body).backgroundColor, tutup = document.createElement('div');
      tutup.id = 'ujiTutup'; tutup.style.cssText = 'position:absolute; left:0; top:0; width:100%; min-height:4000px; z-index:9999; background:' + latar;
      const bekas = document.createElement('div');
      bekas.className = 'enr-pdf'; bekas.id = 'ujiBekas'; bekas.style.cssText = 'position:absolute; left:24px; top:24px; width:880px;';
      bekas.innerHTML = document.getElementById('enrIsi').innerHTML;
      tutup.appendChild(bekas); document.body.appendChild(tutup);
      await Promise.all([...bekas.querySelectorAll('img')].map((im) => (im.complete ? 0 : new Promise((ok) => { im.onload = im.onerror = ok; }))));
      window.scrollTo(0, 0);
      const r = bekas.getBoundingClientRect();
      return { w: r.width, h: r.height };
    });
    const skrin = await page.screenshot({ path: path.join(OUT, nama + '-pelayar.png'), fullPage: true, clip: { x: 0, y: 0, width: t.w + 48, height: t.h + 48 } });
    const beza = await page.evaluate(async (b64) => {
      const h = await lukisDom(document.getElementById('ujiBekas'), { latar: getComputedStyle(document.body).backgroundColor, jidar: 24, skalaMaks: 2, petak: 1 });
      document.getElementById('ujiTutup').remove();
      const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const W = h.kanvas.width, H = h.kanvas.height;
      // skala kelabu + kabur 1.2 px: teks pelayar memakai antialias subpiksel (LCD), kanvas skala kelabu
      const lukis = (sumber) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.filter = 'grayscale(1) blur(1.2px)'; x.drawImage(sumber, 0, 0); return x.getImageData(0, 0, W, H).data; };
      const a = lukis(im), b = lukis(h.kanvas);
      let jumlah = 0, maks = 0, lebih16 = 0;
      for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]); jumlah += d; if (d > maks) maks = d; if (d > 16) lebih16++; }
      return { sama: im.width === W && im.height === H, purata: jumlah / (a.length / 4), maks, lebih16: lebih16 / (a.length / 4), url: h.kanvas.toDataURL('image/png') };
    }, skrin.toString('base64'));
    fs.writeFileSync(path.join(OUT, 'enrolmen-03-kanvas-pdf.png'), Buffer.from(beza.url.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(OUT, nama + '-kanvas.png'), Buffer.from(beza.url.split(',')[1], 'base64'));
    console.log('      beza purata ' + beza.purata.toFixed(3) + ' / 255, maksimum ' + beza.maks + ', piksel berbeza > 16: ' + (beza.lebih16 * 100).toFixed(4) + '%');
    return beza;
  }

  /* ---------------- Komputer ---------------- */
  console.log('\n== Enrolmen: butang PDF (komputer) ==');
  const g = await konteks({ viewport: { width: 1000, height: 1400 }, deviceScaleFactor: 2 });
  await uji('butang PDF di sebelah "Kembali ke Utama"; infografik (hero hingga sumber) berada dalam #enrIsi, tanpa butang', async () => {
    await buka(g.page);
    assert.strictEqual((await g.page.textContent('#btnEnrPdf')).trim(), 'PDF');
    const k = await g.page.evaluate(() => { const b = document.getElementById('btnEnrPdf').getBoundingClientRect(), l = document.querySelector('.back-link').getBoundingClientRect(), i = document.getElementById('enrIsi').getBoundingClientRect();
      return { sebaris: Math.abs((b.top + b.bottom) / 2 - (l.top + l.bottom) / 2) < 3, kanan: Math.abs(b.right - i.right) < 1, atas: b.bottom <= i.top, lebar: i.width }; });
    assert.deepStrictEqual(k, { sebaris: true, kanan: true, atas: true, lebar: 880 });
    assert.deepStrictEqual(await g.page.$$eval('#enrIsi > *', (x) => [x[0].className, x[x.length - 1].className, x.some((e) => e.matches('button, .back-link, .enr-atas'))]), ['enr-hero', 'enr-sumber', false]);
    assert.strictEqual(await g.page.textContent('#enrIsi .enr-jumlah'), '726');
    await tangkap(g.page, 'enrolmen-01-butang-pdf');
  });
  let pdf = null, kv = null;
  await uji('tekan PDF → satu halaman A4 berlatar warna halaman, imej tanpa kehilangan pada lebar penuh; nama fail bertarikh', async () => {
    const f = await muatTurun(g.page, '#btnEnrPdf');
    assert.ok(/^Enrolmen-Murid-\d{4}-\d{2}-\d{2}\.pdf$/.test(f.nama), f.nama);
    assert.strictEqual(f.buf.subarray(0, 8).toString('latin1'), '%PDF-1.4'); assert.ok(/%%EOF\n$/.test(f.buf.subarray(-8).toString('latin1')));
    pdf = bacaPdf(f.buf);
    assert.deepStrictEqual([pdf.halaman, pdf.media, pdf.tajuk, pdf.betulPanjang], [1, [595.28, 841.89], 'Enrolmen Murid 2026 - SM Sains Kuala Selangor', true]);
    assert.ok(/\/FlateDecode \/DecodeParms << \/Predictor 15 \/Colors 3 \/BitsPerComponent 8 \/Columns \d+ >>/.test(pdf.penapis), pdf.penapis);
    assert.deepStrictEqual(pdf.latar, [0.961, 0.945, 0.937]);                                        // #F5F1EF
    // imej muat lebar halaman (jidar 20 pt), nisbah dikekalkan, di bahagian atas
    assert.ok(Math.abs(pdf.imej.w - 555.28) < 0.01 && Math.abs(pdf.imej.x - 20) < 0.01 && Math.abs(pdf.imej.h / pdf.imej.w - pdf.H / pdf.W) < 0.001 && Math.abs(pdf.imej.y + pdf.imej.h - 821.89) < 0.01, JSON.stringify(pdf.imej));
    assert.ok(pdf.W >= 2700 && f.buf.length < 1500000, 'resolusi cetak (≥ 300 dpi) dan fail < 1.5 MB: ' + pdf.W + ' px, ' + f.buf.length + ' bait');
    fs.writeFileSync(path.join(OUT, 'enrolmen-contoh.pdf'), f.buf);
  });
  await uji('imej dalam PDF = kanvas enrKanvas() piksel demi piksel (susun atur 880 px + jidar 24 px, skala 3)', async () => {
    kv = await kanvasPdf(g.page);
    assert.deepStrictEqual([kv.w, kv.h, kv.lebar, Math.round(kv.skala)], [pdf.W, pdf.H, 928, 3]);
    assert.strictEqual(jumlahSemak(pdf.rgb), kv.semak);
    assert.strictEqual(await g.page.locator('.enr-pdf').count(), 0, 'bekas luar skrin dibuang selepas dilukis');
  });
  await uji('SAMA DENGAN PAPARAN: salinan infografik yang dilukis oleh pelayar (tangkapan skrin) lawan lukisDom() pada kedudukan yang sama', async () => {
    const beza = await bandingPaparan(g.page, 'enrolmen-02');
    assert.strictEqual(beza.sama, true, 'saiz kanvas = saiz tangkapan skrin');
    assert.ok(beza.purata < 0.3 && beza.maks < 48 && beza.lebih16 < 0.0002, JSON.stringify([beza.purata, beza.maks, beza.lebih16]));
  });
  await uji('seksyen Kaum, Agama dan Asrama dipaparkan (infografik lebih tinggi): masih satu halaman, dikecilkan supaya muat', async () => {
    await buka(g.page, { kaum: true, agama: true, asrama: true, oku: true });
    assert.ok(/Kaum/.test(await g.page.textContent('#enrIsi')) && /Murid asrama/.test(await g.page.textContent('#enrIsi')));
    const p = bacaPdf((await muatTurun(g.page, '#btnEnrPdf')).buf);
    assert.ok(p.H > pdf.H && p.halaman === 1 && p.imej.h <= 801.9 && p.imej.y >= 19.99 && p.imej.x >= 19.99 && Math.abs(p.imej.h / p.imej.w - p.H / p.W) < 0.001, JSON.stringify([p.W, p.H, p.imej]));
    assert.ok(p.W * p.H <= 12.05e6, 'kanvas dihadkan 12 juta piksel: ' + p.W * p.H);
  });
  await uji('SAMA DENGAN PAPARAN dengan semua seksyen: bar Kaum / Agama, label yang dipotong dengan "…" (text-overflow), nota admin', async () => {
    assert.ok(await g.page.$$eval('#enrIsi .hbar-l', (x) => x.some((e) => e.scrollWidth > e.clientWidth)), 'data ujian mesti ada label yang dipotong');
    const beza = await bandingPaparan(g.page, 'enrolmen-06-semua');
    assert.strictEqual(beza.sama, true);
    assert.ok(beza.purata < 0.3 && beza.maks < 48 && beza.lebih16 < 0.0002, JSON.stringify([beza.purata, beza.maks, beza.lebih16]));
  });
  await uji('ikon tidak dapat dimuat untuk kanvas (tiada CORS): PDF tetap dijana, tanpa ikon', async () => {
    corsIkon = false;
    const c = await konteks({ viewport: { width: 1000, height: 1400 }, deviceScaleFactor: 2 });      // konteks baharu: ikon belum ada dalam cache
    await buka(c.page);
    const p = bacaPdf((await muatTurun(c.page, '#btnEnrPdf')).buf);
    corsIkon = true;
    assert.deepStrictEqual(c.ralat, []);
    await c.ctx.close();
    assert.deepStrictEqual([p.W, p.H, p.halaman], [pdf.W, pdf.H, 1]);
    assert.notStrictEqual(jumlahSemak(p.rgb), kv.semak);
  });
  await uji('pelayar tanpa CompressionStream: imej JPEG (DCTDecode), PDF tetap sah', async () => {
    await buka(g.page);
    await g.page.evaluate(() => { window.__cs = window.CompressionStream; window.CompressionStream = undefined; });
    const f = await muatTurun(g.page, '#btnEnrPdf');
    const t = f.buf.toString('latin1'), im = /\/Width (\d+) \/Height (\d+) \/ColorSpace \/DeviceRGB \/BitsPerComponent 8 \/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(t);
    assert.ok(im && +im[1] === pdf.W && +im[2] === pdf.H);
    assert.strictEqual(f.buf.subarray(im.index + im[0].length, im.index + im[0].length + 3).toString('hex'), 'ffd8ff');
    await g.page.evaluate(() => { window.CompressionStream = window.__cs; });
  });
  await uji('tiada ralat JavaScript (komputer)', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  /* ---------------- Telefon ---------------- */
  console.log('\n== Enrolmen: butang PDF (telefon 390 px) ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await uji('telefon: butang PDF muat (≥ 36 px), tiada limpah; paparan dua lajur', async () => {
    await buka(t.page);
    const k = await t.page.evaluate(() => { const b = document.getElementById('btnEnrPdf').getBoundingClientRect();
      return [b.height >= 36, b.right <= innerWidth, document.documentElement.scrollWidth <= innerWidth + 1, getComputedStyle(document.querySelector('#enrIsi .enr-stats')).gridTemplateColumns.split(' ').length]; });
    assert.deepStrictEqual(k, [true, true, true, 2]);
    await tangkap(t.page, 'enrolmen-04-telefon');
  });
  await uji('telefon: PDF memakai susun atur komputer yang sama (bukan susun atur telefon); popup Muat turun / Buka PDF', async () => {
    const kt = await kanvasPdf(t.page);
    assert.deepStrictEqual([kt.w, kt.h, kt.lebar], [kv.w, kv.h, 928]);
    await t.page.click('#btnEnrPdf');
    await t.page.waitForSelector('.pw-kad #btnPdfMuatTurun');
    assert.ok(/^Enrolmen-Murid-\d{4}-\d{2}-\d{2}\.pdf · \d+ KB$/.test(await t.page.textContent('#pdfNama')));
    assert.ok(/^blob:/.test(await t.page.getAttribute('#pdfBuka', 'href')));
    await t.page.waitForTimeout(350);                    // animasi popup tamat
    assert.ok(await t.page.$$eval('.pdf-pilih > *', (x) => x.every((e) => e.getBoundingClientRect().height >= 38)));
    await tangkap(t.page, 'enrolmen-05-telefon-popup');
    const p = bacaPdf((await muatTurun(t.page, '#btnPdfMuatTurun')).buf);
    assert.deepStrictEqual([p.W, p.H, p.halaman, p.media], [pdf.W, pdf.H, 1, [595.28, 841.89]]);
    await t.page.click('.pw-x');
    assert.strictEqual(await t.page.locator('.pw-latar').count(), 0);
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
