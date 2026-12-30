/* Ujian pelayar Guruku V1.65: laporan kehadiran harian / mingguan dan Cetak dalam tab Kehadiran (tab Laporan dibuang).
 *   node tests/guruku/uji-laporan.js                      → public/guruku/
 *   node tests/guruku/uji-laporan.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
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
const GURU = orang('guru1', 'AZIZAH BINTI ALI', 'guru');
const NAMA_KELAS = ['Berlian', 'Delima', 'Intan', 'Mutiara', 'Nilam', 'Zamrud'];
const KELAS = [1, 2, 3, 4, 5].flatMap((t) => NAMA_KELAS.map((n, i) => [`c${t}${i}`, `T${t} ${n}`]));
const HARI = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'];

// Isnin: cuti. Selasa & Rabu: semua kelas. Khamis: semua kecuali T1 Berlian. Jumaat: belum berlangsung.
function data() {
  const d = {
    'meta/dataVersion': {},
    'meta/menuTab': { guru: ['kehadiran', '3k', 'laporan', 'jadual'].map((id) => ({ id, papar: true })) },
    'reasons/r1': { text: 'Sakit', order: 1 },
    'weeks/w1': { week: 1, mondayDate: '2027-01-04' },
    'weeks/w2': { week: 2, mondayDate: '2027-01-11' },
    'dutyTeams/2027_s1': { tahun: 2027, name: 'Kumpulan 1', ownerKey: 's1', ketuaName: 'HASLINDA BINTI YUSOFF', members: ['s1', 's3'] },
    'dutySettings/2027': { giliran: [{ minggu: 1, mondayDate: '2027-01-04', teamId: '2027_s1', kumpulan: 'Kumpulan 1', pentadbir: 'Penolong Kanan', cuti: false }] },
    'dutyRoster/2027_1': {
      tahun: 2027,
      minggu: 1,
      mondayDate: '2027-01-04',
      teamId: '2027_s1',
      cuti: ['2027-01-04'],
      days: {
        '2027-01-05': [{ guru: 'NORADILA BINTI NOR RUSLI', tugasan: 'KEHADIRAN' }, { guru: 'HANI NABILA', tugasan: 'KLINIK PAGI' }],
        '2027-01-06': [{ guru: 'NABILAH BINTI ABU SAFIAN', tugasan: 'KEHADIRAN' }],
        '2027-01-07': [{ guru: 'AZIZAH BINTI ALI', tugasan: 'KEHADIRAN' }],
      },
    },
    'students/m1': { name: 'ALI BIN ABU', classId: 'c10' },
    'students/m2': { name: 'SITI BINTI AHMAD', classId: 'c10' },
    'staff/s1': { name: 'HASLINDA BINTI YUSOFF', role: 'ketua', emails: [] },
    'staff/s3': { name: GURU.displayName, role: 'guru', emails: [] },
    'attendance/luar': { classId: 'c10', date: '2027-01-11', presentCount: 1, totalCount: 30, absentees: [] },
  };
  KELAS.forEach(([id, name]) => {
    d['classes/' + id] = { name, studentCount: id === 'c10' ? 2 : 30 };
  });
  HARI.slice(1, 4).forEach((date, h) => {
    KELAS.forEach(([classId], i) => {
      if (date === '2027-01-07' && classId === 'c10') return;
      const jumlah = classId === 'c10' ? 2 : 30;
      const tiada = i % 5 === h ? [{ studentId: 'x' + i, name: `MURID ${i} BIN CONTOH`, reason: 'Sakit' }] : [];
      d[`attendance/${classId}_${date}`] = { classId, date, totalCount: jumlah, presentCount: jumlah - tiada.length, absentees: tiada };
    });
  });
  d['users/' + GURU.uid] = { name: GURU.displayName, email: GURU.email, role: 'guru' };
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
  await page.clock.setFixedTime(new Date('2027-01-07T10:00:00+08:00'));
  const ralat = [];
  page.on('pageerror', (e) => ralat.push(String(e)));
  const dialog = [];
  page.on('dialog', (d) => {
    dialog.push(d.message());
    d.accept();
  });

  const teks = (s) => page.$$eval(s, (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  const masuk = async (u, laluan) => {
    await page.goto(asas + '/__kosong');
    await page.evaluate((x) => localStorage.setItem('uji_guser', JSON.stringify(x)), u);
    await page.goto(asas + '/' + laluan);
  };

  await page.goto(asas + '/__kosong');
  await page.evaluate((x) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('uji_gfs', JSON.stringify(x));
  }, data());
  /** Bait PDF → {halaman, teks: [setiap halaman]}. */
  const bacaPdf = async (bait) => {
    const p = await ctx.newPage();
    await p.goto(asas + '/__kosong');
    await p.addScriptTag({ url: asas + '/__pdfjs/pdf.js' });
    const teksHalaman = await p.evaluate(async (b64) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/__pdfjs/pdf.worker.js';
      const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise;
      const hasil = [];
      for (let i = 1; i <= d.numPages; i++) hasil.push((await (await d.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ').replace(/\s+/g, ' '));
      return hasil;
    }, bait.toString('base64'));
    await p.close();
    return teksHalaman;
  };
  const muatTurun = async (nama) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#btn-pdf-report')]);
    const fail = path.join(OUT, nama + '.pdf');
    await d.saveAs(fail);
    return { nama: d.suggestedFilename(), teks: await bacaPdf(fs.readFileSync(fail)) };
  };

  console.log('\n== Guruku: laporan kehadiran dalam tab Kehadiran ==');
  await uji('tab Laporan tiada; tetapan menu lama yang menyebutnya diabaikan; bahagian Rekod dibuka dahulu', async () => {
    await masuk(GURU, 'guru.html');
    await page.waitForFunction(() => document.querySelectorAll('#report-week option').length === 2 && document.querySelectorAll('#class-select option').length > 5);
    assert.ok(!(await teks('.tab-btn')).includes('Laporan'));
    assert.deepStrictEqual((await teks('.tab-btn:not([hidden])')).slice(0, 3), ['Kehadiran', '3K', 'Jadual']);
    assert.ok(await page.isVisible('#class-select'));
    assert.ok(!(await page.isVisible('#report-date')));
  });

  await uji('Harian: Jana Laporan dan PDF rasmi dengan guru bertugas hari itu', async () => {
    await page.click('#hadir-seg [data-pane="laporan"]');
    assert.strictEqual(await page.inputValue('#report-date'), '2027-01-07');
    await page.click('#btn-run-report');
    await page.waitForSelector('#report-results tfoot');
    assert.ok(/JUMLAH \(29\/30\)/.test(await page.textContent('#report-results tfoot')));
    const h = await muatTurun('guruku-laporan-harian');
    assert.strictEqual(h.nama, 'Laporan_Kehadiran_2027-01-07.pdf');
    assert.strictEqual(h.teks.length, 1);
    ['LAPORAN KEHADIRAN HARIAN', '7 JANUARI 2027', 'AZIZAH BINTI ALI', 'M01/2027'].forEach((t) => assert.ok(h.teks[0].includes(t), t));
  });

  await uji('Rekod baharu terus masuk dalam PDF tanpa menekan Jana Laporan; tarikh rekod diikuti', async () => {
    await page.click('#hadir-seg [data-pane="rekod"]');
    await page.fill('#date-input', '2027-01-08');
    assert.strictEqual(await page.inputValue('#report-date'), '2027-01-08');
    await page.fill('#date-input', '2027-01-07');
    await page.selectOption('#class-select', 'c10');
    await page.waitForSelector('.student-row');
    await page.check('.student-row:nth-child(1) .absent-check');
    await page.click('#btn-save');
    await page.waitForFunction(() => /Berjaya disimpan/.test(document.querySelector('#status-line').textContent));
    await page.click('#hadir-seg [data-pane="laporan"]');
    const h = await muatTurun('guruku-laporan-harian2');
    assert.ok(/ALI BIN ABU/.test(h.teks[0]));
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('uji_gfs'));
      delete d['attendance/c10_2027-01-07'];
      localStorage.setItem('uji_gfs', JSON.stringify(d));
    });
  });

  await uji('Mingguan: jadual kelas x hari; cuti, belum direkod dan peratus; rekod minggu lain tidak masuk', async () => {
    await page.click('#report-mod [data-mod="mingguan"]');
    assert.strictEqual(await page.inputValue('#report-week'), '2027-01-04');
    await page.waitForFunction(() => document.querySelectorAll('.guru-hari').length === 5);
    assert.deepStrictEqual(await page.$$eval('.guru-hari', (x) => x.map((i) => i.value)), ['', 'NORADILA BINTI NOR RUSLI', 'NABILAH BINTI ABU SAFIAN', 'AZIZAH BINTI ALI', '']);
    await page.click('#btn-run-report');
    await page.waitForSelector('.lap-minggu');
    const baris = await page.$$eval('.lap-minggu tbody tr', (x) => x.map((r) => [...r.cells].map((c) => c.textContent)));
    assert.strictEqual(baris.length, 30);
    assert.deepStrictEqual(baris[0], ['T1 Berlian', 'CUTI', '1/2', '2/2', '-', '-', '75.0%']);
    const kaki = await page.$$eval('.lap-minggu tfoot tr', (x) => x.map((r) => [...r.cells].map((c) => c.textContent)));
    assert.deepStrictEqual(kaki[0].slice(0, 5), ['JUMLAH', 'CUTI', '866/872', '866/872', '864/870']);
    assert.deepStrictEqual(kaki[1].slice(0, 6), ['% HADIR', '-', '99.3%', '99.3%', '99.3%', '-']);
    await page.screenshot({ path: path.join(OUT, 'guruku-37-laporan-mingguan.png'), fullPage: true });
  });

  await uji('Mingguan PDF: satu muka ringkasan + satu muka setiap hari yang ada rekod, guru bertugas mengikut hari', async () => {
    await page.fill('.guru-hari[data-date="2027-01-06"]', 'NABILAH BINTI ABU SAFIAN; GURU GANTI');
    const h = await muatTurun('guruku-laporan-mingguan');
    assert.strictEqual(h.nama, 'Laporan_Kehadiran_Mingguan_M01_2027.pdf');
    assert.strictEqual(h.teks.length, 4, h.teks.map((t) => t.slice(0, 90)).join('\n'));
    ['LAPORAN KEHADIRAN MINGGUAN', '4 JANUARI 2027 - 8 JANUARI 2027', 'KUMPULAN : 1', 'HASLINDA BINTI YUSOFF', 'Penolong Kanan', 'T5 Zamrud', 'Disemak oleh,'].forEach((t) => assert.ok(h.teks[0].includes(t), t + ' :: ' + h.teks[0]));
    assert.ok(/5 JANUARI 2027/.test(h.teks[1]) && /NORADILA/.test(h.teks[1]) && !/NABILAH/.test(h.teks[1]));
    assert.ok(/6 JANUARI 2027/.test(h.teks[2]) && /NABILAH/.test(h.teks[2]) && /GURU GANTI/.test(h.teks[2]));
    assert.ok(/7 JANUARI 2027/.test(h.teks[3]) && /AZIZAH/.test(h.teks[3]));
    await page.uncheck('#report-harian');
    assert.strictEqual((await muatTurun('guruku-laporan-ringkas')).teks.length, 1);
    await page.check('#report-harian');
  });

  await uji('satu kelas sahaja; minggu tanpa rekod memberi makluman dan tiada PDF', async () => {
    await page.selectOption('#report-class', 'c11');
    assert.strictEqual(await page.textContent('#report-results'), '');
    const h = await muatTurun('guruku-laporan-kelas');
    assert.ok(/T1 Delima/.test(h.teks[0]) && !/T1 Berlian/.test(h.teks[0]));
    await page.selectOption('#report-week', '2027-01-11');
    await page.click('#btn-pdf-report');
    await page.waitForFunction(() => /Tiada rekod kehadiran untuk minggu ini/.test(document.querySelector('#report-results').textContent));
    await page.selectOption('#report-class', '');
    await page.selectOption('#report-week', '2027-01-04');
  });

  await uji('Cetak: PDF dibuka dalam tetingkap baharu dengan arahan cetak; jika disekat, dimuat turun', async () => {
    await page.evaluate(() => {
      window.__asalOpen = window.open;
      window.__cetak = { url: '', ditutup: false };
      window.open = () => ({ closed: false, close: () => { window.__cetak.ditutup = true; }, document: { write() {} }, location: { replace: (u) => { window.__cetak.url = u; } } });
    });
    await page.click('#btn-print-report');
    await page.waitForFunction(() => window.__cetak.url.startsWith('blob:'));
    const b64 = await page.evaluate(async () => {
      const bait = new Uint8Array(await (await fetch(window.__cetak.url)).arrayBuffer());
      let s = '';
      bait.forEach((b) => { s += String.fromCharCode(b); });
      return btoa(s);
    });
    const bait = Buffer.from(b64, 'base64');
    assert.ok(/\/S \/Named|\/JavaScript|\/OpenAction/.test(bait.toString('latin1')), 'tiada arahan cetak');
    assert.strictEqual((await bacaPdf(bait)).length, 4);
    await page.evaluate(() => { window.open = () => null; });
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#btn-print-report')]);
    assert.ok(/Mingguan/.test(d.suggestedFilename()));
    assert.ok(/menyekat tetingkap/.test(await page.textContent('#report-status')));
    await page.evaluate(() => { window.open = window.__asalOpen; });
    const [tab] = await Promise.all([ctx.waitForEvent('page'), page.click('#btn-print-report')]);   // klik sebenar tidak disekat
    await tab.close();
  });

  await uji('pautan lama ?tab=laporan membuka bahagian laporan; paparan telefon tidak melimpah; tiada ralat', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await masuk(GURU, 'guru.html?tab=laporan');
    await page.waitForSelector('#btn-print-report');
    assert.strictEqual(await page.getAttribute('.tab-btn.active', 'data-tab'), 'kehadiran');
    await page.click('#report-mod [data-mod="mingguan"]');
    await page.click('#btn-run-report');
    await page.waitForSelector('.lap-minggu');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'melimpah');
    await page.screenshot({ path: path.join(OUT, 'guruku-38-laporan-telefon.png') });
    assert.deepStrictEqual([ralat, dialog], [[], []]);
  });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagal + ' gagal');
  process.exit(gagal ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
