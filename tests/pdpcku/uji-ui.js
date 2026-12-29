/* Ujian hujung-ke-hujung PdPcku: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/pdpcku/index.html)
 * + API sebenar (Pdpcku.gs) di atas Google Sheet & Firebase Auth tiruan.
 * Guna: cd tests && npm install && node pdpcku/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiInduk, tokenUji } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const AMINAH = 'g-11111111@moe-dl.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', LUAR = 'g-99999999@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const HARI = '2026-11-12';          // Khamis. Mesti tarikh yang sudah lepas: token Firebase tiruan memakai jam sebenar pelayar, jadi jam pelayan tiruan tidak boleh di hadapannya

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 16).join('\n      ')); }
}

(async () => {
  const p = isiInduk(muatPelayan());
  p.jam = HARI + ' 08:10:00';                     // waktu 2 (8:00–8:30) sedang berlangsung
  const buku = () => p.buku.get(p.props.get('PC_SS'));
  const barisSesi = () => buku().sheets['Sesi 2026-11'].d.slice(1).filter((r) => r[0] && !r[16]);
  const idMurid = {};
  p.panggil(tokenUji(AMINAH), 'muridKelas', ['4 NILAM', '4 DELIMA', '5 ZAMRUD']).forEach((m) => { idMurid[m.nama.split(' ')[0]] = m.id; });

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
    if (fail === '/pdpcku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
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
  const fonSebenar = process.argv.indexOf('--fon') >= 0;          // tangkapan skrin dengan fon Poppins sebenar (perlu internet)
  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    if (!fonSebenar) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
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
  const mesejAda = (page, pola) => page.waitForFunction((s) => new RegExp(s).test(document.getElementById('mesej').textContent), pola.source);
  const tiadaLimpahan = async (page, nama) => {
    const l = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('.kad, .kepala-sesi')].filter((k) => k.offsetParent).map((k) => Math.round(k.getBoundingClientRect().right))]);
    assert.ok(l[0] <= l[1] && l.slice(2).every((x) => x <= l[1]), nama + ' melimpah: ' + JSON.stringify(l));
  };
  const tandaMurid = (page, nama, jenis) => page.click('#senaraiMurid .murid:has-text("' + nama + '") .tiga button.' + jenis);

  console.log('\n== Log masuk (telefon) ==');
  const { page, ralat } = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(asas + '/pdpcku/');
  await uji('tanpa log masuk: amaran, tiada rekod; akaun luar UsersGuru ditolak', async () => {
    await page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.ok(/hanya untuk guru/.test(await teks(page, '#vMasuk')) && !(await nampak(page, '#vApp')));
    await logGoogle(page, LUAR);
    await page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.ok(/AMARAN.*tiada dalam senarai guru/.test(await teks(page, '#tiadaTeks')));
    await tangkap(page, 'pdpcku-01-ditolak');
  });
  await uji('guru masuk: tab Semak dengan 16 waktu (rehat dan makan tidak boleh dipilih), tiada tab Admin', async () => {
    await logGoogle(page, AMINAH, '#vTiada button:has-text("Tukar akaun Google")');
    await page.waitForSelector('#kadBaharu');
    assert.deepStrictEqual([await page.locator('#bWaktu button').count(), await page.locator('#bWaktu button.bukan').allInnerTexts().then((t) => t.map((x) => x.split('\n')[0])), await page.locator('#tabBtnAdmin').isVisible(),
      await page.locator('#bWaktu button.on').evaluateAll((b) => b.map((x) => x.dataset.w)), await page.locator('#bTing button').allInnerTexts()],
      [16, ['Rehat', 'Makan'], false, ['2'], ['T4', 'T5']]);     // waktu semasa (8:10 pagi = waktu 2) dipilih awal
    assert.ok(/Belum ada sesi direkod/.test(await teks(page, '#kadHariIni')));
    await page.click('#bWaktu button.bukan >> nth=0', { force: true });
    await mesejAda(page, /Waktu 6 ialah waktu rehat/);
    await tiadaLimpahan(page, 'semak');
    await tangkap(page, 'pdpcku-02-semak', true);
  });

  console.log('\n== Semak murid ==');
  await uji('pilih julat waktu, mata pelajaran dan kelas; senarai murid bermula Hadir', async () => {
    await page.click('#btnBuka');
    await mesejAda(page, /Pilih mata pelajaran/);
    await page.click('#bWaktu button[data-w="1"]');
    await page.click('#bWaktu button[data-w="2"]');
    assert.deepStrictEqual([await page.locator('#bWaktu button.on').evaluateAll((b) => b.map((x) => x.dataset.w)), /Waktu 1–2 · 7:30–8:30/.test(await teks(page, '#bWaktuTeks'))], [['1', '2'], true]);
    await page.selectOption('#bSubjek', 'Matematik');
    await page.click('#btnBuka');
    await mesejAda(page, /Pilih kelas/);
    await page.click('#bKelas button[data-k="4 NILAM"]');
    await page.click('#btnBuka');
    await page.waitForSelector('#senaraiMurid .murid');
    assert.deepStrictEqual([await page.locator('#senaraiMurid .murid').count(), await page.locator('#senaraiMurid .tiga .h.on').count(), (await teks(page, '#kiraSesi')).replace(/\s+/g, ' '),
      /Matematik · 4 NILAM/.test(await teks(page, '#kepalaSesi')), /Waktu 1–2 \(7:30–8:30\)/.test(await teks(page, '#kepalaSesi'))], [5, 5, '5 Hadir 0 Tiada 0 Bersebab 0 Lewat', true, true]);
  });
  await uji('tanda Tiada dan Bersebab (dengan sebab), simpan; sesi muncul sebagai Direkod', async () => {
    await tandaMurid(page, 'NUR AISYAH', 't');
    // S membuka popup sebab; status hanya berubah apabila satu sebab ditekan
    await tandaMurid(page, 'ALYA MAISARAH', 's');
    await page.waitForSelector('#modalPilih:not(.tersembunyi) .pad-sebab');
    assert.deepStrictEqual([await teks(page, '#pilihTajuk'), await page.locator('.pad-sebab button').count(), await page.locator('.pad-sebab button.on').count(), (await teks(page, '#kiraSesi')).replace(/\s+/g, ' '),
      /ALYA MAISARAH BINTI RAZAK/.test(await teks(page, '#pilihIsi'))], ['Bersebab', 5, 0, '4 Hadir 1 Tiada 0 Bersebab 0 Lewat', true]);
    await tangkap(page, 'pdpcku-03b-sebab-popup');
    await page.click('.pad-sebab button:has-text("Outing / PB")');
    await page.waitForSelector('#modalPilih', { state: 'hidden' });
    assert.deepStrictEqual([(await teks(page, '#kiraSesi')).replace(/\s+/g, ' '), await page.locator('#senaraiMurid .murid.tiada').count(), /Bersebab: Outing \/ PB/.test(await teks(page, '#senaraiMurid'))], ['3 Hadir 1 Tiada 1 Bersebab 0 Lewat', 1, true]);
    await tiadaLimpahan(page, 'senarai');
    const butang = await page.locator('#senaraiMurid .tiga button').first().boundingBox();
    assert.ok(butang.width >= 44 && butang.height >= 44, 'sasaran sentuh: ' + JSON.stringify(butang));
    await tangkap(page, 'pdpcku-03-senarai', true);
    await page.click('#btnSimpanSesi');
    await mesejAda(page, /Kehadiran disimpan: 3 hadir, 1 tiada, 1 bersebab/);
    const b = barisSesi();
    assert.deepStrictEqual([b.length, b[0].slice(1, 7), b[0].slice(11, 14), JSON.parse(b[0][18]).map((x) => [x.n.split(' ')[0], x.s, x.c])],
      [1, [HARI, '1', '2', 'Matematik', 'kelas', '4 NILAM'], ['5', '1', '1'], [['ALYA', 'b', 'Outing / PB'], ['NUR', 't', '']]]);
    assert.ok(/Direkod/.test(await teks(page, '#kadHariIni .pintas.siap')) && /3 hadir · 1 tiada/.test(await teks(page, '#kadHariIni')) && !(await page.locator('#semakPerhatian').count()));
  });
  await uji('petunjuk daripada sesi guru lain: "Tiada juga" dan "Hadir pada waktu lain"; selepas simpan kad Perlu perhatian', async () => {
    p.jam = HARI + ' 09:10:00';
    p.panggil(tokenUji(BADRUL), 'simpanSesi', { tarikh: HARI, w1: 3, w2: 4, subjek: 'Fizik', kelas: ['4 NILAM'], catat: [{ i: idMurid.NUR, s: 't' }] });
    p.jam = HARI + ' 09:40:00';
    await page.click('#bWaktu button[data-w="5"]');
    await page.selectOption('#bSubjek', 'Sejarah');
    await page.click('#bKelas button[data-k="4 NILAM"]');
    await page.click('#btnBuka');
    await page.waitForSelector('#senaraiMurid .murid');
    assert.ok(/Tiada juga pada waktu 1–4/.test(await teks(page, '#senaraiMurid .murid:has-text("NUR AISYAH")')));
    await tandaMurid(page, 'DANISH IRFAN', 't');
    await tandaMurid(page, 'NUR AISYAH', 't');
    const danish = page.locator('#senaraiMurid .murid:has-text("DANISH IRFAN")');
    assert.ok(/Hadir pada waktu 1–4 \(Matematik, Fizik\)/.test(await danish.innerText()) && await danish.locator('small.awas').count() === 1);
    await tangkap(page, 'pdpcku-04-petunjuk', true);
    await page.click('#btnSimpanSesi');
    await page.waitForSelector('#semakPerhatian');
    const perlu = await teks(page, '#semakPerhatian');
    assert.ok(/DANISH IRFAN BIN ZULKIFLI/.test(perlu) && /Hadir pada 4 waktu lain hari ini/.test(perlu) && !/NUR AISYAH/.test(perlu), perlu);
    await tangkap(page, 'pdpcku-05-perlu-perhatian');
  });
  await uji('sesi yang sudah direkod dibuka semula untuk dibetulkan: baris yang sama dikemas kini', async () => {
    await page.click('#kadHariIni .pintas.siap >> nth=0');
    await page.waitForSelector('#sesiSedia');
    assert.deepStrictEqual([await page.locator('#senaraiMurid .tiga .t.on').count(), await page.locator('#senaraiMurid .tiga .s.on').count(), await page.locator('#btnPadamSesi').count()], [1, 1, 1]);
    await tandaMurid(page, 'ALYA MAISARAH', 'h');
    await page.click('#btnSimpanSesi');
    await mesejAda(page, /Kehadiran disimpan: 4 hadir, 1 tiada, 0 bersebab/);
    assert.deepStrictEqual([barisSesi().length, barisSesi()[0][13]], [3, '0']);
  });
  await uji('waktu yang sudah direkod guru lain: amaran bertindih; Tukar kembali ke borang tanpa menyimpan', async () => {
    await page.click('#bWaktu button[data-w="3"]');
    await page.selectOption('#bSubjek', 'Kimia');
    await page.click('#bKelas button[data-k="4 NILAM"]');
    await page.click('#btnBuka');
    await page.waitForSelector('#sesiTindih');
    assert.ok(/BADRUL BIN HASSAN/.test(await teks(page, '#sesiTindih')) && /Fizik/.test(await teks(page, '#sesiTindih')));
    await page.click('#btnTukarSesi');
    await page.waitForSelector('#kadBaharu');
    assert.strictEqual(barisSesi().length, 3);
  });
  await uji('padam sesi dengan pengesahan', async () => {
    await page.click('#kadHariIni .pintas.siap >> nth=1');
    await page.waitForSelector('#btnPadamSesi');
    await page.click('#btnPadamSesi');
    await page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/Sejarah · 4 NILAM/.test(await teks(page, '#modalSah')));
    await page.click('#sahOk');
    await mesejAda(page, /Sesi dipadam/);
    assert.deepStrictEqual([barisSesi().length, await page.locator('#kadHariIni .pintas.siap').count()], [2, 1]);
    // rekod semula untuk laporan
    p.panggil(tokenUji(AMINAH), 'simpanSesi', { tarikh: HARI, w1: 5, w2: 5, subjek: 'Sejarah', kelas: ['4 NILAM'], catat: [{ i: idMurid.DANISH, s: 't' }, { i: idMurid.NUR, s: 't' }] });
  });

  await uji('guru ganti (relief) dengan catatan: ditanda pada sesi, catatan kekal semasa menanda murid, tidak menjadi pintasan', async () => {
    await page.evaluate(() => { B = borangBaharu(); lukisSemak(); });
    await page.click('#bTing button:has-text("T5")');
    await page.click('#bKelas button[data-k="5 ZAMRUD"]');
    await page.click('#bWaktu button[data-w="13"]');
    await page.selectOption('#bSubjek', 'Bahasa Melayu');
    await page.click('#btnBuka');
    await page.waitForSelector('#butiranSesi');
    assert.deepStrictEqual([await page.locator('#sDiganti').count(), await page.getAttribute('#btnGanti', 'aria-checked')], [0, 'false']);
    await page.click('#btnGanti');
    await page.waitForSelector('#sDiganti');
    assert.ok(!(await page.locator('#sDiganti option').allInnerTexts()).includes('AMINAH BINTI ALI'), 'guru sendiri tidak ditawarkan');
    await page.selectOption('#sDiganti', 'BADRUL BIN HASSAN');
    await page.fill('#sNota', 'Kelas kotor, 2 murid lambat masuk');
    await tandaMurid(page, 'ZAFRAN', 't');                      // senarai dilukis semula: pilihan guru ganti dan catatan mesti kekal
    await tandaMurid(page, 'ZAFRAN', 'h');
    assert.deepStrictEqual([await page.inputValue('#sNota'), await page.inputValue('#sDiganti'), await page.getAttribute('#btnGanti', 'aria-checked')], ['Kelas kotor, 2 murid lambat masuk', 'BADRUL BIN HASSAN', 'true']);
    await tiadaLimpahan(page, 'butiran sesi');
    await page.locator('#butiranSesi').scrollIntoViewIfNeeded();
    await tangkap(page, 'pdpcku-18-guru-ganti-catatan');
    await page.click('#btnSimpanSesi');
    await mesejAda(page, /Kehadiran disimpan: 3 hadir/);
    const b = barisSesi().filter((r) => r[6] === '5 ZAMRUD')[0];
    assert.deepStrictEqual([b[9], b.slice(19, 21)], ['AMINAH BINTI ALI', ['BADRUL BIN HASSAN', 'Kelas kotor, 2 murid lambat masuk']]);
    assert.ok(/guru ganti · ada catatan/.test(await teks(page, '#kadHariIni .pintas.siap:has-text("5 ZAMRUD")')));
    assert.deepStrictEqual(await page.evaluate(() => D.pintasan.filter((x) => x.kelas.indexOf('5 ZAMRUD') >= 0).length), 0);
  });
  await uji('Sesi saya: senarai sesi sendiri mengikut tarikh; Sunting membuka sesi dan kembali ke senarai; Padam dengan pengesahan', async () => {
    const buang = p.panggil(tokenUji(AMINAH), 'simpanSesi', { tarikh: HARI, w1: 16, w2: 16, subjek: 'Sains', kelas: ['5 ZAMRUD'], catat: [] }).id;
    await page.click('#btnSesiSaya');
    await page.waitForSelector('#ssSenarai .kump-kad');
    // sesi Aminah sahaja (sesi Badrul waktu 3–4 tidak disenaraikan)
    assert.deepStrictEqual([await page.locator('#ssSenarai .kump-kad').count(), await page.locator('#ssMod').count(), /hari ini/.test(await teks(page, '#ssSenarai .kump-tajuk')), /BADRUL BIN HASSAN/.test(await teks(page, '#ssSenarai .kump-kad:has-text("Bahasa Melayu")'))],
      [barisSesi().filter((r) => r[9] === 'AMINAH BINTI ALI').length, 0, true, true]);
    assert.ok(/Catatan: Kelas kotor/.test(await teks(page, '#ssSenarai .kump-kad:has-text("Bahasa Melayu")')));
    await tiadaLimpahan(page, 'sesi saya');
    await tangkap(page, 'pdpcku-19-sesi-saya', true);
    await page.click('#ssSenarai .kump-kad:has-text("Bahasa Melayu") button[data-sunting]');
    await page.waitForSelector('#sesiSedia');
    assert.deepStrictEqual([await page.inputValue('#sNota'), await page.inputValue('#sDiganti')], ['Kelas kotor, 2 murid lambat masuk', 'BADRUL BIN HASSAN']);
    await page.fill('#sNota', 'Kelas kotor');
    await page.click('#btnSimpanSesi');
    await page.waitForFunction(() => !S && SS && SS.data && !SS.memuat && /Catatan: Kelas kotor$/m.test(document.getElementById('ssSenarai').innerText));
    assert.strictEqual(barisSesi().filter((r) => r[6] === '5 ZAMRUD' && r[4] === 'Bahasa Melayu')[0][20], 'Kelas kotor');
    // Sunting kemudian Kembali: senarai kekal, tiada apa-apa disimpan
    await page.click('#ssSenarai .kump-kad:has-text("Sains") button[data-sunting]');
    await page.waitForSelector('#btnTukarSesi');
    await page.click('#btnTukarSesi');
    await page.waitForSelector('#kadSesiSaya');
    const sebelum = barisSesi().length;
    await page.click('#ssSenarai .kump-kad[data-sesi="' + buang + '"] button[data-padam]');
    await page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/Sains · 5 ZAMRUD/.test(await teks(page, '#modalSah')));
    await page.click('#sahOk');
    await page.waitForFunction((id) => SS && SS.data && !SS.memuat && !document.querySelector('#ssSenarai .kump-kad[data-sesi="' + id + '"]'), buang);
    assert.strictEqual(barisSesi().length, sebelum - 1);
    await page.click('#btnSesiKembali');
    await page.waitForSelector('#kadBaharu');
  });

  console.log('\n== Kumpulan gabungan ==');
  await uji('bina kumpulan: murid daripada dua kelas; Pilih semua; simpan', async () => {
    await page.click('.tab-modul button[data-tab="Kumpulan"]');
    await page.click('#btnKumpBaharu');
    await page.waitForSelector('#kumpSunting');
    await page.fill('#kNama', 'Bahasa Arab Tingkatan 4');
    await page.selectOption('#kSubjek', 'Bahasa Arab');
    await page.click('#kKelas button[data-k="4 NILAM"]');
    await page.waitForSelector('#kMurid .kotak-semak');
    assert.strictEqual(await page.locator('#kMurid .kotak-semak').count(), 5);
    await page.click('#kMurid .kotak-semak:has-text("ALYA MAISARAH")');
    await page.click('#kMurid .kotak-semak:has-text("NUR AISYAH")');
    await page.click('#kKelas button[data-k="4 DELIMA"]');
    await page.waitForFunction(() => document.querySelectorAll('#kMurid .kotak-semak').length === 9);
    await page.click('#kMurid .kump-tajuk:has-text("4 DELIMA") button');
    assert.deepStrictEqual([await page.locator('#kMurid .kotak-semak.on').count(), await teks(page, '#kBil'), await page.inputValue('#kNama'), /2 dipilih/.test(await teks(page, '#kKelas button[data-k="4 NILAM"]'))], [6, '6', 'Bahasa Arab Tingkatan 4', true]);
    await page.click('#kMurid .kotak-semak:has-text("ZARA SOFEA")');
    await tiadaLimpahan(page, 'kumpulan');
    await tangkap(page, 'pdpcku-06-kumpulan-sunting', true);
    await page.click('#btnSimpanKump');
    await mesejAda(page, /Kumpulan disimpan/);
    const k = buku().sheets.Kumpulan.d[1];
    assert.deepStrictEqual([k[1], k[2], k[3], JSON.parse(k[4]).length, k[5]], ['Bahasa Arab Tingkatan 4', 'Bahasa Arab', '4 DELIMA | 4 NILAM', 5, 'AMINAH BINTI ALI']);
    assert.ok(/4 DELIMA, 4 NILAM · 5 murid/.test(await teks(page, '#kumpSenarai .kump-kad')));
    await tangkap(page, 'pdpcku-07-kumpulan');
  });
  await uji('semak dengan kumpulan: senarai dikumpul mengikut kelas; hanya ahli direkod', async () => {
    await page.click('#kumpSenarai .kump-kad button:has-text("Semak")');
    await page.waitForSelector('#bKumpulan button.on');
    assert.strictEqual(await page.inputValue('#bSubjek'), 'Bahasa Arab');
    await page.click('#bWaktu button[data-w="7"]');
    await page.click('#bWaktu button[data-w="8"]');
    await page.click('#btnBuka');
    await page.waitForSelector('#senaraiMurid .murid');
    assert.deepStrictEqual([await page.locator('#senaraiMurid .murid').count(), await page.locator('#senaraiMurid .kump-tajuk').allInnerTexts().then((t) => t.map((x) => x.replace(/\s+/g, ' '))), /Kumpulan gabungan/.test(await teks(page, '#kepalaSesi'))],
      [5, ['4 DELIMA 3 murid', '4 NILAM 2 murid'], true]);
    await tandaMurid(page, 'BATRISYIA', 't');
    await tandaMurid(page, 'NUR AISYAH', 't');
    await tangkap(page, 'pdpcku-08-senarai-kumpulan', true);
    await page.click('#btnSimpanSesi');
    await mesejAda(page, /Kehadiran disimpan: 3 hadir, 2 tiada/);
    const b = barisSesi().filter((r) => r[5] === 'kumpulan')[0];
    assert.deepStrictEqual([b.slice(2, 7), b[8], JSON.parse(b[17]).length], [['7', '8', 'Bahasa Arab', 'kumpulan', '4 DELIMA | 4 NILAM'], 'Bahasa Arab Tingkatan 4', 5]);
  });

  console.log('\n== Laporan ==');
  await uji('laporan harian: ringkasan, Perlu perhatian, grid murid × waktu (14 waktu PdPc), sesi yang direkod', async () => {
    await page.click('.tab-modul button[data-tab="Laporan"]');
    await page.waitForSelector('#lpStat');
    assert.strictEqual(await page.inputValue('#lpKelas'), '4 NILAM');
    const stat = (await teks(page, '#lpStat')).replace(/\s+/g, ' ');
    assert.ok(/^1 Murid tidak masuk kelas 7\/14 Waktu sudah direkod/.test(stat), stat);
    assert.deepStrictEqual(await page.locator('#lpPerhatian .perhatian').evaluateAll((s) => s.map((x) => [x.dataset.jenis, x.querySelector('b').textContent.split(' ')[0]])), [['ponteng', 'DANISH'], ['sepanjang', 'NUR']]);
    assert.deepStrictEqual([await page.locator('#lpGrid thead th').count(), await page.locator('#lpGrid tbody tr').count(), await page.locator('#lpGrid tbody tr >> nth=0 >> td.s.t').count(), await page.locator('#lpSesi tr').count()], [15, 2, 1, 4]);
    await page.click('#btnLpSemua');
    assert.strictEqual(await page.locator('#lpGrid tbody tr').count(), 5);
    await tiadaLimpahan(page, 'laporan harian');
    await tangkap(page, 'pdpcku-09-laporan-harian', true);
    // tukar kelas dan tarikh
    await page.selectOption('#lpKelas', '4 DELIMA');
    await page.waitForFunction(() => !L.memuat && L.data && L.data.kelas === '4 DELIMA');
    assert.ok(/2\/14/.test(await teks(page, '#lpStat')) && /Bahasa Arab Tingkatan 4/.test(await teks(page, '#lpSesi')));
    await page.click('#lpKad .nav-tarikh button[aria-label="Hari sebelumnya"]');
    await page.waitForFunction(() => !L.memuat && L.data && L.data.tarikh === '2026-11-11');
    assert.ok(/Belum ada waktu yang direkod/.test(await teks(page, '#lpPerhatian')) && /Rabu, 11 Nov 2026/.test(await teks(page, '#lpTarikhTeks')));
    await page.click('#lpKad .nav-tarikh button[aria-label="Hari berikutnya"]');
    await page.waitForFunction(() => !L.memuat && L.data && L.data.tarikh === '2026-11-12');
    assert.strictEqual(await page.locator('#lpKad .nav-tarikh button[aria-label="Hari berikutnya"]').isDisabled(), true);
  });
  await uji('PDF harian: dijana di pelayan, popup dengan pautan muat turun', async () => {
    await page.selectOption('#lpKelas', '4 NILAM');
    await page.waitForFunction(() => !L.memuat && L.data && L.data.kelas === '4 NILAM');
    await page.click('#btnPdfHarian');
    await page.waitForSelector('#modalPdf:not(.tersembunyi) #pautanPdf');
    assert.deepStrictEqual([await page.getAttribute('#pautanPdf', 'download'), /^blob:/.test(await page.getAttribute('#pautanPdf', 'href')), await teks(page, '#pdfTajuk')],
      ['PdPcku Harian 4 NILAM 2026-11-12.pdf', true, 'PdPcku Harian 4 NILAM 2026-11-12']);
    const isi = await page.evaluate(async () => new TextDecoder().decode(await PDF.arrayBuffer()));
    assert.ok(/^%PDF/.test(isi) && /DANISH IRFAN BIN ZULKIFLI/.test(isi) && /LAPORAN HARIAN/.test(isi));
    await page.evaluate(() => tutupModal('modalPdf'));
  });
  await uji('laporan harian dan PDF: sesi guru ganti ditanda dan catatan guru dipaparkan', async () => {
    await page.selectOption('#lpKelas', '5 ZAMRUD');
    await page.waitForFunction(() => !L.memuat && L.data && L.data.kelas === '5 ZAMRUD');
    assert.ok(/Guru ganti bagi BADRUL BIN HASSAN/.test(await teks(page, '#lpSesi')));
    assert.deepStrictEqual([await page.locator('#lpCatatan .nota-guru').count(), /W13 · Bahasa Melayu · AMINAH BINTI ALI \(guru ganti\)/.test(await teks(page, '#lpCatatan')), /Kelas kotor/.test(await teks(page, '#lpCatatan'))], [1, true, true]);
    await page.locator('#lpCatatan').scrollIntoViewIfNeeded();
    await tangkap(page, 'pdpcku-20-laporan-catatan');
    await page.click('#btnPdfHarian');
    await page.waitForSelector('#modalPdf:not(.tersembunyi) #pautanPdf');
    const isi = await page.evaluate(async () => new TextDecoder().decode(await PDF.arrayBuffer()));
    assert.ok(/Catatan guru/.test(isi) && /Kelas kotor/.test(isi) && /guru ganti bagi BADRUL BIN HASSAN/.test(isi));
    await page.evaluate(() => tutupModal('modalPdf'));
    await page.selectOption('#lpKelas', '4 NILAM');
    await page.waitForFunction(() => !L.memuat && L.data && L.data.kelas === '4 NILAM');
  });
  await uji('laporan mingguan: seluruh sekolah, kemudian skop kelas; PDF mingguan', async () => {
    await page.click('#lpMod button:has-text("Mingguan")');
    await page.waitForFunction(() => !L.memuat && !!L.mdata);
    const stat = (await teks(page, '#lpStat')).replace(/\s+/g, ' ');
    assert.ok(/^1 Murid tidak masuk kelas 0 3 waktu atau lebih 5 Sesi direkod oleh 2 guru/.test(stat), stat);
    assert.deepStrictEqual([await page.locator('#lpKedudukan .kedudukan .nm').evaluateAll((s) => s.map((x) => x.firstChild.textContent.split(' ')[0])), await page.locator('#lpIkutKelas tbody tr').count(),
      /9 Nov 2026 – 15 Nov 2026/.test(await teks(page, '#lpMingguTeks')), /NUR AISYAH/.test(await teks(page, '#lpSepanjang')) && /BATRISYIA/.test(await teks(page, '#lpSepanjang'))], [['DANISH'], 3, true, true]);
    await tiadaLimpahan(page, 'laporan mingguan');
    await tangkap(page, 'pdpcku-10-laporan-mingguan', true);
    await page.click('#lpSkop button[data-skop="kelas"]');
    await page.waitForFunction(() => !L.memuat && L.mdata && L.mdata.skop === 'kelas');
    assert.deepStrictEqual([await page.inputValue('#lpNilai'), await page.locator('#lpIkutKelas tbody tr').count(), await page.locator('#lpKedudukan .kedudukan').count()], ['4 NILAM', 1, 1]);
    await page.click('#btnPdfMingguan');
    await page.waitForSelector('#modalPdf:not(.tersembunyi) #pautanPdf');
    assert.strictEqual(await page.getAttribute('#pautanPdf', 'download'), 'PdPcku Mingguan 4 NILAM 2026-11-09.pdf');
    await page.evaluate(() => tutupModal('modalPdf'));
    await page.click('#lpSkop button[data-skop="tingkatan"]');
    await page.waitForFunction(() => !L.memuat && L.mdata && L.mdata.skop === 'tingkatan');
    assert.deepStrictEqual([await page.inputValue('#lpNilai'), await page.locator('#lpIkutKelas tbody tr').count()], ['4', 2]);
  });
  await uji('panduan dipaparkan; guru biasa tidak ditawarkan bahagian Admin dan pelayan menolak tetapan', async () => {
    await page.click('.tab-modul button[data-tab="Panduan"]');
    const pTeks = await page.locator('#pIsi').evaluate((x) => x.textContent);
    assert.ok(await page.locator('#pIsi details').count() >= 18 && !/Tab Admin|Untuk admin/.test(pTeks), 'bahagian panduan guru');
    for (const perlu of ['Kepentingan menggunakan PdPcku', 'Eviden kehadiran guru', 'Perlindungan kepada guru', 'Langkah pantas', 'Memilih waktu', 'Murid lewat masuk kelas', 'Kelas saya dan pintasan', 'kumpulan gabungan', 'Guru ganti \\(relief\\)', 'Catatan guru', 'Sesi saya', 'Laporan harian', 'Laporan mingguan', 'PDF, cetak', 'Soalan lazim']) assert.ok(new RegExp(perlu).test(pTeks), 'panduan tiada: ' + perlu);
    await tangkap(page, 'pdpcku-11-panduan');
    // Semua bahagian dibuka pada telefon sempit: tiada limpahan dan tiada pemegang templat yang tertinggal.
    await page.setViewportSize({ width: 360, height: 760 });
    await page.evaluate(() => document.querySelectorAll('#pIsi details').forEach((d) => { d.open = true; }));
    await tiadaLimpahan(page, 'panduan 360');
    assert.ok(!/undefined|NaN|\$\{/.test(await page.locator('#pIsi').innerText()), 'teks panduan rosak');
    await tangkap(page, 'pdpcku-11b-panduan-buka', true);
    await page.setViewportSize({ width: 390, height: 844 });
    const r = await page.evaluate(() => run('simpanTetapan', { sebab: ['X'] }).then(() => 'DIBENARKAN', (e) => e.message));
    assert.ok(/Hanya admin MyKUSESS/.test(r), r);
  });
  await uji('hari berikutnya: pintasan daripada sesi yang pernah direkod membuka terus senarai murid', async () => {
    p.jam = '2026-11-13 10:40:00';                  // Jumaat, waktu 7 (10:30–11:00)
    await page.click('.tab-modul button[data-tab="Semak"]');
    await page.click('#btnSegar');
    await page.waitForFunction(() => D && D.hariIni === '2026-11-13' && !!document.querySelector('#kadHariIni .pintas'));
    assert.deepStrictEqual([await page.locator('#kadHariIni .pintas.siap').count(), await page.locator('#kadHariIni .pintas:not(.siap)').count()], [0, 3]);
    assert.ok(/Kumpulan gabungan · 5 murid/.test(await teks(page, '#kadHariIni')));
    await tangkap(page, 'pdpcku-12-pintasan');
    await page.click('#kadHariIni .pintas:has-text("Matematik · 4 NILAM")');
    await page.waitForSelector('#senaraiMurid .murid');
    assert.ok(/Matematik · 4 NILAM/.test(await teks(page, '#kepalaSesi')) && /Jumaat, 13 Nov 2026 · Waktu 7 /.test(await teks(page, '#kepalaSesi')));
    await page.click('#btnTukarSesi');
    p.jam = HARI + ' 13:40:00';
    await page.click('#btnSegar');
    await page.waitForFunction((h) => D && D.hariIni === h && !!document.querySelector('#kadHariIni .pintas.siap'), HARI);
  });
  await uji('telefon sempit (360 px): tiada limpahan pada Semak, senarai dan laporan', async () => {
    await page.setViewportSize({ width: 360, height: 760 });
    await tiadaLimpahan(page, 'semak 360');
    await page.click('#kadHariIni .pintas.siap >> nth=0');
    await page.waitForSelector('#senaraiMurid .murid');
    await tiadaLimpahan(page, 'senarai 360');
    await page.click('#btnTukarSesi');
    await page.click('.tab-modul button[data-tab="Laporan"]');
    await page.click('#lpMod button:has-text("Harian")');
    await page.waitForFunction(() => !L.memuat && !!L.data);
    await page.click('#btnLpSemua');
    await tiadaLimpahan(page, 'laporan 360');
    await page.setViewportSize({ width: 390, height: 844 });
  });

  await uji('murid lewat masuk kelas: sesi yang sudah direkod dibuka semula, L dengan minit lewat (gandaan 5); laporan harian dan mingguan menandanya', async () => {
    // Jumaat 13 Nov, waktu 7–8 (10:30–11:30). Guru menanda Nur Aisyah Tiada pada awal kelas; dia masuk 20 minit kemudian.
    p.jam = '2026-11-13 10:32:00';
    await page.click('.tab-modul button[data-tab="Semak"]');
    await page.click('#btnSegar');
    await page.waitForFunction(() => D && D.hariIni === '2026-11-13' && !!document.querySelector('#kadBaharu'));
    await page.evaluate(() => { B = borangBaharu(); lukisSemak(); });
    await page.click('#bKelas button[data-k="4 NILAM"]');
    await page.click('#bWaktu button[data-w="7"]');
    await page.click('#bWaktu button[data-w="8"]');
    await page.selectOption('#bSubjek', 'Matematik');
    assert.ok(/Waktu 7–8 · 10:30–11:30/.test(await teks(page, '#bWaktuTeks')), await teks(page, '#bWaktuTeks'));
    await page.click('#btnBuka');
    await page.waitForSelector('#senaraiMurid .murid', { timeout: 5000 }).catch(async () => { await tangkap(page, 'pdpcku-nyahpepijat', true); throw new Error('senarai tidak dibuka: ' + await teks(page, '#mesej') + ' | ' + await teks(page, '#bWaktuTeks') + ' | ' + await page.evaluate(() => JSON.stringify(B))); });
    assert.strictEqual(await page.locator('#senaraiMurid .tiga button').count(), 20);          // empat butang setiap murid
    await tandaMurid(page, 'NUR AISYAH', 't');
    await page.click('#btnSimpanSesi');
    await mesejAda(page, /Kehadiran disimpan: 4 hadir, 1 tiada, 0 bersebab\./);
    p.jam = '2026-11-13 10:50:00';
    await page.click('#kadHariIni .pintas.siap:has-text("Waktu 7–8")');
    await page.waitForSelector('#sesiSedia');
    // L membuka popup pilihan minit; status murid belum berubah sehingga satu butang ditekan
    const popup = '#modalPilih:not(.tersembunyi)', popupTutup = () => page.waitForSelector('#modalPilih', { state: 'hidden' });
    const barisNur = () => teks(page, '#senaraiMurid .murid:has-text("NUR AISYAH")');
    await tandaMurid(page, 'NUR AISYAH', 'l');
    await page.waitForSelector(popup + ' .pad-minit');
    // 11 butang (5 hingga 55 minit); cadangan = masa sekarang tolak masa sesi bermula (10:50 − 10:30); dikumpulkan mengikut waktu yang ditanda lewat
    assert.deepStrictEqual([await teks(page, '#pilihTajuk'), await page.locator('.pad-minit button').count(), await page.locator('.pad-minit button.cadang').evaluateAll((b) => b.map((x) => x.dataset.minit)),
      await page.locator('.pilih-kump').allInnerTexts(), await page.locator('.pad-minit >> nth=0').locator('button').count(), await page.locator('#senaraiMurid .tiga .l.on').count(), await page.locator('#senaraiMurid .murid.tiada').count()],
      ['Lewat masuk kelas', 11, ['20'], ['Waktu 7 ditanda lewat; waktu 8 hadir', 'Semua waktu sesi ini (7–8) ditanda lewat'], 6, 0, 1]);
    assert.ok(/NUR AISYAH BINTI KAMAL/.test(await teks(page, '#pilihIsi')) && /selepas kelas bermula \(10:30\)/.test(await teks(page, '#pilihIsi')) && /sekarang/.test(await teks(page, '.pad-minit button.cadang')), await teks(page, '#pilihIsi'));
    const kotak = await page.locator('#modalPilih .kotak').boundingBox(), pad = await page.locator('.pad-minit button').first().boundingBox();
    assert.ok(kotak.x >= 0 && kotak.x + kotak.width <= 390 && pad.width >= 60 && pad.height >= 56, 'popup: ' + JSON.stringify([kotak, pad]));
    await tangkap(page, 'pdpcku-22-lewat-popup');
    // Batal, Esc dan tekan di luar kotak: tiada perubahan
    await page.click('#btnPilihBatal');
    await popupTutup();
    await tandaMurid(page, 'NUR AISYAH', 'l');
    await page.waitForSelector(popup);
    await page.keyboard.press('Escape');
    await popupTutup();
    assert.deepStrictEqual([await page.locator('#senaraiMurid .tiga .l.on').count(), await page.locator('#senaraiMurid .tiga .t.on').count()], [0, 1]);
    // satu tekan pada butang minit menanda murid itu dan menutup popup
    await tandaMurid(page, 'NUR AISYAH', 'l');
    await page.waitForSelector(popup);
    await page.click('.pad-minit button[data-minit="20"]');
    await popupTutup();
    assert.deepStrictEqual([(await teks(page, '#kiraSesi')).replace(/\s+/g, ' '), await page.locator('#senaraiMurid .murid.tiada').count(), /Lewat 20 minit · waktu 7$/m.test(await barisNur())], ['4 Hadir 0 Tiada 0 Bersebab 1 Lewat', 0, true]);
    // L ditekan semula: minit semasa ditanda; pilih 40 minit
    await tandaMurid(page, 'NUR AISYAH', 'l');
    await page.waitForSelector(popup);
    assert.deepStrictEqual([await page.locator('.pad-minit button.on').evaluateAll((b) => b.map((x) => x.dataset.minit)), await page.locator('.pad-minit button.cadang').count()], [['20'], 0]);
    await page.setViewportSize({ width: 360, height: 760 });
    const kotak360 = await page.locator('#modalPilih .kotak').boundingBox();
    assert.ok(kotak360.x >= 0 && kotak360.x + kotak360.width <= 360 && await page.evaluate(() => document.querySelector('#modalPilih .kotak').scrollWidth <= document.querySelector('#modalPilih .kotak').clientWidth), 'popup 360: ' + JSON.stringify(kotak360));
    await tangkap(page, 'pdpcku-22b-lewat-popup-360');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('.pad-minit button[data-minit="40"]');
    await popupTutup();
    assert.ok(/Lewat 40 minit · waktu 7–8/.test(await barisNur()), await barisNur());
    await tiadaLimpahan(page, 'senarai lewat');
    await tangkap(page, 'pdpcku-22c-lewat-senarai', true);
    await page.setViewportSize({ width: 360, height: 760 });
    await tiadaLimpahan(page, 'senarai lewat 360');
    const butang = await page.locator('#senaraiMurid .tiga button').first().boundingBox();
    assert.ok(butang.width >= 40 && butang.height >= 44, 'sasaran sentuh 360: ' + JSON.stringify(butang));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('#btnSimpanSesi');
    await mesejAda(page, /Kehadiran disimpan: 4 hadir, 0 tiada, 0 bersebab, 1 lewat\./);
    const b = buku().sheets['Sesi 2026-11'].d.slice(1).filter((r) => r[1] === '2026-11-13' && !r[16]);
    assert.deepStrictEqual([b.length, b[0].slice(11, 14), b[0][21], JSON.parse(b[0][18]).map((x) => [x.n.split(' ')[0], x.s, x.m])], [1, ['5', '0', '0'], '1', [['NUR', 'l', 40]]]);
    assert.ok(/4 hadir · 0 tiada\s*1 lewat/.test(await teks(page, '#kadHariIni .pintas.siap')), await teks(page, '#kadHariIni .pintas.siap'));
    // dibuka semula: minit yang disimpan dikekalkan
    await page.click('#kadHariIni .pintas.siap:has-text("Waktu 7–8")');
    await page.waitForSelector('#senaraiMurid .murid');
    assert.deepStrictEqual([/Lewat 40 minit · waktu 7–8/.test(await teks(page, '#senaraiMurid .murid:has-text("NUR AISYAH")')), await page.locator('#senaraiMurid .tiga .l.on').count()], [true, 1]);
    await page.click('#btnTukarSesi');
    // laporan harian
    await page.click('.tab-modul button[data-tab="Laporan"]');
    await page.click('#lpMod button:has-text("Harian")');
    await page.waitForFunction(() => !L.memuat && !!L.data);
    if ((await page.inputValue('#lpKelas')) !== '4 NILAM' || (await page.inputValue('#lpTarikh')) !== '2026-11-13') {
      await page.evaluate(() => ubahHarian('2026-11-13', '4 NILAM'));
      await page.waitForFunction(() => !L.memuat && !!L.data && L.data.tarikh === '2026-11-13' && L.data.kelas === '4 NILAM');
    }
    const lw = await teks(page, '#lpPerhatian .perhatian[data-jenis="lewat"]');
    assert.ok(/NUR AISYAH BINTI KAMAL/.test(lw) && /Lewat 40 minit/.test(lw) && /W7–8 · Matematik · AMINAH BINTI ALI/.test(lw), lw);
    assert.deepStrictEqual([await page.locator('#lpGrid td.s.l').count(), await page.locator('#lpGrid td.s.l').first().innerText(), await page.locator('#lpGrid tbody tr').count(), /Lewat/.test(await teks(page, '#lpGridKad .petunjuk')),
      /Tiada murid yang direkod tidak masuk kelas/.test(await teks(page, '#lpPerhatian'))], [2, 'L', 1, true, true]);
    await tiadaLimpahan(page, 'laporan harian lewat');
    await tangkap(page, 'pdpcku-23-laporan-lewat', true);
    await page.click('#btnPdfHarian');
    await page.waitForSelector('#modalPdf:not(.tersembunyi) #pautanPdf');
    await page.evaluate(() => tutupModal('modalPdf'));
    // laporan mingguan
    await page.click('#lpMod button:has-text("Mingguan")');
    await page.waitForFunction(() => !L.memuat && !!L.mdata);
    const lm = await teks(page, '#lpLewat');
    assert.ok(/1 murid · 1 kali/.test(lm) && /NUR AISYAH BINTI KAMAL/.test(lm) && /Matematik 1 · jumlah 40 minit/.test(lm), lm);
    assert.deepStrictEqual([await page.locator('#lpLewat .titik i.l').count(), await page.locator('#lpIkutKelas thead th').allInnerTexts().then((t) => t[t.length - 1]), await page.locator('#lpIkutKelas td.lw').count()], [1, 'Lewat', 1]);
    await tiadaLimpahan(page, 'laporan mingguan lewat');
    await tangkap(page, 'pdpcku-24-mingguan-lewat', true);
    p.jam = HARI + ' 13:40:00';
    await page.click('.tab-modul button[data-tab="Semak"]');
    await page.click('#btnSegar');
    await page.waitForFunction((h) => D && D.hariIni === h && !!document.querySelector('#kadHariIni .pintas.siap'), HARI);
  });

  console.log('\n== Admin ==');
  const a = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await uji('admin: tab Admin dengan waktu, mata pelajaran, sebab dan pautan Google Sheet rekod', async () => {
    await a.page.goto(asas + '/pdpcku/');
    await a.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(a.page, ADMIN);
    await a.page.waitForSelector('#kadBaharu');
    assert.strictEqual(await a.page.locator('#tabBtnAdmin').isVisible(), true);
    await a.page.click('#tabBtnAdmin');
    await a.page.waitForSelector('#adWaktu');
    assert.deepStrictEqual([await a.page.locator('#adWaktuSenarai .baris-waktu').count(), await a.page.locator('#adSubjekSenarai .baris-subjek').count() >= 20, /docs\.google\.com\/spreadsheets/.test(await a.page.getAttribute('#adBukuPautan', 'href')),
      /nilai permulaan/.test(await teks(a.page, '#adKemas'))], [16, true, true, true]);
    await tiadaLimpahan(a.page, 'admin');
    await a.page.click('.tab-modul button[data-tab="Panduan"]');
    assert.ok(/Untuk admin/.test(await teks(a.page, '#pIsi')) && /Tab Admin: waktu/.test(await teks(a.page, '#pIsi')) && /Sesi semua guru dan Google Sheet/.test(await teks(a.page, '#pIsi')) && /Cap masa/.test(await a.page.locator('#pIsi').evaluate((x) => x.textContent)), 'panduan admin');
    await a.page.click('#tabBtnAdmin');
    await a.page.waitForSelector('#adWaktu');
    await tangkap(a.page, 'pdpcku-13-admin', true);
  });
  await uji('admin mengubah masa dan jenis waktu, menambah mata pelajaran dan sebab; guru menerima tetapan baharu', async () => {
    await a.page.fill('#adWaktuSenarai .baris-waktu[data-w="15"] input[data-k="t"]', '15:40');
    await a.page.locator('#adWaktuSenarai .baris-waktu[data-w="15"] input[data-k="t"]').dispatchEvent('change');
    await a.page.click('#btnAdTambahWaktu');
    assert.strictEqual(await a.page.locator('#adWaktuSenarai .baris-waktu').count(), 17);
    await a.page.click('#btnAdBuangWaktu');
    await a.page.click('#btnAdWaktu');
    await mesejAda(a.page, /Waktu disimpan/);
    assert.deepStrictEqual([JSON.parse(p.props.get('PC_TETAPAN')).waktu[15], JSON.parse(p.props.get('PC_TETAPAN')).waktu.length], [{ m: '15:00', t: '15:40', j: 'pdp' }, 16]);
    await a.page.click('#btnAdTambahSubjek');
    const baru = a.page.locator('#adSubjekSenarai .baris-subjek').last();
    await baru.locator('input >> nth=0').fill('tasmik'); await baru.locator('input >> nth=0').dispatchEvent('change');
    await baru.locator('input >> nth=1').fill('Tasmik Al-Quran'); await baru.locator('input >> nth=1').dispatchEvent('change');
    await a.page.click('#btnAdSubjek');
    await mesejAda(a.page, /Mata pelajaran disimpan/);
    await a.page.fill('#adSebabTeks', 'Sakit / bilik rawatan\nUrusan rasmi sekolah\nKaunseling\nLain-lain');
    await a.page.click('#btnAdSebab');
    await mesejAda(a.page, /Sebab disimpan/);
    const t = JSON.parse(p.props.get('PC_TETAPAN'));
    assert.deepStrictEqual([t.subjek[t.subjek.length - 1], t.sebab, t.oleh], [{ k: 'TASMIK', n: 'Tasmik Al-Quran' }, ['Sakit / bilik rawatan', 'Urusan rasmi sekolah', 'Kaunseling', 'Lain-lain'], 'IBRAHIM BIN KADRI']);
    assert.ok(/Tetapan dikemas kini/.test(await teks(a.page, '#adKemas')));
    // input tidak sah: mesej pelayan dipaparkan dan tiada yang disimpan
    await a.page.fill('#adWaktuSenarai .baris-waktu[data-w="0"] input[data-k="t"]', '07:00');
    await a.page.locator('#adWaktuSenarai .baris-waktu[data-w="0"] input[data-k="t"]').dispatchEvent('change');
    await a.page.click('#btnAdWaktu');
    await mesejAda(a.page, /Waktu 1: masa tamat mesti selepas masa mula/);
    assert.strictEqual(JSON.parse(p.props.get('PC_TETAPAN')).waktu[0].t, '08:00');
    await page.click('.tab-modul button[data-tab="Semak"]');
    await page.click('#btnSegar');
    await page.waitForFunction(() => D && D.tetapan.subjek.some((s) => s.n === 'Tasmik Al-Quran') && !!document.getElementById('bSubjek'));
    assert.ok(await page.locator('#bSubjek option').allInnerTexts().then((o) => o.indexOf('Tasmik Al-Quran') >= 0));
  });
  await uji('admin: Sesi saya → Semua guru menyenaraikan sesi semua guru bagi satu tarikh, dengan carian; admin boleh membuka sesi guru lain', async () => {
    await a.page.click('.tab-modul button[data-tab="Semak"]');
    assert.ok(/Sesi saya dan semua guru/.test(await teks(a.page, '#btnSesiSaya')));
    await a.page.click('#btnSesiSaya');
    await a.page.waitForSelector('#ssMod');
    await a.page.waitForFunction(() => SS && SS.data && !SS.memuat);
    assert.ok(/belum merekod sebarang sesi/.test(await teks(a.page, '#ssSenarai')));
    await a.page.click('#ssMod button:has-text("Semua guru")');
    await a.page.waitForFunction(() => SS && SS.mod === 'semua' && SS.data && !SS.memuat);
    const semua = await a.page.locator('#ssSenarai .kump-kad').count();
    assert.deepStrictEqual([semua, /AMINAH BINTI ALI/.test(await teks(a.page, '#ssSenarai')), /BADRUL BIN HASSAN/.test(await teks(a.page, '#ssSenarai')), await a.page.locator('#ssSenarai button[data-sunting]').count()], [barisSesi().filter((r) => r[1] === HARI).length, true, true, barisSesi().filter((r) => r[1] === HARI).length]);
    await tiadaLimpahan(a.page, 'sesi semua guru');
    await tangkap(a.page, 'pdpcku-21-sesi-semua-guru', true);
    await a.page.fill('#ssCari', 'fizik');
    assert.deepStrictEqual([await a.page.locator('#ssSenarai .kump-kad').count(), await a.page.evaluate(() => document.activeElement.id)], [1, 'ssCari']);     // carian tidak melukis semula kotaknya
    await a.page.click('#ssSenarai .kump-kad button[data-sunting]');
    await a.page.waitForSelector('#sesiSedia');
    assert.ok(/oleh BADRUL BIN HASSAN/.test(await teks(a.page, '#sesiSedia')) && await a.page.locator('#btnPadamSesi').count() === 1);
    await a.page.click('#btnTukarSesi');
    await a.page.waitForSelector('#kadSesiSaya');
    await a.page.click('#kadSesiSaya .nav-tarikh button[aria-label="Hari sebelumnya"]');
    await a.page.waitForFunction(() => SS && SS.data && !SS.memuat && SS.data.tarikh === '2026-11-11');
    assert.ok(/Tiada sesi direkod pada tarikh ini/.test(await teks(a.page, '#ssSenarai')));
    await a.page.click('#btnSesiKembali');
    await a.page.click('#tabBtnAdmin');
    await a.page.waitForSelector('#adWaktu');
  });
  await uji('rehat berbeza mengikut tingkatan: admin menetapkan rehat Tingkatan 4–5 pada waktu 7; borang guru mengikut tingkatan kelas yang dipilih', async () => {
    assert.deepStrictEqual([await a.page.locator('#adJenisSenarai .baris-jenis').count(), await a.page.locator('#adJenisSenarai .baris-jenis.khas').evaluateAll((b) => b.map((x) => x.dataset.w)),
      (await a.page.locator('.baris-jenis.kepala').innerText()).replace(/\s+/g, ' ')], [16, ['5', '11'], 'Waktu Tingkatan 1–3 Tingkatan 4–5']);
    await a.page.fill('#adWaktuSenarai .baris-waktu[data-w="0"] input[data-k="t"]', '08:00');          // pulihkan nilai tidak sah daripada ujian sebelumnya
    await a.page.locator('#adWaktuSenarai .baris-waktu[data-w="0"] input[data-k="t"]').dispatchEvent('change');
    await a.page.selectOption('#adJenisSenarai .baris-jenis[data-w="5"] select[data-k="j2"]', 'pdp');
    await a.page.selectOption('#adJenisSenarai .baris-jenis[data-w="6"] select[data-k="j2"]', 'rehat');
    await tiadaLimpahan(a.page, 'admin jenis waktu');
    await a.page.locator('#adJenisSenarai').scrollIntoViewIfNeeded();
    await tangkap(a.page, 'pdpcku-16-admin-rehat-tingkatan');
    await a.page.click('#btnAdWaktu');
    await mesejAda(a.page, /Waktu disimpan/);
    const w = JSON.parse(p.props.get('PC_TETAPAN')).waktu;
    assert.deepStrictEqual([w[5], w[6], 'j2' in w[4]], [{ m: '10:00', t: '10:30', j: 'rehat', j2: 'pdp' }, { m: '10:30', t: '11:00', j: 'pdp', j2: 'rehat' }, false]);
    assert.deepStrictEqual(await a.page.locator('#adJenisSenarai .baris-jenis.khas').evaluateAll((b) => b.map((x) => x.dataset.w)), ['5', '6', '11']);
    // kelas menengah rendah ditambah dalam APDM
    p.ssGuru.sheets.APDM.d.push([20, 'QAISARA BINTI MALIK', '120401104441', 'PEREMPUAN', 'TINGKATAN DUA', 'BAIDURI', 'BERSEKOLAH'], [21, 'RAYYAN BIN SALIM', '120402104442', 'LELAKI', 'TINGKATAN DUA', 'BAIDURI', 'BERSEKOLAH']);
    p.cache.clear();
    p.jam = HARI + ' 10:10:00';                     // waktu 6: rehat bagi Tingkatan 1–3, PdPc bagi Tingkatan 4–5
    await page.click('#btnSegar');
    await page.waitForFunction(() => D && D.kelas.some((k) => k.nama === '2 BAIDURI') && !!document.getElementById('bTing'));
    await page.evaluate(() => { B = borangBaharu(); lukisSemak(); });          // borang baharu (borang lama mengekalkan tingkatan dan kelas yang dipilih tadi)
    const bukan = () => page.locator('#bWaktu button.bukan').evaluateAll((b) => b.map((x) => x.dataset.bukan));
    const dipilih = () => page.locator('#bWaktu button.on').evaluateAll((b) => b.map((x) => x.dataset.w));
    // Tingkatan 2 dipaparkan dahulu: rehat pada waktu 6, jadi waktu yang dicadangkan ialah waktu 7
    assert.deepStrictEqual([await page.locator('#bTing button').allInnerTexts(), await bukan(), await dipilih(), /Tingkatan 1–3/.test(await teks(page, '#bWaktuAras'))], [['T2', 'T4', 'T5'], ['6', '12'], ['7'], true]);
    await page.click('#bTing button:has-text("T4")');
    assert.deepStrictEqual([await bukan(), await dipilih(), /Tingkatan 4–5/.test(await teks(page, '#bWaktuAras'))], [['7', '12'], ['6'], true]);
    await page.click('#bWaktu button.bukan >> nth=0', { force: true });
    await mesejAda(page, /Waktu 7 ialah waktu rehat bagi Tingkatan 4–5/);
    await tangkap(page, 'pdpcku-17-rehat-tingkatan-4');
    // kelas dua tingkatan dipilih bersama: waktu 6 dan 7 kedua-duanya tidak boleh dipilih
    await page.click('#bKelas button[data-k="4 NILAM"]');
    await page.click('#bTing button:has-text("T2")');
    await page.click('#bKelas button[data-k="2 BAIDURI"]');
    assert.deepStrictEqual([await bukan(), /Tingkatan 1–3 dan Tingkatan 4–5/.test(await teks(page, '#bWaktuAras')), (await dipilih()).length], [['6', '7', '12'], true, 1]);
    // Tingkatan 4 sahaja pada waktu 6: senarai dibuka (pelayan menerima waktu 6 bagi Tingkatan 4)
    await page.click('#bKelas button[data-k="2 BAIDURI"]');
    await page.click('#bWaktu button[data-w="6"]');
    await page.selectOption('#bSubjek', 'Kimia');
    await page.click('#btnBuka');
    await page.waitForSelector('#senaraiMurid .murid');
    assert.ok(/Kimia · 4 NILAM/.test(await teks(page, '#kepalaSesi')) && /Waktu 6 /.test(await teks(page, '#kepalaSesi')));
    await page.click('#btnTukarSesi');
    const tolak2 = await page.evaluate((h) => run('bukaSesi', { tarikh: h, w1: 6, w2: 6, subjek: 'Kimia', kelas: ['2 BAIDURI'] }).then(() => 'DIBENARKAN', (e) => e.message), HARI);
    assert.ok(/bukan rehat atau makan tengah hari \(Tingkatan 1–3\)/.test(tolak2), tolak2);
    // laporan harian setiap kelas menyenaraikan waktu PdPc tingkatannya
    const lajur = await page.evaluate(async (h) => [(await run('laporanHarian', h, '4 NILAM')).waktu.slice(4, 7), (await run('laporanHarian', h, '2 BAIDURI')).waktu.slice(4, 7)], HARI);
    assert.deepStrictEqual(lajur, [[5, 6, 8], [5, 7, 8]]);
    p.jam = HARI + ' 13:40:00';
  });
  await uji('admin boleh membuka dan membetulkan sesi guru lain melalui laporan API; log keluar mengosongkan skrin', async () => {
    const id = barisSesi()[0][0];
    const r = await a.page.evaluate((x) => run('simpanSesi', { id: x, tarikh: '2026-11-12', w1: 1, w2: 2, subjek: 'Matematik', kelas: ['4 NILAM'], catat: [] }).then((d) => d.baharu, (e) => e.message), id);
    assert.deepStrictEqual([r, barisSesi()[0][9], barisSesi()[0][12]], [false, 'AMINAH BINTI ALI', '0']);
    await a.page.click('#btnKeluar');
    await a.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.deepStrictEqual(await a.page.evaluate(() => [D, S, L.data, L.mdata, ...['tabSemak', 'tabLaporan', 'tabKumpulan', 'tabAdmin'].map((i) => document.getElementById(i).innerHTML)]), [null, null, null, null, '', '', '', '']);
  });

  console.log('\n== Desktop ==');
  const d = await konteks({ viewport: { width: 1280, height: 900 } });
  await uji('paparan desktop: Semak dan laporan harian', async () => {
    await d.page.goto(asas + '/pdpcku/');
    await d.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(d.page, AMINAH);
    await d.page.waitForSelector('#kadBaharu');
    await tangkap(d.page, 'pdpcku-14-desktop');
    await d.page.click('.tab-modul button[data-tab="Laporan"]');
    await d.page.waitForSelector('#lpStat');
    await d.page.click('#btnLpSemua');
    await tiadaLimpahan(d.page, 'desktop laporan');
    await tangkap(d.page, 'pdpcku-15-desktop-laporan', true);
  });
  await uji('APDM dinaikkan: tingkatan pelik tidak muncul; laporan tarikh lama menawarkan kelas pada tarikh itu', async () => {
    p.ssGuru.sheets.APDM.d.forEach((r) => { if (r[4] === 'TINGKATAN LIMA') r[4] = ''; else if (r[4] === 'TINGKATAN EMPAT') r[4] = 'TINGKATAN LIMA'; else if (r[4] === 'TINGKATAN DUA') r[4] = 'TINGKATAN TIGA'; }); p.cache.clear();
    await d.page.reload(); await d.page.waitForSelector('#kadBaharu'); assert.deepStrictEqual(await d.page.locator('#bTing button').allInnerTexts(), ['T3', 'T5']); await d.page.click('.tab-modul button[data-tab="Laporan"]'); await d.page.waitForSelector('#lpKelas');
    await d.page.evaluate((h) => ubahHarian(h, '4 NILAM'), HARI); await d.page.waitForFunction(() => L.data && L.data.kelas === '4 NILAM'); assert.ok((await d.page.locator('#lpKelas option').allInnerTexts()).includes('4 NILAM'));
    await d.page.evaluate(() => ubahHarian('2026-08-05', '')); await d.page.waitForFunction(() => L.data && L.data.tarikh === '2026-08-05'); assert.deepStrictEqual([await d.page.locator('#lpRalat').count(), (await d.page.locator('#lpKelas option').allInnerTexts()).includes('5 NILAM')], [0, true]);
  });
  console.log('\n== Jadual waktu 2027 ==');
  const w = await konteks({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  /** Jam pelayan tiruan dan jam pelayar (token Firebase tiruan) dianjakkan bersama ke `masa` 2027. */
  const keMasa = async (masa) => {
    p.jam = masa + ':00';
    await w.page.evaluate((t) => localStorage.setItem('uji_anjak', String(t - (window.jamAsal || Date.now)())), Date.parse(masa.replace(' ', 'T') + ':00+08:00')).catch(() => {});
    await w.page.reload(); await w.page.waitForSelector('#kadBaharu');
  };
  await w.ctx.addInitScript(() => { const asal = Date.now.bind(Date); window.jamAsal = asal; Date.now = () => asal() + Number(localStorage.getItem('uji_anjak') || 0); });
  const butangW = () => w.page.locator('#bWaktu button').evaluateAll((b) => b.map((x) => x.innerText.replace(/\n/g, ' ')));
  await uji('Selasa 7:35 pagi: waktu 0 dipilih awal dengan mata pelajaran PK; 0 hingga 16 dengan makan 1:15', async () => {
    await w.page.goto(asas + '/pdpcku/'); await w.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await w.page.evaluate((e) => localStorage.setItem('uji_emel', e), AMINAH);
    p.jam = '2027-01-05 07:35:00';
    await w.page.evaluate((t) => localStorage.setItem('uji_anjak', String(t - window.jamAsal())), Date.parse('2027-01-05T07:35:00+08:00'));
    await w.page.reload(); await w.page.waitForSelector('#vMasuk:not(.tersembunyi), #kadBaharu');
    if (await nampak(w.page, '#vMasuk')) await w.page.click('#btnLogMasuk');
    await w.page.waitForSelector('#kadBaharu');
    await w.page.click('#bTing button:has-text("T5")');
    const x = await butangW();
    assert.deepStrictEqual([x.length, x[0], x[1], x[7], x[12], x[16]], [17, '0 7:30', '1 7:45', 'Rehat 10:45', 'Makan 1:15', '16 3:45']);
    assert.deepStrictEqual([await teks(w.page, '#bWaktuTeks'), await w.page.inputValue('#bSubjek')], ['Waktu 0 (Pembentukan Karakter) · 7:30–7:45', 'Pembentukan Karakter']);
    await tiadaLimpahan(w.page, 'semak 2027');
    await tangkap(w.page, 'pdpcku-30-2027-selasa', true);
  });
  await uji('PK direkod sebagai waktu 0; laporan harian bermula dengan lajur 0', async () => {
    await w.page.locator('#bKelas button').first().click();
    const kelas = await w.page.locator('#bKelas button.on').getAttribute('data-k');
    await w.page.click('#btnBuka'); await w.page.waitForSelector('#senaraiMurid .murid');
    assert.ok(/Waktu 0 \(7:30–7:45\)/.test(await teks(w.page, '#kepalaSesi')));
    await w.page.locator('#senaraiMurid .murid .tiga button.t').first().click();
    await w.page.click('#btnSimpanSesi'); await mesejAda(w.page, /Kehadiran disimpan/);
    assert.ok(/Pembentukan Karakter.*\n?.*Waktu 0 · 7:30–7:45/.test(await teks(w.page, '#kadHariIni')), await teks(w.page, '#kadHariIni'));
    assert.deepStrictEqual(buku().sheets['Sesi 2027-01'].d[1].slice(1, 5), ['2027-01-05', '0', '0', 'Pembentukan Karakter']);
    await w.page.evaluate((k) => bukaLaporanKelas(k, '2027-01-05'), kelas); await w.page.waitForSelector('#lpGrid');
    const kepala = await w.page.locator('#lpGrid thead th').evaluateAll((t) => t.slice(1).map((x) => x.firstChild.textContent));
    assert.deepStrictEqual(kepala, ['0', '1', '2', '3', '4', '5', '6', '8', '9', '10', '11', '13', '14', '15', '16']);
    assert.ok(/W0/.test(await teks(w.page, '#lpSesi'))); await tiadaLimpahan(w.page, 'laporan 2027'); await tangkap(w.page, 'pdpcku-31-2027-laporan', true);
  });
  await uji('menukar tarikh menukar jadual: Isnin perhimpunan dan masa sendiri; 2026 kekal 1 hingga 16; PK tidak kekal pada waktu lain', async () => {
    const tukar = async (t) => { await w.page.fill('#bTarikh', t); await w.page.locator('#bTarikh').dispatchEvent('change'); };
    await keMasa('2027-01-08 13:30');
    await w.page.click('#bTing button:has-text("T5")');
    let x = await butangW();                                                     // Jumaat: 0 hingga 9, rehat pada waktu 5
    assert.deepStrictEqual([x.length, x[5], x[9]], [10, 'Rehat 9:45', '9 11:45']);
    await w.page.click('#bTing button:has-text("T3")'); x = await butangW();                 // Tingkatan 3 tamat pada waktu 8 hari Jumaat
    assert.deepStrictEqual([x[3], x[8], x[9]], ['Rehat 8:45', '8 11:15', 'Tamat 11:45']);
    await w.page.click('#bWaktu button[data-bukan="10"]', { force: true }); await mesejAda(w.page, /Waktu 9 ialah waktu selepas kelas tamat bagi Tingkatan 3/);
    await tangkap(w.page, 'pdpcku-33-2027-jumaat-t3', true);
    await w.page.click('#bTing button:has-text("T5")');
    await tukar('2027-01-04'); x = await butangW();
    assert.deepStrictEqual([x.length, x[0], x[1], x[7], x[11], x[12]], [16, 'Himpun 7:30', '1 8:00', 'Rehat 11:00', 'Makan 1:00', '12 2:00']);
    await w.page.click('#bWaktu button.bukan >> nth=0', { force: true }); await mesejAda(w.page, /Waktu 0 ialah waktu perhimpunan/);
    await w.page.click('#bWaktu button[data-w="4"]'); assert.ok(/Waktu 3 · 9:00–9:30/.test(await teks(w.page, '#bWaktuTeks')));
    await tukar('2027-01-05'); assert.ok(/Waktu 3 · 8:45–9:15/.test(await teks(w.page, '#bWaktuTeks')));
    await w.page.click('#bWaktu button[data-w="1"]'); assert.strictEqual(await w.page.inputValue('#bSubjek'), 'Pembentukan Karakter');
    await w.page.click('#bWaktu button[data-w="2"]'); assert.strictEqual(await w.page.inputValue('#bSubjek'), '');                       // julat 0–1 bukan PK sahaja
    await w.page.click('#bWaktu button[data-w="4"]');
    await tukar('2026-12-10'); x = await butangW();
    assert.deepStrictEqual([x.length, x[0].split(' ')[0], (await w.page.locator('#bWaktu button.on').evaluateAll((b) => b.map((y) => y.innerText.split('\n')[0])))], [16, '1', ['3']]);
  });
  await uji('admin: pilih jadual Isnin, Selasa hingga Khamis atau Jumaat 2027; simpan tanpa mengubah jadual 2026', async () => {
    const lama = JSON.parse(p.props.get('PC_TETAPAN')).waktu;
    await w.page.evaluate((e) => localStorage.setItem('uji_emel', e), ADMIN); await w.page.reload(); await w.page.waitForSelector('#kadBaharu');
    if (!(await nampak(w.page, '#tabBtnAdmin'))) { await w.page.evaluate(() => FB.auth.signOut()); await w.page.waitForSelector('#vMasuk:not(.tersembunyi)'); await logGoogle(w.page, ADMIN); await w.page.waitForSelector('#kadBaharu'); }
    await w.page.click('#tabBtnAdmin'); await w.page.waitForSelector('#adWaktuSet');
    assert.deepStrictEqual(await w.page.locator('#adWaktuSet option').allInnerTexts(), ['Jadual 2026 (hingga 3 Jan 2027)', 'Mulai 4 Jan 2027: Isnin', 'Mulai 4 Jan 2027: Selasa hingga Khamis', 'Mulai 4 Jan 2027: Jumaat']);
    assert.strictEqual(await w.page.inputValue('#adWaktuSet'), '2027-01-04|jumaat');
    assert.deepStrictEqual(await w.page.locator('#adAkhir select').evaluateAll((s) => s.map((x) => x.value)), ['', '8', '8', '', '']);
    await tangkap(w.page, 'pdpcku-34-2027-admin-jumaat', true);
    await w.page.selectOption('#adAkhir1', '7');
    await w.page.selectOption('#adWaktuSet', '2027-01-04|isnin');
    assert.deepStrictEqual([await w.page.locator('#adWaktuSenarai .baris-waktu').count(), await teks(w.page, '#adWaktuSenarai .baris-waktu >> nth=0 >> b')], [16, '0']);
    await tiadaLimpahan(w.page, 'admin 2027'); await tangkap(w.page, 'pdpcku-32-2027-admin', true);
    await w.page.click('#btnAdBuangWaktu'); await w.page.click('#btnAdWaktu'); await mesejAda(w.page, /Waktu disimpan/);
    const j = JSON.parse(p.props.get('PC_JADUAL'))[0];
    assert.deepStrictEqual([j.isnin.length, j.biasa.length, j.jumaat.length, await w.page.inputValue('#adWaktuSet'), j.akhir], [15, 17, 10, '2027-01-04|isnin', { isnin: {}, biasa: {}, jumaat: { 1: 7, 2: 8, 3: 8 } }]);
    assert.deepStrictEqual(JSON.parse(p.props.get('PC_TETAPAN')).waktu, lama);
  });
  await uji('tiada ralat JavaScript', async () => { assert.deepStrictEqual(ralat.concat(a.ralat, d.ralat, w.ralat), []); });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
