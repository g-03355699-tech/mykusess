/* Simulasi perkhidmatan Google Apps Script (Sheets, Drive, Properties, Cache, UrlFetch) untuk menguji
 * apps-script/pbdku/Pbdku.gs dalam Node. Bukan untuk produksi. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ID_PBDKU = '1rmtZbfI3AUFkb1sGznRtd7Ip6aM0Ypp9kFaAhr2ERd0';
const ID_SENARAI = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const ID_FOLDER = '1N18BqXVjoO7wCzT2Gmcb98R_SrtMbjAL';
const PEMILIK = 'g-03355699@moe-dl.edu.my';

function MockSheet(name) { this.name = name; this.d = []; this.id = Math.floor(Math.random() * 1e6); }
MockSheet.prototype = {
  getLastRow() { return this.d.length; },
  getLastColumn() { return Math.max(0, ...this.d.map((r) => r.length)); },
  getName() { return this.name; },
  getSheetId() { return this.id; },
  getRange(r, c, nr, nc) {
    const sh = this;
    const tiada = { setNumberFormat() { return tiada; } };
    if (typeof r === 'string') return tiada;             // cth 'D:D' — format sahaja
    nr = nr || 1; nc = nc || 1;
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
      getValue() { return rg.getValues()[0][0]; },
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
      clearContent() { for (let i = 0; i < nr; i++) { const row = sh.d[r - 1 + i]; if (row) for (let j = 0; j < nc; j++) row[c - 1 + j] = ''; } return rg; },
      setNumberFormat() { return rg; }, setFontWeight() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; },
    };
    return rg;
  },
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.d.length), Math.max(1, this.getLastColumn())); },
  appendRow(r) {
    // seperti Sheets: tambah selepas baris terakhir yang berisi
    let akhir = this.d.length;
    while (akhir > 0 && (this.d[akhir - 1] || []).every((x) => x === '' || x === undefined)) akhir--;
    this.d.length = akhir;
    this.d.push(r.map((x) => (typeof x === 'string' && x[0] === "'" ? x.slice(1) : x)));
  },
  deleteRow(n) { this.d.splice(n - 1, 1); },
  setFrozenRows() { return this; },
};

function buatSpreadsheet(nama) {
  const sheets = {};
  return {
    sheets, tiadaAkses: false,
    getName() { return nama; },
    getUrl() { return 'https://docs.google.com/spreadsheets/d/UJIAN-' + nama + '/edit'; },
    getSheetByName(n) { return sheets[n] || null; },          // peka huruf besar/kecil, seperti keadaan paling ketat
    getSheets() { return Object.values(sheets); },
    insertSheet(n) { return (sheets[n] = new MockSheet(n)); },
  };
}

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

function muatPelayan() {
  const ss = buatSpreadsheet('PBDku'), ssSenarai = buatSpreadsheet('Sheet Guru');
  const cacheData = new Map(), props = new Map();
  const stat = { dibuka: [], failDibaca: [] };
  const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body || {}) });

  /* ---- Drive tiruan ---- */
  const drive = { fail: new Map(), folder: new Map(), bil: 0 };
  const buatFolder = (id, nama, induk) => {
    const f = {
      id, nama, induk,
      getId: () => id, getName: () => nama, getUrl: () => 'https://drive.google.com/drive/folders/' + id, isTrashed: () => false,
      getFoldersByName(n) {
        const jumpa = [...drive.folder.values()].filter((x) => x.induk === id && x.nama === n);
        let i = 0;
        return { hasNext: () => i < jumpa.length, next: () => jumpa[i++] };
      },
      createFolder(n) { return buatFolder('folder-' + (++drive.bil), n, id); },
      createFile(blob) {
        const fid = 'fail-' + (++drive.bil) + '-' + crypto.randomBytes(4).toString('hex');
        const fail = {
          id: fid, nama: blob.getName(), bait: blob.getBytes(), folder: id, dibuang: false,
          getId: () => fid, getName: () => blob.getName(),
          getBlob: () => ({ getBytes: () => fail.bait, getName: () => fail.nama, getContentType: () => 'application/pdf' }),
          setTrashed(v) { fail.dibuang = !!v; return fail; }, isTrashed: () => fail.dibuang,
        };
        drive.fail.set(fid, fail);
        return fail;
      },
    };
    drive.folder.set(id, f);
    return f;
  };
  buatFolder(ID_FOLDER, 'PBDku PDF', null);

  const sandbox = {
    console,
    SpreadsheetApp: {
      openById(id) {
        stat.dibuka.push(id);
        const s = id === ID_PBDKU ? ss : id === ID_SENARAI ? ssSenarai : null;
        if (!s || s.tiadaAkses) throw new Error('You do not have permission to access the requested document.');
        return s;
      },
      flush() {},
    },
    DriveApp: {
      getFolderById(id) { const f = drive.folder.get(id); if (!f) throw new Error('Folder tidak dijumpai: ' + id); return f; },
      getFileById(id) {
        stat.failDibaca.push(id);
        const f = drive.fail.get(id); if (!f) throw new Error('No item with the given ID could be found: ' + id); return f;
      },
    },
    PropertiesService: {
      getScriptProperties() {
        return { getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty(k, v) { props.set(k, String(v)); return this; }, deleteProperty(k) { props.delete(k); return this; },
          getProperties: () => Object.fromEntries(props) };
      },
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
    Session: { getEffectiveUser() { return { getEmail: () => PEMILIK }; }, getScriptTimeZone: () => 'Asia/Kuala_Lumpur' },
    Logger: { log() {} },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput(t) { return { teks: t, setMimeType() { return this; } }; } },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest(a, s) { return Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)); },
      base64DecodeWebSafe(s) { return Array.from(Buffer.from(String(s).replace(/=+$/, ''), 'base64url')); },
      base64Decode(s) { return Array.from(Buffer.from(String(s), 'base64')).map((b) => (b > 127 ? b - 256 : b)); },
      base64Encode(bytes) { return Buffer.from(Uint8Array.from(bytes.map((b) => b & 255))).toString('base64'); },
      newBlob(bytes, jenis, nama) {
        return { getBytes: () => bytes, getName: () => nama, getContentType: () => jenis,
          getDataAsString: () => Buffer.from(Uint8Array.from(bytes.map((b) => b & 255))).toString('utf8') };
      },
      formatDate(d, tz, f) {
        const p = {};
        new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
          .formatToParts(d).forEach((x) => { p[x.type] = x.value; });
        return f.replace(/'([^']*)'/g, '$1').replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute);
      },
    },
    UrlFetchApp: {
      fetch(url, o) {
        if (/identitytoolkit/.test(url)) {
          const t = JSON.parse(o.payload).idToken, bahagian = String(t).split('.');
          if (bahagian[2] !== 'sah') return resp(400, { error: { message: 'INVALID_ID_TOKEN' } });
          const p = JSON.parse(Buffer.from(bahagian[1], 'base64url').toString('utf8'));
          return resp(200, { users: [{ localId: p.sub, email: p.email, emailVerified: p.email_verified === true }] });
        }
        if (/firestore/.test(url)) return resp(401);
        throw new Error('URL tidak dijangka: ' + url);
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', 'pbdku', 'Pbdku.gs'), 'utf8'), sandbox, { filename: 'Pbdku.gs' });

  function panggil(token, fn, ...args) {
    const j = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ fn, args, idToken: token }) } }).teks);
    if (!j.ok) { const e = new Error(j.error); e.api = true; throw e; }
    return j.data;
  }
  const doPostMentah = (badan) => sandbox.doPost({ postData: { contents: badan } }).teks;
  const nilai = (ungkapan) => vm.runInContext(ungkapan, sandbox);   // const/let peringkat atas bukan sifat sandbox
  return { sandbox, ss, ssSenarai, drive, props, cache: cacheData, stat, panggil, doPostMentah, nilai };
}

/** PDF kecil yang sah (cukup untuk semakan "%PDF" di pelayan). */
const pdfUji = (isi) => Buffer.from('%PDF-1.4\n% ' + (isi || 'ujian') + '\n%%EOF\n').toString('base64');

/**
 * Isi data ujian:
 *  - Sheet senarai: tab "Users" (murid: Nama, Emel, Tahap/Tgkt, Kelas), "UsersGuru" (guru) dan "APDM" (Nama + No. KP).
 *  - Sheet PBDku: tab Laporan/Admin/Log sedia ada (seperti selepas digunakan dengan versi Apps Script lama),
 *    termasuk satu laporan lama yang failnya sudah ada dalam Drive.
 */
function isiData(p, opts) {
  opts = Object.assign({ namaTab: 'Users' }, opts || {});
  const u = p.ssSenarai.insertSheet(opts.namaTab);
  u.d = [['Nama', 'Tahap/Tgkt', 'Kelas', 'Dormitri', 'Emel', 'IDMyKusess'],
    ['AHMAD BIN ALI', 'T1', 'AMANAH', 'A1', 'm-1000001@moe-dl.edu.my', 'K001'],
    ['SITI AISYAH BINTI OMAR', 'T1', 'AMANAH', 'B2', 'M-1000002@moe-dl.edu.my', 'K002'],
    ['DANIAL HAKIMI BIN YUSOF', 'T1', 'AMANAH', 'A3', 'm-1000003', 'K003'],
    ['NUR IMAN BINTI HASSAN', 'T2', 'BESTARI', 'B1', 'm-1000004@moe-dl.edu.my', 'K004']];
  const g = p.ssSenarai.insertSheet('UsersGuru');
  g.d = [['Nama', 'Emel'], ['CIKGU SATU', 'g-11111111@moe-dl.edu.my'], ['CIKGU DUA', 'cikgu.dua@kusess.edu.my']];
  const a = p.ssSenarai.insertSheet('APDM');
  a.d = [['NAMA', 'NO. KP', 'KELAS'], ['AHMAD BIN ALI', 130101101231, '1 AMANAH'], ['SITI AISYAH BINTI OMAR', '130202-10-1232', '1 AMANAH'],
    ['DANIAL HAKIMI BIN YUSOF', '130303101233', '1 AMANAH'], ['NUR IMAN BINTI HASSAN', '120404101234', '2 BESTARI']];

  const K = p.nilai('KEPALA');
  const lap = p.ss.insertSheet('Laporan'); lap.d = [K.Laporan.slice()];
  const adm = p.ss.insertSheet('Admin'); adm.d = [K.Admin.slice(), ['cikgu.dua@kusess.edu.my', 'Cikgu Dua', '']];
  const log = p.ss.insertSheet('Log'); log.d = [K.Log.slice()];
  // laporan lama (dimuat naik melalui versi Apps Script): fail dalam subfolder kelas
  const folderLama = p.sandbox.DriveApp.getFolderById(ID_FOLDER).createFolder('2 BESTARI');
  const failLama = folderLama.createFile(p.sandbox.Utilities.newBlob(p.sandbox.Utilities.base64Decode(pdfUji('lama')), 'application/pdf', '120404101234_PBD_Lama.pdf'));
  lap.d.push([new Date(Date.now() - 86400000 * 30), 'PBD Pertengahan Tahun 2026', '2 BESTARI', '120404101234', 'NUR IMAN BINTI HASSAN', 'm-1000004@moe-dl.edu.my', failLama.getId(), 1, PEMILIK]);
  return { failLama: failLama.getId() };
}

module.exports = { muatPelayan, isiData, tokenUji, pdfUji, ID_PBDKU, ID_SENARAI, ID_FOLDER, PEMILIK };
