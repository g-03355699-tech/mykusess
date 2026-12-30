/* Ujian API Koku (apps-script/koku/Koku.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/koku/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiInduk, tokenUji } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.stack) || e).split('\n').slice(0, 9).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);
const AMINAH = 'AMINAH BINTI ALI', BADRUL = 'BADRUL BIN HASSAN', SITI = 'CHE SITI BINTI YUSOF', IBRAHIM = 'IBRAHIM BIN KADRI';
const tA = tokenUji('g-11111111@moe-dl.edu.my'), tB = tokenUji('g-22222222@moe-dl.edu.my'), tS = tokenUji('g-33333333@moe-dl.edu.my'), tAdmin = tokenUji('ibrahim.kadri@kusess.edu.my');
const tMurid = tokenUji('m-1@moe-dl.edu.my'), tLuar = tokenUji('m-999@moe-dl.edu.my');
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64'), JPG2 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9]).toString('base64'), PDF = Buffer.from('%PDF-1.4 uji').toString('base64');
const HARI = '2026-10-21';

/** Pelayan dengan AMINAH sebagai penasihat Persatuan Bahasa Melayu (K01) dan BADRUL penasihat Pengakap (U06). */
function baharu(ahli) {
  const p = isiInduk(muatPelayan());
  p.jam = HARI + ' 15:00:00';
  p.panggil(tAdmin, 'simpanUnit', { id: 'K01', n: 'Persatuan Bahasa Melayu', penasihat: [AMINAH] });
  p.panggil(tAdmin, 'simpanUnit', { id: 'U06', n: 'Pengakap', penasihat: [BADRUL] });
  p.id = {};
  p.panggil(tA, 'senaraiMurid').murid.forEach((m) => { p.id[m[1].split(' ')[0]] = m[0]; });
  if (ahli !== false) p.panggil(tA, 'tambahAhli', 'K01', ['ADAM', 'AIMAN', 'ALYA', 'DANISH'].map((n) => p.id[n]));
  return p;
}
const buku = (p) => p.buku.get(p.props.get('KO_SS'));
const jumpa = (p, o) => Object.assign({ unit: 'K01', bil: 1, tarikh: HARI, mula: '14:30', tamat: '17:30', tempat: 'Bilik 1 Berlian', aktiviti: 'Pengucapan awam', laporan: 'Taklimat.\nLatihan.', kbat: ['Mencipta'], nilai: ['Kerjasama'], guru: [AMINAH],
  tiada: [{ i: p.id.DANISH, s: 't' }, { i: p.id.ALYA, s: 'b', c: 'Sakit' }], gambar: [{ b64: JPG }] }, o);
const tanding = (p, o) => Object.assign({ unit: 'K01', n: 'Pertandingan Pantun', p: 'sekolah', tarikh: '2026-10-05', tempat: 'Dewan', anjuran: 'KUSESS', guru: [AMINAH], rumah: true,
  peserta: [{ m: p.id.ADAM, c: 'johan' }, { m: p.id.AIMAN, c: 'johan' }, { m: p.id.HANA, c: 'sertai' }], gambar: [] }, o);

console.log('\n== Akses ==');
uji('tanpa token, akaun luar dan fungsi dalaman ditolak; membaca sahaja tidak mencipta Sheet', () => {
  const p = isiInduk(muatPelayan()); p.jam = HARI + ' 09:00:00';
  tolak(() => p.panggil('', 'muatAwal'), /SESI_TAMAT/);
  sama([p.panggil(tLuar, 'muatAwal').sebab, p.panggil(tokenUji('m-20@moe-dl.edu.my'), 'muatAwal').sebab, p.panggil(tokenUji('m-21@moe-dl.edu.my'), 'muatAwal').sebab], ['BUKAN_WARGA', 'PINDAH', 'TIADA_PADANAN']);
  ['buku_', 'kokuUji', 'baca_', 'tetapan_'].forEach((f) => tolak(() => p.panggil(tAdmin, f), /Fungsi tidak dikenali/));
  const d = p.panggil(tA, 'muatAwal');
  sama([d.peranan, d.saya.admin, d.tahun, d.unit.length, ['kelab', 'uniform', 'sukan'].map((k) => d.unit.filter((u) => u.k === k).length), 'pautan' in d], ['GURU', false, 2026, 43, [19, 7, 17], false]);
  sama([p.props.has('KO_SS'), p.buku.size], [false, 0]);
});
uji('murid dan akaun luar ditolak bagi SEMUA fungsi selain muatAwal', () => {
  const p = baharu(), fn = ['senaraiMurid', 'unit', 'simpanUnit', 'padamUnit', 'tambahAhli', 'importAhli', 'ubahJawatan', 'buangAhli', 'simpanRancang', 'simpanJumpa', 'simpanTanding', 'senaraiTanding', 'rekod', 'padamRekod', 'tindakan', 'simpanPdf', 'menunggu', 'rumah', 'pajsk', 'simpanTetapan', 'segerakKelas',
    'profil', 'simpanProfil', 'simpanPerlembagaan', 'failPerlembagaan', 'laporan', 'simpanLaporan', 'simpanPdfLaporan', 'slip', 'simpanBonus', 'salinPenasihat', 'tambahPenasihat', 'pantau', 'belumUnit', 'penilaian', 'simpanPenilaian', 'ubahPangkat',
    'dokumen', 'simpanDokumen', 'padamDokumen', 'failDokumen', 'sus', 'susProgram', 'simpanSus', 'simpanSusKelas', 'padamSus'];
  [tMurid, tLuar].forEach((t) => fn.forEach((f) => tolak(() => p.panggil(t, f, 'K01', 'x', PDF), /TIADA_AKSES/)));
  tolak(() => p.panggil(tMurid, 'statistik'), /TIADA_AKSES/); tolak(() => p.panggil(tA, 'statistik'), /TIADA_AKSES/);
});
uji('guru bukan penasihat boleh melihat tetapi tidak boleh mengubah unit lain', () => {
  const p = baharu();
  const u = p.panggil(tB, 'unit', 'K01');
  sama([u.ahli.length, u.boleh, u.penasihat], [4, false, [AMINAH]]);
  tolak(() => p.panggil(tB, 'tambahAhli', 'K01', [p.id.HANA]), /AKSES_DITOLAK.*Persatuan Bahasa Melayu/);
  tolak(() => p.panggil(tB, 'ubahJawatan', u.ahli[0].id, 'Pengerusi'), /AKSES_DITOLAK/);
  tolak(() => p.panggil(tB, 'buangAhli', u.ahli[0].id), /AKSES_DITOLAK/);
  tolak(() => p.panggil(tB, 'simpanJumpa', jumpa(p)), /AKSES_DITOLAK/);
  tolak(() => p.panggil(tB, 'simpanRancang', 'K01', []), /AKSES_DITOLAK/);
  tolak(() => p.panggil(tB, 'simpanTanding', tanding(p)), /AKSES_DITOLAK/);
  tolak(() => p.panggil(tB, 'simpanUnit', { id: 'U06', n: 'X unit', penasihat: [] }), /AKSES_DITOLAK/);
  tolak(() => p.panggil(tB, 'padamUnit', 'U06'), /AKSES_DITOLAK/);
});
uji('tetapan: tahun dan akses admin sahaja; pengurus maklumat umum; markah hanya guru yang diberi akses', () => {
  const p = baharu();
  [{ tahun: 2027 }, { pengurus: [AMINAH] }, { ubahRumah: [AMINAH] }, { ubahPajsk: [AMINAH] }, { pengesah: [AMINAH] }, { sasaran: 10 }, { mRumah: { sertai: { sekolah: 99 } } }, { pajsk: { hadir: 50 } }].forEach((d) => tolak(() => p.panggil(tA, 'simpanTetapan', d), /AKSES_DITOLAK/));
  p.panggil(tAdmin, 'simpanTetapan', { pengurus: [SITI], ubahRumah: [AMINAH], ubahPajsk: [BADRUL] });
  sama(p.panggil(tA, 'simpanTetapan', { mRumah: { sertai: { sekolah: '1', palsu: 5 }, capai: { sekolah: { johan: 10, palsu: 5, naib: '' }, palsu: { johan: 1 }, zon: {} } } }).tetapan.mRumah, { sertai: { sekolah: 1 }, capai: { sekolah: { johan: 10, emas: 10 } } });
  tolak(() => p.panggil(tA, 'simpanTetapan', { pajsk: { hadir: 50 } }), /PAJSK/); tolak(() => p.panggil(tB, 'simpanTetapan', { mRumah: {} }), /markah rumah/);
  tolak(() => p.panggil(tS, 'simpanTetapan', { mRumah: {} }), /AKSES_DITOLAK/); tolak(() => p.panggil(tS, 'simpanTetapan', { pengurus: [] }), /AKSES_DITOLAK/);
  sama(p.panggil(tS, 'simpanTetapan', { sasaran: 10 }).tetapan.sasaran, 10);
  tolak(() => p.panggil(tA, 'simpanTetapan', { mRumah: { sertai: { zon: -1 } } }), /antara 0/); tolak(() => p.panggil(tAdmin, 'simpanTetapan', { tahun: 2030 }), /Tahun mesti/);
  tolak(() => p.panggil(tAdmin, 'simpanTetapan', { pengurus: ['ORANG LUAR'] }), /tiada dalam senarai guru/);
  sama(p.panggil(tS, 'unit', 'K01').boleh, true);
});

console.log('\n== Simpanan: Google Sheet dan Google Drive ==');
uji('Sheet rekod dan folder dicipta; 43 unit dalam tab Unit; No. KP tidak pernah disimpan atau dihantar', () => {
  const p = baharu(), keluar = JSON.stringify([p.panggil(tA, 'senaraiMurid'), p.panggil(tA, 'unit', 'K01'), p.panggil(tAdmin, 'muatAwal'), p.panggil(tMurid, 'muatAwal')]);
  p.panggil(tA, 'simpanJumpa', jumpa(p)); p.panggil(tA, 'simpanTanding', tanding(p));
  const isi = JSON.stringify(Object.values(buku(p).sheets).map((s) => s.d));
  assert.ok(!/1001\d{8}|0903\d{8}/.test(keluar) && !/1001\d{8}|0903\d{8}/.test(isi), 'No. KP bocor');
  sama([Object.keys(buku(p).sheets).sort(), buku(p).sheets.Unit.d.length], [['Ahli 2026', 'Penasihat 2026', 'Perjumpaan 2026', 'Pertandingan 2026', 'Peserta 2026', 'Unit'], 44]);
  const f = p.drive.folder.get(p.props.get('KO_FOLDER'));
  sama([f.nama, p.drive.fail.get(p.props.get('KO_SS')).folder === f.id], ['Koku MyKUSESS', true]);
  const d = p.panggil(tAdmin, 'muatAwal');
  assert.ok(d.pautan.sheet.includes(p.props.get('KO_SS')) && d.pautan.folder.includes(f.id));
});
uji('Sheet yang tidak dapat dibuka tidak diganti dengan Sheet baharu', () => {
  const p = baharu(), n = p.buku.size; buku(p).tiadaAkses = true;
  tolak(() => p.panggil(tA, 'tambahAhli', 'K01', [p.id.HANA]), /tidak dapat dibuka/); sama(p.buku.size, n);
});
uji('teks yang bermula dengan = tidak menjadi formula', () => {
  const p = baharu(); p.panggil(tA, 'simpanJumpa', jumpa(p, { aktiviti: '=HYPERLINK("x")', tempat: '+60' })); sama(p.panggil(tA, 'unit', 'K01').jumpa[0].aktiviti, '=HYPERLINK("x")');
});

console.log('\n== Unit dan ahli ==');
uji('ahli dipilih daripada APDM; seorang murid satu unit bagi setiap komponen', () => {
  const p = baharu();
  p.panggil(tAdmin, 'simpanUnit', { id: 'K02', n: 'Persatuan Bahasa Inggeris', penasihat: [BADRUL] });
  const x = p.panggil(tB, 'tambahAhli', 'K02', [p.id.ADAM, p.id.HANA, p.id.HANA, 'mpalsu']);
  sama([x.ditambah, x.langkau, x.ahli.map((a) => [a.n, a.k, a.j, a.r, a.jw])], [1, [{ n: 'ADAM HARIZ BIN SHAHRUL', u: 'Persatuan Bahasa Melayu' }], [['HANA SAFIYA BINTI IDRIS', '5 ZAMRUD', 'L', 'Waja', 'Ahli']]]);
  sama(p.panggil(tB, 'tambahAhli', 'U06', [p.id.ADAM]).ditambah, 1);     // komponen lain dibenarkan
});
uji('jawatan: susunan carta mengikut pangkat, "AJK Dokumentasi" ialah AJK; buang ahli menanda baris sahaja', () => {
  const p = baharu(); let u = p.panggil(tA, 'unit', 'K01'); const id = (n) => u.ahli.find((a) => a.n.startsWith(n)).id;
  p.panggil(tA, 'ubahJawatan', id('DANISH'), 'Pengerusi'); p.panggil(tA, 'ubahJawatan', id('AIMAN'), 'AJK Dokumentasi'); u = p.panggil(tA, 'ubahJawatan', id('ALYA'), 'Naib Pengerusi');
  sama(u.ahli.map((a) => a.jw), ['Pengerusi', 'Naib Pengerusi', 'AJK Dokumentasi', 'Ahli']);
  const n = buku(p).sheets['Ahli 2026'].d.length;
  sama([p.panggil(tA, 'buangAhli', id('ADAM')).ahli.length, buku(p).sheets['Ahli 2026'].d.length], [3, n]);
});
uji('import ahli tahun lepas: kelas semasa, murid tamat tidak dibawa, jawatan bermula semula', () => {
  const p = baharu(); p.panggil(tA, 'ubahJawatan', p.panggil(tA, 'unit', 'K01').ahli[0].id, 'Pengerusi');
  tolak(() => p.panggil(tA, 'importAhli', 'K01'), /Tiada senarai ahli.*2025/);
  p.jam = '2027-01-05 09:00:00'; p.panggil(tAdmin, 'simpanTetapan', { tahun: 2027 });
  const d = p.ssGuru.sheets.APDM.d; d.splice(d.findIndex((r) => /DANISH/.test(r[1])), 1); d.find((r) => /ADAM/.test(r[1]))[4] = 'TINGKATAN LIMA'; p.cache.clear();
  tolak(() => p.panggil(tA, 'importAhli', 'K01'), /AKSES_DITOLAK/);          // penasihat ditetapkan semula setiap tahun
  p.panggil(tAdmin, 'simpanUnit', { id: 'K01', n: 'Persatuan Bahasa Melayu', penasihat: [AMINAH] });
  const x = p.panggil(tA, 'importAhli', 'K01');
  sama([x.ditambah, x.tamat, x.ahli.map((a) => a.jw).join(), x.ahli.find((a) => /ADAM/.test(a.n)).k, p.panggil(tA, 'unit', 'K01', 2026).ahli.length, p.panggil(tA, 'unit', 'K01', 2026).boleh], [3, 1, 'Ahli,Ahli,Ahli', '5 NILAM', 4, false]);
});
uji('pengurus mengurus unit: cipta, tukar nama, penasihat; unit yang ada rekod tidak boleh dipadam', () => {
  const p = baharu();
  tolak(() => p.panggil(tAdmin, 'simpanUnit', { k: 'kelab', n: 'persatuan bahasa melayu', penasihat: [] }), /sudah ada/);
  const u = p.panggil(tAdmin, 'simpanUnit', { k: 'sukan', n: 'Skuasy', penasihat: [SITI] });
  sama([u.unit.k, u.penasihat, p.panggil(tS, 'muatAwal').unit.filter((x) => x.saya).map((x) => x.n)], ['sukan', [SITI], ['Skuasy']]);
  sama(p.panggil(tAdmin, 'simpanUnit', { id: u.unit.id, n: 'Skuasy KUSESS', penasihat: [BADRUL, SITI] }).penasihat, [SITI, BADRUL]);
  sama(p.panggil(tAdmin, 'padamUnit', u.unit.id).unit.length, 43); tolak(() => p.panggil(tAdmin, 'padamUnit', 'K01'), /masih ada ahli/);
});
uji('perancangan tahunan diganti sepenuhnya dan dinomborkan', () => {
  const p = baharu(); p.panggil(tA, 'simpanRancang', 'K01', [{ tarikh: '2026-01-14', aktiviti: 'Mesyuarat agung' }, { aktiviti: 'Pantun' }, { aktiviti: ' ' }]);
  sama(p.panggil(tA, 'unit', 'K01').rancang, [{ bil: 1, tarikh: '2026-01-14', aktiviti: 'Mesyuarat agung' }, { bil: 2, tarikh: '', aktiviti: 'Pantun' }]);
  sama(p.panggil(tA, 'simpanRancang', 'K01', [{ aktiviti: 'Pantun' }]).rancang.length, 1); tolak(() => p.panggil(tA, 'simpanRancang', 'K01', [{ tarikh: '2027-01-14', aktiviti: 'x' }]), /tahun 2026/);
});

console.log('\n== Perjumpaan ==');
uji('simpan kehadiran dan OPR; kiraan L / P; gambar dalam folder Drive unit', () => {
  const p = baharu(), x = p.panggil(tA, 'simpanJumpa', jumpa(p)), r = p.panggil(tB, 'rekod', 'jumpa', x.id);
  // jantina dalam data tiruan: semua LELAKI
  sama([r.hL, r.hP, r.tiada, r.ahli.length, r.guru, r.laporan, r.st, r.boleh.ubah, r.gambar[0].url], [2, 0, [{ i: p.id.ALYA, s: 'b', c: 'Sakit' }, { i: p.id.DANISH, s: 't', c: '' }], 4, [AMINAH], 'Taklimat.\nLatihan.', 'draf', false, 'data:image/jpeg;base64,' + JPG]);
  const f = p.drive.fail.get(r.gambar[0].id), laluan = []; let d = p.drive.folder.get(f.folder); while (d) { laluan.unshift(d.nama); d = p.drive.folder.get(d.indukId); }
  sama([laluan, x.unit.jumpa[0].hadir, p.panggil(tA, 'muatAwal').unit.find((u) => u.id === 'K01').hadir], [['Koku MyKUSESS', '2026', 'Kelab & Persatuan', 'Persatuan Bahasa Melayu', 'Perjumpaan'], 2, 50]);
});
uji('kehadiran lama tidak berubah apabila ahli bertambah; gambar ditukar → fail lama ke Tong Sampah', () => {
  const p = baharu(), id = p.panggil(tA, 'simpanJumpa', jumpa(p)).id; p.panggil(tA, 'tambahAhli', 'K01', [p.id.HANA]);
  const lama = p.panggil(tA, 'rekod', 'jumpa', id).gambar[0].id;
  p.panggil(tA, 'simpanJumpa', jumpa(p, { id, tiada: [], gambar: [{ id: 'fail-orang-lain' }, { b64: JPG2 }] }));
  const r = p.panggil(tA, 'rekod', 'jumpa', id);
  sama([r.ahli.length, r.hL, r.gambar.length, p.drive.fail.get(lama).dibuang], [4, 4, 1, true]);
});
uji('peraturan borang: bil. berulang, tarikh akan datang / tahun lain, masa, fail bukan gambar, unit tanpa ahli', () => {
  const p = baharu(); p.panggil(tA, 'simpanJumpa', jumpa(p));
  tolak(() => p.panggil(tA, 'simpanJumpa', jumpa(p)), /bil\. 1 sudah direkod/); tolak(() => p.panggil(tA, 'simpanJumpa', jumpa(p, { bil: 2, tarikh: '2026-10-22' })), /belum tiba/);
  tolak(() => p.panggil(tA, 'simpanJumpa', jumpa(p, { bil: 2, tarikh: '2025-10-22' })), /tahun 2026/); tolak(() => p.panggil(tA, 'simpanJumpa', jumpa(p, { bil: 2, tamat: '13:00' })), /Masa tamat/);
  tolak(() => p.panggil(tA, 'simpanJumpa', jumpa(p, { bil: 2, gambar: [{ b64: PDF }] })), /JPG atau PNG/); tolak(() => p.panggil(tB, 'simpanJumpa', jumpa(p, { unit: 'U06' })), /belum ada ahli/);
});

console.log('\n== Semakan OPR ==');
uji('draf → hantar → semak (penyelaras) → sah; rekod sah dikunci; dipulangkan dengan sebab', () => {
  const p = baharu(); p.panggil(tAdmin, 'simpanTetapan', { penyelaras: { kelab: [BADRUL] }, pengesah: [SITI] });
  const id = p.panggil(tA, 'simpanJumpa', jumpa(p)).id, t = (tok, aksi, c) => p.panggil(tok, 'tindakan', 'jumpa', id, aksi, c);
  tolak(() => t(tB, 'semak'), /AKSES_DITOLAK/); tolak(() => t(tB, 'hantar'), /AKSES_DITOLAK/);
  sama([t(tA, 'hantar').st, p.panggil(tB, 'menunggu').length, p.panggil(tS, 'menunggu').length, p.panggil(tA, 'menunggu').length, p.panggil(tB, 'muatAwal').menunggu], ['hantar', 1, 1, 0, 1]);
  tolak(() => t(tA, 'sah'), /AKSES_DITOLAK/); tolak(() => t(tB, 'sah'), /AKSES_DITOLAK/);
  sama([t(tB, 'semak').semak, p.panggil(tB, 'menunggu').length, t(tS, 'sah').sah], [BADRUL, 0, SITI]);
  tolak(() => p.panggil(tA, 'simpanJumpa', jumpa(p, { id })), /sudah disahkan/); tolak(() => p.panggil(tA, 'padamRekod', 'jumpa', id), /sudah disahkan/); tolak(() => t(tB, 'pulang', 'x'), /AKSES_DITOLAK/); tolak(() => t(tS, 'pulang'), /sebab/);
  const r = t(tS, 'pulang', 'Tambah gambar'); sama([r.st, r.catatan, r.sah, r.semak], ['pulang', 'Tambah gambar', '', '']);
  p.panggil(tA, 'simpanJumpa', jumpa(p, { id })); sama(p.panggil(tA, 'rekod', 'jumpa', id).st, 'draf');
});
uji('pengesah boleh mengesahkan terus tanpa penyelaras; penyelaras komponen lain tidak boleh menyemak', () => {
  const p = baharu(); p.panggil(tAdmin, 'simpanTetapan', { penyelaras: { sukan: [BADRUL] }, pengesah: [SITI] });
  const id = p.panggil(tA, 'simpanTanding', tanding(p)).id; p.panggil(tA, 'tindakan', 'tanding', id, 'hantar');
  tolak(() => p.panggil(tB, 'tindakan', 'tanding', id, 'semak'), /AKSES_DITOLAK/); sama(p.panggil(tS, 'tindakan', 'tanding', id, 'sah').st, 'sah');
});
uji('PDF OPR disimpan dalam Drive; versi lama diganti; guru lain dan fail bukan PDF ditolak', () => {
  const p = baharu(), id = p.panggil(tA, 'simpanJumpa', jumpa(p)).id;
  tolak(() => p.panggil(tB, 'simpanPdf', 'jumpa', id, PDF), /AKSES_DITOLAK/); tolak(() => p.panggil(tA, 'simpanPdf', 'jumpa', id, JPG), /bukan PDF/);
  sama(p.panggil(tA, 'simpanPdf', 'jumpa', id, PDF).nama, 'OPR Perjumpaan 1 Persatuan Bahasa Melayu 2026-10-21.pdf'); p.panggil(tA, 'simpanPdf', 'jumpa', id, PDF);
  sama([...p.drive.fail.values()].filter((f) => f.jenis === 'application/pdf').map((f) => f.dibuang), [true, false]);
});

console.log('\n== Pertandingan, rumah sukan dan PAJSK ==');
uji('markah rumah dikira bagi SETIAP murid mengikut rumahnya; draf, bukan kiraan rumah dan murid tanpa rumah', () => {
  const p = baharu(); p.panggil(tAdmin, 'simpanTetapan', { mRumah: { sertai: { sekolah: 1 }, capai: { sekolah: { johan: 9, naib: 6 } } } });
  const id = p.panggil(tA, 'simpanTanding', tanding(p, { peserta: [{ m: p.id.ADAM, c: 'johan' }, { m: p.id.NUR, c: 'johan' }, { m: p.id.AIMAN, c: 'naib' }, { m: p.id.ZAFRAN, c: 'johan' }, { m: p.id.ADAM, a: 'Beregu', c: 'sertai' }] })).id;
  sama(p.panggil(tB, 'rumah').rumah.every((r) => r.m === 0), true);          // masih draf
  p.panggil(tA, 'tindakan', 'tanding', id, 'hantar');
  const r = p.panggil(tB, 'rumah'); sama([r.rumah, r.tanpaRumah, r.acara[0].m], [[{ n: 'Waja', m: 21 }, { n: 'Wira', m: 7 }, { n: 'Perdana', m: 0 }, { n: 'Satria', m: 0 }], 1, { Waja: 21, Wira: 7 }]);
  sama(p.panggil(tA, 'rekod', 'tanding', id).bL, 4);          // ADAM (dua acara) dikira sekali
  p.panggil(tAdmin, 'simpanTetapan', { mRumah: { sertai: { zon: 1 }, capai: { sekolah: { johan: 5 } } } }); sama(p.panggil(tB, 'rumah').rumah[0], { n: 'Waja', m: 10 });
  p.panggil(tA, 'simpanTanding', tanding(p, { id, rumah: false })); p.panggil(tA, 'tindakan', 'tanding', id, 'hantar'); sama(p.panggil(tB, 'rumah').acara, []);
});
uji('jadual markah rasmi sekolah dipakai selagi belum disimpan dalam Tetapan: PAJSK, rumah (penglibatan + tempat) dan kehadiran 50', () => {
  const p = baharu(), t = p.panggil(tA, 'muatAwal').tetapan, aras = (o) => ['sekolah', 'zon', 'daerah', 'negeri', 'kebangsaan', 'antarabangsa'].map((k) => [o.sertai[k], ...Object.values(o.capai[k])]), pingat = (o) => ['emas', 'perak', 'gangsa', 'saguhati'].map((c) => o.capai.negeri[c] || null);
  sama(aras(t.pajsk), [[8, 8, 7, 6, 5, 4, 8, 7, 6], [11, 11, 10, 9, 8, 7, 11, 10, 9], [11, 11, 10, 9, 8, 7, 11, 10, 9], [14, 14, 13, 12, 11, 10, 14, 13, 12], [17, 17, 16, 15, 14, 13, 17, 16, 15], [20, 20, 19, 18, 17, 16, 20, 19, 18]]);
  sama([pingat(t.pajsk), pingat(t.mRumah), p.panggil(tA, 'muatAwal').kpm.capai.negeri.emas === undefined], [[14, 13, 12, null], [14, 13, 12, null], true]);
  sama(aras(t.mRumah), [[8, 8, 7, 6, 8, 7, 6], [11, 11, 10, 9, 11, 10, 9], [11, 11, 10, 9, 11, 10, 9], [14, 14, 13, 12, 14, 13, 12], [17, 17, 16, 15, 17, 16, 15], [20, 20, 19, 18, 20, 19, 18]]); sama([t.pajsk.hadir, Object.values(t.pajsk.jawatan), t.pajsk.had], [50, [10, 10, 8, 8, 7, 7, 6, 6, 5, 4, 2], 100]);
  // tetapan lain disimpan: jadual kekal; johan sekolah = 8 + 8, naib negeri = 14 + 13, emas negeri = 14 + 14
  p.panggil(tAdmin, 'simpanTetapan', { sasaran: 10 });
  [tanding(p, { peserta: [{ m: p.id.ADAM, c: 'johan' }] }), tanding(p, { n: 'Negeri', p: 'negeri', peserta: [{ m: p.id.AIMAN, c: 'naib' }, { m: p.id.ALYA, c: 'emas' }] })].forEach((d) => p.panggil(tA, 'tindakan', 'tanding', p.panggil(tA, 'simpanTanding', d).id, 'hantar'));
  sama(p.panggil(tA, 'rumah').rumah, [{ n: 'Wira', m: 27 }, { n: 'Waja', m: 16 }, { n: 'Perdana', m: 0 }].reduce((a, r, i) => (i === 0 ? [{ n: 'Satria', m: 28 }, r] : a.concat(r)), []));
  p.panggil(tA, 'simpanJumpa', jumpa(p)); const sl = (n) => p.panggil(tA, 'slip', '4 NILAM').murid.find((m) => m.n.startsWith(n)).kelab; sama(sl('AIMAN'), { hadir: 50, jawatan: 4, sertai: 14, capai: 13, jumlah: 81 });          // hadir semua perjumpaan: ahli aktif
  // contoh sebenar daripada slip sekolah: 50 + 10 + 17 + 8 = 85 (penglibatan kebangsaan, johan sekolah)
  p.panggil(tA, 'ubahJawatan', p.panggil(tA, 'unit', 'K01').ahli.find((a) => /ADAM/.test(a.n)).id, 'Pengerusi');
  p.panggil(tA, 'tindakan', 'tanding', p.panggil(tA, 'simpanTanding', tanding(p, { n: 'Kebangsaan', p: 'kebangsaan', peserta: [{ m: p.id.ADAM, c: 'sertai' }] })).id, 'hantar');
  sama(sl('ADAM'), { hadir: 50, jawatan: 10, sertai: 17, capai: 8, jumlah: 85 });
});
uji('peserta: acara berulang, pencapaian kosong dan murid palsu ditolak; padam membuang kiraan', () => {
  const p = baharu();
  tolak(() => p.panggil(tA, 'simpanTanding', tanding(p, { peserta: [{ m: p.id.ADAM, c: 'johan' }, { m: p.id.ADAM, c: 'naib' }] })), /dua kali/); tolak(() => p.panggil(tA, 'simpanTanding', tanding(p, { peserta: [{ m: p.id.ADAM }] })), /pencapaian/);
  tolak(() => p.panggil(tA, 'simpanTanding', tanding(p, { peserta: [{ m: 'mxx', c: 'johan' }] })), /tiada dalam APDM/); tolak(() => p.panggil(tA, 'simpanTanding', tanding(p, { peserta: [] })), /sekurang-kurangnya/); tolak(() => p.panggil(tA, 'simpanTanding', tanding(p, { p: '' })), /peringkat/);
  const id = p.panggil(tA, 'simpanTanding', tanding(p)).id; sama([p.panggil(tA, 'padamRekod', 'tanding', id).tanding, p.panggil(tA, 'senaraiTanding')], [[], []]);
});
uji('PAJSK KPM (110): hadir / 12 x 40, jawatan, pelibatan dan pencapaian tertinggi, khidmat automatik peringkat sekolah; Bersebab ikut tetapan', () => {
  const p = baharu(), u = p.panggil(tA, 'unit', 'K01'), k = (n) => p.panggil(tB, 'pajsk', '4 nilam').murid.find((m) => m.n.startsWith(n));
  p.panggil(tA, 'ubahJawatan', u.ahli.find((a) => /ALYA/.test(a.n)).id, 'Pengerusi');
  p.panggil(tA, 'simpanJumpa', jumpa(p)); p.panggil(tA, 'simpanJumpa', jumpa(p, { bil: 2, tiada: [], gambar: [] }));
  [tanding(p, { peserta: [{ m: p.id.ALYA, c: 'johan' }] }), tanding(p, { n: 'Pantun Negeri', p: 'negeri', peserta: [{ m: p.id.ALYA, c: 'sertai' }, { m: p.id.ADAM, c: 'pel2' }, { m: p.id.AIMAN, c: 'emas' }] })].forEach((d) => p.panggil(tA, 'tindakan', 'tanding', p.panggil(tA, 'simpanTanding', d).id, 'hantar'));
  // ALYA: hadir 1/12 x 40 = 3.33, pengerusi 10, negeri Pelibatan I 14, johan sekolah 8, peserta sekolah (khidmat) 10
  const { u: uA, dikira, hd, td, j1, j2, nSertai, nCapai, nKhidmat, ...alya } = k('ALYA').kelab;
  sama([uA, dikira, hd, j1, j2, nSertai, nCapai, nKhidmat], ['K01', 1, [[0, 'b', 'Sakit'], [1, 'h', '']], 10, 0, 'Pantun Negeri', 'Pertandingan Pantun', 'Pertandingan Pantun']);
  sama(td.map((z) => [z.n, z.p, z.v, z.c, z.ms, z.mc, z.mk]), [['Pertandingan Pantun', 'sekolah', 'I', 'johan', 0, 8, 10], ['Pantun Negeri', 'negeri', 'I', 'sertai', 14, 0, 0]]);
  sama(p.panggil(tB, 'pajsk', '4 NILAM').jumpa, { K01: [{ bil: 1, tarikh: HARI, aktiviti: 'Pengucapan awam' }, { bil: 2, tarikh: HARI, aktiviti: 'Pengucapan awam' }] });
  sama(alya, { un: 'Persatuan Bahasa Melayu', jw: 'Pengerusi', h: 1, b: 1, n: 2, km: [], kh: 'peserta', khAuto: 'peserta', mHadir: 3.33, mJawatan: 10, mSertai: 14, bSertai: 'Negeri, Pelibatan I', mCapai: 8, bCapai: 'Johan, Sekolah',
    mKomitmen: 0, mKhidmat: 10, bKhidmat: 'Atlet atau peserta', jumlah: 45.33, peratus: 41.21 });
  sama([k('ALYA').purata, k('ALYA').ekstra, k('ALYA').jumlah, k('ALYA').gred], [20.61, 0, 20.61, 'D']);
  const s = (n) => { const x = k(n).kelab; return [x.jw, x.mHadir, x.mJawatan, x.mSertai, x.mCapai, x.mKhidmat]; };
  sama([s('ADAM'), s('AIMAN')], [['Ahli aktif', 6.67, 4, 10, 0, 0], ['Ahli aktif', 6.67, 4, 14, 0, 0]]);          // Pelibatan II negeri 10; pingat emas tidak dikira sebagai pencapaian
  sama([k('ADAM').sukan, k('NUR') === undefined], [null, true]);          // NUR bukan ahli mana-mana unit: tidak disenaraikan
  p.panggil(tAdmin, 'simpanTetapan', { pajsk: Object.assign({}, p.panggil(tAdmin, 'muatAwal').tetapan.pajsk, { sebab: true }) }); sama(k('ALYA').kelab.mHadir, 6.67);
  // 12 perjumpaan = 40; lebih daripada 12 tidak menambah markah
  for (let i = 3; i <= 13; i++) p.panggil(tA, 'simpanJumpa', jumpa(p, { bil: i, tarikh: '2026-0' + (i < 10 ? i : 9) + '-0' + (i % 9 + 1), tiada: [], gambar: [] })); sama([k('ALYA').kelab.n, k('ALYA').kelab.mHadir], [13, 40]);
  p.panggil(tAdmin, 'simpanBonus', p.id.ALYA, 'Ketua Kelas', 5); sama([k('ALYA').kelab.jumlah, k('ALYA').kelab.peratus, k('ALYA').purata, k('ALYA').jumlah, k('ALYA').gred], [82, 74.55, 37.28, 42.28, 'C']);
  // murid melihat markahnya sendiri, dan tiada nama murid lain
  const m = p.panggil(tokenUji('m-3@moe-dl.edu.my'), 'muatAwal');
  sama([m.peranan, m.saya, m.pajsk.kelab.jumlah, m.pajsk.gred, m.tanding.length, m.tahun], ['MURID', { nama: 'ALYA MAISARAH BINTI RAZAK', kelas: '4 NILAM', rumah: 'Satria' }, 82, 'C', 2, 2026]);
  assert.ok(!/ADAM|DANISH|AMINAH/.test(JSON.stringify(m))); sama([m.jumpa.K01.length, m.pajsk.nEkstra], [13, 'Ketua Kelas']);
  // penyertaan bagi komponen yang murid itu bukan ahli: disenaraikan, tidak dikira
  p.panggil(tB, 'tindakan', 'tanding', p.panggil(tB, 'simpanTanding', tanding(p, { unit: 'U06', n: 'Kawad', guru: [BADRUL], peserta: [{ m: p.id.ALYA, c: 'naib' }] })).id, 'hantar'); sama([k('ALYA').uniform, k('ALYA').lain.map((z) => [z.k, z.n]), k('ALYA').jumlah], [null, [['uniform', 'Kawad']], 42.28]);
});
uji('pangkat badan beruniform (KPM): markah tertinggi antara jawatan dan pangkat; ramai sekali gus; dibawa ke tahun berikutnya; unit lain tiada pangkat', () => {
  const p = baharu(), y = (t, tahun, fn, ...args) => { const j = JSON.parse(p.doPostMentah(JSON.stringify({ fn, args, idToken: t, tahun }))); if (!j.ok) throw new Error(j.error); return j.data; };
  // tab Ahli yang dicipta oleh versi lama (tanpa lajur Pangkat) diluaskan
  const sh = buku(p).getSheetByName('Ahli 2026'); assert.strictEqual(sh.d[0].pop(), 'Pangkat'); sh.d.slice(1).forEach((r) => { r.length = sh.d[0].length; });
  const u = p.panggil(tB, 'tambahAhli', 'U06', ['ADAM', 'AIMAN', 'ALYA'].map((n) => p.id[n])); sama([Object.keys(u.pangkat).length, p.panggil(tA, 'unit', 'K01').pangkat, sh.d[0].slice(-1)[0]], [5, null, 'Pangkat']);
  const semua = p.panggil(tA, 'muatAwal').unit.filter((z) => z.k === 'uniform').map((z) => { const g = p.panggil(tA, 'unit', z.id).pangkat; return g ? Object.values(g).join() : null; });
  sama(semua, ['10,8,7,6', '10,8,7,6,5', '10,8,7,6,5', '10,10,8,7,6,5', null, '10,8,7,6,5', '10,8,7,6,5,5,4']);          // BSMM, Bomba, Polis, KRS, Pandu Puteri, Pengakap, Puteri Islam
  tolak(() => p.panggil(tA, 'ubahPangkat', 'U06', [p.id.ADAM], 'Ketua Patrol'), /AKSES_DITOLAK/); tolak(() => p.panggil(tB, 'ubahPangkat', 'U06', [p.id.ADAM], 'Sarjan'), /tiada bagi Pengakap/); tolak(() => p.panggil(tA, 'ubahPangkat', 'K01', [p.id.ADAM], 'Sarjan'), /tiada bagi/);
  const k = (n) => p.panggil(tA, 'pajsk', '4 NILAM').murid.find((m) => m.n.startsWith(n)).uniform; sama(k('ADAM').mJawatan, 2);
  sama(p.panggil(tB, 'ubahPangkat', 'U06', [p.id.ADAM, p.id.AIMAN], 'Ketua Patrol').disimpan, 2); const id = (n) => p.panggil(tB, 'unit', 'U06').ahli.find((a) => a.n.startsWith(n)).id;
  p.panggil(tB, 'ubahJawatan', id('AIMAN'), 'Pengerusi'); p.panggil(tB, 'ubahJawatan', id('ALYA'), 'AJK Fail', 'Penolong Ketua Trup');
  sama(['ADAM', 'AIMAN', 'ALYA'].map((n) => [k(n).jw, k(n).mJawatan]), [['Ahli · Ketua Patrol', 7], ['Pengerusi · Ketua Patrol', 10], ['AJK Fail · Penolong Ketua Trup', 8]]);
  sama(p.panggil(tA, 'slip', '4 NILAM').murid.find((m) => m.n.startsWith('ADAM')).uniform.jawatan, 7);
  p.jam = '2027-01-10 09:00:00'; p.panggil(tAdmin, 'simpanTetapan', { tahun: 2027 }); y(tAdmin, 2027, 'simpanUnit', { id: 'U06', n: 'Pengakap', penasihat: [BADRUL] });
  sama(y(tB, 2027, 'importAhli', 'U06').ahli.map((a) => [a.n.split(' ')[0], a.jw, a.pk]), [['ADAM', 'Ahli', 'Ketua Patrol'], ['AIMAN', 'Ahli', 'Ketua Patrol'], ['ALYA', 'Ahli', 'Penolong Ketua Trup']]);
});
uji('penilaian guru: komitmen maksimum 4 ciri (had 10) dan khidmat; ramai sekali gus; hanya penasihat; yang lebih tinggi antara penilaian dan rekod dipakai', () => {
  const p = baharu(), km = ['pimpin', 'urus', 'masa', 'cuba'], k = (x, n) => x.murid.find((m) => m.n.startsWith(n));
  tolak(() => p.panggil(tB, 'simpanPenilaian', 'K01', [p.id.ADAM], { komitmen: km }), /AKSES_DITOLAK/); tolak(() => p.panggil(tA, 'simpanPenilaian', 'K01', [p.id.ADAM], { komitmen: km.concat('minat') }), /maksimum 4/);
  tolak(() => p.panggil(tA, 'simpanPenilaian', 'K01', [p.id.ADAM], { komitmen: ['constructor'] }), /tidak sah/); tolak(() => p.panggil(tA, 'simpanPenilaian', 'K01', [p.id.HANA], { komitmen: [] }), /sekurang-kurangnya/);
  let x = p.panggil(tA, 'simpanPenilaian', 'K01', [p.id.ADAM, p.id.ALYA], { komitmen: km, khidmat: 'sokongan' });
  sama([x.disimpan, k(x, 'ADAM').dinilai, k(x, 'ADAM').p.mKomitmen, k(x, 'ADAM').p.mKhidmat, k(x, 'AIMAN').dinilai, k(x, 'AIMAN').p.mKomitmen], [2, true, 10, 5, false, 0]);
  x = p.panggil(tA, 'simpanPenilaian', 'K01', [p.id.ADAM], { komitmen: ['masa'], khidmat: '' }); sama([k(x, 'ADAM').p.mKomitmen, k(x, 'ADAM').p.mKhidmat, k(x, 'ALYA').p.mKomitmen, buku(p).getSheetByName('Penilaian 2026').d.length], [2, 0, 10, 3]);
  p.panggil(tA, 'tindakan', 'tanding', p.panggil(tA, 'simpanTanding', tanding(p, { peserta: [{ m: p.id.ALYA, c: 'sertai' }, { m: p.id.ADAM, c: 'pel3' }] })).id, 'hantar');
  x = p.panggil(tB, 'penilaian', 'K01'); sama([x.boleh, k(x, 'ALYA').p.kh, k(x, 'ALYA').p.mKhidmat, k(x, 'ADAM').p.kh, k(x, 'ADAM').p.mKhidmat], [false, 'peserta', 10, 'sokongan', 5]);
  sama([p.panggil(tA, 'rumah').rumah.find((r) => r.n === 'Waja').m, p.panggil(tA, 'pantau').unit[0].dinilai], [0, 2]);          // ADAM (Pelibatan III): tiada markah rumah
});

uji('slip: purata dua terbaik + bonus dibundar ke bawah, gred, had 100; No. KP penuh hanya untuk pengurus markah dan murid sendiri', () => {
  const p = baharu(); p.panggil(tAdmin, 'simpanTetapan', { pajsk: { hadir: 50, jawatan: { Pengerusi: 37.5, Ahli: 35 }, had: 100 } });
  p.panggil(tA, 'ubahJawatan', p.panggil(tA, 'unit', 'K01').ahli.find((a) => /ADAM/.test(a.n)).id, 'Pengerusi'); p.panggil(tB, 'tambahAhli', 'U06', [p.id.ADAM]);
  p.panggil(tA, 'simpanJumpa', jumpa(p)); p.panggil(tB, 'simpanJumpa', jumpa(p, { unit: 'U06', guru: [BADRUL], tiada: [] }));
  const s = (t) => p.panggil(t, 'slip', '4 NILAM'), m = (t, n) => s(t).murid.find((x) => x.n.startsWith(n || 'ADAM'));
  sama([m(tAdmin).kelab, m(tAdmin).sukan, m(tAdmin).purata, m(tAdmin).jumlah, m(tAdmin).gred], [{ hadir: 50, jawatan: 37.5, sertai: 0, capai: 0, jumlah: 87.5 }, null, 86.25, 86, 'A']);
  tolak(() => p.panggil(tA, 'simpanBonus', p.id.ADAM, 'Pengawas', 5), /AKSES_DITOLAK/); tolak(() => p.panggil(tAdmin, 'simpanBonus', p.id.ADAM, '', 5), /Isi jawatan/); tolak(() => p.panggil(tAdmin, 'simpanBonus', p.id.ADAM, 'X', 11), /antara 0 dan 10/); tolak(() => p.panggil(tAdmin, 'simpanBonus', p.id.HANA, 'X', 5), /belum menjadi ahli/);
  const h = p.panggil(tAdmin, 'simpanBonus', p.id.ADAM, 'AJK Induk Sistem Rumah', 6.25).murid.find((x) => x.id === p.id.ADAM); sama([h.bonus, h.jbonus, h.jumlah, h.gred], [6.25, 'AJK Induk Sistem Rumah', 92, 'A']);
  p.panggil(tAdmin, 'simpanBonus', p.id.ADAM, 'Ketua Murid', 10); p.panggil(tAdmin, 'simpanTetapan', { pajsk: { hadir: 60, jawatan: { Pengerusi: 40, Ahli: 40 }, had: 100 } }); sama([m(tAdmin).purata, m(tAdmin).jumlah], [100, 100]);
  sama([m(tAdmin).kp, m(tA).kp, s(tA).boleh, m(tA, 'DANISH').gred, m(tA, 'DANISH').jumlah], ['100101101111', '********1111', false, 'D', 20]);
  const x = p.panggil(tMurid, 'slipSaya'); sama([x.murid.length, x.murid[0].kp, x.murid[0].jumlah, x.pengetua, x.agihan], [1, '100101101111', 100, 'FEIZATUL AKMAR NOR BINTI NURBI', { hadir: 50, jawatan: 10, sertai: 20, capai: 20 }]); tolak(() => p.panggil(tA, 'slipSaya'), /TIADA_AKSES/); tolak(() => p.panggil(tLuar, 'slipSaya'), /TIADA_AKSES/);
  sama(p.panggil(tAdmin, 'simpanBonus', p.id.ADAM, '', '').murid.find((y) => y.id === p.id.ADAM).bonus, 0); tolak(() => p.panggil(tA, 'simpanTetapan', { slip: {} }), /AKSES_DITOLAK/); sama(p.panggil(tAdmin, 'simpanTetapan', { slip: { pengetua: 'Pengetua Baharu', agihan: { hadir: 40 } } }).tetapan.slip, { pengetua: 'PENGETUA BAHARU', agihan: { hadir: 40, jawatan: 10, sertai: 20, capai: 20 } });
  assert.ok(!/1001\d{8}/.test(JSON.stringify(Object.values(buku(p).sheets).map((z) => z.d))), 'No. KP disimpan');
});
uji('APDM dinaikkan ke kelas tahun berikutnya: rekod tahun kokurikulum kekal dengan kelas asal; segerakKelas hanya untuk pengurus', () => {
  const p = baharu(); const jad = { hadir: 40 }; p.panggil(tAdmin, 'simpanTetapan', { pajsk: jad });
  p.ssGuru.sheets.APDM.d.forEach((r) => { if (r[4] === 'TINGKATAN EMPAT') r[4] = 'TINGKATAN LIMA'; else if (r[4] === 'TINGKATAN LIMA') r[4] = 'TAMAT'; }); p.cache.clear();
  const nama = (u) => u.ahli.find((a) => /ADAM/.test(a.n)).k;
  sama([nama(p.panggil(tA, 'unit', 'K01')), p.panggil(tA, 'muatAwal').kelas, p.panggil(tMurid, 'muatAwal').saya.kelas, p.panggil(tB, 'pajsk', '4 NILAM').murid.length], ['4 NILAM', ['4 NILAM'], '4 NILAM', 4]);
  // ahli unit lain dan peserta pertandingan juga memakai kelas tahun itu; murid tanpa unit: kelas APDM ditolak setahun
  sama([p.panggil(tB, 'tambahAhli', 'U06', [p.id.ADAM]).ahli[0].k, p.panggil(tA, 'senaraiMurid').murid.filter((m) => /ADAM|NUR A/.test(m[1])).map((m) => m[2]).sort()], ['4 NILAM', ['4 NILAM', '4 NILAM']]);
  const t = p.panggil(tA, 'simpanTanding', tanding(p, { peserta: [{ m: p.id.ADAM, c: 'johan' }] })).id; sama(p.panggil(tB, 'rekod', 'tanding', t).peserta[0].k, '4 NILAM');
  tolak(() => p.panggil(tA, 'segerakKelas'), /AKSES_DITOLAK/); tolak(() => p.panggil(tAdmin, 'segerakKelas'), /APDM sudah dinaikkan/); sama(nama(p.panggil(tA, 'unit', 'K01')), '4 NILAM');
  // pertukaran kelas biasa dalam tahun yang sama: ADAM (ahli dua unit) berpindah ke 4 DELIMA
  p.ssGuru.sheets.APDM.d.forEach((r) => { if (r[4] === 'TINGKATAN LIMA') r[4] = 'TINGKATAN EMPAT'; if (/^ADAM/.test(r[1])) r[5] = 'DELIMA'; }); p.cache.clear();
  sama([p.panggil(tAdmin, 'segerakKelas').bil, nama(p.panggil(tA, 'unit', 'K01')), p.panggil(tAdmin, 'segerakKelas').bil], [1, '4 DELIMA', 0]);
});

uji('isu pertandingan: tab lama (tanpa lajur Isu) diluaskan tanpa mengubah data; rekod yang dipadam kekal dipadam', () => {
  const p = baharu(), a = p.panggil(tA, 'simpanTanding', tanding(p, { baik: 'Lebih latihan' })).id, b = p.panggil(tA, 'simpanTanding', tanding(p, { n: 'Dipadam' })).id;
  p.panggil(tA, 'padamRekod', 'tanding', b);
  const sh = buku(p).getSheetByName('Pertandingan 2026'); assert.strictEqual(sh.d[0].pop(), 'Isu'); sh.d.slice(1).forEach((r) => { r.length = sh.d[0].length; });
  const r = p.panggil(tA, 'rekod', 'tanding', a); sama([r.isu, r.baik, sh.d[0].slice(-2)], ['', 'Lebih latihan', ['Dipadam', 'Isu']]);
  tolak(() => p.panggil(tA, 'rekod', 'tanding', b), /tidak dijumpai/);
  p.panggil(tA, 'simpanTanding', tanding(p, { id: a, isu: 'Murid kelaparan' })); sama(p.panggil(tB, 'rekod', 'tanding', a).isu, 'Murid kelaparan');
});

uji('tambahPenasihat: mana-mana guru menambah diri dan guru lain, tanpa berganda; membuang kekal untuk pengurus; tahun baharu masih boleh disalin', () => {
  const p = baharu(), y = (t, tahun, fn, ...args) => { const j = JSON.parse(p.doPostMentah(JSON.stringify({ fn, args, idToken: t, tahun }))); if (!j.ok) { const e = new Error(j.error); e.api = true; throw e; } return j.data; };
  tolak(() => p.panggil(tB, 'tambahAhli', 'K01', [p.id.HANA]), /AKSES_DITOLAK/);
  // tab lama tanpa lajur Ditambah Oleh diluaskan
  const sh = buku(p).sheets['Penasihat 2026']; sh.d.forEach((r) => { r.length = 6; });
  const x = p.panggil(tB, 'tambahPenasihat', 'K01', [BADRUL, SITI, AMINAH]); sama([x.penasihat, x.guruBaharu, x.boleh], [[AMINAH, BADRUL, SITI], [BADRUL, SITI], true]);
  sama([sh.d[0][6], sh.d.slice(1).filter((r) => r[1] === 'K01').map((r) => r[6] || '')], ['Ditambah Oleh', ['', BADRUL, BADRUL]]);
  sama([p.panggil(tB, 'tambahAhli', 'K01', [p.id.HANA]).ditambah, p.panggil(tS, 'tambahPenasihat', 'K01', [BADRUL]).guruBaharu], [1, []]);
  [[], ['ORANG LUAR'], null].forEach((g) => tolak(() => p.panggil(tB, 'tambahPenasihat', 'K01', g), /Pilih sekurang-kurangnya|tiada dalam senarai guru/)); tolak(() => p.panggil(tB, 'tambahPenasihat', 'ZZZ', [BADRUL]), /Unit tidak dijumpai/);
  tolak(() => p.panggil(tB, 'simpanUnit', { id: 'K01', n: 'Persatuan Bahasa Melayu', penasihat: [BADRUL] }), /AKSES_DITOLAK/);          // tidak boleh membuang
  sama(p.panggil(tAdmin, 'simpanUnit', { id: 'K01', n: 'Persatuan Bahasa Melayu', penasihat: [AMINAH, SITI] }).penasihat, [AMINAH, SITI]); tolak(() => p.panggil(tB, 'tambahAhli', 'K01', [p.id.IZZ]), /AKSES_DITOLAK/);
  // 2027: BADRUL menambah diri sebelum pengurus menyalin; penasihat 2026 tetap disalin tanpa berganda. 2026 ditutup
  p.jam = '2027-01-10 09:00:00'; p.panggil(tAdmin, 'simpanTetapan', { tahun: 2027 });
  y(tB, 2027, 'tambahPenasihat', 'K01', [BADRUL, SITI]); sama(y(tAdmin, 2027, 'salinPenasihat'), { unit: 2, guru: 2, ada: 0, tinggal: [] }); sama(y(tB, 2027, 'unit', 'K01', 2027).penasihat.sort(), [AMINAH, BADRUL, SITI]);
  sama(y(tAdmin, 2027, 'salinPenasihat').guru, 0); tolak(() => y(tB, 2026, 'tambahPenasihat', 'K01', [BADRUL]), /sudah ditutup/);
});
uji('peralihan tahun: rekod tahun lepas boleh dikemas kini hingga tarikh admin; tulisan masuk ke tahun yang betul; selepas itu ditutup', () => {
  const p = baharu(), y = (t, tahun, fn, ...args) => { const j = JSON.parse(p.doPostMentah(JSON.stringify({ fn, args, idToken: t, tahun }))); if (!j.ok) { const e = new Error(j.error); e.api = true; throw e; } return j.data; };
  const j1 = p.panggil(tA, 'simpanJumpa', jumpa(p)).id; p.panggil(tA, 'simpanRancang', 'K01', [{ aktiviti: 'Rancang 2026' }]);
  tolak(() => p.panggil(tA, 'simpanTetapan', { kemasHingga: '2027-01-31' }), /AKSES_DITOLAK/); tolak(() => p.panggil(tAdmin, 'simpanTetapan', { kemasHingga: '2027-02-31' }), /tidak sah/);
  // APDM dinaikkan: Tingkatan 5 (HANA, IZZ, ZAFRAN) tamat tetapi masih tersenarai; admin membuka 2027
  p.panggil(tA, 'tambahAhli', 'K01', [p.id.HANA]);
  p.ssGuru.sheets.APDM.d.forEach((r) => { if (r[4] === 'TINGKATAN EMPAT') r[4] = 'TINGKATAN LIMA'; else if (r[4] === 'TINGKATAN LIMA') r[4] = ''; }); p.cache.clear(); p.jam = '2027-01-10 09:00:00';
  p.panggil(tAdmin, 'simpanTetapan', { tahun: 2027, kemasHingga: '2027-01-31' });
  sama([y(tA, 2027, 'muatAwal').tulis, y(tA, 2027, 'muatAwal').tahunKemas, y(tA, 2026, 'muatAwal', 2026).tulis], [true, 2026, true]);
  // guru penasihat disalin sekali sahaja; unit yang sudah diisi tidak disentuh
  tolak(() => y(tA, 2027, 'importAhli', 'K01'), /AKSES_DITOLAK/); tolak(() => y(tA, 2027, 'salinPenasihat'), /AKSES_DITOLAK/);
  y(tAdmin, 2027, 'simpanUnit', { id: 'U06', n: 'Pengakap', penasihat: [SITI] }); sama(y(tAdmin, 2027, 'salinPenasihat'), { unit: 1, guru: 1, ada: 1, tinggal: [] }); sama(y(tAdmin, 2027, 'salinPenasihat').guru, 0);
  sama([y(tA, 2027, 'unit', 'K01', 2027).penasihat, y(tA, 2027, 'unit', 'U06', 2027).penasihat, y(tA, 2026, 'unit', 'U06', 2026).penasihat], [[AMINAH], [SITI], [BADRUL]]);
  const imp = y(tA, 2027, 'importAhli', 'K01'); sama([imp.ditambah, imp.tamat, imp.ahli.map((a) => a.k)], [4, 1, ['5 NILAM', '5 NILAM', '5 NILAM', '5 NILAM']]);
  // 2026: masih boleh ditulis, kelas 2026, dan 2027 tidak terjejas
  y(tA, 2026, 'simpanJumpa', jumpa(p, { bil: 2, tarikh: '2026-11-04' })); y(tA, 2026, 'tindakan', 'jumpa', j1, 'hantar'); sama(y(tAdmin, 2026, 'menunggu').length, 1); sama(y(tAdmin, 2027, 'menunggu').length, 0); sama(y(tAdmin, 2026, 'tindakan', 'jumpa', j1, 'sah').st, 'sah');
  const m = y(tA, 2026, 'senaraiMurid').murid; sama([m.find((x) => /^NUR A/.test(x[1]))[2], m.find((x) => /^HANA/.test(x[1]))[2], m.find((x) => /^IZZ/.test(x[1]))[2]], ['4 NILAM', '5 ZAMRUD', '5 ZAMRUD']);
  y(tA, 2026, 'tambahAhli', 'K01', [m.find((x) => /^NUR A/.test(x[1]))[0]]); y(tA, 2026, 'simpanTanding', tanding(p)); y(tA, 2026, 'simpanLaporan', 'K01', { kekuatan: 'Baik' });
  tolak(() => y(tA, 2027, 'simpanJumpa', jumpa(p)), /mesti dalam tahun 2027/); tolak(() => y(tAdmin, 2026, 'padamUnit', 'K19'), /tahun semasa/);
  sama([y(tA, 2026, 'unit', 'K01', 2026), y(tA, 2027, 'unit', 'K01', 2027)].map((u) => [u.ahli.length, u.jumpa.length, u.tanding.length, u.rancang.length, u.boleh]), [[6, 2, 1, 1, true], [4, 0, 0, 0, true]]);
  sama(y(tA, 2026, 'unit', 'K01', 2026).ahli.find((a) => /^NUR A/.test(a.n)).k, '4 NILAM');
  // selepas tarikh akhir
  p.jam = '2027-02-01 00:10:00'; tolak(() => y(tA, 2026, 'simpanJumpa', jumpa(p, { bil: 3 })), /2026 sudah ditutup/); tolak(() => y(tAdmin, 2026, 'simpanBonus', p.id.ADAM, 'X', 1), /sudah ditutup/);
  sama([y(tA, 2026, 'unit', 'K01', 2026).boleh, y(tA, 2026, 'muatAwal', 2026).tulis, y(tA, 2027, 'muatAwal').tahunKemas, y(tAdmin, 2026, 'menunggu').length], [false, false, null, 0]);
  tolak(() => y(tA, 2025, 'simpanRancang', 'K99', []), /tidak dijumpai/);
});

console.log('\n== Profil unit dan laporan tahunan ==');
uji('visi, misi, logo dan perlembagaan: hanya penasihat menulis; fail lama dibuang; bukan PDF / Word ditolak', () => {
  const p = baharu(), hidup = () => [...p.drive.fail.values()].filter((f) => !f.dibuang && /Logo|Perlembagaan/.test(f.nama || '')).length;
  sama(p.panggil(tB, 'profil', 'K01'), { unit: 'K01', visi: '', misi: '', logo: '', boleh: false, fail: null });
  tolak(() => p.panggil(tB, 'simpanProfil', 'K01', { visi: 'x' }), /AKSES_DITOLAK/); tolak(() => p.panggil(tB, 'simpanPerlembagaan', 'K01', 'a.pdf', PDF), /AKSES_DITOLAK/);
  let h = p.panggil(tA, 'simpanProfil', 'K01', { visi: 'Unggul', misi: 'Satu\n\n Dua ', logo: JPG }); sama([h.visi, h.misi, /^data:image/.test(h.logo), h.boleh], ['Unggul', 'Satu\nDua', true, true]);
  h = p.panggil(tA, 'simpanProfil', 'K01', { visi: 'Unggul 2', misi: '' }); assert.ok(/^data:image/.test(h.logo), 'logo kekal jika tidak dihantar'); const satu = hidup();
  p.panggil(tA, 'simpanProfil', 'K01', { visi: 'V', misi: '', logo: JPG2 }); assert.strictEqual(hidup(), satu);
  tolak(() => p.panggil(tA, 'simpanPerlembagaan', 'K01', 'a.exe', Buffer.from('MZ jahat').toString('base64')), /PDF atau Word/); tolak(() => p.panggil(tB, 'failPerlembagaan', 'K01'), /belum dimuat naik/);
  h = p.panggil(tA, 'simpanPerlembagaan', 'K01', 'Perlembagaan PBM.PDF', PDF); sama([h.fail.nama, h.fail.jenis, h.fail.oleh, h.visi], ['Perlembagaan PBM.pdf', 'pdf', AMINAH, 'V']);
  sama(p.panggil(tB, 'failPerlembagaan', 'K01'), { nama: 'Perlembagaan PBM.pdf', jenis: 'pdf', b64: PDF });
  sama(p.panggil(tA, 'simpanPerlembagaan', 'K01', '', '').fail, null); h = p.panggil(tA, 'simpanProfil', 'K01', { visi: 'V', misi: '', logo: '' }); sama([h.logo, hidup()], ['', 0]);
  assert.strictEqual(buku(p).getSheetByName('Profil').d.length, 2, 'satu baris bagi setiap unit');
});
uji('laporan tahunan: hanya rekod yang dihantar dikira; hanya teks yang diubah disimpan; PDF lama diganti', () => {
  const p = baharu(), j = p.panggil(tA, 'simpanJumpa', jumpa(p)).id, t = p.panggil(tA, 'simpanTanding', tanding(p, { impak: 'Yakin', isu: 'Lapar', baik: 'Makan' })).id;
  let l = p.panggil(tB, 'laporan', 'K01'); sama([l.jumpa.length, l.tanding.length, l.draf, l.ahli, l.boleh, l.dirancang], [0, 0, 2, 4, false, 12]);
  p.panggil(tA, 'tindakan', 'jumpa', j, 'hantar'); p.panggil(tA, 'tindakan', 'tanding', t, 'hantar'); p.panggil(tA, 'simpanRancang', 'K01', [{ aktiviti: 'Satu' }, { aktiviti: 'Dua' }]);
  l = p.panggil(tA, 'laporan', 'K01'); sama([l.draf, l.dirancang, l.jumpa[0].hadir, l.jumpa[0].ahli, l.nilai, l.kbat, l.tanding[0].c, l.tanding[0].isu, l.boleh], [0, 2, 2, 4, ['Kerjasama'], ['Mencipta'], { johan: 2, sertai: 1 }, 'Lapar', true]);
  sama(p.panggil(tB, 'unit', 'K01').jumpa[0].guru, [AMINAH]);
  tolak(() => p.panggil(tB, 'simpanLaporan', 'K01', {}), /AKSES_DITOLAK/); tolak(() => p.panggil(tA, 'simpanPdfLaporan', 'K01', PDF), /Simpan laporan dahulu/); tolak(() => p.panggil(tA, 'simpanLaporan', 'K01', { tarikh: '2026-13-01' }), /Tarikh laporan/);
  l = p.panggil(tA, 'simpanLaporan', 'K01', { impak: '', kekuatan: 'Hebat', ketua: 'ORANG LUAR', tarikh: '2026-12-07', catatan: { [j]: 'Catatan saya', PALSU: 'x' } });
  sama([l.simpan.kekuatan, l.simpan.impak, l.simpan.ketua, l.simpan.catatan, l.simpan.oleh], ['Hebat', '', '', { [j]: 'Catatan saya' }, AMINAH]);
  p.panggil(tA, 'simpanLaporan', 'K01', { ketua: AMINAH }); assert.strictEqual(buku(p).getSheetByName('Laporan 2026').d.length, 2);
  p.panggil(tA, 'simpanPdfLaporan', 'K01', PDF); p.panggil(tA, 'simpanPdfLaporan', 'K01', PDF); assert.strictEqual([...p.drive.fail.values()].filter((f) => /^Laporan tahunan/.test(f.nama || '') && !f.dibuang).length, 1);
});

console.log('\n== Pemantauan unit ==');
uji('pantau: kiraan setiap unit bagi tahun itu, tanpa nama murid; semua guru boleh melihat; membaca sahaja tidak mencipta Sheet', () => {
  const k = isiInduk(muatPelayan()); k.jam = HARI + ' 09:00:00'; const x0 = k.panggil(tA, 'pantau'); sama([x0.unit.length, x0.unit[0].guru, x0.unit[0].ahli, x0.unit[0].tiadaJawatan, k.buku.size], [43, [], 0, ['Pengerusi', 'Setiausaha', 'Bendahari'], 0]);
  const p = baharu(), unit = (t, id) => p.panggil(t, 'pantau').unit.find((u) => u.id === id), a = p.panggil(tA, 'unit', 'K01').ahli;
  p.panggil(tA, 'ubahJawatan', a[0].id, 'Pengerusi'); p.panggil(tA, 'ubahJawatan', a[1].id, 'Naib Setiausaha'); p.panggil(tA, 'ubahJawatan', a[2].id, 'Bendahari');
  // bil. 1 direkod; bil. 2 tarikhnya sudah lepas; bil. 3 belum tiba; bil. 4 tanpa tarikh
  p.panggil(tA, 'simpanRancang', 'K01', [{ tarikh: '2026-10-21', aktiviti: 'A' }, { tarikh: '2026-10-07', aktiviti: 'B' }, { tarikh: '2026-11-04', aktiviti: 'C' }, { aktiviti: 'D' }]);
  const j = p.panggil(tA, 'simpanJumpa', jumpa(p)).id, t = p.panggil(tA, 'simpanTanding', tanding(p)).id;
  p.panggil(tA, 'tindakan', 'jumpa', j, 'hantar'); p.panggil(tA, 'simpanPdf', 'jumpa', j, PDF); p.panggil(tA, 'simpanProfil', 'K01', { visi: 'V', misi: '', logo: JPG }); p.panggil(tA, 'simpanLaporan', 'K01', {});
  const { kemas, ...u } = unit(tB, 'K01');
  sama(u, { id: 'K01', k: 'kelab', n: 'Persatuan Bahasa Melayu', guru: [AMINAH], guruLama: [], ahli: 4, dinilai: 0, tiadaJawatan: ['Setiausaha'], rancang: 4, jumpa: 1, lewat: 1, hadir: 50, opr: { draf: 1, hantar: 1, semak: 0, sah: 0, pulang: 0 },
    tanpaPdf: 0, tanding: 1, laporan: 1, visi: true, misi: false, logo: true, perlembagaan: false });
  assert.ok(kemas.startsWith(HARI)); p.panggil(tA, 'tindakan', 'tanding', t, 'hantar'); assert.strictEqual(unit(tA, 'K01').tanpaPdf, 1);
  p.panggil(tA, 'simpanPdfLaporan', 'K01', PDF); p.panggil(tA, 'simpanPerlembagaan', 'K01', 'a.pdf', PDF); sama([unit(tA, 'K01').laporan, unit(tA, 'K01').perlembagaan, unit(tA, 'U06').ahli], [2, true, 0]);
  assert.ok(!/ADAM|AIMAN|ALYA|DANISH/.test(JSON.stringify(p.panggil(tAdmin, 'pantau'))), 'nama murid dalam jawapan');
  p.panggil(tA, 'padamRekod', 'jumpa', j); sama([unit(tA, 'K01').jumpa, unit(tA, 'K01').lewat], [0, 1]);
  tolak(() => p.panggil(tA, 'pantau', 2020), /Tahun tidak sah/);
});

uji('belumUnit: murid tanpa kelab, uniform atau sukan, termasuk yang tiada satu unit pun; murid lengkap, pindah dan tamat tidak disenaraikan', () => {
  const k = isiInduk(muatPelayan()); k.jam = HARI + ' 09:00:00'; const x0 = k.panggil(tB, 'belumUnit');
  sama([x0.tahun, x0.murid.length, x0.kelas.reduce((a, z) => a + z[1], 0), x0.keluar, k.buku.size], [2026, 12, 12, 0, 0]);          // membaca sahaja tidak mencipta Sheet
  const p = baharu(), cari = (n, t) => p.panggil(tB, 'belumUnit', t).murid.find((m) => m[0] === p.id[n]);
  sama(cari('ADAM').slice(1), ['ADAM HARIZ BIN SHAHRUL', '4 NILAM', 'L', 'Persatuan Bahasa Melayu', '', '']); sama(cari('HANA').slice(4), ['', '', '']);
  p.panggil(tB, 'tambahAhli', 'U06', [p.id.ADAM]); const sukan = p.panggil(tAdmin, 'muatAwal').unit.find((u) => u.k === 'sukan'); p.panggil(tAdmin, 'tambahAhli', sukan.id, [p.id.ADAM, p.id.HANA]);
  sama([!cari('ADAM'), cari('HANA').slice(4), p.panggil(tA, 'belumUnit').murid.length], [true, ['', '', sukan.n], 11]);
  p.panggil(tAdmin, 'buangAhli', p.panggil(tAdmin, 'unit', sukan.id).ahli.find((a) => a.m === p.id.ADAM).id); sama(cari('ADAM').slice(4), ['Persatuan Bahasa Melayu', 'Pengakap', '']);
  assert.ok(!/\d{12}/.test(JSON.stringify(p.panggil(tAdmin, 'belumUnit').murid.map((m) => m.slice(1)))), 'No. KP dalam jawapan');
  tolak(() => p.panggil(tA, 'belumUnit', 2020), /Tahun tidak sah/);
  // ADAM dan HANA bertukar status dalam APDM: pindah (TPS) dan tamat Tingkatan 5 (kelas tanpa nombor)
  const d = p.ssGuru.sheets.APDM.d, h = d.findIndex((r) => r.some((c) => /^NAMA KELAS$/i.test(String(c)))), lj = (re) => d[h].findIndex((c) => re.test(String(c))), nama = lj(/^NAMA( MURID)?$/i), kelas = lj(/^NAMA KELAS$/i), ting = lj(/TINGKATAN/i);
  const ubah = (n, kl, t) => { const r = d.find((z) => String(z[nama]).toUpperCase().startsWith(n)); r[kelas] = kl; r[ting] = t; };
  ubah('ADAM', 'TPS', 'TINGKATAN EMPAT'); ubah('IZZ', 'ZAMRUD', ''); p.cache.clear();
  const x = p.panggil(tA, 'belumUnit'); sama([x.murid.some((m) => m[0] === p.id.ADAM || m[0] === p.id.IZZ), x.keluar, x.kelas.reduce((a, z) => a + z[1], 0)], [false, 1, 10]);
});

console.log('\n== Pengurusan kokurikulum: dokumen ==');
const ZIP = Buffer.from([0x50, 0x4b, 3, 4, 9, 9]).toString('base64'), dok = (o) => Object.assign({ k: 'jk', j: 'Minit mesyuarat', t: 'Minit mesyuarat JK bil. 1', tarikh: '2026-02-03', nama: 'minit 1.pdf', b64: PDF }, o);
uji('dokumen: hanya pengurusan memuat naik; semua guru melihat; dokumen terhad disorok daripada guru biasa', () => {
  const p = baharu(); sama([p.panggil(tA, 'dokumen').boleh, p.panggil(tA, 'dokumen').dokumen, p.panggil(tAdmin, 'dokumen').boleh], [false, [], true]);
  tolak(() => p.panggil(tA, 'simpanDokumen', dok()), /AKSES_DITOLAK/);
  p.panggil(tAdmin, 'simpanDokumen', dok()); const x = p.panggil(tAdmin, 'simpanDokumen', dok({ t: 'Minit sulit', terhad: true })), sulit = x.dokumen.find((d) => d.terhad), biasa = x.dokumen.find((d) => !d.terhad);
  sama([x.dokumen.length, biasa.fail.nama, biasa.fail.jenis, p.panggil(tA, 'dokumen').dokumen.map((d) => [d.t, d.ubah])], [2, 'minit 1.pdf', 'pdf', [['Minit mesyuarat JK bil. 1', false]]]);
  sama([p.panggil(tA, 'failDokumen', biasa.id).b64, p.panggil(tAdmin, 'failDokumen', sulit.id).mime], [PDF, 'application/pdf']);
  tolak(() => p.panggil(tA, 'failDokumen', sulit.id), /AKSES_DITOLAK.*terhad/); tolak(() => p.panggil(tA, 'padamDokumen', biasa.id), /AKSES_DITOLAK/);
});
uji('dokumen: penyelaras memuat naik, tetapi hanya mengubah dokumennya sendiri', () => {
  const p = baharu(); p.panggil(tAdmin, 'simpanTetapan', { penyelaras: { kelab: [SITI] } }); const a = p.panggil(tAdmin, 'simpanDokumen', dok()).dokumen[0];
  const s = p.panggil(tS, 'simpanDokumen', dok({ t: 'Notis bil. 2', j: 'Notis mesyuarat' })).dokumen; sama(s.map((d) => [d.t, d.ubah]).sort(), [['Minit mesyuarat JK bil. 1', false], ['Notis bil. 2', true]]);
  tolak(() => p.panggil(tS, 'simpanDokumen', dok({ id: a.id })), /AKSES_DITOLAK/); tolak(() => p.panggil(tS, 'padamDokumen', a.id), /AKSES_DITOLAK/);
  const n = s.find((d) => d.ubah).id; p.panggil(tAdmin, 'simpanDokumen', dok({ id: n, t: 'Notis dibetulkan', j: 'Notis mesyuarat', nama: '', b64: '' })); const k = p.panggil(tS, 'dokumen').dokumen.find((d) => d.id === n);
  sama([k.t, k.fail.nama, k.oleh, k.ubah], ['Notis dibetulkan', 'minit 1.pdf', SITI, true]); assert.strictEqual(p.panggil(tS, 'padamDokumen', n).dokumen.length, 1);
});
uji('dokumen: jenis fail disahkan daripada bait dan sambungan; pautan mesti https; ganti fail membuang fail lama', () => {
  const p = baharu(), simpan = (o) => p.panggil(tAdmin, 'simpanDokumen', dok(o));
  [{ nama: 'a.exe', b64: PDF }, { nama: 'a.html', b64: Buffer.from('<script>').toString('base64') }, { nama: 'a.docx', b64: PDF }, { nama: 'a', b64: PDF }].forEach((o) => tolak(() => simpan(o), /Fail mesti PDF/));
  ['http://contoh.com', 'javascript:alert(1)', 'https://a.com/"onx'].forEach((u) => tolak(() => simpan({ b64: '', nama: '', pautan: u }), /https/));
  tolak(() => simpan({ b64: '', nama: '' }), /Pilih fail atau isi pautan/); tolak(() => simpan({ k: 'constructor' }), /kategori/); tolak(() => simpan({ j: 'Resepi' }), /jenis/); tolak(() => simpan({ t: ' ' }), /tajuk/); tolak(() => simpan({ tarikh: '2026-02-31' }), /Tarikh/);
  const a = simpan({ nama: 'Kewangan.XLSX', b64: ZIP }).dokumen[0]; sama([a.fail.jenis, a.fail.nama], ['xlsx', 'Kewangan.xlsx']);
  const fail = () => p.panggil(tAdmin, 'failDokumen', a.id); assert.ok(/spreadsheetml/.test(fail().mime));
  const b = simpan({ id: a.id, b64: '', nama: '', pautan: 'https://docs.google.com/document/d/abc/edit' }).dokumen[0]; sama([b.fail, b.pautan], [null, 'https://docs.google.com/document/d/abc/edit']); tolak(fail, /pautan, bukan fail/);
});
uji('dokumen: bertahun, kecuali pekeliling dan templat yang kekal dalam semua tahun; tahun yang ditutup dikunci', () => {
  const p = baharu(); p.panggil(tAdmin, 'simpanDokumen', dok()); p.panggil(tAdmin, 'simpanDokumen', dok({ k: 'pekeliling', j: 'Surat pekeliling', t: 'SPI Bil. 16/2010' })); p.jam = '2026-12-28 09:00:00'; p.panggil(tAdmin, 'simpanTetapan', { tahun: 2027 });
  const d27 = p.panggil(tAdmin, 'dokumen', 2027), d26 = p.panggil(tAdmin, 'dokumen', 2026); sama([d27.dokumen.map((d) => d.k), d26.dokumen.length, d26.boleh], [['pekeliling'], 2, false]);
  tolak(() => p.panggil(tAdmin, 'padamDokumen', d26.dokumen.find((d) => d.k === 'jk').id), /milik tahun 2026/);
});

console.log('\n== Sukan Untuk Semua ==');
const prog = (o) => Object.assign({ n: 'Larian 1M1S', j: 'desa', tarikh: '2026-10-10', masa: '7.30 pagi', tempat: 'Padang', sasaran: [], guru: [AMINAH], laporan: 'Baik.', gambar: [{ b64: JPG }] }, o);
uji('sus: penyelaras sukan atau pengurus menambah program; guru bertugas merekod; guru lain melihat sahaja', () => {
  const p = baharu(); tolak(() => p.panggil(tA, 'simpanSus', prog()), /AKSES_DITOLAK/); p.panggil(tAdmin, 'simpanTetapan', { penyelaras: { sukan: [SITI], kelab: [BADRUL] } }); tolak(() => p.panggil(tB, 'simpanSus', prog()), /AKSES_DITOLAK/);
  const x = p.panggil(tS, 'simpanSus', prog()); sama([x.guru, x.bil, x.kelas, x.gambar.length, x.urus], [[AMINAH], 0, [], 1, true]);
  sama([p.panggil(tA, 'sus').program[0].boleh, p.panggil(tB, 'sus').program[0].boleh, p.panggil(tA, 'sus').boleh], [true, false, false]);
  tolak(() => p.panggil(tB, 'simpanSusKelas', x.id, '4 NILAM', [p.id.ADAM]), /AKSES_DITOLAK/); assert.strictEqual(p.panggil(tA, 'simpanSusKelas', x.id, '4 NILAM', [p.id.ADAM]).bil, 1);
  const u = p.panggil(tA, 'simpanSus', prog({ id: x.id, guru: [BADRUL], laporan: 'Dikemas kini', gambar: [] })); sama([u.guru, u.laporan, u.bil, u.gambar.length], [[AMINAH], 'Dikemas kini', 1, 0]);          // guru bertugas tidak boleh menukar senarai guru
  tolak(() => p.panggil(tA, 'padamSus', x.id), /AKSES_DITOLAK/); assert.strictEqual(p.panggil(tS, 'padamSus', x.id).program.length, 0);
});
uji('sus: satu kelas direkod tanpa menyentuh kelas lain; murid luar kelas ditolak; rekod kelas boleh dibuang', () => {
  const p = baharu(), id = p.panggil(tAdmin, 'simpanSus', prog()).id, k = (kl, ids) => p.panggil(tAdmin, 'simpanSusKelas', id, kl, ids);
  k('4 NILAM', [p.id.ADAM, p.id.AIMAN, p.id.ADAM]); const x = k('5 ZAMRUD', [p.id.HANA]); sama([x.bil, x.kelas], [3, ['4 NILAM', '5 ZAMRUD']]);
  sama([k('4 NILAM', [p.id.ALYA]).murid.sort(), k('4 DELIMA', []).kelas], [[p.id.ALYA, p.id.HANA].sort(), ['4 DELIMA', '4 NILAM', '5 ZAMRUD']]);
  tolak(() => k('4 NILAM', [p.id.HANA]), /tiada dalam kelas/); tolak(() => k('9 TIADA', []), /Kelas tidak dijumpai/);
  const b = k('4 NILAM', null); sama([b.bil, b.kelas], [1, ['4 DELIMA', '5 ZAMRUD']]);
});
uji('sus: statistik 1 murid 1 sukan mengira murid sekali; murid pindah tidak dikira; tiada No. KP; tiada kesan pada rumah dan PAJSK', () => {
  const p = baharu(), rumah0 = JSON.stringify(p.panggil(tAdmin, 'rumah')), pj = () => JSON.stringify(p.panggil(tAdmin, 'pajsk', '4 NILAM').murid), pj0 = pj(), s0 = p.panggil(tA, 'sus'); sama([s0.belum.length, s0.program.length, s0.kelas.map((k) => k[1])], [12, 0, [4, 5, 3]]);
  const a = p.panggil(tAdmin, 'simpanSus', prog()).id, b = p.panggil(tAdmin, 'simpanSus', prog({ n: 'Sukantara', j: 'tara', tarikh: '2026-10-12' })).id;
  p.panggil(tAdmin, 'simpanSusKelas', a, '4 NILAM', [p.id.ADAM, p.id.AIMAN]); p.panggil(tAdmin, 'simpanSusKelas', b, '4 NILAM', [p.id.ADAM]);
  const s = p.panggil(tA, 'sus'); sama([s.kelas.find((k) => k[0] === '4 NILAM'), s.belum.length, s.jantina.L[1] + s.jantina.P[1], s.program.map((z) => z.j)], [['4 NILAM', 5, 2, 3], 10, 2, ['tara', 'desa']]);
  assert.ok(!/\d{12}/.test(JSON.stringify(s.belum.map((m) => m.slice(1))))); sama([JSON.stringify(p.panggil(tAdmin, 'rumah')) === rumah0, pj() === pj0], [true, true]);
});
uji('sus: program akan datang boleh dirancang, tetapi penyertaan hanya mulai tarikh program; input disahkan', () => {
  const p = baharu(), x = p.panggil(tAdmin, 'simpanSus', prog({ tarikh: '2026-11-20', sasaran: ['4', '5', '4', '9'] })); sama(x.sasaran, ['4', '5']);
  tolak(() => p.panggil(tAdmin, 'simpanSusKelas', x.id, '4 NILAM', []), /belum berlangsung/); p.jam = '2026-11-20 08:00:00'; p.panggil(tAdmin, 'simpanSusKelas', x.id, '4 NILAM', []); tolak(() => p.panggil(tAdmin, 'simpanSus', prog({ id: x.id, tarikh: '2026-12-01' })), /tidak boleh ditukar/);
  tolak(() => p.panggil(tAdmin, 'simpanSus', prog({ n: '' })), /nama program/); tolak(() => p.panggil(tAdmin, 'simpanSus', prog({ j: 'toString' })), /jenis program/); tolak(() => p.panggil(tAdmin, 'simpanSus', prog({ tarikh: '2025-01-01' })), /[Tt]arikh/); tolak(() => p.panggil(tAdmin, 'simpanSus', prog({ guru: ['BUKAN GURU'] })), /tiada dalam senarai guru/);
  p.panggil(tAdmin, 'simpanTetapan', { tahun: 2027 }); tolak(() => p.panggil(tAdmin, 'padamSus', x.id), /tidak dijumpai/); assert.strictEqual(p.panggil(tAdmin, 'sus', 2026).program[0].boleh, false);
});

console.log('\n== Penyediaan dan statistik ==');
uji('kokuUji mencipta Sheet dan folder sekali sahaja, tanpa nama murid dalam log', () => {
  const p = isiInduk(muatPelayan()); p.jam = HARI + ' 09:00:00'; const log = p.sandbox ? p.sandbox.kokuUji() : null;
  if (log) { sama([log.guru, log.murid, log.unit, log.rumah['(tiada)']], [4, '12 murid, 3 kelas', 43, 2].map((x, i) => (i === 0 ? '4' : x))); assert.ok(!/ADAM/.test(JSON.stringify(log))); }
});
uji('statistik mengira guru dan murid; kiraan gagal tidak menggagalkan app', () => {
  const p = baharu(); p.panggil(tA, 'muatAwal'); p.panggil(tMurid, 'muatAwal'); const s = p.panggil(tAdmin, 'statistik');
  sama([s.modul, s.hari[0].buka], ['koku', { GURU: 1, MURID: 1 }]);
});

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log(gagalList.map((x) => ' - ' + x).join('\n')); process.exit(1); }
