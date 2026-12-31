/* Tangkapan skrin Koku untuk buku manual: Pengurusan Kokurikulum dan Sukan Untuk Semua. API sebenar (Koku.gs) di atas Google tiruan, data contoh sahaja.
 * Guna: node -r ./manual/alat/kait.js manual/alat/koku.js   → manual/tangkapan/kb-*.png dan kb-*.pdf */
const path = require('path');
const fs = require('fs');
const http = require('http');
const T = path.join(__dirname, '..', '..', 'tests');
module.paths.push(path.join(T, 'node_modules'));
require(path.join(T, 'pelindung'));
const { chromium } = require('playwright-core');
const { muatPelayan, isiInduk, tokenUji } = require(path.join(T, 'koku', 'mock-gas'));
const { FIREBASE_TIRUAN } = require(path.join(T, 'sidia', 'pelayan'));
const AKAR = path.join(__dirname, '..', '..', 'public');
const KELUAR = path.join(__dirname, '..', 'tangkapan');
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const ADMIN = 'ibrahim.kadri@kusess.edu.my', AMINAH = 'g-11111111@moe-dl.edu.my';

(async () => {
  const p = isiInduk(muatPelayan());
  p.jam = '2026-10-21 16:00:00';
  const LELAKI = ['ADIB', 'DANIAL', 'FARIS', 'HAZIQ', 'IRFAN', 'LUQMAN', 'NAUFAL', 'SYAHMI'];
  const PEREMPUAN = ['AINA', 'BALQIS', 'DAMIA', 'HUSNA', 'IMAN', 'NADIA', 'QISTINA', 'SOFEA'];
  const BAPA = ['AHMAD', 'HASHIM', 'ISMAIL', 'OTHMAN', 'RAHIM', 'SALLEH', 'YUSOF', 'ZAINAL'];
  let bil = 100;
  [['1 INTAN', 'TINGKATAN SATU'], ['2 NILAM', 'TINGKATAN DUA'], ['3 DELIMA', 'TINGKATAN TIGA']].forEach(([kelas, ting], k) => {
    for (let i = 0; i < 16; i++) {
      const l = i < 8;
      const nama = (l ? LELAKI : PEREMPUAN)[i % 8] + (l ? ' BIN ' : ' BINTI ') + BAPA[(i * 3 + k) % 8];
      bil++;
      p.ssGuru.sheets.APDM.d.push([bil, nama, '1' + k + '0' + (1 + i % 9) + ('0' + (i + 1)).slice(-2) + '10' + (4000 + bil), l ? 'LELAKI' : 'PEREMPUAN', ting, kelas.slice(2), 'BERSEKOLAH']);
    }
  });
  const t = tokenUji(ADMIN);
  p.panggil(t, 'simpanUnit', { id: 'K01', n: 'Persatuan Bahasa Melayu', penasihat: ['AMINAH BINTI ALI'] });
  const pdf = Buffer.from('%PDF-1.4 contoh').toString('base64');
  const dok = (k, j, tajuk, tarikh, o) => p.panggil(t, 'simpanDokumen', Object.assign({ k, j, t: tajuk, tarikh, c: '', terhad: false, pautan: '', nama: 'dokumen.pdf', b64: pdf }, o));
  dok('jk', 'Carta organisasi', 'Carta organisasi kokurikulum 2026', '2026-01-12');
  dok('jk', 'Surat pelantikan', 'Surat pelantikan guru penasihat 2026', '2026-01-15', { terhad: true });
  dok('jk', 'Minit mesyuarat', 'Minit mesyuarat JK kokurikulum bil. 1', '2026-02-04');
  dok('jk', 'Takwim kokurikulum', 'Takwim kokurikulum 2026', '2026-01-10');
  dok('rancang', 'Perancangan strategik', 'Perancangan strategik kokurikulum 2026', '2026-01-20');
  dok('program', 'Kertas kerja', 'Kertas kerja Kejohanan Olahraga 2026', '2026-03-02');
  dok('program', 'Laporan program', 'Laporan Merentas Desa 2026', '2026-04-20');
  dok('pantau', 'Rekod pemantauan', 'Rekod pemantauan semester 1', '2026-06-18');
  dok('pekeliling', 'Surat pekeliling', 'Surat pekeliling kokurikulum', '2026-01-05');
  dok('templat', 'Templat kertas kerja', 'Templat kertas kerja program', '2026-01-05');
  const program = (o) => p.panggil(t, 'simpanSus', Object.assign({ id: '', masa: '7.30 – 10.00 pagi', sasaran: [], guru: ['BADRUL BIN HASSAN'], laporan: '', gambar: [] }, o));
  const desa = program({ n: 'Merentas Desa SMSKS 2026', j: 'desa', tarikh: '2026-04-18', tempat: 'Laluan Kampung Kuantan', laporan: 'Larian 5 km (lelaki) dan 3 km (perempuan).\nMurid menunjukkan semangat yang baik.\nTambah stesen air pada tahun hadapan.' });
  const robik = program({ n: 'Senamrobik perdana', j: 'cergas', tarikh: '2026-07-11', tempat: 'Dataran sekolah' });
  program({ n: 'Hari Sukan Negara', j: 'negara', tarikh: '2026-10-24', tempat: 'Padang sekolah' });
  const murid = p.panggil(t, 'sus', 2026).belum;
  const ikut = (k) => murid.filter((m) => m[2] === k).map((m) => m[0]);
  p.panggil(t, 'simpanSusKelas', desa.id, '1 INTAN', ikut('1 INTAN').slice(1));
  p.panggil(t, 'simpanSusKelas', desa.id, '2 NILAM', ikut('2 NILAM').slice(3));
  p.panggil(t, 'simpanSusKelas', desa.id, '4 NILAM', ikut('4 NILAM'));
  p.panggil(t, 'simpanSusKelas', robik.id, '4 DELIMA', ikut('4 DELIMA').slice(1));
  p.panggil(t, 'simpanSusKelas', robik.id, '5 ZAMRUD', ikut('5 ZAMRUD'));
  p.panggil(t, 'simpanSusKelas', robik.id, '3 DELIMA', ikut('3 DELIMA').slice(6));

  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api') {
      const b = [];
      req.on('data', (c) => b.push(c));
      req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(p.doPostMentah(Buffer.concat(b).toString('utf8'))); });
      return;
    }
    let f = decodeURIComponent(url.pathname);
    if (f.endsWith('/')) f += 'index.html';
    const penuh = path.join(AKAR, f);
    if (!fs.existsSync(penuh)) { res.writeHead(404); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (f === '/koku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;
  let browser;
  for (const c of ['msedge', 'chrome', 'chrome']) {
    if (browser) break;
    try { browser = await chromium.launch({ channel: c, headless: true, args: ['--disable-gpu'] }); } catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  const buka = async (emel) => {
    const ctx = await browser.newContext({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => console.log('RALAT ' + e));
    await page.goto(asas + '/koku/');
    await page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click('#btnLogMasuk');
    await page.waitForSelector('.jubin');
    return page;
  };
  const ke = async (page, h, sel) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForSelector(sel); await page.mouse.move(0, 0); };
  const ambil = async (page, n, penuh) => { await page.screenshot({ path: path.join(KELUAR, 'kb-' + n + '.png'), fullPage: penuh !== false }); console.log('ok ' + n); };

  const guru = await buka(AMINAH);
  await ambil(guru, 'utama');
  const page = await buka(ADMIN);
  await ke(page, 'urus', '#dokSemak');
  await ambil(page, 'dokumen');
  await ke(page, 'urus/jk', '#btnTambahDok');
  await ambil(page, 'kategori');
  await page.setViewportSize({ width: 390, height: 900 });
  await page.click('#btnTambahDok');
  await page.waitForSelector('#dkOk');
  await page.selectOption('#dkJ', 'Notis mesyuarat');
  await page.fill('#dkT', 'Notis mesyuarat JK kokurikulum bil. 2');
  await page.setInputFiles('#dkF', { name: 'Notis bil 2.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await ambil(page, 'dokborang', false);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await ke(page, 'sus', '#susStat');
  await ambil(page, 'sus');
  await ke(page, 'sus/borang/baharu', '#f_n');
  await page.fill('#f_n', 'Sukantara Tingkatan 1 dan 2');
  await page.selectOption('#f_j', 'tara');
  await page.click('#fSasaran [data-s="1"]');
  await page.click('#fSasaran [data-s="2"]');
  await page.fill('#f_tempat', 'Padang sekolah');
  await ambil(page, 'susborang');
  await ke(page, 'sus/' + desa.id, '.sus-k');
  await ambil(page, 'susprogram');
  await ke(page, 'sus/' + desa.id + '/3%20DELIMA', '#btnSimpanSk');
  for (const n of [2, 5]) await page.locator('.pilih-m input').nth(n).uncheck();
  await ambil(page, 'suskelas');
  await ke(page, 'sus/penyertaan', '.pt-p');
  await ambil(page, 'susserta');
  await ke(page, 'sus/belum', '#sbK');
  await ambil(page, 'susbelum');
  const simpan = async (sel, n) => {
    await page.click(sel);
    await page.waitForSelector('#oprIsi canvas');
    const [f] = await Promise.all([page.waitForEvent('download'), page.click('#btnMuatOpr')]);
    fs.copyFileSync(await f.path(), path.join(KELUAR, 'kb-' + n + '.pdf'));
    await page.keyboard.press('Escape');
    console.log('ok ' + n);
  };
  await simpan('[data-eksport="pdf"]', 'pdf-belum');
  await ke(page, 'sus', '#btnPdfSus');
  await simpan('#btnPdfSus', 'pdf-tahunan');
  await ke(page, 'sus/' + desa.id, '#btnPdfProgram');
  await simpan('#btnPdfProgram', 'pdf-program');
  await browser.close();
  pelayan.close();
})().catch((e) => { console.error(e); process.exit(1); });
