/* Tangkapan skrin Kelasku dengan data contoh yang realistik (dua kelas, bayaran bercampur) untuk pratonton reka bentuk.
 * Antara muka sebenar (public/kelasku/index.html) + API sebenar (Kelasku.gs) di atas Google tiruan; fon Poppins sebenar.
 * Guna: node tests/kelasku/tangkap-laman.js [awalan nama fail, lalai kelasku-rupa] [lebar skrin, lalai 390]
 * Hasil: tests/out/<awalan>-yuran.png (tab Yuran guru), <awalan>-penaja-bayar.png dan <awalan>-penaja-isytihar.png (popup Murid ditaja),
 *        <awalan>-kutipan.png (Admin → Laporan → Kutipan (RM)); kunci guru kelas: <awalan>-kunci-admin.png (Admin → Tetapan → Guru kelas),
 *        <awalan>-kunci-bukan-guru.png (guru yang bukan guru kelas), <awalan>-kunci-guru-kelas.png (guru kelas yang belum mula). */
require('../pelindung');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiMentor, tokenUji, KEPALA_APDM } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
const AWALAN = process.argv[2] || 'kelasku-rupa';
const LEBAR = Number(process.argv[3]) || 390;
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const AMINAH = 'g-11111111@moe-dl.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', ADMIN = 'g-03355699@moe-dl.edu.my';
const ROHANA = 'g-33333333@moe-dl.edu.my', DAVID = 'g-44444444@moe-dl.edu.my';     // bukan guru kelas; guru kelas 4 NILAM yang belum mula

/* Nama rekaan; pendapatan isi rumah di bawah RM 5,000 = kadar harian RM 1, selainnya RM 3 */
const LELAKI = ['ADAM', 'AIMAN', 'DANISH', 'FARIS', 'HAKIM', 'IRFAN', 'LUQMAN', 'NAUFAL', 'RAYYAN', 'SYAHMI', 'UMAR', 'ZARIF', 'HARITH', 'IMRAN'];
const PEREMPUAN = ['AISYAH', 'BALQIS', 'DAMIA', 'HANA', 'IMAN', 'KHADIJAH', 'MAISARAH', 'NURIN', 'QISTINA', 'SOFEA', 'WARDINA', 'ZARA', 'ALYA', 'INSYIRAH'];
const BAPA = ['AZMAN', 'HASSAN', 'ISMAIL', 'KAMAL', 'MAZLAN', 'NORDIN', 'OMAR', 'RAZALI', 'SALLEH', 'YUSOF', 'ZAKI', 'FAUZI', 'HALIM', 'JAMIL'];
function benih(n) { let s = n; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }

/** Baris APDM bagi satu kelas; `rendah` = bilangan murid berpendapatan rendah (kadar RM 1). */
function kelasApdm(rawak, tingkatan, nama, bil, rendah, mulaKp) {
  const baris = [];
  for (let i = 0; i < bil; i++) {
    const p = i % 2 === 1, b = BAPA[Math.floor(rawak() * BAPA.length)];
    const depan = (p ? PEREMPUAN : LELAKI)[(i * 5 + mulaKp) % 14] + (i >= 14 ? (p ? ' NUR' : ' MUHAMMAD') : '');
    const pend = i < rendah ? [1800 + Math.floor(rawak() * 12) * 100, Math.floor(rawak() * 3) * 500] : [4200 + Math.floor(rawak() * 30) * 100, 2500 + Math.floor(rawak() * 20) * 100];
    baris.push([i + 1, depan + (p ? ' BINTI ' : ' BIN ') + b, String(100100100000 + mulaKp * 1000 + i * 37), p ? 'PEREMPUAN' : 'LELAKI', tingkatan, nama, 'BERSEKOLAH',
      b + ' BIN ALI', 'BAPA', pend[0], '01' + String(20000000 + mulaKp * 1000 + i), 'SITI BINTI ' + BAPA[(i + 3) % 14], 'IBU', pend[1], '']);
  }
  return baris;
}

(async () => {
  const rawak = benih(20261208);
  const p = muatPelayan();
  p.jam = '2026-03-02 10:00:00';
  p.ssGuru.insertSheet('UsersGuru', 92582127).d = [
    ['Bil', 'Nama', 'ID DELIMa', 'Emel KUSESS', 'Emel Pejabat'],
    [1, 'AMINAH BINTI ALI', AMINAH, 'aminah@kusess.edu.my', ''],
    [2, 'BADRUL BIN HASSAN', BADRUL, '', ''],
    [3, 'IBRAHIM BIN KADRI', ADMIN, 'ibrahim.kadri@kusess.edu.my', ''],
    [4, 'CHE ROHANA BINTI DAUD', ROHANA, '', ''],
    [5, 'DAVID LIM KOK WEI', DAVID, '', ''],
    [6, 'FATIMAH BINTI OSMAN', 'g-55555555@moe-dl.edu.my', '', ''],
    [7, 'GANESH A/L MURUGAN', 'g-66666666@moe-dl.edu.my', '', ''],
  ];
  p.ssGuru.insertSheet('APDM').d = [['SENARAI MURID APDM'], KEPALA_APDM]
    .concat(kelasApdm(rawak, 'TINGKATAN TIGA', 'BERLIAN', 28, 9, 1), kelasApdm(rawak, 'TINGKATAN TIGA', 'INTAN', 26, 6, 2),
      kelasApdm(rawak, 'TINGKATAN EMPAT', 'NILAM', 24, 5, 3), kelasApdm(rawak, 'TINGKATAN LIMA', 'DELIMA', 22, 4, 4));

  /* Bayaran contoh: yuran makan (YMA) dibayar penuh / separa / belum; dua yuran PIBG kebanyakannya dibayar */
  function isiBayaran(token, kelas) {
    const d = p.panggil(token, 'sediaRuang', { kelas: [kelas] });
    d.murid.forEach((m, i) => {
      const rendah = (Number(m.pendBapa) || 0) + (Number(m.pendIbu) || 0) < d.tetapan.had, penuh = (rendah ? d.tetapan.kadarRendah : d.tetapan.kadarBiasa) * 278;
      const r = rawak(), item = [];
      if (r < 0.55) item.push({ kod: 'YMA', amaun: penuh });
      else if (r < 0.8) item.push({ kod: 'YMA', amaun: rendah ? 100 + Math.floor(rawak() * 3) * 50 : 300 + Math.floor(rawak() * 4) * 100 });
      if (rawak() < 0.75) item.push({ kod: 'PIBG_SUMB', amaun: 170 });
      if (rawak() < 0.6) item.push({ kod: 'PIBG_KEC', amaun: 250 });
      if (item.length) p.panggil(token, 'simpanBayaran', { kp: m.kp, tarikh: '2026-02-' + String(10 + (i % 18)).padStart(2, '0'), kaedah: 'Pindahan online / FPX', item });
    });
  }
  isiBayaran(tokenUji(AMINAH), '3 BERLIAN');
  /* Murid yang ditaja: enam murid 3 BERLIAN yang yuran makannya belum selesai diisytihar ditaja (YMA), menunggu slip bayaran penaja */
  {
    const d = p.panggil(tokenUji(AMINAH), 'muatAwal'), yma = {};
    d.bayaran.forEach((b) => { if (b.kod === 'YMA') yma[b.kp] = (yma[b.kp] || 0) + b.amaun; });
    const belum = d.murid.filter((m) => (yma[m.kp] || 0) < ((Number(m.pendBapa) || 0) + (Number(m.pendIbu) || 0) < d.tetapan.had ? d.tetapan.kadarRendah : d.tetapan.kadarBiasa) * 278);
    p.panggil(tokenUji(AMINAH), 'tetapkanPenaja', { penaja: 'Zakat Selangor', ditaja: ['YMA'], kp: belum.slice(0, 6).map((m) => m.kp) });
  }
  isiBayaran(tokenUji(BADRUL), '3 INTAN');

  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api' && req.method === 'POST') {
      let badan = '';
      req.on('data', (c) => { badan += c; });
      req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(p.doPostMentah(badan)); });
      return;
    }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh) || fs.statSync(penuh).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/kelasku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    if (fail === '/sw.js') isi = Buffer.from('/* tiada service worker */');
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;

  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] });
  const ralat = [];
  async function buka(emel) {
    const ctx = await browser.newContext({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', viewport: { width: LEBAR, height: 844 }, deviceScaleFactor: 2, isMobile: LEBAR < 700, hasTouch: LEBAR < 700 });
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => ralat.push(String(e).slice(0, 300)));
    await page.goto(asas + '/kelasku/');
    await page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click('#btnLogMasuk');
    return page;
  }
  const sedia = async (page) => { await page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {}); await page.waitForTimeout(400); };
  const limpah = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const hasil = { ralat, limpahan: {} };

  /* 1. Guru kelas: tab Yuran */
  const g = await buka(AMINAH);
  await g.waitForSelector('#vApp:not(.tersembunyi)');
  await g.waitForSelector('#ySenarai .org');
  await sedia(g);
  hasil.limpahan.yuran = await limpah(g);
  hasil.yuran = await g.locator('#yKutipJadual tr').evaluateAll((b) => b.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  await g.screenshot({ path: path.join(OUT, AWALAN + '-yuran.png') });
  await g.locator('#tabYuran .kad').first().screenshot({ path: path.join(OUT, AWALAN + '-yuran-kad.png') });

  /* 1a. Popup Rekod bayaran (murid pertama yang masih berbaki) */
  await g.click('#yTapis button[data-tapis="separa"]');
  await g.locator('#ySenarai .org').first().click();
  await g.waitForSelector('#modalMurid:not(.tersembunyi)');
  await g.setViewportSize({ width: LEBAR, height: 1500 });
  await g.click('#muIsi button:has-text("Rekod bayaran")');
  await g.waitForSelector('#modalBayar:not(.tersembunyi) #bZon');
  await sedia(g);
  hasil.limpahan.rekodBayaran = await limpah(g);
  await g.locator('#modalBayar .kotak').screenshot({ path: path.join(OUT, AWALAN + '-rekod-bayaran.png') });
  await g.evaluate(() => { tutupModal('modalBayar'); tutupModal('modalMurid'); TAPIS = 'semua'; lukisYuran(); });
  await g.setViewportSize({ width: LEBAR, height: 844 });

  /* 1b. Popup Murid ditaja: langkah 2 (rekod bayaran pukal penaja), kemudian langkah 1 (isytihar murid) */
  await g.setViewportSize({ width: LEBAR, height: 1500 });     // popup menatal di dalam dirinya: skrin tinggi supaya seluruh borang kelihatan
  await g.click('#btnPenaja');
  await g.waitForSelector('#modalPenaja:not(.tersembunyi) #pbSenarai label');
  await g.fill('#pbRujukan', 'IBG2602180045');
  await g.fill('#pbBank', 'Bank Islam');
  await sedia(g);
  hasil.limpahan.penajaBayar = await limpah(g);
  hasil.penajaBayar = [await g.locator('#pbPenaja option').allInnerTexts(), await g.locator('#pbJumlah').innerText()];
  await g.locator('#modalPenaja .kotak').screenshot({ path: path.join(OUT, AWALAN + '-penaja-bayar.png') });
  await g.setViewportSize({ width: LEBAR, height: 1000 });
  await g.click('#pnSegmen button[data-b="isytihar"]');
  await g.fill('#pnNama', 'Yayasan Selangor');
  await g.click('#pnDitaja button[data-k="YMA"]');
  for (const i of [1, 4, 7]) await g.locator('#pnSenarai input').nth(i).check();
  await sedia(g);
  hasil.limpahan.penajaIsytihar = await limpah(g);
  await g.locator('#modalPenaja .kotak').evaluate((k) => { k.scrollTop = 0; });
  await g.locator('#modalPenaja .kotak').screenshot({ path: path.join(OUT, AWALAN + '-penaja-isytihar.png') });

  /* 2. Admin: Laporan → Kutipan (RM), kelas pertama dibuka */
  const a = await buka(ADMIN);
  await a.waitForSelector('#vSedia:not(.tersembunyi)');
  await a.click('#btnSdAdmin');
  await a.waitForSelector('#lpStat');
  await a.waitForFunction(() => !LP.memuat && !!LP.data);
  await a.click('#lpJenis button[data-jenis="kutipan"]');
  await a.locator('#lpSenarai details.lp-kelas:not(.tiada) summary').first().click();
  await sedia(a);
  hasil.limpahan.kutipan = await limpah(a);
  hasil.kutipan = await a.locator('#lpWangYuran tr').evaluateAll((b) => b.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  await a.screenshot({ path: path.join(OUT, AWALAN + '-kutipan.png'), fullPage: true });

  /* 3. Kunci guru kelas: senarai daripada tab MENTOR (nama kelas dengan "(DLP)"; guru 5 DELIMA sengaja tiada dalam UsersGuru), admin menghidupkan kunci */
  isiMentor(p, [['3B', '3 BERLIAN (DLP)', 'AMINAH', 'AMINAH BINTI ALI'], ['3I', '3 INTAN', 'BADRUL', 'BADRUL BIN HASSAN'],
    ['4N', '4 NILAM (DLP)', 'DAVID', 'DAVID LIM KOK WEI'], ['5D', '5 DELIMA', 'ZUL', 'ZULKIFLI BIN RAHMAT']]);
  p.panggil(tokenUji(ADMIN), 'simpanTetapanAdmin', { tahun: '2027' });     // senarai tab MENTOR untuk 2027: kunci berkuat kuasa selepas 2027 dibuka
  await a.evaluate(() => tukarBahagian('tetapan'));
  await a.waitForSelector('#adGuruKelas');
  await a.click('#btnAdMuatGuru');
  await a.waitForFunction(() => /dimuat semula daripada tab MENTOR/.test(document.getElementById('mesej').textContent));
  await a.check('#adKunciGuru');
  await a.click('#btnAdGuruKelas');
  await a.waitForSelector('#modalSah:not(.tersembunyi)');
  hasil.kunciSah = (await a.locator('#sahIsi').innerText()).replace(/\s+/g, ' ');
  await a.click('#sahOk');
  await a.waitForFunction(() => /Pendaftaran kelas 2027 kini dikunci/.test(document.getElementById('mesej').textContent));
  hasil.kunciAdmin = await a.locator('#adGuruSenarai .gk-baris').evaluateAll((b) => b.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  await a.waitForTimeout(4200);     // mesej terapung hilang
  await sedia(a);
  hasil.limpahan.kunciAdmin = await limpah(a);
  await a.locator('#adGuruKelas').screenshot({ path: path.join(OUT, AWALAN + '-kunci-admin.png') });

  /* 3b. Guru yang bukan guru kelas: tidak boleh mendaftar; hanya senarai kelas dan bilangan murid yang telah membayar */
  const b = await buka(ROHANA);
  await b.waitForSelector('#vSedia:not(.tersembunyi) #sdBukanGuru');
  await b.locator('#sdBerguru details.lp-kelas summary').first().click();
  await sedia(b);
  hasil.limpahan.bukanGuru = await limpah(b);
  hasil.bukanGuru = { butangSedia: await b.locator('#btnSedia').isVisible(), kelas: await b.locator('#sdBerguru details.lp-kelas').evaluateAll((s) => s.map((x) => x.querySelector('summary').innerText.replace(/\s+/g, ' ').trim())) };
  hasil.bukanGuru.pelayan = await b.evaluate(() => run('sediaRuang', { kelas: ['3 BERLIAN'] }).then(() => 'DIBENARKAN', (e) => e.message.slice(0, 90)));
  await b.screenshot({ path: path.join(OUT, AWALAN + '-kunci-bukan-guru.png'), fullPage: true });

  /* 3c. Guru kelas yang ditetapkan tetapi belum mula: hanya kelasnya sendiri */
  const c = await buka(DAVID);
  await c.waitForSelector('#vSedia:not(.tersembunyi) #sdGuruKelas');
  await sedia(c);
  hasil.guruKelas = await c.locator('#sdKelas button').evaluateAll((s) => s.map((x) => x.innerText.replace(/\s+/g, ' ').trim() + (x.classList.contains('on') ? ' [dipilih]' : '')));
  await c.locator('#vSedia').screenshot({ path: path.join(OUT, AWALAN + '-kunci-guru-kelas.png') });

  console.log(JSON.stringify(hasil, null, 1));
  await browser.close(); pelayan.close();
})().catch((e) => { console.error(e); process.exit(1); });
