/* Ujian hujung-ke-hujung e-Relief: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/erelief/index.html)
 * + API sebenar (Erelief.gs) di atas Google Sheet, Drive & Firebase Auth tiruan. Jam pelayan ditetapkan supaya
 * peraturan LEWAT boleh diuji. Guna: cd tests && npm install && node erelief/uji-ui.js */
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiData, PDF_UJI, JPG_UJI, ID_PDF, ID_IMEJ } = require('./mock-gas');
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
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 3).join('\n      ')); }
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
  const blob = (b64, jenis, nama) => p.sandbox.Utilities.newBlob(p.sandbox.Utilities.base64Decode(b64), jenis, nama);
  p.sandbox.DriveApp.getFolderById(ID_PDF).createFile(blob(PDF_UJI, 'application/pdf', 'lama1.pdf'));
  p.sandbox.DriveApp.getFolderById(ID_IMEJ).createFile(blob(JPG_UJI, 'image/jpeg', 'lama2.jpg'));
  const failPdf = path.join(OUT, 'surat-panggilan.pdf'), failPng = path.join(OUT, 'gambar-uji.png');
  fs.writeFileSync(failPdf, Buffer.from(PDF_UJI, 'base64')); fs.writeFileSync(failPng, PNG);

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
    page.on('pageerror', (e) => ralat.push(String(e)));
    return { ctx, page, ralat };
  }
  const nampak = (page, sel) => page.locator(sel).isVisible();
  async function logGoogle(page, emel, sel) {
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click(sel || '#btnLogMasuk');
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
    await tangkap(g.page, 'erelief-01-amaran-bukan-guru');
  });
  await uji('guru UsersGuru: paparan lalai = tab Senarai bulan semasa, dikumpul ikut tarikh mula', async () => {
    await logGoogle(g.page, HAMIDAH, '#vTiada .btn');
    await g.page.waitForSelector('#vApp:not(.tersembunyi)');
    await g.page.waitForSelector('#senarai .rekod');
    assert.ok(await nampak(g.page, '#tabSenarai')); assert.ok(!(await nampak(g.page, '#tabBtnTetapan')));
    assert.strictEqual(await g.page.textContent('#labelTempoh'), 'Jun 2026'); assert.strictEqual(await g.page.textContent('#labelTempohKecil'), 'Bulan ini');
    const tajuk = await g.page.locator('#senarai .kump-tajuk').allTextContents();
    assert.strictEqual(tajuk.length, 2);
    assert.ok(/Isnin, 15 Jun 2026\s*2\s*Hari ini/.test(tajuk[0].replace(/\s+/g, ' ')), tajuk[0]);
    assert.ok(/Rabu, 10 Jun 2026\s*1/.test(tajuk[1].replace(/\s+/g, ' ')), tajuk[1]);
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .nama').allTextContents(), ['SALIZA BINTI ABDUL GHANI', 'NOR HAMIDAH BINTI AHMAD', 'HAZLIZA BINTI ABD HALIM']);
    assert.deepStrictEqual(await g.page.locator('#senarai .rekod .hari').allTextContents(), ['1', '1', '3']);
    assert.strictEqual(await g.page.locator('#senarai .rekod .hingga').nth(2).textContent(), '12 Jun 2026');
    assert.deepStrictEqual((await g.page.locator('#statSenarai b').allTextContents()).map(Number), [3, 2, 1]);
    assert.ok((await g.page.textContent('#subTajuk')).includes('NOR HAMIDAH BINTI AHMAD'));
  });
  await uji('guru yang lewat mengisi borang: nama berwarna MERAH dalam senarai; yang lain tidak', async () => {
    const warna = (i) => g.page.locator('#senarai .rekod .nama').nth(i).evaluate((el) => getComputedStyle(el).color);
    assert.strictEqual(await warna(0), MERAH);                    // Saliza: diisi 7:30 pagi hari cuti
    assert.notStrictEqual(await warna(1), MERAH); assert.notStrictEqual(await warna(2), MERAH);
    assert.ok(/2:00 petang/.test(await g.page.textContent('.legenda')));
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
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalRekod')));
  });
  await uji('rekod sendiri: lampiran PDF boleh dimuat turun', async () => {
    await g.page.locator('#senarai .rekod').nth(1).click();
    await g.page.waitForSelector('#mrLampiran [data-lamp="dokumen"]');
    assert.ok(/Diisi dalam tempoh/.test(await g.page.textContent('#mrStatus')));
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

  console.log('\n== Borang ==');
  await uji('tab Borang: nama sendiri dipilih, tarikh lalai esok, Bil Hari dikira, tiada amaran sebelum 2 petang', async () => {
    await g.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await g.page.inputValue('#fNama'), 'NOR HAMIDAH BINTI AHMAD');
    assert.strictEqual(await g.page.inputValue('#fMula'), '2026-06-16'); assert.strictEqual(await g.page.inputValue('#fHingga'), '2026-06-16');
    assert.strictEqual(await g.page.inputValue('#fHari'), '1');
    assert.strictEqual(await g.page.inputValue('#fEmel'), HAMIDAH);
    assert.strictEqual(await g.page.locator('#fSebab option').count(), 24);
    assert.deepStrictEqual(await g.page.locator('[data-kumpulan="penganjur"] button').allTextContents(),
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
    assert.strictEqual(await g.page.inputValue('#fHari'), '3');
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
    await g.page.click('[data-kumpulan="penganjur"] button >> text=JPN');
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
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 4);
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
    await g.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await g.page.inputValue('#fMula'), '2026-06-16');
    await g.page.waitForSelector('#bannerLewat:not(.tersembunyi)');
    await g.page.selectOption('#fSebab', 'Cuti Kecemasan  (EL)');
    await g.page.click('[data-kumpulan="relief"] button >> nth=1');
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#sahTajuk'), 'Borang ini LEWAT. Hantar juga?');
    await tangkap(g.page, 'erelief-04-amaran-lewat');
    await g.page.click('#sahOk');
    await g.page.waitForFunction(() => /direkod sebagai LEWAT/.test(document.getElementById('mesej').textContent));
    const b = barisAkhir();
    assert.strictEqual(b[2], 'Cuti Kecemasan  (EL)'); assert.strictEqual(b[8], 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)');
    await g.page.waitForFunction(() => document.querySelectorAll('#senarai .rekod').length === 5);
    const baris = g.page.locator('#senarai .rekod', { hasText: 'Cuti Kecemasan' });
    assert.strictEqual(await baris.locator('.nama').evaluate((el) => getComputedStyle(el).color), MERAH);
    assert.strictEqual(await g.page.locator('#senarai .rekod.lewat').count(), 2);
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
    assert.strictEqual(await a.page.inputValue('#tJam'), '14'); assert.strictEqual(await a.page.inputValue('#tTempoh'), 'bulan');
    assert.strictEqual((await a.page.inputValue('#tPilSebab')).split('\n').length, 23);
    assert.strictEqual(await a.page.locator('#tMedan .baris-medan').count(), 11);
    assert.ok(await a.page.locator('#tMedan [data-medan="nama"] [data-jenis="wajib"]').isDisabled());
    await tangkap(a.page, 'erelief-05-tetapan', true);
  });
  await uji('ubah had masa, label, pilihan & sembunyikan medan → disimpan dan borang terus berubah', async () => {
    await a.page.selectOption('#tJam', '12');
    await a.page.selectOption('#tTempoh', 'minggu');
    await a.page.fill('#tMedan [data-medan="sebab"] input[type=text]', 'Sebab tidak hadir');
    await a.page.uncheck('#tMedan [data-medan="penganjur"] [data-jenis="papar"]');
    await a.page.check('#tMedan [data-medan="tempat"] [data-jenis="wajib"]');
    await a.page.fill('#tPilSebab', (await a.page.inputValue('#tPilSebab')) + '\nProgram Sekolah (PROG)\n\n');
    await a.page.fill('#tPilJenis', 'Surat Panggilan\nMemo');
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => /Tetapan disimpan/.test(document.getElementById('mesej').textContent));
    const t = JSON.parse(p.props.get('ER_TETAPAN'));
    assert.strictEqual(t.jamLewat, 12); assert.strictEqual(t.tempoh, 'minggu'); assert.strictEqual(t.pilihan.sebab.length, 24);
    assert.strictEqual(t.medan.penganjur.papar, false); assert.strictEqual(t.medan.tempat.wajib, true); assert.strictEqual(t.oleh, ADMIN);
    assert.ok(/Kali terakhir disimpan/.test(await a.page.textContent('#tMaklumat')));
    await a.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await a.page.locator('[data-kumpulan="penganjur"]').count(), 0);
    assert.ok(/Sebab tidak hadir\*/.test(await a.page.locator('label[for="fSebab"]').textContent()));
    assert.ok(/Tempat\*/.test(await a.page.locator('label[for="fTempat"]').textContent()));
    assert.ok((await a.page.locator('#fSebab option').allTextContents()).includes('Program Sekolah (PROG)'));
    assert.deepStrictEqual((await a.page.locator('#fJenis option').allTextContents()).slice(1), ['Surat Panggilan', 'Memo']);
    await a.page.click('.tab-modul [data-tab="Senarai"]');
    assert.ok(/12:00 tengah hari/.test(await a.page.textContent('.legenda')));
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
    assert.strictEqual(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await tangkap(t.page, 'erelief-07-telefon-senarai');
    await t.page.click('.tab-modul [data-tab="Borang"]');
    assert.strictEqual(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await tangkap(t.page, 'erelief-08-telefon-borang');
    await t.page.click('#btnKeluar');
    await t.page.waitForSelector('#vMasuk:not(.tersembunyi)');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin e-Relief ==');
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin e-Relief → popup penerangan → Masuk membuka /erelief/ dalam tab yang sama', async () => {
    await m.page.goto(asas + '/');
    await m.page.waitForSelector('.role-card');
    await m.page.locator('.role-card', { hasText: 'e-Relief' }).click();
    assert.ok(/Isi borang jika anda tidak hadir ke sekolah/.test(await m.page.textContent('.pw-kad .pw-penerangan')));
    const masuk = m.page.locator('.pw-kad a.btn-masuk');
    assert.strictEqual(await masuk.getAttribute('href'), 'erelief/'); assert.strictEqual(await masuk.getAttribute('target'), null);
    await tangkap(m.page, 'erelief-09-portal-jubin');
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
