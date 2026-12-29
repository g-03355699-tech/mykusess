/* Ujian API Kelasku (apps-script/kelasku/Kelasku.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/kelasku/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiInduk, isiLama, isiMentor, isiMoeis, ID_MENTOR, ID_MOEIS, tokenUji, JPG_UJI, PDF_UJI, EMEL_PELAYAN } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.stack) || e).split('\n').slice(0, 8).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const AMINAH = 'g-11111111@moe-dl.edu.my', AMINAH2 = 'aminah@kusess.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const tA = tokenUji(AMINAH), tA2 = tokenUji(AMINAH2), tB = tokenUji(BADRUL), tAdmin = tokenUji(ADMIN);
function baharu() { const p = isiInduk(muatPelayan()); p.jam = '2026-03-02 10:00:00'; return p; }
/** Pelayan dengan ruang Aminah (3 BERLIAN) sudah disediakan. */
function sedia() { const p = baharu(); p.panggil(tA, 'sediaRuang', { kelas: ['3 BERLIAN'] }); return p; }
const ruang = (p, emel) => JSON.parse(p.props.get('KL_R_' + p.props.get('KL_E_' + emel)));
const buku = (p, emel) => p.buku.get(ruang(p, emel).ss);
const KP1 = '100101101111', KP2 = '100202102222', KP4 = '100404104444';     // KP4 = murid 3 INTAN

console.log('\n== Akses ==');
{
  const p = baharu();
  uji('tanpa token ditolak', () => tolak(() => p.panggil('', 'muatAwal'), /SESI_TAMAT/));
  uji('akaun luar UsersGuru ditolak dengan amaran', () => tolak(() => p.panggil(tokenUji('g-99999999@moe-dl.edu.my'), 'muatAwal'), /TIADA_AKSES.*tiada dalam senarai guru/));
  uji('murid ditolak', () => tolak(() => p.panggil(tokenUji('m-1234567@moe-dl.edu.my'), 'muatAwal'), /TIADA_AKSES/));
  uji('fungsi dalaman tidak boleh dipanggil', () => {
    ['segerak_', 'muat_', 'kelaskuUji', 'kongsi_', 'bukaLama_', 'log_', 'ss_'].forEach((f) => tolak(() => p.panggil(tA, f), /Fungsi tidak dikenali/));
  });
  uji('guru tanpa ruang: perlu sedia + senarai kelas APDM (murid berpindah tidak dikira)', () => {
    const d = p.panggil(tA, 'muatAwal');
    sama([d.sedia, d.saya.nama, d.kelasApdm, d.emelPelayan],
      [false, 'AMINAH BINTI ALI', [{ nama: '3 BERLIAN', bil: 3 }, { nama: '3 INTAN', bil: 1 }, { nama: '4 BERLIAN', bil: 1 }], EMEL_PELAYAN]);
  });
  uji('API rekod sebelum ruang disediakan ditolak', () => {
    tolak(() => p.panggil(tA, 'simpanBayaran', { kp: KP1 }), /PERLU_SEDIA/);
    tolak(() => p.panggil(tA, 'lihatLampiran', 'x'), /PERLU_SEDIA/);
  });
}

console.log('\n== Sedia ruang ==');
{
  const p = baharu();
  uji('kelas tidak sah ditolak', () => {
    tolak(() => p.panggil(tA, 'sediaRuang', { kelas: [] }), /Pilih sekurang-kurangnya satu kelas/);
    tolak(() => p.panggil(tA, 'sediaRuang', { kelas: ['9 ZAMRUD'] }), /tiada dalam APDM/);
  });
  let d;
  uji('cipta Sheet + folder, murid kelas disegerak dari APDM', () => {
    d = p.panggil(tA, 'sediaRuang', { kelas: ['3 berlian'] });
    sama([d.sedia, d.ruang.kelas, d.segerak, d.murid.map((m) => m.nama)],
      [true, ['3 BERLIAN'], { tambah: 3, kemas: 0, tiada: 0, jumlahApdm: 3 }, ['ADAM BIN ZAKI', 'BALQIS BINTI AZMAN', 'CHONG WEI']]);
    const m = d.murid[0];
    sama([m.kp, m.kelas, m.jantina, m.pendBapa, m.pendIbu, m.tel, m.tel2, m.namaBapa, m.namaIbu],
      [KP1, '3 BERLIAN', 'L', 2000, 1500, '0123456789', '0198765432', 'ZAKI BIN OMAR', 'SITI BINTI ALI']);
  });
  uji('tab seperti Kelasku lama; yuran dan tetapan lalai; Sheet1 dibuang', () => {
    const ss = buku(p, AMINAH);
    sama(Object.keys(ss.sheets).sort(), ['Bayaran', 'Log', 'Murid', 'ResitData', 'Ringkasan', 'Surat', 'Tetapan', 'Yuran']);
    sama([d.yuran.map((y) => y.kod), d.tetapan.namaSekolah, d.tetapan.had, d.tetapan.kadarRendah, d.tetapan.kadarBiasa],
      [['YMA', 'PIBG_SUMB', 'PIBG_KEC', 'DOBI'], 'SM Sains Kuala Selangor', 5000, 1, 3]);
    assert.strictEqual(ss.sheets.Murid.d[0].length, 21);
  });
  uji('folder dalam "Kelasku MyKUSESS/<nama guru>", dikongsi kepada emel guru sahaja tanpa emel notis', () => {
    const r = ruang(p, AMINAH), f = p.drive.folder.get(r.folder), akar = p.drive.folder.get(p.props.get('KL_AKAR'));
    sama([akar.nama, f.nama, f.indukId, f.editor.sort(), f.tanpaNotis.length, akar.editor],
      ['Kelasku MyKUSESS', 'AMINAH BINTI ALI', akar.id, [AMINAH2, AMINAH], 2, []]);
    assert.strictEqual(p.drive.fail.get(r.ss).folder, r.folder);
    assert.ok(f.editor.indexOf('pejabat@kusess.edu.my') < 0, 'emel pejabat yang dikongsi ramai guru tidak dikongsi');
  });
  uji('emel kedua guru (kusess) masuk ke ruang yang sama', () => {
    const d2 = p.panggil(tA2, 'muatAwal');
    sama([d2.sedia, d2.ruang.id, d2.murid.length], [true, d.ruang.id, 3]);
  });
  uji('sediaRuang kali kedua tidak mencipta ruang baharu', () => {
    const d2 = p.panggil(tA2, 'sediaRuang', { kelas: ['3 INTAN'] });
    sama([d2.ruang.id, d2.ruang.kelas, p.buku.size], [d.ruang.id, ['3 BERLIAN'], 1]);
  });
  uji('guru lain mendapat ruang berasingan dan tidak nampak rekod guru pertama', () => {
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'PIBG_SUMB', amaun: 170 }] });
    const b = p.panggil(tB, 'muatAwal');
    assert.strictEqual(b.sedia, false);
    const b2 = p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    sama([b2.ruang.id !== d.ruang.id, b2.bayaran.length, b2.murid.length, p.buku.size], [true, 0, 1, 2]);
    sama(p.drive.folder.get(ruang(p, BADRUL).folder).editor, [BADRUL]);
    tolak(() => p.panggil(tB, 'padamBayaran', p.panggil(tA, 'muatAwal').bayaran[0].id), /tidak dijumpai/);
  });
  uji('perkongsian gagal direkod, ruang tetap siap', () => {
    const q = baharu(); q.kongsiGagal = /moe-dl/;
    const x = q.panggil(tA, 'sediaRuang', { kelas: ['3 BERLIAN'] });
    sama([x.sedia, x.ruang.kongsiGagal], [true, [AMINAH]]);
  });
  uji('tanpa perkhidmatan Drive lanjutan: jatuh balik kepada addEditor', () => {
    const q = baharu(); q.tiadaDriveLanjutan = true;
    q.panggil(tA, 'sediaRuang', { kelas: ['3 BERLIAN'] });
    sama(q.drive.folder.get(ruang(q, AMINAH).folder).editor.sort(), [AMINAH2, AMINAH]);
  });
  uji('emel baharu dalam UsersGuru dikongsi automatik', () => {
    const q = baharu();
    q.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    q.ssGuru.sheets.UsersGuru.d[2][3] = 'badrul@kusess.edu.my'; q.cache.clear();
    const x = q.panggil(tokenUji('badrul@kusess.edu.my'), 'muatAwal');
    sama([x.sedia, x.murid.length, q.drive.folder.get(ruang(q, BADRUL).folder).editor], [true, 1, [BADRUL, 'badrul@kusess.edu.my']]);
  });
  uji('APDM tidak dapat dibaca: nama kelas ditaip diterima, ruang siap dengan amaran', () => {
    const q = baharu(); delete q.ssGuru.sheets.APDM;
    const a = q.panggil(tA, 'muatAwal');
    sama([a.kelasApdm, /APDM/.test(a.ralatApdm)], [[], true]);
    const x = q.panggil(tA, 'sediaRuang', { kelas: ['3 berlian'] });
    sama([x.sedia, x.ruang.kelas, x.murid.length, /belum disegerak/.test(x.amaran)], [true, ['3 BERLIAN'], 0, true]);
  });
}

console.log('\n== APDM dinaikkan ke tahun berikutnya ==');
uji('murid tamat dan TPS bukan pilihan kelas; segerak ruang tahun lama ditolak tanpa mengubah rekod; tahun baharu disegerak seperti biasa', () => {
  const p = sedia(), sebelum = JSON.stringify(buku(p, AMINAH).sheets.Murid.d);
  p.ssGuru.sheets.APDM.d.forEach((r) => { if (r[4] === 'TINGKATAN EMPAT') r[4] = 'TINGKATAN LIMA'; else if (r[4] === 'TINGKATAN TIGA') r[4] = 'TINGKATAN EMPAT'; });
  p.ssGuru.sheets.APDM.d.push([20, 'MURID BAHARU KELAS SAMA', '110101101999', 'LELAKI', 'TINGKATAN TIGA', 'BERLIAN', 'BERSEKOLAH'], [21, 'MURID TAMAT', '090101101999', 'LELAKI', '', 'BERLIAN', 'BERSEKOLAH'], [22, 'MURID PINDAH', '100101101998', 'LELAKI', '', 'TPS', 'BERSEKOLAH']); p.cache.clear();
  const k = p.panggil(tB, 'muatAwal').kelasApdm.map((x) => x.nama); assert.ok(k.includes('4 BERLIAN') && k.includes('3 BERLIAN') && !k.includes('BERLIAN') && !k.includes('TPS'), k.join());
  tolak(() => p.panggil(tA, 'segerakMurid'), /APDM sudah dinaikkan ke kelas tahun berikutnya/); assert.strictEqual(JSON.stringify(buku(p, AMINAH).sheets.Murid.d), sebelum);
  sama(p.panggil(tB, 'sediaRuang', { kelas: ['4 BERLIAN'] }).murid.length, 3);
});

console.log('\n== Segerak APDM ==');
{
  const p = sedia();
  uji('murid baharu ditambah; medan kosong dilengkapkan; nilai guru tidak ditimpa', () => {
    const sh = buku(p, AMINAH).sheets.Murid, h = sh.d[0];
    sh.d[1][h.indexOf('No Tel Penjaga')] = '0100000000';     // guru sudah betulkan
    sh.d[2][h.indexOf('Rumah')] = '';
    p.ssGuru.sheets.APDM.d.push([7, 'GHAZALI BIN AHMAD', '100707107777', 'LELAKI', 'TINGKATAN TIGA', 'BERLIAN', 'BERSEKOLAH', 'AHMAD', 'BAPA', '900', '0162223333', '', '', '', '']);
    p.ssGuru.sheets.APDM.d[4][11] = 'LIM MEI';     // penjaga 2 Chong Wei kini ada
    const d = p.panggil(tA, 'segerakMurid');
    sama(d.segerak, { tambah: 1, kemas: 1, tiada: 0, jumlahApdm: 4 });
    const m = (kp) => d.murid.find((x) => x.kp === kp);
    sama([m(KP1).tel, m('100303103333').namaIbu, m('100707107777').nama], ['0100000000', 'LIM MEI', 'GHAZALI BIN AHMAD']);
  });
  uji('murid yang tiada dalam APDM dikira tetapi tidak dipadam', () => {
    p.ssGuru.sheets.APDM.d.splice(3, 1);     // Balqis keluar daripada APDM
    const d = p.panggil(tA, 'segerakMurid');
    sama([d.segerak.tiada, d.murid.length], [1, 4]);
  });
  uji('tukar kelas: murid kelas baharu ditambah, kelas lama kekal', () => {
    const d = p.panggil(tA, 'tukarKelas', ['3 INTAN']);
    sama([d.ruang.kelas, d.segerak.tambah, d.murid.length], [['3 INTAN'], 1, 5]);
    tolak(() => p.panggil(tA, 'tukarKelas', ['TIADA']), /tiada dalam APDM/);
  });
}

console.log('\n== Bayaran ==');
{
  const p = sedia();
  let id;
  uji('satu resit dibahagi kepada beberapa yuran dengan ID yang sama', () => {
    const d = p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', rujukan: 'RUJ123', kaedah: 'Pindahan', bank: 'BIMB', catatan: 'ok',
      item: [{ kod: 'YMA', amaun: 100 }, { kod: 'pibg_sumb', amaun: '170' }, { kod: 'TIADA', amaun: 5 }, { kod: 'DOBI', amaun: 0 }] });
    id = d.idSimpan;
    sama(d.bayaran.map((b) => [b.id, b.kp, b.kod, b.amaun, b.tarikh, b.rujukan]),
      [[id, KP1, 'YMA', 100, '2026-03-01', 'RUJ123'], [id, KP1, 'PIBG_SUMB', 170, '2026-03-01', 'RUJ123']]);
    assert.ok(/^B\d{15}$/.test(id));
    assert.ok(/AMINAH BINTI ALI <g-11111111@moe-dl.edu.my>/.test(d.bayaran[0].oleh));
  });
  uji('input tidak sah ditolak', () => {
    tolak(() => p.panggil(tA, 'simpanBayaran', { kp: '999', tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 1 }] }), /Murid tidak dijumpai/);
    tolak(() => p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [] }), /sekurang-kurangnya satu amaun/);
    tolak(() => p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '1/3/2026', item: [{ kod: 'YMA', amaun: 1 }] }), /Tarikh bayaran tidak sah/);
    tolak(() => p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 1 }], resit: { b64: Buffer.from('<script>').toString('base64') } }), /gambar \(JPG \/ PNG\) atau PDF/);
  });
  let resitId;
  uji('edit bayaran menggantikan baris lama; resit disimpan dalam folder Resit guru', () => {
    const d = p.panggil(tA, 'simpanBayaran', { id, kp: KP1, tarikh: '2026-03-02', rujukan: 'RUJ123', item: [{ kod: 'YMA', amaun: 120 }], resit: { b64: JPG_UJI } });
    sama(d.bayaran.map((b) => [b.id, b.kod, b.amaun, b.tarikh]), [[id, 'YMA', 120, '2026-03-02']]);
    resitId = d.bayaran[0].resitId;
    const fail = p.drive.fail.get(resitId), folder = p.drive.folder.get(fail.folder);
    sama([folder.nama, folder.indukId, fail.jenis, /^3 BERLIAN_ADAM BIN ZAKI_\d{8}_\d{6}\.jpg$/.test(fail.nama)], ['Resit', ruang(p, AMINAH).folder, 'image/jpeg', true]);
    tolak(() => p.panggil(tA, 'simpanBayaran', { id, kp: KP2, tarikh: '2026-03-02', item: [{ kod: 'YMA', amaun: 1 }] }), /bukan milik murid ini/);
  });
  uji('lampiran dibaca dalam app; guru lain dan ID tidak dirujuk ditolak', () => {
    const r = p.panggil(tA, 'lihatLampiran', resitId);
    sama([r.ok, r.url], [true, 'data:image/jpeg;base64,' + JPG_UJI]);
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    sama(p.panggil(tB, 'lihatLampiran', resitId), { ok: false });
    sama(p.panggil(tA, 'lihatLampiran', 'tiada-id'), { ok: false });
  });
  uji('ID fail guru lain yang ditaip ke dalam Sheet sendiri tidak boleh dibaca atau dibuang', () => {
    const shB = buku(p, BADRUL).sheets.Bayaran;
    p.panggil(tB, 'simpanBayaran', { kp: KP4, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 1 }] });
    shB.d[1][shB.d[0].indexOf('Resit ID')] = resitId;      // Badrul menaip ID resit Aminah
    const r = p.panggil(tB, 'lihatLampiran', resitId);
    sama([r.ok, r.url === undefined], [false, true]);
    const idB = p.panggil(tB, 'muatAwal').bayaran[0].id;
    p.panggil(tB, 'simpanBayaran', { id: idB, kp: KP4, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 1 }], buangResit: true });
    assert.strictEqual(p.drive.fail.get(resitId).dibuang, false);
  });
  uji('padam lembut ke Sampah dan pulih', () => {
    let d = p.panggil(tA, 'padamBayaran', id);
    sama([d.bayaran.length, d.sampah.length, !!d.sampah[0].dipadam], [0, 1, true]);
    tolak(() => p.panggil(tA, 'padamBayaran', id), /sudah berada dalam Sampah/);
    tolak(() => p.panggil(tA, 'simpanBayaran', { id, kp: KP1, tarikh: '2026-03-02', item: [{ kod: 'YMA', amaun: 1 }] }), /Sampah/);
    d = p.panggil(tA, 'pulihBayaran', id);
    sama([d.bayaran.length, d.sampah.length], [1, 0]);
    tolak(() => p.panggil(tA, 'pulihBayaran', id), /tidak berada dalam Sampah/);
  });
  uji('buang resit: fail ke tong sampah Drive', () => {
    const d = p.panggil(tA, 'simpanBayaran', { id, kp: KP1, tarikh: '2026-03-02', item: [{ kod: 'YMA', amaun: 120 }], buangResit: true });
    sama([d.bayaran[0].resitId, p.drive.fail.get(resitId).dibuang], ['', true]);
  });
  uji('log audit direkod dalam tab Log guru', () => {
    const log = buku(p, AMINAH).sheets.Log.d.slice(1).map((r) => r[2]);
    sama(log, ['SEDIA_RUANG', 'TAMBAH_BAYARAN', 'UBAH_BAYARAN', 'PADAM_BAYARAN', 'PULIH_BAYARAN', 'UBAH_BAYARAN']);
  });
  uji('No KP bermula sifar kekal teks', () => {
    p.panggil(tA, 'tukarKelas', ['3 BERLIAN', '4 BERLIAN']);
    const d = p.panggil(tA, 'simpanBayaran', { kp: '090606106666', tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 10 }] });
    assert.ok(d.bayaran.some((b) => b.kp === '090606106666'));
  });
}

console.log('\n== Surat / MC ==');
{
  const p = sedia();
  let id, fail;
  uji('rekod surat dengan dua lampiran (gambar + PDF) dalam folder Surat', () => {
    const d = p.panggil(tA, 'simpanSurat', { kp: KP2, mula: '2026-03-01', akhir: '2026-03-02', jenis: 'Sijil Cuti Sakit (MC)', catatan: 'Demam', fail: [{ b64: JPG_UJI }, { b64: PDF_UJI }] });
    id = d.idSurat; fail = d.surat[0].fail;
    sama([d.surat.length, d.surat[0].kp, d.surat[0].mula, d.surat[0].akhir, d.surat[0].jenis, fail.map((f) => f.mime)],
      [1, KP2, '2026-03-01', '2026-03-02', 'Sijil Cuti Sakit (MC)', ['image/jpeg', 'application/pdf']]);
    sama(p.drive.folder.get(p.drive.fail.get(fail[0].id).folder).nama, 'Surat');
    assert.ok(/^S\d{15}$/.test(id));
  });
  uji('lampiran surat dibaca; edit membuang satu fail dan menambah satu', () => {
    assert.strictEqual(p.panggil(tA, 'lihatLampiran', fail[1].id).url, 'data:application/pdf;base64,' + PDF_UJI);
    const d = p.panggil(tA, 'simpanSurat', { id, kp: KP2, mula: '2026-03-01', akhir: '2026-03-03', jenis: 'Surat Ibu Bapa', buang: [fail[0].id], fail: [{ b64: JPG_UJI }] });
    sama([d.surat[0].akhir, d.surat[0].jenis, d.surat[0].fail.length, p.drive.fail.get(fail[0].id).dibuang], ['2026-03-03', 'Surat Ibu Bapa', 2, true]);
  });
  uji('tarikh tidak sah dan terlalu banyak fail ditolak', () => {
    tolak(() => p.panggil(tA, 'simpanSurat', { kp: KP2, mula: '2026-03-05', akhir: '2026-03-01', jenis: 'MC' }), /Tarikh akhir mesti selepas/);
    tolak(() => p.panggil(tA, 'simpanSurat', { kp: KP2, mula: '2026-03-05', jenis: 'MC', fail: Array(7).fill({ b64: JPG_UJI }) }), /Maksimum 6 fail/);
  });
  uji('padam surat (lembut)', () => {
    const d = p.panggil(tA, 'padamSurat', id);
    sama([d.surat.length, buku(p, AMINAH).sheets.Surat.d.length], [0, 2]);
  });
}

console.log('\n== Murid ditaja: isytihar pukal dan bayaran pukal penaja (v3.16.0) ==');
{
  // 3 BERLIAN: ADAM (kadar RM 1), BALQIS (kadar RM 3), CHONG (kadar RM 1). Yuran aktif: YMA, Sumbangan PIBG 170, Kecemerlangan PIBG 250.
  const p = sedia(), KP3 = '100303103333';
  const muat = () => p.panggil(tA, 'muatAwal');
  const murid = (kp) => muat().murid.find((x) => x.kp === kp);
  const bayaran = (kp) => muat().bayaran.filter((b) => b.kp === kp).map((b) => [b.kod, b.amaun]);
  const failResit = () => [...p.drive.fail.values()].filter((f) => /^Penaja_/.test(f.nama || ''));
  let slip, id;
  uji('langkah 2, Butiran murid: mengisytihar penaja TIDAK merekod bayaran (bayar = 0, yuran menunggu penaja)', () => {
    const d = p.panggil(tA, 'simpanMurid', Object.assign({}, murid(KP1), { penaja: 'Zakat', ditaja: [] }), KP1);
    sama(['tajaan' in d, d.bayaran.length, d.murid.find((x) => x.kp === KP1).penaja], [false, 0, 'Zakat']);
    const b = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b.taja, b.belum, b.bayar, b.baki], [1, 2, 0, 1952]);     // ADAM ditaja (menunggu penaja); 698 miliknya tidak dituntut daripada penjaga
  });
  uji('langkah 2, pukal: tetapkanPenaja mengisytihar ramai murid sekali gus; hanya Penaja dan Yuran Ditaja berubah; kod tidak sah dan pendua dibuang', () => {
    const asal = murid(KP2);
    const d = p.panggil(tA, 'tetapkanPenaja', { penaja: ' Yayasan Sarawak ', ditaja: ['yma', 'PIBG_SUMB', 'TAKWUJUD', 'YMA'], kp: [KP2, KP3, '999999999999'] });
    sama([d.bilPenaja, d.bayaran.length], [2, 0]);
    sama([KP2, KP3].map((k) => { const m = d.murid.find((x) => x.kp === k); return [m.penaja, m.ditaja]; }), [['Yayasan Sarawak', ['YMA', 'PIBG_SUMB']], ['Yayasan Sarawak', ['YMA', 'PIBG_SUMB']]]);
    sama(Object.assign({}, d.murid.find((x) => x.kp === KP2), { penaja: '', ditaja: [] }), Object.assign({}, asal, { penaja: '', ditaja: [] }));
    sama(d.murid.find((x) => x.kp === KP1).penaja, 'Zakat');     // murid yang tidak ditanda tidak disentuh
    const log = p.panggil(tA, 'bacaLog', KP2)[0];
    sama([log.tindakan, log.butiran], ['UBAH_MURID', 'Penaja: - → Yayasan Sarawak; Yuran Ditaja: - → YMA,PIBG_SUMB']);
    sama(p.panggil(tA, 'tetapkanPenaja', { penaja: 'Yayasan Sarawak', ditaja: ['YMA', 'PIBG_SUMB'], kp: [KP2, KP3] }).bilPenaja, 0);     // tiada perubahan, tiada tulisan
    tolak(() => p.panggil(tA, 'tetapkanPenaja', { penaja: 'X', kp: [] }), /Tanda sekurang-kurangnya seorang murid/);
  });
  uji('langkah 4: jumlah yang tidak sepadan dengan paparan ditolak; penaja tanpa baki ditolak; tiada apa ditulis dan tiada fail disimpan', () => {
    tolak(() => p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Yayasan Sarawak', tarikh: '2026-03-01', kp: [KP2, KP3], jumlah: 1000, resit: { b64: JPG_UJI } }), /Jumlah bayaran penaja telah berubah \(kini RM 1452\.00\)/);
    tolak(() => p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Penaja Lain', tarikh: '2026-03-01', kp: [KP2, KP3] }), /Tiada baki penaja untuk direkod/);
    tolak(() => p.panggil(tA, 'simpanBayaranPenaja', { penaja: '', tarikh: '2026-03-01', kp: [KP2] }), /Pilih penaja/);
    tolak(() => p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Yayasan Sarawak', tarikh: '1 Mac', kp: [KP2] }), /Tarikh bayaran tidak sah/);
    sama([muat().bayaran.length, failResit().length], [0, 0]);
  });
  uji('langkah 4: satu slip pukal untuk ramai murid: setiap yuran yang ditaja dibayar penuh (bayar = caj, baki = 0); satu rekod setiap murid; rujukan dan slip dikongsi', () => {
    // BALQIS: YMA 834 + Sumbangan 170 = 1004. CHONG: YMA 278 + Sumbangan 170 = 448. ADAM (penaja Zakat) ditanda tetapi bukan murid penaja ini.
    const d = p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'yayasan sarawak', tarikh: '2026-03-01', rujukan: 'SLIP-YS-01', bank: 'BIMB', kp: [KP1, KP2, KP3], jumlah: 1452, resit: { b64: JPG_UJI } });
    id = d.penajaBayar.id;
    sama([d.penajaBayar.bil, d.penajaBayar.jumlah, id.length, new Set(id).size], [2, 1452, 2, 2]);
    const b = d.bayaran;
    sama(b.map((x) => [x.kp, x.id === id[[KP2, KP3].indexOf(x.kp)], x.kod, x.amaun, x.tarikh, x.kaedah, x.rujukan, x.bank, x.catatan]), [
      [KP2, true, 'YMA', 834, '2026-03-01', 'Tajaan', 'SLIP-YS-01', 'BIMB', 'Bayaran pukal penaja: yayasan sarawak'],
      [KP2, true, 'PIBG_SUMB', 170, '2026-03-01', 'Tajaan', 'SLIP-YS-01', 'BIMB', 'Bayaran pukal penaja: yayasan sarawak'],
      [KP3, true, 'YMA', 278, '2026-03-01', 'Tajaan', 'SLIP-YS-01', 'BIMB', 'Bayaran pukal penaja: yayasan sarawak'],
      [KP3, true, 'PIBG_SUMB', 170, '2026-03-01', 'Tajaan', 'SLIP-YS-01', 'BIMB', 'Bayaran pukal penaja: yayasan sarawak']]);
    slip = b[0].resitId;
    sama([new Set(b.map((x) => x.resitId)).size, failResit().length, failResit()[0].id, p.drive.fail.get(slip).folder !== undefined], [1, 1, slip, true]);     // slip disimpan SEKALI
    sama(p.panggil(tA, 'lihatLampiran', slip).url, 'data:image/jpeg;base64,' + JPG_UJI);
    // laporan: yuran yang ditaja kini dibayar penuh; Kecemerlangan PIBG (tidak ditaja) masih dituntut daripada penjaga → separa
    const L = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([L.selesai, L.taja, L.separa, L.belum, L.bayar, L.baki], [0, 1, 2, 0, 1452, 500]);
    sama(L.yuran.map((y) => [y.kod, y.siap, y.taja, y.bayar]), [['YMA', 3, 1, 1112], ['PIBG_SUMB', 3, 1, 340], ['PIBG_KEC', 1, 1, 0]]);
  });
  uji('merekod semula slip yang sama tidak menggandakan bayaran: tiada lagi baki penaja', () => {
    tolak(() => p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Yayasan Sarawak', tarikh: '2026-03-01', rujukan: 'SLIP-YS-01', kp: [KP2, KP3] }), /Tiada baki penaja untuk direkod/);
    sama(muat().bayaran.length, 4);
  });
  uji('resit bercetak menamakan penaja; log setiap murid mencatat bayaran pukal penaja', () => {
    const html = p.panggil(tA, 'resitCetak', id[0]).html;
    assert.ok(/<b>Yayasan Sarawak<\/b> \(penaja\) bagi pihak murid/.test(html) && /1,004\.00/.test(html) && /SLIP-YS-01/.test(html), html.slice(0, 500));
    const log = p.panggil(tA, 'bacaLog', KP3).find((x) => x.tindakan === 'TAMBAH_BAYARAN');
    assert.ok(log && log.butiran.indexOf(id[1] + ' · bayaran pukal penaja yayasan sarawak · YMA RM278.00, PIBG_SUMB RM170.00 · 2026-03-01 · Ruj SLIP-YS-01 · ada resit') === 0, JSON.stringify(log));
  });
  uji('yuran tertentu sahaja (kod); bayaran penjaga yang sudah ada ditolak daripada baki penaja; slip seterusnya menampung bakinya', () => {
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-02-20', item: [{ kod: 'YMA', amaun: 100 }] });     // ADAM (Zakat, semua yuran): penjaga sudah membayar 100
    const d = p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Zakat', tarikh: '2026-03-02', kp: [KP1], kod: ['yma'], jumlah: 178, catatan: 'Slip Mac' });
    sama([d.penajaBayar.jumlah, bayaran(KP1), d.bayaran.find((x) => x.id === d.penajaBayar.id[0]).catatan], [178, [['YMA', 100], ['YMA', 178]], 'Slip Mac']);
    const d2 = p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Zakat', tarikh: '2026-03-09', kp: [KP1] });
    sama([d2.penajaBayar.jumlah, bayaran(KP1).slice(2)], [420, [['PIBG_SUMB', 170], ['PIBG_KEC', 250]]]);
    sama(p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0].selesai, 1);     // ADAM: semua yuran dibayar (penjaga 100 + penaja) → selesai
  });
  uji('slip yang dikongsi tidak dibuang apabila rekod seorang murid diedit atau dipadam kekal; dibuang hanya apabila tiada rekod lain merujuknya', () => {
    p.panggil(tA, 'simpanBayaran', { id: id[1], kp: KP3, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 170 }], kaedah: 'Tajaan', buangResit: true });     // CHONG: buang lampiran
    sama([muat().bayaran.find((b) => b.id === id[1]).resitId, p.drive.fail.get(slip).dibuang], ['', false]);
    p.panggil(tA, 'simpanBayaran', { id: id[1], kp: KP3, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 170 }], kaedah: 'Tajaan', resit: { b64: JPG_UJI } });
    const sendiri = muat().bayaran.find((b) => b.id === id[1]).resitId;
    assert.ok(sendiri && sendiri !== slip);
    // lampiran sendiri CHONG diganti: fail lamanya (tidak dikongsi) dibuang seperti biasa
    p.panggil(tA, 'simpanBayaran', { id: id[1], kp: KP3, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 170 }], kaedah: 'Tajaan', resit: { b64: JPG_UJI } });
    sama([p.drive.fail.get(sendiri).dibuang, p.drive.fail.get(slip).dibuang], [true, false]);
    p.panggil(tA, 'padamBayaran', id[0]);
    p.panggil(tA, 'padamKekalBayaran', id[0]);     // rekod terakhir yang merujuk slip itu
    sama([p.drive.fail.get(slip).dibuang, bayaran(KP2)], [true, []]);
  });
  uji('buang penaja secara pukal (penaja kosong): yuran dituntut semula daripada penjaga; rekod bayaran tidak dipadam', () => {
    const d = p.panggil(tA, 'tetapkanPenaja', { penaja: '', ditaja: ['YMA'], kp: [KP1, KP3] });
    sama([d.bilPenaja, [KP1, KP3].map((k) => { const m = d.murid.find((x) => x.kp === k); return [m.penaja, m.ditaja]; }), bayaran(KP3)],
      [2, [['', []], ['', []]], [['YMA', 278], ['PIBG_SUMB', 170]]]);
  });
  uji('ramai murid dalam saat yang sama: setiap murid mendapat ID bayaran sendiri', () => {
    const q = sedia(), kp = [];
    for (let i = 0; i < 60; i++) { kp.push(String(110101100000 + i)); q.panggil(tA, 'simpanMurid', { kp: kp[i], nama: 'MURID ' + i, kelas: '3 BERLIAN', jantina: 'L' }); }
    sama(q.panggil(tA, 'tetapkanPenaja', { penaja: 'Baitulmal', ditaja: ['PIBG_SUMB'], kp }).bilPenaja, 60);
    const d = q.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Baitulmal', tarikh: '2026-03-02', kp, jumlah: 60 * 170 });
    sama([d.penajaBayar.bil, d.penajaBayar.jumlah, new Set(d.penajaBayar.id).size, new Set(d.bayaran.map((b) => b.id)).size, d.bayaran.length], [60, 10200, 60, 60, 60]);
  });
  uji('akses: fungsi dalaman tidak boleh dipanggil; guru tanpa ruang ditolak; arkib baca sahaja', () => {
    tolak(() => p.panggil(tA, 'resitDikongsi_', slip, ''), /Fungsi tidak dikenali/);
    tolak(() => p.panggil(tB, 'tetapkanPenaja', { penaja: 'Zakat', kp: [KP2] }), /PERLU_SEDIA/);
    tolak(() => p.panggil(tB, 'simpanBayaranPenaja', { penaja: 'Zakat', tarikh: '2026-03-01', kp: [KP2] }), /PERLU_SEDIA/);
    const badan = (fn, args) => JSON.stringify({ fn, args, idToken: tA, tahun: '2025' });
    assert.ok(/ARKIB/.test(JSON.parse(p.doPostMentah(badan('tetapkanPenaja', [{ penaja: 'Zakat', kp: [KP2] }]))).error));
    assert.ok(/ARKIB/.test(JSON.parse(p.doPostMentah(badan('simpanBayaranPenaja', [{ penaja: 'Zakat', tarikh: '2026-03-01', kp: [KP2] }]))).error));
  });
}

console.log('\n== Kunci guru kelas: senarai daripada tab MENTOR, padanan nama (v3.18.0) ==');
{
  // APDM: 3 BERLIAN (3 murid), 3 INTAN (1), 4 BERLIAN (1). UsersGuru: AMINAH (dua emel), BADRUL, IBRAHIM (admin).
  // Tab MENTOR: nama kelas boleh membawa "(DLP)"; nama guru ditulis dengan huruf, ruang dan tanda baca yang berlainan.
  const MENTOR = [['3B', '3 BERLIAN (DLP)', 'AMINAH', 'aminah  binti ali'], ['3I', '3 INTAN', 'BADRUL', 'BADRUL BIN HASSAN.'], ['4B', '4 BERLIAN', 'ZUL', 'ZULKIFLI BIN RAHMAT']];
  // tahun senarai ditetapkan 2026 (tahun yang dibuka dalam ujian ini) supaya kunci berkuat kuasa; lalai sebenar ialah 2027 (ujian berasingan di bawah)
  const kunci = (p, v) => p.panggil(tAdmin, 'simpanTetapanAdmin', { kunciGuru: v, tahunGuru: '2026' });
  const kelasApdm = (d) => d.kelasApdm.map((k) => [k.nama, k.guru || '', k.bukan || 0]);
  uji('kunci mati (lalai): pendaftaran seperti biasa; guru tanpa rekod melihat kelas yang sudah ada guru kelas, BILANGAN murid sahaja', () => {
    const p = sedia();
    isiMentor(p, MENTOR);
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', rujukan: 'RUJ555', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 170 }, { kod: 'PIBG_KEC', amaun: 250 }] });
    const d = p.panggil(tB, 'muatAwal');
    sama([d.sedia, d.kunciGuru, d.ralatGuruKelas, kelasApdm(d)], [false, false, '', [['3 BERLIAN', 'AMINAH BINTI ALI', 0], ['3 INTAN', '', 0], ['4 BERLIAN', '', 0]]]);
    sama(d.kelasBerguru, [{ kelas: '3 BERLIAN', guru: 'AMINAH BINTI ALI', murid: 3, selesai: 1, masa: '2026-03-02 10:00',
      yuran: [{ nama: 'Yuran Makan Asrama (YMA)', siap: 1 }, { nama: 'Sumbangan PIBG', siap: 1 }, { nama: 'Kecemerlangan PIBG', siap: 1 }] }]);
    const teks = JSON.stringify(d.kelasBerguru);
    ['ADAM', 'BALQIS', KP1, 'RUJ555', '698', '278', 'bayar', 'baki', AMINAH, 'spreadsheets'].forEach((x) => assert.ok(teks.indexOf(x) < 0, 'kelasBerguru mengandungi ' + x));
    sama(p.panggil(tB, 'sediaRuang', { kelas: ['4 BERLIAN'] }).ruang.kelas, ['4 BERLIAN']);     // kunci mati: mana-mana guru masih boleh mendaftar
  });
  uji('hanya admin menghidupkan kunci; kad admin: guru kelas setiap kelas daripada tab MENTOR, padanan nama, kelas tanpa padanan ditanda', () => {
    const p = sedia();
    isiMentor(p, MENTOR);
    tolak(() => p.panggil(tA, 'simpanTetapanAdmin', { kunciGuru: true }), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tB, 'tetapanAdmin', true), /^AKSES_DITOLAK/);
    const g = kunci(p, true).guruKelas;
    sama([g.kunci, g.tahun, g.ralat, g.emelPelayan], [true, 2026, '', EMEL_PELAYAN]);
    sama(g.kelas, [
      { nama: '3 BERLIAN', bil: 3, guru: 'aminah binti ali', padan: true, direkod: 'AMINAH BINTI ALI', beza: false },
      { nama: '3 INTAN', bil: 1, guru: 'BADRUL BIN HASSAN.', padan: true, direkod: '', beza: false },
      { nama: '4 BERLIAN', bil: 1, guru: 'ZULKIFLI BIN RAHMAT', padan: false, direkod: '', beza: false }]);
    sama(kunci(p, false).guruKelas.kunci, false);
  });
  uji('kunci hidup: guru hanya boleh mendaftar kelas yang dia guru kelasnya; guru lain dan kelas tanpa padanan ditolak oleh pelayan', () => {
    const p = sedia();
    isiMentor(p, MENTOR);
    kunci(p, true);
    const d = p.panggil(tB, 'muatAwal');
    sama([d.kunciGuru, d.ralatGuruKelas, kelasApdm(d)], [true, '', [['3 BERLIAN', 'AMINAH BINTI ALI', 1], ['3 INTAN', '', 0], ['4 BERLIAN', '', 1]]]);
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }), /^BUKAN_GURU_KELAS: Anda tidak disenaraikan sebagai guru kelas 3 BERLIAN/);
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['4 BERLIAN'] }), /^BUKAN_GURU_KELAS/);     // gurunya tiada dalam UsersGuru: tiada sesiapa boleh mendaftar
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN', '4 BERLIAN'] }), /^BUKAN_GURU_KELAS: Anda tidak disenaraikan sebagai guru kelas 4 BERLIAN/);
    tolak(() => p.panggil(tAdmin, 'sediaRuang', { kelas: ['4 BERLIAN'] }), /^BUKAN_GURU_KELAS/);     // admin juga tertakluk kepada senarai
    assert.strictEqual(p.props.get('KL_E_' + BADRUL), undefined);     // tiada ruang, Sheet atau folder dicipta oleh percubaan yang ditolak
    sama(p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] }).ruang.kelas, ['3 INTAN']);
    // emel kedua guru kelas (baris UsersGuru yang sama) dikenali sebagai guru kelas yang sama
    sama(p.panggil(tA2, 'senaraiKelas', '2026').kelas.map((k) => [k.nama, k.bukan || 0]), [['3 BERLIAN', 0], ['3 INTAN', 1], ['4 BERLIAN', 1]]);
  });
  uji('rekod sedia ada tidak dikunci: guru yang sudah mendaftar kelas lain masih membuka rekodnya dan boleh mengekalkannya; kelas BAHARU mesti kelasnya; admin nampak "direkod oleh guru lain"', () => {
    const p = sedia();
    p.panggil(tB, 'sediaRuang', { kelas: ['4 BERLIAN'] });     // sebelum kunci: Badrul terlanjur mendaftar 4 BERLIAN
    isiMentor(p, [['3B', '3 BERLIAN', 'AMINAH', 'AMINAH BINTI ALI'], ['3I', '3 INTAN', 'BADRUL', 'BADRUL BIN HASSAN'], ['4B', '4 BERLIAN', 'AMINAH', 'AMINAH BINTI ALI']]);
    const g = kunci(p, true).guruKelas;
    sama(g.kelas.map((k) => [k.nama, k.padan, k.direkod, k.beza]), [['3 BERLIAN', true, 'AMINAH BINTI ALI', false], ['3 INTAN', true, '', false], ['4 BERLIAN', true, 'BADRUL BIN HASSAN', true]]);
    const d = p.panggil(tB, 'muatAwal');
    sama([d.sedia, d.ruang.kelas, d.murid.length], [true, ['4 BERLIAN'], 1]);
    sama(p.panggil(tB, 'tukarKelas', ['4 BERLIAN']).ruang.kelas, ['4 BERLIAN']);     // kelas sedia ada dikekalkan
    tolak(() => p.panggil(tA, 'tukarKelas', ['3 BERLIAN', '3 INTAN']), /^BUKAN_GURU_KELAS: Anda tidak disenaraikan sebagai guru kelas 3 INTAN/);
    sama(p.panggil(tB, 'tukarKelas', ['4 BERLIAN', '3 INTAN']).ruang.kelas, ['4 BERLIAN', '3 INTAN']);     // 3 INTAN memang kelasnya
    // Tahun baharu: kelas tahun baharu mesti kelasnya menurut tab MENTOR (tiada kelas "dikekalkan")
    p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027', tahunGuru: '2027' });     // tab MENTOR kini senarai 2027
    const ssLama = ruang(p, BADRUL).ss;
    tolak(() => p.panggil(tB, 'mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] }), /^BUKAN_GURU_KELAS/);
    sama([ruang(p, BADRUL).ss, p.panggil(tB, 'senaraiKelas', '2027').kelas.map((k) => [k.nama, k.bukan || 0])], [ssLama, [['3 BERLIAN', 1], ['3 INTAN', 0], ['4 BERLIAN', 1]]]);
  });
  uji('senarai tab MENTOR untuk SATU tahun persekolahan (lalai 2027): kunci hidup tidak menyentuh pendaftaran 2026; berkuat kuasa apabila 2027 dibuka dan dimulakan', () => {
    const p = sedia();
    isiMentor(p, MENTOR);
    const g = p.panggil(tAdmin, 'simpanTetapanAdmin', { kunciGuru: true }).guruKelas;
    sama([g.kunci, g.tahun, g.kelas.map((k) => [k.direkod, k.beza])], [true, 2027, [['', false], ['', false], ['', false]]]);     // rekod 2026 tidak dibandingkan dengan senarai 2027
    // tahun yang dibuka masih 2026: tiada apa yang dikunci walaupun kunci hidup
    const d = p.panggil(tB, 'muatAwal');
    sama([d.kunciGuru, d.ralatGuruKelas, d.kelasApdm.some((k) => k.bukan)], [false, '', false]);
    sama(p.panggil(tB, 'sediaRuang', { kelas: ['4 BERLIAN'] }).ruang.kelas, ['4 BERLIAN']);     // bukan kelasnya dalam senarai 2027, tetapi ini pendaftaran 2026
    sama(p.panggil(tB, 'tukarKelas', ['4 BERLIAN', '3 INTAN']).ruang.kelas, ['4 BERLIAN', '3 INTAN']);
    sama([p.panggil(tB, 'senaraiKelas', '2026').kunciGuru, p.panggil(tB, 'senaraiKelas', '2026').kelas.some((k) => k.bukan)], [false, false]);
    // admin membuka 2027: Mula tahun 2027 dikunci kepada guru kelas 2027
    p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027' });
    const s = p.panggil(tB, 'senaraiKelas', '2027');
    sama([s.kunciGuru, s.kelas.map((k) => [k.nama, k.bukan || 0])], [true, [['3 BERLIAN', 1], ['3 INTAN', 0], ['4 BERLIAN', 1]]]);
    tolak(() => p.panggil(tB, 'mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] }), /^BUKAN_GURU_KELAS/);
    sama(p.panggil(tB, 'mulaTahunBaharu', { tahun: '2027', kelas: ['3 INTAN'] }).tetapan.tahun, '2027');
    // guru yang baru mula selepas 2027 dibuka mendaftar bagi 2027, jadi tertakluk kepada senarai
    sama(p.panggil(tAdmin, 'muatAwal').kunciGuru, true);
    tolak(() => p.panggil(tAdmin, 'sediaRuang', { kelas: ['4 BERLIAN'] }), /^BUKAN_GURU_KELAS/);
    // rekod 2026 guru lain tidak dikunci: masih dibuka, dan Tukar kelas bagi rekod 2026 tidak tertakluk kepada senarai 2027
    sama(p.panggil(tA, 'tukarKelas', ['3 BERLIAN', '4 BERLIAN']).ruang.kelas, ['3 BERLIAN', '4 BERLIAN']);
    sama(p.panggil(tAdmin, 'tetapanAdmin').guruKelas.kelas.map((k) => [k.nama, k.direkod]), [['3 BERLIAN', ''], ['3 INTAN', 'BADRUL BIN HASSAN'], ['4 BERLIAN', '']]);     // hanya rekod 2027
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { tahunGuru: '2030' }), /Tahun senarai guru kelas mesti antara 2026 dan 2027/);
    tolak(() => p.panggil(tA, 'simpanTetapanAdmin', { tahunGuru: '2026' }), /^AKSES_DITOLAK/);
  });
  uji('tab MENTOR tidak dapat dibaca atau tanpa lajur yang diperlukan semasa kunci hidup: tiada sesiapa boleh mendaftar, dengan ralat yang jelas kepada admin', () => {
    const p = sedia();
    kunci(p, true);     // Sheet senarai guru kelas belum dikongsi kepada akaun deploy
    const d = p.panggil(tB, 'muatAwal');
    assert.ok(d.kunciGuru && /permission/.test(d.ralatGuruKelas) && d.kelasApdm.every((k) => k.bukan === 1), JSON.stringify([d.ralatGuruKelas, d.kelasApdm]));
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] }), /^BUKAN_GURU_KELAS/);
    assert.ok(/permission/.test(p.panggil(tAdmin, 'tetapanAdmin', true).guruKelas.ralat));
    isiMentor(p, MENTOR);
    p.buku.get(ID_MENTOR).sheets.MENTOR.d[0] = ['KELAS', 'KELAS PENUH', 'GURU', 'NAMA'];     // tajuk lajur ditukar
    assert.ok(/Lajur "NAMA KELAS" dan "NAMA PENUH" tidak dijumpai/.test(p.panggil(tAdmin, 'tetapanAdmin', true).guruKelas.ralat));
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] }), /^BUKAN_GURU_KELAS/);
    isiMentor(p, MENTOR);
    sama(p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] }).ruang.kelas, ['3 INTAN']);
  });
  uji('padanan nama sahaja: dua guru bernama sama atau guru bertanda TPS = tiada padanan; perubahan tab MENTOR sampai selepas Muat semula', () => {
    const p = sedia();
    isiMentor(p, MENTOR);
    kunci(p, true);
    p.ssGuru.sheets.UsersGuru.d.push([4, 'Badrul bin Hassan', 'g-77777777@moe-dl.edu.my', '', '']); p.cache.clear();     // dua guru dengan nama yang sama
    sama(p.panggil(tAdmin, 'tetapanAdmin').guruKelas.kelas.map((k) => [k.nama, k.padan]), [['3 BERLIAN', true], ['3 INTAN', false], ['4 BERLIAN', false]]);
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] }), /^BUKAN_GURU_KELAS/);
    p.ssGuru.sheets.UsersGuru.d.pop(); p.cache.clear();
    sama(p.panggil(tAdmin, 'tetapanAdmin').guruKelas.kelas[1].padan, true);     // tab MENTOR dibaca dan disimpan dalam cache
    // guru kelas 4 BERLIAN ditukar dalam tab MENTOR: masih nilai lama (cache 10 minit) sehingga admin menekan Muat semula
    p.buku.get(ID_MENTOR).sheets.MENTOR.d[3][3] = 'BADRUL BIN HASSAN';
    sama(p.panggil(tAdmin, 'tetapanAdmin').guruKelas.kelas[2].padan, false);
    sama(p.panggil(tAdmin, 'tetapanAdmin', true).guruKelas.kelas.map((k) => [k.nama, k.guru, k.padan])[2], ['4 BERLIAN', 'BADRUL BIN HASSAN', true]);
    sama(p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN', '4 BERLIAN'] }).ruang.kelas, ['3 INTAN', '4 BERLIAN']);
    // guru bertanda TPS: bukan lagi guru kelas (dan memang tidak boleh log masuk)
    const q = sedia();
    isiMentor(q, MENTOR);
    q.ssGuru.sheets.UsersGuru.d[2][1] = 'BADRUL BIN HASSAN (TPS)'; q.cache.clear();
    sama(kunci(q, true).guruKelas.kelas[1].padan, false);
  });
  uji('fungsi dalaman kunci guru kelas tidak boleh dipanggil; kelasBerguru tidak menyenaraikan ruang guru yang sudah tiada', () => {
    const p = sedia();
    ['mentor_', 'guruKelasPeta_', 'kelasGuru_', 'wajibGuruKelas_', 'ringkasKelasGuru_', 'guruKelasKlien_', 'kunciGuru_'].forEach((f) => tolak(() => p.panggil(tA, f), /Fungsi tidak dikenali/));
    p.ssGuru.sheets.UsersGuru.d.splice(1, 1); p.cache.clear();     // Aminah dibuang daripada UsersGuru
    sama(p.panggil(tB, 'muatAwal').kelasBerguru, []);
  });
}

console.log('\n== Murid, yuran & tetapan ==');
{
  const p = sedia();
  uji('kemas kini murid: penaja, kadar manual, telefon', () => {
    const asal = p.panggil(tA, 'muatAwal').murid.find((m) => m.kp === KP1);
    const d = p.panggil(tA, 'simpanMurid', Object.assign({}, asal, { penaja: 'Zakat', ditaja: ['YMA'], kadarManual: 2, tel: '0111222333', rumah: 'merah', catatan: 'yatim' }), KP1);
    const m = d.murid.find((x) => x.kp === KP1);
    sama([m.penaja, m.ditaja, m.kadarManual, m.tel, m.catatan, d.kpSimpan], ['Zakat', ['YMA'], 2, '0111222333', 'yatim', KP1]);
  });
  uji('tambah murid manual; No KP berulang ditolak', () => {
    const d = p.panggil(tA, 'simpanMurid', { kp: '100909-10-9999', nama: 'hana binti idris', kelas: '3 BERLIAN', jantina: 'p' });
    const m = d.murid.find((x) => x.kp === '100909109999');
    sama([m.nama, m.jantina], ['HANA BINTI IDRIS', 'P']);
    tolak(() => p.panggil(tA, 'simpanMurid', { kp: KP2, nama: 'X', kelas: '3 BERLIAN' }), /sudah wujud/);
    tolak(() => p.panggil(tA, 'simpanMurid', { kp: '', nama: 'X', kelas: '3 BERLIAN' }), /kad pengenalan diperlukan/);
  });
  uji('padam murid: dibenarkan tanpa rekod, ditolak jika ada bayaran', () => {
    const d = p.panggil(tA, 'padamMurid', '100909109999');
    assert.strictEqual(d.murid.length, 3);
    p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 10 }] });
    tolak(() => p.panggil(tA, 'padamMurid', KP2), /ada rekod bayaran/);
  });
  uji('simpan jenis yuran; yuran yang ada bayaran tidak boleh dibuang', () => {
    const y = p.panggil(tA, 'muatAwal').yuran;
    y[3].aktif = true; y[3].amaunL = 200;
    y.push({ kod: 'koperasi', nama: 'Koperasi', amaunL: 30, amaunP: 30, ikutKadar: false, aktif: true, bank: 'BIMB', akaun: '1201-2345', namaAkaun: 'KOOP' });
    const d = p.panggil(tA, 'simpanYuran', y);
    sama(d.yuran.map((x) => [x.kod, x.amaunL, x.aktif]), [['YMA', 0, true], ['PIBG_SUMB', 170, true], ['PIBG_KEC', 250, true], ['DOBI', 200, true], ['KOPERASI', 30, true]]);
    assert.strictEqual(d.yuran[4].akaun, '1201-2345');
    tolak(() => p.panggil(tA, 'simpanYuran', d.yuran.slice(1)), /YMA ada rekod bayaran/);
    tolak(() => p.panggil(tA, 'simpanYuran', [{ kod: 'a b', nama: 'x' }]), /tidak sah/);
  });
  uji('simpan tetapan kadar dan arahan', () => {
    const d = p.panggil(tA, 'simpanTetapan', { namaSekolah: 'SM Sains Kuala Selangor', tahun: '2026', had: 4500, kadarRendah: 1.5, kadarBiasa: 3.5, arahan: 'Bayar sebelum 30 Mac' });
    sama([d.tetapan.had, d.tetapan.kadarRendah, d.tetapan.kadarBiasa, d.tetapan.arahan, d.tetapan.tahun], [4500, 1.5, 3.5, 'Bayar sebelum 30 Mac', '2026']);
    tolak(() => p.panggil(tA, 'simpanTetapan', { tahun: 'abc' }), /Tahun tidak sah/);
  });
  uji('kiraan yuran: kadar ikut pendapatan, kadar manual, ambilan, jantina, penaja', () => {
    const t = { had: 5000, kadarRendah: 1, kadarBiasa: 3, ambilan: [{ id: 'A2', hari: 150 }] };
    const yma = { kod: 'YMA', ikutKadar: true, hari: 278 }, dobi = { kod: 'DOBI', ikutKadar: false, amaunL: 180, amaunP: 220 };
    const kira = (m, y) => p.nilai('caj_(' + JSON.stringify(Object.assign({ kadarManual: '', pendBapa: '', pendIbu: '', hariManual: '', ambilan: '', jantina: 'L', penaja: '', ditaja: [] }, m)) + ',' + JSON.stringify(y) + ',' + JSON.stringify(t) + ')');
    sama([kira({ pendBapa: 2000, pendIbu: 1500 }, yma), kira({ pendBapa: 4000, pendIbu: 3000 }, yma), kira({ pendBapa: 9000, kadarManual: 2 }, yma),
      kira({ pendBapa: 9000, ambilan: 'A2' }, yma), kira({ pendBapa: 9000, ambilan: 'A2', hariManual: 10 }, yma), kira({ jantina: 'P' }, dobi), kira({}, dobi)],
      [278, 834, 556, 450, 30, 220, 180]);
    sama([p.nilai('ditaja_({penaja:"Zakat",ditaja:[]},"YMA")'), p.nilai('ditaja_({penaja:"Zakat",ditaja:["DOBI"]},"YMA")'), p.nilai('ditaja_({penaja:"",ditaja:["YMA"]},"YMA")')], [true, false, false]);
  });
}

console.log('\n== Import Kelasku lama ==');
{
  const p = sedia();
  const lama = isiLama(p, AMINAH);
  const url = 'https://docs.google.com/spreadsheets/d/' + lama.getId() + '/edit#gid=0';
  uji('Sheet belum dikongsi: arahan kongsi kepada emel pelayan', () => {
    lama.tiadaAkses = true;
    tolak(() => p.panggil(tA, 'semakLama', url), new RegExp('TIADA_KONGSI.*' + EMEL_PELAYAN));
    lama.tiadaAkses = false;
    tolak(() => p.panggil(tA, 'semakLama', 'bukan pautan'), /tidak sah/);
  });
  uji('semak: kelas, bilangan murid dan bayaran', () => {
    const s = p.panggil(tA, 'semakLama', url);
    sama(s, { nama: 'Kelasku — SMS Kuala Selangor', kelas: [{ nama: '3 BERLIAN', bil: 3, bayaran: 2, saya: true }, { nama: '3 NILAM', bil: 1, bayaran: 1, saya: false }], bayaran: 3, surat: 1 });
  });
  uji('guru lain tidak boleh mengimport Sheet lama guru ini, atau ruang guru lain', () => {
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    tolak(() => p.panggil(tB, 'semakLama', url), /AKSES_DITOLAK.*tiada akses/);
    tolak(() => p.panggil(tB, 'importLama', 'https://docs.google.com/spreadsheets/d/' + ruang(p, AMINAH).ss + '/edit', ['3 BERLIAN']), /AKSES_DITOLAK.*ruang Kelasku guru lain/);
    tolak(() => p.panggil(tA, 'semakLama', ruang(p, AMINAH).ss), /baharu anda sendiri/);
  });
  let d;
  uji('import: murid digabung ikut No KP, nilai lama mengatasi, kelas lain tidak dibawa', () => {
    tolak(() => p.panggil(tA, 'importLama', url, []), /Pilih sekurang-kurangnya satu kelas/);
    d = p.panggil(tA, 'importLama', url, ['3 BERLIAN']);
    sama(d.hasilImport, { murid: 1, muridKemas: 2, yuran: 2, bayaran: 2, surat: 1, lampiran: 2, lampiranTertinggal: 0 });
    const m = (kp) => d.murid.find((x) => x.kp === kp);
    sama([d.murid.length, m(KP1).penaja, m(KP1).ditaja, m(KP1).rumah, m(KP1).catatan, m(KP1).namaBapa, m(KP2).kadarManual, m('080909109999').nama, !!m('070707107777')],
      [4, 'ZAKAT', ['YMA'], 'MERAH', 'Anak yatim', 'ZAKI BIN OMAR', 2, 'ZUL BIN LAMA', false]);
  });
  uji('yuran lama menggantikan kod sama; yuran lain kekal; tetapan lama dibawa (kecuali nama sekolah)', () => {
    const y = (k) => d.yuran.find((x) => x.kod === k);
    sama([d.yuran.map((x) => x.kod), y('YMA').hari, y('YMA').akaun, y('KOPERASI').amaunL], [['YMA', 'KOPERASI', 'PIBG_SUMB', 'PIBG_KEC', 'DOBI'], 200, '1201 2345', 30]);
    sama([d.tetapan.had, d.tetapan.namaSekolah, d.tetapan.ambilan], [4000, 'SM Sains Kuala Selangor', [{ id: 'A2', nama: 'Ambilan 2', hari: 150 }]]);
  });
  uji('bayaran, sampah dan surat lama dibawa dengan ID asal', () => {
    sama(d.bayaran.map((b) => [b.id, b.kod, b.amaun, b.tarikh, b.rujukan]), [['B260210101010001', 'YMA', 100, '2026-02-10', 'RUJ001'], ['B260210101010001', 'KOPERASI', 30, '2026-02-10', 'RUJ001']]);
    sama([d.sampah.map((b) => b.id), d.surat.map((s) => [s.id, s.mula, s.akhir, s.fail[0].id])], [['B260211101010002'], [['S260215101010001', '2026-02-15', '2026-02-16', 'mc-lama-1']]]);
  });
  uji('lampiran lama dibaca daripada ResitData; lampiran kelas lain tidak disalin', () => {
    sama([p.panggil(tA, 'lihatLampiran', 'resit-lama-1').url, p.panggil(tA, 'lihatLampiran', 'mc-lama-1').url], ['data:image/jpeg;base64,' + JPG_UJI, 'data:image/jpeg;base64,' + JPG_UJI]);
    const rd = buku(p, AMINAH).sheets.ResitData.d.slice(1).map((r) => r[0]);
    sama(rd, ['resit-lama-1', 'resit-lama-1', 'mc-lama-1']);
  });
  uji('import kali kedua tidak menghasilkan pendua', () => {
    const d2 = p.panggil(tA, 'importLama', url, ['3 BERLIAN']);
    sama([d2.hasilImport.murid, d2.hasilImport.bayaran, d2.hasilImport.surat, d2.hasilImport.lampiran, d2.bayaran.length, d2.surat.length, d2.murid.length], [0, 0, 0, 0, 2, 1, 4]);
    assert.strictEqual(buku(p, AMINAH).sheets.ResitData.d.length, 4);
  });
  uji('Sheet lama tidak diubah', () => {
    sama([lama.sheets.Murid.d.length, lama.sheets.Bayaran.d.length, lama.sheets.ResitData.d.length], [5, 5, 5]);
  });
  uji('kelas yang diimport ditambah ke kelas guru', () => {
    const d3 = p.panggil(tA, 'importLama', url, ['3 NILAM']);
    sama([d3.ruang.kelas, d3.hasilImport.murid, d3.hasilImport.bayaran, d3.hasilImport.lampiran], [['3 BERLIAN', '3 NILAM'], 1, 1, 1]);
  });
}

console.log('\n== Admin ==');
{
  const p = sedia();
  uji('senarai ruang untuk admin sahaja', () => {
    tolak(() => p.panggil(tA, 'senaraiRuang'), /AKSES_DITOLAK/);
    const s = p.panggil(tAdmin, 'senaraiRuang');
    sama([s.length, s[0].nama, s[0].kelas, /spreadsheets\/d\//.test(s[0].ssUrl)], [1, 'AMINAH BINTI ALI', ['3 BERLIAN'], true]);
  });
  uji('admin sendiri ialah guru biasa dalam ruangnya (tidak nampak rekod guru lain)', () => {
    const d = p.panggil(tAdmin, 'sediaRuang', { kelas: ['3 INTAN'] });
    sama([d.murid.length, d.bayaran.length, d.saya.admin], [1, 0, true]);
  });
  uji('kelaskuUji melaporkan keadaan', () => {
    const u = p.nilai('kelaskuUji()');
    sama([u.guru, u.akaun, u.ralatApdm, u.ruang, u.drive], [3, EMEL_PELAYAN, '', 2, 'ok']);
  });
  uji('tiada formula ditulis ke Sheet', () => {
    const d = p.panggil(tA, 'simpanMurid', { kp: '100808108888', nama: '=HYPERLINK("x")', kelas: '3 BERLIAN', catatan: '+SUM(1)' });
    sama([d.murid.find((m) => m.kp === '100808108888').nama, d.murid.find((m) => m.kp === '100808108888').catatan], ['=HYPERLINK("X")', '+SUM(1)']);     // tiruan melontar ralat jika formula ditulis
  });
}

console.log('\n== Laporan yuran semua kelas (admin MyKUSESS) ==');
{
  const KP3 = '100303103333';
  /** Aminah (3 BERLIAN, 3 murid) dan Badrul (3 INTAN, 1 murid) sudah ada ruang; 4 BERLIAN belum. */
  function dua() { const p = sedia(); p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] }); return p; }
  const y0 = (kod, nama, baki) => ({ kod, nama, siap: 0, taja: 0, separa: 0, belum: 3, bayar: 0, baki });
  // yuran ikut kadar harian membawa pecahan `kadar`: BALQIS (pendapatan 7000) RM 3; ADAM (3500) dan CHONG (tiada) RM 1
  const YURAN0 = [Object.assign(y0('YMA', 'Yuran Makan Asrama (YMA)', 1390), { kadar: [{ k: 3, murid: 1, bil: 0, bayar: 0 }, { k: 1, murid: 2, bil: 0, bayar: 0 }] }),
    y0('PIBG_SUMB', 'Sumbangan PIBG', 510), y0('PIBG_KEC', 'Kecemerlangan PIBG', 750)];
  const ADMIN_DELIMA = 'g-03355699@moe-dl.edu.my', tAdminD = tokenUji(ADMIN_DELIMA);
  const majuJam = (p, saat) => { const d = new Date(Date.parse(p.jam.replace(' ', 'T') + '+08:00') + saat * 1000 + 8 * 3600000); p.jam = d.toISOString().slice(0, 19).replace('T', ' '); };
  const isiSemua = (p) => JSON.stringify([...p.buku.values()].map((ss) => Object.keys(ss.sheets).sort().map((n) => [n, ss.sheets[n].d])));
  uji('hanya admin MyKUSESS: guru lain, akaun luar dan permintaan tanpa token ditolak', () => {
    const p = dua();
    tolak(() => p.panggil(tA, 'laporanYuran'), /^AKSES_DITOLAK: Hanya admin MyKUSESS atau guru yang dibenarkan admin boleh melihat laporan semua kelas/);
    tolak(() => p.panggil(tB, 'laporanYuran', true), /^AKSES_DITOLAK/);
    tolak(() => p.panggil('', 'laporanYuran'), /SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji('g-99999999@moe-dl.edu.my'), 'laporanYuran'), /TIADA_AKSES/);
    ['ringkasYuran_', 'simpanLaporan_', 'kiraLaporanRuang_', 'gunaRuang_', 'tetapanAdminMentah_', 'bolehLapor_', 'yuranLalai_'].forEach((f) => tolak(() => p.panggil(tAdmin, f), /Fungsi tidak dikenali/));
    sama([p.panggil(tA, 'muatAwal').saya.admin, p.panggil(tA, 'muatAwal').saya.pelapor], [false, false]);
  });
  uji('satu baris bagi setiap kelas setiap ruang, dengan bilangan mengikut status; kelas APDM tanpa ruang disenaraikan; admin tidak perlu ada ruang sendiri', () => {
    const p = dua(), L = p.panggil(tAdmin, 'laporanYuran');
    sama([L.kini, L.tertunda, L.ralatApdm, L.tiadaRuang], ['2026-03-02 10:00:00', 0, '', [{ kelas: '4 BERLIAN', murid: 1 }]]);
    sama(L.ruang.map((r) => [r.guru, r.kelas, r.tahun, r.masa, r.ralat, r.menunggu]),
      [['AMINAH BINTI ALI', ['3 BERLIAN'], '2026', '2026-03-02 10:00', '', false], ['BADRUL BIN HASSAN', ['3 INTAN'], '2026', '2026-03-02 10:00', '', false]]);
    sama(L.ruang[0].baris, [{ kelas: '3 BERLIAN', murid: 3, selesai: 0, taja: 0, separa: 0, belum: 3, bayar: 0, baki: 2650, yuran: YURAN0 }]);
    sama(L.ruang[1].baris.map((b) => [b.kelas, b.murid, b.belum]), [['3 INTAN', 1, 1]]);
    assert.strictEqual(p.props.get('KL_E_' + ADMIN), undefined);
  });
  uji('AGREGAT SAHAJA: tiada nama murid, No. KP, rujukan resit, caj seorang murid, emel guru atau pautan Sheet dalam jawapan', () => {
    const p = dua();
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', rujukan: 'RUJ777', item: [{ kod: 'YMA', amaun: 60 }] });
    p.panggil(tA, 'simpanBayaran', { kp: KP3, tarikh: '2026-03-01', rujukan: 'RUJ888', item: [{ kod: 'YMA', amaun: 45.25 }] });     // ADAM dan CHONG: kumpulan kadar RM 1 yang sama
    const L = p.panggil(tAdmin, 'laporanYuran'), teks = JSON.stringify(Object.assign({}, L, { ruang: L.ruang.map((r) => Object.assign({}, r, { id: '' })) }));     // id ruang rawak dikecualikan
    ['ADAM', 'BALQIS', 'CHONG', KP1, KP2, KP3, 'RUJ777', 'RUJ888', '45.25', '698', AMINAH, 'spreadsheets', 'folders', ruang(p, AMINAH).ss].forEach((x) => assert.ok(teks.indexOf(x) < 0, 'jawapan mengandungi ' + x));
    sama(Object.keys(L.ruang[0]).sort(), ['aktif', 'baris', 'dicipta', 'guna', 'guru', 'id', 'kelas', 'masa', 'menunggu', 'rakan', 'ralat', 'tahun']);
    sama(Object.keys(L).sort(), ['jumlahGuru', 'kini', 'ralatApdm', 'ruang', 'sejak', 'tertunda', 'tiadaRuang']);
    assert.strictEqual(L.ruang[0].baris[0].bayar, 105.25);                         // jumlah kelas sahaja
    sama(L.ruang[0].baris[0].yuran[0].kadar, [{ k: 3, murid: 1, bil: 0, bayar: 0 }, { k: 1, murid: 2, bil: 2, bayar: 105.25 }]);     // pecahan kadar: bilangan dan jumlah kumpulan sahaja
  });
  uji('jumlah kutipan dan tertunggak (RM) bagi setiap kelas dan setiap jenis yuran; pecahan murid setiap yuran: selesai, ditaja, separa, belum', () => {
    const p = dua();
    // ADAM: YMA penuh (278) + PIBG_SUMB separa (70). BALQIS: YMA separa (500). CHONG: YMA ditaja.
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 70 }] });
    p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-02', item: [{ kod: 'YMA', amaun: 500 }] });
    const m = p.panggil(tA, 'muatAwal').murid.find((x) => x.kp === KP3);
    const d = p.panggil(tA, 'simpanMurid', Object.assign({}, m, { penaja: 'Zakat', ditaja: ['YMA'] }), m.kp);
    // CHONG diisytihar ditaja (YMA): tiada bayaran direkod; YMA-nya tidak dituntut daripada penjaga dan menunggu penaja
    const b = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b.murid, b.selesai, b.taja, b.separa, b.belum, b.bayar, b.baki], [3, 0, 0, 2, 1, 848, 1524]);
    sama(b.yuran, [
      { kod: 'YMA', nama: 'Yuran Makan Asrama (YMA)', siap: 2, taja: 1, separa: 1, belum: 0, bayar: 778, baki: 334,
        kadar: [{ k: 3, murid: 1, bil: 1, bayar: 500 }, { k: 1, murid: 2, bil: 1, bayar: 278 }] },     // CHONG (RM 1) ditaja, penaja belum membayar: dikira dalam murid, bukan bil
      { kod: 'PIBG_SUMB', nama: 'Sumbangan PIBG', siap: 0, taja: 0, separa: 1, belum: 2, bayar: 70, baki: 440 },
      { kod: 'PIBG_KEC', nama: 'Kecemerlangan PIBG', siap: 0, taja: 0, separa: 0, belum: 3, bayar: 0, baki: 750 }]);
    // jumlah kelas = jumlah yang dikira oleh antara muka guru daripada data yang sama
    const d2 = p.panggil(tA, 'muatAwal'), ikut = {};
    d2.bayaran.forEach((x) => { ikut[x.kp] = (ikut[x.kp] || 0) + x.amaun; });
    assert.strictEqual(b.bayar, d2.murid.reduce((s, x) => s + (ikut[x.kp] || 0), 0));
    b.yuran.forEach((y) => assert.strictEqual(y.siap + y.separa + y.belum, b.murid));
    // slip penaja diterima dan direkod: YMA CHONG (278) dibayar penuh → masuk jumlah dikutip dan pecahan kadar RM 1
    p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Zakat', tarikh: '2026-03-02', kp: [KP3] });
    const b1 = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b1.murid, b1.selesai, b1.taja, b1.separa, b1.belum, b1.bayar, b1.baki], [3, 0, 0, 3, 0, 1126, 1524]);
    sama(b1.yuran[0], { kod: 'YMA', nama: 'Yuran Makan Asrama (YMA)', siap: 2, taja: 0, separa: 1, belum: 0, bayar: 1056, baki: 334,
      kadar: [{ k: 3, murid: 1, bil: 1, bayar: 500 }, { k: 1, murid: 2, bil: 2, bayar: 556 }] });
  });
  uji('yuran ikut kadar harian (yuran makan) dipecahkan mengikut kadar murid: RM 3, RM 1 dan kadar manual; yuran lain tanpa pecahan', () => {
    const p = dua();
    // ADAM (RM 1): 100 kemudian 50, seorang pembayar. BALQIS (RM 3): 834. CHONG: kadar manual RM 2, belum membayar.
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 100 }, { kod: 'PIBG_SUMB', amaun: 170 }] });
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-05', item: [{ kod: 'YMA', amaun: 50 }] });
    p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-02', item: [{ kod: 'YMA', amaun: 834 }] });
    const m = p.panggil(tA, 'muatAwal').murid.find((x) => x.kp === KP3);
    p.panggil(tA, 'simpanMurid', Object.assign({}, m, { kadarManual: 2 }), m.kp);
    const b = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0], yma = b.yuran[0];
    sama(yma.kadar, [{ k: 3, murid: 1, bil: 1, bayar: 834 }, { k: 2, murid: 1, bil: 0, bayar: 0 }, { k: 1, murid: 1, bil: 1, bayar: 150 }]);     // kadar tertinggi dahulu
    // pecahan = jumlah yuran itu: RM dibayar, dan setiap murid berada dalam tepat satu kumpulan kadar
    sama([yma.kadar.reduce((s, q) => s + q.bayar, 0), yma.kadar.reduce((s, q) => s + q.murid, 0)], [yma.bayar, b.murid]);
    sama(b.yuran.slice(1).map((y) => [y.kod, y.bayar, 'kadar' in y]), [['PIBG_SUMB', 170, false], ['PIBG_KEC', 0, false]]);
    // kumpulan dengan seorang pembayar = amaun murid itu (tanpa nama atau No. KP); diterima pengguna semasa pratonton, 9 Dis 2026
    assert.strictEqual(yma.kadar[2].bil, 1);
    // yuran yang tidak lagi ikut kadar harian tidak membawa pecahan
    const yuran = p.panggil(tA, 'muatAwal').yuran.map((y) => (y.kod === 'YMA' ? Object.assign({}, y, { ikutKadar: false, amaunL: 500, amaunP: 500 }) : y));
    p.panggil(tA, 'simpanYuran', yuran);
    assert.strictEqual('kadar' in p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0].yuran[0], false);
  });
  uji('penggunaan: bilangan guru dalam senarai, resit dan surat direkod, tarikh rekod terakhir, rakan guru, tarikh ruang dicipta dan kali terakhir guru aktif', () => {
    const p = dua();
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 100 }, { kod: 'PIBG_SUMB', amaun: 70 }] });      // satu resit, dua yuran
    p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 50 }] });
    p.panggil(tA, 'simpanSurat', { kp: KP1, mula: '2026-03-01', akhir: '2026-03-01', jenis: 'Surat ibu bapa', catatan: '' });
    p.panggil(tA, 'tambahRakan', BADRUL);
    const L = p.panggil(tAdmin, 'laporanYuran');
    assert.ok(L.jumlahGuru >= 3 && L.jumlahGuru === p.sandbox.guru_().nama.length, 'jumlahGuru ' + L.jumlahGuru);
    sama(L.ruang.map((r) => [r.guru, r.rakan, r.dicipta, r.aktif, r.guna]), [
      ['AMINAH BINTI ALI', 1, '2026-03-02', '2026-03-02 10:00', { resit: 2, surat: 1, akhir: '2026-03-02' }],
      ['BADRUL BIN HASSAN', 0, '2026-03-02', '2026-03-02 10:00', { resit: 0, surat: 0, akhir: '' }]]);
    // Kira semula oleh admin tidak mengubah "aktif" (kali terakhir GURU itu membuka atau merekod)
    majuJam(p, 7200);
    const L2 = p.panggil(tAdmin, 'laporanYuran', true);
    sama(L2.ruang.map((r) => [r.masa, r.aktif]), [['2026-03-02 12:00', '2026-03-02 10:00'], ['2026-03-02 12:00', '2026-03-02 10:00']]);
    p.panggil(tB, 'muatAwal');
    assert.strictEqual(p.panggil(tAdmin, 'laporanYuran').ruang[1].aktif, '2026-03-02 12:00');
  });
  uji('ringkasan bentuk lama (v3.8, tanpa amaun) dikira semula daripada Sheet apabila laporan dibuka', () => {
    const p = dua(), kunci = 'KL_L_' + ruang(p, AMINAH).id, lama = JSON.parse(p.props.get(kunci));
    delete lama.v; delete lama.guna; delete lama.aktif;
    lama.baris = [{ kelas: '3 BERLIAN', murid: 99, selesai: 99, taja: 0, separa: 0, belum: 0, yuran: [] }];
    p.props.set(kunci, JSON.stringify(lama));
    const b = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b.murid, b.belum, b.baki, JSON.parse(p.props.get(kunci)).v], [3, 3, 2650, 5]);
  });
  uji('ringkasan v2 (v3.13, tanpa pecahan kadar) dikira semula daripada Sheet apabila laporan dibuka', () => {
    const p = dua(), kunci = 'KL_L_' + ruang(p, AMINAH).id, lama = JSON.parse(p.props.get(kunci));
    lama.v = 2;
    lama.baris[0].yuran.forEach((y) => { delete y.kadar; });
    p.props.set(kunci, JSON.stringify(lama));
    const y = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0].yuran[0];
    sama([y.kadar.map((q) => [q.k, q.murid]), JSON.parse(p.props.get(kunci)).v], [[[3, 1], [1, 2]], 5]);
  });
  uji('admin dikenali melalui ID DELIMa pada baris UsersGuru yang sama; guru lain tidak', () => {
    const p = dua();
    sama([p.panggil(tAdminD, 'muatAwal').saya.admin, p.panggil(tAdminD, 'muatAwal').saya.pelapor, p.panggil(tAdmin, 'muatAwal').saya.admin], [true, true, true]);
    assert.strictEqual(p.panggil(tAdminD, 'laporanYuran').ruang.length, 2);
    assert.ok(p.panggil(tAdminD, 'senaraiRuang').length === 2);
    tolak(() => p.panggil(tB, 'senaraiRuang'), /^AKSES_DITOLAK/);
  });
  uji('status sama dengan tab Yuran guru: selesai, separa, ditaja, belum; x/y setiap jenis yuran', () => {
    const p = dua();
    // ADAM: bayar penuh (278 + 170 + 250). BALQIS: YMA sahaja (834) → separa. CHONG: semua yuran ditaja.
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 170 }, { kod: 'PIBG_KEC', amaun: 250 }] });
    p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 834 }] });
    const m = p.panggil(tA, 'muatAwal').murid.find((x) => x.kp === KP3);
    // semua yuran CHONG ditaja dan penaja belum membayar → ditaja (menunggu penaja)
    p.panggil(tA, 'simpanMurid', Object.assign({}, m, { penaja: 'Zakat', ditaja: [] }), m.kp);
    const b = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b.murid, b.selesai, b.separa, b.taja, b.belum], [3, 1, 1, 1, 0]);
    sama(b.yuran.map((y) => [y.kod, y.siap]), [['YMA', 3], ['PIBG_SUMB', 2], ['PIBG_KEC', 2]]);
    // penaja untuk YMA sahaja: yuran lain masih dituntut dan belum dibayar → belum
    p.panggil(tA, 'simpanMurid', Object.assign({}, m, { penaja: 'Zakat', ditaja: ['YMA'] }), m.kp);
    const b2 = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b2.selesai, b2.separa, b2.taja, b2.belum, b2.yuran.map((y) => y.siap)], [1, 1, 0, 1, [3, 1, 1]]);
    // penjaga melunaskan yuran yang dituntut daripadanya, penaja belum membayar YMA → ditaja (v3.16.0; sama dengan "Menunggu penaja")
    p.panggil(tA, 'simpanBayaran', { kp: m.kp, tarikh: '2026-03-03', item: [{ kod: 'PIBG_SUMB', amaun: 170 }, { kod: 'PIBG_KEC', amaun: 250 }] });
    const b3 = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b3.selesai, b3.separa, b3.taja, b3.belum, b3.yuran.map((y) => [y.siap, y.taja])], [1, 1, 1, 0, [[3, 1], [2, 0], [2, 0]]]);
    // bayaran pukal penaja direkod → selesai
    p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Zakat', tarikh: '2026-03-04', kp: [m.kp] });
    const b4 = p.panggil(tAdmin, 'laporanYuran').ruang[0].baris[0];
    sama([b4.selesai, b4.separa, b4.taja, b4.belum, b4.yuran.map((y) => [y.siap, y.taja])], [2, 1, 0, 0, [[3, 0], [2, 0], [2, 0]]]);
  });
  uji('ringkasan dikemas kini apabila guru merekod: laporan admin tidak membuka Google Sheet mana-mana guru', () => {
    const p = dua();
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 170 }, { kod: 'PIBG_KEC', amaun: 250 }] });
    const sebelum = isiSemua(p);
    p.stat.dibuka.length = 0;
    const L = p.panggil(tAdmin, 'laporanYuran');
    sama([L.ruang[0].baris[0].selesai, L.ruang[0].baris[0].belum], [1, 2]);
    sama(p.stat.dibuka.filter((id) => [ruang(p, AMINAH).ss, ruang(p, BADRUL).ss].indexOf(id) >= 0), []);
    assert.strictEqual(isiSemua(p), sebelum);
  });
  uji('membuka app tanpa perubahan tidak menulis ringkasan semula (kecuali selepas sejam, untuk cap masa)', () => {
    const p = dua(), kunci = 'KL_L_' + ruang(p, AMINAH).id, asal = p.props.get(kunci);
    majuJam(p, 600); p.panggil(tA, 'muatAwal');
    assert.strictEqual(p.props.get(kunci), asal);
    majuJam(p, 3600); p.panggil(tA, 'muatAwal');
    sama([JSON.parse(p.props.get(kunci)).masa, JSON.parse(p.props.get(kunci)).cap === JSON.parse(asal).cap], ['2026-03-02 11:10', true]);
  });
  uji('ruang tanpa ringkasan (guru belum membuka Kelasku sejak v3.8) dikira terus daripada Sheet: baca sahaja, tiada tab dicipta, tiada lajur ditambah', () => {
    const p = dua(), rA = ruang(p, AMINAH), ssA = buku(p, AMINAH);
    p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 10 }] });
    p.props.delete('KL_L_' + rA.id);
    delete ssA.sheets.Ringkasan; delete ssA.sheets.Surat;                         // tab yang tidak diperlukan oleh laporan
    ssA.sheets.Murid.d.forEach((r) => r.pop());                                   // lajur terakhir ("Bil Hari Manual") belum wujud, seperti Sheet lama
    const sebelum = isiSemua(p), tab = Object.keys(ssA.sheets).sort();
    p.stat.dibuka.length = 0;
    const L = p.panggil(tAdmin, 'laporanYuran');
    sama([L.tertunda, L.ruang[0].ralat, L.ruang[0].baris.map((b) => [b.kelas, b.murid, b.separa, b.belum])], [0, '', [['3 BERLIAN', 3, 1, 2]]]);
    assert.ok(p.stat.dibuka.indexOf(rA.ss) >= 0 && p.stat.dibuka.indexOf(ruang(p, BADRUL).ss) < 0);     // hanya ruang tanpa ringkasan dibuka
    assert.strictEqual(isiSemua(p), sebelum);
    sama(Object.keys(ssA.sheets).sort(), tab);
    p.stat.dibuka.length = 0;
    p.panggil(tAdmin, 'laporanYuran');                                            // kali kedua: ringkasan sudah tersimpan
    assert.ok(p.stat.dibuka.indexOf(rA.ss) < 0);
  });
  uji('Kira semula (sejak = true): semua ruang dikira semula daripada Sheet, termasuk perubahan yang dibuat terus dalam Sheet', () => {
    const p = dua(), ssA = buku(p, AMINAH);
    const iKelas = ssA.sheets.Murid.d[0].indexOf('Kelas');
    ssA.sheets.Murid.d[1][iKelas] = '3 berlian  b';                               // guru mengubah kelas seorang murid terus dalam Sheet
    sama(p.panggil(tAdmin, 'laporanYuran').ruang[0].baris.map((b) => b.kelas), ['3 BERLIAN']);
    majuJam(p, 60);
    const L = p.panggil(tAdmin, 'laporanYuran', true);
    sama([typeof L.sejak, L.sejak > 0, L.tertunda, L.ruang.map((r) => r.masa), L.ruang[0].baris.map((b) => [b.kelas, b.murid])],
      ['number', true, 0, ['2026-03-02 10:01', '2026-03-02 10:01'], [['3 BERLIAN', 2], ['3 BERLIAN B', 1]]]);
  });
  uji('banyak ruang: satu panggilan berhenti selepas ±20 saat dan melaporkan baki; panggilan sambungan dengan `sejak` yang sama menyiapkannya', () => {
    const p = dua();
    p.panggil(tAdmin, 'sediaRuang', { kelas: ['4 BERLIAN'] });
    const asal = p.sandbox.SpreadsheetApp.openById;
    p.sandbox.SpreadsheetApp.openById = (id) => { if (p.buku.has(id)) majuJam(p, 15); return asal(id); };      // setiap Sheet guru mengambil 15 saat
    majuJam(p, 60);
    const L1 = p.panggil(tAdmin, 'laporanYuran', true);
    sama([L1.tertunda, L1.ruang.map((r) => r.menunggu)], [1, [false, false, true]]);
    sama(L1.ruang[2].baris.map((b) => b.kelas), ['4 BERLIAN']);                   // ringkasan lama masih dipaparkan sementara menunggu
    const L2 = p.panggil(tAdmin, 'laporanYuran', L1.sejak);
    sama([L2.sejak, L2.tertunda, L2.ruang.map((r) => r.menunggu)], [L1.sejak, 0, [false, false, false]]);
    p.sandbox.SpreadsheetApp.openById = asal;
  });
  uji('Google Sheet satu ruang tidak dapat dibuka: baris itu membawa ralat, ruang lain tetap dilaporkan', () => {
    const p = dua();
    buku(p, AMINAH).tiadaAkses = true;
    majuJam(p, 60);
    const L = p.panggil(tAdmin, 'laporanYuran', true);
    sama(L.ruang.map((r) => [r.guru, r.ralat, r.baris.length, r.menunggu]),
      [['AMINAH BINTI ALI', 'Google Sheet kelas ini tidak dapat dibaca.', 0, false], ['BADRUL BIN HASSAN', '', 1, false]]);
  });
  uji('tahun baharu (Sheet baharu): ringkasan Sheet lama tidak dipakai', () => {
    const p = dua(), rA = ruang(p, AMINAH);
    const L0 = JSON.parse(p.props.get('KL_L_' + rA.id));
    p.props.set('KL_L_' + rA.id, JSON.stringify(Object.assign({}, L0, { ss: 'sheet-tahun-lama', baris: [{ kelas: 'LAMA', murid: 99, selesai: 99, taja: 0, separa: 0, belum: 0, yuran: [] }] })));
    sama(p.panggil(tAdmin, 'laporanYuran').ruang[0].baris.map((b) => [b.kelas, b.murid]), [['3 BERLIAN', 3]]);
  });
  uji('laporan tidak mengubah ruang yang sedang dibuka oleh admin sendiri: rekod admin kekal rekod kelasnya', () => {
    const p = dua();
    p.panggil(tAdmin, 'sediaRuang', { kelas: ['4 BERLIAN'] });
    p.props.delete('KL_L_' + ruang(p, AMINAH).id);
    p.panggil(tAdmin, 'laporanYuran', true);
    const d = p.panggil(tAdmin, 'muatAwal');
    sama([d.ruang.kelas, d.murid.length], [['4 BERLIAN'], 1]);
  });
}

console.log('\n== Tetapan admin (tab Admin) ==');
{
  const ADMIN_DELIMA = 'g-03355699@moe-dl.edu.my', tAdminD = tokenUji(ADMIN_DELIMA);
  const YURAN_BARU = [
    { kod: 'yma', nama: ' Yuran Makan Asrama ', ikutKadar: true, hari: 190, amaunL: 5, amaunP: 5, aktif: true },
    { kod: 'PIBG', nama: 'Yuran PIBG', ikutKadar: false, hari: 9, amaunL: 300, amaunP: 320.555, aktif: true },
    { kod: 'KOOP', nama: 'Koperasi', ikutKadar: false, amaunL: 10, amaunP: 10, aktif: false }];
  uji('hanya admin MyKUSESS membaca dan menyimpan tetapan admin; guru lain dan pelapor ditolak', () => {
    const p = sedia();
    tolak(() => p.panggil(tA, 'tetapanAdmin'), /^AKSES_DITOLAK: Hanya admin MyKUSESS/);
    tolak(() => p.panggil(tA, 'simpanTetapanAdmin', { pelapor: [AMINAH] }), /^AKSES_DITOLAK/);
    tolak(() => p.panggil('', 'simpanTetapanAdmin', { pelapor: [AMINAH] }), /SESI_TAMAT/);
    assert.strictEqual(p.props.get('KL_ADMIN'), undefined);
    p.panggil(tAdmin, 'simpanTetapanAdmin', { pelapor: [BADRUL] });
    tolak(() => p.panggil(tB, 'tetapanAdmin'), /^AKSES_DITOLAK/);                 // pelapor: laporan sahaja
    tolak(() => p.panggil(tB, 'simpanTetapanAdmin', { pelapor: [BADRUL, AMINAH] }), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tB, 'senaraiRuang'), /^AKSES_DITOLAK/);
  });
  uji('nilai asal: tiada pelapor, kadar dan jenis yuran terbina', () => {
    const p = sedia(), t = p.panggil(tAdmin, 'tetapanAdmin');
    sama([t.pelapor, t.lalai.had, t.lalai.kadarRendah, t.lalai.kadarBiasa, /nama murid dan kelas/.test(t.lalai.arahan), t.yuranAsal, t.yuran.map((y) => [y.kod, y.ikutKadar, y.hari, y.amaunL, y.amaunP, y.aktif])],
      [[], 5000, 1, 3, true, true, [['YMA', true, 278, 0, 0, true], ['PIBG_SUMB', false, 0, 170, 170, true], ['PIBG_KEC', false, 0, 250, 250, true], ['DOBI', false, 0, 180, 220, false]]]);
  });
  uji('akses laporan: guru yang ditambah admin boleh membuka laporan (mana-mana emelnya), tetapi bukan tetapan; dibuang = ditolak semula', () => {
    const p = sedia();
    tolak(() => p.panggil(tA, 'laporanYuran'), /^AKSES_DITOLAK/);
    const t = p.panggil(tAdminD, 'simpanTetapanAdmin', { pelapor: [' ' + AMINAH2.toUpperCase() + ' ', AMINAH, ''] });      // dua emel guru yang sama = satu
    sama([t.pelapor, t.oleh, t.masa], [[{ emel: AMINAH2, nama: 'AMINAH BINTI ALI' }], 'IBRAHIM BIN KADRI', '2026-03-02 10:00']);
    sama([p.panggil(tA, 'laporanYuran').ruang.length, p.panggil(tA2, 'laporanYuran').ruang.length], [1, 1]);
    sama([p.panggil(tA, 'muatAwal').saya.admin, p.panggil(tA, 'muatAwal').saya.pelapor, p.panggil(tB, 'muatAwal').saya.pelapor], [false, true, false]);
    tolak(() => p.panggil(tB, 'laporanYuran'), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { pelapor: ['g-99999999@moe-dl.edu.my'] }), /tiada dalam senarai guru sekolah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { pelapor: Array.from({ length: 11 }, () => AMINAH).concat(['x@y.z']) }), /tiada dalam senarai guru/);
    sama(p.panggil(tAdmin, 'simpanTetapanAdmin', { pelapor: [] }).pelapor, []);
    tolak(() => p.panggil(tA, 'laporanYuran'), /^AKSES_DITOLAK/);
  });
  uji('kadar dan jenis yuran lalai: dipakai oleh ruang guru BAHARU sahaja; ruang sedia ada tidak berubah', () => {
    const p = sedia(), sebelum = p.panggil(tA, 'muatAwal');
    const t = p.panggil(tAdmin, 'simpanTetapanAdmin', { lalai: { had: '6000', kadarRendah: 2, kadarBiasa: 4.5, arahan: ' Bayar di pejabat. ' }, yuran: YURAN_BARU });
    sama([t.lalai, t.yuranAsal, t.pelapor], [{ had: 6000, kadarRendah: 2, kadarBiasa: 4.5, arahan: 'Bayar di pejabat.' }, false, []]);
    sama(t.yuran, [
      { kod: 'YMA', nama: 'Yuran Makan Asrama', amaunL: 0, amaunP: 0, ikutKadar: true, hari: 190, aktif: true },
      { kod: 'PIBG', nama: 'Yuran PIBG', amaunL: 300, amaunP: 320.56, ikutKadar: false, hari: 0, aktif: true },
      { kod: 'KOOP', nama: 'Koperasi', amaunL: 10, amaunP: 10, ikutKadar: false, hari: 0, aktif: false }]);
    const lama = p.panggil(tA, 'muatAwal');
    sama([lama.yuran, lama.tetapan], [sebelum.yuran, sebelum.tetapan]);
    const baru = p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    sama(baru.yuran.map((y) => [y.kod, y.nama, y.ikutKadar, y.hari, y.amaunL, y.amaunP, y.aktif, y.susunan]),
      [['YMA', 'Yuran Makan Asrama', true, 190, 0, 0, true, 1], ['PIBG', 'Yuran PIBG', false, 0, 300, 320.56, true, 2], ['KOOP', 'Koperasi', false, 0, 10, 10, false, 3]]);
    sama([baru.tetapan.had, baru.tetapan.kadarRendah, baru.tetapan.kadarBiasa, baru.tetapan.arahan, baru.tetapan.tahun, baru.tetapan.namaSekolah],
      [6000, 2, 4.5, 'Bayar di pejabat.', '2026', 'SM Sains Kuala Selangor']);
  });
  uji('medan yang tidak dihantar tidak diubah; senarai yuran kosong memulihkan nilai terbina', () => {
    const p = sedia();
    p.panggil(tAdmin, 'simpanTetapanAdmin', { pelapor: [BADRUL], yuran: YURAN_BARU });
    const t = p.panggil(tAdmin, 'simpanTetapanAdmin', { lalai: { had: 7000, kadarRendah: 1, kadarBiasa: 3, arahan: '' } });
    sama([t.pelapor.map((x) => x.emel), t.yuran.length, t.lalai.had, /nama murid dan kelas/.test(t.lalai.arahan)], [[BADRUL], 3, 7000, true]);     // arahan kosong = arahan terbina
    const t2 = p.panggil(tAdmin, 'simpanTetapanAdmin', { yuran: [] });
    sama([t2.yuranAsal, t2.yuran.map((y) => y.kod), t2.pelapor.length, t2.lalai.had], [true, ['YMA', 'PIBG_SUMB', 'PIBG_KEC', 'DOBI'], 1, 7000]);
  });
  uji('input tidak sah ditolak dan tiada apa-apa disimpan', () => {
    const p = sedia(), y = (o) => [Object.assign({ kod: 'ABC', nama: 'Abc', amaunL: 1, amaunP: 1, aktif: true }, o)];
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { yuran: y({ kod: 'a b' }) }), /Kod yuran "A B" tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { yuran: y({}).concat(y({})) }), /berulang/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { yuran: y({ nama: '  ' }) }), /Nama yuran bagi ABC diperlukan/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { yuran: Array.from({ length: 13 }, (x, i) => y({ kod: 'K' + i })[0]) }), /Maksimum 12/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { lalai: { had: -1, kadarRendah: 1, kadarBiasa: 3 } }), /tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { lalai: { had: 5000, kadarRendah: 1, kadarBiasa: 5000 } }), /tidak sah/);
    assert.strictEqual(p.props.get('KL_ADMIN'), undefined);
    // nama yuran yang kelihatan seperti formula ditulis sebagai teks dalam Sheet guru baharu
    p.panggil(tAdmin, 'simpanTetapanAdmin', { yuran: y({ nama: '=HYPERLINK("x")' }) });
    const d = p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    assert.strictEqual(d.yuran[0].nama, '=HYPERLINK("x")');
  });
  uji('guru yang baru menyediakan Kelasku bermula dengan tahun yang dibuka admin, bukan tahun kalendar', () => {
    const p = sedia();
    p.jam = '2027-01-05 09:00:00';                                                  // tahun kalendar sudah bertukar, APDM belum dikemas kini
    const b = p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    sama([b.tetapan.tahun, b.tahunDibuka], ['2026', 2026]);
    tolak(() => p.panggil(tB, 'mulaTahunBaharu', { tahun: '2027', kelas: ['3 INTAN'] }), /^TAHUN_DIKUNCI/);
    sama(p.panggil(tAdmin, 'tetapanAdmin').tahunMaks, 2028);
    p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027' });
    sama(p.panggil(tAdmin, 'sediaRuang', { kelas: ['4 BERLIAN'] }).tetapan.tahun, '2027');       // ruang baharu selepas dibuka
    sama(p.panggil(tB, 'mulaTahunBaharu', { tahun: '2027', kelas: ['3 INTAN'] }).tetapan.tahun, '2027');
  });
  uji('tetapan admin tidak boleh disimpan semasa melihat arkib; membacanya dibenarkan', () => {
    const p = sedia();
    const badan = (fn, args) => JSON.stringify({ fn, args, idToken: tAdmin, tahun: '2025' });
    assert.ok(/ARKIB/.test(JSON.parse(p.doPostMentah(badan('simpanTetapanAdmin', [{ pelapor: [] }]))).error));
    assert.strictEqual(JSON.parse(p.doPostMentah(badan('tetapanAdmin', []))).ok, true);
  });
}

console.log('\n== Peringkat 2: ambilan, peringatan, OCR, PDF ==');
{
  const p = sedia();
  const pdf = (r) => Buffer.from(r.b64, 'base64').toString('utf8');
  uji('ambilan: simpan, guna pada murid, tidak boleh dibuang jika masih digunakan', () => {
    let d = p.panggil(tA, 'simpanAmbilan', [{ nama: 'Ambilan 2', hari: 150 }, { nama: '', hari: 9 }, { nama: 'Ambilan 3', hari: '100.4' }]);
    sama(d.tetapan.ambilan, [{ id: 'A2', nama: 'Ambilan 2', hari: 150 }, { id: 'A3', nama: 'Ambilan 3', hari: 100 }]);
    const m = d.murid.find((x) => x.kp === KP1);
    d = p.panggil(tA, 'simpanMurid', Object.assign({}, m, { ambilan: 'A2' }), KP1);
    assert.strictEqual(d.murid.find((x) => x.kp === KP1).ambilan, 'A2');
    tolak(() => p.panggil(tA, 'simpanAmbilan', [{ id: 'A3', nama: 'Ambilan 3', hari: 100 }]), /Ambilan 2 masih digunakan oleh 1 murid/);
  });
  uji('tanda peringatan: masa direkod pada murid dan dalam log', () => {
    const masa = p.panggil(tA, 'tandaPeringatan', KP2, 'Bapa', 1254);
    assert.strictEqual(masa, '2026-03-02 10:00');
    assert.strictEqual(p.panggil(tA, 'muatAwal').murid.find((x) => x.kp === KP2).ingat, '2026-03-02 10:00');
    assert.ok(/RM1254.00 dihantar melalui WhatsApp kepada Bapa/.test(buku(p, AMINAH).sheets.Log.d.slice(-1)[0][5]));
    tolak(() => p.panggil(tA, 'tandaPeringatan', '999', 'x', 1), /Murid tidak dijumpai/);
  });
  uji('baca resit (OCR): jumlah, tarikh, rujukan, bank; fail Doc sementara dibuang', () => {
    p.teksOcr = 'Maybank2u\nSuccessful\nReference ID\n1234567890\nTransaction date\n01 Mar 2026 10:15:22\nAmount\nRM 448.00\nBeneficiary name\nYMA KUSESS\nRecipient reference\nADAM 3 BERLIAN\nDuitNow Transfer';
    const r = p.panggil(tA, 'bacaResit', { b64: JPG_UJI, mime: 'image/jpeg' });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    sama([r.isi.jumlah, r.isi.tarikh, r.isi.bank, r.isi.kaedah, p.stat.ocrDibuang.length], [448, '2026-03-01', 'Maybank', 'Pindahan online / FPX', 1]);
    assert.ok(/1234567890/.test(String(r.isi.rujukan)), JSON.stringify(r.isi));
  });
  uji('baca resit: akaun penerima dipadankan dengan yuran; kegagalan Drive dilapor tanpa ralat', () => {
    const y = p.panggil(tA, 'muatAwal').yuran;
    y[1].bank = 'BIMB'; y[1].akaun = '1201 0010 123456';
    p.panggil(tA, 'simpanYuran', y);
    p.teksOcr = 'Amount RM 170.00\nTo account 12010010123456\n02/03/2026';
    sama(p.panggil(tA, 'bacaResit', { b64: JPG_UJI }).isi.yuranAkaun, ['PIBG_SUMB']);
    p.tiadaDriveLanjutan = true;
    const r = p.panggil(tA, 'bacaResit', { b64: JPG_UJI });
    sama([r.ok, /Drive API belum diaktifkan/.test(r.petunjuk)], [false, true]);
    p.tiadaDriveLanjutan = false;
    sama(p.panggil(tA, 'bacaResit', {}), { ok: false, ralat: 'Tiada fail.' });
  });
  let idBayar;
  uji('penyata PDF: kedudukan yuran, bayaran, akaun dan arahan', () => {
    idBayar = p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-01', rujukan: 'RUJ<9>', kaedah: 'Tunai', item: [{ kod: 'PIBG_SUMB', amaun: 100 }, { kod: 'YMA', amaun: 34 }] }).idSimpan;
    const r = p.panggil(tA, 'penyataPdf', KP2), h = pdf(r);
    assert.strictEqual(r.nama, 'Penyata Yuran 2026 - BALQIS BINTI AZMAN.pdf');
    assert.ok(/^%PDF/.test(h) && /BALQIS BINTI AZMAN/.test(h) && /RM 1,254\.00/.test(h) && /RM 134\.00/.test(h) && /RM 1,120\.00/.test(h), h.slice(-900));
    assert.ok(/BIMB 1201 0010 123456/.test(h) && /RUJ&lt;9&gt;/.test(h) && !/RUJ<9>/.test(h) && /AMINAH BINTI ALI/.test(h));
    tolak(() => p.panggil(tA, 'penyataPdf', '999'), /Murid tidak dijumpai/);
  });
  uji('resit: pratonton dan PDF dengan butiran, jumlah dalam perkataan, No. KP separa dan lampiran gambar', () => {
    p.panggil(tA, 'simpanBayaran', { id: idBayar, kp: KP2, tarikh: '2026-03-01', rujukan: 'RUJ<9>', kaedah: 'Tunai', item: [{ kod: 'PIBG_SUMB', amaun: 100 }, { kod: 'YMA', amaun: 34.5 }], resit: { b64: JPG_UJI } });
    const c = p.panggil(tA, 'resitCetak', idBayar), r = p.panggil(tA, 'resitPdf', idBayar), h = pdf(r);
    assert.ok(c.nama.indexOf('Resit ' + idBayar) === 0 && r.nama === c.nama + '.pdf');
    assert.ok(/RESIT PENERIMAAN BAYARAN YURAN 2026/.test(c.html) && /Sumbangan PIBG/.test(c.html) && /RM 134\.50/.test(c.html) && /Baki yuran terkini:<\/span> <b>RM 1,119\.50/.test(c.html), c.html.slice(0, 600));
    assert.ok(/Ringgit Malaysia seratus tiga puluh empat dan sen lima puluh sahaja/.test(c.html) && /No\. KP 100202-••-••22/.test(c.html) && !/100202102222/.test(c.html));
    assert.ok(c.html.indexOf('<img src="data:image/jpeg;base64,' + JPG_UJI + '"') > 0 && /RUJ&lt;9&gt;/.test(c.html) && !/RUJ<9>/.test(c.html));
    assert.ok(/^%PDF/.test(h) && h.indexOf(c.html) > 0, 'PDF mesti mengandungi HTML yang sama dengan pratonton');
    sama([p.nilai('ringgitPerkataan_(834)'), p.nilai('ringgitPerkataan_(1011)'), p.nilai('ringgitPerkataan_(2000000.05)'), p.nilai('ringgitPerkataan_(0)')],
      ['Ringgit Malaysia lapan ratus tiga puluh empat sahaja', 'Ringgit Malaysia seribu sebelas sahaja', 'Ringgit Malaysia dua juta dan sen lima sahaja', 'Ringgit Malaysia kosong sahaja']);
  });
  uji('resit: lampiran PDF dan lampiran dalam ResitData; guru lain tidak boleh menjana', () => {
    p.panggil(tA, 'simpanBayaran', { id: idBayar, kp: KP2, tarikh: '2026-03-01', kaedah: 'Tunai', item: [{ kod: 'PIBG_SUMB', amaun: 100 }], resit: { b64: PDF_UJI } });
    const cp = p.panggil(tA, 'resitCetak', idBayar);
    assert.ok(/Lampiran asal dalam format PDF/.test(cp.html) && /data-lampiran="0"/.test(cp.html));
    sama(cp.pdf, { 0: 'data:application/pdf;base64,' + PDF_UJI });     // pelayar menukar PDF ini kepada gambar halaman
    // gambar halaman yang dihantar pelayar dibenamkan dalam PDF; data yang bukan JPEG base64 sah dibuang
    const hal = 'data:image/jpeg;base64,' + JPG_UJI;
    const hp = Buffer.from(p.panggil(tA, 'resitPdf', idBayar, { 0: [hal, hal, 'data:image/svg+xml;base64,AAAA', 'javascript:alert(1)', hal + '" onerror="x'] }).b64, 'base64').toString('utf8');
    sama([hp.split('<img src="' + hal + '"').length - 1, /svg|javascript|onerror/.test(hp), /Lampiran asal dalam format PDF/.test(hp)], [2, false, false]);
    sama(p.nilai('gambarSah_({a:["x"], 0:"bukan senarai", 12:["data:image/jpeg;base64,AAAA"]})'), {});
    const sh = buku(p, AMINAH).sheets.Bayaran, brs = sh.d.find((x) => x[0] === idBayar);
    brs[sh.d[0].indexOf('Resit ID')] = 'fail-guru-lain';     // ID yang bukan dalam folder ruang ini
    assert.ok(/Lampiran tidak dapat dimuatkan/.test(p.panggil(tA, 'resitCetak', idBayar).html));
    tolak(() => p.panggil(tA, 'resitCetak', 'B999'), /tidak dijumpai/);
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    tolak(() => p.panggil(tB, 'resitPdf', idBayar), /tidak dijumpai/);
    tolak(() => p.panggil(tB, 'resitCetak', idBayar), /tidak dijumpai/);
    tolak(() => p.panggil(tB, 'penyataPdf', KP2), /Murid tidak dijumpai/);
  });
}

console.log('\n== Peringkat 2: rakan guru ==');
{
  const p = sedia();
  const minta = (token, ruangId, fn, ...args) => {
    const j = JSON.parse(p.doPostMentah(JSON.stringify({ fn, args, idToken: token, ruang: ruangId })));
    if (!j.ok) { const e = new Error(j.error); e.api = true; throw e; }
    return j.data;
  };
  const idA = ruang(p, AMINAH).id;
  uji('tambah rakan: mesti guru dalam UsersGuru, bukan diri sendiri', () => {
    tolak(() => p.panggil(tA, 'tambahRakan', 'orang@gmail.com'), /tiada dalam senarai guru/);
    tolak(() => p.panggil(tA, 'tambahRakan', AMINAH2), /akaun anda sendiri/);
    const d = p.panggil(tA, 'tambahRakan', BADRUL);
    sama([d.ruang.rakan, d.ruang.pemilik], [[{ nama: 'BADRUL BIN HASSAN', emel: [BADRUL] }], true]);
    assert.ok(p.drive.folder.get(ruang(p, AMINAH).folder).editor.indexOf(BADRUL) >= 0);
    tolak(() => p.panggil(tA, 'tambahRakan', BADRUL), /sudah menjadi rakan guru/);
  });
  uji('rakan tanpa ruang sendiri terus masuk ke ruang kongsi dan boleh merekod', () => {
    const d = p.panggil(tB, 'muatAwal');
    sama([d.sedia, d.ruang.id, d.ruang.pemilik, d.ruang.nama, d.murid.length, d.ruangSemua], [true, idA, false, 'AMINAH BINTI ALI', 3, [{ id: idA, nama: 'AMINAH BINTI ALI', kelas: ['3 BERLIAN'], sendiri: false }]]);
    const b = p.panggil(tB, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 50 }] });
    assert.ok(/BADRUL BIN HASSAN/.test(b.bayaran[0].oleh));
    assert.strictEqual(p.panggil(tA, 'muatAwal').bayaran.length, 1);
  });
  uji('rakan tidak boleh mengurus ruang: kelas, import, tahun baharu, rakan', () => {
    tolak(() => p.panggil(tB, 'tukarKelas', ['3 INTAN']), /AKSES_DITOLAK.*pemilik/);
    tolak(() => p.panggil(tB, 'importLama', 'x'.repeat(30), ['3 BERLIAN']), /AKSES_DITOLAK.*pemilik/);
    tolak(() => p.panggil(tB, 'mulaTahunBaharu', { tahun: '2027', kelas: ['3 INTAN'] }), /AKSES_DITOLAK.*pemilik/);
    tolak(() => p.panggil(tB, 'buangRakan', 'BADRUL BIN HASSAN'), /AKSES_DITOLAK.*pemilik/);
  });
  uji('rakan menyediakan ruang sendiri: dua ruang, dipilih melalui id ruang', () => {
    const d = p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    const idB = d.ruang.id;
    sama([idB !== idA, d.ruang.pemilik, d.murid.length, d.ruangSemua.map((x) => x.sendiri)], [true, true, 1, [true, false]]);
    sama([p.panggil(tB, 'muatAwal').ruang.id, minta(tB, idA, 'muatAwal').ruang.id, minta(tB, idA, 'muatAwal').bayaran.length, minta(tB, idB, 'muatAwal').bayaran.length], [idB, idA, 1, 0]);
  });
  uji('id ruang guru lain yang tidak dikongsi diabaikan (jatuh ke ruang sendiri)', () => {
    const idAdmin = p.panggil(tAdmin, 'sediaRuang', { kelas: ['4 BERLIAN'] }).ruang.id;
    const d = minta(tA, idAdmin, 'muatAwal');
    sama([d.ruang.id, d.murid.length], [idA, 3]);
    tolak(() => minta(tA, idAdmin, 'simpanBayaran', { kp: '090606106666', tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 1 }] }), /Murid tidak dijumpai/);
  });
  uji('buang rakan: akses ditarik serta-merta dan folder dinyahkongsi', () => {
    const d = p.panggil(tA, 'buangRakan', 'BADRUL BIN HASSAN');
    sama([d.ruang.rakan, p.drive.folder.get(ruang(p, AMINAH).folder).editor.indexOf(BADRUL)], [[], -1]);
    const b = minta(tB, idA, 'muatAwal');
    sama([b.ruang.id === idA, b.ruangSemua.length], [false, 1]);
  });
}

console.log('\n== Peringkat 2: tahun baharu ==');
{
  const p = sedia();
  p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 50 }] });
  const y = p.panggil(tA, 'muatAwal').yuran;
  y[0].hari = 200; y[0].akaun = '0123 4567';
  p.panggil(tA, 'simpanYuran', y);
  p.panggil(tA, 'simpanTetapan', { tahun: '2026', had: 4500, kadarRendah: 1, kadarBiasa: 3, arahan: 'Bayar awal' });
  const ssLama = ruang(p, AMINAH).ss;
  uji('kunci tahun: guru tidak boleh memulakan tahun yang belum dibuka admin; tiada Sheet dicipta dan rekod tidak diarkibkan', () => {
    const bil = p.buku.size;
    assert.strictEqual(p.panggil(tA, 'muatAwal').tahunDibuka, 2026);
    tolak(() => p.panggil(tA, 'mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] }), /^TAHUN_DIKUNCI: Admin MyKUSESS belum membuka tahun 2027/);
    tolak(() => p.panggil(tA, 'mulaTahunBaharu', { tahun: '2030', kelas: ['4 BERLIAN'] }), /^TAHUN_DIKUNCI/);
    // menaip tahun baharu dalam Tetapan juga ditolak; menyimpan tetapan lain dengan tahun yang sama tetap dibenarkan
    tolak(() => p.panggil(tA, 'simpanTetapan', { tahun: '2027', had: 4500, kadarRendah: 1, kadarBiasa: 3, arahan: 'Bayar awal' }), /^TAHUN_DIKUNCI: Admin MyKUSESS belum membuka tahun 2027/);
    sama([p.panggil(tA, 'simpanTetapan', { tahun: '2026', had: 4500, kadarRendah: 1, kadarBiasa: 3, arahan: 'Bayar awal' }).tetapan.tahun, p.buku.size, ruang(p, AMINAH).ss, (ruang(p, AMINAH).arkib || []).length], ['2026', bil, ssLama, 0]);
  });
  uji('hanya admin membuka tahun; tahun mesti antara 2026 dan tahun kalendar + 1; boleh dikunci semula', () => {
    tolak(() => p.panggil(tA, 'simpanTetapanAdmin', { tahun: '2027' }), /^AKSES_DITOLAK/);
    ['2025', '2028', '27', 'abcd', '2027.5'].forEach((x) => tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: x }), /Tahun persekolahan mesti antara 2026 dan 2027/));
    const t0 = p.panggil(tAdmin, 'tetapanAdmin');
    sama([t0.tahun, t0.tahunMula, t0.tahunMaks], [2026, 2026, 2027]);
    const t1 = p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027' });
    sama([t1.tahun, p.panggil(tA, 'muatAwal').tahunDibuka], [2027, 2027]);
    sama(p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: 2026 }).tahun, 2026);          // dikunci semula
    tolak(() => p.panggil(tA, 'mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] }), /^TAHUN_DIKUNCI/);
    sama(p.panggil(tAdmin, 'simpanTetapanAdmin', { pelapor: [] }).tahun, 2026);         // medan lain tidak mengubah tahun
    p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027' });
  });
  uji('tahun dan kelas disahkan', () => {
    tolak(() => p.panggil(tA, 'mulaTahunBaharu', { tahun: '2026', kelas: ['4 BERLIAN'] }), /mesti selepas 2026/);
    tolak(() => p.panggil(tA, 'mulaTahunBaharu', { tahun: '2027', kelas: [] }), /Pilih sekurang-kurangnya satu kelas/);
    tolak(() => p.panggil(tA, 'mulaTahunBaharu', { tahun: '2028', kelas: ['4 BERLIAN'] }), /^TAHUN_DIKUNCI/);      // hanya 2027 dibuka
  });
  let d;
  uji('Sheet baharu: yuran dan tetapan disalin, murid kelas baharu dari APDM, bayaran kosong', () => {
    d = p.panggil(tA, 'mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] });
    const r = ruang(p, AMINAH);
    sama([r.ss !== ssLama, r.arkib, d.ruang.kelas, d.tetapan.tahun, d.tetapan.had, d.tetapan.arahan, d.murid.map((m) => m.nama), d.bayaran.length],
      [true, [{ tahun: '2026', ss: ssLama }], ['4 BERLIAN'], '2027', 4500, 'Bayar awal', ['FARAH BINTI JALIL'], 0]);
    sama([d.yuran[0].hari, d.yuran[0].akaun, d.ruang.arkib.length, p.drive.fail.get(r.ss).folder], [200, '0123 4567', 1, r.folder]);
  });
  uji('Sheet lama diarkibkan tanpa diubah (rekod kekal)', () => {
    const lama = p.buku.get(ssLama);
    sama([lama.sheets.Bayaran.d.length, lama.sheets.Murid.d.length, /2026.*arkib/.test(lama.namaBaharu)], [2, 4, true]);
  });
  uji('arkib guru ini tidak boleh diimport oleh guru lain', () => {
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    tolak(() => p.panggil(tB, 'semakLama', 'https://docs.google.com/spreadsheets/d/' + ssLama + '/edit'), /AKSES_DITOLAK.*ruang Kelasku guru lain/);
  });
}

console.log('\n== Tab Ringkasan ==');
{
  const p = sedia();
  const rk = () => buku(p, AMINAH).sheets.Ringkasan;
  const baris = (nama) => rk().d.slice(2).find((r) => r[1] === nama);
  uji('dicipta bersama ruang: tajuk lajur mengikut jenis yuran aktif, satu baris setiap murid', () => {
    sama(rk().d[1], ['Bil', 'Nama', 'No KP', 'Kelas', 'Penaja', 'YMA Dikenakan', 'YMA Dibayar', 'YMA Tarikh', 'PIBG_SUMB Dikenakan', 'PIBG_SUMB Dibayar', 'PIBG_SUMB Tarikh',
      'PIBG_KEC Dikenakan', 'PIBG_KEC Dibayar', 'PIBG_KEC Tarikh', 'Jumlah Baki', 'Baki Ibu Bapa', 'Baki Penaja', 'Status']);
    assert.ok(/^Ringkasan Yuran 3 BERLIAN 2026 — dikemas kini 02\/03\/2026 10:00$/.test(rk().d[0][0]), rk().d[0][0]);
    sama(rk().d.slice(2), [
      [1, 'ADAM BIN ZAKI', KP1, '3 BERLIAN', '', 278, '', '', 170, '', '', 250, '', '', 698, 698, 0, 'Belum bayar'],
      [2, 'BALQIS BINTI AZMAN', KP2, '3 BERLIAN', '', 834, '', '', 170, '', '', 250, '', '', 1254, 1254, 0, 'Belum bayar'],
      [3, 'CHONG WEI', '100303103333', '3 BERLIAN', '', 278, '', '', 170, '', '', 250, '', '', 698, 698, 0, 'Belum bayar']]);
  });
  let id;
  uji('auto kemas kini selepas bayaran direkod, diedit, dipadam dan dipulihkan', () => {
    id = p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 278 }, { kod: 'PIBG_SUMB', amaun: 100 }] }).idSimpan;
    sama(baris('ADAM BIN ZAKI').slice(5), [278, 278, '2026-03-01', 170, 100, '2026-03-01', 250, '', '', 320, 320, 0, 'Separa']);
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-05', item: [{ kod: 'PIBG_SUMB', amaun: 70 }, { kod: 'PIBG_KEC', amaun: 250 }] });
    sama(baris('ADAM BIN ZAKI').slice(8), [170, 170, '2026-03-01, 2026-03-05', 250, 250, '2026-03-05', 0, 0, 0, 'Selesai']);
    sama(rk().latar[3], '#e6f4ea');
    p.panggil(tA, 'padamBayaran', id);
    sama(baris('ADAM BIN ZAKI').slice(5, 8).concat(baris('ADAM BIN ZAKI').slice(-4)), [278, '', '', 378, 378, 0, 'Separa']);
    p.panggil(tA, 'pulihBayaran', id);
    sama(baris('ADAM BIN ZAKI').slice(-4), [0, 0, 0, 'Selesai']);
  });
  uji('penaja: baki dipindahkan ke Baki Penaja dan status Menunggu penaja; bayaran pukal penaja → Selesai', () => {
    const m = p.panggil(tA, 'muatAwal').murid.find((x) => x.kp === '100303103333');
    p.panggil(tA, 'tetapkanPenaja', { penaja: 'Zakat', ditaja: ['YMA'], kp: [m.kp] });
    sama(baris('CHONG WEI').slice(4, 5).concat(baris('CHONG WEI').slice(-4)), ['Zakat', 698, 420, 278, 'Belum bayar']);
    p.panggil(tA, 'simpanBayaran', { kp: m.kp, tarikh: '2026-03-02', item: [{ kod: 'PIBG_SUMB', amaun: 170 }, { kod: 'PIBG_KEC', amaun: 250 }] });
    sama(baris('CHONG WEI').slice(-4), [278, 0, 278, 'Menunggu penaja']);
    p.panggil(tA, 'simpanBayaranPenaja', { penaja: 'Zakat', tarikh: '2026-03-06', kp: [m.kp] });
    sama(baris('CHONG WEI').slice(5, 8).concat(baris('CHONG WEI').slice(-4)), [278, 278, '2026-03-06', 0, 0, 0, 'Selesai']);
  });
  uji('jenis yuran berubah: lajur dibina semula; kadar berubah: caj dikira semula', () => {
    const y = p.panggil(tA, 'muatAwal').yuran;
    y[3].aktif = true;
    const bina = rk().bilClear;
    p.panggil(tA, 'simpanYuran', y);
    assert.ok(rk().d[1].indexOf('DOBI Dikenakan') === 14 && rk().bilClear === bina + 1);
    sama(baris('BALQIS BINTI AZMAN').slice(14, 15).concat(baris('BALQIS BINTI AZMAN').slice(-4)), [220, 1474, 1474, 0, 'Belum bayar']);
    p.panggil(tA, 'simpanTetapan', { tahun: '2026', had: 9000, kadarRendah: 1, kadarBiasa: 3 });
    sama([baris('BALQIS BINTI AZMAN')[5], rk().bilClear], [278, bina + 1]);
  });
  uji('tiada tulisan apabila tiada perubahan; suntingan terus dalam Sheet dikesan apabila app dibuka', () => {
    const tajuk = rk().d[0][0];
    p.jam = '2026-03-09 08:00:00';
    p.panggil(tA, 'muatAwal');
    assert.strictEqual(rk().d[0][0], tajuk);     // tidak ditulis semula
    const sh = buku(p, AMINAH).sheets.Bayaran;
    sh.d.push(sh.d[1].map((v, i) => (i === sh.d[0].indexOf('ID') ? 'BMANUAL' : i === sh.d[0].indexOf('No KP') ? KP2 : i === sh.d[0].indexOf('Kod Yuran') ? 'DOBI' : i === sh.d[0].indexOf('Amaun') ? 220 : v)));
    const d = p.panggil(tA, 'muatAwal');
    sama(baris('BALQIS BINTI AZMAN').slice(14, 16), [220, 220]);
    assert.ok(/dikemas kini 09\/03\/2026 08:00/.test(rk().d[0][0]) && /#gid=\d+$/.test(d.ruang.ringkasanUrl));
  });
  uji('tab yang dipadam dicipta semula; nama bermula "=" tidak menjadi formula', () => {
    delete buku(p, AMINAH).sheets.Ringkasan;
    p.panggil(tA, 'simpanMurid', { kp: '100808108888', nama: '=SUM(1)', kelas: '3 BERLIAN' });
    assert.ok(rk() && rk().d.slice(2).some((r) => r[1] === '=SUM(1)') && rk().d.length === 6);
  });
}

console.log('\n== Cetak surat, padam kekal, log ==');
{
  const p = sedia();
  const pdf = (r) => Buffer.from(r.b64, 'base64').toString('utf8');
  uji('surat untuk dicetak: butiran, bilangan hari, lampiran gambar dan PDF', () => {
    const id = p.panggil(tA, 'simpanSurat', { kp: KP2, mula: '2026-03-01', akhir: '2026-03-03', jenis: 'Surat sakit / MC', catatan: 'Demam <kuat>', fail: [{ b64: JPG_UJI }, { b64: PDF_UJI }] }).idSurat;
    const c = p.panggil(tA, 'suratCetak', id), r = p.panggil(tA, 'suratPdf', id);
    assert.ok(c.nama === 'Surat MC 2026-03-01 - BALQIS BINTI AZMAN' && r.nama === c.nama + '.pdf' && pdf(r).indexOf(c.html) > 0);
    assert.ok(/REKOD SURAT \/ MC KETIDAKHADIRAN/.test(c.html) && /1 Mac 2026 hingga 3 Mac 2026<\/b> \(3 hari\)/.test(c.html) && /Demam &lt;kuat&gt;/.test(c.html) && /No\. KP 100202-••-••22/.test(c.html), c.html.slice(0, 900));
    assert.ok(c.html.indexOf('<img src="data:image/jpeg;base64,' + JPG_UJI + '"') > 0 && /Lampiran 2: Surat \/ MC/.test(c.html) && /Lampiran asal dalam format PDF/.test(c.html));
    sama(Object.keys(c.pdf), ['1']);
    const sp = pdf(p.panggil(tA, 'suratPdf', id, { 1: ['data:image/jpeg;base64,' + JPG_UJI] }));
    sama([sp.split('<img src="data:image/jpeg;base64,' + JPG_UJI + '"').length - 1, /Lampiran asal dalam format PDF/.test(sp)], [2, false]);
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    tolak(() => p.panggil(tB, 'suratCetak', id), /tidak dijumpai/);
    p.panggil(tA, 'padamSurat', id);
    tolak(() => p.panggil(tA, 'suratPdf', id), /telah dipadam/);
  });
  uji('padam kekal: hanya dari Sampah dan hanya pemilik; baris dan resit dibuang', () => {
    const d = p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 50 }, { kod: 'PIBG_SUMB', amaun: 20 }], resit: { b64: JPG_UJI } });
    const id = d.idSimpan, resit = d.bayaran[0].resitId;
    tolak(() => p.panggil(tA, 'padamKekalBayaran', id), /Hanya rekod dalam Sampah/);
    p.panggil(tA, 'padamBayaran', id);
    p.panggil(tA, 'tambahRakan', BADRUL);
    const j = JSON.parse(p.doPostMentah(JSON.stringify({ fn: 'padamKekalBayaran', args: [id], idToken: tB, ruang: ruang(p, AMINAH).id })));
    assert.ok(!j.ok && /AKSES_DITOLAK.*pemilik/.test(j.error), j.error);
    const x = p.panggil(tA, 'padamKekalBayaran', id);
    sama([x.sampah.length, x.bayaran.length, buku(p, AMINAH).sheets.Bayaran.d.length, p.drive.fail.get(resit).dibuang], [0, 0, 1, true]);
    tolak(() => p.panggil(tA, 'padamKekalBayaran', id), /tidak dijumpai/);
  });
  uji('log perubahan: terbaharu dahulu, boleh ditapis ikut murid, tanpa emel', () => {
    const semua = p.panggil(tA, 'bacaLog'), adam = p.panggil(tA, 'bacaLog', KP1);
    sama([semua[0].tindakan, adam.map((x) => x.tindakan), adam[0].oleh, adam.every((x) => x.kp === KP1)], ['PADAM_KEKAL_BAYARAN', ['PADAM_KEKAL_BAYARAN', 'PADAM_BAYARAN', 'TAMBAH_BAYARAN'], 'AMINAH BINTI ALI', true]);
    assert.ok(semua.length > adam.length && /^2026-03-02 10:00$/.test(adam[0].masa) && /YMA RM50\.00/.test(adam[2].butiran));
  });
}

console.log('\n== Baca surat (OCR), murid pukal, telefon pukal ==');
{
  const p = sedia();
  uji('baca surat / MC: tarikh, bilangan hari, jenis, klinik dan padanan nama murid', () => {
    p.teksOcr = 'KLINIK KESIHATAN KUALA SELANGOR\nSIJIL CUTI SAKIT\nNama: BALQIS BINTI AZMAN\nDisahkan tidak sihat dan diberi cuti sakit selama 2 hari\ndari 03/03/2026 hingga 04/03/2026\nDiagnosis: demam selesema\nDr. Ahmad';
    const r = p.panggil(tA, 'bacaSurat', { b64: JPG_UJI, mime: 'image/jpeg' }, KP2);
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    sama([r.isi.mula, r.isi.akhir, r.isi.jenis, r.isi.namaPadan, /KLINIK KESIHATAN/i.test(r.isi.klinik || ''), /demam/i.test(r.isi.sebab || '')], ['2026-03-03', '2026-03-04', 'Surat sakit / MC', 'ya', true, true]);
    assert.strictEqual(p.panggil(tA, 'bacaSurat', { b64: JPG_UJI }, KP1).isi.namaPadan, 'tidak');
    p.tiadaDriveLanjutan = true;
    sama(p.panggil(tA, 'bacaSurat', { b64: JPG_UJI }, KP2).ok, false);
    p.tiadaDriveLanjutan = false;
  });
  uji('baca surat rasmi / pertandingan dan surat ibu bapa: perkara, tempat, penganjur dan sebab untuk Catatan; surat sakit tidak membawa perkara', () => {
    p.teksOcr = 'PEJABAT PENDIDIKAN DAERAH KUALA SELANGOR\nRuj. Kami: PPDKS.600-1/2 (14)\nTarikh: 20 Februari 2026\nPerkara: Kejohanan Olahraga MSSD Kuala Selangor 2026.\nDengan hormatnya murid berikut dipilih mewakili sekolah:\nADAM BIN ZAKI\nTarikh : 10/03/2026 hingga 12/03/2026\nTempat : Stadium Kuala Selangor\nAnjuran: Majlis Sukan Sekolah Daerah';
    let r = p.panggil(tA, 'bacaSurat', { b64: JPG_UJI, mime: 'image/jpeg' }, KP1);
    sama([r.ok, r.isi.jenis, r.isi.mula, r.isi.akhir, r.isi.perkara, r.isi.tempat, r.isi.penganjur, r.isi.namaPadan],
      [true, 'Surat rasmi / pertandingan', '2026-03-10', '2026-03-12', 'Kejohanan Olahraga MSSD Kuala Selangor 2026', 'Stadium Kuala Selangor', 'Majlis Sukan Sekolah Daerah', 'ya']);
    // tanpa "Perkara:": tajuk HURUF BESAR surat rasmi
    p.teksOcr = 'SMK CONTOH\n5 Mac 2026\nPELEPASAN MURID MENYERTAI PERTANDINGAN ROBOTIK PERINGKAT NEGERI\nMurid dilepaskan pada 15/03/2026.\nLokasi: Dewan Besar UPM';
    r = p.panggil(tA, 'bacaSurat', { b64: JPG_UJI }, KP1);
    sama([r.isi.jenis, r.isi.perkara, r.isi.tempat, r.isi.penganjur], ['Surat rasmi / pertandingan', 'PELEPASAN MURID MENYERTAI PERTANDINGAN ROBOTIK PERINGKAT NEGERI', 'Dewan Besar UPM', null]);
    p.teksOcr = 'Kepada Guru Kelas,\nAnak saya Adam bin Zaki tidak dapat hadir pada 09/03/2026 kerana menghadiri kenduri keluarga di kampung.\nSekian, terima kasih.\nBapa';
    r = p.panggil(tA, 'bacaSurat', { b64: JPG_UJI }, KP1);
    sama([r.isi.jenis, r.isi.mula, /kenduri keluarga/.test(r.isi.sebab || ''), r.isi.perkara], ['Surat ibu bapa', '2026-03-09', true, null]);
    p.teksOcr = 'KLINIK KESIHATAN KUALA SELANGOR\nSIJIL CUTI SAKIT\nPerkara: Cuti sakit murid\nCuti sakit 1 hari pada 03/03/2026\nTempat: Bilik rawatan 2';
    r = p.panggil(tA, 'bacaSurat', { b64: JPG_UJI }, KP1);
    sama([r.isi.jenis, r.isi.perkara, r.isi.tempat], ['Surat sakit / MC', null, null]);
  });
  uji('tambah murid pukal: tampal dari Sheets (tab) atau koma; pendua dan No KP tidak sah dilangkau', () => {
    const teks = 'Bil\tNama\tNo KP\tJantina\n1\thana binti idris\t100909-10-9999\tP\tMERAH\tY\tT\t2000\t1500\n2\tIman Bin Ali\t101010101010\tL\n3\tADAM BIN ZAKI\t' + KP1 + '\tL\n4\tKP PENDEK\t12345\n\nJoko Bin Wi, 100111101112, L';
    const d = p.panggil(tA, 'tambahMuridPukal', '3 berlian', teks);
    sama(d.pukal, { tambah: 3, langkau: ['ADAM BIN ZAKI (sudah wujud)', 'KP PENDEK (No KP tidak sah)'] });
    const m = d.murid.find((x) => x.kp === '100909109999');
    sama([m.nama, m.kelas, m.jantina, m.rumah, m.suntikan, m.photo, m.pendBapa, m.pendIbu, d.murid.length, !!d.murid.find((x) => x.nama === 'JOKO BIN WI')], ['HANA BINTI IDRIS', '3 BERLIAN', 'P', 'MERAH', 'Y', 'T', 2000, 1500, 6, true]);
    tolak(() => p.panggil(tA, 'tambahMuridPukal', '', teks), /pilih kelas/);
    assert.strictEqual(buku(p, AMINAH).sheets.Ringkasan.d.length, 8);     // tab Ringkasan turut dikemas kini
  });
  uji('no. telefon pukal: ikut No KP atau nama; sifar di depan dipulihkan', () => {
    const d = p.panggil(tA, 'importTelefon', 'No KP\tTel 1\tTel 2\n' + KP1 + '\t012-345 6789\t198887777\nbalqis binti azman, 0131110000\n999999999999\t0123\nCHONG WEI\t\t');
    sama(d.importTel, { kemas: 2, langkau: ['999999999999 (tidak dijumpai)', 'CHONG WEI (tiada nombor)'] });
    const m = (kp) => d.murid.find((x) => x.kp === kp);
    sama([m(KP1).tel, m(KP1).tel2, m(KP2).tel, m(KP2).tel2], ['0123456789', '0198887777', '0131110000', '0142223333']);
  });
}

console.log('\n== Tetapkan ambilan pukal ==');
{
  const p = sedia();
  uji('ambilan ditetapkan untuk beberapa murid sekali gus; caj dalam Ringkasan berubah; boleh dikembalikan ke Ambilan 1', () => {
    p.panggil(tA, 'simpanAmbilan', [{ nama: 'Ambilan 2', hari: 100 }]);
    tolak(() => p.panggil(tA, 'tetapkanAmbilan', [KP1], 'A9'), /Ambilan tidak dijumpai/);
    let d = p.panggil(tA, 'tetapkanAmbilan', [KP1, '100303-10-3333', '999'], 'A2');
    sama([d.bilAmbilan, d.murid.map((m) => m.ambilan)], [2, ['A2', '', 'A2']]);
    sama(buku(p, AMINAH).sheets.Ringkasan.d.slice(2).map((r) => r[5]), [100, 834, 100]);
    assert.strictEqual(p.panggil(tA, 'tetapkanAmbilan', [KP1], 'A2').bilAmbilan, 0);
    d = p.panggil(tA, 'tetapkanAmbilan', [KP1], '');
    sama([d.bilAmbilan, d.murid[0].ambilan, /1 murid ditetapkan ke Ambilan 1/.test(buku(p, AMINAH).sheets.Log.d.slice(-1)[0][5])], [1, '', true]);
  });
}

console.log('\n== Import fail APDM, arkib tahun lama, pautan penyata ==');
{
  const p = sedia();
  const minta = (token, tambahan, fn, ...args) => {
    const j = JSON.parse(p.doPostMentah(JSON.stringify(Object.assign({ fn, args, idToken: token }, tambahan))));
    if (!j.ok) { const e = new Error(j.error); e.api = true; throw e; }
    return j.data;
  };
  uji('fail APDM dibaca (ditukar kepada Sheet sementara yang dipadam), kelas dan murid dipulangkan', () => {
    p.failApdm = p.ssGuru.sheets.APDM.d.concat([[8, 'HAKIM BIN OSMAN', '100808108080', 'LELAKI', 'TINGKATAN TIGA', 'BERLIAN', 'BERSEKOLAH', 'OSMAN', 'BAPA', '1200', '0177770000', 'ZAINAB', 'IBU', '0', '']]);
    tolak(() => p.panggil(tA, 'bacaFailMurid', { b64: JPG_UJI, nama: 'gambar.jpg' }), /xls, xlsx atau csv/);
    const r = p.panggil(tA, 'bacaFailMurid', { b64: JPG_UJI, nama: 'Senarai Murid.xlsx' });
    sama([r.kelas, r.murid.length, p.stat.import.length, p.buku.has(p.stat.import[0].id), /spreadsheetml/.test(p.stat.import[0].jenis)],
      [[{ nama: '3 BERLIAN', bil: 4 }, { nama: '3 INTAN', bil: 1 }, { nama: '4 BERLIAN', bil: 1 }], 6, 1, false, true]);
    p.failApdm = [['bukan', 'senarai murid']];
    tolak(() => p.panggil(tA, 'bacaFailMurid', { b64: JPG_UJI, nama: 'lain.csv' }), /tidak dijumpai/);
  });
  uji('import murid daripada fail: murid baharu ditambah, sedia ada hanya dilengkapkan, data tidak sah dilangkau', () => {
    const sh = buku(p, AMINAH).sheets.Murid;
    sh.d[1][sh.d[0].indexOf('No Tel Penjaga')] = '';
    const d = p.panggil(tA, 'importMuridFail', [
      { kp: '100808108080', nama: 'hakim bin osman', kelas: '3 berlian', jantina: 'L', pendBapa: 1200, telBapa: '177770000', namaBapa: 'osman' },
      { kp: KP1, nama: 'ADAM BIN ZAKI', kelas: '3 BERLIAN', telBapa: '0120000001', pendBapa: 99999 },
      { kp: '090606106666', nama: 'FARAH BINTI JALIL', kelas: '4 BERLIAN', jantina: 'P' },
      { kp: '123', nama: 'KP SALAH', kelas: '3 BERLIAN' }, null], 'Senarai Murid.xlsx');
    sama(d.pukal, { tambah: 2, dikemas: 1, langkau: ['KP SALAH (No KP atau kelas tidak sah)', '? (No KP atau kelas tidak sah)'], kelas: ['3 BERLIAN', '4 BERLIAN'] });
    const m = (kp) => d.murid.find((x) => x.kp === kp);
    sama([m('100808108080').nama, m('100808108080').tel, m('100808108080').namaBapa, m(KP1).tel, m(KP1).pendBapa, d.ruang.kelas], ['HAKIM BIN OSMAN', '0177770000', 'OSMAN', '0120000001', 2000, ['3 BERLIAN', '4 BERLIAN']]);
    tolak(() => p.panggil(tA, 'importMuridFail', []), /Tiada murid dipilih/);
  });
  let url;
  uji('pautan penyata: fail PDF awam dalam folder Penyata guru; No. KP separa; tiada pendapatan', () => {
    const d = p.panggil(tA, 'janaPenyata', KP2);
    url = d.penyata.url;
    const m = d.murid.find((x) => x.kp === KP2), fail = p.drive.fail.get(m.penyataId);
    const isi = Buffer.from(Uint8Array.from(fail.bait.map((b) => b & 255))).toString('utf8');
    sama([m.penyataUrl, d.penyata.baharu, fail.awam, p.drive.folder.get(fail.folder).nama, fail.nama], [url, false, true, 'Penyata', 'Penyata Yuran 2026 - BALQIS BINTI AZMAN.pdf']);
    assert.ok(/100202-••-••22/.test(isi) && !/100202102222/.test(isi) && !/4000|3000|Pendapatan/i.test(isi) && /RM 1,254\.00/.test(isi));
  });
  uji('penyata dikemas kini sendiri apabila bayaran berubah, dengan pautan yang sama', () => {
    const d = p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-01', item: [{ kod: 'PIBG_SUMB', amaun: 170 }] });
    const m = d.murid.find((x) => x.kp === KP2), fail = p.drive.fail.get(m.penyataId);
    const isi = Buffer.from(Uint8Array.from(fail.bait.map((b) => b & 255))).toString('utf8');
    sama([m.penyataUrl, fail.bilKemas, /RM 1,084\.00/.test(isi), d.amaran === undefined], [url, 1, true, true]);
    p.panggil(tA, 'padamBayaran', d.idSimpan);
    assert.strictEqual(p.drive.fail.get(m.penyataId).bilKemas, 2);
  });
  uji('fail penyata tidak dapat dikemas kini: pautan baharu dicipta dan guru diberi amaran', () => {
    p.kemasGagal = true;
    const d = p.panggil(tA, 'simpanBayaran', { kp: KP2, tarikh: '2026-03-02', item: [{ kod: 'YMA', amaun: 10 }] });
    p.kemasGagal = false;
    assert.ok(/Pautan penyata BALQIS BINTI AZMAN telah BERTUKAR/.test(d.amaran) && d.murid.find((x) => x.kp === KP2).penyataUrl !== url);
  });
  uji('tarik balik pautan; domain yang melarang perkongsian awam dilapor dengan jelas', () => {
    const id = p.panggil(tA, 'muatAwal').murid.find((x) => x.kp === KP2).penyataId;
    const d = p.panggil(tA, 'batalPenyata', KP2);
    sama([d.murid.find((x) => x.kp === KP2).penyataUrl, p.drive.fail.get(id).dibuang], ['', true]);
    tolak(() => p.panggil(tA, 'batalPenyata', KP2), /tiada pautan penyata/);
    p.awamDilarang = true;
    tolak(() => p.panggil(tA, 'janaPenyata', KP1), /tidak dibenarkan berkongsi fail kepada "sesiapa yang ada pautan"/);
    p.awamDilarang = false;
    assert.strictEqual(p.panggil(tA, 'muatAwal').murid.find((x) => x.kp === KP1).penyataUrl, '');
  });
  uji('arkib tahun lama: boleh dilihat, tidak boleh ditulis, dan tidak menyentuh tahun semasa', () => {
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', rujukan: 'LAMA26', item: [{ kod: 'YMA', amaun: 111 }], resit: { b64: JPG_UJI } });
    const ssLama = ruang(p, AMINAH).ss, barisLama = p.buku.get(ssLama).sheets.Bayaran.d.length;
    p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027' });                       // admin membuka tahun 2027
    p.panggil(tA, 'mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] });
    const kini = p.panggil(tA, 'muatAwal'), a = minta(tA, { tahun: '2026' }, 'muatAwal');
    sama([kini.arkib, kini.tetapan.tahun, kini.bayaran.length, a.arkib, a.tetapan.tahun, a.bayaran.some((b) => b.rujukan === 'LAMA26'), a.murid.some((m) => m.kp === KP1), /spreadsheets\/d\//.test(a.ruang.ssUrl) && a.ruang.ssUrl !== kini.ruang.ssUrl],
      ['', '2027', 0, '2026', '2026', true, true, true]);
    const b = a.bayaran.find((x) => x.rujukan === 'LAMA26');
    assert.strictEqual(minta(tA, { tahun: '2026' }, 'lihatLampiran', b.resitId).ok, true);
    assert.ok(/LAMA26/.test(minta(tA, { tahun: '2026' }, 'resitCetak', b.id).html));
    ['simpanBayaran', 'padamBayaran', 'simpanMurid', 'simpanYuran', 'segerakMurid', 'janaPenyata', 'tukarKelas', 'importLama', 'mulaTahunBaharu'].forEach((fn) =>
      tolak(() => minta(tA, { tahun: '2026' }, fn, { kp: KP1 }), /ARKIB.*hanya boleh dilihat/));
    tolak(() => minta(tA, { tahun: '2019' }, 'muatAwal'), /tidak dijumpai dalam arkib/);
    sama([p.buku.get(ssLama).sheets.Bayaran.d.length, p.panggil(tB, 'muatAwal').sedia], [barisLama, false]);
  });
}

console.log('\n== Satu kelas, satu ruang (kelas yang sudah diambil guru lain) ==');
{
  const POLA = /^KELAS_DIAMBIL: Kelas ini sudah direkod dalam Kelasku oleh guru lain: 3 BERLIAN \(AMINAH BINTI ALI\)\..*Rakan guru/;
  uji('skrin pilih kelas: kelas yang sudah direkod guru lain ditanda dengan nama gurunya; kelas bebas tidak berubah', () => {
    const p = sedia();
    const d = p.panggil(tB, 'muatAwal');
    sama([d.sedia, d.kelasApdm], [false, [{ nama: '3 BERLIAN', bil: 3, guru: 'AMINAH BINTI ALI' }, { nama: '3 INTAN', bil: 1 }, { nama: '4 BERLIAN', bil: 1 }]]);
    sama(p.panggil(tB, 'senaraiKelas').kelas.map((k) => k.guru || ''), ['AMINAH BINTI ALI', '', '']);
    // kelas guru itu sendiri tidak ditanda dalam senarainya (Tukar kelas)
    sama(p.panggil(tA, 'senaraiKelas').kelas.map((k) => k.guru || ''), ['', '', '']);
    assert.ok(JSON.stringify(d.kelasApdm).indexOf('@') < 0, 'nama guru sahaja, tiada emel guru lain');
  });
  uji('sediaRuang dengan kelas guru lain ditolak (huruf kecil dan campuran juga); tiada Sheet atau folder dicipta', () => {
    const p = sedia(), folder = p.drive.folder.size;
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }), POLA);
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3  berlian'] }), POLA);
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN', '3 BERLIAN'] }), POLA);
    sama([p.buku.size, p.drive.folder.size, p.props.has('KL_E_' + BADRUL)], [1, folder, false]);
    sama(p.panggil(tB, 'muatAwal').sedia, false);
    const b = p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    sama([b.sedia, b.ruang.kelas, p.buku.size], [true, ['3 INTAN'], 2]);
  });
  uji('tukarKelas kepada kelas guru lain ditolak dan kelas asal kekal; kelas bebas dibenarkan', () => {
    const p = sedia();
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    tolak(() => p.panggil(tB, 'tukarKelas', ['3 INTAN', '3 BERLIAN']), POLA);
    tolak(() => p.panggil(tA, 'tukarKelas', ['3 INTAN']), /^KELAS_DIAMBIL.*3 INTAN \(BADRUL BIN HASSAN\)/);
    sama([ruang(p, BADRUL).kelas, ruang(p, AMINAH).kelas], [['3 INTAN'], ['3 BERLIAN']]);
    sama(p.panggil(tB, 'tukarKelas', ['3 INTAN', '4 BERLIAN']).ruang.kelas, ['3 INTAN', '4 BERLIAN']);
    // kelas yang dilepaskan boleh diambil oleh guru lain
    p.panggil(tB, 'tukarKelas', ['4 BERLIAN']);
    sama(p.panggil(tA, 'tukarKelas', ['3 BERLIAN', '3 INTAN']).ruang.kelas, ['3 BERLIAN', '3 INTAN']);
  });
  uji('pertindihan lama (sebelum kunci ini) tidak mengunci guru: kelas sedia ada boleh dikekalkan, kelas bertindih baharu tidak', () => {
    const p = sedia();
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    const rB = ruang(p, BADRUL);
    rB.kelas = ['3 BERLIAN'];                                   // keadaan lama: dua guru sudah memegang 3 BERLIAN
    p.props.set('KL_R_' + rB.id, JSON.stringify(rB));
    sama(p.panggil(tB, 'tukarKelas', ['3 BERLIAN', '4 BERLIAN']).ruang.kelas, ['3 BERLIAN', '4 BERLIAN']);
    sama(p.panggil(tA, 'senaraiKelas').kelas.map((k) => k.guru || ''), ['BADRUL BIN HASSAN', '', 'BADRUL BIN HASSAN']);
    tolak(() => p.panggil(tA, 'tukarKelas', ['3 BERLIAN', '4 BERLIAN']), /^KELAS_DIAMBIL.*4 BERLIAN \(BADRUL BIN HASSAN\)/);
    sama(p.panggil(tA, 'tukarKelas', ['3 BERLIAN', '3 INTAN']).ruang.kelas, ['3 BERLIAN', '3 INTAN']);
  });
  uji('ruang guru yang sudah bertanda TPS atau tiada dalam UsersGuru tidak menyekat guru pengganti', () => {
    const namakan = (p, lama, baharu) => { const d = p.ssGuru.sheets.UsersGuru.d, b = d.find((r) => r[1] === lama); b[1] = baharu; p.cache.clear(); };
    const p = sedia();
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }), POLA);
    namakan(p, 'AMINAH BINTI ALI', 'TPS AMINAH BINTI ALI');
    sama(p.panggil(tB, 'muatAwal').kelasApdm.map((k) => k.guru || ''), ['', '', '']);
    sama(p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }).ruang.kelas, ['3 BERLIAN']);
    const q = sedia();
    q.ssGuru.sheets.UsersGuru.d.splice(1, 1); q.cache.clear();   // baris Aminah dibuang daripada UsersGuru
    sama(q.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }).ruang.kelas, ['3 BERLIAN']);
  });
  uji('tahun baharu: kelas yang dipegang guru bagi tahun LEPAS tidak menyekat; kelas yang sudah direkod bagi tahun baharu menyekat', () => {
    const p = sedia();                                           // Aminah: 3 BERLIAN, rekod 2026
    p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027' });
    // Badrul (baharu) menjadi guru 3 BERLIAN 2027 sebelum Aminah memulakan tahun baharu
    sama(p.panggil(tB, 'muatAwal').kelasApdm.map((k) => k.guru || ''), ['', '', '']);
    const b = p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] });
    sama([b.tetapan.tahun, b.ruang.kelas], ['2027', ['3 BERLIAN']]);
    // senarai kelas Aminah: bagi 2027 kelas itu sudah diambil Badrul; bagi 2026 (tahun rekodnya sekarang) tidak
    sama(p.panggil(tA, 'senaraiKelas', '2027').kelas.map((k) => k.guru || ''), ['BADRUL BIN HASSAN', '', '']);
    sama(p.panggil(tA, 'senaraiKelas', '2026').kelas.map((k) => k.guru || ''), ['', '', '']);
    const bukuSebelum = p.buku.size;
    tolak(() => p.panggil(tA, 'mulaTahunBaharu', { tahun: '2027', kelas: ['3 BERLIAN'] }), /^KELAS_DIAMBIL.*3 BERLIAN \(BADRUL BIN HASSAN\)/);
    sama([p.buku.size, (ruang(p, AMINAH).arkib || []).length, p.panggil(tA, 'muatAwal').tetapan.tahun], [bukuSebelum, 0, '2026']);     // tiada arkib separuh jalan
    const a = p.panggil(tA, 'mulaTahunBaharu', { tahun: '2027', kelas: ['4 BERLIAN'] });
    sama([a.tetapan.tahun, a.ruang.kelas], ['2027', ['4 BERLIAN']]);
    tolak(() => p.panggil(tB, 'tukarKelas', ['3 BERLIAN', '4 BERLIAN']), /^KELAS_DIAMBIL.*4 BERLIAN \(AMINAH BINTI ALI\)/);
  });
  uji('ruang yang tahunnya belum diketahui (tiada ringkasan laporan) tetap menyekat', () => {
    const p = sedia();
    p.props.delete('KL_L_' + ruang(p, AMINAH).id);
    p.panggil(tAdmin, 'simpanTetapanAdmin', { tahun: '2027' });
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }), POLA);
  });
  uji('admin melepaskan kelas daripada ruang seorang guru: kelas boleh diambil guru lain; rekod guru itu tidak disentuh', () => {
    const p = sedia();
    p.panggil(tA, 'simpanBayaran', { kp: KP1, tarikh: '2026-03-01', item: [{ kod: 'PIBG_SUMB', amaun: 170 }] });
    const rA = ruang(p, AMINAH), muridSebelum = buku(p, AMINAH).sheets.Murid.d.length, bayarSebelum = buku(p, AMINAH).sheets.Bayaran.d.length;
    // admin sahaja; ruang dan kelas mesti wujud
    tolak(() => p.panggil(tB, 'lepasKelas', rA.id, '3 BERLIAN'), /^AKSES_DITOLAK: Hanya admin MyKUSESS/);
    tolak(() => p.panggil(tA, 'lepasKelas', rA.id, '3 BERLIAN'), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tAdmin, 'lepasKelas', 'tiada-ruang', '3 BERLIAN'), /Ruang guru tidak dijumpai/);
    tolak(() => p.panggil(tAdmin, 'lepasKelas', rA.id, '3 INTAN'), /Kelas 3 INTAN tiada dalam rekod AMINAH BINTI ALI/);
    tolak(() => p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }), POLA);
    p.jam = '2026-03-05 08:00:00';
    const s = p.panggil(tAdmin, 'lepasKelas', rA.id, '3  berlian');
    const baris = s.find((x) => x.id === rA.id);
    sama([s.length, baris.kelas, baris.dilepas.map((x) => [x.kelas, x.masa.slice(0, 10), x.oleh]), baris.tahun], [1, [], [['3 BERLIAN', '2026-03-05', 'IBRAHIM BIN KADRI']], 2026]);
    // Sheet Aminah tidak disentuh: murid dan bayaran kekal
    sama([buku(p, AMINAH).sheets.Murid.d.length, buku(p, AMINAH).sheets.Bayaran.d.length, ruang(p, AMINAH).ss], [muridSebelum, bayarSebelum, rA.ss]);
    // guru lain kini boleh mengambil kelas itu
    sama(p.panggil(tB, 'muatAwal').kelasApdm.map((k) => k.guru || ''), ['', '', '']);
    sama(p.panggil(tB, 'sediaRuang', { kelas: ['3 BERLIAN'] }).ruang.kelas, ['3 BERLIAN']);
    // Aminah: rekod masih terbuka tanpa kelas, dengan makluman; tidak boleh mengambil semula kelas yang sudah diambil Badrul
    const a = p.panggil(tA, 'muatAwal');
    sama([a.sedia, a.ruang.kelas, a.ruang.dilepas.map((x) => x.kelas), a.murid.length, a.bayaran.length], [true, [], ['3 BERLIAN'], 3, 1]);
    sama(p.panggil(tA, 'segerakMurid').segerak, { tambah: 0, kemas: 0, tiada: 3, jumlahApdm: 0 });
    tolak(() => p.panggil(tA, 'tukarKelas', ['3 BERLIAN']), /^KELAS_DIAMBIL.*3 BERLIAN \(BADRUL BIN HASSAN\)/);
    const a2 = p.panggil(tA, 'tukarKelas', ['3 INTAN']);
    sama([a2.ruang.kelas, a2.ruang.dilepas, ruang(p, AMINAH).dilepas === undefined], [['3 INTAN'], [], true]);     // makluman hilang selepas guru memilih kelas
  });
  uji('lepasKelas: satu daripada dua kelas; tidak boleh dipanggil semasa melihat arkib; laporan admin masih berfungsi dengan ruang tanpa kelas', () => {
    const p = sedia();
    p.panggil(tA, 'tukarKelas', ['3 BERLIAN', '3 INTAN']);
    const id = ruang(p, AMINAH).id;
    const arkib = JSON.parse(p.doPostMentah(JSON.stringify({ fn: 'lepasKelas', args: [id, '3 INTAN'], idToken: tAdmin, tahun: '2025' })));
    sama([arkib.ok, /^ARKIB/.test(arkib.error), ruang(p, AMINAH).kelas], [false, true, ['3 BERLIAN', '3 INTAN']]);
    sama(p.panggil(tAdmin, 'lepasKelas', id, '3 INTAN')[0].kelas, ['3 BERLIAN']);
    sama(p.panggil(tAdmin, 'lepasKelas', id, '3 BERLIAN')[0].kelas, []);
    sama(ruang(p, AMINAH).dilepas.map((x) => x.kelas), ['3 INTAN', '3 BERLIAN']);
    const L = p.panggil(tAdmin, 'laporanYuran', true);
    sama([L.ruang.length, L.ruang[0].kelas, L.ruang[0].baris.map((b) => b.kelas).sort(), L.tiadaRuang.map((k) => k.kelas)], [1, [], ['3 BERLIAN', '3 INTAN'], ['3 BERLIAN', '3 INTAN', '4 BERLIAN']]);
    assert.ok(JSON.stringify(L).indexOf('dilepas') < 0 && JSON.stringify(L).indexOf('docs.google.com') < 0, 'laporan kekal agregat sahaja');
  });
  uji('rakan guru masih cara berkongsi satu kelas: rakan merekod dalam ruang guru kelas', () => {
    const p = sedia();
    p.panggil(tA, 'tambahRakan', BADRUL);
    const b = p.panggil(tB, 'muatAwal');
    sama([b.sedia, b.ruang.id, b.ruang.kelas, b.ruang.pemilik, p.buku.size], [true, ruang(p, AMINAH).id, ['3 BERLIAN'], false, 1]);
  });
}

console.log('\n== Guru bertanda TPS (telah pindah sekolah): tidak boleh log masuk ==');
{
  const namakan = (p, lama, baharu) => { const d = p.ssGuru.sheets.UsersGuru.d, b = d.find((r) => r[1] === lama); b[1] = baharu; p.cache.clear(); };
  uji('guru bertanda TPS ditolak oleh setiap fungsi walaupun sudah ada ruang Kelasku; ruangnya kekal; guru lain dan admin tidak terjejas', () => {
    const p = sedia();
    p.panggil(tB, 'sediaRuang', { kelas: ['3 INTAN'] });
    const ruangB = ruang(p, BADRUL);
    namakan(p, 'BADRUL BIN HASSAN', 'TPS BADRUL BIN HASSAN');
    ['muatAwal', 'segerakMurid', 'senaraiKelas', 'laporanYuran'].forEach((fn) =>
      tolak(() => p.panggil(tB, fn), /^TIADA_AKSES: Akaun g-22222222@moe-dl\.edu\.my bertanda TPS \(telah pindah sekolah\).*Kelasku sudah ditamatkan/));
    tolak(() => p.panggil(tB, 'simpanBayaran', { kp: '100404104444', tarikh: '2026-03-01', item: [{ kod: 'YMA', amaun: 1 }] }), /bertanda TPS/);
    sama([ruang(p, BADRUL).ss, p.panggil(tA, 'muatAwal').sedia, p.panggil(tAdmin, 'muatAwal').saya.admin], [ruangB.ss, true, true]);
    // laporan admin masih memaparkan kelas guru itu (rekodnya kekal), tetapi dia tidak lagi dikira dalam jumlah guru
    const L = p.panggil(tAdmin, 'laporanYuran');
    sama([L.ruang.map((r) => r.guru), L.jumlahGuru], [['AMINAH BINTI ALI', 'BADRUL BIN HASSAN'], 2]);
  });
  uji('guru bertanda TPS tidak boleh ditambah sebagai rakan guru atau diberi akses laporan', () => {
    const p = sedia();
    namakan(p, 'BADRUL BIN HASSAN', 'BADRUL BIN HASSAN (TPS)');
    tolak(() => p.panggil(tA, 'tambahRakan', BADRUL), /tiada dalam senarai guru sekolah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { pelapor: [BADRUL] }), /tiada dalam senarai guru sekolah/);
  });
  uji('rakan guru yang kemudian ditanda TPS kehilangan akses ke ruang yang dikongsi; tanda dibuang = akses kembali', () => {
    const p = sedia();
    p.panggil(tA, 'tambahRakan', BADRUL);
    assert.strictEqual(p.panggil(tB, 'muatAwal').murid.length, 3);
    namakan(p, 'BADRUL BIN HASSAN', 'tps badrul bin hassan');
    tolak(() => p.panggil(tB, 'muatAwal'), /bertanda TPS/);
    namakan(p, 'tps badrul bin hassan', 'BADRUL BIN HASSAN');
    assert.strictEqual(p.panggil(tB, 'muatAwal').murid.length, 3);
  });
  uji('nama yang sekadar mengandungi huruf TPS tidak disekat', () => {
    const p = sedia();
    namakan(p, 'BADRUL BIN HASSAN', 'LATPSAH BIN HASSAN');
    assert.strictEqual(p.panggil(tB, 'muatAwal').saya.nama, 'LATPSAH BIN HASSAN');
  });
}

console.log('\n== Hantar MOEIS (dipindahkan daripada Guruku) ==');
{
  const NOV = { tahun: 2026, bulan: 11 };
  const GURUKU = 'Dihantar melalui Guruku oleh AMINAH BINTI ALI (aminah@kusess.edu.my) pada 1/12/2026, 9:00:00 PG';
  /** Pelayan pada 9 Dis 2026 dengan folder MOEIS: 3 BERLIAN sudah dihantar melalui Guruku bagi November; Oktober dihantar terus ke Drive. */
  const moeis = (susun) => {
    const p = baharu();
    p.jam = '2026-12-09 10:00:00';
    p.induk = isiMoeis(p, susun || { 'TINGKATAN 3': { '3BERLIAN-PN AMINAH': [
      { nama: 'T3 BERLIAN - NOVEMBER 2026.pdf', huraian: GURUKU, pada: '2026-12-01 09:00:00' },
      { nama: 'T3 BERLIAN - OKTOBER 2026.pdf', pada: '2026-11-02 08:00:00' }] } });
    return p;
  };
  const ringkas = (s) => s.kelas.map((k) => [k.nama, k.hantar ? k.hantar.nama : null]);
  const failDalam = (p, ...laluan) => {
    let f = p.induk;
    laluan.forEach((n) => { f = [...p.drive.folder.values()].find((x) => x.indukId === f.id && x.nama === n); assert.ok(f, 'folder ' + n + ' tiada'); });
    return [...p.drive.fail.values()].filter((x) => x.folder === f.id && !x.dibuang);
  };

  uji('semua guru melihat status semua kelas, termasuk guru tanpa ruang Kelasku; laporan yang dihantar melalui Guruku dikira', () => {
    const p = moeis();
    const s = p.panggil(tB, 'statusMoeis', NOV);     // Badrul: bukan guru kelas, belum ada ruang
    sama([s.tahun, s.bulan, s.namaBulan, s.sudah, s.jumlah, s.folder, s.dikira],
      [2026, 11, 'NOVEMBER', 1, 3, 'https://drive.google.com/drive/folders/' + ID_MOEIS, '10:00']);
    sama(ringkas(s), [['3 BERLIAN', 'T3 BERLIAN - NOVEMBER 2026.pdf'], ['3 INTAN', null], ['4 BERLIAN', null]]);
    sama([s.kelas[0].n, s.kelas[0].hantar.oleh, s.kelas[0].hantar.pada, s.kelas[0].hantar.bil], [3, 'AMINAH BINTI ALI', '2026-12-01 09:00', 1]);
    assert.ok(/^https:\/\/drive\.google\.com\/file\/d\//.test(s.kelas[0].hantar.url));
    assert.ok(!/@/.test(JSON.stringify(s)), 'emel penghantar tidak dihantar ke antara muka');
    assert.strictEqual(p.props.has('KL_E_' + BADRUL), false, 'tiada ruang dicipta');
    // fail yang dimuat naik terus ke Drive: dikira, tanpa nama penghantar
    const okt = p.panggil(tA, 'statusMoeis', { tahun: 2026, bulan: 10 });
    sama([okt.sudah, okt.kelas[0].hantar.oleh, okt.kelas[0].hantar.pada], [1, '', '2026-11-02 08:00']);
  });
  uji('tanpa log masuk, akaun luar dan bulan tidak sah ditolak', () => {
    const p = moeis();
    tolak(() => p.panggil('', 'statusMoeis', NOV), /SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji('g-99999999@moe-dl.edu.my'), 'statusMoeis', NOV), /TIADA_AKSES/);
    tolak(() => p.panggil(tokenUji('g-99999999@moe-dl.edu.my'), 'hantarMoeis', Object.assign({ kelas: '3 INTAN', b64: PDF_UJI }, NOV)), /TIADA_AKSES/);
    tolak(() => p.panggil(tA, 'statusMoeis', { tahun: 2026, bulan: 13 }), /Bulan laporan tidak sah/);
    tolak(() => p.panggil(tA, 'statusMoeis', {}), /Bulan laporan tidak sah/);
    tolak(() => p.panggil(tA, 'statusMoeis', { tahun: 2027, bulan: 1 }), /JANUARI 2027 belum bermula/);
    tolak(() => p.panggil(tA, 'hantarMoeis', { kelas: '3 INTAN', tahun: 2027, bulan: 1, b64: PDF_UJI }), /belum bermula/);
    assert.ok(p.panggil(tA, 'statusMoeis', { tahun: 2026, bulan: 12 }), 'bulan semasa dibenarkan');
    ['moeisStatus_', 'moeisFolder_', 'moeisSemak_', 'moeisAnak_', 'moeisKelas_'].forEach((f) => tolak(() => p.panggil(tAdmin, f), /Fungsi tidak dikenali/));
  });
  uji('guru bukan guru kelas menghantar: folder kelas dicipta, nama fail dan keterangan seperti Guruku, status terus dikemas kini', () => {
    const p = moeis();
    assert.strictEqual(p.panggil(tB, 'statusMoeis', NOV).sudah, 1);     // status dicache dahulu
    const r = p.panggil(tB, 'hantarMoeis', Object.assign({ kelas: '3 intan', b64: PDF_UJI }, NOV));
    sama([r.fail.nama, r.fail.laluan], ['T3 INTAN - NOVEMBER 2026.pdf', 'TINGKATAN 3 \u203a 3INTAN \u203a T3 INTAN - NOVEMBER 2026.pdf']);
    sama([r.status.sudah, r.status.jumlah], [2, 3]);
    sama(r.status.kelas[1].hantar, { nama: 'T3 INTAN - NOVEMBER 2026.pdf', url: r.fail.url, pada: '2026-12-09 10:00', oleh: 'BADRUL BIN HASSAN', bil: 1 });
    const f = failDalam(p, 'TINGKATAN 3', '3INTAN');
    sama([f.length, f[0].nama, f[0].jenis, f[0].huraian], [1, 'T3 INTAN - NOVEMBER 2026.pdf', 'application/pdf',
      'Dihantar melalui Kelasku oleh BADRUL BIN HASSAN (' + BADRUL + ') pada 2026-12-09 10:00']);
    assert.strictEqual(Buffer.from(Uint8Array.from(f[0].bait.map((x) => x & 255))).toString('base64'), PDF_UJI);
    assert.strictEqual([...p.drive.folder.values()].filter((x) => x.indukId === p.induk.id).length, 1, 'TINGKATAN 3 sedia ada diguna semula');
    // guru lain melihatnya: daripada cache, dan apabila folder Drive dibaca semula
    sama(ringkas(p.panggil(tA, 'statusMoeis', NOV))[1], ['3 INTAN', 'T3 INTAN - NOVEMBER 2026.pdf']);
    const segar = p.panggil(tA, 'statusMoeis', Object.assign({ segar: true }, NOV));
    sama([segar.sudah, segar.kelas[1].hantar.oleh, segar.kelas[1].hantar.pada], [2, 'BADRUL BIN HASSAN', '2026-12-09 10:00']);
  });
  uji('satu kelas sekali sebulan: penghantaran kedua ditolak (termasuk laporan yang dihantar melalui Guruku); bulan lain dibenarkan', () => {
    const p = moeis();
    const hantar = (kelas, bulan) => p.panggil(tA, 'hantarMoeis', { kelas, tahun: 2026, bulan, b64: PDF_UJI });
    tolak(() => hantar('3 BERLIAN', 11), /Laporan 3 BERLIAN bagi NOVEMBER 2026 sudah dihantar oleh AMINAH BINTI ALI/);
    tolak(() => hantar('3 BERLIAN (DLP)', 11), /sudah dihantar/);     // kurungan pada nama kelas diabaikan
    hantar('3 INTAN', 11);
    tolak(() => p.panggil(tB, 'hantarMoeis', Object.assign({ kelas: '3 INTAN', b64: PDF_UJI }, NOV)), /sudah dihantar oleh AMINAH BINTI ALI/);
    assert.strictEqual(failDalam(p, 'TINGKATAN 3', '3INTAN').length, 1);
    const dis = hantar('3 BERLIAN', 12);     // folder kelas sedia ada (nama berawalan 3BERLIAN) diguna
    sama([dis.fail.laluan, dis.status.sudah], ['TINGKATAN 3 \u203a 3BERLIAN-PN AMINAH \u203a T3 BERLIAN - DISEMBER 2026.pdf', 1]);
    // fail dibuang dalam Drive oleh admin: kelas itu boleh menghantar semula
    failDalam(p, 'TINGKATAN 3', '3INTAN')[0].setTrashed(true);
    assert.strictEqual(p.panggil(tA, 'statusMoeis', Object.assign({ segar: true }, NOV)).kelas[1].hantar, null);
    assert.strictEqual(hantar('3 INTAN', 11).fail.nama, 'T3 INTAN - NOVEMBER 2026.pdf');
  });
  uji('tingkatan dan kelas yang belum ada foldernya: kedua-dua folder dicipta', () => {
    const p = moeis();
    const r = p.panggil(tA, 'hantarMoeis', Object.assign({ kelas: '4 BERLIAN', b64: PDF_UJI }, NOV));
    sama([r.fail.laluan, r.status.sudah], ['TINGKATAN 4 \u203a 4BERLIAN \u203a T4 BERLIAN - NOVEMBER 2026.pdf', 2]);
    sama(ringkas(p.panggil(tB, 'statusMoeis', Object.assign({ segar: true }, NOV))),
      [['3 BERLIAN', 'T3 BERLIAN - NOVEMBER 2026.pdf'], ['3 INTAN', null], ['4 BERLIAN', 'T4 BERLIAN - NOVEMBER 2026.pdf']]);
  });
  uji('fail bukan PDF, kosong, terlalu besar atau kelas luar APDM ditolak; tiada fail disimpan', () => {
    const p = moeis();
    const bil = p.drive.fail.size, hantar = (d) => p.panggil(tA, 'hantarMoeis', Object.assign({ kelas: '3 INTAN' }, NOV, d));
    tolak(() => hantar({ b64: JPG_UJI }), /Fail mesti PDF/);
    tolak(() => hantar({ b64: '' }), /Pilih fail PDF laporan dahulu/);
    tolak(() => hantar({}), /Pilih fail PDF laporan dahulu/);
    tolak(() => hantar({ b64: 'A'.repeat(14 * 1024 * 1024) }), /Fail melebihi 10 MB/);
    tolak(() => hantar({ kelas: '9 ZAMRUD', b64: PDF_UJI }), /Kelas 9 ZAMRUD tiada dalam senarai kelas APDM/);
    tolak(() => hantar({ kelas: '', b64: PDF_UJI }), /tiada dalam senarai kelas APDM/);
    assert.strictEqual(p.drive.fail.size, bil);
  });
  uji('status: salinan "(2)" dikira, tahun lain / fail dibuang / folder di luar TINGKATAN n tidak dikira; senarai Drive berhalaman dibaca habis', () => {
    const p = moeis({ 'TINGKATAN 3': {
      '3 INTAN': [{ nama: 'T3 INTAN - NOVEMBER 2026.pdf', pada: '2026-12-01 08:00:00' }, { nama: 'T3 INTAN - NOVEMBER 2026 (2).pdf', huraian: GURUKU, pada: '2026-12-03 08:00:00' },
        { nama: 'T3 INTAN - NOVEMBER 2025.pdf', pada: '2026-12-01 08:00:00' }],
      '3BERLIAN': [{ nama: 'T3 BERLIAN - NOVEMBER 2026.pdf', pada: '2026-12-01 08:00:00' }, { nama: 'Senarai pertandingan.docx', jenis: 'application/msword', pada: '2026-12-01 08:00:00' }] },
      'LAIN-LAIN': { '4BERLIAN': [{ nama: 'T4 BERLIAN - NOVEMBER 2026.pdf', pada: '2026-12-01 08:00:00' }] } });
    [...p.drive.fail.values()].find((x) => x.nama === 'T3 BERLIAN - NOVEMBER 2026.pdf').setTrashed(true);
    p.saizHalaman = 1;
    const s = p.panggil(tA, 'statusMoeis', NOV);
    sama(ringkas(s), [['3 BERLIAN', null], ['3 INTAN', 'T3 INTAN - NOVEMBER 2026 (2).pdf'], ['4 BERLIAN', null]]);     // folder di luar "TINGKATAN n" tidak dibaca
    sama([s.kelas[1].hantar.bil, s.kelas[1].hantar.oleh, s.sudah], [2, 'AMINAH BINTI ALI', 1]);
  });
  uji('nama fail bebas (dimuat naik terus ke Drive): bulan dikenal pasti daripada nama; kelas ditentukan oleh folder', () => {
    const hurai = (n) => JSON.parse(p0.nilai('JSON.stringify(moeisHurai_(' + JSON.stringify(n) + '))'));
    const p0 = moeis();
    // bentuk nama sebenar dalam folder sekolah (9 Dis 2026)
    [['NOVEMBER.pdf', [11], 0], ['nov.pdf', [11], 0], ['11 NOV 2026 kehadiran_kelas_sebulan.pdf', [11], 2026], ['BULAN 11.pdf', [11], 0], ['BULAN 1.pdf', [1], 0],
      ['kehadiran_kelas_2B bln 11.pdf', [11], 0], ['kehadiran_kelas2B_bulan6.pdf', [6], 0], ['11 5M NOV.pdf', [11], 0], ['1 5M  JAN.pdf', [1], 0],
      ['11. RUMUSAN KEHADIRAN 1 NILAM NOVEMBER.pdf', [11], 0], ['5. RUMUSAN KEHADIRAN 1 NILAM MEI', [5], 0], ['RUMUSAN KEHADIRAN I DELIMA JULAI 2026.pdf', [7], 2026],
      ['RUMUSAN KEHADIRAN MURID 1 DELIMA 2026 DISEMBER.pdf', [12], 2026], ['Analisis Kehadiran Murid NOV 26.pdf', [11], 0], ['Analisis Kehadiran sept.26.pdf', [9], 0],
      ['12. 2 December2026Kehadiran Murid.pdf', [12], 2026], ['9.kehadiran_kelas_September.pdf_reload=693396614.pdf', [9], 0], ['3.kehadiran_kelas_sebulan(Mac).pdf', [3], 0],
      ['08 AUGUST.pdf', [8], 0], ['03 MARCH.pdf', [3], 0], ['05 MAY.pdf', [5], 0], ['kehadiran_kelas_JULY.pdf', [7], 0], ['Analisis Kehadiran Murid APRIL 4 BERLIAN.pdf', [4], 0],
      ['DISEMBER 1.pdf', [12], 0], ['Copy of MAC.pdf', [3], 0], ['T3 BERLIAN - OGOS 2026.pdf', [8], 2026], ['T3 BERLIAN - NOVEMBER 2026 (2).pdf', [11], 2026],
      // tanpa perkataan bulan: hanya nombor yang jelas bulan
      ['03 kehadiran_kelas_sebulan.pdf', [3], 0], ['10 laporan.pdf', [10], 0], ['3. kehadiran.pdf', [3], 0], ['11.pdf', [11], 0],
      ['1 DELIMA kehadiran.pdf', [], 0], ['kehadiran 5 NILAM.pdf', [], 0], ['PIC Senarai_Pertandingan_Kelab_STEM.docx', [], 0], ['kehadiran_kelas_sebulan.pdf', [], 0],
    ].forEach((x) => sama([x[0], hurai(x[0])], [x[0], { bulan: x[1], tahun: x[2] }]));

    const p = moeis({ 'TINGKATAN 3': {
      '3BERLIAN-CIKGU AMINAH': [{ nama: 'NOVEMBER.pdf', pemilik: 'Aminah Ali', pada: '2026-12-02 08:00:00' }, { nama: 'OKTOBER.pdf', pada: '2026-11-03 08:00:00' }],
      '3INTAN-CIKGU SITI': [{ nama: '11 NOV 2025 kehadiran_kelas_sebulan.pdf', pada: '2026-12-02 08:00:00' }, { nama: 'BULAN 11.pdf', pada: '2025-12-02 08:00:00' },
        { nama: 'Senarai pertandingan.docx', jenis: 'application/msword', pada: '2026-12-02 08:00:00' }] },
      'TINGKATAN 4': { '4BERLIAN-CIKGU ROS': [{ nama: 'kehadiran_kelas_4B bln 11.pdf', pada: '2026-12-05 09:30:00' }, { nama: 'nov.pdf', pemilik: 'Ros', pada: '2026-12-06 09:30:00' }] } });
    const s = p.panggil(tB, 'statusMoeis', NOV);
    // 3 INTAN: fail bertahun 2025, dan "BULAN 11.pdf" yang dicipta setahun lebih awal, bukan laporan November 2026
    sama(ringkas(s), [['3 BERLIAN', 'NOVEMBER.pdf'], ['3 INTAN', null], ['4 BERLIAN', 'nov.pdf']]);
    sama([s.kelas[0].hantar.oleh, s.kelas[0].hantar.pada, s.kelas[0].hantar.bil, s.kelas[2].hantar.oleh, s.kelas[2].hantar.bil], ['Aminah Ali', '2026-12-02 08:00', 1, 'Ros', 2]);
    const lepas = p.panggil(tB, 'statusMoeis', { tahun: 2025, bulan: 11 });     // kedua-dua fail 3 INTAN itu ialah laporan November 2025
    sama([ringkas(lepas), lepas.kelas[1].hantar.bil], [[['3 BERLIAN', null], ['3 INTAN', '11 NOV 2025 kehadiran_kelas_sebulan.pdf'], ['4 BERLIAN', null]], 2]);
    sama(ringkas(p.panggil(tB, 'statusMoeis', { tahun: 2026, bulan: 10 })), [['3 BERLIAN', 'OKTOBER.pdf'], ['3 INTAN', null], ['4 BERLIAN', null]]);
    // kelas yang sudah ada fail bernama bebas bagi bulan itu tidak boleh menghantar lagi; folder sedia ada (bernama guru) diguna, tiada folder baharu
    tolak(() => p.panggil(tB, 'hantarMoeis', Object.assign({ kelas: '3 BERLIAN', b64: PDF_UJI }, NOV)), /Laporan 3 BERLIAN bagi NOVEMBER 2026 sudah dihantar \(fail "NOVEMBER\.pdf"\)/);
    const r = p.panggil(tB, 'hantarMoeis', Object.assign({ kelas: '3 INTAN', b64: PDF_UJI }, NOV));
    sama([r.fail.laluan, r.status.sudah], ['TINGKATAN 3 \u203a 3INTAN-CIKGU SITI \u203a T3 INTAN - NOVEMBER 2026.pdf', 3]);
    assert.strictEqual([...p.drive.folder.values()].filter((x) => x.indukId).length, 5, 'tiada folder baharu dicipta');
    sama(ringkas(p.panggil(tA, 'statusMoeis', NOV))[1], ['3 INTAN', 'T3 INTAN - NOVEMBER 2026.pdf']);
  });
  uji('satu bacaan Drive meliputi semua bulan: bulan lain dan guru lain dijawab daripada cache; Muat semula (segar) membaca semula', () => {
    const p = moeis();
    p.panggil(tA, 'statusMoeis', NOV);
    const bil = p.stat.driveList;     // satu pertanyaan bagi satu folder: folder induk + 1 folder tingkatan + 1 folder kelas
    assert.strictEqual(bil, 3);
    p.panggil(tB, 'statusMoeis', NOV);
    assert.strictEqual(p.panggil(tB, 'statusMoeis', { tahun: 2026, bulan: 10 }).sudah, 1);
    assert.strictEqual(p.stat.driveList, bil);
    p.panggil(tB, 'statusMoeis', Object.assign({ segar: true }, NOV));
    assert.strictEqual(p.stat.driveList, bil + 3);
  });
  uji('folder tidak dapat dibuka atau hanya boleh dilihat oleh akaun deploy: ralat yang jelas, tiada fail disimpan', () => {
    const p = baharu();
    p.jam = '2026-12-09 10:00:00';
    tolak(() => p.panggil(tA, 'statusMoeis', NOV), /Folder Drive MOEIS tidak dapat dibuka oleh pelayan Kelasku/);
    tolak(() => p.panggil(tA, 'hantarMoeis', Object.assign({ kelas: '3 INTAN', b64: PDF_UJI }, NOV)), /Folder Drive MOEIS tidak dapat dibuka oleh pelayan Kelasku/);
    const q = moeis();
    q.induk.bacaSahaja = true;
    [...q.drive.folder.values()].filter((x) => x.indukId).forEach((x) => { x.bacaSahaja = true; });
    assert.strictEqual(q.panggil(tA, 'statusMoeis', NOV).sudah, 1, 'status tetap terbaca');
    tolak(() => q.panggil(tA, 'hantarMoeis', Object.assign({ kelas: '4 BERLIAN', b64: PDF_UJI }, NOV)), /Folder kelas dalam Drive MOEIS tidak dapat disediakan/);
    tolak(() => q.panggil(tA, 'hantarMoeis', Object.assign({ kelas: '3 BERLIAN', b64: PDF_UJI }, { tahun: 2026, bulan: 12 })), /Fail tidak dapat disimpan dalam folder Drive MOEIS/);
    q.senaraiGagal = true;
    tolak(() => q.panggil(tA, 'statusMoeis', Object.assign({ segar: true }, NOV)), /Folder Drive MOEIS tidak dapat dibaca buat masa ini \(HTTP 500\)/);
  });
  uji('admin: folder MOEIS boleh ditukar (pautan atau ID) selepas disahkan boleh ditulis; kosong = folder terbina', () => {
    const p = moeis();
    const t = p.panggil(tAdmin, 'tetapanAdmin');
    sama(t.moeis, { id: ID_MOEIS, pautan: 'https://drive.google.com/drive/folders/' + ID_MOEIS, lalai: true, emelPelayan: EMEL_PELAYAN,
      baca: true, tulis: true, nama: 'LAPORAN MOEIS', tingkatan: 1, kelas: 1, ralat: '' });
    const ID2 = '1AbCdEfGhIjKlMnOpQrStUvWxYz_0123-45';
    tolak(() => p.panggil(tA, 'simpanTetapanAdmin', { moeisFolder: ID2 }), /Hanya admin MyKUSESS/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { moeisFolder: 'folder saya' }), /Pautan folder Drive tidak dikenali/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { moeisFolder: ID2 }), new RegExp('tidak dapat dibuka oleh akaun pelayan Kelasku \\(' + EMEL_PELAYAN.replace('.', '\\.') + '\\)'));
    const baharu2 = isiMoeis(p, {}, ID2);
    baharu2.bacaSahaja = true;
    tolak(() => p.panggil(tAdmin, 'simpanTetapanAdmin', { moeisFolder: ID2 }), /hanya boleh melihat folder itu/);
    baharu2.bacaSahaja = false;
    const t2 = p.panggil(tAdmin, 'simpanTetapanAdmin', { moeisFolder: 'https://drive.google.com/drive/folders/' + ID2 + '?usp=sharing' });
    sama([t2.moeis.id, t2.moeis.lalai, t2.moeis.baca, t2.moeis.tingkatan], [ID2, false, true, 0]);
    const s = p.panggil(tA, 'statusMoeis', NOV);
    sama([s.sudah, s.folder], [0, 'https://drive.google.com/drive/folders/' + ID2]);
    p.induk = baharu2;
    p.panggil(tA, 'hantarMoeis', Object.assign({ kelas: '3 BERLIAN', b64: PDF_UJI }, NOV));
    assert.strictEqual(failDalam(p, 'TINGKATAN 3', '3BERLIAN').length, 1);
    // tetapan lain tidak mengubah folder; kosong mengembalikan folder terbina
    assert.strictEqual(p.panggil(tAdmin, 'simpanTetapanAdmin', { kunciGuru: false }).moeis.id, ID2);
    const t3 = p.panggil(tAdmin, 'simpanTetapanAdmin', { moeisFolder: '' });
    sama([t3.moeis.id, t3.moeis.lalai], [ID_MOEIS, true]);
    assert.strictEqual(p.panggil(tA, 'statusMoeis', NOV).sudah, 1);
  });
  uji('doGet ?semak=moeis: hanya boleh baca / tulis dan bilangan folder (tiada nama, ID atau fail)', () => {
    const p = moeis();
    sama(JSON.parse(p.doGet({ semak: 'moeis' }).teks).moeis, { baca: true, tulis: true, tingkatan: 1, kelas: 1 });
    assert.strictEqual(JSON.parse(p.doGet().teks).moeis, undefined);
    const q = baharu();
    sama(JSON.parse(q.doGet({ semak: 'moeis' }).teks).moeis, { baca: false, tulis: false, tingkatan: 0, kelas: 0 });
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  const ringkas = (h) => [h.t, h.buka, h.pengguna];
  uji('setiap bukaan app dikira mengikut peranan; pengguna yang sama dikira sekali sehari; hanya admin MyKUSESS boleh membaca statistik', () => {
    const p = sedia();
    p.panggil(tA, 'muatAwal'); p.panggil(tA2, 'muatAwal'); p.panggil(tB, 'muatAwal'); p.panggil(tA, 'senaraiKelas');          // tA dan tA2 = guru yang sama dengan dua emel: dua cincangan
    const s = p.panggil(tAdmin, 'statistik');
    assert.deepStrictEqual([s.modul.length > 0, s.hariIni, s.hari.length], [true, '2026-03-02', 1]);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ringkas(s.hari[0]))), ['2026-03-02', { GURU: 3 }, { GURU: 3 }]);
    tolak(() => p.panggil(tA, 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    ['stCatat_', 'stBaca_', 'stKemas_', 'stPanggilan_', 'stTarikh_'].forEach((f) => tolak(() => p.panggil(tAdmin, f), /Fungsi tidak dikenali/));
  });
  uji('tiada emel atau nama disimpan: hanya kiraan dan cincangan pendek; hari bertukar = cincangan dibuang, kiraan kekal; lebih 40 hari = dipadam', () => {
    const p = sedia();
    p.panggil(tA, 'muatAwal'); p.panggil(tA2, 'muatAwal'); p.panggil(tB, 'muatAwal'); p.panggil(tA, 'senaraiKelas');          // tA dan tA2 = guru yang sama dengan dua emel: dua cincangan
    const kunci = 'ST_2026-03-02', simpan = p.props.get(kunci);
    assert.ok(!/@|moe-dl|kusess/i.test(simpan), simpan);
    assert.ok(/^\{"b":\{.*"s":\{/.test(simpan) && simpan.length < 400, simpan);
    p.jam = '2026-03-03 10:00:00';
    p.panggil(tAdmin, 'muatAwal');
    const lama = JSON.parse(p.props.get(kunci));
    assert.deepStrictEqual([lama.s, JSON.parse(JSON.stringify(lama.b))], [undefined, { GURU: 3 }]);
    const s = p.panggil(tAdmin, 'statistik');
    assert.deepStrictEqual(s.hari.map((h) => h.t).slice(1), ['2026-03-02']);
    assert.ok(s.hari[0].t > '2026-03-02');
    p.props.set('ST_2020-01-01', JSON.stringify({ b: { GURU: 9 }, u: { GURU: 9 } }));
    p.props.set('ST_' + s.hari[0].t, '');                                    // hari ini belum direkod: kemasan berjalan pada catatan seterusnya
    p.panggil(tAdmin, 'muatAwal');
    assert.strictEqual(p.props.has('ST_2020-01-01'), false);
  });
  uji('kiraan gagal (cth Script Properties penuh) tidak menggagalkan app', () => {
    const p = sedia();
    const asal = p.sandbox.PropertiesService;
    p.sandbox.PropertiesService = { getScriptProperties: () => { const x = asal.getScriptProperties(); return Object.assign({}, x, { setProperty(k, v) { if (/^ST_/.test(k)) throw new Error('kuota'); return x.setProperty(k, v); } }); } };
    assert.ok(p.panggil(tAdmin, 'muatAwal'));
    p.sandbox.PropertiesService = asal;
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
