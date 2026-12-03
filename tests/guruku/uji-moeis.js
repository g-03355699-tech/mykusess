/* Ujian pelayar tab Hantar MOEIS Guruku (Firebase tiruan; Apps Script penerima PDF dipintas).
 * Disemak: butang ‹ › bulan, popup hantar apabila kotak kelas yang belum dihantar ditekan, kotak hijau tidak boleh ditekan.
 *   node tests/guruku/uji-moeis.js                      → public/guruku/
 *   node tests/guruku/uji-moeis.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { pasang } = require('./firebase-tiruan');

const AKAR = path.resolve(path.join(__dirname, '..', '..'), process.argv[2] || path.join('public', 'guruku'));
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.ttf': 'font/ttf' };

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
}

/* ---- data: 6 kelas (dua tingkatan); 3 BERLIAN sudah menghantar laporan September 2026 ---- */
const GURU = { uid: 'u-guru', email: 'cikgu.aminah@kusess.edu.my', displayName: 'AMINAH BINTI ALI' };
const WEB_APP = 'https://script.google.com/macros/s/UJI-MOEIS/exec';
const KELAS = { c1: 'T1 BERLIAN', c2: 'T1 DELIMA', c3: 'T1 INTAN', c4: 'T3 BERLIAN', c5: 'T3 DELIMA', c6: 'T3 INTAN' };
function data() {
  const d = { ['users/' + GURU.uid]: { name: GURU.displayName, email: GURU.email, role: 'guru' }, 'meta/dataVersion': {}, 'weeks/w44': { week: 44, mondayDate: '2026-11-30' }, 'reasons/r1': { text: 'Sakit', order: 1 },
    'meta/moeisSumber': { folderUrl: 'https://drive.google.com/drive/folders/UJI', folderId: 'UJI', webAppUrl: WEB_APP },
    'moeis/2026_09_c4': { tahun: 2026, bulan: 9, classId: 'c4', kelas: 'T3 BERLIAN', fileName: 'T3 BERLIAN - SEPTEMBER 2026.pdf', laluan: 'TINGKATAN 3 / 3BERLIAN / T3 BERLIAN - SEPTEMBER 2026.pdf', url: 'https://drive.google.com/file/d/LAMA/view',
      olehNama: 'IBRAHIM BIN KADRI', olehUid: 'u-lain', at: { __ts: Date.parse('2026-11-30T02:00:00Z') }, bil: 1 } };
  Object.keys(KELAS).forEach((id) => { d['classes/' + id] = { name: KELAS[id], studentCount: 30 }; });
  return d;
}
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

(async () => {
  const pelayan = http.createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (laluan === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<title>kosong</title>'); }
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

  const ctx = await browser.newContext({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', viewport: { width: 390, height: 780 } });
  await pasang(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  const ralat = [], hantar = [];
  page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e).slice(0, 300)); });
  page.on('dialog', (d) => { ralat.push('dialog: ' + d.message()); d.accept(); });
  /** Apps Script tiruan: rekod permintaan, tulis moeis/{tahun}_{bulan}_{classId} seperti skrip sebenar, jawab {ok, url, laluan}. gagal = mesej ralat. */
  const pelayanMoeis = { gagal: '', lengah: 0 };
  await ctx.route(WEB_APP, async (r) => {
    const b = JSON.parse(r.request().postData());
    hantar.push({ token: b.idToken, tingkatan: b.tingkatan, kelas: b.kelas, classId: b.classId, tahun: b.tahun, bulan: b.bulan, bait: Buffer.from(b.data, 'base64').length, jenis: r.request().headers()['content-type'] || '' });
    if (pelayanMoeis.lengah) await new Promise((ok) => setTimeout(ok, pelayanMoeis.lengah));
    const jawab = (o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(o) });
    if (pelayanMoeis.gagal) return jawab({ ok: false, error: pelayanMoeis.gagal });
    const nama = 'T' + b.tingkatan.replace(/\D/g, '') + ' ' + b.kelas.toUpperCase() + ' - UJI.pdf';
    await page.evaluate(([k, d]) => { const s = JSON.parse(localStorage.getItem('uji_gfs')); s[k] = d; localStorage.setItem('uji_gfs', JSON.stringify(s)); },
      ['moeis/' + b.tahun + '_' + String(b.bulan).padStart(2, '0') + '_' + b.classId, { tahun: b.tahun, bulan: b.bulan, classId: b.classId, olehNama: 'AMINAH BINTI ALI', at: { __ts: Date.parse('2026-12-03T02:00:00Z') }, bil: 1 }]);
    return jawab({ ok: true, url: 'https://drive.google.com/file/d/BAHARU/view', laluan: 'TINGKATAN ' + b.tingkatan.replace(/\D/g, '') + ' / ' + nama, fileName: nama });
  });
  const tangkap = (nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const kotak = () => page.$$eval('#moeis-status .moeis-st', (x) => x.map((k) => [k.tagName, k.classList.contains('ok') ? 'hijau' : 'merah', k.textContent.replace(/\s+/g, ' ').trim()]));
  const bulan = () => page.$eval('#moeis-bulan', (s) => s.options[s.selectedIndex].textContent);
  const nav = () => page.evaluate(() => [document.getElementById('moeis-bulan-prev').disabled, document.getElementById('moeis-bulan-next').disabled]);
  const tungguStatus = (teks) => page.waitForFunction((t) => document.getElementById('moeis-status-tajuk').textContent === t && document.querySelectorAll('#moeis-status .moeis-st').length === 6, teks);
  const popup = () => page.evaluate(() => (document.getElementById('mo-pop').hidden ? null : { tajuk: document.getElementById('mo-tajuk').textContent, bulan: document.getElementById('mo-bulan').textContent,
    dest: document.getElementById('mo-dest').textContent.replace(/\s+/g, ' ').trim(), fail: document.getElementById('mo-fail-info').hidden ? null : document.getElementById('mo-fail-nama').textContent,
    hantar: !document.getElementById('btn-mo-hantar').disabled, label: document.getElementById('btn-mo-label').textContent, msg: document.getElementById('mo-msg').textContent }));

  console.log('\n== Hantar MOEIS: ' + path.relative(path.join(__dirname, '..', '..'), AKAR) + ' ==');
  await uji('tab Hantar MOEIS: bulan lalai (awal bulan → bulan lepas) dengan butang ‹ dan › di sisinya', async () => {
    await page.clock.setFixedTime(new Date('2026-12-03T10:00:00+08:00'));
    await page.goto(asas + '/__kosong');
    await page.evaluate(([d, u]) => { localStorage.clear(); localStorage.setItem('uji_gfs', JSON.stringify(d)); localStorage.setItem('uji_guser', JSON.stringify(u)); }, [data(), GURU]);
    await page.goto(asas + '/guru.html?tab=moeis');
    await tungguStatus('November 2026');
    assert.deepStrictEqual([await bulan(), await nav()], ['November 2026', [false, false]]);
    const susun = await page.$$eval('.moeis-bulan-nav > *', (x) => x.map((e) => e.id + ':' + e.textContent.trim().slice(0, 1)));
    assert.deepStrictEqual(susun, ['moeis-bulan-prev:‹', 'moeis-bulan:D', 'moeis-bulan-next:›']);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.moeis-bulan-nav button')].every((b) => b.offsetWidth >= 44 && b.offsetHeight >= 40) && document.documentElement.scrollWidth <= innerWidth + 1));
  });
  await uji('‹ ke bulan sebelum, › ke bulan selepas; status dimuat semula; butang dimatikan di hujung senarai (12 bulan)', async () => {
    await page.click('#moeis-bulan-prev'); await tungguStatus('Oktober 2026');
    await page.click('#moeis-bulan-prev'); await tungguStatus('September 2026');
    assert.deepStrictEqual([await bulan(), await page.inputValue('#moeis-bulan')], ['September 2026', '2026-9']);
    await page.click('#moeis-bulan-next'); await tungguStatus('Oktober 2026');
    await page.click('#moeis-bulan-next'); await page.click('#moeis-bulan-next'); await tungguStatus('Disember 2026');
    assert.deepStrictEqual(await nav(), [false, true]);                               // bulan terkini: › dimatikan
    for (let i = 0; i < 11; i++) await page.click('#moeis-bulan-prev');
    await tungguStatus('Januari 2026');
    assert.deepStrictEqual(await nav(), [true, false]);                               // bulan terawal dalam senarai: ‹ dimatikan
    await page.selectOption('#moeis-bulan', '2026-9'); await tungguStatus('September 2026');   // pilihan terus masih berfungsi
    assert.deepStrictEqual(await nav(), [false, false]);
  });
  await uji('status September: kelas yang sudah dihantar hijau dan bukan butang; yang belum ialah butang', async () => {
    assert.deepStrictEqual(await kotak(), [['BUTTON', 'merah', '1 BERLIANBelum · tekan'], ['BUTTON', 'merah', '1 DELIMABelum · tekan'], ['BUTTON', 'merah', '1 INTANBelum · tekan'],
      ['DIV', 'hijau', '3 BERLIAN✓ 30-11 · IBRAHIM'], ['BUTTON', 'merah', '3 DELIMABelum · tekan'], ['BUTTON', 'merah', '3 INTANBelum · tekan']]);
    assert.strictEqual((await page.textContent('#moeis-sum')).trim(), '1 / 6 kelas');
    await tangkap('guruku-moeis-01-status', true);
  });
  await uji('kotak hijau tidak boleh ditekan: tiada popup', async () => {
    await page.click('#moeis-status .moeis-st.ok');
    await page.waitForTimeout(200);
    assert.strictEqual(await popup(), null);
  });
  await uji('tekan kotak kelas yang belum dihantar: popup dengan nama kelas, bulan dan destinasi; Hantar dimatikan sehingga PDF dipilih', async () => {
    await page.click('#moeis-status button.moeis-st[data-kelas="c5"]');
    const p = await popup();
    assert.deepStrictEqual([p.tajuk, p.bulan, p.fail, p.hantar, p.label, p.msg], ['Hantar Laporan · 3 DELIMA', 'September 2026', null, false, 'Hantar ke Google Drive', '']);
    assert.ok(/Drive › TINGKATAN 3 › folder 3DELIMA › T3 DELIMA - SEPTEMBER 2026\.pdf/.test(p.dest), p.dest);
    assert.ok(await page.evaluate(() => { const k = document.querySelector('.mo-kad').getBoundingClientRect(); return k.top >= 0 && k.bottom <= innerHeight && k.left >= 0 && k.right <= innerWidth; }));
    await tangkap('guruku-moeis-02-popup');
  });
  await uji('fail bukan PDF ditolak dalam popup; Batal, × dan Esc menutup popup tanpa menghantar', async () => {
    await page.setInputFiles('#mo-fail', { name: 'gambar.png', mimeType: 'image/png', buffer: Buffer.from('x') });
    let p = await popup();
    assert.deepStrictEqual([p.msg, p.fail, p.hantar], ['Sila pilih fail PDF.', null, false]);
    await page.click('#btn-mo-batal'); assert.strictEqual(await popup(), null);
    await page.click('#moeis-status button.moeis-st[data-kelas="c5"]'); await page.click('#mo-x'); assert.strictEqual(await popup(), null);
    await page.click('#moeis-status button.moeis-st[data-kelas="c5"]'); await page.keyboard.press('Escape'); assert.strictEqual(await popup(), null);
    assert.deepStrictEqual(hantar, []);
  });
  await uji('pilih PDF dan Hantar: fail dihantar bagi kelas dan bulan itu; popup ditutup, kotak bertukar hijau dan tidak lagi boleh ditekan', async () => {
    await page.click('#moeis-status button.moeis-st[data-kelas="c5"]');
    await page.setInputFiles('#mo-fail', { name: 'Laporan Kehadiran Sept.pdf', mimeType: 'application/pdf', buffer: PDF });
    let p = await popup();
    assert.deepStrictEqual([p.fail, p.hantar, p.msg], ['Laporan Kehadiran Sept.pdf', true, '']);
    await tangkap('guruku-moeis-03-popup-fail');
    pelayanMoeis.lengah = 600;
    await page.click('#btn-mo-hantar');
    await page.waitForFunction(() => document.getElementById('btn-mo-label').textContent === 'Menghantar...');
    await page.keyboard.press('Escape');                                              // semasa menghantar: popup tidak boleh ditutup
    assert.ok((await popup()) && await page.isDisabled('#btn-mo-batal') && await page.isDisabled('#btn-mo-hantar'));
    await page.waitForFunction(() => document.getElementById('mo-pop').hidden);
    pelayanMoeis.lengah = 0;
    assert.deepStrictEqual(hantar, [{ token: 'token-uji-u-guru', tingkatan: 'T3', kelas: 'DELIMA', classId: 'c5', tahun: 2026, bulan: 9, bait: PDF.length, jenis: hantar[0].jenis }]);
    assert.ok(!/application\/json/.test(hantar[0].jenis), 'permintaan mesti "mudah" (tanpa preflight CORS): ' + hantar[0].jenis);
    await page.waitForFunction(() => document.querySelectorAll('#moeis-status .moeis-st.ok').length === 2);
    const k = await kotak();
    assert.deepStrictEqual([k[4], (await page.textContent('#moeis-sum')).trim()], [['DIV', 'hijau', '3 DELIMA✓ 3-12 · AMINAH'], '2 / 6 kelas']);
    assert.ok(/Berjaya dihantar: TINGKATAN 3 \/ T3 DELIMA - UJI\.pdf/.test(await page.textContent('#moeis-status-msg')));
    assert.strictEqual(await page.getAttribute('#moeis-status-msg a', 'href'), 'https://drive.google.com/file/d/BAHARU/view');
    await page.click('#moeis-status .moeis-st.ok >> nth=1'); await page.waitForTimeout(200);
    assert.strictEqual(await popup(), null);
    await tangkap('guruku-moeis-04-selepas-hantar', true);
  });
  await uji('pelayan menolak (cth fail rosak): mesej ralat dalam popup, popup kekal terbuka untuk cuba lagi, kotak kekal merah', async () => {
    pelayanMoeis.gagal = 'Fail bukan PDF yang sah.';
    await page.click('#moeis-status button.moeis-st[data-kelas="c1"]');
    await page.setInputFiles('#mo-fail', { name: 'a.pdf', mimeType: 'application/pdf', buffer: PDF });
    await page.click('#btn-mo-hantar');
    await page.waitForFunction(() => /Gagal/.test(document.getElementById('mo-msg').textContent));
    const p = await popup();
    assert.deepStrictEqual([p.msg, p.hantar, p.fail, p.label], ['Gagal: Fail bukan PDF yang sah.', true, 'a.pdf', 'Hantar ke Google Drive']);
    pelayanMoeis.gagal = '';
    await page.click('#btn-mo-hantar');                                               // cuba lagi berjaya
    await page.waitForFunction(() => document.getElementById('mo-pop').hidden && document.querySelectorAll('#moeis-status .moeis-st.ok').length === 3);
    assert.deepStrictEqual(hantar.map((h) => h.classId), ['c5', 'c1', 'c1']);
    assert.deepStrictEqual(ralat, []);
  });
  await uji('bulan lain: status bulan itu sendiri, mesej berjaya dikosongkan', async () => {
    await page.click('#moeis-bulan-next'); await tungguStatus('Oktober 2026');
    assert.deepStrictEqual([(await kotak()).filter((k) => k[1] === 'hijau').length, await page.textContent('#moeis-status-msg')], [0, '']);
  });
  await uji('borang lama dibuang: tiada pilihan Tingkatan / Kelas / fail di bahagian atas; Buka Folder Drive berada di bawah senarai status', async () => {
    assert.deepStrictEqual(await page.evaluate(() => ['moeis-ting', 'moeis-kelas', 'moeis-fail', 'btn-moeis-hantar', 'moeis-dest', 'moeis-msg'].filter((id) => document.getElementById(id))), []);
    assert.deepStrictEqual(await page.$$eval('#tab-moeis .card', (x) => x.map((k) => [...k.children].map((e) => e.id || e.className || e.tagName).join(' | '))),
      ['H3 | muted moeis-intro | field', 'H3 | moeis-sum | muted moeis-petunjuk | moeis-status-msg | moeis-status | moeis-folder']);
    const f = await page.evaluate(() => { const a = document.getElementById('moeis-folder'), s = document.getElementById('moeis-status');
      return { href: a.href, teks: a.textContent.trim(), tersorok: a.hidden, bawahSenarai: a.getBoundingClientRect().top >= s.getBoundingClientRect().bottom, sasaran: a.target }; });
    assert.deepStrictEqual(f, { href: 'https://drive.google.com/drive/folders/UJI', teks: 'Buka Folder Drive', tersorok: false, bawahSenarai: true, sasaran: '_blank' });
    await tangkap('guruku-moeis-05-tanpa-borang', true);
    assert.deepStrictEqual(ralat, []);
  });
  await uji('Admin belum menyediakan penghantaran: makluman dalam kad status dan dalam popup; Hantar dimatikan; butang folder tersorok', async () => {
    const d = data(); d['meta/moeisSumber'] = {};
    await page.goto(asas + '/__kosong');
    await page.evaluate(([dd, u]) => { localStorage.clear(); localStorage.setItem('uji_gfs', JSON.stringify(dd)); localStorage.setItem('uji_guser', JSON.stringify(u)); }, [d, GURU]);
    await page.goto(asas + '/guru.html?tab=moeis');
    await tungguStatus('November 2026');
    await page.waitForFunction(() => /belum disediakan oleh Admin/.test(document.getElementById('moeis-status-msg').textContent));
    assert.strictEqual(await page.$eval('#moeis-folder', (a) => a.hidden), true);
    await page.click('#moeis-status button.moeis-st[data-kelas="c1"]');
    await page.setInputFiles('#mo-fail', { name: 'a.pdf', mimeType: 'application/pdf', buffer: PDF });
    const p = await popup();
    assert.ok(/belum disediakan oleh Admin/.test(p.msg) && p.fail === 'a.pdf' && p.hantar === false, JSON.stringify(p));   // sebab butang Hantar mati kekal dipaparkan
    await page.click('#btn-mo-batal');
    assert.deepStrictEqual(ralat, []);
  });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/guruku-moeis-*');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
