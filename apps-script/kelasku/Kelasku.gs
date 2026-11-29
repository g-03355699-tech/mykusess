/**
 * MyKUSESS Kelasku — API JSON (Google Apps Script) untuk https://mykusess.web.app/kelasku/
 *
 * Kelasku ialah buku rekod guru kelas: kutipan yuran murid dan surat / MC ketidakhadiran.
 * SKRIP PUSAT: skrip ini berjalan sebagai akaun yang men-deploy-nya. Setiap guru mendapat RUANG sendiri, iaitu satu
 * Google Sheet dan satu folder Drive di dalam folder "Kelasku MyKUSESS/<nama guru>". Fail-fail itu dimiliki akaun
 * deploy dan dikongsi (Editor) HANYA kepada emel guru itu sendiri (semua emelnya dalam tab UsersGuru, iaitu
 * @moe-dl.edu.my dan @kusess.edu.my). Guru lain tidak nampak dan tidak boleh dicapai melalui API ini.
 *
 * Senarai murid disegerak daripada tab APDM dalam Sheet KusessApp mengikut kelas yang dipilih guru.
 * Struktur tab (Murid, Yuran, Bayaran, Surat, Tetapan, ResitData, Log) sama dengan Kelasku lama (Apps Script v2.3.2)
 * supaya rekod lama boleh dibawa masuk dengan importLama.
 *
 * Deploy: Execute as "Me", Who has access "Anyone". Setiap panggilan mesti membawa token ID Firebase MyKUSESS.
 */

const VERSI = '3.0.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const KL_INDUK_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';     // Sheet KusessApp: tab UsersGuru dan APDM
const KL_GURU_TAB = 'UsersGuru';
const KL_GURU_TAB_GID = 92582127;
const KL_APDM_TAB = 'APDM';
const KL_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const KL_FIREBASE_PROJECT = 'mykusess';
const KL_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const KL_TZ = 'Asia/Kuala_Lumpur';
const KL_NAMA_AKAR = 'Kelasku MyKUSESS';      // folder akar dalam Drive akaun deploy
const KL_MAKS_FAIL_B64 = 7 * 1024 * 1024;     // aksara base64 bagi satu lampiran (±5 MB)
const KL_MAKS_FAIL_SURAT = 6;                 // lampiran bagi satu rekod surat
const KL_MAKS_PAPAR = 6 * 1024 * 1024;        // bait lampiran yang dipulangkan untuk dipapar dalam app
const KL_MASA_IMPORT = 240000;                // ms: import berhenti menyalin lampiran selepas tempoh ini (boleh disambung)
const SAIZ_CEBISAN = 45000;                   // had sel Sheets ialah 50,000 aksara

/* ============================ Struktur Sheet ruang guru (sama dengan Kelasku lama) ============================ */

const SH_MURID = 'Murid', SH_YURAN = 'Yuran', SH_BAYARAN = 'Bayaran', SH_GURU = 'Guru',
      SH_TETAPAN = 'Tetapan', SH_RESIT = 'ResitData', SH_RINGKASAN = 'Ringkasan', SH_LOG = 'Log', SH_SURAT = 'Surat';

const HDR = {
  Murid: ['No KP', 'Nama', 'Kelas', 'Jantina', 'Rumah', 'Kebenaran Suntikan', 'Kebenaran Photo',
          'Pend Bapa', 'Pend Ibu', 'Kadar Harian', 'Penaja', 'Yuran Ditaja', 'No Tel Penjaga', 'Catatan', 'Penyata ID',
          'No Tel Penjaga 2', 'Peringatan Terakhir', 'Nama Bapa', 'Nama Ibu', 'Ambilan', 'Bil Hari Manual'],
  Yuran: ['Kod', 'Nama Yuran', 'Amaun Lelaki', 'Amaun Perempuan', 'Ikut Kadar Harian', 'Bil Hari', 'Susunan', 'Aktif',
          'Bank Bayaran', 'No Akaun', 'Nama Akaun'],
  Bayaran: ['ID', 'No KP', 'Nama', 'Kelas', 'Kod Yuran', 'Amaun', 'Tarikh Bayar', 'No Rujukan', 'Kaedah', 'Bank',
            'Resit ID', 'Resit URL', 'Catatan', 'Direkod Oleh', 'Masa Rekod', 'Dipadam', 'Dipadam Oleh'],
  Guru: ['Emel', 'Nama', 'Peranan', 'Kelas'],
  Tetapan: ['Kunci', 'Nilai', 'Keterangan'],
  ResitData: ['Resit ID', 'Bahagian', 'Data'],
  Surat: ['ID', 'No KP', 'Nama', 'Kelas', 'Tarikh Mula', 'Tarikh Akhir', 'Jenis', 'Catatan', 'Fail',
          'Direkod Oleh', 'Masa Rekod', 'Dipadam', 'Dipadam Oleh'],
  Log: ['Masa', 'Oleh', 'Tindakan', 'No KP', 'Nama', 'Butiran']
};

// Lajur yang mesti kekal teks (supaya digit tidak bertukar jadi nombor / hilang sifar di depan)
const LAJUR_TEKS = {
  Murid: ['No KP', 'No Tel Penjaga', 'No Tel Penjaga 2'],
  Bayaran: ['ID', 'No KP', 'No Rujukan'],
  Yuran: ['No Akaun'],
  Guru: ['Emel'],
  ResitData: ['Resit ID'],
  Surat: ['ID', 'No KP'],
  Log: ['No KP']
};

const YURAN_LALAI = [
  ['YMA', 'Yuran Makan Asrama (YMA)', 0, 0, 'Y', 278, 1, 'Y'],
  ['PIBG_SUMB', 'Sumbangan PIBG', 170, 170, 'T', '', 2, 'Y'],
  ['PIBG_KEC', 'Kecemerlangan PIBG', 250, 250, 'T', '', 3, 'Y'],
  ['DOBI', 'Dobi', 180, 220, 'T', '', 4, 'T']
];

const TETAPAN_LALAI = [
  ['NAMA_SEKOLAH', NAMA_SEKOLAH, 'Nama sekolah dalam mesej WhatsApp'],
  ['TAHUN', String(new Date().getFullYear()), 'Tahun persekolahan'],
  ['HAD_PENDAPATAN', '5000', 'Jumlah pendapatan isi rumah KURANG daripada nilai ini guna kadar rendah'],
  ['KADAR_RENDAH', '1', 'Kadar harian (RM) bagi pendapatan rendah'],
  ['KADAR_BIASA', '3', 'Kadar harian (RM) biasa'],
  ['ARAHAN_BAYARAN', 'Sila nyatakan nama murid dan kelas sebagai rujukan bayaran, kemudian hantar resit melalui WhatsApp kepada guru kelas.', 'Arahan bayaran dalam mesej WhatsApp & penyata']
];

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let SS_ = null;        // Sheet ruang guru semasa
let RUANG_ = null;     // ruang guru semasa
let INDUK_ = null;     // Sheet KusessApp

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const KL_API = { muatAwal, sediaRuang, segerakMurid, tukarKelas, simpanBayaran, padamBayaran, pulihBayaran,
  simpanSurat, padamSurat, simpanMurid, padamMurid, simpanYuran, simpanTetapan, lihatLampiran,
  semakLama, importLama, senaraiRuang, senaraiKelas };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; RUANG_ = null; INDUK_ = null; SESI_ = null;     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(KL_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = KL_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Kelasku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Sheet KusessApp (UsersGuru, APDM). */
function induk_() {
  if (!INDUK_) INDUK_ = SpreadsheetApp.openById(KL_INDUK_ID);
  return INDUK_;
}

/** Sheet ruang guru semasa. Semua bacaan dan tulisan rekod melalui fungsi ini, jadi tidak boleh tersasar ke Sheet guru lain. */
function ss_() {
  if (!RUANG_) throw new Error('PERLU_SEDIA: Ruang Kelasku anda belum disediakan.');
  if (!SS_) SS_ = SpreadsheetApp.openById(RUANG_.ss);
  return SS_;
}

/* ============================ Pengesahan token Firebase ============================ */

function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}

function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }

/**
 * Sahkan token ID Firebase dan pulangkan sesi {email, nama, exp}. Token disahkan oleh Google sendiri
 * (accounts:lookup); jika kunci API disekat, Firestore REST digunakan sebagai sandaran. Dicache ≤10 minit.
 */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'kl_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== KL_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + KL_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + KL_FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: t }), muteHttpExceptions: true
  });
  const kod = res.getResponseCode();
  if (kod === 200) {
    const u = (JSON.parse(res.getContentText()).users || [])[0];
    if (!u || u.localId !== p.sub) throw new Error('SESI_TAMAT: Sesi log masuk tidak sah. Log masuk semula.');
    if (u.disabled) throw new Error('AKSES_DITOLAK: Akaun ini telah dinyahaktifkan.');
    email = u.email; disahkan = u.emailVerified === true;
  } else if (kod === 400) {
    throw new Error('SESI_TAMAT: Sesi log masuk tidak sah atau tamat. Log masuk semula.');
  } else {
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + KL_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = kecil_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(600, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}


/* ============================ Guru (tab UsersGuru) & akses ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function adminTetap_(emel) { return KL_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }

/** Semua alamat emel dalam satu sel (sel boleh mengandungi lebih daripada satu emel, dipisah koma / ruang / baris). */
function emelDalam_(teks) {
  return (String(teks == null ? '' : teks).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []).map(kecil_);
}

/**
 * Baca tab UsersGuru: {baris: [[sel…]], nama: [...], emel: [[emel…]], petaEmel: {emel: indeks}, lajurNama, ralat}.
 * Setiap baris guru mesti ada nama dan sekurang-kurangnya satu emel. SEMUA emel pada baris itu (mana-mana lajur, cth
 * ID DELIMa @moe-dl.edu.my dan emel @kusess.edu.my) merujuk guru yang sama, jadi guru boleh log masuk dengan mana-mana
 * satu. Emel yang muncul pada baris guru yang BERLAINAN (cth emel pejabat) tidak dikira akaun peribadi (petaEmel = -1).
 * Dicache 10 minit (ralat 2 minit).
 */
function guru_() {
  const cache = CacheService.getScriptCache(), kunci = 'kl_guru_v1';
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const out = { baris: [], nama: [], emel: [], petaEmel: {}, lajurNama: -1, ralat: '' };
  try {
    const ss = induk_();
    let sh = ss.getSheetByName(KL_GURU_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === KL_GURU_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + KL_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; out.lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + KL_GURU_TAB + '.');
    for (let r = kepala + 1; r < v.length; r++) {
      const nama = ruang_(v[r][out.lajurNama]);
      const emelBaris = [];
      v[r].forEach(sel => emelDalam_(sel).forEach(e => { if (emelBaris.indexOf(e) < 0) emelBaris.push(e); }));
      if (!nama || !emelBaris.length) continue;
      const i = out.baris.length;
      out.baris.push(v[r].slice(0, 20).map(x => String(x).trim()));     // sel mentah: nilai kunci ditulis tepat seperti dalam Sheet
      out.nama.push(nama);
      out.emel.push(emelBaris);
      emelBaris.forEach(e => {
        const sedia = out.petaEmel[e];
        if (sedia === undefined) out.petaEmel[e] = i;
        else if (sedia >= 0 && kecil_(out.nama[sedia]) !== kecil_(nama)) out.petaEmel[e] = -1;     // dikongsi oleh guru berlainan
      });
    }
  } catch (err) {
    out.ralat = String((err && err.message) || err);
  }
  try { cache.put(kunci, JSON.stringify(out), out.ralat ? 120 : 600); } catch (e) {}
  return out;
}

/** Guru bagi emel ini: {nama, indeks} atau null. */
function guruIkutEmel_(g, emel) {
  const e = kecil_(emel), i = Object.prototype.hasOwnProperty.call(g.petaEmel, e) ? g.petaEmel[e] : -1;
  return i < 0 ? null : { nama: g.nama[i], indeks: i };
}

/** Pengguna semasa mesti guru dalam UsersGuru atau admin MyKUSESS. Pulangkan {emel, nama, admin, guru}. */
function wajibGuru_() {
  if (!SESI_ || !SESI_.email) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const emel = SESI_.email, g = guru_(), saya = guruIkutEmel_(g, emel), admin = adminTetap_(emel);
  if (!saya && !admin) {
    throw new Error(g.ralat
      ? 'TIADA_AKSES: Senarai guru tidak dapat disemak buat masa ini. Cuba lagi sebentar atau hubungi admin MyKUSESS.'
      : 'TIADA_AKSES: Akaun ' + emel + ' tiada dalam senarai guru ' + NAMA_SEKOLAH + '. Kelasku hanya untuk guru sekolah ini.');
  }
  // Semua emel peribadi guru ini (emel yang dikongsi oleh guru berlainan, cth emel pejabat, tidak dikira)
  const semuaEmel = saya ? g.emel[saya.indeks].filter(e => g.petaEmel[e] === saya.indeks) : [];
  if (semuaEmel.indexOf(kecil_(emel)) < 0) semuaEmel.push(kecil_(emel));
  return { emel, nama: saya ? saya.nama : (SESI_.nama || emel), admin, guru: saya, semuaEmel };
}

function salin_(o) { return JSON.parse(JSON.stringify(o)); }
function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), KL_TZ, 'yyyy-MM-dd HH:mm:ss'); }

/* ============================ Pembantu Sheet ============================ */

function sh_(nama, ssArg) {
  const ss = ssArg || ss_();
  let s = ss.getSheetByName(nama);
  if (!s) {
    s = ss.insertSheet(nama);
    const h = HDR[nama];
    s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#12386b').setFontColor('#ffffff');
    s.setFrozenRows(1);
    (LAJUR_TEKS[nama] || []).forEach(k => s.getRange(2, h.indexOf(k) + 1, s.getMaxRows() - 1, 1).setNumberFormat('@'));
  }
  return s;
}

/** Baca tab sebagai { s, hdr, idx, rows:[{r, baris}] }. Lajur dicari ikut nama header, bukan kedudukan. */
function baca_(nama) {
  const s = sh_(nama);
  const v = s.getDataRange().getValues();
  const hdr = (v.shift() || []).map(h => String(h).trim());
  HDR[nama].forEach(h => {             // tambah lajur yang hilang (cth. selepas naik taraf)
    if (hdr.indexOf(h) < 0) {
      s.getRange(1, hdr.length + 1).setValue(h).setFontWeight('bold').setBackground('#12386b').setFontColor('#ffffff');
      hdr.push(h);
      v.forEach(r => r.push(''));
    }
  });
  const idx = {};
  hdr.forEach((h, i) => { idx[h] = i; });
  return { s, hdr, idx, rows: v.map((r, i) => ({ r, baris: i + 2 })).filter(x => x.r.some(c => c !== '')) };
}

function n_(d, row, h) { const i = d.idx[h]; return i == null ? '' : row.r[i]; }

function barisBaru_(d, obj, asas) {
  const a = asas ? asas.slice() : new Array(d.hdr.length).fill('');
  Object.keys(obj).forEach(k => { if (d.idx[k] != null) a[d.idx[k]] = obj[k]; });
  return a;
}

function tulisBaris_(d, nama, baris, data) {
  const s = d.s;
  (LAJUR_TEKS[nama] || []).forEach(k => s.getRange(baris, d.idx[k] + 1, data.length, 1).setNumberFormat('@'));
  s.getRange(baris, 1, data.length, d.hdr.length).setValues(data.map(r => r.map(selamat_)));
}

/** Teks yang bermula dengan = + - @ ditulis sebagai teks biasa supaya tidak pernah menjadi formula dalam Sheet. */
function selamat_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }

function tambahBaris_(d, nama, data) {
  if (!data.length) return;
  tulisBaris_(d, nama, d.s.getLastRow() + 1, data);
}

function padamBaris_(s, senarai) {
  if (!senarai.length) return;
  const perlu = senarai.length + s.getFrozenRows() + 1;
  if (s.getMaxRows() < perlu) s.insertRowsAfter(s.getMaxRows(), perlu - s.getMaxRows());
  if (s.getMaxRows() - senarai.length <= s.getFrozenRows()) s.insertRowsAfter(s.getMaxRows(), 1);
  senarai.slice().sort((a, b) => b - a).forEach(b => s.deleteRow(b));
}

function kp_(v) {
  if (typeof v === 'number') return String(Math.round(v)).padStart(12, '0');
  return String(v == null ? '' : v).replace(/[\s-]/g, '').trim();
}

function num_(v) {
  if (v === '' || v == null) return '';
  const n = Number(String(v).replace(/[^\d.-]/g, ''));
  return isNaN(n) ? '' : n;
}

function r2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function yt_(v) {
  v = String(v == null ? '' : v).trim().toUpperCase();
  if (!v) return '';
  return (v === 'Y' || v === 'YA' || v === 'TRUE' || v === '1') ? 'Y' : 'T';
}

function teks_(v) { return String(v == null ? '' : v).trim(); }

function tarikhStr_(v, fmt) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, 'Asia/Kuala_Lumpur', fmt || 'yyyy-MM-dd');
  return teks_(v);
}

function keTarikh_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) throw new Error('Tarikh bayaran tidak sah.');
  return new Date(+m[1], +m[2] - 1, +m[3]);
}

function senaraiKod_(v) { return teks_(v).toUpperCase().split(/[,;\s]+/).filter(Boolean); }

function telBersih_(v) {
  let t = String(v == null ? '' : v).replace(/[^\d+]/g, '');
  if (/^1\d{8,9}$/.test(t)) t = '0' + t;     // sifar di depan hilang bila disimpan sebagai nombor
  return t;
}

function tetapan_() {
  const o = {};
  TETAPAN_LALAI.forEach(r => { o[r[0]] = r[1]; });
  const d = baca_(SH_TETAPAN);
  d.rows.forEach(row => { const k = teks_(n_(d, row, 'Kunci')); if (k) o[k] = teks_(n_(d, row, 'Nilai')); });
  return {
    namaSekolah: o.NAMA_SEKOLAH, tahun: o.TAHUN,
    had: Number(o.HAD_PENDAPATAN) || 0, kadarRendah: Number(o.KADAR_RENDAH) || 0, kadarBiasa: Number(o.KADAR_BIASA) || 0,
    arahan: o.ARAHAN_BAYARAN || '',
    ambilan: (() => { try { return JSON.parse(o.AMBILAN || '[]').filter(a => a && a.id); } catch (e) { return []; } })()
  };
}

function bacaYuran_() {
  const d = baca_(SH_YURAN);
  return d.rows.map(row => ({
    kod: teks_(n_(d, row, 'Kod')).toUpperCase(),
    nama: teks_(n_(d, row, 'Nama Yuran')),
    amaunL: Number(n_(d, row, 'Amaun Lelaki')) || 0,
    amaunP: Number(n_(d, row, 'Amaun Perempuan')) || 0,
    ikutKadar: yt_(n_(d, row, 'Ikut Kadar Harian')) === 'Y',
    hari: Number(n_(d, row, 'Bil Hari')) || 0,
    susunan: Number(n_(d, row, 'Susunan')) || 99,
    aktif: yt_(n_(d, row, 'Aktif')) !== 'T',
    bank: teks_(n_(d, row, 'Bank Bayaran')),
    akaun: teks_(n_(d, row, 'No Akaun')).replace(/^'/, ''),
    namaAkaun: teks_(n_(d, row, 'Nama Akaun'))
  })).filter(y => y.kod).sort((a, b) => a.susunan - b.susunan);
}

function bayaranDariBaris_(d, row) {
  return {
    id: teks_(n_(d, row, 'ID')),
    kp: kp_(n_(d, row, 'No KP')),
    kod: teks_(n_(d, row, 'Kod Yuran')).toUpperCase(),
    amaun: r2_(n_(d, row, 'Amaun')),
    tarikh: tarikhStr_(n_(d, row, 'Tarikh Bayar')),
    rujukan: teks_(n_(d, row, 'No Rujukan')),
    kaedah: teks_(n_(d, row, 'Kaedah')),
    bank: teks_(n_(d, row, 'Bank')),
    resitId: teks_(n_(d, row, 'Resit ID')),
    resitUrl: teks_(n_(d, row, 'Resit URL')),
    catatan: teks_(n_(d, row, 'Catatan')),
    oleh: teks_(n_(d, row, 'Direkod Oleh')),
    masa: tarikhStr_(n_(d, row, 'Masa Rekod'), 'yyyy-MM-dd HH:mm'),
    dipadam: tarikhStr_(n_(d, row, 'Dipadam'), 'yyyy-MM-dd HH:mm'),
    dipadamOleh: teks_(n_(d, row, 'Dipadam Oleh'))
  };
}

function suratDariBaris_(d, row) {
  let fail = [];
  try { fail = JSON.parse(teks_(n_(d, row, 'Fail')) || '[]'); } catch (e) { fail = []; }
  return {
    id: teks_(n_(d, row, 'ID')), kp: kp_(n_(d, row, 'No KP')), nama: teks_(n_(d, row, 'Nama')), kelas: teks_(n_(d, row, 'Kelas')),
    mula: tarikhStr_(n_(d, row, 'Tarikh Mula')), akhir: tarikhStr_(n_(d, row, 'Tarikh Akhir')),
    jenis: teks_(n_(d, row, 'Jenis')), catatan: teks_(n_(d, row, 'Catatan')), fail,
    oleh: teks_(n_(d, row, 'Direkod Oleh')), masa: tarikhStr_(n_(d, row, 'Masa Rekod'), 'yyyy-MM-dd HH:mm'),
    dipadam: tarikhStr_(n_(d, row, 'Dipadam'), 'yyyy-MM-dd HH:mm')
  };
}

function simpanDataResit_(id, data) {
  const d = baca_(SH_RESIT);
  const rows = [];
  for (let i = 0, n = 0; i < data.length; i += SAIZ_CEBISAN, n++) {
    rows.push(barisBaru_(d, { 'Resit ID': id, 'Bahagian': n, 'Data': data.slice(i, i + SAIZ_CEBISAN) }));
  }
  tambahBaris_(d, SH_RESIT, rows);
}

function bacaDataResit_(id) {
  const d = baca_(SH_RESIT);
  const rows = d.rows.filter(r => teks_(n_(d, r, 'Resit ID')) === id)
    .sort((a, b) => Number(n_(d, a, 'Bahagian')) - Number(n_(d, b, 'Bahagian')));
  return rows.length ? rows.map(r => String(n_(d, r, 'Data'))).join('') : '';
}

/* ============================ Hurai jadual murid gaya APDM ============================ */

const TINGKATAN_ = { SATU: '1', DUA: '2', TIGA: '3', EMPAT: '4', LIMA: '5', ENAM: '6', PERALIHAN: 'P' };

const LJ_KP_ = ['NO. PENGENALAN', 'NO PENGENALAN', 'NO. KP', 'NO KP', 'NO. KP MURID', 'NO KP MURID', 'KP', 'MYKID', 'NO. MYKID', 'NO MYKID',
  'NO. KAD PENGENALAN', 'NO KAD PENGENALAN', 'NO. IC', 'NO IC', 'IC'];

function huraiMurid_(v, kelasLalai, ralatTajuk) {
  const norm = x => String(x == null ? '' : x).toUpperCase().replace(/\s+/g, ' ').trim();
  const hi = v.findIndex(r => { const h = r.map(norm); return (h.indexOf('NAMA') >= 0 || h.indexOf('NAMA MURID') >= 0) &&
    (h.indexOf('NAMA KELAS') >= 0 || h.indexOf('KELAS') >= 0 || LJ_KP_.some(x => h.indexOf(x) >= 0)); });
  if (hi < 0) throw new Error(ralatTajuk);
  const h = v[hi].map(norm);
  const lj = (...n) => { for (const x of n) { const i = h.indexOf(x); if (i >= 0) return i; } return -1; };
  const c = {
    nama: lj('NAMA', 'NAMA MURID'), kp: lj(...LJ_KP_), jan: lj('JANTINA'),
    ting: lj('TAHUN / TINGKATAN', 'TINGKATAN', 'TAHUN'), kelas: lj('NAMA KELAS', 'KELAS'), status: lj('STATUS PENGAJIAN'),
    rumah: lj('RUMAH', 'RUMAH SUKAN'),
    nm1: lj('PENJAGA 1', 'NAMA PENJAGA 1', 'NAMA BAPA'), nm2: lj('PENJAGA 2', 'NAMA PENJAGA 2', 'NAMA IBU'),
    hub1: lj('HUBUNGAN PENJAGA 1'), pend1: lj('PENDAPATAN PENJAGA 1', 'PEND BAPA', 'PEND. BAPA', 'PENDAPATAN BAPA'),
    bim1: lj('NO. TEL. BIMBIT PENJAGA 1', 'TEL BAPA', 'NO TEL BAPA', 'NO. TEL BAPA', 'NO TEL PENJAGA', 'NO. TEL PENJAGA', 'TELEFON BAPA', 'TEL PENJAGA'),
    pej1: lj('NO. TEL. PEJABAT PENJAGA 1'),
    hub2: lj('HUBUNGAN PENJAGA 2'), pend2: lj('PENDAPATAN PENJAGA 2', 'PEND IBU', 'PEND. IBU', 'PENDAPATAN IBU'),
    bim2: lj('NO. TEL. BIMBIT PENJAGA 2', 'TEL IBU', 'NO TEL IBU', 'NO. TEL IBU', 'NO TEL PENJAGA 2', 'NO. TEL PENJAGA 2', 'TELEFON IBU', 'TEL PENJAGA 2'),
    pej2: lj('NO. TEL. PEJABAT PENJAGA 2')
  };
  if (c.kp < 0) throw new Error('Lajur No. Pengenalan / No KP murid tidak dijumpai.');
  kelasLalai = norm(kelasLalai);
  if (c.kelas < 0 && !kelasLalai) throw new Error('Lajur Kelas tidak dijumpai. Isi nama kelas untuk semua murid dalam Sheet ini.');
  const ambil = (r, i) => i < 0 ? '' : r[i];
  const murid = [], bil = {};
  v.slice(hi + 1).forEach(r => {
    const nm = norm(ambil(r, c.nama));
    let kp = String(ambil(r, c.kp) == null ? '' : ambil(r, c.kp)).replace(/\D/g, '');
    if (kp.length === 11) kp = '0' + kp;
    if (!nm || !kp) return;
    const st = norm(ambil(r, c.status));
    if (st && st !== 'BERSEKOLAH') return;
    const tg = norm(ambil(r, c.ting)).replace(/^(TINGKATAN|TAHUN)\s*/, '');
    const kod = TINGKATAN_[tg] || (/^\d$/.test(tg) ? tg : '');
    const kl = norm(ambil(r, c.kelas)) || kelasLalai;
    if (!kl) return;
    const kelas = (kod && kl.indexOf(kod + ' ') !== 0 ? kod + ' ' : '') + kl;
    let p1 = { nama: norm(ambil(r, c.nm1)), hub: norm(ambil(r, c.hub1)), pend: num_(ambil(r, c.pend1)), tel: telBersih_(ambil(r, c.bim1)) || telBersih_(ambil(r, c.pej1)) };
    let p2 = { nama: norm(ambil(r, c.nm2)), hub: norm(ambil(r, c.hub2)), pend: num_(ambil(r, c.pend2)), tel: telBersih_(ambil(r, c.bim2)) || telBersih_(ambil(r, c.pej2)) };
    if (/IBU|EMAK|MAK\b/.test(p1.hub) && /BAPA|AYAH/.test(p2.hub)) { const x = p1; p1 = p2; p2 = x; }
    murid.push({ kp, nama: nm, kelas: kelas.trim(), jantina: norm(ambil(r, c.jan)).charAt(0), rumah: String(ambil(r, c.rumah) || '').trim(),
      pendBapa: p1.pend || '', pendIbu: p2.pend || '', telBapa: p1.tel, telIbu: p2.tel, namaBapa: p1.nama, namaIbu: p2.nama });
    bil[kelas.trim()] = (bil[kelas.trim()] || 0) + 1;
  });
  if (!murid.length) throw new Error('Tiada murid dijumpai (perlukan Nama & No KP 12 digit).');
  return { kelas: Object.keys(bil).sort().map(k => ({ nama: k, bil: bil[k] })), murid };
}

/* ============================ Ruang guru (daftar dalam Script Properties) ============================ */
/*
 * KL_AKAR            → ID folder akar "Kelasku MyKUSESS"
 * KL_R_<id>          → {id, nama, emel: [...], ss, folder, kelas: [...], dicipta, kongsiGagal: [...]}
 * KL_E_<emel>        → id ruang (guru dijumpai melalui mana-mana emelnya)
 */

function harta_() { return PropertiesService.getScriptProperties(); }
function kunciEmel_(e) { return 'KL_E_' + kecil_(e); }
function emelPelayan_() { try { return kecil_(Session.getEffectiveUser().getEmail()); } catch (e) { return ''; } }
function normKelas_(k) { return String(k == null ? '' : k).toUpperCase().replace(/\s+/g, ' ').trim(); }
function pautanSs_(id) { return 'https://docs.google.com/spreadsheets/d/' + id + '/edit'; }
function pautanFolder_(id) { return 'https://drive.google.com/drive/folders/' + id; }
function pautanFail_(id) { return 'https://drive.google.com/file/d/' + id + '/view'; }

function bacaRuang_(id) {
  const s = harta_().getProperty('KL_R_' + id);
  if (!s) return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}
function tulisRuang_(r) { harta_().setProperty('KL_R_' + r.id, JSON.stringify(r)); }

/**
 * Kongsi folder ruang (Sheet di dalamnya mewarisi akses) kepada emel guru sebagai Editor, tanpa emel pemberitahuan.
 * Pulangkan senarai emel yang GAGAL dikongsi (cth dasar perkongsian domain).
 */
function kongsi_(r, senaraiEmel) {
  const gagal = [], pelayan = emelPelayan_();
  senaraiEmel.forEach(e => {
    if (!e || e === pelayan) return;
    try {
      Drive.Permissions.create({ role: 'writer', type: 'user', emailAddress: e }, r.folder, { sendNotificationEmail: false });
    } catch (e1) {
      try { DriveApp.getFolderById(r.folder).addEditor(e); }
      catch (e2) { gagal.push(e); console.warn('Gagal kongsi ruang ' + r.id + ' kepada ' + e + ': ' + e2); }
    }
  });
  return gagal;
}

/** Ruang guru ini atau null. Emel guru yang baharu ditambah dalam UsersGuru dikongsi dan dipetakan secara automatik. */
function ruangSaya_(saya) {
  const h = harta_();
  let id = '';
  for (let i = 0; i < saya.semuaEmel.length && !id; i++) id = h.getProperty(kunciEmel_(saya.semuaEmel[i])) || '';
  if (!id) return null;
  const r = bacaRuang_(id);
  if (!r) return null;
  const baru = saya.semuaEmel.filter(e => r.emel.indexOf(e) < 0);
  if (baru.length) {
    const gagal = kongsi_(r, baru);
    r.emel = r.emel.concat(baru);
    r.kongsiGagal = (r.kongsiGagal || []).concat(gagal);
    tulisRuang_(r);
    baru.forEach(e => h.setProperty(kunciEmel_(e), r.id));
  }
  return r;
}

/** Pengguna semasa mesti guru yang sudah ada ruang. Menetapkan RUANG_ supaya ss_() membuka Sheet guru itu sahaja. */
function akses_() {
  const saya = wajibGuru_();
  const r = ruangSaya_(saya);
  if (!r) throw new Error('PERLU_SEDIA: Ruang Kelasku anda belum disediakan. Muat semula halaman.');
  RUANG_ = r; SS_ = null;
  return saya;
}

function folderAkar_() {
  const h = harta_(), id = h.getProperty('KL_AKAR');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { console.warn('Folder akar tidak dapat dibuka, dicipta semula: ' + e); } }
  const f = DriveApp.createFolder(KL_NAMA_AKAR);
  h.setProperty('KL_AKAR', f.getId());
  return f;
}

/** Cipta tab-tab ruang (tajuk lajur seperti Kelasku lama) serta yuran dan tetapan lalai. */
function sediaTab_(ss) {
  [SH_MURID, SH_YURAN, SH_BAYARAN, SH_SURAT, SH_TETAPAN, SH_RESIT, SH_LOG].forEach(n => sh_(n, ss));
  ss.getSheets().forEach(s => { if (!HDR[s.getName()]) { try { ss.deleteSheet(s); } catch (e) {} } });
  const sy = sh_(SH_YURAN, ss);
  if (sy.getLastRow() < 2) sy.getRange(2, 1, YURAN_LALAI.length, YURAN_LALAI[0].length).setValues(YURAN_LALAI);
  const st = sh_(SH_TETAPAN, ss);
  if (st.getLastRow() < 2) st.getRange(2, 1, TETAPAN_LALAI.length, 3).setNumberFormat('@').setValues(TETAPAN_LALAI);
}

/* ============================ APDM (senarai murid rasmi) ============================ */

/** Baca tab APDM: {kelas: [{nama, bil}], murid: [...]}. Melontar ralat jika tab atau tajuk lajur tidak dijumpai. */
function apdm_() {
  const ss = induk_();
  let sh = ss.getSheetByName(KL_APDM_TAB);
  if (!sh) sh = ss.getSheets().find(x => normKelas_(x.getName()) === KL_APDM_TAB) || null;
  if (!sh) throw new Error('Tab "' + KL_APDM_TAB + '" tidak dijumpai dalam Sheet KusessApp.');
  return huraiMurid_(sh.getDataRange().getDisplayValues(), '',
    'Tajuk lajur APDM tidak dikenali (perlukan NAMA dan NO. PENGENALAN / NAMA KELAS). Hubungi admin MyKUSESS.');
}

/** Senarai kelas dalam APDM untuk skrin pilih kelas: {kelas: [{nama, bil}], ralat}. Dicache 10 minit (ralat 1 minit). */
function kelasApdm_() {
  const cache = CacheService.getScriptCache(), kunci = 'kl_kelas_v1';
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const out = { kelas: [], ralat: '' };
  try { out.kelas = apdm_().kelas; } catch (err) { out.ralat = String((err && err.message) || err); }
  try { cache.put(kunci, JSON.stringify(out), out.ralat ? 60 : 600); } catch (e) {}
  return out;
}

/** Kelas yang dipilih guru: mesti wujud dalam APDM (jika APDM tidak dapat dibaca, nama kelas diterima seperti ditaip). */
function kelasSah_(senarai) {
  const mahu = [];
  (Array.isArray(senarai) ? senarai : [senarai]).forEach(k => { const n = normKelas_(k).slice(0, 40); if (n && mahu.indexOf(n) < 0) mahu.push(n); });
  if (!mahu.length) throw new Error('Pilih sekurang-kurangnya satu kelas.');
  if (mahu.length > 6) throw new Error('Maksimum 6 kelas.');
  const a = kelasApdm_();
  if (a.kelas.length) {
    const ada = {};
    a.kelas.forEach(k => { ada[normKelas_(k.nama)] = k.nama; });
    mahu.forEach(k => { if (!ada[k]) throw new Error('Kelas "' + k + '" tiada dalam APDM.'); });
    return mahu.map(k => ada[k]);
  }
  return mahu;
}

/**
 * Segerak murid kelas guru daripada APDM ke tab Murid. Murid baharu ditambah; murid sedia ada (ikut No KP) hanya
 * dilengkapkan medan yang KOSONG dan kelasnya dikemas kini. Tiada murid atau rekod yang dipadam.
 * Pulangkan {tambah, kemas, tiada, jumlahApdm}; tiada = murid dalam Sheet yang tiada dalam APDM bagi kelas ini.
 */
function segerak_() {
  const a = apdm_(), mahu = {};
  RUANG_.kelas.forEach(k => { mahu[normKelas_(k)] = 1; });
  const calon = a.murid.filter(m => mahu[normKelas_(m.kelas)]);
  const d = baca_(SH_MURID), ikutKp = {};
  d.rows.forEach(row => { ikutKp[kp_(n_(d, row, 'No KP'))] = row; });
  const baru = [], adaApdm = {};
  let kemas = 0;
  calon.forEach(m => {
    adaApdm[m.kp] = 1;
    const obj = { 'No KP': m.kp, 'Nama': m.nama, 'Kelas': m.kelas, 'Jantina': m.jantina, 'Rumah': m.rumah,
      'Pend Bapa': m.pendBapa, 'Pend Ibu': m.pendIbu, 'No Tel Penjaga': m.telBapa, 'No Tel Penjaga 2': m.telIbu,
      'Nama Bapa': m.namaBapa, 'Nama Ibu': m.namaIbu };
    const row = ikutKp[m.kp];
    if (!row) { baru.push(barisBaru_(d, obj)); ikutKp[m.kp] = { r: [], baris: 0 }; return; }
    if (!row.baris) return;     // No KP berulang dalam APDM
    const isi = {};
    Object.keys(obj).forEach(k => { if (k !== 'No KP' && obj[k] !== '' && teks_(n_(d, row, k)) === '') isi[k] = obj[k]; });
    if (normKelas_(n_(d, row, 'Kelas')) !== normKelas_(m.kelas)) isi['Kelas'] = m.kelas;
    if (Object.keys(isi).length) { tulisBaris_(d, SH_MURID, row.baris, [barisBaru_(d, isi, row.r)]); kemas++; }
  });
  tambahBaris_(d, SH_MURID, baru);
  const tiada = d.rows.filter(row => !adaApdm[kp_(n_(d, row, 'No KP'))]).length;
  return { tambah: baru.length, kemas, tiada, jumlahApdm: calon.length };
}

/* ============================ API: mula, sedia ruang, segerak ============================ */

function sayaKlien_(saya) { return { emel: saya.emel, nama: saya.nama, admin: saya.admin }; }

/** Data penuh ruang guru semasa. Setiap API yang menulis memulangkan ini supaya antara muka sentiasa selari. */
function muat_(saya) {
  const r = RUANG_, t = tetapan_();
  const dm = baca_(SH_MURID);
  const murid = dm.rows.map(x => muridDariBaris_(dm, x)).filter(m => m.kp && m.nama);
  const ada = {};
  murid.forEach(m => { ada[m.kp] = 1; });
  const db = baca_(SH_BAYARAN);
  const semua = db.rows.map(x => bayaranDariBaris_(db, x)).filter(b => ada[b.kp]);
  const ds = baca_(SH_SURAT);
  const surat = ds.rows.map(x => suratDariBaris_(ds, x)).filter(x => ada[x.kp] && !x.dipadam);
  return {
    versi: VERSI, sedia: true, saya: sayaKlien_(saya), emelPelayan: emelPelayan_(),
    ruang: { id: r.id, kelas: r.kelas, emel: r.emel, dicipta: r.dicipta, kongsiGagal: r.kongsiGagal || [],
      ssUrl: pautanSs_(r.ss), folderUrl: pautanFolder_(r.folder) },
    tetapan: t, yuran: bacaYuran_(), murid,
    bayaran: semua.filter(b => !b.dipadam), sampah: semua.filter(b => b.dipadam), surat
  };
}

/** Panggilan pertama: data ruang guru, atau {sedia:false} + senarai kelas APDM jika guru belum pernah menggunakan Kelasku. */
function muatAwal() {
  const saya = wajibGuru_();
  const r = ruangSaya_(saya);
  if (!r) {
    const a = kelasApdm_();
    return { versi: VERSI, sedia: false, saya: sayaKlien_(saya), emelPelayan: emelPelayan_(), kelasApdm: a.kelas, ralatApdm: a.ralat };
  }
  RUANG_ = r;
  return muat_(saya);
}

/**
 * Kali pertama guru menggunakan Kelasku: cipta folder Drive dan Google Sheet guru itu, kongsi kepada semua emelnya,
 * dan segerak murid kelas yang dipilih. d = {kelas: [...]}. Selamat dipanggil dua kali (ruang sedia ada dipulangkan).
 */
function sediaRuang(d) {
  const saya = wajibGuru_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    let r = ruangSaya_(saya), hasil = null, amaran = '';
    if (!r) {
      const kelas = kelasSah_(d && d.kelas);
      const folder = folderAkar_().createFolder(String(saya.nama).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80));
      const ss = SpreadsheetApp.create('Kelasku — ' + saya.nama);
      try { ss.setSpreadsheetTimeZone(KL_TZ); } catch (e) {}
      DriveApp.getFileById(ss.getId()).moveTo(folder);
      r = { id: Utilities.getUuid().replace(/-/g, '').slice(0, 16), nama: saya.nama, emel: saya.semuaEmel.slice(),
        ss: ss.getId(), folder: folder.getId(), kelas, dicipta: masaKini_(), kongsiGagal: [] };
      RUANG_ = r; SS_ = ss;
      sediaTab_(ss);
      r.kongsiGagal = kongsi_(r, r.emel);
      tulisRuang_(r);
      const h = harta_();
      r.emel.forEach(e => h.setProperty(kunciEmel_(e), r.id));
      try { hasil = segerak_(); } catch (err) { amaran = 'Murid belum disegerak: ' + String((err && err.message) || err); }
      log_(saya, 'SEDIA_RUANG', null, 'Kelas ' + kelas.join(', ') + (hasil ? ' · ' + hasil.tambah + ' murid' : ''));
      SpreadsheetApp.flush();
    }
    RUANG_ = r;
    const out = muat_(saya);
    if (hasil) out.segerak = hasil;
    if (amaran) out.amaran = amaran;
    return out;
  } finally {
    lock.releaseLock();
  }
}

function segerakMurid() {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const hasil = segerak_();
    if (hasil.tambah || hasil.kemas) log_(g, 'SEGERAK_APDM', null, hasil.tambah + ' murid baharu, ' + hasil.kemas + ' dikemas kini');
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.segerak = hasil;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Tukar kelas guru (cth tahun baharu atau tersalah pilih) lalu segerak murid kelas itu. Murid kelas lama tidak dipadam. */
function tukarKelas(senarai) {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const kelas = kelasSah_(senarai), asal = RUANG_.kelas.join(', ');
    RUANG_.kelas = kelas;
    tulisRuang_(RUANG_);
    let hasil = null, amaran = '';
    try { hasil = segerak_(); } catch (err) { amaran = 'Murid belum disegerak: ' + String((err && err.message) || err); }
    log_(g, 'TUKAR_KELAS', null, asal + ' → ' + kelas.join(', '));
    SpreadsheetApp.flush();
    const out = muat_(g);
    if (hasil) out.segerak = hasil;
    if (amaran) out.amaran = amaran;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Senarai kelas APDM untuk skrin Tukar kelas: {kelas: [{nama, bil}], ralat}. */
function senaraiKelas() {
  wajibGuru_();
  return kelasApdm_();
}

/** Admin MyKUSESS: senarai semua ruang guru (untuk sokongan). */
function senaraiRuang() {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS.');
  const semua = harta_().getProperties(), out = [];
  Object.keys(semua).forEach(k => {
    if (k.indexOf('KL_R_') !== 0) return;
    try {
      const r = JSON.parse(semua[k]);
      out.push({ id: r.id, nama: r.nama, emel: r.emel, kelas: r.kelas, dicipta: r.dicipta, kongsiGagal: r.kongsiGagal || [],
        ssUrl: pautanSs_(r.ss), folderUrl: pautanFolder_(r.folder) });
    } catch (e) {}
  });
  return out.sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
}

/* ============================ Baris → objek ============================ */

function muridDariBaris_(d, row) {
  return {
    kp: kp_(n_(d, row, 'No KP')),
    nama: teks_(n_(d, row, 'Nama')),
    kelas: teks_(n_(d, row, 'Kelas')),
    jantina: teks_(n_(d, row, 'Jantina')).toUpperCase().charAt(0),
    rumah: teks_(n_(d, row, 'Rumah')),
    suntikan: yt_(n_(d, row, 'Kebenaran Suntikan')),
    photo: yt_(n_(d, row, 'Kebenaran Photo')),
    pendBapa: num_(n_(d, row, 'Pend Bapa')),
    pendIbu: num_(n_(d, row, 'Pend Ibu')),
    kadarManual: num_(n_(d, row, 'Kadar Harian')),
    penaja: teks_(n_(d, row, 'Penaja')),
    ditaja: senaraiKod_(n_(d, row, 'Yuran Ditaja')),
    tel: telBersih_(n_(d, row, 'No Tel Penjaga')),
    tel2: telBersih_(n_(d, row, 'No Tel Penjaga 2')),
    namaBapa: teks_(n_(d, row, 'Nama Bapa')),
    namaIbu: teks_(n_(d, row, 'Nama Ibu')),
    ambilan: teks_(n_(d, row, 'Ambilan')),
    hariManual: num_(n_(d, row, 'Bil Hari Manual')),
    catatan: teks_(n_(d, row, 'Catatan'))
  };
}

function cariMurid_(kp) {
  const d = baca_(SH_MURID);
  const row = d.rows.find(r => kp_(n_(d, r, 'No KP')) === kp);
  return row ? { d, row, m: muridDariBaris_(d, row) } : null;
}

function idBaru_(awalan) {
  return awalan + Utilities.formatDate(new Date(), KL_TZ, 'yyMMddHHmmss') + ('00' + Math.floor(Math.random() * 1000)).slice(-3);
}

/* ============================ Lampiran (folder Drive guru) ============================ */

function subFolder_(nama) {
  const f = DriveApp.getFolderById(RUANG_.folder);
  const it = f.getFoldersByName(nama);
  return it.hasNext() ? it.next() : f.createFolder(nama);
}

/** Jenis fail daripada bait sebenar (bukan daripada nama atau jenis yang dihantar): PDF, JPEG atau PNG sahaja. */
function jenisFail_(bait) {
  const b = i => bait[i] & 255;
  if (bait.length > 4 && b(0) === 0x25 && b(1) === 0x50 && b(2) === 0x44 && b(3) === 0x46) return { mime: 'application/pdf', ext: '.pdf' };
  if (bait.length > 3 && b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF) return { mime: 'image/jpeg', ext: '.jpg' };
  if (bait.length > 8 && b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4E && b(3) === 0x47) return { mime: 'image/png', ext: '.png' };
  throw new Error('Lampiran mesti gambar (JPG / PNG) atau PDF.');
}

/** Simpan satu lampiran dalam subfolder ruang guru. Pulangkan {id, mime, nama, url}. */
function simpanFail_(sub, namaAsas, b64) {
  b64 = String(b64 || '');
  if (b64.length > KL_MAKS_FAIL_B64) throw new Error('Fail terlalu besar (had 5 MB setiap fail).');
  let bait;
  try { bait = Utilities.base64Decode(b64); } catch (e) { throw new Error('Lampiran rosak. Pilih semula fail itu.'); }
  const j = jenisFail_(bait);
  const nama = (String(namaAsas).replace(/[\\/:*?"<>|]/g, '').slice(0, 120) + j.ext);
  const fail = subFolder_(sub).createFile(Utilities.newBlob(bait, j.mime, nama));
  return { id: fail.getId(), mime: j.mime, nama, url: pautanFail_(fail.getId()) };
}

/** Benar jika fail berada di dalam folder ruang guru semasa (terus atau dalam subfoldernya). */
function dalamRuang_(fail) {
  let it = fail.getParents();
  for (let aras = 0; aras < 3 && it.hasNext(); aras++) {
    const induk = it.next();
    if (induk.getId() === RUANG_.folder) return true;
    it = induk.getParents();
  }
  return false;
}

/** Buang lampiran: data dalam tab ResitData (rekod lama) dan fail Drive jika ia berada dalam folder ruang guru ini. */
function buangFail_(id) {
  if (!id) return;
  const d = baca_(SH_RESIT);
  padamBaris_(d.s, d.rows.filter(r => teks_(n_(d, r, 'Resit ID')) === id).map(r => r.baris));
  try {
    const fail = DriveApp.getFileById(id);
    if (dalamRuang_(fail)) fail.setTrashed(true);
  } catch (e) { console.warn('Lampiran ' + id + ' tidak dibuang dari Drive: ' + e); }
}

/**
 * Papar lampiran dalam app. Hanya lampiran yang dirujuk dalam tab Bayaran / Surat guru ini DAN (bagi fail Drive)
 * berada dalam folder ruang guru ini boleh dibaca. Rekod lama dibaca daripada tab ResitData.
 */
function lihatLampiran(id) {
  akses_();
  id = teks_(id).replace(/[^-\w]/g, '');
  if (!id) return { ok: false };
  const db = baca_(SH_BAYARAN);
  let dirujuk = db.rows.some(r => teks_(n_(db, r, 'Resit ID')) === id);
  if (!dirujuk) {
    const ds = baca_(SH_SURAT);
    dirujuk = ds.rows.some(r => suratDariBaris_(ds, r).fail.some(f => f && f.id === id));
  }
  if (!dirujuk) return { ok: false };
  const data = bacaDataResit_(id);
  if (data) return { ok: true, url: data };
  try {
    const fail = DriveApp.getFileById(id);
    if (!dalamRuang_(fail)) return { ok: false, pautan: pautanFail_(id) };     // fail lama dalam Drive guru sendiri
    const blob = fail.getBlob(), bait = blob.getBytes();
    if (bait.length > KL_MAKS_PAPAR) return { ok: false, pautan: pautanFail_(id) };
    return { ok: true, url: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(bait) };
  } catch (e) {
    return { ok: false, pautan: pautanFail_(id) };
  }
}

/* ============================ Bayaran ============================ */

/**
 * d = { id?, kp, tarikh:'yyyy-MM-dd', rujukan, kaedah, bank, catatan, item:[{kod, amaun}], resit?:{b64}, buangResit? }
 * Satu bayaran (satu resit) boleh dibahagikan kepada beberapa yuran: satu baris bagi setiap yuran dengan ID yang sama.
 */
function simpanBayaran(d) {
  const g = akses_();
  d = d || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const cm = cariMurid_(kp_(d.kp));
    if (!cm) throw new Error('Murid tidak dijumpai.');
    const m = cm.m;
    const sahKod = {};
    bacaYuran_().forEach(y => { sahKod[y.kod] = 1; });
    const item = (d.item || []).map(x => ({ kod: teks_(x.kod).toUpperCase(), amaun: r2_(x.amaun) }))
      .filter(x => x.amaun > 0 && sahKod[x.kod]);
    if (!item.length) throw new Error('Masukkan sekurang-kurangnya satu amaun bayaran.');
    if (item.some(x => x.amaun > 100000)) throw new Error('Amaun bayaran terlalu besar.');
    const tarikh = keTarikh_(d.tarikh);

    const db = baca_(SH_BAYARAN);
    let resitId = '', resitUrl = '', lama = [];
    if (d.id) {
      lama = db.rows.filter(r => teks_(n_(db, r, 'ID')) === teks_(d.id));
      if (!lama.length) throw new Error('Rekod bayaran tidak dijumpai (mungkin telah dipadam).');
      if (teks_(n_(db, lama[0], 'Dipadam'))) throw new Error('Rekod ini berada dalam Sampah. Pulihkan dahulu sebelum mengedit.');
      if (kp_(n_(db, lama[0], 'No KP')) !== m.kp) throw new Error('Rekod bayaran bukan milik murid ini.');
      resitId = teks_(n_(db, lama[0], 'Resit ID'));
      resitUrl = teks_(n_(db, lama[0], 'Resit URL'));
    }
    if (d.resit && d.resit.b64) {
      const cop = Utilities.formatDate(new Date(), KL_TZ, 'yyyyMMdd_HHmmss');
      const f = simpanFail_('Resit', (m.kelas ? m.kelas + '_' : '') + m.nama + '_' + cop, d.resit.b64);
      if (resitId) buangFail_(resitId);
      resitId = f.id; resitUrl = f.url;
    } else if (d.buangResit && resitId) {
      buangFail_(resitId);
      resitId = ''; resitUrl = '';
    }
    const id = lama.length ? teks_(d.id) : idBaru_('B');
    const masa = new Date();
    const data = item.map(x => barisBaru_(db, {
      'ID': id, 'No KP': m.kp, 'Nama': m.nama, 'Kelas': m.kelas, 'Kod Yuran': x.kod, 'Amaun': x.amaun,
      'Tarikh Bayar': tarikh, 'No Rujukan': teks_(d.rujukan).slice(0, 80), 'Kaedah': teks_(d.kaedah).slice(0, 40),
      'Bank': teks_(d.bank).slice(0, 40), 'Resit ID': resitId, 'Resit URL': resitUrl,
      'Catatan': teks_(d.catatan).slice(0, 300), 'Direkod Oleh': oleh_(g), 'Masa Rekod': masa
    }));
    const sebelum = lama.length ? ringkasBayaran_(lama.map(r => bayaranDariBaris_(db, r))) : '';
    const dbBaru = lama.length ? (padamBaris_(db.s, lama.map(r => r.baris)), baca_(SH_BAYARAN)) : db;
    tambahBaris_(dbBaru, SH_BAYARAN, data);
    const selepas = ringkasBayaran_(item.map(x => ({ kod: x.kod, amaun: x.amaun, tarikh: d.tarikh, rujukan: teks_(d.rujukan), resitId })));
    if (lama.length) log_(g, 'UBAH_BAYARAN', m, id + ' · Sebelum: ' + sebelum + ' → Selepas: ' + selepas);
    else log_(g, 'TAMBAH_BAYARAN', m, id + ' · ' + selepas);
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.idSimpan = id;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Padam lembut: rekod dipindahkan ke Sampah dan boleh dipulihkan. Resit tidak dibuang. */
function padamBayaran(id) { return tandaPadam_(id, true); }
function pulihBayaran(id) { return tandaPadam_(id, false); }

function tandaPadam_(id, padam) {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const db = baca_(SH_BAYARAN);
    const rows = db.rows.filter(r => teks_(n_(db, r, 'ID')) === teks_(id));
    if (!rows.length) throw new Error('Rekod bayaran tidak dijumpai.');
    const sudah = !!teks_(n_(db, rows[0], 'Dipadam'));
    if (padam && sudah) throw new Error('Rekod ini sudah berada dalam Sampah.');
    if (!padam && !sudah) throw new Error('Rekod ini tidak berada dalam Sampah.');
    const nilai = padam ? { 'Dipadam': new Date(), 'Dipadam Oleh': oleh_(g) } : { 'Dipadam': '', 'Dipadam Oleh': '' };
    rows.forEach(r => tulisBaris_(db, SH_BAYARAN, r.baris, [barisBaru_(db, nilai, r.r)]));
    const b0 = bayaranDariBaris_(db, rows[0]);
    log_(g, padam ? 'PADAM_BAYARAN' : 'PULIH_BAYARAN', { kp: b0.kp, nama: teks_(n_(db, rows[0], 'Nama')) },
         teks_(id) + ' · ' + ringkasBayaran_(rows.map(r => bayaranDariBaris_(db, r))));
    SpreadsheetApp.flush();
    return muat_(g);
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Surat / MC ketidakhadiran ============================ */

function simpanSurat(d) {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const cm = cariMurid_(kp_(d.kp));
    if (!cm) throw new Error('Murid tidak dijumpai.');
    const m = cm.m;
    const mula = keTarikh_(d.mula);
    const akhir = keTarikh_(d.akhir || d.mula);
    if (akhir < mula) throw new Error('Tarikh akhir mesti selepas tarikh mula.');
    const ds = baca_(SH_SURAT);
    let row = null, fail = [];
    if (d.id) {
      row = ds.rows.find(r => teks_(n_(ds, r, 'ID')) === d.id);
      if (!row) throw new Error('Rekod surat tidak dijumpai.');
      fail = suratDariBaris_(ds, row).fail;
    }
    const buang = d.buang || [];
    fail.filter(f => buang.indexOf(f.id) >= 0).forEach(f => buangFail_(f.id));
    fail = fail.filter(f => buang.indexOf(f.id) < 0);
    const cop = Utilities.formatDate(mula, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
    const baharu = (d.fail || []).filter(f => f && f.b64);
    if (fail.length + baharu.length > KL_MAKS_FAIL_SURAT) throw new Error('Maksimum ' + KL_MAKS_FAIL_SURAT + ' fail bagi satu rekod surat.');
    baharu.forEach(f => {
      const nama = cop + '_' + m.nama + '_' + teks_(d.jenis || 'Surat').replace(/[^\w ]+/g, '').slice(0, 20) + '_' + (fail.length + 1);
      fail.push(simpanFail_('Surat', nama, f.b64));
    });
    const id = d.id || ('S' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyMMddHHmmss') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'));
    const obj = {
      'ID': id, 'No KP': m.kp, 'Nama': m.nama, 'Kelas': m.kelas, 'Tarikh Mula': mula, 'Tarikh Akhir': akhir,
      'Jenis': teks_(d.jenis).slice(0, 60), 'Catatan': teks_(d.catatan).slice(0, 1000), 'Fail': JSON.stringify(fail)
    };
    const ringkas = teks_(d.jenis) + ' · ' + d.mula + (d.akhir && d.akhir !== d.mula ? ' hingga ' + d.akhir : '') + ' · ' + fail.length + ' fail';
    if (row) {
      tulisBaris_(ds, SH_SURAT, row.baris, [barisBaru_(ds, obj, row.r)]);
      log_(g, 'UBAH_SURAT', m, id + ' · ' + ringkas);
    } else {
      obj['Direkod Oleh'] = oleh_(g); obj['Masa Rekod'] = new Date();
      tambahBaris_(ds, SH_SURAT, [barisBaru_(ds, obj)]);
      log_(g, 'TAMBAH_SURAT', m, id + ' · ' + ringkas);
    }
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.idSurat = id;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Padam lembut rekod surat (fail kekal dalam Drive untuk rujukan). */
function padamSurat(id) {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ds = baca_(SH_SURAT);
    const row = ds.rows.find(r => teks_(n_(ds, r, 'ID')) === teks_(id));
    if (!row) throw new Error('Rekod surat tidak dijumpai.');
    const x = suratDariBaris_(ds, row);
    tulisBaris_(ds, SH_SURAT, row.baris, [barisBaru_(ds, { 'Dipadam': new Date(), 'Dipadam Oleh': oleh_(g) }, row.r)]);
    log_(g, 'PADAM_SURAT', { kp: x.kp, nama: x.nama }, id + ' · ' + x.jenis + ' · ' + x.mula + (x.akhir !== x.mula ? ' hingga ' + x.akhir : ''));
    SpreadsheetApp.flush();
    return muat_(g);
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Murid ============================ */

function simpanMurid(m, kpAsal) {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const kp = kp_(m.kp), nama = teks_(m.nama).toUpperCase(), kelas = teks_(m.kelas);
    if (!nama) throw new Error('Nama murid diperlukan.');
    if (!kp) throw new Error('No. kad pengenalan diperlukan.');
    const d = baca_(SH_MURID);
    const cari = k => d.rows.find(r => kp_(n_(d, r, 'No KP')) === k);
    const row = kpAsal ? cari(kp_(kpAsal)) : null;
    if (kpAsal && !row) throw new Error('Rekod murid asal tidak dijumpai.');
    if (kp !== kp_(kpAsal) && cari(kp)) throw new Error('No. KP ' + kp + ' sudah wujud.');

    const obj = {
      'No KP': kp, 'Nama': nama, 'Kelas': kelas, 'Jantina': teks_(m.jantina).toUpperCase().charAt(0),
      'Rumah': teks_(m.rumah), 'Kebenaran Suntikan': yt_(m.suntikan), 'Kebenaran Photo': yt_(m.photo),
      'Pend Bapa': num_(m.pendBapa), 'Pend Ibu': num_(m.pendIbu), 'Kadar Harian': num_(m.kadarManual),
      'Penaja': teks_(m.penaja), 'Yuran Ditaja': (m.ditaja || []).join(','), 'No Tel Penjaga': teks_(m.tel), 'No Tel Penjaga 2': teks_(m.tel2),
      'Nama Bapa': teks_(m.namaBapa).toUpperCase(), 'Nama Ibu': teks_(m.namaIbu).toUpperCase(),
      'Ambilan': teks_(m.ambilan), 'Bil Hari Manual': num_(m.hariManual) > 0 ? Math.round(num_(m.hariManual)) : '',
      'Catatan': teks_(m.catatan).slice(0, 300)
    };
    if (row) {
      const ubah = Object.keys(obj).filter(k => String(n_(d, row, k) === '' ? '' : (k === 'No KP' ? kp_(n_(d, row, k)) : n_(d, row, k))) !== String(obj[k]))
        .map(k => /^Pend /.test(k) ? k + ' diubah' : k + ': ' + (teks_(n_(d, row, k)) || '-') + ' → ' + (obj[k] === '' ? '-' : obj[k]));
      tulisBaris_(d, SH_MURID, row.baris, [barisBaru_(d, obj, row.r)]);
      if (ubah.length) log_(g, 'UBAH_MURID', { kp, nama }, ubah.join('; '));
    } else {
      tambahBaris_(d, SH_MURID, [barisBaru_(d, obj)]);
      log_(g, 'TAMBAH_MURID', { kp, nama }, 'Kelas ' + kelas);
    }

    if (row) {   // kemas kini salinan nama/kelas/KP dalam tab Bayaran
      const db = baca_(SH_BAYARAN);
      db.rows.filter(r => kp_(n_(db, r, 'No KP')) === kp_(kpAsal)).forEach(r => {
        tulisBaris_(db, SH_BAYARAN, r.baris, [barisBaru_(db, { 'No KP': kp, 'Nama': nama, 'Kelas': kelas }, r.r)]);
      });
    }
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.kpSimpan = kp;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Padam murid. Murid yang ada rekod bayaran atau surat (termasuk dalam Sampah) tidak boleh dipadam. */
function padamMurid(kp) {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const cm = cariMurid_(kp_(kp));
    if (!cm) throw new Error('Murid tidak dijumpai.');
    const db = baca_(SH_BAYARAN);
    if (db.rows.some(r => kp_(n_(db, r, 'No KP')) === cm.m.kp)) throw new Error('Murid ini ada rekod bayaran. Rekod murid tidak boleh dipadam.');
    const ds = baca_(SH_SURAT);
    if (ds.rows.some(r => kp_(n_(ds, r, 'No KP')) === cm.m.kp)) throw new Error('Murid ini ada rekod surat. Rekod murid tidak boleh dipadam.');
    padamBaris_(cm.d.s, [cm.row.baris]);
    log_(g, 'PADAM_MURID', cm.m, 'Kelas ' + cm.m.kelas);
    SpreadsheetApp.flush();
    return muat_(g);
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Yuran & tetapan ============================ */

function simpanYuran(senarai) {
  const g = akses_();
  const kodSah = /^[A-Z0-9_]{2,20}$/;
  const lihat = {};
  const rows = (senarai || []).map((y, i) => {
    const kod = teks_(y.kod).toUpperCase();
    if (!kodSah.test(kod)) throw new Error('Kod yuran "' + kod + '" tidak sah (huruf besar, nombor, _ sahaja).');
    if (lihat[kod]) throw new Error('Kod yuran ' + kod + ' berulang.');
    lihat[kod] = 1;
    if (!teks_(y.nama)) throw new Error('Nama yuran bagi ' + kod + ' diperlukan.');
    const akaun = teks_(y.akaun).replace(/[^\d\- ]/g, '').trim();
    return [kod, teks_(y.nama), r2_(y.amaunL), r2_(y.amaunP), y.ikutKadar ? 'Y' : 'T',
            y.ikutKadar ? (Number(y.hari) || 0) : '', i + 1, y.aktif ? 'Y' : 'T',
            teks_(y.bank).slice(0, 60), akaun.slice(0, 30), teks_(y.namaAkaun).slice(0, 80)];
  });
  const db = baca_(SH_BAYARAN);
  const dipakai = {};
  db.rows.forEach(r => { dipakai[teks_(n_(db, r, 'Kod Yuran')).toUpperCase()] = 1; });
  bacaYuran_().forEach(y => {
    if (!lihat[y.kod] && dipakai[y.kod]) throw new Error('Yuran ' + y.kod + ' ada rekod bayaran — nyahaktifkan sahaja, jangan padam.');
  });
  const teksY = r => r[0] + ' (' + r[1] + '): ' + (r[4] === 'Y' ? 'kadar × ' + r[5] + ' hari' : 'L ' + r[2] + ' / P ' + r[3]) + (r[7] === 'Y' ? '' : ', tidak aktif') +
    (r[9] ? ', akaun ' + r[8] + ' ' + r[9] + (r[10] ? ' (' + r[10] + ')' : '') : '');
  const asal = {};
  bacaYuran_().forEach(y => { asal[y.kod] = teksY([y.kod, y.nama, y.amaunL, y.amaunP, y.ikutKadar ? 'Y' : 'T', y.hari, 0, y.aktif ? 'Y' : 'T', y.bank, y.akaun, y.namaAkaun]); });
  const ubah = rows.filter(r => asal[r[0]] !== teksY(r)).map(r => (asal[r[0]] ? 'Ubah ' : 'Tambah ') + teksY(r))
    .concat(Object.keys(asal).filter(k => !lihat[k]).map(k => 'Buang ' + k));
  const dy = baca_(SH_YURAN);
  const kunci = HDR.Yuran;
  if (dy.s.getLastRow() > 1) dy.s.getRange(2, 1, dy.s.getLastRow() - 1, dy.s.getLastColumn()).clearContent();
  if (rows.length) {
    const data = rows.map(r => { const o = {}; kunci.forEach((k, i) => { o[k] = r[i]; }); return barisBaru_(dy, o); });
    tulisBaris_(dy, SH_YURAN, 2, data);
  }
  if (ubah.length) log_(g, 'TETAPAN_YURAN', null, ubah.join('; '));
  return muat_(g);
}

function simpanTetapan(t) {
  const g = akses_();
  t = t || {};
  const nilai = {
    NAMA_SEKOLAH: teks_(t.namaSekolah).slice(0, 100) || NAMA_SEKOLAH, TAHUN: teks_(t.tahun).replace(/\D/g, '').slice(0, 4),
    HAD_PENDAPATAN: String(num_(t.had) || 0), KADAR_RENDAH: String(num_(t.kadarRendah) || 0), KADAR_BIASA: String(num_(t.kadarBiasa) || 0),
    ARAHAN_BAYARAN: teks_(t.arahan).slice(0, 500)
  };
  if (!/^20\d\d$/.test(nilai.TAHUN)) throw new Error('Tahun tidak sah.');
  const d = baca_(SH_TETAPAN);
  const ubahT = [];
  Object.keys(nilai).forEach(k => {
    const row = d.rows.find(r => teks_(n_(d, r, 'Kunci')) === k);
    const asal = row ? teks_(n_(d, row, 'Nilai')) : '';
    if (asal === nilai[k]) return;
    ubahT.push(k + ': ' + (asal || '-') + ' → ' + nilai[k]);
    if (row) d.s.getRange(row.baris, d.idx['Nilai'] + 1).setNumberFormat('@').setValue(selamat_(nilai[k]));
    else {
      const lalai = TETAPAN_LALAI.find(r => r[0] === k);
      tambahBaris_(d, SH_TETAPAN, [barisBaru_(d, { 'Kunci': k, 'Nilai': nilai[k], 'Keterangan': lalai ? lalai[2] : '' })]);
    }
  });
  if (ubahT.length) log_(g, 'TETAPAN_UMUM', null, ubahT.join('; '));
  SpreadsheetApp.flush();
  return muat_(g);
}

/* ============================ Import rekod Kelasku lama ============================ */
/*
 * Guru yang pernah menggunakan Kelasku lama (Apps Script) membawa rekodnya masuk:
 *   1. Guru mengongsi Google Sheet Kelasku lamanya kepada emel akaun deploy (Viewer memadai).
 *   2. semakLama(pautan) memaparkan kelas dan bilangan rekod; importLama(pautan, kelas) menyalinnya.
 * Import boleh diulang tanpa menghasilkan pendua (murid ikut No KP, bayaran ikut ID + kod yuran, surat ikut ID,
 * lampiran ikut ID + bahagian). Sheet lama tidak diubah.
 */

/** Buka Sheet Kelasku lama. Guru mesti pemilik / editor / pembaca Sheet itu, dan ia bukan ruang guru lain. */
function bukaLama_(url, saya) {
  const m = /[-\w]{25,}/.exec(teks_(url));
  if (!m) throw new Error('Pautan Google Sheet Kelasku lama tidak sah.');
  const id = m[0];
  if (id === KL_INDUK_ID) throw new Error('Itu Sheet KusessApp, bukan Sheet Kelasku lama.');
  if (id === RUANG_.ss) throw new Error('Itu Sheet Kelasku baharu anda sendiri. Tampal pautan Sheet Kelasku LAMA.');
  const semua = harta_().getProperties();
  const ruangLain = Object.keys(semua).some(k => {
    if (k.indexOf('KL_R_') !== 0) return false;
    try { return JSON.parse(semua[k]).ss === id; } catch (e) { return false; }
  });
  if (ruangLain) throw new Error('AKSES_DITOLAK: Sheet itu ialah ruang Kelasku guru lain.');
  let ss;
  try { ss = SpreadsheetApp.openById(id); }
  catch (e) {
    throw new Error('TIADA_KONGSI: Sheet itu belum dikongsi kepada ' + emelPelayan_() +
      '. Buka Sheet Kelasku lama, tekan Share, tambah emel itu sebagai Viewer, kemudian cuba lagi.');
  }
  if (!ss.getSheetByName(SH_MURID) || !ss.getSheetByName(SH_BAYARAN)) throw new Error('Sheet itu bukan Sheet Kelasku (tab Murid / Bayaran tiada).');
  if (!saya.admin) {
    let kenal = [], tersorok = false;
    try {
      const fail = DriveApp.getFileById(id), orang = [].concat(fail.getEditors(), fail.getViewers());
      const pemilik = fail.getOwner();
      if (pemilik) orang.push(pemilik);
      orang.forEach(o => { const e = kecil_(o.getEmail()); if (e) kenal.push(e); else tersorok = true; });
    } catch (e) { tersorok = true; }
    if (!saya.semuaEmel.some(e => kenal.indexOf(e) >= 0) && !tersorok) {
      throw new Error('AKSES_DITOLAK: Akaun anda tiada akses kepada Sheet itu. Hanya Sheet Kelasku lama anda sendiri boleh diimport.');
    }
  }
  return ss;
}

/** Baca satu tab Sheet lama ikut tajuk lajur: {s, idx, rows: [[...]]}. */
function bacaLama_(ss, nama) {
  const s = ss.getSheetByName(nama);
  if (!s) return { s: null, idx: {}, rows: [] };
  const v = s.getDataRange().getValues();
  const idx = {};
  (v.shift() || []).forEach((h, i) => { idx[String(h).trim()] = i; });
  return { s, idx, rows: v.filter(r => r.some(c => c !== '')) };
}
function nl_(d, r, h) { const i = d.idx[h]; return i == null ? '' : r[i]; }

/** Ringkasan Sheet lama sebelum import: {nama, kelas: [{nama, bil, bayaran}], bayaran, surat, sayaKelas}. */
function semakLama(url) {
  const g = akses_();
  const lama = bukaLama_(url, g);
  const sm = bacaLama_(lama, SH_MURID), kelasKp = {}, bil = {}, bilBayar = {};
  sm.rows.forEach(r => {
    const kp = kp_(nl_(sm, r, 'No KP')), kelas = teks_(nl_(sm, r, 'Kelas'));
    if (!kp || !teks_(nl_(sm, r, 'Nama'))) return;
    kelasKp[kp] = kelas;
    bil[kelas] = (bil[kelas] || 0) + 1;
  });
  const sb = bacaLama_(lama, SH_BAYARAN), idBayar = {};
  sb.rows.forEach(r => {
    const kelas = kelasKp[kp_(nl_(sb, r, 'No KP'))], id = teks_(nl_(sb, r, 'ID'));
    if (kelas === undefined || !id || idBayar[id]) return;
    idBayar[id] = 1;
    bilBayar[kelas] = (bilBayar[kelas] || 0) + 1;
  });
  const sr = bacaLama_(lama, SH_SURAT);
  const mahu = {};
  RUANG_.kelas.forEach(k => { mahu[normKelas_(k)] = 1; });
  return {
    nama: lama.getName(),
    kelas: Object.keys(bil).sort().map(k => ({ nama: k, bil: bil[k], bayaran: bilBayar[k] || 0, saya: !!mahu[normKelas_(k)] })),
    bayaran: Object.keys(idBayar).length,
    surat: sr.rows.filter(r => kelasKp[kp_(nl_(sr, r, 'No KP'))] !== undefined).length
  };
}

/**
 * Salin rekod Kelasku lama ke ruang guru ini bagi kelas yang dipilih. Nilai lama yang berisi mengatasi nilai sedia ada
 * (rekod lama ialah rekod sebenar guru). Pulangkan data penuh + hasilImport.
 */
function importLama(url, kelasPilih) {
  const g = akses_();
  const t0 = Date.now();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const lama = bukaLama_(url, g);
    const mahu = {};
    (Array.isArray(kelasPilih) ? kelasPilih : []).forEach(k => { const n = normKelas_(k); if (n) mahu[n] = 1; });
    if (!Object.keys(mahu).length) throw new Error('Pilih sekurang-kurangnya satu kelas untuk diimport.');
    const hasil = { murid: 0, muridKemas: 0, yuran: 0, bayaran: 0, surat: 0, lampiran: 0, lampiranTertinggal: 0 };

    /* Murid: ikut No KP */
    const sm = bacaLama_(lama, SH_MURID), d = baca_(SH_MURID), ikutKp = {}, kpMasuk = {}, kelasMasuk = {}, muridBaru = [];
    d.rows.forEach(row => { ikutKp[kp_(n_(d, row, 'No KP'))] = row; });
    sm.rows.forEach(r => {
      const kp = kp_(nl_(sm, r, 'No KP')), kelas = teks_(nl_(sm, r, 'Kelas'));
      if (!kp || !teks_(nl_(sm, r, 'Nama')) || !mahu[normKelas_(kelas)] || kpMasuk[kp]) return;
      kpMasuk[kp] = 1; kelasMasuk[kelas] = 1;
      const obj = {};
      HDR.Murid.forEach(h => {
        if (h === 'Penyata ID' || h === 'Peringatan Terakhir') return;     // penyata dan peringatan milik sistem lama
        const v = h === 'No KP' ? kp : nl_(sm, r, h);
        if (v !== '' && v != null) obj[h] = v;
      });
      const row = ikutKp[kp];
      if (row) { tulisBaris_(d, SH_MURID, row.baris, [barisBaru_(d, obj, row.r)]); hasil.muridKemas++; }
      else { muridBaru.push(barisBaru_(d, obj)); hasil.murid++; }
    });
    if (!Object.keys(kpMasuk).length) throw new Error('Tiada murid bagi kelas yang dipilih dalam Sheet lama.');
    tambahBaris_(d, SH_MURID, muridBaru);

    /* Yuran: ikut Kod (yuran lama menggantikan yang sama kodnya; kod lain dikekalkan) */
    const sy = bacaLama_(lama, SH_YURAN), dy = baca_(SH_YURAN), kodLama = {}, yuranBaru = [];
    sy.rows.forEach(r => {
      const kod = teks_(nl_(sy, r, 'Kod')).toUpperCase();
      if (!kod || kodLama[kod]) return;
      kodLama[kod] = 1;
      const obj = {};
      HDR.Yuran.forEach(h => { obj[h] = h === 'Kod' ? kod : nl_(sy, r, h); });
      yuranBaru.push(barisBaru_(dy, obj));
    });
    if (yuranBaru.length) {
      dy.rows.forEach(row => { if (!kodLama[teks_(n_(dy, row, 'Kod')).toUpperCase()]) yuranBaru.push(row.r.slice(0, dy.hdr.length)); });
      if (dy.s.getLastRow() > 1) dy.s.getRange(2, 1, dy.s.getLastRow() - 1, dy.s.getLastColumn()).clearContent();
      tulisBaris_(dy, SH_YURAN, 2, yuranBaru);
      hasil.yuran = Object.keys(kodLama).length;
    }

    /* Tetapan: nilai lama mengatasi */
    const st = bacaLama_(lama, SH_TETAPAN), dt = baca_(SH_TETAPAN);
    st.rows.forEach(r => {
      const k = teks_(nl_(st, r, 'Kunci')), v = teks_(nl_(st, r, 'Nilai'));
      if (!/^[A-Z_]{2,30}$/.test(k) || !v || k === 'NAMA_SEKOLAH') return;
      const row = dt.rows.find(x => teks_(n_(dt, x, 'Kunci')) === k);
      if (row) dt.s.getRange(row.baris, dt.idx['Nilai'] + 1).setNumberFormat('@').setValue(selamat_(v));
      else {
        const b = dt.s.getLastRow() + 1;
        dt.s.getRange(b, 1, 1, 3).setNumberFormat('@').setValues([[k, v, teks_(nl_(st, r, 'Keterangan'))].map(selamat_)]);
      }
    });

    /* Bayaran: ikut ID + kod yuran */
    const perluLampiran = {};
    const sb = bacaLama_(lama, SH_BAYARAN), db = baca_(SH_BAYARAN), adaBayar = {}, bayarBaru = [], idBayar = {};
    db.rows.forEach(row => { adaBayar[teks_(n_(db, row, 'ID')) + '|' + teks_(n_(db, row, 'Kod Yuran')).toUpperCase()] = 1; });
    sb.rows.forEach(r => {
      const id = teks_(nl_(sb, r, 'ID')), kp = kp_(nl_(sb, r, 'No KP')), kod = teks_(nl_(sb, r, 'Kod Yuran')).toUpperCase();
      if (!id || !kpMasuk[kp]) return;
      const resit = teks_(nl_(sb, r, 'Resit ID'));
      if (resit) perluLampiran[resit] = 1;
      if (adaBayar[id + '|' + kod]) return;
      adaBayar[id + '|' + kod] = 1;
      const obj = {};
      HDR.Bayaran.forEach(h => { obj[h] = h === 'No KP' ? kp : h === 'Kod Yuran' ? kod : nl_(sb, r, h); });
      bayarBaru.push(barisBaru_(db, obj));
      idBayar[id] = 1;
    });
    tambahBaris_(db, SH_BAYARAN, bayarBaru);
    hasil.bayaran = Object.keys(idBayar).length;

    /* Surat: ikut ID */
    const sr = bacaLama_(lama, SH_SURAT), ds = baca_(SH_SURAT), adaSurat = {}, suratBaru = [];
    ds.rows.forEach(row => { adaSurat[teks_(n_(ds, row, 'ID'))] = 1; });
    sr.rows.forEach(r => {
      const id = teks_(nl_(sr, r, 'ID')), kp = kp_(nl_(sr, r, 'No KP'));
      if (!id || !kpMasuk[kp]) return;
      try { JSON.parse(teks_(nl_(sr, r, 'Fail')) || '[]').forEach(f => { if (f && f.id) perluLampiran[f.id] = 1; }); } catch (e) {}
      if (adaSurat[id]) return;
      adaSurat[id] = 1;
      const obj = {};
      HDR.Surat.forEach(h => { obj[h] = h === 'No KP' ? kp : nl_(sr, r, h); });
      suratBaru.push(barisBaru_(ds, obj));
    });
    tambahBaris_(ds, SH_SURAT, suratBaru);
    hasil.surat = suratBaru.length;

    /* Lampiran (tab ResitData): hanya ID yang dirujuk; dibaca dan ditulis berkelompok; berhenti jika masa hampir tamat */
    const sResit = lama.getSheetByName(SH_RESIT);
    if (sResit && sResit.getLastRow() > 1 && Object.keys(perluLampiran).length) {
      const kepala = sResit.getRange(1, 1, 1, Math.max(1, sResit.getLastColumn())).getValues()[0].map(h => String(h).trim());
      const cId = kepala.indexOf('Resit ID'), cBhg = kepala.indexOf('Bahagian'), cData = kepala.indexOf('Data');
      if (cId >= 0 && cBhg >= 0 && cData >= 0) {
        const n = sResit.getLastRow() - 1;
        const idLajur = sResit.getRange(2, cId + 1, n, 1).getValues(), bhgLajur = sResit.getRange(2, cBhg + 1, n, 1).getValues();
        const dr = baca_(SH_RESIT), adaResit = {};
        dr.rows.forEach(row => { adaResit[teks_(n_(dr, row, 'Resit ID')) + '|' + Number(n_(dr, row, 'Bahagian'))] = 1; });
        const perlu = [];
        for (let i = 0; i < n; i++) {
          const id = teks_(idLajur[i][0]);
          if (id && perluLampiran[id] && !adaResit[id + '|' + Number(bhgLajur[i][0])]) perlu.push(i);
        }
        const idDisalin = {};
        let k = 0;
        while (k < perlu.length) {
          if (Date.now() - t0 > KL_MASA_IMPORT) break;
          let akhir = k;     // kelompok baris berturutan dalam Sheet lama (maksimum 20)
          while (akhir + 1 < perlu.length && akhir - k < 19 && perlu[akhir + 1] === perlu[akhir] + 1) akhir++;
          const data = sResit.getRange(perlu[k] + 2, cData + 1, akhir - k + 1, 1).getValues();
          const baris = [];
          for (let j = k; j <= akhir; j++) {
            const id = teks_(idLajur[perlu[j]][0]);
            baris.push(barisBaru_(dr, { 'Resit ID': id, 'Bahagian': Number(bhgLajur[perlu[j]][0]), 'Data': String(data[j - k][0]) }));
            idDisalin[id] = 1;
          }
          tambahBaris_(dr, SH_RESIT, baris);
          k = akhir + 1;
        }
        hasil.lampiran = Object.keys(idDisalin).length;
        hasil.lampiranTertinggal = perlu.length - k;
      }
    }

    /* Kelas yang diimport menjadi kelas guru (untuk segerak APDM seterusnya) */
    const kelasSedia = {};
    RUANG_.kelas.forEach(k => { kelasSedia[normKelas_(k)] = 1; });
    Object.keys(kelasMasuk).forEach(k => { if (!kelasSedia[normKelas_(k)] && RUANG_.kelas.length < 6) RUANG_.kelas.push(k); });
    tulisRuang_(RUANG_);
    log_(g, 'IMPORT_LAMA', null, lama.getName() + ' · ' + hasil.murid + ' murid baharu, ' + hasil.muridKemas + ' murid dikemas kini, ' +
      hasil.bayaran + ' bayaran, ' + hasil.surat + ' surat, ' + hasil.lampiran + ' lampiran');
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.hasilImport = hasil;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Log audit ============================ */

function oleh_(g) { return g.nama ? g.nama + ' <' + g.emel + '>' : g.emel; }

function ringkasBayaran_(senarai) {
  if (!senarai.length) return '-';
  const b = senarai[0];
  return senarai.map(x => x.kod + ' RM' + r2_(x.amaun).toFixed(2)).join(', ') +
    ' · ' + (b.tarikh || '') + (b.rujukan ? ' · Ruj ' + b.rujukan : '') + (b.resitId ? ' · ada resit' : '');
}

/** Tambah satu baris ke tab Log ruang guru. Tidak pernah menggagalkan operasi utama. */
function log_(g, tindakan, m, butiran) {
  try {
    const s = sh_(SH_LOG), b = s.getLastRow() + 1;
    s.getRange(b, 4).setNumberFormat('@');
    s.getRange(b, 1, 1, 6).setValues([[new Date(), oleh_(g), tindakan, m ? m.kp || '' : '', m ? m.nama || '' : '', String(butiran || '').slice(0, 2000)].map(selamat_)]);
  } catch (e) { console.error('Gagal tulis log: ' + e); }
}

/* ============================ Kiraan yuran (rujukan; antara muka mengira dengan formula yang sama) ============================ */

function kadar_(m, t) {
  if (m.kadarManual !== '') return Number(m.kadarManual);
  const j = (Number(m.pendBapa) || 0) + (Number(m.pendIbu) || 0);
  return j < t.had ? t.kadarRendah : t.kadarBiasa;
}
/** Bilangan hari bagi yuran ikut kadar: manual murid > ambilan murid > lalai yuran (Ambilan 1). */
function hari_(m, y, t) {
  if (Number(m.hariManual) > 0) return Number(m.hariManual);
  const a = m.ambilan ? (t.ambilan || []).find(x => x.id === m.ambilan) : null;
  return a && Number(a.hari) > 0 ? Number(a.hari) : (Number(y.hari) || 0);
}
function caj_(m, y, t) { return y.ikutKadar ? r2_(kadar_(m, t) * hari_(m, y, t)) : (m.jantina === 'P' ? y.amaunP : y.amaunL); }
function ditaja_(m, kod) { return !!m.penaja && (!m.ditaja.length || m.ditaja.indexOf(kod) >= 0); }

/* ============================ Ujian kebenaran (jalankan sekali dari editor Apps Script) ============================ */

/**
 * Jalankan fungsi ini SEKALI dari editor selepas clasp push supaya Google meminta kebenaran (Sheets, Drive, permintaan
 * luar). Ia juga mencipta folder akar "Kelasku MyKUSESS" dan menyemak tab UsersGuru dan APDM.
 */
function kelaskuUji() {
  const g = guru_();
  const akar = folderAkar_();
  let kelas = [], ralat = '';
  try { kelas = apdm_().kelas; } catch (e) { ralat = String((e && e.message) || e); }
  let drive = 'ok';
  try { Drive.Files.get(akar.getId(), { fields: 'id' }); } catch (e) { drive = 'Perkhidmatan Drive lanjutan tidak tersedia: ' + e; }
  try { UrlFetchApp.fetch('https://www.googleapis.com/robots.txt', { muteHttpExceptions: true }); } catch (e) {}
  const out = { versi: VERSI, akaun: emelPelayan_(), guru: g.nama.length, ralatGuru: g.ralat, folderAkar: pautanFolder_(akar.getId()),
    kelasApdm: kelas.map(k => k.nama + ' (' + k.bil + ')').join(', '), ralatApdm: ralat, drive,
    ruang: Object.keys(harta_().getProperties()).filter(k => k.indexOf('KL_R_') === 0).length };
  console.log(JSON.stringify(out, null, 2));
  return out;
}
