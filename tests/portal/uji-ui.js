/* Ujian pelayar portal MyKUSESS: jubin utama (kumpulan) dan sub-jubin — halaman utama, popup senarai sub-jubin dan Admin → Jubin.
 * Pelayar sebenar (Edge/Chrome) + portal sebenar (public/index.html); Firestore dan Firebase Auth digantikan dengan tiruan
 * (dokumen disimpan dalam localStorage.uji_fs). Guna: cd tests && npm install && node portal/uji-ui.js */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright-core');
const { FIREBASE_TIRUAN } = require('../sidia/pelayan');
const { FIRESTORE_TIRUAN } = require('./firestore-tiruan');      // collection / doc / batch tiruan (compat)

const AKAR = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const ADMIN = 'ibrahim.kadri@kusess.edu.my';
const SEBENAR = process.argv.indexOf('--fon') >= 0;
// Akaun ujian bagi paparan jubin mengikut kumpulan (ID DELIMa baharu tidak lagi bermula dengan g- atau m-)
const GURU_E = 'siti.aminah@moe-dl.edu.my', MURID_E = 'ahmad.danial@moe-dl.edu.my', LUAR_E = 'orang.luar@gmail.com', TPS_E = 'bekas.guru@moe-dl.edu.my';
const PERANAN_UJI = { [GURU_E]: { peranan: 'GURU', nama: 'SITI AMINAH BINTI ZAKARIA', sebab: '' }, [MURID_E]: { peranan: 'MURID', nama: 'AHMAD DANIAL BIN ROSLI', sebab: '' },
  [TPS_E]: { peranan: 'LAIN', nama: '', sebab: 'PINDAH' }, 'cikgu.peribadi@gmail.com': { peranan: 'LAIN', nama: '', sebab: 'DOMAIN' } };

/* ---- data: jubin lalai (public/config.js) + dua jubin utama ---- */
const LALAI = vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;APPS_LALAI');
const PORTAL_VERSI = vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;PORTAL.versi');
/** Dokumen koleksi apps: jubin lalai, kemudian perubahan { id: {medan} } (null = buang jubin itu). */
/* Ujian sedia ada adalah tentang susunan, kumpulan dan popup, bukan tentang siapa yang melihat jubin: jubin lalai di sini dipaparkan kepada
 * SEMUA kumpulan pengguna (medan lihat). Paparan mengikut kumpulan diuji dalam bahagiannya sendiri, dengan jubinLalai() (tanpa medan lihat). */
const SEMUA = ['awam', 'lain', 'murid', 'guru'];
const LIHAT_LALAI = JSON.parse(JSON.stringify(vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;LIHAT_LALAI')));
/** Jubin lalai seperti dalam Firestore SEBELUM ciri ini (tiada medan lihat): lalai config.js yang menentukan paparan. */
function jubinLalai(ubah) {
  const d = {};
  LALAI.forEach((a) => { const x = JSON.parse(JSON.stringify(a)); delete x.id; d[a.id] = x; });
  Object.keys(ubah || {}).forEach((id) => { if (ubah[id] === null) delete d[id]; else d[id] = Object.assign({}, d[id], ubah[id]); });
  return d;
}
function jubin(ubah) {
  const d = {};
  LALAI.forEach((a) => { const x = JSON.parse(JSON.stringify(a)); delete x.id; x.lihat = SEMUA.slice(); d[a.id] = x; });
  Object.keys(ubah || {}).forEach((id) => { if (ubah[id] === null) delete d[id]; else d[id] = Object.assign({}, d[id], ubah[id]); });
  return d;
}
const GURU = ['guruku', 'kelasku', 'sidia', 'erelief', 'ebooking', 'warga'], MAKLUMAT = ['enrolmen', 'hubungi'];
/** Susunan asas ujian: Guru (6 sub-jubin), Wardenku, PBDku, Takwimku, Ganti Kad, Maklumat Sekolah (2 sub-jubin). */
function berkumpulan(ubah) {
  const k = {
    guru: { nama: 'Guru', ikon: 'users', warna: '#C8141C', ringkas: 'Aplikasi untuk guru', kumpulan: true, aktif: true, susunan: 0 },
    maklumat: { nama: 'Maklumat Sekolah', ikon: 'building-community', warna: '#1B3A9E', ringkas: '', kumpulan: true, aktif: true, susunan: 20 },
  };
  k.delima = null;            // ID DELIMa (jubin lalai sejak v1.36) tidak terlibat dalam ujian kumpulan: senarai di bawah kekal seperti asal
  k.jadualku = null;          // begitu juga Jadualku (jubin lalai sejak v1.37)
  k.eouting = null;           // dan e-Outing (jubin lalai sejak v1.52)
  k.pdpcku = null;            // dan PdPcku (jubin lalai sejak v1.59)
  k.punchku = null;           // dan Punchku (jubin lalai sejak v1.63)
  k.koku = null;              // dan Koku (jubin lalai sejak v1.84)
  GURU.forEach((id) => { k[id] = { induk: 'guru' }; });
  MAKLUMAT.forEach((id) => { k[id] = { induk: 'maklumat' }; });
  Object.keys(ubah || {}).forEach((id) => { k[id] = ubah[id] === null ? null : Object.assign({}, k[id], ubah[id]); });
  return jubin(k);
}

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 6).join('\n      ')); }
}

(async () => {
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><title>kosong</title>'); return; }
    // aplikasi dalam portal (kelasku/, takwimku/ ...) tidak dimuat: hanya navigasinya yang diuji
    if (/^\/(kelasku|sidia|erelief|ebooking|warga|takwimku|pbdku|guruku|delima|jadualku|wardenku|pdpcku|punchku|koku)\/$/.test(url.pathname)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!DOCTYPE html><title>aplikasi ' + url.pathname + '</title>'); return;
    }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    const penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR) || !fs.existsSync(penuh) || fs.statSync(penuh).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    const isi = fail === '/sw.js' ? Buffer.from('/* tiada service worker semasa ujian */') : fs.readFileSync(penuh);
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
    const ctx = await browser.newContext(Object.assign({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur' }, opts));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({
      contentType: 'text/javascript', body: /firebase-app-compat/.test(r.request().url()) ? FIREBASE_TIRUAN + FIRESTORE_TIRUAN : '/* tiruan */' }));
    // --fon: fon sebenar (perlu internet), untuk tangkapan skrin pratonton; ujian tidak bergantung padanya. Ikon SENTIASA tiruan: ujian ini
    // meminta ribuan ikon, dan api.iconify.design mengehadkan permintaan (HTTP 429) bagi alamat IP yang sama dengan pengguna sebenar.
    if (!SEBENAR) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await ctx.route(/api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#888" stroke-width="2"/></svg>' }));
    await ctx.route(/^https:\/\/(gurukusess|wardenkusess)\.web\.app\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>luar</title>' }));
    // API Apps Script: tiada panggilan ujian boleh sampai ke pelayan sebenar. Laporan Firestore portal (`catat`) direkod di sini.
    const catat = [];
    // `peranan` (API Jadualku): kumpulan pengguna mengikut emel dalam token ujian; emel lain = LAIN (tiada dalam senarai sekolah)
    const peranan = { panggilan: [], gagal: false };
    await ctx.route('https://script.google.com/macros/s/**', (r) => {
      let badan = {}; try { badan = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (badan.fn === 'peranan') {
        let emel = ''; try { emel = JSON.parse(Buffer.from(String(badan.idToken).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')).email; } catch (e) {}
        peranan.panggilan.push(emel);
        const jawab = peranan.gagal ? { ok: false, error: 'Pelayan sibuk (ujian)' } : { ok: true, data: PERANAN_UJI[emel] || { peranan: 'LAIN', nama: '', sebab: 'BUKAN_WARGA' } };
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(jawab) });
      }
      if (badan.fn === 'catat') catat.push({ args: badan.args, token: 'idToken' in badan, url: r.request().url() });
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, data: null }) });
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const ralat = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); });
    page.on('dialog', (d) => d.accept());
    return { ctx, page, ralat, catat, peranan };
  }
  const tangkap = (page, nama, penuh) => page.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: !!penuh });
  const nampak = (page, sel) => page.locator(sel).isVisible();
  /** Isi koleksi apps tiruan (null = Firestore kosong) dan buka halaman utama portal. */
  async function buka(page, apps, emel) {
    await page.goto(asas + '/__kosong');
    await page.evaluate(([a, e]) => {
      localStorage.clear();
      if (a) localStorage.setItem('uji_fs', JSON.stringify({ apps: a }));
      if (e) { localStorage.setItem('uji_emel', e); localStorage.setItem('uji_fb', e); }
    }, [apps, emel || '']);
    await page.goto(asas + '/');
    await page.waitForSelector('.role-card');
    if (apps) await page.waitForFunction(() => state.sumberJubin === 'firestore');
  }
  const namaJubin = (page) => page.$$eval('.role-grid .role-name', (x) => x.map((n) => n.textContent));
  const bilJubin = (page) => page.$$eval('.role-grid .role-card', (x) => x.filter((c) => c.querySelector('.role-bil')).map((c) => c.querySelector('.role-name').textContent + ': ' + c.querySelector('.role-bil').textContent));
  const tekanJubin = (page, nama) => page.locator('.role-grid .role-card', { has: page.locator('.role-name', { hasText: new RegExp('^' + nama + '$') }) }).click();
  const idSub = (page) => page.$$eval('.pw-kad .sub-item', (x) => x.map((s) => s.dataset.id));
  const fsApps = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('uji_fs')).apps);
  const idAdmin = (page) => page.$$eval('#adminIsi .adm-row', (x) => x.map((r) => r.dataset.id));
  const tungguToast = (page, teks) => page.waitForFunction((t) => { const e = document.getElementById('toast'); return e.classList.contains('show') && e.textContent === t; }, teks);
  async function keAdmin(page) { await page.click('.tab-btn:has-text("Admin")'); await page.waitForSelector('#adminIsi .adm-row'); }

  /* ---------------- Halaman utama & popup ---------------- */
  console.log('\n== Halaman utama: jubin utama dan sub-jubin ==');
  const g = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('tanpa jubin utama (Firestore kosong): jubin lalai bagi pelawat tanpa log masuk dipaparkan mengikut susunan; popup penerangan tanpa butang kembali', async () => {
    await buka(g.page, null);
    assert.deepStrictEqual(await namaJubin(g.page), Array.from(LALAI).filter((a) => (LIHAT_LALAI[a.id] || ['guru']).includes('awam')).map((a) => a.nama));
    assert.strictEqual(await g.page.locator('.role-lipat, .role-bil').count(), 0);
    await tekanJubin(g.page, 'Takwimku');
    assert.strictEqual(await g.page.textContent('.pw-kad .pw-nama'), 'Takwimku');
    assert.strictEqual(await g.page.getAttribute('.pw-kad a.btn-masuk', 'href'), 'takwimku/');
    assert.strictEqual(await g.page.locator('.pw-kad .pw-balik').count(), 0);
    await g.page.keyboard.press('Escape');
  });
  await uji('dua jubin utama: halaman utama memaparkan 6 jubin; sub-jubin disorok; bilangan aplikasi dan lencana BARU pada jubin utama', async () => {
    await buka(g.page, berkumpulan());
    assert.deepStrictEqual(await namaJubin(g.page), ['Guru', 'Wardenku', 'PBDku', 'Takwimku', 'Ganti Kad', 'Maklumat Sekolah']);
    assert.deepStrictEqual(await bilJubin(g.page), ['Guru: 6 aplikasi', 'Maklumat Sekolah: 2 aplikasi']);
    assert.strictEqual(await g.page.locator('.role-grid .role-lipat').count(), 2);
    // Guru tidak ditanda BARU, tetapi ada sub-jubin baharu (e-Relief, e-Booking, Wargaku); Wardenku tiada lencana
    assert.deepStrictEqual(await g.page.$$eval('.role-grid .role-card', (x) => x.filter((c) => c.querySelector('.role-baru')).map((c) => c.querySelector('.role-name').textContent)),
      ['Guru', 'Takwimku', 'Ganti Kad', 'Maklumat Sekolah']);
    await tangkap(g.page, 'portal-01-utama-jubin-utama');
  });
  await uji('tekan jubin utama → popup senarai sub-jubin mengikut susunan, dengan ringkasan; baris ialah pautan terus ke aplikasi', async () => {
    await tekanJubin(g.page, 'Guru');
    assert.deepStrictEqual([await g.page.textContent('.pw-kad .pw-nama'), await g.page.textContent('.pw-kad .pw-ringkas')], ['Guru', 'Aplikasi untuk guru']);
    assert.deepStrictEqual(await idSub(g.page), GURU);
    const baris = (id) => g.page.locator('.pw-kad .sub-item[data-id="' + id + '"]');
    assert.strictEqual(await baris('kelasku').locator('.sub-ringkas').textContent(), 'Buku rekod guru kelas');
    assert.ok(/^e-Relief\s*BARU$/.test(await baris('erelief').locator('.sub-nama').textContent()) && (await baris('kelasku').locator('.role-baru').count()) === 0);
    const pautan = async (id) => [await baris(id).locator('a.sub-masuk').getAttribute('href'), await baris(id).locator('a.sub-masuk').getAttribute('target')];
    assert.deepStrictEqual([await pautan('guruku'), await pautan('kelasku'), await pautan('warga')],      // semuanya dalam portal: tab yang sama
      [['guruku/', null], ['kelasku/', null], ['warga/', null]]);
    await g.page.waitForTimeout(350);
    await tangkap(g.page, 'portal-02-popup-sub-jubin');
    await g.page.keyboard.press('Escape');
    await tekanJubin(g.page, 'Maklumat Sekolah');       // tiada ringkasan → bilangan aplikasi
    assert.strictEqual(await g.page.textContent('.pw-kad .pw-ringkas'), '2 aplikasi');
    assert.deepStrictEqual(await idSub(g.page), MAKLUMAT);
    await g.page.click('.pw-kad .pw-x');
    assert.strictEqual(await g.page.locator('.pw-latar').count(), 0);
  });
  await uji('butang (i) → penerangan penuh dengan butang kembali ke senarai; Escape menutup popup', async () => {
    await tekanJubin(g.page, 'Guru');
    await g.page.click('.pw-kad .sub-item[data-id="erelief"] .sub-info');
    assert.strictEqual(await g.page.textContent('.pw-kad .pw-nama'), 'e-Relief');
    assert.ok(/Isi borang jika anda tidak hadir/.test(await g.page.textContent('.pw-kad .pw-penerangan')));
    assert.strictEqual(await g.page.getAttribute('.pw-kad a.btn-masuk', 'href'), 'erelief/');
    assert.strictEqual((await g.page.textContent('.pw-kad .pw-balik')).trim(), 'Guru');
    await g.page.waitForTimeout(350);
    await tangkap(g.page, 'portal-03-penerangan-sub-jubin');
    await g.page.click('.pw-kad .pw-balik');
    assert.deepStrictEqual([await g.page.textContent('.pw-kad .pw-nama'), (await idSub(g.page)).length], ['Guru', 6]);
    await g.page.keyboard.press('Escape');
    assert.strictEqual(await g.page.locator('.pw-latar').count(), 0);
  });
  await uji('tekan baris: aplikasi dalam portal dibuka dalam tab yang sama; aplikasi luar dalam tab baharu; pautan # membuka halaman portal', async () => {
    await buka(g.page, berkumpulan({ wardenku: { induk: 'guru', url: 'https://wardenkusess.web.app' } }));        // Wardenku pada alamat lama: aplikasi di domain lain
    await tekanJubin(g.page, 'Guru');
    await g.page.click('.pw-kad .sub-item[data-id="kelasku"] a.sub-masuk');
    await g.page.waitForURL('**/kelasku/');
    await g.page.goto(asas + '/');
    await g.page.waitForFunction(() => state.sumberJubin === 'firestore' && document.querySelector('.role-bil'));
    await tekanJubin(g.page, 'Guru');
    const wardenku = g.page.locator('.pw-kad .sub-item[data-id="wardenku"] a.sub-masuk');
    assert.deepStrictEqual([await wardenku.getAttribute('href'), await wardenku.getAttribute('target')], ['https://wardenkusess.web.app', '_blank']);
    const [luar] = await Promise.all([g.ctx.waitForEvent('page'), wardenku.click()]);
    await luar.waitForURL(/^https:\/\/wardenkusess\.web\.app/);
    await luar.close();
    await g.page.waitForFunction(() => !document.querySelector('.pw-latar'));
    await tekanJubin(g.page, 'Maklumat Sekolah');
    await g.page.click('.pw-kad .sub-item[data-id="hubungi"] a.sub-masuk');
    assert.strictEqual(await g.page.locator('.pw-latar').count(), 0);
    assert.strictEqual(await g.page.evaluate(() => [state.tab, location.hash].join(' ')), 'hubungi #hubungi');
  });
  await uji('sub-jubin khas: pautan berbilang / tiada URL membuka penerangan; nota amaran pada baris; sub-jubin tersembunyi tidak disenaraikan', async () => {
    await buka(g.page, berkumpulan({
      warga: { pautan: [{ label: 'Tingkatan 1', url: 'https://t.me/a' }, { label: 'Tingkatan 2', url: 'https://t.me/b' }] },
      sidia: { nota: 'Sedang diselenggara' }, ebooking: { url: '' }, erelief: { aktif: false } }));
    assert.deepStrictEqual(await bilJubin(g.page), ['Guru: 5 aplikasi', 'Maklumat Sekolah: 2 aplikasi']);
    await tekanJubin(g.page, 'Guru');
    assert.deepStrictEqual(await idSub(g.page), ['guruku', 'kelasku', 'sidia', 'ebooking', 'warga']);
    assert.ok(/Sedang diselenggara/.test(await g.page.textContent('.pw-kad .sub-item[data-id="sidia"] .sub-nota')));
    assert.deepStrictEqual(await g.page.$$eval('.pw-kad .sub-item', (x) => x.filter((s) => s.querySelector('button.sub-masuk')).map((s) => s.dataset.id)), ['ebooking', 'warga']);
    await g.page.click('.pw-kad .sub-item[data-id="warga"] .sub-masuk');
    assert.deepStrictEqual(await g.page.$$eval('.pw-kad .pautan-list a', (x) => x.map((a) => a.getAttribute('href'))), ['https://t.me/a', 'https://t.me/b']);
    await g.page.click('.pw-kad .pw-balik');
    await g.page.click('.pw-kad .sub-item[data-id="ebooking"] .sub-masuk');
    assert.ok(/Pautan aplikasi ini belum ditetapkan/.test(await g.page.textContent('.pw-kad')));
    await g.page.keyboard.press('Escape');
  });
  await uji('peraturan paparan: jubin utama tanpa sub-jubin aktif disorok; jubin utama tersembunyi menyorok sub-jubinnya; induk yang tiada diabaikan; dua aras sahaja', async () => {
    await buka(g.page, berkumpulan({ enrolmen: { aktif: false }, hubungi: { aktif: false } }));
    assert.deepStrictEqual(await namaJubin(g.page), ['Guru', 'Wardenku', 'PBDku', 'Takwimku', 'Ganti Kad']);
    await buka(g.page, berkumpulan({ guru: { aktif: false } }));
    assert.deepStrictEqual(await namaJubin(g.page), ['Wardenku', 'PBDku', 'Takwimku', 'Ganti Kad', 'Maklumat Sekolah']);
    // pbdku menghala ke jubin yang tiada, takwimku ke jubin biasa (bukan jubin utama): kedua-duanya kekal di halaman utama;
    // jubin utama Maklumat Sekolah yang diberi induk Guru tetap di halaman utama (tiada kumpulan dalam kumpulan)
    await buka(g.page, berkumpulan({ pbdku: { induk: 'tiada-wujud' }, takwimku: { induk: 'wardenku' }, maklumat: { induk: 'guru' } }));
    assert.deepStrictEqual(await namaJubin(g.page), ['Guru', 'Wardenku', 'PBDku', 'Takwimku', 'Ganti Kad', 'Maklumat Sekolah']);
    assert.deepStrictEqual(await bilJubin(g.page), ['Guru: 6 aplikasi', 'Maklumat Sekolah: 2 aplikasi']);
  });

  /* ---------------- Admin → Jubin ---------------- */
  console.log('\n== Admin → Jubin ==');
  await uji('senarai Admin: sub-jubin di bawah jubin utamanya; Naik / Turun mengikut aras', async () => {
    await buka(g.page, berkumpulan(), ADMIN);
    await keAdmin(g.page);
    assert.deepStrictEqual(await idAdmin(g.page), ['guru'].concat(GURU, ['wardenku', 'pbdku', 'takwimku', 'gantikad', 'maklumat'], MAKLUMAT));
    assert.deepStrictEqual(await g.page.$$eval('#adminIsi .adm-row.sub', (x) => x.map((r) => r.dataset.id)), GURU.concat(MAKLUMAT));
    assert.strictEqual(await g.page.textContent('#adminIsi .adm-row[data-id="guru"] small'), 'Jubin utama · 6 sub-jubin');
    assert.ok(!/di luar MyKUSESS/.test(await g.page.textContent('#adminIsi')), 'jubin Guruku sudah menghala ke guruku/: tiada tawaran menukar');
    const mati = (id) => g.page.$$eval('#adminIsi .adm-row[data-id="' + id + '"] .mini', (x) => x.slice(0, 2).map((b) => b.disabled));
    assert.deepStrictEqual([await mati('guru'), await mati('guruku'), await mati('warga'), await mati('wardenku'), await mati('maklumat'), await mati('hubungi')],
      [[true, false], [true, false], [false, true], [false, false], [false, true], [false, true]]);
    await tangkap(g.page, 'portal-04-admin-senarai-jubin', true);
  });
  await uji('Turun pada jubin utama: sub-jubin mengikutnya; Naik pada sub-jubin: hanya dalam jubin utamanya; nombor susunan berturutan', async () => {
    await g.page.click('#adminIsi .adm-row[data-id="guru"] .mini[title="Turun"]');
    const selepas = ['wardenku', 'guru'].concat(GURU, ['pbdku', 'takwimku', 'gantikad', 'maklumat'], MAKLUMAT);
    await g.page.waitForFunction((ids) => Array.from(document.querySelectorAll('#adminIsi .adm-row')).map((r) => r.dataset.id).join() === ids, selepas.join());
    let a = await fsApps(g.page);
    assert.deepStrictEqual(selepas.map((id) => a[id].susunan), selepas.map((_, k) => k + 1));
    await g.page.click('#adminIsi .adm-row[data-id="kelasku"] .mini[title="Naik"]');
    const kemudian = ['wardenku', 'guru', 'kelasku', 'guruku'].concat(GURU.slice(2), ['pbdku', 'takwimku', 'gantikad', 'maklumat'], MAKLUMAT);
    await g.page.waitForFunction((ids) => Array.from(document.querySelectorAll('#adminIsi .adm-row')).map((r) => r.dataset.id).join() === ids, kemudian.join());
    a = await fsApps(g.page);
    assert.deepStrictEqual(kemudian.map((id) => a[id].susunan), kemudian.map((_, k) => k + 1));
    await g.page.click('.tab-btn:has-text("Utama")');
    assert.deepStrictEqual(await namaJubin(g.page), ['Wardenku', 'Guru', 'PBDku', 'Takwimku', 'Ganti Kad', 'Maklumat Sekolah']);
    await tekanJubin(g.page, 'Guru');
    assert.deepStrictEqual(await idSub(g.page), ['kelasku', 'guruku'].concat(GURU.slice(2)));
    await g.page.keyboard.press('Escape');
  });
  await uji('jubin Guruku masih menghala ke gurukusess.web.app: Admin menawarkan satu butang; URL ditukar kepada guruku/ dan alamat lama disimpan', async () => {
    await buka(g.page, berkumpulan({ guruku: { url: 'https://gurukusess.web.app' } }), ADMIN);
    await tekanJubin(g.page, 'Guru');
    assert.strictEqual(await g.page.getAttribute('.pw-kad .sub-item[data-id="guruku"] a.sub-masuk', 'target'), '_blank');
    await g.page.keyboard.press('Escape');
    await keAdmin(g.page);
    const nota = g.page.locator('#adminIsi .note-line', { hasText: 'di luar MyKUSESS' });
    assert.ok(/Jubin Guruku masih membuka gurukusess\.web\.app, di luar MyKUSESS/.test(await nota.textContent()));
    await nota.locator('.chip-btn').click();                       // pengesahan diterima automatik
    await tungguToast(g.page, 'Jubin Guruku kini dibuka dalam MyKUSESS.');
    const a = await fsApps(g.page);
    assert.deepStrictEqual([a.guruku.url, a.guruku.urlLama, a.guruku.induk, a.guruku.nama], ['guruku/', 'https://gurukusess.web.app', 'guru', 'Guruku']);
    assert.strictEqual(await nota.count(), 0);
    await g.page.click('.tab-btn:has-text("Utama")');
    await tekanJubin(g.page, 'Guru');
    const baris = g.page.locator('.pw-kad .sub-item[data-id="guruku"] a.sub-masuk');
    assert.deepStrictEqual([await baris.getAttribute('href'), await baris.getAttribute('target')], ['guruku/', null]);
    await baris.click();
    await g.page.waitForURL('**/guruku/');
  });
  await uji('Kemas kini semua penerangan: jubin lalai dan jubin ciptaan admin yang lapuk diganti dalam satu tekan; nama, pautan, pengguna dan jubin lain tidak disentuh', async () => {
    const terkini = (id) => LALAI.find((x) => x.id === id);
    const lain = vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;PENERANGAN_LAIN');
    const apps = jubin({
      guruku: { ringkas: 'Aplikasi pengurusan guru', penerangan: 'Teks lama yang ditaip admin.', versiPenerangan: 0 },
      kelasku: { pengguna: 'Guru Kelas / Mentor', versiPenerangan: 2, penerangan: 'lama' },
      takwimku: { versiPenerangan: 1, penerangan: 'Empat kalendar' },
      warga: { nama: 'Warga', versiPenerangan: 2, penerangan: 'lama' },                                   // jenama lama: dinamakan semula
      infomurid: { nama: 'Infomurid', ikon: 'apps', warna: '#C8141C', ringkas: 'Laman web infomurid', penerangan: 'lama', pengguna: 'Guru, Ibubapa, Murid', url: 'https://www.infomurid.com/', aktif: true, susunan: 30 },
      telegram: { nama: 'Telegram', ikon: 'brand-telegram', warna: '#4169E1', ringkas: 'Link telegram', penerangan: 'Link telegram kelas', url: '', pautan: [{ label: 'T1', url: 'https://t.me/contoh' }], aktif: true, susunan: 31 },
      jubinsendiri: { nama: 'Jubin Sendiri', ikon: 'apps', warna: '#333333', ringkas: 'Ringkasan sendiri', penerangan: 'Penerangan sendiri', url: 'https://contoh.my/', aktif: true, susunan: 32 },
    });
    await buka(g.page, apps, ADMIN);
    await keAdmin(g.page);
    const nota = g.page.locator('#notaPenerangan');
    assert.ok(/^Penerangan 6 jubin ada versi baharu\./.test((await nota.textContent()).trim()));
    assert.deepStrictEqual(await nota.locator('.chip-btn').allTextContents(), ['Kemas kini semua penerangan', 'Guruku', 'Kelasku', 'Warga → Wargaku', 'Takwimku', 'Infomurid', 'Telegram']);
    const dialog = [];
    const dengar = (d) => { dialog.push(d.message()); };
    g.page.on('dialog', dengar);
    await nota.locator('.chip-btn', { hasText: 'Kemas kini semua penerangan' }).click();                // pengesahan diterima automatik
    await tungguToast(g.page, 'Penerangan 6 jubin dikemas kini.');
    g.page.off('dialog', dengar);
    assert.ok(/Ganti ringkasan dan penerangan 6 jubin/.test(dialog[0]) && /• Guruku/.test(dialog[0]) && /• Telegram/.test(dialog[0]) && !/Jubin Sendiri/.test(dialog[0]), dialog[0]);
    const a = await fsApps(g.page);
    ['guruku', 'kelasku', 'takwimku', 'warga'].forEach((id) => assert.deepStrictEqual([a[id].ringkas, a[id].penerangan, a[id].versiPenerangan],
      [terkini(id).ringkas, terkini(id).penerangan, terkini(id).versiPenerangan], id));
    ['infomurid', 'telegram'].forEach((id) => assert.deepStrictEqual([a[id].ringkas, a[id].penerangan, a[id].versiPenerangan], [lain[id].ringkas, lain[id].penerangan, 1], id));
    assert.deepStrictEqual([a.warga.nama, a.kelasku.pengguna, a.kelasku.nama, a.telegram.pautan, a.telegram.nama, a.infomurid.url, a.guruku.url],
      ['Wargaku', 'Guru Kelas / Mentor', 'Kelasku', [{ label: 'T1', url: 'https://t.me/contoh' }], 'Telegram', 'https://www.infomurid.com/', 'guruku/']);
    assert.deepStrictEqual([a.jubinsendiri.ringkas, a.jubinsendiri.penerangan, a.jubinsendiri.versiPenerangan], ['Ringkasan sendiri', 'Penerangan sendiri', undefined]);
    assert.deepStrictEqual([a.erelief.penerangan, a.erelief.versiPenerangan], [terkini('erelief').penerangan, terkini('erelief').versiPenerangan]);
    assert.strictEqual(await nota.count(), 0);                                                         // tiada lagi yang lapuk
    await g.page.click('.tab-btn:has-text("Utama")');
    await tekanJubin(g.page, 'Guruku');
    assert.ok(/Portal harian guru SM Sains Kuala Selangor/.test(await g.page.textContent('.pw-kad .pw-penerangan')));
    await g.page.keyboard.press('Escape');
  });
  await uji('satu jubin sahaja: cip nama jubin memaparkan teks baharu dalam pengesahan dan hanya jubin itu diganti (jubin ciptaan admin memakai namanya sendiri)', async () => {
    const apps = jubin({
      guruku: { penerangan: 'lama', versiPenerangan: 0 },
      kusessappv2: { nama: 'KusessAppV2', ikon: 'send', warna: '#C8141C', ringkas: 'Sistem kusessapp untuk guru', penerangan: 'lama', url: 'https://www.appsheet.com/contoh', aktif: true, susunan: 30 },
    });
    await buka(g.page, apps, ADMIN);
    await keAdmin(g.page);
    const dialog = [];
    const dengar = (d) => { dialog.push(d.message()); };
    g.page.on('dialog', dengar);
    await g.page.locator('#notaPenerangan .chip-btn', { hasText: 'KusessAppV2' }).click();
    await tungguToast(g.page, 'Penerangan jubin KusessAppV2 dikemas kini.');
    g.page.off('dialog', dengar);
    assert.ok(/penerangan jubin KusessAppV2 dengan versi terkini/.test(dialog[0]) && /Aplikasi AppSheet untuk guru/.test(dialog[0]), dialog[0]);
    const a = await fsApps(g.page);
    assert.deepStrictEqual([a.kusessappv2.versiPenerangan, a.kusessappv2.nama, a.guruku.penerangan, a.guruku.versiPenerangan], [1, 'KusessAppV2', 'lama', 0]);
    assert.deepStrictEqual(await g.page.locator('#notaPenerangan .chip-btn').allTextContents(), ['Kemas kini semua penerangan', 'Guruku']);
  });
  await uji('tambah jubin utama: medan aplikasi disorok, sub-jubin dipilih daripada senarai; jubin yang dipilih berpindah daripada jubin utama lamanya', async () => {
    await buka(g.page, berkumpulan(), ADMIN);
    await keAdmin(g.page);
    await g.page.click('#adminIsi .section-title .chip-btn');
    assert.deepStrictEqual([await nampak(g.page, '#jUrl'), await nampak(g.page, '#jPenerangan'), await nampak(g.page, '#jInduk'), await nampak(g.page, '.sub-pilih')], [true, true, true, false]);
    await g.page.fill('#jNama', 'Asrama');
    await g.page.fill('#jId', 'asrama');
    await g.page.fill('#jRingkas', 'Aplikasi asrama');
    await g.page.fill('#jIkon', 'home-shield');
    await g.page.check('#jKumpulan');
    assert.deepStrictEqual([await nampak(g.page, '#jUrl'), await nampak(g.page, '#jPenerangan'), await nampak(g.page, '#jInduk'), await nampak(g.page, '.sub-pilih'), await nampak(g.page, '#jRingkas')],
      [false, false, false, true, true]);
    assert.strictEqual(await g.page.locator('.sub-pilih .jSub').count(), 12);          // semua jubin aplikasi; jubin utama lain tidak boleh menjadi sub-jubin
    assert.ok(/SiDIA\s*\(kini dalam Guru\)/.test(await g.page.textContent('.sub-pilih label:has(.jSub[value="sidia"])')));
    assert.ok(!/kini dalam/.test(await g.page.textContent('.sub-pilih label:has(.jSub[value="wardenku"])')));
    await g.page.check('.jSub[value="wardenku"]');
    await g.page.check('.jSub[value="sidia"]');
    await tangkap(g.page, 'portal-05-admin-borang-jubin-utama');
    await g.page.click('.pw-kad button.primary');
    await tungguToast(g.page, 'Jubin disimpan.');
    const a = await fsApps(g.page);
    assert.deepStrictEqual([a.asrama.kumpulan, a.asrama.induk, a.asrama.nama, a.asrama.susunan, a.wardenku.induk, a.sidia.induk, a.guruku.induk, a.pbdku.induk],
      [true, '', 'Asrama', 15, 'asrama', 'asrama', 'guru', undefined]);
    assert.strictEqual(await g.page.textContent('#adminIsi .adm-row[data-id="asrama"] small'), 'Jubin utama · 2 sub-jubin');
    await g.page.click('.tab-btn:has-text("Utama")');
    assert.deepStrictEqual(await namaJubin(g.page), ['Guru', 'PBDku', 'Takwimku', 'Ganti Kad', 'Asrama', 'Maklumat Sekolah']);
    assert.deepStrictEqual(await bilJubin(g.page), ['Guru: 5 aplikasi', 'Asrama: 2 aplikasi', 'Maklumat Sekolah: 2 aplikasi']);
  });
  await uji('edit jubin utama: buang tanda sub-jubin → kembali ke halaman utama; edit jubin aplikasi: pilih / kosongkan "Dalam jubin utama"', async () => {
    await keAdmin(g.page);
    await g.page.click('#adminIsi .adm-row[data-id="asrama"] .mini[title="Edit"]');
    assert.deepStrictEqual(await g.page.$$eval('.jSub:checked', (x) => x.map((c) => c.value).sort()), ['sidia', 'wardenku']);
    await g.page.uncheck('.jSub[value="sidia"]');
    await g.page.click('.pw-kad button.primary');
    await tungguToast(g.page, 'Jubin disimpan.');
    let a = await fsApps(g.page);
    assert.deepStrictEqual([a.sidia.induk, a.wardenku.induk, a.asrama.kumpulan], ['', 'asrama', true]);
    await g.page.click('#adminIsi .adm-row[data-id="pbdku"] .mini[title="Edit"]');
    assert.deepStrictEqual(await g.page.$$eval('#jInduk option', (x) => x.map((o) => o.value)), ['', 'guru', 'asrama', 'maklumat']);
    assert.strictEqual(await g.page.isChecked('#jKumpulan'), false);
    await g.page.selectOption('#jInduk', 'guru');
    await g.page.click('.pw-kad button.primary');
    await tungguToast(g.page, 'Jubin disimpan.');
    a = await fsApps(g.page);
    assert.deepStrictEqual([a.pbdku.induk, a.pbdku.kumpulan, a.pbdku.url, a.pbdku.nama], ['guru', false, 'pbdku/', 'PBDku']);
    assert.ok(await g.page.locator('#adminIsi .adm-row.sub[data-id="pbdku"]').count());
    await g.page.waitForFunction(() => !document.getElementById('toast').classList.contains('show'));
    await g.page.click('#adminIsi .adm-row[data-id="pbdku"] .mini[title="Edit"]');
    assert.strictEqual(await g.page.inputValue('#jInduk'), 'guru');
    await g.page.selectOption('#jInduk', '');
    await g.page.click('.pw-kad button.primary');
    await tungguToast(g.page, 'Jubin disimpan.');
    assert.strictEqual((await fsApps(g.page)).pbdku.induk, '');
  });
  await uji('jubin utama ditukar menjadi jubin biasa, atau dipadam: sub-jubinnya kembali ke halaman utama', async () => {
    await g.page.waitForFunction(() => !document.getElementById('toast').classList.contains('show'));
    await g.page.click('#adminIsi .adm-row[data-id="maklumat"] .mini[title="Edit"]');
    await g.page.uncheck('#jKumpulan');
    assert.deepStrictEqual([await nampak(g.page, '#jUrl'), await nampak(g.page, '.sub-pilih')], [true, false]);
    await g.page.click('.pw-kad button.primary');
    await tungguToast(g.page, 'Jubin disimpan.');
    let a = await fsApps(g.page);
    assert.deepStrictEqual([a.maklumat.kumpulan, a.enrolmen.induk, a.hubungi.induk], [false, '', '']);
    await g.page.waitForFunction(() => !document.getElementById('toast').classList.contains('show'));
    await g.page.click('#adminIsi .adm-row[data-id="guru"] .mini[title="Edit"]');
    await g.page.click('.pw-kad button.danger');                  // pengesahan diterima automatik
    await tungguToast(g.page, 'Jubin dipadam.');
    a = await fsApps(g.page);
    assert.deepStrictEqual([a.guru, GURU.filter((id) => id !== 'sidia').map((id) => a[id].induk)], [undefined, ['', '', '', '', '']]);
    await g.page.click('.tab-btn:has-text("Utama")');
    const nama = await namaJubin(g.page);
    assert.ok(['Guruku', 'Kelasku', 'e-Relief', 'Enrolmen', 'Hubungi Kami', 'SiDIA', 'PBDku'].every((n) => nama.includes(n)) && !nama.includes('Guru') && !nama.includes('Wardenku'), nama.join());
    assert.deepStrictEqual(await bilJubin(g.page), ['Asrama: 1 aplikasi']);
  });
  /* ---------------- Admin → Info: ubah makluman ---------------- */
  console.log('\n== Admin → Info: ubah makluman ==');
  const fsInfo = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('uji_fs')).info || {});
  const tajukKad = (page, sel) => page.$$eval((sel || '#adminIsi') + ' .info-card h4', (x) => x.map((h) => h.textContent));
  await uji('setiap makluman dalam Admin → Info ada butang Ubah (pensel) dan Padam; borang kosong untuk makluman baharu', async () => {
    await buka(g.page, berkumpulan(), ADMIN);
    await g.page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('uji_fs'));
      d.info = { m1: { tajuk: 'Cuti peristiwa', isi: 'Sekolah bercuti pada 5 Dis.', penting: false, tarikh: Date.UTC(2026, 10, 20), oleh: 'ibrahim.kadri@kusess.edu.my' },
        m2: { tajuk: 'Mesyuarat PIBG', isi: 'Dewan sekolah, 9 pagi.', penting: true, tarikh: Date.UTC(2026, 10, 28), oleh: 'ibrahim.kadri@kusess.edu.my' } };
      localStorage.setItem('uji_fs', JSON.stringify(d));
      state.infoDimuat = false;
    });
    await keAdmin(g.page);
    await g.page.click('.seg-tabs button:has-text("Info")');
    await g.page.waitForSelector('#adminIsi .info-card');
    assert.deepStrictEqual(await tajukKad(g.page), ['Mesyuarat PIBG', 'Cuti peristiwa']);
    assert.deepStrictEqual(await g.page.$$eval('#adminIsi .info-card', (x) => x.map((k) => [...k.querySelectorAll('.info-aksi .mini')].map((b) => b.title))), [['Ubah', 'Padam'], ['Ubah', 'Padam']]);
    assert.deepStrictEqual([await g.page.inputValue('#iTajuk'), await g.page.inputValue('#iIsi'), (await g.page.textContent('#btnInfoSimpan')).trim(), await g.page.locator('#iMod, #btnInfoBatal, #iBaharu').count()], ['', '', 'Siarkan makluman', 0]);
  });
  await uji('tekan Ubah: borang diisi dengan tajuk, isi dan tanda PENTING makluman itu; Batal mengosongkannya tanpa menyimpan', async () => {
    await g.page.click('#adminIsi .info-card:has-text("Mesyuarat PIBG") .mini[title="Ubah"]');
    await g.page.waitForSelector('#iMod');
    assert.deepStrictEqual([await g.page.inputValue('#iTajuk'), await g.page.inputValue('#iIsi'), await g.page.isChecked('#iPenting'), await g.page.isChecked('#iBaharu'), (await g.page.textContent('#btnInfoSimpan')).trim()],
      ['Mesyuarat PIBG', 'Dewan sekolah, 9 pagi.', true, false, 'Simpan perubahan']);
    assert.ok(/Mengubah makluman yang disiarkan pada 28 Nov 2026/.test(await g.page.textContent('#iMod')));
    await g.page.fill('#iTajuk', 'Tajuk yang dibatalkan');
    await g.page.click('#btnInfoBatal');
    assert.deepStrictEqual([await g.page.inputValue('#iTajuk'), await g.page.locator('#iMod').count(), (await fsInfo(g.page)).m2.tajuk], ['', 0, 'Mesyuarat PIBG']);
  });
  await uji('Simpan perubahan: tajuk, isi dan PENTING dikemas kini; tarikh siaran dan susunan kekal; "dikemas kini" dipaparkan; siapa dan bila direkod', async () => {
    await g.page.click('#adminIsi .info-card:has-text("Cuti peristiwa") .mini[title="Ubah"]');
    await g.page.waitForSelector('#iMod');
    await g.page.fill('#iTajuk', 'Cuti peristiwa (dipinda)');
    await g.page.fill('#iIsi', 'Sekolah bercuti pada 12 Dis, bukan 5 Dis.\nRujuk https://mykusess.web.app/takwimku/');
    await g.page.check('#iPenting');
    await tangkap(g.page, 'portal-20-admin-info-ubah', true);
    await g.page.click('#btnInfoSimpan');
    await tungguToast(g.page, 'Makluman dikemas kini.');
    const m1 = (await fsInfo(g.page)).m1;
    assert.deepStrictEqual([m1.tajuk, m1.isi, m1.penting, m1.tarikh, m1.oleh, m1.diubahOleh, m1.diubah > m1.tarikh],
      ['Cuti peristiwa (dipinda)', 'Sekolah bercuti pada 12 Dis, bukan 5 Dis.\nRujuk https://mykusess.web.app/takwimku/', true, Date.UTC(2026, 10, 20), 'ibrahim.kadri@kusess.edu.my', ADMIN, true]);
    assert.deepStrictEqual(await tajukKad(g.page), ['Mesyuarat PIBG', 'Cuti peristiwa (dipinda)']);
    assert.ok(/20 Nov 2026 · dikemas kini /.test(await g.page.textContent('#adminIsi .info-card:has-text("dipinda") .info-tarikh')));
    assert.deepStrictEqual([await g.page.inputValue('#iTajuk'), await g.page.locator('#iMod').count(), Object.keys(await fsInfo(g.page)).sort()], ['', 0, ['m1', 'm2']]);
  });
  await uji('tajuk kosong ditolak; "Naikkan ke atas sebagai makluman baharu" menukar tarikh siaran dan makluman itu naik ke atas', async () => {
    await g.page.click('#adminIsi .info-card:has-text("dipinda") .mini[title="Ubah"]');
    await g.page.fill('#iTajuk', '   ');
    await g.page.click('#btnInfoSimpan');
    await tungguToast(g.page, 'Isi tajuk makluman.');
    assert.strictEqual((await fsInfo(g.page)).m1.tajuk, 'Cuti peristiwa (dipinda)');
    await g.page.fill('#iTajuk', 'Cuti peristiwa 12 Dis');
    await g.page.check('#iBaharu');
    await g.page.click('#btnInfoSimpan');
    await tungguToast(g.page, 'Makluman dikemas kini.');
    const m1 = (await fsInfo(g.page)).m1;
    assert.ok(m1.tarikh === m1.diubah && m1.tarikh > Date.UTC(2026, 10, 28));
    assert.deepStrictEqual(await tajukKad(g.page), ['Cuti peristiwa 12 Dis', 'Mesyuarat PIBG']);
  });
  await uji('menyiarkan makluman baharu dan memadam masih berfungsi; memadam makluman yang sedang diubah mengosongkan borang', async () => {
    await g.page.fill('#iTajuk', 'Gotong-royong');
    await g.page.fill('#iIsi', 'Sabtu ini.');
    await g.page.click('#btnInfoSimpan');
    await tungguToast(g.page, 'Makluman disiarkan.');
    assert.deepStrictEqual(await tajukKad(g.page), ['Gotong-royong', 'Cuti peristiwa 12 Dis', 'Mesyuarat PIBG']);
    await g.page.click('#adminIsi .info-card:has-text("Gotong-royong") .mini[title="Ubah"]');
    await g.page.waitForSelector('#iMod');
    await g.page.click('#adminIsi .info-card:has-text("Gotong-royong") .mini[title="Padam"]');          // pengesahan diterima automatik
    await tungguToast(g.page, 'Makluman dipadam.');
    assert.deepStrictEqual([await tajukKad(g.page), await g.page.locator('#iMod').count(), await g.page.inputValue('#iTajuk')], [['Cuti peristiwa 12 Dis', 'Mesyuarat PIBG'], 0, '']);
  });
  await uji('tab Info (paparan pengguna): teks yang diubah dipaparkan dengan pautan; tiada butang Ubah atau Padam', async () => {
    await g.page.click('.tab-btn:has-text("Info")');
    await g.page.waitForSelector('#app .info-card');
    assert.deepStrictEqual(await tajukKad(g.page, '#app'), ['Cuti peristiwa 12 Dis', 'Mesyuarat PIBG']);
    assert.deepStrictEqual([await g.page.locator('#app .info-card .mini').count(), await g.page.locator('#app .info-card a[href="https://mykusess.web.app/takwimku/"]').count()], [0, 1]);
    assert.ok(/dikemas kini/.test(await g.page.textContent('#app .info-card >> nth=0')));
  });
  await uji('telefon (360 px): kad makluman dengan dua butang dan borang ubah muat tanpa limpah', async () => {
    await g.page.setViewportSize({ width: 360, height: 740 });
    await g.page.click('.tab-btn:has-text("Admin")');                      // Admin dibuka pada segmen terakhir (Info)
    await g.page.waitForSelector('#adminIsi .info-card');
    await g.page.click('#adminIsi .info-card >> nth=0 >> .mini[title="Ubah"]');
    await g.page.waitForSelector('#iMod');
    const ukur = await g.page.evaluate(() => [document.documentElement.scrollWidth <= window.innerWidth + 1, ...[...document.querySelectorAll('#adminIsi .mini, #btnInfoSimpan, #btnInfoBatal')].map((b) => Math.round(b.getBoundingClientRect().right) <= window.innerWidth)]);
    assert.ok(ukur.every(Boolean), JSON.stringify(ukur));
    await tangkap(g.page, 'portal-21-admin-info-ubah-telefon', true);
    await g.page.click('#btnInfoBatal');
    await g.page.setViewportSize({ width: 420, height: 900 });
  });
  await uji('tiada ralat JavaScript (komputer)', async () => assert.deepStrictEqual(g.ralat, []));
  await g.ctx.close();

  /* ---------------- Telefon ---------------- */
  console.log('\n== Telefon (360 px) ==');
  const t = await konteks({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const tiadaLimpah = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  await uji('telefon: halaman utama dan popup sub-jubin muat tanpa limpah; baris dan butang (i) cukup besar untuk ditekan', async () => {
    await buka(t.page, berkumpulan({ sidia: { nota: 'Sedang diselenggara sehingga 5 Disember' } }), ADMIN);
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await tekanJubin(t.page, 'Guru');
    await t.page.waitForTimeout(350);
    assert.ok(await t.page.$eval('.pw-kad', (el) => el.scrollWidth <= el.clientWidth + 1));
    assert.ok((await t.page.$$eval('.pw-kad .sub-masuk', (x) => x.map((b) => Math.round(b.getBoundingClientRect().height)))).every((h) => h >= 44));
    assert.ok((await t.page.$$eval('.pw-kad .sub-info', (x) => x.map((b) => { const r = b.getBoundingClientRect(); return Math.min(Math.round(r.width), Math.round(r.height)); }))).every((s) => s >= 44));
    await tangkap(t.page, 'portal-06-telefon-popup-sub-jubin');
    await t.page.click('.pw-kad .sub-item[data-id="kelasku"] .sub-info');
    await t.page.waitForTimeout(350);
    assert.ok(await t.page.$eval('.pw-kad', (el) => el.scrollWidth <= el.clientWidth + 1));
    assert.ok(await t.page.$eval('.pw-kad', (k) => { const b = k.querySelector('.pw-balik').getBoundingClientRect(), i = k.querySelector('.pw-ikon').getBoundingClientRect(); return b.right <= i.left; }), 'butang kembali tidak menindih ikon');
    await tangkap(t.page, 'portal-07-telefon-penerangan');
    await t.page.keyboard.press('Escape');
  });
  await uji('telefon: borang jubin utama dalam Admin muat tanpa limpah', async () => {
    await keAdmin(t.page);
    assert.strictEqual(await tiadaLimpah(t.page), true);
    await t.page.click('#adminIsi .adm-row[data-id="guru"] .mini[title="Edit"]');
    await t.page.waitForTimeout(350);
    assert.ok(await t.page.$eval('.pw-kad', (el) => el.scrollWidth <= el.clientWidth + 1));
    assert.deepStrictEqual(await t.page.$$eval('.jSub:checked', (x) => x.map((c) => c.value).sort()), GURU.slice().sort());
    await tangkap(t.page, 'portal-08-telefon-borang-jubin-utama');
    await t.page.keyboard.press('Escape');
  });
  await uji('tiada ralat JavaScript (telefon)', async () => assert.deepStrictEqual(t.ralat, []));
  await t.ctx.close();

  /* ---------------- Telefon kecil: butang Masuk dalam popup jubin ---------------- */
  console.log('\n== Telefon kecil (360 × 600): butang Masuk dalam popup jubin ==');
  {
    const LAIN = JSON.parse(JSON.stringify(vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;PENERANGAN_LAIN')));
    const m = await konteks({ viewport: { width: 360, height: 600 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    /** Buka popup satu jubin dan ukur: tepi bawah butang Masuk (atau pautan terakhir), sama ada penerangan / kad perlu digulung. */
    const ukur = (id) => m.page.evaluate(async (jid) => {
      bukaJubin(jid);
      await new Promise((ok) => setTimeout(ok, 300));                                 // animasi masuk selesai
      const kad = document.querySelector('.pw-kad'), p = kad.querySelector('.pw-penerangan'), butang = [...kad.querySelectorAll('a.btn-masuk, a.btn-pautan')].pop();
      const r = butang.getBoundingClientRect(), terus = kad.querySelector('.pw-terus');          // pilihan "Jangan paparkan penerangan ini lagi" di bawah butang Masuk
      return { atas: Math.round(r.top), bawah: Math.round(terus ? terus.getBoundingClientRect().bottom : r.bottom), tinggiSkrin: innerHeight, gulungTeks: p ? p.scrollHeight - p.clientHeight : 0, gulungKad: kad.scrollHeight - kad.clientHeight,
        tinggiTeks: p ? p.clientHeight : 0, atasKad: Math.round(kad.getBoundingClientRect().top) };
    }, id);
    await uji('penerangan jubin lalai diringkaskan: setiap satu tidak melebihi 270 aksara', async () => {
      const panjang = Array.from(LALAI, (a) => [a.id, a.penerangan.length]).concat(Object.keys(LAIN).map((id) => [id, LAIN[id].penerangan.length]));
      assert.deepStrictEqual(panjang.filter((x) => x[1] > 270).map((x) => x.join(':')), [], JSON.stringify(panjang));
    });
    await uji('setiap jubin lalai: butang Masuk kelihatan sepenuhnya tanpa menggulung, dan penerangan muat tanpa digulung', async () => {
      const ciptaan = { infomurid: Object.assign({ nama: 'Infomurid', ikon: 'apps', warna: '#C8141C', pengguna: 'Guru, Ibubapa, Murid', url: 'https://www.infomurid.com/', aktif: true, susunan: 30 }, LAIN.infomurid),
        kusessappv2: Object.assign({ nama: 'KusessAppV2', ikon: 'send', warna: '#C8141C', pengguna: 'Guru', url: 'https://www.appsheet.com/contoh', aktif: true, susunan: 31 }, LAIN.kusessappv2) };
      await buka(m.page, jubin(ciptaan));
      const gagal = [];
      for (const id of LALAI.map((a) => a.id).concat(Object.keys(ciptaan))) {
        const u = await ukur(id);
        if (!(u.bawah <= u.tinggiSkrin && u.atasKad >= 0 && u.gulungTeks <= 1 && u.gulungKad <= 1)) gagal.push([id, u]);
        if (id === 'jadualku') await tangkap(m.page, 'portal-08-telefon-popup-masuk');
      }
      assert.deepStrictEqual(gagal, [], JSON.stringify(gagal));
    });
    await uji('penerangan yang sangat panjang (ditaip admin), dengan nota dan cip: butang Masuk tetap kelihatan; hanya kotak penerangan yang bergulung', async () => {
      const panjang = Array.from({ length: 40 }, (x, i) => (i + 1) + '. Baris penerangan yang panjang untuk menguji paparan pada telefon kecil.').join('\n');
      await buka(m.page, jubin({ erelief: { penerangan: panjang, nota: 'Sedang diselenggara sehingga 5 Disember', pengguna: 'Guru, Pentadbir, Staf' } }));
      const u = await ukur('erelief');
      assert.ok(u.bawah <= u.tinggiSkrin && u.atasKad >= 0, 'butang Masuk di luar skrin: ' + JSON.stringify(u));
      assert.ok(u.gulungTeks > 200 && u.tinggiTeks >= 80 && u.gulungKad <= 1, JSON.stringify(u));
      // butang boleh ditekan (tidak dilindungi), dan teks boleh digulung hingga baris terakhir
      assert.strictEqual(await m.page.evaluate(() => { const b = document.querySelector('.pw-kad a.btn-masuk').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('a.btn-masuk') !== null; }), true);
      assert.ok(await m.page.evaluate(() => { const p = document.querySelector('.pw-kad .pw-penerangan'); p.scrollTop = p.scrollHeight; return p.scrollTop > 200 && /40\. Baris/.test(p.textContent); }));
      await tangkap(m.page, 'portal-09-telefon-popup-penerangan-panjang');
      assert.deepStrictEqual(m.ralat, []);
    });
    await m.ctx.close();
  }

  /* ---------------- Anggaran Firestore: portal melaporkan bacaannya ---------------- */
  console.log('\n== Anggaran Firestore: laporan portal (catat) ==');
  {
    const URL_STATISTIK = vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;STATISTIK_CFG.apiUrl');
    const k = await konteks({ viewport: { width: 420, height: 900 } });
    const tungguCatat = async (n) => { for (let i = 0; i < 90 && k.catat.length < n; i++) await new Promise((ok) => setTimeout(ok, 100)); return k.catat.length; };
    const hantarSekarang = () => k.page.evaluate(() => { dispatchEvent(new Event('pagehide')); });
    await uji('pelawat membuka portal: satu laporan tanpa log masuk dengan bilangan dokumen yang dibaca (tetapan + setiap jubin + makluman), ditanda sebagai bukaan baharu', async () => {
      const apps = berkumpulan();
      await buka(k.page, apps);
      assert.strictEqual(await tungguCatat(1), 1);
      await new Promise((ok) => setTimeout(ok, 400));
      // settings/umum = 1, koleksi apps = satu bacaan setiap jubin, koleksi info kosong = 1 (Firestore mengebil sekurang-kurangnya satu bacaan setiap pertanyaan)
      const dalamFs = await k.page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('uji_fs')).apps).length);
      assert.deepStrictEqual(k.catat, [{ args: [{ b: 1 + dalamFs + 1, t: 0, p: 0, m: 1 }], token: false, url: URL_STATISTIK }], JSON.stringify(k.catat) + ' | jubin dalam Firestore: ' + dalamFs + ', apps: ' + JSON.stringify(Array.isArray(apps) ? apps.length : Object.keys(apps).length));
    });
    await uji('tiada laporan jika tiada operasi baharu; tab Info dan Kongsi dikira apabila dibuka', async () => {
      await hantarSekarang();
      await new Promise((ok) => setTimeout(ok, 300));
      assert.strictEqual(k.catat.length, 1);
      await k.page.click('.tab-btn:has-text("Kongsi")');                             // settings/kongsi dibaca sekali
      await k.page.waitForFunction(() => state.kongsiDimuat === true);
      await hantarSekarang();
      assert.strictEqual(await tungguCatat(2), 2);
      assert.deepStrictEqual(k.catat[1].args, [{ b: 1, t: 0, p: 0, m: 0 }]);          // m = 0: masih bukaan yang sama
    });
    await uji('tulisan dan pemadaman dikira: add, set, update, delete dan batch (set / update / delete); bacaan mengikut bilangan dokumen yang dipulangkan', async () => {
      await k.page.evaluate(async () => {
        const r = await db.collection('info').add({ tajuk: 'A', tarikh: 1 });        // 1 tulisan
        await db.collection('info').doc(r.id).update({ tajuk: 'B' });                // 1 tulisan
        await db.collection('info').doc('x').set({ tajuk: 'X', tarikh: 2 });         // 1 tulisan
        const b = db.batch();
        b.set(db.collection('info').doc('y'), { tajuk: 'Y', tarikh: 3 });            // 2 tulisan + 1 pemadaman dalam satu batch
        b.update(db.collection('info').doc('x'), { tajuk: 'X2' });
        b.delete(db.collection('info').doc(r.id));
        await b.commit();
        await db.collection('info').doc('y').delete();                               // 1 pemadaman
        await db.collection('info').orderBy('tarikh', 'desc').limit(50).get();       // 1 dokumen tinggal → 1 bacaan
        await db.collection('info').doc('tiada').get();                              // dokumen tidak wujud → tetap 1 bacaan
        await db.collection('kosong').get();                                         // pertanyaan tanpa hasil → 1 bacaan
      });
      await hantarSekarang();
      assert.strictEqual(await tungguCatat(3), 3);
      assert.deepStrictEqual(k.catat[2].args, [{ b: 3, t: 5, p: 2, m: 0 }], JSON.stringify(k.catat[2]));
      assert.deepStrictEqual(await k.page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('uji_fs')).info).map((d) => d.tajuk)), ['X2']);   // operasi sebenar tetap berlaku
    });
    await uji('laporan gagal dihantar (API tidak menjawab): portal tidak terjejas, tiada ralat, dan bilangan itu tidak dihantar semula', async () => {
      await k.ctx.route('https://script.google.com/macros/s/**', (r) => r.abort('failed'));
      await k.page.evaluate(async () => { await db.collection('apps').get(); });
      await hantarSekarang();
      await new Promise((ok) => setTimeout(ok, 500));
      await k.ctx.unroute('https://script.google.com/macros/s/**');
      await k.ctx.route('https://script.google.com/macros/s/**', (r) => { k.catat.push({ args: JSON.parse(r.request().postData()).args });
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":true,"data":null}' }); });
      await k.page.evaluate(async () => { await db.collection('settings').doc('umum').get(); });
      await hantarSekarang();
      assert.strictEqual(await tungguCatat(4), 4);
      assert.deepStrictEqual(k.catat[3].args, [{ b: 1, t: 0, p: 0, m: 0 }]);
      assert.strictEqual(await k.page.locator('.tab-btn').count(), 5);
      assert.deepStrictEqual(k.ralat, []);
    });
    await k.ctx.close();
  }

  /* ---------------- Admin → Statistik ---------------- */
  console.log('\n== Admin → Statistik ==');
  const CFG = JSON.parse(JSON.stringify(vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;STATISTIK_CFG')));     // JSON: tatasusunan biasa, bukan dari konteks vm
  /** id deployment (daripada URL /exec) → id modul, dibaca daripada fail config.js setiap modul seperti yang dibuat oleh portal. */
  const idDeploy = (url) => /\/macros\/s\/([^/]+)\/exec/.exec(url)[1];
  const MODUL_API = {};
  CFG.modul.forEach(([id]) => { MODUL_API[idDeploy(/apiUrl:\s*"([^"]+)"/.exec(fs.readFileSync(path.join(AKAR, id, 'config.js'), 'utf8'))[1])] = id; });
  const HARI_INI = '2026-12-03';
  const hariLalu = (n) => new Date(Date.parse(HARI_INI) - n * 86400000).toISOString().slice(0, 10);
  /** Jawapan tiruan: st.fs (jawapan API Statistik atau 'GAGAL'), st.modul[id] (jawapan `statistik` modul atau {ralat}), st.panggilan (semua yang diterima). */
  const st = { fs: null, modul: {}, panggilan: [] };
  function isiStatistik() {
    st.fs = { versi: '2.0.0', projek: 'mykusess', kini: HARI_INI + ' 10:30:00', sedia: true, anggaran: true, sejak: hariLalu(12), had: { baca: 50000, tulis: 20000, padam: 20000 },
      kuota: { mula: '2026-12-02T08:00:00Z', setSemula: '2026-12-03T08:00:00Z', baca: 41250, tulis: 120, padam: 0 },
      hari: Array.from({ length: 31 }, (x, i) => (i > 12 ? { t: hariLalu(i), baca: 0, tulis: 0, padam: 0, buka: 0, laporan: 0 }
        : { t: hariLalu(i), baca: i === 0 ? 8200 : 20000 + ((i * 7919) % 26000), tulis: (i * 13) % 90, padam: i % 9 === 0 ? 2 : 0, buka: i === 0 ? 131 : 300 + ((i * 37) % 400), laporan: 400 + i })) };
    st.modul = {};
    CFG.modul.forEach(([id], k) => {
      const dua = id === 'jadualku' || id === 'pbdku', awam = id === 'takwimku' || id === 'delima';
      st.modul[id] = { modul: id, versi: '9.' + k + '.0', hariIni: HARI_INI, hari: Array.from({ length: 20 }, (x, i) => {
        const g = 5 + ((k * 11 + i * 7) % 40), m = dua ? 60 + ((k * 5 + i * 13) % 300) : 0;
        const buka = awam ? { AWAM: g * 6, ADMIN: 1 } : dua ? { [id === 'pbdku' ? 'ADMIN' : 'GURU']: g, [id === 'pbdku' ? 'IBUBAPA' : 'MURID']: m, TIADA: i % 4 } : { GURU: g, TIADA: i % 3 };
        const pengguna = {}; Object.keys(buka).forEach((r) => { pengguna[r] = r === 'AWAM' ? 0 : Math.ceil(buka[r] * 0.7); });
        return { t: hariLalu(i), buka, pengguna };
      }) };
    });
    st.modul.sidia = { ralat: 'Hanya admin MyKUSESS boleh melihat statistik penggunaan.' };
  }
  const s = await konteks({ viewport: { width: 420, height: 900 } });
  await s.ctx.route('https://script.google.com/macros/s/**', async (r) => {
    const badan = JSON.parse(r.request().postData() || '{}'), id = idDeploy(r.request().url());
    const modul = id === idDeploy(CFG.apiUrl) ? 'statistik' : MODUL_API[id] || '?';
    const jawab0 = (data) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(data) });
    if (badan.fn === 'catat') { s.catat.push({ args: badan.args, token: 'idToken' in badan, url: r.request().url() }); return st.catatGagal ? r.abort('failed') : jawab0({ ok: true, data: null }); }
    st.panggilan.push({ modul, fn: badan.fn, args: badan.args, token: !!badan.idToken });
    const jawab = (data) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(data) });
    if (modul === 'statistik') { if (st.fs === 'GAGAL') return r.abort('failed'); return jawab({ ok: true, data: st.fs }); }
    if (badan.fn !== 'statistik') return jawab({ ok: false, error: 'Fungsi tidak dikenali: ' + badan.fn });
    const m = st.modul[modul];
    return jawab(m && m.ralat ? { ok: false, error: 'TIADA_AKSES: ' + m.ralat } : { ok: true, data: m });
  });
  const bukaStatistik = async () => { await s.page.click('.tab-btn:has-text("Admin")'); await s.page.click('.seg-tabs button:has-text("Statistik")'); await s.page.waitForFunction(() => ST.dimuat && !ST.memuat); };
  await uji('Firestore: bacaan, tulisan dan pemadaman berbanding had harian dengan jalur berwarna; carta 31 hari; jadual 7 hari; masa set semula dalam waktu Malaysia', async () => {
    isiStatistik();
    await buka(s.page, berkumpulan(), ADMIN);
    await bukaStatistik();
    const kuota = await s.page.$$eval('#stFs .st-kuota', (x) => x.map((k) => [k.dataset.kuota, k.querySelector('.st-kuota-teks span').textContent.replace(/\s+/g, ' ').trim(), k.className.replace('st-kuota', '').trim(), Math.round(parseFloat(k.querySelector('.st-bar i').style.width))]));
    assert.deepStrictEqual(kuota, [['baca', '41,250 / 50,000 (83%)', 'merah', 83], ['tulis', '120 / 20,000 (<1%)', '', 2], ['padam', '0 / 20,000 (0%)', '', 0]], JSON.stringify(kuota));
    const nota = await s.page.textContent('#stSetSemula');
    assert.ok(/Kiraan had bermula 2 Dis.*4:00.*ditetapkan semula 3 Dis.*4:00/.test(nota) && /tengah malam waktu Pasifik/.test(nota), nota);
    assert.strictEqual(await s.page.locator('#stCarta i').count(), 31);
    assert.strictEqual(await s.page.locator('#stJadualFs tbody tr').count(), 7);
    assert.deepStrictEqual(await s.page.$$eval('#stJadualFs thead th', (x) => x.map((t) => t.textContent)), ['Tarikh', 'Bacaan', 'Tulisan', 'Padam', 'Portal dibuka']);
    assert.deepStrictEqual(await s.page.$$eval('#stJadualFs tbody tr >> nth=0 >> td', (x) => x.map((t) => t.textContent)), ['3 Dis', '8,200', '0', '2', '131']);
    // ditanda dengan jelas sebagai anggaran, dengan tarikh kiraan bermula dan pautan ke angka rasmi
    const anggaran = await s.page.textContent('#stAnggaran');
    assert.ok(/Ini anggaran, bukan angka rasmi/.test(anggaran) && /Kiraan bermula 21 Nov\./.test(anggaran) && /angka sebenar mungkin lebih tinggi/.test(anggaran), anggaran);
    assert.ok(/Firestore \(anggaran\)/.test(await s.page.textContent('#adminIsi')) || /Firestore \(anggaran\)/.test(await s.page.textContent('body')));
    assert.deepStrictEqual([await s.page.getAttribute('#stKonsol', 'href'), await s.page.getAttribute('#stKonsol', 'target')], [CFG.konsol, '_blank']);
    assert.ok(/^https:\/\/console\.firebase\.google\.com\/project\/mykusess\/usage/.test(CFG.konsol), CFG.konsol);
    await tangkap(s.page, 'portal-22-admin-statistik', true);
  });
  await uji('Penggunaan modul: dua belas modul, bukaan dan pengguna hari ini, jumlah keseluruhan; modul yang gagal dibaca ditunjukkan tanpa menjejaskan yang lain', async () => {
    const baris = await s.page.$$eval('#stModul .st-modul', (x) => x.map((m) => [m.dataset.modul, m.querySelector('.st-kira').textContent.replace(/\s+/g, ' ').trim()]));
    assert.deepStrictEqual(baris.map((b) => b[0]), CFG.modul.map((m) => m[0]));
    const k = st.modul.kelasku.hari[0], j = st.modul.jadualku.hari[0], jum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    const nom = (n) => n.toLocaleString('en-MY');
    assert.strictEqual(baris[0][1], nom(jum(k.buka)) + nom(jum(k.pengguna)) + ' pengguna hari ini');
    assert.strictEqual(baris[1][1], nom(jum(j.buka)) + nom(jum(j.pengguna)) + ' pengguna hari ini');
    assert.ok(/tidak dapat dibaca: Hanya admin MyKUSESS/.test(baris[8][1]), baris[8][1]);
    const semua = CFG.modul.map((m) => st.modul[m[0]]).filter((m) => m.hari).map((m) => m.hari[0]);
    assert.deepStrictEqual(await s.page.$$eval('#stModulJumlah b', (x) => x.map((b) => b.textContent)),
      [semua.reduce((a, h) => a + jum(h.buka), 0).toLocaleString('en-MY'), semua.reduce((a, h) => a + jum(h.pengguna), 0).toLocaleString('en-MY'), '11/12']);
    assert.strictEqual(await s.page.locator('#stModul .st-modul[data-modul="kelasku"] .st-spark i').count(), 14);
  });
  await uji('tekan modul: bukaan 7 dan 30 hari, purata pengguna sehari dan pecahan mengikut peranan', async () => {
    const m = s.page.locator('#stModul .st-modul[data-modul="jadualku"]');
    await m.locator('summary').click();
    const jum = (o) => Object.values(o).reduce((a, b) => a + b, 0), hari = st.modul.jadualku.hari;
    const b7 = hari.slice(0, 7).reduce((a, h) => a + jum(h.buka), 0), b30 = hari.reduce((a, h) => a + jum(h.buka), 0);
    assert.deepStrictEqual(await m.locator('.st-tiga b').allTextContents(), [b7.toLocaleString('en-MY'), b30.toLocaleString('en-MY'), Math.round(hari.slice(0, 7).reduce((a, h) => a + jum(h.pengguna), 0) / 7).toLocaleString('en-MY')]);
    assert.deepStrictEqual(await m.locator('.st-jadual tbody tr td:first-child').allTextContents(), ['Guru', 'Murid', 'Ditolak']);
    assert.ok(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await tangkap(s.page, 'portal-23-admin-statistik-modul', true);
  });
  await uji('setiap panggilan membawa token admin; Muat semula meminta angka Firestore yang segar', async () => {
    assert.ok(st.panggilan.length === CFG.modul.length + 1 && st.panggilan.every((p) => p.token), JSON.stringify(st.panggilan));
    assert.deepStrictEqual([st.panggilan.filter((p) => p.modul === 'statistik').map((p) => [p.fn, p.args]), st.panggilan.filter((p) => p.modul !== 'statistik').map((p) => p.fn + ':' + p.modul).sort()],
      [[['firestore', [false]]], CFG.modul.map((m) => 'statistik:' + m[0]).sort()]);
    st.panggilan.length = 0; st.fs.kuota.baca = 100;
    await s.page.click('#stSegar');
    await s.page.waitForFunction(() => ST.dimuat && !ST.memuat && /100 \/ 50,000/.test(document.getElementById('stFs').textContent));
    assert.deepStrictEqual(st.panggilan.filter((p) => p.modul === 'statistik').map((p) => p.args), [[true]]);
    assert.strictEqual(await s.page.$eval('#stFs .st-kuota[data-kuota="baca"]', (k) => k.className), 'st-kuota ');
  });
  await uji('belum ada laporan: angka sifar dengan makluman bila kiraan bermula, bukan ralat', async () => {
    st.fs = Object.assign({}, st.fs, { sejak: '', kuota: Object.assign({}, st.fs.kuota, { baca: 0, tulis: 0 }), hari: st.fs.hari.map((h) => ({ t: h.t, baca: 0, tulis: 0, padam: 0, buka: 0, laporan: 0 })) });
    await s.page.click('#stSegar');
    await s.page.waitForFunction(() => ST.dimuat && !ST.memuat && /Belum ada laporan/.test((document.getElementById('stAnggaran') || {}).textContent || ''));
    assert.deepStrictEqual([await s.page.textContent('#stFs .st-kuota[data-kuota="baca"] .st-kuota-teks span'), await s.page.textContent('.st-paksi span >> nth=1')].map((x) => x.replace(/\s+/g, ' ').trim()), ['0 / 50,000 (0%)', 'tertinggi 0']);
    await tangkap(s.page, 'portal-24-admin-statistik-belum-ada-laporan');
  });
  await uji('API Statistik tidak menjawab: makluman dengan pautan ke Firebase Console; statistik modul tetap dipaparkan', async () => {
    st.fs = 'GAGAL';
    await s.page.click('#stSegar');
    await s.page.waitForSelector('#stFsRalat');
    const teks = await s.page.textContent('#stFsRalat');
    assert.ok(/Anggaran Firestore belum dapat dibaca/.test(teks) && /Muat semula/.test(teks) && !/statistikUji|editor/.test(teks), teks);
    assert.strictEqual(await s.page.getAttribute('#stFsRalat a', 'href'), CFG.konsol);
    assert.strictEqual(await s.page.locator('#stModul .st-modul').count(), CFG.modul.length);
    assert.deepStrictEqual(s.ralat, []);
  });
  await s.ctx.close();

  /* ---------------- Pop-up pengumuman (makluman bertanda `flash`) ---------------- */
  console.log('\n== Pop-up pengumuman ==');
  const HARI = 86400000;
  /** Isi koleksi apps + info tiruan dan buka portal; `info` = { id: dokumen }. */
  async function bukaInfo(page, info, emel) {
    await page.goto(asas + '/__kosong');
    await page.evaluate(([a, i, e]) => {
      localStorage.clear();
      localStorage.setItem('uji_fs', JSON.stringify({ apps: a, info: i }));
      if (e) { localStorage.setItem('uji_emel', e); localStorage.setItem('uji_fb', e); }
    }, [berkumpulan(), info, emel || '']);
    await page.goto(asas + '/');
    await page.waitForSelector('.role-card');
    await page.waitForFunction(() => state.sumberJubin === 'firestore' && state.infoDimuat);
  }
  const makluman = (tajuk, ubah) => Object.assign({ tajuk, isi: 'Isi ' + tajuk, penting: true, tarikh: Date.now() - HARI, oleh: ADMIN }, ubah);
  const bersih = (s) => String(s).replace(/\s+/g, ' ').trim();
  const f = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('makluman pop-up yang aktif muncul sendiri sebaik sahaja portal dibuka: label, tajuk, isi berpautan dan kiraan undur', async () => {
    await bukaInfo(f.page, {
      p1: makluman('Sekolah ditutup esok', { isi: 'Banjir di kawasan sekolah.\nRujuk https://mykusess.web.app/takwimku/', flash: true, flashSaat: 3, flashHingga: Date.now() + HARI }),
      b1: makluman('Mesyuarat PIBG', { tarikh: Date.now() - 3 * HARI }),
    });
    await f.page.waitForSelector('.pw-kad.flash');
    assert.deepStrictEqual([bersih(await f.page.textContent('.pw-kad.flash .fl-label')), await f.page.$$eval('.pw-kad.flash .fl-tajuk', (x) => x.map((e) => e.textContent))],
      ['Pengumuman penting', ['Sekolah ditutup esok']]);
    assert.ok(/Banjir di kawasan sekolah\./.test(await f.page.textContent('.pw-kad.flash .pw-penerangan')));
    assert.strictEqual(await f.page.locator('.pw-kad.flash .pw-penerangan a[href="https://mykusess.web.app/takwimku/"][target="_blank"]').count(), 1);
    assert.ok(/^Tutup \([123]\)$/.test(bersih(await f.page.textContent('#flTutup'))), await f.page.textContent('#flTutup'));
    assert.strictEqual(await f.page.locator('.pw-kad.flash .fl-bar i').count(), 1);
    await f.page.waitForTimeout(350);                                  // animasi masuk selesai
    await tangkap(f.page, 'portal-26-popup-pengumuman');
  });
  await uji('pop-up tertutup sendiri selepas tempoh yang ditetapkan; makluman itu kekal dalam tab Info tanpa tag pop-up', async () => {
    await f.page.waitForSelector('.pw-latar', { state: 'detached', timeout: 6000 });
    await f.page.click('.tab-btn:has-text("Info")');
    await f.page.waitForSelector('#app .info-card');
    assert.deepStrictEqual(await tajukKad(f.page, '#app'), ['Sekolah ditutup esok', 'Mesyuarat PIBG']);
    assert.strictEqual(await f.page.locator('#app .tag-flash').count(), 0);
    assert.strictEqual(await f.page.locator('.pw-latar').count(), 0);                       // menukar tab tidak memunculkannya semula
  });
  await uji('tempoh "Sehingga ditutup": tiada kiraan undur, pop-up kekal; Esc menutupnya; muncul semula apabila portal dibuka lagi; butang Tutup', async () => {
    const info = { p1: makluman('Peperiksaan ditangguh', { flash: true, flashSaat: 0, flashHingga: Date.now() + HARI }) };
    await bukaInfo(f.page, info);
    await f.page.waitForSelector('.pw-kad.flash');
    assert.deepStrictEqual([bersih(await f.page.textContent('#flTutup')), await f.page.locator('#flBaki, .pw-kad.flash .fl-bar').count()], ['Tutup', 0]);
    await f.page.waitForTimeout(2500);
    assert.strictEqual(await f.page.locator('.pw-kad.flash').count(), 1);
    await f.page.keyboard.press('Escape');
    assert.strictEqual(await f.page.locator('.pw-latar').count(), 0);
    await f.page.reload();
    await f.page.waitForSelector('.pw-kad.flash');
    await f.page.click('#flTutup');
    assert.strictEqual(await f.page.locator('.pw-latar').count(), 0);
  });
  await uji('makluman yang masa nyahaktifnya sudah lalu, atau tanpa tanda pop-up, tidak memunculkan pop-up; kedua-duanya kekal dalam tab Info', async () => {
    await bukaInfo(f.page, {
      p1: makluman('Pop-up sudah tamat', { flash: true, flashSaat: 0, flashHingga: Date.now() - 60000 }),
      b1: makluman('Makluman biasa', { tarikh: Date.now() - 2 * HARI }),
      b2: makluman('Tanda dibuang', { tarikh: Date.now() - 3 * HARI, flash: false, flashSaat: 10, flashHingga: Date.now() + HARI }),
    });
    await f.page.waitForTimeout(700);
    assert.strictEqual(await f.page.locator('.pw-latar').count(), 0);
    await f.page.click('.tab-btn:has-text("Info")');
    await f.page.waitForSelector('#app .info-card');
    assert.deepStrictEqual(await tajukKad(f.page, '#app'), ['Pop-up sudah tamat', 'Makluman biasa', 'Tanda dibuang']);
  });
  await uji('dua pengumuman aktif dipaparkan dalam satu pop-up, terbaharu dahulu; tempoh = yang paling panjang; pop-up tidak menindih popup jubin yang sudah terbuka', async () => {
    const info = {
      a: makluman('Pengumuman lama', { tarikh: Date.now() - 2 * HARI, flash: true, flashSaat: 5, flashHingga: Date.now() + HARI }),
      b: makluman('Pengumuman baharu', { tarikh: Date.now() - 3600000, flash: true, flashSaat: 30, flashHingga: Date.now() + HARI }),
    };
    await bukaInfo(f.page, info);
    await f.page.waitForSelector('.pw-kad.flash');
    assert.deepStrictEqual([await f.page.$$eval('.pw-kad.flash .fl-tajuk', (x) => x.map((e) => e.textContent)), await f.page.locator('.pw-kad.flash .fl-garis').count(), await f.page.locator('.pw-kad.flash .pw-penerangan').count()],
      [['Pengumuman baharu', 'Pengumuman lama'], 1, 2]);
    assert.ok(/^Tutup \((30|29)\)$/.test(bersih(await f.page.textContent('#flTutup'))));
    await f.page.click('.pw-kad.flash .pw-x');
    // popup jubin sedang terbuka semasa paparFlash dipanggil: pop-up pengumuman tidak menggantikannya
    await tekanJubin(f.page, 'Takwimku');
    await f.page.evaluate(() => paparFlash());
    assert.deepStrictEqual([await f.page.locator('.pw-kad.flash').count(), await f.page.textContent('.pw-kad .pw-nama')], [0, 'Takwimku']);
    await f.page.keyboard.press('Escape');
  });
  await uji('telefon (360 × 600): pengumuman panjang ditatal di dalam pop-up; butang Tutup kekal kelihatan tanpa limpah', async () => {
    await f.page.setViewportSize({ width: 360, height: 600 });
    await bukaInfo(f.page, { p1: makluman('Sekolah ditutup esok kerana banjir', {
      isi: Array.from({ length: 14 }, (_, i) => (i + 1) + '. Semua murid asrama diminta berkumpul di dewan makan pada pukul 7.00 pagi untuk taklimat keselamatan.').join('\n'),
      flash: true, flashSaat: 60, flashHingga: Date.now() + HARI }) });
    await f.page.waitForSelector('.pw-kad.flash');
    const ukur = await f.page.evaluate(() => {
      const b = document.getElementById('flTutup').getBoundingClientRect(), k = document.querySelector('.pw-kad.flash').getBoundingClientRect(), p = document.querySelector('.pw-kad.flash .pw-penerangan');
      return { butang: b.top >= 0 && b.bottom <= window.innerHeight && b.height >= 44, kad: k.top >= 0 && k.bottom <= window.innerHeight, tatal: p.scrollHeight > p.clientHeight + 4, lebar: document.documentElement.scrollWidth <= window.innerWidth + 1 };
    });
    assert.deepStrictEqual(ukur, { butang: true, kad: true, tatal: true, lebar: true });
    await f.page.waitForTimeout(350);                                  // animasi masuk selesai
    await tangkap(f.page, 'portal-27-popup-pengumuman-telefon');
    await f.page.click('#flTutup');
    await f.page.setViewportSize({ width: 420, height: 900 });
  });
  await uji('Admin → Info: tanda "Paparkan sebagai pop-up" membuka pilihan tempoh (lalai 10 saat) dan masa nyahaktif (lalai tiga hari lagi); disimpan bersama makluman', async () => {
    await bukaInfo(f.page, { b1: makluman('Makluman biasa') }, ADMIN);
    await keAdmin(f.page);
    await f.page.click('.seg-tabs button:has-text("Info")');
    await f.page.waitForSelector('#borangInfo');
    assert.deepStrictEqual([await f.page.isChecked('#iFlash'), await nampak(f.page, '#iFlashPilihan')], [false, false]);
    await f.page.check('#iFlash');
    assert.strictEqual(await nampak(f.page, '#iFlashPilihan'), true);
    assert.deepStrictEqual(await f.page.$$eval('#iFlashSaat option', (x) => x.map((o) => o.value + '=' + o.textContent)), ['5=5 saat', '10=10 saat', '15=15 saat', '30=30 saat', '60=1 minit', '0=Sehingga ditutup']);
    const lalai = new Date(await f.page.inputValue('#iFlashHingga')).getTime() - Date.now();
    assert.ok(await f.page.inputValue('#iFlashSaat') === '10' && lalai > 3 * HARI - 3700000 && lalai <= 3 * HARI, String(lalai));
    await f.page.fill('#iTajuk', 'Sekolah ditutup esok');
    await f.page.fill('#iIsi', 'Banjir di kawasan sekolah.');
    await f.page.check('#iPenting');
    await f.page.selectOption('#iFlashSaat', '30');
    await f.page.fill('#iFlashHingga', '2031-01-05T08:00');
    await tangkap(f.page, 'portal-28-admin-info-popup', true);
    await f.page.click('#btnInfoSimpan');
    await tungguToast(f.page, 'Makluman disiarkan.');
    const d = Object.values(await fsInfo(f.page)).find((m) => m.tajuk === 'Sekolah ditutup esok');
    assert.deepStrictEqual([d.flash, d.flashSaat, d.flashHingga, d.penting], [true, 30, new Date('2031-01-05T08:00:00+08:00').getTime(), true]);
    assert.strictEqual(bersih(await f.page.textContent('#adminIsi .info-card:has-text("Sekolah ditutup esok") .tag-flash')), 'Pop-up hingga ' + bersih(await f.page.evaluate((ms) => fmtMasa(ms), d.flashHingga)));
    assert.strictEqual(await f.page.locator('#adminIsi .info-card:has-text("Makluman biasa") .tag-flash').count(), 0);
    assert.deepStrictEqual([await f.page.isChecked('#iFlash'), await nampak(f.page, '#iFlashPilihan'), await f.page.locator('.pw-latar').count()], [false, false, 0]);   // borang kosong semula; tiada pop-up kepada admin sejurus menyimpan
  });
  await uji('Ubah: tetapan pop-up dimuat semula; masa nyahaktif yang sudah lalu ditolak; buang tanda → flash: false dan tag hilang', async () => {
    await f.page.click('#adminIsi .info-card:has-text("Sekolah ditutup esok") .mini[title="Ubah"]');
    await f.page.waitForSelector('#iMod');
    assert.deepStrictEqual([await f.page.isChecked('#iFlash'), await nampak(f.page, '#iFlashPilihan'), await f.page.inputValue('#iFlashSaat'), await f.page.inputValue('#iFlashHingga')], [true, true, '30', '2031-01-05T08:00']);
    await f.page.fill('#iFlashHingga', '2020-01-01T08:00');
    await f.page.click('#btnInfoSimpan');
    await tungguToast(f.page, 'Tetapkan masa nyahaktif pop-up yang akan datang, atau buang tanda pop-up.');
    const cari = async () => { const semua = await fsInfo(f.page); const id = Object.keys(semua).find((k) => semua[k].tajuk === 'Sekolah ditutup esok'); return semua[id]; };
    assert.strictEqual((await cari()).flashHingga, new Date('2031-01-05T08:00:00+08:00').getTime());
    await f.page.fill('#iFlashHingga', '');
    await f.page.click('#btnInfoSimpan');
    await tungguToast(f.page, 'Tetapkan masa nyahaktif pop-up yang akan datang, atau buang tanda pop-up.');
    await f.page.waitForFunction(() => !document.getElementById('toast').classList.contains('show'));
    await f.page.selectOption('#iFlashSaat', '0');
    await f.page.fill('#iFlashHingga', '2031-02-01T17:30');
    await f.page.click('#btnInfoSimpan');
    await tungguToast(f.page, 'Makluman dikemas kini.');
    let d = await cari();
    assert.deepStrictEqual([d.flash, d.flashSaat, d.flashHingga], [true, 0, new Date('2031-02-01T17:30:00+08:00').getTime()]);
    await f.page.waitForFunction(() => !document.getElementById('toast').classList.contains('show'));
    await f.page.click('#adminIsi .info-card:has-text("Sekolah ditutup esok") .mini[title="Ubah"]');
    await f.page.waitForSelector('#iMod');
    await f.page.uncheck('#iFlash');
    assert.strictEqual(await nampak(f.page, '#iFlashPilihan'), false);
    await f.page.click('#btnInfoSimpan');
    await tungguToast(f.page, 'Makluman dikemas kini.');
    d = await cari();
    assert.deepStrictEqual([d.flash, await f.page.locator('#adminIsi .tag-flash').count()], [false, 0]);
  });
  await uji('pop-up yang sudah tamat: kad dalam Admin → Info bertanda "Pop-up tamat"; pengumuman yang baru disimpan muncul apabila portal dibuka semula', async () => {
    await f.page.evaluate((kini) => {
      const d = JSON.parse(localStorage.getItem('uji_fs'));
      d.info.tamat = { tajuk: 'Pengumuman lepas', isi: '', penting: false, tarikh: kini - 5 * 86400000, oleh: 'x', flash: true, flashSaat: 10, flashHingga: kini - 86400000 };
      d.info.aktif = { tajuk: 'Pengumuman semasa', isi: '', penting: false, tarikh: kini - 1000, oleh: 'x', flash: true, flashSaat: 0, flashHingga: kini + 86400000 };
      localStorage.setItem('uji_fs', JSON.stringify(d));
    }, Date.now());
    await f.page.reload();
    await f.page.waitForSelector('.pw-kad.flash');
    assert.deepStrictEqual(await f.page.$$eval('.pw-kad.flash .fl-tajuk', (x) => x.map((e) => e.textContent)), ['Pengumuman semasa']);
    assert.strictEqual(await f.page.locator('.pw-kad.flash .pw-penerangan').count(), 0);        // tiada isi: tajuk sahaja
    await f.page.click('#flTutup');
    await keAdmin(f.page);
    await f.page.click('.seg-tabs button:has-text("Info")');
    await f.page.waitForSelector('#adminIsi .info-card');
    assert.ok(/^Pop-up tamat /.test(bersih(await f.page.textContent('#adminIsi .info-card:has-text("Pengumuman lepas") .tag-flash.tamat'))));
    assert.ok(/^Pop-up hingga /.test(bersih(await f.page.textContent('#adminIsi .info-card:has-text("Pengumuman semasa") .tag-flash:not(.tamat)'))));
  });
  await uji('tiada ralat JavaScript (pop-up pengumuman)', async () => assert.deepStrictEqual(f.ralat, []));
  await f.ctx.close();

  /* ---------------- Jubin e-Outing (portal Murid / Ibu Bapa Wardenku, public/wardenku/) ---------------- */
  console.log('\n== Jubin e-Outing ==');
  const e = await konteks({ viewport: { width: 420, height: 900 } });
  await uji('jubin lalai Outing / PB (e-Outing): popup dengan butang Masuk ke wardenku/?buka=permohonan dalam tab yang sama', async () => {
    await buka(e.page, null);
    await tekanJubin(e.page, 'Outing / PB');
    assert.deepStrictEqual([await e.page.textContent('.pw-kad .pw-nama'), await e.page.getAttribute('.pw-kad a.btn-masuk', 'href'), await e.page.getAttribute('.pw-kad a.btn-masuk', 'target')],
      ['Outing / PB', 'wardenku/?buka=permohonan', null]);
    assert.ok(/Outing dan pulang bermalam untuk murid asrama dan ibu bapa/.test(await e.page.textContent('.pw-kad .pw-penerangan')));
    await e.page.waitForTimeout(350);                                  // animasi masuk popup selesai
    await tangkap(e.page, 'portal-30-jubin-e-outing');
    await Promise.all([e.page.waitForURL(asas + '/wardenku/?buka=permohonan'), e.page.click('.pw-kad a.btn-masuk')]);
  });
  await uji('Admin → Jubin: jika jubin e-Outing tiada dalam Firestore, butang "Tambah jubin Outing / PB" menambahnya dengan pautan terus; jubin Wardenku tidak disentuh', async () => {
    await buka(e.page, berkumpulan(), ADMIN);
    assert.ok(!(await namaJubin(e.page)).includes('Outing / PB'));
    await keAdmin(e.page);
    const nota = e.page.locator('#adminIsi .note-line', { hasText: 'Jubin Outing / PB tiada' });
    assert.strictEqual(await nota.count(), 1);
    await nota.locator('button').click();
    await tungguToast(e.page, 'Jubin ditambah.');
    const a = await fsApps(e.page);
    assert.deepStrictEqual([a.eouting.nama, a.eouting.url, a.eouting.pengguna, a.eouting.aktif, a.eouting.induk || '', a.wardenku.url],
      ['Outing / PB', 'wardenku/?buka=permohonan', 'Murid, Ibu Bapa', true, '', 'wardenku/']);
    assert.strictEqual(await e.page.locator('#adminIsi .note-line', { hasText: 'Jubin Outing / PB' }).count(), 0);
    await e.page.click('.tab-btn:has-text("Utama")');
    assert.ok((await namaJubin(e.page)).includes('Outing / PB'));
  });
  await uji('jubin Wardenku masih menghala ke wardenkusess.web.app: Admin menawarkan butang; URL ditukar kepada wardenku/, alamat lama disimpan, dan jubin dibuka dalam tab yang sama', async () => {
    await buka(e.page, berkumpulan({ wardenku: { url: 'https://wardenkusess.web.app' }, eouting: { nama: 'Outing / PB', url: 'wardenku/?buka=permohonan', aktif: true, susunan: 19 } }), ADMIN);
    await tekanJubin(e.page, 'Wardenku');
    assert.deepStrictEqual([await e.page.getAttribute('.pw-kad a.btn-masuk', 'href'), await e.page.getAttribute('.pw-kad a.btn-masuk', 'target')], ['https://wardenkusess.web.app', '_blank']);
    await e.page.keyboard.press('Escape');
    await keAdmin(e.page);
    const nota = e.page.locator('#adminIsi .note-line', { hasText: 'di luar MyKUSESS' });
    assert.ok(/Jubin Wardenku masih membuka wardenkusess\.web\.app, di luar MyKUSESS/.test(await nota.textContent()));
    await tangkap(e.page, 'portal-31-admin-wardenku-pindah');
    await nota.locator('.chip-btn').click();                       // pengesahan diterima automatik
    await tungguToast(e.page, 'Jubin Wardenku kini dibuka dalam MyKUSESS.');
    const a = await fsApps(e.page);
    assert.deepStrictEqual([a.wardenku.url, a.wardenku.urlLama, a.wardenku.nama, a.eouting.url], ['wardenku/', 'https://wardenkusess.web.app', 'Wardenku', 'wardenku/?buka=permohonan']);
    assert.strictEqual(await nota.count(), 0);
    await e.page.click('.tab-btn:has-text("Utama")');
    await tekanJubin(e.page, 'Wardenku');
    assert.deepStrictEqual([await e.page.getAttribute('.pw-kad a.btn-masuk', 'href'), await e.page.getAttribute('.pw-kad a.btn-masuk', 'target')], ['wardenku/', null]);
    await Promise.all([e.page.waitForURL(asas + '/wardenku/'), e.page.click('.pw-kad a.btn-masuk')]);
  });
  await uji('tiada ralat JavaScript (jubin e-Outing)', async () => assert.deepStrictEqual(e.ralat, []));
  await e.ctx.close();

  /* ---------------- Muat semula: butang kepala laman + automatik selepas lama di latar belakang ---------------- */
  console.log('\n== Muat semula ==');
  const r = await konteks({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const dialog = [];
  r.page.on('dialog', (d) => dialog.push(d.message()));
  const tanda = (page) => page.evaluate(() => { window.__tanda = 1; });
  const masihSama = async (page) => { await page.waitForTimeout(600); return page.evaluate(() => window.__tanda === 1); };
  /** Jalankan `aksi` dan tunggu halaman dimuat semula sepenuhnya (jubin dan makluman sudah dibaca). */
  async function tungguMuat(page, aksi) {
    await Promise.all([page.waitForEvent('load'), aksi()]);
    await page.waitForFunction(() => typeof state !== 'undefined' && state.sumberJubin === 'firestore' && state.infoDimuat && !window.__tanda);
  }
  /** Tiru portal yang kembali kelihatan selepas `minit` di latar belakang. */
  const kembali = (page, minit) => page.evaluate((m) => { tersorokSejak = Date.now() - m * 60000; document.dispatchEvent(new Event('visibilitychange')); }, minit).catch(() => {});
  await uji('kepala laman ada butang Muat semula yang cukup besar untuk ditekan; kepala laman muat pada telefon 360 px tanpa limpah', async () => {
    await bukaInfo(r.page, { p1: makluman('Sekolah ditutup esok', { flash: true, flashSaat: 0, flashHingga: Date.now() + HARI }) });
    await r.page.waitForSelector('.pw-kad.flash');
    await r.page.click('#flTutup');
    const ukur = await r.page.evaluate(() => {
      const b = document.getElementById('btnSegar').getBoundingClientRect(), k = document.querySelector('.top-bar .brand-text').getBoundingClientRect();
      return { label: document.getElementById('btnSegar').getAttribute('aria-label'), saiz: b.width >= 40 && b.height >= 40, dalam: b.right <= window.innerWidth - 10 && b.left >= k.right,
        teks: k.width >= 120, lebar: document.documentElement.scrollWidth <= window.innerWidth + 1, versi: document.getElementById('appVersion').textContent };
    });
    assert.deepStrictEqual(ukur, { label: 'Muat semula', saiz: true, dalam: true, teks: true, lebar: true, versi: 'v' + PORTAL_VERSI });
    await tangkap(r.page, 'portal-29-butang-muat-semula');
  });
  await uji('tekan butang Muat semula: halaman dimuat semula, makluman dibaca semula dan pop-up pengumuman muncul lagi; tab semasa dikekalkan', async () => {
    await tanda(r.page);
    await tungguMuat(r.page, () => r.page.click('#btnSegar'));
    await r.page.waitForSelector('.pw-kad.flash');
    await r.page.click('#flTutup');
    await r.page.click('.tab-btn:has-text("Info")');
    await r.page.waitForSelector('#app .info-card');
    await tanda(r.page);
    await tungguMuat(r.page, () => r.page.click('#btnSegar'));
    await r.page.waitForSelector('#app .info-card');
    assert.deepStrictEqual([bersih(await r.page.textContent('.tab-btn.active')), dialog], ['Info', []]);
    await r.page.click('#flTutup');
  });
  await uji('luar talian: butang memaklumkan tiada sambungan dan halaman tidak dimuat semula; automatik juga tidak dijalankan', async () => {
    await tanda(r.page);
    await r.ctx.setOffline(true);
    await r.page.click('#btnSegar');
    await tungguToast(r.page, 'Tiada sambungan internet. Cuba lagi sebentar.');
    await kembali(r.page, 45);
    assert.strictEqual(await masihSama(r.page), true);
    await r.ctx.setOffline(false);
  });
  await uji('automatik: kembali selepas 30 minit atau lebih di latar belakang → dimuat semula dan pop-up muncul; kurang daripada itu → tidak', async () => {
    await r.page.click('.tab-btn:has-text("Utama")');
    await tanda(r.page);
    await kembali(r.page, 29);
    assert.strictEqual(await masihSama(r.page), true);
    await tungguMuat(r.page, () => kembali(r.page, 31));
    await r.page.waitForSelector('.pw-kad.flash');
    await r.page.click('#flTutup');
    // masa disembunyikan direkod apabila portal ke latar belakang
    const direkod = await r.page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      const t = tersorokSejak; delete document.visibilityState;
      return Date.now() - t;
    });
    assert.ok(direkod >= 0 && direkod < 2000, String(direkod));
    await r.page.evaluate(() => { tersorokSejak = 0; });
  });
  await uji('automatik tidak dijalankan pada tab Admin, atau jika ada isian yang belum disimpan; butang pula meminta pengesahan dahulu', async () => {
    await bukaInfo(r.page, { b1: makluman('Makluman biasa') }, ADMIN);
    await keAdmin(r.page);
    await tanda(r.page);
    await kembali(r.page, 120);
    assert.strictEqual(await masihSama(r.page), true);
    // isian belum disimpan di luar tab Admin: medan ujian ditambah ke halaman Utama
    await r.page.click('.tab-btn:has-text("Utama")');
    await r.page.evaluate(() => document.getElementById('app').insertAdjacentHTML('beforeend', '<input type="text" id="ujiMedan" value="">'));
    await r.page.fill('#ujiMedan', 'draf');
    assert.strictEqual(await r.page.evaluate(() => adaIsianBelumSimpan()), true);
    await kembali(r.page, 120);
    assert.strictEqual(await masihSama(r.page), true);
    assert.deepStrictEqual(dialog, []);
    await tungguMuat(r.page, () => r.page.click('#btnSegar'));                           // pengesahan diterima automatik oleh ujian
    assert.deepStrictEqual(dialog, ['Ada isian yang belum disimpan. Muat semula juga?']);
    assert.strictEqual(await r.page.evaluate(() => adaIsianBelumSimpan()), false);
  });
  await uji('tiada ralat JavaScript (muat semula)', async () => assert.deepStrictEqual(r.ralat, []));
  await r.ctx.close();

  /* ---------------- Paparan jubin mengikut kumpulan pengguna ---------------- */
  console.log('\n== Paparan jubin mengikut kumpulan pengguna (tanpa log masuk, akaun lain, murid, guru) ==');
  {
    const k = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    // Firestore seperti sekarang: jubin lalai TANPA medan lihat + jubin utama "Aplikasi luar" dengan satu sub-jubin
    const LUARAN = { extapp: { nama: 'Aplikasi luar', ikon: 'brand-google-play', warna: '#C8141C', ringkas: '', kumpulan: true, aktif: true, susunan: 40 },
      telegram: { nama: 'Telegram', ikon: 'brand-telegram', warna: '#229ED9', ringkas: 'Kumpulan makluman', url: 'https://t.me/contoh', induk: 'extapp', aktif: true, susunan: 41 },
      kusessappv2: { nama: 'KusessAppV2', ikon: 'send', warna: '#C8141C', ringkas: 'Aplikasi guru', url: 'https://www.appsheet.com/contoh', induk: 'extapp', aktif: true, susunan: 42 } };
    const AWAM = ['PBDku', 'Takwimku', 'ID DELIMa', 'Ganti Kad', 'Hubungi Kami', 'Outing / PB', 'Aplikasi luar'];
    const susun = (senarai) => senarai.slice().sort();
    const logMasuk = async (page, emel) => { await page.evaluate((e) => localStorage.setItem('uji_emel', e), emel); await page.click('#btnLogMasukUtama'); };
    const bar = async (page) => (await page.locator('#akaunBar').innerText()).replace(/\s+/g, ' ').trim();
    const kump = (page, k2) => page.waitForFunction((x) => { const b = document.getElementById('akaunBar'); return !!b && b.dataset.kump === x && b.dataset.status === 'sah'; }, k2);

    await uji('tanpa log masuk: hanya jubin umum (Takwimku, PBDku, Outing / PB, Ganti Kad, ID DELIMa, Hubungi Kami, Aplikasi luar) dan bar Log masuk; tiada panggilan pelayan', async () => {
      await buka(k.page, jubinLalai(LUARAN));
      assert.deepStrictEqual(susun(await namaJubin(k.page)), susun(AWAM));
      assert.ok(/Guru, staf dan murid Log masuk dengan ID DELIMa atau emel @kusess\.edu\.my untuk melihat semua aplikasi anda\. Log masuk/.test(await bar(k.page)), await bar(k.page));
      assert.deepStrictEqual([k.peranan.panggilan, await k.page.evaluate(() => localStorage.getItem('mk_peranan'))], [[], null]);
      await tangkap(k.page, 'portal-20-kumpulan-awam');
    });
    await uji('murid (ID DELIMa dalam tab Users): jubin umum + Jadualku, SiDIA, Enrolmen dan Koku; nama dan kumpulan dipaparkan; bukaan seterusnya tidak menunggu pelayan', async () => {
      await logMasuk(k.page, MURID_E);
      await kump(k.page, 'murid');
      assert.deepStrictEqual(susun(await namaJubin(k.page)), susun(AWAM.concat(['Jadualku', 'SiDIA', 'Enrolmen', 'Koku'])));
      assert.ok(/AHMAD DANIAL BIN ROSLI Murid · ahmad\.danial@moe-dl\.edu\.my Log keluar/.test(await bar(k.page)), await bar(k.page));
      assert.deepStrictEqual(k.peranan.panggilan, [MURID_E]);
      await tangkap(k.page, 'portal-21-kumpulan-murid');
      // muat semula: salinan pada peranti dipakai serta-merta dan pelayan tidak dipanggil lagi (masih segar)
      await k.page.reload();
      await k.page.waitForSelector('.role-card');
      await kump(k.page, 'murid');
      await k.page.waitForFunction(() => state.sumberJubin === 'firestore');
      assert.deepStrictEqual([(await namaJubin(k.page)).length, k.peranan.panggilan.length], [11, 1]);
      // salinan lebih 12 jam: dipakai terus, kemudian disemak semula di latar belakang
      await k.page.evaluate(() => { const c = JSON.parse(localStorage.getItem('mk_peranan')); c.masa = Date.now() - 13 * 3600000; localStorage.setItem('mk_peranan', JSON.stringify(c)); });
      await k.page.reload();
      await kump(k.page, 'murid');
      await k.page.waitForFunction(() => Date.now() - JSON.parse(localStorage.getItem('mk_peranan')).masa < 60000);
      assert.strictEqual(k.peranan.panggilan.length, 2);
    });
    await uji('halaman dalam portal mengikut jubinnya: #enrolmen meminta log masuk bagi pelawat dan dibuka bagi murid; #hubungi dan #kad terbuka kepada semua', async () => {
      await tekanJubin(k.page, 'Enrolmen');
      await k.page.click('.pw-kad a.btn-masuk');
      await k.page.waitForFunction(() => state.tab === 'enrolmen');
      assert.strictEqual(await k.page.locator('#kadSekat').count(), 0);
      await k.page.evaluate(() => auth.signOut());
      await k.page.waitForSelector('#kadSekat');
      assert.ok(/Halaman ini memerlukan log masuk/.test(await k.page.locator('#kadSekat').innerText()) && /murid, guru \/ staf/.test(await k.page.locator('#kadSekat').innerText()), await k.page.locator('#kadSekat').innerText());
      for (const h of ['hubungi', 'kad']) {
        await k.page.evaluate((t) => setTab(t), h);
        assert.strictEqual(await k.page.locator('#kadSekat').count(), 0, h);
      }
      await k.page.evaluate(() => setTab('utama'));
      await k.page.waitForSelector('#btnLogMasukUtama');
      assert.deepStrictEqual([susun(await namaJubin(k.page)), await k.page.evaluate(() => localStorage.getItem('mk_peranan'))], [susun(AWAM), null]);
    });
    await uji('guru / staf (dalam UsersGuru, ID DELIMa format baharu tanpa g-): semua jubin; log keluar kembali kepada jubin umum', async () => {
      await logMasuk(k.page, GURU_E);
      await kump(k.page, 'guru');
      assert.deepStrictEqual(susun(await namaJubin(k.page)), susun(Array.from(LALAI, (a) => a.nama).concat(['Aplikasi luar'])));
      assert.ok(/SITI AMINAH BINTI ZAKARIA Guru \/ staf · siti\.aminah@moe-dl\.edu\.my Log keluar/.test(await bar(k.page)), await bar(k.page));
      await tangkap(k.page, 'portal-22-kumpulan-guru', true);
      await k.page.click('#btnLogKeluarUtama');
      await k.page.waitForSelector('#btnLogMasukUtama');
      assert.deepStrictEqual(susun(await namaJubin(k.page)), susun(AWAM));
    });
    await uji('akaun Google di luar senarai sekolah, atau bertanda TPS: jubin umum sahaja, dengan penjelasan; bukan ditentukan daripada bentuk emel', async () => {
      await logMasuk(k.page, LUAR_E);
      await kump(k.page, 'lain');
      assert.deepStrictEqual(susun(await namaJubin(k.page)), susun(AWAM));
      assert.ok(/orang\.luar@gmail\.com Akaun ini tiada dalam senarai murid atau guru SM Sains Kuala Selangor\. Guna ID DELIMa atau emel @kusess\.edu\.my anda\. Log keluar/.test(await bar(k.page)), await bar(k.page));
      await k.page.setViewportSize({ width: 360, height: 760 });
      assert.ok(await k.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'bar akaun melimpah pada 360 px');
      await tangkap(k.page, 'portal-23-kumpulan-lain');
      await k.page.setViewportSize({ width: 390, height: 844 });
      await k.page.click('#btnLogKeluarUtama');
      await k.page.waitForSelector('#btnLogMasukUtama');
      // emel berbentuk g-… yang tiada dalam senarai TIDAK dikira guru; akaun bertanda TPS dimaklumkan
      await logMasuk(k.page, 'g-99999999@moe-dl.edu.my');
      await kump(k.page, 'lain');
      assert.deepStrictEqual(susun(await namaJubin(k.page)), susun(AWAM));
      await k.page.click('#btnLogKeluarUtama');
      await k.page.waitForSelector('#btnLogMasukUtama');
      await logMasuk(k.page, TPS_E);
      await kump(k.page, 'lain');
      assert.ok(/bertanda TPS \(telah pindah sekolah\)/.test(await bar(k.page)), await bar(k.page));
      await k.page.click('#btnLogKeluarUtama');
      await k.page.waitForSelector('#btnLogMasukUtama');
      // emel peribadi pada baris guru (pelayan menjawab DOMAIN): jubin umum, dengan arahan memakai ID DELIMa atau emel sekolah
      await logMasuk(k.page, 'cikgu.peribadi@gmail.com');
      await kump(k.page, 'lain');
      assert.deepStrictEqual([susun(await namaJubin(k.page)), /Ini emel peribadi\. Aplikasi guru, staf dan murid hanya dipaparkan apabila anda log masuk dengan ID DELIMa atau emel @kusess\.edu\.my/.test(await bar(k.page))], [susun(AWAM), true]);
      await k.page.click('#btnLogKeluarUtama');
      await k.page.waitForSelector('#btnLogMasukUtama');
    });
    await uji('pelayan tidak menjawab: jubin umum dipaparkan dengan butang Cuba lagi; salinan lama (jika ada) terus dipakai', async () => {
      k.peranan.gagal = true;
      await logMasuk(k.page, GURU_E);
      await k.page.waitForSelector('#btnSemakLagi');
      assert.deepStrictEqual([susun(await namaJubin(k.page)), /Akaun tidak dapat disemak/.test(await bar(k.page)), await k.page.evaluate(() => localStorage.getItem('mk_peranan'))], [susun(AWAM), true, null]);
      k.peranan.gagal = false;
      await k.page.click('#btnSemakLagi');
      await kump(k.page, 'guru');
      assert.strictEqual((await namaJubin(k.page)).length, LALAI.length + 1);
      // salinan sudah lama dan pelayan gagal: guru masih melihat jubinnya
      k.peranan.gagal = true;
      await k.page.evaluate(() => { const c = JSON.parse(localStorage.getItem('mk_peranan')); c.masa = Date.now() - 13 * 3600000; localStorage.setItem('mk_peranan', JSON.stringify(c)); });
      const sebelum = k.peranan.panggilan.length;
      await k.page.reload();
      await kump(k.page, 'guru');
      await k.page.waitForFunction(() => state.sumberJubin === 'firestore');
      await k.page.waitForTimeout(400);
      assert.deepStrictEqual([(await namaJubin(k.page)).length, k.peranan.panggilan.length, await k.page.locator('#btnSemakLagi').count()], [LALAI.length + 1, sebelum + 1, 0]);
      k.peranan.gagal = false;
      await k.page.click('#btnLogKeluarUtama');
      await k.page.waitForSelector('#btnLogMasukUtama');
    });
    await uji('sub-jubin mengikut kumpulan: KusessAppV2 (lalai guru sahaja) tidak disenaraikan kepada pelawat; jubin utama hanya dipaparkan jika ada sub-jubin yang boleh dilihat', async () => {
      await buka(k.page, jubinLalai(LUARAN));
      await tekanJubin(k.page, 'Aplikasi luar');
      assert.deepStrictEqual(await idSub(k.page), ['telegram']);
      await k.page.keyboard.press('Escape');
      await buka(k.page, jubinLalai(Object.assign({}, LUARAN, { telegram: Object.assign({}, LUARAN.telegram, { lihat: ['guru'] }) })));
      assert.deepStrictEqual(susun(await namaJubin(k.page)), susun(AWAM.filter((n) => n !== 'Aplikasi luar')));
      await logMasuk(k.page, GURU_E);
      await kump(k.page, 'guru');
      assert.ok((await namaJubin(k.page)).includes('Aplikasi luar'));
      await tekanJubin(k.page, 'Aplikasi luar');
      assert.deepStrictEqual(await idSub(k.page), ['telegram', 'kusessappv2']);
      await k.page.keyboard.press('Escape');
      await k.page.click('#btnLogKeluarUtama');
      await k.page.waitForSelector('#btnLogMasukUtama');
    });
    await uji('semua jubin dipaparkan kepada pelawat: tiada bar Log masuk (tiada apa yang disorok)', async () => {
      await buka(k.page, jubin());
      assert.deepStrictEqual([await k.page.locator('#akaunBar').count(), (await namaJubin(k.page)).length], [0, LALAI.length]);
    });
    await uji('admin → Jubin: "Dipaparkan kepada" memaparkan lalai, disimpan ke Firestore dan dipaparkan dalam senarai; sekurang-kurangnya satu kumpulan wajib', async () => {
      await buka(k.page, jubinLalai(LUARAN), ADMIN);
      await kump(k.page, 'guru');
      assert.strictEqual((await namaJubin(k.page)).length, LALAI.length + 1);          // admin = guru: semua jubin
      await keAdmin(k.page);
      const ket = (id) => k.page.locator('#adminIsi .adm-row[data-id="' + id + '"] .lihat-ket').innerText();
      assert.deepStrictEqual([await ket('punchku'), await ket('jadualku'), await ket('takwimku'), await ket('telegram'), await ket('kusessappv2')],
        ['Dilihat oleh: guru / staf', 'Dilihat oleh: murid, guru / staf', 'Dilihat oleh: semua', 'Dilihat oleh: semua', 'Dilihat oleh: guru / staf']);
      await k.page.click('#adminIsi .adm-row[data-id="punchku"] button[title="Edit"]');
      await k.page.waitForSelector('#jLihat');
      const tanda = () => k.page.$$eval('.jLihat', (x) => x.filter((c) => c.checked).map((c) => c.value));
      assert.deepStrictEqual([await tanda(), await k.page.locator('#jLihat').innerText().then((t) => t.replace(/\s+/g, ' ').trim())], [['guru'], 'Tanpa log masuk Akaun Google lain Murid Guru / staf']);
      await k.page.locator('#jLihat').scrollIntoViewIfNeeded();
      await tangkap(k.page, 'portal-24-kumpulan-borang');
      await k.page.uncheck('.jLihat[value="guru"]');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Pilih sekurang-kurangnya satu kumpulan pengguna, atau buang tanda "Papar jubin ini".');
      assert.strictEqual('lihat' in (await fsApps(k.page)).punchku, false);
      await k.page.check('.jLihat[value="guru"]');
      await k.page.check('.jLihat[value="murid"]');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Jubin disimpan.');
      assert.deepStrictEqual([(await fsApps(k.page)).punchku.lihat, await ket('punchku'), (await fsApps(k.page)).punchku.url, 'lihat' in (await fsApps(k.page)).guruku], [['murid', 'guru'], 'Dilihat oleh: murid, guru / staf', 'punchku/', false]);
      // jubin baharu: semua kumpulan ditanda secara lalai
      await k.page.click('.chip-btn:has-text("+ Tambah")');
      await k.page.waitForSelector('#jLihat');
      assert.deepStrictEqual(await tanda(), SEMUA);
      await k.page.keyboard.press('Escape');
      await tangkap(k.page, 'portal-25-kumpulan-admin', true);
    });
    await uji('admin → Jubin: pratonton halaman utama sebagai setiap kumpulan, dengan bar pratonton; Tamat mengembalikan paparan sebenar', async () => {
      const bil = { awam: 7, lain: 7, murid: 12, guru: LALAI.length + 1 };          // Punchku kini dipaparkan kepada murid juga; Koku sejak v1.84
      for (const kk of ['awam', 'lain', 'murid', 'guru']) {
        await keAdmin(k.page);
        await k.page.click('#lihatPra button[data-kump="' + kk + '"]');
        await k.page.waitForSelector('#btnTamatPratonton');
        assert.deepStrictEqual([(await namaJubin(k.page)).length, await k.page.getAttribute('#akaunBar', 'data-kump')], [bil[kk], kk], kk);
        if (kk === 'murid') { assert.ok((await namaJubin(k.page)).includes('Punchku') && /Pratonton: Murid/.test(await bar(k.page))); await tangkap(k.page, 'portal-26-kumpulan-pratonton'); }
      }
      await k.page.click('#btnTamatPratonton');
      await kump(k.page, 'guru');
      assert.deepStrictEqual([(await namaJubin(k.page)).length, await k.page.locator('#btnTamatPratonton').count()], [LALAI.length + 1, 0]);
    });
    await uji('tiada ralat JavaScript (kumpulan pengguna)', async () => assert.deepStrictEqual(k.ralat, []));
    await k.ctx.close();
  }

  /* ---------------- "Jangan paparkan penerangan ini lagi" ---------------- */
  console.log('\n== Popup penerangan: pilihan "Jangan paparkan penerangan ini lagi" ==');
  {
    const d = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const terus = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mk_terus') || '{}'));
    const LUAR = { luar: { nama: 'Aplikasi Luar', ikon: 'send', warna: '#C8141C', ringkas: 'Di luar MyKUSESS', penerangan: 'Aplikasi di laman lain.', url: 'https://gurukusess.web.app/contoh', aktif: true, susunan: 50 },
      pautan: { nama: 'Telegram', ikon: 'brand-telegram', warna: '#229ED9', ringkas: '', penerangan: 'Kumpulan mengikut tingkatan.', pautan: [{ label: 'Tingkatan 1', url: 'https://t.me/a' }], url: '', aktif: true, susunan: 51 },
      kosong: { nama: 'Belum Siap', ikon: 'apps', warna: '#C8141C', ringkas: '', penerangan: 'Akan datang.', url: '', aktif: true, susunan: 52 } };
    /** Tukar jubin dalam Firestore tiruan dan muat semula TANPA mengosongkan pilihan pengguna (mk_terus). */
    const tukarJubin = async (page, apps) => { await page.evaluate((a) => localStorage.setItem('uji_fs', JSON.stringify({ apps: a })), apps); await page.reload(); await page.waitForFunction(() => typeof state !== 'undefined' && state.sumberJubin === 'firestore'); };

    await uji('tanda pilihan itu dalam popup: disimpan pada peranti, jubin mendapat butang (i), dan tekan jubin seterusnya terus membuka aplikasi tanpa popup', async () => {
      await buka(d.page, jubin(LUAR));
      await tekanJubin(d.page, 'Takwimku');
      await d.page.waitForSelector('.pw-kad #pwTerus');
      assert.deepStrictEqual([await d.page.isChecked('#pwTerus'), (await d.page.locator('.pw-terus').innerText()).trim(), await d.page.locator('.role-info').count()], [false, 'Jangan paparkan penerangan ini lagi', 0]);
      await d.page.waitForTimeout(350);
      await tangkap(d.page, 'portal-30-popup-jangan-papar');
      await d.page.check('#pwTerus');
      await tungguToast(d.page, 'Lain kali, Takwimku terus dibuka. Tekan (i) pada jubin untuk melihat penerangan.');
      assert.deepStrictEqual([Object.keys(await terus(d.page)), await d.page.locator('.role-card[data-terus]').count(), await d.page.locator('.role-info').count(), await d.page.locator('.pw-kad').count()], [['takwimku'], 1, 1, 1]);
      await d.page.keyboard.press('Escape');
      await tangkap(d.page, 'portal-31-jubin-terus');
      // tekan jubin: terus ke /takwimku/ dalam tab yang sama, tanpa popup
      await tekanJubin(d.page, 'Takwimku');
      await d.page.waitForURL('**/takwimku/');
      // pilihan kekal selepas kembali ke portal; jubin lain tidak terjejas
      await d.page.goto(asas + '/');
      await d.page.waitForFunction(() => typeof state !== 'undefined' && state.sumberJubin === 'firestore');
      assert.strictEqual(await d.page.locator('.role-info').count(), 1);
      await tekanJubin(d.page, 'PBDku');
      assert.deepStrictEqual([await d.page.textContent('.pw-kad .pw-nama'), await d.page.isChecked('#pwTerus')], ['PBDku', false]);
      await d.page.keyboard.press('Escape');
    });
    await uji('butang (i) pada jubin membuka penerangan dengan pilihan bertanda; membuang tanda mengembalikan popup', async () => {
      const kotak = await d.page.locator('.role-info').boundingBox();
      assert.ok(kotak.width >= 32 && kotak.height >= 32, JSON.stringify(kotak));
      await d.page.click('.role-info');
      await d.page.waitForSelector('.pw-kad #pwTerus');
      assert.deepStrictEqual([await d.page.textContent('.pw-kad .pw-nama'), await d.page.isChecked('#pwTerus')], ['Takwimku', true]);
      await d.page.uncheck('#pwTerus');
      await tungguToast(d.page, 'Penerangan Takwimku akan dipaparkan semula.');
      assert.deepStrictEqual([await terus(d.page), await d.page.locator('.role-info').count()], [{}, 0]);
      await d.page.keyboard.press('Escape');
      await tekanJubin(d.page, 'Takwimku');
      assert.strictEqual(await d.page.textContent('.pw-kad .pw-nama'), 'Takwimku');
      await d.page.keyboard.press('Escape');
    });
    await uji('halaman dalam portal (#kad) dibuka terus; aplikasi luar dibuka terus dalam tab baharu', async () => {
      await tekanJubin(d.page, 'Ganti Kad');
      await d.page.check('#pwTerus');
      await d.page.keyboard.press('Escape');
      await tekanJubin(d.page, 'Ganti Kad');
      await d.page.waitForFunction(() => state.tab === 'kad');
      assert.strictEqual(await d.page.locator('.pw-kad').count(), 0);
      await d.page.evaluate(() => setTab('utama'));
      await tekanJubin(d.page, 'Aplikasi Luar');
      await d.page.check('#pwTerus');
      await d.page.keyboard.press('Escape');
      const [tabBaharu] = await Promise.all([d.ctx.waitForEvent('page'), tekanJubin(d.page, 'Aplikasi Luar')]);
      await tabBaharu.waitForURL(/gurukusess\.web\.app\/contoh/);          // tab baharu bermula sebagai about:blank
      await tabBaharu.close();
      assert.deepStrictEqual([await d.page.locator('.pw-kad').count(), Object.keys(await terus(d.page)).sort()], [0, ['gantikad', 'luar']]);
    });
    await uji('pilihan itu tidak ditawarkan bagi jubin utama, pautan berbilang, jubin tanpa pautan dan penerangan sub-jubin', async () => {
      for (const nama of ['Telegram', 'Belum Siap']) {
        await tekanJubin(d.page, nama);
        await d.page.waitForSelector('.pw-kad .pw-nama');
        assert.strictEqual(await d.page.locator('#pwTerus').count(), 0, nama);
        await d.page.keyboard.press('Escape');
      }
      await tukarJubin(d.page, berkumpulan());
      await tekanJubin(d.page, 'Guru');
      await d.page.waitForSelector('.pw-kad .sub-item');
      assert.strictEqual(await d.page.locator('#pwTerus').count(), 0);
      await d.page.click('.pw-kad .sub-item[data-id="kelasku"] .sub-info');
      await d.page.waitForSelector('.pw-kad .pw-balik');
      assert.strictEqual(await d.page.locator('#pwTerus').count(), 0);
      await d.page.keyboard.press('Escape');
    });
    await uji('penerangan dikemas kini (versi baharu) atau nota amaran ditambah: popup dipaparkan semula walaupun pernah ditanda', async () => {
      await tukarJubin(d.page, jubin());
      assert.deepStrictEqual([Object.keys(await terus(d.page)).sort(), await d.page.locator('.role-info').count()], [['gantikad', 'luar'], 1]);          // jubin "luar" sudah tiada
      const v = Number(Array.from(LALAI).find((a) => a.id === 'gantikad').versiPenerangan) || 0;
      await tukarJubin(d.page, jubin({ gantikad: { versiPenerangan: v + 1, penerangan: 'Penerangan baharu tentang bayaran.' } }));
      assert.strictEqual(await d.page.locator('.role-info').count(), 0);
      await tekanJubin(d.page, 'Ganti Kad');
      assert.deepStrictEqual([/Penerangan baharu tentang bayaran/.test(await d.page.textContent('.pw-kad .pw-penerangan')), await d.page.isChecked('#pwTerus')], [true, false]);
      await d.page.check('#pwTerus');
      await d.page.keyboard.press('Escape');
      assert.strictEqual(await d.page.locator('.role-info').count(), 1);
      await tukarJubin(d.page, jubin({ gantikad: { versiPenerangan: v + 1, penerangan: 'Penerangan baharu tentang bayaran.', nota: 'Kaunter ditutup sehingga 10 Disember' } }));
      await tekanJubin(d.page, 'Ganti Kad');
      assert.ok(/Kaunter ditutup sehingga 10 Disember/.test(await d.page.textContent('.pw-kad .pw-nota')));
      await d.page.keyboard.press('Escape');
    });
    await uji('telefon 360 px: jubin dengan butang (i) dan popup dengan pilihan itu muat tanpa limpah; tiada ralat JavaScript', async () => {
      await d.page.setViewportSize({ width: 360, height: 600 });
      await tukarJubin(d.page, jubin());
      await tekanJubin(d.page, 'Outing / PB');
      await d.page.waitForSelector('#pwTerus');
      await d.page.waitForTimeout(350);
      const u = await d.page.evaluate(() => { const k = document.querySelector('.pw-kad'), t = document.querySelector('.pw-terus').getBoundingClientRect(), m = document.querySelector('.pw-kad a.btn-masuk').getBoundingClientRect();
        return { terus: t.bottom <= innerHeight && Math.round(t.height) >= 28, masuk: m.bottom <= t.top + 1, kad: k.scrollHeight - k.clientHeight <= 1, lebar: document.documentElement.scrollWidth <= innerWidth + 1,
          ukuran: [Math.round(t.top), Math.round(t.bottom), Math.round(t.height), Math.round(m.bottom), innerHeight] }; });
      assert.deepStrictEqual([u.terus, u.masuk, u.kad, u.lebar], [true, true, true, true], JSON.stringify(u));
      await tangkap(d.page, 'portal-32-popup-jangan-papar-360');
      await d.page.check('#pwTerus');
      await d.page.keyboard.press('Escape');
      assert.ok(await d.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepStrictEqual(d.ralat, []);
    });
    await d.ctx.close();
  }

  /* ---------------- Tab Panduan ---------------- */
  console.log('\n== Tab Panduan (halaman utama) ==');
  {
    const n = await konteks({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const teksApp = (page) => page.locator('#app').evaluate((x) => x.textContent.replace(/\s+/g, ' '));
    await uji('lima tab (Utama, Info, Panduan, Kongsi, Admin); tab Panduan memaparkan empat bahagian: tujuan, cara guna, pembangun dan soalan lazim', async () => {
      await buka(n.page, jubin());
      assert.deepStrictEqual(await n.page.$$eval('.tab-btn', (x) => x.map((b) => b.textContent.trim())), ['Utama', 'Info', 'Panduan', 'Kongsi', 'Admin']);
      await n.page.click('.tab-btn:has-text("Panduan")');
      await n.page.waitForSelector('#pdHero');
      assert.deepStrictEqual([await n.page.evaluate(() => [state.tab, location.hash]), await n.page.$$eval('#app .section-title h3', (x) => x.map((h) => h.textContent))],
        [['panduan', '#panduan'], ['Mengapa MyKUSESS diwujudkan', 'Panduan penggunaan portal', 'Pembangun', 'Soalan lazim']]);
      const t = await teksApp(n.page);
      for (const pola of [/atas arahan pentadbir sekolah/, /Meringankan tugas guru/, /Capaian setempat \(one stop centre\)/, /direka 100% mengikut keperluan, proses kerja dan budaya SM Sains Kuala Selangor/,
        /Cikgu Ibrahim bin Kadri/, /Penyelaras ICT, SM Sains Kuala Selangor/, /secara solo/, /mengambil masa yang panjang/]) assert.ok(pola.test(t), String(pola));
      assert.ok(await n.page.locator('.pd-sebab li').count() >= 8, 'sebab portal diwujudkan');
      assert.ok(/Sebelum MyKUSESS, KUSESS menggunakan KusessAppV2, yang beroperasi dalam mod prototaip selama hampir lapan tahun\. Sepanjang tempoh itu, aplikasi tersebut banyak membantu warga KUSESS, terutamanya dalam kalangan guru\./.test(
        (await n.page.locator('#pdSejarah').innerText()).replace(/\s+/g, ' ')), await n.page.locator('#pdSejarah').innerText());
      await tangkap(n.page, 'portal-33-tab-panduan', true);
    });
    await uji('panduan penggunaan dan soalan lazim ialah akordion: langkah log masuk terbuka dahulu; soalan dibuka apabila ditekan; pautan ke panduan setiap aplikasi, privasi dan WhatsApp pembangun', async () => {
      const akordion = await n.page.$$eval('#app details.acc', (x) => x.map((d) => [d.querySelector('summary').textContent.trim(), d.open]));
      assert.ok(akordion.length >= 14, String(akordion.length));
      assert.deepStrictEqual([akordion[0], akordion.filter((a) => a[1]).length], [['Langkah 1: Log masuk (guru, staf dan murid)', true], 1]);
      const soalan = n.page.locator('#app details.acc', { hasText: 'Mengapa saya hanya melihat beberapa jubin sahaja?' });
      await soalan.locator('summary').click();
      assert.ok(/perlu menekan Log masuk di halaman Utama/.test(await soalan.locator('.acc-isi').innerText()));
      assert.deepStrictEqual([await n.page.getAttribute('#pdAplikasi', 'href'), await n.page.locator('#app a[href="privasi.html"]').count() >= 1,
        await n.page.locator('.pd-pembangun a[href^="https://wa.me/"]').count()], ['panduan.html', true, 1]);
      // butang kandungan melompat ke bahagian itu
      await n.page.click('.pd-lompat button:has-text("Soalan lazim")');
      await n.page.waitForFunction(() => { const r = document.getElementById('pdFaq').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; });
    });
    await uji('alamat #panduan membuka tab itu terus; telefon 360 px: lima tab dan kandungan muat tanpa limpah; tiada ralat JavaScript', async () => {
      await n.page.setViewportSize({ width: 360, height: 740 });
      await n.page.goto(asas + '/#panduan');
      await n.page.waitForSelector('#pdHero');
      const u = await n.page.evaluate(() => ({ lebar: document.documentElement.scrollWidth <= innerWidth + 1,
        tab: [...document.querySelectorAll('.tab-btn')].every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height >= 44),
        aktif: document.querySelector('.tab-btn.active').textContent.trim() }));
      assert.deepStrictEqual(u, { lebar: true, tab: true, aktif: 'Panduan' });
      await n.page.evaluate(() => document.querySelectorAll('#app details.acc').forEach((d) => { d.open = true; }));
      assert.ok(await n.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'limpah dengan semua akordion dibuka');
      await n.page.evaluate(() => window.scrollTo(0, 0));
      await tangkap(n.page, 'portal-34-tab-panduan-360');
      await n.page.click('.tab-btn:has-text("Utama")');
      await n.page.waitForSelector('.role-card');
      assert.deepStrictEqual(n.ralat, []);
    });
    await n.ctx.close();
  }

  /* ---------------- Bahasa arahan BM / EN (v1.82) ---------------- */
  console.log('\n== Bahasa arahan BM / EN ==');
  {
    const k = await konteks({ viewport: { width: 420, height: 900 } });
    const EN_LALAI = JSON.parse(JSON.stringify(vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;({ a: APPS_LALAI, P: PORTAL })')));
    const kelasku = EN_LALAI.a.find((a) => a.id === 'kelasku');
    const labelUtama = (page) => page.evaluate(() => ({ tab: [...document.querySelectorAll('.tab-btn span')].map((s) => s.textContent),
      semua: document.querySelector('#katBar .kat-btn[data-kat="semua"] .kat-nama').textContent, hem: document.querySelector('#katBar .kat-btn[data-kat="hem"] .kat-nama').textContent,
      kaki: [...document.querySelectorAll('.footer-links a')].map((a) => a.textContent),
      hub: document.getElementById('hubungi').textContent, segar: document.getElementById('btnSegar').getAttribute('aria-label') }));
    await uji('lalai BM; butang EN: penerangan, kad sambutan, butang dan label halaman Utama dalam bahasa Inggeris (nama jenama modul kekal); pilihan diingat', async () => {
      await buka(k.page, jubin());
      assert.deepStrictEqual(await k.page.$$eval('#bhsSuis button', (x) => x.map((b) => [b.textContent, b.classList.contains('on')])), [['BM', true], ['EN', false]]);
      assert.ok((await k.page.textContent('.landing-head')).includes('Tekan jubin'));
      const BM = { tab: ['Utama', 'Info', 'Panduan', 'Kongsi', 'Admin'], semua: 'Semua', hem: 'Pengurusan Hal Ehwal Murid',
        kaki: ['Pengenalan', 'Panduan aplikasi', 'Privasi & Terma'], hub: 'Hubungi kami', segar: 'Muat semula' };
      const bm0 = await labelUtama(k.page);
      assert.deepStrictEqual(bm0, BM, JSON.stringify(bm0));
      await k.page.click('#bhsSuis button[data-b="en"]');
      assert.deepStrictEqual(await labelUtama(k.page), { tab: ['Home', 'Info', 'Guide', 'Share', 'Admin'], semua: 'All', hem: 'Student Affairs Management',
        kaki: ['Introduction', 'App guide', 'Privacy & Terms'], hub: 'Contact us', segar: 'Refresh' });
      const nama = await namaJubin(k.page);
      assert.ok(nama.includes('Card Replacement') && nama.includes('Contact Us') && !nama.includes('Ganti Kad') && nama.includes('Takwimku'), nama.join());
      assert.ok(!(await k.page.textContent('.role-grid')).includes('BARU'), 'lencana BARU -> NEW');
      assert.strictEqual(await k.page.evaluate(() => [document.documentElement.lang, localStorage.getItem('mk_bahasa')].join()), 'en,en');
      const sambut = await k.page.textContent('.landing-head');
      assert.ok(/^\s*Good (morning|afternoon|evening)/.test(sambut) && sambut.includes('Tap a tile to see what the app does'), sambut);
      await tekanJubin(k.page, 'Kelasku');
      await k.page.waitForSelector('.pw-kad .pw-penerangan');
      const p = await k.page.evaluate(() => ({ r: document.querySelector('.pw-kad .pw-ringkas').textContent, t: document.querySelector('.pw-kad .pw-penerangan').textContent,
        c: [...document.querySelectorAll('.pw-kad .pw-chips span')].map((s) => s.textContent), m: document.querySelector('.pw-kad .btn-masuk').textContent.trim(),
        j: document.querySelector('.pw-kad .pw-terus').textContent.trim(), lang: document.querySelector('.pw-kad .pw-penerangan').getAttribute('lang') }));
      assert.deepStrictEqual(p, { r: kelasku.ringkas_en, t: kelasku.penerangan_en, c: ['Class teachers'], m: 'Open Kelasku', j: 'Don’t show this description again', lang: 'en' });
      await tangkap(k.page, 'portal-42-en-popup');
      await k.page.keyboard.press('Escape');
      await tekanJubin(k.page, 'Card Replacement');
      await k.page.waitForSelector('.pw-kad .btn-masuk');
      assert.deepStrictEqual([await k.page.textContent('.pw-kad .pw-nama'), (await k.page.textContent('.pw-kad .btn-masuk')).trim()], ['Card Replacement', 'Open']);
      await k.page.keyboard.press('Escape');
      await k.page.reload();
      await k.page.waitForSelector('.role-card');
      assert.ok((await k.page.textContent('.landing-head')).includes('Tap a tile'), 'EN diingat selepas muat semula');
      assert.strictEqual((await labelUtama(k.page)).tab[0], 'Home');
      await k.page.click('#bhsSuis button[data-b="ms"]');
      assert.deepStrictEqual(await labelUtama(k.page), BM, 'BM dipulihkan');
      assert.ok((await namaJubin(k.page)).includes('Ganti Kad'));
      await k.page.click('#bhsSuis button[data-b="en"]');
    });
    await uji('tab Panduan dalam bahasa Inggeris (id sama), pautan ke panduan-en.html; BM kembali kepada teks asal', async () => {
      await k.page.click('.tab-btn:has-text("Guide")');
      await k.page.waitForSelector('#pdHero');
      const u = await k.page.evaluate(() => ({ h: document.querySelector('#pdHero h2').textContent, s: document.getElementById('pdSejarah').textContent.slice(0, 30),
        l: document.getElementById('pdAplikasi').getAttribute('href'), f: document.querySelector('footer a[data-panduan]').getAttribute('href'), b: document.querySelectorAll('.pd-lompat button').length }));
      assert.deepStrictEqual(u, { h: 'MyKUSESS Guide', s: 'Before MyKUSESS, KUSESS used K', l: 'panduan-en.html', f: 'panduan-en.html', b: 4 });
      await tangkap(k.page, 'portal-43-en-panduan');
      await k.page.click('#bhsSuis button[data-b="ms"]');
      await k.page.waitForSelector('#pdHero');
      assert.deepStrictEqual([await k.page.textContent('#pdHero h2'), await k.page.getAttribute('#pdAplikasi', 'href'), await k.page.getAttribute('footer a[data-panduan]', 'href')], ['Panduan MyKUSESS', 'panduan.html', 'panduan.html']);
    });
    await uji('panduan aplikasi: panduan.html melencong ke panduan-en.html jika EN dipilih; suis BM / EN pada halaman itu; bilangan bahagian sama', async () => {
      await k.page.evaluate(() => localStorage.setItem('mk_bahasa', 'en'));
      await k.page.goto(asas + '/panduan.html#guru');
      await k.page.waitForURL(/panduan-en\.html#guru$/);
      await k.page.waitForSelector('#tabPeranan button.active');
      const en = await k.page.evaluate(() => ({ tab: [...document.querySelectorAll('#tabPeranan button')].map((b) => b.textContent.trim()), aktif: document.querySelector('#tabPeranan button.active').dataset.p,
        acc: document.querySelectorAll('details.acc').length, lang: document.documentElement.lang, lebar: document.documentElement.scrollWidth <= innerWidth + 1 }));
      assert.deepStrictEqual(en, { tab: ['General', 'Parents', 'Students', 'Teachers'], aktif: 'guru', acc: 35, lang: 'en', lebar: true });
      await tangkap(k.page, 'portal-44-panduan-en');
      await k.page.click('#bhsSuis button[data-b="ms"]');
      await k.page.waitForURL(/\/panduan\.html#guru$/);
      await k.page.waitForSelector('#tabPeranan button.active');
      assert.deepStrictEqual([await k.page.evaluate(() => document.querySelectorAll('details.acc').length), await k.page.evaluate(() => localStorage.getItem('mk_bahasa'))], [35, 'ms']);
    });
    await uji('admin → Jubin: medan Inggeris (petunjuk = lalai) disimpan dan dipaparkan dengan butang EN; telefon 360 px tanpa limpah', async () => {
      await buka(k.page, jubin(), ADMIN);
      await k.page.waitForFunction(() => { const b = document.getElementById('akaunBar'); return !!b && b.dataset.kump === 'guru' && b.dataset.status === 'sah'; });
      await keAdmin(k.page);
      await k.page.click('#adminIsi .adm-row[data-id="takwimku"] button[title="Edit"]');
      await k.page.waitForSelector('#jPeneranganEn');
      assert.strictEqual(await k.page.getAttribute('#jPeneranganEn', 'placeholder'), EN_LALAI.a.find((a) => a.id === 'takwimku').penerangan_en);
      await k.page.fill('#jPeneranganEn', 'The official school calendar (custom English text).');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Jubin disimpan.');
      assert.strictEqual((await fsApps(k.page)).takwimku.penerangan_en, 'The official school calendar (custom English text).');
      await k.page.click('.tab-btn:has-text("Utama")');
      await k.page.click('#bhsSuis button[data-b="en"]');
      assert.deepStrictEqual([await k.page.textContent('#btnLogKeluarUtama'), (await k.page.textContent('#akaunBar small')).startsWith('Teacher / staff')], ['Sign out', true]);
      await tekanJubin(k.page, 'Takwimku');
      await k.page.waitForSelector('.pw-kad .pw-penerangan');
      assert.strictEqual(await k.page.textContent('.pw-kad .pw-penerangan'), 'The official school calendar (custom English text).');
      await k.page.keyboard.press('Escape');
      await k.page.setViewportSize({ width: 360, height: 740 });
      assert.ok(await k.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.getElementById('bhsSuis').getBoundingClientRect().right <= innerWidth));
      await tangkap(k.page, 'portal-45-en-telefon');
      await k.page.click('#bhsSuis button[data-b="ms"]');
      assert.deepStrictEqual(k.ralat, []);
    });
    await k.ctx.close();
  }

  /* ---------------- Kategori jubin (v1.80) ---------------- */
  console.log('\n== Kategori jubin di halaman Utama ==');
  {
    const k = await konteks({ viewport: { width: 1000, height: 900 } });
    const KAT = JSON.parse(JSON.stringify(vm.runInNewContext(fs.readFileSync(path.join(AKAR, 'config.js'), 'utf8') + '\n;({ senarai: KATEGORI_JUBIN, lalai: KATEGORI_LALAI })')));
    const dalam = (id) => [...LALAI.filter((a) => (KAT.lalai[a.id] || []).includes(id)).map((a) => a.nama)];
    const susunN = (x) => [...x].sort();
    const katBtn = (page) => page.$$eval('#katBar .kat-btn', (x) => x.map((b) => [b.dataset.kat, b.querySelector('.kat-nama').textContent, b.querySelector('.kat-bil').textContent, b.classList.contains('on')]));
    await uji('bar kategori: Semua + empat kategori dengan bilangan jubin; lalai Semua memaparkan semua jubin', async () => {
      await buka(k.page, jubin());
      const b = await katBtn(k.page);
      assert.deepStrictEqual(b.map((x) => x[1]), ['Semua', 'Pengurusan Sekolah', 'Pengurusan Kurikulum', 'Pengurusan Kokurikulum', 'Pengurusan Hal Ehwal Murid']);
      assert.deepStrictEqual(b.map((x) => +x[2]), [LALAI.length].concat(KAT.senarai.map((c) => dalam(c.id).length)));
      assert.deepStrictEqual([b[0][3], (await namaJubin(k.page)).length], [true, LALAI.length]);
      assert.deepStrictEqual(susunN(dalam('sekolah')), susunN(['Punchku', 'Takwimku', 'e-Relief', 'e-Booking', 'Wargaku', 'ID DELIMa', 'Enrolmen']));
      assert.deepStrictEqual(susunN(dalam('kurikulum')), susunN(['Guruku', 'PdPcku', 'Jadualku', 'PBDku']));
      assert.deepStrictEqual(susunN(dalam('hem')), susunN(['Kelasku', 'Wardenku', 'SiDIA', 'Outing / PB', 'Ganti Kad']));
    });
    await uji('pilih kategori: hanya jubin kategori itu dipaparkan; kategori kosong memaparkan mesej; pilihan diingat selepas muat semula', async () => {
      await buka(k.page, jubin({ koku: null }));          // tanpa Koku, kategori Kokurikulum kosong
      await k.page.click('#katBar .kat-btn[data-kat="kokurikulum"]');
      assert.deepStrictEqual([(await namaJubin(k.page)).length, await k.page.textContent('.role-grid .empty')], [0, 'Belum ada aplikasi dalam kategori ini.']);
      await buka(k.page, jubin());
      await k.page.click('#katBar .kat-btn[data-kat="kurikulum"]');
      assert.deepStrictEqual(susunN(await namaJubin(k.page)), susunN(dalam('kurikulum')));
      assert.strictEqual(await k.page.getAttribute('#katBar .kat-btn[data-kat="kurikulum"]', 'aria-pressed'), 'true');
      await tangkap(k.page, 'portal-37-kategori-kurikulum');
      await k.page.click('#katBar .kat-btn[data-kat="kokurikulum"]');
      assert.deepStrictEqual(await namaJubin(k.page), ['Koku']);
      await k.page.click('#katBar .kat-btn[data-kat="hem"]');
      await k.page.reload();
      await k.page.waitForSelector('.role-card');
      assert.deepStrictEqual([await k.page.evaluate(() => localStorage.getItem('mk_kategori')), susunN(await namaJubin(k.page))], ['hem', susunN(dalam('hem'))]);
      await k.page.click('#katBar .kat-btn[data-kat="semua"]');
      assert.strictEqual((await namaJubin(k.page)).length, LALAI.length);
    });
    await uji('admin → Jubin: kategori lalai dalam senarai dan borang; satu jubin boleh dalam lebih daripada satu kategori; disimpan ke Firestore', async () => {
      await buka(k.page, jubin(), ADMIN);
      await k.page.waitForFunction(() => { const b = document.getElementById('akaunBar'); return !!b && b.dataset.kump === 'guru' && b.dataset.status === 'sah'; });
      await keAdmin(k.page);
      const ket = (id) => k.page.locator('#adminIsi .adm-row[data-id="' + id + '"] .kat-ket').innerText();
      assert.deepStrictEqual([await ket('takwimku'), await ket('guruku'), await ket('hubungi')], ['Kategori: Sekolah', 'Kategori: Kurikulum', 'Kategori: tiada (Semua sahaja)']);
      await k.page.click('#adminIsi .adm-row[data-id="takwimku"] button[title="Edit"]');
      await k.page.waitForSelector('#jKategori');
      const tanda = () => k.page.$$eval('.jKategori', (x) => x.filter((c) => c.checked).map((c) => c.value));
      assert.deepStrictEqual(await tanda(), ['sekolah']);
      await k.page.check('.jKategori[value="kokurikulum"]');
      await k.page.locator('#jKategori').scrollIntoViewIfNeeded();
      await tangkap(k.page, 'portal-38-kategori-borang');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Jubin disimpan.');
      assert.deepStrictEqual([(await fsApps(k.page)).takwimku.kategori, await ket('takwimku'), 'kategori' in (await fsApps(k.page)).guruku], [['sekolah', 'kokurikulum'], 'Kategori: Sekolah, Kokurikulum', false]);
      // jubin tanpa kategori: semua kotak dikosongkan → hanya dalam Semua
      await k.page.click('#adminIsi .adm-row[data-id="pbdku"] button[title="Edit"]');
      await k.page.waitForSelector('#jKategori');
      await k.page.uncheck('.jKategori[value="kurikulum"]');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Jubin disimpan.');
      assert.deepStrictEqual((await fsApps(k.page)).pbdku.kategori, []);
      await k.page.click('.tab-btn:has-text("Utama")');
      await k.page.click('#katBar .kat-btn[data-kat="kokurikulum"]');
      assert.deepStrictEqual(await namaJubin(k.page), ['Takwimku', 'Koku']);
      await k.page.click('#katBar .kat-btn[data-kat="sekolah"]');
      assert.ok((await namaJubin(k.page)).includes('Takwimku'));
      await k.page.click('#katBar .kat-btn[data-kat="kurikulum"]');
      assert.ok(!(await namaJubin(k.page)).includes('PBDku'));
      await k.page.click('#katBar .kat-btn[data-kat="semua"]');
      assert.ok((await namaJubin(k.page)).includes('PBDku'));
    });
    await uji('admin → Kategori (v1.81): tambah, namakan semula, susun dan padam kategori; pilih jubin bagi satu kategori; disimpan dalam settings/umum', async () => {
      const fs1 = () => k.page.evaluate(() => JSON.parse(localStorage.getItem('uji_fs')));
      const senarai = () => k.page.$$eval('#adminIsi .kat-adm .nm', (x) => x.map((n) => n.childNodes[0].textContent.trim()));
      await k.page.setViewportSize({ width: 1000, height: 900 });
      await buka(k.page, jubin(), ADMIN);
      await k.page.waitForFunction(() => { const b = document.getElementById('akaunBar'); return !!b && b.dataset.kump === 'guru' && b.dataset.status === 'sah'; });
      await k.page.click('.tab-btn:has-text("Admin")');
      await k.page.click('.seg-tabs button:has-text("Kategori")');
      await k.page.waitForSelector('#adminIsi .kat-adm');
      assert.deepStrictEqual(await senarai(k.page), ['Pengurusan Sekolah', 'Pengurusan Kurikulum', 'Pengurusan Kokurikulum', 'Pengurusan Hal Ehwal Murid']);
      assert.strictEqual(await k.page.textContent('#adminIsi .kat-adm[data-id="kurikulum"] .kat-bil-adm'), '4');
      assert.strictEqual(((await fs1()).settings || {}).umum, undefined, 'senarai lalai belum disimpan');
      // tambah kategori baharu
      await k.page.click('.chip-btn:has-text("+ Tambah kategori")');
      await k.page.fill('#kNama', 'Pengurusan ICT');
      await k.page.fill('#kPendek', 'ICT');
      await k.page.fill('#kIkon', 'device-desktop');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Kategori ditambah.');
      let kat = (await fs1()).settings.umum.kategori;
      assert.deepStrictEqual(kat.map((x) => x.nama), ['Pengurusan Sekolah', 'Pengurusan Kurikulum', 'Pengurusan Kokurikulum', 'Pengurusan Hal Ehwal Murid', 'Pengurusan ICT']);
      const ict = kat[4].id;
      assert.ok(/^k[a-z0-9]+$/.test(ict) && kat[4].pendek === 'ICT' && kat[4].ikon === 'device-desktop', JSON.stringify(kat[4]));
      // nama berulang ditolak
      await k.page.click('.chip-btn:has-text("+ Tambah kategori")');
      await k.page.fill('#kNama', 'pengurusan ict');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Nama kategori itu sudah ada.');
      await k.page.keyboard.press('Escape');
      // namakan semula Kokurikulum dan alih ICT ke atas
      await k.page.click('#adminIsi .kat-adm[data-id="kokurikulum"] button[title="Edit"]');
      await k.page.fill('#kNama', 'Kokurikulum & Sukan');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Kategori disimpan.');
      await k.page.click('#adminIsi .kat-adm[data-id="' + ict + '"] button[title="Naik"]');
      await tungguToast(k.page, 'Susunan kategori disimpan.');
      assert.deepStrictEqual(await senarai(k.page), ['Pengurusan Sekolah', 'Pengurusan Kurikulum', 'Kokurikulum & Sukan', 'Pengurusan ICT', 'Pengurusan Hal Ehwal Murid']);
      // pilih jubin bagi ICT: Wargaku dan Hubungi Kami; kategori lain Wargaku (Sekolah, lalai) dikekalkan
      await k.page.click('#adminIsi .kat-adm[data-id="' + ict + '"] button[title="Pilih jubin"]');
      await k.page.waitForSelector('#kJubin');
      await k.page.check('.kJubin[value="warga"]');
      await k.page.check('.kJubin[value="hubungi"]');
      await tangkap(k.page, 'portal-40-kategori-pilih-jubin');
      await k.page.click('.pw-kad button.primary:has-text("Simpan")');
      await tungguToast(k.page, 'Jubin kategori disimpan.');
      const apps = (await fs1()).apps;
      assert.deepStrictEqual([apps.warga.kategori, apps.hubungi.kategori, 'kategori' in apps.punchku], [['sekolah', ict], [ict], false]);
      assert.strictEqual(await k.page.textContent('#adminIsi .kat-adm[data-id="' + ict + '"] .kat-bil-adm'), '2');
      await tangkap(k.page, 'portal-41-kategori-admin');
      // halaman Utama: butang baharu dengan dua jubin; nama yang ditukar dipaparkan
      await k.page.click('.tab-btn:has-text("Utama")');
      assert.deepStrictEqual((await katBtn(k.page)).map((x) => x[1]), ['Semua', 'Pengurusan Sekolah', 'Pengurusan Kurikulum', 'Kokurikulum & Sukan', 'Pengurusan ICT', 'Pengurusan Hal Ehwal Murid']);
      await k.page.click('#katBar .kat-btn[data-kat="' + ict + '"]');
      assert.deepStrictEqual(susunN(await namaJubin(k.page)), ['Hubungi Kami', 'Wargaku']);
      // padam ICT: jubin kekal, id dibuang daripada medan kategori jubin; pilihan pengguna kembali ke Semua
      await k.page.click('.tab-btn:has-text("Admin")');
      await k.page.click('.seg-tabs button:has-text("Kategori")');
      await k.page.click('#adminIsi .kat-adm[data-id="' + ict + '"] button[title="Edit"]');
      await k.page.click('.pw-kad button.danger:has-text("Padam")');
      await tungguToast(k.page, 'Kategori dipadam.');
      const f2 = await fs1();
      assert.deepStrictEqual([f2.settings.umum.kategori.length, f2.apps.warga.kategori, f2.apps.hubungi.kategori, !!f2.apps.hubungi], [4, ['sekolah'], [], true]);
      await k.page.click('.tab-btn:has-text("Utama")');
      assert.deepStrictEqual([(await katBtn(k.page)).find((x) => x[3])[0], (await namaJubin(k.page)).length], ['semua', LALAI.length]);
      assert.deepStrictEqual(k.ralat, []);
    });
    await uji('telefon 360 px: label kategori pendek, bar berbalut tanpa tatal mendatar, sasaran sentuh >= 38 px', async () => {
      await k.page.setViewportSize({ width: 360, height: 740 });
      await buka(k.page, jubin());
      const u = await k.page.evaluate(() => ({ lebar: document.documentElement.scrollWidth <= innerWidth + 1,
        label: [...document.querySelectorAll('#katBar .kat-btn')].map((b) => getComputedStyle(b.querySelector('.kat-pendek')).display !== 'none' ? b.querySelector('.kat-pendek').textContent : 'PENUH'),
        tinggi: [...document.querySelectorAll('#katBar .kat-btn')].every((b) => b.getBoundingClientRect().height >= 38),
        dalam: [...document.querySelectorAll('#katBar .kat-btn')].every((b) => b.getBoundingClientRect().right <= innerWidth) }));
      assert.deepStrictEqual(u, { lebar: true, label: ['Semua', 'Sekolah', 'Kurikulum', 'Kokurikulum', 'HEM'], tinggi: true, dalam: true });
      await tangkap(k.page, 'portal-39-kategori-telefon');
      assert.deepStrictEqual(k.ralat, []);
    });
    await k.ctx.close();
  }

    /* ---------------- Paparan desktop (v1.78) ---------------- */
  console.log('\n== Paparan desktop (skrin ≥ 1100 px) ==');
  {
    const k = await konteks({ viewport: { width: 1366, height: 800 } });
    const susun = (page) => page.evaluate(() => {
      const t = document.getElementById('tabs').getBoundingClientRect(), a = document.getElementById('app').getBoundingClientRect();
      const b = [...document.querySelectorAll('.tab-btn')].map((x) => x.getBoundingClientRect());
      const kad = [...document.querySelectorAll('.role-grid .role-card')].map((x) => x.getBoundingClientRect());
      const r = document.querySelector('.role-ringkas');
      return { sisi: t.right <= a.left, menegak: b.every((x, i) => !i || x.top >= b[i - 1].bottom - 1), lajur: new Set(kad.map((x) => Math.round(x.left))).size,
        ringkas: !!r && getComputedStyle(r).display !== 'none', lebar: document.documentElement.scrollWidth <= innerWidth + 1,
        sepanduk: getComputedStyle(document.querySelector('.landing-head')).backgroundImage.includes('gradient'), tab: document.body.dataset.tab };
    });
    await uji('komputer 1366 px: tab menjadi bar sisi menegak di kiri, jubin 5 lajur dengan penerangan ringkas, sepanduk sambutan, tiada limpah', async () => {
      await buka(k.page, jubin());
      assert.deepStrictEqual(await susun(k.page), { sisi: true, menegak: true, lajur: 5, ringkas: true, lebar: true, sepanduk: true, tab: 'utama' });
      const pertama = await k.page.$eval('.role-sel:first-child .role-card', (c) => [c.querySelector('.role-name').textContent, c.querySelector('.role-ringkas').textContent]);
      assert.strictEqual(pertama[1], LALAI.find((a) => a.nama === pertama[0]).ringkas);
      await tangkap(k.page, 'portal-35-desktop-utama');
    });
    await uji('komputer: tab selain Utama dihadkan kepada 1000 px; tab yang aktif kekal ditanda dalam bar sisi', async () => {
      await k.page.click('.tab-btn:has-text("Panduan")');
      await k.page.waitForSelector('#pdHero');
      const u = await k.page.evaluate(() => ({ tab: document.body.dataset.tab, lebar: Math.round(document.getElementById('app').getBoundingClientRect().width),
        aktif: document.querySelector('.tab-btn.active').textContent.trim() }));
      assert.deepStrictEqual(u, { tab: 'panduan', lebar: 1000, aktif: 'Panduan' });
      await tangkap(k.page, 'portal-36-desktop-panduan');
    });
    await uji('telefon 420 px dan tablet 1000 px kekal seperti asal: tab mendatar di atas, tiada penerangan ringkas pada jubin', async () => {
      for (const w of [420, 1000]) {
        await k.page.setViewportSize({ width: w, height: 900 });
        await buka(k.page, jubin());
        const u = await susun(k.page);
        assert.deepStrictEqual([u.sisi, u.ringkas, u.lebar, u.sepanduk], [false, false, true, false], 'lebar ' + w);
      }
    });
    await k.ctx.close();
  }

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · tangkapan skrin: tests/out/');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
