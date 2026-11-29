/* Google Apps Script tiruan untuk menguji apps-script/ebooking/Ebooking.gs dalam Node.
 * Menggunakan simulasi yang sama seperti e-Relief (tests/erelief/mock-gas.js); rekod dan UsersGuru berada dalam
 * Google Sheet yang SAMA. Jam pelayan boleh ditetapkan (p.jam) untuk menguji had tarikh tempahan. */
const path = require('path');
const asas = require('../erelief/mock-gas');

const KEPALA = ['KeyID', 'TimeStamp', 'Nama', 'Bilik', 'Tarikh', 'Masa Mula', 'Masa Tamat', 'Tingkatan', 'Kelas', 'Subjek', 'Tujuan', 'Nota', 'Durasi Penggunaan'];
const TAB = 'DataBooking';

function muatPelayan(opts) {
  return asas.muatPelayan(Object.assign({ satuSheet: true, skrip: path.join(__dirname, '..', '..', 'apps-script', 'ebooking', 'Ebooking.gs') }, opts || {}));
}

/**
 * Isi data ujian.
 *  - UsersGuru: ID, Nama, Emel, Jawatan (kunci jadual AppSheet = lajur ID jika opts.kunci === 'id', selainnya nama).
 *    opts.adminGuru: admin MyKUSESS juga ada baris guru (seperti keadaan sebenar).
 *  - Tab DataBooking dengan tempahan seperti yang ditulis oleh AppSheet (teks tarikh gaya en_US, masa "8:30:00 AM").
 */
function isiData(p, opts) {
  opts = Object.assign({ kunci: 'nama', rekod: true, tab: true, adminGuru: false, kepala: KEPALA }, opts || {});
  const g = p.ss.insertSheet('UsersGuru', 92582127);
  g.d = [['SENARAI GURU', '', '', ''], ['ID', 'Nama', 'Emel', 'Jawatan'],
    ['G001', 'NOR HAMIDAH BINTI AHMAD', 'g-10000001@moe-dl.edu.my', 'Guru'],
    ['G002', 'HAZLIZA BINTI ABD HALIM', 'Hazliza@kusess.edu.my', 'Guru'],
    ['G003', 'SALIZA BINTI ABDUL GHANI', 'g-10000003@moe-dl.edu.my', 'PK HEM'],
    ['G004', 'MUHAMMAD KAMAL BIN SALMI', 'g-10000004@moe-dl.edu.my', 'Guru'],
    ['G005', 'CIKGU TANPA EMEL', '', 'Guru']];
  if (opts.adminGuru) g.d.push(['G006', 'IBRAHIM BIN KADRI', 'g-10000006@moe-dl.edu.my, ibrahim.kadri@kusess.edu.my', 'GPICT']);
  if (!opts.tab) return null;
  const sh = p.ss.insertSheet(TAB, 1410450245);
  sh.d = [opts.kepala.slice()];
  if (!opts.rekod) return sh;
  const k = (id, nama) => (opts.kunci === 'id' ? id : nama);
  const baris = (keyId, masa, id, nama, bilik, tarikh, mula, tamat, ting, kelas, subjek, tujuan, nota, durasi) =>
    sh.d.push([keyId, masa, k(id, nama), bilik, tarikh, mula, tamat, ting, kelas, subjek, tujuan, nota || '', durasi || '']);
  // Minggu 16–22 Nov 2026 (Isnin–Ahad) + rekod lain
  baris('a1b2c3d4', '11/13/2026 8:01:22', 'G004', 'MUHAMMAD KAMAL BIN SALMI', 'MAKMAL KOMPUTER 1', '11/13/2026', '8:30:00 AM', '9:30:00 AM', 4, 'NILAM', 'SAINS KOMPUTER', 'KELAS FORMAL PDPC', '', '1:00:00');
  baris('b2c3d4e5', '11/14/2026 9:10:00', 'G002', 'HAZLIZA BINTI ABD HALIM', 'MAKMAL KOMPUTER 1', '11/16/2026', '8:30:00 AM', '10:30:00 AM', 5, 'INTAN', 'SAINS KOMPUTER', 'KELAS FORMAL PDPC', 'Amali', '2:00:00');
  baris('c3d4e5f6', '11/14/2026 9:12:00', 'G002', 'HAZLIZA BINTI ABD HALIM', 'MAKMAL KOMPUTER 1', '11/16/2026', '10:30:00 AM', '12:30:00 PM', 5, 'DELIMA', 'SAINS KOMPUTER', 'KELAS FORMAL PDPC', '', '2:00:00');
  baris('d4e5f6a7', '11/15/2026 20:00:00', 'G004', 'MUHAMMAD KAMAL BIN SALMI', 'MAKMAL KOMPUTER 1', '11/16/2026', '2:00 PM', '3:00 PM', 2, 'MUTIARA', 'ASAS SAINS KOMPUTER', 'KELAS FORMAL PDPC', '', '1:00:00');
  baris('e5f6a7b8', '11/15/2026 21:00:00', 'G001', 'NOR HAMIDAH BINTI AHMAD', 'BILIK KULIAH', p.sel('2026-11-17 00:00:00'), '07:30', '08:30', 'TK', 'TANPA KELAS', 'LAIN-LAIN', 'SELAIN KELAS', 'Mesyuarat panitia', '1:00:00');
  baris('f6a7b8c9', '11/16/2026 7:00:00', 'G003', 'SALIZA BINTI ABDUL GHANI', 'makmal komputer 1', '11/18/2026', '7:30 PG', '8:30 PG', 1, 'BERLIAN', 'ASAS SAINS KOMPUTER', 'KELAS FORMAL PDPC', '', '1:00:00');
  baris('a7b8c9d0', '11/16/2026 7:05:00', 'G003', 'SALIZA BINTI ABDUL GHANI', 'PUSAT MEDIA', '11/18/2026', '2:00:00 PTG', '3:30:00 PTG', 3, 'NILAM', 'BAHASA MELAYU', 'KELAS FORMAL PDPC', '', '1:30:00');
  baris('b8c9d0e1', '11/16/2026 7:06:00', 'G002', 'HAZLIZA BINTI ABD HALIM', 'DEWAN PRIMA', '11/19/2026', '8:30:00 PM', '1:30:00 PM', 'TK', 'TANPA KELAS', 'LAIN-LAIN', 'SELAIN KELAS', 'Masa tersilap', '');
  baris('c9d0e1f2', '11/2/2025 7:06:00', 'G001', 'NOR HAMIDAH BINTI AHMAD', 'MAKMAL BESTARI (C)', '11/17/2025', '9:00:00 AM', '10:00:00 AM', 4, 'INTAN', 'FIZIK', 'KELAS FORMAL PDPC', '', '1:00:00');
  return sh;
}

module.exports = { muatPelayan, isiData, tokenUji: asas.tokenUji, KEPALA, TAB, ID_SHEET: asas.ID_GURU };
