/* Ujian hujung-ke-hujung e-Booking: pelayar sebenar (Edge/Chrome) + antara muka sebenar (public/ebooking/index.html)
 * + API sebenar (Ebooking.gs) di atas Google Sheet & Firebase Auth tiruan. Jam pelayan ditetapkan (Isnin 16 Nov 2026,
 * 10:00 pagi) supaya had tarikh boleh diuji. Guna: cd tests && npm install && node ebooking/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { muatPelayan, isiData, TAB } = require('./mock-gas');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const HAMIDAH = 'g-10000001@moe-dl.edu.my', SALIZA = 'g-10000003@moe-dl.edu.my', LUAR = 'g-99999999@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const KOMP1 = 'MAKMAL KOMPUTER 1';

let lulus = 0; const gagalList = [];
let hal = null;          // halaman yang sedang diuji: mesej pada skrin dicetak apabila ujian gagal
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) {
    gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 4).join('\n      '));
    if (hal) console.log('      [mesej pada skrin] ' + await hal.evaluate(() => document.getElementById('mesej').className + ' | ' + document.getElementById('mesej').textContent).catch(() => '?'));
  }
}

(async () => {
  /* ---- data: jam pelayan Isnin 16 Nov 2026, 10:00 pagi; admin MyKUSESS juga guru dalam UsersGuru ---- */
  const p = muatPelayan();
  const sh = isiData(p, { adminGuru: true });
  p.jam = '2026-11-16 10:00:00';
  const tarikhBaris = (b) => p.nilai('teksTarikh_')(b[4]);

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
    if (url.pathname.startsWith('/__pdfjs/')) {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'build', path.basename(url.pathname))));
      return;
    }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    if (fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/ebooking/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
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
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    return { ctx, page, ralat };
  }
  const nampak = (page, sel) => page.locator(sel).isVisible();
  /** Buka PDF yang dijana dengan pdf.js: bilangan halaman, teks setiap halaman, dan tangkapan skrin semua halaman. */
  async function lakarPdf(failPdf, namaPng) {
    const k = await konteks({ viewport: { width: 880, height: 1200 } });
    await k.page.goto(asas + '/__kosong');
    await k.page.addScriptTag({ url: asas + '/__pdfjs/pdf.js' });
    const hasil = await k.page.evaluate(async (b64) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/__pdfjs/pdf.worker.js';
      const pdf = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise;
      const teks = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const hal = await pdf.getPage(i), vp = hal.getViewport({ scale: 1.45 });
        const cv = document.createElement('canvas');
        cv.width = vp.width; cv.height = vp.height; cv.style.cssText = 'display:block;margin:0 0 8px;background:#fff';
        document.body.appendChild(cv);
        await hal.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        teks.push((await hal.getTextContent()).items.map((x) => x.str).join(' ').replace(/\s+/g, ' '));
      }
      return { halaman: pdf.numPages, teks };
    }, fs.readFileSync(failPdf).toString('base64'));
    await k.page.screenshot({ path: path.join(OUT, namaPng + '.png'), fullPage: true });
    await k.ctx.close();
    return hasil;
  }
  /** Tekan butang yang memuat turun fail; simpan ke tests/out dan pulangkan laluannya. */
  async function muatTurun(page, sel) {
    const [muat] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
    const ke = path.join(OUT, muat.suggestedFilename());
    await muat.saveAs(ke);
    return { nama: muat.suggestedFilename(), laluan: ke };
  }
  async function logGoogle(page, emel, sel) {
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click(sel || '#btnLogMasuk');
  }
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const barisAkhir = () => sh.d[sh.d.length - 1];
  const teks = (page, sel) => page.textContent(sel);
  const tiadaLimpah = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  /** Isi butiran kelas dalam borang. */
  async function isiKelas(page, ting, kelas, subjek, tujuan) {
    await page.click('#f_tingkatan button[data-v="' + ting + '"]');
    await page.click('#f_kelas button[data-v="' + kelas + '"]');
    await page.selectOption('#fSubjek', subjek);
    await page.click('#f_tujuan button[data-v="' + tujuan + '"]');
  }
  /** Pilih masa melalui grid waktu (tekan waktu mula, kemudian waktu akhir) dan guna. */
  async function pilihWaktu(page, dari, hingga) {
    await page.click('#fMasa');
    await page.waitForSelector('#modalWaktu:not(.tersembunyi)');
    await page.click('#wGrid button[data-w="' + dari + '"]');
    if (hingga) await page.click('#wGrid button[data-w="' + hingga + '"]');
    await page.click('#wOk');
    await page.waitForSelector('#modalWaktu.tersembunyi', { state: 'attached' });
  }

  /* ---------------- Guru (komputer) ---------------- */
  console.log('\n== Akses & senarai bilik ==');
  const g = await konteks({ viewport: { width: 1000, height: 900 } });
  hal = g.page;
  await uji('halaman dibuka: skrin log masuk, ikon rumah ke MyKUSESS, tiada data dimuat', async () => {
    await g.page.goto(asas + '/ebooking/');
    await g.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    assert.ok(!(await nampak(g.page, '#vApp')) && !(await nampak(g.page, '#btnKeluar')));
    assert.strictEqual(await g.page.getAttribute('header a.btn-h', 'href'), '/');
    assert.deepStrictEqual(panggilan, []);
  });
  await uji('bukan guru UsersGuru: AMARAN dipaparkan, tiada tab / senarai / borang, hanya muatAwal dipanggil', async () => {
    await logGoogle(g.page, LUAR);
    await g.page.waitForSelector('#vTiada:not(.tersembunyi)');
    const t = await teks(g.page, '#tiadaTeks');
    assert.ok(/^AMARAN: Akaun ini tiada dalam senarai guru SM Sains Kuala Selangor/.test(t) && /e-Booking hanya untuk kegunaan guru sekolah ini/.test(t));
    assert.ok((await teks(g.page, '#tiadaEmel')).includes(LUAR));
    assert.ok(!(await nampak(g.page, '#vApp')) && !(await nampak(g.page, '#btnCubaLagi')));
    assert.deepStrictEqual(panggilan, ['muatAwal']);
    await tangkap(g.page, 'ebooking-01-amaran-bukan-guru');
  });
  await uji('guru: paparan lalai = senarai bilik MINGGU semasa dengan bilangan tempahan, tanpa panggilan kedua ke pelayan', async () => {
    await logGoogle(g.page, HAMIDAH, '#vTiada .btn');
    await g.page.waitForSelector('#vApp:not(.tersembunyi)');
    await g.page.waitForSelector('#senarai .bilik-baris');
    assert.ok(await nampak(g.page, '#tabSenarai')); assert.ok(!(await nampak(g.page, '#tabBtnAdmin')));
    assert.strictEqual(await teks(g.page, '#labelTempoh'), '16 Nov – 22 Nov 2026'); assert.strictEqual(await teks(g.page, '#labelTempohKecil'), 'Minggu ini');
    assert.ok(await g.page.locator('#segTempoh [data-mod="minggu"]').evaluate((b) => b.classList.contains('on')));
    assert.deepStrictEqual((await g.page.locator('#statSenarai b').allTextContents()).map(Number), [7, 4, 3]);
    const baris = await g.page.locator('#senarai .bilik-baris').evaluateAll((els) => els.map((b) => [b.dataset.bilik, b.querySelector('.bil').textContent, b.classList.contains('tiada')]));
    assert.deepStrictEqual(baris.slice(0, 3), [['', '7', false], ['makmal komputer 1', '4', false], ['bilik kuliah', '1', false]]);
    assert.ok(baris.some((b) => b[0] === 'bilik bahasa' && b[1] === '0' && b[2]) && baris.some((b) => b[0] === 'surau' && b[1] === '0'));
    assert.strictEqual(baris.filter((b) => /makmal komputer 1/.test(b[0])).length, 1);          // ejaan huruf kecil dalam rekod = bilik yang sama
    assert.ok(/NOR HAMIDAH BINTI AHMAD/.test(await teks(g.page, '#subTajuk')));
    assert.deepStrictEqual(panggilan, ['muatAwal', 'muatAwal']);
    await tangkap(g.page, 'ebooking-02-senarai-bilik');
  });
  await uji('tekan bilik → tempahan mengikut tarikh: nama guru, masa mula & tamat; tempahan guru lain tiada butang Ubah / Padam', async () => {
    await g.page.click('#senarai .bilik-baris[data-bilik="makmal komputer 1"]');
    assert.strictEqual(await teks(g.page, '#namaBilik'), KOMP1);
    assert.deepStrictEqual(await g.page.locator('#senarai .kump-tajuk span:first-child').allTextContents(), ['Isnin, 16 Nov 2026', 'Rabu, 18 Nov 2026']);
    assert.ok(/Hari ini/.test(await g.page.locator('#senarai .kump-tajuk').first().textContent()));
    const tp = await g.page.locator('#senarai .tp').evaluateAll((els) => els.map((b) => [b.querySelector('.ms').firstChild.textContent, b.querySelector('.nm').textContent, b.querySelector('.bt').textContent]));
    assert.deepStrictEqual(tp, [['08:30–10:30', 'HAZLIZA BINTI ABD HALIM', '5 INTAN · SAINS KOMPUTER'], ['10:30–12:30', 'HAZLIZA BINTI ABD HALIM', '5 DELIMA · SAINS KOMPUTER'],
      ['14:00–15:00', 'MUHAMMAD KAMAL BIN SALMI', '2 MUTIARA · ASAS SAINS KOMPUTER'], ['07:30–08:30', 'SALIZA BINTI ABDUL GHANI', '1 BERLIAN · ASAS SAINS KOMPUTER']]);
    await tangkap(g.page, 'ebooking-03-tempahan-bilik');
    await g.page.locator('#senarai .tp').first().click();
    await g.page.waitForSelector('#modalRekod:not(.tersembunyi)');
    const butiran = await teks(g.page, '#mrButiran');
    assert.ok(/HAZLIZA BINTI ABD HALIM/.test(butiran) && /08:30 – 10:30 \(2 jam\)/.test(butiran) && /5 INTAN/.test(butiran) && /Amali/.test(butiran));
    assert.strictEqual(await g.page.locator('#mrTindakan button').count(), 0);
    await g.page.click('#modalRekod .btn.sekunder');
    await g.page.click('#btnKembaliBilik');
    await g.page.waitForSelector('#senarai .bilik-baris');
  });
  await uji('"Semua": semua tempahan dengan nama bilik; tempahan sendiri ditanda; Bulan memuat tempoh baharu dari pelayan', async () => {
    await g.page.click('#senarai .bilik-baris.semua');
    assert.strictEqual(await g.page.locator('#senarai .tp').count(), 7);
    const saya = g.page.locator('#senarai .tp.milik');
    assert.strictEqual(await saya.count(), 1);
    assert.ok(/NOR HAMIDAH BINTI AHMAD\s*Saya/.test(await saya.locator('.nm').textContent()) && /^BILIK KULIAH · TK TANPA KELAS/.test(await saya.locator('.bt').textContent()));
    assert.ok(/semak masa/.test(await g.page.locator('#senarai .tp', { hasText: 'DEWAN PRIMA' }).textContent()));      // masa tamat sebelum mula dalam rekod
    await g.page.click('#segTempoh [data-mod="bulan"]');
    await g.page.waitForFunction(() => document.getElementById('labelTempoh').textContent === 'November 2026' && document.querySelectorAll('#senarai .tp').length === 8);
    assert.strictEqual(panggilan[panggilan.length - 1], 'senarai');
    await g.page.click('#btnKembaliBilik');
    await g.page.click('#segTempoh [data-mod="minggu"]');
  });

  console.log('\n== Tempah ==');
  await uji('borang padat: nama automatik (tiada Tukar untuk guru), butang tarikh hari ini hingga +2 hari, slot sedia ada dipaparkan', async () => {
    await g.page.click('.tab-modul [data-tab="Tempah"]');
    assert.strictEqual(await teks(g.page, '#fNamaPapar'), 'NOR HAMIDAH BINTI AHMAD');
    assert.strictEqual(await g.page.locator('#btnTukarNama, #fNama').count(), 0);
    assert.deepStrictEqual(await g.page.locator('#fTarikhButang button b').allTextContents(), ['Hari ini', 'Esok', 'Rabu']);
    assert.deepStrictEqual(await g.page.locator('#fTarikhButang button').evaluateAll((els) => els.map((b) => b.dataset.tarikh)), ['2026-11-16', '2026-11-17', '2026-11-18']);
    assert.strictEqual(await g.page.locator('#fTarikh').count(), 0);
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#mesej.ralat');
    assert.strictEqual(await teks(g.page, '#mesej'), 'Pilih bilik.');
    await g.page.selectOption('#fBilik', KOMP1);
    await g.page.waitForSelector('#fSedia .slot');
    assert.deepStrictEqual(await g.page.locator('#fSedia .slot b').allTextContents(), ['08:30–10:30', '10:30–12:30', '14:00–15:00']);
  });
  await uji('pemilih masa: waktu ke-1 hingga ke-16; waktu yang sudah ditempah berjalur dan tidak boleh dipilih', async () => {
    await g.page.click('#fMasa');
    await g.page.waitForSelector('#modalWaktu:not(.tersembunyi)');
    assert.strictEqual(await g.page.locator('#wGrid button').count(), 16);
    assert.deepStrictEqual(await g.page.locator('#wGrid button.penuh').evaluateAll((els) => els.map((b) => +b.dataset.w)), [3, 4, 5, 6, 7, 8, 9, 10, 13, 14]);
    assert.strictEqual(await g.page.locator('#wOk').isDisabled(), true);
    await g.page.click('#wGrid button[data-w="3"]', { force: true });          // aria-disabled: Playwright tidak menekannya tanpa paksaan; pengguna boleh
    assert.ok(/Waktu ke-3 sudah ditempah oleh HAZLIZA BINTI ABD HALIM \(08:30–10:30\)/.test(await teks(g.page, '#wRingkas')));
    await g.page.click('#wGrid button[data-w="1"]');
    assert.ok(/^Waktu ke-1 · 07:30 – 08:00 · 30 minit/.test(await teks(g.page, '#wRingkas')));
    await g.page.click('#wGrid button[data-w="2"]');
    assert.strictEqual(await teks(g.page, '#wRingkas'), 'Waktu ke-1 hingga ke-2 · 07:30 – 08:30 · 1 jam');
    assert.deepStrictEqual([await g.page.inputValue('#wMula'), await g.page.inputValue('#wTamat')], ['07:30', '08:30']);
    assert.deepStrictEqual(await g.page.locator('#wGrid button.hujung').evaluateAll((els) => els.map((b) => +b.dataset.w)), [1, 2]);
    await tangkap(g.page, 'ebooking-04-pemilih-masa');
  });
  await uji('subjek bahasa asing: nama Melayu dipaparkan mengikut abjad, nilai asal (tulisan AppSheet) kekal dihantar; analisis menggabungkan kedua-dua ejaan', async () => {
    const r = await g.page.evaluate(() => {
      const asal = [T.pilihan.subjek, B.subjek];
      T.pilihan.subjek = ['BAHASA MELAYU', 'BIOLOGI', 'SEJARAH', 'اللُّغَةُ الْعَرَبِيَّةُ', '한국어', '日本語', 'Deutsch', 'TANPA KELAS/TIDAK BERKAITAN'];
      B.subjek = '日本語'; lukisBorang();
      const o = [...document.querySelectorAll('#fSubjek option')].slice(1).map((x) => x.textContent), s = document.getElementById('fSubjek'), dipilih = [s.value, s.selectedOptions[0].textContent];
      [T.pilihan.subjek, B.subjek] = asal; lukisBorang();
      const d = { bilik: ['M'], guru: ['G'], tingkatan: ['4'], kelas: ['NILAM'], subjek: ['日本語', 'BAHASA JEPUN'], tujuan: ['T'], baris: [[0, 0, '2026-12-01', 510, 540, 0, 0, 0, 0], [0, 0, '2026-12-01', 540, 570, 0, 0, 1, 0]] };
      return [o, dipilih, kiraAnalisis(d, '2026-01-01', '2026-12-31').subjek.map((x) => [x.nama, x.bil]), kelasTeks({ tingkatan: '4', kelas: 'NILAM', subjek: '한국어' }), namaSubjek('中文'), namaSubjek('Français'), namaSubjek('FIZIK')];
    });
    assert.deepStrictEqual(r, [['BAHASA ARAB', 'BAHASA JEPUN', 'BAHASA JERMAN', 'BAHASA KOREA', 'BAHASA MELAYU', 'BIOLOGI', 'SEJARAH', 'TANPA KELAS/TIDAK BERKAITAN'],
      ['日本語', 'BAHASA JEPUN'], [['BAHASA JEPUN', 2]], '4 NILAM · BAHASA KOREA', 'BAHASA CINA', 'BAHASA PERANCIS', 'FIZIK']);
  });
  await uji('jadual 2027: pemilih masa mengikut tarikh (waktu 0 hingga 16; Isnin berbeza); analisis memadankan setiap tempahan dengan jadual tarikhnya', async () => {
    const r = await g.page.evaluate(() => {
      const asal = [B.tarikh, B.mula, B.tamat, W], out = [], butang = () => [...document.querySelectorAll('#wGrid button')].map((b) => b.textContent);
      for (const t of ['2027-01-04', '2027-01-05']) {
        B.tarikh = t; W = { mula: null, tamat: null, langkah: 0, x: 0 };
        lukisWaktu(); const x = butang();
        pilihWaktu(0); const satu = keJam(W.mula) + '–' + keJam(W.tamat); pilihWaktu(2);
        out.push([x.length, x[0], x[3], x[16], satu, keJam(W.mula) + '–' + keJam(W.tamat)]);
      }
      [B.tarikh, B.mula, B.tamat, W] = asal; lukisWaktu();
      const d = { bilik: ['M'], guru: ['G'], tingkatan: ['4'], kelas: ['NILAM'], subjek: ['S'], tujuan: ['T'],
        baris: [[0, 0, '2027-01-04', 540, 570, 0, 0, 0, 0], [0, 0, '2027-01-05', 525, 555, 0, 0, 0, 0], [0, 0, '2026-12-01', 510, 540, 0, 0, 0, 0]] };       // ketiga-tiganya tepat waktu ke-3
      const k = kiraAnalisis(d, '2026-01-01', '2027-12-31');
      return [out, k.waktu, k.wAwal, k.luarWaktu, kiraAnalisis(d, '2026-01-01', '2026-12-31').wAwal];
    });
    assert.deepStrictEqual(r[0], [[17, '007:30–08:00', '309:00–09:30', '1616:00–16:30', '07:30–08:00', '07:30–09:00'],
      [17, '007:30–07:45', '308:45–09:15', '1615:45–16:15', '07:30–07:45', '07:30–08:45']]);
    assert.deepStrictEqual(r.slice(1), [[0, 0, 0, 3].concat(Array(13).fill(0)), 0, 0, 1]);
  });
  await uji('had 2 jam dan pertindihan disemak dalam pemilih; masa boleh ditaip sendiri untuk penggunaan di luar waktu PdPc', async () => {
    await g.page.click('#wGrid button[data-w="11"]'); await g.page.click('#wGrid button[data-w="15"]');          // 12:30–15:30 = 3 jam
    assert.ok(/Tempoh tempahan terlalu lama \(3 jam\)\. Maksimum satu tempahan ialah 2 jam sahaja/.test(await teks(g.page, '#wRingkas')));
    assert.strictEqual(await g.page.locator('#wOk').isDisabled(), true);
    await g.page.fill('#wMula', '14:30'); await g.page.fill('#wTamat', '15:30');
    assert.ok(/MAKMAL KOMPUTER 1 sudah ditempah oleh MUHAMMAD KAMAL BIN SALMI pada 14:00–15:00/.test(await teks(g.page, '#wRingkas')));
    assert.strictEqual(await g.page.locator('#wOk').isDisabled(), true);
    await g.page.fill('#wMula', '17:00'); await g.page.fill('#wTamat', '16:00');
    assert.ok(/Masa tamat mesti selepas masa mula/.test(await teks(g.page, '#wRingkas')));
    await g.page.fill('#wMula', '16:15'); await g.page.fill('#wTamat', '17:45');
    assert.strictEqual(await teks(g.page, '#wRingkas'), '16:15 – 17:45 · 1 jam 30 minit');
    await g.page.click('#wOk');
    assert.strictEqual(await teks(g.page, '#fMasaTeks'), '16:15 – 17:45'); assert.strictEqual(await teks(g.page, '#fMasaTempoh'), '1 jam 30 minit');
    assert.ok(!(await nampak(g.page, '#bannerHad')));
  });
  await uji('Kelas: hanya pilihan asas dipaparkan dan lebih daripada satu boleh dipilih; "TANPA KELAS" tidak digabungkan', async () => {
    const pilihan = () => g.page.locator('#f_kelas button.on').allTextContents();
    assert.deepStrictEqual(await g.page.locator('#f_kelas button').allTextContents(), ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM', 'TANPA KELAS']);
    await g.page.click('#f_kelas button[data-v="INTAN"]'); await g.page.click('#f_kelas button[data-v="BERLIAN"]'); await g.page.click('#f_kelas button[data-v="DELIMA"]');
    assert.deepStrictEqual(await pilihan(), ['BERLIAN', 'DELIMA', 'INTAN']);
    assert.strictEqual(await teks(g.page, '#fKelasBil'), '3 kelas');
    await g.page.click('#f_kelas button[data-v="DELIMA"]');                       // tekan sekali lagi = buang
    assert.deepStrictEqual(await pilihan(), ['BERLIAN', 'INTAN']);
    await g.page.click('#f_kelas button[data-v="TANPA KELAS"]');
    assert.deepStrictEqual(await pilihan(), ['TANPA KELAS']); assert.ok(!(await nampak(g.page, '#fKelasBil')));
    await g.page.click('#f_kelas button[data-v="BERLIAN"]');
    assert.deepStrictEqual(await pilihan(), ['BERLIAN']);
    await g.page.click('#f_kelas button[data-v="BERLIAN"]');
    assert.deepStrictEqual(await pilihan(), []);
    await g.page.click('#btnHantar');
    await g.page.waitForFunction(() => document.getElementById('mesej').textContent === 'Pilih Tingkatan.');
  });
  await uji('hantar: tempahan disimpan dalam DataBooking dan dipaparkan dalam senarai bilik itu sebagai tempahan sendiri', async () => {
    await isiKelas(g.page, '4', 'NILAM', 'FIZIK', 'KELAS FORMAL PDPC');
    await g.page.click('#f_kelas button[data-v="BERLIAN"]');                      // dua kelas: BERLIAN dan NILAM
    await g.page.fill('#fNota', 'Kelas tambahan');
    await tangkap(g.page, 'ebooking-05-borang', true);
    const n = sh.d.length;
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#mesej.ok');
    assert.strictEqual(await teks(g.page, '#mesej'), 'Tempahan berjaya: MAKMAL KOMPUTER 1, 16 Nov 2026, 16:15–17:45.');
    assert.strictEqual(sh.d.length, n + 1);
    const b = barisAkhir();
    assert.ok(/^[0-9a-f]{8}$/.test(b[0]));
    assert.deepStrictEqual([b[2], b[3], tarikhBaris(b), b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12]],
      ['NOR HAMIDAH BINTI AHMAD', KOMP1, '2026-11-16', '16:15:00', '17:45:00', '4', 'BERLIAN , NILAM', 'FIZIK', 'KELAS FORMAL PDPC', 'Kelas tambahan', '1:30:00']);
    await g.page.waitForSelector('#tabSenarai:not(.tersembunyi) #namaBilik');
    assert.strictEqual(await teks(g.page, '#namaBilik'), KOMP1);
    const saya = g.page.locator('#senarai .tp.milik');
    assert.strictEqual(await saya.count(), 1); assert.ok(/16:15–17:45/.test(await saya.textContent()));
    assert.strictEqual(await saya.locator('.bt').textContent(), '4 BERLIAN, NILAM · FIZIK');
    await tangkap(g.page, 'ebooking-06-selepas-tempah');
  });
  await uji('guru lain menempah slot yang sama dahulu: pelayan menolak dengan amaran, borang kekal dan slot baharu dipaparkan', async () => {
    await g.page.click('.tab-modul [data-tab="Tempah"]');
    await g.page.selectOption('#fBilik', 'BILIK BAHASA');
    await g.page.waitForSelector('#fSedia.lapang');
    sh.d.push(['9a9a9a9a', '11/16/2026 10:00:30', 'SALIZA BINTI ABDUL GHANI', 'BILIK BAHASA', '11/16/2026', '11:00:00 AM', '12:00:00 PM', 3, 'INTAN', 'BAHASA MELAYU', 'KELAS FORMAL PDPC', '', '1:00:00']);
    await pilihWaktu(g.page, 8, 9);                                              // 11:00–12:00
    await isiKelas(g.page, '4', 'NILAM', 'FIZIK', 'KELAS FORMAL PDPC');
    const n = sh.d.length;
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#mesej.ralat');
    assert.strictEqual(await teks(g.page, '#mesej'), 'BILIK BAHASA sudah ditempah oleh SALIZA BINTI ABDUL GHANI pada 16 Nov 2026, 11:00–12:00. Pilih masa atau bilik lain.');
    assert.strictEqual(sh.d.length, n);
    await g.page.waitForSelector('#fSedia .slot');
    assert.ok(await nampak(g.page, '#bannerHad')); assert.ok(/sudah ditempah oleh SALIZA/.test(await teks(g.page, '#teksHad')));
    assert.strictEqual(await teks(g.page, '#fMasaTeks'), '11:00 – 12:00'); assert.strictEqual(await g.page.inputValue('#fBilik'), 'BILIK BAHASA');
    await pilihWaktu(g.page, 12);                                                // 13:00–14:00 (waktu ke-12 = 1 jam)
    assert.ok(!(await nampak(g.page, '#bannerHad')));
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#mesej.ok');
    assert.strictEqual(await teks(g.page, '#mesej'), 'Tempahan berjaya: BILIK BAHASA, 16 Nov 2026, 13:00–14:00.');
  });

  console.log('\n== Rekod Saya: ubah, padam, PDF ==');
  await uji('Rekod Saya lalai = minggu ini: tempahan sendiri sahaja; Semasa dan Tahun', async () => {
    await g.page.click('.tab-modul [data-tab="RekodSaya"]');
    await g.page.waitForSelector('#rsSenarai .tp');
    assert.ok(await g.page.locator('#segRekod [data-mod="minggu"]').evaluate((b) => b.classList.contains('on')));
    assert.strictEqual(await teks(g.page, '#rsLabel'), '16 Nov – 22 Nov 2026');
    assert.deepStrictEqual((await g.page.locator('#rsStat b').allTextContents()).map(Number), [3, 3.5, 3]);
    assert.deepStrictEqual(await g.page.locator('#rsSenarai .tp .nm').allTextContents(), ['BILIK BAHASA', KOMP1, 'BILIK KULIAH']);
    await tangkap(g.page, 'ebooking-07-rekod-saya');
    await g.page.click('#segRekod [data-mod="semasa"]');
    await g.page.waitForFunction(() => document.getElementById('rsLabel').textContent === 'Tempahan semasa' && document.querySelectorAll('#rsSenarai .tp').length === 3);
    assert.strictEqual(await g.page.locator('#rsKiri').evaluate((b) => getComputedStyle(b).visibility), 'hidden');
    await g.page.click('#segRekod [data-mod="tahun"]');
    await g.page.waitForFunction(() => document.getElementById('rsLabel').textContent === 'Tahun 2026' && !!document.querySelector('#rsCarta .lajur'));
    await g.page.click('#rsKiri');
    await g.page.waitForFunction(() => document.getElementById('rsLabel').textContent === 'Tahun 2025' && document.querySelectorAll('#rsSenarai .tp').length === 1);
    assert.ok(/MAKMAL BESTARI \(C\)/.test(await teks(g.page, '#rsSenarai')));
    await g.page.click('#rsKanan');
    await g.page.waitForFunction(() => document.querySelectorAll('#rsSenarai .tp').length === 3);
  });
  await uji('Simpan PDF Rekod Saya (tahun): fail dimuat turun dan mengandungi senarai tempahan', async () => {
    const f = await muatTurun(g.page, '#btnPdfRekod');
    assert.ok(fs.readFileSync(f.laluan).includes('/BaseFont /Poppins'), 'PDF tidak membenamkan fon Poppins');          // fon PDF = fon antara muka
    assert.strictEqual(f.nama, 'Tempahan-Saya-2026-NOR-HAMIDAH-BINTI-AHMAD.pdf');
    const pdf = await lakarPdf(f.laluan, 'ebooking-08-pdf-rekod-saya');
    assert.strictEqual(pdf.halaman, 1);
    const t = pdf.teks.join(' ');
    ['REKOD TEMPAHAN BILIK KHAS', 'NOR HAMIDAH BINTI AHMAD', 'Tahun 2026', 'BILIK KULIAH', 'MAKMAL KOMPUTER 1', '16:15-17:45', '13:00-14:00', 'Halaman 1 / 1'].forEach((s) => assert.ok(t.includes(s), s));
    await g.page.click('#segRekod [data-mod="minggu"]');
    await g.page.waitForFunction(() => document.getElementById('rsLabel').textContent === '16 Nov – 22 Nov 2026');
  });
  await uji('ubah tempahan sendiri: borang yang sama, penempah dikunci, hanya butiran yang berubah ditulis', async () => {
    await g.page.locator('#rsSenarai .tp', { hasText: 'BILIK KULIAH' }).click();
    await g.page.waitForSelector('#modalRekod:not(.tersembunyi)');
    assert.deepStrictEqual(await g.page.locator('#mrTindakan button').allTextContents(), ['Ubah tempahan', 'Padam tempahan']);
    await g.page.click('#btnUbah');
    await g.page.waitForSelector('#tabTempah:not(.tersembunyi)');
    assert.strictEqual(await teks(g.page, '#tajukBorang'), 'Ubah tempahan'); assert.strictEqual(await teks(g.page, '#btnHantarTeks'), 'Simpan perubahan');
    assert.strictEqual(await g.page.inputValue('#fBilik'), 'BILIK KULIAH'); assert.strictEqual(await teks(g.page, '#fMasaTeks'), '07:30 – 08:30');
    assert.ok(await g.page.locator('#fTarikhButang button[data-tarikh="2026-11-17"]').evaluate((b) => b.classList.contains('on')));
    assert.ok(await g.page.locator('#f_tingkatan button[data-v="TK"]').evaluate((b) => b.classList.contains('on')));
    await g.page.fill('#fNota', 'Mesyuarat panitia Sains');
    const baris = sh.d.findIndex((b) => b[0] === 'e5f6a7b8'), sebelum = sh.d[baris].slice();
    await g.page.click('#btnHantar');
    await g.page.waitForSelector('#mesej.ok');
    assert.strictEqual(await teks(g.page, '#mesej'), 'Tempahan dikemas kini: BILIK KULIAH, 17 Nov 2026, 07:30–08:30.');
    assert.strictEqual(sh.d[baris][11], 'Mesyuarat panitia Sains');
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12].forEach((i) => assert.strictEqual(sh.d[baris][i], sebelum[i]));
    await g.page.waitForSelector('#tabRekodSaya:not(.tersembunyi) #rsSenarai .tp');
  });
  await uji('ubah tempahan dua kelas: kedua-dua kelas ditanda; menambah kelas ketiga ditulis sebagai gabungan', async () => {
    await g.page.locator('#rsSenarai .tp', { hasText: KOMP1 }).click();
    assert.ok(/4 BERLIAN, NILAM/.test(await teks(g.page, '#mrButiran')));
    await g.page.click('#btnUbah');
    await g.page.waitForSelector('#tabTempah:not(.tersembunyi)');
    assert.deepStrictEqual(await g.page.locator('#f_kelas button.on').allTextContents(), ['BERLIAN', 'NILAM']);
    await g.page.click('#f_kelas button[data-v="INTAN"]');
    await g.page.click('#btnHantar');
    await g.page.waitForFunction(() => /^Tempahan dikemas kini: MAKMAL KOMPUTER 1/.test(document.getElementById('mesej').textContent));
    assert.strictEqual(sh.d.find((b) => b[3] === KOMP1 && b[2] === 'NOR HAMIDAH BINTI AHMAD')[8], 'BERLIAN , INTAN , NILAM');
    await g.page.waitForSelector('#tabRekodSaya:not(.tersembunyi) #rsSenarai .tp');
  });
  await uji('ubah jadual yang bertindih ditolak dalam borang; Batal memulihkan borang kosong', async () => {
    await g.page.locator('#rsSenarai .tp', { hasText: 'BILIK BAHASA' }).click();
    await g.page.click('#btnUbah');
    await g.page.waitForSelector('#tabTempah:not(.tersembunyi)');
    await g.page.selectOption('#fBilik', 'PUSAT MEDIA');
    assert.ok(!(await nampak(g.page, '#bannerHad')));
    await g.page.selectOption('#fBilik', KOMP1);                               // 13:00–14:00 tidak bertindih; tukar masa ke 14:00–15:00 (Kamal)
    await g.page.click('#fMasa');
    await g.page.fill('#wMula', '13:30'); await g.page.fill('#wTamat', '14:30');
    assert.ok(/sudah ditempah oleh MUHAMMAD KAMAL BIN SALMI/.test(await teks(g.page, '#wRingkas')));
    await g.page.click('#modalWaktu .btn.sekunder');
    await g.page.click('#btnBatalEdit');
    await g.page.waitForSelector('#tabRekodSaya:not(.tersembunyi)');
    assert.strictEqual(sh.d.find((b) => b[3] === 'BILIK BAHASA' && b[2] === 'NOR HAMIDAH BINTI AHMAD')[5], '13:00:00');
  });
  await uji('padam tempahan sendiri: pengesahan → baris dibuang, salinan dalam "DataBooking Dipadam", slot dibuka semula', async () => {
    await g.page.locator('#rsSenarai .tp', { hasText: 'BILIK BAHASA' }).click();
    await g.page.click('#btnPadam');
    await g.page.waitForSelector('#modalSah:not(.tersembunyi)');
    assert.ok(/BILIK BAHASA/.test(await teks(g.page, '#sahIsi')) && /13:00–14:00/.test(await teks(g.page, '#sahIsi')));
    await g.page.click('#sahBatal');
    assert.ok(sh.d.some((b) => b[3] === 'BILIK BAHASA' && b[2] === 'NOR HAMIDAH BINTI AHMAD'));
    await g.page.locator('#rsSenarai .tp', { hasText: 'BILIK BAHASA' }).click();
    await g.page.click('#btnPadam');
    await g.page.click('#sahOk');
    await g.page.waitForSelector('#mesej.ok');
    assert.strictEqual(await teks(g.page, '#mesej'), 'Tempahan dipadam: BILIK BAHASA, 16 Nov 2026, 13:00–14:00.');
    assert.ok(!sh.d.some((b) => b[3] === 'BILIK BAHASA' && b[2] === 'NOR HAMIDAH BINTI AHMAD'));
    const arkib = p.ss.sheets['DataBooking Dipadam'].d;
    assert.strictEqual(arkib.length, 2); assert.strictEqual(arkib[1][1], HAMIDAH); assert.strictEqual(arkib[1][5], 'BILIK BAHASA');
    await g.page.waitForFunction(() => document.querySelectorAll('#rsSenarai .tp').length === 2);
  });

  console.log('\n== Analisis & Panduan ==');
  const bilNov = () => sh.d.filter((b, i) => i > 0 && tarikhBaris(b).slice(0, 7) === '2026-11').length;
  await uji('Analisis lalai = bulan semasa: infografik (KPI, sorotan, bilik, waktu, hari, tujuan, tingkatan, subjek, kelas, guru)', async () => {
    await g.page.click('.tab-modul [data-tab="Analisis"]');
    await g.page.waitForSelector('#aTajuk');
    assert.strictEqual(await teks(g.page, '#aTajuk'), 'November 2026');
    assert.strictEqual(+(await teks(g.page, '#aTempahan')), bilNov()); assert.strictEqual(bilNov(), 10);
    assert.strictEqual(await teks(g.page, '#aJam'), '12');               // 9 tempahan bermasa sah (1+2+2+1+1+1+1.5+1.5+1 jam) + 1 tempahan masa rosak = 0 jam
    assert.ok(/^4\s*\/\s*\d+/.test(await teks(g.page, '#aGuru')));
    assert.ok(/Bilik paling kerap ditempah ialah MAKMAL KOMPUTER 1: 6 tempahan \(60%\)/.test(await teks(g.page, '#aSorotan')));
    assert.ok(/Guru paling aktif ialah HAZLIZA BINTI ABD HALIM: 3 tempahan/.test(await teks(g.page, '#aSorotan')));
    assert.strictEqual(await g.page.locator('#aTrend .l').count(), 30); assert.strictEqual(await g.page.locator('#aWaktu .l').count(), 16);
    assert.strictEqual(await g.page.locator('#aHari .l').count(), 7);
    for (const id of ['aBilikSenarai', 'aTujuan', 'aTingkatan', 'aSubjek', 'aKelas', 'aTempoh', 'aGuruSenarai']) assert.ok(await nampak(g.page, '#' + id), id);
    assert.ok(/KELAS FORMAL PDPC/.test(await teks(g.page, '#aTujuan')) && /SELAIN KELAS/.test(await teks(g.page, '#aTujuan')));
    assert.ok(/Tiada tempahan:.*SURAU/.test(await teks(g.page, '#aBilikKosong')));
    await tangkap(g.page, 'ebooking-09-analisis-bulan', true);
  });
  await uji('Setahun: trend 12 bulan + kalendar haba; tekan lajur bulan → analisis bulan itu; tahun lepas tanpa panggilan baharu', async () => {
    await g.page.selectOption('#aBulan', '0');
    await g.page.waitForFunction(() => document.getElementById('aTajuk').textContent === 'Tahun 2026');
    assert.strictEqual(await g.page.locator('#aTrend .l').count(), 12); assert.ok(await nampak(g.page, '#aHaba'));
    assert.ok(/900% berbanding 2025/.test(await teks(g.page, '.an-kpi')));                  // 10 tempahan berbanding 1 pada 2025
    await tangkap(g.page, 'ebooking-10-analisis-tahun', true);
    const n = panggilan.length;
    await g.page.click('#aTrend .l[data-klik="11"]');
    await g.page.waitForFunction(() => document.getElementById('aTajuk').textContent === 'November 2026');
    assert.strictEqual(panggilan.length, n);
  });
  await uji('Simpan PDF Analisis: laporan dimuat turun dengan carta dan jadual guru', async () => {
    const f = await muatTurun(g.page, '#btnPdfAnalisis');
    assert.strictEqual(f.nama, 'Analisis-e-Booking-2026-11.pdf');
    const pdf = await lakarPdf(f.laluan, 'ebooking-11-pdf-analisis');
    const t = pdf.teks.join(' ');
    ['ANALISIS TEMPAHAN BILIK KHAS', 'November 2026', 'Sorotan', 'Tempahan setiap hari', 'Penggunaan mengikut bilik', 'MAKMAL KOMPUTER 1', 'Waktu paling sibuk', 'Tempahan mengikut hari',
      'Tujuan penggunaan', 'Mengikut tingkatan', 'Subjek', 'Kelas', 'Tempoh setiap tempahan', 'Guru mengikut tempahan', 'HAZLIZA BINTI ABD HALIM', 'Dijana daripada e-Booking MyKUSESS'].forEach((s) => assert.ok(t.includes(s), s));
    assert.ok(pdf.halaman >= 2 && pdf.halaman <= 3, 'halaman: ' + pdf.halaman);
  });
  await uji('Panduan: peraturan semasa (2 jam, 2 hari) dan cara menempah; tiada bahagian admin untuk guru', async () => {
    await g.page.click('.tab-modul [data-tab="Panduan"]');
    const t = await teks(g.page, '#panduanIsi');
    assert.ok(/tidak melebihi 2 jam/.test(t) && /seawal 2 hari sebelum tarikh penggunaan/.test(t) && /Cara menempah bilik/.test(t) && !/Untuk admin MyKUSESS/.test(t));
  });
  await uji('tiada ralat JavaScript (guru)', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  /* ---------------- Admin ---------------- */
  console.log('\n== Admin MyKUSESS ==');
  const a = await konteks({ viewport: { width: 1100, height: 950 } });
  hal = a.page;
  await uji('admin: tab Admin kelihatan; menempah bagi pihak guru lain tanpa had tarikh dan had tempoh', async () => {
    await a.page.goto(asas + '/ebooking/');
    await a.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(a.page, ADMIN);
    await a.page.waitForSelector('#senarai .bilik-baris');
    assert.ok(await nampak(a.page, '#tabBtnAdmin')); assert.ok(/IBRAHIM BIN KADRI · Admin/.test(await teks(a.page, '#subTajuk')));
    await a.page.click('.tab-modul [data-tab="Tempah"]');
    await a.page.click('#btnTukarNama');
    await a.page.selectOption('#fNama', 'HAZLIZA BINTI ABD HALIM');
    assert.strictEqual(await teks(a.page, '#fNamaPapar'), 'HAZLIZA BINTI ABD HALIM');
    await a.page.selectOption('#fBilik', 'DEWAN PRIMA');
    assert.strictEqual(await a.page.locator('#fTarikhButang').count(), 0);
    await a.page.fill('#fTarikh', '2026-12-21'); await a.page.dispatchEvent('#fTarikh', 'change');
    await a.page.click('#fMasa');
    await a.page.fill('#wMula', '08:00'); await a.page.fill('#wTamat', '12:30');
    assert.ok(/08:00 – 12:30 · 4 jam 30 minit/.test(await teks(a.page, '#wRingkas')) && /Melebihi had guru \(2 jam\); dibenarkan untuk admin/.test(await teks(a.page, '#wRingkas')));
    await a.page.click('#wOk');
    await isiKelas(a.page, 'TK', 'TANPA KELAS', 'LAIN-LAIN', 'SELAIN KELAS');
    await a.page.click('#btnHantar');
    await a.page.waitForSelector('#mesej.ok');
    assert.strictEqual(await teks(a.page, '#mesej'), 'Tempahan berjaya: DEWAN PRIMA, 21 Dis 2026, 08:00–12:30 (HAZLIZA BINTI ABD HALIM).');
    const b = barisAkhir();
    assert.deepStrictEqual([b[2], b[3], tarikhBaris(b), b[5], b[6], b[12]], ['HAZLIZA BINTI ABD HALIM', 'DEWAN PRIMA', '2026-12-21', '08:00:00', '12:30:00', '4:30:00']);
    assert.strictEqual(await teks(a.page, '#labelTempoh'), '21 Dis – 27 Dis 2026'); assert.strictEqual(await teks(a.page, '#namaBilik'), 'DEWAN PRIMA');
  });
  await uji('admin boleh mengubah dan memadam tempahan guru lain', async () => {
    await a.page.locator('#senarai .tp').first().click();
    assert.deepStrictEqual(await a.page.locator('#mrTindakan button').allTextContents(), ['Ubah tempahan', 'Padam tempahan']);
    await a.page.click('#btnUbah');
    await a.page.waitForSelector('#tabTempah:not(.tersembunyi)');
    assert.strictEqual(await teks(a.page, '#fNamaPapar'), 'HAZLIZA BINTI ABD HALIM'); assert.strictEqual(await a.page.locator('#btnTukarNama').count(), 0);
    await a.page.click('#fMasa');
    await a.page.fill('#wTamat', '17:00');
    await a.page.click('#wOk');
    await a.page.click('#btnHantar');
    await a.page.waitForSelector('#mesej.ok');
    assert.strictEqual(await teks(a.page, '#mesej'), 'Tempahan dikemas kini: DEWAN PRIMA, 21 Dis 2026, 08:00–17:00.');
    assert.deepStrictEqual([barisAkhir()[6], barisAkhir()[12]], ['17:00:00', '9:00:00']);
    await a.page.locator('#senarai .tp').first().click();
    await a.page.click('#btnPadam');
    await a.page.click('#sahOk');
    await a.page.waitForSelector('#mesej.ok');
    assert.ok(!sh.d.some((x) => x[3] === 'DEWAN PRIMA' && tarikhBaris(x) === '2026-12-21'));
    assert.strictEqual(p.ss.sheets['DataBooking Dipadam'].d[2][1], ADMIN);
  });
  await uji('tab Admin: had tempoh, hari awal, bilik (tutup, tambah, susun) disimpan; senarai automatik sebelum disimpan', async () => {
    await a.page.click('.tab-modul [data-tab="Admin"]');
    assert.ok(/belum pernah disimpan/.test(await teks(a.page, '#tMaklumat')));
    assert.strictEqual(await a.page.inputValue('#tMaks'), '120'); assert.strictEqual(await a.page.inputValue('#tAwal'), '2');
    assert.ok(/hingga 18 Nov 2026/.test(await teks(a.page, '#tAwalNota')));
    const nama = () => a.page.locator('#tBilik .tb-baris input[type=text]').evaluateAll((els) => els.map((x) => x.value));
    assert.strictEqual((await nama())[0], KOMP1);
    await tangkap(a.page, 'ebooking-12-admin-tetapan', true);
    await a.page.selectOption('#tMaks', '60');
    await a.page.fill('#tAwal', '1');
    assert.ok(/hingga 17 Nov 2026/.test(await teks(a.page, '#tAwalNota')));
    const iDewan = (await nama()).indexOf('DEWAN PRIMA');
    await a.page.locator('#tBilik .tb-baris').nth(iDewan).locator('input[type=checkbox]').uncheck();
    await a.page.click('#btnTambahBilik');
    await a.page.locator('#tBilik .tb-baris input[type=text]').last().fill('BILIK TAYANG');
    const n = (await nama()).length;
    await a.page.locator('#tBilik .tb-baris').nth(n - 1).locator('[data-aksi="atas"]').click();
    assert.strictEqual((await nama())[n - 2], 'BILIK TAYANG');
    await a.page.locator('#tBilik .tb-baris').nth(n - 1).locator('[data-aksi="buang"]').click();
    assert.strictEqual((await nama()).length, n - 1);
    await a.page.click('#btnSimpanTetapan');
    await a.page.waitForFunction(() => document.getElementById('mesej').textContent === 'Tetapan disimpan.');
    const t = JSON.parse(p.props.get('EB_TETAPAN'));
    assert.deepStrictEqual([t.maksMinit, t.hariAwal, t.oleh], [60, 1, ADMIN]);
    assert.deepStrictEqual(t.bilik.find((x) => x.nama === 'DEWAN PRIMA'), { nama: 'DEWAN PRIMA', aktif: false });
    assert.strictEqual(t.bilik[t.bilik.length - 1].nama, 'BILIK TAYANG'); assert.strictEqual(t.bilik.length, n - 1);
    assert.ok(/Kali terakhir disimpan: 16 Nov 2026/.test(await teks(a.page, '#tMaklumat')));
    assert.ok(/1 aktif|aktif/.test(await teks(a.page, '#tBilikBil')));
  });

  /* ---------------- Telefon: guru dengan tetapan baharu ---------------- */
  console.log('\n== Telefon (390 px): tetapan baharu dikuatkuasakan ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  hal = t.page;
  await uji('telefon: senarai bilik tanpa tatal mendatar; bilik yang ditutup ditanda', async () => {
    await t.page.goto(asas + '/ebooking/');
    await t.page.waitForSelector('#vMasuk:not(.tersembunyi)');
    await logGoogle(t.page, SALIZA);
    await t.page.waitForSelector('#senarai .bilik-baris');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    assert.ok(/ditutup/.test(await t.page.locator('#senarai .bilik-baris[data-bilik="dewan prima"]').textContent()));
    await tangkap(t.page, 'ebooking-13-telefon-senarai');
    await t.page.click('#senarai .bilik-baris[data-bilik="makmal komputer 1"]');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    assert.strictEqual(await t.page.locator('#btnTempahBilik').count(), 1);
    await tangkap(t.page, 'ebooking-14-telefon-tempahan-bilik');
  });
  await uji('telefon: "Tempah" dari bilik → borang dengan bilik itu; had baharu (1 jam, 1 hari) dan bilik ditutup dikuatkuasakan', async () => {
    await t.page.click('#btnTempahBilik');
    await t.page.waitForSelector('#tabTempah:not(.tersembunyi)');
    assert.strictEqual(await t.page.inputValue('#fBilik'), KOMP1);
    assert.deepStrictEqual(await t.page.locator('#fTarikhButang button b').allTextContents(), ['Hari ini', 'Esok']);
    const pilihan = await t.page.locator('#fBilik option').allTextContents();
    assert.ok(pilihan.includes('BILIK TAYANG') && !pilihan.some((x) => /DEWAN PRIMA/.test(x)));
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tangkap(t.page, 'ebooking-15-telefon-borang', true);
    await t.page.selectOption('#fBilik', 'BILIK TAYANG');
    await t.page.click('#fMasa');
    await t.page.waitForSelector('#modalWaktu:not(.tersembunyi)');
    await t.page.click('#wGrid button[data-w="1"]'); await t.page.click('#wGrid button[data-w="3"]');
    assert.ok(/Tempoh tempahan terlalu lama \(1 jam 30 minit\)\. Maksimum satu tempahan ialah 1 jam sahaja/.test(await teks(t.page, '#wRingkas')));
    assert.strictEqual(await t.page.locator('#wOk').isDisabled(), true);
    await t.page.click('#wGrid button[data-w="5"]'); await t.page.click('#wGrid button[data-w="6"]');
    assert.strictEqual(await teks(t.page, '#wRingkas'), 'Waktu ke-5 hingga ke-6 · 09:30 – 10:30 · 1 jam');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    const kotak = await t.page.locator('#wGrid button').first().boundingBox();
    assert.ok(kotak.height >= 44 && kotak.width >= 44, 'sasaran sentuh ' + kotak.width + 'x' + kotak.height);
    await tangkap(t.page, 'ebooking-16-telefon-pemilih-masa');
    await t.page.click('#wOk');
    await isiKelas(t.page, '3', 'NILAM', 'BAHASA MELAYU', 'KELAS FORMAL PDPC');
    await t.page.click('#btnHantar');
    await t.page.waitForSelector('#mesej.ok');
    assert.strictEqual(await teks(t.page, '#mesej'), 'Tempahan berjaya: BILIK TAYANG, 16 Nov 2026, 09:30–10:30.');
    assert.deepStrictEqual([barisAkhir()[2], barisAkhir()[3]], ['SALIZA BINTI ABDUL GHANI', 'BILIK TAYANG']);
  });
  await uji('telefon: Rekod Saya → PDF sedia (muat turun / kongsi / buka); Analisis dan Panduan tanpa tatal mendatar', async () => {
    await t.page.click('.tab-modul [data-tab="RekodSaya"]');
    await t.page.waitForSelector('#rsSenarai .tp');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tangkap(t.page, 'ebooking-17-telefon-rekod-saya');
    await t.page.click('#btnPdfRekod');
    await t.page.waitForSelector('#modalPdf:not(.tersembunyi)');
    assert.ok(/Tempahan-Saya-2026-11-16-hingga-2026-11-22-SALIZA-BINTI-ABDUL-GHANI\.pdf/.test(await teks(t.page, '#pdfNama')));
    assert.ok(/^blob:/.test(await t.page.getAttribute('#pdfBuka', 'href')));
    const f = await muatTurun(t.page, '#btnPdfMuatTurun');
    assert.ok(fs.statSync(f.laluan).size > 3000);
    await t.page.click('#modalPdf .btn.sekunder');
    await t.page.click('.tab-modul [data-tab="Analisis"]');
    await t.page.waitForSelector('#aSorotan');
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tangkap(t.page, 'ebooking-18-telefon-analisis', true);
    await t.page.click('.tab-modul [data-tab="Panduan"]');
    const pd = await teks(t.page, '#panduanIsi');
    assert.ok(/tidak melebihi 1 jam/.test(pd) && /seawal 1 hari sebelum tarikh penggunaan/.test(pd));
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await t.page.click('#btnKeluar');
    await t.page.waitForSelector('#vMasuk:not(.tersembunyi)');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();
  hal = a.page;

  await uji('admin: Pulih tetapan lalai → kembali kepada senarai automatik', async () => {
    await a.page.click('#btnPulihLalai');
    await a.page.waitForSelector('#modalSah:not(.tersembunyi)');
    await a.page.click('#sahOk');
    await a.page.waitForFunction(() => document.getElementById('mesej').textContent === 'Tetapan lalai dipulihkan.');
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
    assert.strictEqual(await a.page.inputValue('#tMaks'), '120'); assert.strictEqual(await a.page.inputValue('#tAwal'), '2');
    assert.ok((await a.page.locator('#tBilik .tb-baris input[type=text]').evaluateAll((els) => els.map((x) => x.value))).includes('BILIK TAYANG'));      // kini ada dalam rekod
  });
  await uji('tiada ralat JavaScript (admin)', async () => assert.deepStrictEqual(a.ralat, []));
  await a.ctx.close();

  /* ---------------- Portal ---------------- */
  console.log('\n== Portal MyKUSESS: jubin e-Booking ==');
  hal = null;
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin e-Booking → popup penerangan → Masuk membuka /ebooking/ dalam tab yang sama', async () => {
    await m.page.goto(asas + '/');
    // jubin ini tidak dipaparkan kepada pelawat tanpa log masuk (portal v1.66): portal dibuka sebagai guru yang sudah log masuk, dengan
    // kumpulannya sudah diketahui (mk_peranan), supaya tiada panggilan pelayan dibuat untuk menyemaknya
    await m.page.evaluate(() => { const e = 'guru.ujian@moe-dl.edu.my'; localStorage.setItem('uji_fb', e);
      localStorage.setItem('mk_peranan', JSON.stringify({ uid: 'uid-' + e, kump: 'guru', nama: 'GURU UJIAN', masa: Date.now() })); });
    await m.page.reload();
    await m.page.waitForSelector('.role-card');
    await m.page.locator('.role-card', { hasText: 'e-Booking' }).click();
    assert.ok(/Tempah bilik khas/.test(await m.page.textContent('.pw-kad .pw-penerangan')));
    const masuk = m.page.locator('.pw-kad a.btn-masuk');
    assert.strictEqual(await masuk.getAttribute('href'), 'ebooking/'); assert.strictEqual(await masuk.getAttribute('target'), null);
    await tangkap(m.page, 'ebooking-19-portal-jubin');
    await m.page.evaluate(() => localStorage.removeItem('uji_fb'));          // modul dibuka tanpa log masuk (paparan log masuknya yang diuji)
    await masuk.click();
    await m.page.waitForURL('**/ebooking/');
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
