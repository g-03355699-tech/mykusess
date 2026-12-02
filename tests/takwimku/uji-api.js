/* Ujian API Takwimku (apps-script/takwimku/Takwimku.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/takwimku/uji-api.js */
const assert = require('assert');
const { muatPelayan, tokenUji } = require('./mock-gas');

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

const ADMIN = 'ibrahim.kadri@kusess.edu.my', PK = 'pk.hem@kusess.edu.my', GURU = 'g-10000001@moe-dl.edu.my', IBU = 'ibu@gmail.com';
const ta = tokenUji(ADMIN), tp = tokenUji(PK), tg = tokenUji(GURU);
function baharu() { const p = muatPelayan(); p.jam = '2026-11-29 10:00:00'; return p; }
/** Pelayan dengan pentadbir ditetapkan dan cuti sudah disegerakkan. */
function sedia() { const p = baharu(); p.panggil(ta, 'simpanTetapan', { pentadbir: [PK], paparan: 'bulan' }); p.panggil(ta, 'segerak'); return p; }
const tab = (p) => p.ss.sheets.Takwim;
const AKT = { k: 'akademik', tajuk: 'Peperiksaan Akhir Tahun', mula: '2026-11-30', akhir: '2026-12-03', masaMula: '08:00', masaTamat: '13:00', tempat: 'Dewan Besar', catatan: 'Tingkatan 1-4' };

console.log('\n== Bacaan terbuka (tanpa log masuk) ==');
{
  const p = baharu();
  uji('Sheet kosong: orang awam boleh membuka takwim; tiada tab dicipta oleh bacaan', () => {
    const d = p.panggil('', 'muatAwal');
    sama([d.versi, d.peranan, d.emel, d.hariIni, d.dari, d.hingga, d.acara, d.kalendar, d.paparan, d.tetapan === undefined],
      ['1.3.0', 'AWAM', '', '2026-11-29', '2026-01-01', '2026-12-31', [], ['umum', 'pentadbiran', 'akademik', 'hem', 'kokurikulum'], 'bulan', true]);
    sama(Object.keys(p.ss.sheets), ['Sheet1']);
    sama(p.panggil('', 'senarai', '2026-01-01', '2026-12-31').acara, []);
  });
  uji('tulisan tanpa log masuk / token palsu ditolak; fungsi dalaman tidak boleh dipanggil', () => {
    tolak(() => p.panggil('', 'simpan', AKT), /^SESI_TAMAT/);
    tolak(() => p.panggil('', 'padam', 'x'), /^SESI_TAMAT/);
    tolak(() => p.panggil('', 'simpanTetapan', { pentadbir: [IBU] }), /^SESI_TAMAT/);
    tolak(() => p.panggil('', 'segerak'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(ADMIN, { __sig: 'palsu' }), 'simpan', AKT), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(ADMIN, { __sig: 'palsu' }), 'muatAwal'), /^SESI_TAMAT/);
    ['segerak_', 'tab_', 'tetapan_', 'takwimkuUji', 'takwimSegerak', 'sahToken_', 'doPost', 'constructor', ''].forEach((f) => tolak(() => p.panggil(ta, f), /Fungsi tidak dikenali/));
    sama(Object.keys(p.ss.sheets), ['Sheet1']); assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
  });
  uji('tempoh tidak sah ditolak', () => {
    tolak(() => p.panggil('', 'senarai', '2026-12-31', '2026-01-01'), /Tempoh tidak sah/);
    tolak(() => p.panggil('', 'senarai', 'esok', 'lusa'), /Tempoh tidak sah/);
    tolak(() => p.panggil('', 'senarai', '2020-01-01', '2026-12-31'), /Tempoh terlalu panjang/);
  });
}

console.log('\n== Peranan: admin menetapkan pentadbir ==');
{
  const p = baharu();
  uji('guru / ibu bapa yang log masuk kekal AWAM dan tidak boleh menulis atau mengubah tetapan', () => {
    [tg, tokenUji(IBU), tp].forEach((t) => {
      assert.strictEqual(p.panggil(t, 'muatAwal').peranan, 'AWAM');
      tolak(() => p.panggil(t, 'simpan', AKT), /^TIADA_AKSES: Akaun .* bukan pentadbir Takwimku/);
      tolak(() => p.panggil(t, 'padam', 'tk1'), /^TIADA_AKSES/);
      tolak(() => p.panggil(t, 'simpanTetapan', { pentadbir: [GURU] }), /^TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah tetapan Takwimku/);
      tolak(() => p.panggil(t, 'segerak'), /^TIADA_AKSES: Hanya admin MyKUSESS/);
    });
    sama(Object.keys(p.ss.sheets), ['Sheet1']);
  });
  uji('admin menyimpan senarai pentadbir (teks bebas: baris, koma, huruf besar) → pentadbir boleh menulis, yang lain tidak', () => {
    const t = p.panggil(ta, 'simpanTetapan', { pentadbir: ' PK.HEM@kusess.edu.my,\npk.koku@kusess.edu.my ; pk.hem@kusess.edu.my', paparan: 'minggu', autoCuti: false });
    sama([t.pentadbir, t.paparan, t.autoCuti, t.oleh, t.dikemasKini], [[PK, 'pk.koku@kusess.edu.my'], 'minggu', false, ADMIN, '2026-11-29 10:00:00']);
    sama([p.panggil(tp, 'muatAwal').peranan, p.panggil(tp, 'muatAwal').tetapan === undefined, p.panggil(tg, 'muatAwal').peranan, p.panggil('', 'muatAwal').paparan], ['PENTADBIR', true, 'AWAM', 'minggu']);
    const a = p.panggil(ta, 'muatAwal');
    sama([a.peranan, a.tetapan.pentadbir.length, a.tetapan.segerak], ['ADMIN', 2, null]);
    tolak(() => p.panggil(tp, 'simpanTetapan', { pentadbir: [] }), /^TIADA_AKSES/);
    tolak(() => p.panggil(ta, 'simpanTetapan', { pentadbir: 'bukan emel' }), /Alamat emel tidak sah: bukan/);
    tolak(() => p.panggil(ta, 'simpanTetapan', null), /Tetapan tidak sah/);
    // pentadbir dibuang → hilang akses serta-merta
    p.panggil(ta, 'simpanTetapan', { pentadbir: [] });
    tolak(() => p.panggil(tp, 'simpan', AKT), /^TIADA_AKSES/);
  });
}

console.log('\n== Aktiviti: tambah, ubah, padam ==');
{
  const p = baharu();
  p.panggil(ta, 'simpanTetapan', { pentadbir: [PK] });
  let id = '';
  uji('pentadbir menambah aktiviti: helaian kosong dinamakan Takwim, tajuk lajur ditulis, tarikh & masa kekal sebagai teks', () => {
    const h = p.panggil(tp, 'simpan', AKT);
    id = h.acara.id;
    assert.ok(/^tk[0-9a-f]{10}$/.test(id), id);
    sama(Object.keys(p.ss.sheets), ['Takwim']);
    sama(tab(p).d[0], ['ID', 'Kalendar', 'Tajuk', 'Tarikh Mula', 'Tarikh Akhir', 'Masa Mula', 'Masa Tamat', 'Tempat', 'Catatan', 'Sumber', 'Dikemas Kini Oleh', 'Dikemas Kini']);
    sama(tab(p).d[1], [id, 'akademik', 'Peperiksaan Akhir Tahun', '2026-11-30', '2026-12-03', '08:00', '13:00', 'Dewan Besar', 'Tingkatan 1-4', '', PK, '2026-11-29 10:00:00']);
    sama(h.acara, Object.assign({ id, auto: '' }, AKT));
  });
  uji('orang awam melihatnya; acara berbilang hari muncul dalam setiap tempoh yang bertindih', () => {
    sama(p.panggil('', 'muatAwal').acara, [Object.assign({ id, auto: '' }, AKT)]);
    sama(p.panggil('', 'senarai', '2026-12-03', '2026-12-03').acara.length, 1);
    sama(p.panggil('', 'senarai', '2026-12-04', '2026-12-31').acara.length, 0);
    sama(p.panggil('', 'senarai', '2026-11-01', '2026-11-29').acara.length, 0);
  });
  uji('pentadbir mengubah aktiviti: baris yang sama dikemas kini, lajur tambahan dalam Sheet tidak disentuh', () => {
    tab(p).d[0].push('Nota Dalaman'); tab(p).d[1].push('jangan padam');
    const h = p.panggil(tp, 'simpan', Object.assign({}, AKT, { id, k: 'hem', tajuk: '  Peperiksaan   Akhir Tahun 2026 ', akhir: '2026-12-04', masaMula: '', masaTamat: '', tempat: '' }));
    sama([h.acara.k, h.acara.tajuk, h.acara.akhir, h.acara.masaMula], ['hem', 'Peperiksaan Akhir Tahun 2026', '2026-12-04', '']);
    sama([tab(p).d.length, tab(p).d[1][0], tab(p).d[1][1], tab(p).d[1][4], tab(p).d[1][5], tab(p).d[1][12]], [2, id, 'hem', '2026-12-04', '', 'jangan padam']);
  });
  uji('kalendar Pentadbiran (v1.3.0): aktiviti disimpan, dibaca dan boleh dipindahkan dari kalendar lain; nama kalendar yang ditaip dalam Sheet tidak peka huruf besar', () => {
    const p = sedia();          // Sheet berasingan: ujian lain dalam bahagian ini mengira baris
    const h = p.panggil(tp, 'simpan', { k: 'pentadbiran', tajuk: 'Mesyuarat Guru Bil 1/2027', mula: '2026-12-30' });
    sama([h.acara.k, h.acara.tajuk, h.acara.mula, h.acara.akhir], ['pentadbiran', 'Mesyuarat Guru Bil 1/2027', '2026-12-30', '2026-12-30']);
    const baris = tab(p).d.find((x) => x[0] === h.acara.id);
    sama(baris[1], 'pentadbiran');
    const hariItu = () => p.panggil('', 'senarai', '2026-12-30', '2026-12-30').acara.filter((a) => a.tajuk === 'Mesyuarat Guru Bil 1/2027').map((a) => a.k);          // hari itu juga cuti persekolahan (kalendar umum)
    sama(hariItu(), ['pentadbiran']);
    const pindah = p.panggil(tp, 'simpan', { id: h.acara.id, k: 'umum', tajuk: 'Mesyuarat Guru Bil 1/2027', mula: '2026-12-30' });
    sama(pindah.acara.k, 'umum');
    sama(p.panggil(tp, 'simpan', { id: h.acara.id, k: 'pentadbiran', tajuk: 'Mesyuarat Guru Bil 1/2027', mula: '2026-12-30' }).acara.k, 'pentadbiran');
    baris[1] = 'Pentadbiran';                                   // ditaip tangan dalam Google Sheet
    p.cache.clear();
    sama(hariItu(), ['pentadbiran']);
  });
  uji('nilai tidak sah ditolak dengan mesej yang jelas; formula tidak ditulis sebagai formula', () => {
    const cuba = (lain) => () => p.panggil(tp, 'simpan', Object.assign({}, AKT, lain));
    tolak(cuba({ k: 'sukan' }), /Pilih kalendar/);
    tolak(cuba({ tajuk: '  ' }), /Isi tajuk aktiviti/);
    tolak(cuba({ tajuk: 'x'.repeat(121) }), /Tajuk terlalu panjang/);
    tolak(cuba({ mula: '2026-02-30' }), /Tarikh mula tidak sah/);
    tolak(cuba({ akhir: '2026-11-01' }), /Tarikh akhir tidak boleh lebih awal/);
    tolak(cuba({ akhir: '2028-01-01' }), /Aktiviti terlalu panjang/);
    tolak(cuba({ masaMula: '25:00' }), /Masa mula tidak sah/);
    tolak(cuba({ masaMula: '', masaTamat: '10:00' }), /Isi masa mula/);
    tolak(cuba({ mula: '2026-12-01', akhir: '2026-12-01', masaMula: '10:00', masaTamat: '09:00' }), /Masa tamat mesti selepas masa mula/);
    tolak(cuba({ catatan: 'x'.repeat(1001) }), /Catatan terlalu panjang/);
    tolak(cuba({ id: 'tk0000000000' }), /tidak dijumpai/);
    assert.strictEqual(tab(p).d.length, 2);
    const h = p.panggil(tp, 'simpan', { k: 'kokurikulum', tajuk: '=HYPERLINK("http://x")', mula: '2026-12-10', catatan: '+60123' });
    const r = tab(p).d.find((x) => x[0] === h.acara.id);
    // Google tiruan membuang awalan ' seperti Sheets: nilai disimpan sebagai TEKS, bukan formula
    sama([r[2], r[8], h.acara.akhir], ['=HYPERLINK("http://x")', '+60123', '2026-12-10']);
    assert.strictEqual(p.nilai('nilaiSel_')('=1+1'), "'=1+1");
    p.panggil(tp, 'padam', h.acara.id);
  });
  uji('pentadbir memadam: baris dibuang selepas disalin ke tab "Takwim Dipadam"; padam kali kedua ditolak', () => {
    sama(p.panggil(tp, 'padam', id), { ok: true, tajuk: 'Peperiksaan Akhir Tahun 2026' });
    sama([tab(p).d.length, p.panggil('', 'muatAwal').acara], [1, []]);
    const d = p.ss.sheets['Takwim Dipadam'].d;
    assert.ok(d.length === 3 && d[2][1] === PK && /Peperiksaan Akhir Tahun 2026/.test(d[2][3]));
    tolak(() => p.panggil(tp, 'padam', id), /tidak dijumpai/);
  });
  uji('baris yang ditaip terus dalam Sheet dibaca (tarikh d/m/yyyy, masa AM/PM); baris tidak lengkap dilangkau', () => {
    tab(p).d.push(['', 'HEM', 'Gotong-royong asrama', '5/12/2026', '', '8:30 AM', '2.00 ptg', 'Asrama', '', '', '', '']);
    tab(p).d.push(['', 'sukan', 'Kalendar tidak dikenali', '2026-12-06', '', '', '', '', '', '', '', '']);
    tab(p).d.push(['', 'umum', '', '2026-12-07', '', '', '', '', '', '', '', '']);
    tab(p).d.push(['', 'umum', 'Tarikh rosak', 'esok', '', '', '', '', '', '', '', '']);
    p.cache.clear();
    const a = p.panggil('', 'muatAwal').acara;
    sama(a.map((x) => [x.id, x.k, x.tajuk, x.mula, x.akhir, x.masaMula, x.masaTamat]), [['b2', 'hem', 'Gotong-royong asrama', '2026-12-05', '2026-12-05', '08:30', '14:00']]);
  });
}

console.log('\n== Kalendar Umum automatik: cuti umum (ICS) + cuti persekolahan KPM ==');
{
  const p = baharu();
  uji('segerak: hanya cuti seluruh negara dan cuti Selangor dalam tahun ini & tahun hadapan; perayaan dan negeri lain dibuang', () => {
    const h = p.panggil(ta, 'segerak');
    sama([h.cuti, h.kpm, h.tambah, h.kemas, h.buang, h.ralat, h.oleh], [5, 16, 21, 0, 0, '', ADMIN]);
    const a = p.panggil('', 'senarai', '2026-01-01', '2027-12-31').acara;
    assert.ok(a.every((x) => x.k === 'umum' && x.id && (x.auto === 'cuti' || x.auto === 'kpm')));
    sama(a.filter((x) => x.auto === 'cuti').map((x) => [x.mula, x.akhir, x.tajuk]), [
      ['2026-12-11', '2026-12-11', 'Hari Keputeraan Sultan Selangor'], ['2026-12-25', '2026-12-25', 'Hari Natal (Krismas)'], ['2027-01-01', '2027-01-01', 'Hari Tahun Baru'],
      ['2027-02-06', '2027-02-07', 'Tahun Baru Cina'], ['2027-03-10', '2027-03-10', 'Hari Raya Aidil Fitri (tentatif)']]);
    const s = a.find((x) => x.tajuk === 'Hari Keputeraan Sultan Selangor'), r = a.find((x) => /Aidil Fitri/.test(x.tajuk));
    sama([s.catatan, r.catatan], ['Cuti umum negeri Selangor.', 'Cuti umum seluruh negara. Tarikh tentatif dan mungkin berubah.']);
  });
  uji('cuti persekolahan Kumpulan B daripada Kalendar Akademik KPM 2026 & 2027', () => {
    const a = p.panggil('', 'senarai', '2026-01-01', '2027-12-31').acara.filter((x) => x.auto === 'kpm');
    const cari = (t, y) => a.filter((x) => x.tajuk === t && x.mula.slice(0, 4) === y).map((x) => x.mula + '…' + x.akhir);
    sama([cari('Cuti Akhir Persekolahan', '2026'), cari('Cuti Penggal 1', '2027'), cari('Cuti Pertengahan Tahun', '2027'), cari('Cuti Penggal 2', '2027'), cari('Cuti Akhir Persekolahan', '2027'), cari('Hari pertama persekolahan sesi 2027', '2027')],
      [['2026-12-05…2026-12-31'], ['2027-03-06…2027-03-14'], ['2027-05-22…2027-06-06'], ['2027-08-28…2027-09-05'], ['2027-12-04…2027-12-31'], ['2027-01-04…2027-01-04']]);
    assert.ok(/Kalendar Akademik KPM 2027, Kumpulan B/.test(a.find((x) => x.mula === '2027-03-06').catatan));
  });
  uji('segerak sekali lagi tidak menggandakan; tarikh tentatif yang berubah dikemas kini; cuti akan datang yang hilang dibuang', () => {
    const bil = tab(p).d.length;
    sama([p.panggil(ta, 'segerak').tambah, tab(p).d.length], [0, bil]);
    p.icsAcara = p.icsAcara.filter((x) => !/Aidil Fitri|Natal/.test(x[2])).concat([['20270311', '20270312', 'Hari Raya Aidil Fitri (tentatif)', 'Cuti umum\\nTarikh adalah tentatif dan mungkin berubah.']]);
    const h = p.panggil(ta, 'segerak');
    sama([h.tambah, h.buang], [1, 2]);
    const a = p.panggil('', 'senarai', '2026-12-01', '2027-12-31').acara;
    sama([a.filter((x) => /Aidil Fitri/.test(x.tajuk)).map((x) => x.mula), a.some((x) => /Natal/.test(x.tajuk))], [['2027-03-11'], false]);
  });
  uji('acara automatik yang diubah pentadbir tidak ditimpa; yang dipadam tidak ditambah semula', () => {
    p.panggil(ta, 'simpanTetapan', { pentadbir: [PK] });
    const a = p.panggil('', 'senarai', '2026-12-01', '2027-12-31').acara;
    const sultan = a.find((x) => /Sultan Selangor/.test(x.tajuk)), tbc = a.find((x) => x.tajuk === 'Tahun Baru Cina');
    const h = p.panggil(tp, 'simpan', Object.assign({}, sultan, { tajuk: 'Hari Keputeraan DYMM Sultan Selangor', catatan: 'Cuti negeri' }));
    assert.strictEqual(h.acara.auto, '');
    p.panggil(tp, 'padam', tbc.id);
    const s = p.panggil(ta, 'segerak');
    sama([s.tambah, s.kemas, s.buang], [0, 0, 0]);
    const b = p.panggil('', 'senarai', '2026-12-01', '2027-12-31').acara;
    sama([b.filter((x) => /Sultan Selangor/.test(x.tajuk)).map((x) => x.tajuk), b.some((x) => x.tajuk === 'Tahun Baru Cina')], [['Hari Keputeraan DYMM Sultan Selangor'], false]);
  });
  uji('kalendar Google tidak dapat dibaca: cuti sedia ada kekal, cuti KPM tetap diisi, ralat dilaporkan kepada admin', () => {
    const q = baharu(); q.icsKod = 404;
    const h = q.panggil(ta, 'segerak');
    sama([h.cuti, h.kpm, h.tambah, /tidak dapat dibaca daripada kalendar Google: HTTP 404/.test(h.ralat)], [0, 16, 16, true]);
    p.icsKod = 500;
    const bil = tab(p).d.length, g = p.panggil(ta, 'segerak');
    sama([g.buang, tab(p).d.length, /HTTP 500/.test(p.panggil(ta, 'muatAwal').tetapan.segerak.ralat)], [0, bil, true]);
  });
}

console.log('\n== Pemasangan & pencetus ==');
{
  uji('takwimkuUji: mencipta tab, mengisi cuti, memasang SATU pencetus mingguan; pencetus menghormati tetapan "cuti automatik"', () => {
    const p = baharu(), log = [];
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('takwimkuUji')(); p.nilai('takwimkuUji')();
    sama([p.pencetus, tab(p).d.length, log.some((x) => /Segerak cuti/.test(x)), log.some((x) => /Semakan token Firebase/.test(x))], [['takwimSegerak'], 22, true, true]);
    p.panggil(ta, 'simpanTetapan', { pentadbir: [], autoCuti: false });
    p.url.length = 0; p.nilai('takwimSegerak')();
    sama(p.url, []);
    p.panggil(ta, 'simpanTetapan', { pentadbir: [], autoCuti: true });
    p.nilai('takwimSegerak')();
    sama(p.url, ['ics']);
  });
  uji('Sheet yang sudah ada helaian berisi: tab Takwim ditambah, helaian lain tidak disentuh', () => {
    const p = baharu();
    p.ss.sheets.Sheet1.d = [['data orang lain']];
    p.panggil(ta, 'segerak');
    sama([Object.keys(p.ss.sheets).sort(), p.ss.sheets.Sheet1.d], [['Sheet1', 'Takwim'], [['data orang lain']]]);
  });
}

console.log('\n== Statistik penggunaan (portal: Admin → Statistik) ==');
{
  uji('pelawat tanpa log masuk dikira sebagai bukaan (AWAM) tanpa bilangan pengguna; pentadbir dan admin dikira sebagai pengguna; hanya admin membaca statistik', () => {
    const p = sedia();
    p.panggil('', 'muatAwal'); p.panggil('', 'muatAwal'); p.panggil('', 'senarai', '2026-11-01', '2026-11-30');
    p.panggil(tp, 'muatAwal'); p.panggil(tp, 'muatAwal'); p.panggil(tg, 'muatAwal'); p.panggil(ta, 'muatAwal');
    const s = p.panggil(ta, 'statistik');
    sama([s.modul, s.hariIni, s.hari.length, s.hari[0].t, s.hari[0].buka, s.hari[0].pengguna],
      ['takwimku', '2026-11-29', 1, '2026-11-29', { AWAM: 3, PENTADBIR: 2, ADMIN: 1 }, { AWAM: 1, PENTADBIR: 1, ADMIN: 1 }]);      // AWAM 1 = guru yang log masuk (bukan pentadbir)
    tolak(() => p.panggil(tp, 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    tolak(() => p.panggil('', 'statistik'), /SESI_TAMAT|log masuk/i);
    assert.ok(!/@/.test(p.props.get('ST_2026-11-29')));
    ['stCatat_', 'stBaca_', 'stKemas_', 'stPanggilan_'].forEach((f) => tolak(() => p.panggil(ta, f), /Fungsi tidak dikenali/));
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
