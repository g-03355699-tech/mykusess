/* Ujian pelayar Guruku V1.64: PDF jadual guru bertugas (kumpulan, tarikh, pentadbir), catatan vi (asrama), dan Ucapan Perhimpunan
 * Rasmi dibuang daripada tugasan mingguan mulai 2027 (rekod 2026 kekal).
 *   node tests/guruku/uji-jadual.js                      → public/guruku/
 *   node tests/guruku/uji-jadual.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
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
const JENIS = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
};

let lulus = 0;
let gagal = 0;
async function uji(nama, fn) {
  try {
    await fn();
    lulus++;
    console.log('  ok  ' + nama);
  } catch (e) {
    gagal++;
    console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      '));
  }
}

const orang = (uid, nama, role) => ({ uid, email: uid + '@kusess.edu.my', displayName: nama, role });
const KETUA = orang('ketua1', 'HASLINDA BINTI YUSOFF', 'ketua');
const GURU = orang('guru1', 'AZIZAH BINTI ALI', 'guru');
const NAMA = ['HASLINDA BINTI YUSOFF', 'AZIZAH BINTI ALI', 'NORADILA BINTI NOR RUSLI', 'NOOR SHAZWANI BINTI RAMLI', 'HANI NABILA BINTI KAMSANI', 'NABILAH BINTI ABU SAFIAN', 'MAIZATUL ILMA BINTI ISMAIL'];
const TUGASAN = ['KLINIK PAGI', 'KLINIK PETANG', 'KEHADIRAN', 'LAPORAN HARIAN', 'UCAPAN PAGI', 'ASRAMA'];
const duti = fs.readFileSync(path.join(AKAR, 'js', 'duty.js'), 'utf8').replace(/\r\n/g, '\n');
const CATATAN_LAMA = [...duti.split('const CATATAN_2026 = [\n')[1].split('].join')[0].matchAll(/^ {2}"(.*)",$/gm)].map((m) => m[1]).join('\n');
const NOTA_LAMA = 'GB LAPORAN HARIAN - CATATAN UCAPAN PENGETUA SEWAKTU PERHIMPUNAN RASMI';
const VI = 'vi. Guru bertugas asrama - perlu berada di kawasan asrama pada jam 2.00 ptg hingga jam 4.30 petang.';

const tambah = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const jadual = (tahun, minggu, mondayDate, upr) => ({
  tahun,
  minggu,
  mondayDate,
  teamId: tahun + '_s0',
  days: Object.fromEntries([0, 1, 2, 3, 4].map((i) => [tambah(mondayDate, i), TUGASAN.filter((t) => t !== 'UCAPAN PAGI' || (i > 0 && i < 4)).map((tugasan, k) => ({ guru: NAMA[(i + k) % 7], tugasan }))])),
  threeK: Object.fromEntries([1, 2, 3, 4, 5].map((t) => ['T' + t, NAMA[t]])),
  cuti: [],
  tidakHadir: {},
  perhimpunanRasmi: { guru: NAMA[1], date: upr },
});

function data(catatan2027 = CATATAN_LAMA) {
  const d = {
    'meta/dataVersion': {},
    'weeks/a': { week: 1, mondayDate: '2026-01-12' },
    'weeks/b': { week: 1, mondayDate: '2027-01-04' },
    'weeks/c': { week: 2, mondayDate: '2027-01-11' },
    'dutyTeams/2026_s0': { tahun: 2026, name: 'Kumpulan 3', ownerKey: 's0', ketuaName: NAMA[0], members: NAMA.map((_, i) => 's' + i), tidakBoleh: {} },
    'dutyTeams/2027_s0': { tahun: 2027, name: 'Kumpulan 1', ownerKey: 's0', ketuaName: NAMA[0], members: NAMA.map((_, i) => 's' + i), tidakBoleh: { s2: ['PERHIMPUNAN RASMI', 'KLINIK PAGI'] } },
    'dutySettings/2026': { tugasan: TUGASAN, catatan: CATATAN_LAMA },
    'dutySettings/2027': {
      tugasan: TUGASAN,
      catatan: catatan2027,
      catatanVersi: catatan2027 === CATATAN_LAMA ? undefined : 2,
      notaKaki: NOTA_LAMA + '\nNOTA SENDIRI',
      giliran: [
        { minggu: 1, mondayDate: '2027-01-04', teamId: '2027_s0', kumpulan: 'Kumpulan 1', pentadbir: 'Penolong Kanan', cuti: false },
        { minggu: 2, mondayDate: '2027-01-11', teamId: '2027_s0', kumpulan: 'Kumpulan 1', pentadbir: 'GKMP Teknik & Vokasional', cuti: false },
      ],
    },
    'dutyRoster/2026_1': jadual(2026, 1, '2026-01-12', '2026-01-19'),
    'dutyRoster/2027_1': jadual(2027, 1, '2027-01-04', '2027-01-11'),
    'publicDuty/2027-01-05': { date: '2027-01-05', tahun: 2027, minggu: 1, kumpulan: 'Kumpulan 1', ketua: NAMA[0], entries: [{ guru: NAMA[2], tugasan: 'KEHADIRAN' }], upr: { guru: NAMA[1], date: '2027-01-11' } },
  };
  [1, 2, 3, 4, 5].forEach((t) => {
    d['classes/c' + t] = { name: `T${t} Berlian` };
  });
  NAMA.forEach((name, i) => {
    d['staff/s' + i] = { name, role: i ? 'guru' : 'ketua', emails: [] };
  });
  [KETUA, GURU].forEach((u, i) => {
    d['users/' + u.uid] = { name: u.displayName, email: u.email, role: u.role };
    d['emailRoles/' + u.email] = { staffId: 's' + i, role: u.role, name: u.displayName };
  });
  return d;
}

(async () => {
  const pelayan = http.createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (laluan === '/__kosong') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end('<title>kosong</title>');
    }
    if (laluan.startsWith('/__pdfjs/')) {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      return res.end(fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'build', path.basename(laluan))));
    }
    const fail = path.join(AKAR, laluan === '/' ? 'index.html' : laluan);
    if (!fail.startsWith(AKAR) || !fs.existsSync(fail) || fs.statSync(fail).isDirectory()) {
      res.writeHead(404);
      return res.end('tiada');
    }
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(fail)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(fail));
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;

  let browser;
  for (let i = 0; i < 3 && !browser; i++) {
    try {
      browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] });
    } catch (e) {
      await new Promise((ok) => setTimeout(ok, 1500));
    }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });

  const ctx = await browser.newContext({
    locale: 'ms-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
    viewport: { width: 1200, height: 900 },
    acceptDownloads: true,
  });
  await pasang(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  await page.clock.setFixedTime(new Date('2027-01-05T08:00:00+08:00'));
  const ralat = [];
  page.on('pageerror', (e) => ralat.push(String(e)));
  page.on('dialog', (d) => d.accept());

  const teks = (s) => page.$$eval(s, (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  const masuk = async (u, laluan) => {
    await page.goto(asas + '/__kosong');
    await page.evaluate((x) => localStorage.setItem('uji_guser', JSON.stringify(x)), u);
    await page.goto(asas + '/' + laluan);
  };

  const isi = async (d) => {
    await page.goto(asas + '/__kosong');
    await page.evaluate((x) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('uji_gfs', JSON.stringify(x));
    }, d);
  };
  const fsSemua = () => page.evaluate(() => JSON.parse(localStorage.getItem('uji_gfs')));
  const bukaKetua = async () => {
    await masuk(KETUA, 'ketua.html');
    await page.waitForFunction(() => document.querySelectorAll('.duty-row').length > 0);
  };
  /** Tekan butang PDF, simpan fail, dan pulangkan {halaman, teks}. */
  const pdf = async (butang, nama) => {
    const [muatTurun] = await Promise.all([page.waitForEvent('download'), page.click(butang)]);
    const fail = path.join(OUT, nama + '.pdf');
    await muatTurun.saveAs(fail);
    const p = await ctx.newPage();
    await p.goto(asas + '/__kosong');
    await p.addScriptTag({ url: asas + '/__pdfjs/pdf.js' });
    const hasil = await p.evaluate(async (b64) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/__pdfjs/pdf.worker.js';
      const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise;
      const teks = [];
      for (let i = 1; i <= d.numPages; i++) teks.push(...(await (await d.getPage(i)).getTextContent()).items.map((x) => x.str));
      return { halaman: d.numPages, teks: teks.join(' ').replace(/\s+/g, ' ') };
    }, fs.readFileSync(fail).toString('base64'));
    await p.close();
    return hasil;
  };
  const semakPdf2027 = (h) => {
    ['KUMPULAN : 1', 'TARIKH : 4-JAN-2027 hingga 8-JAN-2027', 'PENTADBIR BERTUGAS : Penolong Kanan KETUA GURU BERTUGAS : HASLINDA BINTI YUSOFF', 'CATATAN UCAPAN PENTADBIR/GURU BERTUGAS', 'vi. Guru bertugas asrama', 'jam 4.30 petang.', 'NOTA SENDIRI'].forEach((t) => assert.ok(h.teks.includes(t), t + ' :: ' + h.teks));
    assert.ok(!/UCAPAN PERHIMPUNAN RASMI|11-JAN-2027/.test(h.teks), h.teks);
    assert.strictEqual(h.halaman, 1);
  };

  console.log('\n== Guruku: PDF jadual dan ucapan rasmi ==');
  await uji('catatan lama dibaca daripada kod', async () => assert.ok(/^i\. Waktu[\s\S]*1 guru untuk satu tingkatan$/.test(CATATAN_LAMA), CATATAN_LAMA));

  await uji('Ketua: PDF 2027 ada kumpulan, tarikh, pentadbir dan catatan vi; tiada ucapan rasmi walaupun jadual menyimpannya', async () => {
    await isi(data());
    await bukaKetua();
    assert.ok(!/Ucapan Perhimpunan Rasmi|UPR/.test(await page.evaluate(() => document.body.textContent)));
    semakPdf2027(await pdf('#btn-roster-pdf', 'guruku-jadual-ketua'));
  });

  await uji('Ketua: Agih Automatik dan simpan tanpa ucapan rasmi; pengecualian lama tidak dipaparkan', async () => {
    await page.click('#btn-roster-auto');
    await page.waitForFunction(() => /Agihan automatik/.test(document.querySelector('#roster-status').textContent));
    await page.click('#btn-roster-save');
    await page.waitForFunction(() => /Disimpan pada/.test(document.querySelector('#roster-status').textContent));
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('uji_gfs'))['publicDuty/2027-01-05'].upr === null);
    const r = (await fsSemua())['dutyRoster/2027_1'];
    assert.strictEqual(r.perhimpunanRasmi, null);
    assert.strictEqual(Object.values(r.days).flat().length + Object.keys(r.threeK).length, 33);
    await page.click('.tab-btn[data-tab="kumpulan"]');
    const larang = await page.textContent('#team-larang');
    assert.ok(/Tidak: KLINIK PAGI/.test(larang) && !/RASMI/.test(larang));
  });

  await uji('Tetapan: catatan vi kelihatan dan boleh disunting; suntingan tidak ditimpa', async () => {
    await page.click('.tab-btn[data-tab="tetapan"]');
    await page.selectOption('#settings-year', '2027');
    await page.waitForFunction((vi) => document.querySelector('#settings-catatan').value.endsWith(vi), VI);
    assert.ok(/PENTADBIR\/GURU BERTUGAS SEWAKTU PERHIMPUNAN RASMI\nNOTA SENDIRI$/.test(await page.inputValue('#settings-nota')));
    await page.fill('#settings-nota', NOTA_LAMA);
    await page.fill('#settings-catatan', CATATAN_LAMA);
    await page.click('#btn-settings-save');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('uji_gfs'))['dutySettings/2027'].catatanVersi === 2);
    assert.strictEqual((await fsSemua())['dutySettings/2027'].giliran.length, 2);
    await bukaKetua();
    assert.ok(!(await page.inputValue('#settings-catatan')).includes('vi.'));
    assert.strictEqual(await page.inputValue('#settings-nota'), NOTA_LAMA);
    await isi(data('Catatan sendiri'));
    await bukaKetua();
    assert.strictEqual(await page.inputValue('#settings-catatan'), 'Catatan sendiri');
  });

  await uji('Guru: tab Jadual, Analisa dan PDF 2027 tanpa ucapan rasmi', async () => {
    await isi(data());
    await masuk(GURU, 'guru.html?tab=jadual');
    await page.waitForSelector('.jadual-day');
    assert.ok(!/Ucapan Perhimpunan Rasmi/.test(await page.textContent('#jadual-view')));
    semakPdf2027(await pdf('#btn-jadual-pdf', 'guruku-jadual-guru'));
    await page.click('.tab-btn[data-tab="analisa"]');
    await page.waitForSelector('.analisa-me-table >> visible=true');
    assert.ok(!/Ucapan Perhimpunan Rasmi/.test(await page.textContent('#analisa-result')));
  });

  await uji('rekod 2026 kekal: paparan dan PDF masih memuatkan ucapan rasmi, catatan asal', async () => {
    await page.click('.tab-btn[data-tab="jadual"]');
    await page.selectOption('#tab-jadual .pilih-tahun', '2026');
    await page.waitForFunction(() => /Ucapan Perhimpunan Rasmi/.test(document.querySelector('#jadual-view')?.textContent || ''));
    const h = await pdf('#btn-jadual-pdf', 'guruku-jadual-2026');
    assert.ok(/KUMPULAN : 3/.test(h.teks) && /UCAPAN PERHIMPUNAN RASMI/.test(h.teks) && /19-JAN-2026/.test(h.teks) && /UCAPAN PENGETUA SEWAKTU/.test(h.teks), h.teks);
    assert.ok(!/PENTADBIR BERTUGAS|vi\. Guru/.test(h.teks), h.teks);
  });

  await uji('Ketua menyimpan semula jadual 2026: ucapan rasmi asal tidak hilang', async () => {
    await page.evaluate(() => sessionStorage.setItem('gk_tahun', '2026'));
    await bukaKetua();
    await page.click('#btn-roster-save');
    await page.waitForFunction(() => /Disimpan pada/.test(document.querySelector('#roster-status').textContent));
    assert.deepStrictEqual((await fsSemua())['dutyRoster/2026_1'].perhimpunanRasmi, { guru: NAMA[1], date: '2026-01-19' });
  });

  await uji('laman awam: salinan 2027 yang lama tidak memaparkan ucapan rasmi; tiada ralat JavaScript', async () => {
    await page.goto(asas + '/__kosong');
    await page.evaluate(() => {
      localStorage.removeItem('uji_guser');
      sessionStorage.clear();
    });
    await page.goto(asas + '/index.html');
    await page.waitForSelector('.awam-extra');
    const t = await page.textContent('.awam-extra');
    assert.ok(/Ketua Guru Bertugas/.test(t) && !/Rasmi/.test(t), t);
    assert.deepStrictEqual(ralat, []);
  });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagal + ' gagal');
  process.exit(gagal ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
