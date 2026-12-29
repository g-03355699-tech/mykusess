/* Ujian API PdPcku (apps-script/pdpcku/Pdpcku.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/pdpcku/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiInduk, tokenUji } = require('./mock-gas');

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

const AMINAH = 'g-11111111@moe-dl.edu.my', AMINAH2 = 'aminah@kusess.edu.my', BADRUL = 'g-22222222@moe-dl.edu.my', SITI = 'g-33333333@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const tA = tokenUji(AMINAH), tA2 = tokenUji(AMINAH2), tB = tokenUji(BADRUL), tS = tokenUji(SITI), tAdmin = tokenUji(ADMIN);
const HARI = '2026-12-03';          // Khamis
function baharu() { const p = isiInduk(muatPelayan()); p.jam = HARI + ' 09:00:00'; return p; }
const buku = (p) => p.buku.get(p.props.get('PC_SS'));
/** id murid mengikut nama (daripada senarai kelas). */
function idMurid(p, kelas) { const o = {}; p.panggil(tA, 'muridKelas', kelas).forEach((m) => { o[m.nama.split(' ')[0] + ' ' + m.nama.split(' ')[1]] = m.id; }); return o; }
const sesi = (o) => Object.assign({ tarikh: HARI, w1: 1, w2: 2, subjek: 'Matematik', kelas: ['4 NILAM'] }, o);

console.log('\n== Akses ==');
{
  const p = baharu();
  uji('tanpa token, akaun luar dan murid ditolak; fungsi dalaman tidak boleh dipanggil', () => {
    tolak(() => p.panggil('', 'muatAwal'), /SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji('g-99999999@moe-dl.edu.my'), 'muatAwal'), /TIADA_AKSES.*tiada dalam senarai guru/);
    tolak(() => p.panggil(tokenUji('m-1234567@moe-dl.edu.my'), 'laporanHarian', HARI, '4 NILAM'), /TIADA_AKSES/);
    ['apdm_', 'buku_', 'statusHari_', 'pdpckuUji', 'tab_', 'bacaSesi_'].forEach((f) => tolak(() => p.panggil(tA, f), /Fungsi tidak dikenali/));
    ['bukaSesi', 'simpanSesi', 'muridKelas', 'laporanMingguan', 'pdfHarian', 'pdfMingguan', 'simpanKumpulan', 'padamKumpulan', 'padamSesi', 'simpanTetapan'].forEach((f) =>
      tolak(() => p.panggil(tokenUji('m-1234567@moe-dl.edu.my'), f, {}), /TIADA_AKSES/));
  });
  uji('muatAwal: kelas APDM (murid berpindah tidak dikira), 16 waktu dengan satu rehat dan satu makan, tiada Sheet dicipta dengan hanya membaca', () => {
    const d = p.panggil(tA, 'muatAwal');
    sama([d.peranan, d.saya, d.hariIni, d.jam, d.kelas, d.kumpulan, d.sesiHariIni, d.pintasan, d.ralatApdm, d.hariBelakang],
      ['GURU', { emel: AMINAH, nama: 'AMINAH BINTI ALI', admin: false }, HARI, '09:00', [{ nama: '4 DELIMA', bil: 4 }, { nama: '4 NILAM', bil: 5 }, { nama: '5 ZAMRUD', bil: 3 }], [], [], [], '', 30]);
    sama([d.tetapan.waktu.length, d.tetapan.waktu.map((w) => w.j[0]).join(''), d.tetapan.waktu[0], d.tetapan.waktu[15], d.tetapan.sebab.length, d.tetapan.subjek.some((s) => s.n === 'Bahasa Arab')],
      [16, 'ppppprpppppmpppp', { m: '07:30', t: '08:00', j: 'pdp' }, { m: '15:00', t: '15:30', j: 'pdp' }, 5, true]);
    p.panggil(tA, 'laporanHarian', HARI, '4 NILAM'); p.panggil(tA, 'laporanMingguan', HARI, 'sekolah'); p.panggil(tA, 'bukaSesi', sesi());
    sama([p.props.has('PC_SS'), p.buku.size, 'bukuUrl' in d, 'masa' in d.tetapan], [false, 0, false, false]);
  });
  uji('No. KP tidak pernah dihantar: murid dikenali dengan id cincangan', () => {
    const m = p.panggil(tA, 'muridKelas', ['4 nilam', '4 DELIMA']);
    sama([m.length, m.map((x) => x.kelas).filter((k, i, s) => s.indexOf(k) === i), m[0].nama, Object.keys(m[0]).sort()], [9, ['4 DELIMA', '4 NILAM'], 'AHMAD FIRDAUS BIN LATIF', ['id', 'kelas', 'nama']]);
    assert.ok(m.every((x) => /^m[0-9a-f]{10}$/.test(x.id)) && new Set(m.map((x) => x.id)).size === 9);
    const semua = JSON.stringify([m, p.panggil(tA, 'muatAwal'), p.panggil(tA, 'bukaSesi', sesi()), p.panggil(tA, 'laporanHarian', HARI, '4 NILAM')]);
    assert.ok(!/\d{12}/.test(semua) && semua.indexOf('EJAZ') < 0, 'No. KP atau murid berpindah terdedah');
  });
  uji('emel kedua guru yang sama dan admin (ID DELIMa pada baris yang sama) dikenali', () => {
    sama([p.panggil(tA2, 'muatAwal').saya.nama, p.panggil(tokenUji('g-03355699@moe-dl.edu.my'), 'muatAwal').saya.admin, p.panggil(tAdmin, 'muatAwal').saya.admin], ['AMINAH BINTI ALI', true, true]);
  });
}

console.log('\n== Sesi: buka dan simpan ==');
{
  const p = baharu();
  uji('input tidak sah ditolak: tarikh, waktu rehat / makan, mata pelajaran, kelas', () => {
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ tarikh: '2026-13-01' })), /Tarikh tidak sah/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ tarikh: '2026-12-04' })), /tidak boleh selepas hari ini/);
    tolak(() => p.panggil(tA, 'simpanSesi', sesi({ tarikh: '2026-11-02' })), /lebih daripada 30 hari/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 6, w2: 6 })), /bukan rehat atau makan tengah hari/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 11, w2: 12 })), /bukan rehat atau makan tengah hari/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 3, w2: 2 })), /Waktu tidak sah/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 1, w2: 17 })), /Waktu tidak sah/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 1.5 })), /Waktu tidak sah/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ subjek: 'Sihir' })), /Pilih mata pelajaran/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ kelas: ['9 ZAMRUD'] })), /tiada dalam APDM/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ kelas: [] })), /Pilih sekurang-kurangnya satu kelas/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ kumpulan: 'K-tiada' })), /Kumpulan tidak dijumpai/);
    assert.strictEqual(p.buku.size, 0);
  });
  let id, m;
  uji('simpan sesi pertama: Sheet rekod dan tab bulan dicipta; baris berbentuk teks; hanya murid sah dalam catatan', () => {
    m = idMurid(p, ['4 NILAM', '4 DELIMA']);
    const b = p.panggil(tA, 'bukaSesi', sesi());
    sama([b.murid.map((x) => x.nama.split(' ')[0]), b.murid[0].lain, b.sedia, b.bertindih, b.jenis, b.kelas], [['ADAM', 'AIMAN', 'ALYA', 'DANISH', 'NUR'], 'xxxxx-xxxxx-xxxx', null, [], 'kelas', ['4 NILAM']]);
    const r = p.panggil(tA, 'simpanSesi', sesi({ catat: [{ i: m['NUR AISYAH'], s: 't' }, { i: m['ALYA MAISARAH'], s: 'b', c: 'Sakit / bilik rawatan' }, { i: m['ADAM HARIZ'], s: 'h' },
      { i: m['AHMAD FIRDAUS'], s: 't' }, { i: 'mpalsu00000', s: 't' }, { i: m['NUR AISYAH'], s: 'b' }] }));
    id = r.id;
    sama([r.baharu, r.bil, r.tiada, r.sebab, r.perhatian, r.sesiHariIni.length, r.pintasan.length], [true, 5, 1, 1, [], 1, 1]);
    const ss = buku(p), sh = ss.sheets['Sesi 2026-12'], baris = sh.d[1];
    sama([Object.keys(ss.sheets), sh.d.length, sh.d[0].length, baris.slice(0, 14)],
      [['Sesi 2026-12'], 2, 22, [id, HARI, '1', '2', 'Matematik', 'kelas', '4 NILAM', '', '', 'AMINAH BINTI ALI', AMINAH, '5', '1', '1']]);
    sama([sh.d[0].slice(19), baris.slice(19)], [['Guru Diganti', 'Nota Guru', 'Bil Lewat'], ['', '', '0']]);
    sama([JSON.parse(baris[17]).length, JSON.parse(baris[18]).map((x) => [x.n.split(' ')[0], x.k, x.s, x.c])], [5, [['NUR', '4 NILAM', 't', ''], ['ALYA', '4 NILAM', 'b', 'Sakit / bilik rawatan']]]);
    const kpApdm = p.ssGuru.sheets.APDM.d.slice(2).map((x) => String(x[2]));
    assert.ok(baris.every((x) => typeof x === 'string') && kpApdm.every((kp) => JSON.stringify(sh.d).indexOf(kp) < 0), 'semua sel teks dan tiada No. KP dalam rekod');
  });
  uji('sebab yang tiada dalam senarai menjadi sebab terakhir (Lain-lain)', () => {
    const r = p.panggil(tA, 'simpanSesi', sesi({ w1: 9, w2: 9, catat: [{ i: m['ADAM HARIZ'], s: 'b', c: '=JAHAT()' }] }));
    sama(JSON.parse(buku(p).sheets['Sesi 2026-12'].d[2][18]).map((x) => x.c), ['Lain-lain']);
    p.panggil(tA, 'padamSesi', r.id, HARI);
  });
  uji('guru yang sama menyimpan semula sasaran dan waktu yang bertindih: baris yang sama dikemas kini, bukan diduakan', () => {
    p.jam = HARI + ' 09:05:00';
    const b = p.panggil(tA2, 'bukaSesi', sesi({ w1: 2, w2: 3 }));
    sama([b.sedia.id, b.w1, b.w2, b.sedia.catat.map((x) => x.s).sort()], [id, 1, 2, ['b', 't']]);
    const r = p.panggil(tA2, 'simpanSesi', sesi({ w1: 1, w2: 3, catat: [{ i: m['NUR AISYAH'], s: 't' }] }));
    const sh = buku(p).sheets['Sesi 2026-12'], baris = sh.d[1];
    sama([r.id, r.baharu, baris.slice(2, 4), baris[12], baris[13], baris[14], baris[15], sh.d.filter((x) => x[0] && !x[16]).length], [id, false, ['1', '3'], '1', '0', HARI + ' 09:00:00', HARI + ' 09:05:00', 1]);
    // waktu yang tidak bertindih = sesi baharu
    sama(p.panggil(tA, 'simpanSesi', sesi({ w1: 7, w2: 8 })).baharu, true);
  });
  uji('guru lain tidak boleh mengubah atau memadam sesi itu; admin boleh; sesi yang dipadam hilang daripada senarai', () => {
    tolak(() => p.panggil(tB, 'simpanSesi', sesi({ id, w1: 1, w2: 3 })), /AKSES_DITOLAK: Sesi ini direkod oleh AMINAH BINTI ALI/);
    tolak(() => p.panggil(tB, 'padamSesi', id, HARI), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tA, 'padamSesi', 'S-tiada', HARI), /tidak dijumpai/);
    const r = p.panggil(tAdmin, 'simpanSesi', sesi({ id, w1: 1, w2: 3, catat: [] }));
    const baris = buku(p).sheets['Sesi 2026-12'].d[1];
    sama([r.baharu, baris[9], baris[10], baris[12]], [false, 'AMINAH BINTI ALI', AMINAH, '0']);     // pemilik asal kekal
    sama(p.panggil(tA, 'muatAwal').sesiHariIni.map((s) => [s.w1, s.w2]), [[1, 3], [7, 8]]);
    sama(p.panggil(tA, 'padamSesi', id, HARI).sesiHariIni.map((s) => [s.w1, s.w2]), [[7, 8]]);
    assert.ok(/^2026-12-03 09:05:00 AMINAH BINTI ALI$/.test(buku(p).sheets['Sesi 2026-12'].d[1][16]), 'baris kekal, ditanda dipadam');
    tolak(() => p.panggil(tA, 'simpanSesi', sesi({ id })), /tidak dijumpai/);
  });
  uji('admin boleh merekod lebih 30 hari ke belakang; tab bulan itu dicipta', () => {
    sama(p.panggil(tAdmin, 'simpanSesi', sesi({ tarikh: '2026-10-05' })).baharu, true);
    assert.ok(buku(p).sheets['Sesi 2026-10']);
  });
}

console.log('\n== Status murid merentas sesi ==');
{
  const p = baharu(), m = idMurid(p, ['4 NILAM', '4 DELIMA', '5 ZAMRUD']);
  p.panggil(tA, 'simpanSesi', sesi({ catat: [{ i: m['NUR AISYAH'], s: 't' }] }));                                   // W1–2 Matematik (Aminah)
  uji('murid ditanda tiada tetapi hadir pada waktu lain → perhatian; tiada sepanjang hari tidak dikira', () => {
    p.jam = HARI + ' 09:40:00';
    const b = p.panggil(tB, 'bukaSesi', sesi({ w1: 3, w2: 4, subjek: 'Fizik' }));
    sama([b.murid.map((x) => x.lain.slice(0, 4)), b.lainSubjek.slice(0, 4), b.bertindih], [['hhxx', 'hhxx', 'hhxx', 'hhxx', 'ttxx'], ['Matematik', 'Matematik', '', ''], []]);
    const r = p.panggil(tB, 'simpanSesi', sesi({ w1: 3, w2: 4, subjek: 'Fizik', catat: [{ i: m['AIMAN HAKIM'], s: 't' }, { i: m['NUR AISYAH'], s: 't' }] }));
    sama(r.perhatian, [{ nama: 'AIMAN HAKIM BIN ROSLI', kelas: '4 NILAM', nota: 'Hadir pada 2 waktu lain hari ini' }]);
  });
  uji('guru lain membuka waktu yang sama: amaran bertindih; rekod yang lebih baharu mengatasi bagi murid yang sama', () => {
    p.jam = HARI + ' 10:00:00';
    const b = p.panggil(tB, 'bukaSesi', sesi({ w1: 2, w2: 2, subjek: 'Kimia' }));
    sama([b.sedia, b.bertindih], [null, [{ guru: 'AMINAH BINTI ALI', subjek: 'Matematik', w1: 1, w2: 2, sasaran: '4 NILAM' }]]);
    p.panggil(tB, 'simpanSesi', sesi({ w1: 2, w2: 2, subjek: 'Kimia', catat: [{ i: m['ADAM HARIZ'], s: 't' }] }));
    const L = p.panggil(tA, 'laporanHarian', HARI, '4 NILAM');
    sama(L.murid.map((x) => x.st.slice(0, 4)), ['hthh', 'hhtt', 'hhhh', 'hhhh', 'thtt']);     // W2: rekod Badrul (10:00) mengatasi rekod Aminah (09:00)
    sama(L.kod.slice(0, 4), ['MT', '+', 'FZ', 'FZ']);
  });
  uji('sesi merentas waktu rehat: waktu rehat tidak berstatus dan tidak memutuskan julat', () => {
    p.jam = HARI + ' 11:30:00';
    p.panggil(tA, 'simpanSesi', sesi({ w1: 5, w2: 7, subjek: 'Sejarah', catat: [{ i: m['DANISH IRFAN'], s: 't' }] }));
    const L = p.panggil(tA, 'laporanHarian', HARI, '4 NILAM'), danish = L.murid[3];
    sama([L.waktu, danish.st, L.ringkas.direkod, L.ringkas.slot], [[1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16], 'hhhhttxxxxxxxx', 6, 14]);
    sama(L.perhatian.filter((x) => x.nama.indexOf('DANISH') === 0).map((x) => [x.jenis, x.waktu, x.subjek, x.guru]), [['ponteng', '5–7', 'Sejarah', 'AMINAH BINTI ALI']]);
  });
  uji('laporan harian: ringkasan, jenis perhatian (ponteng, sepanjang, sebab) dan sesi yang direkod', () => {
    p.jam = HARI + ' 12:30:00';
    p.panggil(tS, 'simpanSesi', sesi({ w1: 8, w2: 8, subjek: 'Bahasa Melayu', catat: [{ i: m['ALYA MAISARAH'], s: 'b', c: 'Outing / PB' }, { i: m['NUR AISYAH'], s: 't' }] }));
    const L = p.panggil(tB, 'laporanHarian', HARI, '4 nilam');
    // 25 hadir daripada 35 status yang direkod = 71%
    sama([L.kelas, L.bil, L.ringkas], ['4 NILAM', 5, { tidakMasuk: 4, sepanjang: 0, bersebab: 1, lewat: 0, direkod: 7, slot: 14, peratus: 71 }]);
    // Nur Aisyah hadir pada W2 (rekod Badrul) dan W5–7, jadi waktu tiadanya dikira ponteng, bukan tiada sepanjang hari
    sama(L.perhatian.map((x) => [x.nama.split(' ')[0], x.jenis, x.waktu]), [['ADAM', 'ponteng', '2'], ['AIMAN', 'ponteng', '3–4'], ['DANISH', 'ponteng', '5–7'], ['NUR', 'ponteng', '1'], ['NUR', 'ponteng', '3–4'], ['NUR', 'ponteng', '8'], ['ALYA', 'sebab', '8']]);
    sama(L.perhatian.filter((x) => x.jenis === 'sebab').map((x) => [x.nama.split(' ')[0], x.waktu, x.subjek, x.nota]), [['ALYA', '8', 'Bahasa Melayu', 'Bersebab: Outing / PB']]);
    sama(L.sesi.map((s) => [s.w1, s.w2, s.subjek, s.guru.split(' ')[0]]), [[1, 2, 'Matematik', 'AMINAH'], [2, 2, 'Kimia', 'BADRUL'], [3, 4, 'Fizik', 'BADRUL'], [5, 7, 'Sejarah', 'AMINAH'], [8, 8, 'Bahasa Melayu', 'CHE']]);
    tolak(() => p.panggil(tA, 'laporanHarian', HARI, '9 TIADA'), /tiada dalam APDM/);
    tolak(() => p.panggil(tA, 'laporanHarian', 'semalam', '4 NILAM'), /Tarikh tidak sah/);
  });
  uji('murid yang tiada dalam semua waktu yang direkod = tiada sepanjang hari, bukan ponteng', () => {
    const q = baharu(), n = idMurid(q, ['5 ZAMRUD']);
    q.panggil(tA, 'simpanSesi', sesi({ kelas: ['5 ZAMRUD'], catat: [{ i: n['ZAFRAN BIN'], s: 't' }] }));
    q.panggil(tB, 'simpanSesi', sesi({ kelas: ['5 ZAMRUD'], w1: 3, w2: 3, subjek: 'Fizik', catat: [{ i: n['ZAFRAN BIN'], s: 't' }, { i: n['IZZ RAYYAN'], s: 't' }] }));
    const L = q.panggil(tA, 'laporanHarian', HARI, '5 ZAMRUD');
    sama([L.ringkas.tidakMasuk, L.ringkas.sepanjang, L.perhatian.map((x) => [x.nama.split(' ')[0], x.jenis, x.waktu])], [1, 1, [['IZZ', 'ponteng', '3'], ['ZAFRAN', 'sepanjang', '1–3']]]);
    assert.ok(/Tiada dalam semua 3 waktu yang direkod/.test(L.perhatian[1].nota));
  });
}

console.log('\n== Kumpulan gabungan ==');
{
  const p = baharu(), m = idMurid(p, ['4 NILAM', '4 DELIMA', '5 ZAMRUD']);
  let k;
  uji('simpanKumpulan: input disahkan; kelas diterbitkan daripada ahli; nama seperti formula ditulis sebagai teks', () => {
    tolak(() => p.panggil(tA, 'simpanKumpulan', { nama: 'BA', ahli: [m['ALYA MAISARAH'], m['AHMAD FIRDAUS']] }), /Nama kumpulan diperlukan/);
    tolak(() => p.panggil(tA, 'simpanKumpulan', { nama: 'Bahasa Arab T4', ahli: [m['ALYA MAISARAH'], 'mpalsu00000'] }), /sekurang-kurangnya 2 murid/);
    tolak(() => p.panggil(tA, 'simpanKumpulan', { nama: 'Bahasa Arab T4', subjek: 'Sihir', ahli: [m['ALYA MAISARAH'], m['AHMAD FIRDAUS']] }), /Mata pelajaran tidak dikenali/);
    const r = p.panggil(tA, 'simpanKumpulan', { nama: '  Bahasa Arab   T4 ', subjek: 'Bahasa Arab', ahli: [m['ALYA MAISARAH'], m['NUR AISYAH'], m['AHMAD FIRDAUS'], m['ALYA MAISARAH'], 'mpalsu00000'] });
    k = r.kumpulan[0];
    sama([r.kumpulan.length, k.nama, k.subjek, k.kelas, k.bil, k.pemilik, k.milik, /^K\d{15}$/.test(k.id)], [1, 'Bahasa Arab T4', 'Bahasa Arab', ['4 DELIMA', '4 NILAM'], 3, 'AMINAH BINTI ALI', true, true]);
    tolak(() => p.panggil(tB, 'simpanKumpulan', { nama: 'bahasa arab t4', ahli: [m['ALYA MAISARAH'], m['AHMAD FIRDAUS']] }), /sudah wujud/);
    p.panggil(tB, 'simpanKumpulan', { nama: '=HYPERLINK("x")', ahli: [m['ALYA MAISARAH'], m['AHMAD FIRDAUS']] });
    sama(buku(p).sheets.Kumpulan.d[2][1], '=HYPERLINK("x")');
  });
  uji('semua guru melihat dan boleh menggunakan kumpulan; hanya pemilik atau admin boleh mengubah atau memadamnya', () => {
    const b = p.panggil(tB, 'muatAwal').kumpulan;
    sama(b.map((x) => [x.nama, x.milik]), [['Bahasa Arab T4', false], ['=HYPERLINK("x")', true]]);
    tolak(() => p.panggil(tB, 'simpanKumpulan', { id: k.id, nama: 'Tukar nama', ahli: k.ahli }), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tB, 'padamKumpulan', k.id), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tA, 'padamKumpulan', 'K-tiada'), /tidak dijumpai/);
    const r = p.panggil(tAdmin, 'simpanKumpulan', { id: k.id, nama: 'Bahasa Arab T4', subjek: 'Bahasa Arab', ahli: k.ahli.concat([m['BATRISYIA BINTI']]) });
    sama([r.id, r.kumpulan[0].bil, r.kumpulan[0].pemilik, buku(p).sheets.Kumpulan.d.length], [k.id, 4, 'AMINAH BINTI ALI', 3]);
    sama(p.panggil(tB, 'padamKumpulan', b[1].id).kumpulan.map((x) => x.nama), ['Bahasa Arab T4']);
    k = r.kumpulan[0];
  });
  uji('sesi kumpulan: hanya ahli berstatus; laporan setiap kelas menunjukkan muridnya sendiri; murid kelas itu yang bukan ahli kekal belum direkod', () => {
    const b = p.panggil(tB, 'bukaSesi', sesi({ kelas: undefined, kumpulan: k.id, w1: 9, w2: 10, subjek: 'Bahasa Arab' }));
    sama([b.jenis, b.namaKumpulan, b.kelas, b.murid.map((x) => x.kelas + ':' + x.nama.split(' ')[0])], ['kumpulan', 'Bahasa Arab T4', ['4 DELIMA', '4 NILAM'], ['4 DELIMA:AHMAD', '4 DELIMA:BATRISYIA', '4 NILAM:ALYA', '4 NILAM:NUR']]);
    const r = p.panggil(tB, 'simpanSesi', { tarikh: HARI, w1: 9, w2: 10, subjek: 'Bahasa Arab', kumpulan: k.id, catat: [{ i: m['BATRISYIA BINTI'], s: 't' }, { i: m['ADAM HARIZ'], s: 't' }] });
    sama([r.bil, r.tiada, r.sesiHariIni[0].namaKumpulan, r.pintasan[0].kumpulan, buku(p).sheets['Sesi 2026-12'].d[1].slice(5, 9)], [4, 1, 'Bahasa Arab T4', k.id, ['kumpulan', '4 DELIMA | 4 NILAM', k.id, 'Bahasa Arab T4']]);
    const N = p.panggil(tA, 'laporanHarian', HARI, '4 NILAM'), D = p.panggil(tA, 'laporanHarian', HARI, '4 DELIMA');
    sama([N.murid.map((x) => x.st.slice(7, 9)), D.murid.map((x) => x.st.slice(7, 9)), N.sesi[0].sasaran, N.kod[7]], [['xx', 'xx', 'hh', 'xx', 'hh'], ['hh', 'tt', 'xx', 'xx'], 'Bahasa Arab T4', 'BA']);
  });
  uji('kumpulan yang dipadam tidak menjejaskan rekod lama (sesi menyimpan ahlinya sendiri); sesi baharu dengannya ditolak', () => {
    p.panggil(tA, 'padamKumpulan', k.id);
    sama([p.panggil(tA, 'muatAwal').kumpulan, p.panggil(tA, 'laporanHarian', HARI, '4 DELIMA').murid[1].st.slice(7, 9)], [[], 'tt']);
    tolak(() => p.panggil(tB, 'simpanSesi', { tarikh: HARI, w1: 13, w2: 13, subjek: 'Bahasa Arab', kumpulan: k.id }), /Kumpulan tidak dijumpai/);
  });
  uji('beberapa kelas penuh dalam satu sesi (kelas bergabung tanpa kumpulan)', () => {
    const r = p.panggil(tS, 'simpanSesi', sesi({ kelas: ['4 NILAM', '4 delima'], w1: 15, w2: 16, subjek: 'Pendidikan Jasmani dan Kesihatan' }));
    sama([r.bil, r.sesiHariIni[0].kelas, r.sesiHariIni[0].jenis], [9, ['4 DELIMA', '4 NILAM'], 'kelas']);
  });
}

console.log('\n== Laporan mingguan ==');
{
  const p = baharu(), m = idMurid(p, ['4 NILAM', '4 DELIMA', '5 ZAMRUD']);
  const rekod = (tok, tarikh, o) => { p.jam = tarikh + ' 14:00:0' + (rekod.n = (rekod.n || 0) + 1) % 10; return p.panggil(tok, 'simpanSesi', Object.assign({ tarikh, w1: 1, w2: 2, subjek: 'Matematik', kelas: ['4 NILAM'] }, o)); };
  // Isnin 30 Nov: Aiman ponteng Fizik (2 waktu). Selasa 1 Dis: Aiman ponteng Sejarah (1), Zafran tiada sepanjang hari. Khamis 3 Dis: Aqil ponteng Kimia (2).
  rekod(tA, '2026-11-30', {}); rekod(tB, '2026-11-30', { w1: 3, w2: 4, subjek: 'Fizik', catat: [{ i: m['AIMAN HAKIM'], s: 't' }] });
  rekod(tA, '2026-12-01', {}); rekod(tB, '2026-12-01', { w1: 5, w2: 5, subjek: 'Sejarah', catat: [{ i: m['AIMAN HAKIM'], s: 't' }, { i: m['ALYA MAISARAH'], s: 'b', c: 'Urusan rasmi sekolah' }] });
  rekod(tA, '2026-12-01', { kelas: ['5 ZAMRUD'], catat: [{ i: m['ZAFRAN BIN'], s: 't' }] });
  rekod(tA, HARI, { kelas: ['4 DELIMA'] }); rekod(tB, HARI, { kelas: ['4 DELIMA'], w1: 3, w2: 4, subjek: 'Kimia', catat: [{ i: m['MUHAMMAD AQIL'], s: 't' }] });
  rekod(tA, '2026-11-27', { catat: [{ i: m['ADAM HARIZ'], s: 't' }] });          // minggu sebelumnya
  p.jam = HARI + ' 15:00:00';
  uji('seluruh sekolah: murid tidak masuk kelas mengikut hari dan mata pelajaran; ringkasan kelas; tiada sepanjang hari berasingan', () => {
    const L = p.panggil(tS, 'laporanMingguan', HARI, 'sekolah');
    sama([L.mula, L.akhir, L.hari, L.label, L.bilKelas, L.bilMurid], ['2026-11-30', '2026-12-06', ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'], 'Seluruh sekolah', 3, 12]);
    sama(L.murid, [{ nama: 'AIMAN HAKIM BIN ROSLI', kelas: '4 NILAM', jumlah: 3, hari: [2, 1, 0, 0, 0], subjek: [{ n: 'Fizik', bil: 2 }, { n: 'Sejarah', bil: 1 }] },
      { nama: 'MUHAMMAD AQIL BIN TAHIR', kelas: '4 DELIMA', jumlah: 2, hari: [0, 0, 0, 2, 0], subjek: [{ n: 'Kimia', bil: 2 }] }]);
    // jangka: 14 waktu PdPc × 4 hari yang sudah tiba (Isnin hingga Khamis) = 56 setiap kelas
    sama([L.ringkas, L.kelas, L.subjek, L.sepanjang], [{ murid: 2, tiga: 1, waktuTiada: 5, sesi: 7, guru: 2, direkod: 13, jangka: 168, lewat: 0, kaliLewat: 0 },
      [{ nama: '4 DELIMA', bil: 4, direkod: 4, tiada: 2, murid: 1, lewat: 0, jangka: 56 }, { nama: '4 NILAM', bil: 5, direkod: 7, tiada: 3, murid: 1, lewat: 0, jangka: 56 }, { nama: '5 ZAMRUD', bil: 3, direkod: 2, tiada: 0, murid: 0, lewat: 0, jangka: 56 }],
      [{ n: 'Fizik', bil: 2 }, { n: 'Kimia', bil: 2 }, { n: 'Sejarah', bil: 1 }], [{ nama: 'ZAFRAN BIN KHAIRUL', kelas: '5 ZAMRUD', hari: ['2026-12-01'] }]]);
  });
  uji('skop tingkatan dan kelas; minggu lain; hujung minggu dikira hanya jika ada rekod', () => {
    const T = p.panggil(tA, 'laporanMingguan', '2026-12-06', 'tingkatan', '5'), K = p.panggil(tA, 'laporanMingguan', '2026-11-30', 'kelas', '4 nilam');
    sama([T.label, T.bilKelas, T.murid, T.sepanjang.length, T.ringkas.sesi, K.label, K.murid.map((x) => x.nama.split(' ')[0]), K.ringkas.sesi, K.kelas.length], ['Tingkatan 5', 1, [], 1, 1, '4 NILAM', ['AIMAN'], 4, 1]);
    const lepas = p.panggil(tA, 'laporanMingguan', '2026-11-27', 'sekolah');
    sama([lepas.mula, lepas.ringkas.murid, lepas.sepanjang.map((x) => x.nama.split(' ')[0]), lepas.kelas[1].jangka], ['2026-11-23', 0, ['ADAM'], 70]);
    tolak(() => p.panggil(tA, 'laporanMingguan', HARI, 'tingkatan', '9'), /Tiada kelas tingkatan 9/);
    tolak(() => p.panggil(tA, 'laporanMingguan', HARI, 'kelas', '9 X'), /tiada dalam APDM/);
    p.jam = '2026-12-06 10:00:00';                                              // Ahad
    rekod(tAdmin, '2026-12-05', { catat: [] });                                 // kelas ganti hari Sabtu
    p.jam = '2026-12-06 10:00:00';
    const hujung = p.panggil(tA, 'laporanMingguan', '2026-12-05', 'sekolah');
    sama([hujung.hari.length, hujung.hari[5], hujung.kelas[1].jangka], [6, '2026-12-05', 84]);
  });
}

console.log('\n== APDM dinaikkan ke tahun baharu ==');
uji('murid tamat (kelas tanpa nombor) dan TPS tidak menjadi tingkatan; rekod lama kekal dalam laporan minggu itu', () => {
  const p = baharu(), z = Object.values(idMurid(p, '5 ZAMRUD')); p.panggil(tA, 'simpanSesi', sesi({ kelas: ['5 ZAMRUD'], catat: [] }));
  p.ssGuru.sheets.APDM.d.forEach((r) => { if (r[4] === 'TINGKATAN LIMA') r[4] = ''; else if (r[4] === 'TINGKATAN EMPAT') r[4] = 'TINGKATAN LIMA'; if (/^BATRISYIA/.test(r[1])) { r[4] = ''; r[5] = 'TPS'; } }); p.cache.clear();
  sama(p.panggil(tA, 'muatAwal').kelas, [{ nama: '5 DELIMA', bil: 3 }, { nama: '5 NILAM', bil: 5 }]);
  const m = p.panggil(tA, 'laporanMingguan', HARI, 'sekolah', ''); sama([m.bilMurid, m.kelas.map((k) => k.nama), m.kelas.find((k) => k.nama === '5 ZAMRUD').direkod], [11, ['4 DELIMA', '4 NILAM', '5 ZAMRUD'], 2]); assert.strictEqual(z.length, 3);
  const l = p.panggil(tA, 'laporanMingguan', '2026-11-20', 'sekolah', ''); sama([l.bilMurid, l.kelas.map((k) => k.nama)], [8, ['5 DELIMA', '5 NILAM']]);
});
uji('tarikh lama memakai kelas pada tarikh itu: laporan, suntingan sesi dan sesi susulan; tarikh baharu memakai APDM', () => {
  const p = baharu(), id = idMurid(p, '4 NILAM'), adam = id['ADAM HARIZ']; p.panggil(tA, 'simpanSesi', sesi({ catat: [{ i: adam, s: 't' }] })); p.panggil(tB, 'simpanSesi', sesi({ kelas: ['4 DELIMA'], w1: 3, w2: 3, subjek: 'Sejarah', catat: [] }));
  // 4 NILAM → 5 NILAM kecuali ADAM yang ditukar ke 5 DELIMA; murid 3 NILAM lama menjadi 4 NILAM
  p.ssGuru.sheets.APDM.d.forEach((r) => { if (r[4] === 'TINGKATAN LIMA') r[4] = ''; else if (r[4] === 'TINGKATAN EMPAT') r[4] = 'TINGKATAN LIMA'; if (/^ADAM/.test(r[1])) r[5] = 'DELIMA'; });
  p.ssGuru.sheets.APDM.d.push([90, 'MURID NAIK SATU', '110101101999', 'LELAKI', 'TINGKATAN EMPAT', 'NILAM', 'BERSEKOLAH']); p.cache.clear();
  const h = p.panggil(tA, 'laporanHarian', HARI, '4 NILAM'); sama([h.bil, h.murid.map((m) => m.nama).includes('ADAM HARIZ BIN SHAHRUL'), h.murid.some((m) => /NAIK SATU/.test(m.nama)), h.senaraiKelas], [5, true, false, ['3 NILAM', '4 DELIMA', '4 NILAM', '5 ZAMRUD']]);
  const b = p.panggil(tA, 'bukaSesi', sesi()); sama([b.murid.length, b.sedia.catat.map((x) => x.i), b.murid.some((m) => /NAIK SATU/.test(m.nama))], [5, [adam], false]);
  p.panggil(tA, 'simpanSesi', sesi({ id: b.sedia.id, catat: [] })); const rekod = buku(p).sheets['Sesi 2026-12'].d.find((r) => r[0] === b.sedia.id); sama([rekod[6], JSON.parse(rekod[17]).includes(adam), JSON.parse(rekod[17]).length], ['4 NILAM', true, 5]);
  p.jam = '2027-01-12 09:00:00'; sama(p.panggil(tA, 'bukaSesi', sesi({ tarikh: '2027-01-12' })).murid.map((m) => m.nama), ['MURID NAIK SATU']); tolak(() => p.panggil(tA, 'laporanHarian', '2027-01-12', '5 ZAMRUD'), /tiada dalam APDM/);
});
uji('APDM tanpa lajur tingkatan: semua kelas masih ditawarkan', () => {
  const p = baharu(); p.ssGuru.sheets.APDM.d.forEach((r) => { if (/^TINGKATAN /.test(r[4])) r[4] = ''; }); p.cache.clear(); sama(p.panggil(tA, 'muatAwal').kelas.map((k) => k.nama), ['DELIMA', 'NILAM', 'ZAMRUD']);
});

console.log('\n== PDF ==');
{
  const p = baharu(), m = idMurid(p, ['4 NILAM']);
  p.panggil(tA, 'simpanSesi', sesi({ catat: [{ i: m['NUR AISYAH'], s: 't' }] }));
  p.jam = HARI + ' 10:00:00';
  p.panggil(tB, 'simpanSesi', sesi({ w1: 3, w2: 4, subjek: 'Fizik', catat: [{ i: m['AIMAN HAKIM'], s: 't' }, { i: m['ALYA MAISARAH'], s: 'b', c: 'Sakit / bilik rawatan' }, { i: m['NUR AISYAH'], s: 't' }] }));
  const html = (r) => Buffer.from(r.b64, 'base64').toString('utf8');
  uji('PDF harian: nama fail, kepala, jadual murid × waktu, senarai tidak masuk kelas dan bersebab; tiada No. KP', () => {
    const r = p.panggil(tS, 'pdfHarian', HARI, '4 NILAM'), h = html(r);
    sama([r.nama, h.indexOf('%PDF') === 0], ['PdPcku Harian 4 NILAM 2026-12-03.pdf', true]);
    ['SM SAINS KUALA SELANGOR', 'LAPORAN HARIAN KEHADIRAN MURID DALAM KELAS', 'Khamis, 3 Disember 2026', '4 NILAM (5 murid)', '4 daripada 14', 'AIMAN HAKIM BIN ROSLI', 'Fizik · BADRUL BIN HASSAN',
      'Murid yang tidak masuk kelas', 'Murid bersebab', 'Bersebab: Sakit / bilik rawatan', 'Tiada dalam semua 4 waktu yang direkod', 'CHE SITI BINTI YUSOF'].forEach((x) => assert.ok(h.indexOf(x) >= 0, 'PDF tiada: ' + x));
    assert.ok(!/\d{12}/.test(h) && h.indexOf('@') < 0, 'PDF mengandungi No. KP atau emel');
  });
  uji('kelas bergabung: waktu dengan lebih daripada satu mata pelajaran bertanda "+", dan singkatan mata pelajaran setiap murid ditulis di bawah tandanya dalam PDF', () => {
    const q = baharu(), n = idMurid(q, ['4 NILAM']);
    const arab = q.panggil(tA, 'simpanKumpulan', { nama: 'Bahasa Arab T4', subjek: 'Bahasa Arab', ahli: [n['ALYA MAISARAH'], n['NUR AISYAH']] }).id;
    const jepun = q.panggil(tB, 'simpanKumpulan', { nama: 'Bahasa Jepun T4', subjek: 'Bahasa Jepun', ahli: [n['ADAM HARIZ'], n['AIMAN HAKIM']] }).id;
    q.panggil(tA, 'simpanSesi', sesi());                                                                                                  // waktu 1–2: satu mata pelajaran
    q.panggil(tA, 'simpanSesi', { tarikh: HARI, w1: 9, w2: 10, subjek: 'Bahasa Arab', kumpulan: arab, catat: [{ i: n['NUR AISYAH'], s: 't' }] });
    q.panggil(tB, 'simpanSesi', { tarikh: HARI, w1: 9, w2: 10, subjek: 'Bahasa Jepun', kumpulan: jepun, catat: [] });
    const L = q.panggil(tS, 'laporanHarian', HARI, '4 NILAM');
    // lajur: waktu 9 dan 10 ialah indeks 7 dan 8 (waktu 6 rehat)
    sama([L.kod.slice(0, 2), L.kod.slice(7, 9), L.murid.map((x) => [x.st.slice(7, 9), x.sub ? x.sub.slice(7, 9) : null, x.sub ? x.sub.slice(0, 2) : null])],
      [['MT', 'MT'], ['+', '+'], [['hh', ['BJ', 'BJ'], ['', '']], ['hh', ['BJ', 'BJ'], ['', '']], ['hh', ['BA', 'BA'], ['', '']], ['xx', null, null], ['tt', ['BA', 'BA'], ['', '']]]]);
    sama(L.sesi.map((s) => [s.w1, s.w2, s.kod, s.sasaran]), [[1, 2, 'MT', '4 NILAM'], [9, 10, 'BA', 'Bahasa Arab T4'], [9, 10, 'BJ', 'Bahasa Jepun T4']]);
    const h = html(q.panggil(tS, 'pdfHarian', HARI, '4 NILAM'));
    sama([(h.match(/>BA<\/span>/g) || []).length, (h.match(/>BJ<\/span>/g) || []).length, (h.match(/>MT<\/span>/g) || []).length], [4, 4, 2]);     // BA / BJ: 2 murid × 2 waktu; MT: tajuk lajur sahaja
    ['kelas bergabung', 'Sesi yang direkod', 'Bahasa Jepun T4', '>T<br><span'].forEach((x) => assert.ok(h.indexOf(x) >= 0, 'PDF tiada: ' + x));
    // tanpa kelas bergabung: tiada singkatan di bawah tanda dan tiada penjelasan "+"
    const h2 = html(p.panggil(tS, 'pdfHarian', HARI, '4 NILAM'));
    assert.ok(h2.indexOf('kelas bergabung') < 0 && !/&#10003;<br>/.test(h2) && h2.indexOf('Sesi yang direkod') >= 0);
  });
  uji('PDF mingguan: skop, ringkasan, murid, ikut kelas dan mata pelajaran; nama murid yang mengandungi HTML dilepaskan', () => {
    p.ssGuru.sheets.APDM.d[3][1] = 'AIMAN <b>HAKIM</b> BIN ROSLI'; p.cache.clear();
    const r = p.panggil(tA, 'pdfMingguan', HARI, 'kelas', '4 NILAM'), h = html(r);
    sama(r.nama, 'PdPcku Mingguan 4 NILAM 2026-11-30.pdf');
    ['LAPORAN MINGGUAN KEHADIRAN MURID DALAM KELAS', '30 Nov 2026 hingga 6 Dis 2026', '4 NILAM · 1 kelas', '2 oleh 2 guru', 'AIMAN &lt;B&gt;HAKIM&lt;/B&gt; BIN ROSLI', 'Fizik 2', 'Ikut kelas', 'Ikut mata pelajaran', 'Tiada sepanjang hari yang direkod'].forEach((x) =>
      assert.ok(h.indexOf(x) >= 0, 'PDF tiada: ' + x));
    assert.ok(!/<b>HAKIM<\/b>/i.test(h));
  });
}

console.log('\n== Tetapan admin ==');
{
  const p = baharu();
  const waktu = () => p.panggil(tAdmin, 'muatAwal').tetapan.waktu;
  uji('hanya admin boleh menyimpan tetapan; input tidak sah ditolak dan tiada apa-apa disimpan', () => {
    tolak(() => p.panggil(tA, 'simpanTetapan', { sebab: ['X'] }), /AKSES_DITOLAK: Hanya admin MyKUSESS/);
    const w = waktu();
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: w.slice(0, 3) }), /antara 4 dan 24/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: w.map((x, i) => (i === 2 ? Object.assign({}, x, { m: '7.30' }) : x)) }), /Masa waktu 3 tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: w.map((x, i) => (i === 2 ? Object.assign({}, x, { t: '08:00' }) : x)) }), /Waktu 3: masa tamat mesti selepas masa mula/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: w.map((x, i) => (i === 3 ? Object.assign({}, x, { m: '08:45' }) : x)) }), /Waktu 4 bermula sebelum waktu 3 tamat/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: w.map((x) => Object.assign({}, x, { j: 'rehat' })) }), /Sekurang-kurangnya satu waktu mesti waktu PdPc/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: w.map((x, i) => (i === 1 ? Object.assign({}, x, { j: 'tidur' }) : x)) }), /Jenis waktu 2 tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { subjek: [{ k: 'M T', n: 'Matematik' }] }), /Singkatan "M T" tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { subjek: [{ k: 'MT', n: 'Matematik' }, { k: 'MT', n: 'Lain' }] }), /berulang/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { sebab: [] }), /1 hingga 10/);
    assert.strictEqual(p.props.has('PC_TETAPAN'), false);
  });
  uji('waktu, mata pelajaran dan sebab disimpan berasingan; guru menerima tetapan baharu; waktu rehat baharu dikuatkuasakan', () => {
    const w = waktu().map((x, i) => Object.assign({}, x, { j: i === 4 ? 'rehat' : i === 5 ? 'pdp' : x.j }));
    const t = p.panggil(tAdmin, 'simpanTetapan', { waktu: w });
    sama([t.waktu.map((x) => x.j[0]).join(''), t.subjek.length, t.oleh, t.masa], ['pppprppppppmpppp', 24, 'IBRAHIM BIN KADRI', HARI + ' 09:00:00']);
    const t2 = p.panggil(tAdmin, 'simpanTetapan', { subjek: [{ k: 'mt', n: ' Matematik ' }, { k: 'BA', n: 'Bahasa Arab' }], sebab: ['Sakit', ' Sakit ', 'Lain-lain'] });
    sama([t2.subjek, t2.sebab, t2.waktu.length], [[{ k: 'MT', n: 'Matematik' }, { k: 'BA', n: 'Bahasa Arab' }], ['Sakit', 'Lain-lain'], 16]);
    const g = p.panggil(tA, 'muatAwal').tetapan;
    sama([g.subjek.length, g.sebab, 'oleh' in g], [2, ['Sakit', 'Lain-lain'], false]);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 5, w2: 5 })), /bukan rehat/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ subjek: 'Fizik' })), /Pilih mata pelajaran/);
    sama(p.panggil(tA, 'bukaSesi', sesi({ w1: 6, w2: 6 })).w1, 6);
  });
}

console.log('\n== Rehat dan makan berbeza mengikut tingkatan ==');
{
  const p = baharu();
  p.ssGuru.sheets.APDM.d.push([20, 'QAISARA BINTI MALIK', '120401104441', 'PEREMPUAN', 'TINGKATAN DUA', 'BAIDURI', 'BERSEKOLAH'], [21, 'RAYYAN BIN SALIM', '120402104442', 'LELAKI', 'TINGKATAN DUA', 'BAIDURI', 'BERSEKOLAH']);
  p.cache.clear();
  const m = idMurid(p, ['2 BAIDURI', '4 NILAM', '4 DELIMA']);
  const asal = p.panggil(tAdmin, 'muatAwal').tetapan.waktu;
  uji('lalai: jenis waktu sama bagi semua tingkatan; mesej menamakan tingkatan yang terlibat', () => {
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ kelas: ['2 BAIDURI'], w1: 6, w2: 6 })), /bukan rehat atau makan tengah hari \(Tingkatan 1–3\)/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 6, w2: 6 })), /bukan rehat atau makan tengah hari \(Tingkatan 4–5\)/);
    assert.ok(asal.every((w) => !('j2' in w)));
  });
  uji('admin menetapkan rehat tingkatan 4–5 pada waktu 7 (tingkatan 1–3 kekal waktu 6): setiap tingkatan disemak mengikut jadualnya', () => {
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: asal.map((w, i) => (i === 2 ? Object.assign({}, w, { j2: 'tidur' }) : w)) }), /Jenis waktu 3 tidak sah/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { waktu: asal.map((w) => Object.assign({}, w, { j2: 'rehat' })) }), /Sekurang-kurangnya satu waktu mesti waktu PdPc \(Tingkatan 4–5\)/);
    const t = p.panggil(tAdmin, 'simpanTetapan', { waktu: asal.map((w, i) => (i === 5 ? Object.assign({}, w, { j2: 'pdp' }) : i === 6 ? Object.assign({}, w, { j2: 'rehat' }) : Object.assign({}, w, { j2: w.j }))) });
    sama([t.waktu[5], t.waktu[6], t.waktu[0], t.waktu[11]], [{ m: '10:00', t: '10:30', j: 'rehat', j2: 'pdp' }, { m: '10:30', t: '11:00', j: 'pdp', j2: 'rehat' }, { m: '07:30', t: '08:00', j: 'pdp' }, { m: '13:00', t: '13:30', j: 'makan' }]);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ kelas: ['2 BAIDURI'], w1: 6, w2: 6 })), /\(Tingkatan 1–3\)/);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi({ w1: 7, w2: 7 })), /\(Tingkatan 4–5\)/);
    const rendah = p.panggil(tA, 'bukaSesi', sesi({ kelas: ['2 BAIDURI'], w1: 7, w2: 7 })), atas = p.panggil(tA, 'bukaSesi', sesi({ w1: 6, w2: 6 }));
    sama([rendah.murid[0].lain, atas.murid[0].lain], ['xxxxx-xxxxx-xxxx', 'xxxxxx-xxxx-xxxx']);
  });
  uji('sesi merentas rehat: waktu rehat tingkatan itu sahaja yang tidak berstatus; laporan harian menyenaraikan waktu PdPc tingkatan itu', () => {
    p.panggil(tA, 'simpanSesi', sesi({ w1: 5, w2: 8, catat: [{ i: m['AIMAN HAKIM'], s: 't' }] }));
    p.panggil(tA, 'simpanSesi', sesi({ kelas: ['2 BAIDURI'], w1: 5, w2: 8, catat: [{ i: m['RAYYAN BIN'], s: 't' }] }));
    p.jam = HARI + ' 12:00:00';
    p.panggil(tB, 'simpanSesi', sesi({ w1: 1, w2: 1, subjek: 'Fizik' })); p.panggil(tB, 'simpanSesi', sesi({ kelas: ['2 BAIDURI'], w1: 1, w2: 1, subjek: 'Sains' }));
    const A = p.panggil(tA, 'laporanHarian', HARI, '4 NILAM'), R = p.panggil(tA, 'laporanHarian', HARI, '2 BAIDURI');
    sama([A.waktu, R.waktu], [[1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14, 15, 16], [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16]]);
    // Aiman (T4): tiada pada waktu 5, 6 dan 8 (waktu 7 rehat T4–5). Rayyan (T2): tiada pada waktu 5, 7 dan 8 (waktu 6 rehat T1–3)
    sama([A.murid[1].st, R.murid[1].st, A.ringkas.direkod, R.ringkas.direkod], ['hxxxtttxxxxxxx', 'hxxxtttxxxxxxx', 4, 4]);
    sama([A.perhatian.map((x) => [x.jenis, x.waktu]), R.perhatian.map((x) => [x.jenis, x.waktu])], [[['ponteng', '5–8']], [['ponteng', '5–8']]]);
  });
  uji('sesi gabungan dua tingkatan: waktu pertama dan terakhir mesti PdPc bagi kedua-duanya; setiap murid berstatus pada waktu PdPc tingkatannya', () => {
    const d = { kelas: ['2 BAIDURI', '4 DELIMA'], subjek: 'Pendidikan Jasmani dan Kesihatan' };
    tolak(() => p.panggil(tS, 'bukaSesi', sesi(Object.assign({ w1: 6, w2: 6 }, d))), /\(Tingkatan 1–3\)/);
    tolak(() => p.panggil(tS, 'bukaSesi', sesi(Object.assign({ w1: 5, w2: 7 }, d))), /\(Tingkatan 4–5\)/);
    p.jam = HARI + ' 13:00:00';
    p.panggil(tS, 'simpanSesi', sesi(Object.assign({ w1: 13, w2: 14, catat: [{ i: m['QAISARA BINTI'], s: 't' }, { i: m['ZARA SOFEA'], s: 't' }] }, d)));
    p.panggil(tS, 'simpanSesi', sesi(Object.assign({ w1: 5, w2: 8, catat: [] }, d)));
    const D = p.panggil(tA, 'laporanHarian', HARI, '4 DELIMA'), R = p.panggil(tA, 'laporanHarian', HARI, '2 BAIDURI');
    sama([D.murid[3].st, R.murid[0].st, D.murid[0].st], ['xxxxhhhxxxttxx', 'hxxxhhhxxxttxx', 'xxxxhhhxxxhhxx']);
    const L = p.panggil(tA, 'laporanMingguan', HARI, 'sekolah');
    sama([L.murid.map((x) => [x.nama.split(' ')[0], x.jumlah, x.subjek]), L.kelas.map((k) => [k.nama, k.direkod, k.jangka])],
      // Rayyan (2 BAIDURI) tidak lagi disenaraikan: sesi gabungan waktu 5–8 yang lebih baharu merekodnya hadir
      [[['AIMAN', 3, [{ n: 'Matematik', bil: 3 }]], ['QAISARA', 2, [{ n: 'Pendidikan Jasmani dan Kesihatan', bil: 2 }]], ['ZARA', 2, [{ n: 'Pendidikan Jasmani dan Kesihatan', bil: 2 }]]],
        [['2 BAIDURI', 6, 56], ['4 DELIMA', 5, 56], ['4 NILAM', 4, 56], ['5 ZAMRUD', 0, 56]]]);
  });
}

console.log('\n== Guru ganti (relief), catatan guru dan senarai sesi ==');
{
  const p = baharu(), m = idMurid(p, ['4 NILAM']);
  const html = (r) => Buffer.from(r.b64, 'base64').toString('utf8');
  let idGanti;
  uji('guru ganti merekod bagi guru yang tidak hadir, dengan catatan pilihan: disimpan dalam lajur Guru Diganti dan Nota Guru; tidak menjadi pintasan', () => {
    sama([p.panggil(tA, 'muatAwal').guru, JSON.stringify(p.panggil(tA, 'muatAwal').guru).indexOf('@')], [['AMINAH BINTI ALI', 'BADRUL BIN HASSAN', 'CHE SITI BINTI YUSOF', 'IBRAHIM BIN KADRI'], -1]);
    const r = p.panggil(tA, 'simpanSesi', sesi({ w1: 3, w2: 4, subjek: 'Fizik', ganti: 'badrul bin hassan', nota: '  Kelas kotor;   3 murid lambat masuk. ', catat: [{ i: m['AIMAN HAKIM'], s: 't' }] }));
    idGanti = r.id;
    const baris = buku(p).sheets['Sesi 2026-12'].d[1];
    sama([baris.slice(9, 11), baris.slice(19, 21), r.sesiHariIni.map((s) => [s.subjek, s.ganti, s.nota]), r.pintasan], [['AMINAH BINTI ALI', AMINAH], ['BADRUL BIN HASSAN', 'Kelas kotor; 3 murid lambat masuk.'],
      [['Fizik', 'BADRUL BIN HASSAN', 'Kelas kotor; 3 murid lambat masuk.']], []]);
    const b = p.panggil(tA, 'bukaSesi', sesi({ id: idGanti, w1: 3, w2: 4, subjek: 'Fizik' }));
    sama([b.sedia.ganti, b.sedia.nota], ['BADRUL BIN HASSAN', 'Kelas kotor; 3 murid lambat masuk.']);
  });
  uji('guru ganti tanpa nama guru asal, nama sendiri atau nama tidak dikenali = "Ya"; catatan dihadkan 300 aksara dan ditulis sebagai teks', () => {
    const tulis = (o) => { p.panggil(tA, 'simpanSesi', sesi(Object.assign({ id: idGanti, w1: 3, w2: 4, subjek: 'Fizik' }, o))); return buku(p).sheets['Sesi 2026-12'].d[1].slice(19, 21); };
    sama([tulis({ ganti: true, nota: '' }), tulis({ ganti: 'AMINAH BINTI ALI' }), tulis({ ganti: 'ORANG LUAR' })], [['Ya', ''], ['Ya', ''], ['Ya', '']]);
    sama(tulis({ ganti: '', nota: '=HYPERLINK("x")' }), ['', '=HYPERLINK("x")']);
    sama(tulis({ nota: 'x'.repeat(400) })[1].length, 300);
    // antara muka versi lama tidak menghantar medan itu: nilai sedia ada dikekalkan
    tulis({ ganti: 'BADRUL BIN HASSAN', nota: 'Kelas kotor.' });
    sama(tulis({ catat: [] }), ['BADRUL BIN HASSAN', 'Kelas kotor.']);
  });
  uji('laporan harian dan PDF: guru ganti ditanda pada sesi itu, dan catatan guru disenaraikan', () => {
    p.jam = HARI + ' 10:00:00';
    p.panggil(tB, 'simpanSesi', sesi({ w1: 1, w2: 2, nota: '' }));
    const L = p.panggil(tS, 'laporanHarian', HARI, '4 NILAM');
    sama(L.sesi.map((s) => [s.w1, s.subjek, s.guru.split(' ')[0], s.ganti, s.nota]), [[1, 'Matematik', 'BADRUL', '', ''], [3, 'Fizik', 'AMINAH', 'BADRUL BIN HASSAN', 'Kelas kotor.']]);
    const h = html(p.panggil(tS, 'pdfHarian', HARI, '4 NILAM'));
    ['Catatan guru', 'Fizik · AMINAH BINTI ALI (guru ganti bagi BADRUL BIN HASSAN)', 'Kelas kotor.', 'AMINAH BINTI ALI (guru ganti bagi BADRUL BIN HASSAN)</td><td>4 NILAM'].forEach((x) => assert.ok(h.indexOf(x) >= 0, 'PDF tiada: ' + x));
    p.panggil(tA, 'simpanSesi', sesi({ id: idGanti, w1: 3, w2: 4, subjek: 'Fizik', ganti: 'Ya', nota: '<b>Bising</b>' }));
    const h2 = html(p.panggil(tS, 'pdfHarian', HARI, '4 NILAM'));
    assert.ok(h2.indexOf('AMINAH BINTI ALI (guru ganti)') >= 0 && h2.indexOf('&lt;b&gt;Bising&lt;/b&gt;') >= 0 && h2.indexOf('<b>Bising</b>') < 0);
    p.panggil(tA, 'simpanSesi', sesi({ id: idGanti, w1: 3, w2: 4, subjek: 'Fizik', ganti: '', nota: '' }));
    assert.ok(html(p.panggil(tS, 'pdfHarian', HARI, '4 NILAM')).indexOf('Catatan guru') < 0);
  });
  uji('tab bulan yang dicipta oleh versi terdahulu (19 lajur): rekod lama terbaca, tajuk dilengkapkan pada simpanan seterusnya', () => {
    const q = baharu();
    q.panggil(tA, 'simpanSesi', sesi());
    const sh = buku(q).sheets['Sesi 2026-12'];
    sh.d = sh.d.map((r) => r.slice(0, 19));                                    // seperti tab v1.1: tiada lajur Guru Diganti dan Nota Guru
    sama([q.panggil(tA, 'muatAwal').sesiHariIni.map((s) => [s.ganti, s.nota]), q.panggil(tA, 'laporanHarian', HARI, '4 NILAM').sesi[0].nota, q.panggil(tA, 'senaraiSesi').sesi.length], [[['', '']], '', 1]);
    q.panggil(tB, 'simpanSesi', sesi({ w1: 3, w2: 3, subjek: 'Kimia', ganti: true, nota: 'Lewat 10 minit' }));
    sama([sh.d[0].length, sh.d[0].slice(19), sh.d[1].length, sh.d[2].slice(19)], [22, ['Guru Diganti', 'Nota Guru', 'Bil Lewat'], 19, ['Ya', 'Lewat 10 minit', '0']]);
    sama(q.panggil(tA, 'senaraiSesi').sesi.map((s) => s.lewat), [0]);                // baris lama tanpa lajur Bil Lewat dibaca sebagai 0
    sama(q.panggil(tA, 'laporanHarian', HARI, '4 NILAM').sesi.map((s) => [s.ganti, s.nota]), [['', ''], ['Ya', 'Lewat 10 minit']]);
  });
  uji('senaraiSesi: sesi guru itu sendiri dalam 30 hari lepas, terbaharu dahulu; sesi guru lain, yang dipadam dan yang lebih lama tidak disenaraikan', () => {
    const q = baharu();
    const rekod = (tok, tarikh, o) => { q.jam = tarikh + ' 12:00:00'; return q.panggil(tok, 'simpanSesi', Object.assign({ tarikh, w1: 1, w2: 2, subjek: 'Matematik', kelas: ['4 NILAM'] }, o)).id; };
    rekod(tAdmin, '2026-10-20', {}); rekod(tA, '2026-11-02', {});                                       // 3 Nov ialah hari ke-30: 2 Nov terlalu lama
    rekod(tA, '2026-11-03', { nota: 'Bulan lepas' }); rekod(tA, '2026-11-30', { w1: 3, w2: 4 }); rekod(tA, '2026-11-30', {}); rekod(tB, '2026-11-30', { w1: 7, w2: 7 });
    const dipadam = rekod(tA, HARI, { w1: 9, w2: 9 }); rekod(tA, HARI, { ganti: true });
    q.jam = HARI + ' 15:00:00';
    q.panggil(tA, 'padamSesi', dipadam, HARI);
    const s = q.panggil(tA, 'senaraiSesi');
    sama([s.semua, s.dari, s.hingga, s.sesi.map((x) => [x.tarikh, x.w1, x.ganti, x.nota, x.milik])],
      [false, '2026-11-03', HARI, [[HARI, 1, 'Ya', '', true], ['2026-11-30', 1, '', '', true], ['2026-11-30', 3, '', '', true], ['2026-11-03', 1, '', 'Bulan lepas', true]]]);
    assert.ok(s.sesi.every((x) => x.guru === 'AMINAH BINTI ALI' && !('ahli' in x) && !('emel' in x)));
    sama(q.panggil(tS, 'senaraiSesi').sesi, []);
  });
  uji('senaraiSesi semua guru bagi satu tarikh: admin sahaja; admin boleh membuka dan memadam sesi guru lain', () => {
    const q = baharu();
    q.panggil(tA, 'simpanSesi', sesi({ w1: 3, w2: 4 })); const idB = q.panggil(tB, 'simpanSesi', sesi({ w1: 1, w2: 2, subjek: 'Fizik' })).id;
    tolak(() => q.panggil(tA, 'senaraiSesi', { semua: true }), /AKSES_DITOLAK: Hanya admin MyKUSESS boleh melihat sesi semua guru/);
    tolak(() => q.panggil(tAdmin, 'senaraiSesi', { semua: true, tarikh: 'semalam' }), /Tarikh tidak sah/);
    const s = q.panggil(tAdmin, 'senaraiSesi', { semua: true, tarikh: HARI });
    sama([s.semua, s.tarikh, s.sesi.map((x) => [x.w1, x.guru.split(' ')[0], x.milik])], [true, HARI, [[1, 'BADRUL', false], [3, 'AMINAH', false]]]);
    sama(q.panggil(tAdmin, 'senaraiSesi', { semua: true, tarikh: '2026-12-02' }).sesi, []);
    sama(q.panggil(tAdmin, 'bukaSesi', sesi({ id: idB, w1: 1, w2: 2, subjek: 'Fizik' })).sedia.guru, 'BADRUL BIN HASSAN');
    q.panggil(tAdmin, 'padamSesi', idB, HARI);
    sama(q.panggil(tAdmin, 'senaraiSesi', { semua: true }).sesi.map((x) => x.guru.split(' ')[0]), ['AMINAH']);
  });
}

console.log('\n== Ejaan jenama: Sheet rekod bernama lalai lama dinamakan semula ==');
{
  const p = baharu();
  uji('admin membuka app: Sheet rekod yang masih memakai nama lalai lama (huruf C besar) dinamakan semula; nama pilihan admin dan bukaan guru tidak menyentuhnya', () => {
    p.panggil(tA, 'simpanSesi', sesi());
    const ss = buku(p), LAMA = 'PdPCku MyKUSESS — rekod kehadiran murid dalam kelas';
    ss.getName = () => LAMA;
    p.panggil(tA, 'muatAwal');
    sama(ss.namaBaharu, '');
    p.panggil(tAdmin, 'muatAwal');
    sama(ss.namaBaharu, 'PdPcku MyKUSESS — rekod kehadiran murid dalam kelas');
    ss.namaBaharu = ''; ss.getName = () => 'Rekod PdPc 2026';
    p.panggil(tAdmin, 'muatAwal');
    sama(ss.namaBaharu, '');
    ss.getName = () => { throw new Error('tiada akses'); };
    sama(p.panggil(tAdmin, 'muatAwal').saya.admin, true);          // kegagalan menamakan semula tidak menjejaskan app
  });
}

console.log('\n== Lewat masuk kelas ==');
{
  const p = baharu();
  const m = idMurid(p, ['4 NILAM']);
  const html = (r) => Buffer.from(r.b64, 'base64').toString('utf8');
  // waktu 1 = 07:30–08:00, waktu 2 = 08:00–08:30 (30 minit setiap waktu); rehat pada waktu 6, makan tengah hari pada waktu 12
  let id;
  const lewat = (minit, lain) => p.panggil(tA, 'simpanSesi', sesi(Object.assign({ id, catat: [{ i: m['NUR AISYAH'], s: 'l', m: minit }, { i: m['AIMAN HAKIM'], s: 't' }] }, lain)));
  const harian = () => p.panggil(tA, 'laporanHarian', HARI, '4 NILAM');
  const st = (L, nama) => L.murid.filter((x) => x.nama.indexOf(nama) === 0)[0].st;
  uji('bukaSesi memulangkan had lewat dan jam; lewat 20 minit dalam sesi dua waktu: waktu pertama sahaja ditanda lewat dan murid dikira hadir', () => {
    const b = p.panggil(tA, 'bukaSesi', sesi());
    sama([b.hadLewat, b.jam, p.panggil(tA, 'bukaSesi', sesi({ w1: 3, w2: 3 })).hadLewat, p.panggil(tA, 'bukaSesi', sesi({ w1: 5, w2: 7 })).hadLewat], [55, '09:00', 25, 85]);
    const r = lewat(20);
    id = r.id;
    sama([r.bil, r.tiada, r.sebab, r.lewat, r.perhatian, r.sesiHariIni[0].lewat], [5, 1, 0, 1, [], 1]);
    const baris = buku(p).sheets['Sesi 2026-12'].d[1];
    sama([baris[12], baris[13], baris[21], JSON.parse(baris[18]).map((x) => [x.n.split(' ')[0], x.s, x.m || 0])], ['1', '0', '1', [['NUR', 'l', 20], ['AIMAN', 't', 0]]]);
    const L = harian();
    sama([st(L, 'NUR').slice(0, 2), st(L, 'AIMAN').slice(0, 2), st(L, 'ADAM').slice(0, 2)], ['lh', 'tt', 'hh']);
    // 8 daripada 10 status ialah hadir (lewat dikira hadir); Aiman tiada dalam semua waktu yang direkod
    sama(L.ringkas, { tidakMasuk: 0, sepanjang: 1, bersebab: 0, lewat: 1, direkod: 2, slot: 14, peratus: 80 });
    sama(L.perhatian.map((x) => [x.nama.split(' ')[0], x.jenis, x.waktu, x.subjek, x.minit || 0, x.jenis === 'lewat' ? x.nota : '']), [['AIMAN', 'sepanjang', '1–2', '', 0, ''], ['NUR', 'lewat', '1', 'Matematik', 20, 'Lewat 20 minit']]);
    sama(p.panggil(tA, 'bukaSesi', sesi({ id })).sedia.catat.map((x) => [x.s, x.m]), [['l', 20], ['t', 0]]);
  });
  uji('lewat 40 minit dalam sesi dua waktu: kedua-dua waktu ditanda lewat; tepat 30 minit: waktu kedua hadir', () => {
    lewat(40);
    let L = harian();
    sama([st(L, 'NUR').slice(0, 2), L.perhatian.filter((x) => x.jenis === 'lewat').map((x) => [x.waktu, x.minit]), L.ringkas.lewat, L.ringkas.peratus], ['ll', [['1–2', 40]], 1, 80]);
    lewat(30);
    sama(st(harian(), 'NUR').slice(0, 2), 'lh');
    lewat(35);
    sama(st(harian(), 'NUR').slice(0, 2), 'll');
  });
  uji('minit lewat dibundarkan kepada gandaan 5 dan dihadkan kepada 5 minit sebelum sesi tamat', () => {
    const disimpan = (minit, lain) => { lewat(minit, lain); return JSON.parse(buku(p).sheets['Sesi 2026-12'].d[1][18])[0].m; };
    sama([disimpan(23), disimpan(22), disimpan(0), disimpan(undefined), disimpan('abc'), disimpan(500), disimpan(-10)], [25, 20, 5, 5, 5, 55, 5]);
    sama(disimpan(50, { w1: 1, w2: 1 }), 25);          // satu waktu 30 minit: paling lewat 25 minit
    lewat(40, { w1: 1, w2: 2 });
  });
  uji('sesi merentas rehat (waktu 5 hingga 7): jam terus berjalan semasa rehat, jadi lewat 40 minit tidak menjangkau waktu 7', () => {
    const r = p.panggil(tA, 'simpanSesi', sesi({ w1: 5, w2: 7, subjek: 'Sejarah', catat: [{ i: m['DANISH IRFAN'], s: 'l', m: 40 }] }));
    let s = st(harian(), 'DANISH');                      // lajur laporan = waktu PdPc sahaja: 1 2 3 4 5 7 …
    sama([s.slice(4, 6), r.lewat], ['lh', 1]);
    p.panggil(tA, 'simpanSesi', sesi({ id: r.id, w1: 5, w2: 7, subjek: 'Sejarah', catat: [{ i: m['DANISH IRFAN'], s: 'l', m: 65 }] }));
    s = st(harian(), 'DANISH');
    sama([s.slice(4, 6), harian().perhatian.filter((x) => x.nama.indexOf('DANISH') === 0).map((x) => [x.jenis, x.waktu, x.minit])], ['ll', [['lewat', '5–7', 65]]]);
  });
  uji('lewat ialah hadir: murid lewat yang tiada pada waktu lain dikira tidak masuk kelas, dan guru lain nampak dia hadir', () => {
    p.jam = HARI + ' 09:10:00';
    const r = p.panggil(tB, 'simpanSesi', sesi({ w1: 3, w2: 3, subjek: 'Kimia', catat: [{ i: m['NUR AISYAH'], s: 't' }] }));
    sama(r.perhatian, [{ nama: 'NUR AISYAH BINTI KAMAL', kelas: '4 NILAM', nota: 'Hadir pada 4 waktu lain hari ini' }]);          // waktu 1–2 (lewat) dan 5, 7
    const b = p.panggil(tB, 'bukaSesi', sesi({ w1: 4, w2: 4, subjek: 'Kimia' }));
    sama(b.murid.filter((x) => x.nama.indexOf('NUR') === 0)[0].lain.slice(0, 4), 'lltx');
    const L = harian();
    sama([L.ringkas.tidakMasuk, L.ringkas.lewat, L.perhatian.filter((x) => x.nama.indexOf('NUR') === 0).map((x) => [x.jenis, x.waktu])], [2, 2, [['ponteng', '3'], ['lewat', '1–2']]]);          // Aiman (tiada waktu 1–2, hadir waktu 5–7) dan Nur Aisyah
  });
  uji('senarai sesi memaparkan bilangan lewat; laporan mingguan mengira kali dan minit lewat mengikut murid dan kelas', () => {
    sama(p.panggil(tA, 'senaraiSesi').sesi.map((s) => [s.w1, s.lewat]), [[1, 1], [5, 1]]);
    sama(p.panggil(tAdmin, 'senaraiSesi', { semua: true, tarikh: HARI }).sesi.map((s) => [s.w1, s.lewat]), [[1, 1], [3, 0], [5, 1]]);
    p.jam = '2026-12-02 09:00:00';
    p.panggil(tA, 'simpanSesi', sesi({ tarikh: '2026-12-02', w1: 3, w2: 3, subjek: 'Fizik', catat: [{ i: m['NUR AISYAH'], s: 'l', m: 10 }] }));
    p.jam = HARI + ' 13:00:00';
    const M = p.panggil(tS, 'laporanMingguan', HARI, 'kelas', '4 NILAM');
    sama([M.ringkas.lewat, M.ringkas.kaliLewat, M.kelas.map((k) => [k.nama, k.lewat]), M.hari.length], [2, 3, [['4 NILAM', 3]], 5]);
    sama(M.lewat, [{ nama: 'NUR AISYAH BINTI KAMAL', kelas: '4 NILAM', kali: 2, minit: 50, hari: [0, 0, 1, 1, 0], subjek: [{ n: 'Fizik', bil: 1 }, { n: 'Matematik', bil: 1 }] },
      { nama: 'DANISH IRFAN BIN ZULKIFLI', kelas: '4 NILAM', kali: 1, minit: 65, hari: [0, 0, 0, 1, 0], subjek: [{ n: 'Sejarah', bil: 1 }] }]);
    // lewat bukan tidak masuk kelas: bagi Nur Aisyah hanya waktu 3 (Tiada) yang dikira, bukan waktu lewatnya
    sama(M.murid.map((x) => [x.nama.split(' ')[0], x.jumlah]), [['AIMAN', 2], ['NUR', 1]]);
  });
  uji('PDF harian dan mingguan: tanda L, jadual murid lewat dengan minit, petunjuk', () => {
    const h = html(p.panggil(tA, 'pdfHarian', HARI, '4 NILAM'));
    ['Murid lewat masuk kelas</td><td><b>2 orang', '<td class="l">L', '<h3>Murid lewat masuk kelas</h3>', 'Lewat 40 minit', 'Lewat 65 minit', '<b>L</b> lewat masuk kelas (dikira hadir)'].forEach((x) => assert.ok(h.indexOf(x) >= 0, 'PDF harian tiada: ' + x));
    const w = html(p.panggil(tA, 'pdfMingguan', HARI, 'kelas', '4 NILAM'));
    ['Murid lewat masuk kelas</td><td><b>2 orang</b> (3 kali)', '<h3>Murid yang lewat masuk kelas</h3>', '<td class="l">2</td><td class="c">50</td>', 'Lewat (kali)', 'Murid lewat masuk kelas dikira hadir'].forEach((x) => assert.ok(w.indexOf(x) >= 0, 'PDF mingguan tiada: ' + x));
    // tanpa murid lewat: tiada jadual lewat
    const q = baharu();
    q.panggil(tA, 'simpanSesi', sesi());
    assert.ok(html(q.panggil(tA, 'pdfHarian', HARI, '4 NILAM')).indexOf('<h3>Murid lewat masuk kelas</h3>') < 0 && html(q.panggil(tA, 'pdfMingguan', HARI, 'sekolah')).indexOf('Murid yang lewat masuk kelas') < 0);
  });
  uji('masa waktu tidak sah dalam tetapan: 30 minit setiap waktu dianggap, tiada ralat', () => {
    const q = baharu(), mq = idMurid(q, ['4 NILAM']);
    const t = JSON.parse(q.props.get('PC_TETAPAN') || '{}');
    t.waktu = q.panggil(tA, 'muatAwal').tetapan.waktu.map((x) => Object.assign({}, x, { m: '', t: '' }));
    q.props.set('PC_TETAPAN', JSON.stringify(t));
    sama(q.panggil(tA, 'bukaSesi', sesi()).hadLewat, 55);
    q.panggil(tA, 'simpanSesi', sesi({ catat: [{ i: mq['ADAM HARIZ'], s: 'l', m: 40 }, { i: mq['ALYA MAISARAH'], s: 'l', m: 30 }] }));
    const L = q.panggil(tA, 'laporanHarian', HARI, '4 NILAM');
    sama([st(L, 'ADAM').slice(0, 2), st(L, 'ALYA').slice(0, 2)], ['ll', 'lh']);
  });
}

console.log('\n== Jadual waktu 2027 (waktu 0, Isnin dan Jumaat berbeza) ==');
{
  const p = baharu();
  p.ssGuru.sheets.APDM.d.push([20, 'QAISARA BINTI MALIK', '120401104441', 'PEREMPUAN', 'TINGKATAN SATU', 'BAIDURI', 'BERSEKOLAH'], [21, 'RAYYAN BIN SALIM', '120402104442', 'LELAKI', 'TINGKATAN SATU', 'BAIDURI', 'BERSEKOLAH']);
  p.cache.clear();
  p.panggil(tA, 'simpanSesi', sesi({ w1: 1, w2: 2 }));                       // rekod 2026, Khamis 3 Dis
  const m = idMurid(p, ['1 BAIDURI', '4 NILAM']), ISNIN = '2027-01-04', SELASA = '2027-01-05', JUMAAT = '2027-01-08';
  const jadual = () => p.panggil(tA, 'muatAwal').tetapan.jadual[0];
  uji('lalai mengikut jadual V1.72: masa, rehat dan makan bagi Isnin, Selasa hingga Khamis, dan Jumaat', () => {
    const j = jadual(), masa = (s, n) => s[n].m + '-' + s[n].t, ringkas = (s, ar) => s.map((w) => (ar === 'b' ? w.j2 || w.j : w.j)[0]).join('');
    sama([j.mula, j.awal, j.isnin.length, j.biasa.length, j.jumaat.length], [ISNIN, 0, 16, 17, 10]);
    sama(j.akhir, { isnin: {}, biasa: {}, jumaat: { 2: 8, 3: 8 } });
    sama([0, 1, 5, 10, 11, 12, 15].map((n) => masa(j.isnin, n)), ['07:30-08:00', '08:00-08:30', '10:00-10:30', '12:30-13:00', '13:00-14:00', '14:00-14:30', '15:30-16:00']);
    sama([0, 1, 5, 11, 12, 13, 16].map((n) => masa(j.biasa, n)), ['07:30-07:45', '07:45-08:15', '09:45-10:15', '12:45-13:15', '13:15-14:15', '14:15-14:45', '15:45-16:15']);
    sama([masa(j.jumaat, 0), masa(j.jumaat, 9)], ['07:30-07:45', '11:45-12:15']);
    sama([ringkas(j.isnin, 'a'), ringkas(j.isnin, 'b')], ['hpppprpppppmpppp', 'hpppppprpppmpppp']);
    sama([ringkas(j.biasa, 'a'), ringkas(j.biasa, 'b')], ['ppppprppppppmpppp', 'ppppppprppppmpppp']);
    sama([ringkas(j.jumaat, 'a'), ringkas(j.jumaat, 'b')], ['ppprpppppp', 'ppppprpppp']);
  });
  uji('waktu 0 (PK) pada Selasa: Sheet menyimpan nombor 0; laporan memaparkan W0; had lewat 10 minit', () => {
    p.jam = SELASA + ' 09:00:00';
    const d = { tarikh: SELASA, w1: 1, w2: 1, subjek: 'Pembentukan Karakter', kelas: ['4 NILAM'] };
    sama(p.panggil(tA, 'bukaSesi', d).hadLewat, 10);
    p.panggil(tA, 'simpanSesi', Object.assign({ catat: [{ i: m['NUR AISYAH'], s: 't' }] }, d));
    p.panggil(tA, 'simpanSesi', { tarikh: SELASA, w1: 2, w2: 3, subjek: 'Matematik', kelas: ['4 NILAM'] });
    const baris = buku(p).sheets['Sesi 2027-01'].d.slice(1);
    sama(baris.map((r) => [r[2], r[3], r[4]]), [['0', '0', 'Pembentukan Karakter'], ['1', '2', 'Matematik']]);
    const L = p.panggil(tA, 'laporanHarian', SELASA, '4 NILAM');
    sama([L.awal, L.waktu, L.kod.slice(0, 3), L.perhatian.map((x) => x.waktu), L.sesi.map((s) => [s.w1, s.w2])], [0, [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 17], ['PK', 'MT', 'MT'], ['0'], [[1, 1], [2, 3]]]);
    const html = Buffer.from(p.panggil(tA, 'pdfHarian', SELASA, '4 NILAM').b64, 'base64').toString();
    assert.ok(/<th style="width:24px">0<br>/.test(html) && />16<\/th>/.test(html) && !/>17<\/th>/.test(html) && /Waktu 0 = Pembentukan Karakter/.test(html) && />1–2<\/td>/.test(html), 'nombor waktu dalam PDF');
  });
  uji('perhimpunan Isnin tidak boleh direkod; rehat mengikut hari dan tingkatan; Jumaat tamat pada waktu 9', () => {
    p.jam = JUMAAT + ' 13:00:00';
    const cuba = (tarikh, no, kelas) => p.panggil(tA, 'bukaSesi', { tarikh, w1: no + 1, w2: no + 1, subjek: 'Matematik', kelas: [kelas] });
    tolak(() => cuba(ISNIN, 0, '4 NILAM'), /bukan perhimpunan/);
    tolak(() => cuba(ISNIN, 7, '4 NILAM'), /bukan rehat/); tolak(() => cuba(ISNIN, 5, '1 BAIDURI'), /bukan rehat/); tolak(() => cuba(ISNIN, 11, '4 NILAM'), /makan/);
    tolak(() => cuba(SELASA, 12, '1 BAIDURI'), /makan/); tolak(() => cuba(JUMAAT, 3, '1 BAIDURI'), /bukan rehat/); tolak(() => cuba(JUMAAT, 5, '4 NILAM'), /bukan rehat/);
    tolak(() => cuba(JUMAAT, 10, '4 NILAM'), /Waktu tidak sah/);
    sama([cuba(ISNIN, 12, '4 NILAM').w1, cuba(SELASA, 11, '4 NILAM').w1, cuba(JUMAAT, 7, '4 NILAM').w1, cuba(JUMAAT, 5, '1 BAIDURI').w1], [13, 12, 8, 6]);
  });
  uji('Jumaat: Tingkatan 2 dan 3 tamat pada waktu 8, tingkatan lain waktu 9; laporan harian dan mingguan mengikut tingkatan; Isnin tiada waktu 16', () => {
    p.ssGuru.sheets.APDM.d.push([30, 'SOFEA BINTI RAMLI', '110401104441', 'PEREMPUAN', 'TINGKATAN DUA', 'BAIDURI', 'BERSEKOLAH'], [31, 'TAUFIQ BIN SALIM', '100902104442', 'LELAKI', 'TINGKATAN TIGA', 'BAIDURI', 'BERSEKOLAH']);
    p.cache.clear();
    const buka = (kelas, no1, no2, tarikh) => p.panggil(tA, 'bukaSesi', { tarikh: tarikh || JUMAAT, w1: no1 + 1, w2: no2 + 1, subjek: 'Matematik', kelas: [].concat(kelas) });
    ['2 BAIDURI', '3 BAIDURI'].forEach((k) => {
      sama(buka(k, 8, 8).w1, 9);
      tolak(() => buka(k, 9, 9), new RegExp('Kelas Tingkatan ' + k[0] + ' sudah tamat sebelum waktu 9 pada hari Jumaat'));
      tolak(() => buka(k, 8, 9), /sudah tamat/);
      sama(buka(k, 9, 9, SELASA).w1, 10);                         // hari lain tidak terjejas
    });
    ['1 BAIDURI', '4 NILAM', '5 ZAMRUD'].forEach((k) => sama(buka(k, 9, 9).w1, 10));
    tolak(() => buka(['2 BAIDURI', '4 NILAM'], 9, 9), /Kelas Tingkatan 2 sudah tamat/);
    tolak(() => buka('4 NILAM', 16, 16, ISNIN), /Waktu tidak sah/);
    const nombor = (k) => { const L = p.panggil(tA, 'laporanHarian', JUMAAT, k); return L.waktu.map((x) => x - 1 + L.awal); };
    sama([nombor('2 BAIDURI'), nombor('1 BAIDURI'), nombor('4 NILAM')], [[0, 1, 2, 4, 5, 6, 7, 8], [0, 1, 2, 4, 5, 6, 7, 8, 9], [0, 1, 2, 3, 4, 6, 7, 8, 9]]);
    p.jam = '2027-01-10 09:00:00';
    const j = {}; p.panggil(tA, 'laporanMingguan', SELASA, 'sekolah').kelas.forEach((k) => { j[k.nama] = k.jangka; });
    sama([j['1 BAIDURI'], j['2 BAIDURI'], j['3 BAIDURI'], j['4 NILAM']], [67, 66, 66, 67]);
  });
  uji('laporan mingguan 2027: jangkaan mengikut hari (Isnin 13, Selasa hingga Khamis 15, Jumaat 9)', () => {
    p.jam = '2027-01-10 09:00:00';
    const L = p.panggil(tA, 'laporanMingguan', SELASA, 'kelas', '4 NILAM');
    sama([L.kelas[0].jangka, L.kelas[0].direkod], [13 + 15 * 3 + 9, 3]);
  });
  uji('rekod dan laporan 2026 tidak berubah: nombor waktu bermula 1, 14 waktu PdPc sehari', () => {
    const L = p.panggil(tA, 'laporanHarian', HARI, '4 NILAM'), M = p.panggil(tA, 'laporanMingguan', HARI, 'kelas', '4 NILAM');
    sama([L.awal, L.waktu.length, L.sesi.map((s) => [s.w1, s.w2]), M.kelas[0].jangka], [1, 14, [[1, 2]], 70]);
    sama(buku(p).sheets['Sesi 2026-12'].d[1].slice(2, 4), ['1', '2']);
  });
  uji('pintasan: waktu biasa daripada jadual 2026 tidak dicadangkan dalam jadual 2027', () => {
    const q = baharu(), waktuSama = () => q.panggil(tA, 'muatAwal').pintasan[0].hariSama;
    q.jam = '2026-12-29 12:00:00'; q.panggil(tA, 'simpanSesi', { tarikh: '2026-12-29', w1: 3, w2: 4, subjek: 'Matematik', kelas: ['4 NILAM'] });
    q.jam = '2027-01-05 07:00:00'; sama(waktuSama(), null);
    q.jam = '2027-01-05 12:00:00'; q.panggil(tA, 'simpanSesi', { tarikh: '2027-01-05', w1: 3, w2: 4, subjek: 'Matematik', kelas: ['4 NILAM'] });
    q.jam = '2027-01-12 07:00:00'; sama(waktuSama(), { w1: 3, w2: 4 });
  });
  uji('admin mengubah jadual 2027 tanpa menyentuh jadual 2026; guru biasa dan data tidak sah ditolak; PK yang dibuang admin tidak kembali', () => {
    const j = jadual(), ubah = JSON.parse(JSON.stringify(j));
    ubah.jumaat[9].t = '12:20';
    tolak(() => p.panggil(tA, 'simpanTetapan', { jadual: ubah }), /AKSES_DITOLAK/);
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { jadual: Object.assign({}, ubah, { mula: '2028-01-01' }) }), /tidak dijumpai/);
    const rosak = JSON.parse(JSON.stringify(j)); rosak.isnin[0].t = '07:00';
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { jadual: rosak }), /Waktu 0 \(Isnin\): masa tamat/);
    const asal = JSON.stringify(p.panggil(tA, 'muatAwal').tetapan.waktu), t = p.panggil(tAdmin, 'simpanTetapan', { jadual: ubah });
    sama([t.jadual.length, t.jadual[0].jumaat[9].t, t.jadual[0].awal, JSON.stringify(t.waktu) === asal], [1, '12:20', 0, true]);
    sama(t.jadual[0].akhir.jumaat, { 2: 8, 3: 8 });                // klien lama tanpa `akhir`: pengecualian kekal
    tolak(() => p.panggil(tAdmin, 'simpanTetapan', { jadual: Object.assign({}, ubah, { akhir: { jumaat: { 9: 5 } } }) }), /tidak sah/);
    sama(p.panggil(tAdmin, 'simpanTetapan', { jadual: Object.assign({}, ubah, { akhir: { jumaat: { 2: 9, 3: 7 }, biasa: { 1: 11 } } }) }).jadual[0].akhir, { isnin: {}, biasa: { 1: 11 }, jumaat: { 3: 7 } });
    p.props.set('PC_JADUAL', JSON.stringify([Object.assign({}, ubah, { akhir: undefined })]));          // jadual yang disimpan oleh v1.5.0
    sama(jadual().akhir.jumaat, { 2: 8, 3: 8 });
    assert.ok(t.subjek.some((s) => s.k === 'PK'));
    sama(p.panggil(tAdmin, 'simpanTetapan', { subjek: t.subjek.filter((s) => s.k !== 'PK') }).subjek.some((s) => s.k === 'PK'), false);
    p.props.set('PC_TETAPAN', JSON.stringify({ subjek: [{ k: 'MT', n: 'Matematik' }] }));          // tetapan yang disimpan sebelum v1.5.0
    sama(p.panggil(tA, 'muatAwal').tetapan.subjek.map((s) => s.k), ['MT', 'PK']);
  });
}

console.log('\n== Guru bertanda TPS, APDM gagal, Sheet rekod hilang ==');
{
  uji('guru bertanda TPS ditolak; rekodnya kekal dalam laporan', () => {
    const p = baharu();
    p.panggil(tB, 'simpanSesi', sesi());
    p.ssGuru.sheets.UsersGuru.d[2][1] = 'TPS BADRUL BIN HASSAN'; p.cache.clear();
    tolak(() => p.panggil(tB, 'muatAwal'), /TIADA_AKSES.*bertanda TPS.*PdPcku sudah ditamatkan/);
    tolak(() => p.panggil(tB, 'simpanSesi', sesi()), /bertanda TPS/);
    sama(p.panggil(tA, 'laporanHarian', HARI, '4 NILAM').sesi.map((s) => s.guru), ['BADRUL BIN HASSAN']);
  });
  uji('tab APDM tidak dapat dibaca: app tetap dibuka dengan ralat, sesi ditolak dengan mesej jelas', () => {
    const p = baharu();
    p.ssGuru.sheets.APDM.d[1][2] = 'LAJUR LAIN';
    const d = p.panggil(tA, 'muatAwal');
    sama([d.kelas, /Tajuk lajur APDM tidak dikenali/.test(d.ralatApdm)], [[], true]);
    tolak(() => p.panggil(tA, 'bukaSesi', sesi()), /Senarai murid APDM tidak dapat dibaca/);
  });
  uji('Sheet rekod yang didaftarkan tetapi tidak dapat dibuka tidak diganti dengan Sheet baharu', () => {
    const p = baharu();
    p.panggil(tA, 'simpanSesi', sesi());
    buku(p).tiadaAkses = true;
    tolak(() => p.panggil(tA, 'simpanSesi', sesi({ w1: 3, w2: 3 })), /Google Sheet rekod PdPcku tidak dapat dibuka/);
    tolak(() => p.panggil(tA, 'muatAwal'), /tidak dapat dibuka/);
    assert.strictEqual(p.buku.size, 1);
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  const stKunci = (p) => [...p.props.keys()].filter((k) => k.indexOf('ST_') === 0);
  uji('setiap bukaan app dikira sebagai GURU; pengguna yang sama dikira sekali sehari; hanya admin MyKUSESS boleh membaca statistik', () => {
    const p = baharu();
    p.panggil(tA, 'muatAwal'); p.panggil(tA, 'muatAwal'); p.panggil(tB, 'muatAwal'); p.panggil(tA, 'laporanHarian', HARI, '4 NILAM');
    tolak(() => p.panggil(tA, 'statistik'), /TIADA_AKSES: Hanya admin MyKUSESS/);
    const s = p.panggil(tAdmin, 'statistik');
    sama([s.modul, s.hariIni, s.hari], ['pdpcku', HARI, [{ t: HARI, buka: { GURU: 3 }, pengguna: { GURU: 2 } }]]);
    assert.ok(JSON.stringify(p.props.get(stKunci(p)[0])).indexOf('@') < 0, 'tiada emel disimpan');
  });
  uji('kiraan gagal (cth Script Properties penuh) tidak menggagalkan app', () => {
    const p = baharu(), asal = p.sandbox.PropertiesService.getScriptProperties;
    p.sandbox.PropertiesService.getScriptProperties = () => { const h = asal(); return Object.assign({}, h, { setProperty(k, v) { if (String(k).indexOf('ST_') === 0) throw new Error('Kuota penuh'); return h.setProperty(k, v); } }); };
    sama(p.panggil(tA, 'muatAwal').saya.nama, 'AMINAH BINTI ALI');
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
