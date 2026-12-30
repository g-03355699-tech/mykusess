/* Ujian hujung-ke-hujung Koku: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/koku/index.html)
 * + API sebenar (Koku.gs) di atas Google Sheet, Google Drive dan Firebase Auth tiruan.
 * Guna: cd tests && npm install && node koku/uji-ui.js   (--fon = fon Poppins sebenar dalam tangkapan skrin) */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { PDFDocument } = require('pdf-lib');
const { muatPelayan, isiInduk, tokenUji } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public'), OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const AMINAH = 'g-11111111@moe-dl.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my', MURID = 'm-1@moe-dl.edu.my', LUAR = 'g-99999999@moe-dl.edu.my';
const HARI = '2026-10-21';          // mesti sudah lepas: token Firebase tiruan memakai jam sebenar pelayar
let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.stack) || e).split('\n').slice(0, 14).join('\n      ')); }
}

(async () => {
  const p = isiInduk(muatPelayan()); p.jam = HARI + ' 16:00:00';
  // kelas besar: OPR dengan senarai murid pada halaman kedua
  for (let i = 1; i <= 30; i++) p.ssGuru.sheets.APDM.d.push([100 + i, 'MURID CONTOH NOMBOR ' + i + ' BIN PENJAGA', '1105' + ('0' + i).slice(-2) + '10' + (4000 + i), i % 2 ? 'LELAKI' : 'PEREMPUAN', 'TINGKATAN SATU', 'INTAN', 'BERSEKOLAH']);
  const tA = tokenUji(ADMIN);
  p.panggil(tA, 'simpanUnit', { id: 'K01', n: 'Persatuan Bahasa Melayu', penasihat: ['AMINAH BINTI ALI'] });
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api' && req.method === 'POST') { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(p.doPostMentah(Buffer.concat(b).toString('utf8'))); }); return; }
    let fail = decodeURIComponent(url.pathname); if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/koku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port, fonSebenar = process.argv.includes('--fon');
  let browser;
  for (let i = 0; i < 4 && !browser; i++) { try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); } catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); } }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  const semuaRalat = [];
  async function buka(emel, opts, laluan) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    if (!fonSebenar) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage(); page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => { semuaRalat.push(String(e)); console.log('      [ralat halaman] ' + String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); });
    await page.goto(asas + '/koku/' + (laluan || ''));
    if (emel) { await page.waitForSelector('#vMasuk:not(.tersembunyi)'); await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel); await page.click('#btnLogMasuk'); }
    return page;
  }
  const teks = (page, sel) => page.locator(sel).innerText();
  // mesej dikosongkan selepas dibaca supaya mesej lama tidak disangka mesej baharu
  const mesej = (page, pola) => page.waitForFunction((s) => { const m = document.getElementById('mesej'), ada = new RegExp(s).test(m.textContent); if (ada) m.textContent = ''; return ada; }, pola.source);
  const tangkap = (page, n) => page.screenshot({ path: path.join(OUT, 'koku-' + n + '.png'), fullPage: true });
  const tangkapSkrin = (page, n) => page.screenshot({ path: path.join(OUT, 'koku-' + n + '.png') });
  const muat = async (page, n) => { const l = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('main .kad, main .jubin')].filter((k) => k.offsetParent).map((k) => Math.round(k.getBoundingClientRect().right))]); assert.ok(l[0] <= l[1] && l.slice(2).every((x) => x <= l[1]), n + ' melimpah: ' + JSON.stringify(l)); };
  const ke = async (page, h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(80);     // hashchange tidak serentak
    await page.waitForFunction(() => !document.querySelector('#vApp .muat') && !document.querySelector('#vUtama.tersembunyi + #vApp:empty')); };
  const oprSedia = (page) => page.waitForSelector('#oprIsi canvas');

  console.log('\n== Log masuk dan jubin ==');
  await uji('tanpa log masuk tiada rekod; akaun luar ditolak', async () => {
    const page = await buka(LUAR); await page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.ok(/tiada dalam senarai sekolah/.test(await teks(page, '#tiadaTeks')) && !(await page.locator('#vUtama').isVisible())); await page.context().close();
  });
  const page = await buka(AMINAH);
  await uji('guru: jubin modul, Unit saya, tiada Tetapan atau Semakan; ← bergerak setingkat', async () => {
    await page.waitForSelector('.jubin');
    assert.deepStrictEqual([await page.locator('.jubin b').allInnerTexts(), await page.locator('#unitSaya .kb').count(), await page.locator('#btnKepalaKembali').isVisible()], [['Kelab & Persatuan', 'Badan Beruniform', 'Sukan & Permainan', 'Pertandingan', 'Rumah Sukan', 'Sukan Untuk Semua', 'PAJSK', 'Slip Koku', 'Pengurusan Kokurikulum', 'Pemantauan', 'Belum Berunit', 'Panduan'], 1, false]);
    await muat(page, 'utama'); await tangkap(page, '01-utama');
    await page.click('.jubin[data-ke="k/uniform"]'); await page.waitForSelector('#vApp .kb >> nth=6'); assert.strictEqual(await page.locator('#vApp .kb').count(), 7);
    await page.click('#vApp .kb >> nth=0'); await page.waitForSelector('.segmen'); assert.strictEqual(await page.locator('#btnTambahAhli').count(), 0);
    await page.click('#btnKepalaKembali'); await page.waitForSelector('#vApp .kb >> nth=6'); await page.click('#btnKepalaKembali'); await page.waitForSelector('#vUtama:not(.tersembunyi)');
    await page.goBack(); await page.waitForSelector('#vApp:not(.tersembunyi)'); await ke(page, '');
  });

  console.log('\n== Unit: ahli, carta, perancangan ==');
  await uji('pilih ahli dari APDM mengikut kelas dan carian', async () => {
    await page.click('#unitSaya .kb'); await page.click('#btnTambahAhli'); await page.waitForSelector('#pmK');
    await page.selectOption('#pmK', '4 NILAM'); assert.strictEqual(await page.locator('.pilih-m').count(), 5); await page.click('#pmSemua');
    await page.selectOption('#pmK', ''); await page.fill('#pmC', 'hana'); await page.click('.pilih-m'); assert.strictEqual(await teks(page, '#pmOk'), 'Tambah ahli (6)');
    await page.click('#pmOk'); await mesej(page, /6 ahli ditambah/); assert.strictEqual(await page.locator('#vApp .kb').count(), 6); await muat(page, 'ahli');
  });
  await uji('tampal senarai nama daripada Excel: nama dikenali, nama yang tiada disenaraikan', async () => {
    await page.click('#btnTampalNama'); await page.fill('#tnTeks', 'BIL\tNAMA\tKELAS\n1\tIzz Rayyan bin Hamdan\t5 ZAMRUD\n2. ZAFRAN BIN KHAIRUL\n3\tSITI SALAH EJAAN\t5');
    const h = await teks(page, '#tnHasil'); assert.ok(/2 murid dikenali/.test(h) && /\(1\): SITI SALAH EJAAN/.test(h), h); await page.click('#tnOk'); await mesej(page, /2 ahli ditambah/);
  });
  await uji('jawatan → carta organisasi dan PDF', async () => {
    for (const [n, j] of [['ADAM', 'Pengerusi'], ['ALYA', 'Naib Pengerusi'], ['AIMAN', 'Setiausaha'], ['DANISH', 'AJK Dokumentasi']]) { await page.click('#vApp .kb:has-text("' + n + '")'); await page.fill('#baJ', j); await page.click('#btnSimpanAhli'); await page.waitForSelector('#modalBorang', { state: 'hidden' }); }
    await ke(page, 'unit/K01/carta'); assert.deepStrictEqual((await page.locator('.nod small').allInnerTexts()), ['Guru Penasihat', 'Pengerusi', 'Naib Pengerusi', 'Setiausaha', 'AJK Dokumentasi']); await muat(page, 'carta');
    await page.click('button:has-text("PDF carta")'); await oprSedia(page); await page.locator('#oprIsi canvas').first().screenshot({ path: path.join(OUT, 'koku-pdf-carta.png') }); await page.click('#modalOpr .tutup-apung button');
  });
  await uji('perancangan tahunan', async () => {
    await ke(page, 'unit/K01/rancang'); await page.click('#btnUbahRancang'); assert.strictEqual(await page.locator('#rcSenarai .peserta').count(), 12);
    await page.fill('#rcSenarai .peserta:nth-child(1) [data-a]', 'Mesyuarat agung'); await page.fill('#rcSenarai .peserta:nth-child(1) [data-t]', '2026-01-14'); await page.click('#rcOk'); await mesej(page, /Perancangan disimpan/); assert.ok(/14 Jan/.test(await teks(page, '#vApp .jd')));
  });

  console.log('\n== Perjumpaan dan OPR ==');
  const FOTO = [fs.readFileSync(path.join(AKAR, 'assets/logo-smsks.png')), fs.readFileSync(path.join(AKAR, 'icons/icon-512.png'))].map((buffer, i) => ({ name: 'gambar' + i + '.png', mimeType: 'image/png', buffer }));
  await uji('rekod kehadiran: aktiviti daripada perancangan, H / T / S, kiraan; borang kekal jika keluar sebentar', async () => {
    await ke(page, 'unit/K01/perjumpaan'); await page.click('#btnRekodJumpa'); await page.waitForSelector('#fjKira div'); assert.strictEqual(await page.inputValue('#f_aktiviti'), 'Mesyuarat agung');
    await page.click('.kb:has-text("DANISH") .had button.t'); await page.click('.kb:has-text("ALYA") .had button.b'); await page.fill('.kb:has-text("ALYA") input', 'Sakit');
    assert.strictEqual((await teks(page, '#fjKira')).replace(/\s+/g, ' '), '6 Hadir 1 Tidak hadir 1 Bersebab 75% Kehadiran');
    await page.fill('#f_tempat', 'Bilik 1 Berlian'); await page.fill('#f_laporan', 'Guru penasihat memberi taklimat.\nPemilihan ahli jawatankuasa.\nPerbincangan aktiviti tahunan.'); await page.click('.cips button:has-text("Menilai")'); await page.click('.cips button:has-text("Kerjasama")');
    await page.setInputFiles('#fFoto', FOTO); await page.waitForSelector('.foto img >> nth=1'); await muat(page, 'borang perjumpaan'); await tangkap(page, '02-perjumpaan');
    await ke(page, 'k/kelab'); await page.goBack(); await page.waitForSelector('#fjKira div'); assert.strictEqual(await page.inputValue('#f_tempat'), 'Bilik 1 Berlian');
  });
  await uji('simpan dan hantar: PDF OPR satu halaman A4 disimpan dalam Google Drive', async () => {
    await page.click('#btnHantar'); await mesej(page, /OPR dihantar.*disimpan dalam Google Drive/); await page.waitForSelector('.cp.hantar');
    const f = [...p.drive.fail.values()].filter((x) => x.jenis === 'application/pdf'); assert.deepStrictEqual(f.map((x) => x.nama), ['OPR Perjumpaan 1 Persatuan Bahasa Melayu 2026-10-21.pdf']);
    const bait = Uint8Array.from(f[0].bait.map((b) => b & 255)); fs.writeFileSync(path.join(OUT, 'koku-opr-perjumpaan.pdf'), bait); assert.strictEqual((await PDFDocument.load(bait)).getPageCount(), 1);
    await page.click('#vApp .kb'); await oprSedia(page); await page.locator('#oprIsi canvas').first().screenshot({ path: path.join(OUT, 'koku-pdf-perjumpaan.png') });
    assert.deepStrictEqual([await page.locator('#btnUbahRekod').count(), await page.locator('[data-aksi="sah"]').count()], [1, 0]); await page.keyboard.press('Escape');
  });
  await uji('ralat pelayan kelihatan dan borang tidak hilang (bil. berulang)', async () => {
    await page.click('#btnRekodJumpa'); await page.waitForSelector('#f_bil'); await page.fill('#f_bil', '1'); await page.fill('#f_aktiviti', 'Ujian'); await page.click('#btnDraf'); await mesej(page, /sudah direkod/); assert.strictEqual(await page.inputValue('#f_aktiviti'), 'Ujian'); await ke(page, '');
  });

  console.log('\n== Tetapan dan semakan (admin) ==');
  const adm = await buka(ADMIN, { viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  await uji('admin: jubin Tetapan dan Semakan (lencana 1); akses, penyelaras dan markah disimpan', async () => {
    await adm.waitForSelector('.jubin[data-ke="tetapan"]'); assert.strictEqual(await teks(adm, '.jubin[data-ke="menunggu"] .bil-j'), '1'); await muat(adm, 'utama desktop'); await tangkap(adm, '03-utama-desktop');
    await adm.click('.jubin[data-ke="tetapan"]'); await adm.fill('#tgRumah input', 'BADRUL BIN HASSAN'); await adm.dispatchEvent('#tgRumah input', 'change'); await adm.waitForSelector('#tgRumah .orang'); await adm.click('#btnSimpanAkses'); await mesej(adm, /Tetapan disimpan/); await adm.waitForSelector('#tgRumah .orang');
    assert.deepStrictEqual(await adm.$$eval('[data-m^="mRumah.capai.kebangsaan"], [data-m="mRumah.sertai.kebangsaan"]', (x) => x.map((i) => i.value)), ['17', '17', '16', '15', '', '', '17', '16', '15', '']); await tangkap(adm, '17-markah');
    await adm.fill('[data-m="mRumah.capai.sekolah.johan"]', '9'); await adm.fill('[data-m="mRumah.sertai.sekolah"]', '1'); await adm.click('#btnSimpanRumah'); await adm.waitForFunction(() => D.tetapan.mRumah.capai.sekolah.johan === 9);
    await adm.fill('[data-m="pajsk.hadir"]', '40'); await adm.fill('[data-m="pajsk.jawatan.Pengerusi"]', '10'); await adm.fill('[data-m="pajsk.sertai.sekolah"]', '5'); await adm.fill('[data-m="pajsk.capai.sekolah.johan"]', '8'); await tangkap(adm, '04-tetapan-desktop'); await adm.click('#btnSimpanPajsk'); await adm.waitForFunction(() => D.tetapan.pajsk.hadir === 40);
    assert.deepStrictEqual(await adm.evaluate(() => [D.tetapan.ubahRumah, D.tetapan.pajsk.capai.sekolah, D.tetapan.mRumah.sertai.sekolah, D.tetapan.mRumah.capai.sekolah]), [['BADRUL BIN HASSAN'], { johan: 8, naib: 7, ketiga: 6, keempat: 5, kelima: 4, emas: 8, perak: 7, gangsa: 6 }, 1, { johan: 9, naib: 7, ketiga: 6, emas: 8, perak: 7, gangsa: 6 }]);
  });
  await uji('pulangkan dengan sebab → guru membetulkan → hantar semula → sahkan; rekod dikunci', async () => {
    await ke(adm, 'menunggu'); await adm.click('#vApp .kb'); await oprSedia(adm); await adm.click('[data-aksi="pulang"]'); await adm.fill('#plSebab', 'Tambah objektif'); await adm.click('#plOk'); await mesej(adm, /dipulangkan/); assert.ok(/Tiada OPR menunggu/.test(await teks(adm, '#vApp')));
    await page.click('#btnSegar'); await page.waitForFunction(() => !document.querySelector('#btnSegar.pusing')); await ke(page, 'unit/K01/perjumpaan'); await page.click('#vApp .kb:has-text("Mesyuarat agung")'); await oprSedia(page); assert.ok(/Tambah objektif/.test(await teks(page, '#oprMaklumat'))); await page.click('#btnUbahRekod'); await page.waitForSelector('#f_objektif');
    assert.deepStrictEqual([await page.locator('.foto img').count(), await page.locator('.had .t.on').count()], [2, 1]); await page.fill('#f_objektif', 'Memilih ahli jawatankuasa'); await page.click('#btnHantar'); await mesej(page, /OPR dihantar/);
    await adm.click('#btnSegar'); await adm.waitForSelector('#vApp .kb'); await adm.click('#vApp .kb'); await oprSedia(adm); await adm.click('[data-aksi="sah"]'); await mesej(adm, /OPR disahkan.*Google Drive/);
    await page.click('#btnSegar'); await page.waitForSelector('.cp.sah'); await page.click('#vApp .kb:has-text("Mesyuarat agung")'); await oprSedia(page); assert.strictEqual(await page.locator('#btnUbahRekod').count(), 0); await page.keyboard.press('Escape');
    assert.strictEqual([...p.drive.fail.values()].filter((x) => x.jenis === 'application/pdf' && !x.dibuang).length, 1);
  });

  console.log('\n== Pertandingan, rumah sukan, PAJSK ==');
  await uji('rekod pertandingan: murid dari APDM, markah rumah bagi setiap murid dikira terus', async () => {
    await ke(page, 'tanding'); await page.click('#btnRekodTanding'); await page.waitForSelector('#f_n'); await page.fill('#f_n', 'Pertandingan Pantun KUSESS'); await page.click('#btnPilihPeserta'); await page.selectOption('#pmK', '4 NILAM'); await page.click('#pmSemua'); await page.click('#pmOk');
    assert.strictEqual(await page.locator('#ftPeserta .peserta').count(), 5); for (const n of ['ADAM', 'NUR AISYAH']) await page.selectOption('.peserta:has-text("' + n + '") select', 'johan');
    assert.ok(/Perdana \+1, Satria \+1, Waja \+20, Wira \+1/.test(await teks(page, '#ftKira')), await teks(page, '#ftKira')); await page.fill('#f_impak', 'Murid lebih yakin.\nBakat baharu dikenal pasti.'); await page.fill('#f_isu', 'Murid kelaparan'); await page.fill('#f_baik', 'Sediakan makanan ringan'); await muat(page, 'borang pertandingan'); await tangkap(page, '05-pertandingan');
    await page.click('#btnHantar'); await mesej(page, /OPR dihantar/); await ke(page, 'rumah'); assert.ok(/Waja\s+20/.test((await teks(page, '#vApp')).replace(/\n/g, ' '))); await muat(page, 'rumah'); await tangkap(page, '06-rumah');
    // warna rumah (pengguna, 29 Dis 2026): Perdana kuning, Satria hijau, Waja merah, Wira biru
    assert.deepStrictEqual(await page.$$eval('.rmh', (x) => Object.fromEntries(x.map((r) => [r.querySelector('b').textContent, r.querySelector('i').style.background]).sort())),
      { Perdana: 'rgb(234, 179, 8)', Satria: 'rgb(30, 122, 58)', Waja: 'rgb(198, 40, 40)', Wira: 'rgb(21, 83, 168)' });
  });
  await uji('peserta ramai: senarai murid pada halaman kedua PDF; OPR kekal satu halaman', async () => {
    await ke(page, 'tanding'); await page.click('#btnRekodTanding'); await page.waitForSelector('#f_n'); await page.fill('#f_n', 'Merentas Desa Sekolah'); await page.click('#btnPilihPeserta'); await page.selectOption('#pmK', '1 INTAN'); await page.click('#pmSemua'); await page.click('#pmOk'); await page.click('#btnDraf'); await mesej(page, /draf/);
    await page.click('#vApp .kb:has-text("Merentas Desa")'); await oprSedia(page); assert.strictEqual(await page.locator('#oprIsi canvas').count(), 2); await page.locator('#oprIsi canvas').nth(1).screenshot({ path: path.join(OUT, 'koku-pdf-lampiran.png') });
    const [turun] = await Promise.all([page.waitForEvent('download'), page.click('#btnMuatOpr')]); assert.strictEqual(turun.suggestedFilename(), 'OPR Merentas Desa Sekolah 2026-10-21.pdf');
    await page.click('#btnPadamRekod'); await page.click('#sahOk'); await mesej(page, /Rekod dipadam/); assert.strictEqual(await page.locator('#vApp .kb:has-text("Merentas Desa")').count(), 0);
    await page.click('#vApp .kb:has-text("Pantun")'); await oprSedia(page); await page.locator('#oprIsi canvas').first().screenshot({ path: path.join(OUT, 'koku-pdf-pertandingan.png') }); assert.strictEqual(await page.locator('#oprIsi canvas').count(), 1); await page.keyboard.press('Escape');
  });
  await uji('muat turun senarai ahli: PDF, Excel dan CSV', async () => {
    await ke(page, 'unit/K01/ahli'); await page.waitForSelector('[data-eksport="csv"]'); const bil = await page.locator('#vApp .kb').count();
    const turun = async (j) => { const [t] = await Promise.all([page.waitForEvent('download'), page.click('[data-eksport="' + j + '"]')]); return [t.suggestedFilename(), fs.readFileSync(await t.path())]; };
    const [n1, csv] = await turun('csv'), b = csv.toString('utf8').trim().split('\r\n'); assert.deepStrictEqual([n1, b.length, b[0].replace('\ufeff', '')], ['Senarai ahli Persatuan Bahasa Melayu 2026.csv', bil + 1, '"Bil.","Nama","Kelas","Jantina","Rumah sukan","Jawatan"']); assert.ok(b.some((r) => /^"1","ADAM HARIZ BIN SHAHRUL","4 NILAM","Lelaki","Waja","Pengerusi"$/.test(r)), b[1]);
    const [n2, xl] = await turun('xlsx'); assert.strictEqual(n2, 'Senarai ahli Persatuan Bahasa Melayu 2026.xlsx'); assert.strictEqual(xl.slice(0, 2).toString(), 'PK'); fs.writeFileSync(path.join(OUT, 'koku-ahli.xlsx'), xl);
    await page.click('[data-eksport="pdf"]'); await oprSedia(page); await page.locator('#oprIsi canvas').first().screenshot({ path: path.join(OUT, 'koku-pdf-ahli.png') }); const [t] = await Promise.all([page.waitForEvent('download'), page.click('#btnMuatOpr')]); assert.strictEqual(t.suggestedFilename(), 'Senarai ahli Persatuan Bahasa Melayu 2026.pdf'); await page.keyboard.press('Escape');
  });
  await uji('guru penasihat dan kehadiran; visi, misi, logo dan perlembagaan', async () => {
    await ke(page, 'unit/K01/guru'); await page.waitForSelector('.guru-h'); const g = (await teks(page, '#vApp .guru-h')).replace(/\s+/g, ' '); assert.ok(/AMINAH BINTI ALI Hadir \d\/\d/.test(g), g); await muat(page, 'guru'); await tangkap(page, '08-guru');
    await page.click('#btnPdfGuru'); await oprSedia(page); await page.locator('#oprIsi canvas').first().screenshot({ path: path.join(OUT, 'koku-pdf-guru.png') }); await page.keyboard.press('Escape');
    await ke(page, 'unit/K01/profil'); await page.click('#btnUbahProfil'); await page.setInputFiles('#pfFail', path.join(AKAR, 'assets', 'logo-smsks.png')); await page.waitForSelector('#pfLogo img'); await page.fill('#pfVisi', 'Persatuan yang unggul'); await page.fill('#pfMisi', 'Memartabatkan bahasa\nMelahirkan pemidato'); await page.click('#pfSimpan'); await mesej(page, /disimpan/);
    await page.waitForSelector('.logo-u img'); assert.ok(/Persatuan yang unggul/.test(await teks(page, '#vApp'))); await muat(page, 'profil'); await tangkap(page, '09-profil');
    const pdf = await PDFDocument.create(); pdf.addPage(); pdf.addPage();
    await ke(page, 'unit/K01/perlembagaan'); await page.setInputFiles('#pbFail', { name: 'Perlembagaan PBM.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) }); await mesej(page, /Perlembagaan disimpan/); assert.strictEqual(await teks(page, '#pbNama'), 'Perlembagaan PBM.pdf');
    await page.click('#btnBukaPb'); await oprSedia(page); assert.strictEqual(await page.locator('#oprIsi canvas').count(), 2); await page.keyboard.press('Escape'); await muat(page, 'perlembagaan');
  });
  await uji('laporan tahunan: dijana daripada rekod, teks diubah kekal, medan kosong kembali automatik, PDF ke Drive', async () => {
    await ke(page, 'unit/K01/laporan'); await page.waitForSelector('#btnSimpanLaporan');
    const v = (k) => page.inputValue('#l_' + k); assert.ok(/Peringkat Sekolah, Pertandingan Pantun KUSESS, Johan \(2 murid\)/.test(await v('pencapaian')), await v('pencapaian')); assert.deepStrictEqual([await v('cabaran'), await v('cadangan')], ['Murid kelaparan', 'Sediakan makanan ringan']); assert.ok(/Murid lebih yakin\.\nBakat baharu/.test(await v('impak')));
    await page.fill('#l_kekuatan', 'Komitmen ahli sangat baik'); await page.fill('#l_cabaran', ''); await page.fill('.akt-l:has-text("Pantun") input', 'Johan keseluruhan'); await muat(page, 'laporan'); await tangkap(page, '10-laporan');
    await page.click('#btnSimpanLaporan'); await mesej(page, /Laporan dan PDF disimpan/); await oprSedia(page); const n = await page.locator('#oprIsi canvas').count();
    for (let i = 0; i < n; i++) await page.locator('#oprIsi canvas').nth(i).screenshot({ path: path.join(OUT, 'koku-pdf-laporan-' + (i + 1) + '.png') }); await page.keyboard.press('Escape');
    assert.deepStrictEqual([await v('kekuatan'), await v('cabaran'), await page.inputValue('.akt-l:has-text("Pantun") input')], ['Komitmen ahli sangat baik', 'Murid kelaparan', 'Johan keseluruhan']);
    assert.strictEqual([...p.drive.fail.values()].filter((x) => /^Laporan tahunan/.test(x.nama || '') && !x.dibuang).length, 1);
    const pb = await buka(BADRUL, {}, '#unit/K01/laporan'); await pb.waitForSelector('#btnPdfLaporan'); assert.strictEqual(await pb.locator('#btnSimpanLaporan, #vApp textarea').count(), 0); await pb.click('#btnPdfLaporan'); await oprSedia(pb); await pb.context().close();
  });
  await uji('penilaian PAJSK: beberapa murid sekali gus, maksimum 4 ciri, prapapar penilaian lama; guru lain melihat sahaja', async () => {
    await ke(page, 'unit/K01/nilai'); await page.waitForSelector('#nlSenarai .nl'); assert.ok(await page.locator('#nlOk').isDisabled()); await page.click('#nlBelum'); assert.strictEqual(await teks(page, '#nlOk'), 'Nilai 8 murid'); await muat(page, 'penilaian');
    await page.click('#nlOk'); for (const z of ['pimpin', 'urus', 'masa', 'cuba']) await page.click('#nlKm [data-z="' + z + '"]'); assert.ok(/10\/10/.test(await teks(page, '#nlKira')) && await page.locator('#nlKm [data-z="minat"]').isDisabled()); await page.selectOption('#nlKh', 'sokongan'); await page.screenshot({ path: path.join(OUT, 'koku-20-penilaian-borang.png') });
    await page.click('#nlSimpan'); await mesej(page, /Penilaian 8 murid disimpan/); assert.ok(/8\/8 dinilai/.test(await teks(page, '#vApp'))); await tangkap(page, '19-penilaian');
    await page.click('.nl:has-text("ADAM")'); await page.click('#nlOk'); assert.deepStrictEqual([await page.locator('#nlKm .on').count(), await page.inputValue('#nlKh')], [4, '']); await page.click('#nlKm [data-z="cuba"]'); await page.click('#nlSimpan'); await mesej(page, /Penilaian 1 murid/);
    const t = (await teks(page, '.nl:has-text("ADAM")')).replace(/\s+/g, ' '); assert.ok(/Komitmen 8\/10 · Khidmat 10\/10 \(rekod sekolah\) 39.33\/110/.test(t), t);
    const pb = await buka(BADRUL, {}, '#unit/K01/nilai'); await pb.waitForSelector('#nlSenarai .kb'); assert.strictEqual(await pb.locator('#nlSenarai input, #nlOk').count(), 0); await pb.context().close();
  });
  await uji('pangkat badan beruniform: ramai sekali gus dalam Penilaian, seorang dalam tab Ahli, lajur Pangkat dalam eksport; unit lain tiada pilihan pangkat', async () => {
    assert.strictEqual(await page.locator('#nlPangkat').count(), 0); p.panggil(tA, 'simpanUnit', { id: 'U04', n: 'Kadet Remaja Sekolah', penasihat: ['BADRUL BIN HASSAN'] }); const mu = p.panggil(tA, 'senaraiMurid').murid.filter((m) => /DELIMA/.test(m[2])).map((m) => m[0]); p.panggil(tA, 'tambahAhli', 'U04', mu);
    const pb = await buka(BADRUL, {}, '#unit/U04/nilai'); await pb.waitForSelector('#nlPangkat'); await pb.click('#nlSemua'); await pb.click('#nlPangkat'); assert.ok(/Pegawai Waran I \(10 markah\)/.test(await teks(pb, '#pkP'))); await pb.selectOption('#pkP', 'Sarjan'); await pb.click('#pkSimpan'); await mesej(pb, /Pangkat \d murid disimpan/);
    assert.ok(/Ahli · Sarjan 7\/10/.test(await teks(pb, '#nlSenarai'))); await muat(pb, 'pangkat'); await tangkap(pb, '22-pangkat');
    await ke(pb, 'unit/U04/ahli'); await pb.click('#vApp .kb >> nth=0'); assert.strictEqual(await pb.inputValue('#baP'), 'Sarjan'); await pb.selectOption('#baP', 'Koperal'); await pb.click('#btnSimpanAhli'); await mesej(pb, /Jawatan disimpan/); assert.ok(/· Koperal/.test(await teks(pb, '#vApp')));
    const [f] = await Promise.all([pb.waitForEvent('download'), pb.click('[data-eksport="csv"]')]); assert.ok(/"Jawatan","Pangkat"[\s\S]*"Ahli","Koperal"/.test(fs.readFileSync(await f.path(), 'utf8'))); await pb.click('[data-eksport="pdf"]'); await oprSedia(pb); await pb.locator('#oprIsi canvas').first().screenshot({ path: path.join(OUT, 'koku-pdf-ahli-pangkat.png') }); await pb.context().close();
    p.panggil(tA, 'simpanUnit', { id: 'U04', n: 'Kadet Remaja Sekolah', penasihat: ['CHE SITI BINTI YUSOF'] });          // ujian seterusnya: BADRUL bukan penasihat mana-mana unit
  });
  await uji('PAJSK kelas, pecahan murid dan eksport CSV', async () => {
    await ke(page, 'pajsk/4%20NILAM'); await page.waitForSelector('#pjKelas'); const b = (await teks(page, '#vApp .jd tr:has-text("ADAM")')).replace(/\s+/g, ' '); assert.ok(/39.33 – – 17.88 E$/.test(b), b); await muat(page, 'pajsk'); await page.click('#pjCara summary'); await muat(page, 'jadual KPM'); await tangkap(page, '21-pajsk-kelas');
    const [turun] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]); assert.ok(/ADAM HARIZ/.test(fs.readFileSync(await turun.path(), 'utf8')));
    await page.click('#vApp .jd button:has-text("ALYA")'); await page.waitForSelector('text=1 bersebab'); await tangkap(page, '07-pajsk'); await muat(page, 'pecahan PAJSK');
    const h = (await teks(page, '#vApp')).replace(/\s+/g, ' '); assert.ok(/Hadir 0 daripada 1 perjumpaan, 1 bersebab/.test(h) && /Bersebab: Sakit/.test(h) && /Mesyuarat agung/.test(h) && /Pertandingan Pantun KUSESS/.test(h) && /Menunjukkan kepemimpinan \(3\)/.test(h) && /Rekod: Pertandingan Pantun/.test(h), h);
    await page.click('#btnPdfPajsk'); await oprSedia(page); const [pf] = await Promise.all([page.waitForEvent('download'), page.click('#btnMuatOpr')]); assert.ok(/^Laporan PAJSK ALYA .* 4 NILAM 2026\.pdf$/.test(pf.suggestedFilename()), pf.suggestedFilename()); fs.copyFileSync(await pf.path(), path.join(OUT, 'koku-pajsk.pdf')); await page.keyboard.press('Escape'); await page.click('#btnKepalaKembali'); await page.waitForSelector('#pjKelas'); await page.click('#btnPdfKelas'); await oprSedia(page); assert.ok(await page.locator('#oprIsi canvas').count() >= 5); await page.keyboard.press('Escape');
  });
  await uji('slip kokurikulum: bonus, slip seorang dan slip satu kelas (satu halaman setiap murid)', async () => {
    await ke(adm, 'slip/4%20NILAM'); await adm.waitForSelector('#btnSlipKelas'); await adm.click('#vApp tr:has-text("ADAM") .bonus-b'); await adm.fill('#bnJ', 'AJK Induk Sistem Rumah'); await adm.fill('#bnM', '5'); await adm.click('#bnSimpan'); await mesej(adm, /bonus disimpan/);
    const b = (await teks(adm, '#vApp tr:has-text("ADAM")')).replace(/\s+/g, ' '); assert.ok(/ 5 \d+ [A-E]$/.test(b), b); await tangkap(adm, '11-slip'); await adm.click('#vApp tr:has-text("ADAM") button[data-m]'); await oprSedia(adm); assert.strictEqual(await adm.locator('#oprIsi canvas').count(), 1);
    fs.writeFileSync(path.join(OUT, 'koku-pdf-slip.png'), Buffer.from(await adm.evaluate(() => document.querySelector('#oprIsi canvas').toDataURL('image/png').split(',')[1]), 'base64')); await adm.keyboard.press('Escape');
    const n = await adm.locator('#vApp .bonus-b').count(); await adm.click('#btnSlipKelas'); await adm.waitForFunction((x) => document.querySelectorAll('#oprIsi canvas').length === x, n); await adm.keyboard.press('Escape');
  });
  await uji('guru lain: jadual markah rumah sahaja boleh diubah; unit orang lain dibaca sahaja', async () => {
    const pb = await buka(BADRUL); await pb.waitForSelector('.jubin[data-ke="tetapan"]'); await ke(pb, 'tetapan'); assert.deepStrictEqual([await pb.locator('#btnSimpanRumah').count(), await pb.locator('#btnSimpanPajsk').count(), await pb.locator('#btnSimpanAkses').count()], [1, 0, 0]);
    await ke(pb, 'unit/K01/perjumpaan'); await pb.waitForSelector('.segmen'); assert.strictEqual(await pb.locator('#btnRekodJumpa').count(), 0); await ke(pb, 'tanding'); await pb.waitForSelector('#vApp .kb'); assert.strictEqual(await pb.locator('#btnRekodTanding').count(), 0); await pb.context().close();
  });
  await uji('murid: rekod sendiri, PAJSK dan pertandingan; tiada jubin guru', async () => {
    const pm = await buka(MURID, { viewport: { width: 360, height: 740 } }, '#tetapan'); await pm.waitForSelector('#vUtama:not(.tersembunyi)'); const t = await teks(pm, '#vUtama');
    assert.ok(/ADAM HARIZ/.test(t) && /Rumah Waja/.test(t) && /Pantun/.test(t) && /39.33/.test(t) && !/ALYA|DANISH/.test(t), t); assert.strictEqual(await pm.locator('.jubin').count(), 0); await muat(pm, 'murid'); await tangkap(pm, '08-murid'); await pm.click('#btnPajskSaya'); await oprSedia(pm); await pm.keyboard.press('Escape'); await pm.context().close();
  });
  await uji('360 px dan desktop: tiada limpahan pada semua halaman; sasaran sentuh ≥ 40 px', async () => {
    const pk = await buka(ADMIN, { viewport: { width: 360, height: 740 } }); await pk.waitForSelector('.jubin');
    for (const [pg, w] of [[pk, 360], [adm, 1366]]) for (const h of ['', 'k/kelab', 'unit/K01/ahli', 'unit/K01/carta', 'unit/K01/perjumpaan', 'unit/K01/rancang', 'unit/K01/tanding', 'unit/K01/guru', 'unit/K01/nilai', 'unit/K01/laporan', 'unit/K01/profil', 'unit/K01/perlembagaan', 'jumpa/K01/baharu', 'tanding', 'tandingan/baharu', 'rumah', 'pajsk/4%20NILAM', 'slip/4%20NILAM', 'pantau', 'belum', 'menunggu', 'tetapan', 'panduan']) {
      await ke(pg, h); await muat(pg, w + ' ' + h);
      const kecil = await pg.evaluate(() => [...document.querySelectorAll('main button, main select, main input:not([type=checkbox]):not([type=file])')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).map((b) => b.outerHTML.slice(0, 90))); assert.deepStrictEqual(kecil, [], h);
    }
    await tangkap(pk, '09-panduan'); await pk.context().close();
  });
  await uji('pemantauan: status setiap unit, tapis komponen dan perkara, petak membuka unit dan ← kembali, PDF dan Excel', async () => {
    // unit lain diisi berbeza-beza supaya jadual menyerupai keadaan sebenar
    const semua = p.panggil(tA, 'muatAwal').unit, png = fs.readFileSync(path.join(AKAR, 'icons/icon-192.png')).toString('base64');
    semua.forEach((u, i) => { if (u.id === 'K01') return; if (i % 9) p.panggil(tA, 'simpanUnit', { id: u.id, n: u.n, penasihat: i % 2 ? ['BADRUL BIN HASSAN'] : ['BADRUL BIN HASSAN', 'CHE SITI BINTI YUSOF'] }); if (i % 4) p.panggil(tA, 'simpanProfil', u.id, { visi: 'Visi', misi: i % 3 ? 'Misi' : '', logo: i % 5 ? '' : png });
      if (i % 3) p.panggil(tA, 'simpanRancang', u.id, Array.from({ length: i % 6 ? 6 : 12 }, (_, n) => ({ tarikh: n < 2 ? '2026-0' + (n + 2) + '-11' : '', aktiviti: 'Aktiviti ' + (n + 1) }))); if (i % 7 === 0) p.panggil(tA, 'simpanPerlembagaan', u.id, 'P.pdf', Buffer.from('%PDF-1.4 uji').toString('base64')); });
    await ke(adm, ''); await adm.click('#btnSegar'); await adm.waitForFunction(() => !document.querySelector('#btnSegar.pusing')); await adm.click('.jubin[data-ke="pantau"]'); await adm.waitForSelector('#ptJadual .pt-u >> nth=43');
    const petak = (pg, id, t) => pg.locator(`.pt-u[data-id="${id}"] .pt-s[data-t="${t}"]`);
    assert.strictEqual(await adm.locator('#ptJadual .pt-u:not(.pt-kepala)').count(), 43); await muat(adm, 'pantau desktop'); await tangkap(adm, '14-pantau-desktop');
    // K01: diisi oleh ujian terdahulu (ahli, OPR sah, laporan + PDF, profil dan perlembagaan); perancangan 1/12, tiada bendahari
    assert.deepStrictEqual(await adm.$$eval('.pt-u[data-id="K01"] .pt-s', (x) => x.map((b) => b.querySelector('small').textContent + ' ' + b.querySelector('b').textContent + ' ' + b.className.slice(5))),
      ['Guru 1 t2', 'Ahli 8 t2', 'Carta 2/3 t1', 'Rancang 1/12 t1', 'Jumpa 1/12 t1', 'OPR 2/2 t2', 'PAJSK 8/8 t2', 'Laporan Ada t2', 'Visi/misi Ada t2', 'Logo Ada t2', 'Perlemb. Ada t2', 'Tanding 1 info']);
    assert.ok(/8\/11 lengkap/.test(await teks(adm, '.pt-u[data-id="K01"] .pt-n')) && /Belum ada Bendahari/.test(await teks(adm, '.pt-u[data-id="K01"] .pt-n')));
    await adm.click('[data-k="uniform"]'); assert.strictEqual(await adm.locator('#ptJadual .pt-u:not(.pt-kepala)').count(), 7); await adm.click('[data-k=""]');
    await adm.click('[data-p="perlembagaan"]'); assert.ok(/Belum lengkap: Perlembagaan/.test(await teks(adm, '#vApp'))); assert.strictEqual(await adm.locator('.pt-u[data-id="K01"]').count(), 0); await tangkap(adm, '15-pantau-tapis');
    const [xl] = await Promise.all([adm.waitForEvent('download'), adm.click('[data-eksport="xlsx"]')]); assert.strictEqual(xl.suggestedFilename(), 'Pemantauan unit - belum lengkap Perlembagaan 2026.xlsx'); await adm.click('#ptSemua');
    const [xs] = await Promise.all([adm.waitForEvent('download'), adm.click('[data-eksport="xlsx"]')]); fs.copyFileSync(await xs.path(), path.join(OUT, 'koku-pantau.xlsx'));
    await adm.click('[data-eksport="pdf"]'); await oprSedia(adm); const [pf] = await Promise.all([adm.waitForEvent('download'), adm.click('#btnMuatOpr')]); fs.copyFileSync(await pf.path(), path.join(OUT, 'koku-pantau.pdf')); await adm.keyboard.press('Escape');
    await petak(adm, 'K01', 'rancang').click(); await adm.waitForSelector('#btnUbahRancang'); assert.ok(/#unit\/K01\/rancang$/.test(adm.url()));
    await adm.click('#btnUbahRancang'); await adm.fill('#rcSenarai .peserta:nth-child(2) [data-a]', 'Bengkel'); await adm.click('#rcOk'); await mesej(adm, /Perancangan disimpan/); await adm.click('#btnKepalaKembali');
    await adm.waitForSelector('#ptJadual'); assert.strictEqual(await petak(adm, 'K01', 'rancang').locator('b').textContent(), '2/12', 'kiraan selepas perubahan');
    // telefon: perkara yang lengkap disorok; guru biasa boleh melihat
    const pb = await buka(BADRUL, {}, '#pantau'); await pb.waitForSelector('#ptJadual'); assert.deepStrictEqual([await petak(pb, 'K01', 'ahli').isVisible(), await petak(pb, 'K01', 'rancang').isVisible()], [false, true]); await muat(pb, 'pantau telefon'); await tangkap(pb, '16-pantau-telefon'); await pb.context().close();
  });
  await uji('belum berunit: bilangan, tapisan, carian, masukkan seorang dan ramai murid ke unit, PDF / Excel / CSV; guru biasa melihat sahaja', async () => {
    await ke(adm, ''); await adm.click('#btnSegar'); await adm.waitForFunction(() => !document.querySelector('#btnSegar.pusing')); await adm.click('.jubin[data-ke="belum"]'); await adm.waitForSelector('#buSenarai .bu-m');
    const data = () => p.panggil(tA, 'belumUnit').murid, bil = async (k) => Number(await teks(adm, `.bu-t [data-p="${k}"] b`)), tiada = (i) => data().filter((m) => !m[i]).length;
    assert.deepStrictEqual([await bil(''), await bil('kelab'), await bil('uniform'), await bil('sukan'), await bil('semua')], [data().length, tiada(4), tiada(5), tiada(6), data().filter((m) => !m[4] && !m[5] && !m[6]).length]);
    assert.deepStrictEqual([await adm.locator('.bu-m').count(), await adm.locator('.bu-m input').count(), await adm.locator('#buMasuk').count()], [data().length, 0, 0]); await muat(adm, 'belum desktop'); await tangkap(adm, '17-belum-desktop');
    // carian: kotak kekal difokus; nama tidak dijumpai
    await adm.locator('#buC').pressSequentially('danish'); assert.deepStrictEqual([await adm.locator('.bu-m').count(), await adm.evaluate(() => document.activeElement.id)], [1, 'buC']); await adm.fill('#buC', 'zzz'); assert.ok(/Tiada murid sepadan/.test(await teks(adm, '#buSenarai'))); await adm.fill('#buC', '');
    // seorang murid melalui label merah
    const sukan = p.panggil(tA, 'muatAwal').unit.filter((u) => u.k === 'sukan'), s0 = tiada(6), m1 = data().find((m) => !m[6]);
    await adm.click(`.bu-m[data-m="${m1[0]}"] [data-k="sukan"]`); await adm.waitForSelector('#muU'); await adm.click('#muOk'); assert.ok(await adm.locator('#modalBorang').isVisible(), 'unit belum dipilih');
    await adm.selectOption('#muU', sukan[0].id); await adm.click('#muOk'); await mesej(adm, /1 ahli ditambah/); await adm.waitForSelector('#buSenarai .bu-m'); assert.deepStrictEqual([await bil('sukan'), tiada(6)], [s0 - 1, s0 - 1]);
    // satu kelas sekali gus
    await adm.click('.bu-t [data-p="sukan"]'); await adm.selectOption('#buK', '1 INTAN'); assert.strictEqual(await adm.locator('.bu-m').count(), data().filter((m) => m[2] === '1 INTAN' && !m[6]).length); assert.strictEqual(await adm.locator('#buMasuk').isDisabled(), true);
    const n = await adm.locator('.bu-m').count(); await adm.click('#buSemua'); assert.ok((await teks(adm, '#buMasuk')).includes('(' + n + ')')); await adm.locator('.bu-m input').first().uncheck(); await tangkap(adm, '18-belum-tanda');
    await adm.click('#buMasuk'); await adm.selectOption('#muU', sukan[1].id); await adm.click('#muOk'); await mesej(adm, new RegExp((n - 1) + ' ahli ditambah')); await adm.waitForSelector('#buSenarai .bu-m');
    assert.deepStrictEqual([await adm.locator('.bu-m').count(), await adm.locator('#buK').inputValue(), p.panggil(tA, 'unit', sukan[1].id).ahli.length], [1, '1 INTAN', n - 1]);
    // muat turun: semua kelas, belum lengkap
    await adm.selectOption('#buK', ''); await adm.click('.bu-t [data-p=""]');
    const [cs] = await Promise.all([adm.waitForEvent('download'), adm.click('[data-eksport="csv"]')]), csv = fs.readFileSync(await cs.path(), 'utf8'); assert.strictEqual(csv.trim().split('\r\n').length, data().length + 1); assert.ok(/"Tiada"/.test(csv) && /Kelab & Persatuan/.test(csv) && /^Murid belum berunit 2026\.csv$/.test(cs.suggestedFilename()), cs.suggestedFilename());
    const [xs] = await Promise.all([adm.waitForEvent('download'), adm.click('[data-eksport="xlsx"]')]); fs.copyFileSync(await xs.path(), path.join(OUT, 'koku-belum.xlsx'));
    await adm.click('[data-eksport="pdf"]'); await oprSedia(adm); const [pf] = await Promise.all([adm.waitForEvent('download'), adm.click('#btnMuatOpr')]); fs.copyFileSync(await pf.path(), path.join(OUT, 'koku-belum.pdf')); await adm.keyboard.press('Escape');
    // AMINAH (penasihat K01) hanya boleh memasukkan murid ke unitnya; komponen lain dibaca sahaja
    const pg = await buka(AMINAH, { viewport: { width: 360, height: 740 } }, '#belum'); await pg.waitForSelector('#buSenarai .bu-m'); assert.deepStrictEqual([await pg.locator('.bu-c button[data-k="kelab"]').count() > 0, await pg.locator('.bu-c button:not([data-k="kelab"])').count()], [true, 0]);
    await pg.click('.bu-t [data-p="uniform"]'); assert.strictEqual(await pg.locator('.bu-m input').count(), 0); await pg.click('.bu-t [data-p="kelab"]'); assert.ok(await pg.locator('.bu-m input').count() > 0); await muat(pg, 'belum telefon'); await tangkap(pg, '19-belum-telefon'); await pg.context().close();
  });
  await uji('guru menambah diri sendiri dan guru lain sebagai penasihat; admin memakai Urus guru penasihat', async () => {
    const id = p.panggil(tA, 'muatAwal').unit.find((u) => u.id !== 'K01' && !u.penasihat.some((n) => /SITI/.test(n))).id, guru = () => p.panggil(tA, 'unit', id).penasihat;
    const ps = await buka('g-33333333@moe-dl.edu.my', { viewport: { width: 360, height: 740 } }, '#unit/' + id + '/ahli'); await ps.waitForSelector('.segmen'); assert.strictEqual(await ps.locator('#btnTambahAhli').count(), 0);
    await ps.click('.segmen [data-t="guru"]'); await ps.waitForSelector('#btnJadiGuru'); assert.strictEqual(await ps.locator('#btnUrusGuru').count(), 0); await muat(ps, 'jadi guru'); await tangkap(ps, '20-jadi-guru');
    const asal = guru().length; await ps.click('#btnJadiGuru'); await ps.click('#sahBatal'); assert.strictEqual(guru().length, asal);
    await ps.click('#btnJadiGuru'); await ps.click('#sahOk'); await mesej(ps, /CHE SITI BINTI YUSOF kini guru penasihat/); assert.ok(guru().includes('CHE SITI BINTI YUSOF')); assert.strictEqual(await ps.locator('#btnJadiGuru').count(), 0);
    await ps.click('#btnTambahGuru'); await ps.click('#tpOk'); await mesej(ps, /Pilih nama guru/); await ps.fill('#tpGuru input', 'AMINAH BINTI ALI'); await ps.dispatchEvent('#tpGuru input', 'change'); await ps.waitForSelector('#tpGuru .orang'); await tangkap(ps, '21-tambah-guru'); await ps.click('#tpOk'); await mesej(ps, /AMINAH BINTI ALI kini guru penasihat/); assert.ok(guru().includes('AMINAH BINTI ALI'));
    await ke(ps, 'unit/' + id + '/ahli'); assert.strictEqual(await ps.locator('#btnTambahAhli').count(), 1); await ke(ps, ''); assert.ok(await ps.locator('#unitSaya .kb').count() >= 1); await ps.context().close();
    await ke(adm, 'unit/' + id + '/guru'); assert.deepStrictEqual([await adm.locator('#btnUrusGuru').count(), await adm.locator('#btnJadiGuru, #btnTambahGuru').count()], [1, 0]);
    p.panggil(tA, 'simpanUnit', { id, n: p.panggil(tA, 'unit', id).unit.n, penasihat: guru().filter((n) => !/AMINAH/.test(n)) });          // ujian seterusnya: AMINAH hanya ada satu unit
  });
  await uji('pengurusan kokurikulum: tambah fail dan pautan, semakan fail, terhad, carian, ubah, buang; guru biasa melihat sahaja', async () => {
    const pdf = await PDFDocument.create(); pdf.addPage([595, 842]); const isiPdf = Buffer.from(await pdf.save()), semak = () => teks(adm, '#dokSemak');
    await ke(adm, ''); await adm.click('.jubin[data-ke="urus"]'); await adm.waitForSelector('#dokUtama .kb'); assert.deepStrictEqual([await adm.locator('#dokUtama .kb').count(), await semak()], [6, '0/13 ada']);
    // daripada senarai "Belum ada": kategori dan jenis sudah dipilih
    await adm.click('.ds-j button >> nth=0'); await adm.waitForSelector('#dkOk'); const jenis = await adm.locator('#dkJ').inputValue(); assert.strictEqual(await adm.locator('#dkK').inputValue(), 'jk');
    await adm.click('#dkOk'); assert.ok(/Isi tajuk/.test(await teks(adm, '#dkRalat'))); await adm.fill('#dkT', 'Carta organisasi jawatankuasa kokurikulum 2026'); await adm.click('#dkOk'); assert.ok(/Pilih fail atau isi pautan/.test(await teks(adm, '#dkRalat')));
    await adm.setInputFiles('#dkF', { name: 'nota.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') }); await adm.click('#dkOk'); await mesej(adm, /PDF, Word/); assert.ok(await adm.locator('#dkOk').isVisible(), 'borang kekal selepas ralat pelayan');
    await adm.setInputFiles('#dkF', { name: 'Carta JK.pdf', mimeType: 'application/pdf', buffer: isiPdf }); await tangkapSkrin(adm, '23-dokumen-borang'); await adm.click('#dkOk'); await mesej(adm, /Dokumen disimpan/); await adm.waitForSelector('#btnTambahDok');
    assert.ok(/#urus\/jk$/.test(adm.url()) && (await teks(adm, '#vApp')).includes('✓ ' + jenis)); await adm.click('#btnKepalaKembali'); await adm.waitForSelector('#dokSemak'); assert.strictEqual(await semak(), '1/13 ada');
    // pautan, terhad, dan baki dokumen melalui pelayan supaya paparan menyerupai keadaan sebenar
    await adm.click('[data-k="jk"].kb'); await adm.click('#btnTambahDok'); await adm.fill('#dkT', 'Surat lantikan guru penasihat'); await adm.fill('#dkP', 'http://tidak-selamat.example'); await adm.click('#dkOk'); await mesej(adm, /https/);
    await adm.fill('#dkP', 'https://docs.google.com/document/d/abc'); await adm.check('#dkX'); await adm.click('#dkOk'); await mesej(adm, /Dokumen disimpan/); await adm.waitForSelector('.kb:has-text("Surat lantikan")');
    await adm.click('.kb:has-text("Surat lantikan")'); assert.deepStrictEqual([await adm.locator('#btnBukaDok').getAttribute('href'), await adm.locator('#btnBukaDok').getAttribute('rel')], ['https://docs.google.com/document/d/abc', 'noopener noreferrer']);
    await adm.click('#btnUbahDok'); await adm.fill('#dkT', 'Surat lantikan guru penasihat 2026'); await adm.click('#dkOk'); await mesej(adm, /Dokumen disimpan/); await adm.waitForSelector('.kb:has-text("penasihat 2026")'); assert.strictEqual(p.panggil(tA, 'dokumen', 2026).dokumen.find((d) => /lantikan/.test(d.t)).pautan, 'https://docs.google.com/document/d/abc', 'pautan kekal');
    for (const k of p.panggil(tA, 'dokumen', 2026).kategori.slice(0, 4)) for (const [i, j] of k.jenis.slice(0, k.teras).entries()) if (i % 3 !== 1) p.panggil(tA, 'simpanDokumen', { k: k.id, j, t: j + ' SMSKS 2026', tarikh: '2026-0' + (i + 1) + '-15', c: '', terhad: false, pautan: '', nama: j.replace(/[^\w ]/g, '') + (i ? '.xlsx' : '.pdf'), b64: i ? 'UEsDBA==' : isiPdf.toString('base64') });
    await ke(adm, ''); await adm.click('#btnSegar'); await adm.waitForFunction(() => !document.querySelector('#btnSegar.pusing')); await ke(adm, 'urus'); await adm.waitForSelector('#dokSemak'); await muat(adm, 'urus desktop'); await tangkap(adm, '24-urus-desktop');
    await adm.locator('#dokCari').pressSequentially('lantikan'); assert.deepStrictEqual([await adm.locator('#dokHasil .kb').count(), await adm.evaluate(() => document.activeElement.id), await adm.locator('#dokUtama').isVisible()], [1, 'dokCari', false]); await adm.fill('#dokCari', '');
    // PDF dibuka dalam aplikasi, fail lain dimuat turun
    await ke(adm, 'urus/jk'); await adm.click('.kb:has-text("Carta organisasi jawatankuasa kokurikulum 2026")'); await adm.click('#btnBukaDok'); await oprSedia(adm); await adm.keyboard.press('Escape');
    // guru biasa: tiada dokumen terhad, tiada butang tambah
    const pg = await buka(AMINAH, { viewport: { width: 360, height: 740 } }, '#urus'); await pg.waitForSelector('#dokUtama .kb'); await muat(pg, 'urus telefon'); await tangkap(pg, '25-urus-telefon'); assert.strictEqual(await pg.locator('#dokSemak, .ds-j').count(), 0, 'semakan fail hanya untuk pengurusan');
    await ke(pg, 'urus/jk'); await pg.waitForSelector('#vApp .kb'); await muat(pg, 'urus/jk telefon'); assert.deepStrictEqual([await pg.locator('#btnTambahDok').count(), /lantikan guru penasihat/i.test((await pg.locator('#vApp .kb').allInnerTexts()).join())], [0, false]);
    await pg.click('.kb:has-text("Carta organisasi jawatankuasa kokurikulum 2026")'); await pg.waitForSelector('#btnBukaDok'); assert.strictEqual(await pg.locator('#btnPadamDok').count(), 0); await pg.context().close();
    await adm.click('.kb:has-text("penasihat 2026")'); await adm.click('#btnPadamDok'); await adm.click('#sahOk'); await mesej(adm, /Dokumen dibuang/); assert.strictEqual(await adm.locator('.kb:has-text("penasihat 2026")').count(), 0);
  });
  await uji('Sukan Untuk Semua: tambah program, guru bertugas menanda kelas, statistik, belum menyertai, PDF dan eksport', async () => {
    await ke(adm, ''); await adm.click('.jubin[data-ke="sus"]'); await adm.waitForSelector('#btnTambahSus'); assert.ok(/Belum ada program/.test(await teks(adm, '#vApp')));
    await adm.click('#btnTambahSus'); await adm.waitForSelector('#f_n'); await adm.click('#btnSimpanSus'); await mesej(adm, /Isi nama program/);
    await adm.fill('#f_n', 'Merentas Desa SMSKS 2026'); await adm.fill('#f_masa', '7.30 – 10.00 pagi'); await adm.fill('#f_tempat', 'Laluan Kampung Kuantan'); await adm.fill('#fsGuru input', 'BADRUL BIN HASSAN'); await adm.dispatchEvent('#fsGuru input', 'change'); await adm.waitForSelector('#fsGuru .orang'); await tangkap(adm, '26-sus-borang');
    await adm.click('#btnSimpanSus'); await mesej(adm, /Program disimpan/); await adm.waitForSelector('.sus-k button'); const id = p.panggil(tA, 'sus', 2026).program[0].id;
    // guru bertugas (bukan pengurusan) merekod; guru lain melihat sahaja
    const pb = await buka(BADRUL, { viewport: { width: 360, height: 740 } }, '#sus/' + id); await pb.waitForSelector('.sus-k button'); assert.strictEqual(await pb.locator('#btnPadamSus').count(), 0); await muat(pb, 'sus program telefon');
    await pb.click('.sus-k [data-k="4 NILAM"]'); await pb.waitForSelector('#btnSimpanSk'); const n = await pb.locator('.pilih-m').count(); assert.ok((await teks(pb, '#skBil')).startsWith(n + '/' + n)); await pb.locator('.pilih-m input').first().uncheck(); await muat(pb, 'sus kelas telefon'); await tangkap(pb, '27-sus-kelas');
    await pb.click('#btnSimpanSk'); await mesej(pb, new RegExp('4 NILAM: ' + (n - 1) + ' murid direkod')); await pb.waitForSelector('.sus-k .ada'); await pb.click('.sus-k [data-k="4 NILAM"]'); await pb.waitForSelector('#skBil'); assert.ok((await teks(pb, '#skBil')).startsWith((n - 1) + '/' + n), 'tanda disimpan'); await pb.click('#btnKepalaKembali'); await pb.waitForSelector('.sus-k');
    await pb.click('.sus-k [data-k="1 INTAN"]'); await pb.click('#btnSimpanSk'); await mesej(pb, /1 INTAN: \d+ murid direkod/); await pb.click('#btnUbahSus'); await pb.waitForSelector('#f_laporan'); await pb.fill('#f_laporan', 'Larian 5 km (lelaki) dan 3 km (perempuan).\nMurid menunjukkan semangat yang baik.\nTambah stesen air pada tahun hadapan.'); await pb.click('#btnSimpanSus'); await mesej(pb, /Program disimpan/); await pb.waitForSelector('.sus-k'); await tangkap(pb, '28-sus-program');
    await ke(pb, 'sus/penyertaan'); await pb.waitForSelector('.pt-p'); await muat(pb, 'sus penyertaan telefon'); await tangkap(pb, '29-sus-penyertaan'); await pb.context().close();
    const pg = await buka(AMINAH, { viewport: { width: 360, height: 740 } }, '#sus/' + id); await pg.waitForSelector('.sus-k button'); assert.deepStrictEqual([await pg.locator('.sus-k button:not([disabled])').count(), await pg.locator('#btnUbahSus').count()], [0, 0]); await ke(pg, 'sus/' + id + '/4%20NILAM'); await pg.waitForSelector('#vApp .kad'); assert.ok(/tidak boleh direkod/.test(await teks(pg, '#vApp'))); await ke(pg, 'sus'); assert.strictEqual(await pg.locator('#btnTambahSus').count(), 0); await pg.context().close();
    // program dirancang dan sasaran tingkatan
    await ke(adm, 'sus/borang/baharu'); await adm.waitForSelector('#f_n'); await adm.fill('#f_n', 'Fun Ride Tingkatan 4'); await adm.selectOption('#f_j', 'rekreasi'); await adm.fill('#f_tarikh', '2026-11-20'); await adm.click('#fSasaran [data-s="4"]'); await adm.click('#btnSimpanSus'); await mesej(adm, /Program disimpan/); await adm.waitForFunction(() => /mulai tarikh program/.test(document.getElementById('vApp').innerText));
    await ke(adm, ''); await adm.click('#btnSegar'); await adm.waitForFunction(() => !document.querySelector('#btnSegar.pusing')); await ke(adm, 'sus'); await adm.waitForSelector('#susStat');
    const d = p.panggil(tA, 'sus', 2026), jum = d.kelas.reduce((a, k) => a + k[1], 0), ya = d.kelas.reduce((a, k) => a + k[2], 0); assert.strictEqual(d.belum.length, jum - ya); assert.ok((await teks(adm, '#susStat')).includes(ya + '/' + jum)); await muat(adm, 'sus desktop'); await tangkap(adm, '30-sus-desktop');
    // belum menyertai: tapis, cari, eksport
    await adm.click('.segmen [data-t="belum"]'); await adm.waitForSelector('#sbK'); await adm.selectOption('#sbK', '4 NILAM'); assert.strictEqual(await adm.locator('#sbSenarai .kb').count(), 1); await adm.selectOption('#sbK', '');
    const [cs] = await Promise.all([adm.waitForEvent('download'), adm.click('[data-eksport="csv"]')]); assert.strictEqual(fs.readFileSync(await cs.path(), 'utf8').trim().split('\r\n').length, d.belum.length + 1); await Promise.all([adm.waitForEvent('download'), adm.click('[data-eksport="xlsx"]')]);
    const simpanPdf = async (nama) => { await oprSedia(adm); const [f] = await Promise.all([adm.waitForEvent('download'), adm.click('#btnMuatOpr')]); fs.copyFileSync(await f.path(), path.join(OUT, nama)); await adm.keyboard.press('Escape'); };
    await adm.click('[data-eksport="pdf"]'); await simpanPdf('koku-sus-belum.pdf'); await ke(adm, 'sus'); await adm.click('#btnPdfSus'); await simpanPdf('koku-sus-tahunan.pdf');
    await ke(adm, 'sus/' + id); await adm.click('#btnPdfProgram'); await simpanPdf('koku-sus-program.pdf'); assert.strictEqual((await PDFDocument.load(fs.readFileSync(path.join(OUT, 'koku-sus-program.pdf')))).getPageCount(), 1);
    for (const h of ['urus', 'urus/jk', 'sus', 'sus/penyertaan', 'sus/belum', 'sus/' + id, 'sus/' + id + '/4%20NILAM', 'sus/borang/' + id]) { await ke(adm, h); const kecil = await adm.evaluate(() => [...document.querySelectorAll('main button, main select, main input:not([type=checkbox]):not([type=file])')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).map((b) => b.outerHTML.slice(0, 90))); assert.deepStrictEqual(kecil, [], h); }
    await ke(adm, 'sus'); const s0 = await adm.locator('#vApp .kb').count(); await adm.click('.kb:has-text("Fun Ride")'); await adm.click('#btnPadamSus'); await adm.click('#sahOk'); await mesej(adm, /Program dipadam/); await adm.waitForSelector('#susStat'); assert.strictEqual(await adm.locator('#vApp .kb').count(), s0 - 1);
  });
  await uji('buka 2027: salin guru penasihat, tempoh kemas kini 2026, kemudian 2026 ditutup', async () => {
    p.jam = '2026-12-28 09:00:00'; await ke(adm, 'tetapan');          // token tiruan memakai jam sebenar: jangan guna tarikh masa hadapan
     await adm.fill('#t_tahun', '2027'); await adm.fill('#t_kemas', '2027-01-31'); await adm.dispatchEvent('#t_kemas', 'change'); await adm.click('#btnSimpanTahun'); await mesej(adm, /Tetapan disimpan/);
    await ke(adm, ''); await adm.waitForSelector('#btnSalinGuru'); assert.ok(/Rekod 2026 masih boleh dikemas kini hingga 31 Jan 2027/.test(await teks(adm, '#vUtama'))); await tangkap(adm, '12-tahun-baharu'); await adm.click('#btnSalinGuru'); await adm.click('#sahOk'); await mesej(adm, /disalin ke \d+ unit/); assert.strictEqual(await adm.locator('#btnSalinGuru').count(), 0);
    await ke(page, ''); await page.reload(); await page.waitForSelector('#btnBukaLepas'); assert.ok(/^(2027|2026)/.test(await page.inputValue('.remah select'))); await page.click('#unitSaya .kb'); await page.waitForSelector('#btnImport'); assert.strictEqual(await page.locator('#vApp .kb').count(), 0);
    await ke(page, ''); await page.click('#btnBukaLepas'); await page.waitForFunction(() => /sedang membuka rekod 2026/.test(document.querySelector('#vUtama').innerText)); await muat(page, 'tahun lepas'); await tangkap(page, '13-tahun-lepas'); await page.click('#unitSaya .kb'); await page.waitForSelector('#btnTambahAhli'); assert.ok(await page.locator('#vApp .kb').count() > 0);
    await ke(page, 'unit/K01/perjumpaan'); await page.click('#btnRekodJumpa'); await page.waitForSelector('#f_aktiviti'); await page.fill('#f_aktiviti', 'Perjumpaan akhir 2026'); await page.fill('#f_tarikh', '2026-11-11'); await page.click('#btnDraf'); await mesej(page, /draf/);
    p.panggil(tA, 'simpanTetapan', { kemasHingga: '2026-12-20' }); await ke(page, ''); await page.selectOption('.remah select', '2027'); await page.waitForFunction(() => D.tahun === 2027 && !document.querySelector('#vUtama').classList.contains('tersembunyi')); await page.selectOption('.remah select', '2026'); await page.waitForFunction(() => /untuk rujukan sahaja/.test(document.querySelector('#vUtama').innerText));
    await page.click('#unitSaya .kb'); await page.waitForSelector('.segmen'); assert.strictEqual(await page.locator('#btnTambahAhli').count(), 0);
  });
  await uji('tiada ralat JavaScript sepanjang ujian; log keluar membuang data', async () => {
    assert.deepStrictEqual(semuaRalat, []); await page.click('#btnKeluar'); await page.waitForSelector('#vMasuk:not(.tersembunyi)'); assert.strictEqual(await page.evaluate(() => D === null && !document.getElementById('vApp').innerHTML), true);
  });

  await browser.close(); pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
  if (gagalList.length) { console.log(gagalList.map((x) => ' - ' + x).join('\n')); process.exit(1); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
