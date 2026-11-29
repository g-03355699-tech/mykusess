/* Google Apps Script tiruan untuk menguji apps-script/warga/Warga.gs dalam Node.
 * Menggunakan simulasi e-Relief (tests/erelief/mock-gas.js): tab UsersGuru, Users dan APDM dalam satu Google Sheet,
 * folder gambar Drive, Drive REST (senarai fail) dan titik akhir lakaran (thumbnail) tiruan. */
const path = require('path');
const asas = require('../erelief/mock-gas');

const ID_FOLDER = '11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou', ID_FOLDER_GURU = '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII';
const KEPALA_GURU = ['ID', 'Nama', 'Emel', 'Jawatan', 'No Telefon', 'Gambar', 'Password'];
const KEPALA_MURID = ['IDMyKusess', 'Nama', 'Tahap/Tgkt', 'Kelas', 'Dormitri', 'Emel', 'No KP', 'Gambar', 'PIN'];
const KEPALA_APDM = ['NAMA', 'NO. PENGENALAN', 'JANTINA', 'TARIKH LAHIR', 'TAHUN / TINGKATAN', 'NAMA KELAS', 'KAUM', 'AGAMA', 'ALAMAT', 'NAMA BAPA', 'NO. TELEFON BAPA', 'STATUS PENGAJIAN'];
// PNG 1x1 yang sah
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

function muatPelayan(opts) {
  const p = asas.muatPelayan(Object.assign({ satuSheet: true, skrip: path.join(__dirname, '..', '..', 'apps-script', 'warga', 'Warga.gs') }, opts || {}));
  p.rest = true;            // Drive REST (files.list) tersedia?
  p.lakaran = true;         // titik akhir drive.google.com/thumbnail berfungsi?
  p.url = [];               // URL yang diminta (untuk ujian)
  const bait = (buf) => Array.from(buf).map((b) => (b > 127 ? b - 256 : b));
  p.ambilUrl = (url, o) => {
    if (/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\?/.test(url)) {
      p.url.push('rest');
      if (!p.rest || (o.headers || {}).Authorization !== 'Bearer token-oauth-uji') return { getResponseCode: () => 403, getContentText: () => '{"error":{"message":"accessNotConfigured"}}' };
      const idFolder = /'([^']+)' in parents/.exec(decodeURIComponent(url))[1];
      const folder = p.drive.folder.get(idFolder);
      if (!folder) return { getResponseCode: () => 404, getContentText: () => '{}' };
      const files = [...p.drive.fail.values()].filter((f) => f.folder === idFolder && !f.dibuang).map((f) => ({ id: f.id, name: f.nama, mimeType: f.jenis }))
        .concat((folder.sub || []).map((s) => ({ id: s, name: 'sub', mimeType: 'application/vnd.google-apps.folder' })));
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ files }) };
    }
    if (/^https:\/\/drive\.google\.com\/thumbnail\?/.test(url)) {
      const id = /[?&]id=([^&]+)/.exec(url)[1], px = /sz=w(\d+)/.exec(url)[1];
      p.url.push('lakaran:' + px);
      const f = p.drive.fail.get(id);
      if (!p.lakaran || !f || (o.headers || {}).Authorization !== 'Bearer token-oauth-uji') return { getResponseCode: () => 403, getBlob: () => ({ getContentType: () => 'text/html', getBytes: () => [60] }) };
      return { getResponseCode: () => 200, getBlob: () => ({ getContentType: () => 'image/png', getBytes: () => bait(Buffer.concat([PNG, Buffer.from('w' + px)])) }) };
    }
    return null;
  };
  return p;
}

/** Isi data ujian: UsersGuru (baris tajuk kedua), Users, APDM dan folder gambar. */
function isiData(p, opts) {
  opts = Object.assign({ adminGuru: true, apdm: true, murid: true, kepalaMurid: KEPALA_MURID }, opts || {});
  const g = p.ss.insertSheet('UsersGuru', 92582127);
  g.d = [['SENARAI GURU', '', '', '', '', '', ''], KEPALA_GURU.slice(),
    ['G001', 'NOR HAMIDAH BINTI AHMAD', 'g-10000001@moe-dl.edu.my', 'Guru Fizik', '0123456701', 'UsersGuru_Images/hamidah.Gambar.090101.jpg', 'rahsia1'],
    ['G002', 'HAZLIZA BINTI ABD HALIM', 'Hazliza@kusess.edu.my', 'Guru Sains Komputer', '0123456702', '', 'rahsia2'],
    ['G003', 'SALIZA BINTI ABDUL GHANI', 'g-10000003@moe-dl.edu.my', 'PK HEM', '', '', ''],
    ['G005', 'CIKGU TANPA EMEL', '', 'Guru', '', '', '']];
  if (opts.adminGuru) g.d.push(['G006', 'IBRAHIM BIN KADRI', 'g-10000006@moe-dl.edu.my, ibrahim.kadri@kusess.edu.my', 'GPICT', '0193002591', '', 'rahsia6']);

  const folder = p.buatFolder(ID_FOLDER, 'Users_Images'), sub = p.buatFolder('subfolder-gambar-xxxxxxxxxxxxxxx', 'T2');
  folder.sub = ['subfolder-gambar-xxxxxxxxxxxxxxx'];
  const blob = (nama, jenis) => p.sandbox.Utilities.newBlob(Array.from(PNG).map((b) => (b > 127 ? b - 256 : b)), jenis || 'image/jpeg', nama);
  const fail = {};
  ['ahmad.Gambar.101010.jpg', 'm-1000002.JPG', 'gambar-url.png', 'nota.pdf'].forEach((n) => { fail[n] = folder.createFile(blob(n, /pdf$/.test(n) ? 'application/pdf' : 'image/jpeg')); });
  // gambar guru berada dalam folder Drive yang berasingan (lajur gambar: laluan AppSheet; G002: emel pada nama fail)
  if (opts.folderGuru !== false) {
    const folderGuru = p.buatFolder(ID_FOLDER_GURU, 'UsersGuru_Images');
    ['hamidah.Gambar.090101.jpg', 'g-10000003.jpg'].forEach((n) => { fail[n] = folderGuru.createFile(blob(n)); });
  }
  fail['050303101233.jpg'] = sub.createFile(blob('050303101233.jpg'));
  p.failGambar = fail;

  if (opts.murid) {
    const u = p.ss.insertSheet('Users', 111);
    const k = opts.kepalaMurid, baris = (o) => k.map((h) => (o[h] === undefined ? '' : o[h]));
    u.d = [k.slice(),
      baris({ IDMyKusess: 'MK001', Nama: 'AHMAD BIN ALI', 'Tahap/Tgkt': 'T1', Kelas: 'BERLIAN', Dormitri: 'A1', Emel: 'm-1000001@moe-dl.edu.my', 'No KP': '130101101231', Gambar: 'Users_Images/ahmad.Gambar.101010.jpg', PIN: '1111' }),
      baris({ IDMyKusess: 'MK002', Nama: 'SITI AISYAH BINTI OMAR', 'Tahap/Tgkt': 'T1', Kelas: 'BERLIAN', Dormitri: 'B2', Emel: 'm-1000002@moe-dl.edu.my', 'No KP': '130202-10-1232', Gambar: '', PIN: '2222' }),
      baris({ IDMyKusess: 'MK003', Nama: 'CHONG WEI MING', 'Tahap/Tgkt': 'T1', Kelas: 'DELIMA', Dormitri: 'A3', Emel: 'm-1000003@moe-dl.edu.my', 'No KP': '050303101233', Gambar: '', PIN: '3333' }),
      baris({ IDMyKusess: 'MK004', Nama: 'NUR IMAN BINTI HASSAN', 'Tahap/Tgkt': 'T2', Kelas: 'INTAN', Dormitri: 'B1', Emel: 'm-1000004@moe-dl.edu.my', 'No KP': '120404101234', Gambar: 'https://drive.google.com/file/d/' + fail['gambar-url.png'].getId() + '/view?usp=drive_link', PIN: '4444' }),
      baris({ IDMyKusess: 'MK005', Nama: 'RAJ A/L KUMAR', 'Tahap/Tgkt': 'T2', Kelas: 'INTAN', Dormitri: '', Emel: 'm-1000005@moe-dl.edu.my', 'No KP': '', Gambar: '', PIN: '' }),
      baris({ IDMyKusess: '', Nama: '', 'Tahap/Tgkt': 'T2', Kelas: 'INTAN' }),
      baris({ IDMyKusess: 'MK006', Nama: 'ALUMNI BIN LAMA', 'Tahap/Tgkt': 'T5 [2024]', Kelas: 'NILAM', Emel: 'm-0900006@moe-dl.edu.my', 'No KP': '070606101236' }),
      baris({ IDMyKusess: 'MK007', Nama: 'MURID TPS', 'Tahap/Tgkt': 'TPS', Kelas: 'TPS', Emel: 'm-1100007@moe-dl.edu.my', 'No KP': '140707101237' })];
  }
  if (opts.apdm) {
    const a = p.ss.insertSheet('APDM', 222);
    a.d = [KEPALA_APDM.slice(),
      ['AHMAD BIN ALI', '130101-10-1231', 'LELAKI', '01/01/2013', 'TINGKATAN SATU', 'BERLIAN', 'MELAYU', 'ISLAM', 'No 1, Jalan Melawati, 45000 Kuala Selangor', 'ALI BIN ABU', '0191111111', 'BERSEKOLAH'],
      ['SITI AISYAH BINTI OMAR', '130202101232', 'PEREMPUAN', '02/02/2013', 'TINGKATAN SATU', 'BERLIAN', 'MELAYU', 'ISLAM', 'No 2, Taman Bendahara', 'OMAR BIN SAAD', '', 'BERSEKOLAH'],
      ['NUR IMAN BT HASSAN', '120404101234', 'PEREMPUAN', '04/04/2012', 'TINGKATAN DUA', 'INTAN', 'MELAYU', 'ISLAM', 'No 4, Kg Kuantan', 'HASSAN BIN ISA', '0194444444', 'BERSEKOLAH'],
      ['RAJ A/L KUMAR', '120505101235', 'LELAKI', '05/05/2012', 'TINGKATAN DUA', 'INTAN', 'INDIA', 'HINDU', 'No 5, Bukit Rotan', 'KUMAR A/L RAMAN', '0195555555', 'BERSEKOLAH']];
  }
  return p;
}

module.exports = { muatPelayan, isiData, tokenUji: asas.tokenUji, ID_FOLDER, ID_FOLDER_GURU, KEPALA_GURU, KEPALA_MURID, KEPALA_APDM, PNG };
