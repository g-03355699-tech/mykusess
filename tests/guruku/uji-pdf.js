/* Ujian PDF Guruku (js/report-pdf.js): setiap penjana dipanggil terus dengan data contoh dalam pelayar.
 * Disemak: tajuk memakai fon Fredoka, teks lain Quicksand (dibenamkan), bilangan halaman, teks utama; dan PDF tetap dijana
 * dengan Helvetica jika fail fon tidak dapat dimuat. Gambar halaman pertama setiap PDF: tests/out/guruku-pdf-*.png.
 *   node tests/guruku/uji-pdf.js                      → public/guruku/
 *   node tests/guruku/uji-pdf.js _migrasi/HadirKUSESS → repo sumber, sebelum disalin */
require('../pelindung');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');
const { pasang } = require('./firebase-tiruan');

const AKAR = path.resolve(path.join(__dirname, '..', '..'), process.argv[2] || path.join('public', 'guruku'));
const VERSI = (/class="versi">([^<]+)</.exec(fs.readFileSync(path.join(AKAR, 'index.html'), 'utf8')) || [])[1];     // versi Guruku yang diuji
const OUT = path.join(__dirname, '..', 'out');
fs.mkdirSync(OUT, { recursive: true });
const JENIS = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.ttf': 'font/ttf' };

let lulus = 0; const gagalList = [];
async function uji(nama, fn) {
  try { await fn(); lulus++; console.log('  ok  ' + nama); }
  catch (e) { gagalList.push(nama); console.log('GAGAL ' + nama + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
}

/* ---- data contoh: saiz sebenar sekolah (25 kelas, 5 tingkatan) ---- */
const NAMA_KELAS = ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM'];
const KELAS = [1, 2, 3, 4, 5].flatMap((t) => NAMA_KELAS.map((n, i) => ({ id: 'c' + t + i, name: 'T' + t + ' ' + n, studentCount: 28 + ((t + i) % 4) })));
const MURID = ['MUHAMMAD AMMAR HAKIMI BIN MOHD FAIZAL', 'NUR AISYAH HUMAIRA BINTI ABDUL RAHMAN', 'AHMAD DANISH IRFAN BIN ZULKIFLI', 'SITI NUR QISTINA BINTI MOHD HAFIZ', 'ADAM HARITH BIN ISMAIL'];
const GURU = ['IBRAHIM BIN KADRI', 'AMINAH BINTI ALI', 'ZAINAB BINTI OMAR', 'MOHD FAIZAL BIN ABDULLAH', 'NORHAYATI BINTI MOHAMED YUSOF', 'TAN MEI LING', 'SARAVANAN A/L MUTHU'];
const DATA = {
  kehadiran: {
    rows: KELAS.slice(0, 23).map((c, i) => ({ date: '2026-12-03', classId: c.id, totalCount: c.studentCount, presentCount: c.studentCount - (i % 4),
      absentees: Array.from({ length: i % 4 }, (x, k) => ({ name: MURID[(i + k) % 5], reason: ['Demam', 'Balik kampung (urusan keluarga)', 'Temu janji hospital'][(i + k) % 3] })) })),
    classNameById: Object.fromEntries(KELAS.map((c) => [c.id, c.name])), classesList: KELAS, weekCode: 'M44/2026', dutyTeachers: GURU.slice(0, 3).join('\n'),
  },
  klinik: { date: '2026-12-03', weekCode: 'M44/2026', guruBertugas: GURU[0],
    rows: Array.from({ length: 9 }, (x, i) => ({ name: MURID[i % 5], className: KELAS[(i * 3) % 25].name, sesi: i % 3 === 2 ? 'PETANG' : 'PAGI', reason: ['Demam', 'Sakit perut', 'Cedera semasa bersukan (terseliuh buku lali)'][i % 3] })) },
  jadual: { tahun: 2026, minggu: 44, weekCode: 'M44/2026', ucapanSemasa: '2026-12-07', catatan: '1. Guru bertugas hadir sebelum 7:00 pagi.\n2. Laporan dihantar sebelum 2:00 petang.', notaKaki: 'Sebarang pertukaran tugas perlu dimaklumkan kepada Ketua Guru Bertugas.',
    days: ['ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT'].map((h, i) => ({ hari: h, date: '2026-11-' + (30 + i > 30 ? '30' : '30'), cuti: i === 4,
      entries: i === 4 ? [] : ['PINTU PAGAR', 'KANTIN / DEWAN MAKAN', 'PERHIMPUNAN', 'KLINIK', 'UCAPAN'].map((tg, k) => ({ guru: GURU[(i + k) % 7], tugasan: tg })) })),
    threeK: [1, 2, 3, 4, 5].map((t) => ({ tingkatan: String(t), guru: GURU[t % 7] })),
    ucapanRasmi: [{ guru: GURU[1], date: '2026-11-30' }, { guru: GURU[2], date: '2026-12-07' }, { guru: GURU[3], date: '2026-12-14' }] },
  analisaKumpulan: (() => {
    const tasks = ['PINTU PAGAR', 'KANTIN', 'PERHIMPUNAN', 'KLINIK', 'UCAPAN', '3K', 'UPR'].map((t) => ({ key: t, label: t }));
    const rows = GURU.map((n, i) => { const counts = tasks.map((t, k) => (i * 3 + k * 2) % 5); return { nama: n, minggu: 6 + (i % 2), counts, jumlah: counts.reduce((a, b) => a + b, 0), ulangan: i % 3, sejarah: 'M12: PINTU PAGAR, KLINIK | M18: KANTIN*, UCAPAN | M25: PERHIMPUNAN | M31: 3K (T2) | M37: KLINIK' }; });
    const colStats = tasks.map((t, k) => ({ min: Math.min(...rows.map((r) => r.counts[k])), max: Math.max(...rows.map((r) => r.counts[k])) }));
    return { tahun: 2026, kumpulan: 'Kumpulan K.Jie', ketua: GURU[4], mingguBertugas: 7, julat: '9-14', ulanganJumlah: 6, tasks, rows, colStats, totalStats: { min: Math.min(...rows.map((r) => r.jumlah)), max: Math.max(...rows.map((r) => r.jumlah)) } };
  })(),
  analisaGuru: { tahun: 2026, nama: GURU[0], kumpulan: 'Kumpulan K.Jie', mingguBertugas: 7, jumlah: 12, purataJumlah: '11.4', ulangan: 2,
    tugas: [['PINTU PAGAR', 3, 2.4, 'LEBIH'], ['KANTIN', 2, 2.1, 'SEIMBANG'], ['KLINIK', 1, 2.3, 'KURANG'], ['3K', 2, null, '-']].map(([label, saya, purata, status]) => ({ label, saya, purata, status })),
    akanDatang: [{ minggu: 45, tarikh: '07/12 - 11/12', butiran: ['ISNIN: PINTU PAGAR', 'RABU: KLINIK', '3K: Tingkatan 2'] }],
    sejarah: [{ minggu: 12, tarikh: '16/03 - 20/03', tugasan: 'ISNIN: PINTU PAGAR; SELASA: KLINIK', ulang: '' }, { minggu: 18, tarikh: '27/04 - 01/05', tugasan: 'ISNIN: PINTU PAGAR*; KHAMIS: KANTIN', ulang: 'PINTU PAGAR' }] },
  kerosakan: { tajuk: 'Status: Semua', rows: Array.from({ length: 6 }, (x, i) => ({ tarikh: '0' + (i + 1) + '/12/2026', lokasi: ['Kelas T1 Berlian', 'Makmal Komputer 2', 'Tandas Aspura Blok B'][i % 3], kategori: ['ELEKTRIK', 'ICT', 'PAIP'][i % 3],
    keterangan: ['Lampu kalimantang di bahagian belakang kelas tidak menyala', 'Projektor tidak dapat dihidupkan', 'Paip sinki bocor dan air bertakung'][i % 3], tahap: i % 4 === 0 ? 'SEGERA' : 'BIASA', status: ['BAHARU', 'TINDAKAN', 'SELESAI'][i % 3],
    statusLabel: ['Baharu', 'Dalam tindakan', 'Selesai'][i % 3], catatan: i % 3 === 2 ? 'Dibaiki oleh kontraktor pada 02/12' : '', pelapor: GURU[i % 7] })) },
  keberadaan: { tajuk: 'KEBERADAAN GURU - MINGGU 44', kumpulan: 'Kumpulan K.Jie', ketua: GURU[4], julatLabel: '30/11/2026 - 04/12/2026', fail: 'Keberadaan_Guru_M44',
    days: ['ISNIN 30/11', 'SELASA 01/12', 'RABU 02/12'].map((label, i) => ({ label, rows: i === 2 ? [] : GURU.slice(0, 3 + i).map((n, k) => ({ nama: n, jenis: ['Kursus', 'Cuti Rehat Khas', 'Mesyuarat'][k % 3], penganjur: ['PPD Kuala Selangor', '-', 'JPN Selangor'][k % 3], tempat: ['Hotel De Palma, Shah Alam', '-', 'Bilik Mesyuarat PPD'][k % 3], tarikh: '30/11 - 01/12', relief: k % 2 ? 'Ya' : '-' })) })) },
};
DATA.ucapan = { date: '2027-01-05', minggu: 'M01/2027', kumpulan: 'Kumpulan 1', ketua: GURU[4], guruBertugas: GURU, pencatat: [GURU[1]],
  rows: [{ nama: GURU[1], ucapan: '1. Kebersihan kelas dan 5S.\n2. Hadir sebelum 7:20 pagi \u2013 \u201ctepat masa\u201d \u2192 disiplin.\n\u25cf Peperiksaan bermula Isnin.' }, { nama: 'Pengetua', ucapan: 'Selamat kembali ke sekolah.' }] };
DATA.ucapanPanjang = { ...DATA.ucapan, pencatat: GURU.slice(0, 2), rows: Array.from({ length: 4 }, (x, i) => ({ nama: GURU[i], ucapan: Array.from({ length: 40 }, (y, k) => (k + 1) + '. Perkara yang perlu diberi perhatian oleh semua murid pada minggu ini.').join('\n') })) };
DATA.jadual2027 = { ...DATA.jadual, tahun: 2027, minggu: 1, weekCode: 'M01/2027', kumpulan: '1', ketua: 'NORHAYATI BINTI MOHAMED YUSOF', pentadbir: 'GKMP Teknik & Vokasional', ucapanRasmi: [], ucapanSemasa: '',
  catatan: Array.from({ length: 24 }, (x, i) => 'Baris catatan ' + (i + 1)).join('\n') + '\nvi. Guru bertugas asrama',
  notaKaki: 'GB LAPORAN HARIAN - CATATAN UCAPAN PENTADBIR/GURU BERTUGAS SEWAKTU PERHIMPUNAN RASMI\nGB KEHADIRAN SELASA - PENCATAT MINIT MERCU',
  days: ['ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT'].map((h, i) => ({ hari: h, date: '2027-01-0' + (4 + i), cuti: false,
    entries: ['KLINIK PAGI', 'KLINIK PETANG', 'KEHADIRAN', 'LAPORAN HARIAN', ...(i % 4 ? ['UCAPAN PAGI'] : []), 'ASRAMA'].map((tg, k) => ({ guru: GURU[(i + k) % 7], tugasan: tg })) })) };
const PENJANA = [
  ['kehadiran', 'generateAttendancePdf', /^Laporan_GB|\.pdf$/, 'LAPORAN GURU BERTUGAS - LAPORAN KEHADIRAN HARIAN', ['M44/2026', 'IBRAHIM BIN KADRI', 'NAMA MURID', 'JUMLAH', 'Demam'], 1],
  ['klinik', 'generateKlinikPdf', /\.pdf$/, 'LAPORAN KLINIK HARIAN', ['JUMLAH MURID', '9 (Pagi 6, Petang 3)', 'Sakit perut'], 1],
  ['jadual', 'generateDutyRosterPdf', /^Guru_Bertugas_2026_M44\.pdf$/, 'GURU BERTUGAS & TUGASAN MINGGUAN', ['TAHUN', 'PINTU PAGAR', 'UCAPAN PERHIMPUNAN RASMI', 'CUTI', 'Sebarang pertukaran tugas'], 1],
  ['jadual2027', 'generateDutyRosterPdf', /^Guru_Bertugas_2027_M01\.pdf$/, 'GURU BERTUGAS & TUGASAN MINGGUAN', ['KUMPULAN : 1', '4-JAN-2027 hingga 8-JAN-2027', 'PENTADBIR BERTUGAS : GKMP Teknik & Vokasional KETUA GURU BERTUGAS : NORHAYATI BINTI MOHAMED YUSOF', 'vi. Guru bertugas asrama', 'PENCATAT MINIT MERCU'], 1],
  ['analisaKumpulan', 'generateAnalisaKumpulanPdf', /^Analisa_Guru_Bertugas_2026_Kumpulan_K_Jie\.pdf$/, 'ANALISA AGIHAN TUGAS GURU BERTUGAS 2026', ['KETUA GURU BERTUGAS', 'BEZA (MAKS - MIN)', 'paling banyak', 'SEJARAH TUGASAN'], null],
  ['analisaGuru', 'generateAnalisaGuruPdf', /^Analisa_Tugasan_IBRAHIM_BIN_KADRI_2026\.pdf$/, 'ANALISA TUGASAN GURU BERTUGAS 2026', ['TARIKH DIJANA', 'LEBIH', 'MINGGU 45', 'M12'], 1],
  ['kerosakan', 'generateKerosakanPdf', /^Laporan_Kerosakan_\d{4}-\d\d-\d\d\.pdf$/, 'LAPORAN KEROSAKAN SM SAINS KUALA SELANGOR', ['6 laporan', 'TINDAKAN / CATATAN', 'Dalam tindakan', 'Projektor'], 1],
  ['keberadaan', 'generateKeberadaanPdf', /^Keberadaan_Guru_M44\.pdf$/, 'KEBERADAAN GURU - MINGGU 44', ['CATATAN GB', 'Tiada guru keluar / bercuti', 'Disediakan oleh,', 'Pengetua / Penolong Kanan'], 1],
  ['ucapan', 'generateUcapanPagiPdf', /^Perhimpunan_Pagi_2027-01-05\.pdf$/, 'LAPORAN PERHIMPUNAN PAGI', ['5 JANUARI 2027 (SELASA)', 'M01/2027', 'Kumpulan 1', 'UCAPAN / MAKLUMAT YANG DISAMPAIKAN', '-> disiplin', 'Selamat kembali', 'Disemak oleh,'], 1],
  ['ucapanPanjang', 'generateUcapanPagiPdf', /^Perhimpunan_Pagi_/, 'LAPORAN PERHIMPUNAN PAGI', ['40. Perkara', '1 / ', 'Ketua Guru Bertugas'], null],
];

(async () => {
  const pelayan = http.createServer((req, res) => {
    const laluan = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (laluan === '/__pdf') { res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end('<!doctype html><title>pdf</title><script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js"></script><script src="https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js"></script>'
        + '<script type="module">import * as m from "/js/report-pdf.js"; window.pdf = m;</script>'); }
    if (laluan === '/__kosong') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<title>kosong</title>'); }
    if (laluan.startsWith('/__pdfjs/')) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'build', path.basename(laluan)))); }
    const fail = path.join(AKAR, laluan);
    if (!fail.startsWith(AKAR) || !fs.existsSync(fail) || fs.statSync(fail).isDirectory()) { res.writeHead(404); return res.end('tiada'); }
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(fail)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(fail));
  });
  await new Promise((ok) => pelayan.listen(0, '127.0.0.1', ok));
  const asas = 'http://127.0.0.1:' + pelayan.address().port;
  let browser;
  for (let cuba = 0; cuba < 3 && !browser; cuba++) {
    try { browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] }); }
    catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); }
  }
  if (!browser) browser = await chromium.launch({ channel: 'chrome', headless: true });
  /** Halaman kosong yang memuat jsPDF, autoTable dan js/report-pdf.js (window.pdf). fonGagal = fail fon tidak dapat dimuat. */
  async function konteks(fonGagal) {
    const ctx = await browser.newContext({ locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', acceptDownloads: true });
    await pasang(ctx);
    if (fonGagal) await ctx.route('**/fon/*.ttf', (r) => r.abort('failed'));
    const page = await ctx.newPage();
    const ralat = [], amaran = [];
    page.on('pageerror', (e) => { ralat.push(String(e)); console.log('      [ralat halaman] ' + String(e).slice(0, 300)); });
    page.on('dialog', (d) => { ralat.push('dialog: ' + d.message()); d.accept(); });
    await page.goto(asas + '/__pdf');
    await page.waitForFunction(() => window.pdf && window.jspdf);
    return { ctx, page, ralat, amaran };
  }
  /** Panggil satu penjana, tangkap muat turun, dan analisis PDF: halaman, teks, fon yang dipakai, gambar halaman 1. */
  async function jana(k, fungsi, data, nama) {
    const [muat] = await Promise.all([k.page.waitForEvent('download'), k.page.evaluate(([f, d]) => { window.pdf[f](d); }, [fungsi, data])]);
    const bait = fs.readFileSync(await muat.path());
    if (nama) fs.writeFileSync(path.join(OUT, nama + '.pdf'), bait);
    const p = await k.ctx.newPage();
    await p.goto(asas + '/__kosong');
    await p.addScriptTag({ url: asas + '/__pdfjs/pdf.js' });
    const hasil = await p.evaluate(async (b64) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/__pdfjs/pdf.worker.js';
      const pdf = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise;
      const teks = [], fon = {}; let png = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const hal = await pdf.getPage(i), vp = hal.getViewport({ scale: 1.7 });
        const kanvas = document.createElement('canvas'); kanvas.width = vp.width; kanvas.height = vp.height;
        await hal.render({ canvasContext: kanvas.getContext('2d'), viewport: vp }).promise;
        if (i === 1) png = kanvas.toDataURL('image/png').split(',')[1];
        const isi = await hal.getTextContent();
        teks.push(isi.items.map((x) => x.str).join(' ').replace(/\s+/g, ' '));
        isi.items.forEach((x) => { if (!x.str.trim()) return; let n = '?'; try { n = hal.commonObjs.get(x.fontName).name; } catch (e) {} const kel = (/Fredoka|Quicksand|Helvetica/i.exec(n) || [n])[0]; (fon[kel] = fon[kel] || []).push(x.str); });
      }
      return { halaman: pdf.numPages, teks: teks.join(' '), fon, png };
    }, bait.toString('base64'));
    if (nama) fs.writeFileSync(path.join(OUT, nama + '.png'), Buffer.from(hasil.png, 'base64'));
    await p.close();
    return { fail: muat.suggestedFilename(), halaman: hasil.halaman, teks: hasil.teks, fon: hasil.fon, saiz: bait.length };
  }

  console.log('\n== PDF Guruku: ' + path.relative(path.join(__dirname, '..', '..'), AKAR) + ' ==');
  const k = await konteks(false), tanpa = await konteks(true);
  const halamanHelvetica = {};
  await uji('fon belum dimuat semasa butang ditekan: penjana menunggu fon, kemudian tetap memuat turun PDF dengan Fredoka dan Quicksand', async () => {
    const baru = await konteks(false);
    const f = await jana(baru, 'generateKlinikPdf', DATA.klinik);                    // dipanggil serta-merta selepas modul dimuat
    assert.deepStrictEqual([Object.keys(f.fon).sort(), f.fon.Fredoka.includes('LAPORAN KLINIK HARIAN')], [['Fredoka', 'Quicksand'], true]);
    assert.deepStrictEqual(baru.ralat, []);
    await baru.ctx.close();
  });
  for (const [kunci, fungsi, polaFail, tajuk, teksWajib, halaman] of PENJANA) {
    await uji(fungsi + ': tajuk dalam Fredoka, teks lain dalam Quicksand; Helvetica tidak dipakai; tidak lebih halaman daripada dengan fon lama', async () => {
      await k.page.waitForFunction(() => true);
      const f = await jana(k, fungsi, DATA[kunci], 'guruku-pdf-' + kunci);
      const lama = await jana(tanpa, fungsi, DATA[kunci]);                            // fon gagal dimuat → Helvetica (rupa sebelum V1.52)
      halamanHelvetica[kunci] = lama.halaman;
      assert.ok(polaFail.test(f.fail), f.fail);
      assert.deepStrictEqual(Object.keys(f.fon).sort(), ['Fredoka', 'Quicksand'], JSON.stringify(Object.keys(f.fon)));
      assert.ok(f.fon.Fredoka.join(' ').includes(tajuk), 'tajuk bukan Fredoka: ' + JSON.stringify(f.fon.Fredoka));
      // hanya tajuk (dan kod minggu di sebelahnya) dalam Fredoka
      assert.ok(f.fon.Fredoka.every((t) => tajuk.includes(t) || /^M\d+\/\d{4}$|^SM SAINS KUALA SELANGOR$/.test(t)), JSON.stringify(f.fon.Fredoka));
      teksWajib.concat(['Dijana dari sistem Guruku ' + VERSI]).forEach((t) => assert.ok(f.teks.includes(t), 'tiada dalam PDF: ' + t + '\n' + f.teks.slice(0, 900)));
      assert.deepStrictEqual(Object.keys(lama.fon), ['Helvetica']);
      assert.ok(lama.teks.includes(tajuk) && teksWajib.every((t) => lama.teks.includes(t)), 'PDF tanpa fon tidak lengkap');
      // teks jadual diskala supaya Quicksand tidak berbalut lebih daripada Helvetica: tidak pernah lebih halaman daripada dahulu
      assert.ok(f.halaman <= lama.halaman, 'halaman dengan fon baharu: ' + f.halaman + ', dengan fon lama: ' + lama.halaman);
      if (halaman) assert.strictEqual(f.halaman, halaman);
      assert.ok(f.saiz < 450 * 1024, 'saiz PDF ' + f.saiz);
    });
  }
  await uji('tiada ralat JavaScript atau amaran (alert) sepanjang ujian', async () => { assert.deepStrictEqual([k.ralat, tanpa.ralat], [[], []]); });

  await browser.close();
  pelayan.close();
  console.log('\n' + lulus + ' lulus, ' + gagalList.length + ' gagal · PDF dan gambar: tests/out/guruku-pdf-*');
  if (gagalList.length) { console.log('Gagal: ' + gagalList.join(' | ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
