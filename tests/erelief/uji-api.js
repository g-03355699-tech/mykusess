/* Ujian API e-Relief (apps-script/erelief/Erelief.gs) dalam Node dengan Google tiruan.
 * Guna: node tests/erelief/uji-api.js */
const assert = require('assert');
const { muatPelayan, isiData, isiGanti, isiTelefon, tokenUji, PDF_UJI, JPG_UJI, PNG_UJI, KEPALA, ID_PDF, ID_IMEJ, ID_REKOD, ID_GURU } = require('./mock-gas');

let lulus = 0; const gagalList = [];
function uji(nama, fn) {
  try { fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, process.env.RALAT_PENUH ? 60 : 1).join('\n      ')); }
}
function tolak(fn, pola) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, 'sepatutnya ditolak');
  assert.ok(err.api, 'ralat mesti datang daripada API: ' + err.message);
  assert.ok(pola.test(err.message), 'mesej "' + err.message + '" tidak sepadan ' + pola);
}
const sama = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const HAMIDAH = 'g-10000001@moe-dl.edu.my', HAZLIZA = 'hazliza@kusess.edu.my', SALIZA = 'g-10000003@moe-dl.edu.my', FAWAZ = 'g-10000004@moe-dl.edu.my';
const LUAR = 'g-99999999@moe-dl.edu.my', MURID = 'm-1234567@moe-dl.edu.my', ADMIN = 'ibrahim.kadri@kusess.edu.my';
const borang = (lain) => Object.assign({ nama: 'NOR HAMIDAH BINTI AHMAD', sebab: 'Kursus (KURSUS)', mula: '2026-11-30', hingga: '2026-11-30',
  penganjur: 'JPN', tempat: 'JPN Selangor', relief: 'Ya', jenisDokumen: 'Surat Panggilan', nota: 'Kursus kurikulum' }, lain || {});
const barisAkhir = (p) => p.ss.sheets['e-Relief'].d[p.ss.sheets['e-Relief'].d.length - 1];

console.log('\n== Akses: hanya guru dalam UsersGuru ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 10:00:00';
  uji('token tiada / palsu ditolak; fungsi dalaman tidak boleh dipanggil', () => {
    tolak(() => p.panggil('', 'muatAwal'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { __sig: 'palsu' }), 'senarai', '2026-11-01', '2026-11-30'), /^SESI_TAMAT/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { aud: 'lain' }), 'muatAwal'), /^AKSES_DITOLAK/);
    tolak(() => p.panggil(tokenUji(HAMIDAH, { firebase: { sign_in_provider: 'password' } }), 'muatAwal'), /^AKSES_DITOLAK/);
    ['guru_', 'bacaRekod_', 'bacaGanti_', 'tabGanti_', 'amaranTabGanti_', 'tetapan_', 'failLampiran_', 'wajibGuru_', 'sahToken_', 'ereliefUji', 'doPost', 'constructor', ''].forEach((f) =>
      tolak(() => p.panggil(tokenUji(ADMIN), f), /Fungsi tidak dikenali/));
  });
  uji('guru dalam UsersGuru (emel tidak peka huruf): peranan GURU, senarai nama guru, tetapan lalai', () => {
    const d = p.panggil(tokenUji(HAZLIZA), 'muatAwal');
    assert.strictEqual(d.peranan, 'GURU'); assert.strictEqual(d.nama, 'HAZLIZA BINTI ABD HALIM'); assert.strictEqual(d.admin, false);
    sama(d.guru, ['HAZLIZA BINTI ABD HALIM', 'NOR FAWAZZAHIN BIN SHAARI', 'NOR HAMIDAH BINTI AHMAD', 'SALIZA BINTI ABDUL GHANI']);
    assert.strictEqual(d.tetapan.jamLewat, 14); assert.strictEqual(d.tetapan.pilihan.sebab.length, 23);
    assert.ok(d.tetapan.pilihan.sebab.includes('Cuti Kecemasan  (EL)'));
    sama(d.tetapan.pilihan.penganjur, ['KPM', 'JPN', 'PPD', 'LAIN-LAIN AGENSI KERAJAAN', 'LAIN-LAIN AGENSI BUKAN KERAJAAN', 'SEKOLAH', 'PERSATUAN GURU']);
    assert.strictEqual(d.kini, '2026-11-29 10:00:00'); assert.strictEqual(d.versi, '1.12.0');
  });
  uji('bukan guru (guru sekolah lain, murid, Gmail): peranan TIADA; semua fungsi lain ditolak dengan amaran', () => {
    [LUAR, MURID, 'orang@gmail.com'].forEach((e) => {
      const d = p.panggil(tokenUji(e), 'muatAwal');
      assert.strictEqual(d.peranan, 'TIADA'); assert.strictEqual(d.sebab, 'BUKAN_GURU'); assert.strictEqual(d.guru, undefined); assert.strictEqual(d.tetapan, undefined);
      tolak(() => p.panggil(tokenUji(e), 'senarai', '2026-11-01', '2026-11-30'), /^TIADA_AKSES: Akaun .* tiada dalam senarai guru SM Sains Kuala Selangor/);
      tolak(() => p.panggil(tokenUji(e), 'hantar', borang(), {}), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'lampiran', '2026-11-23 09:15:02|2', 'dokumen'), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'simpanTetapan', { jamLewat: 23 }), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'rekodSaya', 2026), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'kemaskini', '2026-11-23 09:15:02|2', { nota: 'x' }, {}), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'padam', '2026-11-23 09:15:02|2'), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'analisis', 2026), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'penggantian', '2026-11-30'), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'analisisGanti', 2026), /^TIADA_AKSES/);
    });
    assert.strictEqual(p.ss.sheets['e-Relief'].d.length, 5);
  });
  uji('admin MyKUSESS boleh masuk walaupun tiada dalam UsersGuru', () => {
    const d = p.panggil(tokenUji(ADMIN), 'muatAwal');
    assert.strictEqual(d.peranan, 'GURU'); assert.strictEqual(d.admin, true); assert.strictEqual(d.dalamSenarai, false);
  });

  console.log('\n== Senarai ==');
  uji('November 2026: rekod sedia ada (teks tarikh AppSheet & sel tarikh) dibaca, disusun ikut tarikh mula terkini', () => {
    const s = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-01', '2026-11-30');
    sama(s.rekod.map((r) => [r.nama, r.mula, r.hingga, r.hari, r.lewat]), [
      ['HAZLIZA BINTI ABD HALIM', '2026-11-30', '2026-12-03', 4, false],
      ['SALIZA BINTI ABDUL GHANI', '2026-11-25', '2026-11-25', 1, true],      // diisi 24 Nov 4:40 petang untuk 25 Nov → lewat
      ['NOR HAMIDAH BINTI AHMAD', '2026-11-25', '2026-11-25', 1, false]]);
    assert.strictEqual(s.rekod[2].masa, '2026-11-23 09:15:02'); assert.strictEqual(s.rekod[2].penganjur, 'PPD');
    assert.strictEqual(s.rekod[1].sebab, 'Appointment/time slip (APPO)'); assert.strictEqual(s.rekod[1].nota, 'Temu janji');
  });
  uji('cuti berbilang hari muncul dalam setiap bulan yang ditindihnya; Oktober: ruang berganda pada sebab dikekalkan', () => {
    sama(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-12-01', '2026-12-31').rekod.map((r) => r.nama), ['HAZLIZA BINTI ABD HALIM']);
    const o = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-10-01', '2026-10-31').rekod;
    assert.strictEqual(o.length, 1); assert.strictEqual(o[0].sebab, 'Cuti Kecemasan  (EL)'); assert.strictEqual(o[0].mula, '2026-10-05'); assert.strictEqual(o[0].lewat, true);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-09-01', '2026-09-30').rekod.length, 0);
  });
  uji('lampiran: ada/tiada dipaparkan kepada semua, tetapi hanya pemilik & admin boleh membukanya', () => {
    const lihat = (e) => p.panggil(tokenUji(e), 'senarai', '2026-11-01', '2026-11-30').rekod.map((r) => [r.adaDokumen, r.adaImej, r.bolehLampiran]);
    sama(lihat(HAMIDAH), [[false, false, false], [false, true, false], [true, false, true]]);
    sama(lihat(SALIZA), [[false, false, false], [false, true, true], [true, false, false]]);
    sama(lihat(ADMIN), [[false, false, true], [false, true, true], [true, false, true]]);
  });
  uji('tempoh tidak sah ditolak', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-30', '2026-11-01'), /Tempoh senarai tidak sah/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-13-01', '2026-13-30'), /tidak sah/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2020-01-01', '2026-12-31'), /terlalu panjang/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai'), /tidak sah/);
  });

  console.log('\n== Hantar borang ==');
  uji('borang sah: baris ditulis ikut tajuk lajur; emel = akaun Google; masa = waktu Malaysia; tidak lewat', () => {
    const r = p.panggil(tokenUji(HAMIDAH), 'hantar', borang(), {});
    assert.strictEqual(r.lewat, false); assert.strictEqual(r.hari, 1); assert.strictEqual(r.masa, '2026-11-29 10:00:00');
    const b = barisAkhir(p);
    assert.strictEqual(b.length, 13);
    assert.strictEqual(b[0].getTime(), p.sel('2026-11-29 10:00:00').getTime());
    assert.strictEqual(b[3].getTime(), p.sel('2026-11-30 00:00:00').getTime()); assert.strictEqual(b[4].getTime(), b[3].getTime());
    sama([b[1], b[2], b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12]],
      ['NOR HAMIDAH BINTI AHMAD', 'Kursus (KURSUS)', 'JPN', 'JPN Selangor', 'Kursus kurikulum', 'Ya', HAMIDAH, 'Surat Panggilan', '', '']);
  });
  uji('had lewat: tepat 2:00:00 petang hari sebelumnya masih tidak lewat; 2:00:01 petang lewat; cuti hari yang sama lewat', () => {
    p.jam = '2026-11-29 14:00:00';
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ sebab: 'Bengkel (BENGKEL)' }), {}).lewat, false);
    p.jam = '2026-11-29 14:00:01';
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ sebab: 'Taklimat (TAKLIMAT)' }), {}).lewat, true);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ mula: '2026-11-29', hingga: '2026-11-29', sebab: 'Cuti Sakit (MC)' }), {}).lewat, true);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ mula: '2026-12-01', hingga: '2026-12-02' }), {}).lewat, false);
    const s = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-29', '2026-11-30').rekod.filter((r) => r.nama === 'NOR HAMIDAH BINTI AHMAD');
    sama(s.map((r) => [r.sebab, r.lewat]).sort(), [['Bengkel (BENGKEL)', false], ['Cuti Sakit (MC)', true], ['Kursus (KURSUS)', false], ['Taklimat (TAKLIMAT)', true]]);
    p.jam = '2026-11-29 10:00:00';
  });
  uji('lampiran PDF → folder PDF, gambar → folder gambar; sel menyimpan laluan "Folder/fail" seperti AppSheet', () => {
    const r = p.panggil(tokenUji(FAWAZ), 'hantar', borang({ nama: 'NOR FAWAZZAHIN BIN SHAARI' }), { dokumen: { data: PDF_UJI }, imej: { data: JPG_UJI } });
    const b = barisAkhir(p);
    assert.ok(/^e-Relief_Files_\/eRelief_20261129_1000\d\d_NOR_FAWAZZAHIN_BIN_SHAARI\.pdf$/.test(b[11]), b[11]);
    assert.ok(/^e-Relief_Images\/eRelief_20261129_1000\d\d_NOR_FAWAZZAHIN_BIN_SHAARI\.jpg$/.test(b[12]), b[12]);
    const fail = [...p.drive.fail.values()];
    assert.strictEqual(fail.find((f) => f.nama === b[11].split('/')[1]).folder, ID_PDF);
    assert.strictEqual(fail.find((f) => f.nama === b[12].split('/')[1]).folder, ID_IMEJ);
    const s = p.panggil(tokenUji(FAWAZ), 'senarai', '2026-11-30', '2026-11-30').rekod.find((x) => x.masa === r.masa);
    assert.strictEqual(Buffer.from(p.panggil(tokenUji(FAWAZ), 'lampiran', s.id, 'dokumen').data, 'base64').toString().slice(0, 4), '%PDF');
    assert.strictEqual(p.panggil(tokenUji(FAWAZ), 'lampiran', s.id, 'imej').jenis, 'image/jpeg');
  });
  uji('lampiran salah jenis / terlalu besar ditolak dan tiada fail atau baris ditinggalkan', () => {
    const baris = p.ss.sheets['e-Relief'].d.length, bilFail = p.drive.fail.size;
    const b = borang({ nama: 'SALIZA BINTI ABDUL GHANI' });
    tolak(() => p.panggil(tokenUji(SALIZA), 'hantar', b, { dokumen: { data: JPG_UJI } }), /hanya fail PDF/);
    tolak(() => p.panggil(tokenUji(SALIZA), 'hantar', b, { imej: { data: PDF_UJI } }), /hanya gambar JPG atau PNG/);
    tolak(() => p.panggil(tokenUji(SALIZA), 'hantar', b, { imej: { data: Buffer.from('<svg onload=alert(1)>').toString('base64') } }), /hanya gambar/);
    tolak(() => p.panggil(tokenUji(SALIZA), 'hantar', b, { dokumen: { data: Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(5 * 1024 * 1024)]).toString('base64') } }), /melebihi 5 MB/);
    assert.strictEqual(p.ss.sheets['e-Relief'].d.length, baris); assert.strictEqual(p.drive.fail.size, bilFail);
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'hantar', b, { imej: { data: PNG_UJI } }).ok, true);
    assert.ok(/\.png$/.test(barisAkhir(p)[12]));
  });
  uji('pengesahan: nama luar senarai, sebab rekaan, tarikh songsang/tidak sah, medan wajib kosong', () => {
    const t = tokenUji(HAZLIZA), b = (x) => borang(Object.assign({ nama: 'HAZLIZA BINTI ABD HALIM' }, x));
    tolak(() => p.panggil(t, 'hantar', b({ nama: 'ORANG LAIN' }), {}), /tiada dalam senarai guru/);
    tolak(() => p.panggil(t, 'hantar', b({ nama: '' }), {}), /Sila pilih "Nama"/);
    tolak(() => p.panggil(t, 'hantar', b({ sebab: 'Malas' }), {}), /Sila pilih "Sebab"/);
    tolak(() => p.panggil(t, 'hantar', b({ mula: '2026-12-05', hingga: '2026-12-04' }), {}), /tidak boleh lebih awal/);
    tolak(() => p.panggil(t, 'hantar', b({ mula: '2026-02-30' }), {}), /tidak sah/);
    tolak(() => p.panggil(t, 'hantar', b({ mula: '2024-01-01', hingga: '2024-01-01' }), {}), /terlalu jauh/);
    tolak(() => p.panggil(t, 'hantar', b({ mula: '2026-12-01', hingga: '2027-12-31' }), {}), /terlalu panjang/);
    tolak(() => p.panggil(t, 'hantar', b({ relief: '' }), {}), /Sila isi "Adakah perlu direlief\?"/);
    tolak(() => p.panggil(t, 'hantar', b({ relief: 'Mungkin' }), {}), /tidak sah/);
    tolak(() => p.panggil(t, 'hantar', b({ penganjur: 'NASA' }), {}), /tidak sah/);
    tolak(() => p.panggil(t, 'hantar', null, null), /Sila pilih/);
  });
  uji('medan pilihan boleh dikosongkan; teks bebas tidak boleh menjadi formula; pilihan dipadankan tanpa mengira huruf/ruang', () => {
    const r = p.panggil(tokenUji(HAZLIZA), 'hantar', { nama: 'hazliza binti abd halim', sebab: 'cuti kecemasan (el)', mula: '2026-12-10', hingga: '2026-12-11',
      relief: 'tidak. ada guru lain yang akan ganti suka sama suka (jual beli kelas)', tempat: '=HYPERLINK("http://jahat")', nota: '  +60123  \n baris dua ' }, {});
    assert.strictEqual(r.hari, 2);
    const b = barisAkhir(p);
    sama([b[1], b[2], b[5], b[6], b[7], b[8], b[10]], ['HAZLIZA BINTI ABD HALIM', 'Cuti Kecemasan  (EL)', '', '=HYPERLINK("http://jahat")', '+60123 baris dua',
      'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)', '']);   // tiruan membuang apostrofe pelindung; "=" tanpa apostrofe akan menggagalkan ujian
  });
  uji('rekod yang sama ditolak; hantar semula dengan cid yang sama tidak menulis dua kali', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'hantar', borang(), {}), /Rekod yang sama sudah wujud untuk NOR HAMIDAH BINTI AHMAD/);
    const sebelum = p.ss.sheets['e-Relief'].d.length;
    const b = borang({ mula: '2026-12-15', hingga: '2026-12-15', cid: 'abcdefgh12345678' });
    const r1 = p.panggil(tokenUji(HAMIDAH), 'hantar', b, { dokumen: { data: PDF_UJI } });
    const r2 = p.panggil(tokenUji(HAMIDAH), 'hantar', b, { dokumen: { data: PDF_UJI } });
    assert.strictEqual(r2.sudahDiterima, true); assert.strictEqual(r2.masa, r1.masa);
    assert.strictEqual(p.ss.sheets['e-Relief'].d.length, sebelum + 1);
  });
  uji('Timestamp (kunci AppSheet) sentiasa unik walaupun dua borang dihantar pada saat yang sama', () => {
    const a = p.panggil(tokenUji(HAZLIZA), 'hantar', borang({ nama: 'HAZLIZA BINTI ABD HALIM', mula: '2026-12-20', hingga: '2026-12-20' }), {});
    const b = p.panggil(tokenUji(SALIZA), 'hantar', borang({ nama: 'SALIZA BINTI ABDUL GHANI', mula: '2026-12-20', hingga: '2026-12-20' }), {});
    assert.notStrictEqual(a.masa, b.masa);
    const masa = p.ss.sheets['e-Relief'].d.slice(1).map((r) => p.nilai('teksMasa_')(r[0]));
    assert.strictEqual(new Set(masa).size, masa.length);
  });
  uji('mengisi bagi pihak guru lain dibenarkan: Nama = guru itu, emel = pengisi; kedua-duanya boleh membuka lampiran', () => {
    p.panggil(tokenUji(SALIZA), 'hantar', borang({ nama: 'NOR FAWAZZAHIN BIN SHAARI', sebab: 'Cuti Sakit (MC)', mula: '2026-12-22', hingga: '2026-12-22' }), { dokumen: { data: PDF_UJI } });
    const b = barisAkhir(p);
    assert.strictEqual(b[1], 'NOR FAWAZZAHIN BIN SHAARI'); assert.strictEqual(b[9], SALIZA);
    const id = (e) => p.panggil(tokenUji(e), 'senarai', '2026-12-22', '2026-12-22').rekod[0];
    assert.strictEqual(id(SALIZA).bolehLampiran, true); assert.strictEqual(id(FAWAZ).bolehLampiran, true); assert.strictEqual(id(HAMIDAH).bolehLampiran, false);
    assert.ok(p.panggil(tokenUji(FAWAZ), 'lampiran', id(FAWAZ).id, 'dokumen').data);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'lampiran', id(HAMIDAH).id, 'dokumen'), /^TIADA_AKSES: Lampiran hanya boleh dibuka/);
  });

  console.log('\n== Lampiran rekod lama (AppSheet) ==');
  uji('laluan relatif AppSheet dibuka daripada folder yang betul; guru lain ditolak; admin dibenarkan', () => {
    const r = p.panggil(tokenUji(HAMIDAH), 'lampiran', '2026-11-23 09:15:02|2', 'dokumen');
    assert.strictEqual(r.nama, 'lama1.pdf'); assert.strictEqual(r.jenis, 'application/pdf');
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'lampiran', '2026-11-24 16:40:11|3', 'imej').nama, 'lama2.jpg');
    tolak(() => p.panggil(tokenUji(SALIZA), 'lampiran', '2026-11-23 09:15:02|2', 'dokumen'), /^TIADA_AKSES/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'lampiran', '2026-11-23 09:15:02|2', 'imej'), /tidak dijumpai/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'lampiran', '2026-11-23 09:15:02|2', 'nota'), /tidak sah/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'lampiran', '1999-01-01 00:00:00|99', 'dokumen'), /Rekod tidak dijumpai/);
  });
  uji('nombor baris berubah (baris dipadam dalam Sheet): rekod masih dijumpai melalui Timestamp', () => {
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'lampiran', '2026-11-23 09:15:02|77', 'dokumen').nama, 'lama1.pdf');
  });
  uji('sel yang menunjuk ke fail Drive di LUAR folder e-Relief tidak dihidangkan', () => {
    const luar = p.drive.folder.get('folder-lain-xxxxxxxxxxxxxxxxxxxx').createFile(p.sandbox.Utilities.newBlob([37, 80, 68, 70], 'application/pdf', 'gaji.pdf'));
    p.ss.sheets['e-Relief'].d[1][11] = 'https://drive.google.com/file/d/' + luar.getId() + '/view';
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'lampiran', '2026-11-23 09:15:02|2', 'dokumen'), /tidak dijumpai dalam folder e-Relief/);
    const dalam = [...p.drive.fail.values()].find((f) => f.nama === 'lama1.pdf');
    p.ss.sheets['e-Relief'].d[1][11] = 'https://drive.google.com/open?id=' + dalam.getId();
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'lampiran', '2026-11-23 09:15:02|2', 'dokumen').nama, 'lama1.pdf');
  });
}

console.log('\n== Tetapan borang (admin MyKUSESS) ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 13:00:00';
  uji('guru biasa tidak boleh mengubah tetapan', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'simpanTetapan', { jamLewat: 23 }), /^TIADA_AKSES: Hanya admin MyKUSESS/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.jamLewat, 14);
  });
  uji('admin mengubah label, pilihan, medan dipapar/wajib, jam lewat & tempoh lalai → terus berkuat kuasa untuk guru', () => {
    const t = p.panggil(tokenUji(ADMIN), 'muatAwal').tetapan;
    t.jamLewat = 12; t.tempoh = 'bulan'; t.amaranLewat = 'Lewat! Isi sebelum {jam}.';
    t.medan.sebab.label = 'Sebab tidak hadir'; t.medan.penganjur.papar = false; t.medan.relief.wajib = false; t.medan.tempat.wajib = true;
    t.pilihan.sebab = t.pilihan.sebab.concat(['Program Sekolah (PROG)', '  ', 'kursus (kursus)']);     // kosong & pendua dibuang
    t.pilihan.jenisDokumen = ['Surat Panggilan', 'Memo'];
    t.rahsia = 'x'; t.medan.baharu = { label: 'Medan rekaan', wajib: true, papar: true };
    const s = p.panggil(tokenUji(ADMIN), 'simpanTetapan', t);
    assert.strictEqual(s.jamLewat, 12); assert.strictEqual(s.tempoh, 'bulan'); assert.strictEqual(s.pilihan.sebab.length, 24);
    assert.strictEqual(s.rahsia, undefined); assert.strictEqual(s.medan.baharu, undefined);
    const g = p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan;
    assert.strictEqual(g.medan.sebab.label, 'Sebab tidak hadir'); assert.strictEqual(g.medan.penganjur.papar, false); sama(g.pilihan.jenisDokumen, ['Surat Panggilan', 'Memo']);
  });
  uji('borang mengikut tetapan baharu: pilihan baharu diterima, medan tersembunyi diabaikan, wajib baharu dikuatkuasakan, jam lewat 12', () => {
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ sebab: 'Program Sekolah (PROG)', tempat: '', relief: '' }), {}), /Sila isi "Tempat"/);
    const r = p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ sebab: 'Program Sekolah (PROG)', relief: '', jenisDokumen: 'Memo', penganjur: 'NASA' }), {});
    assert.strictEqual(r.lewat, true);      // 1:00 petang, had kini 12:00 tengah hari
    const b = barisAkhir(p);
    sama([b[2], b[5], b[8], b[10]], ['Program Sekolah (PROG)', '', '', 'Memo']);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ mula: '2026-12-08', hingga: '2026-12-08', jenisDokumen: 'Sijil Cuti Sakit' }), {}), /tidak sah/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-25', '2026-11-25').rekod.find((x) => x.nama === 'NOR HAMIDAH BINTI AHMAD').lewat, false);
  });
  uji('tanpaLampiran: lalai kosong (semua sebab memerlukan lampiran); admin menyimpan pengecualian; pendua, kosong & nilai bukan senarai dibuang', () => {
    p.panggil(tokenUji(ADMIN), 'simpanTetapan', null);
    sama(p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.tanpaLampiran, []);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'simpanTetapan', { tanpaLampiran: ['Cuti Rehat Khas (CRK)'] }), /^TIADA_AKSES/);
    const s = p.panggil(tokenUji(ADMIN), 'simpanTetapan', { tanpaLampiran: ['Cuti Rehat Khas (CRK)', '  cuti rehat   khas (crk) ', '', null, 'Cuti Kecemasan  (EL)', 'X'.repeat(200)] });
    sama(s.tanpaLampiran, ['Cuti Rehat Khas (CRK)', 'Cuti Kecemasan  (EL)', 'X'.repeat(120)]);          // ruang berganda asal dikekalkan
    sama(p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.tanpaLampiran, s.tanpaLampiran);              // semua guru menerimanya
    assert.strictEqual(s.pilihan.sebab.length, 23); assert.strictEqual(s.jamLewat, 14);                 // tetapan lain kekal lalai
    sama(p.panggil(tokenUji(ADMIN), 'simpanTetapan', { tanpaLampiran: 'Cuti Rehat Khas (CRK)' }).tanpaLampiran, []);     // bukan senarai: diabaikan
    sama(p.panggil(tokenUji(ADMIN), 'simpanTetapan', { tanpaLampiran: Array.from({ length: 80 }, (_, i) => 'Sebab ' + i) }).tanpaLampiran.length, 60);
    sama(p.panggil(tokenUji(ADMIN), 'simpanTetapan', null).tanpaLampiran, []);
  });
  uji('medan teras tidak boleh disembunyikan; senarai pilihan kosong & nilai tidak sah ditolak / diabaikan; null = pulih lalai', () => {
    const t = p.panggil(tokenUji(ADMIN), 'muatAwal').tetapan;
    t.medan.nama.papar = false; t.medan.mula.wajib = false; t.jamLewat = 99; t.tempoh = 'abad';
    const s = p.panggil(tokenUji(ADMIN), 'simpanTetapan', t);
    assert.strictEqual(s.medan.nama.papar, true); assert.strictEqual(s.medan.mula.wajib, true); assert.strictEqual(s.jamLewat, 14); assert.strictEqual(s.tempoh, 'minggu');
    tolak(() => p.panggil(tokenUji(ADMIN), 'simpanTetapan', { pilihan: { sebab: [] } }), /tidak boleh kosong/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'simpanTetapan', { pilihan: { relief: ['  '] } }), /tidak boleh kosong/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'simpanTetapan', 'teks'), /tidak sah/);
    const lalai = p.panggil(tokenUji(ADMIN), 'simpanTetapan', null);
    assert.strictEqual(lalai.pilihan.sebab.length, 23); assert.strictEqual(lalai.medan.penganjur.papar, true); assert.strictEqual(lalai.medan.sebab.label, 'Sebab');
  });
}

console.log('\n== Keserasian Sheet: kunci Ref, susunan lajur, tab tiada, zon masa, lokaliti ==');
{
  const p = muatPelayan(); isiData(p, { kunci: 'id' }); p.jam = '2026-11-29 10:00:00';
  uji('lajur Nama menyimpan KUNCI jadual guru (cth ID): nama sebenar dipaparkan, dan rekod baharu ditulis dengan kunci yang sama', () => {
    sama(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-01', '2026-11-30').rekod.map((r) => r.nama),
      ['HAZLIZA BINTI ABD HALIM', 'SALIZA BINTI ABDUL GHANI', 'NOR HAMIDAH BINTI AHMAD']);
    p.panggil(tokenUji(HAZLIZA), 'hantar', borang({ nama: 'HAZLIZA BINTI ABD HALIM', mula: '2026-12-09', hingga: '2026-12-09' }), {});
    assert.strictEqual(barisAkhir(p)[1], 'G002');
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'senarai', '2026-12-09', '2026-12-09').rekod[0].nama, 'HAZLIZA BINTI ABD HALIM');
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'senarai', '2026-11-25', '2026-11-25').rekod.filter((r) => r.bolehLampiran).length, 0);
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'senarai', '2026-11-30', '2026-11-30').rekod[0].bolehLampiran, true);
  });
}
{
  const p = muatPelayan(); isiData(p, { rekod: false }); p.jam = '2026-11-29 10:00:00';
  const sh = p.ss.sheets['e-Relief'];
  sh.d = [['Nama', 'Catatan pejabat', 'TARIKH CUTI BERMULA', 'Tarikh cuti berakhir', 'Mengapa tidak hadir', 'timestamp', 'Alamat e-mail']];
  uji('lajur disusun lain & ada lajur asing: nilai ditulis ikut tajuk; lajur yang tiada ditambah di hujung sahaja', () => {
    p.panggil(tokenUji(HAMIDAH), 'hantar', borang(), { imej: { data: JPG_UJI } });
    sama(sh.d[0], ['Nama', 'Catatan pejabat', 'TARIKH CUTI BERMULA', 'Tarikh cuti berakhir', 'Mengapa tidak hadir', 'timestamp', 'Alamat e-mail',
      'Penganjur', 'Tempat', 'Nota:', 'Adakah perlu direlief?', 'Jenis Dokumen', 'Muat Naik Dokumen', 'Muat Naik Imej']);
    const b = sh.d[1];
    assert.strictEqual(b[0], 'NOR HAMIDAH BINTI AHMAD'); assert.strictEqual(b[1], ''); assert.strictEqual(b[4], 'Kursus (KURSUS)'); assert.strictEqual(b[6], HAMIDAH);
    assert.strictEqual(b[5].getTime(), p.sel('2026-11-29 10:00:00').getTime()); assert.strictEqual(b[7], 'JPN'); assert.ok(/\.jpg$/.test(b[13]));
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-30', '2026-11-30').rekod[0].penganjur, 'JPN');
  });
}
{
  const p = muatPelayan(); isiData(p, { tab: false }); p.jam = '2026-11-29 10:00:00';
  uji('tab e-Relief belum wujud: senarai kosong; tab dicipta dengan tajuk lajur apabila borang pertama dihantar', () => {
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-01', '2026-11-30').rekod.length, 0);
    assert.strictEqual(p.ss.sheets['e-Relief'], undefined);
    p.panggil(tokenUji(HAMIDAH), 'hantar', borang(), {});
    sama(p.ss.sheets['e-Relief'].d[0], KEPALA); assert.strictEqual(p.ss.sheets['e-Relief'].d.length, 2);
  });
}
{
  const p = muatPelayan({ tz: 'America/New_York', lokaliti: 'en_GB' }); isiData(p, { rekod: false }); p.jam = '2026-11-29 10:00:00';
  uji('zon masa Sheet berbeza: sel tetap memaparkan waktu Malaysia; teks hari/bulan (en_GB) ditafsir dengan betul', () => {
    p.panggil(tokenUji(HAMIDAH), 'hantar', borang(), {});
    const b = barisAkhir(p);
    assert.strictEqual(p.sandbox.Utilities.formatDate(b[0], 'America/New_York', 'yyyy-MM-dd HH:mm:ss'), '2026-11-29 10:00:00');
    assert.strictEqual(p.sandbox.Utilities.formatDate(b[3], 'America/New_York', 'yyyy-MM-dd HH:mm:ss'), '2026-11-30 00:00:00');
    p.ss.sheets['e-Relief'].d.push(['28/11/2026 15:30:00', 'SALIZA BINTI ABDUL GHANI', 'Cuti Sakit (MC)', '1/12/2026', '2/12/2026', '', '', '', 'Ya', SALIZA, '', '', '']);
    const r = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-12-01', '2026-12-31').rekod;
    sama(r.map((x) => [x.nama, x.mula, x.hingga, x.masa, x.lewat]), [['SALIZA BINTI ABDUL GHANI', '2026-12-01', '2026-12-02', '2026-11-28 15:30:00', false]]);
    const f = p.nilai('teksMasa_');
    assert.strictEqual(f('13/1/2026'), '2026-01-13 00:00:00'); assert.strictEqual(f('1/13/2026 2:05:09 PM'), '2026-01-13 14:05:09');
    assert.strictEqual(f('2026-03-04T07:08'), '2026-03-04 07:08:00'); assert.strictEqual(f('entah'), ''); assert.strictEqual(f(''), '');
  });
}
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 10:00:00';
  p.ssGuru.tiadaAkses = true;
  uji('sheet guru tidak dapat dibaca: guru ditolak dengan mesej "tidak dapat disemak" (bukan "bukan guru"); admin masih boleh masuk', () => {
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').sebab, 'SEMAK_GAGAL');
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-01', '2026-11-30'), /^TIADA_AKSES: Senarai guru tidak dapat disemak/);
    const a = p.panggil(tokenUji(ADMIN), 'muatAwal');
    assert.strictEqual(a.peranan, 'GURU'); assert.ok(/permission/.test(a.amaranGuru));
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'senarai', '2026-11-01', '2026-11-30').rekod.length, 3);
  });
}
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 10:00:00';
  p.drive.folder.get(ID_PDF).tiadaAkses = true;
  uji('folder lampiran tidak dapat dibuka: borang ditolak dengan mesej jelas dan tiada baris ditulis', () => {
    const sebelum = p.ss.sheets['e-Relief'].d.length;
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'hantar', borang(), { dokumen: { data: PDF_UJI }, imej: { data: JPG_UJI } }), /Folder lampiran tidak dapat dibuka/);
    assert.strictEqual(p.ss.sheets['e-Relief'].d.length, sebelum);
    assert.strictEqual([...p.drive.fail.values()].filter((f) => !f.dibuang && /^eRelief_/.test(f.nama)).length, 0);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'hantar', borang(), {}).ok, true);
  });
}

console.log('\n== Rekod Saya & Analisis ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 10:00:00';
  const sh = p.ss.sheets['e-Relief'];
  // diisi oleh Saliza bagi pihak Hamidah; merentas tahun 2025 → 2026
  sh.d.push(['12/29/2025 9:00:00', 'NOR HAMIDAH BINTI AHMAD', 'Kursus (KURSUS)', '12/30/2025', '1/2/2026', 'JPN', 'Shah Alam', 'nota rahsia', 'Ya', SALIZA, '', '', '']);
  // guru yang sudah tiada dalam UsersGuru; tiada cap masa
  sh.d.push(['', 'CIKGU LAMA SUDAH PINDAH', 'Cuti Sakit (MC)', '3/3/2025', '3/4/2025', '', '', '', '', '', '', '', '']);

  uji('rekodSaya: hanya rekod guru yang log masuk (termasuk yang diisi orang lain bagi pihaknya), ikut tahun, terkini dahulu', () => {
    const r = p.panggil(tokenUji(HAMIDAH), 'rekodSaya', 2026);
    sama(r.rekod.map((x) => [x.nama, x.mula, x.hingga, x.hari, x.lewat, x.bolehLampiran]), [
      ['NOR HAMIDAH BINTI AHMAD', '2026-11-25', '2026-11-25', 1, false, true],
      ['NOR HAMIDAH BINTI AHMAD', '2025-12-30', '2026-01-02', 4, false, true]]);
    sama([r.tahun, r.dari, r.hingga, r.dalamSenarai, r.nama, r.jamLewat], [2026, '2026-01-01', '2026-12-31', true, 'NOR HAMIDAH BINTI AHMAD', 14]);
    assert.strictEqual(r.rekod[0].adaDokumen, true); assert.strictEqual(r.rekod[1].emel, SALIZA);
    sama(p.panggil(tokenUji(HAMIDAH), 'rekodSaya', 2025).rekod.map((x) => x.mula), ['2025-12-30']);
    sama(p.panggil(tokenUji(HAMIDAH), 'rekodSaya', 2024).rekod, []);
    sama(p.panggil(tokenUji(HAMIDAH), 'rekodSaya', '2026').rekod.length, 2);                 // nombor sebagai teks diterima
  });
  uji('rekodSaya: guru lain hanya nampak rekod sendiri; pengisi bagi pihak orang lain tidak mendapat rekod itu', () => {
    sama(p.panggil(tokenUji(SALIZA), 'rekodSaya', 2026).rekod.map((x) => [x.nama, x.mula, x.lewat]), [['SALIZA BINTI ABDUL GHANI', '2026-11-25', true]]);
    sama(p.panggil(tokenUji(SALIZA), 'rekodSaya', 2025).rekod, []);
    sama(p.panggil(tokenUji(HAZLIZA), 'rekodSaya', 2026).rekod.map((x) => [x.mula, x.hingga, x.hari]), [['2026-11-30', '2026-12-03', 4]]);
  });
  uji('rekodSaya: admin di luar UsersGuru tiada rekod peribadi; tahun tidak sah ditolak', () => {
    const a = p.panggil(tokenUji(ADMIN), 'rekodSaya', 2026);
    assert.strictEqual(a.dalamSenarai, false); sama(a.rekod, []);
    [1999, 2101, 2026.5, 'abc', null, undefined, {}].forEach((y) => tolak(() => p.panggil(tokenUji(HAMIDAH), 'rekodSaya', y), /Tahun tidak sah/));
  });
  uji('analisis: baris padat bagi tahun dipilih + tahun sebelumnya; kamus guru/sebab/relief/penganjur', () => {
    const a = p.panggil(tokenUji(HAZLIZA), 'analisis', 2026);
    sama([a.tahun, a.dari, a.hingga, a.bilGuru, a.jamLewat, a.julatTahun], [2026, '2025-01-01', '2026-12-31', 4, 14, [2025, 2026]]);
    const baca = a.baris.map((b) => [a.guru[b[0]], a.sebab[b[1]], b[2], b[3], b[4], b[5], a.relief[b[6]], a.penganjur[b[7]], b[8]]);
    sama(baca, [
      ['NOR HAMIDAH BINTI AHMAD', 'Urusan Rasmi di Luar (EXT PROG)', '2026-11-25', '2026-11-25', 0, 2, 'Ya', 'PPD', 1],
      ['SALIZA BINTI ABDUL GHANI', 'Appointment/time slip (APPO)', '2026-11-25', '2026-11-25', 1, 1, 'Ya', '', 1],        // lewat: sehari sebelum, selepas 2 petang
      ['HAZLIZA BINTI ABD HALIM', 'Pengawas Peperiksaan Awam (INVIGILATE)', '2026-11-30', '2026-12-03', 0, 3, 'Ya', 'KPM', 0],
      ['NOR FAWAZZAHIN BIN SHAARI', 'Cuti Kecemasan (EL)', '2026-10-05', '2026-10-05', 1, 0, 'Ya', '', 0],                // lewat: pada hari cuti; ruang berganda dikemaskan
      ['NOR HAMIDAH BINTI AHMAD', 'Kursus (KURSUS)', '2025-12-30', '2026-01-02', 0, 1, 'Ya', 'JPN', 0],
      ['CIKGU LAMA SUDAH PINDAH', 'Cuti Sakit (MC)', '2025-03-03', '2025-03-04', 0, null, '', '', 0]]);
    assert.strictEqual(a.guru.length, 5);
  });
  uji('analisis: tiada nota, tempat, emel atau nama fail lampiran dihantar', () => {
    const teks = JSON.stringify(p.panggil(tokenUji(HAZLIZA), 'analisis', 2026));
    ['nota rahsia', 'Shah Alam', 'PPD Kuala Selangor', 'Hospital', 'moe-dl.edu.my', 'kusess.edu.my', 'lama1.pdf', 'lama2.jpg'].forEach((x) => assert.ok(!teks.includes(x), x + ' bocor'));
  });
  uji('analisis: tahun lain hanya membawa rekod yang bertindih; julatTahun menunjukkan tahun yang ada rekod; tahun tidak sah ditolak', () => {
    const a = p.panggil(tokenUji(HAMIDAH), 'analisis', 2027);
    sama(a.baris.map((b) => b[2]), ['2026-11-25', '2026-11-25', '2026-11-30', '2026-10-05', '2025-12-30']);
    sama(a.julatTahun, [2025, 2027]);
    sama(p.panggil(tokenUji(HAMIDAH), 'analisis', 2029).baris, []);
    sama(p.panggil(tokenUji(HAMIDAH), 'analisis', 2024).baris, []);
    [1999, 2101, '20x6', null].forEach((y) => tolak(() => p.panggil(tokenUji(HAMIDAH), 'analisis', y), /Tahun tidak sah/));
  });
  uji('analisis & rekodSaya mengikut had masa lewat semasa (tetapan admin)', () => {
    p.panggil(tokenUji(ADMIN), 'simpanTetapan', { jamLewat: 8 });
    const a = p.panggil(tokenUji(HAMIDAH), 'analisis', 2026);
    sama(a.baris.map((b) => b[4]), [0, 1, 0, 1, 1, 0]);          // kursus diisi 29 Dis 9:00 pagi untuk 30 Dis → lewat apabila had = 8 pagi
    assert.strictEqual(a.jamLewat, 8);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'rekodSaya', 2025).rekod[0].lewat, true);
    p.panggil(tokenUji(ADMIN), 'simpanTetapan', null);
  });
}
{
  const p = muatPelayan(); isiData(p, { kunci: 'id' }); p.jam = '2026-11-29 10:00:00';
  p.ssGuru.sheets.UsersGuru.d.push(['G006', 'NOR HAMIDAH BINTI AHMAD', 'hamidah@kusess.edu.my', 'Guru']);     // guru yang sama, emel kedua
  uji('guru dengan dua baris/emel dalam UsersGuru (kunci ID): Rekod Saya & lampiran berfungsi dengan emel kedua', () => {
    const r = p.panggil(tokenUji('hamidah@kusess.edu.my'), 'rekodSaya', 2026);
    sama(r.rekod.map((x) => [x.nama, x.mula, x.bolehLampiran]), [['NOR HAMIDAH BINTI AHMAD', '2026-11-25', true]]);
    assert.strictEqual(p.panggil(tokenUji('hamidah@kusess.edu.my'), 'lampiran', r.rekod[0].id, 'dokumen').nama, 'lama1.pdf');
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'analisis', 2026).bilGuru, 4);
    sama(p.panggil(tokenUji(HAMIDAH), 'analisis', 2026).guru.sort(), ['HAZLIZA BINTI ABD HALIM', 'NOR FAWAZZAHIN BIN SHAARI', 'NOR HAMIDAH BINTI AHMAD', 'SALIZA BINTI ABDUL GHANI']);
  });
}

console.log('\n== Paparan lalai minggu & kelajuan bacaan ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-25 08:00:00';       // Rabu; minggu ini = Isnin 23 – Ahad 29 Nov
  uji('paparan lalai = minggu; muatAwal membawa senarai minggu semasa (tiada panggilan kedua diperlukan)', () => {
    const d = p.panggil(tokenUji(HAMIDAH), 'muatAwal');
    assert.strictEqual(d.tetapan.tempoh, 'minggu');
    sama([d.senaraiAwal.dari, d.senaraiAwal.hingga], ['2026-11-23', '2026-11-29']);
    sama(d.senaraiAwal.rekod.map((r) => [r.nama, r.mula]), [['SALIZA BINTI ABDUL GHANI', '2026-11-25'], ['NOR HAMIDAH BINTI AHMAD', '2026-11-25']]);
    sama(d.senaraiAwal.rekod, p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-23', '2026-11-29').rekod);
    assert.strictEqual(p.panggil(tokenUji(LUAR), 'muatAwal').senaraiAwal, undefined);       // bukan guru: tiada rekod dihantar
  });
  uji('julat lalai: hari, minggu (Isnin–Ahad, merentas bulan/tahun) dan bulan', () => {
    const j = p.nilai('julatLalai_');
    sama(j('hari', '2026-11-25'), { dari: '2026-11-25', hingga: '2026-11-25' });
    sama(j('minggu', '2026-11-29'), { dari: '2026-11-23', hingga: '2026-11-29' });          // Ahad masih dalam minggu yang sama
    sama(j('minggu', '2026-11-30'), { dari: '2026-11-30', hingga: '2026-12-06' });
    sama(j('minggu', '2027-01-01'), { dari: '2026-12-28', hingga: '2027-01-03' });
    sama(j('bulan', '2028-02-10'), { dari: '2028-02-01', hingga: '2028-02-29' });
  });
  uji('tetapan yang disimpan sebelum v1.2 (lalai lama "bulan") kini memaparkan minggu; pilihan admin selepas itu dihormati', () => {
    p.props.set('ER_TETAPAN', JSON.stringify({ jamLewat: 13, tempoh: 'bulan', dikemasKini: '2026-11-20 08:00:00', oleh: ADMIN }));
    const t = p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan;
    assert.strictEqual(t.tempoh, 'minggu'); assert.strictEqual(t.jamLewat, 13);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'simpanTetapan', Object.assign(t, { tempoh: 'bulan' })).tempoh, 'bulan');
    const d = p.panggil(tokenUji(HAMIDAH), 'muatAwal');
    assert.strictEqual(d.tetapan.tempoh, 'bulan'); sama([d.senaraiAwal.dari, d.senaraiAwal.hingga], ['2026-11-01', '2026-11-30']);
    p.panggil(tokenUji(ADMIN), 'simpanTetapan', null);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.tempoh, 'minggu');
  });
}
{
  const p = muatPelayan(); isiData(p, { rekod: false }); p.jam = '2026-11-25 08:00:00';
  const sh = p.ss.sheets['e-Relief'];
  // cuti panjang yang diisi lama dahulu (baris 2) dan masih berjalan minggu ini
  sh.d.push([p.sel('2026-09-01 09:00:00'), 'HAZLIZA BINTI ABD HALIM', 'Cuti Bersalin (MATERNITY)', p.sel('2026-09-10 00:00:00'), p.sel('2026-12-08 00:00:00'), '', '', '', 'Ya', HAZLIZA, '', '', '']);
  const nama = ['NOR HAMIDAH BINTI AHMAD', 'SALIZA BINTI ABDUL GHANI', 'NOR FAWAZZAHIN BIN SHAARI'];
  for (let i = 0; i < 3000; i++) {                                           // 3000 rekod lama: 2018–Ogos 2026
    const hari = new Date(Date.UTC(2018, 0, 1 + i));
    const teks = hari.getUTCFullYear() + '-' + ('0' + (hari.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + hari.getUTCDate()).slice(-2);
    sh.d.push([p.sel(teks + ' 07:00:00'), nama[i % 3], 'Kursus (KURSUS)', p.sel(teks + ' 00:00:00'), p.sel(teks + ' 00:00:00'), 'JPN', 'Tempat ' + i, '', 'Ya', HAMIDAH, '', '', '']);
  }
  sh.d.push([p.sel('2026-11-23 09:00:00'), 'NOR HAMIDAH BINTI AHMAD', 'Cuti Sakit (MC)', p.sel('2026-11-24 00:00:00'), p.sel('2026-11-24 00:00:00'), '', '', '', 'Ya', HAMIDAH, '', '', '']);
  const kira = (fn) => { sh.selDibaca = 0; sh.bilBacaan = 0; const hasil = fn(); return { hasil, sel: sh.selDibaca, bacaan: sh.bilBacaan }; };
  const penuh = 3002 * 13;

  uji('senarai minggu daripada 3002 rekod: hanya lajur Nama & tarikh + baris yang sepadan dibaca (bukan keseluruhan rekod)', () => {
    const k = kira(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-23', '2026-11-29'));
    sama(k.hasil.rekod.map((r) => [r.nama, r.mula, r.hingga, r.sebab]), [
      ['NOR HAMIDAH BINTI AHMAD', '2026-11-24', '2026-11-24', 'Cuti Sakit (MC)'],
      ['HAZLIZA BINTI ABD HALIM', '2026-09-10', '2026-12-08', 'Cuti Bersalin (MATERNITY)']]);    // cuti panjang di baris pertama tetap dijumpai
    assert.ok(k.sel < penuh * 0.4, k.sel + ' sel dibaca daripada ' + penuh);
    assert.ok(k.bacaan <= 6, k.bacaan + ' panggilan bacaan');
  });
  uji('senarai hari & bulan: bilangan sel yang dibaca hampir sama (bergantung pada tempoh, bukan saiz Sheet)', () => {
    const h = kira(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-24', '2026-11-24'));
    assert.strictEqual(h.hasil.rekod.length, 2); assert.ok(h.sel < penuh * 0.4);
    const b = kira(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-02-01', '2026-02-28'));
    assert.strictEqual(b.hasil.rekod.length, 28); assert.ok(b.hasil.rekod.every((r) => r.mula <= '2026-02-28' && r.hingga >= '2026-02-01'));
    assert.ok(b.sel < penuh * 0.45, b.sel + ' sel');
    assert.strictEqual(kira(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2030-01-01', '2030-01-31')).hasil.rekod.length, 0);
  });
  uji('muatAwal, hantar & lampiran juga tidak membaca keseluruhan rekod', () => {
    const m = kira(() => p.panggil(tokenUji(HAMIDAH), 'muatAwal'));
    assert.strictEqual(m.hasil.senaraiAwal.rekod.length, 2); assert.ok(m.sel < penuh * 0.45, m.sel + ' sel');
    const s = kira(() => p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ mula: '2026-11-27', hingga: '2026-11-27' }), {}));
    assert.strictEqual(s.hasil.ok, true); assert.ok(s.sel < penuh * 0.45, s.sel + ' sel');
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ mula: '2026-11-27', hingga: '2026-11-27' }), {}), /Rekod yang sama sudah wujud/);
    const id = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-27', '2026-11-27').rekod.find((r) => r.sebab === 'Kursus (KURSUS)').id;
    const l = kira(() => { try { return p.panggil(tokenUji(HAMIDAH), 'lampiran', id, 'dokumen'); } catch (e) { return e.message; } });
    assert.ok(/tidak dijumpai dalam folder/.test(l.hasil) && l.sel < 400, l.hasil + ' / ' + l.sel + ' sel');     // rekod tanpa lampiran: baris itu sahaja dibaca
  });
  uji('Rekod Saya & Analisis memberi jawapan yang sama seperti bacaan penuh', () => {
    const r = p.panggil(tokenUji(HAZLIZA), 'rekodSaya', 2026);
    sama(r.rekod.map((x) => [x.mula, x.hingga, x.hari]), [['2026-09-10', '2026-12-08', 90]]);
    const a = p.panggil(tokenUji(HAMIDAH), 'analisis', 2026);
    sama(a.julatTahun, [2018, 2026]);
    const jangka = sh.d.slice(1).filter((b) => p.nilai('teksTarikh_')(b[4]) >= '2025-01-01' && p.nilai('teksTarikh_')(b[3]) <= '2026-12-31').length;
    assert.strictEqual(a.baris.length, jangka);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'rekodSaya', 2020).rekod.length, 122);        // 366 hari ÷ 3 guru
  });
}

console.log('\n== Kemas kini rekod: guru hanya menambah lampiran; admin mengubah butiran ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 10:00:00';
  const sh = p.ss.sheets['e-Relief'];
  const cari = (emel, nama) => p.panggil(tokenUji(emel), 'senarai', '2026-10-01', '2026-12-31').rekod.find((r) => r.nama === nama);
  const ID_HAMIDAH = () => cari(HAMIDAH, 'NOR HAMIDAH BINTI AHMAD').id, ID_SALIZA = () => cari(HAMIDAH, 'SALIZA BINTI ABDUL GHANI').id;
  const failAktif = () => [...p.drive.fail.values()].filter((f) => !f.dibuang);
  const GURU_SAHAJA = /^TIADA_AKSES: Guru hanya boleh menambah lampiran\. Butiran lain rekod hanya boleh diubah oleh admin MyKUSESS/;

  uji('senarai: guru boleh menambah lampiran pada rekod sendiri yang masih ada ruang kosong; hanya admin boleh mengubah (bolehEdit) & memadam', () => {
    const lihat = (e) => p.panggil(tokenUji(e), 'senarai', '2026-11-01', '2026-11-30').rekod.map((r) => [r.bolehTambahLampiran, r.bolehEdit, r.bolehPadam]);
    sama(lihat(HAMIDAH), [[false, false, false], [false, false, false], [true, false, false]]);      // Hazliza, Saliza, Hamidah (ada PDF, tiada gambar)
    sama(lihat(SALIZA), [[false, false, false], [true, false, false], [false, false, false]]);
    sama(lihat(ADMIN), [[false, true, true], [false, true, true], [false, true, true]]);
  });
  uji('guru menambah lampiran kemudian (surat rasmi baru diterima): fail ke folder betul, sel dikemas kini, semua medan lain kekal', () => {
    const asal = sh.d[2].slice();                 // baris Saliza: ada gambar, tiada PDF
    const h = p.panggil(tokenUji(SALIZA), 'kemaskini', ID_SALIZA(), { sebab: 'Appointment/time slip (APPO)', tempat: 'Hospital', nota: 'Temu janji', relief: 'Ya' }, { dokumen: { data: PDF_UJI } });
    sama(h.berubah, ['dokumen']);
    sama([h.rekod.adaDokumen, h.rekod.adaImej, h.rekod.lewat, h.rekod.bolehTambahLampiran], [true, true, true, false]);     // kedua-dua ruang kini terisi
    const b = sh.d[2];
    assert.ok(/^e-Relief_Files_\/eRelief_20261124_164011_SALIZA_BINTI_ABDUL_GHANI_k20261129_100000\.pdf$/.test(b[11]), b[11]);
    sama(b.slice(0, 11).concat(b[12]), asal.slice(0, 11).concat(asal[12]));            // Timestamp, Nama, tarikh, emel dll tidak berubah
    const f = failAktif().find((x) => x.nama === b[11].split('/')[1]);
    assert.strictEqual(f.folder, ID_PDF);
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'lampiran', ID_SALIZA(), 'dokumen').nama, f.nama);
  });
  uji('guru boleh memilih Jenis Dokumen semasa menambah lampiran jika ia masih kosong; tidak boleh menukarnya jika sudah ada', () => {
    const h = p.panggil(tokenUji(HAMIDAH), 'kemaskini', ID_HAMIDAH(), { jenisDokumen: 'Surat Panggilan' }, { imej: { data: PNG_UJI } });      // sudah "Surat Panggilan": tiada perubahan
    sama(h.berubah, ['imej']);
    assert.ok(/^e-Relief_Images\/eRelief_.*\.png$/.test(sh.d[1][12]));
    p.panggil(tokenUji(HAZLIZA), 'kemaskini', cari(HAZLIZA, 'HAZLIZA BINTI ABD HALIM').id, { jenisDokumen: 'jadual bertugas' }, { dokumen: { data: PDF_UJI } });
    sama([sh.d[3][10], /\.pdf$/.test(sh.d[3][11])], ['Jadual Bertugas', true]);
    tolak(() => p.panggil(tokenUji(HAZLIZA), 'kemaskini', cari(HAZLIZA, 'HAZLIZA BINTI ABD HALIM').id, { jenisDokumen: 'Sijil Cuti Sakit' }, { imej: { data: JPG_UJI } }), GURU_SAHAJA);
    assert.strictEqual(sh.d[3][10], 'Jadual Bertugas'); assert.strictEqual(sh.d[3][12], '');
  });
  uji('guru TIDAK boleh mengubah sebab, penganjur, tempat, relief atau nota, walaupun rekod sendiri dan walaupun disertakan lampiran', () => {
    p.panggil(tokenUji(FAWAZ), 'hantar', borang({ nama: 'NOR FAWAZZAHIN BIN SHAARI', mula: '2026-12-09', hingga: '2026-12-09' }), {});
    const id = cari(FAWAZ, 'NOR FAWAZZAHIN BIN SHAARI').id, asal = JSON.stringify(barisAkhir(p)), bil = failAktif().length;
    [{ sebab: 'Cuti Sakit (MC)' }, { penganjur: 'KPM' }, { tempat: 'Tempat lain' }, { relief: 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)' }, { nota: 'nota baharu' }, { nota: '' }].forEach((d) => {
      tolak(() => p.panggil(tokenUji(FAWAZ), 'kemaskini', id, d, {}), GURU_SAHAJA);
      tolak(() => p.panggil(tokenUji(FAWAZ), 'kemaskini', id, d, { dokumen: { data: PDF_UJI } }), GURU_SAHAJA);
    });
    assert.strictEqual(JSON.stringify(barisAkhir(p)), asal); assert.strictEqual(failAktif().length, bil);       // tiada sel berubah, tiada fail tertinggal
  });
  uji('guru TIDAK boleh mengganti lampiran sedia ada, dan mesti menyertakan sekurang-kurangnya satu fail', () => {
    const pdfLama = sh.d[1][11], imejLama = sh.d[1][12];
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'kemaskini', ID_HAMIDAH(), {}, { dokumen: { data: PDF_UJI } }), /^TIADA_AKSES: Rekod ini sudah ada lampiran PDF\. Hanya admin MyKUSESS boleh menggantikannya/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'kemaskini', ID_HAMIDAH(), {}, { imej: { data: JPG_UJI } }), /^TIADA_AKSES: Rekod ini sudah ada lampiran gambar/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'kemaskini', ID_HAMIDAH(), {}, {}), /Pilih fail PDF atau gambar untuk ditambah/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'kemaskini', ID_HAMIDAH(), { jenisDokumen: 'Surat Panggilan' }, {}), /Pilih fail PDF atau gambar untuk ditambah/);
    sama([sh.d[1][11], sh.d[1][12]], [pdfLama, imejLama]);
  });
  uji('guru lain ditolak; orang yang mengisi borang bagi pihak guru lain boleh menambah lampiran', () => {
    tolak(() => p.panggil(tokenUji(HAZLIZA), 'kemaskini', cari(FAWAZ, 'NOR FAWAZZAHIN BIN SHAARI').id, {}, { dokumen: { data: PDF_UJI } }), /^TIADA_AKSES: Lampiran hanya boleh ditambah oleh guru berkenaan/);
    p.panggil(tokenUji(SALIZA), 'hantar', borang({ nama: 'HAZLIZA BINTI ABD HALIM', mula: '2026-12-10', hingga: '2026-12-10' }), {});
    const id = p.panggil(tokenUji(SALIZA), 'senarai', '2026-12-10', '2026-12-10').rekod[0].id;
    sama(p.panggil(tokenUji(SALIZA), 'kemaskini', id, {}, { dokumen: { data: PDF_UJI } }).berubah, ['dokumen']);        // pengisi
    sama(p.panggil(tokenUji(HAZLIZA), 'kemaskini', id, {}, { imej: { data: JPG_UJI } }).berubah, ['imej']);             // guru berkenaan
    assert.strictEqual(barisAkhir(p)[9], SALIZA);                                         // emel pengisi asal dikekalkan
  });
  uji('admin mengubah butiran: sebab, penganjur, tempat, relief, jenis dokumen & nota; pilihan dipadankan dengan senarai', () => {
    const h = p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { sebab: 'kursus (kursus)', penganjur: 'jpn', tempat: '  IAB   Genting ', relief: 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)', jenisDokumen: '', nota: 'Tukar kepada kursus' }, {});
    sama(h.berubah.sort(), ['jenisDokumen', 'nota', 'penganjur', 'relief', 'sebab', 'tempat']);
    const b = sh.d[1];
    sama([b[2], b[5], b[6], b[7], b[8], b[10]], ['Kursus (KURSUS)', 'JPN', 'IAB Genting', 'Tukar kepada kursus', 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)', '']);
    assert.strictEqual(h.rekod.sebab, 'Kursus (KURSUS)'); assert.strictEqual(h.rekod.lewat, false);
    sama(p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { sebab: 'Kursus (KURSUS)', penganjur: 'JPN', tempat: 'IAB Genting' }, {}).berubah, []);   // tiada perubahan → tiada tulisan
  });
  uji('admin mengganti lampiran: sel menunjuk fail baharu; fail lama tidak dipadam', () => {
    const lama = sh.d[1][11];
    sama(p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), {}, { dokumen: { data: PDF_UJI } }).berubah, ['dokumen']);
    assert.notStrictEqual(sh.d[1][11], lama);
    assert.ok(failAktif().some((x) => x.nama === 'lama1.pdf')); assert.strictEqual(failAktif().find((x) => x.nama === sh.d[1][11].split('/')[1]).folder, ID_PDF);
  });
  uji('nama, tarikh, emel & Timestamp tidak boleh diubah melalui kemaskini, walaupun oleh admin', () => {
    const asal = sh.d[1].slice();
    const h = p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { nama: 'HAZLIZA BINTI ABD HALIM', mula: '2026-12-25', hingga: '2026-12-26', masa: '2026-01-01 00:00:00', emel: 'lain@x.my', nota: 'cuba ubah tarikh' }, {});
    sama(h.berubah, ['nota']);
    sama([0, 1, 3, 4, 9].map((c) => sh.d[1][c]), [0, 1, 3, 4, 9].map((c) => asal[c]));
    assert.strictEqual(h.rekod.mula, '2026-11-25'); assert.strictEqual(h.rekod.nama, 'NOR HAMIDAH BINTI AHMAD');
  });
  uji('pengesahan (admin): pilihan rekaan, sebab kosong, fail salah jenis, id tidak wujud, formula; tiada fail tertinggal', () => {
    const bil = failAktif().length, asal = JSON.stringify(sh.d[1]);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { sebab: 'Bercuti ke Bali' }, {}), /Pilihan "Sebab" tidak sah/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { sebab: '' }, {}), /Sila isi "Sebab"/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { relief: '' }, {}), /Sila isi "Adakah perlu direlief\?"/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { penganjur: 'NASA' }, {}), /Pilihan "Penganjur" tidak sah/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { nota: 'ok' }, { dokumen: { data: JPG_UJI } }), /hanya fail PDF/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { penganjur: 'NASA' }, { dokumen: { data: PDF_UJI } }), /tidak sah/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', '2020-01-01 00:00:00|999', { nota: 'x' }, {}), /Rekod tidak dijumpai/);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'kemaskini', '', {}, { imej: { data: JPG_UJI } }), /Rekod tidak dijumpai/);
    tolak(() => p.panggil(tokenUji(SALIZA), 'kemaskini', ID_SALIZA(), {}, { dokumen: { data: JPG_UJI } }), /hanya fail PDF/);
    assert.strictEqual(JSON.stringify(sh.d[1]), asal); assert.strictEqual(failAktif().length, bil);
    p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { tempat: '=HYPERLINK("http://jahat")' }, {});
    assert.strictEqual(sh.d[1][6], '=HYPERLINK("http://jahat")');       // ditulis sebagai teks ('=…), bukan formula
  });
  uji('nilai lama di luar senarai pilihan semasa (rekod AppSheet) dikekalkan apabila admin mengubah medan lain atau guru menambah lampiran', () => {
    sh.d.push(['11/26/2026 8:00:00', 'NOR HAMIDAH BINTI AHMAD', 'Sebab Lama AppSheet', '11/28/2026', '11/28/2026', 'PIBG', '', '', 'Mungkin', HAMIDAH, '', '', '']);
    const id = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-28', '2026-11-28').rekod[0].id;
    sama(p.panggil(tokenUji(HAMIDAH), 'kemaskini', id, { sebab: 'Sebab Lama AppSheet', penganjur: 'PIBG', relief: 'Mungkin', nota: '' }, { imej: { data: JPG_UJI } }).berubah, ['imej']);
    sama(p.panggil(tokenUji(ADMIN), 'kemaskini', id, { sebab: 'Sebab Lama AppSheet', penganjur: 'PIBG', relief: 'Mungkin', nota: 'tambah nota' }, {}).berubah, ['nota']);
    sama([barisAkhir(p)[2], barisAkhir(p)[5], barisAkhir(p)[8], barisAkhir(p)[7]], ['Sebab Lama AppSheet', 'PIBG', 'Mungkin', 'tambah nota']);
  });
  uji('admin menukar sebab sehingga menjadi pendua rekod lain ditolak; baris yang beralih masih dijumpai melalui Timestamp', () => {
    p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ sebab: 'Bengkel (BENGKEL)', mula: '2026-12-15', hingga: '2026-12-15' }), {});
    p.jam = '2026-11-29 10:00:05';
    p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ sebab: 'Taklimat (TAKLIMAT)', mula: '2026-12-15', hingga: '2026-12-15' }), {});
    const dua = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-12-15', '2026-12-15').rekod, taklimat = dua.find((r) => /TAKLIMAT/.test(r.sebab));
    tolak(() => p.panggil(tokenUji(ADMIN), 'kemaskini', taklimat.id, { sebab: 'Bengkel (BENGKEL)' }, {}), /Rekod lain dengan tarikh dan sebab yang sama sudah wujud/);
    sh.d.splice(2, 1);                                                                   // satu baris dipadam dalam Sheet: nombor baris beralih
    sama(p.panggil(tokenUji(HAMIDAH), 'kemaskini', taklimat.id, {}, { dokumen: { data: PDF_UJI } }).berubah, ['dokumen']);
    assert.ok(/\.pdf$/.test(barisAkhir(p)[11])); assert.strictEqual(barisAkhir(p)[2], 'Taklimat (TAKLIMAT)');
  });
  uji('medan yang disembunyikan admin tidak boleh diubah melalui kemaskini', () => {
    const t = p.panggil(tokenUji(ADMIN), 'muatAwal').tetapan;
    t.medan.tempat.papar = false; t.medan.imej.papar = false;
    p.panggil(tokenUji(ADMIN), 'simpanTetapan', t);
    const sebelum = [sh.d[1][6], sh.d[1][12]];
    sama(p.panggil(tokenUji(ADMIN), 'kemaskini', ID_HAMIDAH(), { tempat: 'Tempat baharu', nota: 'n2' }, { imej: { data: JPG_UJI } }).berubah, ['nota']);
    sama([sh.d[1][6], sh.d[1][12]], sebelum);
    p.panggil(tokenUji(ADMIN), 'simpanTetapan', null);
  });
}

console.log('\n== Log masuk dengan mana-mana emel pada baris guru (DELIMa atau @kusess.edu.my) ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 10:00:00';
  const g = p.ssGuru.sheets.UsersGuru;
  // susunan sebenar yang biasa: emel DELIMa dalam satu lajur, emel sekolah dalam lajur lain
  g.d[1] = ['ID', 'Nama', 'Emel', 'Jawatan', 'Telefon', 'Emel KUSESS'];
  g.d[2] = ['G001', 'NOR HAMIDAH BINTI AHMAD', 'g-10000001@moe-dl.edu.my', 'Guru', '012', 'Hamidah.Ahmad@kusess.edu.my'];
  g.d.push(['G007', 'IBRAHIM BIN KADRI', 'g-03355699@moe-dl.edu.my', 'Guru', '013', 'ibrahim.kadri@kusess.edu.my']);
  g.d.push(['G008', 'GURU DUA EMEL SATU SEL', 'g-10000008@moe-dl.edu.my; dua.emel@kusess.edu.my', 'Guru', '', '']);
  g.d.push(['G009', 'GURU EMEL JAUH', '', 'Guru'].concat(new Array(24).fill(''), ['jauh@kusess.edu.my']));      // emel di lajur ke-29
  g.d.push(['G010', 'GURU A', 'g-10000010@moe-dl.edu.my', 'Guru', '', 'pejabat@kusess.edu.my']);
  g.d.push(['G011', 'GURU B', 'g-10000011@moe-dl.edu.my', 'Guru', '', 'pejabat@kusess.edu.my']);
  const sh = p.ss.sheets['e-Relief'];
  sh.d.push(['11/20/2026 9:00:00', 'IBRAHIM BIN KADRI', 'Kursus (KURSUS)', '11/26/2026', '11/27/2026', 'JPN', 'Shah Alam', '', 'Ya', 'g-03355699@moe-dl.edu.my', '', 'e-Relief_Files_/lama1.pdf', '']);

  uji('emel @kusess.edu.my pada baris yang sama dikenali sebagai guru yang sama dengan ID DELIMa (nama daripada UsersGuru)', () => {
    const k = p.panggil(tokenUji('ibrahim.kadri@kusess.edu.my'), 'muatAwal'), m = p.panggil(tokenUji('g-03355699@moe-dl.edu.my'), 'muatAwal');
    sama([k.nama, k.dalamSenarai, k.admin, k.peranan], ['IBRAHIM BIN KADRI', true, true, 'GURU']);
    sama([m.nama, m.dalamSenarai, m.admin], ['IBRAHIM BIN KADRI', true, false]);
    assert.strictEqual(p.panggil(tokenUji('HAMIDAH.ahmad@KUSESS.edu.my'), 'muatAwal').nama, 'NOR HAMIDAH BINTI AHMAD');
    assert.strictEqual(k.guru.filter((n) => n === 'IBRAHIM BIN KADRI').length, 1);
  });
  uji('Rekod Saya, lampiran & kemas kini berfungsi dengan mana-mana satu emel guru itu', () => {
    ['ibrahim.kadri@kusess.edu.my', 'g-03355699@moe-dl.edu.my'].forEach((e) => {
      const r = p.panggil(tokenUji(e), 'rekodSaya', 2026);
      const admin = e === 'ibrahim.kadri@kusess.edu.my';       // emel ini juga admin MyKUSESS: boleh mengubah; ID DELIMa: tambah lampiran sahaja
      sama([r.dalamSenarai, r.nama, r.rekod.map((x) => [x.nama, x.mula, x.hari, x.bolehLampiran, x.bolehEdit, x.bolehTambahLampiran])],
        [true, 'IBRAHIM BIN KADRI', [['IBRAHIM BIN KADRI', '2026-11-26', 2, true, admin, !admin]]]);
      assert.strictEqual(p.panggil(tokenUji(e), 'lampiran', r.rekod[0].id, 'dokumen').nama, 'lama1.pdf');
    });
    const id = p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-26', '2026-11-26').rekod[0].id;
    sama(p.panggil(tokenUji('hamidah.ahmad@kusess.edu.my'), 'kemaskini', p.panggil(tokenUji(HAMIDAH), 'rekodSaya', 2026).rekod[0].id, {}, { imej: { data: JPG_UJI } }).berubah, ['imej']);
    tolak(() => p.panggil(tokenUji('hamidah.ahmad@kusess.edu.my'), 'kemaskini', id, {}, { imej: { data: JPG_UJI } }), /^TIADA_AKSES: Lampiran hanya boleh ditambah oleh guru berkenaan/);
  });
  uji('borang yang dihantar dengan emel sekolah direkod atas nama guru UsersGuru; emel pengisi = emel log masuk', () => {
    const h = p.panggil(tokenUji('ibrahim.kadri@kusess.edu.my'), 'hantar', borang({ nama: 'IBRAHIM BIN KADRI', mula: '2026-12-08', hingga: '2026-12-08' }), {});
    assert.strictEqual(h.nama, 'IBRAHIM BIN KADRI');
    sama([barisAkhir(p)[1], barisAkhir(p)[9]], ['IBRAHIM BIN KADRI', 'ibrahim.kadri@kusess.edu.my']);
    assert.strictEqual(p.panggil(tokenUji('g-03355699@moe-dl.edu.my'), 'rekodSaya', 2026).rekod.length, 2);      // sama guru, kedua-dua rekod
  });
  uji('dua emel dalam satu sel & emel di lajur jauh dikenali; emel yang dikongsi guru berlainan (cth pejabat) ditolak', () => {
    assert.strictEqual(p.panggil(tokenUji('dua.emel@kusess.edu.my'), 'muatAwal').nama, 'GURU DUA EMEL SATU SEL');
    assert.strictEqual(p.panggil(tokenUji('g-10000008@moe-dl.edu.my'), 'muatAwal').nama, 'GURU DUA EMEL SATU SEL');
    assert.strictEqual(p.panggil(tokenUji('jauh@kusess.edu.my'), 'muatAwal').nama, 'GURU EMEL JAUH');
    assert.strictEqual(p.panggil(tokenUji('pejabat@kusess.edu.my'), 'muatAwal').peranan, 'TIADA');
    tolak(() => p.panggil(tokenUji('pejabat@kusess.edu.my'), 'senarai', '2026-11-01', '2026-11-30'), /^TIADA_AKSES/);
    assert.strictEqual(p.panggil(tokenUji('g-10000010@moe-dl.edu.my'), 'muatAwal').nama, 'GURU A');
    assert.strictEqual(p.panggil(tokenUji(LUAR), 'muatAwal').peranan, 'TIADA');
  });
}

console.log('\n== Padam rekod (admin MyKUSESS) ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-11-29 10:00:00';
  const sh = p.ss.sheets['e-Relief'];
  const senaraiNov = (e) => p.panggil(tokenUji(e), 'senarai', '2026-10-01', '2026-12-31').rekod;
  const idNama = (nama) => senaraiNov(ADMIN).find((r) => r.nama === nama).id;
  const fail = (nama) => [...p.drive.fail.values()].find((f) => f.nama === nama);

  uji('hanya admin melihat rekod sebagai boleh dipadam; guru (termasuk pemilik rekod) ditolak dan tiada apa-apa berubah', () => {
    assert.ok(senaraiNov(ADMIN).every((r) => r.bolehPadam === true)); assert.ok(senaraiNov(HAMIDAH).every((r) => r.bolehPadam === false));
    const sebelum = JSON.stringify(sh.d);
    [HAMIDAH, SALIZA, HAZLIZA].forEach((e) => tolak(() => p.panggil(tokenUji(e), 'padam', idNama('NOR HAMIDAH BINTI AHMAD')), /^TIADA_AKSES: Hanya admin MyKUSESS boleh memadam/));
    assert.strictEqual(JSON.stringify(sh.d), sebelum); assert.strictEqual(p.ss.sheets['e-Relief Dipadam'], undefined);
    assert.strictEqual(fail('lama1.pdf').dibuang, false);
  });
  uji('admin memadam rekod: baris hilang daripada tab e-Relief, salinan + masa & emel admin dalam tab "e-Relief Dipadam", PDF ke Tong Sampah', () => {
    const asal = sh.d[1].slice(), bil = sh.d.length;
    const h = p.panggil(tokenUji(ADMIN), 'padam', idNama('NOR HAMIDAH BINTI AHMAD'));
    sama([h.ok, h.nama, h.mula, h.hingga, h.lampiranDibuang, h.lampiranGagal], [true, 'NOR HAMIDAH BINTI AHMAD', '2026-11-25', '2026-11-25', 1, 0]);
    assert.strictEqual(sh.d.length, bil - 1); assert.ok(!sh.d.some((b) => b[1] === 'NOR HAMIDAH BINTI AHMAD'));
    const arkib = p.ss.sheets['e-Relief Dipadam'].d;
    sama(arkib[0], ['Dipadam pada', 'Dipadam oleh'].concat(KEPALA));
    assert.strictEqual(p.nilai('teksMasa_')(arkib[1][0]), '2026-11-29 10:00:00'); assert.strictEqual(arkib[1][1], ADMIN);
    sama(JSON.parse(JSON.stringify(arkib[1].slice(2))), JSON.parse(JSON.stringify(asal)));
    assert.strictEqual(fail('lama1.pdf').dibuang, true); assert.strictEqual(fail('lama2.jpg').dibuang, false);     // lampiran rekod lain tidak disentuh
    assert.ok(!senaraiNov(HAMIDAH).some((r) => r.nama === 'NOR HAMIDAH BINTI AHMAD'));
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'rekodSaya', 2026).rekod.length, 0);
  });
  uji('padam kali kedua / id tidak wujud ditolak; rekod lain masih utuh dan lampirannya masih boleh dibuka', () => {
    tolak(() => p.panggil(tokenUji(ADMIN), 'padam', '2026-11-23 09:15:02|2'), /Rekod tidak dijumpai/);
    tolak(() => p.panggil(tokenUji(ADMIN), 'padam', ''), /Rekod tidak dijumpai/);
    assert.strictEqual(p.ss.sheets['e-Relief Dipadam'].d.length, 2);
    sama(senaraiNov(ADMIN).map((r) => r.nama).sort(), ['HAZLIZA BINTI ABD HALIM', 'NOR FAWAZZAHIN BIN SHAARI', 'SALIZA BINTI ABDUL GHANI']);
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'lampiran', idNama('SALIZA BINTI ABDUL GHANI'), 'imej').nama, 'lama2.jpg');
  });
  uji('nombor baris sudah beralih (id lama): rekod yang betul dipadam melalui Timestamp, bukan baris di kedudukan itu', () => {
    const idLama = '2026-10-05 08:00:00|5';                    // Fawaz dahulu di baris 5; kini di baris 4 selepas satu baris dipadam
    assert.strictEqual(sh.d[3][1], 'NOR FAWAZZAHIN BIN SHAARI');
    const h = p.panggil(tokenUji(ADMIN), 'padam', idLama);
    assert.strictEqual(h.nama, 'NOR FAWAZZAHIN BIN SHAARI'); assert.strictEqual(h.lampiranDibuang, 0);
    sama(sh.d.slice(1).map((b) => b[1]), ['SALIZA BINTI ABDUL GHANI', 'HAZLIZA BINTI ABD HALIM']);
    assert.strictEqual(p.ss.sheets['e-Relief Dipadam'].d.length, 3);
  });
  uji('lampiran yang tidak dapat dialihkan ke Tong Sampah (fail milik akaun lain): rekod tetap dipadam dan dilaporkan', () => {
    fail('lama2.jpg').terkunci = true;
    const h = p.panggil(tokenUji(ADMIN), 'padam', idNama('SALIZA BINTI ABDUL GHANI'));
    sama([h.lampiranDibuang, h.lampiranGagal], [0, 1]);
    assert.ok(!sh.d.some((b) => b[1] === 'SALIZA BINTI ABDUL GHANI')); assert.strictEqual(fail('lama2.jpg').dibuang, false);
  });
  uji('rekod baharu dengan PDF + gambar: kedua-dua fail ke Tong Sampah; fail di luar folder e-Relief tidak pernah disentuh', () => {
    p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ mula: '2026-12-01', hingga: '2026-12-01' }), { dokumen: { data: PDF_UJI }, imej: { data: JPG_UJI } });
    const b = barisAkhir(p), pdf = fail(b[11].split('/')[1]), imej = fail(b[12].split('/')[1]);
    const luar = p.drive.folder.get('folder-lain-xxxxxxxxxxxxxxxxxxxx').createFile(p.sandbox.Utilities.newBlob([1, 2, 3], 'application/pdf', 'rahsia.pdf'));
    sh.d.push(['11/28/2026 9:00:00', 'HAZLIZA BINTI ABD HALIM', 'Cuti Sakit (MC)', '12/2/2026', '12/2/2026', '', '', '', 'Ya', HAZLIZA, '', 'https://drive.google.com/file/d/' + luar.getId() + '/view', '']);
    sama([p.panggil(tokenUji(ADMIN), 'padam', idNama('NOR HAMIDAH BINTI AHMAD')).lampiranDibuang, pdf.dibuang, imej.dibuang], [2, true, true]);
    const h = p.panggil(tokenUji(ADMIN), 'padam', senaraiNov(ADMIN).find((r) => r.mula === '2026-12-02').id);
    sama([h.lampiranDibuang, h.lampiranGagal, luar.dibuang], [0, 0, false]);
  });
}

console.log('\n== Penggantian: jadual guru ganti (tab Penggantian, dibaca sahaja) ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-12-04 07:00:00';
  const AZIZAH = 'AZIZAH BINTI ALI', AZMEER = 'MUHAMMAD AZMEER BIN JAAFAR', NAMA_H = 'NOR HAMIDAH BINTI AHMAD', NAMA_S = 'SALIZA BINTI ABDUL GHANI', NAMA_F = 'NOR FAWAZZAHIN BIN SHAARI';
  isiTelefon(p, { [NAMA_H]: '012-345 6701', [NAMA_S]: '0193456703 / 03-3289 1234', [NAMA_F]: 'tiada' });
  const sh = isiGanti(p, [
    ['2026-12-03', '1–2', '07:30–08:30', AZIZAH, 'KURSUS', 'T1', 'BM', 'BK.1A', NAMA_H],
    ['2026-12-04', '5–6', '09:30–10:30', AZIZAH, 'INVIGILATE', 'T4', 'FOL', 'BK.4N', NAMA_S, 'Ganti', 'Latihan dalam Classroom'],
    ['2026-12-04', '1–2', '07:30–08:30', AZIZAH, 'INVIGILATE', 'T2', 'FOL', 'BK.2N', AZMEER],
    ['2026-12-04', '3', '08:30–09:00', 'HAZLIZA BINTI ABD HALIM', 'MC', 'T5', 'MM', 'BK.5B', '  nor hamidah   binti ahmad ', 'Ganti'],
    ['2026-12-04', '9–10', '11:30–12:30', 'HAZLIZA BINTI ABD HALIM', 'MC', 'T3', 'MM', 'BK.3B', '', 'Tiada guru'],
    ['2026-12-04', '7', '10:30–11:00', 'HAZLIZA BINTI ABD HALIM', 'MC', 'T1', 'MM', 'BK.1B', NAMA_F, 'Gabung'],
    ['2026-12-07', '1', '07:30–08:00', AZIZAH, 'CRK', 'T2', 'FOL', 'BK.2N', NAMA_H],
  ]);
  const hari = (emel, t) => p.panggil(tokenUji(emel), 'penggantian', t);

  uji('satu hari sahaja, disusun mengikut waktu; butiran lengkap daripada lajur Sheet sebenar', () => {
    const d = hari(HAMIDAH, '2026-12-04');
    sama([d.tarikh, d.kini, d.amaran], ['2026-12-04', '2026-12-04 07:00:00', '']);
    sama(d.rekod.map((r) => r.waktu), ['1–2', '3', '5–6', '7', '9–10']);
    sama(d.rekod[0], { id: '2026-12-04|AZIZAH|2|1', waktu: '1–2', masa: '07:30–08:30', tiada: AZIZAH, kodTiada: 'AZIZAH', sebab: 'INVIGILATE', kelas: 'T2', subjek: 'FOL', bilik: 'BK.2N',
      ganti: AZMEER, status: 'Ganti', catatan: '', saya: false, ws: '' });
    assert.strictEqual(d.rekod[2].catatan, 'Latihan dalam Classroom');
    sama(hari(HAMIDAH, '2026-12-03').rekod.map((r) => r.kelas), ['T1']);
    sama(hari(HAMIDAH, '2026-12-05').rekod, []);
  });
  uji('tanpa tarikh: hari ini mengikut jam pelayan (waktu Malaysia)', () => {
    sama(hari(HAMIDAH).tarikh, '2026-12-04'); sama(hari(HAMIDAH, '').rekod.length, 5);
    p.jam = '2026-12-07 06:00:00'; sama([hari(HAMIDAH).tarikh, hari(HAMIDAH).rekod.length], ['2026-12-07', 1]); p.jam = '2026-12-04 07:00:00';
  });
  uji('"saya" = pengguna ialah guru ganti (nama dipadankan tanpa mengira huruf dan ruang); guru lain tidak', () => {
    sama(hari(HAMIDAH, '2026-12-04').rekod.map((r) => r.saya), [false, true, false, false, false]);
    assert.strictEqual(hari(HAMIDAH, '2026-12-04').rekod[1].ganti, NAMA_H);            // nama dipaparkan seperti dalam UsersGuru
    sama(hari(SALIZA, '2026-12-04').rekod.map((r) => r.saya), [false, false, true, false, false]);
    sama(hari(HAZLIZA, '2026-12-04').rekod.map((r) => r.saya), [false, false, false, false, false]);      // guru yang tiada bukan guru ganti
    sama(hari(ADMIN, '2026-12-04').rekod.map((r) => r.saya), [false, false, false, false, false]);        // admin tiada dalam UsersGuru
  });
  uji('nombor WhatsApp guru ganti daripada lajur telefon UsersGuru; tiada untuk diri sendiri, guru tanpa nombor atau nama yang tidak dikenali', () => {
    const d = hari(HAMIDAH, '2026-12-04').rekod;
    sama(d.map((r) => r.ws), ['', '', '60193456703', '', '']);       // Azmeer tiada dalam UsersGuru; Hamidah = saya; Fawaz tiada nombor sah
    sama(hari(SALIZA, '2026-12-04').rekod.map((r) => r.ws), ['', '60123456701', '', '', '']);
    sama(['012-345 6701', '+60 19-111 2222', '191112222', '03-3289 1234 / 0171234567', 'tiada', ''].map((x) => p.nilai('nomborWs_')(x)),
      ['60123456701', '60191112222', '60191112222', '60171234567', '', '']);          // nombor bimbit diutamakan daripada talian tetap
  });
  uji('tiada guru ganti: nama kosong dan status dikekalkan untuk dipaparkan', () => {
    const r = hari(HAMIDAH, '2026-12-04').rekod[4];
    sama([r.ganti, r.status, r.saya, r.ws], ['', 'Tiada guru', false, '']);
    assert.strictEqual(hari(HAMIDAH, '2026-12-04').rekod[3].status, 'Gabung');
  });
  uji('lajur tarikh sahaja dibaca untuk mencari baris, kemudian baris hari itu sahaja; lajur kosong di kanan tidak dibaca', () => {
    for (let i = 0; i < 400; i++) sh.d.splice(1, 0, ['2026-11-0' + (1 + i % 9), 'Isnin', '1', '07:30–08:00', AZIZAH, 'AZIZAH', 'CRK', 'T1', 'BM', 'BK.1A', NAMA_F, 'FAWAZZAHIN', 'Ganti', '', 'lama|' + i]);
    sh.selDibaca = 0; sh.bilBacaan = 0;
    assert.strictEqual(hari(HAMIDAH, '2026-12-04').rekod.length, 5);
    const semua = (sh.d.length - 1) * 15;
    assert.ok(sh.selDibaca < semua / 5, sh.selDibaca + ' sel dibaca daripada ' + semua); assert.ok(sh.bilBacaan <= 4, 'bacaan: ' + sh.bilBacaan);
    sh.d.splice(1, 400);
  });
  uji('tarikh sebagai sel tarikh sebenar atau teks gaya lain; sel Masa sebagai sel masa', () => {
    sh.d.push([p.sel('2026-12-08 00:00:00'), 'Selasa', '2', p.sel('2026-12-08 08:00:00'), AZIZAH, 'AZIZAH', 'CRK', 'T2', 'FOL', 'BK.2N', NAMA_S, 'SALIZA', 'Ganti', '', '']);
    sh.d.push(['12/8/2026', 'Selasa', '4', '09:00–09:30', AZIZAH, 'AZIZAH', 'CRK', 'T3', 'FOL', 'BK.3N', NAMA_F, 'FAWAZZAHIN', 'Ganti', '', '']);
    const d = hari(HAMIDAH, '2026-12-08').rekod;
    sama(d.map((r) => [r.waktu, r.masa, r.kelas]), [['2', '08:00', 'T2'], ['4', '09:00–09:30', 'T3']]);
    assert.ok(/^2026-12-08\|\d+$/.test(d[0].id), d[0].id);            // tiada ID dalam Sheet: tarikh|baris
  });
  uji('tarikh tidak sah ditolak; tiada apa-apa ditulis ke tab Penggantian', () => {
    const sebelum = JSON.stringify(sh.d);
    ['2026-13-01', '4/12/2026', 'esok', 20261204, {}].forEach((t) => tolak(() => hari(HAMIDAH, t), /Tarikh penggantian tidak sah/));
    hari(HAMIDAH, '2026-12-04'); hari(ADMIN, '2026-12-04');
    assert.strictEqual(JSON.stringify(sh.d), sebelum);
  });
  uji('tajuk lajur sedikit berbeza / susunan lain masih dikesan; nama tab tidak peka huruf', () => {
    const q = muatPelayan(); isiData(q); q.jam = '2026-12-04 07:00:00';
    const s = q.ss.insertSheet('penggantian');
    s.d = [['guru pengganti', 'KELAS', 'Tarikh Ganti', 'Guru Tiada', 'waktu', 'Mata Pelajaran', 'Nota', 'Kod Guru Tiada'],
      [NAMA_H, 'T2', '2026-12-04', AZIZAH, '1–2', 'FOL', 'Bawa buku teks', ' AZ ']];
    const r = q.panggil(tokenUji(HAMIDAH), 'penggantian', '2026-12-04').rekod;
    sama(r, [{ id: '2026-12-04|2', waktu: '1–2', masa: '', tiada: AZIZAH, kodTiada: 'AZ', sebab: '', kelas: 'T2', subjek: 'FOL', bilik: '', ganti: NAMA_H, status: '', catatan: 'Bawa buku teks', saya: true, ws: '' }]);
  });
  uji('analisisGanti: baris padat tahun dipilih + tahun sebelumnya; kamus; waktu sebagai nombor; "saya" = indeks pengguna', () => {
    sh.d.push(['2025-03-10', 'Isnin', '2', '08:00–08:30', AZIZAH, 'AZIZAH', 'MC', 'T1', 'BM', 'BK.1A', NAMA_S, 'SALIZA', 'Ganti', 'rahsia catatan', 'id-2025']);
    sh.d.push(['2024-01-08', 'Isnin', '1', '07:30–08:00', AZIZAH, 'AZIZAH', 'MC', 'T1', 'BM', 'BK.1A', NAMA_S, 'SALIZA', 'Ganti', '', 'id-2024']);
    const a = p.panggil(tokenUji(HAMIDAH), 'analisisGanti', 2026);
    sama([a.tahun, a.dari, a.hingga, a.kini, a.amaran, a.bilGuru], [2026, '2025-01-01', '2026-12-31', '2026-12-04 07:00:00', '', 4]);          // guru UsersGuru yang ada emel
    sama(a.julatTahun, [2024, 2026]);
    sama(a.baris.map((b) => b[0]).sort(), ['2025-03-10', '2026-12-03', '2026-12-04', '2026-12-04', '2026-12-04', '2026-12-04', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-08']);
    sama(a.tiada, [AZIZAH, 'HAZLIZA BINTI ABD HALIM']); sama(a.ganti, [NAMA_H, NAMA_S, AZMEER, NAMA_F]);
    sama(a.sebab, ['KURSUS', 'INVIGILATE', 'MC', 'CRK']); sama(a.status, ['Ganti', 'Tiada guru', 'Gabung']);
    assert.strictEqual(a.ganti[a.saya], NAMA_H);
    const dis4 = a.baris.filter((b) => b[0] === '2026-12-04');
    // [tarikh, iTiada, iGanti, iSebab, iKelas, iSubjek, waktuMula, waktuAkhir, iStatus]
    sama(dis4.map((b) => [a.tiada[b[1]].split(' ')[0], b[2] < 0 ? '' : a.ganti[b[2]].split(' ').slice(0, 2).join(' '), a.kelas[b[4]], a.subjek[b[5]], b[6], b[7], a.status[b[8]]]), [
      ['AZIZAH', 'SALIZA BINTI', 'T4', 'FOL', 5, 6, 'Ganti'],
      ['AZIZAH', 'MUHAMMAD AZMEER', 'T2', 'FOL', 1, 2, 'Ganti'],
      ['HAZLIZA', 'NOR HAMIDAH', 'T5', 'MM', 3, 3, 'Ganti'],
      ['HAZLIZA', '', 'T3', 'MM', 9, 10, 'Tiada guru'],
      ['HAZLIZA', 'NOR FAWAZZAHIN', 'T1', 'MM', 7, 7, 'Gabung']]);
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'analisisGanti', 2026).ganti[p.panggil(tokenUji(SALIZA), 'analisisGanti', 2026).saya], NAMA_S);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'analisisGanti', 2026).saya, -1);            // admin tiada dalam UsersGuru
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'analisisGanti', 2026).saya, -1);          // tidak pernah menjadi guru ganti
  });
  uji('analisisGanti: tiada bilik, catatan, ID atau nombor telefon dihantar; tahun lain; tahun tidak sah ditolak; tab tidak ditulis', () => {
    const sebelum = JSON.stringify(sh.d), teks = JSON.stringify(p.panggil(tokenUji(HAMIDAH), 'analisisGanti', 2026));
    ['BK.2N', 'BK.4N', 'rahsia catatan', 'Latihan dalam Classroom', 'id-2025', '60193456703', '0193456703', '2026-12-04|AZIZAH'].forEach((x) => assert.ok(teks.indexOf(x) < 0, 'terdedah: ' + x));
    const a25 = p.panggil(tokenUji(HAMIDAH), 'analisisGanti', 2025);
    sama(a25.baris.map((b) => b[0]), ['2025-03-10', '2024-01-08']); sama(a25.julatTahun, [2024, 2026]); assert.strictEqual(a25.saya, -1);
    sama(p.panggil(tokenUji(HAMIDAH), 'analisisGanti', 2030).baris, []);
    ['abc', 1999, 2101, 2026.5, null].forEach((t) => tolak(() => p.panggil(tokenUji(HAMIDAH), 'analisisGanti', t), /Tahun tidak sah/));
    assert.strictEqual(JSON.stringify(sh.d), sebelum);
    sh.d.splice(sh.d.length - 2, 2);
  });
  uji('jadual 2027: waktu 0, "0–2" dan "PK" sah mulai 4 Januari 2027 dan disusun dahulu; tanpa nombor = -1; 0 dalam rekod 2026 bukan waktu', () => {
    const q = muatPelayan(); isiData(q);
    const brs = (t, w) => [t, w, '', 'NOR HAMIDAH BINTI AHMAD', 'KURSUS', '4 BERLIAN', 'MAT', '', 'SALIZA BINTI ABDUL GHANI'];
    isiGanti(q, [brs('2027-01-05', '3'), brs('2027-01-05', 'PK'), brs('2027-01-05', '0–2'), brs('2027-01-05', ''), brs('2026-12-01', '0'), brs('2026-12-01', '16')]);
    const a = q.panggil(tokenUji(HAMIDAH), 'analisisGanti', 2027);
    sama(a.baris.map((b) => [b[0], b[6], b[7]]), [['2027-01-05', 3, 3], ['2027-01-05', 0, 0], ['2027-01-05', 0, 2], ['2027-01-05', -1, -1], ['2026-12-01', -1, -1], ['2026-12-01', 16, 16]]);
    sama(q.panggil(tokenUji(HAMIDAH), 'penggantian', '2027-01-05').rekod.map((r) => r.waktu), ['PK', '0–2', '3', '']);
  });
  uji('analisisGanti: lajur tarikh dibaca dahulu; baris di luar dua tahun itu tidak dibaca penuh', () => {
    for (let i = 0; i < 300; i++) sh.d.splice(1, 0, ['2023-0' + (1 + i % 9) + '-1' + (i % 9), 'Isnin', '1', '07:30–08:00', AZIZAH, 'AZIZAH', 'CRK', 'T1', 'BM', 'BK.1A', NAMA_F, 'FAWAZZAHIN', 'Ganti', '', 'lama|' + i]);
    sh.selDibaca = 0; sh.bilBacaan = 0;
    const a = p.panggil(tokenUji(HAMIDAH), 'analisisGanti', 2026);
    assert.strictEqual(a.baris.length, 9); sama(a.julatTahun, [2023, 2026]);
    assert.ok(sh.selDibaca < (sh.d.length - 1) * 15 / 4, sh.selDibaca + ' sel dibaca'); assert.ok(sh.bilBacaan <= 4, 'bacaan: ' + sh.bilBacaan);
    sh.d.splice(1, 300);
  });
  uji('tab Penggantian tiada, atau lajur wajib tiada: amaran yang jelas, bukan ralat', () => {
    const q = muatPelayan(); isiData(q); q.jam = '2026-12-04 07:00:00';
    let d = q.panggil(tokenUji(HAMIDAH), 'penggantian', '2026-12-04');
    sama([d.rekod, d.amaran], [[], 'Tab "Penggantian" tidak dijumpai dalam Google Sheet e-Relief.']);
    q.ss.insertSheet('Penggantian').d = [['Tarikh', 'Waktu', 'Kelas'], ['2026-12-04', '1', 'T1']];
    d = q.panggil(tokenUji(HAMIDAH), 'penggantian', '2026-12-04');
    sama([d.rekod, d.amaran], [[], 'Lajur "Guru Ganti" tidak dijumpai dalam tab Penggantian.']);
    const a = q.panggil(tokenUji(HAMIDAH), 'analisisGanti', 2026);
    sama([a.baris, a.amaran, a.saya], [[], 'Lajur "Guru Ganti" tidak dijumpai dalam tab Penggantian.', -1]);
    assert.strictEqual(q.ss.sheets['e-Relief'].d.length, 5);
  });
}

console.log('\n== GET ?ics: fail kalendar untuk iPhone (tanpa token, tiada data Sheet) ==');
{
  const p = muatPelayan(); isiData(p);
  uji('GET tanpa ics: versi; GET ics: acara text/calendar dengan masa, tempat, catatan dan peringatan 10 minit', () => {
    const v = p.doGet({});
    sama([v.jenis, JSON.parse(v.teks)], ['json', { ok: true, app: 'e-Relief MyKUSESS API', versi: '1.12.0' }]);
    const r = p.doGet({ ics: '1', t: 'Ganti kelas 4N · BML', m: '20261111T003000Z', a: '20261111T013000Z', l: 'BK.4N', u: '2026-11-11-HANI-0-3',
      d: 'Menggantikan: HANI NABILA (CTR)\nWaktu 3–4 (08:30–09:30); Bilik, BK.4N' });
    assert.strictEqual(r.jenis, 'ical');
    ['BEGIN:VCALENDAR\r\n', 'METHOD:PUBLISH\r\n', 'UID:2026-11-11-HANI-0-3@erelief.mykusess\r\n', 'DTSTART:20261111T003000Z\r\n', 'DTEND:20261111T013000Z\r\n',
      'SUMMARY:Ganti kelas 4N · BML\r\n', 'LOCATION:BK.4N\r\n', 'DESCRIPTION:Menggantikan: HANI NABILA (CTR)\\nWaktu 3–4 (08:30–09:30)\\; Bilik\\, BK.4N\r\n',
      'BEGIN:VALARM\r\n', 'TRIGGER:-PT10M\r\n', 'END:VEVENT\r\nEND:VCALENDAR\r\n']
      .forEach((x) => assert.ok(r.teks.includes(x), 'tiada: ' + JSON.stringify(x) + '\n' + r.teks));
    // sepanjang hari: tarikh sahaja, tanpa peringatan
    const h = p.doGet({ ics: '1', t: 'Ganti kelas', m: '20261111', a: '20261112' }).teks;
    assert.ok(h.includes('DTSTART;VALUE=DATE:20261111\r\nDTEND;VALUE=DATE:20261112\r\n') && !h.includes('VALARM') && !h.includes('LOCATION'), h);
  });
  uji('GET ics: aksara kawalan tidak boleh menyuntik baris iCalendar; pautan tidak sah → ralat JSON', () => {
    const r = p.doGet({ ics: '1', t: 'A\r\nBEGIN:VEVENT', l: 'X\nY', m: '20261111T003000Z', a: '20261111T013000Z', u: 'a b/c' });
    assert.strictEqual(r.teks.split('\r\n').filter((x) => x === 'BEGIN:VEVENT').length, 1, r.teks);
    assert.ok(r.teks.includes('SUMMARY:A  BEGIN:VEVENT\r\n') && r.teks.includes('LOCATION:X Y\r\n') && r.teks.includes('UID:a-b-c@'), r.teks);
    [{ t: 'x', m: '20261111T003000Z', a: '20261111' }, { t: 'x', m: '20261111', a: '20261111' }, { t: 'x', m: '20261340', a: '20261341' },
      { t: '', m: '20261111', a: '20261112' }, { t: 'x', m: 'BEGIN', a: 'END' }].forEach((q) => {
      const x = p.doGet(Object.assign({ ics: '1' }, q));
      sama([x.jenis, JSON.parse(x.teks)], ['json', { ok: false, error: 'Pautan kalendar tidak sah.' }]);
    });
  });
}

console.log('\n== Kelajuan: cache senarai guru / token / zon masa, bacaan sekali bagi setiap panggilan (v1.8.6) ==');
/** Pasang pembilang panggilan perkhidmatan Google pada pelayan tiruan; kira(fn) → {hasil, guru, rekod, fetch, tetapan, zon, cacheGuru, bacaan}. */
function pembilang(p) {
  const k = { fetch: 0, tetapan: 0, zon: 0, cacheGuru: 0 };
  p.ambilUrl = () => { k.fetch++; return null; };
  ['getSpreadsheetTimeZone', 'getSpreadsheetLocale'].forEach((f) => { const asal = p.ss[f]; p.ss[f] = function () { k.zon++; return asal.call(this); }; });
  const propAsal = p.sandbox.PropertiesService.getScriptProperties;
  p.sandbox.PropertiesService.getScriptProperties = () => { const o = propAsal(), g = o.getProperty; o.getProperty = (n) => { if (n === 'ER_TETAPAN') k.tetapan++; return g(n); }; return o; };
  const cacheAsal = p.sandbox.CacheService.getScriptCache;
  p.sandbox.CacheService.getScriptCache = () => { const c = cacheAsal(), g = c.get.bind(c); c.get = (n) => { if (n === 'er_guru_v4') k.cacheGuru++; return g(n); }; return c; };
  return (fn) => {
    const sh = p.ss.sheets['e-Relief'];
    Object.keys(k).forEach((n) => { k[n] = 0; }); p.stat.dibuka.length = 0; sh.bilBacaan = 0;
    const hasil = fn();
    return Object.assign({ hasil, guru: p.stat.dibuka.filter((x) => x === ID_GURU).length, rekod: p.stat.dibuka.filter((x) => x === ID_REKOD).length, bacaan: sh.bilBacaan }, k);
  };
}
const saatCache = (p, awalan) => [...p.cache.entries()].filter((x) => x[0].indexOf(awalan) === 0).map((x) => x[1].saat);
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-12-02 08:00:00';
  const kira = pembilang(p);
  uji('muatAwal: pembukaan pertama membaca UsersGuru dan mengesahkan token sekali; pembukaan seterusnya tidak membuka sheet guru, tidak memanggil Google, dan membaca tetapan sekali', () => {
    const a = kira(() => p.panggil(tokenUji(HAMIDAH), 'muatAwal'));
    sama([a.guru, a.rekod, a.fetch, a.tetapan, a.zon, a.cacheGuru], [1, 1, 1, 1, 2, 1]);
    assert.strictEqual(a.hasil.senaraiAwal.rekod.length, 1);
    const b = kira(() => p.panggil(tokenUji(HAMIDAH), 'muatAwal'));
    sama([b.guru, b.rekod, b.fetch, b.tetapan, b.zon, b.cacheGuru], [0, 1, 0, 1, 0, 1]);
    assert.ok(b.bacaan <= 3, 'bacaan tab e-Relief: ' + b.bacaan);
    sama(b.hasil.senaraiAwal, a.hasil.senaraiAwal); sama(b.hasil.guru, a.hasil.guru); sama(b.hasil.tetapan, a.hasil.tetapan);
    // guru lain: hanya tokennya yang perlu disahkan
    const c = kira(() => p.panggil(tokenUji(SALIZA), 'penggantian', '2026-12-02'));
    sama([c.guru, c.fetch, c.cacheGuru], [0, 1, 1]);
  });
  uji('tempoh cache: senarai guru, zon masa dan lajur kunci 6 jam; token hingga tamat tempohnya (paling lama sejam)', () => {
    sama(saatCache(p, 'er_guru_v4'), [21600]); sama(saatCache(p, 'er_zon_v1'), [21600]); sama(saatCache(p, 'er_kunci_'), [21600]);
    sama(saatCache(p, 'er_tok_'), [3600, 3600]);
    const tamat = Math.floor(p.sel('2026-12-02 08:05:00').getTime() / 1000);       // token yang tamat dalam 5 minit
    p.panggil(tokenUji(FAWAZ, { exp: tamat }), 'muatAwal');
    sama(saatCache(p, 'er_tok_').sort((x, y) => x - y), [300, 3600, 3600]);
  });
  uji('simpanTetapan: nilai baharu dipulangkan dalam panggilan yang sama dan dibaca oleh panggilan seterusnya', () => {
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'simpanTetapan', { jamLewat: 16 }).jamLewat, 16);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').tetapan.jamLewat, 16);
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'simpanTetapan', null).jamLewat, 14);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-11-30', '2026-12-06').jamLewat, 14);
  });
  uji('zon masa Sheet ditukar selepas dicache: borang baharu ditulis mengikut zon masa SEMASA (dibaca semula sebelum menulis)', () => {
    p.ss.tz = 'America/New_York';
    const z = kira(() => p.panggil(tokenUji(HAMIDAH), 'hantar', borang({ mula: '2026-12-10', hingga: '2026-12-10' }), {}));
    assert.ok(z.zon >= 1, 'zon masa mesti dibaca daripada Sheet sebelum menulis');
    const b = barisAkhir(p);
    assert.strictEqual(b[0].getTime(), p.sel('2026-12-02 08:00:00').getTime()); assert.strictEqual(b[3].getTime(), p.sel('2026-12-10 00:00:00').getTime());
    // cache zon dikemas kini: bacaan seterusnya mentafsir sel tarikh dengan zon masa baharu tanpa bertanya Sheet
    const s = kira(() => p.panggil(tokenUji(HAMIDAH), 'senarai', '2026-12-10', '2026-12-10'));
    sama([s.zon, s.hasil.rekod.map((r) => [r.mula, r.masa])], [0, [['2026-12-10', '2026-12-02 08:00:00']]]);
  });
  uji('ereliefUji berjalan tanpa ralat (log cache senarai guru)', () => { p.nilai('ereliefUji')(); });
}
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-12-02 08:00:00';
  const kira = pembilang(p), d = p.ssGuru.sheets.UsersGuru.d;
  const BARU = 'g-10000009@moe-dl.edu.my';
  uji('guru baharu ditambah ke UsersGuru selepas senarai dicache: diterima selepas seminit tanpa menunggu cache tamat', () => {
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').peranan, 'GURU');
    d.push(['G009', 'CIKGU BAHARU BIN ALI', BARU, 'Guru']);
    const a = kira(() => p.panggil(tokenUji(BARU), 'muatAwal'));                       // senarai baru sahaja dibaca: tidak dibaca semula
    sama([a.hasil.peranan, a.guru], ['TIADA', 0]);
    p.jam = '2026-12-02 08:02:00';
    const b = kira(() => p.panggil(tokenUji(BARU), 'muatAwal'));
    sama([b.hasil.peranan, b.hasil.nama, b.guru], ['GURU', 'CIKGU BAHARU BIN ALI', 1]);
    assert.ok(p.panggil(tokenUji(HAMIDAH), 'muatAwal').guru.includes('CIKGU BAHARU BIN ALI'));
    assert.strictEqual(kira(() => p.panggil(tokenUji(BARU), 'senarai', '2026-11-30', '2026-12-06')).guru, 0);
  });
  uji('bukan guru tidak boleh memaksa UsersGuru dibaca berulang kali: paling kerap sekali seminit', () => {
    const a = kira(() => { p.panggil(tokenUji(LUAR), 'muatAwal'); tolak(() => p.panggil(tokenUji(MURID), 'senarai', '2026-11-01', '2026-11-30'), /^TIADA_AKSES/); });
    assert.strictEqual(a.guru, 0);
    p.jam = '2026-12-02 08:04:00';
    const b = kira(() => { for (let i = 0; i < 5; i++) assert.strictEqual(p.panggil(tokenUji(LUAR), 'muatAwal').peranan, 'TIADA'); tolak(() => p.panggil(tokenUji(MURID), 'rekodSaya', 2026), /^TIADA_AKSES/); });
    assert.strictEqual(b.guru, 1);
  });
  uji('guru dibuang / nombor telefon ditukar dalam UsersGuru: berkuat kuasa apabila admin menekan Muat semula (guru biasa tidak memaksa bacaan semula)', () => {
    isiGanti(p, [['2026-12-02', '1–2', '07:30–08:30', 'NOR HAMIDAH BINTI AHMAD', 'KURSUS', '4 BERLIAN', 'MAT', '', 'SALIZA BINTI ABDUL GHANI']]);
    const iHazliza = d.findIndex((b) => b[1] === 'HAZLIZA BINTI ABD HALIM');
    d.splice(iHazliza, 1);
    isiTelefon(p, { 'SALIZA BINTI ABDUL GHANI': '019-345 6703' });
    p.jam = '2026-12-02 08:10:00';
    const a = kira(() => p.panggil(tokenUji(HAZLIZA), 'muatAwal', true));
    sama([a.hasil.peranan, a.guru], ['GURU', 0]);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'penggantian', '2026-12-02').rekod[0].ws, '');
    const b = kira(() => p.panggil(tokenUji(ADMIN), 'muatAwal'));                       // admin membuka app tanpa Muat semula: tiada bacaan semula
    assert.strictEqual(b.guru, 0); assert.ok(b.hasil.guru.includes('HAZLIZA BINTI ABD HALIM'));
    const c = kira(() => p.panggil(tokenUji(ADMIN), 'muatAwal', true));
    assert.strictEqual(c.guru, 1); assert.ok(!c.hasil.guru.includes('HAZLIZA BINTI ABD HALIM'));
    assert.strictEqual(p.panggil(tokenUji(HAZLIZA), 'muatAwal').peranan, 'TIADA');
    tolak(() => p.panggil(tokenUji(HAZLIZA), 'senarai', '2026-11-30', '2026-12-06'), /^TIADA_AKSES/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'penggantian', '2026-12-02').rekod[0].ws, '60193456703');
    assert.strictEqual(kira(() => p.panggil(tokenUji(ADMIN), 'muatAwal', true)).guru, 0);          // ditekan lagi dalam seminit: tidak dibaca semula
  });
  uji('bacaan semula UsersGuru gagal: salinan yang baik dikekalkan (guru masih boleh masuk), cuba lagi selepas seminit, tempoh cache tidak dipanjangkan', () => {
    p.ssGuru.tiadaAkses = true; p.jam = '2026-12-02 09:10:00';
    const a = kira(() => p.panggil(tokenUji(ADMIN), 'muatAwal', true));
    sama([a.guru, a.hasil.amaranGuru], [1, '']);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').peranan, 'GURU');
    assert.strictEqual(kira(() => p.panggil(tokenUji(ADMIN), 'muatAwal', true)).guru, 0);
    const saat = saatCache(p, 'er_guru_v4')[0];
    assert.ok(saat <= 21600 - 3500 && saat >= 21600 - 3700, 'baki tempoh cache: ' + saat);
    p.ssGuru.tiadaAkses = false; p.jam = '2026-12-02 09:12:00';
    assert.strictEqual(kira(() => p.panggil(tokenUji(ADMIN), 'muatAwal', true)).guru, 1);
    sama(saatCache(p, 'er_guru_v4'), [21600]);
  });
}
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-12-02 08:00:00';
  const kira = pembilang(p), d = p.ssGuru.sheets.UsersGuru.d;
  const tiga = (n) => ('00' + n).slice(-3);
  for (let i = 1; i <= 300; i++) d.push(['B' + tiga(i), 'GURU BESAR ' + tiga(i) + (i === 150 ? ' 😀 中文' : ''), 'g-20000' + tiga(i) + '@moe-dl.edu.my', 'Guru']
    .concat(Array.from({ length: 16 }, (x, j) => 'Maklumat tambahan lajur ' + j + ' bagi guru ' + i + ' ' + 'x'.repeat(20))));
  uji('senarai guru melebihi 100 KB (had CacheService): dipecah kepada beberapa kunci dan TIDAK dibaca semula pada panggilan seterusnya', () => {
    const a = kira(() => p.panggil(tokenUji('g-20000300@moe-dl.edu.my'), 'muatAwal'));
    sama([a.hasil.peranan, a.hasil.nama, a.guru], ['GURU', 'GURU BESAR 300', 1]);
    const saiz = Buffer.byteLength(p.nilai('JSON.stringify(guru_())'), 'utf8');
    assert.ok(saiz > 150 * 1024, 'data ujian mesti melebihi had: ' + saiz);
    assert.throws(() => p.sandbox.CacheService.getScriptCache().put('uji_besar', 'a'.repeat(102401), 60), /Argument too large/);
    const keping = [...p.cache.keys()].filter((k) => /^er_guru_v4(_\d+)?$/.test(k));
    assert.ok(keping.length >= 3, 'keping: ' + keping.join(', '));
    keping.forEach((k) => assert.ok(Buffer.byteLength(p.cache.get(k).v, 'utf8') <= 100 * 1024, k));
    const b = kira(() => p.panggil(tokenUji('g-20000150@moe-dl.edu.my'), 'muatAwal'));
    sama([b.hasil.peranan, b.hasil.nama, b.guru, b.cacheGuru], ['GURU', 'GURU BESAR 150 😀 中文', 0, 1]);
    assert.strictEqual(b.hasil.guru.length, 304);
  });
  uji('keping cache hilang atau daripada simpanan lain: salinan diabaikan dan UsersGuru dibaca semula (tiada data separuh)', () => {
    p.cache.delete('er_guru_v4_1');
    const a = kira(() => p.panggil(tokenUji('g-20000001@moe-dl.edu.my'), 'muatAwal'));
    sama([a.hasil.peranan, a.guru], ['GURU', 1]);
    const e = p.cache.get('er_guru_v4_2'); e.v = 'capasing|' + e.v.slice(e.v.indexOf('|') + 1);
    assert.strictEqual(kira(() => p.panggil(tokenUji('g-20000002@moe-dl.edu.my'), 'muatAwal')).guru, 1);
    assert.strictEqual(kira(() => p.panggil(tokenUji('g-20000003@moe-dl.edu.my'), 'muatAwal')).guru, 0);
  });
  uji('cacheSimpan_ / cacheAmbil_: teks pendek, teks 3 bait setiap aksara, pasangan pengganti di sempadan keping; kunci tiada → null', () => {
    const simpan = p.nilai('cacheSimpan_'), ambil = p.nilai('cacheAmbil_'), pecah = p.nilai('kepingCache_');
    [['uji_a', ''], ['uji_b', 'pendek | dengan | palang'], ['uji_c', '中'.repeat(100000)], ['uji_d', 'a'.repeat(29999) + '😀' + 'b'.repeat(40000)]].forEach(([k, v]) => {
      assert.strictEqual(simpan(k, v, 60), true); assert.strictEqual(ambil(k), v);
    });
    sama(pecah('a'.repeat(29999) + '😀' + 'b'.repeat(10)).map((x) => x.length), [29999, 12]);
    sama(pecah('中'.repeat(100000)).map((x) => Buffer.byteLength(x, 'utf8')), [90000, 90000, 90000, 30000]);
    assert.strictEqual(ambil('uji_tiada'), null);
    p.cache.set('uji_rosak', { v: 'bukan format', t: Date.now() + 60000 }); assert.strictEqual(ambil('uji_rosak'), null);
  });
}

console.log('\n== PDF penggantian: fail PDF dalam folder Google Drive, paparan kalendar (v1.9.0) ==');
{
  const ID_GANTI = '1_rwn7UyhVVfHQ87av9hn5sG96QeEGwbh', ID_BAHARU = '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';
  /** Pelayan dengan folder PDF penggantian: fail bertarikh dalam nama, tanpa tarikh, bukan PDF, dalam subfolder (2 aras), dan dalam tong sampah. */
  const sedia = () => {
    const p = muatPelayan(); isiData(p); p.jam = '2026-11-20 10:00:00';
    const buat = (folder, nama, jenis, isi) => folder.createFile(p.sandbox.Utilities.newBlob(Array.from(Buffer.from(isi || '%PDF-1.4 ' + nama)), jenis || 'application/pdf', nama));
    const akar = p.buatFolder(ID_GANTI, 'PDF Jadual Ganti'), tahun = p.buatFolder('sub-tahun-2026-xxxxxxxxxxxxxxxx', '2026'), bulan = p.buatFolder('sub-bulan-okt-xxxxxxxxxxxxxxxxx', 'Oktober'),
      dalam = p.buatFolder('sub-aras-tiga-xxxxxxxxxxxxxxxxx', 'Arkib');
    akar.sub = [tahun.id]; tahun.sub = [bulan.id]; bulan.sub = [dalam.id];
    const f = {
      a: buat(akar, 'Jadual-Ganti-2026-11-11.pdf'), b: buat(akar, 'Jadual Ganti 12.11.2026.pdf'), c: buat(akar, 'Relief 13 Nov 2026 (kemas kini).pdf'),
      a2: buat(akar, 'Jadual-Ganti-2026-11-11 v2.pdf'), teks: buat(akar, 'catatan 2026-11-11.txt', 'text/plain', 'bukan pdf'), memo: buat(akar, 'Memo relief.pdf'),
      tanpaAkhiran: buat(akar, 'Jadual 2026-11-14'), buang: buat(akar, 'Jadual-Ganti-2026-11-15.pdf'), okt: buat(bulan, 'Jadual-Ganti-2026-10-05.pdf'), arasTiga: buat(dalam, 'Jadual-Ganti-2026-09-01.pdf')
    };
    f.buang.dibuang = true;
    f.memo.dicipta = Date.UTC(2026, 10, 20, 16, 30);                 // 21 Nov 2026, 12:30 pagi waktu Malaysia
    p.buatFolder(ID_BAHARU, 'PDF Ganti 2027').createFile(p.sandbox.Utilities.newBlob([37, 80, 68, 70], 'application/pdf', 'Jadual-Ganti-2027-01-04.pdf'));
    let buka = 0;
    const asal = p.sandbox.DriveApp.getFolderById;
    p.sandbox.DriveApp.getFolderById = (id) => { buka++; return asal(id); };
    return { p, f, akar, bilBuka: () => { const n = buka; buka = 0; return n; } };
  };
  const tg = tokenUji(HAMIDAH), ta = tokenUji(ADMIN);
  const SENARAI = [['Jadual-Ganti-2026-10-05.pdf', '2026-10-05', false], ['Jadual-Ganti-2026-11-11 v2.pdf', '2026-11-11', false], ['Jadual-Ganti-2026-11-11.pdf', '2026-11-11', false],
    ['Jadual Ganti 12.11.2026.pdf', '2026-11-12', false], ['Relief 13 Nov 2026 (kemas kini).pdf', '2026-11-13', false], ['Jadual 2026-11-14', '2026-11-14', false], ['Memo relief.pdf', '2026-11-21', true]];
  const ringkas = (d) => d.fail.map((x) => [x.nama, x.tarikh, x.anggaran]);

  uji('tarikh daripada nama fail: pelbagai bentuk tarikh; nama tanpa tarikh yang sah → kosong', () => {
    const p = muatPelayan(), f = p.nilai('tarikhNama_');
    sama(['Jadual-Ganti-2026-11-11.pdf', 'Jadual Ganti 2026.11.5.pdf', 'relief_2026_01_09.PDF', 'Jadual Ganti 11-11-2026.pdf', 'JG 5.1.2026 (Isnin).pdf', 'Relief 11 Nov 2026.pdf',
      'Jadual Ganti 3 Disember 2026.pdf', 'ganti11nov2026.pdf', 'JG 1 Mac 2026.pdf', 'JG 4 Ogos 2026.pdf', 'JG 15 August 2026.pdf', 'JadualGanti20261111.pdf', 'JadualGanti11112026.pdf',
      'JG 20112026.pdf', 'JG 11-11-26.pdf', 'Relief 11-25-2026.pdf', 'Jadual Ganti 2026-11-11 hingga 2026-11-13.pdf', 'Tingkatan 5 - 12.11.2026.pdf', '20261130 MON.pdf'].map(f),
    ['2026-11-11', '2026-11-05', '2026-01-09', '2026-11-11', '2026-01-05', '2026-11-11', '2026-12-03', '2026-11-11', '2026-03-01', '2026-08-04', '2026-08-15', '2026-11-11', '2026-11-11',
      '2026-11-20', '2026-11-11', '2026-11-25', '2026-11-11', '2026-11-12', '2026-11-30']);       // '20261130 MON.pdf': bentuk nama fail sebenar dalam folder sekolah
    sama(['Memo relief.pdf', 'Jadual Ganti Minggu 45.pdf', 'Relief 2026.pdf', 'JG 31-02-2026.pdf', 'JG 2026-13-40.pdf', 'JG 32 Nov 2026.pdf', 'JG 11 Xyz 2026.pdf', 'Kelas 5A 1234567890.pdf', '', null].map(f),
      ['', '', '', '', '', '', '', '', '', '']);
  });
  uji('laporan bulanan dikenali daripada nama fail: perkataan "laporan" + bulan tanpa hari; PDF harian dan nama lain bukan laporan', () => {
    const f = muatPelayan().nilai('bulanLaporan_');
    sama(['202611 NOV LAPORAN.pdf', '202612 DEC LAPORAN.pdf', 'Laporan 2026-11.pdf', 'laporan relief 2026 01.pdf', 'LAPORAN NOV 2026.pdf', 'Laporan Bulanan Disember 2026',
      'Laporan Relief Mac 2027.pdf', '2026 November laporan.pdf'].map(f),
      ['2026-11', '2026-12', '2026-11', '2026-01', '2026-11', '2026-12', '2027-03', '2026-11']);
    sama(['20261130 MON.pdf', '202611 NOV.pdf', 'Laporan 2026-11-30.pdf', 'Laporan 30 Nov 2026.pdf', 'LAPORAN.pdf', 'Laporan 2026.pdf', 'Laporan 202613.pdf', 'Laporan 202600.pdf',
      'Memo relief.pdf', '', null].map(f), ['', '', '', '', '', '', '', '', '', '', '']);
  });
  uji('pdfGanti: laporan bulanan membawa `laporan` = bulan dalam nama fail; tarikhnya kekal tarikh dimuat naik; failPdfGanti menghidangkannya', () => {
    const { p, akar } = sedia();
    const buat = (nama) => akar.createFile(p.sandbox.Utilities.newBlob(Array.from(Buffer.from('%PDF-1.4 ' + nama)), 'application/pdf', nama));
    const nov = buat('202611 NOV LAPORAN.pdf'), dis = buat('202612 DEC LAPORAN.pdf');
    nov.dicipta = dis.dicipta = Date.UTC(2026, 10, 19, 2, 0);                 // kedua-duanya dimuat naik pada 19 Nov 2026
    const d = p.panggil(tg, 'pdfGanti');
    sama(d.fail.filter((x) => x.laporan).map((x) => [x.nama, x.laporan, x.tarikh, x.anggaran]),
      [['202611 NOV LAPORAN.pdf', '2026-11', '2026-11-19', true], ['202612 DEC LAPORAN.pdf', '2026-12', '2026-11-19', true]]);
    sama(d.fail.filter((x) => !x.laporan).map((x) => x.nama), SENARAI.map((x) => x[0]), 'PDF harian tidak berubah');
    const fail = p.panggil(tg, 'failPdfGanti', dis.getId());
    sama([fail.nama, fail.jenis, Buffer.from(fail.data, 'base64').toString()], ['202612 DEC LAPORAN.pdf', 'application/pdf', '%PDF-1.4 202612 DEC LAPORAN.pdf']);
  });
  uji('pdfGanti: semua PDF dalam folder dan subfolder (dua aras) mengikut tarikh; bukan PDF, tong sampah dan aras ketiga diabaikan; nama tanpa tarikh → tarikh fail dicipta (waktu Malaysia)', () => {
    const { p, f } = sedia();
    const d = p.panggil(tg, 'pdfGanti');
    sama(ringkas(d), SENARAI);
    sama([d.kini, d.amaran, Object.keys(d).sort(), Object.keys(d.fail[0]).sort()], ['2026-11-20 10:00:00', '', ['amaran', 'fail', 'kini'], ['anggaran', 'id', 'laporan', 'nama', 'saiz', 'tarikh']]);
    sama(d.fail.map((x) => x.laporan).filter(Boolean), [], 'tiada laporan bulanan dalam folder ini');
    sama([d.fail[2].id, d.fail[2].saiz], [f.a.getId(), f.a.getSize()]);
    assert.ok(!JSON.stringify(d).includes('1_rwn7Uy'), 'id folder tidak dihantar kepada guru');
  });
  uji('bukan guru ditolak (pdfGanti dan failPdfGanti); guru tidak menerima id folder dalam tetapan', () => {
    const { p, f } = sedia();
    [LUAR, MURID, 'orang@gmail.com'].forEach((e) => {
      tolak(() => p.panggil(tokenUji(e), 'pdfGanti'), /^TIADA_AKSES/);
      tolak(() => p.panggil(tokenUji(e), 'failPdfGanti', f.a.getId()), /^TIADA_AKSES/);
    });
    assert.strictEqual(p.panggil(tg, 'muatAwal').tetapan.folderPdfGanti, undefined);
    assert.strictEqual(p.panggil(ta, 'muatAwal').tetapan.folderPdfGanti, ID_GANTI);
    ['senaraiPdfGanti_', 'pdfRest_', 'pdfDriveApp_', 'tarikhNama_', 'bulanLaporan_', 'idFolder_'].forEach((fn) => tolak(() => p.panggil(ta, fn), /Fungsi tidak dikenali/));
  });
  uji('senarai dicache 5 minit: panggilan seterusnya tidak membaca Drive; Muat semula membaca semula, paling kerap sekali seminit', () => {
    const { p, akar, bilBuka } = sedia();
    p.panggil(tg, 'pdfGanti');
    assert.ok(bilBuka() >= 1);
    sama(saatCache(p, 'er_pdfganti_v1'), [300]);
    akar.createFile(p.sandbox.Utilities.newBlob([37, 80, 68, 70], 'application/pdf', 'Jadual-Ganti-2026-11-20.pdf'));
    sama([ringkas(p.panggil(tokenUji(HAZLIZA), 'pdfGanti')).length, bilBuka()], [7, 0]);
    sama([ringkas(p.panggil(tg, 'pdfGanti', true)).length, bilBuka()], [7, 0]);                      // ditekan dalam seminit: tidak dibaca semula
    p.jam = '2026-11-20 10:02:00';
    sama([ringkas(p.panggil(tg, 'pdfGanti')).length, bilBuka()], [7, 0]);                            // tanpa Muat semula: masih daripada cache
    const d = p.panggil(tg, 'pdfGanti', true);
    assert.ok(bilBuka() >= 1);
    sama(ringkas(d).filter((x) => x[1] === '2026-11-20'), [['Jadual-Ganti-2026-11-20.pdf', '2026-11-20', false]]);
  });
  uji('Drive REST (jika tersedia) memberi senarai yang sama tanpa DriveApp', () => {
    const a = sedia(), b = sedia();
    b.p.rest = true;
    const da = a.p.panggil(tg, 'pdfGanti'), db = b.p.panggil(tg, 'pdfGanti');
    sama(db.fail.map((x) => [x.nama, x.tarikh, x.anggaran, x.saiz]), da.fail.map((x) => [x.nama, x.tarikh, x.anggaran, x.saiz]));
    sama([a.bilBuka() > 0, b.bilBuka(), b.p.stat.rest >= 3, a.p.nilai('senaraiPdfGanti_')(false).cara, b.p.nilai('senaraiPdfGanti_')(false).cara], [true, 0, true, 'DriveApp', 'Drive REST']);
  });
  uji('folder tidak dapat dibuka: amaran yang jelas (butiran untuk admin sahaja), bukan ralat; dicuba semula selepas seminit', () => {
    [false, true].forEach((rest) => {
      const { p, akar } = sedia();
      p.rest = rest; akar.tiadaAkses = true;
      const d = p.panggil(tg, 'pdfGanti');
      sama([d.fail, d.amaran], [[], 'Folder PDF penggantian tidak dapat dibuka. Hubungi admin MyKUSESS.']);
      assert.ok(/^Folder PDF penggantian tidak dapat dibuka\. Semak pautan folder dalam tab Tetapan.*\(Folder tidak dapat dibuka: 1_rwn7Uy/.test(p.panggil(ta, 'pdfGanti').amaran));
      sama(saatCache(p, 'er_pdfganti_v1'), [60]);
      akar.tiadaAkses = false; p.jam = '2026-11-20 10:02:00';
      sama([p.panggil(tg, 'pdfGanti', true).fail.length, p.panggil(tg, 'pdfGanti').amaran], [7, '']);
    });
  });
  uji('failPdfGanti: kandungan PDF (base64) bagi fail dalam folder itu sahaja; fail lain, bukan PDF, tong sampah, terlalu besar dan id tidak sah ditolak', () => {
    const { p, f } = sedia();
    const d = p.panggil(tg, 'failPdfGanti', f.b.getId());
    sama([d.nama, d.tarikh, d.jenis, Buffer.from(d.data, 'base64').toString()], ['Jadual Ganti 12.11.2026.pdf', '2026-11-12', 'application/pdf', '%PDF-1.4 Jadual Ganti 12.11.2026.pdf']);
    assert.strictEqual(Buffer.from(p.panggil(tg, 'failPdfGanti', f.okt.getId()).data, 'base64').toString(), '%PDF-1.4 Jadual-Ganti-2026-10-05.pdf');        // subfolder
    const lampiran = [...p.drive.fail.values()].find((x) => x.nama === 'lama1.pdf');                                 // PDF lampiran e-Relief: folder lain
    [lampiran.id, f.teks.getId(), f.buang.getId(), f.arasTiga.getId(), 'fail-tidak-wujud-xxxxxxxxxxxx'].forEach((id) =>
      tolak(() => p.panggil(tg, 'failPdfGanti', id), /Fail PDF tidak dijumpai dalam folder PDF penggantian/));
    [undefined, null, '', 5, ['x'], { id: 1 }, 'a b', '../x', 'x'.repeat(101)].forEach((id) => tolak(() => p.panggil(tg, 'failPdfGanti', id), /Fail PDF tidak sah/));
    f.c.bait = { length: 15 * 1024 * 1024 + 1 };
    p.jam = '2026-11-20 10:02:00'; p.panggil(tg, 'pdfGanti', true);
    tolak(() => p.panggil(tg, 'failPdfGanti', f.c.getId()), /terlalu besar untuk dibuka dalam e-Relief \(melebihi 15 MB\)/);
    assert.ok([...p.drive.fail.values()].every((x) => !x.dibuang || x === f.buang), 'tiada fail dibuang');
  });
  uji('Tetapan: admin menukar folder dengan pautan Drive → senarai terus daripada folder baharu; pautan tidak sah / folder tanpa akses ditolak; guru tidak boleh', () => {
    const { p } = sedia();
    assert.strictEqual(p.panggil(tg, 'pdfGanti').fail.length, 7);
    tolak(() => p.panggil(tg, 'simpanTetapan', { folderPdfGanti: ID_BAHARU }), /^TIADA_AKSES/);
    tolak(() => p.panggil(ta, 'simpanTetapan', { folderPdfGanti: 'bukan pautan' }), /Pautan folder PDF penggantian tidak sah/);
    tolak(() => p.panggil(ta, 'simpanTetapan', { folderPdfGanti: 'https://drive.google.com/drive/folders/1TiadaAksesFolderIniXXXXXXXXXXXXXX' }), /tidak dapat dibuka oleh e-Relief/);
    assert.strictEqual([...p.props.keys()].filter((k) => !/^ST_/.test(k)).length, 0);
    const t = p.panggil(ta, 'simpanTetapan', { jamLewat: 15, folderPdfGanti: 'https://drive.google.com/drive/folders/' + ID_BAHARU + '?usp=drive_link' });
    sama([t.folderPdfGanti, t.jamLewat], [ID_BAHARU, 15]);
    sama(ringkas(p.panggil(tg, 'pdfGanti')), [['Jadual-Ganti-2027-01-04.pdf', '2027-01-04', false]]);
    // antara muka lama (tanpa medan folder): folder semasa dikekalkan; kosong → folder lalai; null → semua lalai
    sama(p.panggil(ta, 'simpanTetapan', { jamLewat: 16 }).folderPdfGanti, ID_BAHARU);
    sama(p.panggil(ta, 'simpanTetapan', { jamLewat: 16, folderPdfGanti: '' }).folderPdfGanti, ID_GANTI);
    assert.strictEqual(p.panggil(tg, 'pdfGanti').fail.length, 7);
    p.panggil(ta, 'simpanTetapan', { folderPdfGanti: ID_BAHARU });
    sama([p.panggil(ta, 'simpanTetapan', null).folderPdfGanti, p.panggil(tg, 'pdfGanti').fail.length], [ID_GANTI, 7]);
  });
  uji('Tetapan: paparan lalai tab Penggantian = PDF penggantian; admin menukarnya kepada Jadual penggantian; nilai tidak sah diabaikan; guru menerima tetapan itu', () => {
    const { p } = sedia();
    assert.strictEqual(p.panggil(tg, 'muatAwal').tetapan.paparanGanti, 'pdf');
    tolak(() => p.panggil(tg, 'simpanTetapan', { paparanGanti: 'jadual' }), /^TIADA_AKSES/);
    assert.strictEqual(p.panggil(ta, 'simpanTetapan', { paparanGanti: 'jadual' }).paparanGanti, 'jadual');
    assert.strictEqual(p.panggil(tg, 'muatAwal').tetapan.paparanGanti, 'jadual');
    sama([p.panggil(ta, 'simpanTetapan', { jamLewat: 15 }).paparanGanti, p.panggil(ta, 'simpanTetapan', { paparanGanti: 'lain' }).paparanGanti], ['jadual', 'pdf']);      // tidak dihantar → kekal; tidak sah → lalai
    p.panggil(ta, 'simpanTetapan', { paparanGanti: 'jadual' });
    assert.strictEqual(p.panggil(ta, 'simpanTetapan', null).paparanGanti, 'pdf');
    // tetapan yang disimpan sebelum v1.9.2 (tiada paparanGanti): lalai PDF penggantian
    p.props.set('ER_TETAPAN', JSON.stringify({ jamLewat: 13, skema: 2 }));
    sama([p.panggil(tg, 'muatAwal').tetapan.paparanGanti, p.panggil(tg, 'muatAwal').tetapan.jamLewat], ['pdf', 13]);
  });
  uji('ereliefUji melog folder PDF penggantian, bilangan fail dan sumber tarikhnya', () => {
    const { p } = sedia(), log = [];
    p.sandbox.Logger.log = (...a) => log.push(a.join(' '));
    p.nilai('ereliefUji')();
    const baris = log.find((x) => /^PDF penggantian/.test(x));
    assert.ok(/PDF Jadual Ganti/.test(baris) && / 7 /.test(baris) && /Memo relief\.pdf/.test(baris), baris);
  });
}

console.log('\n== ereliefUji: nama guru ganti tanpa butang WhatsApp (v1.10.0) ==');
{
  const p = muatPelayan(); isiData(p); p.jam = '2026-12-02 08:00:00';
  isiTelefon(p, { 'NOR HAMIDAH BINTI AHMAD': '012-345 6701', 'SALIZA BINTI ABDUL GHANI': '0193456703 0123456789', 'NOR FAWAZZAHIN BIN SHAARI': '019-345 6704' });
  p.ssGuru.sheets.UsersGuru.d.push(['G007', 'NOR FAWAZZAHIN BIN SHAARI', 'fawaz@kusess.edu.my', 'Guru', '']);          // baris kedua guru yang sama
  isiGanti(p, [
    ['2026-12-02', '1', '07:30–08:00', 'AZIZAH BINTI ALI', 'MC', 'T1', 'BM', '', 'NOR HAMIDAH BINTI AHMAD'],
    ['2026-12-02', '2', '08:00–08:30', 'AZIZAH BINTI ALI', 'MC', 'T2', 'BM', '', 'NOR ALWANI BT SULAIMAN'],
    ['2026-12-02', '3', '08:30–09:00', 'AZIZAH BINTI ALI', 'MC', 'T3', 'BM', '', 'nor alwani bt sulaiman'],
    ['2026-12-02', '4', '09:00–09:30', 'AZIZAH BINTI ALI', 'MC', 'T4', 'BM', '', 'SALIZA BINTI ABDUL GHANI'],
    ['2026-12-02', '5', '09:30–10:00', 'AZIZAH BINTI ALI', 'MC', 'T5', 'BM', '', 'HAZLIZA BINTI ABD HALIM'],
    ['2026-12-02', '6', '10:00–10:30', 'AZIZAH BINTI ALI', 'MC', 'T5', 'BM', '', ''],
  ]);
  uji('log menamakan guru ganti yang tidak sepadan dengan UsersGuru, yang tiada nombor sah, dan nama yang ada dua baris; tiada apa-apa ditulis', () => {
    const log = [], sebelum = JSON.stringify([p.ss.sheets.Penggantian.d, p.ssGuru.sheets.UsersGuru.d]);
    p.sandbox.Logger.log = (...a) => { let i = 1; log.push(String(a[0]).replace(/%s/g, () => a[i++])); };
    p.nilai('ereliefUji')();
    const cari = (pola) => log.find((x) => pola.test(x)) || '';
    assert.ok(/TIDAK SAMA dengan mana-mana nama UsersGuru \(6 baris terakhir; betulkan ejaan\): NOR ALWANI BT SULAIMAN \(2 kelas\)$/.test(cari(/TIDAK SAMA/)), cari(/TIDAK SAMA/));
    assert.ok(/TIADA nombor telefon yang sah: HAZLIZA BINTI ABD HALIM \| SALIZA BINTI ABDUL GHANI$/.test(cari(/dikenali tetapi TIADA nombor/)), cari(/dikenali tetapi TIADA nombor/));
    assert.ok(/guru tanpa nombor telefon yang sah.*: HAZLIZA BINTI ABD HALIM \| SALIZA BINTI ABDUL GHANI \| NOR FAWAZZAHIN BIN SHAARI$/.test(cari(/UsersGuru — guru tanpa nombor/)), cari(/UsersGuru — guru tanpa nombor/));
    assert.ok(/lebih daripada satu baris.*: NOR FAWAZZAHIN BIN SHAARI \(2 baris\)$/.test(cari(/lebih daripada satu baris/)), cari(/lebih daripada satu baris/));
    assert.strictEqual(JSON.stringify([p.ss.sheets.Penggantian.d, p.ssGuru.sheets.UsersGuru.d]), sebelum);
  });
}

console.log('\n== Guru bertanda TPS (telah pindah sekolah): tidak boleh log masuk ==');
{
  /** Tukar nama seorang guru dalam UsersGuru (cth menambah awalan TPS), dan kosongkan cache senarai guru. */
  const namakan = (p, lama, baharu) => { const d = p.ssGuru.sheets.UsersGuru.d, b = d.find((r) => r[1] === lama); b[1] = baharu; p.cache.clear(); };
  uji('guru yang namanya bertanda TPS ditolak dengan mesej yang menyatakannya; guru lain dan admin tidak terjejas', () => {
    const p = (() => { const x = muatPelayan(); isiData(x); x.jam = '2026-11-29 10:00:00'; return x; })();
    assert.strictEqual(p.panggil(tokenUji(SALIZA), 'muatAwal').nama, 'SALIZA BINTI ABDUL GHANI');
    namakan(p, 'SALIZA BINTI ABDUL GHANI', 'TPS SALIZA BINTI ABDUL GHANI');
    const d = p.panggil(tokenUji(SALIZA), 'muatAwal');
    sama([d.peranan, d.sebab, Object.keys(d).sort()], ['TIADA', 'PINDAH', ['emel', 'peranan', 'sebab', 'sekolah', 'url', 'versi']]);
    tolak(() => p.panggil(tokenUji(SALIZA), 'senarai', '2026-11-01', '2026-11-30'), /^TIADA_AKSES: Akaun g-10000003@moe-dl\.edu\.my bertanda TPS \(telah pindah sekolah\).*e-Relief sudah ditamatkan/);
    assert.strictEqual(p.panggil(tokenUji(HAMIDAH), 'muatAwal').nama, 'NOR HAMIDAH BINTI AHMAD');
    assert.strictEqual(p.panggil(tokenUji(ADMIN), 'muatAwal').admin, true);
  });
  uji('TPS dikenali sebagai perkataan penuh di mana-mana dalam nama, tanpa mengira huruf; nama yang sekadar mengandungi huruf itu tidak disekat', () => {
    ['SALIZA BINTI ABDUL GHANI (TPS)', 'tps - SALIZA BINTI ABDUL GHANI', 'SALIZA BINTI ABDUL GHANI TPS 2026'].forEach((n) => {
      const p = (() => { const x = muatPelayan(); isiData(x); x.jam = '2026-11-29 10:00:00'; return x; })();
      namakan(p, 'SALIZA BINTI ABDUL GHANI', n);
      sama([p.panggil(tokenUji(SALIZA), 'muatAwal').sebab], ['PINDAH']);
      tolak(() => p.panggil(tokenUji(SALIZA), 'senarai', '2026-11-01', '2026-11-30'), /bertanda TPS/);
    });
    ['LATPSAH BINTI ABDUL GHANI', 'SALIZA TPSA BINTI GHANI', 'ATPS SALIZA'].forEach((n) => {
      const p = (() => { const x = muatPelayan(); isiData(x); x.jam = '2026-11-29 10:00:00'; return x; })();
      namakan(p, 'SALIZA BINTI ABDUL GHANI', n);
      assert.strictEqual(p.panggil(tokenUji(SALIZA), 'muatAwal').nama, n);
    });
  });
  uji('tanda TPS dibuang daripada nama: guru itu boleh masuk semula', () => {
    const p = (() => { const x = muatPelayan(); isiData(x); x.jam = '2026-11-29 10:00:00'; return x; })();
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
    const p = (() => { const x = muatPelayan(); isiData(x); x.jam = '2026-11-29 10:00:00'; return x; })();
    p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAMIDAH), 'muatAwal'); p.panggil(tokenUji(HAZLIZA), 'muatAwal'); p.panggil(tokenUji(LUAR), 'muatAwal');
    const s = p.panggil(tokenUji(ADMIN), 'statistik');
    assert.deepStrictEqual([s.modul.length > 0, s.hariIni, s.hari.length], [true, '2026-11-29', 1]);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ringkas(s.hari[0]))), ['2026-11-29', { GURU: 3, TIADA: 1 }, { GURU: 2, TIADA: 1 }]);
    tolak(() => p.panggil(tokenUji(HAMIDAH), 'statistik'), /Hanya admin MyKUSESS boleh melihat statistik/);
    ['stCatat_', 'stBaca_', 'stKemas_', 'stPanggilan_', 'stTarikh_'].forEach((f) => tolak(() => p.panggil(tokenUji(ADMIN), f), /Fungsi tidak dikenali/));
  });
  uji('tiada emel atau nama disimpan: hanya kiraan dan cincangan pendek; hari bertukar = cincangan dibuang, kiraan kekal; lebih 40 hari = dipadam', () => {
    const p = (() => { const x = muatPelayan(); isiData(x); x.jam = '2026-11-29 10:00:00'; return x; })();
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
    const p = (() => { const x = muatPelayan(); isiData(x); x.jam = '2026-11-29 10:00:00'; return x; })();
    const asal = p.sandbox.PropertiesService;
    p.sandbox.PropertiesService = { getScriptProperties: () => { const x = asal.getScriptProperties(); return Object.assign({}, x, { setProperty(k, v) { if (/^ST_/.test(k)) throw new Error('kuota'); return x.setProperty(k, v); } }); } };
    assert.ok(p.panggil(tokenUji(ADMIN), 'muatAwal'));
    p.sandbox.PropertiesService = asal;
  });
}

console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal');
if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
