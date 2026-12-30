/* Ujian pelayar Guruku V1.61: kohort T5 yang sudah tamat ("T2026 Berlian" daripada segerak APDM) diasingkan daripada kelas semasa.
 *   node tests/guruku/uji-kelas.js                      → public/guruku/
 *   node tests/guruku/uji-kelas.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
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
const ADMIN = orang('admin1', 'IBRAHIM BIN KADRI', 'admin');
const KETUA = orang('ketua1', 'HASLINDA BINTI YUSOFF', 'ketua');
const GURU = orang('guru1', 'AZIZAH BINTI ALI', 'guru');

function data() {
  const d = {
    'meta/dataVersion': {},
    'classes/c1': { name: 'T1 Berlian', studentCount: 1 },
    'classes/c4': { name: 'T4 Berlian', studentCount: 29 },
    'classes/c5': { name: 'T5 Berlian', studentCount: 28 },
    'classes/x1': { name: 'T2026 Berlian', studentCount: 100 },
    'classes/x2': { name: 'T2026 Delima', studentCount: 44 },
    'students/s1': { name: 'ALI SEMASA', classId: 'c5' },
    'students/s2': { name: 'ALI TAMAT', classId: 'x1' },
    'reasons/r1': { text: 'Sakit', order: 1 },
    'klinikReasons/k1': { text: 'Demam', order: 1 },
    'weeks/a': { week: 43, mondayDate: '2026-12-28' },
    'weeks/b': { week: 1, mondayDate: '2027-01-04' },
    'attendance/2026-12-30_c1': { classId: 'c1', date: '2026-12-30', absentees: [], presentCount: 1, totalCount: 1 },
  };
  [ADMIN, KETUA, GURU].forEach((u) => {
    d['users/' + u.uid] = { name: u.displayName, email: u.email, role: u.role };
  });
  d['staff/s1'] = { name: KETUA.displayName, role: 'ketua', emails: [] };
  d['staff/s3'] = { name: GURU.displayName, role: 'guru', emails: [] };
  d['emailRoles/' + KETUA.email] = { staffId: 's1', role: 'ketua', name: KETUA.displayName };
  d['emailRoles/' + GURU.email] = { staffId: 's3', role: 'guru', name: GURU.displayName };
  return d;
}

(async () => {
  const pelayan = http.createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (laluan === '/__kosong') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end('<title>kosong</title>');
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
    viewport: { width: 1200, height: 800 },
  });
  await pasang(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  await page.clock.setFixedTime(new Date('2026-12-30T10:00:00+08:00'));
  const ralat = [];
  page.on('pageerror', (e) => ralat.push(String(e)));

  const teks = (s) => page.$$eval(s, (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  const masuk = async (u, laluan) => {
    await page.goto(asas + '/__kosong');
    await page.evaluate((x) => localStorage.setItem('uji_guser', JSON.stringify(x)), u);
    await page.goto(asas + '/' + laluan);
  };

  console.log('\n== Guruku: kohort tamat ==');
  await page.goto(asas + '/__kosong');
  await page.evaluate((x) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('uji_gfs', JSON.stringify(x));
  }, data());

  await uji('kelas.js: nama yang dikenali dan yang tidak', async () => {
    const r = await page.evaluate(async (url) => {
      const m = await import(url);
      const nama = ['T2026 Berlian', 'T5 2026 Delima', 'T5 Berlian', 'T2 Nilam', 'T2026', ''];
      return nama.map((n) => [m.tahunTamat(n), m.namaPaparKelas(n)]);
    }, asas + '/js/kelas.js');
    assert.deepStrictEqual(r, [
      [2026, 'T5 2026 Berlian'],
      [2026, 'T5 2026 Delima'],
      [null, 'T5 Berlian'],
      [null, 'T2 Nilam'],
      [2026, 'T5 2026'],
      [null, ''],
    ]);
  });

  await uji('Dashboard: tiada T2026; baris T5 2026 (tamat) tidak dikira dalam WhatsApp dan 3K', async () => {
    await masuk(GURU, 'index.html');
    await page.waitForSelector('.kelas-tamat');
    assert.deepStrictEqual(await teks('#class-list .tingkatan-group > summary'), ['▸ T1 1/1', '▸ T4 -/29', '▸ T5 -/28']);
    assert.deepStrictEqual(await teks('.kelas-tamat'), ['T5 2026 (tamat)144 murid']);
    const badan = await page.evaluate(() => document.body.textContent);
    assert.ok(/2 kelas belum/.test(badan), 'kiraan WhatsApp');
    assert.ok(!/T2026/.test(badan));
    await page.screenshot({ path: path.join(OUT, 'guruku-33-t5-2026.png') });
  });

  await uji('Dashboard: kohort 2026 dipaparkan sehingga 1/2/2027, tiada mulai 2/2/2027', async () => {
    for (const tarikh of ['2027-01-05', '2027-02-01']) {
      await page.fill('#date-input', tarikh);
      await page.waitForFunction(() => /-\/1/.test(document.querySelector('#class-list .tingkatan-group > summary')?.textContent || ''));
      assert.deepStrictEqual(await teks('.kelas-tamat'), ['T5 2026 (tamat)144 murid'], tarikh);
    }
    await page.fill('#date-input', '2027-02-02');
    await page.waitForFunction(() => !document.querySelector('.kelas-tamat') && document.querySelectorAll('#class-list .tingkatan-group').length === 3);
  });

  await uji('Guru: Kehadiran, Laporan, 3K dan carian Klinik hanya kelas semasa', async () => {
    await masuk(GURU, 'guru.html');
    await page.waitForFunction(() => document.querySelectorAll('#report-class option').length > 1);
    const pilihan = await teks('select option');
    assert.ok(!pilihan.some((t) => /2026 (Berlian|Delima)|T2026/.test(t)), pilihan.join(' | '));
    assert.strictEqual(await page.locator('#report-class option').count(), 4);
    await page.click('.tab-btn[data-tab="klinik"]');
    await page.waitForFunction(() => document.querySelector('#klinik-search').placeholder === 'Taip nama murid...');
    await page.fill('#klinik-search', 'ALI');
    await page.waitForFunction(() => /ALI SEMASA/.test(document.querySelector('#klinik-search-results').textContent));
    assert.ok(!/ALI TAMAT/.test(await page.textContent('#klinik-search-results')));
  });

  await uji('Ketua: guru 3K hanya untuk tingkatan semasa', async () => {
    await masuk(KETUA, 'ketua.html');
    await page.waitForSelector('#roster-threek .threek-duty', { state: 'attached' });
    assert.deepStrictEqual(await page.$$eval('#roster-threek .threek-duty', (x) => x.map((e) => e.dataset.tingkatan)), ['T1', 'T4', 'T5']);
  });

  await uji('Admin: dipaparkan sebagai T5 2026 di hujung senarai; dokumen kelas tidak berubah', async () => {
    await masuk(ADMIN, 'admin.html');
    await page.waitForSelector('#class-manage-list .list-row', { state: 'attached' });
    assert.deepStrictEqual(await teks('#class-manage-list .list-row > span'), [
      'T1 Berlian (1 murid)',
      'T4 Berlian (29 murid)',
      'T5 Berlian (28 murid)',
      'T5 2026 Berlian (tamat · 100 murid)',
      'T5 2026 Delima (tamat · 44 murid)',
    ]);
    assert.strictEqual(await page.locator('#report-class option').count(), 4);
    const d = await page.evaluate(() => JSON.parse(localStorage.getItem('uji_gfs')));
    assert.strictEqual(d['classes/x1'].name, 'T2026 Berlian');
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
