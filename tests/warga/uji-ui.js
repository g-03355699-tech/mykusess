/* Ujian hujung-ke-hujung Wargaku: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/warga/index.html)
 * + API sebenar (Warga.gs) di atas Google Sheet, Drive & Firebase Auth tiruan.
 * Guna: cd tests && npm install && node warga/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiData, tokenUji } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const HAMIDAH = 'g-10000001@moe-dl.edu.my', HAZLIZA = 'hazliza@kusess.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const LUAR = 'g-99999999@moe-dl.edu.my', MURID = 'm-1000001@moe-dl.edu.my';
const AHMAD = '2|AHMAD BIN ALI', SITI = '3|SITI AISYAH BINTI OMAR', CHONG = '4|CHONG WEI MING', IMAN = '5|NUR IMAN BINTI HASSAN', RAJ = '6|RAJ A/L KUMAR';

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 3).join('\n      ')); }
}

(async () => {
  const p = muatPelayan();
  isiData(p);
  p.jam = '2026-11-29 10:00:00';
  const tab = (n) => p.ss.sheets[n];
  // APDM sebenar ada dua lajur telefon bimbit penjaga (butang WhatsApp). Baris: Ahmad, Siti, Iman, Raj.
  const bimbit = [['NO. TEL. BIMBIT PENJAGA 1', 'NO. TEL. BIMBIT PENJAGA 2'], ['019-111 2222', '+60 12-333 4444'], ['137778888', 'TIADA'], ['0195556666 / 0127778888', ''], ['', '']];
  tab('APDM').d.forEach((baris, i) => baris.push(...bimbit[i]));
  // Users sebenar ada dua lajur pautan imej kod QR; Siti tiada IDMyKusess (tiada kod QR)
  tab('Users').d.forEach((baris, i) => {
    if (i === 2) baris[0] = '';
    baris.push(...(i === 0 ? ['QRcodeImgLink', 'QRmykusess'] : !baris[1] ? ['', ''] :
      ['https://quickchart.io/qr?format=png&margin=1&size=300&text=' + baris[5], baris[0] ? 'https://quickchart.io/qr?format=png&margin=1&size=300&text=' + baris[0] : '']));
  });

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
    if (fail === '/warga/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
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
  
  /** Bait gambar daripada URL data (tiruan menambah 'w<px>' selepas PNG supaya saiz yang diminta boleh disemak). */
  const ekorGambar = (page, sel) => page.$eval(sel, (img) => atob(img.src.split(',')[1]).slice(-4));
  const tiadaLimpah = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  /** Teks dan HTML yang dilukis (tanpa kod skrip halaman itu sendiri). */
  const dilukis = (page) => page.evaluate(() => [...document.body.children].filter((el) => el.tagName !== 'SCRIPT').map((el) => el.outerHTML).join(''));
  const tungguMesej = (page, teks) => page.waitForFunction((x) => { const m = document.getElementById('mesej'); return /\bok\b/.test(m.className) && m.textContent.indexOf(x) >= 0; }, teks);
  const org = (akar, id) => akar + ' .org[data-id="' + id + '"]';
  async function keluar(page) { await page.click('#btnKeluar'); await page.waitForSelector('#vMasuk:not(.tersembunyi)'); }
  async function bukaKelas(page, tingkatan, kelas) {
    await page.locator('#mSenarai .tkt[data-t]', { hasText: tingkatan }).first().click();
    await page.locator('#mSenarai .kls', { hasText: kelas }).click();
    await page.waitForSelector('#mTajuk');
  }

  /* ---------------- Akses ---------------- */
  console.log('\n== Akses: orang awam dan bukan guru ==');
  const g = await konteks({ viewport: { width: 1000, height: 900 } });
  await uji('tanpa log masuk: AMARAN dipaparkan, tiada tab/senarai, API tidak dipanggil', async () => {
    await g.page.goto(asas + '/warga/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.ok(/^AMARAN: Modul Wargaku mengandungi maklumat sulit dan peribadi/.test(await g.page.textContent('#amaranAwam')));
    assert.ok(!(await nampak(g.page, '#vApp')) && !(await nampak(g.page, '#btnKeluar')) && !(await nampak(g.page, '.tab-modul')));
    assert.deepStrictEqual(panggilan, []);
    assert.ok(!/HAMIDAH|AHMAD BIN ALI|rahsia\d/.test(await dilukis(g.page)));
    await tangkap(g.page, 'warga-01-amaran-awam');
  });
  await uji('guru sekolah lain dan murid: AMARAN akses ditolak, hanya muatAwal dipanggil, tiada data dalam halaman', async () => {
    await logGoogle(g.page, LUAR);
    await g.page.waitForSelector('#vTiada:not(.tersembunyi)');
    assert.ok(/^AMARAN: Akaun ini tiada dalam senarai guru SM Sains Kuala Selangor/.test(await g.page.textContent('#tiadaTeks')));
    assert.strictEqual(await g.page.textContent('#tiadaEmel'), LUAR);
    assert.ok(!(await nampak(g.page, '#vApp')));
    await tangkap(g.page, 'warga-02-bukan-guru');
    await logGoogle(g.page, MURID, '#vTiada .btn:not(.sekunder)');
    await g.page.waitForFunction((e) => document.getElementById('tiadaEmel').textContent === e, MURID);
    assert.ok(/tiada dalam senarai guru/.test(await g.page.textContent('#tiadaTeks')));
    assert.deepStrictEqual([...new Set(panggilan)], ['muatAwal']);
    assert.ok(!/HAMIDAH|AHMAD BIN ALI|rahsia\d/.test(await dilukis(g.page)));
    await keluar(g.page);
  });

  /* ---------------- Guru ---------------- */
  console.log('\n== Guru (komputer) ==');
  await uji('guru log masuk: tab Guru dengan senarai guru; tab Admin dan butang Tambah tersembunyi', async () => {
    await logGoogle(g.page, HAZLIZA);
    await g.page.waitForSelector('#gSenarai .org');
    assert.strictEqual(await g.page.textContent('#gBil'), '5 guru');
    assert.deepStrictEqual(await g.page.$$eval('#gSenarai .org', (x) => x.map((b) => b.dataset.id)),
      ['3|NOR HAMIDAH BINTI AHMAD', '4|HAZLIZA BINTI ABD HALIM', '5|SALIZA BINTI ABDUL GHANI', '6|CIKGU TANPA EMEL', '7|IBRAHIM BIN KADRI'], 'susunan baris Google Sheet, bukan abjad');
    assert.ok(/HAZLIZA BINTI ABD HALIM/.test(await g.page.textContent('#subTajuk')));
    for (const sel of ['#tabBtnAdmin', '#btnTambahGuru']) assert.ok(!(await nampak(g.page, sel)), sel);
    assert.ok(await nampak(g.page, '.sulit'));
    assert.ok(!/rahsia\d|Password/.test(await dilukis(g.page)), 'lajur sulit tidak boleh sampai ke pelayar guru');
    await g.page.waitForSelector(org('#gSenarai', '3|NOR HAMIDAH BINTI AHMAD') + ' .av img');
    assert.strictEqual(await ekorGambar(g.page, org('#gSenarai', '3|NOR HAMIDAH BINTI AHMAD') + ' .av img'), 'w160');
    await g.page.waitForSelector(org('#gSenarai', '5|SALIZA BINTI ABDUL GHANI') + ' .av img');      // folder gambar guru: emel pada nama fail
    assert.strictEqual(await g.page.textContent(org('#gSenarai', '4|HAZLIZA BINTI ABD HALIM') + ' .av b'), 'HB');
    await tangkap(g.page, 'warga-03-guru');
  });
  await uji('carian guru; tekan nama: maklumat penuh, pautan emel & telefon, gambar besar, tiada butang admin', async () => {
    await g.page.fill('#gCari', 'fizik');
    assert.strictEqual(await g.page.locator('#gSenarai .org').count(), 1);
    assert.strictEqual(await g.page.textContent('#gBil'), '1 daripada 5 guru');
    await g.page.fill('#gCari', 'zzz');
    assert.ok(/Tiada padanan/.test(await g.page.textContent('#gSenarai')));
    await g.page.fill('#gCari', 'hamidah');
    await g.page.click('#gSenarai .org');
    await g.page.waitForSelector('#modalOrang:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#oNama'), 'NOR HAMIDAH BINTI AHMAD');
    const isi = await g.page.textContent('#oIsi');
    assert.ok(/Jawatan\s*Guru Fizik/.test(isi) && /G001/.test(isi) && !/Password|rahsia|Users_Images|Gambar/.test(isi), isi);
    assert.strictEqual(await g.page.getAttribute('#oIsi a[href^="mailto:"]', 'href'), 'mailto:' + HAMIDAH);
    assert.strictEqual(await g.page.getAttribute('#oIsi a[href^="tel:"]', 'href'), 'tel:0123456701');
    // butang WhatsApp guru: di bawah nama dan di sebelah nombor telefon
    assert.deepStrictEqual(await g.page.$$eval('#oWs a.btn-ws', (x) => x.map((a) => [a.textContent, a.getAttribute('href').split('?')[0], a.target, a.getAttribute('aria-label')])),
      [['WhatsApp', 'https://wa.me/60123456701', '_blank', 'Hantar WhatsApp kepada NOR HAMIDAH BINTI AHMAD (0123456701)']]);
    assert.deepStrictEqual(await g.page.$$eval('#oIsi .butiran > div', (x) => x.filter((d) => d.querySelector('a.btn-ws')).map((d) => d.querySelector('dt').textContent + '→' + d.querySelector('a.btn-ws').getAttribute('href').split('?')[0])),
      ['No Telefon→https://wa.me/60123456701']);
    assert.ok(await g.page.$eval('#oWs', (el) => el.getBoundingClientRect().bottom <= document.getElementById('oIsi').getBoundingClientRect().top + 1));
    // mesej sedia ditaip (boleh diubah dalam WhatsApp): salam + nama guru yang dihubungi + nama pengirim
    const teksGuru = 'Assalamualaikum dan salam sejahtera, NOR HAMIDAH BINTI AHMAD.\n\nSaya HAZLIZA BINTI ABD HALIM dari SM Sains Kuala Selangor.';
    assert.deepStrictEqual(await g.page.$$eval('#modalOrang a.btn-ws', (x) => x.map((a) => new URL(a.href).searchParams.get('text'))), [teksGuru, teksGuru]);
    await g.page.waitForFunction(() => { const i = document.querySelector('#oGambar img'); return i && atob(i.src.split(',')[1]).slice(-4) === 'w480'; });
    assert.ok(!(await g.page.locator('#btnUbah, #btnPadam, #btnApdm').count()));
    await tangkap(g.page, 'warga-04-guru-butiran');
    await g.page.keyboard.press('Escape');
    assert.ok(!(await nampak(g.page, '#modalOrang')));
    // guru tanpa nombor telefon: tiada butang WhatsApp
    await g.page.fill('#gCari', 'saliza');
    await g.page.click('#gSenarai .org');
    await g.page.waitForSelector('#modalOrang:not(.tersembunyi)');
    assert.strictEqual(await g.page.locator('#modalOrang a.btn-ws').count(), 0);
    await g.page.keyboard.press('Escape');
    await g.page.fill('#gCari', '');
  });
  await uji('tab Murid: lalai senarai tingkatan dengan bilangan; tekan tingkatan → kelas; tekan kelas → senarai murid', async () => {
    await g.page.click('.tab-modul [data-tab="Murid"]');
    await g.page.waitForSelector('#mSenarai .tkt[data-t]');
    assert.strictEqual(await g.page.textContent('#mBil'), '7 murid');
    assert.deepStrictEqual(await g.page.$$eval('#mSenarai .tkt[data-t]', (x) => x.map((b) => b.querySelector('.nm').textContent + '=' + b.querySelector('.bil').textContent)),
      ['T1=3', 'T2=2', 'T5 [2024]=1', 'TPS=1']);
    assert.strictEqual(await g.page.locator('#mSenarai .kls, #mSenarai .org').count(), 0, 'lalai: tingkatan sahaja');
    await tangkap(g.page, 'warga-05-murid-tingkatan');
    await g.page.locator('#mSenarai .tkt[data-t]', { hasText: 'T1' }).click();
    assert.deepStrictEqual(await g.page.$$eval('#mSenarai .kls', (x) => x.map((b) => b.querySelector('.nm').textContent + '=' + b.querySelector('.bil').textContent)), ['BERLIAN=2', 'DELIMA=1']);
    assert.strictEqual(await g.page.getAttribute('#mSenarai .tkt[data-t][aria-expanded="true"]', 'aria-expanded'), 'true');
    await tangkap(g.page, 'warga-06-murid-kelas');
    await g.page.locator('#mSenarai .kls', { hasText: 'BERLIAN' }).click();
    assert.strictEqual(await g.page.textContent('#mTajuk'), 'T1 BERLIAN');
    assert.deepStrictEqual(await g.page.$$eval('#mSenarai .org .nm', (x) => x.map((b) => b.textContent)), ['AHMAD BIN ALI', 'SITI AISYAH BINTI OMAR']);
  });
  await uji('gambar kecil di kiri nama: daripada lajur gambar, ID DELIMa pada nama fail; tiada gambar → huruf pangkal', async () => {
    for (const id of [AHMAD, SITI]) {
      await g.page.waitForSelector(org('#mSenarai', id) + ' .av img');
      assert.strictEqual(await ekorGambar(g.page, org('#mSenarai', id) + ' .av img'), 'w160');
    }
    const kotak = await g.page.$eval(org('#mSenarai', AHMAD), (b) => { const a = b.querySelector('.av').getBoundingClientRect(), n = b.querySelector('.nm').getBoundingClientRect(); return [a.right <= n.left, Math.round(a.width)]; });
    assert.ok(kotak[0] && kotak[1] >= 36, 'gambar mesti di kiri nama: ' + kotak);
    await tangkap(g.page, 'warga-07-murid-senarai');
    await g.page.click('#btnKembali');
    await g.page.locator('#mSenarai .tkt[data-t]', { hasText: 'T2' }).click();
    await g.page.locator('#mSenarai .kls', { hasText: 'INTAN' }).click();
    await g.page.waitForSelector(org('#mSenarai', '5|NUR IMAN BINTI HASSAN') + ' .av img');
    await g.page.waitForFunction(() => !document.querySelector('#mSenarai .av.memuat'));
    await g.page.waitForTimeout(500);
    assert.strictEqual(await g.page.locator(org('#mSenarai', RAJ) + ' .av img').count(), 0);
    assert.strictEqual(await g.page.textContent(org('#mSenarai', RAJ) + ' .av b'), 'RA');
    await g.page.click('#btnKembali');
  });
  await uji('tekan murid: maklumat Users tanpa lajur sulit, gambar lebih besar; butang APDM mengembang dan menutup', async () => {
    await g.page.locator('#mSenarai .kls', { hasText: 'BERLIAN' }).click();
    const sebelum = panggilan.length;
    await g.page.click(org('#mSenarai', AHMAD));
    await g.page.waitForSelector('#btnApdm');
    assert.strictEqual(await g.page.textContent('#oNama'), 'AHMAD BIN ALI');
    assert.strictEqual(await g.page.textContent('#oSub'), 'T1 · BERLIAN');
    const isi = await g.page.textContent('#oIsi');
    assert.ok(/Dormitri\s*A1/.test(isi) && /130101101231/.test(isi) && /m-1000001@moe-dl\.edu\.my/.test(isi), isi);
    assert.ok(!/PIN|1111|IDMyKusess|MK001|Users_Images/.test(isi), isi);
    await g.page.waitForFunction(() => { const i = document.querySelector('#oGambar img'); return i && atob(i.src.split(',')[1]).slice(-4) === 'w480'; });
    const saiz = await g.page.$eval('#oGambar', (el) => Math.round(el.getBoundingClientRect().width));
    assert.ok(saiz >= 110, 'gambar butiran mesti lebih besar: ' + saiz + 'px');
    assert.strictEqual(await g.page.textContent('#apdmIsi'), '');
    assert.ok(!(await g.page.locator('#btnUbah, #btnPadam').count()));
    // lajur pautan kod QR tidak dipaparkan; kod QR IDMyKusess dijana di sebelah gambar, sama tinggi
    assert.ok(!/QRcodeImgLink|QRmykusess|quickchart/.test(await dilukis(g.page)), 'lajur pautan QR tidak boleh sampai ke pelayar');
    await g.page.waitForSelector('#oQr svg');
    const qr = await g.page.evaluate(() => { const f = document.getElementById('oGambar').getBoundingClientRect(), q = document.getElementById('oQr').getBoundingClientRect();
      return { tinggiSama: Math.abs(f.height - q.height) < 1 && Math.abs(f.top - q.top) < 1, segiEmpat: Math.abs(q.width - q.height) < 1, kanan: q.left >= f.right,
        sama: svgQr('MK001').indexOf('d="' + document.querySelector('#oQr path').getAttribute('d') + '"') > 0, modul: document.querySelector('#oQr svg').getAttribute('viewBox') }; });
    assert.deepStrictEqual(qr, { tinggiSama: true, segiEmpat: true, kanan: true, sama: true, modul: '0 0 25 25' });
    // butang WhatsApp penjaga 1 dan 2 terus di bawah nama (tanpa menekan APDM)
    assert.deepStrictEqual(await g.page.$$eval('#oWs a.btn-ws', (x) => x.map((a) => a.textContent + '→' + a.getAttribute('href').split('?')[0])),
      ['WhatsApp Penjaga 1→https://wa.me/60191112222', 'WhatsApp Penjaga 2→https://wa.me/60123334444']);
    assert.strictEqual(await g.page.getAttribute('#oWs a.btn-ws', 'aria-label'), 'Hantar WhatsApp kepada Penjaga 1 (019-111 2222)');
    const teksPenjaga = 'Assalamualaikum dan salam sejahtera.\n\nSaya HAZLIZA BINTI ABD HALIM, guru SM Sains Kuala Selangor. Saya ingin menghubungi tuan/puan berkenaan AHMAD BIN ALI (Tingkatan 1 BERLIAN).';
    assert.deepStrictEqual(await g.page.$$eval('#oWs a.btn-ws', (x) => x.map((a) => new URL(a.href).searchParams.get('text'))), [teksPenjaga, teksPenjaga]);
    assert.ok(await g.page.$eval('#oWs', (el) => el.getBoundingClientRect().bottom <= document.getElementById('oIsi').getBoundingClientRect().top + 1));
    await tangkap(g.page, 'warga-08-murid-butiran');
    await g.page.click('#btnApdm');
    await g.page.waitForSelector('#apdmIsi .bhg-apdm dl');
    const apdm = await g.page.textContent('#apdmIsi');
    assert.ok(/Maklumat APDM/.test(apdm) && /NAMA BAPA\s*ALI BIN ABU/.test(apdm) && /ISLAM/.test(apdm) && /Jalan Melawati/.test(apdm), apdm);
    assert.strictEqual(await g.page.getAttribute('#btnApdm', 'aria-expanded'), 'true');
    assert.strictEqual(await g.page.getAttribute('#apdmIsi a[href^="tel:"]', 'href'), 'tel:0191111111');
    await tangkap(g.page, 'warga-09-murid-apdm');
    await g.page.click('#btnApdm');
    assert.strictEqual(await g.page.textContent('#apdmIsi'), '');
    assert.strictEqual(await g.page.getAttribute('#btnApdm', 'aria-expanded'), 'false');
    await g.page.click('#btnApdm');
    await g.page.waitForSelector('#apdmIsi .bhg-apdm dl');
    assert.deepStrictEqual(panggilan.slice(sebelum).filter((f) => f === 'apdm' || f === 'butiran'), ['butiran'], 'APDM datang bersama butiran: tiada panggilan kedua');
    await g.page.click('#modalOrang .btn.sekunder:last-child');
  });
  await uji('APDM: butang WhatsApp pada NO. TEL. BIMBIT PENJAGA 1 dan 2 sahaja → wa.me dengan kod negara 60', async () => {
    const ws = (page) => page.$$eval('#apdmIsi .butiran > div', (x) => x.filter((d) => d.querySelector('a.btn-ws')).map((d) =>
      [d.querySelector('dt').textContent, ...[...d.querySelectorAll('a.btn-ws')].map((a) => a.textContent + '→' + a.getAttribute('href').split('?')[0])]));
    const bukaApdm = async (id) => { await g.page.click(org('#mSenarai', id)); await g.page.waitForSelector('#btnApdm'); await g.page.click('#btnApdm'); await g.page.waitForSelector('#apdmIsi .bhg-apdm dl'); };
    await g.page.click('#btnKembali');
    await g.page.locator('#mSenarai .kls', { hasText: 'BERLIAN' }).click();
    await bukaApdm(AHMAD);
    assert.deepStrictEqual(await ws(g.page), [
      ['NO. TEL. BIMBIT PENJAGA 1', 'WhatsApp→https://wa.me/60191112222'],
      ['NO. TEL. BIMBIT PENJAGA 2', 'WhatsApp→https://wa.me/60123334444']]);
    const b = g.page.locator('#apdmIsi a.btn-ws').first();
    assert.deepStrictEqual([await b.getAttribute('target'), await b.getAttribute('rel'), await b.getAttribute('aria-label')], ['_blank', 'noopener noreferrer', 'Hantar WhatsApp kepada 019-111 2222']);
    assert.strictEqual(await g.page.getAttribute('#apdmIsi .dgn-ws a[href^="tel:"]', 'href'), 'tel:0191112222', 'nombor kekal boleh ditekan untuk panggilan');
    assert.ok((await g.page.$$eval('#apdmIsi a.btn-ws', (x) => x.map((a) => new URL(a.href).searchParams.get('text')))).every((x) => /berkenaan AHMAD BIN ALI \(Tingkatan 1 BERLIAN\)\.$/.test(x)), 'butang dalam APDM membawa mesej yang sama');
    assert.strictEqual(await g.page.locator('#oIsi a.btn-ws').count(), 0, 'maklumat Users tiada butang WhatsApp');
    const kotak = await b.evaluate((a) => { const r = a.getBoundingClientRect(), n = a.previousElementSibling.getBoundingClientRect(); return [Math.round(r.height) >= 32, r.left >= n.right, r.right <= a.closest('.kotak').getBoundingClientRect().right]; });
    assert.deepStrictEqual(kotak, [true, true, true]);
    await b.scrollIntoViewIfNeeded();
    await tangkap(g.page, 'warga-23-apdm-whatsapp');
    // tekan butang: tab baharu ke wa.me (dipintas supaya ujian tidak menyentuh internet); Wargaku kekal terbuka
    await g.ctx.route(/^https:\/\/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa</title>' }));
    const [tetingkap] = await Promise.all([g.ctx.waitForEvent('page'), b.click()]);
    await tetingkap.waitForURL(/^https:\/\/wa\.me\/60191112222\?text=Assalamualaikum/);
    await tetingkap.close();
    assert.ok(await nampak(g.page, '#apdmIsi .bhg-apdm'));
    await g.page.click('#modalOrang .btn.sekunder:last-child');
    // sifar di hadapan hilang dalam Sheet → 60 ditambah; "TIADA" → tiada butang
    await bukaApdm(SITI);
    assert.deepStrictEqual(await g.page.$$eval('#oWs a.btn-ws', (x) => x.map((a) => a.textContent + '→' + a.getAttribute('href').split('?')[0])), ['WhatsApp Penjaga 1→https://wa.me/60137778888']);
    assert.ok(!(await nampak(g.page, '#oQr')), 'tiada IDMyKusess → tiada kod QR');
    assert.ok(await g.page.evaluate(() => { const f = document.getElementById('oGambar').getBoundingClientRect(), k = document.querySelector('#modalOrang .kotak').getBoundingClientRect(); return Math.abs((f.left + f.right) / 2 - (k.left + k.right) / 2) < 2; }), 'gambar di tengah apabila tiada QR');
    assert.deepStrictEqual(await ws(g.page), [['NO. TEL. BIMBIT PENJAGA 1', 'WhatsApp→https://wa.me/60137778888']]);
    assert.ok(/NO\. TEL\. BIMBIT PENJAGA 2\s*TIADA/.test(await g.page.textContent('#apdmIsi')));
    await g.page.click('#modalOrang .btn.sekunder:last-child');
    // dua nombor dalam satu sel → satu butang bagi setiap nombor, berlabel nombornya
    await g.page.click('#btnKembali');
    await g.page.locator('#mSenarai .kls', { hasText: 'INTAN' }).click();       // T1 dan T2 masih terbuka dalam pohon
    await bukaApdm(IMAN);
    assert.deepStrictEqual(await ws(g.page), [['NO. TEL. BIMBIT PENJAGA 1', '0195556666→https://wa.me/60195556666', '0127778888→https://wa.me/60127778888']]);
    assert.ok(/berkenaan NUR IMAN BINTI HASSAN \(Tingkatan 2 INTAN\)\.$/.test(await g.page.$eval('#oWs a.btn-ws', (a) => new URL(a.href).searchParams.get('text'))), 'mesej mengikut murid yang dibuka');
    await g.page.click('#modalOrang .btn.sekunder:last-child');
  });
  await uji('murid tanpa rekod APDM: mesej jelas; carian merentas tingkatan; Semua', async () => {
    await g.page.click('#btnKembali');
    await g.page.locator('#mSenarai .kls', { hasText: 'DELIMA' }).click();
    await g.page.waitForSelector(org('#mSenarai', CHONG) + ' .av img');       // gambar dalam subfolder, dipadan dengan No. KP
    await g.page.click(org('#mSenarai', CHONG));
    await g.page.waitForSelector('#btnApdm');
    await g.page.waitForSelector('#oQr svg');
    assert.strictEqual(await g.page.locator('#oWs a').count(), 0, 'tiada rekod APDM → tiada butang WhatsApp');
    await g.page.click('#btnApdm');
    await g.page.waitForSelector('#apdmIsi .bhg-apdm .kosong');
    assert.ok(/tiada|tidak dijumpai/i.test(await g.page.textContent('#apdmIsi')));
    await g.page.click('#modalOrang .btn.sekunder:last-child');
    await g.page.fill('#mCari', 'iman');
    assert.strictEqual(await g.page.textContent('#mTajuk'), 'Carian: iman');
    assert.deepStrictEqual(await g.page.$$eval('#mSenarai .org .nm', (x) => x.map((b) => b.textContent)), ['NUR IMAN BINTI HASSANT2 · INTAN']);
    await g.page.fill('#mCari', '');
    assert.strictEqual(await g.page.textContent('#mTajuk'), 'T1 DELIMA');
    await g.page.click('#btnKembali');
    await g.page.click('#btnSemua');
    assert.strictEqual(await g.page.locator('#mSenarai .org').count(), 7);
    await g.page.click('#btnKembali');
    assert.strictEqual(await g.page.locator('#mSenarai .tkt[data-t]').count(), 4);
  });
  await uji('Panduan guru (tanpa bahagian admin); tiada data disimpan dalam peranti; log keluar mengosongkan skrin', async () => {
    await g.page.click('.tab-modul [data-tab="Panduan"]');
    const pd = await g.page.textContent('#panduanIsi');
    assert.ok(/Panduan Wargaku/.test(pd) && /Kerahsiaan/.test(pd) && /APDM/.test(pd) && !/Untuk admin MyKUSESS/.test(pd));
    await tangkap(g.page, 'warga-10-panduan', true);
    const simpanan = await g.page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage)));
    assert.ok(!/AHMAD|HAMIDAH|BERLIAN|130101/.test(simpanan), simpanan);
    await keluar(g.page);
    assert.ok(!/HAMIDAH|AHMAD BIN ALI|ALI BIN ABU/.test(await dilukis(g.page)), 'data mesti dibuang selepas log keluar');
  });

  /* ---------------- Admin ---------------- */
  console.log('\n== Admin: tambah, ubah, padam, tetapan ==');
  await uji('admin: tab Admin dan butang Tambah kelihatan; lajur sulit dipaparkan bertanda "disorok"; Ubah & Padam ada', async () => {
    await logGoogle(g.page, ADMIN);
    await g.page.waitForSelector('#gSenarai .org');
    for (const sel of ['#tabBtnAdmin', '#btnTambahGuru']) assert.ok(await nampak(g.page, sel), sel);
    assert.ok(/Admin/.test(await g.page.textContent('#subTajuk')));
    await g.page.click(org('#gSenarai', '3|NOR HAMIDAH BINTI AHMAD'));
    await g.page.waitForSelector('#btnUbah');
    const isi = await g.page.textContent('#oIsi');
    assert.ok(/Password\s*disorok\s*rahsia1/.test(isi), isi);
    assert.ok(!(await nampak(g.page, '#oQr')), 'paparan guru tiada kod QR');
    assert.deepStrictEqual(await g.page.$$eval('#oWs a.btn-ws', (x) => x.map((a) => a.textContent)), ['WhatsApp']);
    assert.ok(await nampak(g.page, '#btnPadam'));
    await tangkap(g.page, 'warga-11-admin-guru');
  });
  await uji('admin ubah guru: hanya medan yang diubah ditulis ke UsersGuru', async () => {
    await g.page.click('#btnUbah');
    await g.page.waitForSelector('#modalBorang:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#bTajuk'), 'Ubah guru');
    assert.strictEqual(await g.page.inputValue('#bm3'), 'Guru Fizik');
    await tangkap(g.page, 'warga-12-admin-borang');
    await g.page.fill('#bm3', 'Ketua Panitia Fizik');
    const asal = JSON.stringify(tab('UsersGuru').d[2]);
    await g.page.click('#btnSimpanRekod');
    await tungguMesej(g.page, 'Rekod dikemas kini: NOR HAMIDAH BINTI AHMAD');
    const kini = tab('UsersGuru').d[2];
    assert.strictEqual(kini[3], 'Ketua Panitia Fizik');
    assert.strictEqual(JSON.stringify(kini.map((v, i) => (i === 3 ? 'Guru Fizik' : v))), asal, 'sel lain tidak berubah');
    assert.ok(/Ketua Panitia Fizik/.test(await g.page.textContent(org('#gSenarai', '3|NOR HAMIDAH BINTI AHMAD'))));
  });
  await uji('admin kemas kini gambar guru: Kamera / Galeri dalam borang Ubah → fail baharu dalam folder gambar guru, lajur gambar dikemas kini', async () => {
    const ID_G = '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII', HAZ = '4|HAZLIZA BINTI ABD HALIM';
    const failGuru = () => [...p.drive.fail.values()].filter((f) => f.folder === ID_G && !f.dibuang).map((f) => f.nama);
    const png = path.join(OUT, 'gambar-baharu.png');
    fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8Dwn4GBgYmBgYGBAQAOCAEDcbNKRAAAAABJRU5ErkJggg==', 'base64'));
    await g.page.click(org('#gSenarai', HAZ));
    await g.page.waitForSelector('#btnUbah');
    await g.page.click('#btnUbah');
    await g.page.waitForSelector('#modalBorang:not(.tersembunyi)');
    // medan gambar: pratonton + dua butang; kamera membuka kamera telefon terus (capture), galeri tidak
    assert.deepStrictEqual(await g.page.$$eval('.medan-gambar .mg-butang .btn', (x) => x.map((b) => b.textContent)), ['Kamera', 'Galeri']);
    assert.deepStrictEqual(await g.page.evaluate(() => ['bFailKamera', 'bFailGaleri'].map((id) => { const i = document.getElementById(id); return [i.accept, i.getAttribute('capture')]; })),
      [['image/*', 'environment'], ['image/*', null]]);
    assert.strictEqual(await g.page.textContent('#bPratonton b'), 'HB');
    assert.strictEqual(await g.page.inputValue('#bm5'), '');
    // gambar besar dikecilkan kepada sisi terpanjang 1000 px, JPEG bawah ±315 KB
    const kecil = await g.page.evaluate(async () => {
      const cv = document.createElement('canvas'); cv.width = 3000; cv.height = 2000;
      const c = cv.getContext('2d'); for (let i = 0; i < 400; i++) { c.fillStyle = 'hsl(' + (i * 37 % 360) + ',70%,50%)'; c.fillRect((i * 97) % 3000, (i * 53) % 2000, 300, 200); }
      const g = await sediaGambar(await new Promise((ok) => cv.toBlob(ok, 'image/png')));
      return [g.lebar, g.tinggi, /^data:image\/jpeg;base64,/.test(g.url), g.url.length < 420000, g.b64.length > 1000];
    });
    assert.deepStrictEqual(kecil, [1000, 667, true, true, true]);
    await g.page.setInputFiles('#bFailGaleri', png);
    await g.page.waitForSelector('#bPratonton.baharu img');
    assert.ok(/Gambar baharu dipilih/.test(await g.page.textContent('#bGambarNota')));
    assert.strictEqual(await g.page.isDisabled('#bm5'), true);
    await g.page.click('#btnBuangGambar');
    assert.strictEqual(await g.page.locator('#bPratonton img').count(), 0);
    assert.strictEqual(await g.page.isDisabled('#bm5'), false);
    await g.page.setInputFiles('#bFailKamera', png);
    await g.page.waitForSelector('#bPratonton.baharu img');
    await tangkap(g.page, 'warga-25-admin-gambar');
    const sebelum = failGuru().length, baris = tab('UsersGuru').d[3].slice();
    await g.page.click('#btnSimpanRekod');
    await tungguMesej(g.page, 'Rekod dikemas kini: HAZLIZA BINTI ABD HALIM (gambar baharu disimpan).');
    assert.deepStrictEqual(failGuru().slice(sebelum), ['hazliza@kusess.edu.my.Gambar.100000.jpg']);
    const kini = tab('UsersGuru').d[3];
    assert.strictEqual(kini[5], 'UsersGuru_Images/hazliza@kusess.edu.my.Gambar.100000.jpg');
    assert.deepStrictEqual(kini.map((v, i) => (i === 5 ? '' : v)), baris, 'sel lain tidak berubah');
    const fail = [...p.drive.fail.values()].find((f) => f.nama === 'hazliza@kusess.edu.my.Gambar.100000.jpg');
    assert.deepStrictEqual([fail.jenis, fail.bait[0] & 255, fail.bait[1] & 255], ['image/jpeg', 0xFF, 0xD8]);
    // senarai terus memaparkan gambar baharu
    await g.page.waitForSelector(org('#gSenarai', HAZ) + ' .av img');
    assert.ok(/^data:image\/jpeg/.test(await g.page.getAttribute(org('#gSenarai', HAZ) + ' .av img', 'src')));
  });
  await uji('admin kemas kini gambar murid sahaja (tiada medan lain diubah) → folder gambar murid; hanya simpanGambar dipanggil', async () => {
    const ID_M = '11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou';
    await g.page.click('.tab-modul [data-tab="Murid"]');
    await g.page.waitForSelector('#mSenarai .tkt[data-t]');
    await bukaKelas(g.page, 'T2', 'INTAN');
    await g.page.click(org('#mSenarai', RAJ));
    await g.page.waitForSelector('#btnUbah');
    await g.page.click('#btnUbah');
    await g.page.waitForSelector('.medan-gambar');
    await g.page.setInputFiles('#bFailGaleri', path.join(OUT, 'gambar-baharu.png'));
    await g.page.waitForSelector('#bPratonton.baharu img');
    const mula = panggilan.length;
    await g.page.click('#btnSimpanRekod');
    await tungguMesej(g.page, 'Rekod dikemas kini: RAJ A/L KUMAR (gambar baharu disimpan).');
    assert.deepStrictEqual(panggilan.slice(mula).filter((f) => /simpan|tambah/.test(f)), ['simpanGambar']);
    assert.strictEqual(tab('Users').d[5][7], 'Users_Images/m-1000005@moe-dl.edu.my.Gambar.100000.jpg');
    assert.ok([...p.drive.fail.values()].some((f) => f.folder === ID_M && f.nama === 'm-1000005@moe-dl.edu.my.Gambar.100000.jpg'));
    await g.page.waitForSelector(org('#mSenarai', RAJ) + ' .av img');
    await g.page.click('#btnKembali');
    await g.page.click('.tab-modul [data-tab="Guru"]');
  });
  await uji('admin tambah murid: baris baharu dalam Users, pohon tingkatan dikemas kini', async () => {
    await g.page.click('.tab-modul [data-tab="Murid"]');
    await g.page.waitForSelector('#mSenarai .tkt[data-t]');
    assert.ok(await nampak(g.page, '#btnTambahMurid'));
    await g.page.click('#btnTambahMurid');
    await g.page.waitForSelector('#modalBorang:not(.tersembunyi)');
    assert.strictEqual(await g.page.textContent('#bTajuk'), 'Tambah murid');
    assert.deepStrictEqual(await g.page.$$eval('#bMedan label', (x) => x.map((l) => l.firstChild.textContent)), ['IDMyKusess', 'Nama', 'Tahap/Tgkt', 'Kelas', 'Dormitri', 'Emel', 'No KP', 'Gambar', 'PIN'], 'lajur pautan QR tiada dalam borang');
    await g.page.fill('#bm1', 'ZARA BINTI ZAKI');
    await g.page.fill('#bm2', 'T1');
    await g.page.fill('#bm3', 'DELIMA');
    await g.page.fill('#bm6', '130909101239');
    const sebelum = tab('Users').d.length;
    await g.page.click('#btnSimpanRekod');
    await tungguMesej(g.page, 'Rekod ditambah: ZARA BINTI ZAKI');
    assert.strictEqual(tab('Users').d.length, sebelum + 1);
    const baru = tab('Users').d[sebelum];
    assert.deepStrictEqual([baru[1], baru[2], baru[3], String(baru[6]).replace(/^'/, '')], ['ZARA BINTI ZAKI', 'T1', 'DELIMA', '130909101239']);
    await g.page.waitForFunction(() => document.getElementById('mBil').textContent === '8 murid');
  });
  await uji('admin padam murid: pengesahan dahulu; baris dibuang dan disalin ke tab "Wargaku Dipadam"', async () => {
    await bukaKelas(g.page, 'T1', 'DELIMA');
    const zara = (tab('Users').d.length) + '|ZARA BINTI ZAKI';
    await g.page.click(org('#mSenarai', zara));
    await g.page.waitForSelector('#btnPadam');
    await g.page.click('#btnPadam');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/ZARA BINTI ZAKI/.test(await g.page.textContent('#sahIsi')) && /Wargaku Dipadam/.test(await g.page.textContent('#sahIsi')));
    await tangkap(g.page, 'warga-13-admin-padam');
    const bil = tab('Users').d.length;
    await g.page.click('#sahBatal');
    assert.strictEqual(tab('Users').d.length, bil, 'Batal tidak memadam');
    await g.page.click(org('#mSenarai', zara));
    await g.page.waitForSelector('#btnPadam');
    await g.page.click('#btnPadam');
    await g.page.click('#sahOk');
    await tungguMesej(g.page, 'Rekod dipadam: ZARA BINTI ZAKI');
    assert.strictEqual(tab('Users').d.length, bil - 1);
    assert.ok(!tab('Users').d.some((b) => b[1] === 'ZARA BINTI ZAKI'));
    const dipadam = tab('Wargaku Dipadam').d;
    assert.ok(/ZARA BINTI ZAKI/.test(JSON.stringify(dipadam[dipadam.length - 1])) && JSON.stringify(dipadam[dipadam.length - 1]).indexOf(ADMIN) >= 0);
    await g.page.waitForFunction(() => document.getElementById('mBil').textContent === '7 murid');
  });
  await uji('tab Admin: setiap lajur Semua guru / Admin sahaja / Tidak dipaparkan; ubah "No Telefon" → guru tidak lagi menerimanya; pulih lalai', async () => {
    await g.page.click('.tab-modul [data-tab="Admin"]');
    await g.page.waitForSelector('#aSemak_guru select');
    const pilih = (j, v) => g.page.$$eval('#aSemak_' + j + ' select', (x, v) => x.filter((s) => s.value === v).map((s) => s.dataset.h), v);
    assert.deepStrictEqual([await pilih('guru', 'admin'), await pilih('guru', 'tiada')], [['Password'], []]);
    assert.deepStrictEqual([await pilih('murid', 'admin'), await pilih('murid', 'tiada')], [['IDMyKusess', 'PIN'], ['QRcodeImgLink', 'QRmykusess']]);
    assert.strictEqual(await g.page.inputValue('#aP_murid_tingkatan'), 'Tahap/Tgkt');
    assert.strictEqual(await g.page.inputValue('#aP_murid_kelas'), 'Kelas');
    assert.strictEqual(await g.page.inputValue('#aP_murid_gambar'), 'Gambar');
    assert.strictEqual(await g.page.inputValue('#aP_murid_qr'), 'IDMyKusess');
    assert.deepStrictEqual((await g.page.inputValue('#aFolder')).split('\n'), ['https://drive.google.com/drive/folders/11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou', 'https://drive.google.com/drive/folders/10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII']);
    assert.ok(/belum pernah disimpan/.test(await g.page.textContent('#aMaklumat')));
    await g.page.click('#aLajur details:nth-of-type(2) summary');
    await tangkap(g.page, 'warga-14-admin-tetapan', true);
    await g.page.selectOption('#aSemak_guru select[data-h="No Telefon"]', 'admin');
    assert.ok(/7 lajur · 2 admin sahaja · 0 tidak dipaparkan/.test(await g.page.textContent('#aBil_guru')));
    assert.ok(/11 lajur · 2 admin sahaja · 2 tidak dipaparkan/.test(await g.page.textContent('#aBil_murid')));
    await g.page.click('#btnSimpanTetapan');
    await tungguMesej(g.page, 'Tetapan disimpan');
    assert.ok(/Kali terakhir disimpan: 29 Nov 2026/.test(await g.page.textContent('#aMaklumat')));
    const disimpan = JSON.parse(p.props.get('WG_TETAPAN'));
    assert.deepStrictEqual([disimpan.guru.sorok, disimpan.murid.buang, disimpan.murid.peranan.qr], [['No Telefon', 'Password'], ['QRcodeImgLink', 'QRmykusess'], 'IDMyKusess']);
    const guru = p.panggil(tokenUji(HAZLIZA), 'muatAwal').guru;
    assert.deepStrictEqual(guru.tajuk.map((t) => t.tajuk), ['ID', 'Nama', 'Emel', 'Jawatan', 'Gambar']);
    assert.ok(!/0123456701/.test(JSON.stringify(guru)));
    await g.page.click('#btnPulihLalai');
    await g.page.click('#sahOk');
    await tungguMesej(g.page, 'Tetapan lalai dipulihkan');
    assert.deepStrictEqual(await pilih('guru', 'admin'), ['Password']);
    assert.ok(p.panggil(tokenUji(HAZLIZA), 'muatAwal').guru.tajuk.some((t) => t.tajuk === 'No Telefon'));
    await g.page.click('.tab-modul [data-tab="Panduan"]');
    assert.ok(/Untuk admin MyKUSESS/.test(await g.page.textContent('#panduanIsi')));
  });
  await uji('tiada ralat JavaScript (komputer)', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  /* ---------------- Telefon ---------------- */
  console.log('\n== Telefon (390 px) ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await uji('telefon: amaran, senarai guru, pohon murid, senarai kelas, butiran + APDM muat tanpa limpah', async () => {
    await t.page.goto(asas + '/warga/');
    await t.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tangkap(t.page, 'warga-15-telefon-amaran');
    await logGoogle(t.page, HAMIDAH);
    await t.page.waitForSelector('#gSenarai .org');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    const tabLebar = await t.page.$eval('.tab-modul', (el) => el.scrollWidth <= el.clientWidth + 1);
    assert.ok(tabLebar, 'tab mesti muat pada skrin telefon');
    await tangkap(t.page, 'warga-16-telefon-guru');
    await t.page.click(org('#gSenarai', '4|HAZLIZA BINTI ABD HALIM'));
    await t.page.waitForSelector('#oWs a.btn-ws');
    assert.ok(await t.page.$eval('#oWs a.btn-ws', (a) => a.getBoundingClientRect().height >= 40 && a.getBoundingClientRect().right <= a.closest('.kotak').getBoundingClientRect().right));
    await tangkap(t.page, 'warga-26-telefon-guru-whatsapp');
    await t.page.click('#modalOrang .btn.sekunder:last-child');
    await t.page.click('.tab-modul [data-tab="Murid"]');
    await t.page.waitForSelector('#mSenarai .tkt[data-t]');
    await t.page.locator('#mSenarai .tkt[data-t]', { hasText: 'T1' }).click();
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tangkap(t.page, 'warga-17-telefon-tingkatan');
    await t.page.locator('#mSenarai .kls', { hasText: 'BERLIAN' }).click();
    await t.page.waitForSelector(org('#mSenarai', AHMAD) + ' .av img');
    await t.page.waitForSelector(org('#mSenarai', SITI) + ' .av img');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tangkap(t.page, 'warga-18-telefon-senarai');
    await t.page.click(org('#mSenarai', AHMAD));
    await t.page.waitForSelector('#btnApdm');
    await t.page.waitForSelector('#oGambar img');
    await t.page.waitForSelector('#oQr svg');
    assert.strictEqual(await t.page.locator('#oWs a.btn-ws').count(), 2);
    const atas = await t.page.evaluate(() => { const k = document.querySelector('#modalOrang .kotak').getBoundingClientRect(), r = (id) => document.getElementById(id).getBoundingClientRect();
      return [r('oGambar').left >= k.left, r('oQr').right <= k.right, Math.abs(r('oGambar').height - r('oQr').height) < 1, [...document.querySelectorAll('#oWs a')].every((a) => a.getBoundingClientRect().right <= k.right && a.getBoundingClientRect().height >= 40)]; });
    assert.deepStrictEqual(atas, [true, true, true, true]);
    await tangkap(t.page, 'warga-19-telefon-butiran');
    await t.page.click('#btnApdm');
    await t.page.waitForSelector('#apdmIsi .bhg-apdm dl');
    const kotak = await t.page.$eval('#modalOrang .kotak', (el) => [el.scrollWidth <= el.clientWidth + 1, el.getBoundingClientRect().width <= window.innerWidth]);
    assert.deepStrictEqual(kotak, [true, true]);
    await t.page.$eval('#btnApdm', (el) => el.scrollIntoView({ block: 'start' }));
    await tangkap(t.page, 'warga-20-telefon-apdm');
    assert.strictEqual(await t.page.locator('#apdmIsi a.btn-ws').count(), 2);
    await t.page.locator('#apdmIsi a.btn-ws').last().scrollIntoViewIfNeeded();
    const muat = await t.page.$$eval('#apdmIsi a.btn-ws', (x) => x.every((a) => a.getBoundingClientRect().right <= a.closest('.kotak').getBoundingClientRect().right));
    assert.ok(muat, 'butang WhatsApp mesti muat dalam kotak');
    assert.deepStrictEqual(await t.page.$eval('#modalOrang .kotak', (el) => el.scrollWidth <= el.clientWidth + 1), true);
    await tangkap(t.page, 'warga-24-telefon-whatsapp');
    // butang tutup (x) terapung: kekal kelihatan di penjuru atas kanan walaupun maklumat APDM ditatal ke bawah
    const kedudukanX = () => t.page.evaluate(() => { const k = document.querySelector('#modalOrang .kotak').getBoundingClientRect(), b = document.getElementById('btnTutupX').getBoundingClientRect();
      return { tatal: Math.round(document.querySelector('#modalOrang .kotak').scrollTop), atas: Math.round(b.top - k.top), kanan: Math.round(k.right - b.right), saiz: [Math.round(b.width), Math.round(b.height)],
        dalamSkrin: b.top >= 0 && b.bottom <= window.innerHeight, teratas: document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('#btnTutupX') !== null }; });
    await t.page.$eval('#modalOrang .kotak', (el) => { el.scrollTop = el.scrollHeight; });
    const bawah = await kedudukanX();
    assert.ok(bawah.tatal > 150, 'kandungan mesti cukup panjang untuk ditatal: ' + bawah.tatal);
    assert.deepStrictEqual([bawah.atas, bawah.kanan, bawah.saiz, bawah.dalamSkrin, bawah.teratas], [8, 4, [44, 44], true, true]);
    await tangkap(t.page, 'warga-27-telefon-tutup-terapung');
    await t.page.click('#btnTutupX');
    assert.ok(!(await nampak(t.page, '#modalOrang')));
    // dibuka semula: paparan bermula dari atas dan butang x tidak menutup gambar / kod QR
    await t.page.click(org('#mSenarai', AHMAD));
    await t.page.waitForSelector('#oQr svg');
    const atasSemula = await t.page.evaluate(() => { const b = document.getElementById('btnTutupX').getBoundingClientRect(), q = document.querySelector('#oQr svg').getBoundingClientRect();
      return [document.querySelector('#modalOrang .kotak').scrollTop, b.left >= q.right || b.bottom <= q.top]; });
    assert.deepStrictEqual(atasSemula, [0, true]);
    await t.page.click('#btnTutupX');
    await keluar(t.page);
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin Wargaku ==');
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin Wargaku → popup penerangan → Masuk membuka /warga/ dalam tab yang sama; tanpa log masuk hanya amaran', async () => {
    await m.page.goto(asas + '/');
    await m.page.waitForSelector('.role-card');
    await m.page.locator('.role-card', { hasText: 'Wargaku' }).click();
    assert.ok(/Untuk guru SM Sains Kuala Selangor sahaja/.test(await m.page.textContent('.pw-kad .pw-penerangan')));
    const masuk = m.page.locator('.pw-kad a.btn-masuk');
    assert.strictEqual(await masuk.getAttribute('href'), 'warga/'); assert.strictEqual(await masuk.getAttribute('target'), null);
    await m.page.waitForTimeout(450);
    await tangkap(m.page, 'warga-21-portal-jubin');
    await masuk.click();
    await m.page.waitForURL('**/warga/');
    await m.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.ok(await nampak(m.page, '#amaranAwam'));
    await m.page.click('header a[href="/"]');
    await m.page.waitForSelector('.role-card');
    await tangkap(m.page, 'warga-22-portal-utama');
  });
  await uji('tiada ralat JavaScript (portal)', async () => assert.deepStrictEqual(m.ralat, []));
  await m.ctx.close();

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
