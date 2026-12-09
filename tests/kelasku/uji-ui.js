/* Ujian hujung-ke-hujung Kelasku: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/kelasku/index.html)
 * + API sebenar (Kelasku.gs) di atas Google Sheet, Drive & Firebase Auth tiruan.
 * Guna: cd tests && npm install && node kelasku/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiInduk, isiLama, isiMentor, isiMoeis, PDF_UJI } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');
const { PDFDocument, StandardFonts } = require('pdf-lib');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const AMINAH = 'g-11111111@moe-dl.edu.my', AMINAH2 = 'aminah@kusess.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', LUAR = 'g-99999999@moe-dl.edu.my';
const ADAM = '100101101111', BALQIS = '100202102222', CHONG = '100303103333';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 4).join('\n      ')); }
}

(async () => {
  const p = isiInduk(muatPelayan());
  p.jam = '2026-03-02 10:00:00';
  const ruang = (emel) => JSON.parse(p.props.get('KL_R_' + p.props.get('KL_E_' + emel)));
  const buku = (emel) => p.buku.get(ruang(emel).ss);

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
    if (url.pathname === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><html><body style="margin:8px;background:#888"></body></html>'); return; }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    if (fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/kelasku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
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
  async function logGoogle(page, emel, sel) {
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click(sel || '#btnLogMasuk');
  }
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const teks = (page, sel) => page.locator(sel).innerText();
  const tutup = (page, id) => page.evaluate((x) => tutupModal(x), id);
  /** Butang tutup (x) terapung popup itu mesti kelihatan dalam skrin, cukup besar, dan tidak dilindungi apa-apa (cth mesej terapung). */
  async function xBolehTekan(page, id) {
    const r = await page.evaluate((x) => {
      const b = document.querySelector('#' + x + ' .tutup-apung button');
      if (!b) return { tiada: true };
      const k = b.getBoundingClientRect(), atas = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2);
      return { l: k.width, t: k.height, dalam: k.top >= 0 && k.left >= 0 && k.right <= innerWidth && k.bottom <= innerHeight, kena: !!atas && (atas === b || b.contains(atas)) };
    }, id);
    assert.ok(!r.tiada && r.dalam && r.kena && r.l >= 44 && r.t >= 44, 'butang tutup ' + id + ': ' + JSON.stringify(r));
  }

  console.log('\n== Log masuk & sediakan ruang (telefon) ==');
  const { page, ralat } = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(asas + '/kelasku/');
  await uji('tanpa log masuk: amaran, tiada rekod', async () => {
    await page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.ok(/hanya untuk guru/.test(await teks(page, '#vMasuk')));
    assert.strictEqual(await nampak(page, '#vApp'), false);
  });
  await uji('akaun luar UsersGuru: akses ditolak dengan amaran', async () => {
    await logGoogle(page, LUAR);
    await page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.ok(/AMARAN.*tiada dalam senarai guru/.test(await teks(page, '#tiadaTeks')));
    await tangkap(page, 'kelasku-01-ditolak');
  });
  await uji('guru kali pertama: skrin Sediakan Kelasku dengan kelas APDM', async () => {
    await logGoogle(page, AMINAH, '#vTiada button:has-text("Tukar akaun Google")');
    await page.waitForSelector('#vSedia:not(.tersembunyi)');
    assert.deepStrictEqual(await page.locator('#sdKelas button').evaluateAll((b) => b.map((x) => x.dataset.k)), ['3 BERLIAN', '3 INTAN', '4 BERLIAN']);
    await page.click('#btnSedia');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/Pilih kelas/.test(await teks(page, '#mesej')));
    await page.click('#sdKelas button[data-k="3 BERLIAN"]');
    await tangkap(page, 'kelasku-02-sedia');
  });
  await uji('sediakan: Sheet + folder dicipta, 3 murid daripada APDM', async () => {
    await page.click('#btnSedia');
    await page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.strictEqual(await page.locator('#ySenarai .org').count(), 3);
    assert.ok(/3 murid dimasukkan/.test(await teks(page, '#mesej')));
    assert.deepStrictEqual(Object.keys(buku(AMINAH).sheets).sort(), ['Bayaran', 'Log', 'Murid', 'ResitData', 'Ringkasan', 'Surat', 'Tetapan', 'Yuran']);
    assert.ok(/3 BERLIAN · 2026/.test(await teks(page, '#subTajuk')));
  });

  console.log('\n== Yuran ==');
  await uji('ringkasan: tertunggak dikira ikut kadar pendapatan (698 + 1254 + 698)', async () => {
    const s = await teks(page, '#yStat');
    assert.ok(/RM 0\.00\s*Dikutip/.test(s) && /RM 2,650\.00\s*Tertunggak/.test(s) && /0\/3\s*Murid selesai/.test(s), s);
    assert.deepStrictEqual(await page.locator('#yStatYuran > div').evaluateAll((k) => k.map((x) => x.dataset.kod + ' ' + x.querySelector('b').textContent)), ['YMA 0/3', 'PIBG_SUMB 0/3', 'PIBG_KEC 0/3']);
    await tangkap(page, 'kelasku-03-yuran');
  });
  await uji('butiran murid: jadual yuran dan butang WhatsApp peringatan', async () => {
    await page.click('#ySenarai .org[data-kp="' + ADAM + '"]');
    await page.waitForSelector('#modalMurid:not(.tersembunyi)');
    const t = await teks(page, '#muIsi');
    assert.ok(/RM 1\.00 × 278 hari/.test(t) && /RM 698\.00/.test(t), t);
    await xBolehTekan(page, 'modalMurid');
    const wa = await page.locator('#muIsi a.btn-ws').evaluateAll((x) => x.map((e) => e.href));
    assert.strictEqual(wa.length, 2);
    assert.ok(/wa\.me\/60123456789\?text=/.test(wa[0]) && /wa\.me\/60198765432/.test(wa[1]));
    const mesejWa = decodeURIComponent(wa[0].split('text=')[1]);
    assert.ok(/ADAM BIN ZAKI/.test(mesejWa) && /Jumlah baki: RM 698\.00/.test(mesejWa) && /AMINAH BINTI ALI/.test(mesejWa), mesejWa);
  });
  await uji('rekod bayaran: agih automatik, resit gambar dikecilkan, simpan', async () => {
    await page.click('#muIsi button:has-text("Rekod bayaran")');
    await page.waitForSelector('#modalBayar:not(.tersembunyi)');
    await page.click('#btnSimpanBayar');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/sekurang-kurangnya satu amaun/.test(await teks(page, '#mesej')));
    await xBolehTekan(page, 'modalBayar');     // walaupun mesej ralat terapung sedang dipaparkan
    // bar Batal / Simpan sentiasa dalam skrin tanpa menatal
    assert.ok(await page.evaluate(() => { const k = document.getElementById('btnSimpanBayar').getBoundingClientRect(); return k.top >= 0 && k.bottom <= innerHeight; }));
    // susun atur borang (v3.17.0): zon muat naik resit dengan Pilih / ambil dan Tampal; rujukan selebar borang; Kaedah dan Bank sebaris; Catatan di bawah agihan
    assert.deepStrictEqual(await page.locator('#bZon .btn').allInnerTexts(), ['Pilih / ambil', 'Tampal']);
    assert.ok(/Muat naik gambar atau PDF resit/.test(await teks(page, '#bZon')) && /Ctrl\+V/.test(await teks(page, '#bZon')));
    const atas = await page.evaluate(() => ['bResit', 'bTarikh', 'bRujukan', 'bKaedah', 'bItem', 'bCatatan'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().top)));
    assert.deepStrictEqual(atas, atas.slice().sort((x, y) => x - y), 'susunan medan: ' + atas.join(','));
    const lebar = await page.evaluate(() => ['bRujukan', 'bKaedah', 'bBank', 'bTarikh'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().width)));
    assert.ok(lebar[0] > lebar[1] * 1.8 && Math.abs(lebar[1] - lebar[2]) <= 2 && await page.evaluate(() => document.getElementById('bCatatan').tagName) === 'TEXTAREA', lebar.join(','));
    assert.deepStrictEqual([await page.getAttribute('#bRujukan', 'placeholder'), await page.getAttribute('#bBank', 'placeholder'), (await teks(page, '#btnSimpanBayar')).trim()], ['cth. MBB 9320XXXX', 'cth. Maybank', 'Simpan bayaran']);
    // agihan kepada yuran: kotak tanda, baki setiap yuran, medan berawalan RM
    assert.deepStrictEqual(await page.locator('#bItem .agih-baris').evaluateAll((b) => b.map((x) => [x.querySelector('input[type=checkbox]').checked, x.querySelector('label').innerText.replace(/\s+/g, ' ').trim(), x.querySelector('.medan-rm span').textContent])),
      [[false, 'Yuran Makan Asrama (YMA) Baki RM 278.00', 'RM'], [false, 'Sumbangan PIBG Baki RM 170.00', 'RM'], [false, 'Kecemerlangan PIBG Baki RM 250.00', 'RM']]);
    // tanda yuran → bakinya diisi; buang tanda → dikosongkan; menaip amaun menanda kotaknya
    await page.check('#bS_PIBG_SUMB');
    assert.deepStrictEqual([await page.inputValue('#bA_PIBG_SUMB'), await teks(page, '#bJumlahItem')], ['170.00', 'Jumlah diagih: RM 170.00']);
    await page.uncheck('#bS_PIBG_SUMB');
    assert.deepStrictEqual([await page.inputValue('#bA_PIBG_SUMB'), await teks(page, '#bJumlahItem')], ['', 'Jumlah diagih: RM 0.00']);
    await page.fill('#bA_YMA', '50');
    assert.strictEqual(await page.isChecked('#bS_YMA'), true);
    await page.fill('#bA_YMA', '');
    assert.strictEqual(await page.isChecked('#bS_YMA'), false);
    await page.click('#btnAgihAuto');
    await page.waitForFunction(() => /Isi jumlah dalam resit dahulu/.test(document.getElementById('mesej').textContent));
    await page.fill('#bJumlah', '500');
    await page.click('#btnAgihAuto');
    assert.deepStrictEqual([await page.inputValue('#bA_YMA'), await page.inputValue('#bA_PIBG_SUMB'), await page.inputValue('#bA_PIBG_KEC')], ['278.00', '170.00', '52.00']);
    assert.deepStrictEqual(await page.locator('#bItem input[type=checkbox]').evaluateAll((k) => k.map((x) => x.checked)), [true, true, true]);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tatal mendatar');
    await page.fill('#bRujukan', 'RUJ1');
    await page.setInputFiles('#bFail', { name: 'resit.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForSelector('#bResit .fail-dipilih');
    await tangkap(page, 'kelasku-04-bayar');
    await page.click('#btnSimpanBayar');
    await page.waitForSelector('#modalBayar.tersembunyi', { state: 'attached' });
    await page.waitForSelector('#muIsi .bayar-kad');
    const t = await teks(page, '#muIsi');
    assert.ok(/RM 500\.00/.test(t) && /RM 198\.00/.test(t) && /Separa/.test(t), t);
    const sh = buku(AMINAH).sheets.Bayaran;
    assert.strictEqual(sh.d.length, 4);
    const fail = p.drive.fail.get(sh.d[1][sh.d[0].indexOf('Resit ID')]);
    assert.strictEqual(fail.jenis, 'image/jpeg');
    await tangkap(page, 'kelasku-05-murid', true);
  });
  await uji('resit dipapar dalam app; pengesahan WhatsApp sedia', async () => {
    await page.click('#muIsi .bayar-kad button[aria-label="Lihat resit"]');
    await page.waitForSelector('#modalLampiran:not(.tersembunyi) #lIsi img');
    await tutup(page, 'modalLampiran');
    assert.strictEqual(await page.locator('#muIsi .bayar-kad[open]').count(), 1);     // bayaran yang baru disimpan dibuka terus
    // butang tindakan ikon sahaja (tanpa teks) tetapi bernama untuk pembaca skrin; semuanya sebaris
    assert.deepStrictEqual(await page.locator('#muIsi .bayar-kad[open] .butang button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') + '|' + x.textContent.trim())),
      ['Lihat resit|', 'Cetak resit|', 'Edit bayaran|', 'Padam bayaran|']);
    const atas = await page.locator('#muIsi .bayar-kad[open] .butang > *').evaluateAll((e) => e.map((x) => Math.round(x.getBoundingClientRect().top)));
    assert.strictEqual(new Set(atas).size, 1, 'butang mesti satu baris: ' + atas.join(','));
    assert.ok(/^Bapa$/.test((await page.locator('#muIsi .bayar-kad a.btn-ws').first().innerText()).trim()));
    const wa = decodeURIComponent(await page.locator('#muIsi .bayar-kad a.btn-ws').first().getAttribute('href'));
    assert.ok(/telah diterima/.test(wa) && /Jumlah: RM 500\.00/.test(wa) && /Baki terkini: RM 198\.00/.test(wa), wa);
  });
  await uji('no. rujukan berganda: amaran sebelum simpan', async () => {
    await tutup(page, 'modalMurid');
    await page.click('#ySenarai .org[data-kp="' + BALQIS + '"]');
    await page.click('#muIsi button:has-text("Rekod bayaran")');
    await page.fill('#bA_PIBG_SUMB', '170');
    await page.fill('#bRujukan', 'ruj1');
    await page.click('#btnSimpanBayar');
    await page.waitForSelector('#modalSah:not(.tersembunyi)');
    await xBolehTekan(page, 'modalSah');
    assert.ok(/sudah direkodkan untuk ADAM BIN ZAKI/.test(await teks(page, '#sahIsi')));
    await page.click('#sahBatal');
    assert.strictEqual(buku(AMINAH).sheets.Bayaran.d.length, 4);
    await page.fill('#bRujukan', 'RUJ2');
    await page.click('#btnSimpanBayar');
    await page.waitForSelector('#muIsi .bayar-kad');
    assert.strictEqual(buku(AMINAH).sheets.Bayaran.d.length, 5);
  });
  await uji('edit bayaran menggantikan amaun; padam ke Sampah', async () => {
    await page.click('#muIsi .bayar-kad button[aria-label="Edit bayaran"]');
    await page.waitForSelector('#modalBayar:not(.tersembunyi)');
    assert.strictEqual(await page.inputValue('#bA_PIBG_SUMB'), '170.00');
    await page.fill('#bA_PIBG_SUMB', '100');
    await page.click('#btnSimpanBayar');
    await page.waitForFunction(() => /RM 100\.00/.test(document.querySelector('#muIsi .bayar-kad').textContent));
    await page.click('#muIsi .bayar-kad button[aria-label="Padam bayaran"]');
    await page.click('#sahOk');
    await page.waitForFunction(() => !document.querySelector('#muIsi .bayar-kad'));
    await tutup(page, 'modalMurid');
    const s = await teks(page, '#yStat');
    assert.ok(/RM 500\.00\s*Dikutip/.test(s) && /RM 2,150\.00\s*Tertunggak/.test(s), s);
    // kotak setiap jenis yuran: Adam selesai YMA dan Sumbangan PIBG, Kecemerlangan masih berbaki
    assert.deepStrictEqual(await page.locator('#yStatYuran > div b').allInnerTexts(), ['1/3', '1/3', '0/3']);
    const kotak = await page.locator('#yStatYuran > div').evaluateAll((k) => k.map((x) => Math.round(x.getBoundingClientRect().top)));
    assert.strictEqual(new Set(kotak).size, 1, 'kotak yuran mesti satu baris');
    await tangkap(page, 'kelasku-03b-yuran-kotak');
  });
  await uji('jumlah dibayar mengikut jenis yuran: RM setiap yuran; yuran makan dipecahkan mengikut kadar (RM 3 × n murid, RM 1 × n murid)', async () => {
    // setakat ini hanya ADAM (kadar RM 1) yang membayar: YMA 278, Sumbangan PIBG 170, Kecemerlangan PIBG 52
    const baris = () => page.locator('#yKutipJadual tbody tr').evaluateAll((b) => b.map((x) => [x.className, x.dataset.kod || x.dataset.kadar, x.cells[0].innerText.replace(/\s+/g, ' ').trim(), x.cells[1].innerText.trim()]));
    assert.deepStrictEqual(await baris(), [
      ['ada-kadar', 'YMA', 'Yuran Makan Asrama (YMA) 1 daripada 3 murid telah membayar', 'RM 278.00'],
      ['sub-kadar', '3', 'RM 3 × 0 murid', '= RM 0.00'],
      ['sub-kadar akhir', '1', 'RM 1 × 1 murid', '= RM 278.00'],
      ['', 'PIBG_SUMB', 'Sumbangan PIBG 1 daripada 3 murid telah membayar', 'RM 170.00'],
      ['', 'PIBG_KEC', 'Kecemerlangan PIBG 1 daripada 3 murid telah membayar', 'RM 52.00']]);
    // jumlah di bawah = angka Dikutip
    assert.strictEqual((await teks(page, '#yKutipJadual tfoot')).replace(/\s+/g, ' ').trim(), 'Jumlah RM 500.00');
    // tajuk cukup besar untuk disentuh; senarai boleh dilipat dan kekal terlipat apabila tab dilukis semula
    const tajuk = await page.locator('#yKutip summary').boundingBox();
    assert.ok(tajuk.height >= 44, 'tinggi tajuk ' + tajuk.height);
    await page.click('#yKutip summary');
    await page.fill('#yCari', 'adam');
    assert.deepStrictEqual([await nampak(page, '#yKutipJadual'), await page.locator('#ySenarai .org').count()], [false, 1]);
    await page.fill('#yCari', '');
    await page.click('#yKutip summary');
    assert.strictEqual(await nampak(page, '#yKutipJadual'), true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tatal mendatar');
    await tangkap(page, 'kelasku-03c-yuran-jumlah-dibayar');
  });
  await uji('tapisan status dan carian', async () => {
    await page.click('#yTapis button[data-tapis="separa"]');
    assert.strictEqual(await page.locator('#ySenarai .org').count(), 1);
    await page.click('#yTapis button[data-tapis="semua"]');
    await page.fill('#yCari', 'chong');
    assert.strictEqual(await page.locator('#ySenarai .org').count(), 1);
    await page.fill('#yCari', '');
  });

  console.log('\n== Surat / MC ==');
  await uji('rekod surat dengan lampiran PDF', async () => {
    await page.click('.tab-modul button[data-tab="Surat"]');
    assert.ok(/^[A-Z][a-z]+ 20\d\d/.test(await teks(page, '#sBulan')));     // bulan semasa peranti
    await page.click('#btnTambahSurat');
    await page.click('#btnSimpanSurat');
    await page.waitForSelector('#mesej.ralat');
    await xBolehTekan(page, 'modalSurat');
    await page.selectOption('#suMurid', BALQIS);
    await page.fill('#suMula', '2026-03-01');
    await page.fill('#suAkhir', '2026-03-02');
    await page.click('#suJenis button[data-j="Surat ibu bapa"]');
    await page.fill('#suCatatan', 'Urusan keluarga');
    await page.setInputFiles('#suPilih', [{ name: 'surat.pdf', mimeType: 'application/pdf', buffer: Buffer.from(PDF_UJI, 'base64') }, { name: 'gambar.png', mimeType: 'image/png', buffer: PNG }]);
    await page.waitForFunction(() => document.querySelectorAll('#suFail .fail-dipilih').length === 2);
    await tangkap(page, 'kelasku-06-surat-borang');
    await page.click('#btnSimpanSurat');
    await page.waitForSelector('#sSenarai .org');
    assert.ok(/Mac 2026/.test(await teks(page, '#sBulan')));     // paparan melompat ke bulan surat itu
    const t = await teks(page, '#tabSurat');
    assert.ok(/BALQIS BINTI AZMAN/.test(t) && /2 hari/.test(t) && /2 lampiran/.test(t) && /Surat ibu bapa/.test(t), t);
    const sh = buku(AMINAH).sheets.Surat;
    assert.deepStrictEqual(JSON.parse(sh.d[1][sh.d[0].indexOf('Fail')]).map((f) => f.mime), ['application/pdf', 'image/jpeg']);
    await tangkap(page, 'kelasku-07-surat');
  });
  await uji('edit surat: lampiran PDF boleh dibuka; padam rekod', async () => {
    await page.click('#sSenarai .org');
    await page.waitForSelector('#modalSurat:not(.tersembunyi)');
    await page.click('#suFail button[aria-label="Lihat lampiran"]');
    await page.waitForSelector('#modalLampiran:not(.tersembunyi) a:has-text("Buka PDF")');
    await tutup(page, 'modalLampiran');
    await page.click('#btnCetakSurat');
    await page.waitForSelector('#modalCetak:not(.tersembunyi) #kertasResit .resit-cetak');
    const ks = await teks(page, '#kertasResit');
    assert.ok(/REKOD SURAT \/ MC KETIDAKHADIRAN/.test(ks) && /BALQIS BINTI AZMAN/.test(ks) && /\(2 hari\)/.test(ks) && /Pratonton surat/.test(await teks(page, '#ctTajuk')), ks);
    await page.click('#btnPdfResit');
    await page.waitForFunction(() => /^Surat MC/.test((document.getElementById('pautanPdf') || {}).download || ''));
    await tutup(page, 'modalLampiran'); await tutup(page, 'modalCetak');
    await page.click('#btnPadamSurat');
    await page.click('#sahOk');
    await page.waitForSelector('#sSenarai .kosong');
  });

  await uji('dua cara merekod surat: (1) senarai nama tab Yuran → Surat / MC → Tambah (murid sudah ditentukan; Ctrl+V melampirkan gambar; OCR mengisi tarikh, jenis dan catatan); (2) tab Surat → Tambah surat / MC → pilih murid', async () => {
    const ocrAsal = p.teksOcr;
    p.teksOcr = 'PEJABAT PENDIDIKAN DAERAH KUALA SELANGOR\nPerkara: Kejohanan Olahraga MSSD Kuala Selangor 2026.\nMurid: ADAM BIN ZAKI\nTarikh : 10/03/2026 hingga 12/03/2026\nTempat : Stadium Kuala Selangor';
    await page.click('.tab-modul button[data-tab="Yuran"]');
    await page.click('#ySenarai .org[data-kp="' + ADAM + '"]');
    await page.waitForSelector('#modalMurid:not(.tersembunyi)');
    // lalai: bahagian Yuran; Surat / MC ialah pilihan dengan bilangan surat murid itu
    assert.deepStrictEqual([await page.locator('#muSegmen button.on').getAttribute('data-b'), await nampak(page, '#muYuran'), await nampak(page, '#muSurat'), (await teks(page, '#muSegmen button[data-b="surat"]')).replace(/\s+/g, ' ').trim()], ['yuran', true, false, 'Surat / MC 0']);
    await page.click('#muSegmen button[data-b="surat"]');
    assert.deepStrictEqual([await nampak(page, '#muYuran'), await nampak(page, '#muSurat'), /Belum ada surat/.test(await teks(page, '#muSurat'))], [false, true, true]);
    await tangkap(page, 'kelasku-48-murid-surat');
    await page.click('#btnMuSurat');
    await page.waitForSelector('#modalSurat:not(.tersembunyi)');
    assert.deepStrictEqual([await teks(page, '#suTajuk'), await teks(page, '#suSiapa'), await nampak(page, '#suMuridKotak'), await page.inputValue('#suMurid')], ['Simpan Surat / MC', 'ADAM BIN ZAKI · 3 BERLIAN', false, ADAM]);
    // susunan gambar 1: tarikh → jenis → kotak muat naik (Pilih / ambil, Tampal) → catatan → Simpan surat
    const susun = await page.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return [y('#suMula') < y('#suJenis'), y('#suJenis') < y('#suZon'), y('#suZon') < y('#suCatatan'), document.getElementById('suZon').classList.contains('zon-muat'),
      !!document.getElementById('btnPilihSurat'), !!document.getElementById('btnTampalSurat'), document.getElementById('btnSimpanSurat').textContent.trim(), [...document.querySelectorAll('#suJenis button')].map((b) => b.textContent.trim()),
      document.querySelector('#modalSurat .kotak').scrollWidth <= document.querySelector('#modalSurat .kotak').clientWidth + 1]; });
    assert.deepStrictEqual(susun, [true, true, true, true, true, true, 'Simpan surat', ['Surat sakit / MC', 'Surat ibu bapa', 'Surat rasmi / pertandingan', 'Lain-lain'], true]);
    await tangkap(page, 'kelasku-49-borang-surat');
    // Ctrl+V: gambar surat dari papan klip menjadi lampiran dan dibaca
    await page.evaluate((b64) => { const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'surat.png', { type: 'image/png' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); }, PNG.toString('base64'));
    await page.waitForFunction(() => /Dibaca daripada surat/.test(document.getElementById('suOcr').textContent));
    assert.deepStrictEqual([await page.inputValue('#suMula'), await page.inputValue('#suAkhir'), (await teks(page, '#suJenis button.on')).trim()], ['2026-03-10', '2026-03-12', 'Surat rasmi / pertandingan']);
    const catatan = await page.inputValue('#suCatatan');
    assert.ok(/Kejohanan Olahraga MSSD Kuala Selangor 2026/.test(catatan) && /Tempat: Stadium Kuala Selangor/.test(catatan), catatan);
    assert.deepStrictEqual([await page.locator('#suFail .fail-dipilih').count(), await page.locator('#suZon.tambah-lagi').count(), await page.locator('#suZon.zon-muat').count()], [1, 1, 0]);
    await tangkap(page, 'kelasku-50-borang-surat-ocr');
    await page.click('#btnSimpanSurat');
    await page.waitForFunction(() => /Rekod surat disimpan/.test(document.getElementById('mesej').textContent));
    // kembali ke butiran murid, masih di bahagian Surat / MC, dengan rekod baharu itu
    assert.deepStrictEqual([await nampak(page, '#modalSurat'), await nampak(page, '#modalMurid'), await nampak(page, '#muSurat'), await page.locator('#muSurat .org').count(), (await teks(page, '#muSegmen button[data-b="surat"]')).replace(/\s+/g, ' ').trim()], [false, true, true, 1, 'Surat / MC 1']);
    assert.ok(/10 Mac 2026 hingga 12 Mac 2026/.test(await teks(page, '#muSurat .org')) && /3 hari/.test(await teks(page, '#muSurat .org')) && /1 lampiran/.test(await teks(page, '#muSurat .org')));
    await tutup(page, 'modalMurid');
    // cara 2: tab Surat → Tambah surat / MC → pilih murid; rekod cara 1 turut tersenarai di sini
    await page.click('.tab-modul button[data-tab="Surat"]');
    assert.ok(/ADAM BIN ZAKI/.test(await teks(page, '#sSenarai')));
    await page.click('#btnTambahSurat');
    await page.waitForSelector('#modalSurat:not(.tersembunyi)');
    assert.deepStrictEqual([await nampak(page, '#suMuridKotak'), await nampak(page, '#suSiapa'), await page.inputValue('#suMurid'), await page.locator('#suZon.zon-muat').count()], [true, false, '', 1]);
    await tutup(page, 'modalSurat');
    // buang rekod ujian ini supaya ujian seterusnya bermula dengan senarai kosong
    await page.click('#sSenarai .org');
    await page.waitForSelector('#modalSurat:not(.tersembunyi)');
    assert.deepStrictEqual([await teks(page, '#suTajuk'), await teks(page, '#suSiapa'), await nampak(page, '#suMuridKotak')], ['Edit surat / MC', 'ADAM BIN ZAKI · 3 BERLIAN', false]);
    await page.click('#btnPadamSurat');
    await page.click('#sahOk');
    await page.waitForSelector('#sSenarai .kosong');
    p.teksOcr = ocrAsal;
  });

  console.log('\n== Murid ==');
  await uji('butiran murid: isytihar penaja → murid Ditaja, tiada bayaran direkod; baki penaja = caj dan tidak dituntut daripada penjaga', async () => {
    await page.click('.tab-modul button[data-tab="Murid"]');
    assert.strictEqual(await page.locator('#mSenarai .org').count(), 3);
    await page.click('#mSenarai .org[data-kp="' + CHONG + '"]');
    await page.waitForSelector('#modalOrang:not(.tersembunyi)');
    assert.strictEqual(await page.inputValue('#oNamaBapa'), 'CHONG AH');
    await xBolehTekan(page, 'modalOrang');
    await page.fill('#oPenaja', 'Zakat');
    assert.ok(/menunggu bayaran penaja/.test(await teks(page, '#oNotaTaja')) && /Murid ditaja/.test(await teks(page, '#oNotaTaja')));
    await tangkap(page, 'kelasku-08-murid-borang', true);
    const sebelum = buku(AMINAH).sheets.Bayaran.d.length;
    await page.click('#btnSimpanOrang');
    await page.waitForSelector('#modalOrang.tersembunyi', { state: 'attached' });
    assert.ok(/^Butiran murid disimpan\.$/.test((await teks(page, '#mesej')).trim()), await teks(page, '#mesej'));
    assert.strictEqual(buku(AMINAH).sheets.Bayaran.d.length, sebelum);     // mengisytihar tidak merekod bayaran
    await page.click('.tab-modul button[data-tab="Yuran"]');
    assert.ok(/Ditaja \(1\)/.test(await teks(page, '#yTapis')));
    assert.ok(/RM 500\.00\s*Dikutip/.test(await teks(page, '#yStat')) && /RM 1,452\.00\s*Tertunggak/.test(await teks(page, '#yStat')), await teks(page, '#yStat'));
    assert.strictEqual((await teks(page, '#yPenaja')).replace(/\s+/g, ' ').trim(), 'Menunggu bayaran penaja · 1 murid RM 698.00');
    assert.ok(/RM 698\.00\s*Ditaja/.test(await teks(page, '#ySenarai .org[data-kp="' + CHONG + '"] .kanan')));
    // butiran yuran murid: bayar = 0, baki = caj (menunggu penaja); tiada butang peringatan kepada penjaga
    await page.click('#ySenarai .org[data-kp="' + CHONG + '"]');
    await page.waitForSelector('#modalMurid:not(.tersembunyi)');
    assert.deepStrictEqual(await page.locator('#muIsi .jadual-y tbody tr').evaluateAll((b) => b.map((x) => [...x.cells].slice(1).map((c) => c.textContent.trim()))),
      [['RM 278.00', 'RM 0.00', 'RM 278.00'], ['RM 170.00', 'RM 0.00', 'RM 170.00'], ['RM 250.00', 'RM 0.00', 'RM 250.00'], ['RM 698.00', 'RM 0.00', 'RM 698.00']]);
    assert.ok(/Ditaja · menunggu penaja/.test(await teks(page, '#muIsi .jadual-y')));
    assert.ok(/Baki penjaga RM 0\.00 · menunggu penaja RM 698\.00/.test((await teks(page, '#muBakiPenaja')).replace(/\s+/g, ' ')));
    assert.strictEqual(await page.locator('#muIsi a[data-ingat]').count(), 0);
    await tangkap(page, 'kelasku-08b-murid-ditaja', true);
    await tutup(page, 'modalMurid');
  });
  await uji('Murid ditaja → Isytihar murid: ramai murid diisytihar sekali gus tanpa membuka butiran murid; nama wajib; tukar penaja disahkan', async () => {
    await page.click('#btnPenaja');
    await page.waitForSelector('#modalPenaja:not(.tersembunyi)');
    await xBolehTekan(page, 'modalPenaja');
    // sudah ada baki penaja (CHONG) → popup dibuka terus pada langkah 2; langkah 1 dibuka dengan menekan segmennya
    assert.deepStrictEqual([await nampak(page, '#pnBayar'), await nampak(page, '#pnIsytihar')], [true, false]);
    await page.click('#pnSegmen button[data-b="isytihar"]');
    assert.deepStrictEqual(await page.locator('#pnSenarai label').evaluateAll((l) => l.map((x) => x.querySelector('small').textContent.replace(/^.*· /, ''))), ['tiada penaja', 'tiada penaja', 'ditaja: Zakat (semua yuran)']);
    assert.deepStrictEqual(await page.locator('#pnDitaja button').evaluateAll((b) => b.map((x) => x.dataset.k)), ['YMA', 'PIBG_SUMB', 'PIBG_KEC']);     // yuran aktif sahaja
    await page.click('#btnIsytiharPenaja');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/Isi nama penaja/.test(await teks(page, '#mesej')));
    await page.fill('#pnNama', 'Yayasan Sarawak');
    await page.click('#btnIsytiharPenaja');
    assert.ok(/Tanda sekurang-kurangnya seorang murid/.test(await teks(page, '#mesej')));
    // CHONG sudah ada penaja lain: pengesahan diminta; Batal = tiada perubahan
    await page.check('#pnSenarai input[value="' + CHONG + '"]');
    await page.click('#btnIsytiharPenaja');
    await page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/1 murid yang ditanda sudah ada penaja lain \(Zakat\)/.test(await teks(page, '#sahIsi')));
    await page.click('#sahBatal');
    assert.strictEqual(await page.evaluate((kp) => D.ikutKp[kp].penaja, CHONG), 'Zakat');
    await page.uncheck('#pnSenarai input[value="' + CHONG + '"]');
    await page.check('#pnSenarai input[value="' + BALQIS + '"]');
    await page.click('#pnDitaja button[data-k="YMA"]');
    await tangkap(page, 'kelasku-08c-penaja-isytihar', true);
    const bayaran = buku(AMINAH).sheets.Bayaran.d.length;
    await page.click('#btnIsytiharPenaja');
    await page.waitForFunction(() => /1 murid diisytihar ditaja oleh Yayasan Sarawak/.test(document.getElementById('mesej').textContent));
    const sh = buku(AMINAH).sheets.Murid, lajur = (n) => sh.d[0].indexOf(n), b = sh.d.find((r) => String(r[lajur('No KP')]) === BALQIS);
    assert.deepStrictEqual([b[lajur('Penaja')], b[lajur('Yuran Ditaja')], buku(AMINAH).sheets.Bayaran.d.length], ['Yayasan Sarawak', 'YMA', bayaran]);
    assert.ok(/ditaja: Yayasan Sarawak \(Yuran Makan Asrama \(YMA\)\)/.test(await teks(page, '#pnSenarai')) && await page.locator('#pnSenarai input:checked').count() === 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tatal mendatar');
  });
  await uji('Murid ditaja → Rekod bayaran penaja: satu slip untuk semua murid penaja itu; jumlah dipadankan; setiap yuran yang ditaja dibayar penuh', async () => {
    await page.click('#pnSegmen button[data-b="bayar"]');
    assert.deepStrictEqual(await page.locator('#pbPenaja option').allInnerTexts(), ['Yayasan Sarawak · 1 murid · RM 834.00', 'Zakat · 1 murid · RM 698.00']);
    await page.selectOption('#pbPenaja', 'Zakat');
    assert.deepStrictEqual(await page.locator('#pbYuran button').evaluateAll((b) => b.map((x) => x.dataset.k + (x.classList.contains('on') ? ' on' : ''))), ['YMA on', 'PIBG_SUMB on', 'PIBG_KEC on']);
    assert.strictEqual((await teks(page, '#pbSenarai')).replace(/\s+/g, ' ').trim(), 'CHONG WEI 3 BERLIAN · Yuran Makan Asrama (YMA) RM 278.00 · Sumbangan PIBG RM 170.00 · Kecemerlangan PIBG RM 250.00 RM 698.00');
    assert.strictEqual(await teks(page, '#pbJumlah'), 'Jumlah RM 698.00 · 1 murid');
    // slip untuk sebahagian yuran sahaja: buang satu yuran → jumlah berubah; tanda murid dibuang → RM 0.00
    await page.click('#pbYuran button[data-k="PIBG_KEC"]');
    assert.strictEqual(await teks(page, '#pbJumlah'), 'Jumlah RM 448.00 · 1 murid');
    await page.click('#pbYuran button[data-k="PIBG_KEC"]');
    await page.uncheck('#pbSenarai input[value="' + CHONG + '"]');
    assert.strictEqual(await teks(page, '#pbJumlah'), 'Jumlah RM 0.00 · 0 murid');
    await page.click('#btnSimpanPenaja');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/Tanda sekurang-kurangnya seorang murid/.test(await teks(page, '#mesej')));
    await page.check('#pbSenarai input[value="' + CHONG + '"]');
    await page.setInputFiles('#pbFail', { name: 'slip-zakat.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForSelector('#pbResit .fail-dipilih');
    await page.fill('#pbRujukan', 'SLIP-ZKT-1');
    await page.fill('#pbBank', 'BIMB');
    await tangkap(page, 'kelasku-08d-penaja-bayar', true);
    assert.ok(await page.evaluate(() => { const k = document.getElementById('btnSimpanPenaja').getBoundingClientRect(); return k.top >= 0 && k.bottom <= innerHeight; }), 'butang Rekod bayaran mesti dalam skrin');
    const sebelum = buku(AMINAH).sheets.Bayaran.d.length;
    await page.click('#btnSimpanPenaja');
    await page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/RM 698\.00 daripada Zakat direkod untuk 1 murid/.test((await teks(page, '#sahIsi')).replace(/\s+/g, ' ')));
    await page.click('#sahOk');
    await page.waitForFunction(() => /Bayaran penaja RM 698\.00 direkod untuk 1 murid/.test(document.getElementById('mesej').textContent));
    const sh = buku(AMINAH).sheets.Bayaran, lajur = (n) => sh.d[0].indexOf(n), baharu = sh.d.slice(sebelum);
    assert.deepStrictEqual(baharu.map((r) => [r[lajur('Nama')], r[lajur('Kod Yuran')], r[lajur('Amaun')], r[lajur('Kaedah')], r[lajur('No Rujukan')], r[lajur('Bank')], r[lajur('Catatan')]]), [
      ['CHONG WEI', 'YMA', 278, 'Tajaan', 'SLIP-ZKT-1', 'BIMB', 'Bayaran pukal penaja: Zakat'],
      ['CHONG WEI', 'PIBG_SUMB', 170, 'Tajaan', 'SLIP-ZKT-1', 'BIMB', 'Bayaran pukal penaja: Zakat'],
      ['CHONG WEI', 'PIBG_KEC', 250, 'Tajaan', 'SLIP-ZKT-1', 'BIMB', 'Bayaran pukal penaja: Zakat']]);
    assert.ok(baharu[0][lajur('Resit ID')] && new Set(baharu.map((r) => r[lajur('Resit ID')])).size === 1 && new Set(baharu.map((r) => r[lajur('ID')])).size === 1);
    // popup kekal terbuka kerana penaja lain masih berbaki; Zakat tidak lagi disenaraikan dan borang dikosongkan
    assert.deepStrictEqual([await page.locator('#pbPenaja option').allInnerTexts(), await page.inputValue('#pbRujukan'), await page.locator('#pbResit .fail-dipilih').count()], [['Yayasan Sarawak · 1 murid · RM 834.00'], '', 0]);
    await tutup(page, 'modalPenaja');
    // tab Yuran: bayar = caj, baki = 0 → CHONG selesai; amaun masuk Dikutip dan pecahan kadar RM 1
    const tapis = await teks(page, '#yTapis'), stat = await teks(page, '#yStat');
    assert.ok(/Ditaja \(0\)/.test(tapis) && /Selesai \(1\)/.test(tapis), tapis);
    assert.ok(/RM 1,198\.00\s*Dikutip/.test(stat), stat);
    assert.strictEqual((await teks(page, '#yKutipJadual tr[data-kadar="1"]')).replace(/\s+/g, ' ').trim(), 'RM 1 × 2 murid = RM 556.00');
    assert.strictEqual((await teks(page, '#yPenaja')).replace(/\s+/g, ' ').trim(), 'Menunggu bayaran penaja · 1 murid RM 834.00');
    await page.click('#ySenarai .org[data-kp="' + CHONG + '"]');
    await page.waitForSelector('#modalMurid:not(.tersembunyi)');
    const butiran = (await teks(page, '#muIsi')).replace(/\s+/g, ' ');
    assert.ok(/Selesai/.test(butiran) && /Ditaja · dibayar penaja/.test(butiran) && /Tajaan · BIMB · Ruj SLIP-ZKT-1 · Bayaran pukal penaja: Zakat/.test(butiran), butiran.slice(0, 700));
    assert.deepStrictEqual(await page.locator('#muIsi .jadual-y tr.jumlah td').evaluateAll((c) => c.slice(1).map((x) => x.textContent.trim())), ['RM 698.00', 'RM 698.00', 'RM 0.00']);
    assert.strictEqual(await page.locator('#muBakiPenaja').count(), 0);
    await page.click('#muIsi .bayar-kad summary');
    await page.click('#muIsi .bayar-kad button[aria-label="Lihat resit"]');     // slip pukal dilampirkan pada rekod murid
    await page.waitForSelector('#modalLampiran:not(.tersembunyi) #lIsi img');
    await tutup(page, 'modalLampiran');
    await tutup(page, 'modalMurid');
  });
  await uji('Murid ditaja → buang penaja daripada murid yang ditanda (pukal), dengan pengesahan', async () => {
    await page.click('#btnPenaja');
    await page.waitForSelector('#modalPenaja:not(.tersembunyi)');
    await page.click('#pnSegmen button[data-b="isytihar"]');
    await page.click('#btnBuangPenaja');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/Tanda murid yang penajanya hendak dibuang/.test(await teks(page, '#mesej')));
    await page.check('#pnSenarai input[value="' + BALQIS + '"]');
    await page.click('#btnBuangPenaja');
    await page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/Penaja dibuang daripada 1 murid/.test(await teks(page, '#sahIsi')));
    await page.click('#sahOk');
    await page.waitForFunction(() => /Penaja dibuang daripada 1 murid/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(await page.evaluate((kp) => D.ikutKp[kp].penaja, BALQIS), '');
    // Butiran murid: medan Penaja mencadangkan nama penaja yang sudah digunakan (ejaan sama dengan popup Murid ditaja)
    await tutup(page, 'modalPenaja');
    await page.evaluate((kp) => bukaOrang(kp), BALQIS);
    await page.waitForSelector('#modalOrang:not(.tersembunyi)');
    assert.deepStrictEqual([await page.getAttribute('#oPenaja', 'list'), await page.locator('#oPenajaAda option').evaluateAll((o) => o.map((x) => x.value)), await page.inputValue('#oPenaja')], ['oPenajaAda', ['Zakat'], '']);
    await tutup(page, 'modalOrang');
    await page.click('#btnPenaja');
    await page.waitForSelector('#modalPenaja:not(.tersembunyi)');
    // tiada lagi baki penaja: langkah 2 memaparkan makluman, bukan borang
    await page.click('#pnSegmen button[data-b="bayar"]');
    assert.deepStrictEqual([await nampak(page, '#pbBorang'), /semua bayaran penaja sudah direkod/.test(await teks(page, '#pbKosong'))], [false, true]);
    await tutup(page, 'modalPenaja');
    assert.strictEqual(await nampak(page, '#yPenaja'), false);
  });
  await uji('tambah murid manual: No. KP disahkan', async () => {
    await page.click('.tab-modul button[data-tab="Murid"]');
    await page.click('#tabMurid button:has-text("Tambah murid")');
    await page.fill('#oNama', 'hana binti idris');
    await page.fill('#oKp', '1234');
    await page.click('#btnSimpanOrang');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/12 digit/.test(await teks(page, '#mesej')));
    await page.fill('#oKp', '100909-10-9999');
    await page.click('#btnSimpanOrang');
    await page.waitForFunction(() => document.querySelectorAll('#mSenarai .org').length === 4);
    assert.ok(/HANA BINTI IDRIS/.test(await teks(page, '#mSenarai')));
  });
  await uji('segerak dari APDM memasukkan murid baharu', async () => {
    p.ssGuru.sheets.APDM.d.push([7, 'GHAZALI BIN AHMAD', '100707107777', 'LELAKI', 'TINGKATAN TIGA', 'BERLIAN', 'BERSEKOLAH', 'AHMAD', 'BAPA', '900', '0162223333', '', '', '', '']);
    await page.click('#tabMurid button:has-text("Segerak dari APDM")');
    await page.waitForFunction(() => document.querySelectorAll('#mSenarai .org').length === 5);
    assert.ok(/1 murid baharu/.test(await teks(page, '#mesej')));
    await tangkap(page, 'kelasku-09-murid');
  });

  console.log('\n== Tetapan ==');
  await uji('tambah jenis yuran dan simpan kadar', async () => {
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    assert.ok(/\/spreadsheets\/d\/.+#gid=\d+$/.test(await page.getAttribute('#pautanRingkasan', 'href')));     // pautan terus ke tab Ringkasan
    const rk = buku(AMINAH).sheets.Ringkasan.d;
    assert.deepStrictEqual([rk[1].slice(0, 6), rk.length - 2, rk.slice(2).find((r) => r[1] === 'ADAM BIN ZAKI').slice(-1)[0]], [['Bil', 'Nama', 'No KP', 'Kelas', 'Penaja', 'YMA Dikenakan'], 5, 'Separa']);
    assert.strictEqual(await page.locator('#tYuran .yuran-edit').count(), 4);
    await page.click('#tabTetapan button:has-text("Tambah yuran")');
    const baru = page.locator('#tYuran .yuran-edit').nth(4);
    await baru.locator('[data-k="kod"]').fill('koperasi');
    await baru.locator('[data-k="nama"]').fill('Yuran Koperasi');
    await baru.locator('[data-k="amaunL"]').fill('30');
    await baru.locator('[data-k="amaunP"]').fill('30');
    await page.click('#btnSimpanYuran');
    await page.waitForFunction(() => /Jenis yuran disimpan/.test(document.getElementById('mesej').textContent));
    const sh = buku(AMINAH).sheets.Yuran;
    assert.deepStrictEqual(sh.d.slice(1).map((r) => r[0]), ['YMA', 'PIBG_SUMB', 'PIBG_KEC', 'DOBI', 'KOPERASI']);
    await page.fill('#tHad', '3000');
    await page.click('#tabTetapan button:has-text("Simpan"):below(#tArahan)');
    await page.waitForFunction(() => /Tetapan disimpan/.test(document.getElementById('mesej').textContent));
    await page.click('.tab-modul button[data-tab="Yuran"]');
    // had 3000: Adam (3500) kini kadar biasa → 834 + 420 + 30 − 500 = 784
    await page.click('#ySenarai .org[data-kp="' + ADAM + '"]');
    assert.ok(/RM 784\.00/.test(await teks(page, '#muIsi')));
    await tutup(page, 'modalMurid');
  });
  await uji('sampah: pulihkan bayaran yang dipadam', async () => {
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    await page.click('#tabTetapan button:has-text("Pulihkan")');
    await page.waitForFunction(() => /Bayaran dipulihkan/.test(document.getElementById('mesej').textContent));
    assert.ok(/Sampah kosong/.test(await teks(page, '#tabTetapan')));
  });
  await uji('Import Kelasku lama tidak lagi ditawarkan (v3.9.1); rekod yang pernah diimport kekal dan berfungsi seperti rekod lain', async () => {
    const tetapan = await teks(page, '#tabTetapan');
    assert.ok(!/Import Kelasku lama|Kelasku lama/.test(tetapan), 'Tetapan masih menyebut Kelasku lama');
    assert.deepStrictEqual([await page.locator('#tLama').count(), await page.locator('#tEmelPelayan').count(), await page.evaluate(() => [typeof window.semakLama, typeof window.importLama])], [0, 0, ['undefined', 'undefined']]);
    await page.click('.tab-modul button[data-tab="Panduan"]');
    assert.ok(!/Kelasku lama/.test(await page.locator('#pIsi').evaluate((x) => x.textContent)));
    // rekod yang diimport sebelum v3.9.1 (di sini disalin terus melalui pelayan, seperti yang dilakukan oleh import dahulu)
    const lama = isiLama(p, AMINAH);
    const h = await page.evaluate((url) => run('importLama', url, ['3 BERLIAN']).then((d) => { terima(d); return d.hasilImport; }), 'https://docs.google.com/spreadsheets/d/' + lama.getId() + '/edit');
    assert.deepStrictEqual([h.murid, h.muridKemas, h.bayaran, h.surat, h.lampiran], [1, 2, 2, 1, 2]);
    await page.click('.tab-modul button[data-tab="Yuran"]');
    await page.click('#ySenarai .org[data-kp="' + ADAM + '"]');
    const t = await teks(page, '#muIsi');
    assert.ok(/Penaja: ZAKAT/.test(t) && /RUJ001/.test(t) && /Yuran Koperasi/.test(t), t);
    // kad bayaran dilipat: butang hanya muncul selepas kad ditekan
    const kadLama = page.locator('#muIsi .bayar-kad:has-text("RUJ001")');
    assert.strictEqual(await kadLama.locator('button[aria-label="Edit bayaran"]').isVisible(), false);
    await kadLama.locator('summary').click();
    assert.strictEqual(await kadLama.locator('a.btn-ws').first().isVisible(), true);
    await page.click('#muIsi .bayar-kad:has-text("RUJ001") button[aria-label="Lihat resit"]');
    await page.waitForSelector('#modalLampiran:not(.tersembunyi) #lIsi img');
    await tutup(page, 'modalLampiran'); await tutup(page, 'modalMurid');
  });
  await uji('tukar kelas daripada senarai APDM', async () => {
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    await page.click('#btnTukarKelas');
    await page.waitForSelector('#tKelasPilih button');
    await page.click('#tKelasPilih button[data-k="3 INTAN"]');
    await page.click('#tabTetapan button:has-text("Simpan kelas")');
    await page.waitForFunction(() => /Kelas dikemas kini/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual(ruang(AMINAH).kelas, ['3 BERLIAN', '3 INTAN']);
    await page.click('.tab-modul button[data-tab="Yuran"]');
    assert.strictEqual(await page.locator('#yKelas button').count(), 3);
    await tangkap(page, 'kelasku-11-dua-kelas', true);
  });
  await uji('panduan dipaparkan', async () => {
    await page.click('.tab-modul button[data-tab="Panduan"]');
    assert.ok(await page.locator('#pIsi details').count() >= 7);
    await tangkap(page, 'kelasku-12-panduan');
  });

  console.log('\n== Peringkat 2 ==');
  p.jam = null;     // jam sebenar: "peringatan terakhir" dibandingkan dengan tarikh peranti
  await page.context().route(/wa\.me/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>WhatsApp tiruan</body></html>' }));
  await uji('baca resit automatik (OCR): jumlah, rujukan dan bank diisi, amaun diagih', async () => {
    p.teksOcr = 'Maybank2u\nSuccessful\nReference ID\n1234567890\nTransaction date\n01 Mar 2026 10:15:22\nAmount\nRM 448.00\nDuitNow Transfer';
    await page.click('.tab-modul button[data-tab="Yuran"]');
    await page.click('#yKelas button[data-kelas="3 INTAN"]');
    await page.click('#ySenarai .org');
    await page.click('#muIsi button:has-text("Rekod bayaran")');
    // Tampal: papan klip tanpa gambar (atau tidak dibenarkan) → mesej, borang tidak berubah
    await page.click('#btnTampalResit');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/papan klip/i.test(await teks(page, '#mesej')) && await page.locator('#bZon').count() === 1, await teks(page, '#mesej'));
    // seret fail ke zon muat naik: sama seperti Pilih / ambil (resit dibaca secara automatik)
    await page.evaluate((b64) => {
      const bait = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), dt = new DataTransfer();
      dt.items.add(new File([bait], 'resit-seret.png', { type: 'image/png' }));
      document.getElementById('bZon').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, PNG.toString('base64'));
    await page.waitForSelector('#bResit .fail-dipilih');
    await page.waitForFunction(() => /Dibaca daripada resit/.test(document.getElementById('bOcr').textContent));
    assert.deepStrictEqual([await page.inputValue('#bJumlah'), await page.inputValue('#bTarikh'), await page.inputValue('#bBank')], ['448.00', '2026-03-01', 'Maybank']);
    assert.ok(/1234567890/.test(await page.inputValue('#bRujukan')));
    assert.ok(/Jumlah diagih: RM 448\.00/.test(await teks(page, '#bJumlahItem')));
    assert.strictEqual(await page.isChecked('#bS_YMA'), true);     // yuran yang diagih daripada resit bertanda
    // medan yang diisi daripada resit berwarna; warna hilang apabila guru mengubah medan itu
    assert.deepStrictEqual(await page.locator('#modalBayar .dari-ocr').evaluateAll((e) => e.map((x) => x.id).sort()), ['bA_YMA', 'bBank', 'bJumlah', 'bKaedah', 'bRujukan', 'bTarikh']);
    assert.notStrictEqual(await page.locator('#bBank').evaluate((e) => getComputedStyle(e).backgroundColor), await page.locator('#bCatatan').evaluate((e) => getComputedStyle(e).backgroundColor));
    await page.fill('#bBank', 'Maybank');
    assert.strictEqual(await page.locator('#bBank.dari-ocr').count(), 0);
    // medan resit berada di atas sekali, sebelum tarikh
    assert.ok(await page.evaluate(() => document.getElementById('bResit').getBoundingClientRect().top < document.getElementById('bTarikh').getBoundingClientRect().top));
    await tangkap(page, 'kelasku-15-ocr', true);
    await page.click('#btnSimpanBayar');
    await page.waitForSelector('#muIsi .bayar-kad');
  });
  await uji('resit PDF dan penyata PDF dijana untuk dimuat turun / dikongsi', async () => {
    // butang Cetak → pratonton resit penerimaan dengan lampiran resit pembayaran
    await page.click('#muIsi .bayar-kad button[aria-label="Cetak resit"]');
    await page.waitForSelector('#modalCetak:not(.tersembunyi) #kertasResit .resit-cetak');
    const kertas = await teks(page, '#kertasResit');
    assert.ok(/RESIT PENERIMAAN BAYARAN YURAN 2026/.test(kertas) && /DANIA BINTI ISA/.test(kertas) && /Ringgit Malaysia empat ratus empat puluh lapan sahaja/.test(kertas) && /Lampiran: Resit pembayaran/.test(kertas), kertas);
    assert.ok(/^data:image\/jpeg/.test(await page.getAttribute('#kertasResit img', 'src')));
    await tangkap(page, 'kelasku-16a-pratonton-resit');
    await xBolehTekan(page, 'modalCetak');
    // semasa mencetak hanya kertas resit yang keluar
    await page.emulateMedia({ media: 'print' });
    assert.deepStrictEqual([await nampak(page, 'header'), await nampak(page, '#modalMurid'), await nampak(page, '#btnCetakResit'), await nampak(page, '#kertasResit .resit-cetak')], [false, false, false, true]);
    await page.emulateMedia({ media: 'screen' });
    await page.click('#btnPdfResit');
    await page.waitForSelector('#modalLampiran:not(.tersembunyi) #pautanPdf');
    await xBolehTekan(page, 'modalLampiran');
    assert.ok(/^Resit B\d+ - DANIA BINTI ISA\.pdf$/.test(await page.getAttribute('#pautanPdf', 'download')));
    await tutup(page, 'modalLampiran'); await tutup(page, 'modalCetak');
    assert.strictEqual(await page.evaluate(() => document.body.classList.contains('cetak-resit')), false);
    await page.click('#muIsi button:has-text("Penyata PDF")');
    await page.waitForFunction(() => /^Penyata Yuran/.test((document.getElementById('pautanPdf') || {}).download || ''));
    const isi = await page.evaluate(async () => (await (await fetch(document.getElementById('pautanPdf').href)).text()));
    assert.ok(/^%PDF/.test(isi) && /DANIA BINTI ISA/.test(isi) && /RM 448\.00/.test(isi));
    await tangkap(page, 'kelasku-16-pdf');
    await tutup(page, 'modalLampiran'); await tutup(page, 'modalMurid');
  });
  await uji('peringatan pukal: senarai murid berbaki, klik WhatsApp ditanda dan dilangkau selepas itu', async () => {
    await page.click('#yKelas button[data-kelas=""]');
    await page.click('#btnPukal');
    await page.waitForSelector('#modalPukal:not(.tersembunyi) #pkIsi .bayar-kad');
    await xBolehTekan(page, 'modalPukal');
    const bil = await page.locator('#pkIsi .bayar-kad').count();
    assert.ok(bil >= 4, 'bil ' + bil);
    await tangkap(page, 'kelasku-17-pukal', true);
    const kp = await page.locator('#pkIsi .bayar-kad').first().getAttribute('data-kp');
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.locator('#pkIsi .bayar-kad a.btn-ws').first().click()]);
    await pop.close();
    await page.waitForSelector('#pkIsi .bayar-kad[data-kp="' + kp + '"] .cip.selesai');
    await page.waitForFunction((k) => !!D.ikutKp[k].ingat, kp);
    const sh = buku(AMINAH).sheets.Murid, baris = sh.d.find((r) => String(r[0]) === kp);
    assert.ok(baris[sh.d[0].indexOf('Peringatan Terakhir')] instanceof Date);
    await tutup(page, 'modalPukal');
    await page.click('#btnPukal');
    assert.strictEqual(await page.locator('#pkIsi .bayar-kad').count(), bil - 1);
    await tutup(page, 'modalPukal');
  });
  await uji('ambilan: tambah dalam Tetapan, pilih pada murid, caj berubah', async () => {
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    await page.click('#tabTetapan button:has-text("Tambah ambilan")');
    await page.fill('#tAmbilan [data-k="hari"]', '100');
    await page.click('#btnSimpanAmbilan');
    await page.waitForFunction(() => /Ambilan disimpan/.test(document.getElementById('mesej').textContent));
    await page.click('.tab-modul button[data-tab="Murid"]');
    await page.click('#mSenarai .org[data-kp="100707107777"]');
    await page.selectOption('#oAmbilan', 'A2');
    await page.click('#btnSimpanOrang');
    await page.waitForSelector('#modalOrang.tersembunyi', { state: 'attached' });
    await page.click('.tab-modul button[data-tab="Yuran"]');
    await page.click('#ySenarai .org[data-kp="100707107777"]');
    assert.ok(/× 100 hari/.test(await teks(page, '#muIsi')));
    await tutup(page, 'modalMurid');
  });
  await uji('rakan guru: tambah dengan emel; emel luar ditolak', async () => {
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    await page.fill('#tRakan', 'orang@gmail.com');
    await page.click('#tabTetapan button:has-text("Tambah rakan guru")');
    await page.waitForSelector('#mesej.ralat');
    assert.ok(/tiada dalam senarai guru/.test(await teks(page, '#mesej')));
    await page.fill('#tRakan', BADRUL);
    await page.click('#tabTetapan button:has-text("Tambah rakan guru")');
    await page.waitForFunction(() => /Rakan guru ditambah/.test(document.getElementById('mesej').textContent));
    assert.ok(/BADRUL BIN HASSAN/.test(await teks(page, '#tabTetapan')));
    await tangkap(page, 'kelasku-18-tetapan2', true);
  });

  await uji('surat dibaca automatik (OCR): tarikh, jenis dan catatan diisi dan berwarna', async () => {
    p.teksOcr = 'KLINIK KESIHATAN KUALA SELANGOR\nSIJIL CUTI SAKIT\nNama: BALQIS BINTI AZMAN\ndiberi cuti sakit selama 2 hari\ndari 03/03/2026 hingga 04/03/2026\nDiagnosis: demam selesema\nDr. Ahmad';
    const dok = await PDFDocument.create(), hal = dok.addPage([300, 200]);
    hal.drawText('SIJIL CUTI SAKIT', { x: 30, y: 150, size: 18, font: await dok.embedFont(StandardFonts.Helvetica) });
    const pdfSebenar = Buffer.from(await dok.save());
    await page.click('.tab-modul button[data-tab="Surat"]');
    await page.click('#btnTambahSurat');
    await page.selectOption('#suMurid', BALQIS);
    await page.setInputFiles('#suPilih', [{ name: 'mc.png', mimeType: 'image/png', buffer: PNG }, { name: 'mc.pdf', mimeType: 'application/pdf', buffer: pdfSebenar }]);
    await page.waitForFunction(() => /Dibaca daripada surat/.test(document.getElementById('suOcr').textContent));
    assert.deepStrictEqual([await page.inputValue('#suMula'), await page.inputValue('#suAkhir'), (await teks(page, '#suJenis button.on')).trim()], ['2026-03-03', '2026-03-04', 'Surat sakit / MC']);
    assert.ok(/KLINIK KESIHATAN/i.test(await page.inputValue('#suCatatan')) && !/tidak dijumpai/.test(await teks(page, '#suOcr')));
    assert.deepStrictEqual(await page.locator('#modalSurat .dari-ocr').evaluateAll((e) => e.map((x) => x.id || x.dataset.j).sort()), ['Surat sakit / MC', 'suAkhir', 'suCatatan', 'suMula']);
    await tangkap(page, 'kelasku-20-ocr-surat');
    await page.click('#btnSimpanSurat');
    await page.waitForSelector('#modalSurat.tersembunyi', { state: 'attached' });
  });
  await uji('lampiran PDF ditukar kepada gambar halaman dalam pratonton cetakan dan dalam PDF yang dimuat turun', async () => {
    await page.click('#sSenarai .org:has-text("BALQIS BINTI AZMAN")');
    await page.click('#btnCetakSurat');
    await page.waitForSelector('#kertasResit[data-siap="1"]', { timeout: 20000 });
    const src = await page.locator('#kertasResit [data-lampiran] img').evaluateAll((g) => g.map((x) => x.src.slice(0, 22) + '|' + (x.naturalWidth > 200)));
    assert.deepStrictEqual(src, ['data:image/jpeg;base64|false', 'data:image/jpeg;base64|true']);     // gambar asal 1 px; halaman PDF dilukis sebagai gambar
    await tangkap(page, 'kelasku-21-pdf-jadi-gambar');
    await page.click('#btnPdfResit');
    await page.waitForFunction(() => /^Surat MC/.test((document.getElementById('pautanPdf') || {}).download || ''));
    const isi = await page.evaluate(async () => (await (await fetch(document.getElementById('pautanPdf').href)).text()));
    assert.deepStrictEqual([isi.split('<img ').length - 1, /Lampiran asal dalam format PDF/.test(isi)], [2, false]);
    await tutup(page, 'modalLampiran'); await tutup(page, 'modalCetak'); await tutup(page, 'modalSurat');
  });
  await uji('tambah murid pukal dan no. telefon pukal dengan menampal teks', async () => {
    await page.click('.tab-modul button[data-tab="Murid"]');
    const asal = await page.locator('#mSenarai .org').count();
    await page.click('#btnPukalMurid');
    await xBolehTekan(page, 'modalTampal');
    await page.fill('#tpTeks', 'Bil\tNama\tNo KP\n1\tkamal bin lokman\t101212101212\tL\n2\tADAM BIN ZAKI\t' + ADAM + '\tL\n3\tlina binti musa\t101313-10-1313\tP');
    await page.click('#btnTampal');
    await page.waitForFunction(() => /2 murid ditambah/.test(document.getElementById('tpHasil').textContent));
    assert.ok(/ADAM BIN ZAKI \(sudah wujud\)/.test(await teks(page, '#tpHasil')));
    await tangkap(page, 'kelasku-22-pukal-murid');
    await tutup(page, 'modalTampal');
    assert.strictEqual(await page.locator('#mSenarai .org').count(), asal + 2);
    await page.click('#btnPukalTel');
    assert.strictEqual(await nampak(page, '#tpKelasBhg'), false);
    await page.fill('#tpTeks', '101212101212\t012-777 8888\nLINA BINTI MUSA, 0139990000, 149990000');
    await page.click('#btnTampal');
    await page.waitForFunction(() => /2 murid dikemas kini/.test(document.getElementById('tpHasil').textContent));
    assert.deepStrictEqual(await page.evaluate(() => [D.ikutKp['101212101212'].tel, D.ikutKp['101313101313'].tel, D.ikutKp['101313101313'].tel2]), ['0127778888', '0139990000', '0149990000']);
    await tutup(page, 'modalTampal');
  });

  await uji('peringatan pukal gaya giliran: langkau, hantar, berhenti dan ringkasan', async () => {
    await page.click('.tab-modul button[data-tab="Yuran"]');
    await page.click('#btnPukal');
    await page.click('#btnGiliran');
    await page.waitForSelector('#pkHantar');
    const tajuk1 = await teks(page, '#pkTajuk'), n = Number(/\/ (\d+)/.exec(tajuk1)[1]);
    assert.ok(/^Mesej 1 \/ \d+$/.test(tajuk1) && n >= 3, tajuk1);
    assert.ok(/Jumlah baki/.test(await page.locator('#pkIsi details').evaluate((d) => d.textContent)));     // pratonton mesej peribadi
    await tangkap(page, 'kelasku-23-giliran');
    await page.click('#pkLangkau');
    assert.ok(new RegExp('^Mesej 2 / ' + n + '$').test(await teks(page, '#pkTajuk')));
    const kp = await page.getAttribute('#pkHantar', 'data-ingat');
    assert.ok(/wa\.me\/60\d+\?text=/.test(await page.getAttribute('#pkHantar', 'href')));
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.click('#pkHantar')]);
    await pop.close();
    await page.waitForFunction((x) => /^Mesej 3 \//.test(document.getElementById('pkTajuk').textContent) && !!D.ikutKp[x].ingat, kp);
    await page.click('#pkBerhenti');
    const ringkas = await teks(page, '#pkIsi');
    assert.ok(/1 mesej dihantar/.test(ringkas) && /1 dilangkau/.test(ringkas) && new RegExp((n - 2) + ' belum dihantar').test(ringkas), ringkas);
    await page.click('#pkKeSenarai');
    await page.waitForSelector('#btnGiliran');
    await tutup(page, 'modalPukal');
  });
  await uji('rekod surat sedia ada: makluman terima kepada penjaga melalui WhatsApp', async () => {
    await page.click('.tab-modul button[data-tab="Surat"]');
    await page.click('#sSenarai .org:has-text("BALQIS BINTI AZMAN")');
    await page.waitForSelector('#suWa a.btn-ws');
    const wa = await page.locator('#suWa a.btn-ws').evaluateAll((a) => a.map((x) => x.textContent.trim() + '|' + decodeURIComponent(x.href)));
    assert.ok(wa.length >= 1 && /^Maklum terima · Bapa\|https:\/\/wa\.me\/60/.test(wa[0]) && /Surat sakit \/ MC bagi \*BALQIS BINTI AZMAN\*/.test(wa[0]) && /3 Mac 2026 hingga 4 Mac 2026 telah diterima dan disimpan/.test(wa[0]), wa[0]);
    await tutup(page, 'modalSurat');
    await page.click('#btnTambahSurat');
    assert.strictEqual(await page.locator('#suWa a').count(), 0);     // rekod baharu belum ada apa-apa untuk dimaklumkan
    await tutup(page, 'modalSurat');
  });
  await uji('tetapkan ambilan untuk beberapa murid sekali gus', async () => {
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    await page.click('#btnTetapAmbilan');
    await xBolehTekan(page, 'modalAmbilan');
    await page.click('#btnSimpanTetapAmbilan');
    await page.waitForSelector('#mesej.ralat');
    await page.check('#amSenarai input[value="101212101212"]');
    await page.check('#amSenarai input[value="101313101313"]');
    assert.strictEqual(await page.inputValue('#amPilih'), 'A2');
    await tangkap(page, 'kelasku-24-ambilan-pukal');
    await page.click('#btnSimpanTetapAmbilan');
    await page.waitForFunction(() => /2 murid ditetapkan/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual(await page.evaluate(() => [D.ikutKp['101212101212'].ambilan, D.ikutKp['101313101313'].ambilan, bilHari(D.ikutKp['101212101212'], D.yuran[0])]), ['A2', 'A2', 100]);
  });

  await uji('import murid daripada fail APDM: pilih fail, pilih kelas, import', async () => {
    p.failApdm = p.ssGuru.sheets.APDM.d.concat([[9, 'IRFAN BIN SALLEH', '100919101919', 'LELAKI', 'TINGKATAN TIGA', 'INTAN', 'BERSEKOLAH', 'SALLEH', 'BAPA', '2500', '0165550000', '', '', '', '']]);
    await page.click('.tab-modul button[data-tab="Murid"]');
    const asal = await page.locator('#mSenarai .org').count();
    await page.click('#btnPukalMurid');
    await page.setInputFiles('#tpFail', { name: 'Senarai Murid APDM.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('fail tiruan') });
    await page.waitForSelector('#tpFailKelas button');
    assert.deepStrictEqual(await page.locator('#tpFailKelas button.on').evaluateAll((b) => b.map((x) => x.dataset.k)), ['3 BERLIAN', '3 INTAN']);
    await tangkap(page, 'kelasku-25-import-fail');
    await page.click('#btnImportFail');
    await page.waitForFunction(() => /1 murid ditambah/.test(document.getElementById('tpHasil').textContent));
    await tutup(page, 'modalTampal');
    assert.strictEqual(await page.locator('#mSenarai .org').count(), asal + 1);
    assert.ok(/IRFAN BIN SALLEH/.test(await teks(page, '#mSenarai')));
  });
  await uji('pautan penyata untuk ibu bapa: cipta, hantar, dikemas kini sendiri, tarik balik', async () => {
    const KAMAL = '101212101212';
    await page.click('.tab-modul button[data-tab="Yuran"]');
    await page.click('#ySenarai .org[data-kp="' + KAMAL + '"]');
    await page.click('#btnPenyata');
    await page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/boleh dibuka oleh sesiapa yang ada pautannya/.test(await teks(page, '#sahIsi')));
    await page.click('#sahOk');
    await page.waitForSelector('#modalLampiran:not(.tersembunyi) #pyUrl');
    const url = (await teks(page, '#pyUrl')).trim();
    assert.ok(/^https:\/\/drive\.google\.com\/file\/d\/\w+\/view$/.test(url), url);
    const fail = p.drive.fail.get(url.split('/')[5]);
    assert.deepStrictEqual([fail.awam, p.drive.folder.get(fail.folder).nama], [true, 'Penyata']);
    assert.ok(decodeURIComponent(await page.getAttribute('#lIsi a.btn-ws', 'href')).indexOf(url) > 0);
    await tangkap(page, 'kelasku-26-pautan-penyata');
    await tutup(page, 'modalLampiran');
    assert.ok(/Pautan penyata \(aktif\)/.test(await teks(page, '#btnPenyata')));
    assert.ok(decodeURIComponent(await page.getAttribute('#muIsi a.btn-ws[data-ingat]', 'href')).indexOf('Penyata yuran terkini:\n' + url) > 0);
    // bayaran baharu → fail penyata dikemas kini, pautan sama
    await page.click('#muIsi button:has-text("Rekod bayaran")');
    await page.fill('#bA_PIBG_SUMB', '50');
    await page.click('#btnSimpanBayar');
    await page.waitForSelector('#muIsi .bayar-kad');
    assert.strictEqual(fail.bilKemas, 1);
    await page.click('#btnPenyata');
    await page.waitForSelector('#btnBatalPenyata');
    assert.strictEqual((await teks(page, '#pyUrl')).trim(), url);
    await page.click('#btnBatalPenyata');
    await page.click('#sahOk');
    await page.waitForFunction(() => /ditarik balik/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual([fail.dibuang, /Pautan penyata untuk ibu bapa/.test(await teks(page, '#btnPenyata'))], [true, true]);
    await tutup(page, 'modalMurid');
  });

  await uji('butang Kembali telefon menutup popup teratas sahaja, tidak meninggalkan Kelasku', async () => {
    await page.click('.tab-modul button[data-tab="Yuran"]');
    await page.click('#ySenarai .org[data-kp="' + ADAM + '"]');
    await page.waitForSelector('#modalMurid:not(.tersembunyi)');
    await page.click('#muIsi button:has-text("Rekod bayaran")');
    await page.waitForSelector('#modalBayar:not(.tersembunyi)');
    await page.goBack();
    await page.waitForSelector('#modalBayar.tersembunyi', { state: 'attached' });
    assert.deepStrictEqual([await nampak(page, '#modalMurid'), /\/kelasku\/$/.test(page.url())], [true, true]);
    // tutup dengan butang x, buka popup lain serta-merta, kemudian Kembali: popup baharu itu yang ditutup
    await page.evaluate(() => { tutupModal('modalMurid'); bukaPukal(); });
    await page.waitForTimeout(150);
    await page.goBack();
    await page.waitForSelector('#modalPukal.tersembunyi', { state: 'attached' });
    assert.deepStrictEqual([await nampak(page, '#vApp'), /\/kelasku\/$/.test(page.url()), await page.evaluate(() => document.body.classList.contains('ada-modal'))], [true, true, false]);
  });
  await uji('padam kekal dari Sampah dan log perubahan', async () => {
    await page.click('#ySenarai .org[data-kp="' + ADAM + '"]');
    const kad = page.locator('#muIsi .bayar-kad:has-text("RUJ1")');
    await kad.locator('summary').click();
    await kad.locator('button[aria-label="Padam bayaran"]').click();
    await page.click('#sahOk');
    await page.waitForFunction(() => !/RUJ1/.test(document.getElementById('muIsi').textContent));
    await page.click('#muIsi button:has-text("Log")');
    await page.waitForSelector('#modalLog:not(.tersembunyi) .log-baris');
    await xBolehTekan(page, 'modalLog');
    assert.ok(/Log: ADAM BIN ZAKI/.test(await teks(page, '#lgTajuk')) && /PADAM BAYARAN/.test(await teks(page, '#lgIsi')));
    await tutup(page, 'modalLog'); await tutup(page, 'modalMurid');
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    const dalamSampah = page.locator('#tabTetapan .bayar-kad:has-text("ADAM BIN ZAKI") button:has-text("Padam kekal")');
    assert.strictEqual(await dalamSampah.count(), 1);
    await dalamSampah.click();
    await page.click('#sahOk');
    await page.waitForFunction(() => /dipadam kekal/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(await dalamSampah.count(), 0);
    await page.click('#btnLog');
    await page.waitForSelector('#modalLog:not(.tersembunyi) .log-baris');
    assert.ok(/PADAM KEKAL BAYARAN · ADAM BIN ZAKI/.test(await teks(page, '#lgIsi')));
    await tangkap(page, 'kelasku-19-log');
    await tutup(page, 'modalLog');
  });

  console.log('\n== Akaun lain ==');
  await uji('emel kusess guru yang sama membuka rekod yang sama', async () => {
    await page.click('#btnKeluar');
    await page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.strictEqual(await page.locator('#ySenarai .org').count(), 0);
    await logGoogle(page, AMINAH2);
    await page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.ok(await page.locator('#ySenarai .org').count() >= 6);
  });
  await uji('rakan guru membuka kelas yang dikongsi; urusan ruang tidak ditawarkan kepadanya', async () => {
    await page.click('#btnKeluar');
    await page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(page, BADRUL);
    await page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.ok(await page.locator('#ySenarai .org').count() >= 6);
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    const t = await teks(page, '#tabTetapan');
    assert.ok(/Anda rakan guru bagi kelas ini/.test(t) && /AMINAH BINTI ALI/.test(t), t.slice(0, 300));
    assert.deepStrictEqual([await page.locator('#btnTukarKelas').count(), await page.locator('#btnTahun').count(), await page.locator('#tRakan').count(), await page.locator('#tLama').count()], [0, 0, 0, 0]);
  });
  await uji('rakan guru menyediakan ruang sendiri dan boleh bertukar antara dua ruang', async () => {
    await page.click('#tabTetapan button:has-text("Sediakan Kelasku saya sendiri")');
    await page.waitForSelector('#vSedia:not(.tersembunyi)');
    assert.ok(/BADRUL BIN HASSAN/.test(await teks(page, '#sdSiapa')));
    // satu kelas, satu ruang: kelas Aminah ditanda "Sudah diambil", tidak boleh dipilih, dan pelayan menolaknya juga
    const diambil = await page.locator('#sdKelas button.diambil').evaluateAll((b) => b.map((x) => x.dataset.diambil));
    assert.deepStrictEqual([diambil.slice().sort(), await page.locator('#sdKelas button[data-k]').evaluateAll((b) => b.map((x) => x.dataset.k))], [ruang(AMINAH).kelas.slice().sort(), ['4 BERLIAN']]);
    assert.ok(/Sudah diambil: AMINAH BINTI ALI/.test(await teks(page, '#sdKelas')) && /Rakan guru/.test(await teks(page, '#sdDiambil')));
    await page.click('#sdKelas button.diambil >> nth=0', { force: true });     // aria-disabled: Playwright menunggu kecuali dipaksa; pengguna sebenar boleh menekannya
    await page.waitForFunction(() => /sudah direkod dalam Kelasku oleh AMINAH BINTI ALI/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(await page.locator('#sdKelas button.on').count(), 0);
    await page.click('#btnSedia');
    await page.waitForFunction(() => /Pilih kelas/.test(document.getElementById('mesej').textContent));
    const tolakPelayan = await page.evaluate((k) => run('sediaRuang', { kelas: [k] }).then(() => 'DIBENARKAN', (e) => e.message), diambil[0]);
    assert.ok(/^Kelas ini sudah direkod dalam Kelasku oleh guru lain: .*AMINAH BINTI ALI/.test(tolakPelayan) && !p.props.has('KL_E_' + BADRUL), tolakPelayan);
    const lebarSd = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(lebarSd[0] <= lebarSd[1], 'skrin Sediakan melimpah: ' + JSON.stringify(lebarSd));
    await tangkap(page, 'kelasku-38-kelas-diambil', true);
    await page.click('#sdKelas button[data-k="4 BERLIAN"]');
    await page.click('#btnSedia');
    await page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.strictEqual(await page.locator('#ySenarai .org').count(), 1);
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    // Tukar kelas dalam ruang sendiri: kelas sendiri terpilih, kelas guru lain ditanda
    await page.click('#btnTukarKelas');
    await page.waitForSelector('#tKelasPilih button');
    assert.deepStrictEqual([await page.locator('#tKelasPilih button.on').evaluateAll((b) => b.map((x) => x.dataset.k)), (await page.locator('#tKelasPilih button.diambil').evaluateAll((b) => b.map((x) => x.dataset.diambil))).sort()],
      [['4 BERLIAN'], ruang(AMINAH).kelas.slice().sort()]);
    await page.locator('#tKelasPilih').scrollIntoViewIfNeeded();
    await tangkap(page, 'kelasku-38b-tukar-kelas-diambil');
    assert.strictEqual(await page.locator('#tRuangPilih button').count(), 2);
    await page.click('#tRuangPilih button:not(.on)');
    await page.waitForFunction(() => document.querySelectorAll('#ySenarai .org').length >= 6);
    assert.ok(/3 BERLIAN/.test(await teks(page, '#subTajuk')));
  });

  console.log('\n== Desktop ==');
  const d = await konteks({ viewport: { width: 1280, height: 900 } });
  await uji('paparan desktop', async () => {
    await d.page.goto(asas + '/kelasku/');
    await d.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(d.page, AMINAH);
    await d.page.waitForSelector('#vApp:not(.tersembunyi)');
    await tangkap(d.page, 'kelasku-13-desktop');
    await d.page.click('.tab-modul button[data-tab="Tetapan"]');
    await tangkap(d.page, 'kelasku-14-tetapan', true);
  });
  await uji('mula tahun baharu: rekod diarkibkan, kelas baharu daripada APDM', async () => {
    const ssLama = ruang(AMINAH).ss;
    // kunci tahun: selagi admin belum membuka 2027, butang tiada dan pelayan menolak panggilan terus
    assert.deepStrictEqual([await d.page.locator('#btnTahun').count(), await d.page.locator('#tahunDikunci').isVisible()], [0, true]);
    assert.ok(/Tahun 2027 belum dibuka/.test(await d.page.locator('#tahunDikunci').innerText()));
    const dikunci = await d.page.evaluate(() => run('mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] }).then(() => 'DIBENARKAN', (e) => e.message));
    assert.ok(/Admin MyKUSESS belum membuka tahun 2027/.test(dikunci) && ruang(AMINAH).ss === ssLama, dikunci);
    await d.page.locator('#tahunDikunci').scrollIntoViewIfNeeded();
    await tangkap(d.page, 'kelasku-14b-tahun-dikunci');
    p.props.set('KL_ADMIN', JSON.stringify({ tahun: '2027' }));                       // admin membuka tahun 2027 (antara mukanya diuji di bawah)
    await d.page.click('#btnSegar');
    await d.page.waitForSelector('#vApp:not(.tersembunyi)');
    await d.page.click('.tab-modul button[data-tab="Tetapan"]');
    assert.deepStrictEqual([await d.page.locator('#tahunDikunci').count(), await d.page.locator('#btnTahun').isVisible()], [0, true]);
    await d.page.click('#btnTahun');
    await d.page.waitForSelector('#tTahunKelas button');
    await d.page.click('#tTahunKelas button[data-k="4 BERLIAN"]');
    await d.page.click('#tTahunBaharu button:has-text("Mula tahun 2027")');
    await d.page.waitForSelector('#modalSah:not(.tersembunyi)');
    await d.page.click('#sahOk');
    await d.page.waitForFunction(() => /Tahun 2027 dimulakan/.test(document.getElementById('mesej').textContent));
    assert.ok(/4 BERLIAN · 2027/.test(await d.page.locator('#subTajuk').innerText()));
    assert.ok(/Arkib 2026/.test(await d.page.locator('#tabTetapan').innerText()));
    assert.deepStrictEqual([ruang(AMINAH).ss !== ssLama, p.buku.get(ssLama).sheets.Bayaran.d.length > 3, buku(AMINAH).sheets.Bayaran.d.length], [true, true, 1]);
    await d.page.click('.tab-modul button[data-tab="Yuran"]');
    assert.strictEqual(await d.page.locator('#ySenarai .org').count(), 1);
  });
  await uji('rekod tahun lama dilihat dalam app (baca sahaja) dan kembali ke tahun semasa', async () => {
    await d.page.click('.tab-modul button[data-tab="Tetapan"]');
    await d.page.click('#tabTetapan button[data-tahun="2026"]');
    await d.page.waitForSelector('#jalurArkib .banner');
    assert.ok(/2026/.test(await d.page.locator('#subTajuk').innerText()) && /rekod tahun 2026/.test(await d.page.locator('#jalurArkib').innerText()));
    assert.ok(await d.page.locator('#ySenarai .org').count() >= 6);
    assert.deepStrictEqual([await d.page.evaluate(() => document.body.classList.contains('mod-arkib')), await d.page.locator('#btnPukal').isVisible()], [true, false]);
    await d.page.click('#ySenarai .org[data-kp="' + ADAM + '"]');
    await d.page.waitForSelector('#modalMurid:not(.tersembunyi)');
    assert.deepStrictEqual([await d.page.locator('#muIsi button:has-text("Rekod bayaran")').isVisible(), await d.page.locator('#btnPenyata').isVisible(), await d.page.locator('#muIsi .jadual-y').isVisible()], [false, false, true]);
    await tangkap(d.page, 'kelasku-27-arkib');
    await d.page.evaluate(() => tutupModal('modalMurid'));
    // percubaan menulis ditolak oleh pelayan juga
    const ralat2 = await d.page.evaluate(() => run('simpanTetapan', { tahun: '2026' }).then(() => '', (e) => e.message));
    assert.ok(/arkib dan hanya boleh dilihat/.test(ralat2), ralat2);
    await d.page.click('.tab-modul button[data-tab="Tetapan"]');
    assert.ok(/Rekod tahun 2026/.test(await d.page.locator('#tabTetapan').innerText()) && await d.page.locator('#btnTahun').count() === 0);
    await d.page.click('#jalurArkib button');
    await d.page.waitForFunction(() => /4 BERLIAN · 2027/.test(document.getElementById('subTajuk').textContent));
    assert.deepStrictEqual([await d.page.locator('#jalurArkib .banner').count(), await d.page.evaluate(() => document.body.classList.contains('mod-arkib')), await d.page.locator('#btnPukal').isVisible()], [0, false, true]);
  });
  console.log('\n== Tab Admin: laporan semua kelas dan tetapan admin ==');
  const ADMIN = 'ibrahim.kadri@kusess.edu.my', ADMIN_DELIMA = 'g-03355699@moe-dl.edu.my';
  const a = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const siap = (pg) => pg.waitForFunction(() => !LP.memuat && !!LP.data);
  const tiadaLimpahan = async (pg, nama) => {
    const lebar = await pg.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('#vAdmin .kad')].filter((k) => k.offsetParent).map((k) => Math.round(k.getBoundingClientRect().right))]);
    assert.ok(lebar[0] <= lebar[1] && lebar.slice(2).every((x) => x <= lebar[1]), nama + ': ' + JSON.stringify(lebar));
  };
  await uji('guru biasa: tiada tab Admin, tiada butang admin, dan pelayan menolak panggilan terus', async () => {
    assert.deepStrictEqual([await d.page.locator('#tabBtnAdmin').isVisible(), await d.page.locator('#btnTAdmin').count(), await d.page.locator('#vAdmin').isVisible()], [false, 0, false]);
    await d.page.click('.tab-modul button[data-tab="Panduan"]');
    const pd = await d.page.locator('#pIsi').evaluate((x) => x.textContent);
    assert.ok(/boleh melihat laporan ringkas setiap kelas/.test(pd) && !/Tab Admin: laporan dan tetapan|Tab Laporan: laporan semua kelas/.test(pd), pd.slice(0, 300));
    const ralat2 = await d.page.evaluate(() => Promise.all(['laporanYuran', 'tetapanAdmin', 'simpanTetapanAdmin', 'senaraiRuang'].map((f) => run(f, {}).then(() => 'DIBENARKAN', (e) => e.message))));
    assert.ok(ralat2.every((x) => /Hanya admin MyKUSESS/.test(x)), JSON.stringify(ralat2));
  });
  await uji('admin tanpa ruang sendiri (log masuk dengan ID DELIMa): butang Admin pada skrin Sediakan membuka laporan', async () => {
    await a.page.goto(asas + '/kelasku/');
    await a.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(a.page, ADMIN_DELIMA);
    await a.page.waitForSelector('#vSedia:not(.tersembunyi)');
    assert.ok(await a.page.locator('#btnSdAdmin').isVisible() && /Admin Kelasku/.test(await teks(a.page, '#btnSdAdmin')));
    await a.page.click('#btnSdAdmin');
    await a.page.waitForSelector('#lpStat');
    await siap(a.page);
    assert.deepStrictEqual([await nampak(a.page, '#vAdmin'), await nampak(a.page, '#vSedia'), await nampak(a.page, '#btnSegar'), await nampak(a.page, '#adBahagian'), await teks(a.page, '#adTajuk')], [true, false, true, true, 'Admin Kelasku']);     // muat semula kepala laman kini berfungsi dalam Admin juga
  });
  await uji('laporan Yuran ikut kelas: bilangan sepadan dengan rekod guru; tiada nama murid, No. KP atau emel guru', async () => {
    const kelas = await a.page.locator('#lpSenarai details.lp-kelas').evaluateAll((s) => s.map((x) => x.dataset.kelas));
    assert.ok(kelas.length >= 2, JSON.stringify(kelas));
    const [jumlah, selesai] = await a.page.evaluate(() => [LP.data.ruang.reduce((s, r) => s + r.baris.reduce((t, b) => t + b.murid, 0), 0), LP.data.ruang.reduce((s, r) => s + r.baris.reduce((t, b) => t + b.selesai + b.taja, 0), 0)]);
    assert.ok(new RegExp('^' + selesai + '/' + jumlah + '\\s').test(await teks(a.page, '#lpStat')), await teks(a.page, '#lpStat'));
    assert.strictEqual(jumlah, [AMINAH, BADRUL].reduce((s, e) => s + buku(e).sheets.Murid.d.length - 1, 0));
    const semua = await teks(a.page, '#vAdmin');
    ['ADAM', 'BALQIS', 'CHONG', ADAM, BALQIS, AMINAH, BADRUL].forEach((x) => assert.ok(semua.indexOf(x) < 0, 'laporan mengandungi ' + x));
    assert.ok(/AMINAH BINTI ALI/.test(semua) && /BADRUL BIN HASSAN/.test(semua) && /setakat/.test(await teks(a.page, '#lpMasa')));
    const pertama = a.page.locator('#lpSenarai details.lp-kelas:not(.tiada)').first();
    await pertama.locator('summary').click();
    assert.deepStrictEqual((await pertama.locator('.isi .cip').allInnerTexts()).map((x) => x.replace(/\s*\d+$/, '')), ['Selesai', 'Ditaja', 'Separa', 'Belum bayar']);
    assert.ok(await pertama.locator('.isi .stat-yuran > div').count() >= 1 && /Dikemas kini/.test(await pertama.locator('.isi').innerText()));
    await a.page.click('#lpSusun button[data-susun="rendah"]');
    const nombor = (await a.page.locator('#lpSenarai details.lp-kelas:not(.tiada) .kira small').allInnerTexts()).map((x) => parseInt(x, 10));
    assert.deepStrictEqual(nombor, nombor.slice().sort((x, y) => x - y));
    await a.page.click('#lpSusun button[data-susun="kelas"]');
    await tiadaLimpahan(a.page, 'ikut kelas');
    await tangkap(a.page, 'kelasku-28-admin-kelas', true);
  });
  await uji('laporan Ikut jenis yuran: x/y murid selesai setiap jenis yuran = jumlah daripada setiap kelas; pecahan kelas dalam butiran', async () => {
    await a.page.click('#lpJenis button[data-jenis="yuran"]');
    const kad = a.page.locator('#lpSenarai details.lp-kelas');
    const dijangka = await a.page.evaluate(() => {
      const peta = {};
      LP.data.ruang.forEach((r) => r.baris.forEach((b) => b.yuran.forEach((y) => { const g = peta[y.nama.toUpperCase()] = peta[y.nama.toUpperCase()] || [y.nama, 0, 0]; g[1] += y.siap; g[2] += b.murid; })));
      return Object.values(peta).map((g) => [g[0], g[1] + '/' + g[2]]);
    });
    assert.deepStrictEqual(await kad.evaluateAll((s) => s.map((x) => [x.dataset.yuran, x.querySelector('.kira b').textContent])), dijangka);
    assert.ok(dijangka.length >= 3 && !(await nampak(a.page, '#lpSusun')));
    await kad.first().locator('summary').click();
    assert.deepStrictEqual((await kad.first().locator('.isi .cip').allInnerTexts()).map((x) => x.replace(/\s*\d+$/, '')), ['Bayar penuh', 'Ditaja', 'Separa', 'Belum bayar']);
    assert.ok(await kad.first().locator('.isi .lp-wang tbody tr').count() >= 1 && /Dikutip/.test(await kad.first().locator('.isi').innerText()));
    await tiadaLimpahan(a.page, 'ikut jenis yuran');
    await tangkap(a.page, 'kelasku-29-admin-yuran', true);
  });
  await uji('laporan Kutipan (RM): jumlah dikutip dan tertunggak sekolah = jumlah setiap kelas; susunan tertunggak tertinggi', async () => {
    await a.page.click('#lpJenis button[data-jenis="kutipan"]');
    const [bayar, baki] = await a.page.evaluate(() => ['bayar', 'baki'].map((k) => LP.data.ruang.reduce((s, r) => s + r.baris.reduce((t, b) => t + b[k], 0), 0)));
    const stat = await teks(a.page, '#lpStat');
    assert.ok(stat.indexOf('RM ' + Math.round(bayar).toLocaleString('en-MY')) >= 0 && stat.indexOf('RM ' + Math.round(baki).toLocaleString('en-MY')) >= 0 && baki > 0, stat);
    assert.ok(await a.page.locator('#lpWangYuran tbody tr').count() >= 3);
    await a.page.click('#lpSusun button[data-susun="tinggi"]');
    const tunggak = await a.page.locator('#lpSenarai details.lp-kelas:not(.tiada) .kira small').evaluateAll((s) => s.map((x) => Number((x.textContent.match(/RM ([\d,]+)/) || [0, '0'])[1].replace(/,/g, ''))));
    assert.deepStrictEqual(tunggak, tunggak.slice().sort((x, y) => y - x));
    await a.page.locator('#lpSenarai details.lp-kelas:not(.tiada) summary').first().click();
    // yuran ikut kadar harian dipecahkan mengikut kadar: jumlah pecahan = jumlah dikutip yuran itu; setiap kelas dan jadual cetakan turut memaparkannya
    const pecah = await a.page.evaluate(() => { const y = agregatLaporan(LP.data).yuran.find((x) => x.kadar.length); return y ? { bayar: y.bayar, jumlah: y.kadar.reduce((s, q) => s + q.bayar, 0), kadar: y.kadar } : null; });
    assert.ok(pecah && Math.abs(pecah.bayar - pecah.jumlah) < 0.005 && pecah.kadar.length >= 1, JSON.stringify(pecah));
    assert.deepStrictEqual(await a.page.locator('#lpWangYuran tr.sub-kadar').evaluateAll((b) => b.map((x) => x.cells[0].innerText.trim())),
      pecah.kadar.map((q) => 'RM ' + q.k + ' × ' + q.bil + ' murid'));
    assert.ok(await a.page.locator('#lpSenarai details.lp-kelas[open] .isi tr.sub-kadar').count() >= 1);
    assert.strictEqual(await a.page.locator('#lpJadual tfoot tr.sub-kadar').count(), pecah.kadar.length);
    assert.ok(/RM 3 × n murid/.test(await teks(a.page, '#lpMasa')));
    await tiadaLimpahan(a.page, 'kutipan');
    await tangkap(a.page, 'kelasku-30-admin-kutipan', true);
  });
  await uji('laporan Penggunaan: bilangan guru yang menggunakan Kelasku, kelas ada rekod, resit dan surat direkod', async () => {
    await a.page.click('#lpJenis button[data-jenis="guna"]');
    const [bilRuang, jumlahGuru, resit] = await a.page.evaluate(() => [LP.data.ruang.length, LP.data.jumlahGuru, LP.data.ruang.reduce((s, r) => s + r.guna.resit, 0)]);
    const stat = await teks(a.page, '#lpStat');
    assert.ok(new RegExp('^' + bilRuang + '\\s').test(stat) && stat.indexOf('daripada ' + jumlahGuru + ' guru') >= 0 && /Aktif 30 hari lalu/.test(stat), stat);
    assert.ok(new RegExp('Resit direkod\\s*' + resit).test(await teks(a.page, '#lpGunaButir')), await teks(a.page, '#lpGunaButir'));
    assert.strictEqual(await a.page.locator('#lpSenarai details.lp-kelas').count(), bilRuang);
    await a.page.locator('#lpSenarai details.lp-kelas summary').first().click();
    assert.ok(/Mula menggunakan/.test(await a.page.locator('#lpSenarai details.lp-kelas .isi').first().innerText()));
    await tiadaLimpahan(a.page, 'penggunaan');
    await tangkap(a.page, 'kelasku-31-admin-guna', true);
  });
  await uji('cetakan: setiap laporan ada jadual sendiri; butang, pilihan laporan dan senarai kad disorok', async () => {
    await a.page.emulateMedia({ media: 'print' });
    const kepala = {};
    for (const j of ['kelas', 'yuran', 'kutipan', 'guna']) {
      await a.page.evaluate((x) => tukarLaporan(x), j);
      kepala[j] = (await a.page.locator('#lpJadual thead th').allInnerTexts()).join('|');
      assert.deepStrictEqual([await nampak(a.page, '#lpJadual'), await nampak(a.page, '#lpSenaraiKad'), await nampak(a.page, '#btnLpCetak'), await nampak(a.page, '#lpJenis'), await nampak(a.page, '#lpCetakTajuk')], [true, false, false, false, true], j);
      assert.ok(await a.page.locator('#lpJadual tbody tr').count() >= 2 && await a.page.locator('#lpJadual tfoot tr').count() >= 1, j);
    }
    assert.ok(/^Kelas\|Guru kelas\|Murid\|Selesai/.test(kepala.kelas) && /Yuran Makan Asrama/.test(kepala.yuran) && /Dikutip \(RM\)\|Tertunggak \(RM\)/.test(kepala.kutipan) && /^Guru\|Kelas\|Mula/.test(kepala.guna), JSON.stringify(kepala));
    assert.ok(/Penggunaan Kelasku oleh guru · setakat/.test(await teks(a.page, '#lpCetakTajuk')));
    await a.page.emulateMedia({ media: 'screen' });
    await a.page.evaluate(() => tukarLaporan('kelas'));
    assert.deepStrictEqual([await nampak(a.page, '#lpJadual'), await nampak(a.page, '#lpSenaraiKad')], [false, true]);
  });
  await uji('kelas yang direkod oleh dua guru bagi tahun yang sama: amaran di atas laporan dan cip "berganda"; tahun berlainan tidak ditanda', async () => {
    // Aminah: 4 BERLIAN (2027); Badrul: 4 BERLIAN (rekod 2026) → bukan pertindihan
    assert.deepStrictEqual([await a.page.locator('#lpGanda').count(), await a.page.locator('#lpSenarai .cip.ganda').count()], [0, 0]);
    const tt = buku(BADRUL).sheets.Tetapan, iNilai = tt.d[0].indexOf('Nilai'), barisTahun = tt.d.find((r) => r[0] === 'TAHUN'), asalTahun = barisTahun[iNilai];
    barisTahun[iNilai] = '2027';                                   // kedua-dua guru kini merekod 4 BERLIAN bagi 2027
    await a.page.click('#btnLpSemula');
    await a.page.waitForFunction(() => !LP.memuat && !!document.getElementById('lpGanda'));
    const amaran = await teks(a.page, '#lpGanda');
    assert.ok(/1 kelas direkod oleh lebih daripada seorang guru/.test(amaran) && /4 BERLIAN: /.test(amaran) && /AMINAH BINTI ALI/.test(amaran) && /BADRUL BIN HASSAN/.test(amaran) && /Tukar kelas/.test(amaran), amaran);
    assert.deepStrictEqual(await a.page.locator('#lpSenarai details.lp-kelas:has(.cip.ganda)').evaluateAll((s) => s.map((x) => x.dataset.kelas)), ['4 BERLIAN', '4 BERLIAN']);
    assert.strictEqual(await a.page.locator('#lpJadual tbody tr:has-text("(berganda)")').count(), 2);     // jadual cetakan
    await tiadaLimpahan(a.page, 'amaran berganda');
    await tangkap(a.page, 'kelasku-39-admin-berganda', true);
    for (const [jenis, bil] of [['kutipan', 2], ['guna', 2], ['yuran', 0]]) {
      await a.page.click('#lpJenis button[data-jenis="' + jenis + '"]');
      assert.deepStrictEqual([jenis, await a.page.locator('#lpGanda').count(), await a.page.locator('#lpSenarai .cip.ganda').count()], [jenis, 1, bil]);
    }
    await a.page.click('#lpJenis button[data-jenis="kelas"]');
    barisTahun[iNilai] = asalTahun;
    await a.page.click('#btnLpSemula');
    await a.page.waitForFunction(() => !LP.memuat && !document.getElementById('lpGanda'));
  });
  await uji('Kira semula: semua kelas dibaca semula daripada Sheet; panggilan disambung selagi ada yang tertunda; Kembali memulangkan ke skrin asal', async () => {
    // seorang guru mengubah kelas murid terus dalam Sheet: hanya Kira semula yang mengesannya
    const ss = buku(BADRUL), iKelas = ss.sheets.Murid.d[0].indexOf('Kelas'), asalKelas = ss.sheets.Murid.d[1][iKelas];
    ss.sheets.Murid.d[1][iKelas] = '5 UJI';
    // jawapan pertama melaporkan satu ruang tertunda, supaya gelung sambungan diuji
    await a.page.evaluate(() => {
      const asal = window.__runAsal = window.run; window.__panggilLaporan = [];
      window.run = async (fn, ...arg) => {
        const j = await asal(fn, ...arg);
        if (fn !== 'laporanYuran') return j;
        window.__panggilLaporan.push(arg[0]);
        if (window.__panggilLaporan.length === 1) { j.tertunda = 1; j.ruang[j.ruang.length - 1].menunggu = true; }
        return j;
      };
    });
    panggilan.length = 0;
    await a.page.click('#btnLpSemula');
    await a.page.waitForFunction(() => window.__panggilLaporan.length >= 2 && !LP.memuat);
    const hujah = await a.page.evaluate(() => window.__panggilLaporan);
    assert.deepStrictEqual([hujah.length, hujah[0], typeof hujah[1], hujah[1] > 0, panggilan.filter((f) => f === 'laporanYuran').length], [2, true, 'number', true, 2]);
    assert.ok((await a.page.locator('#lpSenarai details.lp-kelas').evaluateAll((s) => s.map((x) => x.dataset.kelas))).indexOf('5 UJI') >= 0);
    assert.deepStrictEqual([await a.page.locator('#lpMaju').count(), await a.page.locator('#lpRalat').count(), await a.page.locator('#btnLpSemula').isEnabled()], [0, 0, true]);
    ss.sheets.Murid.d[1][iKelas] = asalKelas;
    await a.page.evaluate(() => { window.run = window.__runAsal; delete window.__panggilLaporan; });
    await a.page.click('#btnLpSemula');
    await siap(a.page);
    await a.page.click('#btnLpKembali');
    assert.deepStrictEqual([await nampak(a.page, '#vSedia'), await nampak(a.page, '#vAdmin')], [true, false]);
  });
  await uji('ralat pelayan: mesej dan butang Cuba lagi; laporan terdahulu kekal di skrin', async () => {
    await a.page.click('#btnSdAdmin');
    await siap(a.page);
    await a.page.route('**/__api', (r) => r.fulfill({ status: 500, body: 'x' }), { times: 1 });
    await a.page.click('#btnLpSemula');
    await a.page.waitForSelector('#lpRalat');
    assert.ok(/sibuk/.test(await teks(a.page, '#lpRalat')) && await nampak(a.page, '#lpStat'));
    await a.page.click('#lpRalat button');
    await a.page.waitForFunction(() => !LP.memuat && !document.getElementById('lpRalat'));
  });
  await uji('Tetapan admin → Akses laporan: tambah guru dengan emel, emel luar ditolak, buang dengan pengesahan', async () => {
    await a.page.click('#adBahagian button[data-b="tetapan"]');
    await a.page.waitForSelector('#adAkses');
    assert.deepStrictEqual([await nampak(a.page, '#adLaporan'), await nampak(a.page, '#btnLpSemula'), await nampak(a.page, '#btnLpCetak'), await a.page.locator('#adPelapor .bayar-kad').count()], [false, false, false, 0]);
    await a.page.fill('#adEmel', LUAR);
    await a.page.click('#btnAdTambah');
    await a.page.waitForFunction(() => /tiada dalam senarai guru sekolah/.test(document.getElementById('mesej').textContent));
    await a.page.fill('#adEmel', AMINAH2);
    await a.page.click('#btnAdTambah');
    await a.page.waitForSelector('#adPelapor .bayar-kad');
    assert.ok(/AMINAH BINTI ALI/.test(await teks(a.page, '#adPelapor')) && /dikemas kini/.test(await teks(a.page, '#adKemas')));
    assert.deepStrictEqual(JSON.parse(p.props.get('KL_ADMIN')).pelapor, [AMINAH2]);
    await tiadaLimpahan(a.page, 'tetapan admin');
    await tangkap(a.page, 'kelasku-32-admin-tetapan', true);
  });
  await uji('guru yang dibenarkan: tab bernama Laporan, laporan dipaparkan, tiada bahagian Tetapan, dan tetapan admin ditolak pelayan', async () => {
    const g = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await g.page.goto(asas + '/kelasku/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(g.page, AMINAH);
    await g.page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.deepStrictEqual([await nampak(g.page, '#tabBtnAdmin'), await teks(g.page, '#tabBtnAdmin')], [true, 'Laporan']);
    const tab = await g.page.evaluate(() => [...document.querySelectorAll('.tab-modul button')].filter((b) => b.offsetParent).map((b) => { const k = b.getBoundingClientRect(); return [Math.round(k.right), b.scrollWidth <= b.clientWidth + 1]; }));
    assert.ok(tab.length === 7 && tab.every((x) => x[0] <= 390 && x[1]), JSON.stringify(tab));     // 5 tab + MOEIS + Admin / Laporan
    await g.page.click('#tabBtnAdmin');
    await g.page.waitForSelector('#lpStat');
    await siap(g.page);
    assert.deepStrictEqual([await teks(g.page, '#adTajuk'), await nampak(g.page, '#adBahagian'), await g.page.locator('#lpSenarai details.lp-kelas').count() >= 2], ['Laporan semua kelas', false, true]);
    await g.page.evaluate(() => tukarBahagian('tetapan'));
    assert.deepStrictEqual([await nampak(g.page, '#adTetapan'), await nampak(g.page, '#adLaporan')], [false, true]);
    const tolak2 = await g.page.evaluate(() => Promise.all(['tetapanAdmin', 'simpanTetapanAdmin', 'senaraiRuang'].map((f) => run(f, { pelapor: [] }).then(() => 'DIBENARKAN', (e) => e.message))));
    assert.ok(tolak2.every((x) => /Hanya admin MyKUSESS/.test(x)), JSON.stringify(tolak2));
    await g.page.click('#btnLpKembali');
    await g.page.click('.tab-modul button[data-tab="Tetapan"]');
    assert.strictEqual(await g.page.locator('#btnTAdmin').count(), 0);
    await g.page.click('.tab-modul button[data-tab="Panduan"]');
    const pd = await g.page.locator('#pIsi').evaluate((x) => x.textContent);
    assert.ok(/Tab Laporan: laporan semua kelas/.test(pd) && !/Akses laporan/.test(pd));
    assert.deepStrictEqual(g.ralat, []);
    await g.ctx.close();
    // akses dibuang oleh admin
    await a.page.click('#adPelapor button.padam');
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => !document.querySelector('#adPelapor .bayar-kad'));
    assert.deepStrictEqual(JSON.parse(p.props.get('KL_ADMIN')).pelapor, []);
  });
  await uji('Tetapan admin → Tahun persekolahan: kunci semula dan buka tahun baharu dengan pengesahan', async () => {
    assert.ok(/dibuka: 2027/.test(await teks(a.page, '#adTahun h2')) && await a.page.locator('#btnAdBukaTahun').count() === 0);      // 2028 belum boleh dibuka dalam tahun kalendar 2026
    await a.page.click('#btnAdKunciTahun');
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    await a.page.click('#sahOk');
    await a.page.waitForSelector('#btnAdBukaTahun');
    assert.deepStrictEqual([JSON.parse(p.props.get('KL_ADMIN')).tahun, /dibuka: 2026/.test(await teks(a.page, '#adTahun h2')), /Tahun 2027 dikunci/.test(await teks(a.page, '#adTahun')), await a.page.locator('#btnAdKunciTahun').count()], ['2026', true, true, 0]);
    await a.page.locator('#adTahun').scrollIntoViewIfNeeded();
    await tangkap(a.page, 'kelasku-32b-admin-tahun');
    await a.page.click('#btnAdBukaTahun');
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/tab APDM sudah mengandungi murid dan kelas tahun 2027/.test(await teks(a.page, '#modalSah')));
    await a.page.click('#sahBatal');                                                 // batal: tiada perubahan
    assert.strictEqual(JSON.parse(p.props.get('KL_ADMIN')).tahun, '2026');
    await a.page.click('#btnAdBukaTahun');
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => /Tahun 2027 dibuka/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual([JSON.parse(p.props.get('KL_ADMIN')).tahun, JSON.parse(p.props.get('KL_ADMIN')).pelapor, /dibuka: 2027/.test(await teks(a.page, '#adTahun h2'))], ['2027', [], true]);
  });
  await uji('Tetapan admin → kadar dan jenis yuran permulaan: disimpan dan dipakai oleh guru yang baru menyediakan Kelasku', async () => {
    await a.page.fill('#adHad', '6000');
    await a.page.fill('#adRendah', '2');
    await a.page.fill('#adBiasa', '4');
    await a.page.fill('#adArahan', 'Bayar melalui pejabat sekolah.');
    await a.page.click('#btnAdLalai');
    await a.page.waitForFunction(() => /Kadar permulaan disimpan/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(await a.page.locator('#adYuran .yuran-edit').count(), 4);
    // buang DOBI (yuran keempat), ubah bilangan hari YMA, tambah satu yuran baharu
    await a.page.click('#adYuran .yuran-edit >> nth=3 >> button[aria-label="Buang yuran"]');
    await a.page.click('#adYuran .yuran-edit >> nth=0 >> summary');
    await a.page.fill('#adYuran .yuran-edit >> nth=0 >> [data-k="hari"]', '190');
    await a.page.click('#adYuranKad button:has-text("Tambah yuran")');
    const baharu = a.page.locator('#adYuran .yuran-edit').last();
    await baharu.locator('[data-k="kod"]').fill('koop');
    await baharu.locator('[data-k="nama"]').fill('Yuran Koperasi');
    await baharu.locator('[data-k="amaunL"]').fill('15');
    await baharu.locator('[data-k="amaunP"]').fill('15');
    await tangkap(a.page, 'kelasku-33-admin-yuran-permulaan', true);
    await a.page.click('#btnAdYuran');
    await a.page.waitForFunction(() => /Jenis yuran permulaan disimpan/.test(document.getElementById('mesej').textContent));
    const t = JSON.parse(p.props.get('KL_ADMIN'));
    assert.deepStrictEqual([t.lalai, t.yuran.map((y) => [y.kod, y.ikutKadar, y.hari, y.amaunL, y.aktif])],
      [{ had: 6000, kadarRendah: 2, kadarBiasa: 4, arahan: 'Bayar melalui pejabat sekolah.' }, [['YMA', true, 190, 0, true], ['PIBG_SUMB', false, 0, 170, true], ['PIBG_KEC', false, 0, 250, true], ['KOOP', false, 0, 15, true]]]);
    assert.ok(/ditetapkan admin/.test(await teks(a.page, '#adYuranKad h2')) && await nampak(a.page, '#btnAdYuranAsal'));
    // senarai ruang guru (sokongan) kini di sini
    await a.page.click('#adRuang button');
    await a.page.waitForSelector('#tRuang .bayar-kad');
    assert.ok(await a.page.locator('#tRuang .bayar-kad').count() >= 2 && await a.page.locator('#tRuang a[href*="spreadsheets"]').count() >= 2);
    // admin menyediakan ruangnya sendiri: nilai permulaan baharu dipakai
    await a.page.click('#btnLpKembali');
    await a.page.click('#sdKelas button >> nth=0');
    await a.page.click('#btnSedia');
    await a.page.waitForSelector('#vApp:not(.tersembunyi)');
    const mula = await a.page.evaluate(() => [D.yuran.map((y) => y.kod + (y.ikutKadar ? ':' + y.hari : '')), D.tetapan.had, D.tetapan.kadarRendah, D.tetapan.kadarBiasa, D.tetapan.arahan]);
    assert.deepStrictEqual(mula, [['YMA:190', 'PIBG_SUMB', 'PIBG_KEC', 'KOOP'], 6000, 2, 4, 'Bayar melalui pejabat sekolah.']);
  });
  await uji('admin yang ada ruang sendiri: tab Admin (7 tab muat pada telefon), butang dalam Tetapan, Panduan; Pulih senarai asal', async () => {
    assert.deepStrictEqual([await nampak(a.page, '#tabBtnAdmin'), await teks(a.page, '#tabBtnAdmin')], [true, 'Admin']);
    const tab = await a.page.evaluate(() => [...document.querySelectorAll('.tab-modul button')].filter((b) => b.offsetParent).map((b) => { const k = b.getBoundingClientRect(); return [Math.round(k.right), b.scrollWidth <= b.clientWidth + 1]; }));
    assert.ok(tab.length === 7 && tab.every((x) => x[0] <= 390 && x[1]), JSON.stringify(tab));     // 5 tab + MOEIS + Admin / Laporan
    await tangkap(a.page, 'kelasku-34-tab-admin');
    await a.page.click('.tab-modul button[data-tab="Tetapan"]');
    assert.ok(await nampak(a.page, '#btnTAdmin') && await a.page.locator('#tabTetapan #tRuang').count() === 0);
    await a.page.click('.tab-modul button[data-tab="Panduan"]');
    assert.ok(/Tab Admin: laporan dan tetapan/.test(await a.page.locator('#pIsi').evaluate((x) => x.textContent)));
    await a.page.click('#tabBtnAdmin');
    await siap(a.page);
    assert.ok(await a.page.locator('#lpSenarai details.lp-kelas').count() >= 3);
    await a.page.click('#adBahagian button[data-b="tetapan"]');
    await a.page.waitForSelector('#btnAdYuranAsal');
    await a.page.click('#btnAdYuranAsal');
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => /Senarai asal dipulihkan/.test(document.getElementById('mesej').textContent));
    assert.deepStrictEqual([JSON.parse(p.props.get('KL_ADMIN')).yuran, await a.page.locator('#adYuran .yuran-edit').count(), await a.page.locator('#btnAdYuranAsal').count()], [[], 4, 0]);
    await a.page.click('#btnLpKembali');
    assert.deepStrictEqual([await nampak(a.page, '#vApp'), await nampak(a.page, '#vAdmin')], [true, false]);
  });
  await uji('Tetapan admin → Ruang guru: Lepaskan kelas dengan pengesahan; guru itu dimaklumkan dan memilih kelas semula', async () => {
    const rB = ruang(BADRUL), muridB = buku(BADRUL).sheets.Murid.d.length;
    assert.deepStrictEqual(rB.kelas, ['4 BERLIAN']);
    await a.page.click('#tabBtnAdmin');
    await siap(a.page);
    await a.page.click('#adBahagian button[data-b="tetapan"]');
    await a.page.click('#adRuang button:has-text("Papar senarai ruang guru")');
    const kad = a.page.locator('#tRuang .bayar-kad[data-ruang="' + rB.id + '"]');
    await kad.waitFor();
    assert.deepStrictEqual(await kad.locator('button[data-lepas]').evaluateAll((b) => b.map((x) => x.dataset.lepas)), ['4 BERLIAN']);
    await kad.locator('button[data-lepas="4 BERLIAN"]').click();
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    const sah = await teks(a.page, '#modalSah');
    assert.ok(/Lepaskan kelas 4 BERLIAN\?/.test(sah) && /BADRUL BIN HASSAN/.test(sah) && /tidak dipadam/.test(sah), sah);
    await tangkap(a.page, 'kelasku-40-lepas-kelas-sah');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => /Kelas 4 BERLIAN dilepaskan daripada rekod BADRUL BIN HASSAN/.test(document.getElementById('mesej').textContent));
    const selepas = await kad.innerText();
    assert.ok(/Tiada kelas/.test(selepas) && /Dilepaskan: 4 BERLIAN/.test(selepas) && await kad.locator('button[data-lepas]').count() === 0, selepas);
    assert.deepStrictEqual([ruang(BADRUL).kelas, ruang(BADRUL).dilepas.map((x) => x.kelas), ruang(BADRUL).ss, buku(BADRUL).sheets.Murid.d.length], [[], ['4 BERLIAN'], rB.ss, muridB]);
    await tiadaLimpahan(a.page, 'ruang guru');
    await kad.scrollIntoViewIfNeeded();
    await tangkap(a.page, 'kelasku-40b-lepas-kelas-selepas');
    // laporan dimuat semula apabila dibuka
    await a.page.click('#adBahagian button[data-b="laporan"]');
    await siap(a.page);
    await a.page.click('#btnLpKembali');
    // Badrul: makluman dalam ruangnya sendiri; hilang selepas memilih kelas
    await page.evaluate((id) => tukarRuang(id), rB.id);
    await page.waitForSelector('#kelasDilepas');
    const maklum = await teks(page, '#kelasDilepas');
    assert.ok(/melepaskan kelas 4 BERLIAN/.test(maklum) && /tiada kelas/.test(maklum) && /Tukar kelas/.test(maklum), maklum);
    assert.ok(/^Buku rekod guru kelas · /.test(await teks(page, '#subTajuk')));
    await tangkap(page, 'kelasku-40c-guru-dimaklumkan');
    await page.click('.tab-modul button[data-tab="Tetapan"]');
    await page.click('#btnTukarKelas');
    await page.waitForSelector('#tKelasPilih button');
    await page.click('#tKelasPilih button[data-k="4 BERLIAN"]');
    await page.click('#tabTetapan button:has-text("Simpan kelas")');
    await page.waitForFunction(() => /Kelas dikemas kini/.test(document.getElementById('mesej').textContent) && !document.getElementById('kelasDilepas'));
    assert.deepStrictEqual([ruang(BADRUL).kelas, ruang(BADRUL).dilepas === undefined], [['4 BERLIAN'], true]);
  });
  await uji('log keluar mengosongkan laporan dan tetapan admin daripada ingatan dan skrin', async () => {
    await a.page.click('#tabBtnAdmin');
    await siap(a.page);
    await a.page.click('#adBahagian button[data-b="tetapan"]');
    await a.page.waitForSelector('#adAkses');
    await a.page.click('#btnKeluar');
    await a.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.deepStrictEqual(await a.page.evaluate(() => [LP.data, AD.t, YL.length, ...['lpSenarai', 'lpRingkas', 'lpJadual', 'adTetapan'].map((id) => document.getElementById(id).innerHTML)]), [null, null, 0, '', '', '', '']);
  });
  await uji('susun atur dengan 25 kelas (data contoh): jalur bertindan berjumlah 100%, tiada limpahan pada telefon dan desktop, keempat-empat laporan', async () => {
    const w = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await w.page.goto(asas + '/kelasku/');
    await w.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(w.page, ADMIN);
    await w.page.waitForSelector('#vApp:not(.tersembunyi)');
    await w.page.evaluate(() => {
      const nama = ['BERLIAN', 'DELIMA', 'INTAN', 'NILAM', 'ZAMRUD'], yuran = [['YMA', 'Yuran Makan Asrama (YMA)', 520], ['PIBG_SUMB', 'Sumbangan PIBG', 170], ['PIBG_KEC', 'Kecemerlangan PIBG', 250]], ruang = [];
      for (let t = 1; t <= 5; t++) nama.forEach((n, i) => {
        const murid = 24 + ((t * 3 + i * 5) % 7), taja = (t + i) % 3, selesai = Math.min(murid - taja, Math.round(murid * (0.35 + ((t * 7 + i * 11) % 13) / 22)));
        const separa = Math.round((murid - selesai - taja) * 0.6), belum = murid - selesai - taja - separa;
        const y = yuran.map((x, k) => {
          const ys = Math.min(murid - selesai - taja, Math.round(separa * (k ? 0.5 : 0.2))), yb = Math.min(murid - selesai - taja - ys, belum + (k ? Math.round(separa * 0.4) : 0));
          const siap = murid - ys - yb;
          return { kod: x[0], nama: x[1], siap, taja, separa: ys, belum: yb, bayar: (siap - taja) * x[2] + ys * Math.round(x[2] * 0.4), baki: yb * x[2] + ys * Math.round(x[2] * 0.6) };
        });
        ruang.push({ id: 'r' + t + i, guru: 'GURU KELAS ' + t + ' ' + n, kelas: [t + ' ' + n], rakan: (t + i) % 4 === 0 ? 1 : 0, dicipta: '2026-01-0' + (2 + i), tahun: '2026',
          masa: '2026-03-0' + (1 + i) + ' 0' + (8 + (t % 2)) + ':15', aktif: (t * i) % 7 === 3 ? '2026-01-20 10:00' : '2026-03-0' + (1 + i) + ' 08:15',
          guna: { resit: 18 + ((t * 5 + i * 7) % 23), surat: (t * 3 + i) % 9, akhir: (t * i) % 7 === 3 ? '2026-01-19' : '2026-03-0' + (1 + i) }, ralat: '', menunggu: false,
          baris: [{ kelas: t + ' ' + n, murid, selesai, taja, separa, belum, bayar: y.reduce((s, x) => s + x.bayar, 0), baki: y.reduce((s, x) => s + x.baki, 0), yuran: y }] });
      });
      ruang.pop();
      LP.giliran++; LP.memuat = false; LP.ralat = '';
      LP.data = { kini: '2026-03-06 10:30:00', sejak: 0, tertunda: 0, jumlahGuru: 62, ruang, ralatApdm: '', tiadaRuang: [{ kelas: '5 ZAMRUD', murid: 27 }] };
      paparan('vAdmin'); lukisAdmin();
    });
    assert.strictEqual(await w.page.locator('#lpSenarai details.lp-kelas').count(), 24);
    const jalur = await w.page.locator('#vAdmin .lp-jalur').evaluateAll((s) => s.map((j) => Math.round([...j.children].reduce((t, i) => t + i.getBoundingClientRect().width, 0) / j.getBoundingClientRect().width * 100)));
    assert.ok(jalur.length === 25 && jalur.every((x) => x >= 99 && x <= 100), JSON.stringify(jalur));
    const cip = await w.page.locator('#lpRingkas .lp-petunjuk .cip').evaluateAll((s) => s.map((c) => Math.round(c.getBoundingClientRect().top)));
    assert.ok(new Set(cip).size === 1, 'cip status tidak sebaris: ' + JSON.stringify(cip));
    for (const [j, nama] of [['kelas', 'kelas'], ['yuran', 'yuran'], ['kutipan', 'kutipan'], ['guna', 'guna']]) {
      await w.page.setViewportSize({ width: 390, height: 844 });
      await w.page.click('#lpJenis button[data-jenis="' + j + '"]');
      if (j === 'kelas') await w.page.click('#lpSusun button[data-susun="rendah"]');
      if (j === 'kutipan') await w.page.click('#lpSusun button[data-susun="tinggi"]');
      if (j === 'guna') await w.page.click('#lpSusun button[data-susun="lama"]');
      await w.page.locator('#lpSenarai details.lp-kelas summary').first().click();
      await tiadaLimpahan(w.page, nama + ' telefon');
      const jl = await w.page.locator('#lpSenarai .lp-jalur').evaluateAll((s) => s.every((x) => [...x.children].reduce((t, i) => t + i.getBoundingClientRect().width, 0) <= x.getBoundingClientRect().width + 1));
      assert.ok(jl, 'jalur melimpah: ' + nama);
      await tangkap(w.page, 'kelasku-35-contoh-' + nama + '-telefon', true);
      await w.page.setViewportSize({ width: 1280, height: 900 });
      await tiadaLimpahan(w.page, nama + ' desktop');
      await tangkap(w.page, 'kelasku-36-contoh-' + nama + '-desktop', true);
      await w.page.emulateMedia({ media: 'print' });
      await w.page.pdf({ path: path.join(OUT, 'kelasku-37-cetak-' + nama + '.pdf'), format: 'A4' });
      await w.page.emulateMedia({ media: 'screen' });
    }
    const guna = await teks(w.page, '#lpStat');
    assert.ok(/^24\s/.test(guna) && /daripada 62 guru/.test(guna) && /24\/25/.test(guna), guna);
    assert.deepStrictEqual(w.ralat, []);
    await w.ctx.close();
  });
  console.log('\n== Kunci guru kelas: senarai daripada tab MENTOR ==');
  const ROHANA = 'g-33333333@moe-dl.edu.my', DAVID = 'g-44444444@moe-dl.edu.my';
  // dua guru baharu tanpa rekod Kelasku, satu kelas APDM baharu (5 NILAM) dan tab MENTOR: DAVID = guru kelas 5 NILAM (DLP); ROHANA bukan guru kelas
  p.ssGuru.sheets.UsersGuru.d.push([8, 'CHE ROHANA BINTI DAUD', ROHANA, '', ''], [9, 'DAVID LIM KOK WEI', DAVID, '', '']);
  p.ssGuru.sheets.APDM.d.push([90, 'HARITH BIN OMAR', '090909109090', 'LELAKI', 'TINGKATAN LIMA', 'NILAM', 'BERSEKOLAH', 'OMAR', 'BAPA', '3000', '0161112222', '', '', '', ''],
    [91, 'IMAN BINTI SALLEH', '090909109091', 'PEREMPUAN', 'TINGKATAN LIMA', 'NILAM', 'BERSEKOLAH', 'SALLEH', 'BAPA', '7000', '0161113333', '', '', '', '']);
  isiMentor(p, [['5N', '5 NILAM (DLP)', 'DAVID', 'David Lim Kok Wei'], ['3B', '3 BERLIAN (DLP)', 'AMINAH', 'AMINAH BINTI ALI'], ['9X', '9 TIADA', 'ZUL', 'ZULKIFLI BIN RAHMAT']]);
  const k = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await uji('admin → Tetapan → Guru kelas: senarai daripada tab MENTOR dengan padanan nama; Simpan kunci meminta pengesahan dan menamakan kelas bermasalah', async () => {
    await k.page.goto(asas + '/kelasku/');
    await k.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(k.page, ADMIN_DELIMA);
    await k.page.waitForFunction(() => !document.getElementById('vApp').classList.contains('tersembunyi') || !document.getElementById('vSedia').classList.contains('tersembunyi'));
    await k.page.evaluate(() => { bukaAdmin(document.getElementById('vSedia').classList.contains('tersembunyi') ? 'vApp' : 'vSedia'); tukarBahagian('tetapan'); });
    await k.page.waitForSelector('#adGuruKelas');
    assert.strictEqual(await k.page.isChecked('#adKunciGuru'), false);     // lalai: kunci mati
    const baris = await k.page.locator('#adGuruSenarai .gk-baris').evaluateAll((b) => Object.fromEntries(b.map((x) => [x.dataset.kelas, x.querySelector('.gk-guru').innerText.replace(/\s+/g, ' ').trim()])));
    assert.deepStrictEqual([baris['5 NILAM'], baris['9 TIADA']], ['David Lim Kok Wei sepadan', 'ZULKIFLI BIN RAHMAT nama tiada dalam senarai guru']);
    assert.ok(/tiada dalam tab MENTOR tiada guru kelas/.test(baris['3 INTAN'] || baris['4 BERLIAN'] || ''), JSON.stringify(baris));     // kelas APDM tanpa baris MENTOR
    assert.ok(/dibaca daripada tab MENTOR/.test(await teks(k.page, '#adGuruKelas')) && !(await nampak(k.page, '#adGuruRalat')));
    // senarai itu untuk satu tahun persekolahan (lalai 2027); di sini ditetapkan kepada tahun yang dibuka supaya kunci berkuat kuasa
    const dibuka = await k.page.evaluate(() => String(AD.t.tahun)), lain = dibuka === '2027' ? '2026' : '2027';
    assert.strictEqual(await k.page.inputValue('#adTahunGuru'), '2027');
    await k.page.selectOption('#adTahunGuru', lain);
    await k.page.check('#adKunciGuru');
    await k.page.click('#btnAdGuruKelas');
    await k.page.waitForSelector('#modalSah:not(.tersembunyi)');
    const sah = (await teks(k.page, '#sahIsi')).replace(/\s+/g, ' ');
    assert.ok(new RegExp('Bagi tahun persekolahan ' + lain).test(sah) && /hanya guru kelas dalam tab MENTOR/.test(sah) && /kelas tiada guru kelas yang dikenal pasti/.test(sah) && /9 TIADA/.test(sah), sah);
    await k.page.click('#sahOk');
    await k.page.waitForFunction(() => /Pendaftaran kelas \d{4} kini dikunci/.test(document.getElementById('mesej').textContent));
    // tahun senarai lain daripada tahun yang dibuka: kunci hidup tetapi pendaftaran tahun yang dibuka TIDAK dikunci, dan admin dimaklumkan
    assert.ok(new RegExp('pendaftaran ' + dibuka + ' (<b>)?tidak dikunci').test((await k.page.locator('#adKunciStatus').innerHTML()).replace(/\s+/g, ' ')), await teks(k.page, '#adKunciStatus'));
    assert.strictEqual((await k.page.evaluate(() => run('muatAwal'))).kunciGuru || false, false);
    await k.page.selectOption('#adTahunGuru', dibuka);
    await k.page.click('#btnAdGuruKelas');
    await k.page.waitForSelector('#modalSah:not(.tersembunyi)');
    await k.page.click('#sahOk');
    await k.page.waitForFunction((t) => new RegExp('Pendaftaran kelas ' + t + ' kini dikunci').test(document.getElementById('mesej').textContent), dibuka);
    assert.ok(/sedang berkuat kuasa/.test(await teks(k.page, '#adKunciStatus')));
    assert.deepStrictEqual([JSON.parse(p.props.get('KL_ADMIN')).kunciGuru, JSON.parse(p.props.get('KL_ADMIN')).tahunGuru], [true, dibuka]);
    const lebar = await k.page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, Math.round(document.getElementById('adGuruKelas').getBoundingClientRect().right)]);
    assert.ok(lebar[0] <= lebar[1] && lebar[2] <= lebar[1], JSON.stringify(lebar));
    await tangkap(k.page, 'kelasku-38-kunci-admin', true);
  });
  await uji('guru yang bukan guru kelas: amaran, tiada kelas untuk dipilih dan tiada butang Sediakan; hanya senarai kelas dengan bilangan murid (tiada RM, tiada nama murid); pelayan menolak', async () => {
    const g = await konteks({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
    await g.page.goto(asas + '/kelasku/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(g.page, ROHANA);
    await g.page.waitForSelector('#vSedia:not(.tersembunyi) #sdBukanGuru');
    assert.ok(/Anda tidak disenaraikan sebagai guru kelas/.test(await teks(g.page, '#sdBukanGuru')));
    assert.deepStrictEqual([await nampak(g.page, '#btnSedia'), await nampak(g.page, '#sdKelas'), await nampak(g.page, '#sdLangkah'), await nampak(g.page, '#vApp')], [false, false, false, false]);
    const senarai = g.page.locator('#sdBerguru details.lp-kelas');
    assert.ok(await senarai.count() >= 1 && /Kelas yang sudah ada guru kelas/.test(await teks(g.page, '#sdBerguruTajuk')));
    const pertama = g.page.locator('#sdBerguru details.lp-kelas:not(.tiada)').first();
    assert.ok(/^\d+\/\d+$/.test((await pertama.locator('.kira b').innerText()).trim()) && /murid selesai/.test(await pertama.locator('.kira small').innerText()));
    await pertama.locator('summary').click();
    assert.ok(await pertama.locator('.isi .stat-yuran > div').count() >= 1);
    const isi = await teks(g.page, '#sdBerguru');
    ['RM', 'ADAM', 'BALQIS', 'CHONG', ADAM, '@'].forEach((x) => assert.ok(isi.indexOf(x) < 0, 'senarai mengandungi ' + x));
    assert.ok(await g.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tatal mendatar pada 360 px');
    const tolakPelayan = await g.page.evaluate(() => run('sediaRuang', { kelas: ['5 NILAM'] }).then(() => 'DIBENARKAN', (e) => e.message));
    assert.ok(/tidak disenaraikan sebagai guru kelas 5 NILAM/.test(tolakPelayan) && p.props.get('KL_E_' + ROHANA) === undefined, tolakPelayan);
    await tangkap(g.page, 'kelasku-39-kunci-bukan-guru', true);
    assert.deepStrictEqual(g.ralat, []);
    await g.ctx.close();
  });
  await uji('guru kelas dalam tab MENTOR ("5 NILAM (DLP)", nama berhuruf kecil): hanya kelasnya dipaparkan dan sudah dipilih; Sediakan berjaya', async () => {
    const g = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await g.page.goto(asas + '/kelasku/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(g.page, DAVID);
    await g.page.waitForSelector('#vSedia:not(.tersembunyi) #sdGuruKelas');
    assert.ok(/Anda disenaraikan sebagai guru kelas 5 NILAM/.test((await teks(g.page, '#sdGuruKelas')).replace(/\s+/g, ' ')));
    assert.deepStrictEqual(await g.page.locator('#sdKelas button').evaluateAll((b) => b.map((x) => [x.dataset.k, x.classList.contains('on')])), [['5 NILAM', true]]);
    await tangkap(g.page, 'kelasku-40-kunci-guru-kelas', true);
    await g.page.click('#btnSedia');
    await g.page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.ok(/5 NILAM/.test(await teks(g.page, '#subTajuk')) && await g.page.locator('#ySenarai .org').count() === 2);
    // Tukar kelas: kelas lain bertanda Dikunci dan tidak boleh dipilih
    await g.page.click('.tab-modul button[data-tab="Tetapan"]');
    await g.page.click('#tabTetapan button:has-text("Tukar kelas")');
    await g.page.waitForSelector('#tKelasPilih button');
    const butang = await g.page.locator('#tKelasPilih button').evaluateAll((b) => b.map((x) => [x.dataset.k || x.dataset.bukan || x.dataset.diambil, x.classList.contains('diambil')]));
    assert.ok(butang.length >= 2 && butang.every((x) => x[0] === '5 NILAM' ? !x[1] : x[1]), JSON.stringify(butang));
    assert.ok(/Dikunci/.test(await teks(g.page, '#notaBukan')));
    assert.deepStrictEqual(g.ralat, []);
    await g.ctx.close();
  });
  await uji('tab MENTOR tidak dapat dibaca semasa kunci hidup: admin melihat ralat dan akaun yang perlu diberi akses; guru melihat makluman, bukan senarai kelas; kunci dimatikan semula', async () => {
    p.buku.get('16SfEroeC1PDWBjzB8cIC2za9R0SuaLZYJNdZJvTWzlg').tiadaAkses = true;
    await k.page.click('#btnAdMuatGuru');
    await k.page.waitForSelector('#adGuruRalat');
    assert.ok(/Tab MENTOR tidak dapat dibaca/.test(await teks(k.page, '#adGuruRalat')) && /pelayan@kusess\.edu\.my/.test(await teks(k.page, '#adGuruRalat')) && /tiada guru boleh mendaftar kelas/.test(await teks(k.page, '#adGuruRalat')));
    const g = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await g.page.goto(asas + '/kelasku/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(g.page, ROHANA);
    await g.page.waitForSelector('#vSedia:not(.tersembunyi) #sdRalatGuru');
    assert.deepStrictEqual([await nampak(g.page, '#btnSedia'), await g.page.locator('#sdBukanGuru').count()], [false, 0]);
    await g.ctx.close();
    p.buku.get('16SfEroeC1PDWBjzB8cIC2za9R0SuaLZYJNdZJvTWzlg').tiadaAkses = false;
    await k.page.click('#btnAdMuatGuru');
    await k.page.waitForFunction(() => !document.getElementById('adGuruRalat'));
    await k.page.uncheck('#adKunciGuru');
    await k.page.click('#btnAdGuruKelas');
    await k.page.waitForFunction(() => /Kunci pendaftaran kelas dimatikan/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(JSON.parse(p.props.get('KL_ADMIN')).kunciGuru, false);
    assert.deepStrictEqual(k.ralat, []);
    await k.ctx.close();
  });
  console.log('\n== Hantar MOEIS (dipindahkan daripada Guruku) ==');
  {
    // jam tetap 9 Dis 2026 (pelayan dan pelayar): bulan lalai = November 2026 kerana tarikh ≤ 10 hb
    const KINI = new Date('2026-12-09T03:00:00Z'), ID_MOEIS = '1tgG0ccmrOzKEzlnp4eIqrYHJsLO_5kNg';
    p.jam = '2026-12-09 11:00:00';
    const induk = isiMoeis(p, { 'TINGKATAN 3': { '3BERLIAN-PN AMINAH': [
      { nama: 'T3 BERLIAN - NOVEMBER 2026.pdf', huraian: 'Dihantar melalui Guruku oleh AMINAH BINTI ALI (aminah@kusess.edu.my) pada 1/12/2026, 9:00:00 PG', pada: '2026-12-01 09:00:00' }] },
      // dimuat naik terus ke Drive oleh guru kelas, dengan nama bebas dan folder bernama guru
      'TINGKATAN 5': { '5NILAM-CIKGU DAVID': [{ nama: 'BULAN 11.pdf', pemilik: 'David Lim', pada: '2026-12-02 08:00:00' }, { nama: 'BULAN 10.pdf', pemilik: 'David Lim', pada: '2026-11-02 08:00:00' }] } });
    const buka = async (emel, lebar) => {
      const g = await konteks({ viewport: { width: lebar, height: 800 }, isMobile: true, hasTouch: true });
      await g.page.clock.setFixedTime(KINI);
      await g.page.goto(asas + '/kelasku/');
      await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
      await logGoogle(g.page, emel);
      await g.page.waitForFunction(() => !document.getElementById('vApp').classList.contains('tersembunyi') || !document.getElementById('vSedia').classList.contains('tersembunyi'));
      return g;
    };
    const siapMoeis = (pg) => pg.waitForFunction(() => !MO.memuat && (!!MO.data || !!MO.ralat));
    const kotak = (pg) => pg.locator('#moSenarai .mo-st').evaluateAll((b) => b.map((x) => [x.dataset.kelas, x.classList.contains('ok'), x.querySelector('small').innerText.trim()]));
    const failMoeis = () => [...p.drive.fail.values()].filter((x) => !x.dibuang && /^T\d .* - (NOVEMBER|DISEMBER) 2026/.test(x.nama));
    const PDF = { name: 'Laporan Kehadiran Nov.pdf', mimeType: 'application/pdf', buffer: Buffer.from(PDF_UJI, 'base64') };
    const r = await buka('g-33333333@moe-dl.edu.my', 360);     // Rohana: bukan guru kelas, belum ada rekod Kelasku

    await uji('guru tanpa rekod Kelasku (360 px): butang Hantar MOEIS pada skrin Sediakan; bulan lalai = bulan lepas; status semua kelas, laporan Guruku dan fail bernama bebas yang dimuat naik terus ke Drive bertanda hijau', async () => {
      await r.page.waitForSelector('#vSedia:not(.tersembunyi)');
      await r.page.click('#btnSdMoeis');
      await r.page.waitForSelector('#vMoeis:not(.tersembunyi)');
      await siapMoeis(r.page);
      assert.strictEqual(await r.page.locator('#moBulan').evaluate((s) => s.options[s.selectedIndex].text), 'November 2026');
      assert.deepStrictEqual(await r.page.locator('#moBulan option').evaluateAll((o) => [o.length, o[0].text, o[11].text]), [12, 'Disember 2026', 'Januari 2026']);
      const k = await kotak(r.page);
      assert.ok(k.length >= 4, JSON.stringify(k));
      assert.deepStrictEqual(k.filter((x) => x[1]), [['3 BERLIAN', true, '1 Dis · AMINAH'], ['5 NILAM', true, '2 Dis · David']]);
      assert.ok(k.filter((x) => !x[1]).every((x) => x[2] === 'Belum · tekan'));
      assert.ok(new RegExp('^2 / ' + k.length + ' kelas sudah dihantar bagi November 2026').test((await teks(r.page, '#moKira')).trim()), await teks(r.page, '#moKira'));
      assert.ok(/Tingkatan 3/.test(await teks(r.page, '#moSenarai')) && /Tingkatan 5/.test(await teks(r.page, '#moSenarai')));
      assert.strictEqual(await r.page.locator('#moFolder').getAttribute('href'), 'https://drive.google.com/drive/folders/' + ID_MOEIS);
      assert.strictEqual(await r.page.locator('#moSenarai .mo-st.saya').count(), 0);
      const ukur = await r.page.evaluate(() => ({ lebar: [document.documentElement.scrollWidth, innerWidth],
        kecil: [...document.querySelectorAll('#vMoeis button, #vMoeis a.btn, #vMoeis select')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect()).filter((k) => k.height < 44 || k.width < 44).length,
        limpah: [...document.querySelectorAll('#moSenarai .mo-st')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.dataset.kelas) }));
      assert.deepStrictEqual([ukur.lebar[0] <= ukur.lebar[1], ukur.kecil, ukur.limpah], [true, 0, []], JSON.stringify(ukur));
      assert.strictEqual(p.props.get('KL_E_g-33333333@moe-dl.edu.my'), undefined, 'tiada ruang dicipta');
      await tangkap(r.page, 'kelasku-41-moeis-status', true);
    });
    await uji('kotak hijau: butiran fail sahaja (nama penghantar tanpa emel, pautan Buka fail), tiada borang hantar', async () => {
      await r.page.click('#moSenarai .mo-st[data-kelas="3 BERLIAN"]');
      await r.page.waitForSelector('#modalMoeis:not(.tersembunyi)');
      const isi = (await teks(r.page, '#modalMoeis .kotak')).replace(/\s+/g, ' ');
      assert.ok(/Laporan MOEIS · 3 BERLIAN/.test(isi) && /Sudah dihantar/.test(isi) && /T3 BERLIAN - NOVEMBER 2026\.pdf/.test(isi) && /AMINAH BINTI ALI/.test(isi) && /1 Dis 2026, 9:00 pagi/.test(isi), isi);
      assert.ok(!/@/.test(isi), 'emel penghantar tidak dipaparkan');
      assert.deepStrictEqual([await r.page.locator('#btnMoHantar').count(), await r.page.locator('#mhZon').count()], [0, 0]);
      assert.ok(/^https:\/\/drive\.google\.com\/file\/d\//.test(await r.page.locator('#mhBuka').getAttribute('href')));
      await xBolehTekan(r.page, 'modalMoeis');
      await tutup(r.page, 'modalMoeis');
    });
    await uji('kotak Belum: pilih PDF (bukan PDF ditolak) → Hantar → fail disimpan dalam TINGKATAN 3 › 3INTAN dan kotak bertukar hijau', async () => {
      await r.page.click('#moSenarai .mo-st[data-kelas="3 INTAN"]');
      await r.page.waitForSelector('#modalMoeis:not(.tersembunyi) #mhZon');
      assert.strictEqual(await r.page.isDisabled('#btnMoHantar'), true);
      assert.ok(/TINGKATAN 3 › 3INTAN › T3 INTAN - NOVEMBER 2026\.pdf/.test((await teks(r.page, '#mhDest')).replace(/\s+/g, ' ')), await teks(r.page, '#mhDest'));
      await tangkap(r.page, 'kelasku-42-moeis-hantar');
      await r.page.setInputFiles('#moFail', { name: 'gambar.jpg', mimeType: 'image/jpeg', buffer: PNG });
      await r.page.waitForSelector('#mesej.ralat');
      assert.ok(/Pilih fail PDF/.test(await teks(r.page, '#mesej')) && await r.page.isDisabled('#btnMoHantar'));
      await r.page.setInputFiles('#moFail', PDF);
      await r.page.waitForSelector('#mhFail');
      assert.ok(/Laporan Kehadiran Nov\.pdf/.test(await teks(r.page, '#mhFail')) && /KB · PDF/.test(await teks(r.page, '#mhFail')));
      assert.strictEqual(await r.page.isDisabled('#btnMoHantar'), false);
      const ukur = await r.page.evaluate(() => { const k = document.querySelector('#modalMoeis .kotak'); return [k.scrollWidth <= k.clientWidth + 1, document.getElementById('btnMoHantar').scrollWidth <= document.getElementById('btnMoHantar').clientWidth + 1]; });
      assert.deepStrictEqual(ukur, [true, true]);
      await r.page.click('#btnMoHantar');
      await r.page.waitForFunction(() => /berjaya dihantar/.test(document.getElementById('mesej').textContent));
      assert.ok(/Laporan 3 INTAN bagi November 2026 berjaya dihantar ke Google Drive/.test(await teks(r.page, '#mesej')));
      assert.strictEqual(await nampak(r.page, '#modalMoeis'), false);
      assert.deepStrictEqual((await kotak(r.page)).filter((x) => x[1]), [['3 BERLIAN', true, '1 Dis · AMINAH'], ['3 INTAN', true, '9 Dis · CHE'], ['5 NILAM', true, '2 Dis · David']]);
      const f = failMoeis().find((x) => x.nama === 'T3 INTAN - NOVEMBER 2026.pdf');
      assert.ok(f && f.jenis === 'application/pdf' && /^Dihantar melalui Kelasku oleh CHE ROHANA BINTI DAUD \(g-33333333@moe-dl\.edu\.my\) pada 2026-12-09 11:00$/.test(f.huraian), f && f.huraian);
      assert.strictEqual(p.drive.folder.get(f.folder).nama, '3INTAN');
      assert.ok(/^3 \/ /.test((await teks(r.page, '#moKira')).trim()));
      await tangkap(r.page, 'kelasku-43-moeis-selepas', true);
    });
    await uji('nav bulan ‹ ›: Disember dimuat (tiada yang dihantar), › dimatikan pada bulan semasa; Kembali ke skrin Sediakan', async () => {
      await r.page.click('#moNext');
      await siapMoeis(r.page);
      assert.strictEqual(await r.page.inputValue('#moBulan'), '2026-12');
      assert.deepStrictEqual([(await kotak(r.page)).filter((x) => x[1]).length, await r.page.isDisabled('#moNext'), await r.page.isDisabled('#moPrev')], [0, true, false]);
      await r.page.selectOption('#moBulan', '2026-1');
      await siapMoeis(r.page);
      assert.deepStrictEqual([await r.page.isDisabled('#moPrev'), await r.page.isDisabled('#moNext')], [true, false]);
      await r.page.click('#btnMoKembali');
      await r.page.waitForSelector('#vSedia:not(.tersembunyi)');
      assert.strictEqual(await nampak(r.page, '#vMoeis'), false);
    });

    const g = await buka(AMINAH, 360);     // guru kelas dengan rekod Kelasku
    await uji('guru kelas (360 px): tab MOEIS dalam bar tab tanpa limpahan; kelas sendiri bergaris jingga; laporan yang dihantar guru lain kelihatan', async () => {
      await g.page.waitForSelector('#vApp:not(.tersembunyi)');
      const bar = await g.page.evaluate(() => ({ lebar: [document.documentElement.scrollWidth, innerWidth],
        tab: [...document.querySelectorAll('.tab-modul button')].filter((b) => b.offsetParent).map((b) => [b.textContent.trim(), b.scrollWidth <= b.clientWidth + 1, Math.round(b.getBoundingClientRect().height) >= 44]) }));
      assert.ok(bar.lebar[0] <= bar.lebar[1] && bar.tab.some((x) => x[0] === 'MOEIS') && bar.tab.every((x) => x[1] && x[2]), JSON.stringify(bar));
      await tangkap(g.page, 'kelasku-44-moeis-tab');
      await g.page.click('#tabBtnMoeis');
      await g.page.waitForSelector('#vMoeis:not(.tersembunyi)');
      await siapMoeis(g.page);
      const milik = await g.page.evaluate(() => D.ruang.kelas);
      assert.deepStrictEqual(await g.page.locator('#moSenarai .mo-st.saya').evaluateAll((b) => b.map((x) => x.dataset.kelas)), milik.map((x) => x.replace(/\s*\(.*\)/, '')).sort());
      assert.ok(milik.length && /kelas anda/.test(await teks(g.page, '#moSaya')));
      assert.deepStrictEqual((await kotak(g.page)).filter((x) => x[1]).map((x) => x[0]), ['3 BERLIAN', '3 INTAN', '5 NILAM']);
      await g.page.click('#moSenarai .mo-st[data-kelas="3 INTAN"]');
      await g.page.waitForSelector('#modalMoeis:not(.tersembunyi) #mhButir');
      assert.ok(/CHE ROHANA BINTI DAUD/.test(await teks(g.page, '#mhButir')));
      await tutup(g.page, 'modalMoeis');
      // fail bernama bebas: butiran menunjukkan nama fail sebenar dan pemiliknya; tiada borang hantar
      await g.page.click('#moSenarai .mo-st[data-kelas="5 NILAM"]');
      await g.page.waitForSelector('#modalMoeis:not(.tersembunyi) #mhButir');
      assert.ok(/BULAN 11\.pdf/.test(await teks(g.page, '#mhButir')) && /David Lim/.test(await teks(g.page, '#mhButir')) && await g.page.locator('#btnMoHantar').count() === 0);
      await tutup(g.page, 'modalMoeis');
    });
    await uji('dua guru menghantar kelas yang sama: yang kedua ditolak dengan nama penghantar pertama, borang ditutup dan status dimuat semula', async () => {
      await g.page.click('#moNext');
      await siapMoeis(g.page);
      await g.page.click('#moSenarai .mo-st[data-kelas="4 BERLIAN"]');
      await g.page.waitForSelector('#modalMoeis:not(.tersembunyi) #mhZon');
      await g.page.setInputFiles('#moFail', PDF);
      await g.page.waitForSelector('#mhFail');
      // sementara itu Rohana menghantar laporan kelas yang sama
      await r.page.evaluate((b64) => run('hantarMoeis', { kelas: '4 BERLIAN', tahun: 2026, bulan: 12, b64 }), PDF_UJI);
      await g.page.click('#btnMoHantar');
      await g.page.waitForFunction(() => /sudah dihantar/.test(document.getElementById('mesej').textContent));
      assert.ok(/Laporan 4 BERLIAN bagi DISEMBER 2026 sudah dihantar oleh CHE ROHANA BINTI DAUD/.test(await teks(g.page, '#mesej')));
      await siapMoeis(g.page);
      assert.strictEqual(await nampak(g.page, '#modalMoeis'), false);
      assert.deepStrictEqual((await kotak(g.page)).filter((x) => x[1]), [['4 BERLIAN', true, '9 Dis · CHE']]);
      assert.strictEqual(failMoeis().filter((x) => /^T4 BERLIAN - DISEMBER 2026/.test(x.nama)).length, 1, 'tiada salinan kedua');
    });
    await uji('folder Drive tidak dapat dibuka: makluman dengan Cuba lagi; pulih selepas akses diberi', async () => {
      induk.tiadaAkses = true;
      await g.page.click('#btnMoSemula');
      await g.page.waitForSelector('#moRalat');
      assert.ok(/Folder Drive MOEIS tidak dapat dibuka oleh pelayan Kelasku/.test(await teks(g.page, '#moRalat')));
      assert.strictEqual(await g.page.locator('#moSenarai .mo-st').count(), 0);
      induk.tiadaAkses = false;
      await g.page.click('#moRalat button');
      await siapMoeis(g.page);
      assert.ok(await g.page.locator('#moSenarai .mo-st').count() >= 4 && !(await nampak(g.page, '#moRalat')));
      await g.page.click('#btnMoKembali');
      await g.page.waitForSelector('#vApp:not(.tersembunyi)');
      // Panduan dalam app menerangkan tab MOEIS
      await g.page.click('.tab-modul button[data-tab="Panduan"]');
      assert.ok(/Hantar MOEIS \(laporan kehadiran bulanan\)/.test(await g.page.locator('#pIsi').evaluate((x) => x.textContent)));
      assert.deepStrictEqual(g.ralat, []);
      await g.ctx.close();
    });

    const m = await buka(ADMIN_DELIMA, 360);
    await uji('admin (360 px): 7 tab muat tanpa limpahan; Tetapan → Folder MOEIS menunjukkan folder boleh ditulis; pautan tidak sah ditolak; folder baca sahaja diberi amaran', async () => {
      if (await nampak(m.page, '#vApp')) {
        const tab = await m.page.evaluate(() => [...document.querySelectorAll('.tab-modul button')].filter((b) => b.offsetParent).map((b) => [b.textContent.trim(), b.scrollWidth <= b.clientWidth + 1]));
        assert.ok(tab.length === 7 && tab.every((x) => x[1]) && await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), JSON.stringify(tab));
        await tangkap(m.page, 'kelasku-45-moeis-tab-admin');
      }
      await m.page.evaluate(() => { bukaAdmin(document.getElementById('vSedia').classList.contains('tersembunyi') ? 'vApp' : 'vSedia'); tukarBahagian('tetapan'); });
      await m.page.waitForSelector('#adMoeis');
      const kad = (await teks(m.page, '#adMoeis')).replace(/\s+/g, ' ');
      assert.ok(/folder asal/.test(kad) && /LAPORAN MOEIS/.test(kad) && /Boleh ditulis/.test(kad) && /3 folder tingkatan · 4 folder kelas/.test(kad) && /pelayan@kusess\.edu\.my/.test(kad), kad);
      assert.strictEqual(await m.page.inputValue('#adMoeisPautan'), 'https://drive.google.com/drive/folders/' + ID_MOEIS);
      await m.page.locator('#adMoeis').scrollIntoViewIfNeeded();
      await tangkap(m.page, 'kelasku-46-moeis-admin');
      await m.page.fill('#adMoeisPautan', 'folder saya');
      await m.page.click('#btnAdMoeis');
      await m.page.waitForFunction(() => /Pautan folder Drive tidak dikenali/.test(document.getElementById('mesej').textContent));
      await m.page.fill('#adMoeisPautan', 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz_0123-45');
      await m.page.click('#btnAdMoeis');
      await m.page.waitForFunction(() => /tidak dapat dibuka oleh akaun pelayan Kelasku \(pelayan@kusess\.edu\.my\)/.test(document.getElementById('mesej').textContent));
      assert.strictEqual(JSON.parse(p.props.get('KL_ADMIN')).moeisFolder, undefined);
      induk.bacaSahaja = true;
      await m.page.click('#btnAdMoeisSemak');
      await m.page.waitForSelector('#adMoeisRalat');
      assert.ok(/hanya boleh melihat folder ini/.test(await teks(m.page, '#adMoeisRalat')));
      induk.bacaSahaja = false;
      await m.page.click('#btnAdMoeisSemak');
      await m.page.waitForSelector('#adMoeisStatus');
      const lebar = await m.page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, Math.round(document.getElementById('adMoeis').getBoundingClientRect().right)]);
      assert.ok(lebar[0] <= lebar[1] && lebar[2] <= lebar[1], JSON.stringify(lebar));
      assert.deepStrictEqual(m.ralat, []);
      await m.ctx.close();
    });
    assert.deepStrictEqual(r.ralat, []);
    await r.ctx.close();
    p.jam = null;
  }
  console.log('\n== Kepala laman seragam: ← · rumah · muat semula · log keluar ==');
  await uji('kepala laman (360 px): ← hanya apabila bukan di paparan lalai (tab lain, MOEIS, Admin) dan mengembalikan ke tab pertama; muat semula berpusing semasa memuat; susunan butang tetap', async () => {
    const h = await konteks({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
    await h.page.goto(asas + '/kelasku/');
    await h.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    const butang = () => h.page.evaluate(() => [...document.querySelectorAll('header .kanan-h > *')].filter((b) => b.offsetParent).map((b) => b.getAttribute('aria-label')));
    assert.deepStrictEqual(await butang(), ['Kembali ke MyKUSESS']);     // belum log masuk: rumah sahaja
    await logGoogle(h.page, AMINAH);
    await h.page.waitForSelector('#vApp:not(.tersembunyi)');
    assert.deepStrictEqual(await butang(), ['Kembali ke MyKUSESS', 'Muat semula', 'Log keluar']);
    const tabAwal = await h.page.evaluate(() => document.querySelector('.tab-modul button.on').dataset.tab);
    await h.page.click('.tab-modul button[data-tab="Murid"]');
    assert.deepStrictEqual(await butang(), ['Kembali ke paparan utama modul', 'Kembali ke MyKUSESS', 'Muat semula', 'Log keluar']);
    const ukur = await h.page.evaluate(() => ({ limpah: document.documentElement.scrollWidth - innerWidth, saiz: [...document.querySelectorAll('header .kanan-h > *')].filter((b) => b.offsetParent).map((b) => Math.round(b.getBoundingClientRect().width)),
      kanan: Math.round(document.getElementById('btnKeluar').getBoundingClientRect().right), tajuk: document.querySelector('header h1').getBoundingClientRect().width > 40 }));
    assert.ok(ukur.limpah <= 0 && ukur.saiz.every((x) => x >= 40) && ukur.kanan <= 360 && ukur.tajuk, JSON.stringify(ukur));
    await tangkap(h.page, 'kelasku-47-kepala-empat-butang');
    await h.page.click('#btnKepalaKembali');
    assert.deepStrictEqual([await h.page.evaluate(() => document.querySelector('.tab-modul button.on').dataset.tab), await nampak(h.page, '#btnKepalaKembali'), await nampak(h.page, '#tabMurid')], [tabAwal, false, false]);
    // paparan lain (MOEIS): ← menutupnya; muat semula memuat status MOEIS, bukan meninggalkan paparan itu
    await h.page.click('#tabBtnMoeis');
    await h.page.waitForFunction(() => !MO.memuat && (!!MO.data || !!MO.ralat));
    assert.deepStrictEqual(await butang(), ['Kembali ke paparan utama modul', 'Kembali ke MyKUSESS', 'Muat semula', 'Log keluar']);
    const semasaMoeis = await h.page.evaluate(() => { const p = kepalaSegar(), pusing = document.getElementById('btnSegar').classList.contains('pusing'); return Promise.resolve(p).then(() => [pusing, document.getElementById('btnSegar').classList.contains('pusing'), !document.getElementById('vMoeis').classList.contains('tersembunyi')]); });
    assert.deepStrictEqual(semasaMoeis, [true, false, true]);
    await h.page.click('#btnKepalaKembali');
    assert.deepStrictEqual([await nampak(h.page, '#vApp'), await nampak(h.page, '#vMoeis'), await nampak(h.page, '#btnKepalaKembali')], [true, false, false]);
    // muat semula di paparan utama: anak panah berpusing dan butang kekal kelihatan sepanjang pemuatan
    const semasa = await h.page.evaluate(() => { const p = kepalaSegar(), b = document.getElementById('btnSegar'); const awal = [b.classList.contains('pusing'), !b.classList.contains('tersembunyi'), b.getAttribute('aria-busy')]; return Promise.resolve(p).then(() => [awal, b.classList.contains('pusing'), b.getAttribute('aria-busy')]); });
    assert.deepStrictEqual(semasa, [[true, true, 'true'], false, 'false']);
    await h.page.waitForSelector('#vApp:not(.tersembunyi)');
    await h.page.click('#btnKeluar');
    await h.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.deepStrictEqual(await butang(), ['Kembali ke MyKUSESS']);
    assert.deepStrictEqual(h.ralat, []);
    await h.ctx.close();
  });
  await uji('tiada ralat JavaScript', async () => { assert.deepStrictEqual(ralat.concat(d.ralat, a.ralat), []); });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
