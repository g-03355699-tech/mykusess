/* Ujian API Wargaku (apps-script/warga/Warga.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/warga/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiData, tokenUji, KEPALA_MURID, KEPALA_APDM, ID_FOLDER_GURU, PNG } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 12).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const HAMIDAH = 'g-10000001@moe-dl.edu.my', HAZLIZA = 'hazliza@kusess.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const LUAR = 'g-99999999@moe-dl.edu.my', MURID = 'm-1000001@moe-dl.edu.my';
function baharu(opts) { const p = muatPelayan(); isiData(p, opts); p.jam = '2026-11-29 10:00:00'; return p; }
const tab = (p, n) => p.ss.sheets[n];
const objek = (b) => { const o = {}; b.tajuk.forEach((t, i) => { o[t.tajuk] = b.n[i]; }); return o; };
const AHMAD = '2|AHMAD BIN ALI', SITI = '3|SITI AISYAH BINTI OMAR', CHONG = '4|CHONG WEI MING', IMAN = '5|NUR IMAN BINTI HASSAN', RAJ = '6|RAJ A/L KUMAR';

console.log('\n== Akses: hanya guru (data sulit) ==');
{
  const p = baharu();
  uji('token tiada / palsu ditolak; fungsi dalaman tidak boleh dipanggil', () => {
    tolak(() => p.panggil('', 'muatAwal'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { __sig: 'palsu' }), 'murid'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { aud: 'lain' }), 'muatAwal'), /^AKSES_DITOLAK/);
    ['guru_', 'jadual_', 'tetapan_', 'petaFail_', 'lakaran_', 'tulisSel_', 'wajibGuru_', 'sahToken_', 'wargaUji', 'doPost', 'constructor', ''].forEach((f) =>
      tolak(() => p.panggil(tokenUji(ADMIN), f), /Fungsi tidak dikenali/));
  });
  uji('bukan guru (murid, guru sekolah lain, Gmail): peranan TIADA tanpa sebarang data; semua fungsi lain ditolak', () => {
    [MURID, LUAR, 'orang@gmail.com'].forEach((e) => {
      const d = p.panggil(tokenUji(e), 'muatAwal');
      sama([d.peranan, d.sebab, d.guru === undefined, d.tetapan === undefined], ['TIADA', 'BUKAN_GURU', true, true]);
      assert.ok(!/HAMIDAH|AHMAD BIN ALI|0123456701/.test(JSON.stringify(d)));
      [['guru'], ['murid'], ['eksportKelas', 'T1', 'BERLIAN'], ['butiran', 'murid', AHMAD], ['butiran', 'guru', '3|NOR HAMIDAH BINTI AHMAD'], ['apdm', AHMAD], ['gambar', 'murid', [AHMAD], 'kecil'],
        ['simpan', 'murid', AHMAD, { Kelas: 'X' }], ['tambah', 'murid', { Nama: 'X' }], ['padam', 'murid', AHMAD], ['simpanTetapan', null]].forEach((a) =>
        tolak(() => p.panggil(tokenUji(e), ...a), /^TIADA_AKSES: Akaun .* tiada dalam senarai guru SM Sains Kuala Selangor/));
    });
    assert.strictEqual(tab(p, 'Users').d.length, 9); assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('guru: senarai guru disertakan dalam muatAwal, TANPA lajur sulit (Password); tetapan penuh tidak dihantar', () => {
    const d = p.panggil(tokenUji(HAZLIZA), 'muatAwal');
    sama([d.peranan, d.admin, d.nama, d.versi], ['GURU', false, 'HAZLIZA BINTI ABD HALIM', '1.6.0']);
    sama(d.guru.tajuk.map((t) => t.tajuk), ['ID', 'Nama', 'Emel', 'Jawatan', 'No Telefon', 'Gambar']);
    assert.ok(!/rahsia/.test(JSON.stringify(d)));
    sama(d.tetapan, { adaApdm: true, ralatMurid: '' });
    sama(d.guru.peranan, { nama: 'Nama', sub: 'Jawatan', gambar: 'Gambar', emel: 'Emel' });
    // susunan baris Google Sheet, bukan abjad
    sama(d.guru.rekod.map((r) => r.id), ['3|NOR HAMIDAH BINTI AHMAD', '4|HAZLIZA BINTI ABD HALIM', '5|SALIZA BINTI ABDUL GHANI', '6|CIKGU TANPA EMEL', '7|IBRAHIM BIN KADRI']);
    sama(objek({ tajuk: d.guru.tajuk, n: d.guru.rekod[0].n }), { ID: 'G001', Nama: 'NOR HAMIDAH BINTI AHMAD', Emel: 'g-10000001@moe-dl.edu.my', Jawatan: 'Guru Fizik', 'No Telefon': '0123456701', Gambar: 'UsersGuru_Images/hamidah.Gambar.090101.jpg' });
    sama(p.panggil(tokenUji(HAZLIZA), 'guru'), d.guru);
  });
  uji('admin: semua lajur termasuk yang disorok (ditanda), dan tetapan penuh', () => {
    const d = p.panggil(tokenUji(ADMIN), 'muatAwal');
    assert.strictEqual(d.admin, true);
    sama(d.guru.tajuk.filter((t) => t.sorok).map((t) => t.tajuk), ['Password']);
    assert.ok(/rahsia1/.test(JSON.stringify(d.guru)));
    sama([d.tetapan.auto, d.tetapan.folder], [true, ['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou', '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII']]);
    sama(d.tetapan.murid.sorok, ['IDMyKusess', 'PIN']);
    sama(d.tetapan.murid.peranan, { nama: 'Nama', tingkatan: 'Tahap/Tgkt', kelas: 'Kelas', gambar: 'Gambar', emel: 'Emel', jantina: '', rumah: '', kp: 'No KP', qr: 'IDMyKusess', kunci: 'No KP' });
    sama([d.tetapan.guru.buang, d.tetapan.murid.buang, d.tetapan.apdm.buang], [[], [], []]);
    sama(d.tetapan.apdm.peranan, { nama: 'NAMA', kunci: 'NO. PENGENALAN' });
    sama(d.tetapan.apdm.tajuk, KEPALA_APDM);
  });
  uji('sheet guru tidak dapat dibaca: peranan TIADA (SEMAK_GAGAL), bukan ranap', () => {
    const q = muatPelayan();
    sama([q.panggil(tokenUji(HAMIDAH), 'muatAwal').sebab], ['SEMAK_GAGAL']);
  });
}

console.log('\n== Portal MyKUSESS: aksesPortal (jubin guru) ==');
{
  const p = baharu();
  tab(p, 'UsersGuru').d.push(['G007', 'TPS ZAINAB BINTI OSMAN', 'g-10000007@moe-dl.edu.my', 'Guru Sejarah', '', '', ''],
    ['G008', 'KAMAL BIN SALMI', 'g-10000008@moe-dl.edu.my, kamal.salmi@gmail.com', 'Guru', '', '', '']);
  uji('guru UsersGuru dengan ID DELIMa atau emel @kusess.edu.my: guru; jawapan hanya {guru, nama}, tanpa data lain', () => {
    sama(p.panggil(tokenUji(HAMIDAH), 'aksesPortal'), { guru: true, nama: 'NOR HAMIDAH BINTI AHMAD' });
    sama(p.panggil(tokenUji(HAZLIZA), 'aksesPortal'), { guru: true, nama: 'HAZLIZA BINTI ABD HALIM' });
    sama(p.panggil(tokenUji('g-10000008@moe-dl.edu.my'), 'aksesPortal'), { guru: true, nama: 'KAMAL BIN SALMI' });
    sama(p.panggil(tokenUji(ADMIN), 'aksesPortal'), { guru: true, admin: true });
  });
  uji('emel peribadi pada baris guru (Gmail): bukan guru (DOMAIN); murid, guru sekolah lain dan Gmail luar: BUKAN_GURU; TPS: PINDAH', () => {
    sama(p.panggil(tokenUji('kamal.salmi@gmail.com'), 'aksesPortal'), { guru: false, sebab: 'DOMAIN' });
    [MURID, LUAR, 'orang@gmail.com'].forEach((e) => sama(p.panggil(tokenUji(e), 'aksesPortal'), { guru: false, sebab: 'BUKAN_GURU' }));
    sama(p.panggil(tokenUji('g-10000007@moe-dl.edu.my'), 'aksesPortal'), { guru: false, sebab: 'PINDAH' });
  });
  uji('tanpa token ditolak; Sheet guru tidak dapat dibaca → SEMAK_GAGAL; tidak dikira sebagai bukaan Wargaku dalam statistik', () => {
    tolak(() => p.panggil('', 'aksesPortal'), /^SESI_TAMAT/);
    sama(muatPelayan().panggil(tokenUji(HAMIDAH), 'aksesPortal'), { guru: false, sebab: 'SEMAK_GAGAL' });
    assert.strictEqual([...p.props.keys()].filter((k) => /^ST_/.test(k)).length, 0);
  });
}

console.log('\n== Murid: indeks, butiran, APDM ==');
{
  const p = baharu();
  const tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN);
  uji('indeks murid: tingkatan & kelas (untuk pohon dan carian), baris tanpa nama diabaikan, tanpa butiran peribadi', () => {
    const m = p.panggil(tg, 'murid');
    sama([m.jumlah, m.tingkatan, m.kelas], [7, ['T1', 'T2', 'T5 [2024]', 'TPS'], ['BERLIAN', 'DELIMA', 'INTAN', 'NILAM', 'TPS']]);
    sama(m.baris.slice(0, 3), [['AHMAD BIN ALI', 0, 0, 2], ['SITI AISYAH BINTI OMAR', 0, 0, 3], ['CHONG WEI MING', 0, 1, 4]]);
    sama(m.baris[m.baris.length - 2], ['ALUMNI BIN LAMA', 2, 3, 8]);
    assert.ok(!/@moe-dl|1301011|MK00|1111/.test(JSON.stringify(m)));
  });
  uji('butiran murid: guru tidak menerima lajur sulit (IDMyKusess, PIN); admin menerimanya bertanda', () => {
    const b = p.panggil(tg, 'butiran', 'murid', AHMAD);
    sama(objek(b), { Nama: 'AHMAD BIN ALI', 'Tahap/Tgkt': 'T1', Kelas: 'BERLIAN', Dormitri: 'A1', Emel: 'm-1000001@moe-dl.edu.my', 'No KP': '130101101231', Gambar: 'Users_Images/ahmad.Gambar.101010.jpg' });
    sama([b.id, b.peranan.nama, b.peranan.tingkatan, b.peranan.kelas], [AHMAD, 'Nama', 'Tahap/Tgkt', 'Kelas']);
    const a = p.panggil(ta, 'butiran', 'murid', AHMAD);
    sama([objek(a).IDMyKusess, objek(a).PIN, a.tajuk.filter((t) => t.sorok).map((t) => t.tajuk)], ['MK001', '1111', ['IDMyKusess', 'PIN']]);
  });
  uji('id dengan nombor baris lapuk masih menemui murid melalui nama (jika unik); id tidak wujud / jenis salah ditolak', () => {
    assert.strictEqual(p.panggil(tg, 'butiran', 'murid', '99|CHONG WEI MING').id, CHONG);
    assert.strictEqual(p.panggil(tg, 'butiran', 'murid', '2|chong wei ming').id, CHONG);
    tolak(() => p.panggil(tg, 'butiran', 'murid', '2|TIADA ORANG'), /Rekod tidak dijumpai/);
    tolak(() => p.panggil(tg, 'butiran', 'murid', ''), /Rekod tidak dijumpai/);
    tolak(() => p.panggil(tg, 'butiran', 'apdm', AHMAD), /Jenis rekod tidak dikenali/);
    tolak(() => p.panggil(tg, 'gambar', 'apdm', [AHMAD]), /Jenis rekod tidak dikenali/);
  });
  uji('APDM: dipadankan melalui No. KP tanpa mengira sempang; medan kosong tidak dihantar', () => {
    const a = p.panggil(tg, 'apdm', AHMAD);
    sama([a.jumpa, a.padanan, a.berganda], [true, 'No KP = NO. PENGENALAN', 0]);
    sama(objek(a), { NAMA: 'AHMAD BIN ALI', 'NO. PENGENALAN': '130101-10-1231', JANTINA: 'LELAKI', 'TARIKH LAHIR': '01/01/2013', 'TAHUN / TINGKATAN': 'TINGKATAN SATU', 'NAMA KELAS': 'BERLIAN',
      KAUM: 'MELAYU', AGAMA: 'ISLAM', ALAMAT: 'No 1, Jalan Melawati, 45000 Kuala Selangor', 'NAMA BAPA': 'ALI BIN ABU', 'NO. TELEFON BAPA': '0191111111', 'STATUS PENGAJIAN': 'BERSEKOLAH' });
    const s = p.panggil(tg, 'apdm', SITI);                           // Users: 130202-10-1232, APDM: 130202101232
    assert.strictEqual(objek(s)['NAMA BAPA'], 'OMAR BIN SAAD'); assert.strictEqual(objek(s)['NO. TELEFON BAPA'], undefined);
    assert.strictEqual(objek(p.panggil(tg, 'apdm', IMAN)).NAMA, 'NUR IMAN BT HASSAN');      // nama berbeza ejaan, KP sama
  });
  uji('APDM tiada padanan / murid tanpa No. KP: jawapan yang jelas, bukan ralat', () => {
    sama(p.panggil(tg, 'apdm', CHONG), { jumpa: false, sebab: 'Tiada rekod APDM yang sepadan (dipadankan melalui No KP).' });
    const r = p.panggil(tg, 'apdm', RAJ);
    assert.strictEqual(r.jumpa, false); assert.ok(/tiada nilai pada lajur "No KP"/.test(r.sebab));
    tolak(() => p.panggil(tg, 'apdm', '2|TIADA'), /Rekod tidak dijumpai/);
  });
  uji('tab Users tanpa lajur No. KP: APDM dipadankan melalui nama', () => {
    const q = baharu({ kepalaMurid: KEPALA_MURID.filter((h) => h !== 'No KP') });
    const t = q.panggil(tokenUji(ADMIN), 'muatAwal').tetapan;
    sama([t.murid.peranan.kunci, t.apdm.peranan.kunci], ['Nama', 'NAMA']);
    assert.strictEqual(objek(q.panggil(tokenUji(HAMIDAH), 'apdm', RAJ))['NAMA BAPA'], 'KUMAR A/L RAMAN');
    assert.strictEqual(q.panggil(tokenUji(HAMIDAH), 'apdm', IMAN).jumpa, false);              // "BINTI" ≠ "BT"
  });
  uji('tab APDM / Users tiada: jawapan yang jelas; tab tidak dicipta', () => {
    const q = baharu({ apdm: false });
    sama(q.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan, { adaApdm: false, ralatMurid: '' });
    const a = q.panggil(tokenUji(HAMIDAH), 'apdm', AHMAD);
    assert.strictEqual(a.jumpa, false); assert.ok(/Tab "APDM" tidak dijumpai/.test(a.sebab));
    const r = baharu({ murid: false });
    assert.strictEqual(r.panggil(tokenUji(HAMIDAH), 'muatAwal').peranan, 'GURU');
    tolak(() => r.panggil(tokenUji(HAMIDAH), 'murid'), /Tab "Users" tidak dijumpai/);
    assert.strictEqual(r.ss.sheets.Users, undefined); assert.strictEqual(q.ss.sheets.APDM, undefined);
  });
}

console.log('\n== Gambar (folder Drive) ==');
{
  const p = baharu();
  const tg = tokenUji(HAMIDAH);
  uji('lakaran kecil: fail dipadankan melalui lajur gambar (laluan AppSheet), pautan Drive, emel dan No. KP (subfolder); tanpa gambar tidak disertakan', () => {
    const g = p.panggil(tg, 'gambar', 'murid', [AHMAD, SITI, CHONG, IMAN, RAJ], 'kecil');
    sama(Object.keys(g).sort(), [AHMAD, SITI, CHONG, IMAN].sort());
    Object.keys(g).forEach((k) => assert.ok(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(g[k]), g[k].slice(0, 40)));
    assert.ok(Buffer.from(g[AHMAD].split(',')[1], 'base64').toString('latin1').endsWith('w160'));
    sama([p.url.filter((u) => u === 'rest').length, p.url.filter((u) => u === 'lakaran:160').length, p.stat.fetchAll], [3, 4, 1]);      // folder murid + subfolder + folder guru; 4 lakaran dalam SATU fetchAll
  });
  uji('panggilan kedua menggunakan cache: tiada bacaan Drive lagi; saiz besar diminta berasingan (480 px)', () => {
    p.url.length = 0;
    const g = p.panggil(tg, 'gambar', 'murid', [AHMAD, SITI], 'kecil');
    assert.strictEqual(Object.keys(g).length, 2); sama(p.url, []);
    const b = p.panggil(tg, 'gambar', 'murid', [AHMAD], 'besar');
    assert.ok(Buffer.from(b[AHMAD].split(',')[1], 'base64').toString('latin1').endsWith('w480'));
    sama(p.url, ['lakaran:480']);
  });
  uji('gambar guru; id yang namanya tidak sepadan dengan baris diabaikan; paling banyak 24 sekali', () => {
    // gambar guru datang daripada folder guru yang berasingan: lajur gambar (Hamidah) dan emel pada nama fail (Saliza)
    const g = p.panggil(tg, 'gambar', 'guru', ['3|NOR HAMIDAH BINTI AHMAD', '4|HAZLIZA BINTI ABD HALIM', '5|SALIZA BINTI ABDUL GHANI'], 'kecil');
    sama(Object.keys(g), ['3|NOR HAMIDAH BINTI AHMAD', '5|SALIZA BINTI ABDUL GHANI']);
    sama(p.nilai('petaFail_')(p.nilai('WG_FOLDER_GAMBAR')).setiap, { '11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou': 4, '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII': 2 });
    sama(p.panggil(tg, 'gambar', 'murid', ['2|SITI AISYAH BINTI OMAR', '77|AHMAD BIN ALI', 'karut', ''], 'kecil'), {});
    sama(p.panggil(tg, 'gambar', 'murid', 'bukan senarai', 'kecil'), {});
    const banyak = Array.from({ length: 40 }, () => AHMAD);
    assert.strictEqual(Object.keys(p.panggil(tg, 'gambar', 'murid', banyak, 'kecil')).length, 1);
  });
  uji('Drive REST tidak tersedia → senarai fail melalui DriveApp; titik akhir lakaran gagal → lakaran DriveApp', () => {
    const q = baharu(); q.rest = false; q.lakaran = false;
    const g = q.panggil(tokenUji(HAMIDAH), 'gambar', 'murid', [AHMAD, SITI, CHONG], 'kecil');
    sama(Object.keys(g).sort(), [AHMAD, SITI, CHONG].sort());
    assert.ok(/^data:image\/png;base64,/.test(g[AHMAD]));
    assert.strictEqual(q.nilai('petaFail_')(['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou']).cara, 'DriveApp');
  });
  uji('folder gambar guru tidak dapat dibuka → gambar murid tetap dipaparkan; diagnosis menamakan folder yang gagal', () => {
    const q = baharu(); q.rest = false; q.drive.folder.get('10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII').tiadaAkses = true;
    sama(Object.keys(q.panggil(tokenUji(HAMIDAH), 'gambar', 'murid', [AHMAD], 'kecil')), [AHMAD]);
    sama(q.panggil(tokenUji(HAMIDAH), 'gambar', 'guru', ['3|NOR HAMIDAH BINTI AHMAD'], 'kecil'), {});
    const s = q.nilai('petaFail_')(q.nilai('WG_FOLDER_GAMBAR')).setiap;
    assert.ok(s['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou'] === 4 && /^RALAT: /.test(s['10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII']), JSON.stringify(s));
  });
  uji('tetapan yang disimpan sebelum v1.1.1 (folder murid sahaja) → folder guru ditambah sendiri; tetapan baharu dihormati', () => {
    const q = baharu(), ta = tokenUji(ADMIN), GURU3 = '3|NOR HAMIDAH BINTI AHMAD';
    q.props.set('WG_TETAPAN', JSON.stringify({ folder: ['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou'], guru: { sorok: ['Password'], peranan: {} }, dikemasKini: '2026-11-29 09:00:00', oleh: ADMIN }));
    sama(q.panggil(ta, 'muatAwal').tetapan.folder, ['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou', '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII']);
    sama(Object.keys(q.panggil(ta, 'gambar', 'guru', [GURU3], 'kecil')), [GURU3]);
    // admin sengaja menyimpan folder murid sahaja selepas v1.1.1 → folder guru tidak ditambah semula
    const t2 = q.panggil(ta, 'simpanTetapan', { folder: ['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou'] });
    sama([t2.folder, JSON.parse(q.props.get('WG_TETAPAN')).v], [['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou'], 2]);
    sama(q.panggil(ta, 'gambar', 'guru', [GURU3], 'kecil'), {});
  });
  uji('fail bukan gambar dalam folder (PDF) tidak pernah dihantar; folder tidak dapat dibuka → tiada gambar, bukan ralat', () => {
    assert.strictEqual(p.nilai('petaFail_')(['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou']).peta.nota, undefined);
    const q = baharu(); q.rest = false; q.drive.folder.get('11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou').tiadaAkses = true;
    sama(q.panggil(tokenUji(HAMIDAH), 'gambar', 'murid', [AHMAD], 'kecil'), {});
  });
}

console.log('\n== Tambah, ubah, padam (admin sahaja) ==');
{
  const p = baharu();
  const tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN);
  uji('guru tidak boleh menambah, mengubah atau memadam; tab APDM dibaca sahaja walaupun untuk admin', () => {
    const sebelum = JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d]);
    tolak(() => p.panggil(tg, 'simpan', 'murid', AHMAD, { Kelas: 'DELIMA' }), /^TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah rekod/);
    tolak(() => p.panggil(tg, 'simpan', 'guru', '3|NOR HAMIDAH BINTI AHMAD', { Jawatan: 'Pengetua' }), /^TIADA_AKSES/);
    tolak(() => p.panggil(tg, 'tambah', 'guru', { Nama: 'ORANG BAHARU', Emel: 'x@gmail.com' }), /^TIADA_AKSES: Hanya admin MyKUSESS boleh menambah rekod/);
    tolak(() => p.panggil(tg, 'padam', 'murid', AHMAD), /^TIADA_AKSES: Hanya admin MyKUSESS boleh memadam rekod/);
    tolak(() => p.panggil(ta, 'simpan', 'apdm', '2|AHMAD BIN ALI', { KAUM: 'X' }), /Tab APDM dibaca sahaja/);
    tolak(() => p.panggil(ta, 'padam', 'apdm', '2|AHMAD BIN ALI'), /Tab APDM dibaca sahaja/);
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d]), sebelum);
  });
  uji('admin mengubah murid: hanya sel yang berubah ditulis; lajur lain kekal; No. KP / telefon bersifar hadapan kekal sebagai teks', () => {
    const sebelum = tab(p, 'Users').d[1].slice();
    const h = p.panggil(ta, 'simpan', 'murid', AHMAD, { Nama: 'AHMAD BIN ALI', Kelas: 'DELIMA', Dormitri: 'C4', 'No KP': '030101101231', Emel: 'm-1000001@moe-dl.edu.my' });
    sama(h, { ok: true, berubah: 3, id: AHMAD, nama: 'AHMAD BIN ALI' });
    const b = tab(p, 'Users').d[1];
    sama([b[3], b[4], b[6], typeof b[6]], ['DELIMA', 'C4', '030101101231', 'string']);
    [0, 1, 2, 5, 7, 8].forEach((i) => assert.strictEqual(b[i], sebelum[i]));
    assert.strictEqual(p.nilai('nilaiSel_')('030101101231'), "'030101101231"); assert.strictEqual(p.nilai('nilaiSel_')('0123456789'), "'0123456789");
    assert.strictEqual(p.nilai('nilaiSel_')('=1+1'), "'=1+1"); assert.strictEqual(p.nilai('nilaiSel_')('BERLIAN'), 'BERLIAN'); assert.strictEqual(p.nilai('nilaiSel_')('2026'), '2026');
    assert.strictEqual(p.panggil(ta, 'simpan', 'murid', AHMAD, { Kelas: 'DELIMA' }).berubah, 0);
  });
  uji('nama boleh ditukar (id baharu dipulangkan) tetapi tidak dikosongkan; lajur yang tiada ditolak; formula tidak ditulis', () => {
    const h = p.panggil(ta, 'simpan', 'murid', SITI, { Nama: 'SITI AISYAH BT OMAR', Dormitri: '=HYPERLINK("x")' });
    sama([h.id, h.berubah], ['3|SITI AISYAH BT OMAR', 2]);
    assert.strictEqual(tab(p, 'Users').d[2][4], '=HYPERLINK("x")');             // mock membuang ' di hadapan; formula sebenar akan melontar ralat
    tolak(() => p.panggil(ta, 'simpan', 'murid', h.id, { Nama: ' ' }), /Nama tidak boleh dikosongkan/);
    tolak(() => p.panggil(ta, 'simpan', 'murid', h.id, { 'Lajur Rekaan': 'x' }), /Lajur "Lajur Rekaan" tiada dalam tab Users/);
    tolak(() => p.panggil(ta, 'simpan', 'murid', '3|SITI AISYAH BINTI OMAR', { Kelas: 'X' }), /Rekod tidak dijumpai/);
  });
  uji('admin menambah murid dan guru: baris baharu di hujung, hanya lajur yang diisi; guru baharu terus boleh log masuk', () => {
    tolak(() => p.panggil(ta, 'tambah', 'murid', { Kelas: 'NILAM' }), /Isi nama/);
    const n = tab(p, 'Users').d.length;
    const h = p.panggil(ta, 'tambah', 'murid', { Nama: 'MURID BAHARU BIN BARU', 'Tahap/Tgkt': 'T1', Kelas: 'NILAM', Emel: 'm-1900009@moe-dl.edu.my', 'No KP': '130909101239', PIN: '' });
    sama(h, { ok: true, id: (n + 1) + '|MURID BAHARU BIN BARU', nama: 'MURID BAHARU BIN BARU' });
    sama(tab(p, 'Users').d[n].slice(0, 7), [null, 'MURID BAHARU BIN BARU', 'T1', 'NILAM', null, 'm-1900009@moe-dl.edu.my', '130909101239']);
    assert.strictEqual(p.panggil(tg, 'murid').jumlah, 8);
    assert.strictEqual(p.panggil(tokenUji('cikgu.baharu@kusess.edu.my'), 'muatAwal').peranan, 'TIADA');
    p.panggil(ta, 'tambah', 'guru', { Nama: 'CIKGU BAHARU', Emel: 'cikgu.baharu@kusess.edu.my', Jawatan: 'Guru' });
    assert.strictEqual(p.panggil(tokenUji('cikgu.baharu@kusess.edu.my'), 'muatAwal').nama, 'CIKGU BAHARU');
    tolak(() => p.panggil(ta, 'tambah', 'guru', { Nama: 'cikgu baharu', Emel: 'lain@kusess.edu.my' }), /Guru bernama cikgu baharu sudah ada/);
  });
  uji('admin memadam: baris dibuang selepas disalin ke tab "Wargaku Dipadam" (JSON); guru yang dipadam hilang akses', () => {
    const n = tab(p, 'Users').d.length;
    sama(p.panggil(ta, 'padam', 'murid', CHONG), { ok: true, nama: 'CHONG WEI MING' });
    assert.strictEqual(tab(p, 'Users').d.length, n - 1); assert.ok(!tab(p, 'Users').d.some((b) => b[1] === 'CHONG WEI MING'));
    const arkib = tab(p, 'Wargaku Dipadam').d;
    sama(arkib[0], ['Dipadam pada', 'Dipadam oleh', 'Tab asal', 'Rekod', 'Data (JSON: tajuk lajur → nilai)']);
    sama(arkib[1].slice(0, 4), ['2026-11-29 10:00:00', ADMIN, 'Users', 'CHONG WEI MING']);
    sama(JSON.parse(arkib[1][4]), { IDMyKusess: 'MK003', Nama: 'CHONG WEI MING', 'Tahap/Tgkt': 'T1', Kelas: 'DELIMA', Dormitri: 'A3', Emel: 'm-1000003@moe-dl.edu.my', 'No KP': '050303101233', PIN: '3333' });
    tolak(() => p.panggil(ta, 'padam', 'murid', CHONG), /Rekod tidak dijumpai/);
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'muatAwal').peranan, 'GURU');
    p.panggil(ta, 'padam', 'guru', '4|HAZLIZA BINTI ABD HALIM');
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'muatAwal').peranan, 'TIADA');
    assert.strictEqual(arkib.length, 3); assert.strictEqual(arkib[2][2], 'UsersGuru');
  });
}

console.log('\n== Jenama Wargaku: tab arkib lama ==');
{
  uji('tab "Warga Dipadam" (nama sebelum Wargaku) dinamakan semula kepada "Wargaku Dipadam" dan rekod lamanya dikekalkan', () => {
    const p = baharu(), ta = tokenUji(ADMIN);
    const lama = p.ss.insertSheet('Warga Dipadam');
    lama.d = [['Dipadam pada', 'Dipadam oleh', 'Tab asal', 'Rekod', 'Data (JSON: tajuk lajur → nilai)'], ['2026-11-29 09:00:00', ADMIN, 'Users', 'MURID LAMA', '{}']];
    p.panggil(ta, 'padam', 'murid', RAJ);
    assert.strictEqual(p.ss.sheets['Warga Dipadam'], undefined);
    const baru = p.ss.sheets['Wargaku Dipadam'];
    sama([baru.d.length, baru.d[1][3], baru.d[2][3], baru.getName()], [3, 'MURID LAMA', 'RAJ A/L KUMAR', 'Wargaku Dipadam']);
    // tiada tab lama: tab baharu dicipta dengan nama Wargaku
    const q = baharu();
    q.panggil(ta, 'padam', 'murid', RAJ);
    sama(Object.keys(q.ss.sheets).filter((n) => /Dipadam/.test(n)), ['Wargaku Dipadam']);
  });
}

console.log('\n== Kemas kini gambar (admin sahaja) ==');
{
  const ID_M = '11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou', ID_G = '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII';
  // JPEG tiruan: pengepala FF D8 FF + isi; antara muka sebenar menghantar JPEG yang sudah dikecilkan
  const jpeg = (n) => Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(n || 400, 7), Buffer.from([0xFF, 0xD9])]).toString('base64');
  const failDalam = (p, id) => [...p.drive.fail.values()].filter((f) => f.folder === id && !f.dibuang).map((f) => f.nama);
  const p = baharu(), tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN), HAZ = '4|HAZLIZA BINTI ABD HALIM';
  uji('guru tidak boleh mengemas kini gambar; tiada fail dicipta dan rekod tidak berubah', () => {
    const sebelum = JSON.stringify([tab(p, 'Users').d, failDalam(p, ID_M)]);
    tolak(() => p.panggil(tg, 'simpanGambar', 'murid', AHMAD, { data: jpeg() }), /^TIADA_AKSES: Hanya admin MyKUSESS boleh mengemas kini gambar/);
    tolak(() => p.panggil(tokenUji(MURID), 'simpanGambar', 'murid', AHMAD, { data: jpeg() }), /^TIADA_AKSES/);
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, failDalam(p, ID_M)]), sebelum);
  });
  uji('admin, murid: fail baharu dalam folder gambar murid, lajur gambar ditulis cara AppSheet, sel lain dan fail lama kekal', () => {
    const asal = tab(p, 'Users').d[1].slice();
    const h = p.panggil(ta, 'simpanGambar', 'murid', AHMAD, { data: 'data:image/jpeg;base64,' + jpeg() });
    sama([h.id, h.nama, h.nilai, h.folder], [AHMAD, 'AHMAD BIN ALI', 'Users_Images/m-1000001@moe-dl.edu.my.Gambar.100000.jpg', 'Users_Images']);
    const kini = tab(p, 'Users').d[1];
    assert.strictEqual(kini[7], h.nilai);
    sama(kini.map((v, i) => (i === 7 ? asal[7] : v)), asal);
    const fail = failDalam(p, ID_M);
    assert.ok(fail.includes('m-1000001@moe-dl.edu.my.Gambar.100000.jpg') && fail.includes('ahmad.Gambar.101010.jpg'), fail.join());
    const baru = [...p.drive.fail.values()].find((f) => f.nama === 'm-1000001@moe-dl.edu.my.Gambar.100000.jpg');
    sama([baru.jenis, baru.bait.length], ['image/jpeg', 406]);
    assert.strictEqual(failDalam(p, ID_G).length, 2, 'folder guru tidak disentuh');
  });
  uji('gambar baharu terus dipaparkan: peta fail yang dicache dikemas kini tanpa membaca semula folder', () => {
    const q = baharu();
    q.panggil(tg, 'gambar', 'murid', [AHMAD], 'kecil');                          // peta fail kini dalam cache
    q.url.length = 0;
    const h = q.panggil(ta, 'simpanGambar', 'murid', RAJ, { data: jpeg() });       // Raj tiada gambar sebelum ini
    assert.strictEqual(h.nilai, 'Users_Images/m-1000005@moe-dl.edu.my.Gambar.100000.jpg');
    const g = q.panggil(tg, 'gambar', 'murid', [RAJ], 'kecil');
    assert.ok(/^data:image\//.test(g[RAJ]));
    assert.ok(!q.url.includes('rest'), 'folder tidak dibaca semula: ' + q.url.join());
  });
  uji('nama fail yang sama (saat yang sama) tidak ditimpa: akhiran -2, -3', () => {
    const h2 = p.panggil(ta, 'simpanGambar', 'murid', AHMAD, { data: jpeg(500) });
    const h3 = p.panggil(ta, 'simpanGambar', 'murid', AHMAD, { data: jpeg(600) });
    sama([h2.nilai, h3.nilai], ['Users_Images/m-1000001@moe-dl.edu.my.Gambar.100000-2.jpg', 'Users_Images/m-1000001@moe-dl.edu.my.Gambar.100000-3.jpg']);
    assert.strictEqual(tab(p, 'Users').d[1][7], h3.nilai);
  });
  uji('admin, guru: fail masuk ke folder gambar GURU; guru tanpa nilai gambar mengikut awalan baris lain; tanpa emel → nama', () => {
    const h = p.panggil(ta, 'simpanGambar', 'guru', HAZ, { data: jpeg() });
    sama([h.nilai, h.folder], ['UsersGuru_Images/hazliza@kusess.edu.my.Gambar.100000.jpg', 'UsersGuru_Images']);
    assert.strictEqual(tab(p, 'UsersGuru').d[3][5], h.nilai);
    assert.ok(failDalam(p, ID_G).includes('hazliza@kusess.edu.my.Gambar.100000.jpg'));
    assert.ok(!failDalam(p, ID_M).some((n) => /hazliza/.test(n)));
    const t2 = p.panggil(ta, 'simpanGambar', 'guru', '6|CIKGU TANPA EMEL', { data: jpeg() });
    assert.strictEqual(t2.nilai, 'UsersGuru_Images/CIKGU_TANPA_EMEL.Gambar.100000.jpg');
    assert.ok(/^data:image\//.test(p.panggil(tg, 'gambar', 'guru', [HAZ], 'kecil')[HAZ]));
    assert.ok(p.panggil(tg, 'muatAwal').guru.rekod.length === 5, 'guru masih boleh log masuk selepas UsersGuru ditulis');
  });
  uji('tiada awalan folder dalam lajur (semua kosong / pautan Drive) → folder lalai jenis itu dan nama foldernya', () => {
    const q = baharu();
    tab(q, 'Users').d.slice(1).forEach((r) => { if (!/^https:/.test(r[7])) r[7] = ''; });
    const h = q.panggil(ta, 'simpanGambar', 'murid', SITI, { data: jpeg() });
    sama([h.nilai, h.folder], ['Users_Images/m-1000002@moe-dl.edu.my.Gambar.100000.jpg', 'Users_Images']);
    tab(q, 'UsersGuru').d.slice(2).forEach((r) => { r[5] = ''; });
    assert.strictEqual(q.panggil(ta, 'simpanGambar', 'guru', HAZ, { data: jpeg() }).nilai, 'UsersGuru_Images/hazliza@kusess.edu.my.Gambar.100000.jpg');
  });
  uji('ditolak: bukan JPEG, kosong, terlalu besar, jenis / id salah, tiada lajur gambar, folder tidak dapat dibuka — tiada fail atau sel ditulis', () => {
    const sebelum = JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d, failDalam(p, ID_M), failDalam(p, ID_G)]);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47]), Buffer.alloc(300, 1)]).toString('base64');
    tolak(() => p.panggil(ta, 'simpanGambar', 'murid', AHMAD, { data: png }), /Gambar tidak sah \(mesti JPEG\)/);
    tolak(() => p.panggil(ta, 'simpanGambar', 'murid', AHMAD, { data: '' }), /Tiada gambar diterima/);
    tolak(() => p.panggil(ta, 'simpanGambar', 'murid', AHMAD, null), /Tiada gambar diterima/);
    tolak(() => p.panggil(ta, 'simpanGambar', 'murid', AHMAD, { data: jpeg(600000) }), /Gambar terlalu besar/);
    tolak(() => p.panggil(ta, 'simpanGambar', 'apdm', AHMAD, { data: jpeg() }), /Tab APDM dibaca sahaja/);
    tolak(() => p.panggil(ta, 'simpanGambar', 'murid', '2|TIADA ORANG', { data: jpeg() }), /Rekod tidak dijumpai/);
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d, failDalam(p, ID_M), failDalam(p, ID_G)]), sebelum);
    const q = baharu({ kepalaMurid: ['Nama', 'Tahap/Tgkt', 'Kelas', 'Emel'] });
    tolak(() => q.panggil(ta, 'simpanGambar', 'murid', AHMAD, { data: jpeg() }), /Lajur gambar belum ditetapkan untuk tab Users/);
    const r = baharu(); r.drive.folder.get(ID_G).tiadaAkses = true; tab(r, 'UsersGuru').d.slice(2).forEach((x) => { x[5] = ''; });
    tolak(() => r.panggil(ta, 'simpanGambar', 'guru', HAZ, { data: jpeg() }), /Folder gambar guru tidak dapat dibuka/);
    assert.strictEqual(tab(r, 'UsersGuru').d[3][5], '');
  });
}

console.log('\n== Kod QR, lajur yang dibuang, APDM bersama butiran ==');
{
  // struktur tab Users sebenar: QRcodeImgLink dan QRmykusess ialah pautan imej kod QR (quickchart.io)
  const KEPALA = ['Nama', 'Tahap/Tgkt', 'Kelas', 'Jantina', 'QRcodeImgLink', 'Emel', 'No KP', 'IDmykusess', 'QRmykusess', 'Gambar'];
  const baharuQr = () => {
    const p = baharu({ kepalaMurid: KEPALA });
    const u = tab(p, 'Users'), i = (h) => KEPALA.indexOf(h);
    u.d.slice(1).forEach((r, n) => {
      if (!r[i('Nama')]) return;
      r[i('QRcodeImgLink')] = 'https://quickchart.io/qr?format=png&margin=1&size=300&text=' + r[i('Emel')];
      r[i('IDmykusess')] = n === 1 ? '' : 'mykusses:0gyf19' + n;
      r[i('QRmykusess')] = n === 1 ? '' : 'https://quickchart.io/qr?format=png&margin=1&size=300&text=mykusses:0gyf19' + n;
    });
    return p;
  };
  const p = baharuQr(), tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN);
  uji('QRcodeImgLink dan QRmykusess tidak dihantar kepada sesiapa (guru atau admin); IDmykusess hanya kepada admin', () => {
    const b = p.panggil(tg, 'butiran', 'murid', AHMAD), a = p.panggil(ta, 'butiran', 'murid', AHMAD);
    sama(b.tajuk.map((t) => t.tajuk), ['Nama', 'Tahap/Tgkt', 'Kelas', 'Jantina', 'Emel', 'No KP', 'Gambar']);
    sama(a.tajuk.map((t) => t.tajuk + (t.sorok ? '*' : '')), ['Nama', 'Tahap/Tgkt', 'Kelas', 'Jantina', 'Emel', 'No KP', 'IDmykusess*', 'Gambar']);
    assert.ok(!/quickchart/.test(JSON.stringify([b, a])));
    assert.ok(!/mykusses/.test(JSON.stringify([b.tajuk, b.n, b.peranan])), 'teks IDmykusess bukan medan untuk guru');
    assert.strictEqual(b.peranan.qr, '');                                     // lajur disorok: namanya pun tidak didedahkan kepada guru
    const t = p.panggil(ta, 'muatAwal').tetapan.murid;
    sama([t.buang, t.sorok, t.peranan.qr], [['QRcodeImgLink', 'QRmykusess'], ['IDmykusess'], 'IDmykusess']);
  });
  uji('butiran murid membawa nilai kod QR (IDmykusess) untuk semua guru, dan maklumat APDM dalam panggilan yang sama', () => {
    const b = p.panggil(tg, 'butiran', 'murid', AHMAD);
    assert.strictEqual(b.qr, 'mykusses:0gyf190');
    sama([b.apdm.jumpa, objek(b.apdm)['NAMA BAPA'], b.apdm.padanan], [true, 'ALI BIN ABU', 'No KP = NO. PENGENALAN']);
    sama(b.apdm, p.panggil(tg, 'apdm', AHMAD));
    const s = p.panggil(tg, 'butiran', 'murid', SITI);
    sama([s.qr, s.apdm.jumpa], ['', true]);                                   // tiada IDmykusess → tiada kod QR
    const c = p.panggil(tg, 'butiran', 'murid', CHONG);
    sama([c.apdm.jumpa, /Tiada rekod APDM yang sepadan/.test(c.apdm.sebab)], [false, true]);
    const g = p.panggil(tg, 'butiran', 'guru', '3|NOR HAMIDAH BINTI AHMAD');
    assert.ok(!('qr' in g) && !('apdm' in g));
  });
  uji('lajur APDM yang disorok daripada guru tidak dibawa oleh butiran; bukan guru tidak menerima qr / apdm', () => {
    p.panggil(ta, 'simpanTetapan', { folder: [], apdm: { sorok: ['NO. TELEFON BAPA'], buang: [], peranan: { nama: 'NAMA', kunci: 'NO. PENGENALAN' } } });
    assert.strictEqual(objek(p.panggil(tg, 'butiran', 'murid', AHMAD).apdm)['NO. TELEFON BAPA'], undefined);
    assert.strictEqual(objek(p.panggil(ta, 'butiran', 'murid', AHMAD).apdm)['NO. TELEFON BAPA'], '0191111111');
    tolak(() => p.panggil(tokenUji(MURID), 'butiran', 'murid', AHMAD), /^TIADA_AKSES/);
    p.panggil(ta, 'simpanTetapan', null);
  });
  uji('tetapan: admin boleh mengubah lajur yang dibuang dan lajur kod QR; tetapan lama tanpa "buang" kekal lalai', () => {
    const q = baharuQr();
    // antara muka lama (tiada kunci buang) → lalai dikekalkan
    let t = q.panggil(ta, 'simpanTetapan', { folder: [], murid: { sorok: ['IDmykusess'], peranan: { nama: 'Nama' } } });
    sama([t.murid.buang, t.murid.peranan.qr], [['QRcodeImgLink', 'QRmykusess'], 'IDmykusess']);
    assert.strictEqual(JSON.parse(q.props.get('WG_TETAPAN')).murid.buang, undefined);
    // buang lajur Jantina juga; paparkan semula QRmykusess; kod QR daripada lajur Emel
    t = q.panggil(ta, 'simpanTetapan', { folder: [], murid: { sorok: ['IDmykusess', 'Jantina'], buang: ['QRcodeImgLink', 'Jantina'], peranan: { nama: 'Nama', qr: 'Emel' } } });
    sama([t.murid.buang, t.murid.sorok, t.murid.peranan.qr], [['Jantina', 'QRcodeImgLink'], ['IDmykusess'], 'Emel']);
    const a = q.panggil(ta, 'butiran', 'murid', AHMAD);
    sama(a.tajuk.map((x) => x.tajuk), ['Nama', 'Tahap/Tgkt', 'Kelas', 'Emel', 'No KP', 'IDmykusess', 'QRmykusess', 'Gambar']);
    assert.strictEqual(a.qr, 'm-1000001@moe-dl.edu.my');
    // tiada lajur kod QR → tiada nilai qr
    t = q.panggil(ta, 'simpanTetapan', { folder: [], murid: { sorok: [], buang: [], peranan: { nama: 'Nama', qr: '' } } });
    sama([t.murid.buang, t.murid.peranan.qr, q.panggil(tg, 'butiran', 'murid', AHMAD).qr], [[], '', '']);
    tolak(() => q.panggil(ta, 'simpanTetapan', { folder: [], murid: { sorok: [], buang: ['Nama'], peranan: { nama: 'Nama' } } }), /Lajur nama tidak boleh disorok/);
  });
}

console.log('\n== Eksport senarai kelas (nama, tahap/tingkatan, kelas, jantina, rumah sukan, emel) ==');
{
  const KEPALA_E = ['IDMyKusess', 'Nama', 'Tahap/Tgkt', 'Kelas', 'Jantina', 'Rumah Sukan', 'Dormitri', 'Emel', 'No KP', 'Gambar', 'PIN'];
  /** Isi satu lajur tab Users mengikut nama murid. */
  const isi = (q, tajuk, peta) => { const d = tab(q, 'Users').d, c = d[0].indexOf(tajuk), n = d[0].indexOf('Nama'); d.slice(1).forEach((b) => { if (peta[b[n]] !== undefined) b[c] = peta[b[n]]; }); };
  const sedia = (kepala) => {
    const q = baharu({ kepalaMurid: kepala || KEPALA_E });
    if (tab(q, 'Users').d[0].indexOf('Jantina') >= 0) isi(q, 'Jantina', { 'AHMAD BIN ALI': 'LELAKI', 'SITI AISYAH BINTI OMAR': 'PEREMPUAN', 'CHONG WEI MING': 'LELAKI', 'NUR IMAN BINTI HASSAN': 'PEREMPUAN' });
    if (tab(q, 'Users').d[0].indexOf('Rumah Sukan') >= 0) isi(q, 'Rumah Sukan', { 'AHMAD BIN ALI': 'MERAH', 'SITI AISYAH BINTI OMAR': 'BIRU', 'CHONG WEI MING': 'KUNING' });
    return q;
  };
  const p = sedia();
  const tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN);
  const SULIT = /MK00|1301011|130202|\b1111\b|\b2222\b|\bA1\b|Users_Images/;       // IDMyKusess, No KP, PIN, Dormitri, Gambar: bukan medan eksport
  uji('guru: enam medan mengikut susunan, murid kelas itu sahaja mengikut abjad; tiada medan lain (No KP, PIN, IDMyKusess, gambar)', () => {
    const e = p.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');
    sama(e.lajur, [{ kunci: 'nama', tajuk: 'Nama' }, { kunci: 'tingkatan', tajuk: 'Tahap/Tingkatan' }, { kunci: 'kelas', tajuk: 'Kelas' }, { kunci: 'jantina', tajuk: 'Jantina' },
      { kunci: 'rumah', tajuk: 'Rumah Sukan' }, { kunci: 'emel', tajuk: 'Emel' }]);
    sama(e.rekod, [['AHMAD BIN ALI', 'T1', 'BERLIAN', 'LELAKI', 'MERAH', 'm-1000001@moe-dl.edu.my'], ['SITI AISYAH BINTI OMAR', 'T1', 'BERLIAN', 'PEREMPUAN', 'BIRU', 'm-1000002@moe-dl.edu.my']]);
    sama([e.tingkatan, e.kelas, e.tiada, e.disorok, e.kini], ['T1', 'BERLIAN', [], [], '2026-11-29 10:00:00']);
    assert.ok(!SULIT.test(JSON.stringify(e)), JSON.stringify(e));
    sama(Object.keys(e).sort(), ['disorok', 'kelas', 'kini', 'lajur', 'rekod', 'tiada', 'tingkatan']);
  });
  uji('kelas dipadankan tanpa mengira huruf besar/kecil dan ruang; medan kosong kekal kosong; baris tanpa nama diabaikan', () => {
    const e = p.panggil(tg, 'eksportKelas', ' t2 ', 'intan');
    sama(e.rekod, [['NUR IMAN BINTI HASSAN', 'T2', 'INTAN', 'PEREMPUAN', '', 'm-1000004@moe-dl.edu.my'], ['RAJ A/L KUMAR', 'T2', 'INTAN', '', '', 'm-1000005@moe-dl.edu.my']]);
    sama(p.panggil(tg, 'eksportKelas', 'T5 [2024]', 'NILAM').rekod.map((r) => r[0]), ['ALUMNI BIN LAMA']);
  });
  uji('bukan guru ditolak; kelas tidak wujud / argumen tidak sah ditolak; tiada apa-apa ditulis ke Sheet', () => {
    const sebelum = JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d, tab(p, 'APDM').d]);
    [MURID, LUAR, 'orang@gmail.com'].forEach((e) => tolak(() => p.panggil(tokenUji(e), 'eksportKelas', 'T1', 'BERLIAN'), /^TIADA_AKSES: Akaun .* tiada dalam senarai guru/));
    tolak(() => p.panggil(tg, 'eksportKelas', 'T1', 'ZAMRUD'), /Tiada murid dalam kelas ini/);
    tolak(() => p.panggil(tg, 'eksportKelas', 'T9', 'BERLIAN'), /Tiada murid dalam kelas ini/);
    [[], ['T1'], ['', 'BERLIAN'], ['T1', ''], [1, 2], [null, null], [['T1'], 'BERLIAN'], ['T1', { toString: 1 }], ['x'.repeat(101), 'BERLIAN']].forEach((a) =>
      tolak(() => p.panggil(tg, 'eksportKelas', ...a), /Kelas tidak sah/));
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d, tab(p, 'APDM').d]), sebelum);
    assert.strictEqual(p.ss.sheets['Wargaku Dipadam'], undefined); assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('murid tanpa tingkatan / kelas: dieksport di bawah "Tiada tingkatan" / "Tiada kelas" dengan nilai kosong', () => {
    const q = sedia();
    tab(q, 'Users').d.push(['MK099', 'MURID BAHARU TANPA KELAS', '', '', 'LELAKI', '', '', 'm-1000099@moe-dl.edu.my', '', '', '']);
    const e = q.panggil(tg, 'eksportKelas', 'Tiada tingkatan', 'Tiada kelas');
    sama([e.tingkatan, e.kelas, e.rekod], ['Tiada tingkatan', 'Tiada kelas', [['MURID BAHARU TANPA KELAS', '', '', 'LELAKI', '', 'm-1000099@moe-dl.edu.my']]]);
  });
  uji('lajur jantina / rumah sukan tiada dalam tab Users: dilaporkan dalam `tiada`, medan lain tetap dieksport', () => {
    const q = sedia(KEPALA_MURID);
    const e = q.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');
    sama([e.lajur.map((l) => l.kunci), e.tiada, e.disorok], [['nama', 'tingkatan', 'kelas', 'emel'], ['Jantina', 'Rumah Sukan'], []]);
    sama(e.rekod[0], ['AHMAD BIN ALI', 'T1', 'BERLIAN', 'm-1000001@moe-dl.edu.my']);
    sama([q.panggil(ta, 'muatAwal').tetapan.murid.peranan.jantina, q.panggil(ta, 'muatAwal').tetapan.murid.peranan.rumah], ['', '']);
  });
  uji('lajur yang admin tetapkan "Admin sahaja" tidak dieksport kepada guru (dilaporkan `disorok`); admin menerimanya; "Tidak dipaparkan" → tiada sesiapa', () => {
    const q = sedia();
    q.panggil(ta, 'simpanTetapan', { folder: [], murid: { sorok: ['IDMyKusess', 'PIN', 'Emel', 'Jantina'], buang: ['Rumah Sukan'], peranan: { nama: 'Nama' } } });
    const e = q.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');
    sama([e.lajur.map((l) => l.kunci), e.disorok, e.tiada], [['nama', 'tingkatan', 'kelas'], ['Jantina', 'Emel'], ['Rumah Sukan']]);
    sama(e.rekod, [['AHMAD BIN ALI', 'T1', 'BERLIAN'], ['SITI AISYAH BINTI OMAR', 'T1', 'BERLIAN']]);
    assert.ok(!/@moe-dl|LELAKI|PEREMPUAN|MERAH|BIRU/.test(JSON.stringify(e)), JSON.stringify(e));
    const a = q.panggil(ta, 'eksportKelas', 'T1', 'BERLIAN');
    sama([a.lajur.map((l) => l.kunci), a.disorok, a.tiada], [['nama', 'tingkatan', 'kelas', 'jantina', 'emel'], [], ['Rumah Sukan']]);
    sama(a.rekod[0], ['AHMAD BIN ALI', 'T1', 'BERLIAN', 'LELAKI', 'm-1000001@moe-dl.edu.my']);
    assert.ok(!/MERAH|BIRU/.test(JSON.stringify(a)));
  });
  uji('peranan lajur: dikesan daripada tajuk (Jantina, Rumah Sukan / RumahSukan / Rumah), bukan "Alamat Rumah"; admin boleh menetapkan lajur lain', () => {
    const kesan = (kepala) => { const q = sedia(kepala), r = q.panggil(ta, 'muatAwal').tetapan.murid.peranan; return [r.jantina, r.rumah]; };
    sama(kesan(KEPALA_E), ['Jantina', 'Rumah Sukan']);
    sama(kesan(['Nama', 'Tahap/Tgkt', 'Kelas', 'JANTINA', 'Alamat Rumah', 'No Tel Rumah', 'RumahSukan', 'Emel']), ['JANTINA', 'RumahSukan']);
    sama(kesan(['Nama', 'Tahap/Tgkt', 'Kelas', 'Gender', 'Alamat Rumah', 'Rumah', 'Emel']), ['Gender', 'Rumah']);
    sama(kesan(['Nama', 'Tahap/Tgkt', 'Kelas', 'Alamat Rumah', 'No Tel Rumah', 'Emel']), ['', '']);
    const q = sedia();
    const t = q.panggil(ta, 'simpanTetapan', { folder: [], murid: { sorok: ['IDMyKusess', 'PIN'], buang: [], peranan: { nama: 'Nama', rumah: 'Dormitri', jantina: '' } } });
    sama([t.murid.peranan.rumah, t.murid.peranan.jantina], ['Dormitri', '']);
    const e = q.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');
    sama([e.lajur.map((l) => l.tajuk), e.tiada, e.rekod[0]], [['Nama', 'Tahap/Tingkatan', 'Kelas', 'Rumah Sukan', 'Emel'], ['Jantina'], ['AHMAD BIN ALI', 'T1', 'BERLIAN', 'A1', 'm-1000001@moe-dl.edu.my']]);
    tolak(() => q.panggil(ta, 'simpanTetapan', { folder: [], murid: { sorok: [], peranan: { nama: 'Nama', rumah: 'Tiada Lajur Ini' } } }), /Lajur "Tiada Lajur Ini" tiada dalam tab Users/);
  });
  uji('kelajuan: lajur berdekatan dibaca dalam SATU panggilan (bukan seluruh tab); lajur berselerak → satu panggilan setiap lajur; nilai sama', () => {
    const sh = tab(p, 'Users');
    p.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');                          // token dan senarai guru sudah dicache
    sh.selDibaca = 0; sh.bilBacaan = 0;
    const e = p.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');
    sama([sh.bilBacaan, sh.selDibaca], [2, 9 * 11 + 8 * 7]);                  // carian baris tajuk (9 baris × 11 lajur) + lajur Nama…Emel (8 baris × 7 lajur)
    const lebar = ['Nama', 'Tahap/Tgkt', 'Kelas'].concat(Array.from({ length: 20 }, (x, i) => 'Lain ' + i), ['Jantina', 'Rumah Sukan', 'Emel']);
    const q = sedia(lebar), shq = tab(q, 'Users');
    q.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');
    shq.selDibaca = 0; shq.bilBacaan = 0;
    const f = q.panggil(tg, 'eksportKelas', 'T1', 'BERLIAN');
    sama([shq.bilBacaan, shq.selDibaca], [7, 9 * 26 + 8 * 6]);
    sama(f.rekod, e.rekod);
  });
  uji('wargaUji melog lajur eksport yang dikesan', () => {
    const log = [];
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('wargaUji')();
    const baris = log.find((x) => /Eksport senarai kelas/.test(x));
    assert.ok(/Jantina = "Jantina"/.test(baris) && /Rumah Sukan = "Rumah Sukan"/.test(baris) && /Emel = "Emel"/.test(baris), baris);
    const q = sedia(KEPALA_MURID), log2 = [];
    q.sandbox.Logger.log = (...a) => log2.push(a.join(' '));
    q.nilai('wargaUji')();
    assert.ok(/Jantina = TIADA LAJUR/.test(log2.find((x) => /Eksport senarai kelas/.test(x))));
  });
}

console.log('\n== Tetapan (admin) ==');
{
  const p = baharu();
  const tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN);
  const tetapan = (lain) => Object.assign({ folder: ['https://drive.google.com/drive/folders/11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou?usp=drive_link'],
    guru: { sorok: ['Password', 'No Telefon'], peranan: { nama: 'Nama', sub: 'Emel', gambar: 'Gambar', emel: 'Emel' } },
    murid: { sorok: ['PIN', 'IDMyKusess', 'No KP', 'Dormitri'], peranan: { nama: 'Nama', tingkatan: 'Tahap/Tgkt', kelas: 'Kelas', gambar: 'Gambar', emel: 'Emel', kp: 'No KP', kunci: 'No KP' } },
    apdm: { sorok: ['ALAMAT', 'NO. TELEFON BAPA'], peranan: { nama: 'NAMA', kunci: 'NO. PENGENALAN' } } }, lain || {});
  uji('guru tidak boleh menyimpan tetapan', () => {
    tolak(() => p.panggil(tg, 'simpanTetapan', tetapan()), /^TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah tetapan Wargaku/);
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('admin menyimpan: lajur yang disorok tidak lagi dihantar kepada guru (guru, murid dan APDM); padanan APDM masih berfungsi', () => {
    const t = p.panggil(ta, 'simpanTetapan', tetapan());
    sama([t.auto, t.oleh, t.dikemasKini, t.folder], [false, ADMIN, '2026-11-29 10:00:00', ['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou']]);      // v2: senarai admin dihormati
    sama(t.guru.sorok, ['No Telefon', 'Password']); sama(t.guru.peranan.sub, 'Emel');
    const d = p.panggil(tg, 'muatAwal');
    sama(d.guru.tajuk.map((x) => x.tajuk), ['ID', 'Nama', 'Emel', 'Jawatan', 'Gambar']);
    assert.ok(!/0123456701/.test(JSON.stringify(d)));
    sama(Object.keys(objek(p.panggil(tg, 'butiran', 'murid', AHMAD))), ['Nama', 'Tahap/Tgkt', 'Kelas', 'Emel', 'Gambar']);
    const a = objek(p.panggil(tg, 'apdm', AHMAD));
    sama([a.NAMA, a.ALAMAT === undefined, a['NO. TELEFON BAPA'] === undefined, a['NAMA BAPA']], ['AHMAD BIN ALI', true, true, 'ALI BIN ABU']);
    assert.strictEqual(objek(p.panggil(ta, 'apdm', AHMAD)).ALAMAT, 'No 1, Jalan Melawati, 45000 Kuala Selangor');
    assert.strictEqual(Object.keys(p.panggil(tg, 'gambar', 'murid', [CHONG], 'kecil')).length, 1);        // No. KP disorok daripada paparan tetapi masih digunakan untuk memadankan gambar
  });
  uji('nilai tidak sah ditolak: lajur yang tiada, lajur nama disorok, pautan folder tidak sah', () => {
    tolak(() => p.panggil(ta, 'simpanTetapan', 'teks'), /Tetapan tidak sah/);
    tolak(() => p.panggil(ta, 'simpanTetapan', tetapan({ murid: { sorok: [], peranan: { nama: 'Nama Penuh' } } })), /Lajur "Nama Penuh" tiada dalam tab Users/);
    tolak(() => p.panggil(ta, 'simpanTetapan', tetapan({ guru: { sorok: ['Nama'], peranan: { nama: 'Nama' } } })), /Lajur nama tidak boleh disorok/);
    tolak(() => p.panggil(ta, 'simpanTetapan', tetapan({ murid: { sorok: [], peranan: { nama: '' } } })), /Pilih lajur nama untuk tab Users/);
    tolak(() => p.panggil(ta, 'simpanTetapan', tetapan({ folder: ['bukan pautan'] })), /Pautan folder gambar tidak sah/);
    assert.strictEqual(p.panggil(ta, 'muatAwal').tetapan.guru.peranan.sub, 'Emel');
  });
  uji('pulih lalai (null) → kembali kepada pengesanan automatik', () => {
    const t = p.panggil(ta, 'simpanTetapan', null);
    sama([t.auto, t.guru.sorok, t.murid.sorok, t.apdm.sorok, t.guru.peranan.sub], [true, ['Password'], ['IDMyKusess', 'PIN'], [], 'Jawatan']);
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
}

console.log('\n== Kelajuan: cache senarai log masuk guru dan token ==');
{
  const saatCache = (p, awalan) => [...p.cache.entries()].filter((x) => x[0].indexOf(awalan) === 0).map((x) => x[1].saat);
  /** Bilangan kali seluruh tab UsersGuru dibaca untuk senarai log masuk (guru_) semasa fn. */
  const bacaGuru = (p, fn) => {
    const g = tab(p, 'UsersGuru'), asal = g.getDataRange;
    let bil = 0;
    g.getDataRange = function () { bil++; return asal.call(this); };
    try { return { hasil: fn(), guru: bil }; } finally { delete g.getDataRange; }
  };
  uji('senarai log masuk guru dibaca sekali dan dicache 6 jam; token hingga tamat tempoh (paling lama sejam)', () => {
    const p = baharu();
    const a = bacaGuru(p, () => p.panggil(tokenUji(HAMIDAH), 'muatAwal'));
    sama([a.hasil.peranan, a.guru], ['GURU', 1]);
    sama([saatCache(p, 'wg_guru_v2'), saatCache(p, 'wg_tok_')], [[21600], [3600]]);
    const b = bacaGuru(p, () => {
      p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAZLIZA), 'murid'); p.panggil(tokenUji(HAZLIZA), 'guru');
      return p.panggil(tokenUji(HAMIDAH), 'butiran', 'murid', AHMAD);
    });
    sama([b.hasil.id, b.guru], [AHMAD, 0]);
  });
  uji('guru baharu diterima selepas seminit; bukan guru tidak boleh memaksa bacaan berulang; admin menekan Muat semula → UsersGuru dibaca semula', () => {
    const p = baharu(), d = tab(p, 'UsersGuru').d, BARU = 'g-10000009@moe-dl.edu.my';
    p.panggil(tokenUji(HAMIDAH), 'muatAwal');
    d.push(['G009', 'CIKGU BAHARU BIN ALI', BARU, 'Guru', '', '', '']);
    sama([bacaGuru(p, () => p.panggil(tokenUji(BARU), 'muatAwal').peranan)], [{ hasil: 'TIADA', guru: 0 }]);
    p.jam = '2026-11-29 10:02:00';
    const b = bacaGuru(p, () => p.panggil(tokenUji(BARU), 'muatAwal'));
    sama([b.hasil.peranan, b.hasil.nama, b.guru], ['GURU', 'CIKGU BAHARU BIN ALI', 1]);
    p.jam = '2026-11-29 10:04:00';
    assert.strictEqual(bacaGuru(p, () => { for (let i = 0; i < 4; i++) p.panggil(tokenUji(LUAR), 'muatAwal'); tolak(() => p.panggil(tokenUji(MURID), 'murid'), /^TIADA_AKSES/); }).guru, 1);
    // guru dibuang terus dalam Google Sheet: masih ada akses sehingga admin menekan Muat semula
    d.splice(d.findIndex((x) => x[1] === 'HAZLIZA BINTI ABD HALIM'), 1);
    p.jam = '2026-11-29 10:10:00';
    sama([bacaGuru(p, () => p.panggil(tokenUji(HAZLIZA), 'muatAwal', true).peranan)], [{ hasil: 'GURU', guru: 0 }]);
    assert.strictEqual(bacaGuru(p, () => p.panggil(tokenUji(ADMIN), 'muatAwal')).guru, 0);
    const c = bacaGuru(p, () => p.panggil(tokenUji(ADMIN), 'muatAwal', true));
    sama([c.guru, c.hasil.peranan], [1, 'GURU']);
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'muatAwal').peranan, 'TIADA');
    tolak(() => p.panggil(tokenUji(HAZLIZA), 'murid'), /^TIADA_AKSES/);
  });
  uji('guru ditambah / dipadam melalui Wargaku: cache dikosongkan, jadi akses berubah serta-merta', () => {
    const p = baharu(), BARU = 'g-10000009@moe-dl.edu.my';
    assert.strictEqual(p.panggil(tokenUji(BARU), 'muatAwal').peranan, 'TIADA');
    const r = p.panggil(tokenUji(ADMIN), 'tambah', 'guru', { Nama: 'CIKGU BAHARU BIN ALI', Emel: BARU });
    const a = bacaGuru(p, () => p.panggil(tokenUji(BARU), 'muatAwal'));
    sama([a.hasil.peranan, a.hasil.nama, a.guru], ['GURU', 'CIKGU BAHARU BIN ALI', 1]);
    p.panggil(tokenUji(ADMIN), 'padam', 'guru', r.id);
    assert.strictEqual(p.panggil(tokenUji(BARU), 'muatAwal').peranan, 'TIADA');
  });
  uji('senarai guru melebihi 100 KB dipecah kepada beberapa kunci cache dan tidak dibaca semula', () => {
    const p = baharu(), d = tab(p, 'UsersGuru').d, tiga = (n) => ('00' + n).slice(-3);
    for (let i = 1; i <= 300; i++) d.push(['B' + tiga(i), 'GURU BESAR ' + tiga(i), 'g-20000' + tiga(i) + '@moe-dl.edu.my', 'Guru'].concat(Array.from({ length: 16 }, (x, j) => 'Maklumat lajur ' + j + ' guru ' + i + ' ' + 'x'.repeat(20))));
    const a = bacaGuru(p, () => p.panggil(tokenUji('g-20000300@moe-dl.edu.my'), 'muatAwal'));
    sama([a.hasil.peranan, a.hasil.nama, a.guru], ['GURU', 'GURU BESAR 300', 1]);
    assert.ok(Buffer.byteLength(p.nilai('JSON.stringify(guru_())'), 'utf8') > 150 * 1024);
    assert.ok([...p.cache.keys()].filter((k) => /^wg_guru_v2(_\d+)?$/.test(k)).length >= 3);
    sama([bacaGuru(p, () => p.panggil(tokenUji('g-20000150@moe-dl.edu.my'), 'muatAwal').nama)], [{ hasil: 'GURU BESAR 150', guru: 0 }]);
  });
}

console.log('\n== Guru yang disorok daripada senarai (cth TPS: telah pindah sekolah) ==');
{
  const ZAINAB = '8|ZAINAB BINTI OSMAN (TPS)', LATPSAH = '9|LATPSAH BINTI ALI', KAMAL = '10|KAMAL BIN SALMI', SALIZA_ID = '5|SALIZA BINTI ABDUL GHANI', HAMIDAH_ID = '3|NOR HAMIDAH BINTI AHMAD';
  const SALIZA = 'g-10000003@moe-dl.edu.my';
  function baharuSorok() {
    const p = baharu();
    tab(p, 'UsersGuru').d.push(['G007', 'ZAINAB BINTI OSMAN (TPS)', 'g-10000007@moe-dl.edu.my', 'Guru Sejarah', '0123456707', '', 'rahsia7'],
      ['G008', 'LATPSAH BINTI ALI', 'g-10000008@moe-dl.edu.my', 'Guru Bahasa', '', '', ''],
      ['G009', 'KAMAL BIN SALMI', 'g-10000010@moe-dl.edu.my', 'tps 2025', '', '', '']);
    const bait = Array.from(PNG).map((b) => (b > 127 ? b - 256 : b));
    p.sandbox.DriveApp.getFolderById(ID_FOLDER_GURU).createFile(p.sandbox.Utilities.newBlob(bait, 'image/jpeg', 'g-10000007.jpg'));
    return p;
  }
  const idGuru = (p, emel) => p.panggil(tokenUji(emel), 'guru').rekod.map((r) => r.id);
  const p = baharuSorok(), tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN);
  uji('lalai: guru yang nama atau jawatannya mengandungi perkataan TPS tidak dihantar kepada guru (perkataan penuh sahaja); admin menerimanya bertanda', () => {
    const d = p.panggil(tg, 'muatAwal');
    sama(d.guru.rekod.map((r) => r.id), [HAMIDAH_ID, '4|HAZLIZA BINTI ABD HALIM', SALIZA_ID, '6|CIKGU TANPA EMEL', '7|IBRAHIM BIN KADRI', LATPSAH]);
    assert.ok(!/ZAINAB|KAMAL|0123456707|g-10000007|sorokGuru/.test(JSON.stringify(d)) && d.guru.rekod.every((r) => r.sorok === undefined));
    sama(p.panggil(tg, 'guru'), d.guru);
    const a = p.panggil(ta, 'muatAwal');
    sama(a.guru.rekod.filter((r) => r.sorok).map((r) => [r.id, r.sorok]), [[ZAINAB, 'kata'], [KAMAL, 'kata']]);
    assert.strictEqual(a.guru.rekod.length, 8);
    sama(a.tetapan.sorokGuru, { lalai: true, kata: ['TPS'], nama: [] });
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('guru tidak boleh membuka butiran atau gambar guru yang disorok walaupun meneka id; admin boleh', () => {
    tolak(() => p.panggil(tg, 'butiran', 'guru', ZAINAB), /Rekod tidak dijumpai/);
    tolak(() => p.panggil(tg, 'butiran', 'guru', '99|zainab binti osman (tps)'), /Rekod tidak dijumpai/);
    tolak(() => p.panggil(tg, 'butiran', 'guru', KAMAL), /Rekod tidak dijumpai/);
    assert.strictEqual(p.panggil(tg, 'butiran', 'guru', LATPSAH).id, LATPSAH);
    assert.strictEqual(objek(p.panggil(ta, 'butiran', 'guru', ZAINAB))['No Telefon'], '0123456707');
    sama(Object.keys(p.panggil(tg, 'gambar', 'guru', [HAMIDAH_ID, ZAINAB], 'kecil')), [HAMIDAH_ID]);
    sama(Object.keys(p.panggil(ta, 'gambar', 'guru', [HAMIDAH_ID, ZAINAB], 'kecil')).sort(), [HAMIDAH_ID, ZAINAB].sort());
  });
  uji('guru tidak boleh menyimpan; nilai tidak sah ditolak; tiada apa-apa disimpan', () => {
    tolak(() => p.panggil(tg, 'simpanSorokGuru', { kata: [], nama: [] }), /^TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah senarai guru yang disorok/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', 'teks'), /Tetapan tidak sah/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', ['TPS']), /Tetapan tidak sah/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', { kata: 'TPS, A' }), /Perkataan "A" terlalu pendek/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', { kata: ['x'.repeat(41)] }), /Perkataan terlalu panjang/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', { kata: Array.from({ length: 21 }, (x, i) => 'KATA' + i) }), /Terlalu banyak perkataan/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', { nama: ['N'.repeat(151)] }), /Nama terlalu panjang/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', { nama: Array.from({ length: 401 }, (x, i) => 'GURU ' + i) }), /Terlalu banyak nama/);
    tolak(() => p.panggil(ta, 'simpanSorokGuru', { nama: Array.from({ length: 300 }, (x, i) => 'GURU BERNAMA PANJANG SEKALI BIN BAPA ' + i) }), /Terlalu banyak nama disorok secara individu/);
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('admin menukar perkataan dan menyorok seorang guru secara individu: berkuat kuasa serta-merta; UsersGuru tidak diubah dan guru itu masih boleh log masuk', () => {
    const sebelum = JSON.stringify(tab(p, 'UsersGuru').d);
    const s = p.panggil(ta, 'simpanSorokGuru', { kata: ' pindah , TPS ,tps', nama: ['Saliza  Binti Abdul Ghani', 'SALIZA BINTI ABDUL GHANI', 'constructor'] });
    sama(s.tetapan.sorokGuru, { lalai: false, kata: ['pindah', 'TPS'], nama: ['Saliza Binti Abdul Ghani', 'constructor'], dikemasKini: '2026-11-29 10:00:00', oleh: ADMIN });
    sama(s.guru.rekod.filter((r) => r.sorok).map((r) => [r.id, r.sorok]), [[SALIZA_ID, 'nama'], [ZAINAB, 'kata'], [KAMAL, 'kata']]);
    sama(idGuru(p, HAMIDAH), [HAMIDAH_ID, '4|HAZLIZA BINTI ABD HALIM', '6|CIKGU TANPA EMEL', '7|IBRAHIM BIN KADRI', LATPSAH]);
    tolak(() => p.panggil(tg, 'butiran', 'guru', SALIZA_ID), /Rekod tidak dijumpai/);
    sama(Object.keys(p.panggil(tg, 'gambar', 'guru', [HAMIDAH_ID, SALIZA_ID], 'kecil')), [HAMIDAH_ID]);
    const d = p.panggil(tokenUji(SALIZA), 'muatAwal');
    sama([d.peranan, d.nama, d.guru.rekod.some((r) => r.id === SALIZA_ID)], ['GURU', 'SALIZA BINTI ABDUL GHANI', false]);
    assert.strictEqual(JSON.stringify(tab(p, 'UsersGuru').d), sebelum);
    sama([...p.props.keys()].filter((k) => !/^ST_/.test(k)), ['WG_SOROK_GURU']);
  });
  uji('tiada perkataan dan tiada nama → semua guru dipaparkan; pulih tetapan lajur tidak menyentuh guru yang disorok; null → lalai (TPS)', () => {
    const s = p.panggil(ta, 'simpanSorokGuru', { kata: [], nama: [] });
    sama([s.tetapan.sorokGuru.lalai, s.tetapan.sorokGuru.kata, s.guru.rekod.filter((r) => r.sorok).length], [false, [], 0]);
    assert.strictEqual(idGuru(p, HAMIDAH).length, 8);
    assert.strictEqual(p.panggil(tg, 'butiran', 'guru', ZAINAB).id, ZAINAB);
    p.panggil(ta, 'simpanSorokGuru', { kata: [], nama: ['KAMAL BIN SALMI'] });
    assert.strictEqual(p.panggil(ta, 'simpanTetapan', null).sorokGuru.nama[0], 'KAMAL BIN SALMI');
    sama(idGuru(p, HAMIDAH).filter((x) => x === KAMAL || x === ZAINAB), [ZAINAB]);
    const l = p.panggil(ta, 'simpanSorokGuru', null);
    sama(l.tetapan.sorokGuru, { lalai: true, kata: ['TPS'], nama: [] });
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
    assert.strictEqual(idGuru(p, HAMIDAH).length, 6);
  });
  uji('tab UsersGuru tanpa lajur jawatan: perkataan dipadankan pada nama sahaja', () => {
    const q = baharuSorok();
    const t = q.panggil(tokenUji(ADMIN), 'muatAwal').tetapan;
    q.panggil(tokenUji(ADMIN), 'simpanTetapan', { folder: t.folder, guru: { sorok: t.guru.sorok, buang: [], peranan: Object.assign({}, t.guru.peranan, { sub: '' }) },
      murid: { sorok: t.murid.sorok, buang: [], peranan: t.murid.peranan }, apdm: { sorok: [], buang: [], peranan: t.apdm.peranan } });
    sama(idGuru(q, HAMIDAH).filter((x) => x === KAMAL || x === ZAINAB), [KAMAL]);
  });
}

console.log('\n== Diagnosis ==');
{
  const p = baharu();
  uji('wargaUji (dijalankan dari editor untuk memberi kebenaran) melog diagnosis tanpa ralat dan tanpa menulis ke Sheet', () => {
    const log = [], sebelum = JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d, tab(p, 'APDM').d]);
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('wargaUji')();
    assert.ok(log.length >= 10 && log.some((x) => /Folder gambar/.test(x)) && log.some((x) => /Padanan APDM/.test(x)) && log.some((x) => /Semakan token Firebase/.test(x)));
    assert.ok(log.some((x) => /^Cache senarai guru/.test(x)) && log.some((x) => /^Guru yang disorok daripada senarai/.test(x)));
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d, tab(p, 'APDM').d]), sebelum);
    assert.strictEqual(p.ss.sheets['Wargaku Dipadam'], undefined);
  });
}

console.log('\n== Guru bertanda TPS (telah pindah sekolah): tidak boleh log masuk ==');
{
  const SALIZA = 'g-10000003@moe-dl.edu.my';
  /** Tukar nama seorang guru dalam UsersGuru (cth menambah awalan TPS), dan kosongkan cache senarai guru. */
  const namakan = (p, lama, baharu) => { const d = p.ss.sheets.UsersGuru.d, b = d.find((r) => r[1] === lama); b[1] = baharu; p.cache.clear(); };
  uji('guru yang namanya bertanda TPS ditolak dengan mesej yang menyatakannya; guru lain dan admin tidak terjejas', () => {
    const p = baharu();
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'muatAwal').nama, 'SALIZA BINTI ABDUL GHANI');
    namakan(p, 'SALIZA BINTI ABDUL GHANI', 'TPS SALIZA BINTI ABDUL GHANI');
    const d = p.panggil(tokenUji(SALIZA), 'muatAwal');
    sama([d.peranan, d.sebab, Object.keys(d).sort()], ['TIADA', 'PINDAH', ['emel', 'peranan', 'sebab', 'sekolah', 'url', 'versi']]);
    tolak(() => p.panggil(tokenUji(SALIZA), 'guru'), /^TIADA_AKSES: Akaun g-10000003@moe-dl\.edu\.my bertanda TPS \(telah pindah sekolah\).*Wargaku sudah ditamatkan/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').nama, 'NOR HAMIDAH BINTI AHMAD');
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'muatAwal').admin, true);
  });
  uji('TPS dikenali sebagai perkataan penuh di mana-mana dalam nama, tanpa mengira huruf; nama yang sekadar mengandungi huruf itu tidak disekat', () => {
    ['SALIZA BINTI ABDUL GHANI (TPS)', 'tps - SALIZA BINTI ABDUL GHANI', 'SALIZA BINTI ABDUL GHANI TPS 2026'].forEach((n) => {
      const p = baharu();
      namakan(p, 'SALIZA BINTI ABDUL GHANI', n);
      sama([p.panggil(tokenUji(SALIZA), 'muatAwal').sebab], ['PINDAH']);
      tolak(() => p.panggil(tokenUji(SALIZA), 'guru'), /bertanda TPS/);
    });
    ['LATPSAH BINTI ABDUL GHANI', 'SALIZA TPSA BINTI GHANI', 'ATPS SALIZA'].forEach((n) => {
      const p = baharu();
      namakan(p, 'SALIZA BINTI ABDUL GHANI', n);
      assert.strictEqual(p.panggil(tokenUji(SALIZA), 'muatAwal').nama, n);
    });
  });
  uji('tanda TPS dibuang daripada nama: guru itu boleh masuk semula', () => {
    const p = baharu();
    namakan(p, 'SALIZA BINTI ABDUL GHANI', 'TPS SALIZA BINTI ABDUL GHANI');
    tolak(() => p.panggil(tokenUji(SALIZA), 'guru'), /bertanda TPS/);
    namakan(p, 'TPS SALIZA BINTI ABDUL GHANI', 'SALIZA BINTI ABDUL GHANI');
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'muatAwal').nama, 'SALIZA BINTI ABDUL GHANI');
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  const ringkas = (h) => [h.t, h.buka, h.pengguna];
  uji('setiap bukaan app dikira mengikut peranan; pengguna yang sama dikira sekali sehari; hanya admin MyKUSESS boleh membaca statistik', () => {
    const p = baharu();
    p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAZLIZA), 'muatAwal'); p.panggil(tokenUji(LUAR), 'muatAwal');
    const s = p.panggil(tokenUji(ADMIN), 'statistik');
    assert.deepStrictEqual([s.modul.length > 0, s.hariIni, s.hari.length], [true, '2026-11-29', 1]);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ringkas(s.hari[0]))), ['2026-11-29', { GURU: 3, TIADA: 1 }, { GURU: 2, TIADA: 1 }]);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    ['stCatat_', 'stBaca_', 'stKemas_', 'stPanggilan_', 'stTarikh_'].forEach((f) => tolak(() => p.panggil(tokenUji(ADMIN), f), /Fungsi tidak dikenali/));
  });
  uji('tiada emel atau nama disimpan: hanya kiraan dan cincangan pendek; hari bertukar = cincangan dibuang, kiraan kekal; lebih 40 hari = dipadam', () => {
    const p = baharu();
    p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAZLIZA), 'muatAwal'); p.panggil(tokenUji(LUAR), 'muatAwal');
    const kunci = 'ST_2026-11-29', simpan = p.props.get(kunci);
    assert.ok(!/@|moe-dl|kusess/i.test(simpan), simpan);
    assert.ok(/^\{"b":\{.*"s":\{/.test(simpan) && simpan.length < 400, simpan);
    p.jam = '2026-11-30 10:00:00';
    p.panggil(tokenUji(ADMIN), 'muatAwal');
    const lama = JSON.parse(p.props.get(kunci));
    assert.deepStrictEqual([lama.s, JSON.parse(JSON.stringify(lama.b))], [undefined, { GURU: 3, TIADA: 1 }]);
    const s = p.panggil(tokenUji(ADMIN), 'statistik');
    assert.deepStrictEqual(s.hari.map((h) => h.t).slice(1), ['2026-11-29']);
    assert.ok(s.hari[0].t > '2026-11-29');
    p.props.set('ST_2020-01-01', JSON.stringify({ b: { GURU: 9 }, u: { GURU: 9 } }));
    p.props.set('ST_' + s.hari[0].t, '');                                    // hari ini belum direkod: kemasan berjalan pada catatan seterusnya
    p.panggil(tokenUji(ADMIN), 'muatAwal');
    assert.strictEqual(p.props.has('ST_2020-01-01'), false);
  });
  uji('kiraan gagal (cth Script Properties penuh) tidak menggagalkan app', () => {
    const p = baharu();
    const asal = p.sandbox.PropertiesService;
    p.sandbox.PropertiesService = { getScriptProperties: () => { const x = asal.getScriptProperties(); return Object.assign({}, x, { setProperty(k, v) { if (/^ST_/.test(k)) throw new Error('kuota'); return x.setProperty(k, v); } }); } };
    assert.ok(p.panggil(tokenUji(ADMIN), 'muatAwal'));
    p.sandbox.PropertiesService = asal;
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
