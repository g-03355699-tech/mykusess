/* Ujian API Wargaku (apps-script/warga/Warga.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/warga/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiData, tokenUji, KEPALA_MURID, KEPALA_APDM } = require('./mock-gas');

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
      [['guru'], ['murid'], ['butiran', 'murid', AHMAD], ['butiran', 'guru', '3|NOR HAMIDAH BINTI AHMAD'], ['apdm', AHMAD], ['gambar', 'murid', [AHMAD], 'kecil'],
        ['simpan', 'murid', AHMAD, { Kelas: 'X' }], ['tambah', 'murid', { Nama: 'X' }], ['padam', 'murid', AHMAD], ['simpanTetapan', null]].forEach((a) =>
        tolak(() => p.panggil(tokenUji(e), ...a), /^TIADA_AKSES: Akaun .* tiada dalam senarai guru SM Sains Kuala Selangor/));
    });
    assert.strictEqual(tab(p, 'Users').d.length, 9); assert.strictEqual(p.props.size, 0);
  });
  uji('guru: senarai guru disertakan dalam muatAwal, TANPA lajur sulit (Password); tetapan penuh tidak dihantar', () => {
    const d = p.panggil(tokenUji(HAZLIZA), 'muatAwal');
    sama([d.peranan, d.admin, d.nama, d.versi], ['GURU', false, 'HAZLIZA BINTI ABD HALIM', '1.2.1']);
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
    sama(d.tetapan.murid.peranan, { nama: 'Nama', tingkatan: 'Tahap/Tgkt', kelas: 'Kelas', gambar: 'Gambar', emel: 'Emel', kp: 'No KP', qr: 'IDMyKusess', kunci: 'No KP' });
    sama([d.tetapan.guru.buang, d.tetapan.murid.buang, d.tetapan.apdm.buang], [[], [], []]);
    sama(d.tetapan.apdm.peranan, { nama: 'NAMA', kunci: 'NO. PENGENALAN' });
    sama(d.tetapan.apdm.tajuk, KEPALA_APDM);
  });
  uji('sheet guru tidak dapat dibaca: peranan TIADA (SEMAK_GAGAL), bukan ranap', () => {
    const q = muatPelayan();
    sama([q.panggil(tokenUji(HAMIDAH), 'muatAwal').sebab], ['SEMAK_GAGAL']);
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
    assert.strictEqual(p.props.size, 0);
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
    assert.strictEqual(p.props.size, 0);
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
    assert.strictEqual(JSON.stringify([tab(p, 'Users').d, tab(p, 'UsersGuru').d, tab(p, 'APDM').d]), sebelum);
    assert.strictEqual(p.ss.sheets['Wargaku Dipadam'], undefined);
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
