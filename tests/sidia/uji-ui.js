/* Ujian hujung-ke-hujung SiDIA edisi Firebase: pelayar sebenar (Edge/Chrome) + antara muka sebenar
 * (public/sidia/index.html) + API sebenar (Sidia.gs) di atas Google Sheet & Firebase Auth tiruan.
 * Guna: cd tests && npm install && node sidia/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { mula, FIREBASE_TIRUAN } = require('./pelayan');

const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const GURU = 'g-11111111@moe-dl.edu.my', GURU2 = 'cikgu.aminah@kusess.edu.my';
const MURID = 'm-2222222@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const GURU_LUAR = 'g-99999999@moe-dl.edu.my';   // guru sekolah lain: tiada dalam tab UsersGuru

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String(e && e.message || e).split('\n').slice(0, 3).join('\n      ')); }
}

(async () => {
  const s = await mula(0);
  let browser;
  try { browser = await chromium.launch({ channel: 'msedge', headless: true }); }
  catch (e) { browser = await chromium.launch({ channel: 'chrome', headless: true }); }

  async function konteks(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur' }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN : '/* tiruan */' }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage();
    page.setDefaultTimeout(7000);
    const ralat = [];
    page.on('pageerror', (e) => ralat.push(String(e)));
    page.on('dialog', (d) => d.accept());
    return { ctx, page, ralat };
  }
  const nampak = (page, sel) => page.locator(sel).isVisible();
  async function logGoogle(page, emel) {
    await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel);
    await page.click('#btnGoogle');
  }
  async function masukPin(page, nama, peranan, pin) {
    await page.waitForSelector('#vLogin:not(.hidden)');
    await page.fill('#inNama', nama);
    await page.selectOption('#inPeranan', peranan);
    if (pin != null) await page.fill('#inPin', pin);
    await page.click('#btnLogin');
  }
  const tangkap = (page, nama) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: false });
  /** Ikon rumah di header: kelihatan, menghala ke MyKUSESS, dan header tidak melimpah ke sisi. */
  async function semakRumah(page) {
    assert.ok(await nampak(page, 'header #hdrHome'));
    assert.strictEqual(await page.getAttribute('#hdrHome', 'href'), '/');
    assert.strictEqual(await page.getAttribute('#hdrHome', 'aria-label'), 'Kembali ke MyKUSESS');
    const k = await page.evaluate(() => {
      const b = document.getElementById('hdrHome').getBoundingClientRect();
      return { kiri: b.left, kanan: b.right, lebar: b.width, tinggi: b.height, skrin: document.documentElement.clientWidth,
        limpah: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    assert.ok(k.lebar >= 44 && k.tinggi >= 44, 'sasaran sentuh ' + k.lebar + 'x' + k.tinggi);
    assert.ok(k.kiri >= 0 && k.kanan <= k.skrin && k.limpah <= 0, JSON.stringify(k));
  }

  /* ---------------- Desktop: guru ---------------- */
  console.log('\n== Desktop: akaun guru (tanpa PIN), rekod, log keluar ==');
  const d = await konteks({ viewport: { width: 1100, height: 900 } });
  await uji('halaman dibuka: hanya butang log masuk Google, tiada data dimuat', async () => {
    await d.page.goto(s.url + '/sidia/');
    await d.page.waitForSelector('#vAuth:not(.hidden)');
    assert.ok(!(await nampak(d.page, '#vLogin')) && !(await nampak(d.page, '#tabs')));
    assert.deepStrictEqual(s.keadaan.panggilan, []);
    await tangkap(d.page, '01-log-masuk-google');
  });
  await uji('akaun gmail ditolak di klien, kekal di skrin log masuk', async () => {
    await logGoogle(d.page, 'orang@gmail.com');
    await d.page.waitForSelector('#authMsg .alert.err');
    assert.ok(/tidak dibenarkan/.test(await d.page.textContent('#authMsg')));
    assert.ok(await nampak(d.page, '#vAuth'));
    assert.deepStrictEqual(s.keadaan.panggilan, []);
  });
  await uji('guru sekolah lain (g-… tiada dalam UsersGuru): amaran bukan warga, tiada borang, tiada data dimuat', async () => {
    await logGoogle(d.page, GURU_LUAR);
    await d.page.waitForSelector('#amaranWarga');
    const amaran = await d.page.textContent('#amaranWarga');
    assert.ok(/AMARAN: Akaun g-99999999@moe-dl\.edu\.my bukan warga SM Sains Ujian/.test(amaran) && /Akses ditolak/.test(amaran));
    assert.strictEqual(await d.page.textContent('#loginTajuk'), 'Akses ditolak');
    assert.ok(!(await nampak(d.page, '#loginNameWrap')) && !(await nampak(d.page, '#loginPinWrap')) && !(await nampak(d.page, '#btnLogin')));
    assert.ok(!(await nampak(d.page, '#tabs')) && !(await nampak(d.page, '#vRekod')));
    assert.deepStrictEqual(s.keadaan.panggilan, ['getConfig']);
    await tangkap(d.page, '02a-amaran-bukan-warga');
    await d.page.reload();                                   // muat semula: masih amaran
    await d.page.waitForSelector('#amaranWarga');
    assert.deepStrictEqual(s.keadaan.panggilan, ['getConfig', 'getConfig']);
    await d.page.click('#btnLogout');
    await d.page.waitForSelector('#vAuth:not(.hidden)');
  });
  await uji('guru g-…@moe-dl dalam UsersGuru: hanya pilih peranan (Guru / Guru Disiplin / Warden), TIADA medan PIN', async () => {
    await logGoogle(d.page, GURU);
    await d.page.waitForSelector('#vLogin:not(.hidden)');
    assert.ok((await d.page.textContent('#loginAcct')).includes(GURU));
    assert.ok(/Tiada PIN diperlukan/.test(await d.page.textContent('#loginAcct')));
    assert.strictEqual(await d.page.inputValue('#inNama'), 'CIKGU SATU BIN ALI');   // nama daripada tab UsersGuru
    assert.ok(!(await nampak(d.page, '#loginPinWrap')));
    assert.deepStrictEqual(await d.page.locator('#inPeranan option').allTextContents(), ['Guru', 'Guru Disiplin', 'Warden']);
    await tangkap(d.page, '02-guru-pilih-peranan');
  });
  await uji('pilih Warden → terus ke skrin Rekod dengan 800 murid', async () => {
    await masukPin(d.page, 'Cikgu Satu', 'Warden', null);
    await d.page.waitForSelector('#vRekod:not(.hidden)');
    assert.ok(/800 murid/.test(await d.page.textContent('#fKelas')));
    assert.ok(/Cikgu Satu.*Warden/s.test(await d.page.textContent('#hdrWho')));
    assert.strictEqual(await d.page.textContent('#hdrSchool'), 'SM Sains Ujian');
    assert.strictEqual(await d.page.textContent('#hdrVer'), 'v2.4.0');
    await tangkap(d.page, '03-rekod');
  });
  await uji('rekod 2 murid → disimpan dalam Sheet dengan emel Google pelapor', async () => {
    await d.page.locator('#offList .off[data-kod="R01"]').first().click();
    await d.page.selectOption('#fKelas', '1 AMANAH');
    const item = d.page.locator('#list .item');
    await item.nth(0).click(); await item.nth(1).click();
    await d.page.click('#btnSave');
    await d.page.click('#btnDoSave');
    await d.page.waitForSelector('#modalBody .alert.ok');
    assert.ok(/2 rekod disimpan/.test(await d.page.textContent('#modalBody')));
    const rekod = s.p.sheets.REKOD.d;
    assert.strictEqual(rekod.length, 3);
    assert.strictEqual(rekod[1][13], GURU); assert.strictEqual(rekod[1][12], 'Cikgu Satu'); assert.strictEqual(rekod[1][14], 'Warden'); assert.strictEqual(rekod[1][8], 'R01');
    await d.page.locator('#modalBody .btn.pri').click();
  });
  await uji('tab Terkini memaparkan kumpulan rekod itu dan boleh dipadam', async () => {
    await d.page.click('nav.tabs button[data-v="vTerkini"]');
    await d.page.waitForSelector('#recentList [data-del]');
    assert.ok(/TIDAK HADIR SOLAT|Tidak hadir solat/i.test(await d.page.textContent('#recentList')));
    await tangkap(d.page, '04-terkini');
  });
  await uji('guru: tab Admin meminta PIN Admin; PIN Admin betul membuka menu', async () => {
    await d.page.click('nav.tabs button[data-v="vAdmin"]');
    await d.page.waitForSelector('#adminGate:not(.hidden)');
    await d.page.fill('#inAdminPin', '1111'); await d.page.click('#btnAdmin');
    await d.page.waitForSelector('.toast.err');
    assert.ok(!(await nampak(d.page, '#adminHome')));
    await d.page.fill('#inAdminPin', '9999'); await d.page.click('#btnAdmin');
    await d.page.waitForSelector('#adminHome:not(.hidden)');
    assert.ok(/800/.test(await d.page.textContent('#admStats')));
  });
  await uji('muat semula halaman → terus masuk dengan peranan yang sama (tiada PIN disimpan)', async () => {
    await d.page.reload();
    await d.page.waitForSelector('#vRekod:not(.hidden)');
    assert.ok(/Cikgu Satu.*Warden/s.test(await d.page.textContent('#hdrWho')));
    const ctx = await d.page.evaluate(() => JSON.parse(localStorage.getItem('sidia_ctx')));
    assert.strictEqual(ctx.pin, undefined); assert.strictEqual(ctx.peranan, 'Warden');
  });
  await uji('dialog akaun → tukar peranan kepada Guru Disiplin (masih bukan admin)', async () => {
    await d.page.click('#hdrWho');
    await d.page.click('#acTukar');
    await masukPin(d.page, 'Cikgu Satu', 'Guru Disiplin', null);
    await d.page.waitForSelector('#vRekod:not(.hidden)');
    assert.ok(/Guru Disiplin/.test(await d.page.textContent('#hdrWho')));
    await d.page.click('nav.tabs button[data-v="vAdmin"]');
    await d.page.waitForSelector('#adminGate:not(.hidden)');
    assert.ok(!(await nampak(d.page, '#adminHome')));
  });
  await uji('dialog akaun → log keluar: kembali ke log masuk Google, PIN dibuang dari peranti', async () => {
    await d.page.click('#hdrWho');
    await d.page.waitForSelector('#acKeluar');
    assert.ok((await d.page.textContent('#modalBody')).includes(GURU));
    await tangkap(d.page, '05-dialog-akaun');
    await d.page.click('#acKeluar');
    await d.page.waitForSelector('#vAuth:not(.hidden)');
    assert.strictEqual(await d.page.evaluate(() => localStorage.getItem('sidia_ctx')), null);
    assert.ok(!(await nampak(d.page, '#tabs')) && !(await nampak(d.page, '#saveBar')));
  });
  await uji('akaun lain pada peranti sama TIDAK mewarisi peranan/PIN akaun sebelumnya', async () => {
    // simulasi: ctx guru (dengan PIN Admin) masih tertinggal dalam localStorage
    await d.page.evaluate((em) => localStorage.setItem('sidia_ctx', JSON.stringify({ nama: 'Cikgu Satu', peranan: 'Guru', pin: '1234', adminPin: '9999', em })), GURU);
    await logGoogle(d.page, GURU2);
    await d.page.waitForSelector('#vLogin:not(.hidden)');
    assert.ok((await d.page.textContent('#loginAcct')).includes(GURU2));
    assert.strictEqual(await d.page.inputValue('#inNama'), 'AMINAH BINTI ALI');   // nama daripada tab UsersGuru
    assert.ok(!(await nampak(d.page, '#loginPinWrap')));
    assert.strictEqual(await d.page.inputValue('#inPin'), '');
    assert.strictEqual(await d.page.evaluate(() => localStorage.getItem('sidia_ctx')), null);
    await d.page.click('#btnLogout');
    await d.page.waitForSelector('#vAuth:not(.hidden)');
  });
  await uji('tiada ralat JavaScript (desktop)', async () => assert.deepStrictEqual(d.ralat, []));
  await d.ctx.close();

  /* ---------------- Telefon: pengawas ---------------- */
  console.log('\n== Telefon: akaun murid (Pengawas), talian putus ==');
  const t = await konteks({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await uji('akaun murid: hanya peranan Pengawas / Majlis Tertinggi ditawarkan', async () => {
    await t.page.goto(s.url + '/sidia/');
    await t.page.waitForSelector('#vAuth:not(.hidden)');
    await logGoogle(t.page, MURID);
    await t.page.waitForSelector('#vLogin:not(.hidden)');
    assert.deepStrictEqual(await t.page.locator('#inPeranan option').allTextContents(), ['Pengawas', 'Majlis Tertinggi']);
    assert.ok(/Akaun murid/.test(await t.page.textContent('#loginAcct')));
    assert.ok(await nampak(t.page, '#loginPinWrap'));
    await tangkap(t.page, '06-telefon-murid-pin');
  });
  await uji('ikon rumah di header (telefon, skrin PIN) → pautan ke MyKUSESS', async () => semakRumah(t.page));
  await uji('murid tanpa PIN / PIN salah → ditolak, kekal di skrin PIN', async () => {
    await masukPin(t.page, 'Pengawas Haziq', 'Majlis Tertinggi', '');
    await t.page.waitForSelector('#loginMsg .alert.err');
    assert.ok(/Sila masukkan PIN/.test(await t.page.textContent('#loginMsg')));
    await masukPin(t.page, 'Pengawas Haziq', 'Majlis Tertinggi', '5678');   // PIN Pengawas, bukan PIN MT
    await t.page.waitForFunction(() => /PIN tidak sah/.test(document.getElementById('loginMsg').textContent));
    assert.strictEqual(await t.page.inputValue('#inPeranan'), 'Majlis Tertinggi');
    assert.ok(!(await nampak(t.page, '#tabs')));
  });
  await uji('pengawas masuk: tiada tab Admin', async () => {
    await masukPin(t.page, 'Pengawas Haziq', 'Pengawas', '5678');
    await t.page.waitForSelector('#vRekod:not(.hidden)');
    assert.ok(!(await nampak(t.page, '#tabAdmin')));
    await tangkap(t.page, '07-telefon-rekod');
  });
  await uji('carian skrin penuh di telefon → pilih murid → simpan', async () => {
    await t.page.locator('#offList .off[data-kod="R28"]').first().click();
    await t.page.click('#q');
    await t.page.waitForSelector('#srch:not(.hidden)');
    await t.page.fill('#q2', '2 bestari');
    await t.page.locator('#list2 .item').first().click();
    await t.page.click('#srchDone');
    await t.page.click('#btnSave'); await t.page.click('#btnDoSave');
    await t.page.waitForSelector('#modalBody .alert.ok');
    const akhir = s.p.sheets.REKOD.d[s.p.sheets.REKOD.d.length - 1];
    assert.strictEqual(akhir[13], MURID); assert.strictEqual(akhir[14], 'Pengawas'); assert.strictEqual(akhir[8], 'R28');
    await t.page.locator('#modalBody .btn.pri').click();
  });
  await uji('talian putus: rekod masuk peti keluar, dihantar apabila talian pulih, tiada rekod berganda', async () => {
    const sebelum = s.p.sheets.REKOD.d.length;
    s.keadaan.api = 'putus';
    await t.page.selectOption('#fKelas', '3 CEMERLANG');
    await t.page.locator('#list .item').nth(0).click(); await t.page.locator('#list .item').nth(1).click();
    await t.page.click('#btnSave'); await t.page.click('#btnDoSave');
    await t.page.waitForSelector('#modalBody .alert.warn');
    assert.ok(/Disimpan dalam telefon/.test(await t.page.textContent('#modalBody')));
    await t.page.locator('#modalBody .btn.pri').click();
    await t.page.waitForSelector('#obBar:not(.hidden)');
    assert.ok(/2 rekod belum dihantar/.test(await t.page.textContent('#obBar')));
    assert.strictEqual(s.p.sheets.REKOD.d.length, sebelum);
    await tangkap(t.page, '08-telefon-peti-keluar');
    s.keadaan.api = 'ok';
    await t.page.click('#obSend');
    await t.page.waitForSelector('#obBar.hidden', { state: 'attached' });
    assert.strictEqual(s.p.sheets.REKOD.d.length, sebelum + 2);
    assert.strictEqual(s.p.sheets.REKOD.d[sebelum][13], MURID);
  });
  await uji('pelayan memulangkan HTML (skrip belum dibenarkan) → dianggap ralat sementara, bukan ranap', async () => {
    s.keadaan.api = 'html';
    try {
      await t.page.click('nav.tabs button[data-v="vTerkini"]');
      await t.page.waitForSelector('#recentList .alert.err');
      assert.ok(/jawapan pelayan SiDIA tidak sah/.test(await t.page.textContent('#recentList')));
    } finally { s.keadaan.api = 'ok'; }
    await t.page.click('#btnRefreshRecent');
    await t.page.waitForSelector('#recentList [data-del]');
    assert.strictEqual(await t.page.locator('#recentList [data-del]').count(), 2);   // pengawas: rekod sendiri sahaja
  });
  await uji('ikon rumah kekal di header selepas log masuk (di kiri cip akaun)', async () => {
    await semakRumah(t.page);
    assert.ok(await nampak(t.page, '#hdrWho'));
    const k = await t.page.evaluate(() => ({ rumah: document.getElementById('hdrHome').getBoundingClientRect().right,
      akaun: document.getElementById('hdrWho').getBoundingClientRect().left }));
    assert.ok(k.rumah <= k.akaun, JSON.stringify(k));
    await tangkap(t.page, 'sidia-ikon-rumah');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Admin tetap ---------------- */
  console.log('\n== Admin (emel portal): tanpa PIN ==');
  const a = await konteks({ viewport: { width: 430, height: 900 }, hasTouch: true, isMobile: true });
  await uji('admin terus masuk tanpa PIN; menu Admin terbuka', async () => {
    await a.page.goto(s.url + '/sidia/');
    await a.page.waitForSelector('#vAuth:not(.hidden)');
    await logGoogle(a.page, ADMIN);
    await a.page.waitForSelector('#vRekod:not(.hidden)');
    await a.page.click('nav.tabs button[data-v="vAdmin"]');
    await a.page.waitForSelector('#adminHome:not(.hidden)');
    await tangkap(a.page, '09-admin');
  });
  await uji('Laporan mata rumah dijana', async () => {
    await a.page.click('#adminHome [data-sub="subLaporan"]');
    await a.page.click('[data-range="year"]');
    await a.page.waitForSelector('#reportOut table, #reportOut .card');
    assert.ok(/MERAH|BIRU|HIJAU|KUNING/.test(await a.page.textContent('#reportOut')));
    await a.page.click('#subLaporan [data-back]');
  });
  await uji('Kongsi pautan: URL Firebase + mesej menyebut akaun Google', async () => {
    await a.page.click('#adminHome [data-sub="subKongsi"]');
    await a.page.waitForSelector('#shareUrl');
    assert.strictEqual(await a.page.inputValue('#shareUrl'), 'https://mykusess.web.app/sidia/');
    const wa = decodeURIComponent(await a.page.locator('#kongsiBody .wabtn').first().getAttribute('href'));
    assert.ok(/akaun Google sekolah/.test(wa) && /Tiada PIN diperlukan/.test(wa) && !/PIN: /.test(wa));
    const waMurid = decodeURIComponent(await a.page.locator('#kongsiBody .wabtn').nth(1).getAttribute('href'));
    assert.ok(/PIN: 5678/.test(waMurid) && /masukkan PIN/.test(waMurid));
    await a.page.click('#subKongsi [data-back]');
  });
  await uji('Sistem: versi edisi Firebase, tiada butang kemas kini Apps Script', async () => {
    await a.page.click('#adminHome [data-sub="subSistem"]');
    const teks = await a.page.textContent('#sistemBody');
    assert.ok(/2\.4\.0/.test(teks) && /@moe-dl\.edu\.my, @kusess\.edu\.my/.test(teks) && /UsersGuru\): 4 emel/.test(teks) && /tanpa PIN/.test(teks));
    assert.strictEqual(await a.page.locator('#btnUpdate').count(), 0);
    await tangkap(a.page, '10-admin-sistem');
  });
  await uji('Akaun admin: tambah emel guru → disimpan dalam TETAPAN; emel luar ditolak', async () => {
    await a.page.click('#subSistem [data-back]');
    await a.page.click('#adminHome [data-sub="subAdminEmel"]');
    await a.page.waitForSelector('#aeList li.tetap');
    assert.ok((await a.page.textContent('#aeList')).includes(ADMIN));
    await a.page.fill('#aeEmel', 'orang@gmail.com'); await a.page.click('#btnAeTambah');
    await a.page.waitForSelector('.toast.err');
    await a.page.fill('#aeEmel', ' ' + GURU2.toUpperCase() + ' '); await a.page.click('#btnAeTambah');
    await a.page.waitForSelector('#aeList [data-aedel="' + GURU2 + '"]');
    assert.strictEqual(s.p.sheets.TETAPAN.d.filter((x) => x[0] === 'EMEL_ADMIN')[0][1], GURU2);
    assert.strictEqual(await a.page.inputValue('#aeEmel'), '');
    assert.ok(/1 daripada 30/.test(await a.page.textContent('#aeNota')));
    await tangkap(a.page, '10c-akaun-admin');
  });
  await uji('admin tambahan log masuk → terus Admin tanpa PIN dan boleh membuang dirinya (kembali jadi guru)', async () => {
    const b = await konteks({ viewport: { width: 430, height: 900 } });
    await b.page.goto(s.url + '/sidia/');
    await b.page.waitForSelector('#vAuth:not(.hidden)');
    await logGoogle(b.page, GURU2);
    await b.page.waitForSelector('#vRekod:not(.hidden)');
    assert.ok(/Admin/.test(await b.page.textContent('#hdrWho')));
    await b.page.click('nav.tabs button[data-v="vAdmin"]');
    await b.page.waitForSelector('#adminHome:not(.hidden)');
    await b.page.click('#adminHome [data-sub="subAdminEmel"]');
    await b.page.click('#aeList [data-aedel="' + GURU2 + '"]');
    await b.page.waitForSelector('#vLogin:not(.hidden)');          // bukan lagi admin: pilih peranan guru
    assert.deepStrictEqual(await b.page.locator('#inPeranan option').allTextContents(), ['Guru', 'Guru Disiplin', 'Warden']);
    assert.strictEqual(s.p.sheets.TETAPAN.d.filter((x) => x[0] === 'EMEL_ADMIN')[0][1], '');
    assert.deepStrictEqual(b.ralat, []);
    await b.ctx.close();
  });
  await uji('pelayan tidak dapat dihubungi semasa mula → skrin ralat dengan Cuba lagi', async () => {
    s.keadaan.api = 'putus';
    try {
      await a.page.reload();
      await a.page.waitForSelector('#vRalat:not(.hidden)');
      assert.ok(/tiada sambungan/.test(await a.page.textContent('#ralatMsg')));
      await tangkap(a.page, '10b-ralat-mula');
    } finally { s.keadaan.api = 'ok'; }
    await a.page.click('#btnRalatCuba');
    await a.page.waitForSelector('#vRekod:not(.hidden)');
  });
  await uji('token ditolak pelayan walaupun selepas diperbaharui → dilog keluar dengan mesej', async () => {
    const sebelum = await a.page.evaluate(() => window.__tokenDiminta);
    await a.page.evaluate(() => { window.__tandatangan = 'palsu'; });
    await a.page.click('nav.tabs button[data-v="vTerkini"]');
    await a.page.waitForSelector('#vAuth:not(.hidden)');
    assert.ok(/Sesi log masuk/.test(await a.page.textContent('#authMsg')));
    assert.strictEqual((await a.page.evaluate(() => window.__tokenDiminta)) - sebelum, 2);   // cuba sekali lagi dengan token baharu
    assert.ok(!(await nampak(a.page, '#tabs')));
    await a.page.evaluate(() => { window.__tandatangan = 'sah'; });
    await a.page.click('#btnGoogle');
    await a.page.waitForSelector('#vRekod:not(.hidden)');
  });
  await uji('tiada ralat JavaScript (admin)', async () => assert.deepStrictEqual(a.ralat, []));
  await a.ctx.close();

  /* ---------------- Portal MyKUSESS ---------------- */
  console.log('\n== Portal MyKUSESS: jubin SiDIA ==');
  const m = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin SiDIA dipapar; popup → butang Masuk menghala ke /sidia/ dalam tab yang sama', async () => {
    await m.page.goto(s.url + '/');
    // jubin ini tidak dipaparkan kepada pelawat tanpa log masuk (portal v1.66): portal dibuka sebagai guru yang sudah log masuk, dengan
    // kumpulannya sudah diketahui (mk_peranan), supaya tiada panggilan pelayan dibuat untuk menyemaknya
    await m.page.evaluate(() => { const e = 'guru.ujian@moe-dl.edu.my'; localStorage.setItem('uji_fb', e);
      localStorage.setItem('mk_peranan', JSON.stringify({ uid: 'uid-' + e, kump: 'guru', nama: 'GURU UJIAN', masa: Date.now() })); });
    await m.page.reload();
    await m.page.waitForSelector('.role-card');
    const jubin = m.page.locator('.role-card', { hasText: 'SiDIA' });
    assert.strictEqual(await jubin.count(), 1);
    await jubin.click();
    const masuk = m.page.locator('.pw-kad a.btn-masuk');
    await masuk.waitFor();
    assert.strictEqual(await masuk.getAttribute('href'), 'sidia/');
    assert.strictEqual(await masuk.getAttribute('target'), null);
    await tangkap(m.page, '11-portal-jubin-sidia');
    await m.page.evaluate(() => localStorage.removeItem('uji_fb'));          // modul dibuka tanpa log masuk (paparan log masuknya yang diuji)
    await masuk.click();
    await m.page.waitForURL('**/sidia/');
    await m.page.waitForSelector('#vAuth:not(.hidden)');
  });
  await uji('pautan MyKUSESS di kaki SiDIA kembali ke portal', async () => {
    await m.page.click('footer.foot a[href="/"]');
    await m.page.waitForSelector('.role-card');
  });
  await uji('tiada ralat JavaScript (portal)', async () => assert.deepStrictEqual(m.ralat, []));
  await m.ctx.close();

  await browser.close();
  s.pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
