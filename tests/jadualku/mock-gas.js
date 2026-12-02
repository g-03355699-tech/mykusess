/* Google Apps Script tiruan untuk menguji apps-script/jadualku/Jadualku.gs dalam Node.
 * Menggunakan data ujian Wargaku (tests/warga/mock-gas.js): tab UsersGuru dan Users dalam satu Google Sheet, iaitu Sheet yang
 * sama yang dibaca oleh API Jadualku. Menambah folder jadual waktu (PDF) dan Drive REST yang memulangkan saiz serta masa diubah. */
const path = require('path');
const warga = require('../warga/mock-gas');

const ID_FOLDER = 'folder-jadualku-xxxxxxxxxxxxxxxxxxxx';
const ID_SUBFOLDER = 'subfolder-jadualku-xxxxxxxxxxxxxxxx';
const ID_FOLDER_LAIN = 'folder-bukan-jadual-xxxxxxxxxxxxxxxx';
/** PDF sah yang paling kecil (satu halaman kosong A4 melintang), cukup untuk dilukis oleh PDF.js. */
function pdfKecil(teks) {
  const badan = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  const kandungan = 'BT /F1 28 Tf 60 500 Td (' + String(teks).replace(/[()\\]/g, '') + ') Tj ET\n0.08 0.33 0.18 rg 60 440 722 30 re f';
  badan[3] = '<< /Length ' + kandungan.length + ' >>\nstream\n' + kandungan + '\nendstream';
  let pdf = '%PDF-1.4\n';
  const ofset = [];
  badan.forEach((b, i) => { ofset.push(pdf.length); pdf += (i + 1) + ' 0 obj\n' + b + '\nendobj\n'; });
  const xref = pdf.length;
  pdf += 'xref\n0 ' + (badan.length + 1) + '\n0000000000 65535 f \n' + ofset.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += 'trailer\n<< /Size ' + (badan.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(pdf, 'latin1');
}

function muatPelayan(opts) {
  const p = warga.muatPelayan(Object.assign({ skrip: path.join(__dirname, '..', '..', 'apps-script', 'jadualku', 'Jadualku.gs') }, opts || {}));
  p.rest = true;                 // Drive REST (files.list) tersedia?
  p.bilRest = 0;                 // bilangan panggilan files.list
  const asal = p.ambilUrl;
  p.ambilUrl = (url, o) => {
    if (/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\?/.test(url)) {
      p.bilRest++;
      if (!p.rest || (o.headers || {}).Authorization !== 'Bearer token-oauth-uji') return { getResponseCode: () => 403, getContentText: () => '{"error":{"message":"accessNotConfigured"}}' };
      const idFolder = /'([^']+)' in parents/.exec(decodeURIComponent(url))[1];
      const folder = p.drive.folder.get(idFolder);
      if (!folder || folder.tiadaAkses) return { getResponseCode: () => 200, getContentText: () => '{"files":[]}' };     // seperti Drive sebenar: senarai kosong, bukan ralat
      const files = [...p.drive.fail.values()].filter((f) => f.folder === idFolder && !f.dibuang)
        .map((f) => ({ id: f.id, name: f.nama, mimeType: f.jenis, size: String(f.bait.length), modifiedTime: new Date(f.diubah || f.dicipta).toISOString() }))
        .concat((folder.sub || []).map((s) => ({ id: s, name: 'sub', mimeType: 'application/vnd.google-apps.folder' })));
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ files }) };
    }
    return asal ? asal(url, o) : null;
  };
  return p;
}

/** Tambah satu fail ke folder Drive tiruan. `diubah` = "yyyy-MM-dd" (waktu Malaysia, tengah hari). → fail */
function tambahFail(p, idFolder, nama, diubah, o) {
  o = o || {};
  const bait = Array.from(o.bait || pdfKecil(nama.replace(/\.pdf$/i, ''))).map((b) => (b > 127 ? b - 256 : b));
  const fail = p.sandbox.DriveApp.getFolderById(idFolder).createFile(p.sandbox.Utilities.newBlob(bait, o.jenis || 'application/pdf', nama));
  fail.diubah = new Date((diubah || '2026-11-20') + 'T04:00:00Z').getTime();
  fail.getLastUpdated = () => new Date(fail.diubah);
  return fail;
}

/** Nama fail dalam folder jadual ujian (versi terkini 2026 V4.16), seperti folder sebenar: semua dalam satu folder. */
const FAIL_UJI = [
  ['2026 V4.16 1 BERLIAN.pdf', '2026-11-20'],
  ['2026 V4.16 1 DELIMA.pdf', '2026-11-20'],
  ['2026 V4.16 2 INTAN DLP.pdf', '2026-11-30'],            // murid: Kelas "INTAN" → padanan perkataan pertama; diubah baru-baru ini
  ['2026 V4.16 2 NILAM.pdf', '2026-11-20'],
  ['2026 V4.16 5 NILAM DLP.pdf', '2026-11-20'],
  ['2026 V4.16 NOR HAMIDAH BINTI AHMAD.pdf', '2026-11-20'],
  ['2026 V4.16 HAZLIZA BT ABD HALIM.pdf', '2026-11-30'],   // BT = BINTI
  ['2026 V4.16 SALIZA ABDUL GHANI.pdf', '2026-11-20'],     // tanpa BINTI: padanan longgar
  ['2026 V4.16 ZAINAB BINTI OMAR.pdf', '2026-11-20'],      // nama orang yang tiada dalam UsersGuru
  ['2026 V4.16 TAN MEI LING.pdf', '2026-11-20'],           // tiada tanda: diteka sebagai bilik sehingga admin membetulkannya
  ['2026 V4.16 MAKMAL FIZIK 1.pdf', '2026-11-20'],
  ['2026 V4.16 BILIK KULIAH 2.pdf', '2026-11-20'],
  ['2026 V4.16 PSS.pdf', '2026-11-20'],                    // diteka sebagai bilik
  ['2026 V4.16 JADUAL INDUK GURU.pdf', '2026-11-20'],
  ['2026 V4.16 JADUAL INDUK KELAS.pdf', '2026-11-20'],
  ['2026 V4.9 1 BERLIAN.pdf', '2026-06-01'],               // versi lama: tidak dipaparkan
  ['2026 V4.9 NOR HAMIDAH BINTI AHMAD.pdf', '2026-06-01'],
  ['2025 V5.2 1 BERLIAN.pdf', '2025-06-01'],
];

/**
 * Isi data ujian: tab UsersGuru dan Users (Wargaku), folder jadual dengan FAIL_UJI, satu subfolder, satu fail bukan PDF dan
 * satu folder lain. `opts.tetapan === false` = folder belum ditetapkan oleh admin. → {nama fail: fail}
 */
function isiData(p, opts) {
  opts = Object.assign({ tetapan: true }, opts || {});
  warga.isiData(p, opts);
  const folder = p.buatFolder(ID_FOLDER, 'Jadual Waktu 2026');
  p.buatFolder(ID_SUBFOLDER, 'Lain-lain');
  folder.sub = [ID_SUBFOLDER];
  p.buatFolder(ID_FOLDER_LAIN, 'Sulit');
  const fail = {};
  FAIL_UJI.forEach(([nama, diubah]) => { fail[nama] = tambahFail(p, ID_FOLDER, nama, diubah); });
  fail['nota.docx'] = tambahFail(p, ID_FOLDER, 'nota.docx', '2026-11-20', { jenis: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bait: Buffer.from('bukan pdf') });
  fail['2026 V4.16 DEWAN BESAR.pdf'] = tambahFail(p, ID_SUBFOLDER, '2026 V4.16 DEWAN BESAR.pdf', '2026-11-20');
  fail['rahsia.pdf'] = tambahFail(p, ID_FOLDER_LAIN, 'rahsia.pdf', '2026-11-20');
  if (opts.tetapan) p.props.set('JW_TETAPAN', JSON.stringify({ folder: ID_FOLDER }));
  p.failJadual = fail;
  return fail;
}

module.exports = { muatPelayan, isiData, tambahFail, pdfKecil, tokenUji: warga.tokenUji, ID_FOLDER, ID_SUBFOLDER, ID_FOLDER_LAIN, FAIL_UJI };
