/* Ujian hujung-ke-hujung Takwimku: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/takwimku/index.html)
 * + API sebenar (Takwimku.gs) di atas Google Sheet, kalendar cuti (ICS) & Firebase Auth tiruan.
 * Guna: cd tests && npm install && node takwimku/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, tokenUji } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const ADMIN = 'ibrahim.kadri@kusess.edu.my', PK = 'pk.hem@kusess.edu.my', GURU = 'g-10000001@moe-dl.edu.my';

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 6).join('\n      ')); }
}

(async () => {
  /* ---- data: jam pelayan Ahad 29 Nov 2026; cuti sudah disegerakkan; empat aktiviti sekolah ---- */
  const p = muatPelayan();
  p.jam = '2026-11-29 10:00:00';
  const ta = tokenUji(ADMIN), tp = tokenUji(PK);
  p.panggil(ta, 'simpanTetapan', { pentadbir: [PK] });
  p.panggil(ta, 'segerak');
  [{ k: 'akademik', tajuk: 'Peperiksaan Akhir Tahun', mula: '2026-11-30', akhir: '2026-12-03', masaMula: '08:00', masaTamat: '13:00', tempat: 'Dewan Besar', catatan: 'Tingkatan 1 hingga 4' },
    { k: 'hem', tajuk: 'Gotong-royong asrama', mula: '2026-11-30', masaMula: '15:00', masaTamat: '17:00', tempat: 'Asrama' },
    { k: 'kokurikulum', tajuk: 'Kejohanan Olahraga Tahunan', mula: '2026-11-21', tempat: 'Padang sekolah' },
    { k: 'akademik', tajuk: 'Mesyuarat Kurikulum', mula: '2026-11-29', masaMula: '14:30' }].forEach((a) => p.panggil(tp, 'simpan', a));
  const tab = () => p.ss.sheets.Takwim;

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
    if (fail === '/takwimku/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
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
  
  const tiadaLimpah = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const tungguMesej = (page, teks) => page.waitForFunction((x) => { const m = document.getElementById('mesej'); return /\bok\b/.test(m.className) && m.textContent.indexOf(x) >= 0; }, teks);
  const hari = (t) => '#kIsi .hari[data-t="' + t + '"]';
  const bil = async (page, t) => ((await page.locator(hari(t) + ' .bil').count()) ? page.textContent(hari(t) + ' .bil') : '');
  async function masuk(page, emel) { await page.click('#btnAkaun'); await logGoogle(page, emel); await page.waitForFunction(() => document.getElementById('modalAkaun').classList.contains('tersembunyi')); }
  async function keluar(page) { await page.click('#btnAkaun'); await page.click('#btnKeluar'); await page.waitForFunction(() => !/Pentadbir|Admin/.test(document.getElementById('subTajuk').textContent)); }

  /* ---------------- Orang awam ---------------- */
  console.log('\n== Paparan untuk semua (tanpa log masuk) ==');
  const g = await konteks({ viewport: { width: 1000, height: 900 } });
  await uji('dibuka tanpa log masuk: kalendar bulan lalai, bilangan aktiviti pada kotak hari, hari ini dan cuti ditanda', async () => {
    await g.page.goto(asas + '/takwimku/');
    await g.page.waitForSelector(hari('2026-11-30'));
    assert.strictEqual(await g.page.textContent('#kTajuk'), 'November 2026');
    assert.deepStrictEqual(await g.page.$$eval('.grid-hari div', (x) => x.map((d) => d.textContent)), ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Aha']);
    assert.strictEqual(await g.page.locator('#kIsi .hari').count(), 42);          // 26 Okt – 6 Dis
    assert.deepStrictEqual([await bil(g.page, '2026-11-30'), await bil(g.page, '2026-11-29'), await bil(g.page, '2026-11-21'), await bil(g.page, '2026-11-17'), await bil(g.page, '2026-12-01')], ['2', '1', '1', '', '1']);
    const kelas = (t) => g.page.getAttribute(hari(t), 'class');
    assert.ok(/\bkini\b/.test(await kelas('2026-11-29')) && /\bhm\b/.test(await kelas('2026-11-29')) && !/\bcuti\b/.test(await kelas('2026-11-30')));
    assert.ok(/\bluar\b/.test(await kelas('2026-12-05')) && /\bcuti\b/.test(await kelas('2026-12-05')), 'Cuti Akhir Persekolahan bermula 5 Dis');
    assert.strictEqual(await g.page.getAttribute(hari('2026-11-30'), 'aria-label'), 'Isnin, 30 Nov 2026, 2 aktiviti');
    const ringkas = await g.page.textContent('#ringkas');
    assert.ok(/Hari ini · Ahad, 29 Nov 2026\s*1 aktiviti/.test(ringkas) && /Cuti akan datang · 6 hari lagi\s*Cuti Akhir Persekolahan/.test(ringkas), ringkas);
    for (const sel of ['#btnTambah', '#tabBtnTetapan']) assert.ok(!(await nampak(g.page, sel)), sel);
    assert.ok(/SM Sains Kuala Selangor$/.test(await g.page.textContent('#subTajuk')));
    await tangkap(g.page, 'takwimku-01-bulan', true);
  });
  await uji('tekan kotak hari → popup aktiviti hari itu; anak panah ke hari berikutnya; tiada butang pentadbir', async () => {
    await g.page.click(hari('2026-11-30'));
    await g.page.waitForSelector('#modalHari:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#hTajuk'), 'Isnin, 30 Nov 20262 aktiviti');
    assert.deepStrictEqual(await g.page.$$eval('#hIsi .akt', (x) => x.map((a) => a.querySelector('.cip-kal').textContent + '|' + a.querySelector('.tj').textContent)), ['Akademik|Peperiksaan Akhir Tahun', 'HEM|Gotong-royong asrama']);
    const kad = await g.page.textContent('#hIsi .akt');
    assert.ok(/8:00 pagi – 1:00 petang/.test(kad) && /30 Nov – 3 Dis 2026 · hari 1 daripada 4/.test(kad) && /Dewan Besar/.test(kad) && /Tingkatan 1 hingga 4/.test(kad), kad);
    assert.deepStrictEqual(await g.page.$$eval('#hIsi .akt:first-child .tindak button', (x) => x.map((b) => b.textContent)), ['Kongsi', 'Simpan ke kalendar']);
    assert.ok(!(await nampak(g.page, '#hTambah')));
    await tangkap(g.page, 'takwimku-02-popup-hari');
    await g.page.click('#hSelepas');
    assert.strictEqual(await g.page.textContent('#hTajuk'), 'Selasa, 1 Dis 20261 aktiviti');
    assert.ok(/hari 2 daripada 4/.test(await g.page.textContent('#hIsi')));
    await g.page.click('#hSebelum'); await g.page.click('#hSebelum');
    assert.strictEqual(await g.page.textContent('#hTajuk'), 'Ahad, 29 Nov 2026Hari ini · 1 aktiviti');
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalHari')));
    await g.page.click(hari('2026-11-17'));
    assert.ok(/Tiada aktiviti pada hari ini/.test(await g.page.textContent('#hIsi')));
    await g.page.click('#modalHari .btn.sekunder');
  });
  await uji('Simpan ke kalendar dari popup hari: pilihan dibuka di atas popup hari; Escape / Tutup menutup pilihan sahaja', async () => {
    const kunci = () => g.page.evaluate(() => document.body.style.overflow);
    await g.page.click(hari('2026-11-30'));
    await g.page.waitForSelector('#modalHari:not(.tersembunyi)');
    await g.page.click('#hIsi .akt:first-child [data-buat="kal"]');
    await g.page.waitForSelector('#modalKalendar:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#skAkt'), 'Peperiksaan Akhir Tahun · 30 Nov – 3 Dis 2026');
    assert.deepStrictEqual(await g.page.$$eval('#modalKalendar .btn', (x) => x.map((b) => b.textContent)), ['Google Calendar', 'Fail kalendar (.ics)', 'Tutup']);
    assert.ok(await g.page.$eval('#skGoogle', (b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), 'pilihan berada di atas popup hari');
    await tangkap(g.page, 'takwimku-02b-simpan-ke-kalendar');
    await g.page.keyboard.press('Escape');
    assert.deepStrictEqual([await nampak(g.page, '#modalKalendar'), await nampak(g.page, '#modalHari'), await kunci()], [false, true, 'hidden']);
    await g.page.click('#hIsi .akt:first-child [data-buat="kal"]');
    await g.page.click('#modalKalendar .btn.sekunder');
    assert.deepStrictEqual([await nampak(g.page, '#modalKalendar'), await nampak(g.page, '#modalHari'), await kunci()], [false, true, 'hidden']);
    await g.page.keyboard.press('Escape');
    assert.deepStrictEqual([await nampak(g.page, '#modalHari'), await kunci()], [false, '']);
  });
  await uji('lima kalendar boleh disembunyikan / dipaparkan; pilihan diingati', async () => {
    assert.deepStrictEqual(await g.page.$$eval('#tapis button', (x) => x.map((b) => b.textContent + ':' + b.getAttribute('aria-pressed'))), ['Umum:true', 'Pentadbiran:true', 'Akademik:true', 'HEM:true', 'Kokurikulum:true']);
    await g.page.click('#tapis button[data-k="akademik"]');
    assert.deepStrictEqual([await bil(g.page, '2026-11-30'), await bil(g.page, '2026-11-29'), await bil(g.page, '2026-12-01')], ['1', '', '']);
    await g.page.reload();
    await g.page.waitForSelector(hari('2026-11-30'));
    assert.strictEqual(await g.page.getAttribute('#tapis button[data-k="akademik"]', 'aria-pressed'), 'false');
    await g.page.click('#tapis button[data-k="akademik"]');
    assert.strictEqual(await bil(g.page, '2026-11-30'), '2');
  });
  await uji('tukar bulan: Disember (cuti persekolahan & cuti umum), Januari 2027 dimuat apabila diperlukan; Hari ini kembali', async () => {
    await g.page.click('#btnSelepas');
    assert.strictEqual(await g.page.textContent('#kTajuk'), 'Disember 2026');
    const cuti = await g.page.$$eval('#kIsi .hari.cuti:not(.luar)', (x) => x.map((b) => +b.dataset.t.slice(8)));
    assert.deepStrictEqual([cuti[0], cuti[cuti.length - 1], cuti.length], [5, 31, 27]);
    assert.deepStrictEqual([await bil(g.page, '2026-12-11'), await bil(g.page, '2026-12-25'), await bil(g.page, '2026-12-03'), await bil(g.page, '2026-12-04')], ['2', '2', '1', '']);
    await tangkap(g.page, 'takwimku-03-disember', true);
    await g.page.click('#btnSelepas');
    assert.strictEqual(await g.page.textContent('#kTajuk'), 'Januari 2027');
    await g.page.waitForSelector(hari('2027-01-01') + '.cuti');
    assert.strictEqual(await bil(g.page, '2027-01-04'), '1');          // hari pertama persekolahan
    assert.ok(!/\bcuti\b/.test(await g.page.getAttribute(hari('2027-01-04'), 'class')), 'hari pertama persekolahan bukan cuti');
    await g.page.click('#btnSebelum'); await g.page.click('#btnSebelum'); await g.page.click('#btnSebelum');
    assert.strictEqual(await g.page.textContent('#kTajuk'), 'Oktober 2026');
    await g.page.click('#btnHariIni');
    assert.strictEqual(await g.page.textContent('#kTajuk'), 'November 2026');
  });
  await uji('paparan minggu: tujuh hari dengan aktivitinya; pilihan diingati selepas muat semula', async () => {
    await g.page.click('#tabKalendar .suis [data-p="minggu"]');
    assert.strictEqual(await g.page.textContent('#kTajuk'), '23 Nov – 29 Nov 2026');
    assert.strictEqual(await g.page.locator('#kIsi .hari-minggu').count(), 7);
    assert.ok(/Ahad, 29 Nov\s*Hari ini · 1 aktiviti/.test(await g.page.textContent('#kIsi .hari-minggu.kini')) && /Mesyuarat Kurikulum/.test(await g.page.textContent('#kIsi .hari-minggu.kini')));
    await g.page.click('#btnSelepas');
    assert.strictEqual(await g.page.textContent('#kTajuk'), '30 Nov – 6 Dis 2026');
    assert.deepStrictEqual(await g.page.$$eval('#kIsi .hari-minggu', (x) => x.map((d) => d.querySelectorAll('.akt').length)), [2, 1, 1, 1, 0, 1, 1]);
    await tangkap(g.page, 'takwimku-04-minggu', true);
    await g.page.click('#kIsi .hari-minggu:nth-child(2) .akt');
    await g.page.waitForSelector('#modalHari:not(.tersembunyi)');
    assert.ok(/^Selasa, 1 Dis 2026/.test(await g.page.textContent('#hTajuk')));
    await g.page.click('#modalHari .btn.sekunder');
    await g.page.reload();
    await g.page.waitForSelector('#kIsi .hari-minggu');
    await g.page.click('#tabKalendar .suis [data-p="bulan"]');
    await g.page.waitForSelector(hari('2026-11-30'));
  });
  await uji('tab Senarai: akan datang / bulan ini / tahun ini, carian', async () => {
    await g.page.click('.tab-modul [data-tab="Senarai"]');
    await g.page.waitForSelector('#sIsi .akt');
    const tajuk = () => g.page.$$eval('#sIsi .akt .tj', (x) => x.map((d) => d.textContent));
    assert.deepStrictEqual((await tajuk()).slice(0, 4), ['Mesyuarat Kurikulum', 'Peperiksaan Akhir Tahun', 'Gotong-royong asrama', 'Cuti Akhir Persekolahan']);
    assert.ok(/^\d+ aktiviti$/.test(await g.page.textContent('#sBil')));
    await g.page.fill('#sCari', 'gotong');
    assert.deepStrictEqual(await tajuk(), ['Gotong-royong asrama']);
    await g.page.fill('#sCari', 'zzz');
    assert.ok(/Tiada padanan/.test(await g.page.textContent('#sIsi')));
    await g.page.fill('#sCari', '');
    await g.page.click('#tabSenarai .suis [data-s="bulan"]');
    assert.deepStrictEqual(await tajuk(), ['Kejohanan Olahraga Tahunan', 'Mesyuarat Kurikulum', 'Peperiksaan Akhir Tahun', 'Gotong-royong asrama']);
    await g.page.click('#tabSenarai .suis [data-s="tahun"]');
    assert.ok((await tajuk()).includes('Cuti Penggal 1'));
    await g.page.click('#tabSenarai .suis [data-s="akan"]');
    await tangkap(g.page, 'takwimku-05-senarai', true);
  });
  await uji('Simpan ke kalendar: pautan Google Calendar siap diisi (bermasa dan sepanjang hari) atau fail .ics; Kongsi (WhatsApp dengan pautan ke hari itu)', async () => {
    const kad = g.page.locator('#sIsi .akt', { hasText: 'Peperiksaan Akhir Tahun' });
    const cuti = g.page.locator('#sIsi .akt', { hasText: 'Cuti Akhir Persekolahan' });
    const google = async () => { const u = new URL(await g.page.getAttribute('#skGoogle', 'href')); return [u.origin + u.pathname].concat(['action', 'text', 'dates', 'location'].map((n) => u.searchParams.get(n)), u.searchParams.get('details')); };
    await kad.locator('[data-buat="kal"]').click();
    await g.page.waitForSelector('#modalKalendar:not(.tersembunyi)');
    const pg = await google();   // 8:00 pagi 30 Nov – 1:00 petang 3 Dis waktu Malaysia = 00:00Z – 05:00Z
    assert.deepStrictEqual(pg.slice(0, 5), ['https://calendar.google.com/calendar/render', 'TEMPLATE', 'Peperiksaan Akhir Tahun', '20261130T000000Z/20261203T050000Z', 'Dewan Besar']);
    assert.ok(/^Tingkatan 1 hingga 4\n\nTakwimku SM Sains Kuala Selangor:\n/.test(pg[5]) && /\/takwimku\/\?t=2026-11-30$/.test(pg[5]), pg[5]);
    await g.ctx.route(/^https:\/\/calendar\.google\.com\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>kalendar</title>' }));
    const [tabGoogle] = await Promise.all([g.ctx.waitForEvent('page'), g.page.click('#skGoogle')]);
    await tabGoogle.waitForURL(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=Peperiksaan\+Akhir\+Tahun&dates=20261130T000000Z%2F20261203T050000Z/);
    await tabGoogle.close();
    assert.ok(!(await nampak(g.page, '#modalKalendar')), 'pilihan ditutup selepas Google Calendar dibuka');
    await kad.locator('[data-buat="kal"]').click();
    const [muat] = await Promise.all([g.page.waitForEvent('download'), g.page.click('#skIcs')]);
    const ke = path.join(OUT, muat.suggestedFilename());
    await muat.saveAs(ke);
    const ics = fs.readFileSync(ke, 'utf8');
    assert.strictEqual(muat.suggestedFilename(), 'Peperiksaan-Akhir-Tahun.ics');
    assert.ok(/BEGIN:VEVENT/.test(ics) && /DTSTART:20261130T000000Z/.test(ics) && /DTEND:20261203T050000Z/.test(ics) && /SUMMARY:Peperiksaan Akhir Tahun/.test(ics) && /LOCATION:Dewan Besar/.test(ics), ics);
    assert.ok(!(await nampak(g.page, '#modalKalendar')), 'pilihan ditutup selepas fail dimuat turun');
    await cuti.locator('[data-buat="kal"]').click();
    await g.page.waitForSelector('#modalKalendar:not(.tersembunyi)');
    const pc = await google();   // sepanjang hari 5 – 31 Dis: tarikh sahaja, tarikh tamat tidak termasuk; tiada tempat
    assert.deepStrictEqual(pc.slice(1, 5), ['TEMPLATE', 'Cuti Akhir Persekolahan', '20261205/20270101', null]);
    assert.ok(/\/takwimku\/\?t=2026-12-05$/.test(pc[5]), pc[5]);
    const [m2] = await Promise.all([g.page.waitForEvent('download'), g.page.click('#skIcs')]);
    const ke2 = path.join(OUT, m2.suggestedFilename()); await m2.saveAs(ke2);
    assert.ok(/DTSTART;VALUE=DATE:20261205/.test(fs.readFileSync(ke2, 'utf8')) && /DTEND;VALUE=DATE:20270101/.test(fs.readFileSync(ke2, 'utf8')));
    await g.ctx.route(/^https:\/\/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa</title>' }));
    const [tetingkap] = await Promise.all([g.ctx.waitForEvent('page'), kad.locator('[data-buat="kongsi"]').click()]);
    await tetingkap.waitForURL(/^https:\/\/wa\.me\/\?text=/);
    const teks = new URL(tetingkap.url()).searchParams.get('text');
    assert.ok(/^\*Peperiksaan Akhir Tahun\*\n30 Nov – 3 Dis 2026\n8:00 pagi – 1:00 petang\nTempat: Dewan Besar/.test(teks) && /\/takwimku\/\?t=2026-11-30$/.test(teks), teks);
    await tetingkap.close();
  });
  await uji('pautan ?t=tarikh membuka terus hari itu; Panduan untuk semua (tanpa bahagian pentadbir)', async () => {
    await g.page.goto(asas + '/takwimku/?t=2026-12-25');
    await g.page.waitForSelector('#modalHari:not(.tersembunyi)');
    assert.ok(/^Jumaat, 25 Dis 2026/.test(await g.page.textContent('#hTajuk')) && /Hari Natal/.test(await g.page.textContent('#hIsi')));
    await g.page.click('#modalHari .btn.sekunder');
    assert.strictEqual(await g.page.textContent('#kTajuk'), 'Disember 2026');
    await g.page.click('.tab-modul [data-tab="Panduan"]');
    const pd = await g.page.textContent('#panduanIsi');
    assert.ok(/Panduan Takwimku/.test(pd) && /Kokurikulum/.test(pd) && !/Untuk pentadbir takwim|Untuk admin MyKUSESS/.test(pd));
    await g.page.goto(asas + '/takwimku/');
    await g.page.waitForSelector(hari('2026-11-30'));
  });

  /* ---------------- Pentadbir & admin ---------------- */
  console.log('\n== Pentadbir: tambah, ubah, padam ==');
  await uji('akaun yang bukan pentadbir: dimaklumkan, tiada butang tulis', async () => {
    await g.page.click('#btnAkaun');
    assert.ok(/boleh dilihat oleh semua tanpa log masuk/.test(await g.page.textContent('#aIsi')));
    await logGoogle(g.page, GURU);
    await g.page.waitForFunction(() => document.getElementById('modalAkaun').classList.contains('tersembunyi'));
    await g.page.waitForFunction(() => document.getElementById('btnAkaun').classList.contains('aktif'));
    await g.page.click('#btnAkaun');
    assert.ok(/bukan pentadbir/.test(await g.page.textContent('#aIsi')) && (await g.page.textContent('#aIsi')).includes(GURU));
    await g.page.click('#modalAkaun .btn.sekunder');
    assert.ok(!(await nampak(g.page, '#btnTambah')) && !(await nampak(g.page, '#tabBtnTetapan')));
    await g.page.click('#btnAkaun'); await g.page.click('#btnKeluar');
    await g.page.waitForFunction(() => !document.getElementById('btnAkaun').classList.contains('aktif'));
  });
  await uji('pentadbir menambah aktiviti dari popup hari: borang, pengesahan medan, baris baharu dalam Sheet, bilangan dikemas kini', async () => {
    await masuk(g.page, PK);
    await g.page.waitForSelector('#btnTambah:not(.tersembunyi)');
    assert.ok(/Pentadbir$/.test(await g.page.textContent('#subTajuk')) && !(await nampak(g.page, '#tabBtnTetapan')));
    await g.page.click(hari('2026-11-17'));
    await g.page.click('#hTambah');
    await g.page.waitForSelector('#modalBorang:not(.tersembunyi)');
    assert.deepStrictEqual([await g.page.textContent('#bTajuk'), await g.page.inputValue('#bMula'), await g.page.inputValue('#bAkhir'), await g.page.isChecked('#bSepanjang'), await nampak(g.page, '#bMasa')], ['Tambah aktiviti', '2026-11-17', '2026-11-17', true, false]);
    await g.page.click('#btnSimpanAkt');
    await g.page.waitForFunction(() => /Isi tajuk aktiviti/.test(document.getElementById('mesej').textContent));
    await g.page.waitForSelector('#modalBorang:not(.tersembunyi)');
    assert.deepStrictEqual(await g.page.$$eval('#bKal button', (x) => x.map((b) => b.textContent.trim())), ['Umum', 'Pentadbiran', 'Akademik', 'HEM', 'Kokurikulum']);
    await g.page.click('#bKal [data-k="hem"]');
    await g.page.fill('#bTajukAkt', 'Taklimat keselamatan asrama');
    await g.page.fill('#bAkhir', '2026-11-18');
    await g.page.uncheck('#bSepanjang');
    await g.page.fill('#bMasaMula', '20:30'); await g.page.fill('#bMasaTamat', '21:30');
    await g.page.fill('#bTempat', 'Surau'); await g.page.fill('#bCatatan', 'Semua penghuni asrama');
    await tangkap(g.page, 'takwimku-06-borang');
    const sebelum = tab().d.length;
    await g.page.click('#btnSimpanAkt');
    await tungguMesej(g.page, 'Aktiviti ditambah: Taklimat keselamatan asrama.');
    const r = tab().d[sebelum];
    assert.deepStrictEqual(r.slice(1, 10), ['hem', 'Taklimat keselamatan asrama', '2026-11-17', '2026-11-18', '20:30', '21:30', 'Surau', 'Semua penghuni asrama', '']);
    assert.strictEqual(r[10], PK);
    assert.deepStrictEqual([await bil(g.page, '2026-11-17'), await bil(g.page, '2026-11-18')], ['1', '1']);
  });
  await uji('pentadbir mengubah dan memadam: pengesahan dahulu; salinan dalam tab "Takwim Dipadam"', async () => {
    await g.page.click(hari('2026-11-18'));
    await g.page.click('#hIsi .akt [data-buat="ubah"]');
    await g.page.waitForSelector('#modalBorang:not(.tersembunyi)');
    assert.deepStrictEqual([await g.page.textContent('#bTajuk'), await g.page.inputValue('#bTajukAkt'), await g.page.inputValue('#bMasaMula'), await g.page.getAttribute('#bKal .on', 'data-k')], ['Ubah aktiviti', 'Taklimat keselamatan asrama', '20:30', 'hem']);
    await g.page.fill('#bTajukAkt', 'Taklimat keselamatan asrama (wajib)');
    await g.page.fill('#bAkhir', '2026-11-17');
    const bilBaris = tab().d.length;
    await g.page.click('#btnSimpanAkt');
    await tungguMesej(g.page, 'Aktiviti dikemas kini: Taklimat keselamatan asrama (wajib).');
    assert.strictEqual(tab().d.length, bilBaris);
    assert.deepStrictEqual([await bil(g.page, '2026-11-17'), await bil(g.page, '2026-11-18')], ['1', '']);
    await g.page.click(hari('2026-11-17'));
    await g.page.click('#hIsi .akt [data-buat="padam"]');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/Taklimat keselamatan asrama \(wajib\)/.test(await g.page.textContent('#sahIsi')) && /Takwim Dipadam/.test(await g.page.textContent('#sahIsi')));
    await g.page.click('#sahBatal');
    await g.page.waitForSelector('#modalHari:not(.tersembunyi)');
    assert.strictEqual(tab().d.length, bilBaris, 'Batal tidak memadam');
    await g.page.click('#hIsi .akt [data-buat="padam"]');
    await g.page.click('#sahOk');
    await tungguMesej(g.page, 'Aktiviti dipadam: Taklimat keselamatan asrama (wajib).');
    assert.strictEqual(tab().d.length, bilBaris - 1);
    assert.strictEqual(await bil(g.page, '2026-11-17'), '');
    const arkib = p.ss.sheets['Takwim Dipadam'].d;
    assert.ok(arkib[arkib.length - 1][1] === PK && /wajib/.test(arkib[arkib.length - 1][2]));
    await keluar(g.page);
    assert.ok(!(await nampak(g.page, '#btnTambah')));
  });
  await uji('admin: tab Tetapan — senarai pentadbir, paparan lalai, segerak cuti; Panduan memaparkan bahagian admin', async () => {
    await masuk(g.page, ADMIN);
    await g.page.waitForSelector('#tabBtnTetapan:not(.tersembunyi)');
    await g.page.click('.tab-modul [data-tab="Tetapan"]');
    assert.deepStrictEqual([await g.page.inputValue('#tPentadbir'), await g.page.inputValue('#tPaparan'), await g.page.isChecked('#tAuto')], [PK, 'bulan', true]);
    assert.ok(/Segerak terakhir: 29 Nov 2026/.test(await g.page.textContent('#tSegerak')) && /5 cuti umum, 16 cuti persekolahan/.test(await g.page.textContent('#tSegerak')));
    assert.ok(!(await nampak(g.page, '#btnTambah')), 'butang tambah tidak menutup tab Tetapan');
    await g.page.fill('#tPentadbir', PK + '\npk.koku@kusess.edu.my');
    await g.page.selectOption('#tPaparan', 'minggu');
    await tangkap(g.page, 'takwimku-07-tetapan', true);
    await g.page.click('#btnSimpanTetapan');
    await tungguMesej(g.page, 'Tetapan disimpan.');
    const t = JSON.parse(p.props.get('TK_TETAPAN'));
    assert.deepStrictEqual([t.pentadbir, t.paparan, t.autoCuti, t.oleh], [[PK, 'pk.koku@kusess.edu.my'], 'minggu', true, ADMIN]);
    await g.page.fill('#tPentadbir', 'bukan emel');
    await g.page.click('#btnSimpanTetapan');
    await g.page.waitForFunction(() => /Alamat emel tidak sah/.test(document.getElementById('mesej').textContent));
    p.icsAcara.push(['20261214', '20261215', 'Cuti Peristiwa Khas', 'Cuti umum di Selangor']);
    await g.page.click('#btnSegerak');
    await tungguMesej(g.page, 'Cuti disegerakkan: ditambah 1, dikemas kini 0, dibuang 0.');
    await g.page.click('.tab-modul [data-tab="Panduan"]');
    assert.ok(/Untuk pentadbir takwim/.test(await g.page.textContent('#panduanIsi')) && /Untuk admin MyKUSESS/.test(await g.page.textContent('#panduanIsi')));
    p.panggil(ta, 'simpanTetapan', { pentadbir: [PK], paparan: 'bulan' });
    await keluar(g.page);
  });
  await uji('tiada ralat JavaScript (komputer)', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  /* ---------------- Telefon ---------------- */
  console.log('\n== Telefon (390 px) ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await uji('telefon: kalendar bulan, popup hari, minggu dan senarai muat tanpa limpah; kotak hari cukup besar untuk ditekan', async () => {
    await t.page.goto(asas + '/takwimku/');
    await t.page.waitForSelector(hari('2026-11-30'));
    assert.strictEqual(await tiadaLimpah(t.page), true);
    const sel = await t.page.$eval(hari('2026-11-30'), (b) => { const r = b.getBoundingClientRect(), n = b.querySelector('.bil').getBoundingClientRect(); const no = b.querySelector('.no').getBoundingClientRect(); return [Math.round(r.width) >= 44, Math.round(r.height) >= 56, n.right <= r.right && n.top >= r.top && no.right <= n.left, b.querySelectorAll('.titik i').length]; });
    assert.deepStrictEqual(sel, [true, true, true, 2]);
    assert.ok(await t.page.$eval(hari('2026-11-29'), (b) => b.querySelector('.no').getBoundingClientRect().right <= b.querySelector('.bil').getBoundingClientRect().left), 'hari ini: nombor tidak bertindih dengan bilangan');
    assert.ok(await t.page.$eval('.tab-modul', (el) => el.scrollWidth <= el.clientWidth + 1));
    await tangkap(t.page, 'takwimku-08-telefon-bulan', true);
    await t.page.click(hari('2026-11-30'));
    await t.page.waitForSelector('#modalHari:not(.tersembunyi)');
    assert.ok(await t.page.$eval('#modalHari .kotak', (el) => el.scrollWidth <= el.clientWidth + 1));
    await tangkap(t.page, 'takwimku-09-telefon-popup');
    await t.page.click('#hIsi .akt:first-child [data-buat="kal"]');
    await t.page.waitForSelector('#modalKalendar:not(.tersembunyi)');
    assert.ok(await t.page.$eval('#modalKalendar .kotak', (el) => el.scrollWidth <= el.clientWidth + 1));
    assert.deepStrictEqual(await t.page.$$eval('#modalKalendar .btn', (x) => x.map((b) => Math.round(b.getBoundingClientRect().height) >= 44)), [true, true, true]);
    await tangkap(t.page, 'takwimku-09b-telefon-simpan-ke-kalendar');
    await t.page.click('#modalKalendar .btn.sekunder');
    assert.ok(await nampak(t.page, '#modalHari'), 'popup hari kekal terbuka selepas pilihan ditutup');
    await t.page.click('#modalHari .btn.sekunder');
    await t.page.click('#tabKalendar .suis [data-p="minggu"]');
    await t.page.click('#btnSelepas');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tangkap(t.page, 'takwimku-10-telefon-minggu', true);
    await t.page.click('.tab-modul [data-tab="Senarai"]');
    await t.page.waitForSelector('#sIsi .akt');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await t.page.click('.tab-modul [data-tab="Kalendar"]');
    await t.page.click('#tabKalendar .suis [data-p="bulan"]');
  });
  await uji('pelayan tidak dapat dihubungi: salinan terakhir dalam peranti dipaparkan dengan makluman', async () => {
    await t.ctx.route('**/__api', (r) => r.abort());
    await t.page.reload();
    await t.page.waitForSelector('#luarTalian:not(.tersembunyi)');
    assert.ok(/salinan terakhir/.test(await t.page.textContent('#luarTalian')));
    await t.page.waitForSelector(hari('2026-11-30'));
    assert.strictEqual(await bil(t.page, '2026-11-30'), '2');
    await t.ctx.unroute('**/__api');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin Takwimku ==');
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin Takwimku → popup penerangan → Masuk membuka /takwimku/ terus ke kalendar (tanpa log masuk)', async () => {
    await m.page.goto(asas + '/');
    await m.page.waitForSelector('.role-card');
    await m.page.locator('.role-card', { hasText: 'Takwimku' }).click();
    assert.ok(/Tiada log masuk diperlukan/.test(await m.page.textContent('.pw-kad .pw-penerangan')));
    const masukBtn = m.page.locator('.pw-kad a.btn-masuk');
    assert.strictEqual(await masukBtn.getAttribute('href'), 'takwimku/');
    await m.page.waitForTimeout(450);
    await tangkap(m.page, 'takwimku-11-portal-jubin');
    await masukBtn.click();
    await m.page.waitForURL('**/takwimku/');
    await m.page.waitForSelector(hari('2026-11-30'));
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
