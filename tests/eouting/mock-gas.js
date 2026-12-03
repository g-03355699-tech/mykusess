/* Google Apps Script tiruan untuk menguji apps-script/eouting/Eouting.gs dalam Node.
 * Asasnya tests/erelief/mock-gas.js (Sheet, cache, token). Tambahan: Google Sheet e-Outing (tab Kehadiran dan Users) dan Firestore REST
 * projek Wardenku untuk staffRoles/{emel} (dibaca dengan token pengguna sendiri, seperti peraturan Firestore sebenar). */
const path = require('path');
const asas = require('../erelief/mock-gas');

const ID_SHEET = '1-ZVnd5e8DumXuCVbUIANPt9f2iH_EmwbvPfmOYfHZ9U';
const KEPALA_KEHADIRAN = ['Unique ID', 'Data QR Murid', 'IDapdm', 'Nama', 'Tingkatan', 'Kelas', 'Sebab', 'Tarikh Keluar', 'Masa Keluar', 'Tarikh Masuk', 'Masa Masuk',
  'NotisKeluarDihantar', 'NotisMasukDihantar', 'NotisAdminTiadaPadanan'];
const KEPALA_MURID = ['GambarID', 'Nama', 'Tahap/Tgkt', 'Kelas', 'Jantina', 'Rumah Sukan', 'Dormitri', 'QRcodeImgLink', 'Emel', 'IDapdm', 'IDmykusess', 'QRmykusess'];

/** Token ID Firebase projek Wardenku (e-outing-kusess). */
function tokenUji(email, extra) {
  return asas.tokenUji(email, Object.assign({ aud: 'e-outing-kusess', iss: 'https://securetoken.google.com/e-outing-kusess' }, extra || {}));
}

function muatPelayan(opts) {
  const p = asas.muatPelayan(Object.assign({ satuSheet: true, idSheet: ID_SHEET, skrip: path.join(__dirname, '..', '..', 'apps-script', 'eouting', 'Eouting.gs') }, opts || {}));
  p.staf = {};                 // emel → senarai peranan (koleksi staffRoles Wardenku)
  p.url = [];                  // URL Firestore yang diminta
  p.lookup = true;             // accounts:lookup tersedia? (false = kunci API disekat → sandaran Firestore)
  const jawab = (kod, badan) => ({ getResponseCode: () => kod, getContentText: () => JSON.stringify(badan || {}) });
  p.ambilUrl = (url, o) => {
    if (/identitytoolkit/.test(url) && !p.lookup) return jawab(403, { error: { message: 'API key not valid' } });
    const m = /^https:\/\/firestore\.googleapis\.com\/v1\/projects\/e-outing-kusess\/databases\/\(default\)\/documents\/(.+)$/.exec(url);
    if (!m) return null;
    p.url.push(decodeURIComponent(m[1]));
    const izin = String((o.headers || {}).Authorization || ''), token = izin.replace(/^Bearer /, ''), b = token.split('.');
    if (!izin) return /^settings\//.test(m[1]) ? jawab(404) : jawab(403);            // tanpa token: hanya dokumen awam
    if (b.length !== 3 || b[2] !== 'sah') return jawab(401, { error: { status: 'UNAUTHENTICATED' } });
    const emel = JSON.parse(Buffer.from(b[1], 'base64url').toString('utf8')).email;
    if (/^settings\//.test(m[1])) return jawab(404);
    const s = /^staffRoles\/(.+)$/.exec(m[1]);
    if (!s) return jawab(403);
    if (decodeURIComponent(s[1]) !== emel) return jawab(403, { error: { status: 'PERMISSION_DENIED' } });      // peraturan: dokumen emel sendiri sahaja
    const peranan = p.staf[emel];
    if (!peranan) return jawab(404, { error: { status: 'NOT_FOUND' } });
    return jawab(200, { fields: { roles: { arrayValue: { values: peranan.map((r) => ({ stringValue: r })) } }, name: { stringValue: 'Staf' } } });
  };
  return p;
}

/** Isi tab Users dan Kehadiran. Tarikh dan masa ditulis seperti paparan Sheet sebenar ("26-11-2026", "12:37:53 pm"). */
function isiData(p, opts) {
  opts = opts || {};
  const u = p.ss.insertSheet('Users');
  u.d = [KEPALA_MURID.slice(),
    ['', 'AHMAD BIN ALI', '4', 'BESTARI', 'L', 'Merah', 'A1', '', 'm-1000001@moe-dl.edu.my', 'APDM001', 'abc1001', 'mykusses:abc1001'],
    ['', 'SITI BINTI ABU', '5', 'NILAM', 'P', 'Biru', 'B2', '', 'M-1000002@moe-dl.edu.my', 'APDM002', 'abc1002', 'mykusses:abc1002'],
    ['', 'IMAN BINTI DAUD', '2', 'INTAN', 'P', 'Hijau', 'B3', '', 'm-1000004@moe-dl.edu.my', 'APDM004', 'abc1004', 'mykusses:abc1004'],          // tiada rekod
    ['', 'ZAKI BIN OMAR', 'TPS', 'TPS', 'L', '', '', '', 'm-0900006@moe-dl.edu.my', 'APDM006', 'abc1006', 'mykusses:abc1006'],                  // telah pindah sekolah
    ['', 'TANPA EMEL', '1', 'DELIMA', 'L', '', '', '', '', 'APDM007', 'abc1007', ''],
    ['', '', '', '', '', '', '', '', '', '', '', '']];
  const k = p.ss.insertSheet('Kehadiran');
  k.d = [KEPALA_KEHADIRAN.slice(),
    ['u1', 'mykusses:abc1001', 'APDM001', 'AHMAD BIN ALI', '4', 'BESTARI', 'Outing', '14-11-2026', '12:37:53 pm', '14-11-2026', '5:51:02 pm', 'Ya', 'Ya', ''],
    ['u2', 'mykusses:abc1002', 'APDM002', 'SITI BINTI ABU', '5', 'NILAM', 'Balik Bermalam', '20-11-2026', '2:05:00 pm', '22-11-2026', '5:40:10 pm', 'Ya', 'Ya', ''],
    ['u3', 'mykusses:abc1001', 'APDM001', 'AHMAD BIN ALI', '4', 'BESTARI', 'Balik Bermalam', '20-11-2026', '2:10:00 pm', '22-11-2026', '6:15:00 pm', 'Ya', 'Ya', ''],
    ['u4', '', 'APDM002', 'SITI BT ABU', '5', 'NILAM', 'Outing', '28-11-2026', '12:31:00 pm', '', '', 'Ya', '', ''],                           // belum masuk; nama dieja lain, ID sama
    ['u5', '', '', 'AHMAD BIN ALI', '4', 'BESTARI', 'Outing', '28-11-2026', '1:02:00 pm', '28-11-2026', '5:55:00 pm', '', '', ''],              // tanpa ID: dipadankan dengan nama
    ['u6', 'mykusses:abc9999', 'APDM999', 'AHMAD BIN ALI', '3', 'ZAMRUD', 'Outing', '21-11-2026', '12:40:00 pm', '21-11-2026', '5:00:00 pm', '', '', ''],     // murid LAIN yang senama: ID berbeza
    ['u7', '', 'APDM001', 'AHMAD BIN ALI', '4', 'BESTARI', 'Klinik', '', '', '29-11-2026', '9:15:00 am', '', '', ''],                           // masuk tanpa rekod keluar
    ['u8', '', 'APDM007', 'TANPA EMEL', '1', 'DELIMA', 'Outing', 'bukan tarikh', '', '', '', '', '', ''],                                       // dilangkau: tiada tarikh
    ['u9', '', '', '', '', '', '', '28-11-2026', '1:00:00 pm', '', '', '', '', ''],                                                              // dilangkau: tiada nama
    ['', '', '', '', '', '', '', '', '', '', '', '', '', '']];
  (opts.tambahan || []).forEach((r) => k.d.push(r));
  p.staf = Object.assign({ 'cikgu@kusess.edu.my': ['guru'], 'g-10000003@moe-dl.edu.my': ['warden', 'guru'], 'pondok@kusess.edu.my': ['pondok'], 'kosong@kusess.edu.my': [] }, opts.staf || {});
  return p;
}

module.exports = { muatPelayan, isiData, tokenUji, ID_SHEET, KEPALA_KEHADIRAN, KEPALA_MURID };
