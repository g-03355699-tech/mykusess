/* Ujian hujung-ke-hujung Punchku: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/punchku/index.html)
 * + API sebenar (Punchku.gs) di atas Google Sheet, Firebase Auth, Takwimku dan e-Relief tiruan. Lokasi (GPS) pelayar ditetapkan oleh ujian.
 * Guna: cd tests && npm install && node punchku/uji-ui.js   (--fon = fon sebenar; --peta = jubin peta OpenStreetMap sebenar dalam tangkapan skrin) */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiInduk, tokenUji, SEKOLAH, di } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const AMINAH = 'g-11111111@moe-dl.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', SITI = 'g-33333333@moe-dl.edu.my', JAMILAH = 'jamilah@kusess.edu.my',
  LUAR = 'g-99999999@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const HARI = '2026-11-12';          // Khamis. Mesti tarikh yang sudah lepas: token Firebase tiruan memakai jam sebenar pelayar, jadi jam pelayan tiruan tidak boleh di hadapannya
/** Lokasi pelayar: `meter` ke utara titik sekolah, dengan ketepatan GPS yang diberi. */
const geo = (meter, ketepatan) => { const x = di(meter, ketepatan); return { latitude: x.lat, longitude: x.lng, accuracy: x.ketepatan }; };

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 16).join('\n      ')); }
}

(async () => {
  const p = isiInduk(muatPelayan());
  p.jam = HARI + ' 07:18:00';
  const buku = () => p.buku.get(p.props.get('PK_SS'));
  const baris = () => buku().sheets['Rekod 2026-11'].d.slice(1);

  /* ---- pelayan: public/ + API tiruan ---- */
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
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    if (fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/punchku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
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
  const fonSebenar = process.argv.indexOf('--fon') >= 0;
  const JUBIN = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');     // jubin peta 1 × 1 piksel
  const petaSebenar = process.argv.indexOf('--peta') >= 0;          // jubin OpenStreetMap sebenar dalam tangkapan skrin (perlu internet)
  let jubinDiminta = 0; const carian = [];
  /** Konteks pelayar telefon. `lokasi` = geo(...) (kebenaran lokasi diberi) atau null (kebenaran lokasi TIDAK diberi). */
  async function konteks(lokasi, opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
      lokasi ? { geolocation: lokasi, permissions: ['geolocation'] } : {}, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    if (!fonSebenar) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    // peta admin: jubin OpenStreetMap dan carian tempat (Nominatim) tiruan; Leaflet sendiri dihidang daripada public/punchku/vendor/
    await ctx.route('https://tile.openstreetmap.org/**', (r) => { jubinDiminta++; return petaSebenar ? r.continue() : r.fulfill({ status: 200, contentType: 'image/png', body: JUBIN }); });
    await ctx.route('https://nominatim.openstreetmap.org/**', (r) => {
      const q = new URL(r.request().url()).searchParams.get('q') || '';
      carian.push(q);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/tiada/i.test(q) ? []
        : [{ lat: String(SEKOLAH.lat + 0.001), lon: String(SEKOLAH.lng + 0.001), display_name: 'Sekolah Menengah Sains Kuala Selangor, Kuala Selangor, Selangor, Malaysia' }]) });
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    return { ctx, page, ralat };
  }
  async function logGoogle(page, emel, sel) {
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click(sel || '#btnLogMasuk');
  }
  async function masuk(k, emel) {
    await k.page.goto(asas + '/punchku/');
    await k.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(k.page, emel);
    await k.page.waitForSelector('#kadRekod');
  }
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const teks = (page, sel) => page.locator(sel).innerText();
  const mesejAda = (page, pola) => page.waitForFunction((s) => new RegExp(s).test(document.getElementById('mesej').textContent), pola.source);
  const lok = (page, jenis) => page.waitForSelector('#lokKotak[data-lok="' + jenis + '"]');
  const tab = (page, t) => page.click('.tab-modul button[data-tab="' + t + '"]');
  /** Muat semula data (jam pelayan tiruan mungkin sudah diubah) dan tunggu tab Rekod. */
  const segar = async (page, tarikh) => {
    await page.click('#btnSegar');
    await page.waitForFunction((t) => typeof D !== 'undefined' && !!D && D.hariIni === t && !document.getElementById('vApp').classList.contains('tersembunyi'), tarikh || HARI);
  };
  const tiadaLimpahan = async (page, nama) => {
    const l = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('.kad, .modal:not(.tersembunyi) .kotak')].filter((k) => k.offsetParent).map((k) => Math.round(k.getBoundingClientRect().right))]);
    assert.ok(l[0] <= l[1] && l.slice(2).every((x) => x <= l[1]), nama + ' melimpah: ' + JSON.stringify(l));
  };

  console.log('\n== Log masuk dan kawasan belum ditetapkan ==');
  const g = await konteks(geo(62, 12));
  await uji('tanpa log masuk: tiada rekod dipaparkan; akaun di luar senarai ditolak', async () => {
    await g.page.goto(asas + '/punchku/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.ok(/guru dan staf/.test(await teks(g.page, '#vMasuk')) && !(await g.page.locator('#vApp').isVisible()));
    await logGoogle(g.page, LUAR);
    await g.page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.ok(/AMARAN.*tiada dalam senarai guru dan staf/.test(await teks(g.page, '#tiadaTeks')));
  });
  await uji('guru masuk sebelum admin menetapkan kawasan: makluman jelas, butang Rekod MASUK dimatikan, tiada tab Laporan atau Admin', async () => {
    await logGoogle(g.page, AMINAH, '#vTiada button:has-text("Tukar akaun Google")');
    await g.page.waitForSelector('#kadRekod');
    await lok(g.page, 'tiada-kawasan');
    assert.deepStrictEqual([await g.page.isDisabled('#btnPunchMasuk'), await g.page.locator('#tabBtnLaporan').isVisible(), await g.page.locator('#tabBtnAdmin').isVisible(),
      /Admin MyKUSESS perlu menetapkan titik sekolah/.test(await teks(g.page, '#lokKotak')), await teks(g.page, '#jamKini'), /AMINAH BINTI ALI\s*Guru · waktu bekerja 7:30 pagi – 2:30 petang/.test(await teks(g.page, '.siapa-p'))],
      [true, false, false, true, '7:18 pagi', true]);
    await tangkap(g.page, 'punchku-01-belum-ditetapkan');
  });

  console.log('\n== Admin: kawasan, waktu dan ahli ==');
  const a = await konteks(geo(0, 9));
  await uji('admin: tab Admin; "Guna lokasi saya sekarang" mengisi koordinat; kawasan disimpan dan titik sekolah ditetapkan', async () => {
    await masuk(a, ADMIN);
    assert.deepStrictEqual([await a.page.locator('#tabBtnAdmin').isVisible(), await a.page.locator('#tabBtnLaporan').isVisible()], [true, true]);
    await tab(a.page, 'Admin');
    await a.page.waitForSelector('#adKawasan');
    assert.ok(/belum ditetapkan/.test(await teks(a.page, '#adKawasanStatus')));
    await a.page.click('#btnAdKawasan');
    await mesejAda(a.page, /Koordinat titik sekolah tidak sah/);
    const tunggu = (nama, f, arg) => a.page.waitForFunction(f, arg, { timeout: 6000 }).catch(async () => {
      throw new Error('menunggu: ' + nama + ' · ' + await a.page.evaluate(() => JSON.stringify({ lat: AD.lat, lng: AD.lng, pin: PETA && [PETA.pin.getLatLng().lat, PETA.pin.getLatLng().lng], medan: [document.getElementById('adLat').value, document.getElementById('adLng').value] })));
    });
    // peta dimuat (Leaflet + jubin OpenStreetMap); belum ada pin
    await a.page.waitForSelector('#adPeta.leaflet-container');
    await a.page.waitForFunction(() => !!PETA && PETA.map.getZoom() === 6, null, { timeout: 5000 }).catch(async () => {
      throw new Error('peta tidak sedia: ' + await a.page.evaluate(() => JSON.stringify({ peta: !!PETA, zum: PETA && PETA.map.getZoom(), lf: !!LF, lok: LOK.status, bekas: document.getElementById('adPetaBekas').innerHTML.slice(0, 200) })));
    });
    assert.deepStrictEqual([await a.page.evaluate(() => PETA.adaPin), await a.page.locator('#adPeta .pin-peta').count(), /OpenStreetMap/.test(await teks(a.page, '#adPeta .leaflet-control-attribution'))], [false, 0, true]);
    assert.ok(jubinDiminta > 0, 'jubin peta diminta');
    // tekan pada peta: pin diletakkan di situ dan koordinat diisi ke dalam borang
    await a.page.locator('#adPeta').click({ position: { x: 150, y: 150 } });
    await tunggu('pin selepas tekan peta', () => PETA.adaPin && !!document.getElementById('adLat').value);
    assert.deepStrictEqual([await a.page.locator('#adPeta .pin-peta').count(), await a.page.locator('#adBelumSimpan').count(), /^\d+\.\d+$/.test(await a.page.inputValue('#adLat'))], [1, 1, true]);
    // letak pin di lokasi sendiri: peta dizum ke bulatan jejari
    await a.page.click('#btnAdLokasi');
    await mesejAda(a.page, /Pin diletakkan di lokasi anda \(ketepatan ±9 m\)/);
    assert.deepStrictEqual([await a.page.inputValue('#adLat'), await a.page.inputValue('#adLng'), await a.page.inputValue('#adJejari'), /Anda kini 0 m dari titik dalam borang/.test(await teks(a.page, '#adKawasanStatus'))],
      [String(SEKOLAH.lat), String(SEKOLAH.lng), '200', true]);
    const peta = () => a.page.evaluate(() => ({ pin: [PETA.pin.getLatLng().lat, PETA.pin.getLatLng().lng], bulat: [PETA.bulat.getLatLng().lat, PETA.bulat.getLatLng().lng], jejari: PETA.bulat.getRadius(), zum: PETA.map.getZoom(),
      saya: PETA.map.hasLayer(PETA.saya), muat: PETA.map.getBounds().contains(PETA.bulat.getBounds()) }));
    let m = await peta();
    assert.deepStrictEqual([m.pin, m.bulat, m.jejari, m.zum >= 15, m.saya, m.muat], [[SEKOLAH.lat, SEKOLAH.lng], [SEKOLAH.lat, SEKOLAH.lng], 200, true, true, true]);
    // jejari ditukar: bulatan membesar dan peta dilaraskan supaya seluruh bulatan kelihatan
    await a.page.selectOption('#adJejari', '500');
    await tunggu('jejari 500', () => PETA.bulat.getRadius() === 500);
    m = await peta();
    assert.deepStrictEqual([m.jejari, m.muat, await a.page.locator('#adPeta .leaflet-container, #adPeta.leaflet-container').count()], [500, true, 1]);
    await a.page.selectOption('#adJejari', '200');
    await tunggu('jejari 200', () => PETA.bulat.getRadius() === 200);
    await tiadaLimpahan(a.page, 'admin peta');
    await a.page.locator('#adKawasan').scrollIntoViewIfNeeded();
    if (petaSebenar) await a.page.waitForTimeout(2500);          // beri masa jubin sebenar dimuat
    await tangkap(a.page, 'punchku-02b-admin-peta');
    // seret pin dengan tetikus: bulatan mengikut, koordinat borang berubah
    const kotakPin = await a.page.locator('#adPeta .pin-peta').boundingBox();
    await a.page.mouse.move(kotakPin.x + kotakPin.width / 2, kotakPin.y + kotakPin.height - 6);
    await a.page.mouse.down();
    await a.page.mouse.move(kotakPin.x + kotakPin.width / 2 + 30, kotakPin.y + kotakPin.height - 6, { steps: 6 });
    await a.page.mouse.move(kotakPin.x + kotakPin.width / 2 + 60, kotakPin.y + kotakPin.height + 14, { steps: 6 });
    await a.page.mouse.up();
    await tunggu('pin diseret', (lng) => Number(document.getElementById('adLng').value) > lng, SEKOLAH.lng);
    m = await peta();
    assert.ok(m.pin[1] > SEKOLAH.lng && m.pin[0] < SEKOLAH.lat && m.bulat[0] === m.pin[0] && m.bulat[1] === m.pin[1]
      && Math.abs(Number(await a.page.inputValue('#adLng')) - m.pin[1]) < 0.000001 && Math.abs(Number(await a.page.inputValue('#adLat')) - m.pin[0]) < 0.000001, JSON.stringify(m));
    // cari tempat: peta dialihkan ke hasil carian, tetapi pin TIDAK dipindahkan sendiri; tempat yang tidak dijumpai memberi mesej
    const pinSebelum = (await peta()).pin;
    await a.page.fill('#adCariTempat', 'Tempat Tiada');
    await a.page.click('#btnAdCariTempat');
    await mesejAda(a.page, /"Tempat Tiada" tidak dijumpai pada peta/);
    await a.page.fill('#adCariTempat', 'KUSESS');
    await a.page.press('#adCariTempat', 'Enter');
    await mesejAda(a.page, /Peta dialihkan ke Sekolah Menengah Sains Kuala Selangor.*tekan pada peta untuk meletakkan pin/);
    const tengah = await a.page.evaluate(() => [PETA.map.getCenter().lat, PETA.map.getCenter().lng, PETA.map.getZoom()]);
    assert.ok(Math.abs(tengah[0] - (SEKOLAH.lat + 0.001)) < 0.00002 && Math.abs(tengah[1] - (SEKOLAH.lng + 0.001)) < 0.00002 && tengah[2] === 17, JSON.stringify(tengah));
    assert.deepStrictEqual([carian, (await peta()).pin, await a.page.inputValue('#adCariTempat')], [['Tempat Tiada', 'KUSESS'], pinSebelum, 'KUSESS']);
    // koordinat ditaip: pin berpindah; kemudian disimpan
    await a.page.fill('#adLat', String(SEKOLAH.lat));
    await a.page.fill('#adLng', String(SEKOLAH.lng));
    await a.page.locator('#adLng').dispatchEvent('change');
    await tunggu('pin selepas koordinat ditaip', (s) => PETA.pin.getLatLng().lat === s.lat && PETA.pin.getLatLng().lng === s.lng, SEKOLAH);
    assert.strictEqual(await a.page.locator('#adBelumSimpan').count(), 1);
    await a.page.click('#btnAdKawasan');
    await mesejAda(a.page, /Kawasan sekolah disimpan/);
    const t = JSON.parse(p.props.get('PK_TETAPAN'));
    assert.deepStrictEqual([t.lat, t.lng, t.jejari, t.ketepatan, /Titik sekolah ditetapkan/.test(await teks(a.page, '#adKawasanStatus')), /jejari 200 m/.test(await teks(a.page, '#adKawasanStatus')),
      await a.page.locator('#adBelumSimpan').count(), await a.page.locator('#adPeta .pin-peta').count()], [SEKOLAH.lat, SEKOLAH.lng, 200, 100, true, true, 0, 1]);
    await tiadaLimpahan(a.page, 'admin');
    await tangkap(a.page, 'punchku-02-admin', true);
  });
  await uji('buka semula dengan titik sekolah sudah disimpan: peta terus memaparkan sekolah, pin dan bulatan (tanpa perlu mencari)', async () => {
    const b = await konteks(geo(25, 6));
    await masuk(b, ADMIN);
    await tab(b.page, 'Admin');
    await b.page.waitForSelector('#adPeta.leaflet-container');
    await b.page.waitForFunction(() => !!PETA && !!PETA.map._loaded, null, { timeout: 5000 }).catch(async () => {
      throw new Error('peta tiada paparan: ' + await b.page.evaluate(() => JSON.stringify({ peta: !!PETA, dimuat: !!(PETA && PETA.map._loaded), pin: PETA && PETA.adaPin })));
    });
    const m = await b.page.evaluate(() => ({ tengah: [PETA.map.getCenter().lat, PETA.map.getCenter().lng], zum: PETA.map.getZoom(),
      muat: PETA.map.getBounds().contains(PETA.bulat.getBounds()), saya: PETA.map.hasLayer(PETA.saya) }));
    assert.ok(Math.abs(m.tengah[0] - SEKOLAH.lat) < 0.0005 && Math.abs(m.tengah[1] - SEKOLAH.lng) < 0.0005 && m.zum >= 15 && m.muat && m.saya, JSON.stringify(m));
    assert.deepStrictEqual([await b.page.locator('#adPeta .pin-peta').count(), await b.page.locator('#adPeta path.leaflet-interactive, #adPeta svg path').count() >= 1,
      /OpenStreetMap/.test(await teks(b.page, '#adPeta .leaflet-control-attribution')), await b.page.locator('#adPeta .leaflet-tile').count() > 0, b.ralat], [1, true, true, true, []]);
    await b.page.waitForSelector('#adPeta .leaflet-tile-loaded');          // jubin benar-benar dimuat, bukan sekadar diminta
    await b.page.waitForTimeout(petaSebenar ? 2500 : 0);
    await tangkap(b.page, 'punchku-02b-admin-buka-semula');
    await b.ctx.close();
  });
  await uji('admin menetapkan staf dan pentadbir dengan carian nama; waktu dan hari bekerja disimpan; input tidak sah menunjukkan mesej pelayan', async () => {
    assert.strictEqual(await a.page.locator('#adOrangSenarai .ad-org').count(), 5);
    await a.page.fill('#adCari', 'jamilah');
    assert.deepStrictEqual([await a.page.locator('#adOrangSenarai .ad-org').count(), await a.page.evaluate(() => document.activeElement.id)], [1, 'adCari']);     // carian tidak melukis semula kotaknya
    await a.page.click('#adOrangSenarai .ad-org .dua-pilih button:has-text("Staf")');
    await a.page.fill('#adCari', 'che siti');
    await a.page.click('#adOrangSenarai .ad-org .tanda-p');
    await a.page.fill('#adCari', '');
    assert.ok(/4 guru · 1 staf · 1 pentadbir/.test(await teks(a.page, '#adOrangKira')));
    await a.page.click('#btnAdOrang');
    await mesejAda(a.page, /Guru, staf dan pentadbir disimpan/);
    assert.deepStrictEqual([JSON.parse(p.props.get('PK_TETAPAN')).staf, JSON.parse(p.props.get('PK_TETAPAN')).pentadbir], [['JAMILAH BINTI KASSIM'], ['CHE SITI BINTI YUSOF']]);
    await a.page.fill('#adWaktu input[data-kump="guru"][data-k="b"]', '07:00');
    await a.page.locator('#adWaktu input[data-kump="guru"][data-k="b"]').dispatchEvent('change');
    await a.page.click('#btnAdWaktu');
    await mesejAda(a.page, /Waktu bekerja guru tidak sah/);
    await a.page.fill('#adWaktu input[data-kump="guru"][data-k="b"]', '14:30');
    await a.page.locator('#adWaktu input[data-kump="guru"][data-k="b"]').dispatchEvent('change');
    // waktu balik hari Jumaat: lalai guru 12:00 tengah hari, staf seperti hari lain; admin menukar waktu guru
    assert.deepStrictEqual([await a.page.inputValue('#adJumaat input[data-kump="guru"]'), await a.page.inputValue('#adJumaat input[data-kump="staf"]')], ['12:00', '17:00']);
    await a.page.fill('#adJumaat input[data-kump="guru"]', '12:15');
    await a.page.locator('#adJumaat input[data-kump="guru"]').dispatchEvent('change');
    await a.page.click('#adHari button[data-h="6"]');
    await a.page.click('#adHari button[data-h="6"]');
    assert.deepStrictEqual(await a.page.locator('#adHari button.on').evaluateAll((b) => b.map((x) => x.dataset.h)), ['1', '2', '3', '4', '5']);
    // tarikh mula diisi sendiri semasa kawasan disimpan (hari ini); admin mengundurkannya ke awal bulan
    assert.strictEqual(await a.page.inputValue('#adMula'), HARI);
    await a.page.fill('#adMula', '2026-11-02');
    await a.page.locator('#adMula').dispatchEvent('change');
    await a.page.click('#btnAdWaktu');
    await mesejAda(a.page, /Waktu bekerja disimpan/);
    const t = JSON.parse(p.props.get('PK_TETAPAN'));
    assert.deepStrictEqual([t.waktu, t.hariKerja, t.mula, t.oleh, /Tetapan dikemas kini/.test(await teks(a.page, '#adKemas'))],
      [{ guru: { m: '07:30', b: '14:30', bj: '12:15' }, staf: { m: '08:00', b: '17:00', bj: '17:00' } }, [1, 2, 3, 4, 5], '2026-11-02', 'IBRAHIM BIN KADRI', true]);
    assert.strictEqual(await a.page.inputValue('#adJumaat input[data-kump="guru"]'), '12:15');
  });

  console.log('\n== Rekod masuk dan keluar ==');
  await uji('di dalam kawasan: jarak dan ketepatan dipaparkan; Rekod MASUK direkod dengan jam pelayan; butang bertukar kepada Rekod KELUAR', async () => {
    await segar(g.page);
    await lok(g.page, 'dalam');
    assert.ok(/Anda di dalam kawasan sekolah\s*62 m dari titik sekolah · ketepatan ±12 m/.test(await teks(g.page, '#lokKotak')), await teks(g.page, '#lokKotak'));
    const butang = await g.page.locator('#btnPunchMasuk').boundingBox();
    assert.ok(butang.height >= 60 && !(await g.page.isDisabled('#btnPunchMasuk')), JSON.stringify(butang));
    await tiadaLimpahan(g.page, 'rekod');
    await tangkap(g.page, 'punchku-03-rekod-masuk');
    await g.page.click('#btnPunchMasuk');
    await mesejAda(g.page, /Masuk direkod pada 7:18 pagi\./);
    await g.page.waitForSelector('#btnPunchKeluar');
    const b = baris();
    assert.deepStrictEqual([b.length, b[0].slice(1, 9), /Masuk\s*7:18 pagi\s*Tepat masa/.test(await teks(g.page, '#kadHariIni')), await g.page.locator('#btnPunchMasuk').count()],
      [1, [HARI, 'AMINAH BINTI ALI', AMINAH, 'guru', '07:18:00', '62', '12', ''], true, 0]);
  });
  await uji('keluar sebelum waktu balik meminta pengesahan (Batal = tiada rekod); selepas waktu balik direkod terus; masa keluar boleh dikemas kini', async () => {
    await g.page.click('#btnPunchKeluar');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/Waktu balik anda ialah 2:30 petang/.test(await teks(g.page, '#modalSah')));
    await tangkap(g.page, 'punchku-04-sahkan-keluar-awal');
    await g.page.click('#sahBatal');
    await g.page.waitForSelector('#modalSah', { state: 'hidden' });
    assert.strictEqual(baris()[0][8], '');
    p.jam = HARI + ' 14:41:00';
    await segar(g.page);
    await lok(g.page, 'dalam');
    await g.page.click('#btnPunchKeluar');
    await mesejAda(g.page, /Keluar direkod pada 2:41 petang\./);
    await g.page.waitForSelector('#rekodLengkap');
    assert.deepStrictEqual([baris()[0].slice(8, 11), baris()[0][14], /Keluar\s*2:41 petang/.test(await teks(g.page, '#kadHariIni')), await g.page.locator('#btnPunchKemas').count()], [['14:41:00', '62', '12'], '0', true, 1]);
    await tangkap(g.page, 'punchku-05-rekod-lengkap');
    p.jam = HARI + ' 14:55:00';
    await g.page.click('#btnPunchKemas');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/Masa keluar 2:41 petang akan diganti/.test(await teks(g.page, '#modalSah')));
    await g.page.click('#sahOk');
    await mesejAda(g.page, /Keluar direkod pada 2:55 petang\./);
    assert.deepStrictEqual([baris().length, baris()[0][8]], [1, '14:55:00']);
  });
  await uji('di luar kawasan, GPS kabur dan kebenaran lokasi ditolak: keadaan dipaparkan, butang dimatikan dan tiada rekod dibuat', async () => {
    p.jam = HARI + ' 07:42:00';
    const b = await konteks(null);
    await masuk(b, BADRUL);
    await lok(b.page, 'ralat');
    assert.deepStrictEqual([/Akses lokasi tidak dibenarkan/.test(await teks(b.page, '#lokKotak')), await b.page.isDisabled('#btnPunchMasuk')], [true, true]);
    await tangkap(b.page, 'punchku-06-lokasi-ditolak');
    await b.ctx.grantPermissions(['geolocation']);
    await b.ctx.setGeolocation(geo(1400, 15));
    await b.page.click('#btnLokasi');
    await lok(b.page, 'luar');
    assert.deepStrictEqual([/Anda di luar kawasan sekolah\s*1\.4 km dari titik sekolah · ketepatan ±15 m · jejari dibenarkan 200 m/.test(await teks(b.page, '#lokKotak')), await b.page.isDisabled('#btnPunchMasuk')], [true, true]);
    await tangkap(b.page, 'punchku-07-luar-kawasan');
    await b.ctx.setGeolocation(geo(40, 180));
    await b.page.click('#btnLokasi');
    await lok(b.page, 'kabur');
    assert.deepStrictEqual([/Lokasi belum cukup tepat/.test(await teks(b.page, '#lokKotak')) && /ketepatan ±180 m\. Had ±100 m/.test(await teks(b.page, '#lokKotak')), await b.page.isDisabled('#btnPunchMasuk'), baris().length], [true, true, 1]);
    // pelayan juga menolak: lokasi dihantar terus kepada API, memintas butang yang dimatikan
    const terus = await b.page.evaluate((x) => run('rekod', { jenis: 'masuk', lat: x.lat, lng: x.lng, ketepatan: 10 }).then(() => 'DITERIMA', (e) => e.message), di(1400));
    assert.ok(/Anda berada 1\.4 km dari titik sekolah/.test(terus), terus);
    await b.ctx.setGeolocation(geo(110, 20));
    await b.page.click('#btnLokasi');
    await lok(b.page, 'dalam');
    await b.page.click('#btnPunchMasuk');
    await mesejAda(b.page, /Masuk direkod pada 7:42 pagi\. Lewat 12 minit\./);
    assert.ok(/Lewat 12 min/.test(await teks(b.page, '#kadHariIni')));
    assert.deepStrictEqual([baris().length, baris()[1].slice(2, 8), baris()[1][13]], [2, ['BADRUL BIN HASSAN', BADRUL, 'guru', '07:42:00', '110', '20'], '12']);
    assert.strictEqual(b.ralat.length, 0);
    await b.ctx.close();
  });
  await uji('terlupa rekod masuk: selepas tengah hari butang Rekod KELUAR sahaja dipaparkan; staf memakai waktu staf', async () => {
    p.jam = HARI + ' 16:50:00';
    const j = await konteks(geo(20, 10));
    await masuk(j, JAMILAH);
    await lok(j.page, 'dalam');
    assert.ok(/JAMILAH BINTI KASSIM\s*Staf · waktu bekerja 8:00 pagi – 5:00 petang/.test(await teks(j.page, '.siapa-p')));
    assert.deepStrictEqual([await j.page.locator('#btnPunchMasuk').count(), await j.page.locator('#btnPunchKeluarSahaja').count()], [1, 1]);
    await j.page.click('#btnPunchKeluarSahaja');
    await j.page.waitForSelector('#modalSah:not(.tersembunyi)');          // 4:50 petang, sebelum waktu balik staf (5:00 petang)
    await j.page.click('#sahOk');
    await mesejAda(j.page, /Keluar direkod pada 4:50 petang\./);
    await j.page.waitForSelector('#rekodLengkap');
    assert.ok(/Tiada rekod masuk hari ini/.test(await teks(j.page, '#rekodLengkap')) && /Keluar awal 10 min/.test(await teks(j.page, '#kadHariIni')));
    assert.deepStrictEqual([baris()[2].slice(2, 6), baris()[2][8], baris()[2].slice(11, 15)], [['JAMILAH BINTI KASSIM', JAMILAH, 'staf', ''], '16:50:00', ['08:00', '17:00', '0', '10']]);
    assert.strictEqual(j.ralat.length, 0);
    await j.ctx.close();
  });

  console.log('\n== Rekod saya ==');
  await uji('rekod saya: ringkasan bulan, senarai hari terbaharu dahulu dengan status; bulan sebelumnya; PDF', async () => {
    // rekod hari-hari sebelumnya: Selasa 10 Nov (lewat, tiada keluar) dan Rabu 11 Nov (e-Relief); Isnin 9 Nov tiada rekod
    p.jam = '2026-11-10 07:45:00';
    p.panggil(tokenUji(AMINAH), 'rekod', Object.assign({ jenis: 'masuk' }, di(30)));
    p.relief = [{ nama: 'AMINAH BINTI ALI', mula: '2026-11-11', hingga: '2026-11-11', sebab: 'Kursus' }, { nama: 'IBRAHIM BIN KADRI', mula: HARI, hingga: HARI, sebab: 'Cuti Rehat Khas' }];
    p.cache.clear();          // e-Relief dicache 5 minit mengikut bulan, dan Rekod saya sudah dimuat di latar belakang semasa app dibuka
    p.jam = HARI + ' 15:10:00';
    await segar(g.page);
    await tab(g.page, 'Saya');
    await g.page.waitForSelector('#rsSenarai .rk');
    assert.deepStrictEqual([(await teks(g.page, '#rsStat')).replace(/\s+/g, ' '), await g.page.locator('#rsSenarai .rk').count(), await g.page.locator('#rsSenarai .rk').evaluateAll((r) => r.slice(0, 4).map((x) => x.dataset.hari))],
      ['2/9 Hari hadir 1 Kali lewat (15 min) 1 Tiada rekod keluar', 9, [HARI, '2026-11-11', '2026-11-10', '2026-11-09']]);
    const baris2 = async (t) => (await teks(g.page, '#rsSenarai .rk[data-hari="' + t + '"]')).replace(/\s+/g, ' ');
    assert.deepStrictEqual([await baris2(HARI), await baris2('2026-11-11'), await baris2('2026-11-10'), await baris2('2026-11-09'), /6 hari bekerja tanpa rekod · 1 hari dimaklumkan dalam e-Relief/.test(await teks(g.page, '#rsLain'))],
      ['12 Kha 7:18 pagi Tepat masa 2:55 petang', '11 Rab – e-Relief: Kursus –', '10 Sel 7:45 pagi Lewat 15 min – Tiada rekod keluar', '9 Isn – Tiada rekod –', true]);
    await tiadaLimpahan(g.page, 'rekod saya');
    await tangkap(g.page, 'punchku-08-rekod-saya', true);
    assert.strictEqual(await g.page.isDisabled('#rsKad button[aria-label="Bulan berikutnya"]'), true);
    await g.page.click('#rsKad button[aria-label="Bulan sebelumnya"]');
    await g.page.waitForFunction(() => RS.data && RS.data.bulan === '2026-10' && !RS.memuat);
    // Oktober: sebelum tarikh mula (2 Nov), jadi tiada hari yang dikira
    assert.ok(/Oktober 2026/.test(await teks(g.page, '#rsBulan')) && /0\/0/.test(await teks(g.page, '#rsStat')) && /Tiada hari bekerja atau rekod/.test(await teks(g.page, '#rsKosong')));
    await g.page.click('#rsKad button[aria-label="Bulan berikutnya"]');
    await g.page.waitForFunction(() => RS.data && RS.data.bulan === '2026-11' && !RS.memuat);
    await g.page.click('#btnPdfSaya');
    await g.page.waitForSelector('#modalPdf:not(.tersembunyi) #pautanPdf');
    assert.deepStrictEqual([await teks(g.page, '#pdfTajuk'), await g.page.getAttribute('#pautanPdf', 'download')], ['Punchku AMINAH BINTI ALI 2026-11', 'Punchku AMINAH BINTI ALI 2026-11.pdf']);
    await g.page.evaluate(() => tutupModal('modalPdf'));
  });

  console.log('\n== Laporan (pentadbir) ==');
  const s = await konteks(geo(15, 8));
  await uji('pentadbir melihat tab Laporan (tanpa tab Admin): ringkasan harian guru, belum masuk dengan sebab e-Relief, lewat dan hadir; staf berasingan', async () => {
    await masuk(s, SITI);
    assert.deepStrictEqual([await s.page.locator('#tabBtnLaporan').isVisible(), await s.page.locator('#tabBtnAdmin').isVisible()], [true, false]);
    await tab(s.page, 'Laporan');
    await s.page.waitForSelector('#lpStat');
    assert.deepStrictEqual([(await teks(s.page, '#lpStat')).replace(/\s+/g, ' '), (await teks(s.page, '#lpKump')).replace(/\s+/g, ' '), await s.page.locator('#lpBelum .org').evaluateAll((o) => o.map((x) => x.dataset.status)),
      await s.page.locator('#lpLewat .org').count(), await s.page.locator('#lpHadir .org').count()],
      ['2/4 Sudah masuk 1 Lewat 2 Belum masuk (1 e-Relief)', 'Guru (4) Staf (1)', ['belum', 'relief'], 1, 1]);
    const belum = (await teks(s.page, '#lpBelum')).replace(/\s+/g, ' ');
    assert.ok(/CHE SITI BINTI YUSOF Tiada makluman dalam e-Relief Tiada rekod/.test(belum) && /IBRAHIM BIN KADRI Cuti Rehat Khas e-Relief/.test(belum), belum);
    assert.ok(/BADRUL BIN HASSAN\s*Masuk 110 m dari titik sekolah\s*7:42 pagi\s*lewat 12 min/.test(await teks(s.page, '#lpLewat')), await teks(s.page, '#lpLewat'));
    assert.ok(/AMINAH BINTI ALI\s*Masuk 62 m dari titik sekolah\s*7:18 pagi\s*keluar 2:55 petang/.test(await teks(s.page, '#lpHadir')), await teks(s.page, '#lpHadir'));
    await tiadaLimpahan(s.page, 'laporan harian');
    await tangkap(s.page, 'punchku-09-laporan-harian', true);
    await s.page.click('#lpKump button:has-text("Staf")');
    // staf yang hanya merekod keluar: dikira sudah masuk, tetapi dalam kad Tiada rekod masuk, bukan di bawah Hadir tepat masa
    assert.deepStrictEqual([/1\/1/.test(await teks(s.page, '#lpStat')), (await teks(s.page, '#lpTiadaMasukNota')).trim(), (await teks(s.page, '#lpTiadaMasuk')).replace(/\s+/g, ' '),
      await s.page.locator('#lpHadir .org').count(), /Belum ada rekod/.test(await teks(s.page, '#lpHadir'))],
      [true, '1 daripada yang sudah masuk tiada rekod masuk (rekod keluar sahaja).', 'Tiada rekod masuk 1 orang JAMILAH BINTI KASSIM Rekod keluar sahaja · keluar awal 10 min – keluar 4:50 petang', 0, true]);
    await tangkap(s.page, 'punchku-09b-laporan-tiada-masuk', true);
    await s.page.click('#lpKump button:has-text("Guru")');
    await s.page.click('#btnPdfHarian');
    await s.page.waitForSelector('#modalPdf:not(.tersembunyi) #pautanPdf');
    assert.strictEqual(await teks(s.page, '#pdfTajuk'), 'Punchku Harian Guru ' + HARI);
    await s.page.evaluate(() => tutupModal('modalPdf'));
  });
  await uji('tekan nama dalam laporan: rekod bulanan orang itu dibuka; kembali ke rekod sendiri; laporan bulanan dan PDF', async () => {
    await s.page.click('#lpLewat .nm-btn[data-nama="BADRUL BIN HASSAN"]');
    await s.page.waitForSelector('#rsOrangLain');
    await s.page.waitForFunction(() => RS.data && RS.data.nama === 'BADRUL BIN HASSAN' && !RS.memuat);
    assert.ok(/melihat rekod BADRUL BIN HASSAN/.test(await teks(s.page, '#rsOrangLain')) && /7:42 pagi\s*Lewat 12 min/.test(await teks(s.page, '#rsSenarai .rk[data-hari="' + HARI + '"]')));
    await s.page.click('#rsOrangLain button');
    await s.page.waitForFunction((n) => RS.data && RS.data.nama === n && !RS.memuat, 'CHE SITI BINTI YUSOF');
    assert.strictEqual(await s.page.locator('#rsOrangLain').count(), 0);
    await tab(s.page, 'Laporan');
    await s.page.click('#lpMod button:has-text("Bulanan")');
    await s.page.waitForSelector('#lpJadual');
    assert.deepStrictEqual([/November 2026\s*9 hari bekerja setakat ini/.test(await teks(s.page, '#lpBulanTeks')), await s.page.locator('#lpJadual tbody tr').count(),
      (await teks(s.page, '#lpJadual tbody tr:has-text("AMINAH")')).replace(/\s+/g, ' '), (await teks(s.page, '#lpStat')).replace(/\s+/g, ' ')],
      [true, 4, 'AMINAH BINTI ALI 2/9 1 15 1 6 +1', '9% Purata kehadiran 2 Guru pernah lewat 1 Tiada rekod keluar']);
    await tiadaLimpahan(s.page, 'laporan bulanan');
    await tangkap(s.page, 'punchku-10-laporan-bulanan', true);
    await s.page.click('#btnPdfBulanan');
    await s.page.waitForSelector('#modalPdf:not(.tersembunyi) #pautanPdf');
    assert.strictEqual(await teks(s.page, '#pdfTajuk'), 'Punchku Bulanan Guru 2026-11');
    await s.page.evaluate(() => tutupModal('modalPdf'));
    // bulanan staf: hari yang hanya ada rekod keluar dikira di bawah nama dan dalam ringkasan
    await s.page.click('#lpKump button:has-text("Staf")');
    assert.deepStrictEqual([(await teks(s.page, '#lpTiadaMasukBulan')).trim(), /JAMILAH BINTI KASSIM\s*1 hari tiada rekod masuk/.test(await teks(s.page, '#lpJadual tbody tr:has-text("JAMILAH")'))],
      ['1 kali tiada rekod masuk (rekod keluar sahaja).', true]);
    await tiadaLimpahan(s.page, 'laporan bulanan staf');
    await tangkap(s.page, 'punchku-10b-bulanan-tiada-masuk', true);
    await s.page.click('#lpJadual .nm-btn[data-nama="JAMILAH BINTI KASSIM"]');
    await s.page.waitForFunction(() => RS.data && RS.data.nama === 'JAMILAH BINTI KASSIM' && !RS.memuat);
    assert.ok(/1 hari tiada rekod masuk/.test(await teks(s.page, '#rsTiadaMasuk')), await teks(s.page, '#rsKad'));
    await s.page.click('#rsOrangLain button');
    await s.page.waitForFunction((n) => RS.data && RS.data.nama === n && !RS.memuat, 'CHE SITI BINTI YUSOF');
    await tab(s.page, 'Laporan');
    await s.page.click('#lpKump button:has-text("Guru")');
    // guru biasa: pelayan menolak laporan walaupun dipanggil terus
    const r = await g.page.evaluate(() => run('laporanHarian', D.hariIni).then(() => 'DIBENARKAN', (e) => e.message));
    assert.ok(/hanya untuk pentadbir dan admin/.test(r), r);
  });
  await uji('hari cuti daripada Takwimku: makluman pada tab Rekod guru (bukan staf) dan pada laporan; e-Relief tidak menjawab = makluman, bukan ralat', async () => {
    // Jumaat biasa (13 Nov): waktu balik guru ialah waktu Jumaat yang ditetapkan admin
    p.jam = '2026-11-13 07:10:00';
    await segar(s.page, '2026-11-13');
    await tab(s.page, 'Rekod');
    assert.ok(/Guru · waktu bekerja 7:30 pagi – 12:15 tengah hari \(Jumaat\)/.test(await teks(s.page, '.siapa-p')) && !(await s.page.locator('#bukanHariKerja').count()), await teks(s.page, '.siapa-p'));
    await tangkap(s.page, 'punchku-11b-jumaat');
    p.jam = '2026-11-20 07:10:00';          // Cuti Peristiwa (kalendar Umum Takwimku): cuti bagi guru sahaja
    await segar(s.page, '2026-11-20');
    await tab(s.page, 'Rekod');
    await s.page.waitForSelector('#bukanHariKerja');
    assert.ok(/Cuti Peristiwa\. Hari ini bukan hari bekerja bagi guru/.test(await teks(s.page, '#bukanHariKerja')));
    await tangkap(s.page, 'punchku-11-hari-cuti');
    p.reliefGagal = true; p.cache.clear();
    await tab(s.page, 'Laporan');
    await s.page.click('#lpMod button:has-text("Harian")');
    await s.page.waitForFunction(() => L.data && L.data.tarikh === '2026-11-20' && !L.memuat);
    assert.ok(/Cuti Peristiwa\. Bukan hari bekerja bagi guru/.test(await teks(s.page, '#lpBukanKerja')) && /Makluman e-Relief tidak dapat dibaca/.test(await teks(s.page, '#lpRalatSumber')));
    await s.page.click('#lpKump button:has-text("Staf")');
    assert.strictEqual(await s.page.locator('#lpBukanKerja').count(), 0);
    p.reliefGagal = false; p.cache.clear();
    p.jam = HARI + ' 15:20:00';
    await segar(s.page);
  });

  console.log('\n== Rekod manual, panduan dan paparan ==');
  await uji('admin menambah rekod manual: borang disahkan, rekod ditanda Manual bersama sebab dan muncul dalam laporan', async () => {
    await segar(a.page);
    await tab(a.page, 'Admin');
    await a.page.click('#btnAdManual');
    await a.page.waitForSelector('#modalBorang:not(.tersembunyi) #mnNama');
    await a.page.click('#btnMnSimpan');
    await a.page.waitForSelector('#borangRalat');
    assert.ok(/Pilih nama/.test(await teks(a.page, '#borangRalat')));
    await a.page.selectOption('#mnNama', 'CHE SITI BINTI YUSOF');
    await a.page.fill('#mnMasuk', '07:25');
    await a.page.click('#btnMnSimpan');
    await a.page.waitForFunction(() => /Nyatakan sebab/.test(document.getElementById('borangRalat').textContent));
    await a.page.fill('#mnSebab', "Telefon rosak, disahkan PK (A'isyah)");
    await tiadaLimpahan(a.page, 'borang manual');
    await tangkap(a.page, 'punchku-12-rekod-manual');
    await a.page.click('#btnMnSimpan');
    await mesejAda(a.page, /Rekod manual CHE SITI BINTI YUSOF pada 12 Nov 2026 disimpan/);
    await a.page.waitForSelector('#modalBorang', { state: 'hidden' });
    const b = baris().filter((r) => r[2] === 'CHE SITI BINTI YUSOF' && r[1] === HARI)[0];
    assert.deepStrictEqual([b[5], b[6], /^IBRAHIM BIN KADRI · /.test(b[15]), b[16]], ['07:25:00', '', true, "Telefon rosak, disahkan PK (A'isyah)"]);
    await tab(a.page, 'Laporan');
    await a.page.waitForSelector('#lpHadir .org');
    assert.ok(/CHE SITI BINTI YUSOF\s*Rekod manual: Telefon rosak, disahkan PK \(A'isyah\)\s*7:25 pagi/.test(await teks(a.page, '#lpHadir')), await teks(a.page, '#lpHadir'));
    // pentadbir itu sendiri melihat tanda Manual pada tab Rekod
    await segar(s.page);
    await tab(s.page, 'Rekod');
    assert.ok(/Manual\s*Rekod ini ditambah atau dibetulkan oleh admin: Telefon rosak/.test(await teks(s.page, '#kadHariIni')), await teks(s.page, '#kadHariIni'));
  });
  await uji('amaran admin: had ditetapkan dalam tab Admin; kad amaran pada tab Rekod admin membuka laporan bulanan yang menanda orang itu; rekod manual dan "Tiada amaran" menghilangkannya', async () => {
    // Jamilah (staf) hanya merekod keluar pada 12 Nov; tambah satu lagi hari (11 Nov) supaya menjadi 2 kali
    p.jam = '2026-11-11 16:55:00';
    p.panggil(tokenUji(JAMILAH), 'rekod', Object.assign({ jenis: 'keluar' }, di(30)));
    p.jam = HARI + ' 15:25:00';
    await segar(a.page);
    await tab(a.page, 'Rekod');
    assert.strictEqual(await a.page.locator('#kadAmaran').count(), 0, 'lalai 3 kali: 2 kali belum mencetuskan amaran');
    await tab(a.page, 'Admin');
    await a.page.waitForSelector('#adAmaranTm');
    assert.deepStrictEqual([await a.page.inputValue('#adAmaranTm'), /tiada sesiapa mencapai had 3 kali/.test(await teks(a.page, '#adAmaranKini')),
      await a.page.locator('#adAmaranTm option').allInnerTexts()], ['3', true, ['Tiada amaran', '2 kali atau lebih', '3 kali atau lebih', '4 kali atau lebih', '5 kali atau lebih', '6 kali atau lebih', '8 kali atau lebih', '10 kali atau lebih']]);
    await a.page.selectOption('#adAmaranTm', '2');
    await a.page.click('#btnAdAmaran');
    await mesejAda(a.page, /Had amaran disimpan/);
    assert.ok(/Bulan ini: 1 orang mencapai had 2 kali/.test(await teks(a.page, '#adAmaranKini')), await teks(a.page, '#adAmaranKini'));
    await tab(a.page, 'Rekod');
    const amaran = (await teks(a.page, '#kadAmaran')).replace(/\s+/g, ' ');
    assert.ok(/1 orang tiada rekod masuk 2 kali atau lebih pada November 2026 \(rekod keluar sahaja\): JAMILAH BINTI KASSIM \(2\)/.test(amaran), amaran);
    await a.page.setViewportSize({ width: 360, height: 760 });
    await tiadaLimpahan(a.page, 'kad amaran 360');
    await a.page.locator('#kadAmaran').scrollIntoViewIfNeeded();
    await tangkap(a.page, 'punchku-22-amaran-rekod');
    await a.page.setViewportSize({ width: 390, height: 844 });
    // butang membuka laporan bulanan kumpulan orang itu; baris dan banner bertanda
    await a.page.click('#btnAmaranLaporan');
    await a.page.waitForSelector('#lpJadual');
    assert.deepStrictEqual([await a.page.evaluate(() => [L.mod, L.kump, L.bulan]), /Amaran: 1 orang tiada rekod masuk 2 kali atau lebih\s*JAMILAH BINTI KASSIM \(2\)/.test(await teks(a.page, '#lpAmaran')),
      await a.page.locator('#lpJadual small.tm.amaran').count()], [['bulanan', 'staf', '2026-11'], true, 1]);
    await tiadaLimpahan(a.page, 'laporan bulanan dengan amaran');
    await tangkap(a.page, 'punchku-23-amaran-bulanan', true);
    await a.page.click('#lpKump button:has-text("Guru")');
    assert.strictEqual(await a.page.locator('#lpAmaran').count(), 0, 'tiada guru yang mencapai had');
    await a.page.click('#lpMod button:has-text("Harian")');
    // admin menambah masa masuk bagi 11 Nov: kiraan turun kepada 1 dan amaran hilang tanpa memuat semula
    await tab(a.page, 'Admin');
    await a.page.click('#btnAdManual');
    await a.page.waitForSelector('#modalBorang:not(.tersembunyi) #mnNama');
    await a.page.selectOption('#mnNama', 'JAMILAH BINTI KASSIM');
    await a.page.fill('#mnTarikh', '2026-11-11');
    await a.page.fill('#mnMasuk', '08:05');
    await a.page.fill('#mnSebab', 'Terlupa rekod masuk');
    await a.page.click('#btnMnSimpan');
    await mesejAda(a.page, /Rekod manual JAMILAH BINTI KASSIM/);
    await tab(a.page, 'Rekod');
    assert.deepStrictEqual([await a.page.locator('#kadAmaran').count(), await a.page.evaluate(() => D.admin.amaran.orang.length)], [0, 0]);
    // "Tiada amaran" mematikannya; kemudian kembali kepada lalai
    await tab(a.page, 'Admin');
    await a.page.selectOption('#adAmaranTm', '0');
    await a.page.click('#btnAdAmaran');
    await a.page.waitForFunction(() => /Amaran dimatikan/.test(document.getElementById('adAmaranKini').textContent));
    await a.page.selectOption('#adAmaranTm', '3');
    await a.page.click('#btnAdAmaran');
    await a.page.waitForFunction(() => D.admin.tetapan.amaranTiadaMasuk === 3);
    // guru biasa tidak melihat kad amaran
    assert.deepStrictEqual([await g.page.locator('#kadAmaran').count(), JSON.parse(p.props.get('PK_TETAPAN')).amaranTiadaMasuk], [0, 3]);
    p.jam = HARI + ' 15:20:00';
  });
  await uji('panduan: guru tidak ditawarkan bahagian pentadbir atau admin; admin melihat kedua-duanya; tiada limpahan dengan semua bahagian dibuka pada 360 px', async () => {
    await tab(g.page, 'Panduan');
    const pg = await g.page.locator('#pIsi').evaluate((x) => x.textContent);
    assert.ok(await g.page.locator('#pIsi details').count() >= 7 && !/Untuk pentadbir|Untuk admin|Tab Admin/.test(pg), 'panduan guru');
    for (const perlu of ['Apa itu Punchku', 'Cara merekod masuk dan keluar', 'Bagaimana lokasi disemak', 'Lokasi tidak dapat dibaca', 'Rekod saya', 'Hari bekerja dan hari cuti', 'Soalan lazim', 'dalam 200 m dari titik sekolah', 'pada hari Jumaat hingga 12:15 tengah hari']) assert.ok(pg.indexOf(perlu) >= 0, 'panduan tiada: ' + perlu);
    await g.page.setViewportSize({ width: 360, height: 760 });
    await g.page.evaluate(() => document.querySelectorAll('#pIsi details').forEach((d) => { d.open = true; }));
    await tiadaLimpahan(g.page, 'panduan 360');
    assert.ok(!/undefined|NaN|\$\{/.test(await g.page.locator('#pIsi').innerText()), 'teks panduan rosak');
    await tangkap(g.page, 'punchku-13-panduan', true);
    await tab(s.page, 'Panduan');
    const ps = await s.page.locator('#pIsi').evaluate((x) => x.textContent);
    assert.ok(/Untuk pentadbir/.test(ps) && /Tab Laporan/.test(ps) && !/Untuk admin/.test(ps), 'panduan pentadbir');
    await tab(a.page, 'Panduan');
    const pa = await a.page.locator('#pIsi').evaluate((x) => x.textContent);
    assert.ok(/Untuk pentadbir/.test(pa) && /Untuk admin/.test(pa) && /Rekod manual dan Google Sheet/.test(pa), 'panduan admin');
  });
  await uji('telefon sempit (360 px): tiada limpahan pada Rekod, Rekod Saya, Laporan dan Admin; sasaran sentuh cukup besar', async () => {
    await tab(g.page, 'Rekod');
    await tiadaLimpahan(g.page, 'rekod 360');
    await tangkap(g.page, 'punchku-14-rekod-360');
    await tab(g.page, 'Saya');
    await g.page.waitForSelector('#rsSenarai .rk');
    await tiadaLimpahan(g.page, 'rekod saya 360');
    await g.page.setViewportSize({ width: 390, height: 844 });
    await a.page.setViewportSize({ width: 360, height: 760 });
    for (const t of ['Laporan', 'Admin']) {
      await tab(a.page, t);
      await a.page.waitForSelector(t === 'Laporan' ? '#lpStat' : '#adOrangSenarai .ad-org');
      await tiadaLimpahan(a.page, t + ' 360');
    }
    const sasaran = await a.page.evaluate(() => [...document.querySelectorAll('#adOrangSenarai .dua-pilih button, #adOrangSenarai .tanda-p, #adHari button')].map((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
    assert.ok(sasaran.length > 10 && sasaran.every((x) => x >= 38), 'sasaran sentuh: ' + JSON.stringify(sasaran.slice(0, 12)));
    await tangkap(a.page, 'punchku-15-admin-360', true);
    await a.page.setViewportSize({ width: 390, height: 844 });
  });
  console.log('\n== Time slip (keluar sebentar) ==');
  await uji('time slip: keluar sebentar dengan sebab, masuk semula, tempoh dipaparkan; pentadbir melihat siapa yang sedang di luar; terlupa masuk semula masih boleh rekod keluar', async () => {
    const SLIP = '2026-11-17';          // Selasa, hari bekerja biasa
    p.cache.clear(); p.jam = SLIP + ' 07:20:00';
    const t = await konteks(geo(20, 8));
    await masuk(t, BADRUL);
    await lok(t.page, 'dalam');
    assert.strictEqual(await t.page.locator('#btnSlipKeluar').count(), 0, 'time slip hanya selepas rekod masuk');
    await t.page.click('#btnPunchMasuk');
    await mesejAda(t.page, /Masuk direkod pada 7:20 pagi/);
    await t.page.waitForSelector('#btnSlipKeluar');
    // keluar sebentar: sebab wajib; cadangan mengisi medan
    p.jam = SLIP + ' 10:30:00';
    await t.page.click('#btnSlipKeluar');
    await t.page.waitForSelector('#modalBorang:not(.tersembunyi) #slSebab');
    await t.page.click('#btnSlSimpan');
    assert.ok(/Nyatakan sebab/.test(await teks(t.page, '#borangRalat')));
    await t.page.click('#slPilih button:has-text("Mengiringi murid")');
    assert.deepStrictEqual([await t.page.inputValue('#slSebab'), await t.page.locator('#borangRalat').count()], ['Mengiringi murid', 0]);
    await t.page.fill('#slSebab', "Mesyuarat di PPD (A'isyah)");
    await tiadaLimpahan(t.page, 'borang time slip');
    await tangkap(t.page, 'punchku-18-slip-borang');
    await t.page.click('#btnSlSimpan');
    await mesejAda(t.page, /Keluar sebentar direkod pada 10:30 pagi/);
    await t.page.waitForSelector('#btnSlipMasuk');
    assert.ok(/sedang keluar sebentar sejak 10:30 pagi: Mesyuarat di PPD \(A'isyah\)/.test((await teks(t.page, '#slipBuka')).replace(/\s+/g, ' ')), await teks(t.page, '#slipBuka'));
    assert.deepStrictEqual([await t.page.locator('#btnSlipKeluar').count(), /Terlupa rekod masuk semula/.test(await teks(t.page, '#btnPunchKeluar')), /10:30 pagi – belum masuk semula/.test(await teks(t.page, '#slipHariIni')),
      await t.page.locator('#modalBorang:not(.tersembunyi)').count()], [0, true, true, 0]);
    await t.page.setViewportSize({ width: 360, height: 760 });
    await tiadaLimpahan(t.page, 'rekod dengan time slip terbuka 360');
    await tangkap(t.page, 'punchku-19-slip-terbuka', true);
    await t.page.setViewportSize({ width: 390, height: 844 });
    assert.deepStrictEqual(JSON.parse(buku().sheets['Rekod 2026-11'].d.filter((b) => b[1] === SLIP)[0][18]).map((x) => [x.k, x.m, x.s]), [['10:30:00', '', "Mesyuarat di PPD (A'isyah)"]]);
    // pentadbir: laporan harian menunjukkan siapa yang sedang keluar sebentar
    await segar(s.page, SLIP);
    await tab(s.page, 'Laporan');
    await s.page.click('#lpMod button:has-text("Harian")');
    await s.page.waitForSelector('#lpKump');
    await s.page.click('#lpKump button:has-text("Guru")');
    await s.page.waitForSelector('#lpSlip').catch(async () => {
      throw new Error('tiada #lpSlip: ' + await s.page.evaluate(() => JSON.stringify({ mod: L.mod, kump: L.kump, tarikh: L.tarikh, hari: D.hariIni, ralat: L.ralat, slip: L.data && L.data.orang.filter((o) => o.slip.length).map((o) => o.nama) })));
    });
    assert.deepStrictEqual([(await teks(s.page, '#lpLuar')).trim(), await s.page.locator('#lpSlip .org[data-slip="buka"]').count(), /Time slip\s*1 kali/.test(await teks(s.page, '#lpSlip h2')),
      /BADRUL BIN HASSAN\s*Mesyuarat di PPD \(A'isyah\)\s*10:30 pagi\s*belum masuk semula/.test(await teks(s.page, '#lpSlip')), /BADRUL BIN HASSAN\s*Keluar sebentar/.test(await teks(s.page, '#lpHadir'))],
      ['1 orang sedang keluar sebentar (time slip).', 1, true, true, true]);
    await tiadaLimpahan(s.page, 'laporan dengan time slip');
    await tangkap(s.page, 'punchku-20-slip-laporan', true);
    // masuk semula: tempoh dikira dan butang kembali kepada Rekod KELUAR + Keluar sebentar
    p.jam = SLIP + ' 11:45:00';
    await t.page.click('#btnSlipMasuk');
    await mesejAda(t.page, /Masuk semula direkod pada 11:45 pagi\. Anda di luar selama 75 minit/);
    await t.page.waitForSelector('#btnSlipKeluar');
    assert.deepStrictEqual([await t.page.locator('#slipBuka').count(), /10:30 pagi – 11:45 pagi \(75 min\)\s*Mesyuarat di PPD/.test(await teks(t.page, '#slipHariIni')), /Rekod KELUAR/.test(await teks(t.page, '#btnPunchKeluar'))], [0, true, true]);
    await tab(t.page, 'Saya');
    await t.page.waitForSelector('#rsSlip');
    assert.ok(/1 time slip · 75 min di luar/.test(await teks(t.page, '#rsSlip')) && /Time slip\s*10:30 pagi – 11:45 pagi \(75 min\) · Mesyuarat di PPD/.test(await teks(t.page, '#rsSenarai .rk[data-hari="' + SLIP + '"] .slip-n')),
      await teks(t.page, '#rsSenarai .rk[data-hari="' + SLIP + '"]'));
    await tiadaLimpahan(t.page, 'rekod saya dengan time slip');
    await tangkap(t.page, 'punchku-21-slip-rekod-saya');
    // time slip kedua tidak ditutup; rekod keluar (balik) meminta pengesahan dan time slip kekal tanpa masa masuk semula
    await tab(t.page, 'Rekod');
    p.jam = SLIP + ' 13:00:00';
    await t.page.click('#btnSlipKeluar');
    await t.page.fill('#slSebab', 'Urusan bank');
    await t.page.click('#btnSlSimpan');
    await t.page.waitForSelector('#btnSlipMasuk');
    p.jam = SLIP + ' 14:40:00';
    await segar(t.page, SLIP);          // jam pada skrin mengikut jawapan pelayan yang terakhir
    await t.page.waitForSelector('#btnSlipMasuk');
    await lok(t.page, 'dalam');
    await t.page.click('#btnPunchKeluar');
    await t.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/Time slip 1:00 petang belum ada rekod masuk semula/.test((await teks(t.page, '#modalSah')).replace(/\s+/g, ' ')) && !/keluar awal/.test(await teks(t.page, '#modalSah')), await teks(t.page, '#modalSah'));
    await t.page.click('#sahOk');
    await mesejAda(t.page, /Keluar direkod pada 2:40 petang/);
    await t.page.waitForSelector('#rekodLengkap');
    assert.deepStrictEqual([/1:00 petang – tiada rekod masuk semula\s*Urusan bank/.test(await teks(t.page, '#slipHariIni')), await t.page.locator('#btnSlipKeluar').count(), await t.page.locator('#btnSlipMasuk').count()], [true, 0, 0]);
    // laporan bulanan: bilangan time slip dan minit di luar di bawah nama; panduan menerangkan time slip
    await segar(s.page, SLIP);
    await tab(s.page, 'Laporan');
    await s.page.click('#lpMod button:has-text("Harian")');
    await s.page.waitForSelector('#lpKump');
    await s.page.click('#lpKump button:has-text("Guru")');
    await s.page.waitForSelector('#lpSlip').catch(async () => {
      throw new Error('tiada #lpSlip: ' + await s.page.evaluate(() => JSON.stringify({ mod: L.mod, kump: L.kump, tarikh: L.tarikh, hari: D.hariIni, ralat: L.ralat, slip: L.data && L.data.orang.filter((o) => o.slip.length).map((o) => o.nama) })));
    });
    assert.deepStrictEqual([await s.page.locator('#lpLuar').count(), await s.page.locator('#lpSlip .org').count(), /tiada rekod masuk semula/.test(await teks(s.page, '#lpSlip'))], [0, 2, true]);
    await s.page.click('#lpMod button:has-text("Bulanan")');
    await s.page.waitForSelector('#lpJadual');
    assert.ok(/BADRUL BIN HASSAN\s*2 time slip · 75 min/.test(await teks(s.page, '#lpJadual tbody tr:has-text("BADRUL")')), await teks(s.page, '#lpJadual tbody tr:has-text("BADRUL")'));
    await tiadaLimpahan(s.page, 'laporan bulanan dengan time slip');
    await s.page.click('#lpMod button:has-text("Harian")');
    await tab(t.page, 'Panduan');
    assert.ok(/Keluar sebentar \(time slip\)/.test(await teks(t.page, '#pIsi')) && /Rekod MASUK SEMULA/.test(await t.page.locator('#pIsi').evaluate((x) => x.textContent)));
    assert.deepStrictEqual(t.ralat, []);
    await t.ctx.close();
    p.cache.clear(); p.jam = HARI + ' 15:20:00';
  });
  await uji('laju: Rekod saya dan laporan dimuat di latar belakang semasa app dibuka, jadi tabnya terbuka tanpa menunggu; data lama dikemas kini tanpa mengosongkan paparan', async () => {
    const c = await konteks(geo(15, 8));
    const panggilan = [];
    c.page.on('request', (r) => { if (/\/__api$/.test(r.url()) && r.method() === 'POST') panggilan.push(JSON.parse(r.postData()).fn); });
    await masuk(c, SITI);
    // tiada tab ditekan: laporan harian dahulu (pentadbir), kemudian rekod saya, berturutan
    await c.page.waitForFunction(() => !!L.data && !!RS.data && !L.memuat && !RS.memuat);
    assert.deepStrictEqual(panggilan, ['muatAwal', 'laporanHarian', 'rekodSaya']);
    await tab(c.page, 'Laporan');
    assert.deepStrictEqual([await c.page.locator('#lpStat').count(), await c.page.locator('#lpMuat').count(), await c.page.locator('#lpKemas').count()], [1, 0, 0]);
    await tab(c.page, 'Saya');
    assert.deepStrictEqual([await c.page.locator('#rsStat').count(), await c.page.locator('#rsMuat').count(), await c.page.locator('#rsKemas').count()], [1, 0, 0]);
    await tab(c.page, 'Laporan');
    assert.strictEqual(panggilan.length, 3, 'membuka tab tidak memanggil pelayan lagi: ' + panggilan.join(', '));
    // data yang sudah lama (lebih 2 minit): dipaparkan terus, dan dikemas kini di latar belakang dengan penunjuk kecil
    await c.ctx.route('**/__api', async (r) => { await new Promise((ok) => setTimeout(ok, 700)); return r.continue(); });
    await tab(c.page, 'Rekod');
    await c.page.evaluate(() => { L.masa = 0; RS.masa = 0; });
    await tab(c.page, 'Laporan');
    assert.deepStrictEqual([await c.page.locator('#lpStat').count(), await c.page.locator('#lpMuat').count(), await c.page.locator('#lpKemas').count()], [1, 0, 1]);
    await c.page.waitForFunction(() => !L.memuat && !document.getElementById('lpKemas') && !!document.getElementById('lpStat') && L.masa > 0);
    await tab(c.page, 'Saya');
    assert.deepStrictEqual([await c.page.locator('#rsStat').count(), await c.page.locator('#rsMuat').count(), await c.page.locator('#rsKemas').count()], [1, 0, 1]);
    await tiadaLimpahan(c.page, 'rekod saya sedang dikemas kini');
    await tangkap(c.page, 'punchku-15b-kemas-latar');
    await c.page.waitForFunction(() => !RS.memuat && !document.getElementById('rsKemas') && !!document.getElementById('rsStat'));
    assert.deepStrictEqual(panggilan.slice(3), ['laporanHarian', 'rekodSaya']);
    // guru biasa: hanya rekod saya dimuat di latar belakang (tiada panggilan laporan)
    const e = await konteks(geo(15, 8));
    const panggilanGuru = [];
    e.page.on('request', (r) => { if (/\/__api$/.test(r.url()) && r.method() === 'POST') panggilanGuru.push(JSON.parse(r.postData()).fn); });
    await masuk(e, BADRUL);
    await e.page.waitForFunction(() => !!RS.data && !RS.memuat);
    assert.deepStrictEqual([panggilanGuru, await e.page.evaluate(() => L.data), c.ralat, e.ralat], [['muatAwal', 'rekodSaya'], null, [], []]);
    await c.ctx.close(); await e.ctx.close();
  });
  await uji('log keluar mengosongkan skrin; paparan desktop; tiada ralat JavaScript', async () => {
    await g.page.click('#btnKeluar');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.strictEqual(await g.page.evaluate(() => ['tabRekod', 'tabSaya', 'tabLaporan', 'tabAdmin'].map((id) => document.getElementById(id).innerHTML).join('')), '');
    const d = await konteks(geo(25, 6), { viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
    await d.ctx.route('**/punchku/vendor/leaflet/leaflet.js', (r) => r.abort());          // pustaka peta gagal dimuat: borang kawasan tetap boleh digunakan
    await masuk(d, ADMIN);
    await tab(d.page, 'Admin');
    await d.page.waitForSelector('#adPetaGagal');
    assert.ok(/Peta tidak dapat dimuatkan/.test(await teks(d.page, '#adPetaGagal')) && await d.page.inputValue('#adLat') === String(SEKOLAH.lat) && !(await d.page.isDisabled('#btnAdKawasan')));
    await tab(d.page, 'Rekod');
    await lok(d.page, 'dalam');
    await tiadaLimpahan(d.page, 'desktop');
    await tangkap(d.page, 'punchku-16-desktop');
    await tab(d.page, 'Laporan');
    await d.page.waitForSelector('#lpStat');
    await tangkap(d.page, 'punchku-17-desktop-laporan', true);
    assert.deepStrictEqual([g.ralat, a.ralat, s.ralat, d.ralat], [[], [], [], []]);
    await d.ctx.close();
  });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
