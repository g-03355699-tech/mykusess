/* Ujian pelayar Program 3K Guruku (rubrik pemarkahan V1.50) dengan Firebase tiruan.
 * Guruku diselenggara dalam repo HadirKUSESS; yang diuji ialah fail yang dihoskan di sini (public/guruku/), atau folder lain:
 *   node tests/guruku/uji-3k.js                      → public/guruku/
 *   node tests/guruku/uji-3k.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin
 * Tangkapan skrin dan PDF: tests/out/guruku-*. */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { pasang } = require('./firebase-tiruan');

const AKAR = path.resolve(path.join(__dirname, '..', '..'), process.argv[2] || path.join('public', 'guruku'));
const VERSI = (/class="versi">([^<]+)</.exec(fs.readFileSync(path.join(AKAR, 'index.html'), 'utf8')) || [])[1];     // versi Guruku yang diuji
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
}

/* ---- data: dua kelas Tingkatan 1 dan satu kelas Tingkatan 2; minggu 36 (rekod rubrik lama), 37 (rubrik baharu), 44 (belum dinilai) ---- */
const GURU = { uid: 'u-guru', email: 'cikgu.aminah@kusess.edu.my', displayName: 'AMINAH BINTI ALI' };
const ts = (teks) => ({ __ts: Date.parse(teks) });
const LAMA = (a) => Object.assign({}, ...a.map((n, i) => ({ ['item' + (i + 1)]: n })), { jumlah: a.reduce((s, n) => s + n, 0) });
function data() {
  return {
    ['users/' + GURU.uid]: { name: GURU.displayName, email: GURU.email, role: 'guru' },
    'meta/dataVersion': {},
    'classes/c1': { name: 'T1 Berlian' }, 'classes/c2': { name: 'T1 Delima' }, 'classes/c3': { name: 'T2 Intan' },
    'weeks/w36': { week: 36, mondayDate: '2026-10-12' }, 'weeks/w37': { week: 37, mondayDate: '2026-10-19' }, 'weeks/w44': { week: 44, mondayDate: '2026-11-30' },
    'reasons/r1': { text: 'Sakit', order: 1 },
    // Disimpan sebelum V1.50: sembilan item, tiada medan rubrik. Berlian 52/65 = 80% (4 bintang), Delima 39/65 = 60% (3 bintang)
    'threeK/2026_36_T1': { tingkatan: 'T1', minggu: 36, tahun: 2026, tarikhSemakan: '2026-10-16', guruBertugas: 'ZAINAB BINTI OMAR', savedBy: 'u-lain', savedAt: ts('2026-10-16T03:00:00Z'),
      scores: { c1: LAMA([20, 5, 5, 5, 5, 5, 5, 0, 2]), c2: LAMA([10, 5, 5, 5, 0, 5, 5, 0, 4]) } },
    // Rubrik baharu: markah daripada borang contoh (Berlian 46 + 35 + 9 = 90, Delima 35 + 30 + 5 = 70)
    'threeK/2026_37_T1': { tingkatan: 'T1', minggu: 37, tahun: 2026, tarikhSemakan: '2026-10-23', guruBertugas: 'IBRAHIM BIN KADRI', rubrik: 2, savedBy: 'u-lain', savedAt: ts('2026-10-23T03:00:00Z'),
      scores: { c1: { item1: 46, item2: 35, item3: 9, jumlah: 90 }, c2: { item1: 35, item2: 30, item3: 5, jumlah: 70 } } },
  };
}

(async () => {
  const pelayan = http.createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (laluan === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<title>kosong</title>'); }
    if (laluan.startsWith('/__pdfjs/')) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'build', path.basename(laluan)))); }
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
  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true, viewport: { width: 390, height: 780 } }, opts));
    await pasang(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [], dialog = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); });
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) { ralat.push('console: ' + m.text()); console.log('      [console.error] ' + m.text().slice(0, 300)); } });
    page.on('dialog', (d) => { dialog.push(d.message()); d.accept(); });
    return { ctx, page, ralat, dialog };
  }
  /** Isi Firestore tiruan + pengguna, kemudian buka satu halaman Guruku. */
  async function buka(page, laluan, dok, pengguna) {
    await page.goto(asas + '/__kosong');
    await page.evaluate(([d, u]) => { localStorage.clear(); localStorage.setItem('uji_gfs', JSON.stringify(d)); if (u) localStorage.setItem('uji_guser', JSON.stringify(u)); }, [dok || data(), pengguna === undefined ? GURU : pengguna]);
    await page.goto(asas + '/' + laluan);
  }
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const fsDok = (page, laluan) => page.evaluate((p) => JSON.parse(localStorage.getItem('uji_gfs'))[p], laluan);

  console.log('\n== Guruku: ' + path.relative(path.join(__dirname, '..', '..'), AKAR) + ' ==');
  const g = await konteks();
  await uji('halaman Guru dimuat dengan Firebase tiruan: tab Kehadiran menyenaraikan kelas, tiada ralat', async () => {
    await buka(g.page, 'guru.html?tab=3k');
    await g.page.waitForFunction(() => document.querySelectorAll('#threek-tingkatan option').length > 1);
    assert.deepStrictEqual(await g.page.$$eval('#threek-tingkatan option', (x) => x.map((o) => o.value)), ['', 'T1', 'T2']);
    assert.ok((await g.page.$$eval('#class-select option', (x) => x.length)) >= 3);
    assert.deepStrictEqual(g.ralat, []);
    await tangkap(g.page, 'guruku-01-3k-status', true);
  });

  /* ---------- pembantu 3K ---------- */
  const sel = (col, item) => `.threek-score[data-col="${col}"][data-item="${item}"]`;
  /** Buka tab 3K → Semakan bagi satu minggu dan tingkatan; tunggu jadual markah. */
  async function keSemakan(page, minggu, tingkatan) {
    await page.click('.tab-btn[data-tab="3k"]');
    await page.click('#threek-seg .seg-btn[data-pane="semakan"]');
    await page.selectOption('#threek-minggu', String(minggu));
    await page.selectOption('#threek-tingkatan', tingkatan);
    await page.waitForFunction(([m, t]) => document.querySelector('#threek-minggu').value === m && document.querySelector('#threek-tingkatan').value === t
      && !document.querySelector('#threek-card').hidden && document.querySelector('#threek-results .threek-table') && document.querySelector('#threek-status-line').textContent !== '', [String(minggu), tingkatan]);
    await page.waitForTimeout(150);
  }
  const papan = (page) => page.evaluate(() => ({
    buka: !document.getElementById('mk-papan').hidden, kelas: document.getElementById('mk-kelas').textContent, item: document.getElementById('mk-item').textContent,
    butiran: document.getElementById('mk-butiran').hidden ? null : document.getElementById('mk-butiran').textContent, penuh: document.getElementById('mk-penuh').textContent,
    tahap: document.getElementById('mk-tahap').hidden ? null : [...document.querySelectorAll('#mk-tahap > *')].map((e) => (e.tagName === 'BUTTON' ? (e.classList.contains('sel') ? '[' : '') + e.textContent + (e.classList.contains('sel') ? ']' : '') : '(' + e.textContent + ')')),
    nombor: [...document.querySelectorAll('#mk-grid button')].map((b) => b.dataset.n).join(' '), dipilih: (document.querySelector('#mk-grid button.sel') || { dataset: {} }).dataset.n || null }));
  const pilih = (page, n) => page.click(`#mk-grid button[data-n="${n}"]`);
  const jumlah = (page) => page.$$eval('.threek-jumlah', (x) => x.map((c) => c.textContent));
  const itemJadual = (page) => page.$$eval('.threek-table tbody tr td:first-child', (x) => x.map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
  const simpan = async (page) => { await page.click('#btn-threek-save'); await page.waitForFunction(() => document.getElementById('threek-status-line').textContent === 'Berjaya disimpan.'); };
  /** Buka tab 3K → Status bagi satu minggu; pulangkan teks kad tingkatan yang dipilih. */
  async function status(page, minggu, tingkatan) {
    await page.click('.tab-btn[data-tab="3k"]');
    await page.click('#threek-seg .seg-btn[data-pane="status"]');
    await page.selectOption('#s3-minggu', String(minggu));
    await page.waitForSelector('#s3-tabs .seg-btn');
    await page.click(`#s3-tabs .seg-btn[data-t="${tingkatan}"]`);
    await page.waitForSelector('#s3-detail .s3-row');
    return page.evaluate(() => ({ st: document.querySelector('#s3-detail .s3-st').textContent, meta: document.querySelector('#s3-detail .s3-meta').textContent,
      kelas: [...document.querySelectorAll('#s3-detail .s3-cls span')].map((s) => s.textContent.replace(/\s+/g, ' ').trim()), butang: document.getElementById('btn-s3-nilai').textContent.trim() }));
  }
  /** Muat turun PDF 3K, simpan ke tests/out/, dan baca teks + gambar halaman pertamanya dengan PDF.js. */
  async function pdf3k(k, nama, skala) {
    const [muat] = await Promise.all([k.page.waitForEvent('download'), k.page.click('#btn-threek-pdf')]);
    const bait = fs.readFileSync(await muat.path());
    const mentah = bait.toString('latin1');
    fs.writeFileSync(path.join(OUT, nama + '.pdf'), bait);
    const p = await k.ctx.newPage();
    await p.goto(asas + '/__kosong');
    await p.addScriptTag({ url: asas + '/__pdfjs/pdf.js' });
    const hasil = await p.evaluate(async ([b64, sk]) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/__pdfjs/pdf.worker.js';
      const pdf = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise;
      const hal = await pdf.getPage(1), vp = hal.getViewport({ scale: sk });
      const kanvas = document.createElement('canvas'); kanvas.width = vp.width; kanvas.height = vp.height;
      await hal.render({ canvasContext: kanvas.getContext('2d'), viewport: vp }).promise;
      const teks = [];
      for (let i = 1; i <= pdf.numPages; i++) teks.push((await (await pdf.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ').replace(/\s+/g, ' '));
      // fon yang benar-benar DIPAKAI oleh teks halaman pertama (jsPDF menyenaraikan Helvetica dalam setiap PDF walaupun tidak dipakai)
      const fon = {};
      (await hal.getTextContent()).items.forEach((x) => { if (!x.str.trim()) return; let n = '?'; try { n = hal.commonObjs.get(x.fontName).name; } catch (e) {} (fon[n] = fon[n] || []).push(x.str); });
      return { halaman: pdf.numPages, teks, fon, png: kanvas.toDataURL('image/png').split(',')[1] };
    }, [bait.toString('base64'), skala || 1.6]);
    fs.writeFileSync(path.join(OUT, nama + '.png'), Buffer.from(hasil.png, 'base64'));
    await p.close();
    // fon: nama keluarga yang dipakai oleh teks → contoh teksnya; benam: fon yang dibenamkan dalam fail
    const keluarga = {};
    Object.keys(hasil.fon).forEach((n) => { const k = (/Fredoka|Quicksand|Helvetica/i.exec(n) || [n])[0]; keluarga[k] = (keluarga[k] || []).concat(hasil.fon[n]); });
    return { nama: muat.suggestedFilename(), halaman: hasil.halaman, teks: hasil.teks, fon: Object.keys(keluarga).sort(), teksFon: keluarga, benam: ['Fredoka', 'Quicksand'].filter((f) => mentah.includes(f)), saiz: bait.length };
  }

  console.log('\n== Rubrik baharu (3 item, 100 markah) ==');
  await uji('minggu yang belum dinilai: jadual markah memakai rubrik baharu; rubrik penuh (butiran, tahap, anugerah) boleh dibuka', async () => {
    await keSemakan(g.page, 44, 'T1');
    assert.deepStrictEqual(await itemJadual(g.page), ['1. Kebersihan kelas secara keseluruhan Markah penuh: 50', '2. Maklumat asas dan penting dipaparkan dan lengkap Markah penuh: 40', '3. Inovasi/Nilai tambah Markah penuh: 10']);
    assert.strictEqual((await g.page.textContent('.threek-table tfoot td')).trim(), 'JUMLAH (100)');
    assert.deepStrictEqual([await g.page.locator('.threek-lama').count(), await g.page.textContent('#threek-status-line'), await jumlah(g.page)], [0, 'Belum disimpan.', ['0', '0']]);
    assert.strictEqual((await g.page.textContent('.threek-panduan summary')).trim(), 'Rubrik pemarkahan (100 markah)');
    await g.page.click('.threek-panduan summary');
    const r = (await g.page.textContent('.threek-panduan')).replace(/\s+/g, ' ');
    ['Lantai bersih', 'Bakul sampah terurus', 'Cermin tingkap bersih', 'Susunan meja murid tersusun', 'Jam dinding berfungsi', 'Rak toyogo kemas', 'Tiada buku di atas meja/kerusi',
      'Peraturan kelas', 'Pelan kedudukan murid, pelan kecemasan', 'Visi, misi, moto dan cogan kata sekolah dan kelas', 'Senarai inventori', 'Sudut mata pelajaran, sudut sistem rumah', 'Carta organisasi, jadual bertugas, jadual kelas',
      'Sudut bacaan', 'Sudut STEM', 'Hiasan kelas (langsir, alas meja guru dan murid dll)', 'Sudut Hadis 40',
      'Cemerlang 40-50', 'Baik 30-39', 'Sederhana 20-29', 'Memuaskan 10-19', 'Tidak Memuaskan 0-9', 'Cemerlang 30-40', 'Baik 20-29', 'Baik 8-10', 'Sederhana 4-7', 'Tidak Memuaskan 0-3',
      '★★★★★ 90-100', '★★★★ 70-89', '★★★ 60-69', '★★ 41-59', '★ 0-40', '2 Bintang dan 1 Bintang: tidak mencapai piawaian penilaian 3K Kelas.'].forEach((t) => assert.ok(r.includes(t), 'tiada dalam rubrik: ' + t + '\n' + r));
    await tangkap(g.page, 'guruku-02-3k-rubrik-baharu', true);
    await g.page.click('.threek-panduan summary');
  });
  await uji('papan markah: item 50 dan 40 markah memilih tahap dahulu, kemudian markah dalam tahap itu; item 10 markah memaparkan semua nombor; terus ke item dan kelas seterusnya', async () => {
    await g.page.click(sel(0, 1));
    let p = await papan(g.page);
    assert.deepStrictEqual([p.buka, p.kelas, p.item, p.penuh], [true, 'T1 Berlian', '1. Kebersihan kelas secara keseluruhan', 'Penuh 50']);
    assert.ok(/^Lantai bersih · Bakul sampah terurus · .* · Rak toyogo kemas · Tiada buku di atas meja\/kerusi$/.test(p.butiran), p.butiran);
    assert.deepStrictEqual([p.tahap, p.nombor], [['[Cemerlang 40-50]', 'Baik 30-39', 'Sederhana 20-29', 'Memuaskan 10-19', 'Tidak Memuaskan 0-9'], '40 41 42 43 44 45 46 47 48 49 50']);
    // muat pada telefon: papan tidak melepasi skrin, butang nombor dan tahap cukup besar untuk ditekan
    await g.page.waitForTimeout(500);                                                  // tatal lancar ke kotak markah selesai
    const ukur = await g.page.evaluate(() => ({ atas: document.getElementById('mk-sheet').getBoundingClientRect().top, bawah: Math.round(document.getElementById('mk-sheet').getBoundingClientRect().bottom), tinggiSkrin: innerHeight,
      tutup: Math.round(document.getElementById('mk-tutup').getBoundingClientRect().bottom), nombor: Math.min(...[...document.querySelectorAll('#mk-grid button')].map((b) => Math.min(b.offsetWidth, b.offsetHeight))),
      tahap: Math.min(...[...document.querySelectorAll('#mk-tahap button')].map((b) => b.offsetHeight)), lebar: document.documentElement.scrollWidth <= innerWidth + 1 }));
    assert.ok(ukur.atas >= 0 && ukur.bawah <= ukur.tinggiSkrin && ukur.tutup <= ukur.tinggiSkrin && ukur.nombor >= 44 && ukur.tahap >= 36 && ukur.lebar, JSON.stringify(ukur));
    await tangkap(g.page, 'guruku-03-3k-papan-tahap');
    await pilih(g.page, 46);
    p = await papan(g.page);
    assert.deepStrictEqual([await g.page.textContent(sel(0, 1)), p.item, p.penuh, p.tahap, p.nombor],
      ['46', '2. Maklumat asas dan penting dipaparkan dan lengkap', 'Penuh 40', ['[Cemerlang 30-40]', 'Baik 20-29', 'Memuaskan 10-19', 'Tidak Memuaskan 0-9'], '30 31 32 33 34 35 36 37 38 39 40']);
    await g.page.click('#mk-tahap button:has-text("Baik")');                          // tukar tahap: markah belum diisi
    p = await papan(g.page);
    assert.deepStrictEqual([await g.page.textContent(sel(0, 2)), p.tahap[1], p.nombor], ['0', '[Baik 20-29]', '20 21 22 23 24 25 26 27 28 29']);
    await pilih(g.page, 25);
    p = await papan(g.page);
    assert.deepStrictEqual([p.item, p.penuh, p.tahap, p.nombor], ['3. Inovasi/Nilai tambah', 'Penuh 10', ['(Baik 8-10)', '(Sederhana 4-7)', '(Tidak Memuaskan 0-3)'], '0 1 2 3 4 5 6 7 8 9 10']);
    assert.ok(/Sudut Hadis 40$/.test(p.butiran));
    await tangkap(g.page, 'guruku-04-3k-papan-item-kecil');
    await pilih(g.page, 9);
    p = await papan(g.page);
    assert.deepStrictEqual([p.kelas, p.item, await jumlah(g.page)], ['T1 Delima', '1. Kebersihan kelas secara keseluruhan', ['80', '0']]);
    await g.page.click('#mk-tahap button:has-text("Sederhana")'); await pilih(g.page, 22);
    await pilih(g.page, 30);                                                           // item 2: tahap Cemerlang (30-40) terbuka dahulu
    await pilih(g.page, 4);
    assert.deepStrictEqual([(await papan(g.page)).buka, await jumlah(g.page)], [false, ['80', '56']]);   // kotak terakhir: papan ditutup
    // buka semula kotak yang sudah diisi: tahap markah itu terbuka dan markahnya ditanda
    await g.page.click(sel(1, 1));
    p = await papan(g.page);
    assert.deepStrictEqual([p.tahap[2], p.dipilih, p.nombor], ['[Sederhana 20-29]', '22', '20 21 22 23 24 25 26 27 28 29']);
    await g.page.click('#mk-tutup');
  });
  await uji('Simpan: rekod menyimpan nombor rubrik (2) dan tiga item sahaja; tab Status mengira bintang daripada 100 markah', async () => {
    await simpan(g.page);
    const d = await fsDok(g.page, 'threeK/2026_44_T1');
    assert.deepStrictEqual([d.rubrik, d.tingkatan, d.minggu, d.tahun, d.savedBy, d.scores], [2, 'T1', 44, 2026, 'u-guru', { c1: { item1: 46, item2: 25, item3: 9, jumlah: 80 }, c2: { item1: 22, item2: 30, item3: 4, jumlah: 56 } }]);
    const s = await status(g.page, 44, 'T1');
    assert.deepStrictEqual([s.st, s.kelas, s.butang, /rubrik lama/.test(s.meta)], ['✓ SUDAH DINILAI', ['Berlian 80 ★★★★', 'Delima 56 ★★'], 'Lihat / Edit Markah', false]);
    await tangkap(g.page, 'guruku-05-3k-status-baharu', true);
  });
  await uji('rekod rubrik baharu dimuat semula dengan markahnya (borang contoh: 46 + 35 + 9 = 90, 35 + 30 + 5 = 70)', async () => {
    await keSemakan(g.page, 37, 'T1');
    assert.deepStrictEqual([await g.page.$$eval('.threek-score', (x) => x.map((b) => b.textContent)), await jumlah(g.page), await g.page.inputValue('#threek-guru'), await g.page.locator('.threek-lama').count()],
      [['46', '35', '35', '30', '9', '5'], ['90', '70'], 'IBRAHIM BIN KADRI', 0]);
  });
  await uji('PDF rubrik baharu: satu halaman, item dengan butiran dan tahap seperti borang, jumlah 100 dan anugerah bintang', async () => {
    const f = await pdf3k(g, 'guruku-06-3k-pdf-rubrik-baharu');
    const t = f.teks.join(' ');
    assert.deepStrictEqual([f.nama, f.halaman], ['3K_TingkatanT1_M37_2026.pdf', 1]);
    // tajuk "Laporan Semakan" dalam Fredoka, teks lain dalam Quicksand; Helvetica tidak lagi dipakai dalam PDF ini
    assert.deepStrictEqual([f.fon, f.benam, f.teksFon.Fredoka], [['Fredoka', 'Quicksand'], ['Fredoka', 'Quicksand'], ['LAPORAN SEMAKAN ITEM 3K KELAS 2026']], JSON.stringify(f.teksFon).slice(0, 400));
    assert.ok(!/BORANG/.test(t) && f.saiz < 400 * 1024, 'saiz PDF: ' + f.saiz);
    ['LAPORAN SEMAKAN ITEM 3K KELAS 2026', 'IBRAHIM BIN KADRI', 'Kebersihan kelas secara keseluruhan', 'Rak toyogo kemas', 'Tiada buku di atas meja/kerusi', 'Cemerlang (40 - 50)', 'Tidak Memuaskan (0 - 9)',
      'Maklumat asas dan penting dipaparkan dan lengkap', 'Carta organisasi, jadual bertugas, jadual kelas', 'Cemerlang (30 - 40)', 'Inovasi/Nilai tambah', 'Sudut Hadis 40', 'Baik (8 - 10)', 'Tidak Memuaskan (0 - 3)',
      'JUMLAH KESELURUHAN', '5 Bintang (90%)', '4 Bintang (70%)', '40 dan ke bawah', '2 Bintang dan 1 Bintang: tidak mencapai piawaian penilaian 3K Kelas.', VERSI].forEach((x) => assert.ok(t.includes(x), 'tiada dalam PDF: ' + x + '\n' + t));
    assert.ok(/JUMLAH KESELURUHAN 100 90 70/.test(t), t);
  });

  console.log('\n== Rekod lama (9 item, 65 markah) ==');
  await uji('tab Status: rekod sebelum V1.50 dikira daripada 65 markah dan ditanda rubrik lama', async () => {
    const s = await status(g.page, 36, 'T1');
    assert.deepStrictEqual([s.st, s.kelas], ['✓ SUDAH DINILAI', ['Berlian 52/65 ★★★★', 'Delima 39/65 ★★★']]);
    assert.ok(/16\/10\/2026 · ZAINAB BINTI OMAR · rubrik lama \(65 markah\)/.test(s.meta), s.meta);
    await tangkap(g.page, 'guruku-07-3k-status-lama', true);
  });
  await uji('Semakan: rekod lama dipaparkan dengan sembilan item asalnya dan markahnya; papan markah seperti dahulu; Simpan mengekalkan rubrik lama', async () => {
    await g.page.click('#btn-s3-nilai');
    await g.page.waitForSelector('.threek-lama');
    await g.page.waitForTimeout(200);
    const item = await itemJadual(g.page);
    assert.deepStrictEqual([item.length, item[0], item[8], (await g.page.textContent('.threek-table tfoot td')).trim(), await jumlah(g.page), await g.page.locator('.threek-panduan').count()],
      [9, '1. Keseluruhan kelas tersusun, menarik, kemas dan bersih Markah penuh: 20', '9. Inovasi/Nilai tambah (cth. sudut bacaan, hiasan) Markah penuh: 10', 'JUMLAH (65)', ['52', '39'], 0]);
    assert.ok(/Rekod ini dinilai dengan rubrik lama \(9 item, 65 markah\)/.test((await g.page.textContent('.threek-lama')).replace(/\s+/g, ' ')));
    await g.page.click(sel(0, 1));
    let p = await papan(g.page);
    assert.deepStrictEqual([p.tahap, p.butiran, p.penuh, p.nombor.split(' ').length, p.dipilih], [null, null, 'Penuh 20', 21, '20']);
    await g.page.click('#mk-tutup');
    await g.page.click(sel(0, 9)); await pilih(g.page, 10);                            // Berlian item 9: 2 → 10
    await g.page.click('#mk-tutup').catch(() => {});
    assert.deepStrictEqual(await jumlah(g.page), ['60', '39']);
    await simpan(g.page);
    const d = await fsDok(g.page, 'threeK/2026_36_T1');
    assert.deepStrictEqual([d.rubrik, Object.keys(d.scores.c1).length, d.scores.c1.item9, d.scores.c1.jumlah, d.scores.c2.jumlah], [1, 10, 10, 60, 39]);
    await tangkap(g.page, 'guruku-08-3k-semakan-lama', true);
  });
  await uji('PDF rekod lama: sembilan item dan jumlah 65 seperti dahulu', async () => {
    const f = await pdf3k(g, 'guruku-09-3k-pdf-rubrik-lama');
    const t = f.teks.join(' ');
    ['LAPORAN SEMAKAN ITEM 3K KELAS 2026', 'Sudut Hadis 40 ada dan lengkap', 'Jam dinding ada dan berfungsi', 'ZAINAB BINTI OMAR'].forEach((x) => assert.ok(t.includes(x), 'tiada dalam PDF: ' + x));
    assert.ok(/JUMLAH KESELURUHAN 65 60 39/.test(t) && /5 Bintang \(92%\)/.test(t) && /3 Bintang \(60%\)/.test(t) && !/Cemerlang|tidak mencapai piawaian/.test(t), t);
  });
  await uji('Nilai semula dengan rubrik baharu: jadual bertukar kepada tiga item kosong; rekod lama hanya diganti apabila Simpan ditekan', async () => {
    g.dialog.length = 0;
    await g.page.click('#btn-threek-rubrik-baharu');
    await g.page.waitForFunction(() => document.querySelectorAll('.threek-table tbody tr').length === 3);
    assert.ok(/Nilai semula minggu ini dengan rubrik baharu\?/.test(g.dialog[0]) && /hanya diganti apabila anda menekan Simpan/.test(g.dialog[0]), g.dialog[0]);
    assert.deepStrictEqual([await jumlah(g.page), (await g.page.textContent('.threek-table tfoot td')).trim(), await g.page.locator('.threek-lama').count(), await g.page.textContent('#threek-status-line')],
      [['0', '0'], 'JUMLAH (100)', 0, 'Rubrik baharu dipilih. Markah lama diganti apabila anda menekan Simpan.']);
    assert.strictEqual((await fsDok(g.page, 'threeK/2026_36_T1')).scores.c1.jumlah, 60);              // belum disentuh
    await g.page.click(sel(0, 1));
    for (const n of [40, 30, 8, 50, 40, 10]) await pilih(g.page, n);
    await simpan(g.page);
    const d = await fsDok(g.page, 'threeK/2026_36_T1');
    assert.deepStrictEqual([d.rubrik, d.scores], [2, { c1: { item1: 40, item2: 30, item3: 8, jumlah: 78 }, c2: { item1: 50, item2: 40, item3: 10, jumlah: 100 } }]);
    const s = await status(g.page, 36, 'T1');
    assert.deepStrictEqual([s.kelas, /rubrik lama/.test(s.meta)], [['Berlian 78 ★★★★', 'Delima 100 ★★★★★'], false]);
  });
  await uji('tab Kehadiran masih berfungsi dan tiada ralat JavaScript sepanjang ujian', async () => {
    await g.page.click('.tab-btn[data-tab="kehadiran"]');
    assert.ok((await g.page.$$eval('#class-select option', (x) => x.map((o) => o.textContent))).some((t) => /Berlian/.test(t)));
    assert.deepStrictEqual(g.ralat, []);
  });
  await g.ctx.close();

  console.log('\n== Laporan 3K: lima kelas dan fon ==');
  const l = await konteks();
  /** Tingkatan dengan lima kelas, markah seperti laporan contoh pengguna (minggu 43). */
  const limaKelas = () => Object.assign(data(), {
    'classes/c1': { name: 'T1 BERLIAN' }, 'classes/c2': { name: 'T1 DELIMA' }, 'classes/c4': { name: 'T1 INTAN' }, 'classes/c5': { name: 'T1 MUTIARA' }, 'classes/c6': { name: 'T1 NILAM' },
    'weeks/w43': { week: 43, mondayDate: '2026-11-23' },
    'threeK/2026_43_T1': { tingkatan: 'T1', minggu: 43, tahun: 2026, tarikhSemakan: '2026-11-27', guruBertugas: 'IBRAHIM BIN KADRI', rubrik: 2, savedBy: 'u-lain', savedAt: ts('2026-11-27T03:00:00Z'),
      scores: { c1: { item1: 42, item2: 12, item3: 8, jumlah: 62 }, c2: { item1: 43, item2: 37, item3: 8, jumlah: 88 }, c4: { item1: 49, item2: 32, item3: 8, jumlah: 89 },
        c5: { item1: 44, item2: 39, item3: 10, jumlah: 93 }, c6: { item1: 49, item2: 33, item3: 4, jumlah: 86 } } },
  });
  await uji('lima kelas: laporan muat dalam satu halaman dengan Fredoka dan Quicksand; jadual markah muat pada telefon tanpa tatal ke tepi', async () => {
    await buka(l.page, 'guru.html?tab=3k', limaKelas());
    await l.page.waitForFunction(() => document.querySelectorAll('#threek-tingkatan option').length > 1);
    await keSemakan(l.page, 43, 'T1');
    assert.deepStrictEqual(await jumlah(l.page), ['62', '88', '89', '93', '86']);
    assert.ok(await l.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await l.page.waitForTimeout(400);                                                  // fon dimuat apabila jadual markah dibuka
    const f = await pdf3k(l, 'guruku-10-3k-laporan-lima-kelas', 2.2);
    const t = f.teks.join(' ');
    assert.deepStrictEqual([f.halaman, f.fon], [1, ['Fredoka', 'Quicksand']]);
    assert.ok(/LAPORAN SEMAKAN ITEM 3K KELAS 2026/.test(t) && /T1 BERLIAN T1 DELIMA T1 INTAN T1 MUTIARA T1 NILAM/.test(t) && /JUMLAH KESELURUHAN 100 62 88 89 93 86/.test(t)
      && /3 Bintang \(62%\) 4 Bintang \(88%\) 4 Bintang \(89%\) 5 Bintang \(93%\) 4 Bintang \(86%\)/.test(t), t);
    assert.deepStrictEqual(l.ralat, []);
  });
  await uji('fon tidak dapat dimuat (cth luar talian): laporan tetap dijana, dengan Helvetica', async () => {
    await l.ctx.route('**/fon/*.ttf', (r) => r.abort('failed'));
    await buka(l.page, 'guru.html?tab=3k', limaKelas());
    await l.page.waitForFunction(() => document.querySelectorAll('#threek-tingkatan option').length > 1);
    await keSemakan(l.page, 43, 'T1');
    const f = await pdf3k(l, 'guruku-11-3k-laporan-tanpa-fon');
    assert.deepStrictEqual([f.halaman, f.fon, f.benam, /LAPORAN SEMAKAN ITEM 3K KELAS 2026/.test(f.teks.join(' ')), /JUMLAH KESELURUHAN 100 62 88 89 93 86/.test(f.teks.join(' '))], [1, ['Helvetica'], [], true, true]);
  });
  await l.ctx.close();

  console.log('\n== Dashboard ==');
  const d = await konteks();
  await uji('Dashboard → Program 3K: markah penuh mengikut rubrik rekod (65 bagi rekod lama, 100 bagi rekod baharu dan minggu yang belum dinilai)', async () => {
    await buka(d.page, 'index.html');
    await d.page.waitForFunction(() => document.querySelectorAll('#threek-week-select option').length === 3);
    await d.page.click('.seg-btn[data-pane="threek"]');
    const baca = async (minggu) => {
      await d.page.selectOption('#threek-week-select', String(minggu));
      await d.page.waitForFunction(() => document.querySelectorAll('#threek-list details').length === 2);
      await d.page.waitForTimeout(150);
      return d.page.$$eval('#threek-list > li', (x) => x.map((li) => [...li.querySelectorAll('.class-count')].map((c) => c.textContent).join(' | ')));
    };
    assert.deepStrictEqual(await baca(36), ['91/130 | 52/65 | 39/65', '-/100 | -/100']);
    assert.deepStrictEqual(await baca(37), ['160/200 | 90/100 | 70/100', '-/100 | -/100']);
    assert.deepStrictEqual(await baca(44), ['-/200 | -/100 | -/100', '-/100 | -/100']);
    assert.strictEqual((await d.page.textContent('.versi')).trim(), VERSI);
    // jubin halaman Guru dinamakan "Guru / GB" (V1.51); jubin Ketua GB dan Admin tersorok bagi peranan guru
    assert.deepStrictEqual(await d.page.$$eval('.role-tile', (x) => x.map((b) => [b.id, b.textContent.trim(), b.hidden])), [['btn-guru', 'Guru / GB', false], ['btn-ketua', 'Ketua GB', true], ['btn-admin', 'Admin', true]]);
    await tangkap(d.page, 'guruku-12-dashboard');
    assert.deepStrictEqual(d.ralat, []);
  });
  await d.ctx.close();

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
