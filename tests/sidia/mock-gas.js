/* Simulasi perkhidmatan Google Apps Script untuk menguji apps-script/sidia/Sidia.gs dalam Node.
 * Diadaptasi daripada tests/mock-gas.js repo SiDIA asal. Bukan untuk produksi. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function MockSheet(name) { this.name = name; this.d = []; this.id = Math.floor(Math.random() * 1e6); }
MockSheet.prototype = {
  getLastRow() { return this.d.length; },
  getLastColumn() { return Math.max(0, ...this.d.map((r) => r.length)); },
  getName() { return this.name; },
  getSheetId() { return this.id; },
  getRange(r, c, nr, nc) {
    if (typeof r === 'string') { const m = r.match(/([A-Z])(\d+)/); c = m[1].charCodeAt(0) - 64; r = +m[2]; }
    nr = nr || 1; nc = nc || 1;
    const sh = this;
    const pad = (n) => ('0' + n).slice(-2);
    const rg = {
      getValues() {
        const o = [];
        for (let i = 0; i < nr; i++) {
          const row = [];
          for (let j = 0; j < nc; j++) { const v = (sh.d[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); }
          o.push(row);
        }
        return o;
      },
      getDisplayValues() {
        return rg.getValues().map((rw) => rw.map((v) => v instanceof Date
          ? v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate())
          : (typeof v === 'number' && Math.abs(v) >= 1e11 ? v.toExponential(5).replace(/\.?0+e/, 'E').replace('e', 'E') : String(v))));
      },
      getValue() { return rg.getValues()[0][0]; },
      getDisplayValue() { return rg.getDisplayValues()[0][0]; },
      setValues(v) {
        for (let i = 0; i < v.length; i++) {
          sh.d[r - 1 + i] = sh.d[r - 1 + i] || [];
          for (let j = 0; j < v[i].length; j++) {
            let x = v[i][j];
            if (typeof x === 'string' && x[0] === "'") x = x.slice(1);
            sh.d[r - 1 + i][c - 1 + j] = x;
          }
        }
        return rg;
      },
      setValue(x) { return rg.setValues([[x]]); },
      setNumberFormat() { return rg; }, setFontWeight() { return rg; }, setBackground() { return rg; },
      setFontSize() { return rg; }, setFontColor() { return rg; },
    };
    return rg;
  },
  getDataRange() { return this.getRange(1, 1, this.d.length, this.getLastColumn()); },
  appendRow(r) { this.d.push(r.slice()); },
  deleteRows(s, n) { this.d.splice(s - 1, n); },
  setFrozenRows() { return this; }, setColumnWidth() {}, clear() { this.d = []; },
};

/** Token ujian: header.payload.tandatangan — tandatangan "sah" diterima oleh Google tiruan. */
function tokenUji(email, extra) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const payload = Object.assign({
    aud: 'mykusess', iss: 'https://securetoken.google.com/mykusess', sub: 'uid-' + email,
    exp: Math.floor(Date.now() / 1000) + 3600, email, email_verified: true, name: 'Nama ' + email.split('@')[0],
    firebase: { sign_in_provider: 'google.com' },
  }, extra || {});
  const sig = payload.__sig || 'sah';
  delete payload.__sig;
  return b64({ alg: 'RS256' }) + '.' + b64(payload) + '.' + sig;
}

/** Bina persekitaran Apps Script tiruan dan muatkan Sidia.gs ke dalamnya. */
function muatPelayan(opts) {
  opts = opts || {};
  const sheets = {};
  const ss = {
    sheets,
    getSheetByName(n) { return sheets[n] || null; },
    insertSheet(n) { return (sheets[n] = new MockSheet(n)); },
    getUrl() { return 'https://docs.google.com/spreadsheets/d/UJIAN/edit'; },
    getName() { return 'SiDIA Ujian'; },
  };
  // Sheet guru (Guruku) dengan tab UsersGuru — spreadsheet berasingan
  const sheetsGuru = {};
  const ssGuru = {
    sheets: sheetsGuru, tiadaAkses: false,
    getSheetByName(n) { return sheetsGuru[n] || null; },
    getSheets() { return Object.values(sheetsGuru); },
    insertSheet(n) { return (sheetsGuru[n] = new MockSheet(n)); },
  };
  const ID_GURU = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
  const cacheData = new Map();
  const props = new Map();          // Script Properties (statistik penggunaan)
  const stat = { lookup: 0, firestore: 0, dibuka: [] };
  const net = { lookupKod: null };   // paksa kod jawapan accounts:lookup (cth 403 = kunci API disekat)
  const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body || {}) });
  const sandbox = {
    console,
    SpreadsheetApp: {
      openById(id) {
        stat.dibuka.push(id);
        if (id === ID_GURU) {
          if (ssGuru.tiadaAkses) throw new Error('You do not have permission to access the requested document.');
          return ssGuru;
        }
        return ss;
      },
      flush() {},
    },
    CacheService: {
      getScriptCache() {
        return {
          get(k) { const e = cacheData.get(k); if (!e) return null; if (e.t < Date.now()) { cacheData.delete(k); return null; } return e.v; },
          put(k, v, s) { cacheData.set(k, { v: String(v), t: Date.now() + (s || 600) * 1000 }); },
          remove(k) { cacheData.delete(k); },
        };
      },
    },
    LockService: { getScriptLock() { return { waitLock() {}, tryLock() { return true; }, releaseLock() {} }; } },
    PropertiesService: { getScriptProperties() { return { getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty(k, v) { props.set(k, String(v)); return this; },
      deleteProperty(k) { props.delete(k); return this; }, getProperties: () => Object.fromEntries(props) }; } },
    Session: { getScriptTimeZone() { return 'Asia/Kuala_Lumpur'; } },
    Logger: { log() {} },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput(t) { return { teks: t, setMimeType() { return this; } }; },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest(a, s) { return Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)); },
      base64DecodeWebSafe(s) { return Array.from(Buffer.from(String(s).replace(/=+$/, ''), 'base64url')); },
      newBlob(bytes) { return { getDataAsString() { return Buffer.from(bytes).toString('utf8'); } }; },
      getUuid() { return crypto.randomUUID(); },
      formatDate(d, tz, f) {
        const p = {};
        new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
          .formatToParts(d).forEach((x) => { p[x.type] = x.value; });
        return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute);
      },
    },
    UrlFetchApp: {
      fetch(url, o) {
        if (/identitytoolkit/.test(url)) {
          stat.lookup++;
          if (net.lookupKod) return resp(net.lookupKod, { error: { message: 'DISEKAT' } });
          const t = JSON.parse(o.payload).idToken;
          const bahagian = String(t).split('.');
          if (bahagian[2] !== 'sah') return resp(400, { error: { message: 'INVALID_ID_TOKEN' } });
          const p = JSON.parse(Buffer.from(bahagian[1], 'base64url').toString('utf8'));
          if (p.exp * 1000 < Date.now()) return resp(400, { error: { message: 'TOKEN_EXPIRED' } });
          return resp(200, { users: [{ localId: p.sub, email: p.email, emailVerified: p.email_verified === true, disabled: !!p.__disabled }] });
        }
        if (/firestore/.test(url)) {
          stat.firestore++;
          const t = String((o.headers || {}).Authorization || '').replace('Bearer ', '');
          return resp(t.split('.')[2] === 'sah' ? 200 : 401);
        }
        throw new Error('URL tidak dijangka: ' + url);
      },
    },
  };
  vm.createContext(sandbox);
  const kod = fs.readFileSync(opts.fail || path.join(__dirname, '..', '..', 'apps-script', 'sidia', 'Sidia.gs'), 'utf8');
  vm.runInContext(kod, sandbox, { filename: 'Sidia.gs' });

  /** Panggil API seperti pelayar: melalui doPost dengan badan JSON. */
  function panggil(token, fn, ...args) {
    const out = sandbox.doPost({ postData: { contents: JSON.stringify({ fn, args, idToken: token }) } });
    const j = JSON.parse(out.teks);
    if (!j.ok) { const e = new Error(j.error); e.api = true; throw e; }
    return j.data;
  }
  function doPostMentah(badan) { return sandbox.doPost({ postData: { contents: badan } }).teks; }
  return { sandbox, ss, ssGuru, sheets, MockSheet, cache: cacheData, props, stat, net, panggil, doPostMentah, ID_GURU };
}

/** Isi Google Sheet tiruan: tetapan, 800 murid rawak (boleh diulang), kesalahan, tab kosong. */
function isiData(p, opts) {
  opts = Object.assign({ pin: { guru: '1234', murid: '5678', mt: '4321', admin: '9999' }, pengguna: [],
    usersGuru: [['CIKGU SATU BIN ALI', 'g-11111111@moe-dl.edu.my'], ['AMINAH BINTI ALI', 'Cikgu.Aminah@kusess.edu.my'], ['ZAKI BIN OMAR', 'g-55555555@moe-dl.edu.my'], ['MURID TERSILAP', 'm-7777777@moe-dl.edu.my']] }, opts || {});
  if (opts.usersGuru) {
    const ug = p.ssGuru.insertSheet('UsersGuru');
    ug.d = [['SENARAI GURU SM SAINS UJIAN', '', ''], ['Bil', 'Nama', 'Emel']].concat(opts.usersGuru.map((r, i) => [i + 1, r[0], r[1]]));
  }
  const baru = (n, rows) => { const sh = p.ss.insertSheet(n); sh.d = rows; return sh; };
  baru('TETAPAN', [['Tetapan', 'Nilai', 'Keterangan'],
    ['NAMA_APP', 'SiDIA', ''], ['NAMA_SEKOLAH', 'SM Sains Ujian', ''],
    ['KOD_GURU', opts.pin.guru, ''], ['KOD_MURID', opts.pin.murid, ''], ['KOD_MT', opts.pin.mt, ''], ['KOD_ADMIN', opts.pin.admin, ''], ['KOD_AKSES', '', ''],
    ['PERANAN', 'Guru,Warden,Pengawas,Majlis Tertinggi,Guru Disiplin,Admin', ''], ['PERANAN_ADMIN', 'Admin,Guru Disiplin', ''],
    ['LOKASI', 'Surau,Asrama,Kelas,Dewan Makan', ''], ['HAD_PADAM_JAM', '24', ''], ['ID_SPREADSHEET_MURID', '', ''], ['TAB_MURID', 'MURID', ''], ['WEB_APP_URL', '', '']]);
  let seed = 7; const r = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const L = ['AHMAD', 'MUHAMMAD', 'MOHD', 'AMIRUL', 'HAZIQ', 'ADAM', 'DANIAL', 'IRFAN', 'HAFIZ', 'AQIL', 'SYAFIQ', 'ABD'];
  const P = ['NUR', 'SITI', 'AISYAH', 'FATIMAH', 'NURUL', 'ALYA', 'ZULAIKHA', 'IMAN', 'BALQIS', 'NOOR'];
  const sL = ['HAFIZ', 'AIMAN', 'DANISH', 'FARHAN', 'HAKIMI', 'ARIF', 'RAHMAN', 'IKHWAN'], sP = ['IZZATI', 'NADHIRAH', 'SOFEA', 'QISTINA', 'ATHIRAH', 'HUMAIRA', 'AQILAH'];
  const F = ['ALI', 'OMAR', 'YUSOF', 'ISMAIL', 'IBRAHIM', 'ABDULLAH', 'HASSAN', 'RAHMAN', 'ZAKARIA', 'SULAIMAN', 'ROSLAN', 'AZMAN'];
  const kelas = []; for (const t of [1, 2, 3, 4, 5]) for (const k of ['AMANAH', 'BESTARI', 'CEMERLANG', 'DEDIKASI']) kelas.push(t + ' ' + k);
  const murid = [['BIL', 'NAMA MURID', 'NO. MYKID', 'KELAS', 'RUMAH SUKAN']];
  for (let i = 0; i < 800; i++) {
    const n = r(2) ? `${L[r(12)]} ${sL[r(8)]} BIN ${F[r(12)]}` : `${P[r(10)]} ${sP[r(7)]} BINTI ${F[r(12)]}`;
    murid.push([i + 1, n, String(80000000000 + i * 137).padStart(12, '0'), kelas[r(20)], ['MERAH', 'BIRU', 'HIJAU', 'KUNING'][r(4)]]);
  }
  baru('MURID', murid);
  baru('KESALAHAN', [['Kod', 'Kesalahan', 'Kategori', 'Mata', 'Aktif', 'Pantas'],
    ['R01', 'TIDAK HADIR SOLAT BERJEMAAH', 'Ringan', 3, 'Ya', 'Ya'], ['R28', 'LEWAT KE SURAU/MASJID', 'Ringan', 3, 'Ya', 'Ya'],
    ['S05', 'KELUAR ASRAMA TANPA KEBENARAN', 'Sederhana', 10, 'Ya', ''], ['B02', 'MEROKOK / VAPE', 'Berat', 30, 'Ya', ''],
    ['X99', 'KESALAHAN LAMA', 'Ringan', 1, 'Tidak', '']]);
  baru('PENGGUNA', [['Emel', 'Nama', 'Peranan']].concat(opts.pengguna));
  baru('REKOD', [p.sandbox.REKOD_HEADERS.slice()]);
  if (opts.amalan !== false) {
    baru('AMALAN_BAIK', [p.sandbox.AB_JENIS_HEADERS.slice()].concat(p.sandbox.DEFAULT_AB.map((x) => x.slice())));
    baru('REKOD_AMALAN', [p.sandbox.AB_HEADERS.slice()]);
  }
  return murid;
}

module.exports = { muatPelayan, isiData, tokenUji, MockSheet };
