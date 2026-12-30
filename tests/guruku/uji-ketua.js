/* Ujian pelayar Guruku V1.62: Tukar ketua kumpulan guru bertugas (Ketua → Kumpulan, Admin sahaja).
 *   node tests/guruku/uji-ketua.js                      → public/guruku/
 *   node tests/guruku/uji-ketua.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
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
const STAF = {
  s1: ['HASLINDA BINTI YUSOFF', 'ketua'],
  s2: ['NOR HAMIDAH BINTI AHMAD', 'ketua'],
  s3: ['AZIZAH BINTI ALI', 'guru'],
  s4: ['NORADILA BINTI NOR RUSLI', 'guru'],
  s5: ['IBRAHIM BIN KADRI', 'admin'],
};

const jadual = (tahun, minggu, mondayDate, teamId) => ({
  tahun,
  minggu,
  mondayDate,
  teamId,
  days: { [mondayDate]: [{ guru: 'AZIZAH BINTI ALI', tugasan: 'KEHADIRAN' }] },
  threeK: { T1: 'AZIZAH BINTI ALI' },
  cuti: [],
  tidakHadir: {},
  savedByName: 'HASLINDA BINTI YUSOFF',
});

function data() {
  const giliran = (minggu, mondayDate, teamId, kumpulan) => ({ minggu, mondayDate, teamId, kumpulan, pentadbir: 'Penolong Kanan', cuti: false, catatan: '' });
  const d = {
    'meta/dataVersion': {},
    'classes/c1': { name: 'T1 Berlian' },
    'weeks/w1': { week: 1, mondayDate: '2027-01-04' },
    'weeks/w2': { week: 2, mondayDate: '2027-01-11' },
    'weeks/w3': { week: 3, mondayDate: '2027-01-18' },
    'weeks/w4': { week: 4, mondayDate: '2027-01-25' },
    'dutyTeams/2026_s1': { tahun: 2026, name: 'Kumpulan 1', ownerKey: 's1', ketuaName: STAF.s1[0], members: ['s1'], tidakBoleh: {} },
    'dutyTeams/2027_s1': { tahun: 2027, name: 'Kumpulan 1', ownerKey: 's1', ketuaName: STAF.s1[0], members: ['s1', 's3'], ketuaBertugas: true, tidakBoleh: { s3: ['KLINIK PAGI'] } },
    'dutyTeams/2027_s2': { tahun: 2027, name: 'Kumpulan 2', ownerKey: 's2', ketuaName: STAF.s2[0], members: ['s2'], ketuaBertugas: true, tidakBoleh: {} },
    'dutySettings/2027': {
      tugasan: ['KLINIK PAGI', 'KEHADIRAN'],
      catatan: 'Catatan 2027',
      giliran: [
        giliran(1, '2027-01-04', '2027_s1', 'Kumpulan 1'),
        giliran(2, '2027-01-11', '2027_s1', 'Kumpulan 1'),
        giliran(3, '2027-01-18', '2027_s2', 'Kumpulan 2'),
        giliran(4, '2027-01-25', '2027_s1', 'Kumpulan 1'),
      ],
    },
    'dutyRoster/2027_1': jadual(2027, 1, '2027-01-04', '2027_s1'),
    'dutyRoster/2027_2': jadual(2027, 2, '2027-01-11', '2027_s1'),
    'dutyRoster/2027_3': jadual(2027, 3, '2027-01-18', '2027_s2'),
    'dutyRoster/2026_1': jadual(2026, 1, '2026-01-12', '2026_s1'),
    'publicDuty/2027-01-04': { date: '2027-01-04', kumpulan: 'Kumpulan 1', ketua: STAF.s1[0], entries: [] },
    'publicDuty/2027-01-11': { date: '2027-01-11', kumpulan: 'Kumpulan 1', ketua: STAF.s1[0], entries: [] },
  };
  [ADMIN, KETUA, GURU].forEach((u) => {
    d['users/' + u.uid] = { name: u.displayName, email: u.email, role: u.role };
  });
  Object.keys(STAF).forEach((id) => {
    d['staff/' + id] = { name: STAF[id][0], role: STAF[id][1], emails: [] };
  });
  d['emailRoles/' + ADMIN.email] = { staffId: 's5', role: 'admin', name: ADMIN.displayName };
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
    viewport: { width: 390, height: 844 },
  });
  await pasang(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  await page.clock.setFixedTime(new Date('2027-01-13T10:00:00+08:00'));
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

  console.log('\n== Guruku: tukar ketua kumpulan ==');
  const asal = data();
  await page.goto(asas + '/__kosong');
  await page.evaluate((x) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('uji_gfs', JSON.stringify(x));
  }, asal);
  const fsSemua = () => page.evaluate(() => JSON.parse(localStorage.getItem('uji_gfs')));
  const bukaKumpulan = async (u, id) => {
    await masuk(u, 'ketua.html');
    await page.waitForFunction(() => document.querySelector('#roster-team').options.length > 1 && document.querySelector('.duty-day'));
    await page.click('.tab-btn[data-tab="kumpulan"]');
    await page.selectOption('#team-select', id);
    await page.waitForFunction((x) => /Ketua: /.test(document.querySelector('#team-owner').textContent) && document.querySelector('#team-select').value === x, id);
  };

  await uji('butang untuk admin sahaja', async () => {
    await bukaKumpulan(KETUA, '2027_s1');
    assert.ok(!(await page.isVisible('#btn-tukar-ketua')));
    await bukaKumpulan(ADMIN, '2027_s1');
    assert.ok(await page.isVisible('#btn-tukar-ketua'));
    assert.ok(!(await page.isVisible('#tukar-ketua')));
  });

  await uji('borang: ketua kumpulan lain tidak boleh dipilih; amaran peranan; batal tidak menulis apa-apa', async () => {
    await page.click('#btn-tukar-ketua');
    const pilihan = await page.$$eval('#tukar-ketua-baharu option', (x) => x.map((o) => [o.value, o.disabled]));
    assert.deepStrictEqual(pilihan.map((p) => p[0]).sort(), ['', 's2', 's3', 's4', 's5']);
    assert.deepStrictEqual(pilihan.filter((p) => p[1]).map((p) => p[0]), ['s2']);
    assert.ok(await page.isChecked('#tukar-ketua-lama'));
    await page.selectOption('#tukar-ketua-baharu', 's4');
    assert.ok(/NORADILA.*belum ada peranan/.test(await page.innerText('#tukar-ketua-peranan')));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'melimpah');
    await page.locator('#team-ketua-field').screenshot({ path: path.join(OUT, 'guruku-34-tukar-ketua.png') });
    terima = false;
    await page.click('#btn-tukar-ketua-simpan');
    await page.waitForFunction(() => !document.querySelector('#btn-tukar-ketua-simpan').disabled);
    terima = true;
    assert.ok(/Daripada: HASLINDA[\s\S]*Kepada: NORADILA/.test(dialog.at(-1)), dialog.at(-1));
    await page.click('#btn-tukar-ketua-batal');
    assert.ok(!(await page.isVisible('#tukar-ketua')));
    const d = await fsSemua();
    Object.keys(asal).filter((k) => /^duty|^publicDuty/.test(k)).forEach((k) => assert.deepStrictEqual(d[k], asal[k], k));
  });

  await uji('simpan: ahli, pengecualian, giliran dan jadual berpindah; kumpulan dan tahun lain tidak berubah', async () => {
    await page.click('#btn-tukar-ketua');
    await page.selectOption('#tukar-ketua-baharu', 's4');
    await page.click('#btn-tukar-ketua-simpan');
    await page.waitForSelector('#tukar-ketua-siap');
    const mesej = await page.innerText('#tukar-ketua-siap');
    assert.ok(/Kumpulan 1 kini diketuai NORADILA.*3 ahli, 3 minggu giliran, 2 jadual mingguan.*peranan/.test(mesej), mesej);
    await page.waitForFunction(() => /NORADILA/.test(JSON.parse(localStorage.getItem('uji_gfs'))['publicDuty/2027-01-11'].ketua));
    const d = await fsSemua();
    assert.strictEqual(d['dutyTeams/2027_s1'], undefined);
    const t = d['dutyTeams/2027_s4'];
    assert.deepStrictEqual([t.name, t.ownerKey, t.ketuaName, [...t.members].sort(), t.ketuaBertugas, t.tidakBoleh], ['Kumpulan 1', 's4', STAF.s4[0], ['s1', 's3', 's4'], true, { s3: ['KLINIK PAGI'] }]);
    assert.deepStrictEqual(d['dutySettings/2027'].giliran.map((g) => g.teamId), ['2027_s4', '2027_s4', '2027_s2', '2027_s4']);
    assert.strictEqual(d['dutySettings/2027'].catatan, 'Catatan 2027');
    assert.deepStrictEqual(d['dutyRoster/2027_1'], { ...asal['dutyRoster/2027_1'], teamId: '2027_s4' });
    assert.strictEqual(d['dutyRoster/2027_2'].teamId, '2027_s4');
    ['dutyRoster/2027_3', 'dutyRoster/2026_1', 'dutyTeams/2027_s2', 'dutyTeams/2026_s1', 'publicDuty/2027-01-04'].forEach((k) => assert.deepStrictEqual(d[k], asal[k], k));
    assert.ok(d['meta/dataVersion'].dutyRoster, 'versi cache jadual tidak dinaikkan');
    assert.strictEqual(await page.inputValue('#team-select'), '2027_s4');
  });

  await uji('tab Jadual terus memakai kumpulan itu, tanpa kumpulan berganda', async () => {
    await page.click('.tab-btn[data-tab="jadual"]');
    assert.strictEqual(await page.inputValue('#roster-team'), '2027_s4');
    assert.strictEqual(await page.locator('#roster-team option').count(), 3);
    assert.ok(/KEHADIRAN/.test(await page.textContent('#roster-days')));
  });

  await uji('ketua lama tidak kekal dan nama kumpulan lalai mengikut ketua baharu', async () => {
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('uji_gfs'));
      d['dutyTeams/2027_s2'].name = 'Kumpulan NOR HAMIDAH BINTI AHMAD';
      localStorage.setItem('uji_gfs', JSON.stringify(d));
    });
    await bukaKumpulan(ADMIN, '2027_s2');
    await page.click('#btn-tukar-ketua');
    await page.selectOption('#tukar-ketua-baharu', 's5');
    await page.uncheck('#tukar-ketua-lama');
    await page.click('#btn-tukar-ketua-simpan');
    await page.waitForSelector('#tukar-ketua-siap');
    assert.ok(!/peranan/.test(await page.innerText('#tukar-ketua-siap')));
    const d = await fsSemua();
    assert.deepStrictEqual([d['dutyTeams/2027_s5'].members, d['dutyTeams/2027_s5'].name, d['dutySettings/2027'].giliran[2].kumpulan], [['s5'], 'Kumpulan IBRAHIM BIN KADRI', 'Kumpulan IBRAHIM BIN KADRI']);
  });

  await uji('guru melihat ketua baharu dan giliran yang betul; tiada ralat JavaScript', async () => {
    await masuk(GURU, 'guru.html?tab=jadual');
    await page.click('.tab-btn[data-tab="jadual"]');
    await page.selectOption('#jadual-week', '4');
    await page.waitForSelector('#giliran-minggu');
    await page.waitForFunction(() => /NORADILA BINTI NOR RUSLI\s*Ketua/.test(document.querySelector('#giliran-minggu').textContent));
    assert.ok(/giliran anda: M1, M2, M4/.test(await page.textContent('#jadual-view')));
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
