/* Tangkapan skrin tambahan untuk buku manual (portal, Guruku, Wardenku). Data contoh sahaja; API dipintas.
 * Jubin portal dibaca daripada Firestore awam (baca sahaja). Guna: node -r ./manual/alat/kait.js manual/alat/tambahan.js [portal|guruku|wardenku] */
const path = require('path');
const fs = require('fs');
const http = require('http');
const T = path.join(__dirname, '..', '..', 'tests');
module.paths.push(path.join(T, 'node_modules'));
require(path.join(T, 'pelindung'));
const { chromium } = require('playwright-core');
const { FIREBASE_TIRUAN } = require(path.join(T, 'sidia', 'pelayan'));
const { FIRESTORE_TIRUAN } = require(path.join(T, 'portal', 'firestore-tiruan'));
const { FIREBASE_WARDENKU_TIRUAN } = require(path.join(T, 'wardenku', 'firebase-tiruan'));
const guruku = require(path.join(T, 'guruku', 'firebase-tiruan'));
const PUBLIK = path.join(__dirname, '..', '..', 'public');
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.ttf': 'font/ttf' };
const TELEFON = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const UMUM = { locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur' };

function nilai(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(nilai);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, nilai(x)]));
  return v.timestampValue || null;
}
function hidang(akar) {
  const s = http.createServer((req, res) => {
    let l = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (l === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!DOCTYPE html><p></p>'); }
    if (l.endsWith('/')) l += 'index.html';
    const f = path.join(akar, l);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(l === '/sw.js' ? '/* */' : fs.readFileSync(f));
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ s, asas: 'http://127.0.0.1:' + s.address().port })));
}
const rehat = (page, ms) => page.waitForTimeout(ms || 900);
const cuba = async (nama, fn) => { try { await fn(); console.log('ok ' + nama); } catch (e) { console.log('GAGAL ' + nama + ' ' + String(e.message || e).slice(0, 300)); } };

/* data contoh Enrolmen (daripada tests/portal/uji-enrolmen.js) */
const DATA_ENR = (() => {
const kelas = (a, b, c, d, e) => ({ BERLIAN: { jumlah: a, L: 0, P: 0 }, DELIMA: { jumlah: b, L: 0, P: 0 }, INTAN: { jumlah: c, L: 0, P: 0 }, MUTIARA: { jumlah: d, L: 0, P: 0 }, NILAM: { jumlah: e, L: 0, P: 0 } });
const DATA = { jumlah: 726, jantina: { L: 363, P: 363 }, asrama: { ya: 726, tidak: 0 }, dlp: { ya: 201, tidak: 525 }, bidang: { SAINS: 288 }, kaum: { MELAYU: 695, CINA: 16, INDIA: 10, 'BUMIPUTERA SABAH DAN SARAWAK': 5 }, agama: { ISLAM: 705, 'LAIN-LAIN': 21 }, oku: 0,
  tingkatan: { 1: { jumlah: 148, L: 75, P: 73, kelas: kelas(32, 29, 29, 29, 29) }, 2: { jumlah: 147, L: 73, P: 74, kelas: kelas(31, 30, 30, 30, 26) }, 3: { jumlah: 143, L: 72, P: 71, kelas: kelas(29, 34, 32, 31, 17) },
    4: { jumlah: 144, L: 73, P: 71, kelas: kelas(29, 30, 30, 30, 25) }, 5: { jumlah: 144, L: 70, P: 74, kelas: kelas(30, 31, 29, 29, 25) } }, dikemaskini: '2026-12-02T04:29:00.000Z' };
const tetapan = (seksyen) => ({ kad: { apiUrl: '/__enr' }, enrolmen: { papar: true, tajuk: 'Enrolmen Murid 2026',
  seksyen: Object.assign({ jantina: true, asrama: false, dlp: true, bidang: true, tingkatan: true, kelas: true, kaum: false, agama: false, oku: false }, seksyen || {}),
  manual: [{ label: 'Bilangan kelas', nilai: '25', sub: '5 kelas setiap tingkatan', ikon: 'school', warna: '#C8141C', papar: true }, { label: 'Bilangan guru', nilai: '66', sub: '', ikon: 'users', warna: '#1B3A9E', papar: true },
    { label: 'Bilangan dorm', nilai: '50', sub: 'Asrama SM Sains Kuala Selangor', ikon: 'bed', warna: '#B7791F', papar: true }, { label: 'Kakitangan sokongan', nilai: '24', sub: '', ikon: 'info-circle', warna: '#1B3A9E', papar: true }] } });
return { DATA, enrolmen: tetapan().enrolmen };
})();

async function portal(browser) {
  const j = await (await fetch('https://firestore.googleapis.com/v1/projects/mykusess/databases/(default)/documents/apps?pageSize=100')).json();
  const apps = {};
  (j.documents || []).forEach((d) => { apps[d.name.split('/').pop()] = Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, nilai(x)])); });
  console.log('jubin: ' + Object.keys(apps).length);
  const { s, asas } = await hidang(PUBLIK);
  const QR = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><rect width='200' height='200' rx='14' fill='#fff' stroke='#d9cfcb' stroke-width='3'/><g fill='#333'><path d='M20 20h46v46H20zM134 20h46v46h-46zM20 134h46v46H20z'/></g><g fill='#fff'><path d='M29 29h28v28H29zM143 29h28v28h-28zM29 143h28v28H29z'/></g><g fill='#333'><path d='M36 36h14v14H36zM150 36h14v14h-14zM36 150h14v14H36z'/></g><text x='100' y='108' font-family='Arial' font-weight='700' font-size='23' text-anchor='middle' fill='#B3122E'>CONTOH QR</text></svg>");
  const kini = Date.now(), hari = 86400000;
  const info = {
    i1: { tajuk: 'Sesi persekolahan 2027', isi: 'Sesi persekolahan 2027 bermula pada 4 Januari 2027. Sila semak jadual waktu dalam Jadualku.', penting: true, tarikh: new Date(kini - hari).toISOString() },
    i2: { tajuk: 'Laporan PBD boleh dimuat turun', isi: 'Ibu bapa boleh melihat laporan PBD anak melalui jubin PBDku menggunakan ID DELIMa murid.', penting: false, tarikh: new Date(kini - 4 * hari).toISOString() },
  };
  const dok = { apps, info, settings: { kad: { apiUrl: 'https://script.google.com/macros/s/CONTOH/exec', arahanBayaran: 'Nama bank: No. akaun sekolah\nJumlah: RM10.00\nRujukan: Nama murid + GANTI KAD', qrUrl: QR }, enrolmen: DATA_ENR.enrolmen } };
  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({}, UMUM, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (q) => q.fulfill({ contentType: 'text/javascript', body: /firebase-app-compat/.test(q.request().url()) ? FIREBASE_TIRUAN + FIRESTORE_TIRUAN : '' }));
    await ctx.route('https://script.google.com/macros/s/**', (q) => {
      let b = {}; try { b = JSON.parse(q.request().postData() || '{}'); } catch (e) {}
      let r = { ok: true, data: /enrol/i.test(JSON.stringify(b.action || b.fn || '')) ? DATA_ENR.DATA : null };
      if (b.fn === 'peranan') r.data = { peranan: 'GURU', nama: 'CIKGU CONTOH', sebab: '' };
      if (b.action === 'kad_cari') r = { ok: true, murid: { nama: 'AHMAD BIN ALI', tingkatan: '3', kelas: 'BERLIAN', dorm: 'A1', delima: 'm-1000001@moe-dl.edu.my' }, yuran: 10 };
      if (b.action === 'kad_hantar') r = { ok: true, id: 'KAD-2027-001', nama: 'AHMAD BIN ALI' };
      q.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(r) });
    });
    const page = await ctx.newPage(); page.setDefaultTimeout(12000);
    page.on('dialog', (d) => d.accept());
    return { ctx, page };
  }
  async function buka(page, emel, kump, nama, hash) {
    await page.goto(asas + '/__kosong');
    await page.evaluate(([d, e, k, n]) => {
      localStorage.clear(); localStorage.setItem('uji_fs', JSON.stringify(d)); localStorage.setItem('mk_info_dilihat', '2020');
      if (e) { localStorage.setItem('uji_emel', e); localStorage.setItem('uji_fb', e); localStorage.setItem('mk_peranan', JSON.stringify({ uid: 'uid-' + e, kump: k, nama: n, masa: Date.now() })); }
    }, [dok, emel, kump, nama]);
    await page.goto(asas + '/' + (hash || ''));
    await page.waitForLoadState('networkidle').catch(() => {});
    await rehat(page, 1300);
  }
  const G = ['cikgu.contoh@moe-dl.edu.my', 'guru', 'CIKGU CONTOH'], MU = ['ahmad.contoh@moe-dl.edu.my', 'murid', 'AHMAD BIN ALI'];
  const foto = (page, n, penuh) => page.screenshot({ path: n + '.png', fullPage: !!penuh });
  let k = await konteks(TELEFON);
  await cuba('guru', async () => { await buka(k.page, ...G); await foto(k.page, 'm-portal-guru'); await foto(k.page, 'm-portal-guru-penuh', true); });
  await cuba('kategori', async () => { await k.page.locator('button', { hasText: 'Kurikulum' }).first().click(); await rehat(k.page); await foto(k.page, 'm-portal-kategori'); await k.page.locator('button', { hasText: 'Semua' }).first().click(); });
  await cuba('popup', async () => { await k.page.locator('.role-card', { hasText: 'Kelasku' }).first().click(); await rehat(k.page); await foto(k.page, 'm-portal-popup'); });
  await cuba('kongsi', async () => { await buka(k.page, ...G); await k.page.locator('.tab-btn', { hasText: 'Kongsi' }).click(); await rehat(k.page); await foto(k.page, 'm-portal-kongsi'); });
  await cuba('info', async () => { await buka(k.page, ...G); await foto(k.page, 'm-portal-titik'); await k.page.locator('.tab-btn', { hasText: 'Info' }).click(); await rehat(k.page); await foto(k.page, 'm-portal-info'); });
  await cuba('en', async () => { await buka(k.page, ...G); await k.page.locator('button', { hasText: /^EN$/ }).first().click(); await rehat(k.page); await foto(k.page, 'm-portal-en'); });
  await cuba('murid', async () => { await buka(k.page, ...MU); await foto(k.page, 'm-portal-murid'); });
  await cuba('enrolmen', async () => { await buka(k.page, ...G, '#enrolmen'); await rehat(k.page, 1500); await foto(k.page, 'm-enrolmen', true); });
  await cuba('awam', async () => { await buka(k.page, ''); await foto(k.page, 'm-portal-awam'); });
  await cuba('hubungi telefon', async () => { await buka(k.page, '', '', '', '#hubungi'); await rehat(k.page, 6000); await foto(k.page, 'm-hubungi-1'); await k.page.evaluate(() => document.querySelector('.hub-senarai').scrollIntoView({ block: 'center' })); await rehat(k.page, 2500); await foto(k.page, 'm-hubungi-2'); await buka(k.page, ''); });
  await cuba('panduan', async () => { await k.page.locator('.tab-btn', { hasText: 'Panduan' }).click(); await rehat(k.page); await foto(k.page, 'm-portal-panduan'); });
  await cuba('kad', async () => {
    await buka(k.page, '', '', '', '#kad'); await k.page.fill('#kDelima', 'm-1000001'); await foto(k.page, 'm-kad-1');
    await k.page.click('#kBtnCari'); await k.page.waitForSelector('#kTel'); await k.page.fill('#kNama', 'ALI BIN ABU'); await k.page.fill('#kTel', '012-3456789');
    await k.page.selectOption('#kSebab', 'Hilang'); await rehat(k.page); await foto(k.page, 'm-kad-2', true);
    await k.page.setInputFiles('#kResit', { name: 'resit-ganti-kad.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(48000, 37) });
    await rehat(k.page); await k.page.check('#kSah'); await foto(k.page, 'm-kad-3', true);
    await k.page.click('#kBtnHantar'); await rehat(k.page); await foto(k.page, 'm-kad-4');
  });
  await k.ctx.close();
  k = await konteks({ viewport: { width: 1366, height: 800 } });
  await cuba('desktop', async () => { await buka(k.page, ...G); await foto(k.page, 'm-portal-desktop'); });
  await cuba('hubungi', async () => { await buka(k.page, '', '', '', '#hubungi'); await rehat(k.page, 5000); await foto(k.page, 'm-portal-hubungi', true); });
  await k.ctx.close(); s.close();
}

async function gurukuSet(browser) {
  const { s, asas } = await hidang(path.join(PUBLIK, 'guruku'));
  const U = { uid: 'u1', email: 'cikgu.contoh@kusess.edu.my', displayName: 'AMINAH BINTI ALI' };
  const N = ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM'], TGL = '2026-12-03', M0 = '2026-11-30';
  const GR = ['AMINAH BINTI ALI', 'ZAINAB BINTI OMAR', 'BADRUL BIN HASSAN', 'TAN MEI LING', 'SARAVANAN A/L MUTHU', 'CHE SITI BINTI YUSOF'];
  const MR = ['ADAM BIN ZAKI', 'AISYAH BINTI RAHMAN', 'BALQIS BINTI AZMAN', 'CHONG WEI', 'DANIA BINTI ISA', 'FARAH BINTI JALIL', 'HARITH BIN ISMAIL', 'KAMAL BIN LOKMAN'];
  const TG = ['KLINIK PAGI', 'KLINIK PETANG', 'KEHADIRAN', 'LAPORAN HARIAN', 'UCAPAN PAGI'];
  const hariKe = (i) => new Date(Date.parse(M0 + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
  const days = {}; [0, 1, 2, 3, 4].forEach((i) => { days[hariKe(i)] = TG.filter((t) => t !== 'UCAPAN PAGI' || (i > 0 && i < 4)).map((t, k) => ({ guru: GR[(i + k) % 6], tugasan: t })); });
  const d = { 'users/u1': { name: U.displayName, email: U.email, role: 'admin' }, 'meta/dataVersion': {}, 'meta/keberadaanSync': { at: TGL + 'T08:45:00+08:00', status: 'ok', rekod: 4, hari: 30 },
    'reasons/r1': { text: 'Sakit', order: 1 }, 'reasons/r2': { text: 'Urusan keluarga', order: 2 }, 'reasons/r3': { text: 'Lain-lain', order: 3 },
    'klinikReasons/r1': { text: 'Demam', order: 1 }, 'klinikReasons/r2': { text: 'Sakit perut', order: 2 }, 'klinikReasons/r3': { text: 'Lain-lain', order: 3 },
    'weeks/w43': { week: 43, mondayDate: '2026-11-23' }, 'weeks/w44': { week: 44, mondayDate: M0 }, 'weeks/w45': { week: 45, mondayDate: '2026-12-07' },
    ['publicDuty/' + TGL]: { date: TGL, tahun: 2026, minggu: 44, kumpulan: 'Kumpulan 1', ketua: GR[5], entries: days[TGL] },
    'dutyTeams/t1': { tahun: 2026, name: 'Kumpulan 1', ketua: 'u1', ketuaUid: 'u1', ketuaName: GR[5], members: GR.slice(0, 5).map((x) => ({ name: x, nama: x })) },
    'dutyRoster/2026_44': { tahun: 2026, minggu: 44, mondayDate: M0, teamId: 't1', cuti: [], days, threeK: Object.fromEntries([1, 2, 3, 4, 5].map((t) => [String(t), GR[t - 1]])) },
    ['keberadaan/' + TGL]: { date: TGL, entries: [
      { nama: GR[1], jenis: 'Kursus', kod: 'KURSUS', kategori: 'RASMI', penganjur: 'PPD Kuala Selangor', tempat: 'Bilik Mesyuarat PPD', nota: '', relief: 'Ya', mula: TGL, akhir: TGL },
      { nama: GR[2], jenis: 'Mesyuarat', kod: 'MESY', kategori: 'RASMI', penganjur: 'JPN Selangor', tempat: 'Shah Alam', nota: '', relief: 'Ya', mula: TGL, akhir: '2026-12-04' },
      { nama: GR[3], jenis: 'Cuti Sakit', kod: 'MC', kategori: 'CUTI', penganjur: '', tempat: '', nota: '', relief: 'Ya', mula: TGL, akhir: TGL }] },
    'kerosakan/k1': { tarikh: TGL, lokasi: 'Blok Akademik', butiran: 'Kelas T4 Delima', kategori: 'ELEKTRIK', keterangan: 'Lampu di bahagian belakang kelas tidak menyala.', tahap: 'BIASA', status: 'BAHARU', catatan: '', thumb: '', adaGambar: false, reportedBy: 'u1', reportedByName: GR[0], createdAt: TGL + 'T08:00:00+08:00', updatedAt: TGL + 'T08:00:00+08:00' },
    'kerosakan/k2': { tarikh: '2026-12-02', lokasi: 'Makmal Komputer', butiran: 'Makmal 1', kategori: 'ICT', keterangan: 'Projektor tidak dapat dihidupkan.', tahap: 'SEGERA', status: 'TINDAKAN', catatan: 'Juruteknik dimaklumkan', thumb: '', adaGambar: false, reportedBy: 'u2', reportedByName: GR[1], createdAt: '2026-12-02T08:00:00+08:00', updatedAt: '2026-12-02T10:00:00+08:00' },
    'kerosakan/k3': { tarikh: '2026-12-01', lokasi: 'Asrama', butiran: 'Blok B', kategori: 'PAIP', keterangan: 'Paip sinki bocor.', tahap: 'BIASA', status: 'SELESAI', catatan: 'Dibaiki', thumb: '', adaGambar: false, reportedBy: 'u2', reportedByName: GR[2], createdAt: '2026-12-01T08:00:00+08:00', updatedAt: '2026-12-02T10:00:00+08:00' } };
  GR.forEach((n, i) => { d['staff/g' + i] = { name: n, emails: [i ? 'g' + i + '@kusess.edu.my' : U.email], role: i === 5 ? 'ketua' : 'guru', order: i }; });
  [1, 2, 3, 4, 5].forEach((t) => N.forEach((n, i) => { const id = 'c' + t + i; d['classes/' + id] = { name: 'T' + t + ' ' + n, studentCount: 28 };
    if (t < 4 || i < 2) d['attendance/' + id + '_' + TGL] = { classId: id, date: TGL, presentCount: 28 - (i % 3), totalCount: 28, absentees: MR.slice(0, i % 3).map((x) => ({ name: x, reason: 'Sakit' })), savedBy: 'u1' }; }));
  MR.forEach((n, i) => { d['students/s' + i] = { name: n, classId: 'c42', idNumber: 'M' + i }; });
  [[0, 'PAGI', 'Demam'], [2, 'PAGI', 'Sakit perut'], [4, 'PETANG', 'Demam']].forEach(([i, sesi, r]) => { d['klinik/k' + i] = { date: TGL, studentId: 's' + i, name: MR[i], classId: 'c42', className: 'T4 INTAN', reason: r, sesi, addedBy: 'u1', addedByName: GR[0] }; });
  const ctx = await browser.newContext(Object.assign({}, UMUM, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }));
  await guruku.pasang(ctx);
  const page = await ctx.newPage(); page.setDefaultTimeout(9000);
  page.on('dialog', (x) => x.accept()); page.on('pageerror', (e) => console.log('[ralat] ' + String(e).slice(0, 200)));
  await page.clock.setFixedTime(new Date(TGL + 'T09:10:00+08:00'));
  const buka = async (l) => { await page.goto(asas + '/__kosong'); await page.evaluate(([a, b]) => { localStorage.clear(); localStorage.setItem('uji_gfs', JSON.stringify(a)); localStorage.setItem('uji_guser', JSON.stringify(b)); }, [d, U]); await page.goto(asas + '/' + l); await page.waitForLoadState('networkidle').catch(() => {}); await rehat(page, 1200); };
  const foto = (n, penuh) => page.screenshot({ path: n + '.png', fullPage: penuh !== false });
  const tab = async (t) => { await page.click('.tab-btn[data-tab="' + t + '"]'); await rehat(page, 1000); };
  await cuba('dashboard', async () => { await buka('index.html'); await foto('m-guruku-dashboard'); });
  await cuba('kehadiran', async () => { await buka('guru.html'); await page.selectOption('#class-select', { label: await page.evaluate(() => [...document.querySelector('#class-select').options].find((o) => /T4 INTAN/i.test(o.textContent)).textContent) }); await rehat(page, 1000);
    const kotak = page.locator('#student-list input[type=checkbox]'); console.log('kotak ' + await kotak.count()); if (await kotak.count()) { await kotak.nth(1).click({ force: true }); await kotak.nth(3).click({ force: true }); } await rehat(page); await foto('m-guruku-hadir'); console.log((await page.locator('#student-list').innerHTML()).slice(0, 700)); });
  await cuba('status tingkatan', async () => { await page.click('#btn-tgkt-toggle'); await rehat(page); await page.locator('#tgkt-pilih button').nth(0).click().catch(() => {}); await rehat(page); await foto('m-guruku-tingkatan'); });
  for (const [t, n] of [['klinik', 'klinik'], ['jadual', 'jadual'], ['analisa', 'analisa'], ['kerosakan', 'kerosakan'], ['keberadaan', 'keberadaan']]) await cuba(n, async () => { await buka('guru.html'); await tab(t); await foto('m-guruku-' + n); });
  await cuba('ketua', async () => { await buka('ketua.html'); await foto('m-guruku-ketua'); await tab('kumpulan'); await foto('m-guruku-kumpulan'); });
  await cuba('admin', async () => { await buka('admin.html'); await tab('guru'); await foto('m-guruku-admin-guru'); });
  await ctx.close(); s.close();
}

async function wardenkuSet(browser) {
  const { s, asas } = await hidang(PUBLIK);
  const t = Date.now(), H = (n) => new Date(t + 8 * 3600000 + n * 86400000).toISOString().slice(0, 10);
  const mohon = (id, nama, kelas, jenis, sebab, status, n) => [id, { mohonId: id, studentName: nama, studentClass: kelas, type: jenis, dateOut: H(1), timeOut: '14:00', dateBack: jenis === 'outing' ? H(1) : H(3), timeBack: '18:00', reason: sebab, status, requestedBy: 'ibubapa', approverNote: '', approverRole: status === 'approved' ? 'Warden' : '', decisionAt: null, createdAt: t - n * 3600000 }];
  const data = { schedules: { a: { label: 'Outing/Lawatan - Januari', dateStart: H(9), timeStart: '12:30', dateEnd: H(9), timeEnd: '18:00' }, b: { label: 'Pulang Bermalam 1', dateStart: H(21), timeStart: '16:30', dateEnd: H(24), timeEnd: '18:00' } },
    students: {}, settings: {}, staffRoles: { 'warden@kusess.edu.my': { roles: ['warden', 'guru', 'pentadbir', 'admin', 'pondok', 'suwarden'], name: 'Cikgu Warden' } },
    requests: Object.fromEntries([mohon('OUT-1021', 'AHMAD BIN ALI', '4 BERLIAN', 'outing', 'Rawatan gigi di klinik', 'pending', 2), mohon('PB-1022', 'SITI BINTI ABU', '5 NILAM', 'balik', 'Majlis perkahwinan ahli keluarga', 'pending', 5), mohon('OUT-1019', 'CHONG WEI', '3 INTAN', 'outing', 'Urusan pasport', 'approved', 30)]),
    makluman: { m1: { studentName: 'DANIA BINTI ISA', studentClass: '2 DELIMA', jenis: 'lewat', jenisLabel: 'Lewat kembali', sebab: 'Kenderaan rosak', alasan: 'Kenderaan rosak', tarikhKembali: H(0), masaKembali: '20:30', status: 'baharu', createdAt: t - 3600000 } } };
  const ctx = await browser.newContext(Object.assign({}, UMUM, TELEFON));
  await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_WARDENKU_TIRUAN : '' }));
  await ctx.route('https://script.google.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'tiruan' }) }));
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.on('dialog', (x) => x.accept());
  page.on('pageerror', (e) => console.log('[ralat] ' + String(e).slice(0, 200)));
  const buka = async (q, emel) => { await page.goto(asas + '/__kosong'); await page.evaluate(([d, e]) => { localStorage.clear(); localStorage.setItem('uji_wfs', JSON.stringify(d)); localStorage.setItem('uji_wemel', e); localStorage.setItem('uji_wuser', e); }, [data, emel || 'warden@kusess.edu.my']); await page.goto(asas + '/wardenku/' + (q || '')); await page.waitForLoadState('networkidle').catch(() => {}); await rehat(page, 1500); };
  for (const [jubin, nama] of [['Warden', 'warden'], ['Peranti Pondok Jaga', 'pondok'], ['SU Warden', 'su'], ['Guru', 'guru']]) await cuba(jubin, async () => {
    await buka(''); await page.evaluate((j) => { const c = [...document.querySelectorAll('.role-card')].find((x) => x.innerText.split('\n').map((y) => y.trim()).includes(j)); if (!c) throw new Error('tiada jubin: ' + [...document.querySelectorAll('.role-card')].map((x) => x.innerText).join('|')); c.click(); }, jubin); await rehat(page, 1800); await page.screenshot({ path: 'm-wardenku-' + nama + '.png' });
    const tabs = await page.evaluate(() => [...document.querySelectorAll('nav button')].map((b) => b.innerText.replace(/\s+/g, ' ').trim())); console.log(jubin + ' tab: ' + JSON.stringify(tabs));
    for (const t2 of tabs) { if (nama !== 'warden') break; await page.locator('nav button', { hasText: t2.replace(/\s*\d+$/, '') }).first().click().catch(() => {}); await rehat(page, 700); await page.screenshot({ path: 'm-wardenku-warden-' + t2.toLowerCase().replace(/[^a-z]+/g, '-') + '.png' }); }
  });
  await cuba('ibu bapa', async () => { await buka('?buka=permohonan', 'ibu.contoh@gmail.com'); await page.evaluate(() => { const e = [...document.querySelectorAll('button,label,[role=tab],[onclick]')].filter((x) => x.innerText.trim() === 'Ibu Bapa').pop(); console.log(e && e.outerHTML); e.click(); }); await rehat(page, 1500); await page.screenshot({ path: 'm-wardenku-ibubapa.png', fullPage: true }); await page.locator('button', { hasText: /Teruskan sebagai/i }).first().click({ timeout: 3000 }).catch(() => {}); await rehat(page, 1800); await page.screenshot({ path: 'm-wardenku-borang.png', fullPage: true }); });
  await cuba('makluman', async () => { await buka('?buka=makluman', 'ibu.contoh@gmail.com'); await page.screenshot({ path: 'm-wardenku-makluman.png', fullPage: true }); });
  await cuba('peraturan', async () => { await buka('?buka=peraturan', 'ibu.contoh@gmail.com'); await page.screenshot({ path: 'm-wardenku-peraturan.png' }); });
  await ctx.close(); s.close();
}
(async () => {
  let browser;
  for (let i = 0; i < 4 && !browser; i++) {
    try { browser = await chromium.launch({ channel: i % 2 ? 'msedge' : 'chrome', headless: true, args: ['--disable-gpu'] }); } catch (e) { await new Promise((ok) => setTimeout(ok, 2000)); }
  }
  const pilih = process.argv[2];
  for (const [n, f] of [['portal', portal], ['guruku', gurukuSet], ['wardenku', wardenkuSet]]) if (!pilih || pilih === n) { console.log('== ' + n); await f(browser).catch((e) => console.log('GAGAL ' + n + ' ' + e.stack)); }
  await browser.close();
  process.exit(0);
})();
