/* Persekitaran Apps Script tiruan untuk Punchku: Sheet KusessApp (UsersGuru: guru dan staf), Sheet rekod yang dicipta oleh skrip, dan
 * API Takwimku / e-Relief tiruan (dipanggil oleh Punchku melalui UrlFetchApp). Dibina di atas Google tiruan Kelasku. */
const fs = require('fs');
const path = require('path');
const kelasku = require('../kelasku/mock-gas');

const SKRIP = path.join(__dirname, '..', '..', 'apps-script', 'punchku', 'Punchku.gs');
const sumber = fs.readFileSync(SKRIP, 'utf8');
const URL_TAKWIMKU = /const PK_URL_TAKWIMKU = '([^']+)'/.exec(sumber)[1];
const URL_ERELIEF = /const PK_URL_ERELIEF = '([^']+)'/.exec(sumber)[1];
const jawab = (kod, badan) => ({ getResponseCode: () => kod, getContentText: () => JSON.stringify(badan || {}) });

/** Titik sekolah ujian dan kedudukan `meter` ke utara daripadanya (1 darjah latitud ≈ 111 195 m). */
// PK_UJI_LAT / PK_UJI_LNG: titik lain untuk tangkapan skrin peta sebenar (node punchku/uji-ui.js --peta); ujian tidak bergantung pada nilainya
const SEKOLAH = { lat: Number(process.env.PK_UJI_LAT) || 3.3389, lng: Number(process.env.PK_UJI_LNG) || 101.2562 };
const di = (meter, ketepatan) => ({ lat: SEKOLAH.lat + meter / 111195, lng: SEKOLAH.lng, ketepatan: ketepatan === undefined ? 12 : ketepatan });

function muatPelayan() {
  const p = kelasku.muatPelayan({ skrip: SKRIP });
  // kalendar Takwimku: cuti umum (auto 'cuti'), cuti persekolahan KPM (auto 'kpm'), acara bukan cuti, dan kalendar lain
  p.takwim = [
    { id: 'c1', k: 'umum', tajuk: 'Hari Krismas', mula: '2026-12-25', akhir: '2026-12-25', auto: 'cuti' },
    { id: 'k1', k: 'umum', tajuk: 'Cuti Akhir Persekolahan', mula: '2026-12-05', akhir: '2026-12-31', auto: 'kpm' },
    { id: 'k2', k: 'umum', tajuk: 'Hari pertama persekolahan sesi 2027', mula: '2027-01-04', akhir: '2027-01-04', auto: 'kpm' },
    { id: 'm1', k: 'umum', tajuk: 'Cuti Peristiwa', mula: '2026-11-20', akhir: '2026-11-20', auto: '' },
    { id: 'm2', k: 'umum', tajuk: 'Cuti umum ganti (Selangor)', mula: '2026-11-23', akhir: '2026-11-23', auto: '' },
    { id: 'a1', k: 'akademik', tajuk: 'Cuti belajar tingkatan 5', mula: '2026-12-01', akhir: '2026-12-02', auto: '' },
  ];
  p.relief = [];               // rekod e-Relief: [{nama, mula, hingga, sebab}]
  p.takwimGagal = false; p.reliefGagal = false;
  p.panggilanLuar = [];        // setiap panggilan ke API modul lain: {modul, fn, args, token}
  p.ambilUrl = (url, o) => {
    if (url !== URL_TAKWIMKU && url !== URL_ERELIEF) return null;
    const req = JSON.parse(o.payload), modul = url === URL_TAKWIMKU ? 'takwimku' : 'erelief', dari = req.args[0], hingga = req.args[1];
    p.panggilanLuar.push({ modul, fn: req.fn, args: req.args, token: req.idToken });
    if (modul === 'takwimku') {
      if (p.takwimGagal) return jawab(500);
      return jawab(200, { ok: true, data: { dari, hingga, acara: p.takwim.filter((a) => a.akhir >= dari && a.mula <= hingga) } });
    }
    if (p.reliefGagal) return jawab(200, { ok: false, error: 'TIADA_AKSES: e-Relief tidak dapat dibuka (ujian).' });
    if (!req.idToken) return jawab(200, { ok: false, error: 'SESI_TAMAT: tiada token' });
    return jawab(200, { ok: true, data: { dari, hingga, rekod: p.relief.filter((r) => r.hingga >= dari && r.mula <= hingga).map((r) => Object.assign({ emel: 'rahsia@kusess.edu.my', nota: 'nota sulit' }, r)) } });
  };
  return p;
}

/** UsersGuru: tiga guru, admin, seorang staf dan seorang bertanda TPS. Guru dan staf berada dalam tab yang sama (admin Punchku yang membezakannya). */
function isiInduk(p) {
  const g = p.ssGuru.insertSheet('UsersGuru', 92582127);
  g.d = [
    ['Bil', 'Nama', 'ID DELIMa', 'Emel KUSESS', 'Emel Pejabat'],
    [1, 'AMINAH BINTI ALI', 'g-11111111@moe-dl.edu.my', 'aminah@kusess.edu.my', 'pejabat@kusess.edu.my'],
    [2, 'BADRUL BIN HASSAN', 'g-22222222@moe-dl.edu.my', '', 'pejabat@kusess.edu.my'],
    [3, 'IBRAHIM BIN KADRI', 'g-03355699@moe-dl.edu.my', 'ibrahim.kadri@kusess.edu.my', ''],
    [4, 'CHE SITI BINTI YUSOF', 'g-33333333@moe-dl.edu.my', '', ''],
    [5, 'JAMILAH BINTI KASSIM', '', 'jamilah@kusess.edu.my', ''],
    [6, 'TPS ZAINAL BIN OMAR', 'g-44444444@moe-dl.edu.my', '', ''],
  ];
  return p;
}

module.exports = { muatPelayan, isiInduk, tokenUji: kelasku.tokenUji, SEKOLAH, di, URL_TAKWIMKU, URL_ERELIEF };
