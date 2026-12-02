/* Ujian API ID DELIMa (apps-script/delima/Delima.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/delima/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiData, tokenUji, KEPALA_MURID } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
  return err.message;
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const ADMIN = 'ibrahim.kadri@kusess.edu.my', HAMIDAH = 'g-10000001@moe-dl.edu.my', HAZLIZA = 'hazliza@kusess.edu.my';
const ta = tokenUji(ADMIN), tg = tokenUji(HAMIDAH);
function baharu(opts) { const p = muatPelayan(); isiData(p, opts); p.jam = '2026-12-02 10:00:00'; p.sandbox.console = { error() {}, log() {}, warn() {} }; return p; }
const tab = (p, n) => p.ss.sheets[n];
const mohon = (p, d) => p.panggil('', 'mohon', d);
const AHMAD = { jenis: 'murid', nama: 'AHMAD BIN ALI', idDelima: 'm-1000001@moe-dl.edu.my', kp: '130101101231' };
const GURU = { jenis: 'guru', idDelima: HAMIDAH, telefon: '0123456701' };
const POLA_KL = /^[a-z]{4,8}[1-9]\d{1,5}$/;
const barisMohon = (p) => tab(p, 'Reset DELIMa').d.slice(1);

console.log('\n== Akses: borang terbuka, senarai untuk admin sahaja ==');
{
  const p = baharu();
  uji('orang awam: muatAwal tanpa token memulangkan maklumat asas sahaja; tiada tab dicipta', () => {
    sama(p.panggil('', 'muatAwal'), { versi: '1.1.0', sekolah: 'SM Sains Kuala Selangor', url: 'https://mykusess.web.app/delima/', domain: 'moe-dl.edu.my', admin: false });
    assert.strictEqual(tab(p, 'Reset DELIMa'), undefined);
  });
  uji('guru yang log masuk bukan admin: tiada senarai; fungsi admin ditolak', () => {
    sama(p.panggil(tg, 'muatAwal'), { versi: '1.1.0', sekolah: 'SM Sains Kuala Selangor', url: 'https://mykusess.web.app/delima/', domain: 'moe-dl.edu.my', admin: false, emel: HAMIDAH });
    [['senarai'], ['bilMenunggu'], ['selesai', 'dl1'], ['tolak', 'dl1']].forEach((a) => {
      tolak(() => p.panggil(tg, ...a), /^TIADA_AKSES: Hanya admin MyKUSESS boleh/);
      tolak(() => p.panggil('', ...a), /^SESI_TAMAT/);
      tolak(() => p.panggil(tokenUji(ADMIN, { __sig: 'palsu' }), ...a), /^SESI_TAMAT/);
    });
  });
  uji('fungsi dalaman tidak boleh dipanggil', () => {
    ['padanMurid_', 'padanGuru_', 'permohonan_', 'kataLaluan_', 'senarai_', 'tindakan_', 'tab_', 'delimaUji', 'doPost', 'constructor', ''].forEach((f) =>
      tolak(() => p.panggil(ta, f), /Fungsi tidak dikenali/));
  });
  uji('admin: muatAwal membawa senarai (kosong); tab belum dicipta oleh bacaan', () => {
    const d = p.panggil(ta, 'muatAwal');
    sama([d.admin, d.emel, d.kini, d.senarai], [true, ADMIN, '2026-12-02 10:00:00', { menunggu: [], selesai: [] }]);
    sama(p.panggil(ta, 'bilMenunggu'), { menunggu: 0 });
    assert.strictEqual(tab(p, 'Reset DELIMa'), undefined);
  });
}

console.log('\n== Murid: nama penuh + ID DELIMa + No. KP ==');
{
  const p = baharu();
  const sebelum = JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d]);
  let kl = '';
  uji('ketiga-tiganya sepadan → kata laluan sementara (perkataan + nombor, 8–12 aksara); direkodkan sebagai Menunggu', () => {
    const h = mohon(p, AHMAD);
    kl = h.kataLaluan;
    sama([h.jenis, h.idDelima, h.masa, h.sedia, Object.keys(h).sort()], ['murid', 'm-1000001@moe-dl.edu.my', '2026-12-02 10:00:00', false, ['idDelima', 'jenis', 'kataLaluan', 'masa', 'sedia']]);
    assert.ok(POLA_KL.test(kl) && kl.length >= 8 && kl.length <= 12, kl);
    sama(tab(p, 'Reset DELIMa').d[0], ['ID', 'Masa', 'Jenis', 'Nama', 'ID DELIMa', 'Kelas', 'Kata Laluan Sementara', 'Status', 'Diselesaikan Pada', 'Oleh', 'Catatan']);
    const r = barisMohon(p);
    assert.strictEqual(r.length, 1); assert.ok(/^dl[0-9a-f]{10}$/.test(r[0][0]));
    sama(r[0].slice(1), ['2026-12-02 10:00:00', 'Murid', 'AHMAD BIN ALI', 'm-1000001@moe-dl.edu.my', 'T1 BERLIAN', kl, 'Menunggu', '', '', '']);
  });
  uji('permohonan berulang semasa masih menunggu → kata laluan yang SAMA, tiada baris baharu', () => {
    p.jam = '2026-12-02 11:30:00';
    const h = mohon(p, AHMAD);
    sama([h.kataLaluan, h.sedia, h.masa], [kl, true, '2026-12-02 10:00:00']);
    assert.strictEqual(barisMohon(p).length, 1);
  });
  uji('ejaan yang setara diterima: huruf kecil, ruang berlebihan, ID tanpa domain, KP bersempang, bt = BINTI, sifar di hadapan KP hilang dalam Sheet', () => {
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'murid', nama: '  siti  aisyah bt. omar ', idDelima: ' M-1000002 ', kp: '130202 10 1232' }).kataLaluan));
    tab(p, 'Users').d[3][KEPALA_MURID.indexOf('No KP')] = 50303101233;          // nombor: sifar di hadapan hilang
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'murid', nama: 'Chong Wei Ming', idDelima: 'm-1000003@MOE-DL.edu.my', kp: '050303-10-1233' }).kataLaluan));
    sama(barisMohon(p).map((r) => [r[3], r[5]]), [['AHMAD BIN ALI', 'T1 BERLIAN'], ['SITI AISYAH BINTI OMAR', 'T1 BERLIAN'], ['CHONG WEI MING', 'T1 DELIMA']]);
  });
  uji('satu medan salah → mesej yang sama (tidak menyatakan medan mana), tiada apa-apa daripada rekod, tiada baris ditulis', () => {
    const mesej = [
      { jenis: 'murid', nama: 'NUR IMAN BINTI HASAN', idDelima: 'm-1000004@moe-dl.edu.my', kp: '120404101234' },       // nama salah eja
      { jenis: 'murid', nama: 'NUR IMAN BINTI HASSAN', idDelima: 'm-1000004@moe-dl.edu.my', kp: '120404101235' },      // KP salah
      { jenis: 'murid', nama: 'NUR IMAN BINTI HASSAN', idDelima: 'm-1000001@moe-dl.edu.my', kp: '120404101234' },      // ID murid lain
      { jenis: 'murid', nama: 'ORANG TIADA', idDelima: 'm-9999999@moe-dl.edu.my', kp: '120404101234' }                 // ID tiada dalam rekod
    ].map((d) => tolak(() => mohon(p, d), /^TIDAK_SEPADAN: Maklumat yang diisi tidak sepadan dengan rekod sekolah/));
    assert.strictEqual(new Set(mesej).size, 1);
    assert.ok(!/HASSAN|INTAN|T2|1234/.test(mesej[0]));
    assert.strictEqual(barisMohon(p).length, 3);
  });
  uji('murid tanpa No. KP dalam tab Users: No. KP disemak dalam tab APDM (nama yang sama); ID guru dalam borang murid tidak sepadan', () => {
    tolak(() => mohon(p, { jenis: 'murid', nama: 'RAJ A/L KUMAR', idDelima: 'm-1000005@moe-dl.edu.my', kp: '120505101299' }), /^TIDAK_SEPADAN/);
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'murid', nama: 'Raj al Kumar', idDelima: 'm-1000005@moe-dl.edu.my', kp: '120505101235' }).kataLaluan));
    tolak(() => mohon(p, { jenis: 'murid', nama: 'NOR HAMIDAH BINTI AHMAD', idDelima: HAMIDAH, kp: '800101101234' }), /^TIDAK_SEPADAN/);
    // No. KP dalam tab Users diutamakan: No. KP APDM yang berbeza bagi nama yang sama tidak diterima
    tab(p, 'APDM').d[1][1] = '130101101200';
    tolak(() => mohon(p, Object.assign({}, AHMAD, { idDelima: 'm-1000001', kp: '130101101200' })), /^TIDAK_SEPADAN/);
    tab(p, 'APDM').d[1][1] = '130101-10-1231';
  });
  uji('input tidak sah ditolak sebelum rekod dibaca; ID bukan @moe-dl.edu.my ditolak', () => {
    const baca = () => tab(p, 'Users').bilBacaan;
    const awal = baca();
    tolak(() => mohon(p, null), /Permohonan tidak sah/);
    tolak(() => mohon(p, { jenis: 'admin', idDelima: 'x' }), /Pilih Murid atau Guru/);
    tolak(() => mohon(p, Object.assign({}, AHMAD, { idDelima: '' })), /Isi ID DELIMa/);
    tolak(() => mohon(p, Object.assign({}, AHMAD, { idDelima: 'ahmad@gmail.com' })), /ID DELIMa mesti berakhir dengan @moe-dl\.edu\.my/);
    tolak(() => mohon(p, Object.assign({}, AHMAD, { idDelima: 'a b@c@d' })), /ID DELIMa tidak sah|mesti berakhir/);
    tolak(() => mohon(p, Object.assign({}, AHMAD, { nama: ' . ' })), /Isi nama penuh murid/);
    tolak(() => mohon(p, Object.assign({}, AHMAD, { kp: '123' })), /Isi nombor kad pengenalan/);
    tolak(() => mohon(p, { jenis: 'guru', idDelima: HAMIDAH, telefon: '12' }), /Isi nombor telefon bimbit yang sah/);
    assert.strictEqual(baca(), awal);
  });
  uji('tab Users dan UsersGuru tidak diubah', () => {
    tab(p, 'Users').d[3][KEPALA_MURID.indexOf('No KP')] = '050303101233';
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d]), sebelum);
  });
}

console.log('\n== Tab Users tanpa lajur No. KP (keadaan sebenar): No. KP daripada tab APDM ==');
{
  const TANPA_KP = KEPALA_MURID.filter((h) => h !== 'No KP');
  const p = baharu({ kepalaMurid: TANPA_KP });
  const sebelum = JSON.stringify([tab(p, 'Users').d, tab(p, 'APDM').d]);
  uji('nama + ID DELIMa sepadan dengan tab Users dan No. KP sepadan dengan baris APDM yang senama → kata laluan sementara', () => {
    const h = mohon(p, { jenis: 'murid', nama: 'ahmad bin ali', idDelima: 'm-1000001', kp: '130101101231' });      // APDM: 130101-10-1231
    assert.ok(POLA_KL.test(h.kataLaluan));
    sama(barisMohon(p)[0].slice(2, 8), ['Murid', 'AHMAD BIN ALI', 'm-1000001@moe-dl.edu.my', 'T1 BERLIAN', h.kataLaluan, 'Menunggu']);
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'murid', nama: 'SITI AISYAH BINTI OMAR', idDelima: 'm-1000002@moe-dl.edu.my', kp: '130202-10-1232' }).kataLaluan));
    // ejaan berbeza antara dua tab (Users: BINTI, APDM: BT) dianggap nama yang sama
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'murid', nama: 'Nur Iman bt Hassan', idDelima: 'm-1000004@moe-dl.edu.my', kp: '120404101234' }).kataLaluan));
    sama(barisMohon(p).map((r) => r[3]), ['AHMAD BIN ALI', 'SITI AISYAH BINTI OMAR', 'NUR IMAN BINTI HASSAN']);
  });
  uji('No. KP murid lain, ID DELIMa murid lain, nama salah, murid tiada dalam APDM → mesej yang sama; tiada baris ditulis', () => {
    const mesej = [
      { jenis: 'murid', nama: 'RAJ A/L KUMAR', idDelima: 'm-1000005@moe-dl.edu.my', kp: '130101101231' },          // No. KP Ahmad
      { jenis: 'murid', nama: 'RAJ A/L KUMAR', idDelima: 'm-1000001@moe-dl.edu.my', kp: '120505101235' },          // nama + No. KP Raj dengan ID Ahmad
      { jenis: 'murid', nama: 'AHMAD BIN ALI', idDelima: 'm-1000005@moe-dl.edu.my', kp: '130101101231' },          // nama + No. KP Ahmad dengan ID Raj
      { jenis: 'murid', nama: 'RAJ KUMAR', idDelima: 'm-1000005@moe-dl.edu.my', kp: '120505101235' },              // nama tidak penuh
      { jenis: 'murid', nama: 'CHONG WEI MING', idDelima: 'm-1000003@moe-dl.edu.my', kp: '050303101233' },         // tiada dalam APDM
      { jenis: 'murid', nama: 'ALUMNI BIN LAMA', idDelima: 'm-0900006@moe-dl.edu.my', kp: '070606101236' }         // bekas murid: tiada dalam APDM
    ].map((d) => tolak(() => mohon(p, d), /^TIDAK_SEPADAN: Maklumat yang diisi tidak sepadan dengan rekod sekolah/));
    assert.strictEqual(new Set(mesej).size, 1);
    assert.strictEqual(barisMohon(p).length, 3);
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'murid', nama: 'RAJ A/L KUMAR', idDelima: 'm-1000005@moe-dl.edu.my', kp: '120505101235' }).kataLaluan));
  });
  uji('dua murid senama dalam tab Users (ID berlainan): No. KP APDM tidak boleh membuka mana-mana akaun; baris berulang bagi ID yang sama dibenarkan', () => {
    const q = baharu({ kepalaMurid: TANPA_KP }), u = tab(q, 'Users').d;
    const kembar = u[1].slice(); kembar[TANPA_KP.indexOf('Emel')] = 'm-1000099@moe-dl.edu.my';
    u.push(kembar);
    tolak(() => mohon(q, { jenis: 'murid', nama: 'AHMAD BIN ALI', idDelima: 'm-1000099@moe-dl.edu.my', kp: '130101101231' }), /^TIDAK_SEPADAN/);
    tolak(() => mohon(q, { jenis: 'murid', nama: 'AHMAD BIN ALI', idDelima: 'm-1000001@moe-dl.edu.my', kp: '130101101231' }), /^TIDAK_SEPADAN/);
    u[u.length - 1][TANPA_KP.indexOf('Emel')] = 'm-1000001@moe-dl.edu.my';          // baris kedua bagi murid yang sama
    assert.ok(POLA_KL.test(mohon(q, { jenis: 'murid', nama: 'AHMAD BIN ALI', idDelima: 'm-1000001@moe-dl.edu.my', kp: '130101101231' }).kataLaluan));
  });
  uji('tab APDM hanya dibaca apabila ID dan nama sudah sepadan; tab Users dan APDM tidak diubah', () => {
    const a = tab(p, 'APDM'); a.bilBacaan = 0;
    tolak(() => mohon(p, { jenis: 'murid', nama: 'ORANG LAIN', idDelima: 'm-1000001@moe-dl.edu.my', kp: '130101101231' }), /^TIDAK_SEPADAN/);
    tolak(() => mohon(p, { jenis: 'murid', nama: 'AHMAD BIN ALI', idDelima: 'm-7777777@moe-dl.edu.my', kp: '130101101231' }), /^TIDAK_SEPADAN/);
    assert.strictEqual(a.bilBacaan, 0);
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'APDM').d]), sebelum);
  });
}

console.log('\n== Guru: ID DELIMa + nombor telefon ==');
{
  const p = baharu();
  uji('sepadan (mana-mana format nombor) → kata laluan sementara; nama guru direkodkan daripada UsersGuru', () => {
    const h = mohon(p, GURU);
    assert.ok(POLA_KL.test(h.kataLaluan)); sama([h.jenis, h.idDelima, h.sedia], ['guru', HAMIDAH, false]);
    ['012-345 6701', '+60 12-345 6701', '60123456701', '123456701'].forEach((t) => sama([mohon(p, Object.assign({}, GURU, { telefon: t })).kataLaluan, barisMohon(p).length], [h.kataLaluan, 1]));
    sama(barisMohon(p)[0].slice(2, 8), ['Guru', 'NOR HAMIDAH BINTI AHMAD', HAMIDAH, '', h.kataLaluan, 'Menunggu']);
  });
  uji('sel telefon dengan dua nombor; ID DELIMa pada baris yang juga ada emel lain', () => {
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'guru', idDelima: 'g-10000006', telefon: '019-300 2591' }).kataLaluan));
    tab(p, 'UsersGuru').d[4][4] = '03-3289 1234 / 017-888 9999';
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'guru', idDelima: 'g-10000003@moe-dl.edu.my', telefon: '0178889999' }).kataLaluan));
  });
  uji('nombor salah, guru tanpa nombor, nombor guru lain, emel @kusess.edu.my → ditolak tanpa mendedahkan apa-apa', () => {
    const q = baharu();
    const m1 = tolak(() => mohon(q, Object.assign({}, GURU, { telefon: '0123456702' })), /^TIDAK_SEPADAN: Maklumat yang diisi tidak sepadan dengan rekod sekolah\. Semak ID DELIMa dan nombor telefon/);
    const m2 = tolak(() => mohon(q, { jenis: 'guru', idDelima: 'g-10000003@moe-dl.edu.my', telefon: '0123456701' }), /^TIDAK_SEPADAN/);
    const m3 = tolak(() => mohon(q, { jenis: 'guru', idDelima: 'g-55555555@moe-dl.edu.my', telefon: '0123456701' }), /^TIDAK_SEPADAN/);
    sama([m1 === m2, m2 === m3], [true, true]);
    tolak(() => mohon(q, { jenis: 'guru', idDelima: HAZLIZA, telefon: '0123456702' }), /ID DELIMa mesti berakhir dengan @moe-dl\.edu\.my/);
    tolak(() => mohon(q, { jenis: 'guru', idDelima: 'm-1000001@moe-dl.edu.my', telefon: '0123456701' }), /^TIDAK_SEPADAN/);      // ID murid dalam borang guru
    assert.strictEqual(tab(q, 'Reset DELIMa'), undefined);
  });
}

console.log('\n== Had percubaan ==');
{
  uji('lima percubaan gagal bagi satu ID → ID itu disekat 30 minit walaupun maklumat kemudian betul; ID lain tidak terjejas', () => {
    const p = baharu(), salah = Object.assign({}, AHMAD, { kp: '130101101299' });
    for (let i = 0; i < 5; i++) tolak(() => mohon(p, salah), /^TIDAK_SEPADAN/);
    tolak(() => mohon(p, salah), /^TERLALU_KERAP: Terlalu banyak percubaan yang tidak sepadan bagi ID DELIMa ini\. Cuba lagi selepas 30 minit/);
    tolak(() => mohon(p, AHMAD), /^TERLALU_KERAP/);
    sama([...p.cache.entries()].filter((x) => x[0].indexOf('dl_cuba_') === 0).map((x) => [x[1].v, x[1].saat]), [['5', 1800]]);
    assert.ok(POLA_KL.test(mohon(p, GURU).kataLaluan));
    assert.ok(![...p.cache.keys()].some((k) => /1000001|ahmad/i.test(k)), 'kunci cache tidak mengandungi ID DELIMa');
  });
  uji('percubaan yang berjaya tidak dikira sebagai gagal', () => {
    const p = baharu();
    for (let i = 0; i < 8; i++) mohon(p, AHMAD);
    assert.strictEqual([...p.cache.keys()].filter((k) => k.indexOf('dl_cuba_') === 0).length, 0);
  });
  uji('had seluruh sistem: 150 permohonan dalam 10 minit', () => {
    const p = baharu();
    for (let i = 0; i < 150; i++) mohon(p, GURU);
    tolak(() => mohon(p, GURU), /^TERLALU_KERAP: Terlalu banyak permohonan sedang diterima/);
  });
}

console.log('\n== Admin: senarai, selesai, tolak ==');
{
  const p = baharu();
  const k1 = mohon(p, AHMAD).kataLaluan;
  p.jam = '2026-12-02 10:05:00';
  const k2 = mohon(p, GURU).kataLaluan;
  let id1 = '', id2 = '';
  uji('senarai menunggu (yang paling lama dahulu) dengan kata laluan sementara; lencana = 2', () => {
    const s = p.panggil(ta, 'senarai');
    id1 = s.menunggu[0].id; id2 = s.menunggu[1].id;
    sama(s.menunggu.map((x) => [x.jenis, x.nama, x.idDelima, x.kelas, x.kataLaluan, x.status, x.masa]),
      [['Murid', 'AHMAD BIN ALI', 'm-1000001@moe-dl.edu.my', 'T1 BERLIAN', k1, 'Menunggu', '2026-12-02 10:00:00'], ['Guru', 'NOR HAMIDAH BINTI AHMAD', HAMIDAH, '', k2, 'Menunggu', '2026-12-02 10:05:00']]);
    sama([s.selesai, p.panggil(ta, 'bilMenunggu'), p.panggil(ta, 'muatAwal').senarai.menunggu.length], [[], { menunggu: 2 }, 2]);
  });
  uji('tandakan selesai: status, masa dan admin direkodkan; kata laluan sementara dipadam daripada tab dan tidak dihantar lagi', () => {
    p.jam = '2026-12-02 14:00:00';
    const s = p.panggil(ta, 'selesai', id1, '  sudah   direset ');
    sama(s.menunggu.map((x) => x.id), [id2]);
    sama(s.selesai, [{ id: id1, masa: '2026-12-02 10:00:00', jenis: 'Murid', nama: 'AHMAD BIN ALI', idDelima: 'm-1000001@moe-dl.edu.my', kelas: 'T1 BERLIAN', status: 'Selesai',
      pada: '2026-12-02 14:00:00', oleh: ADMIN, catatan: 'sudah direset' }]);
    sama(barisMohon(p)[0].slice(6), ['', 'Selesai', '2026-12-02 14:00:00', ADMIN, 'sudah direset']);
    assert.ok(JSON.stringify(tab(p, 'Reset DELIMa').d).indexOf(k1) < 0);
    sama(p.panggil(ta, 'bilMenunggu'), { menunggu: 1 });
  });
  uji('tindakan kedua pada permohonan yang sama, id tidak wujud → ditolak', () => {
    tolak(() => p.panggil(ta, 'selesai', id1), /Permohonan ini sudah ditandakan selesai oleh ibrahim\.kadri@kusess\.edu\.my/);
    tolak(() => p.panggil(ta, 'tolak', id1), /sudah ditandakan selesai/);
    tolak(() => p.panggil(ta, 'selesai', 'dl0000000000'), /Permohonan tidak dijumpai/);
    tolak(() => p.panggil(ta, 'selesai'), /Permohonan tidak dijumpai/);
  });
  uji('tolak: status Ditolak, kata laluan dipadam; catatan dihadkan 200 aksara dan tidak boleh menjadi formula', () => {
    const s = p.panggil(ta, 'tolak', id2, '=HYPERLINK("x") ' + 'y'.repeat(300));
    sama([s.menunggu, s.selesai[0].status, s.selesai[0].catatan.length, s.selesai.map((x) => x.id)], [[], 'Ditolak', 200, [id2, id1]]);
    assert.strictEqual(barisMohon(p)[1][6], '');
  });
  uji('selepas selesai, permohonan baharu bagi ID yang sama → baris baharu dengan kata laluan baharu', () => {
    const h = mohon(p, AHMAD);
    sama([h.sedia, barisMohon(p).length, p.panggil(ta, 'bilMenunggu')], [false, 3, { menunggu: 1 }]);
    assert.ok(POLA_KL.test(h.kataLaluan));
  });
  uji('admin hanya melihat 50 permohonan selesai yang terbaharu', () => {
    const q = baharu(), t = q.nilai('tab_')(true);
    for (let i = 0; i < 60; i++) t.sh.d.push(['dl' + ('000000000' + i).slice(-10), '2026-11-01 08:00:00', 'Murid', 'MURID ' + i, 'm-' + i + '@moe-dl.edu.my', 'T1', '', 'Selesai', '2026-11-02 08:00:00', ADMIN, '']);
    const s = q.panggil(ta, 'senarai');
    sama([s.selesai.length, s.selesai[0].nama, s.selesai[49].nama], [50, 'MURID 59', 'MURID 10']);
  });
}

console.log('\n== Kata laluan sementara ==');
{
  const p = baharu();
  uji('3000 kata laluan: perkataan Melayu daripada senarai + nombor, 8–12 aksara, sekurang-kurangnya 2 digit, digit pertama bukan sifar, bukan digit berulang', () => {
    const jana = p.nilai('kataLaluan_'), kata = p.nilai('DL_KATA'), set = new Set(), panjang = new Set();
    for (let i = 0; i < 3000; i++) {
      const k = jana(), m = /^([a-z]+)(\d+)$/.exec(k);
      assert.ok(m && k.length >= 8 && k.length <= 12 && kata.includes(m[1]) && m[2].length >= 2 && m[2][0] !== '0' && !/^(\d)\1+$/.test(m[2]), k);
      set.add(k); panjang.add(k.length);
    }
    assert.ok(set.size > 2500, 'terlalu banyak ulangan: ' + set.size);
    sama([...panjang].sort((a, b) => a - b), [8, 9, 10, 11, 12]);
  });
  uji('senarai perkataan: 4–8 huruf kecil, tiada ulangan', () => {
    const kata = p.nilai('DL_KATA');
    assert.ok(kata.length >= 50 && kata.every((k) => /^[a-z]{4,8}$/.test(k)) && new Set(kata).size === kata.length);
  });
}

console.log('\n== Rekod sekolah tidak dapat dibaca ==');
{
  uji('tab Users tiada / lajur No. KP tiada / lajur telefon tiada → RALAT_SISTEM tanpa butiran teknikal; tidak dikira percubaan gagal', () => {
    const a = baharu({ murid: false });
    const m = tolak(() => mohon(a, AHMAD), /^RALAT_SISTEM: Rekod sekolah tidak dapat disemak buat masa ini/);
    assert.ok(!/Users|Tab|lajur/i.test(m));
    const b = baharu({ kepalaMurid: KEPALA_MURID.filter((h) => h !== 'No KP'), apdm: false });       // tiada No. KP dalam Users dan tiada tab APDM
    tolak(() => mohon(b, AHMAD), /^RALAT_SISTEM/);
    const b2 = baharu({ kepalaMurid: KEPALA_MURID.filter((h) => h !== 'No KP') });
    tab(b2, 'APDM').d[0][1] = 'CATATAN';                                                                  // tab APDM tanpa lajur No. KP
    tolak(() => mohon(b2, AHMAD), /^RALAT_SISTEM/);
    const c = baharu();
    tab(c, 'UsersGuru').d[1][4] = 'Catatan';
    tolak(() => mohon(c, GURU), /^RALAT_SISTEM/);
    assert.strictEqual([...a.cache.keys(), ...b.cache.keys(), ...c.cache.keys()].filter((k) => k.indexOf('dl_cuba_') === 0).length, 0);
  });
}

console.log('\n== Diagnosis ==');
{
  uji('delimaUji melog lajur yang dikesan, bilangan yang boleh memohon dan contoh kata laluan; mencipta tab permohonan sahaja', () => {
    const p = baharu(), log = [], sebelum = JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d]);
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('delimaUji')();
    assert.ok(log.some((x) => /^Tab %s: %s baris data \(tajuk/.test(x)) && log.some((x) => /BOLEH MEMOHON/.test(x)) && log.some((x) => /boleh memohon/.test(x)) && log.some((x) => /^Contoh kata laluan sementara/.test(x)) && log.some((x) => /Semakan token Firebase/.test(x)));
    assert.ok(!log.some((x) => /RALAT/.test(x)), log.join('\n'));
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d]), sebelum);
    sama(tab(p, 'Reset DELIMa').d.length, 1);
  });
  uji('GET /exec memulangkan versi', () => {
    const p = baharu();
    sama(JSON.parse(p.doGet().teks), { ok: true, app: 'ID DELIMa MyKUSESS API', versi: '1.1.0' });
  });
}

console.log('\n== Rekod bertanda TPS (telah pindah sekolah): permohonan tidak diterima ==');
{
  uji('guru bertanda TPS: permohonan ditolak sebagai tidak sepadan dan tiada permohonan direkod; guru lain tidak terjejas', () => {
    const p = baharu(), d = tab(p, 'UsersGuru').d, b = d.find((r) => r[1] === 'NOR HAMIDAH BINTI AHMAD');
    b[1] = 'TPS NOR HAMIDAH BINTI AHMAD';
    tolak(() => mohon(p, GURU), /^TIDAK_SEPADAN: Maklumat yang diisi tidak sepadan dengan rekod sekolah/);
    assert.strictEqual(tab(p, 'Reset DELIMa'), undefined);
    assert.ok(POLA_KL.test(mohon(p, { jenis: 'guru', idDelima: 'g-10000006', telefon: '019-300 2591' }).kataLaluan));
    b[1] = 'NOR HAMIDAH BINTI AHMAD';
    assert.ok(POLA_KL.test(mohon(p, GURU).kataLaluan));
  });
  uji('murid yang kelasnya TPS: permohonan ditolak sebagai tidak sepadan; kelas dipulihkan = diterima semula', () => {
    const p = baharu(), u = tab(p, 'Users').d, h = u.find((r) => r.indexOf('Emel') >= 0), b = u.find((r) => r[h.indexOf('Emel')] === AHMAD.idDelima), iK = h.indexOf('Kelas');
    const asal = b[iK];
    b[iK] = 'TPS';
    tolak(() => mohon(p, AHMAD), /^TIDAK_SEPADAN: Maklumat yang diisi tidak sepadan dengan rekod sekolah/);
    b[iK] = asal;
    assert.ok(POLA_KL.test(mohon(p, AHMAD).kataLaluan));
  });
  uji('murid ujian yang sedia bertanda TPS (Tahap/Tgkt dan Kelas = TPS) tidak boleh memohon walaupun nama, ID dan No. KP betul', () => {
    const p = baharu();
    tolak(() => mohon(p, { jenis: 'murid', nama: 'MURID TPS', idDelima: 'm-1100007@moe-dl.edu.my', kp: '140707101237' }), /^TIDAK_SEPADAN/);
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  uji('borang awam: setiap bukaan dikira (AWAM), permohonan tidak dikira sebagai bukaan; hanya admin membaca statistik', () => {
    const p = baharu();
    p.panggil('', 'muatAwal'); p.panggil('', 'muatAwal'); mohon(p, AHMAD); p.panggil(tg, 'muatAwal'); p.panggil(ta, 'muatAwal');
    const s = p.panggil(ta, 'statistik');
    sama([s.modul, s.hariIni, s.hari[0].buka, s.hari[0].pengguna], ['delima', '2026-12-02', { AWAM: 3, ADMIN: 1 }, { AWAM: 1, ADMIN: 1 }]);
    tolak(() => p.panggil(tg, 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    assert.ok(!/@|AHMAD|130101/.test(p.props.get('ST_2026-12-02')));
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
