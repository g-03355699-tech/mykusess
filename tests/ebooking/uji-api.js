/* Ujian API e-Booking (apps-script/ebooking/Ebooking.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/ebooking/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiData, tokenUji, KEPALA, TAB } = require('./mock-gas');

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
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const HAMIDAH = 'g-10000001@moe-dl.edu.my', HAZLIZA = 'hazliza@kusess.edu.my', SALIZA = 'g-10000003@moe-dl.edu.my', KAMAL = 'g-10000004@moe-dl.edu.my';
const LUAR = 'g-99999999@moe-dl.edu.my', MURID = 'm-1234567@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const KOMP1 = 'MAKMAL KOMPUTER 1';
/** Borang lalai: Hamidah, Bilik Bahasa, Isnin 16 Nov 2026, 09:00–10:00. */
const borang = (lain) => Object.assign({ bilik: 'BILIK BAHASA', tarikh: '2026-11-16', mula: '09:00', tamat: '10:00', tingkatan: '4', kelas: 'NILAM',
  subjek: 'FIZIK', tujuan: 'KELAS FORMAL PDPC', nota: '' }, lain || {});
const tab = (p) => p.ss.sheets[TAB];
const barisAkhir = (p) => tab(p).d[tab(p).d.length - 1];
/** Pelayan baharu: jam pelayan Isnin 16 Nov 2026, 10:00 pagi. */
function baharu(optsData, optsPelayan) {
  const p = muatPelayan(optsPelayan); isiData(p, optsData); p.jam = '2026-11-16 10:00:00';
  return p;
}
const idIkut = (p, token, keyId) => p.panggil(token, 'senarai', '2025-11-01', '2026-11-30').rekod.find((r) => r.id.split('|')[0] === keyId).id;

console.log('\n== Akses: hanya guru dalam UsersGuru ==');
{
  const p = baharu();
  uji('token tiada / palsu ditolak; fungsi dalaman tidak boleh dipanggil', () => {
    tolak(() => p.panggil('', 'muatAwal'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { __sig: 'palsu' }), 'senarai', '2026-11-16', '2026-11-22'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { aud: 'lain' }), 'muatAwal'), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { firebase: { sign_in_provider: 'password' } }), 'muatAwal'), /^AKSES_DITOLAK/);
    ['guru_', 'bacaRekod_', 'tetapan_', 'tulisBaris_', 'wajibGuru_', 'sahToken_', 'ebookingUji', 'doPost', 'constructor', ''].forEach((f) =>
      tolak(() => p.panggil(tokenUji(ADMIN), f), /Fungsi tidak dikenali/));
  });
  uji('guru (emel tidak peka huruf): peranan GURU, nama daripada UsersGuru, senarai guru TIDAK dihantar, senarai minggu ini disertakan', () => {
    const d = p.panggil(tokenUji(HAZLIZA), 'muatAwal');
    assert.strictEqual(d.peranan, 'GURU'); assert.strictEqual(d.nama, 'HAZLIZA BINTI ABD HALIM'); assert.strictEqual(d.admin, false);
    sama(d.guru, []);
    assert.strictEqual(d.kini, '2026-11-16 10:00:00'); assert.strictEqual(d.versi, '1.2.2');
    assert.strictEqual(d.tetapan.maksMinit, 120); assert.strictEqual(d.tetapan.hariAwal, 2); assert.strictEqual(d.tetapan.tempoh, 'minggu');
    sama([d.senaraiAwal.dari, d.senaraiAwal.hingga, d.senaraiAwal.rekod.length], ['2026-11-16', '2026-11-22', 7]);
  });
  uji('tetapan automatik (belum disimpan admin): bilik dalam rekod dahulu (paling kerap), kemudian bilik lalai; pilihan lalai', () => {
    const t = p.panggil(tokenUji(HAZLIZA), 'muatAwal').tetapan;
    assert.strictEqual(t.auto, true);
    const nama = t.bilik.map((b) => b.nama);
    assert.strictEqual(nama[0], KOMP1);                                   // 5 tempahan ("makmal komputer 1" dikira bilik yang sama)
    assert.strictEqual(nama.filter((n) => /makmal komputer 1/i.test(n)).length, 1);
    ['BILIK KULIAH', 'PUSAT MEDIA', 'DEWAN PRIMA', 'MAKMAL BESTARI (C)', 'BILIK BAHASA', 'SURAU', 'MAKMAL SAINS 2'].forEach((b) => assert.ok(nama.includes(b), b));
    assert.ok(t.bilik.every((b) => b.aktif === true));
    sama(t.pilihan.tingkatan, ['1', '2', '3', '4', '5', 'TK']);
    sama(t.pilihan.kelas, ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM', 'TANPA KELAS']);
    sama(t.pilihan.tujuan, ['KELAS FORMAL PDPC', 'SELAIN KELAS']);
    assert.ok(t.pilihan.subjek.includes('FIZIK') && t.pilihan.subjek.includes('SAINS KOMPUTER') && t.pilihan.subjek.includes('LAIN-LAIN'));
  });
  uji('bukan guru (guru sekolah lain, murid, Gmail): peranan TIADA; semua fungsi lain ditolak; tiada data', () => {
    [LUAR, MURID, 'orang@gmail.com'].forEach((e) => {
      const d = p.panggil(tokenUji(e), 'muatAwal');
      assert.strictEqual(d.peranan, 'TIADA'); assert.strictEqual(d.sebab, 'BUKAN_GURU'); assert.strictEqual(d.tetapan, undefined); assert.strictEqual(d.senaraiAwal, undefined);
      tolak(() => p.panggil(tokenUji(e), 'senarai', '2026-11-16', '2026-11-22'), /^TIADA_AKSES: Akaun .* tiada dalam senarai guru SM Sains Kuala Selangor/);
      tolak(() => p.panggil(tokenUji(e), 'rekodSaya', '2026-11-16', '2026-11-22'), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'analisis', 2026), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'tempah', borang()), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'kemaskini', 'b2c3d4e5|3', borang()), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'padam', 'b2c3d4e5|3'), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'simpanTetapan', { maksMinit: 600 }), /^TIADA_AKSES/);
    });
    assert.strictEqual(tab(p).d.length, 10);
  });
  uji('admin MyKUSESS: admin = true dan menerima senarai nama guru (untuk menempah bagi pihak guru lain)', () => {
    const d = p.panggil(tokenUji(ADMIN), 'muatAwal');
    assert.strictEqual(d.admin, true); assert.strictEqual(d.dalamSenarai, false);
    sama(d.guru, ['HAZLIZA BINTI ABD HALIM', 'MUHAMMAD KAMAL BIN SALMI', 'NOR HAMIDAH BINTI AHMAD', 'SALIZA BINTI ABDUL GHANI']);
  });
  uji('sheet guru tidak dapat dibaca: peranan TIADA (SEMAK_GAGAL), bukan ranap', () => {
    const q = muatPelayan(); q.jam = '2026-11-16 10:00:00';      // tiada tab UsersGuru
    const d = q.panggil(tokenUji(HAMIDAH), 'muatAwal');
    sama([d.peranan, d.sebab], ['TIADA', 'SEMAK_GAGAL']);
  });
}

console.log('\n== Bacaan: senarai, masa, Rekod Saya, analisis ==');
{
  const p = baharu();
  const s = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-16', '2026-11-22');
  uji('senarai minggu: disusun ikut tarikh & masa; masa dibaca daripada pelbagai format (AM/PM, 24 jam, PG/PTG)', () => {
    sama(s.rekod.map((r) => [r.tarikh, r.mula, r.tamat, r.minit, r.bilik, r.nama.split(' ')[0]]), [
      ['2026-11-16', '08:30', '10:30', 120, KOMP1, 'HAZLIZA'],
      ['2026-11-16', '10:30', '12:30', 120, KOMP1, 'HAZLIZA'],
      ['2026-11-16', '14:00', '15:00', 60, KOMP1, 'MUHAMMAD'],
      ['2026-11-17', '07:30', '08:30', 60, 'BILIK KULIAH', 'NOR'],
      ['2026-11-18', '07:30', '08:30', 60, 'makmal komputer 1', 'SALIZA'],
      ['2026-11-18', '14:00', '15:30', 90, 'PUSAT MEDIA', 'SALIZA'],
      ['2026-11-19', '20:30', '13:30', 0, 'DEWAN PRIMA', 'HAZLIZA']]);            // masa tamat sebelum mula: dipapar seperti dalam Sheet, tempoh 0
  });
  uji('butiran penuh & pemilikan: guru hanya boleh ubah / padam tempahan sendiri', () => {
    const saya = s.rekod.find((r) => r.bilik === 'BILIK KULIAH'), lain = s.rekod[0];
    sama([saya.tingkatan, saya.kelas, saya.subjek, saya.tujuan, saya.nota, saya.milik, saya.bolehEdit, saya.bolehPadam],
      ['TK', 'TANPA KELAS', 'LAIN-LAIN', 'SELAIN KELAS', 'Mesyuarat panitia', true, true, true]);
    sama([lain.tingkatan, lain.kelas, lain.nota, lain.milik, lain.bolehEdit, lain.bolehPadam], ['5', 'INTAN', 'Amali', false, false, false]);
    assert.strictEqual(saya.id, 'e5f6a7b8|6'); assert.strictEqual(saya.masa, '2026-11-15 21:00:00');
  });
  uji('admin boleh ubah / padam semua tempahan', () => {
    const a = p.panggil(tokenUji(ADMIN), 'senarai', '2026-11-16', '2026-11-22');
    assert.ok(a.rekod.every((r) => r.bolehEdit && r.bolehPadam && r.milik === false));
  });
  uji('tempoh tidak sah / terlalu panjang ditolak', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-22', '2026-11-16'), /Tempoh tidak sah/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-02-30', '2026-03-01'), /Tempoh tidak sah/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2024-01-01', '2026-11-16'), /terlalu panjang/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'rekodSaya', '2024-01-01', '2026-11-16'), /terlalu panjang/);
  });
  uji('Rekod Saya: tempahan guru yang log masuk sahaja; admin tanpa baris UsersGuru tiada rekod peribadi', () => {
    const r = p.panggil(tokenUji(HAZLIZA), 'rekodSaya', '2026-11-01', '2026-11-30');
    sama([r.nama, r.dalamSenarai, r.rekod.length], ['HAZLIZA BINTI ABD HALIM', true, 3]);
    assert.ok(r.rekod.every((x) => x.nama === 'HAZLIZA BINTI ABD HALIM' && x.milik));
    sama(p.panggil(tokenUji(HAMIDAH), 'rekodSaya', '2025-01-01', '2025-12-31').rekod.map((x) => [x.tarikh, x.bilik]), [['2025-11-17', 'MAKMAL BESTARI (C)']]);
    const a = p.panggil(tokenUji(ADMIN), 'rekodSaya', '2026-11-01', '2026-11-30');
    sama([a.dalamSenarai, a.rekod.length], [false, 0]);
  });
  uji('analisis: baris padat tahun ini + tahun lepas, kamus bilik (tidak peka huruf) / guru / subjek, tanpa nota', () => {
    const a = p.panggil(tokenUji(HAMIDAH), 'analisis', 2026);
    sama([a.tahun, a.dari, a.hingga, a.baris.length, a.julatTahun, a.bilGuru], [2026, '2025-01-01', '2026-12-31', 9, [2025, 2026], 4]);
    assert.strictEqual(a.bilik.filter((b) => /makmal komputer 1/i.test(b)).length, 1);
    const b = a.baris.find((x) => x[2] === '2026-11-18' && a.bilik[x[0]] === 'PUSAT MEDIA');
    sama([a.guru[b[1]], b[3], b[4], a.tingkatan[b[5]], a.kelas[b[6]], a.subjek[b[7]], a.tujuan[b[8]]], ['SALIZA BINTI ABDUL GHANI', 840, 930, '3', 'NILAM', 'BAHASA MELAYU', 'KELAS FORMAL PDPC']);
    const silap = a.baris.find((x) => x[2] === '2026-11-19');
    sama([silap[3], silap[4]], [-1, -1]);
    assert.ok(!/Mesyuarat panitia|Amali/.test(JSON.stringify(a)));
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'analisis', 1999), /Tahun tidak sah/);
  });
  uji('lajur Nama menyimpan KUNCI jadual guru (ID): nama sebenar dipaparkan, tempahan baharu menulis ID', () => {
    const q = baharu({ kunci: 'id' });
    const r = q.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-16', '2026-11-22').rekod;
    assert.strictEqual(r[0].nama, 'HAZLIZA BINTI ABD HALIM'); assert.strictEqual(r.find((x) => x.bilik === 'BILIK KULIAH').milik, true);
    q.panggil(tokenUji(HAMIDAH), 'tempah', borang());
    assert.strictEqual(barisAkhir(q)[2], 'G001');
    assert.strictEqual(q.panggil(tokenUji(HAMIDAH), 'rekodSaya', '2026-11-16', '2026-11-16').rekod.length, 1);
  });
  uji('kelajuan: senarai seminggu tidak membaca seluruh tab (5,000 tempahan lama)', () => {
    const q = baharu({ rekod: false });
    const sh = tab(q);
    for (let i = 0; i < 5000; i++) {
      const bulan = 1 + (i % 10), hari = 1 + (i % 27);
      sh.d.push(['k' + ('000000' + i).slice(-7), bulan + '/' + hari + '/2025 8:00:00', 'HAZLIZA BINTI ABD HALIM', KOMP1, bulan + '/' + hari + '/2025', '8:00:00 AM', '9:00:00 AM', 4, 'NILAM', 'FIZIK', 'KELAS FORMAL PDPC', '', '1:00:00']);
    }
    sh.d.push(['zz9z9z9z', '11/15/2026 8:00:00', 'HAZLIZA BINTI ABD HALIM', KOMP1, '11/17/2026', '8:00:00 AM', '9:00:00 AM', 4, 'NILAM', 'FIZIK', 'KELAS FORMAL PDPC', '', '1:00:00']);
    q.panggil(tokenUji(HAMIDAH), 'muatAwal');                    // isi cache guru, kunci & nilai
    sh.selDibaca = 0;
    const r = q.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-16', '2026-11-22');
    assert.strictEqual(r.rekod.length, 1);
    assert.ok(sh.selDibaca < 5001 * 3 + 200, 'sel dibaca: ' + sh.selDibaca);          // 3 lajur imbasan + baris yang sepadan
    sh.selDibaca = 0;
    q.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: KOMP1, tarikh: '2026-11-17', mula: '09:00', tamat: '10:00' }));
    assert.ok(sh.selDibaca < 5001 * 4 + 300, 'sel dibaca semasa menempah: ' + sh.selDibaca);
  });
  uji('tab DataBooking tiada / lajur wajib tiada: ralat yang jelas; tab TIDAK dicipta dan lajur TIDAK ditambah', () => {
    const q = baharu({ tab: false });
    const d = q.panggil(tokenUji(HAMIDAH), 'muatAwal');
    assert.strictEqual(d.peranan, 'GURU'); assert.ok(/Tab "DataBooking" tidak dijumpai/.test(d.amaranGuru)); assert.strictEqual(d.senaraiAwal, null);
    tolak(() => q.panggil(tokenUji(HAMIDAH), 'tempah', borang()), /Tab "DataBooking" tidak dijumpai/);
    assert.strictEqual(q.ss.sheets[TAB], undefined);
    const r = baharu({ kepala: KEPALA.filter((h) => h !== 'Masa Tamat') });
    tolak(() => r.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-16', '2026-11-22'), /Lajur Masa Tamat tidak dijumpai/);
    assert.strictEqual(tab(r).d[0].length, 12);
  });
}

console.log('\n== Tempah ==');
{
  const p = baharu();
  uji('guru menempah: baris baharu gaya AppSheet (KeyID 8 heks, TimeStamp, Nama, Tarikh sebagai tarikh, masa HH:mm:ss, Durasi)', () => {
    const h = p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ nota: 'Amali gelombang' }));
    sama([h.ok, h.nama, h.bilik, h.tarikh, h.mula, h.tamat, h.minit], [true, 'NOR HAMIDAH BINTI AHMAD', 'BILIK BAHASA', '2026-11-16', '09:00', '10:00', 60]);
    const b = barisAkhir(p);
    assert.ok(/^[0-9a-f]{8}$/.test(b[0]) && /[a-df]/.test(b[0]), 'KeyID: ' + b[0]);
    assert.strictEqual(h.id, b[0] + '|11');
    assert.ok(b[1] instanceof Date && b[4] instanceof Date);
    assert.strictEqual(p.nilai('teksMasa_')(b[1]), '2026-11-16 10:00:00'); assert.strictEqual(p.nilai('teksTarikh_')(b[4]), '2026-11-16');
    sama(b.slice(2, 4).concat(b.slice(5)), ['NOR HAMIDAH BINTI AHMAD', 'BILIK BAHASA', '09:00:00', '10:00:00', '4', 'NILAM', 'FIZIK', 'KELAS FORMAL PDPC', 'Amali gelombang', '1:00:00']);
    const r = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-16', '2026-11-16').rekod.find((x) => x.id === h.id);
    sama([r.mula, r.tamat, r.minit, r.milik, r.nota], ['09:00', '10:00', 60, true, 'Amali gelombang']);
  });
  uji('bertindih: bilik & tarikh sama dengan masa bertindih ditolak (sebahagian, di dalam, meliputi, sama); mesej menamakan penempah', () => {
    [['08:00', '09:00'], ['09:00', '09:30'], ['10:00', '10:45'], ['08:30', '10:30']].forEach((m) =>
      tolak(() => p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: KOMP1, mula: m[0], tamat: m[1] })), /^BERTINDIH: MAKMAL KOMPUTER 1 sudah ditempah oleh HAZLIZA BINTI ABD HALIM pada 16 Nov 2026, (08:30–10:30|10:30–12:30)/));
    tolak(() => p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: 'makmal  komputer 1', mula: '14:30', tamat: '15:30' })), /^BERTINDIH: .* MUHAMMAD KAMAL BIN SALMI .* 14:00–15:00/);
    tolak(() => p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: KOMP1, mula: '13:30', tamat: '15:30' })), /^BERTINDIH: .* 14:00–15:00/);      // meliputi tempahan lain sepenuhnya
    tolak(() => p.panggil(tokenUji(HAZLIZA), 'tempah', borang({ bilik: KOMP1, mula: '07:45', tamat: '08:45', tarikh: '2026-11-18' })), /^BERTINDIH: .* SALIZA BINTI ABDUL GHANI .* 18 Nov 2026, 07:30–08:30/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'SALIZA BINTI ABDUL GHANI', bilik: KOMP1, mula: '09:00', tamat: '10:00' })), /^BERTINDIH/);      // admin juga
    assert.strictEqual(tab(p).d.length, 11);
  });
  uji('tidak bertindih: bersambung tepat (tamat = mula), bilik lain, tarikh lain; tempahan bermasa rosak tidak menghalang', () => {
    p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: KOMP1, mula: '12:30', tamat: '14:00' }));
    p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: KOMP1, mula: '07:30', tamat: '08:30' }));
    p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: 'PUSAT MEDIA', mula: '08:30', tamat: '10:30' }));
    p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: KOMP1, tarikh: '2026-11-17', mula: '08:30', tamat: '10:30' }));
    p.jam = '2026-11-17 08:00:00';
    p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: 'DEWAN PRIMA', tarikh: '2026-11-19', mula: '09:00', tamat: '10:00' }));
    p.jam = '2026-11-16 10:00:00';
    assert.strictEqual(tab(p).d.length, 16);
  });
  uji('had tempoh (lalai 2 jam): guru tidak boleh melebihi; tepat 2 jam diterima; admin dikecualikan', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'SURAU', mula: '08:00', tamat: '10:01' })), /^HAD_TEMPOH: Tempoh tempahan terlalu lama \(2 jam 1 minit\)\. Maksimum satu tempahan ialah 2 jam sahaja/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'SURAU', mula: '07:30', tamat: '16:00' })), /^HAD_TEMPOH/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'SURAU', mula: '08:00', tamat: '10:00' })).minit, 120);
    const a = p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'NOR HAMIDAH BINTI AHMAD', bilik: 'SERI BAYU', mula: '08:00', tamat: '16:30' }));
    assert.strictEqual(a.minit, 510); assert.strictEqual(barisAkhir(p)[12], '8:30:00');
  });
  uji('had tarikh (lalai seawal 2 hari sebelum penggunaan): hari ini hingga +2 hari diterima; +3 hari dan tarikh lalu ditolak; admin dikecualikan', () => {
    p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'GRAHA PUSTAKA', tarikh: '2026-11-18' }));
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'GRAHA PUSTAKA', tarikh: '2026-11-19' })),
      /^HAD_TARIKH: Tempahan hanya boleh dibuat seawal 2 hari sebelum tarikh penggunaan\. Tempahan untuk 19 Nov 2026 dibuka mulai 17 Nov 2026/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'GRAHA PUSTAKA', tarikh: '2026-11-15' })), /^HAD_TARIKH: Tarikh 15 Nov 2026 sudah berlalu/);
    p.jam = '2026-11-17 00:00:05';
    p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'GRAHA PUSTAKA', tarikh: '2026-11-19' }));
    p.jam = '2026-11-16 10:00:00';
    p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'NOR HAMIDAH BINTI AHMAD', bilik: 'GRAHA PUSTAKA', tarikh: '2027-01-12' }));
    p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'NOR HAMIDAH BINTI AHMAD', bilik: 'GRAHA PUSTAKA', tarikh: '2026-11-02' }));
    assert.strictEqual(p.nilai('teksTarikh_')(barisAkhir(p)[4]), '2026-11-02');
  });
  uji('pengesahan borang: bilik, tarikh, masa dan pilihan wajib & mesti daripada senarai', () => {
    const t = tokenUji(HAMIDAH), n = tab(p).d.length;
    tolak(() => p.panggil(t, 'tempah', borang({ bilik: '' })), /Pilih bilik/);
    tolak(() => p.panggil(t, 'tempah', borang({ bilik: 'BILIK RAHSIA' })), /Bilik "BILIK RAHSIA" tiada dalam senarai bilik/);
    tolak(() => p.panggil(t, 'tempah', borang({ tarikh: '16/11/2026' })), /Pilih tarikh/);
    tolak(() => p.panggil(t, 'tempah', borang({ mula: '' })), /Pilih masa mula dan masa tamat/);
    tolak(() => p.panggil(t, 'tempah', borang({ tamat: '25:00' })), /Pilih masa mula dan masa tamat/);
    tolak(() => p.panggil(t, 'tempah', borang({ mula: '10:00', tamat: '10:00' })), /Masa tamat mesti selepas masa mula/);
    tolak(() => p.panggil(t, 'tempah', borang({ mula: '11:00', tamat: '10:00' })), /Masa tamat mesti selepas masa mula/);
    tolak(() => p.panggil(t, 'tempah', borang({ tingkatan: '' })), /Pilih Tingkatan/);
    tolak(() => p.panggil(t, 'tempah', borang({ kelas: 'ZAMRUD' })), /Kelas "ZAMRUD" tiada dalam senarai pilihan/);
    tolak(() => p.panggil(t, 'tempah', borang({ subjek: '' })), /Pilih Subjek/);
    tolak(() => p.panggil(t, 'tempah', borang({ tujuan: '=1+1' })), /Tujuan "=1\+1" tiada dalam senarai pilihan/);
    tolak(() => p.panggil(t, 'tempah', null), /Pilih bilik/);
    assert.strictEqual(tab(p).d.length, n);
  });
  uji('nota: satu baris, ≤ 300 aksara, tidak boleh menjadi formula; pilihan dipadankan tanpa mengira huruf besar/kecil', () => {
    p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ bilik: 'bilik abad 21', kelas: 'nilam', subjek: 'fizik', nota: '=HYPERLINK("http://x")\n  baris  dua ' + 'x'.repeat(400) }));
    const b = barisAkhir(p);
    sama([b[3], b[8], b[9]], ['BILIK ABAD 21', 'NILAM', 'FIZIK']);
    assert.ok(b[11].startsWith('=HYPERLINK("http://x") baris dua x') && b[11].length === 300);      // mock membuang ' di hadapan; formula sebenar akan melontar ralat
  });
  uji('guru tidak boleh menempah bagi pihak guru lain; admin boleh; admin tanpa baris guru mesti memilih nama', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ nama: 'HAZLIZA BINTI ABD HALIM', bilik: 'HALL OF FAME' })), /^TIADA_AKSES: Guru hanya boleh menempah untuk diri sendiri/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ nama: 'nor hamidah binti ahmad', bilik: 'HALL OF FAME' })).nama, 'NOR HAMIDAH BINTI AHMAD');
    tolak(() => p.panggil(tokenUji(ADMIN), 'tempah', borang({ bilik: 'BALAI BAHAGIA' })), /Pilih nama guru/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'ORANG LUAR', bilik: 'BALAI BAHAGIA' })), /Nama "ORANG LUAR" tiada dalam senarai guru/);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'HAZLIZA BINTI ABD HALIM', bilik: 'BALAI BAHAGIA' })).nama, 'HAZLIZA BINTI ABD HALIM');
    assert.strictEqual(barisAkhir(p)[2], 'HAZLIZA BINTI ABD HALIM');
    const q = baharu({ adminGuru: true });
    assert.strictEqual(q.panggil(tokenUji(ADMIN), 'tempah', borang()).nama, 'IBRAHIM BIN KADRI');
    assert.strictEqual(q.panggil(tokenUji('g-10000006@moe-dl.edu.my'), 'rekodSaya', '2026-11-16', '2026-11-16').rekod.length, 1);      // ID DELIMa pada baris yang sama
  });
  uji('hantaran berulang dengan cid yang sama tidak mencipta tempahan kedua', () => {
    const n = tab(p).d.length, d = borang({ bilik: 'MAKMAL SAINS 2', cid: 'abc-123' });
    const a = p.panggil(tokenUji(HAMIDAH), 'tempah', d), b = p.panggil(tokenUji(HAMIDAH), 'tempah', d);
    sama(a, b); assert.strictEqual(tab(p).d.length, n + 1);
  });
  uji('hanya lajur yang dikenali ditulis: lajur lain (cth lajur formula) tidak disentuh; lajur pilihan yang tiada tidak ditambah', () => {
    const q = baharu({ kepala: ['Formula', 'KeyID', 'TimeStamp', 'Nama', 'Bilik', 'Lajur Lain', 'Tarikh', 'Masa Mula', 'Masa Tamat', 'Tingkatan', 'Kelas', 'Subjek', 'Tujuan'], rekod: false });
    q.panggil(tokenUji(HAMIDAH), 'tempah', borang({ nota: 'tiada lajur nota' }));
    const b = barisAkhir(q);
    assert.strictEqual(b[0], undefined); assert.strictEqual(b[5], undefined); assert.strictEqual(b.length, 13); assert.strictEqual(tab(q).d[0].length, 13);
    sama([b[3], b[4], b[7], b[8], b[12]], ['NOR HAMIDAH BINTI AHMAD', 'BILIK BAHASA', '09:00:00', '10:00:00', 'KELAS FORMAL PDPC']);
    const r = q.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-16', '2026-11-16').rekod[0];
    sama([r.mula, r.tamat, r.nota, r.bolehPadam], ['09:00', '10:00', '', true]);
  });
  uji('tab tanpa lajur KeyID: tempahan dikenal pasti melalui TimeStamp', () => {
    const q = baharu({ kepala: KEPALA.filter((h) => h !== 'KeyID'), rekod: false });
    const h = q.panggil(tokenUji(HAMIDAH), 'tempah', borang());
    assert.strictEqual(h.id, '2026-11-16 10:00:00|2');
    assert.strictEqual(q.panggil(tokenUji(HAMIDAH), 'padam', h.id).ok, true);
    assert.strictEqual(tab(q).d.length, 1);
  });
}

console.log('\n== Kemas kini ==');
{
  const p = baharu();
  const tH = tokenUji(HAZLIZA);
  const idPagi = idIkut(p, tH, 'b2c3d4e5'), asal = () => p.panggil(tH, 'senarai', '2026-11-16', '2026-11-16').rekod.find((r) => r.id.startsWith('b2c3d4e5'));
  const butiran = (lain) => Object.assign({ bilik: KOMP1, tarikh: '2026-11-16', mula: '08:30', tamat: '10:30', tingkatan: '5', kelas: 'INTAN', subjek: 'SAINS KOMPUTER', tujuan: 'KELAS FORMAL PDPC', nota: 'Amali' }, lain || {});
  uji('pemilik mengubah butiran sahaja (kelas, nota): hanya sel yang berubah ditulis; tiada semakan had kerana jadual tidak berubah', () => {
    const sebelum = tab(p).d[2].slice();
    const h = p.panggil(tH, 'kemaskini', idPagi, butiran({ kelas: 'DELIMA', nota: 'Amali Python' }));
    sama([h.ok, h.berubah, h.id, h.bilik, h.mula, h.tamat], [true, 2, idPagi, KOMP1, '08:30', '10:30']);
    const b = tab(p).d[2];
    sama([b[8], b[11]], ['DELIMA', 'Amali Python']);
    [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 12].forEach((i) => assert.strictEqual(b[i], sebelum[i], 'lajur ' + i));
    assert.strictEqual(p.panggil(tH, 'kemaskini', idPagi, butiran({ kelas: 'DELIMA', nota: 'Amali Python' })).berubah, 0);
  });
  uji('pemilik menukar masa: bertindih dengan tempahan LAIN ditolak, tetapi tidak dengan dirinya sendiri; Durasi dikemas kini', () => {
    tolak(() => p.panggil(tH, 'kemaskini', idPagi, butiran({ mula: '09:00', tamat: '11:00', kelas: 'DELIMA' })), /^BERTINDIH: .* 10:30–12:30/);
    const h = p.panggil(tH, 'kemaskini', idPagi, butiran({ mula: '09:00', tamat: '10:30', kelas: 'DELIMA' }));
    sama([h.mula, h.tamat, h.minit], ['09:00', '10:30', 90]);
    sama([tab(p).d[2][5], tab(p).d[2][6], tab(p).d[2][12]], ['09:00:00', '10:30:00 AM', '1:30:00']);      // Masa Tamat tidak berubah: sel asal tidak disentuh
    sama([asal().mula, asal().tamat], ['09:00', '10:30']);
  });
  uji('pemilik menukar jadual: had tempoh dan had tarikh guru dikuatkuasakan semula', () => {
    tolak(() => p.panggil(tH, 'kemaskini', idPagi, butiran({ bilik: 'SURAU', mula: '07:30', tamat: '10:30' })), /^HAD_TEMPOH/);
    tolak(() => p.panggil(tH, 'kemaskini', idPagi, butiran({ bilik: 'SURAU', tarikh: '2026-11-25' })), /^HAD_TARIKH/);
    tolak(() => p.panggil(tH, 'kemaskini', idPagi, butiran({ bilik: 'SURAU', tarikh: '2026-11-10' })), /^HAD_TARIKH/);
    const h = p.panggil(tH, 'kemaskini', idPagi, butiran({ bilik: 'SURAU', tarikh: '2026-11-18' }));
    sama([h.bilik, h.tarikh], ['SURAU', '2026-11-18']);
    assert.strictEqual(p.nilai('teksTarikh_')(tab(p).d[2][4]), '2026-11-18'); assert.strictEqual(tab(p).d[2][3], 'SURAU');
  });
  uji('guru lain tidak boleh mengubah; nama penempah tidak berubah walaupun dihantar; admin boleh mengubah mana-mana tempahan tanpa had guru', () => {
    const id = idIkut(p, tH, 'b2c3d4e5');
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'kemaskini', id, butiran({ nota: 'ubah orang lain' })), /^TIADA_AKSES: Anda hanya boleh mengubah tempahan anda sendiri/);
    p.panggil(tH, 'kemaskini', id, butiran({ bilik: 'SURAU', tarikh: '2026-11-18', nama: 'NOR HAMIDAH BINTI AHMAD' }));
    assert.strictEqual(tab(p).d[2][2], 'HAZLIZA BINTI ABD HALIM');
    const h = p.panggil(tokenUji(ADMIN), 'kemaskini', id, butiran({ bilik: 'DEWAN PRIMA', tarikh: '2026-12-20', mula: '08:00', tamat: '17:00' }));
    sama([h.nama, h.bilik, h.tarikh, h.minit], ['HAZLIZA BINTI ABD HALIM', 'DEWAN PRIMA', '2026-12-20', 540]);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', id, butiran({ bilik: 'PUSAT MEDIA', tarikh: '2026-11-18', mula: '15:00', tamat: '16:00' })), /^BERTINDIH: PUSAT MEDIA .* SALIZA/);
  });
  uji('tempahan lama dengan nilai di luar senarai (bilik ejaan lain, masa rosak): nilai yang tidak diubah dikekalkan', () => {
    const id = idIkut(p, tokenUji(SALIZA), 'f6a7b8c9');
    const h = p.panggil(tokenUji(SALIZA), 'kemaskini', id, { bilik: 'makmal komputer 1', tarikh: '2026-11-18', mula: '07:30', tamat: '08:30', tingkatan: '1', kelas: 'BERLIAN', subjek: 'ASAS SAINS KOMPUTER', tujuan: 'KELAS FORMAL PDPC', nota: 'ok' });
    sama([h.berubah, h.bilik], [1, 'makmal komputer 1']);
    tolak(() => p.panggil(tokenUji(SALIZA), 'kemaskini', id, { bilik: 'makmal komputer 1', tarikh: '2026-11-18', mula: '07:30', tamat: '08:30', tingkatan: '1', kelas: 'BERLIAN', subjek: 'SUBJEK PELIK', tujuan: 'KELAS FORMAL PDPC', nota: 'ok' }), /Subjek "SUBJEK PELIK" tiada/);
  });
  uji('id dengan nombor baris lapuk (baris di atas dipadam) masih menemui tempahan melalui KeyID; id tidak wujud ditolak', () => {
    const id = idIkut(p, tokenUji(SALIZA), 'a7b8c9d0');
    tab(p).d.splice(1, 1);                                   // buang baris pertama data di luar app (cth melalui AppSheet)
    const h = p.panggil(tokenUji(SALIZA), 'kemaskini', id, { bilik: 'PUSAT MEDIA', tarikh: '2026-11-18', mula: '14:00', tamat: '15:30', tingkatan: '3', kelas: 'NILAM', subjek: 'BAHASA MELAYU', tujuan: 'KELAS FORMAL PDPC', nota: 'jumpa' });
    sama([h.berubah, h.id], [1, 'a7b8c9d0|7']);
    assert.strictEqual(tab(p).d[6][11], 'jumpa');
    tolak(() => p.panggil(tokenUji(SALIZA), 'kemaskini', 'tiadaid0|4', butiran()), /Tempahan tidak dijumpai/);
    tolak(() => p.panggil(tokenUji(SALIZA), 'padam', ''), /Tempahan tidak dijumpai/);
  });
}

console.log('\n== Padam ==');
{
  const p = baharu();
  uji('guru lain tidak boleh memadam; pemilik boleh: baris dibuang dan salinan disimpan dalam tab "DataBooking Dipadam"', () => {
    const id = idIkut(p, tokenUji(HAZLIZA), 'c3d4e5f6'), n = tab(p).d.length;
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'padam', id), /^TIADA_AKSES: Anda hanya boleh memadam tempahan anda sendiri/);
    assert.strictEqual(tab(p).d.length, n);
    const h = p.panggil(tokenUji(HAZLIZA), 'padam', id);
    sama(h, { ok: true, nama: 'HAZLIZA BINTI ABD HALIM', bilik: KOMP1, tarikh: '2026-11-16', mula: '10:30', tamat: '12:30' });
    assert.strictEqual(tab(p).d.length, n - 1); assert.ok(!tab(p).d.some((b) => b[0] === 'c3d4e5f6'));
    const arkib = p.ss.sheets['DataBooking Dipadam'].d;
    sama(arkib[0], ['Dipadam pada', 'Dipadam oleh'].concat(KEPALA));
    assert.strictEqual(p.nilai('teksMasa_')(arkib[1][0]), '2026-11-16 10:00:00');
    sama(arkib[1].slice(1, 6), ['hazliza@kusess.edu.my', 'c3d4e5f6', '11/14/2026 9:12:00', 'HAZLIZA BINTI ABD HALIM', KOMP1]);
    tolak(() => p.panggil(tokenUji(HAZLIZA), 'padam', id), /Tempahan tidak dijumpai/);
  });
  uji('slot yang dipadam boleh ditempah semula; admin boleh memadam mana-mana tempahan', () => {
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'tempah', borang({ bilik: KOMP1, mula: '10:30', tamat: '12:30' })).ok, true);
    const id = idIkut(p, tokenUji(ADMIN), 'd4e5f6a7');
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'padam', id).nama, 'MUHAMMAD KAMAL BIN SALMI');
    assert.strictEqual(p.ss.sheets['DataBooking Dipadam'].d.length, 3); assert.strictEqual(p.ss.sheets['DataBooking Dipadam'].d[2][1], ADMIN);
  });
}

console.log('\n== Tetapan (admin) ==');
{
  const p = baharu();
  const tetapanBaharu = () => ({ maksMinit: 60, hariAwal: 7, tempoh: 'hari',
    bilik: [{ nama: ' Makmal Komputer 1 ', aktif: true }, { nama: 'BILIK BAHASA', aktif: true }, { nama: 'DEWAN PRIMA', aktif: false }, { nama: 'bilik bahasa', aktif: true }, { nama: '', aktif: true }],
    pilihan: { tingkatan: ['1', '2', '3', '4', '5', 'TK'], kelas: ['BERLIAN', 'NILAM', 'TANPA KELAS'], subjek: ['FIZIK', 'SAINS KOMPUTER', 'fizik', ' ', 'LAIN-LAIN'], tujuan: ['KELAS FORMAL PDPC', 'SELAIN KELAS', 'KOKURIKULUM'] } });
  uji('tetapan yang disimpan sebelum v1.2.2: Bahasa Cina ditambah dan boleh ditempah; tidak ditambah jika sudah ada (juga tulisan asal) atau selepas admin menyimpan senarai sendiri', () => {
    const q = baharu(), subjek = () => q.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.pilihan.subjek, lama = (s) => { const t = tetapanBaharu(); t.pilihan.subjek = s; q.props.set('EB_TETAPAN', JSON.stringify(t)); };
    lama(['FIZIK', '日本語', 'Deutsch']); sama(subjek(), ['FIZIK', '日本語', 'Deutsch', 'BAHASA CINA']);
    q.panggil(tokenUji(HAMIDAH), 'tempah', { bilik: 'BILIK BAHASA', tarikh: '2026-11-20', mula: '10:00', tamat: '10:30', tingkatan: '4', kelas: ['NILAM'], subjek: 'BAHASA CINA', tujuan: 'KELAS FORMAL PDPC', nota: '' });
    lama(['FIZIK', '中文']); sama(subjek(), ['FIZIK', '中文']);
    q.panggil(tokenUji(ADMIN), 'simpanTetapan', tetapanBaharu()); sama(subjek(), ['FIZIK', 'SAINS KOMPUTER', 'LAIN-LAIN']);
  });
  uji('guru tidak boleh menyimpan tetapan', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'simpanTetapan', tetapanBaharu()), /^TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah tetapan e-Booking/);
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('admin menyimpan: nama dikemas, pendua dibuang, bilik tidak aktif dikekalkan; bilik dalam rekod yang tiada dalam senarai dilaporkan', () => {
    const t = p.panggil(tokenUji(ADMIN), 'simpanTetapan', tetapanBaharu());
    sama([t.maksMinit, t.hariAwal, t.tempoh, !!t.auto, t.oleh, t.dikemasKini], [60, 7, 'hari', false, ADMIN, '2026-11-16 10:00:00']);
    sama(t.bilik, [{ nama: 'Makmal Komputer 1', aktif: true }, { nama: 'BILIK BAHASA', aktif: true }, { nama: 'DEWAN PRIMA', aktif: false }]);
    sama(t.pilihan.subjek, ['FIZIK', 'SAINS KOMPUTER', 'LAIN-LAIN']); sama(t.pilihan.tujuan, ['KELAS FORMAL PDPC', 'SELAIN KELAS', 'KOKURIKULUM']);
    sama(t.bilikLain.slice().sort(), ['BILIK KULIAH', 'MAKMAL BESTARI (C)', 'PUSAT MEDIA']);
    sama(p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.bilik.length, 3);
  });
  uji('tetapan baharu dikuatkuasakan: had 1 jam, tetingkap 7 hari, bilik tidak aktif (guru ditolak, admin dibenarkan), bilik di luar senarai ditolak', () => {
    const t = tokenUji(HAMIDAH);
    tolak(() => p.panggil(t, 'tempah', borang({ mula: '09:00', tamat: '10:30' })), /^HAD_TEMPOH: .* Maksimum satu tempahan ialah 1 jam sahaja/);
    assert.strictEqual(p.panggil(t, 'tempah', borang({ tarikh: '2026-11-23' })).ok, true);
    tolak(() => p.panggil(t, 'tempah', borang({ tarikh: '2026-11-24' })), /^HAD_TARIKH: Tempahan hanya boleh dibuat seawal 7 hari/);
    tolak(() => p.panggil(t, 'tempah', borang({ bilik: 'DEWAN PRIMA' })), /DEWAN PRIMA tidak dibuka untuk tempahan buat masa ini/);
    tolak(() => p.panggil(t, 'tempah', borang({ bilik: 'PUSAT MEDIA' })), /Bilik "PUSAT MEDIA" tiada dalam senarai bilik/);
    tolak(() => p.panggil(t, 'tempah', borang({ kelas: 'INTAN' })), /Kelas "INTAN" tiada dalam senarai pilihan/);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'NOR HAMIDAH BINTI AHMAD', bilik: 'DEWAN PRIMA', tujuan: 'KOKURIKULUM' })).bilik, 'DEWAN PRIMA');
    assert.strictEqual(p.panggil(t, 'tempah', borang({ bilik: 'makmal komputer 1', tarikh: '2026-11-20' })).bilik, 'Makmal Komputer 1');
  });
  uji('nilai tidak sah ditolak; tetapan sedia ada tidak berubah', () => {
    const a = tokenUji(ADMIN), ubah = (x) => Object.assign(tetapanBaharu(), x);
    tolak(() => p.panggil(a, 'simpanTetapan', 'teks'), /Tetapan tidak sah/);
    tolak(() => p.panggil(a, 'simpanTetapan', ubah({ bilik: [] })), /Senarai bilik tidak boleh kosong/);
    tolak(() => p.panggil(a, 'simpanTetapan', ubah({ bilik: [{ nama: 'A', aktif: false }] })), /Sekurang-kurangnya satu bilik mesti aktif/);
    tolak(() => p.panggil(a, 'simpanTetapan', ubah({ bilik: Array.from({ length: 81 }, (_, i) => ({ nama: 'B' + i, aktif: true })) })), /Terlalu banyak bilik/);
    tolak(() => p.panggil(a, 'simpanTetapan', ubah({ maksMinit: 5 })), /Had tempoh tempahan mesti antara 15 minit dan 12 jam/);
    tolak(() => p.panggil(a, 'simpanTetapan', ubah({ hariAwal: -1 })), /Bilangan hari awal mesti antara 0 dan 365/);
    tolak(() => p.panggil(a, 'simpanTetapan', ubah({ pilihan: { tingkatan: ['1'], kelas: [], subjek: ['A'], tujuan: ['B'] } })), /Senarai pilihan "Kelas" tidak boleh kosong/);
    assert.strictEqual(p.panggil(a, 'muatAwal').tetapan.maksMinit, 60);
  });
  uji('hariAwal = 0: hanya hari ini; pulih lalai (null) → kembali kepada tetapan automatik', () => {
    const a = tokenUji(ADMIN);
    p.panggil(a, 'simpanTetapan', Object.assign(tetapanBaharu(), { hariAwal: 0 }));
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ tarikh: '2026-11-17', mula: '13:00', tamat: '14:00' })), /^HAD_TARIKH: Tempahan hanya boleh dibuat seawal 0 hari/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ mula: '13:00', tamat: '14:00' })).ok, true);
    const t = p.panggil(a, 'simpanTetapan', null);
    sama([t.auto, t.maksMinit, t.hariAwal, t.tempoh], [true, 120, 2, 'minggu']); assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('tetapan automatik: jika rekod ada ≥ 5 subjek (≥ 2 kali setiap satu), senarai subjek diambil daripada rekod sahaja, mengikut abjad', () => {
    const q = baharu({ rekod: false });
    ['SEJARAH', 'BIOLOGI', 'KIMIA', 'FIZIK', 'ADDMATH', 'SEKALI SAHAJA'].forEach((s, i) => {
      for (let n = 0; n < (s === 'SEKALI SAHAJA' ? 1 : 2); n++) tab(q).d.push(['k' + i + n + 'aaaaa', '1/5/2026 8:00:00', 'HAZLIZA BINTI ABD HALIM', 'BILIK ' + i, '1/' + (5 + n) + '/2026', '8:00:00 AM', '9:00:00 AM', 6, 'ZAMRUD', s, 'KELAS FORMAL PDPC', '', '']);
    });
    const t = q.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan;
    sama(t.pilihan.subjek, ['ADDMATH', 'BIOLOGI', 'FIZIK', 'KIMIA', 'SEJARAH', 'BAHASA CINA']);
    sama(t.pilihan.tingkatan, ['1', '2', '3', '4', '5', 'TK', '6']); assert.ok(t.pilihan.kelas.includes('ZAMRUD'));
    assert.ok(t.bilik.some((b) => b.nama === 'BILIK 3'));
  });
}

console.log('\n== Kelas: lebih daripada satu pilihan (EnumList AppSheet) ==');
{
  const p = baharu();
  // rekod AppSheet sedia ada dengan gabungan kelas, dalam pelbagai ejaan pemisah
  [['BERLIAN , INTAN', '9:00:00 AM'], ['BERLIAN, INTAN', '10:00:00 AM'], ['DELIMA , MUTIARA', '11:00:00 AM'], ['BERLIAN , DELIMA , INTAN , MUTIARA , NILAM', '12:00:00 PM'], ['BERLIAN , TANPA KELAS', '1:00:00 PM'], ['ZAMRUD , INTAN', '2:00:00 PM'], ['ZAMRUD', '3:00:00 PM']]
    .forEach((x, i) => tab(p).d.push(['ee' + i + 'aaaaa', '11/10/2026 8:00:00', 'HAZLIZA BINTI ABD HALIM', 'SERI BAYU', '11/20/2026', x[1], x[1].replace(':00:00', ':30:00'), 4, x[0], 'FIZIK', 'KELAS FORMAL PDPC', '', '0:30:00']));
  uji('tetapan automatik: gabungan kelas dalam rekod dipecahkan — senarai Kelas hanya pilihan asas (tiada "BERLIAN , INTAN")', () => {
    const t = p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan;
    sama(t.pilihan.kelas, ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM', 'TANPA KELAS', 'ZAMRUD']);          // ZAMRUD: 2 kali dalam rekod
    assert.ok(!t.pilihan.kelas.some((k) => /,/.test(k)));
  });
  uji('tempah dengan dua kelas (senarai atau teks berkoma): ditulis "BERLIAN , INTAN" mengikut susunan senarai, tanpa pendua', () => {
    p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ kelas: ['INTAN', 'BERLIAN'] }));
    assert.strictEqual(barisAkhir(p)[8], 'BERLIAN , INTAN');
    p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ kelas: 'nilam,Delima , NILAM', mula: '10:00', tamat: '11:00' }));
    assert.strictEqual(barisAkhir(p)[8], 'DELIMA , NILAM');
    p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ kelas: ['MUTIARA'], mula: '11:00', tamat: '12:00' }));
    assert.strictEqual(barisAkhir(p)[8], 'MUTIARA');
    const r = p.panggil(tokenUji(HAMIDAH), 'rekodSaya', '2026-11-16', '2026-11-16').rekod;
    sama(r.map((x) => x.kelas), ['BERLIAN , INTAN', 'DELIMA , NILAM', 'MUTIARA']);
  });
  uji('kelas kosong atau mengandungi pilihan di luar senarai ditolak; tingkatan / subjek / tujuan kekal satu pilihan', () => {
    const t = tokenUji(HAMIDAH), n = tab(p).d.length, lain = { mula: '13:00', tamat: '14:00' };
    tolak(() => p.panggil(t, 'tempah', borang(Object.assign({ kelas: [] }, lain))), /Pilih Kelas/);
    tolak(() => p.panggil(t, 'tempah', borang(Object.assign({ kelas: ' , ' }, lain))), /Pilih Kelas/);
    tolak(() => p.panggil(t, 'tempah', borang(Object.assign({ kelas: ['BERLIAN', 'SAFIR'] }, lain))), /Kelas "SAFIR" tiada dalam senarai pilihan/);
    tolak(() => p.panggil(t, 'tempah', borang(Object.assign({ tingkatan: '4,5' }, lain))), /Tingkatan "4,5" tiada dalam senarai pilihan/);
    tolak(() => p.panggil(t, 'tempah', borang(Object.assign({ tujuan: ['KELAS FORMAL PDPC', 'SELAIN KELAS'] }, lain))), /Tujuan .* tiada dalam senarai pilihan/);
    assert.strictEqual(tab(p).d.length, n);
  });
  uji('kemas kini: kelas yang sama (susunan / ruang berbeza) tidak ditulis semula; menambah kelas menulis gabungan baharu', () => {
    const t = tokenUji(HAZLIZA), id = idIkut(p, t, 'ee1aaaaa'), baris = tab(p).d.findIndex((b) => b[0] === 'ee1aaaaa');
    const d = { bilik: 'SERI BAYU', tarikh: '2026-11-20', mula: '10:00', tamat: '10:30', tingkatan: '4', kelas: ['INTAN', 'BERLIAN'], subjek: 'FIZIK', tujuan: 'KELAS FORMAL PDPC', nota: '' };
    assert.strictEqual(p.panggil(t, 'kemaskini', id, d).berubah, 0);
    assert.strictEqual(tab(p).d[baris][8], 'BERLIAN, INTAN');
    assert.strictEqual(p.panggil(t, 'kemaskini', id, Object.assign({}, d, { kelas: ['INTAN', 'BERLIAN', 'NILAM'] })).berubah, 1);
    assert.strictEqual(tab(p).d[baris][8], 'BERLIAN , INTAN , NILAM');
  });
  uji('tetapan disimpan dengan gabungan dalam senarai Kelas (cth daripada senarai automatik lama): dipecahkan kepada pilihan asas', () => {
    const t = p.panggil(tokenUji(ADMIN), 'simpanTetapan', { maksMinit: 120, hariAwal: 2, tempoh: 'minggu', bilik: [{ nama: 'SERI BAYU', aktif: true }, { nama: 'BILIK BAHASA', aktif: true }],
      pilihan: { tingkatan: ['1', '2', '3', '4', '5', 'TK'], kelas: ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM', 'TANPA KELAS', 'BERLIAN , INTAN', 'BERLIAN, INTAN', 'DELIMA , MUTIARA', 'BERLIAN , DELIMA , INTAN , MUTIARA , NILAM', 'BERLIAN , TANPA KELAS'],
        subjek: ['FIZIK', 'KIMIA, BIOLOGI'], tujuan: ['KELAS FORMAL PDPC', 'SELAIN KELAS'] } });
    sama(t.pilihan.kelas, ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM', 'TANPA KELAS']);
    sama(t.pilihan.subjek, ['FIZIK', 'KIMIA, BIOLOGI']);                         // medan satu pilihan: koma dalam nama dikekalkan
    // rekod lama dengan kelas di luar senarai (ZAMRUD) masih boleh diubah selagi kelas itu tidak ditambah semula
    const id = idIkut(p, tokenUji(HAZLIZA), 'ee5aaaaa');
    const d = { bilik: 'SERI BAYU', tarikh: '2026-11-20', mula: '14:00', tamat: '14:30', tingkatan: '4', kelas: ['ZAMRUD', 'INTAN', 'NILAM'], subjek: 'FIZIK', tujuan: 'KELAS FORMAL PDPC', nota: '' };
    p.panggil(tokenUji(HAZLIZA), 'kemaskini', id, d);
    assert.strictEqual(tab(p).d.find((b) => b[0] === 'ee5aaaaa')[8], 'INTAN , NILAM , ZAMRUD');
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'tempah', borang({ kelas: ['ZAMRUD'], mula: '14:00', tamat: '15:00' })), /Kelas "ZAMRUD" tiada dalam senarai pilihan/);
  });
}

console.log('\n== Lajur Emel ==');
{
  const KEPALA_EMEL = KEPALA.concat(['Emel']);
  const p = baharu({ kepala: KEPALA_EMEL, adminGuru: true });
  // rekod AppSheet terdahulu: Hazliza direkod dengan ID DELIMa walaupun barisnya dalam UsersGuru hanya ada @kusess.edu.my
  tab(p).d.forEach((b, i) => { if (i > 0) b[13] = b[2] === 'HAZLIZA BINTI ABD HALIM' ? 'G-10000002@moe-dl.edu.my' : ''; });
  uji('tempahan sendiri tanpa rekod beremel terdahulu: lajur Emel = emel log masuk', () => {
    p.panggil(tokenUji(HAMIDAH), 'tempah', borang());
    sama([barisAkhir(p)[2], barisAkhir(p)[13], barisAkhir(p).length], ['NOR HAMIDAH BINTI AHMAD', HAMIDAH, 14]);
  });
  uji('guru yang ada rekod terdahulu: emel yang sama seperti rekod itu digunakan (sepadan dengan AppSheet), bukan emel log masuk', () => {
    p.panggil(tokenUji(HAZLIZA), 'tempah', borang({ bilik: 'SURAU' }));
    sama([barisAkhir(p)[2], barisAkhir(p)[13]], ['HAZLIZA BINTI ABD HALIM', 'g-10000002@moe-dl.edu.my']);
  });
  uji('admin menempah bagi pihak guru lain: emel guru itu (rekod terdahulu, atau UsersGuru), bukan emel admin', () => {
    p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'MUHAMMAD KAMAL BIN SALMI', bilik: 'SERI BAYU' }));
    sama([barisAkhir(p)[2], barisAkhir(p)[13]], ['MUHAMMAD KAMAL BIN SALMI', KAMAL]);
    p.panggil(tokenUji(ADMIN), 'tempah', borang({ nama: 'HAZLIZA BINTI ABD HALIM', bilik: 'GRAHA PUSTAKA' }));
    assert.strictEqual(barisAkhir(p)[13], 'g-10000002@moe-dl.edu.my');
    p.panggil(tokenUji(ADMIN), 'tempah', borang({ bilik: 'BALAI BAHAGIA' }));                       // admin untuk dirinya sendiri
    sama([barisAkhir(p)[2], barisAkhir(p)[13]], ['IBRAHIM BIN KADRI', ADMIN]);
  });
  uji('kemas kini tidak mengubah lajur Emel; emel guru lain tidak dihantar ke antara muka', () => {
    const id = idIkut(p, tokenUji(HAZLIZA), 'b2c3d4e5');
    p.panggil(tokenUji(ADMIN), 'kemaskini', id, { bilik: KOMP1, tarikh: '2026-11-16', mula: '08:30', tamat: '10:30', tingkatan: '5', kelas: 'INTAN', subjek: 'SAINS KOMPUTER', tujuan: 'KELAS FORMAL PDPC', nota: 'ubah' });
    assert.strictEqual(tab(p).d.find((b) => b[0] === 'b2c3d4e5')[13], 'G-10000002@moe-dl.edu.my');
    const s = JSON.stringify(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-16', '2026-11-22'));
    assert.ok(!/@/.test(s), 'emel dalam senarai');
  });
}

console.log('\n== Diagnosis ==');
{
  const p = baharu();
  uji('ebookingUji (dijalankan dari editor untuk memberi kebenaran) melog diagnosis tanpa ralat dan tanpa menulis ke Sheet', () => {
    const log = [], sebelum = JSON.stringify(tab(p).d);
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('ebookingUji')();
    assert.ok(log.length >= 10 && log.some((x) => /lajur dikesan/.test(x)) && log.some((x) => /Bilik dalam rekod/.test(x)) && log.some((x) => /Semakan token Firebase/.test(x)));
    assert.strictEqual(JSON.stringify(tab(p).d), sebelum);
  });
}

console.log('\n== Kelajuan: cache senarai guru / token / zon masa (v1.1.0, sama seperti e-Relief 1.8.6) ==');
{
  const saatCache = (p, awalan) => [...p.cache.entries()].filter((x) => x[0].indexOf(awalan) === 0).map((x) => x[1].saat);
  /** Bilangan bacaan tab UsersGuru semasa fn. */
  const bacaGuru = (p, fn) => { const g = p.ss.sheets.UsersGuru; g.bilBacaan = 0; const hasil = fn(); return { hasil, guru: g.bilBacaan }; };
  uji('senarai guru dibaca sekali dan dicache 6 jam; token hingga tamat tempoh (paling lama sejam); zon masa dan lajur kunci 6 jam', () => {
    const p = baharu();
    const a = bacaGuru(p, () => p.panggil(tokenUji(HAMIDAH), 'muatAwal'));
    sama([a.hasil.peranan, a.guru], ['GURU', 1]);
    sama([saatCache(p, 'eb_guru_v2'), saatCache(p, 'eb_tok_'), saatCache(p, 'eb_zon_v1'), saatCache(p, 'eb_kunci_')], [[21600], [3600], [21600], [21600]]);
    const b = bacaGuru(p, () => { p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(SALIZA), 'senarai', '2026-11-16', '2026-11-22'); return p.panggil(tokenUji(HAMIDAH), 'tempah', borang()); });
    assert.strictEqual(b.guru, 0);
  });
  uji('guru baharu diterima selepas seminit; bukan guru tidak boleh memaksa bacaan berulang; admin menekan Muat semula → UsersGuru dibaca semula', () => {
    const p = baharu(), d = p.ss.sheets.UsersGuru.d, BARU = 'g-10000009@moe-dl.edu.my';
    p.panggil(tokenUji(HAMIDAH), 'muatAwal');
    d.push(['G009', 'CIKGU BAHARU BIN ALI', BARU, 'Guru']);
    sama([bacaGuru(p, () => p.panggil(tokenUji(BARU), 'muatAwal').peranan)], [{ hasil: 'TIADA', guru: 0 }]);
    p.jam = '2026-11-16 10:02:00';
    const b = bacaGuru(p, () => p.panggil(tokenUji(BARU), 'muatAwal'));
    sama([b.hasil.peranan, b.hasil.nama, b.guru], ['GURU', 'CIKGU BAHARU BIN ALI', 1]);
    p.jam = '2026-11-16 10:04:00';
    assert.strictEqual(bacaGuru(p, () => { for (let i = 0; i < 4; i++) p.panggil(tokenUji(LUAR), 'muatAwal'); tolak(() => p.panggil(tokenUji(MURID), 'senarai', '2026-11-16', '2026-11-22'), /^TIADA_AKSES/); }).guru, 1);
    // guru dibuang: masih ada akses sehingga admin menekan Muat semula
    d.splice(d.findIndex((x) => x[1] === 'HAZLIZA BINTI ABD HALIM'), 1);
    p.jam = '2026-11-16 10:10:00';
    sama([bacaGuru(p, () => p.panggil(tokenUji(HAZLIZA), 'muatAwal', true).peranan)], [{ hasil: 'GURU', guru: 0 }]);
    assert.strictEqual(bacaGuru(p, () => p.panggil(tokenUji(ADMIN), 'muatAwal')).guru, 0);
    const c = bacaGuru(p, () => p.panggil(tokenUji(ADMIN), 'muatAwal', true));
    assert.strictEqual(c.guru, 1); assert.ok(!c.hasil.guru.includes('HAZLIZA BINTI ABD HALIM') && c.hasil.guru.includes('CIKGU BAHARU BIN ALI'));
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'muatAwal').peranan, 'TIADA');
  });
  uji('senarai guru melebihi 100 KB dipecah kepada beberapa kunci cache dan tidak dibaca semula; simpanTetapan memulangkan nilai baharu dalam panggilan yang sama', () => {
    const p = baharu(), d = p.ss.sheets.UsersGuru.d, tiga = (n) => ('00' + n).slice(-3);
    for (let i = 1; i <= 300; i++) d.push(['B' + tiga(i), 'GURU BESAR ' + tiga(i), 'g-20000' + tiga(i) + '@moe-dl.edu.my', 'Guru'].concat(Array.from({ length: 16 }, (x, j) => 'Maklumat lajur ' + j + ' guru ' + i + ' ' + 'x'.repeat(20))));
    const a = bacaGuru(p, () => p.panggil(tokenUji('g-20000300@moe-dl.edu.my'), 'muatAwal'));
    sama([a.hasil.peranan, a.hasil.nama, a.guru], ['GURU', 'GURU BESAR 300', 1]);
    assert.ok(Buffer.byteLength(p.nilai('JSON.stringify(guru_())'), 'utf8') > 150 * 1024);
    assert.ok([...p.cache.keys()].filter((k) => /^eb_guru_v2(_\d+)?$/.test(k)).length >= 3);
    sama([bacaGuru(p, () => p.panggil(tokenUji('g-20000150@moe-dl.edu.my'), 'muatAwal').nama)], [{ hasil: 'GURU BESAR 150', guru: 0 }]);
    const t = p.panggil(tokenUji(ADMIN), 'muatAwal').tetapan;
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'simpanTetapan', Object.assign({}, t, { maksMinit: 90 })).maksMinit, 90);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.maksMinit, 90);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'simpanTetapan', null).maksMinit, 120);
  });
  uji('ebookingUji melog saiz cache senarai guru', () => {
    const p = baharu(), log = [];
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('ebookingUji')();
    assert.ok(log.some((x) => /^Cache senarai guru/.test(x)));
  });
}

console.log('\n== Guru bertanda TPS (telah pindah sekolah): tidak boleh log masuk ==');
{
  /** Tukar nama seorang guru dalam UsersGuru (cth menambah awalan TPS), dan kosongkan cache senarai guru. */
  const namakan = (p, lama, baharu) => { const d = p.ss.sheets.UsersGuru.d, b = d.find((r) => r[1] === lama); b[1] = baharu; p.cache.clear(); };
  uji('guru yang namanya bertanda TPS ditolak dengan mesej yang menyatakannya; guru lain dan admin tidak terjejas', () => {
    const p = baharu();
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'muatAwal').nama, 'SALIZA BINTI ABDUL GHANI');
    namakan(p, 'SALIZA BINTI ABDUL GHANI', 'TPS SALIZA BINTI ABDUL GHANI');
    const d = p.panggil(tokenUji(SALIZA), 'muatAwal');
    sama([d.peranan, d.sebab, Object.keys(d).sort()], ['TIADA', 'PINDAH', ['emel', 'peranan', 'sebab', 'sekolah', 'url', 'versi']]);
    tolak(() => p.panggil(tokenUji(SALIZA), 'senarai', '2026-11-01', '2026-11-30'), /^TIADA_AKSES: Akaun g-10000003@moe-dl\.edu\.my bertanda TPS \(telah pindah sekolah\).*e-Booking sudah ditamatkan/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').nama, 'NOR HAMIDAH BINTI AHMAD');
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'muatAwal').admin, true);
  });
  uji('TPS dikenali sebagai perkataan penuh di mana-mana dalam nama, tanpa mengira huruf; nama yang sekadar mengandungi huruf itu tidak disekat', () => {
    ['SALIZA BINTI ABDUL GHANI (TPS)', 'tps - SALIZA BINTI ABDUL GHANI', 'SALIZA BINTI ABDUL GHANI TPS 2026'].forEach((n) => {
      const p = baharu();
      namakan(p, 'SALIZA BINTI ABDUL GHANI', n);
      sama([p.panggil(tokenUji(SALIZA), 'muatAwal').sebab], ['PINDAH']);
      tolak(() => p.panggil(tokenUji(SALIZA), 'senarai', '2026-11-01', '2026-11-30'), /bertanda TPS/);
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
    tolak(() => p.panggil(tokenUji(SALIZA), 'senarai', '2026-11-01', '2026-11-30'), /bertanda TPS/);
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
    assert.deepStrictEqual([s.modul.length > 0, s.hariIni, s.hari.length], [true, '2026-11-16', 1]);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ringkas(s.hari[0]))), ['2026-11-16', { GURU: 3, TIADA: 1 }, { GURU: 2, TIADA: 1 }]);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    ['stCatat_', 'stBaca_', 'stKemas_', 'stPanggilan_', 'stTarikh_'].forEach((f) => tolak(() => p.panggil(tokenUji(ADMIN), f), /Fungsi tidak dikenali/));
  });
  uji('tiada emel atau nama disimpan: hanya kiraan dan cincangan pendek; hari bertukar = cincangan dibuang, kiraan kekal; lebih 40 hari = dipadam', () => {
    const p = baharu();
    p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAZLIZA), 'muatAwal'); p.panggil(tokenUji(LUAR), 'muatAwal');
    const kunci = 'ST_2026-11-16', simpan = p.props.get(kunci);
    assert.ok(!/@|moe-dl|kusess/i.test(simpan), simpan);
    assert.ok(/^\{"b":\{.*"s":\{/.test(simpan) && simpan.length < 400, simpan);
    p.jam = '2026-11-17 10:00:00';
    p.panggil(tokenUji(ADMIN), 'muatAwal');
    const lama = JSON.parse(p.props.get(kunci));
    assert.deepStrictEqual([lama.s, JSON.parse(JSON.stringify(lama.b))], [undefined, { GURU: 3, TIADA: 1 }]);
    const s = p.panggil(tokenUji(ADMIN), 'statistik');
    assert.deepStrictEqual(s.hari.map((h) => h.t).slice(1), ['2026-11-16']);
    assert.ok(s.hari[0].t > '2026-11-16');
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
