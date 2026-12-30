/* Ujian pelayar Guruku V1.63: tab Ucapan Pagi (catat, ubah, padam, draf, PDF laporan perhimpunan pagi).
 *   node tests/guruku/uji-ucapan.js                      → public/guruku/
 *   node tests/guruku/uji-ucapan.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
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
const GURU2 = orang('guru2', 'NORADILA BINTI NOR RUSLI', 'guru');

function data() {
  const d = {
    'meta/dataVersion': {},
    'classes/c1': { name: 'T1 Berlian' },
    'weeks/w1': { week: 1, mondayDate: '2027-01-04' },
    'weeks/w2': { week: 2, mondayDate: '2027-01-11' },
    'dutyTeams/2027_s1': { tahun: 2027, name: 'Kumpulan 1', ownerKey: 's1', ketuaName: KETUA.displayName, members: ['s1', 's3'] },
    'dutySettings/2027': { giliran: [{ minggu: 2, mondayDate: '2027-01-11', teamId: '2027_s1', kumpulan: 'Kumpulan 1', cuti: false }] },
    'dutyRoster/2027_1': {
      tahun: 2027,
      minggu: 1,
      mondayDate: '2027-01-04',
      teamId: '2027_s1',
      days: {
        '2027-01-05': [
          { guru: 'AZIZAH BINTI ALI', tugasan: 'UCAPAN PAGI' },
          { guru: 'NORADILA BINTI NOR RUSLI', tugasan: 'KEHADIRAN' },
        ],
      },
    },
    'ucapanPagi/lain': { date: '2027-01-04', nama: 'TARIKH LAIN', ucapan: 'Tidak patut kelihatan', by: 'guru2', byName: GURU2.displayName, createdAt: { __ts: 1 } },
  };
  [ADMIN, KETUA, GURU, GURU2].forEach((u) => {
    d['users/' + u.uid] = { name: u.displayName, email: u.email, role: u.role };
  });
  d['staff/s1'] = { name: KETUA.displayName, role: 'ketua', emails: [] };
  d['staff/s3'] = { name: GURU.displayName, role: 'guru', emails: [] };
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
    viewport: { width: 390, height: 844 },
    acceptDownloads: true,
  });
  await pasang(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  await page.clock.install({ time: new Date('2027-01-05T07:40:00+08:00') });
  const ralat = [];
  page.on('pageerror', (e) => ralat.push(String(e)));
  const dialog = [];
  let terima = true;
  page.on('dialog', (d) => {
    dialog.push(d.message());
    return terima ? d.accept() : d.dismiss();
  });

  const teks = (s) => page.$$eval(s, (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  const masuk = async (u, laluan) => {
    await page.goto(asas + '/__kosong');
    await page.evaluate((x) => localStorage.setItem('uji_guser', JSON.stringify(x)), u);
    await page.goto(asas + '/' + laluan);
  };

  console.log('\n== Guruku: Ucapan Pagi ==');
  await page.goto(asas + '/__kosong');
  await page.evaluate((x) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('uji_gfs', JSON.stringify(x));
  }, data());
  const rekod = () => page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('uji_gfs'))).filter(([k]) => k.startsWith('ucapanPagi/') && k !== 'ucapanPagi/lain').map(([, v]) => v));
  const siap = () => page.waitForFunction(() => /\(\d+ ucapan\)/.test(document.querySelector('#up-tajuk').textContent) && !/Memuatkan/.test(document.querySelector('#up-list').textContent));
  const buka = async (u) => {
    await masuk(u, 'guru.html?tab=ucapan');
    await page.waitForSelector('#tab-ucapan:not([hidden])');
    await siap();
  };
  const simpan = async (nama, ucapan) => {
    await page.fill('#up-nama', nama);
    await page.fill('#up-ucapan', ucapan);
    await page.click('#btn-up-simpan');
    await page.waitForFunction((n) => document.querySelector('#up-status').textContent === `Ucapan ${n} disimpan.` && document.querySelector('#up-list').textContent.includes(n), nama);
  };

  await uji('tab, tarikh hari ini, cadangan guru bertugas; PDF tidak aktif selagi tiada catatan', async () => {
    await buka(GURU);
    assert.strictEqual(await page.inputValue('#up-date'), '2027-01-05');
    assert.deepStrictEqual(await teks('.up-cip'), ['AZIZAH BINTI ALI']);
    assert.ok(await page.isDisabled('#btn-up-pdf'));
    assert.ok(/Belum ada ucapan/.test(await page.innerText('#up-list')));
    assert.strictEqual(await page.locator('#up-nama-senarai option').count(), 2);
  });

  await uji('kedua-dua medan wajib', async () => {
    await page.click('#btn-up-simpan');
    assert.ok(/nama yang berucap/.test(await page.innerText('#up-status')));
    await page.click('.up-cip');
    assert.strictEqual(await page.inputValue('#up-nama'), 'AZIZAH BINTI ALI');
    await page.click('#btn-up-simpan');
    assert.ok(/ucapan atau maklumat/.test(await page.innerText('#up-status')));
    assert.deepStrictEqual(await rekod(), []);
  });

  await uji('draf dipulihkan selepas halaman dimuat semula', async () => {
    await page.fill('#up-ucapan', 'Draf belum disimpan');
    await buka(GURU);
    assert.deepStrictEqual([await page.inputValue('#up-nama'), await page.inputValue('#up-ucapan')], ['AZIZAH BINTI ALI', 'Draf belum disimpan']);
  });

  await uji('simpan dua ucapan mengikut turutan; baris baharu kekal; teks HTML tidak dilaksanakan; borang dan draf dikosongkan', async () => {
    await simpan('AZIZAH BINTI ALI', '1. Kebersihan kelas  \r\n2. Disiplin <b>masa</b>\n\n\n\n3. Peperiksaan');
    await page.clock.runFor(2000);
    await simpan('Pengetua', 'Selamat kembali ke sekolah');
    const r = await rekod();
    assert.deepStrictEqual(r.map((x) => [x.date, x.nama, x.ucapan, x.by, x.byName]), [
      ['2027-01-05', 'AZIZAH BINTI ALI', '1. Kebersihan kelas\n2. Disiplin <b>masa</b>\n\n3. Peperiksaan', 'guru1', 'AZIZAH BINTI ALI'],
      ['2027-01-05', 'Pengetua', 'Selamat kembali ke sekolah', 'guru1', 'AZIZAH BINTI ALI'],
    ]);
    assert.deepStrictEqual(await teks('.up-item h4'), ['1. AZIZAH BINTI ALI', '2. Pengetua']);
    assert.strictEqual(await page.locator('.up-teks b').count(), 0);
    assert.deepStrictEqual([await page.inputValue('#up-nama'), await page.inputValue('#up-ucapan')], ['', '']);
    assert.strictEqual(await page.evaluate(() => localStorage.getItem('guruku-ucapan-draf:guru1')), null);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'melimpah');
    await page.screenshot({ path: path.join(OUT, 'guruku-35-ucapan-pagi.png'), fullPage: true });
  });

  await uji('ubah catatan sendiri', async () => {
    await page.click('.up-item:nth-child(2) [data-action="edit"]');
    assert.strictEqual(await page.innerText('#btn-up-simpan-label'), 'Kemas Kini Ucapan');
    await page.fill('#up-ucapan', 'Selamat kembali');
    await page.click('#btn-up-simpan');
    await page.waitForFunction(() => /Dicatat oleh AZIZAH BINTI ALI, dikemas kini/.test(document.querySelector('.up-item:nth-child(2)').textContent));
    const r = await rekod();
    assert.deepStrictEqual([r.length, r[1].ucapan, r[1].by], [2, 'Selamat kembali', 'guru1']);
    assert.ok(!(await page.isVisible('#btn-up-batal')));
  });

  await uji('PDF: maklumat hari, kumpulan dan ucapan', async () => {
    const [muatTurun] = await Promise.all([page.waitForEvent('download'), page.click('#btn-up-pdf')]);
    assert.strictEqual(muatTurun.suggestedFilename(), 'Perhimpunan_Pagi_2027-01-05.pdf');
    await muatTurun.saveAs(path.join(OUT, 'guruku-ucapan-sebenar.pdf'));
  });

  await uji('guru lain boleh menambah tetapi tidak boleh mengubah; ketua boleh mengubah dan memadam', async () => {
    await buka(GURU2);
    assert.strictEqual(await page.locator('.up-item [data-action]').count(), 0);
    await page.clock.runFor(2000);
    await simpan('Ketua Pengawas', 'Pemeriksaan hari Khamis');
    assert.strictEqual(await page.locator('.up-item [data-action="edit"]').count(), 1);
    await buka(KETUA);
    assert.strictEqual(await page.locator('.up-item [data-action="delete"]').count(), 3);
    terima = false;
    await page.click('.up-item:nth-child(3) [data-action="delete"]');
    assert.strictEqual((await rekod()).length, 3);
    terima = true;
    await page.click('.up-item:nth-child(3) [data-action="delete"]');
    await page.waitForFunction(() => document.querySelectorAll('.up-item').length === 2);
    assert.strictEqual((await rekod()).length, 2);
  });

  await uji('tarikh lain: butang ‹ › melangkau hujung minggu; rekod mengikut tarikh; kumpulan daripada giliran', async () => {
    await page.click('#up-prev');
    await page.waitForFunction(() => /TARIKH LAIN/.test(document.querySelector('#up-list').textContent));
    await page.click('#up-prev');
    assert.strictEqual(await page.inputValue('#up-date'), '2027-01-01');
    await page.fill('#up-date', '2027-01-11');
    await siap();
    await simpan('Pengetua', 'Isnin minggu 2');
    const [muatTurun] = await Promise.all([page.waitForEvent('download'), page.click('#btn-up-pdf')]);
    await muatTurun.saveAs(path.join(OUT, 'guruku-ucapan-giliran.pdf'));
  });

  await uji('Admin → Menu menyenaraikan Ucapan Pagi; bar tab muat pada telefon dan desktop; tiada ralat JavaScript', async () => {
    await buka(ADMIN);
    const potong = () => page.evaluate(() => [...document.querySelectorAll('.tabs .tab-btn:not([hidden])')].filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.textContent.trim()));
    assert.deepStrictEqual(await potong(), []);
    await page.setViewportSize({ width: 1300, height: 850 });
    assert.deepStrictEqual(await potong(), []);
    await page.screenshot({ path: path.join(OUT, 'guruku-36-ucapan-desktop.png') });
    await masuk(ADMIN, 'admin.html');
    await page.click('.tab-btn[data-tab="menu"]');
    await page.waitForFunction(() => /Ucapan Pagi/.test(document.body.textContent));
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
