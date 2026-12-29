/* Simulasi perkhidmatan Google Apps Script (Sheets, Drive, Properties, Cache, UrlFetch) untuk menguji
 * apps-script/erelief/Erelief.gs dalam Node. Jam pelayan boleh ditetapkan (p.jam) untuk menguji peraturan LEWAT. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ID_REKOD = '1XU3BRvKWlwcWDyoDAqGKDzTi1bS60uUhVmciCdwvzBU';
const ID_GURU = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const ID_PDF = '1pTDfgWYmVX2eDPTkSZH_v3-BBUr0A4P_';
const ID_IMEJ = '1h4j1MOtU8x2MOG8UoqT07FSOQCV_Cna0';
const KEPALA = ['Timestamp', 'Nama', 'Mengapa tidak hadir', 'Tarikh cuti bermula', 'Tarikh cuti berakhir', 'Penganjur', 'Tempat', 'Nota:',
  'Adakah perlu direlief?', 'Alamat e-mail', 'Jenis Dokumen', 'Muat Naik Dokumen', 'Muat Naik Imej'];

function MockSheet(name, gid) { this.name = name; this.d = []; this.id = gid || Math.floor(Math.random() * 1e6); this.selDibaca = 0; this.bilBacaan = 0; }
MockSheet.prototype = {
  getLastRow() { return this.d.length; },
  getLastColumn() { return Math.max(0, ...this.d.map((r) => r.length)); },
  getName() { return this.name; },
  setName(n) { if (this.induk) { delete this.induk[this.name]; this.induk[n] = this; } this.name = n; return this; },
  getSheetId() { return this.id; },
  getRange(r, c, nr, nc) {
    const sh = this;
    nr = nr || 1; nc = nc || 1;
    const pad = (n) => ('0' + n).slice(-2);
    const rg = {
      getValues() {
        sh.selDibaca += nr * nc; sh.bilBacaan++;          // ujian kelajuan: berapa sel & berapa panggilan
        const o = [];
        for (let i = 0; i < nr; i++) {
          const row = [];
          for (let j = 0; j < nc; j++) { const v = (sh.d[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); }
          o.push(row);
        }
        return o;
      },
      getDisplayValues() {
        return rg.getValues().map((rw) => rw.map((v) => (v instanceof Date
          ? v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate()) : String(v))));
      },
      setValues(v) {
        for (let i = 0; i < v.length; i++) {
          sh.d[r - 1 + i] = sh.d[r - 1 + i] || [];
          for (let j = 0; j < v[i].length; j++) {
            let x = v[i][j];
            if (typeof x === 'string' && x[0] === '=') throw new Error('FORMULA ditulis ke Sheet: ' + x);   // ujian: tiada suntikan formula
            if (typeof x === 'string' && x[0] === "'") x = x.slice(1);
            sh.d[r - 1 + i][c - 1 + j] = x;
          }
        }
        return rg;
      },
      getDisplayValue() { return rg.getDisplayValues()[0][0]; },
      getValue() { return rg.getValues()[0][0]; },
      setFontWeight() { return rg; },
      setBackground() { return rg; },
      setFontColor() { return rg; },
      setNumberFormat() { return rg; },
      setWrap() { return rg; },
      setFontSize() { return rg; },
      setBackgrounds(w) { sh.latar = sh.latar || {}; w.forEach((brs, i) => { sh.latar[r + i] = brs[0]; }); return rg; },
      setValue(x) { return rg.setValues([[x]]); },
      clearContent() {
        for (let i = 0; i < nr; i++) { const row = sh.d[r - 1 + i]; if (row) for (let j = 0; j < nc; j++) if (c - 1 + j < row.length) row[c - 1 + j] = ''; }
        while (sh.d.length && sh.d[sh.d.length - 1].every((x) => x === '' || x === undefined)) sh.d.pop();     // seperti Sheets: baris kosong di hujung tidak dikira
        return rg;
      },
    };
    return rg;
  },
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.d.length), Math.max(1, this.getLastColumn())); },
  setFrozenRows() { return this; },
  getFrozenRows() { return 1; },
  setFrozenColumns() { return this; },
  autoResizeColumns() { return this; },
  clear() { this.d = []; this.latar = {}; this.bilClear = (this.bilClear || 0) + 1; return this; },
  getMaxRows() { return Math.max(1000, this.d.length); },
  insertRowsAfter() { return this; },
  getMaxColumns() { return Math.max(26, this.getLastColumn()); },
  insertColumnsAfter() { return this; },
  appendRow(row) { this.getRange(this.d.length + 1, 1, 1, row.length).setValues([row]); return this; },
  deleteRow(n) { if (n < 1 || n > this.d.length) throw new Error('Baris di luar julat: ' + n); this.d.splice(n - 1, 1); return this; },
};

function buatSpreadsheet(nama, tz, lokaliti) {
  const sheets = {};
  return {
    sheets, tiadaAkses: false, tz: tz || 'Asia/Kuala_Lumpur', lokaliti: lokaliti || 'en_US',
    getName() { return nama; },
    getSpreadsheetTimeZone() { return this.tz; },
    getSpreadsheetLocale() { return this.lokaliti; },
    getSheetByName(n) { return sheets[n] || null; },
    getSheets() { return Object.values(sheets); },
    insertSheet(n, gid) { const sh = sheets[n] = new MockSheet(n, gid); Object.defineProperty(sh, 'induk', { value: sheets }); return sh; },
    deleteSheet(sh) { delete sheets[sh.getName()]; },
    setSpreadsheetTimeZone(z) { this.tz = z; return this; },
  };
}

/** Token ujian: tandatangan "sah" diterima oleh Google tiruan. */
function tokenUji(email, extra) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const payload = Object.assign({
    aud: 'mykusess', iss: 'https://securetoken.google.com/mykusess', sub: 'uid-' + email,
    exp: 4102444800 /* tahun 2100: jam pelayan tiruan boleh ditetapkan ke mana-mana tarikh */, email, email_verified: true, name: 'Nama ' + email.split('@')[0],
    firebase: { sign_in_provider: 'google.com' },
  }, extra || {});
  const sig = payload.__sig || 'sah';
  delete payload.__sig;
  return b64({ alg: 'RS256' }) + '.' + b64(payload) + '.' + sig;
}

/** Bahagian tarikh/masa dalam zon tertentu. */
function bahagian(d, tz) {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).forEach((x) => { p[x.type] = x.value; });
  return p;
}
function format(d, tz, f) {
  const p = bahagian(d, tz);
  return f.replace(/'([^']*)'/g, '$1').replace('yyyy', p.year).replace('yy', p.year.slice(2)).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
}
/** "yyyy-MM-dd HH:mm:ss" dalam zon tz → Date. */
function hurai(teks, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(teks);
  if (!m) throw new Error('parseDate: format tidak dijangka: ' + teks);
  const sasaran = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  let t = sasaran;
  for (let i = 0; i < 3; i++) {
    const p = bahagian(new Date(t), tz);
    t += sasaran - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  }
  return new Date(t);
}

function muatPelayan(opts) {
  opts = opts || {};
  // opts.satuSheet: rekod dan UsersGuru dalam Google Sheet yang sama (e-Booking)
  const ssGuru = buatSpreadsheet(opts.satuSheet ? 'KusessApp' : 'Sheet Guru', opts.satuSheet ? opts.tz : undefined, opts.satuSheet ? opts.lokaliti : undefined);
  const ss = opts.satuSheet ? ssGuru : buatSpreadsheet('KusessApp', opts.tz, opts.lokaliti);
  const cacheData = new Map(), props = new Map();
  const stat = { dibuka: [], failDibaca: [] };
  const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body || {}) });
  const p = { jam: null };     // p.jam = 'yyyy-MM-dd HH:mm:ss' waktu Malaysia → jam pelayan tiruan

  /* ---- Drive tiruan ---- */
  const drive = { fail: new Map(), folder: new Map(), bil: 0 };
  const buatFolder = (id, nama) => {
    const f = {
      id, nama, tiadaAkses: false,
      getId: () => id, getName: () => nama,
      getFiles() { const j = [...drive.fail.values()].filter((x) => x.folder === id && !x.dibuang); let i = 0; return { hasNext: () => i < j.length, next: () => j[i++] }; },
      getFolders() { const j = (f.sub || []).map((s) => drive.folder.get(s)); let i = 0; return { hasNext: () => i < j.length, next: () => j[i++] }; },
      getFilesByName(n) { const j = [...drive.fail.values()].filter((x) => x.folder === id && x.nama === n && !x.dibuang); let i = 0; return { hasNext: () => i < j.length, next: () => j[i++] }; },
      createFile(blob) {
        const fid = 'fail' + (++drive.bil) + crypto.randomBytes(12).toString('hex');
        const fail = {
          id: fid, nama: blob.getName(), bait: blob.getBytes(), jenis: blob.getContentType(), folder: id, dibuang: false, dicipta: kini().getTime(),
          getId: () => fid, getName: () => fail.nama, getSize: () => fail.bait.length, getMimeType: () => fail.jenis, getDateCreated: () => new DateAsli(fail.dicipta),
          getThumbnail: () => (fail.tanpaLakaran ? null : { getBytes: () => fail.bait.slice(0, 40), getName: () => fail.nama, getContentType: () => 'image/png' }),
          getBlob: () => ({ getBytes: () => fail.bait, getName: () => fail.nama, getContentType: () => fail.jenis }),
          getParents() { let i = 0; return { hasNext: () => i < 1, next: () => { i++; return drive.folder.get(fail.folder); } }; },
          setTrashed(v) { if (fail.terkunci) throw new Error('Access denied: DriveApp.'); fail.dibuang = !!v; return fail; },     // terkunci = fail milik akaun lain
          isTrashed: () => fail.dibuang, getUrl: () => 'https://drive.google.com/file/d/' + fid + '/view',
          setDescription(t) { fail.huraian = String(t); return fail; }, getDescription: () => fail.huraian || null,
        };
        drive.fail.set(fid, fail);
        return fail;
      },
    };
    drive.folder.set(id, f);
    return f;
  };
  buatFolder(ID_PDF, 'e-Relief_Files_');
  buatFolder(ID_IMEJ, 'e-Relief_Images');
  buatFolder('folder-lain-xxxxxxxxxxxxxxxxxxxx', 'Rahsia');

  const kini = () => (p.jam ? hurai(p.jam, 'Asia/Kuala_Lumpur') : new Date());
  const DateAsli = Date;
  /* Date dalam sandbox mengikut jam tiruan (new Date() tanpa argumen & Date.now()). */
  function DateTiruan(...a) { return a.length ? new DateAsli(...a) : new DateAsli(kini().getTime()); }
  DateTiruan.now = () => kini().getTime();
  DateTiruan.UTC = DateAsli.UTC; DateTiruan.parse = DateAsli.parse; DateTiruan.prototype = DateAsli.prototype;

  const sandbox = {
    console, Date: DateTiruan,
    SpreadsheetApp: {
      openById(id) {
        stat.dibuka.push(id);
        const s = id === ID_REKOD || (opts.idSheet && id === opts.idSheet) ? ss : id === ID_GURU ? ssGuru : null;     // opts.idSheet: Sheet lain (cth Takwimku)
        if (!s || s.tiadaAkses) throw new Error('You do not have permission to access the requested document.');
        return s;
      },
      flush() {},
    },
    DriveApp: {
      getFolderById(id) { const f = drive.folder.get(id); if (!f || f.tiadaAkses) throw new Error('Folder tidak dapat dibuka: ' + id); return f; },
      getFileById(id) { stat.failDibaca.push(id); const f = drive.fail.get(id); if (!f) throw new Error('No item with the given ID could be found.'); return f; },
    },
    PropertiesService: {
      getScriptProperties() {
        return { getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty(k, v) { props.set(k, String(v)); return this; }, deleteProperty(k) { props.delete(k); return this; },
          getProperties: () => Object.fromEntries(props), setProperties(o) { Object.keys(o).forEach((k) => props.set(k, String(o[k]))); return this; } };
      },
    },
    CacheService: {
      getScriptCache() {
        return {
          get(k) { const e = cacheData.get(k); if (!e) return null; if (e.t < DateAsli.now()) { cacheData.delete(k); return null; } return e.v; },
          put(k, v, s) {
            if (Buffer.byteLength(String(v), 'utf8') > 100 * 1024) throw new Error('Argument too large: value');     // had CacheService sebenar: 100 KB setiap kunci
            stat.cachePut = (stat.cachePut || 0) + 1;
            cacheData.set(k, { v: String(v), t: DateAsli.now() + (s || 600) * 1000, saat: s || 600 });
          },
          getAll(ks) { const o = {}; ks.forEach((k) => { const v = this.get(k); if (v !== null) o[k] = v; }); return o; },
          putAll(d, s) {
            Object.keys(d).forEach((k) => { if (Buffer.byteLength(String(d[k]), 'utf8') > 100 * 1024) throw new Error('Argument too large: value'); });
            Object.keys(d).forEach((k) => this.put(k, d[k], s));
          },
          remove(k) { cacheData.delete(k); },
        };
      },
    },
    LockService: { getScriptLock() { return { waitLock() {}, tryLock() { return true; }, releaseLock() {} }; } },
    Logger: { log() {} },
    ContentService: { MimeType: { JSON: 'json', ICAL: 'ical' }, createTextOutput(t) { return { teks: t, jenis: 'teks', setMimeType(m) { this.jenis = m; return this; } }; } },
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
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, tz, f) => format(d, tz, f),
      parseDate: (teks, tz) => hurai(teks, tz),
    },
    ScriptApp: { getOAuthToken: () => 'token-oauth-uji' },
    UrlFetchApp: {
      fetchAll(senarai) { stat.fetchAll = (stat.fetchAll || 0) + 1; return senarai.map((r) => sandbox.UrlFetchApp.fetch(r.url, r)); },
      fetch(url, o) {
        if (p.ambilUrl) { const r = p.ambilUrl(url, o || {}); if (r) return r; }          // cangkuk ujian (cth Drive REST, lakaran)
        if (/identitytoolkit/.test(url)) {
          const t = JSON.parse(o.payload).idToken, b = String(t).split('.');
          if (b[2] !== 'sah') return resp(400, { error: { message: 'INVALID_ID_TOKEN' } });
          const pl = JSON.parse(Buffer.from(b[1], 'base64url').toString('utf8'));
          return resp(200, { users: [{ localId: pl.sub, email: pl.email, emailVerified: pl.email_verified === true }] });
        }
        if (/firestore/.test(url)) return resp(401);
        if (/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\?/.test(url)) {          // Drive REST (files.list): hanya jika p.rest; folder tanpa akses → senarai kosong
          stat.rest = (stat.rest || 0) + 1;
          if (!p.rest || ((o && o.headers) || {}).Authorization !== 'Bearer token-oauth-uji') return resp(403, { error: { message: 'accessNotConfigured' } });
          const idFolder = /'([^']+)' in parents/.exec(decodeURIComponent(url))[1], folder = drive.folder.get(idFolder);
          if (!folder || folder.tiadaAkses) return resp(200, { files: [] });
          return resp(200, { files: [...drive.fail.values()].filter((f) => f.folder === idFolder && !f.dibuang)
            .map((f) => ({ id: f.id, name: f.nama, mimeType: f.jenis, size: String(f.bait.length), createdTime: new DateAsli(f.dicipta).toISOString() }))
            .concat((folder.sub || []).map((s) => ({ id: s, name: 'sub', mimeType: 'application/vnd.google-apps.folder' }))) });
        }
        throw new Error('URL tidak dijangka: ' + url);
      },
    },
  };
  if (opts.tambah) opts.tambah(sandbox, { buatSpreadsheet, buatFolder, drive, props, p, stat, ss, ssGuru });     // cangkuk: perkhidmatan tambahan (cth Kelasku)
  vm.createContext(sandbox);
  const skrip = opts.skrip || path.join(__dirname, '..', '..', 'apps-script', 'erelief', 'Erelief.gs');     // opts.skrip: API app lain (cth Ebooking.gs)
  vm.runInContext(fs.readFileSync(skrip, 'utf8'), sandbox, { filename: path.basename(skrip) });

  function panggil(token, fn, ...args) {
    const j = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ fn, args, idToken: token }) } }).teks);
    if (!j.ok) { const e = new Error(j.error); e.api = true; throw e; }
    return j.data;
  }
  return Object.assign(p, { sandbox, ss, ssGuru, drive, buatFolder, props, cache: cacheData, stat, panggil,
    doPostMentah: (badan) => sandbox.doPost({ postData: { contents: badan } }).teks,
    doGet: (parameter) => sandbox.doGet({ parameter: parameter || {} }),
    nilai: (ungkapan) => vm.runInContext(ungkapan, sandbox), sel: (teks) => hurai(teks, ss.tz) });
}

const PDF_UJI = Buffer.from('%PDF-1.4\n% surat panggilan\n%%EOF\n').toString('base64');
const JPG_UJI = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.from('gambar ujian')]).toString('base64');
const PNG_UJI = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.from('png ujian')]).toString('base64');

/**
 * Isi data ujian.
 *  - UsersGuru: ID, Nama, Emel, Jawatan (kunci jadual AppSheet = lajur ID jika opts.kunci === 'id', selainnya nama).
 *  - Tab e-Relief dengan beberapa rekod sedia ada seperti yang ditulis oleh AppSheet (teks tarikh gaya en_US).
 */
function isiData(p, opts) {
  opts = Object.assign({ kunci: 'nama', rekod: true, tab: true }, opts || {});
  const g = p.ssGuru.insertSheet('UsersGuru', 92582127);
  g.d = [['SENARAI GURU', '', '', ''], ['ID', 'Nama', 'Emel', 'Jawatan'],
    ['G001', 'NOR HAMIDAH BINTI AHMAD', 'g-10000001@moe-dl.edu.my', 'Guru'],
    ['G002', 'HAZLIZA BINTI ABD HALIM', 'Hazliza@kusess.edu.my', 'Guru'],
    ['G003', 'SALIZA BINTI ABDUL GHANI', 'g-10000003@moe-dl.edu.my', 'PK HEM'],
    ['G004', 'NOR FAWAZZAHIN BIN SHAARI', 'g-10000004@moe-dl.edu.my', 'Guru'],
    ['G005', 'CIKGU TANPA EMEL', '', 'Guru']];
  if (!opts.tab) return;
  const sh = p.ss.insertSheet('e-Relief', 620543778);
  sh.d = [KEPALA.slice()];
  if (!opts.rekod) return;
  const k = (id, nama) => (opts.kunci === 'id' ? id : nama);
  sh.d.push(['11/23/2026 9:15:02', k('G001', 'NOR HAMIDAH BINTI AHMAD'), 'Urusan Rasmi di Luar (EXT PROG)', '11/25/2026', '11/25/2026', 'PPD', 'PPD Kuala Selangor', '', 'Ya', 'g-10000001@moe-dl.edu.my', 'Surat Panggilan', 'e-Relief_Files_/lama1.pdf', '']);
  sh.d.push(['11/24/2026 16:40:11', k('G003', 'SALIZA BINTI ABDUL GHANI'), 'Appointment/time slip (APPO)', '11/25/2026', '11/25/2026', '', 'Hospital', 'Temu janji', 'Ya', 'g-10000003@moe-dl.edu.my', '', '', 'e-Relief_Images/lama2.jpg']);
  sh.d.push([p.sel('2026-11-27 10:00:00'), k('G002', 'HAZLIZA BINTI ABD HALIM'), 'Pengawas Peperiksaan Awam (INVIGILATE)', p.sel('2026-11-30 00:00:00'), p.sel('2026-12-03 00:00:00'), 'KPM', '', '', 'Ya', 'hazliza@kusess.edu.my', '', '', '']);
  sh.d.push(['10/5/2026 8:00:00', k('G004', 'NOR FAWAZZAHIN BIN SHAARI'), 'Cuti Kecemasan  (EL)', '10/5/2026', '10/5/2026', '', '', '', 'Ya', 'g-10000004@moe-dl.edu.my', '', '', '']);
  const nb = (b64, jenis, nama) => p.sandbox.Utilities.newBlob(p.sandbox.Utilities.base64Decode(b64), jenis, nama);
  p.sandbox.DriveApp.getFolderById(ID_PDF).createFile(nb(PDF_UJI, 'application/pdf', 'lama1.pdf'));
  p.sandbox.DriveApp.getFolderById(ID_IMEJ).createFile(nb(JPG_UJI, 'image/jpeg', 'lama2.jpg'));
}

/** Tajuk lajur tab Penggantian seperti dalam Google Sheet sebenar (termasuk lajur kosong di kanan). */
const KEPALA_GANTI = ['Tarikh', 'Hari', 'Waktu', 'Masa', 'Guru Tidak Hadir', 'Kod Tidak Hadir', 'Sebab', 'Kelas', 'Subjek', 'Bilik', 'Guru Ganti', 'Kod Ganti',
  'Status', 'Catatan', 'ID', '', '', ''];
const HARI_GANTI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
/**
 * Isi tab Penggantian. Setiap rekod: [tarikh "yyyy-mm-dd", waktu "1–2", masa "07:30–08:30", guru tidak hadir, sebab, kelas,
 * subjek, bilik, guru ganti, status, catatan]. Hari, kod dan ID dijana seperti dalam Sheet sebenar.
 */
function isiGanti(p, rekod, namaTab) {
  const sh = p.ss.insertSheet(namaTab || 'Penggantian', 1122334455);
  const kod = (nama) => String(nama || '').split(' ').filter((x) => !/^(NOR|MOHD|MUHAMMAD|SITI|NUR)$/.test(x))[0] || '';
  sh.d = [KEPALA_GANTI.slice()];
  (rekod || []).forEach((r, i) => {
    const [tarikh, waktu, masa, tiada, sebab, kelas, subjek, bilik, ganti, status, catatan] = r;
    sh.d.push([tarikh, HARI_GANTI[new Date(tarikh + 'T00:00:00Z').getUTCDay()] || '', waktu, masa, tiada, kod(tiada), sebab, kelas, subjek, bilik, ganti, kod(ganti),
      status === undefined ? (ganti ? 'Ganti' : '') : status, catatan || '', tarikh + '|' + kod(tiada) + '|' + i + '|' + String(waktu).replace(/\D.*$/, '')]);
  });
  return sh;
}
/** Tambah lajur "No Telefon" pada UsersGuru: {nama guru: nombor}. */
function isiTelefon(p, peta) {
  const d = p.ssGuru.sheets.UsersGuru.d, kepala = d.findIndex((b) => b.indexOf('Nama') >= 0), lajur = d[kepala].length, iNama = d[kepala].indexOf('Nama');
  d[kepala][lajur] = 'No Telefon';
  d.forEach((b, i) => { if (i > kepala) b[lajur] = peta[b[iNama]] || ''; });
}

module.exports = { muatPelayan, buatSpreadsheet, isiData, isiGanti, isiTelefon, tokenUji, PDF_UJI, JPG_UJI, PNG_UJI, KEPALA, KEPALA_GANTI, ID_REKOD, ID_GURU, ID_PDF, ID_IMEJ };
