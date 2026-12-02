/**
 * Takwimku MyKUSESS — API takwim sekolah (Apps Script Web App)
 *
 * Antara muka Takwimku dihoskan di Firebase (https://mykusess.web.app/takwimku/). Takwim ini untuk SEMUA: guru, murid
 * dan ibu bapa melihatnya TANPA log masuk. Skrip ini ialah API JSON nipis ke Google Sheet TK_SPREADSHEET_ID (tab Takwim).
 *
 *   - Bacaan (muatAwal, senarai): terbuka; token ID Firebase tidak diperlukan.
 *   - Tulisan (simpan, padam): hanya PENTADBIR (emel dalam tetapan) dan admin MyKUSESS (TK_ADMIN_EMEL), dengan token ID
 *     Firebase yang disahkan dengan Google.
 *   - Tetapan (senarai pentadbir, paparan lalai, cuti automatik) dan segerak cuti: admin MyKUSESS sahaja.
 *
 * Lima kalendar: umum (cuti umum & cuti persekolahan), pentadbiran, akademik, hem, kokurikulum.
 * Kalendar Umum diisi secara automatik (segerak_): cuti umum Malaysia + Selangor daripada kalendar cuti Google (ICS) dan
 * cuti persekolahan Kumpulan B daripada Kalendar Akademik KPM (jadual TK_KPM, disalin daripada PDF rasmi).
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh EDIT Sheet ini. Jalankan takwimkuUji sekali dalam editor (kebenaran + tab + segerak).
 */

const VERSI = '1.3.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const TK_SPREADSHEET_ID = '1O2TY5aHpARGvOtQZpsvBmA4cLPZZuuxvUKQABAFw6_M';
const TK_TAB = 'Takwim';
const TK_TAB_DIPADAM = 'Takwim Dipadam';
/** Lajur tab Takwim (dicipta oleh skrip; dipadankan ikut tajuk, jadi susunan boleh diubah dan lajur lain boleh ditambah). */
const TK_KEPALA = ['ID', 'Kalendar', 'Tajuk', 'Tarikh Mula', 'Tarikh Akhir', 'Masa Mula', 'Masa Tamat', 'Tempat', 'Catatan', 'Sumber', 'Dikemas Kini Oleh', 'Dikemas Kini'];
const TK_KALENDAR = ['umum', 'pentadbiran', 'akademik', 'hem', 'kokurikulum'];     // pentadbiran ditambah pada v1.2.0

const TK_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const TK_URL = 'https://mykusess.web.app/takwimku/';
const TK_FIREBASE_PROJECT = 'mykusess';
const TK_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const TK_TZ = 'Asia/Kuala_Lumpur';

/** Kalendar cuti Malaysia Google (bahasa Melayu), format ICS. Bukan sumber kerajaan: tarikh perayaan Islam bertanda tentatif. */
const TK_ICS_URL = 'https://calendar.google.com/calendar/ical/ms.malaysia%23holiday%40group.v.calendar.google.com/public/basic.ics';
const TK_NEGERI = 'Selangor';
/**
 * Kalendar Akademik KPM, Kumpulan B (termasuk Selangor). Disalin daripada PDF rasmi:
 *   2026: moe.gov.my … /Takwim Persekolahan/Kalendar Akademik 2026.pdf (Lampiran A & C)
 *   2027: jpnselangor.moe.gov.my/takwim-persekolahan/kalendar-akademik-tahun-2027 (Lampiran B & C)
 * [kunci, tajuk, mula, akhir]. Tambah tahun baharu di sini apabila KPM mengumumkannya.
 */
const TK_KPM = [
  ['2026-mula', 'Hari pertama persekolahan sesi 2026', '2026-01-12', '2026-01-12'],
  ['2026-cuti-p1', 'Cuti Penggal 1', '2026-03-21', '2026-03-29'],
  ['2026-cuti-tengah', 'Cuti Pertengahan Tahun', '2026-05-23', '2026-06-07'],
  ['2026-cuti-p2', 'Cuti Penggal 2', '2026-08-29', '2026-09-06'],
  ['2026-cuti-akhir', 'Cuti Akhir Persekolahan', '2026-12-05', '2026-12-31'],
  ['2027-mula', 'Hari pertama persekolahan sesi 2027', '2027-01-04', '2027-01-04'],
  ['2027-tbc-1', 'Cuti perayaan tambahan KPM (Tahun Baharu Cina)', '2027-02-05', '2027-02-05'],
  ['2027-tbc-2', 'Cuti perayaan tambahan KPM (Tahun Baharu Cina)', '2027-02-09', '2027-02-12'],
  ['2027-cuti-p1', 'Cuti Penggal 1', '2027-03-06', '2027-03-14'],
  ['2027-korban', 'Cuti perayaan tambahan KPM (Hari Raya Korban)', '2027-05-18', '2027-05-19'],
  ['2027-wesak', 'Cuti perayaan tambahan KPM (Hari Wesak)', '2027-05-21', '2027-05-21'],
  ['2027-cuti-tengah', 'Cuti Pertengahan Tahun', '2027-05-22', '2027-06-06'],
  ['2027-cuti-p2', 'Cuti Penggal 2', '2027-08-28', '2027-09-05'],
  ['2027-deepavali-1', 'Cuti perayaan tambahan KPM (Hari Deepavali)', '2027-10-27', '2027-10-27'],
  ['2027-deepavali-2', 'Cuti perayaan tambahan KPM (Hari Deepavali)', '2027-10-29', '2027-10-29'],
  ['2027-cuti-akhir', 'Cuti Akhir Persekolahan', '2027-12-04', '2027-12-31']
];

const TK_MAKS = { tajuk: 120, tempat: 120, catatan: 1000, hari: 366, pentadbir: 60 };

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;      // {email, nama, exp} jika permintaan membawa token yang sah; null untuk orang awam
let SS_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const TK_API = { statistik, muatAwal, senarai, simpan, padam, simpanTetapan, segerak };
/** Fungsi yang tidak memerlukan log masuk (bacaan takwim). */
const TK_AWAM = { muatAwal: 1, senarai: 1 };

/** Permintaan: {fn, args: [...], idToken?} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; SESI_ = null;                    // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(TK_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    // token pilihan untuk bacaan (menentukan peranan); wajib untuk semua yang lain
    if (req.idToken || !TK_AWAM[fn]) SESI_ = sahToken_(req.idToken);
    const hasil = TK_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Takwimku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(TK_SPREADSHEET_ID);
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
  const kunci = 'tk_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== TK_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + TK_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + TK_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + TK_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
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

/* ============================ Utiliti, peranan & tetapan ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), TK_TZ, 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return masaKini_().slice(0, 10); }
function emelDalam_(teks) {
  return (String(teks == null ? '' : teks).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []).map(kecil_);
}

/** "yyyy-mm-dd" yang sah daripada teks sel ("2027-03-06", "6/3/2027", "06.03.2027") atau ''. */
function tarikh_(x) {
  const s = ruang_(x);
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), y, b, h;
  if (m) { y = +m[1]; b = +m[2]; h = +m[3]; }
  else if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s))) { h = +m[1]; b = +m[2]; y = +m[3]; }
  else return '';
  const d = new Date(Date.UTC(y, b - 1, h));
  if (y < 2000 || y > 2100 || d.getUTCMonth() !== b - 1 || d.getUTCDate() !== h) return '';
  return y + '-' + dua_(b) + '-' + dua_(h);
}
/** "HH:mm" (24 jam) daripada "8:05", "08:05:00", "2:30 PM", "2.30 ptg" atau ''. */
function masa_(x) {
  const s = kecil_(x), m = /^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(am|pm|pg|ptg|petang|pagi|malam|tgh)?/.exec(s);
  if (!m) return '';
  let j = +m[1];
  const mm = +m[2], t = m[3] || '';
  if (/^(pm|ptg|petang|malam|tgh)/.test(t) && j < 12) j += 12;
  if (/^(am|pg|pagi)/.test(t) && j === 12) j = 0;
  return j > 23 || mm > 59 ? '' : dua_(j) + ':' + dua_(mm);
}
function bezaHari_(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
/** Nilai sel sebagai teks biasa: awalan ' supaya Sheet tidak mentafsir formula (= + - @) atau menukar tarikh / masa. */
function nilaiSel_(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) || /^\d/.test(s) ? "'" + s : s;
}

/** Tetapan (Script Properties TK_TETAPAN): {pentadbir: [emel…], paparan: 'bulan' | 'minggu', autoCuti: boolean}. */
function tetapan_() {
  let s = null;
  try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty('TK_TETAPAN') || 'null'); } catch (e) {}
  s = s && typeof s === 'object' ? s : {};
  return {
    pentadbir: (Array.isArray(s.pentadbir) ? s.pentadbir : []).map(kecil_).filter((x, i, a) => x && a.indexOf(x) === i),
    paparan: s.paparan === 'minggu' ? 'minggu' : 'bulan',
    autoCuti: s.autoCuti !== false,
    dikemasKini: String(s.dikemasKini || ''), oleh: String(s.oleh || '')
  };
}
/** Peranan pemanggil: ADMIN (TK_ADMIN_EMEL), PENTADBIR (senarai dalam tetapan) atau AWAM (tanpa log masuk / akaun lain). */
function peranan_(t) {
  const e = SESI_ ? kecil_(SESI_.email) : '';
  if (e && TK_ADMIN_EMEL.map(kecil_).indexOf(e) >= 0) return 'ADMIN';
  if (e && (t || tetapan_()).pentadbir.indexOf(e) >= 0) return 'PENTADBIR';
  return 'AWAM';
}
function wajibPentadbir_(perbuatan) {
  if (!SESI_) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const p = peranan_();
  if (p === 'AWAM') throw new Error('TIADA_AKSES: Akaun ' + SESI_.email + ' bukan pentadbir Takwimku. Hanya pentadbir boleh ' + perbuatan + '.');
  return p;
}
function wajibAdmin_(perbuatan) {
  if (!SESI_) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  if (peranan_() !== 'ADMIN') throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh ' + perbuatan + '.');
}

/* ============================ Tab Takwim ============================ */

/**
 * Tab Takwim: {sh, lajur: {tajuk kecil: indeks}, lebar}. Dicipta jika tiada (Sheet yang baharu dan kosong: helaian
 * pertama yang kosong dinamakan semula). Lajur yang hilang ditambah di hujung; lajur lain tidak disentuh.
 */
function tab_(cipta) {
  const ss = ss_();
  let sh = ss.getSheetByName(TK_TAB);
  if (!sh) {
    if (!cipta) return null;
    const semua = ss.getSheets();
    sh = semua.length === 1 && semua[0].getLastRow() === 0 ? semua[0].setName(TK_TAB) : ss.insertSheet(TK_TAB);
  }
  let lebar = sh.getLastColumn();
  let kepala = lebar && sh.getLastRow() ? sh.getRange(1, 1, 1, lebar).getDisplayValues()[0].map(ruang_) : [];
  const tiada = TK_KEPALA.filter(h => kepala.map(kecil_).indexOf(kecil_(h)) < 0);
  if (tiada.length) {
    if (!cipta) return null;
    sh.getRange(1, kepala.length + 1, 1, tiada.length).setValues([tiada]).setFontWeight('bold');
    if (!kepala.length) sh.setFrozenRows(1);
    kepala = kepala.concat(tiada); lebar = kepala.length;
  }
  const lajur = {};
  kepala.forEach((h, i) => { if (h && lajur[kecil_(h)] === undefined) lajur[kecil_(h)] = i; });
  return { sh, lajur, lebar };
}
const TK_MEDAN = { id: 'ID', k: 'Kalendar', tajuk: 'Tajuk', mula: 'Tarikh Mula', akhir: 'Tarikh Akhir', masaMula: 'Masa Mula', masaTamat: 'Masa Tamat',
  tempat: 'Tempat', catatan: 'Catatan', sumber: 'Sumber' };

/**
 * Semua acara yang sah dalam tab: [{id, k, tajuk, mula, akhir, masaMula, masaTamat, tempat, catatan, auto, baris}].
 * Baris tanpa tajuk, tarikh atau kalendar yang dikenali dilangkau. Dicache 10 minit (dikosongkan apabila ditulis).
 */
function acaraSemua_(tanpaCache) {
  const cache = CacheService.getScriptCache();
  if (!tanpaCache) { try { const c = cache.get('tk_acara_v1'); if (c) return JSON.parse(c); } catch (e) {} }
  const t = tab_(false), out = [];
  if (t && t.sh.getLastRow() > 1) {
    const v = t.sh.getRange(2, 1, t.sh.getLastRow() - 1, t.lebar).getDisplayValues();
    const ambil = (r, m) => { const i = t.lajur[kecil_(TK_MEDAN[m])]; return i === undefined ? '' : String(r[i] == null ? '' : r[i]).trim(); };
    v.forEach((r, n) => {
      const k = kecil_(ambil(r, 'k')), tajuk = ruang_(ambil(r, 'tajuk')), mula = tarikh_(ambil(r, 'mula'));
      if (!tajuk || !mula || TK_KALENDAR.indexOf(k) < 0) return;
      let akhir = tarikh_(ambil(r, 'akhir')) || mula;
      if (akhir < mula) akhir = mula;
      const sumber = ambil(r, 'sumber');
      out.push({ id: ambil(r, 'id') || 'b' + (n + 2), k, tajuk, mula, akhir, masaMula: masa_(ambil(r, 'masaMula')), masaTamat: masa_(ambil(r, 'masaTamat')),
        tempat: ruang_(ambil(r, 'tempat')), catatan: ambil(r, 'catatan'), auto: /^auto:/.test(sumber) ? sumber.slice(5) : '', baris: n + 2 });
    });
  }
  out.sort((a, b) => (a.mula + (a.masaMula || '00:00') + a.tajuk < b.mula + (b.masaMula || '00:00') + b.tajuk ? -1 : 1));
  try { const s = JSON.stringify(out); if (s.length < 95000) cache.put('tk_acara_v1', s, 600); } catch (e) {}
  return out;
}
function lupaCache_() { try { CacheService.getScriptCache().remove('tk_acara_v1'); } catch (e) {} }
/** Acara untuk antara muka (tanpa nombor baris). `auto`: 'cuti' (cuti umum) | 'kpm' (cuti persekolahan) | ''. */
function keluar_(a) {
  return { id: a.id, k: a.k, tajuk: a.tajuk, mula: a.mula, akhir: a.akhir, masaMula: a.masaMula, masaTamat: a.masaTamat, tempat: a.tempat, catatan: a.catatan,
    auto: a.auto ? a.auto.split(':')[0] : '' };
}

/* ============================ API: bacaan (terbuka) ============================ */

/** Acara yang bertindih dengan [dari, hingga] (paling lama 800 hari). */
function senarai(dari, hingga) {
  const a = tarikh_(dari), b = tarikh_(hingga);
  if (!a || !b || b < a) throw new Error('Tempoh tidak sah.');
  if (bezaHari_(a, b) > 800) throw new Error('Tempoh terlalu panjang.');
  return { dari: a, hingga: b, acara: acaraSemua_().filter(x => x.akhir >= a && x.mula <= b).map(keluar_) };
}

/** Panggilan pertama: peranan pemanggil, tetapan paparan dan acara tahun semasa (atau tempoh yang diminta). */
function muatAwal(dari, hingga) {
  const t = tetapan_(), p = peranan_(t), hari = hariIni_(), y = hari.slice(0, 4);
  const s = senarai(tarikh_(dari) || y + '-01-01', tarikh_(hingga) || y + '-12-31');
  const out = { versi: VERSI, sekolah: NAMA_SEKOLAH, url: TK_URL, hariIni: hari, kini: masaKini_(), kalendar: TK_KALENDAR, paparan: t.paparan,
    peranan: p, emel: SESI_ ? SESI_.email : '', dari: s.dari, hingga: s.hingga, acara: s.acara };
  if (p === 'ADMIN') out.tetapan = Object.assign({ segerak: infoSegerak_() }, t);
  return out;
}

/* ============================ API: tulisan (pentadbir) ============================ */

function idBaharu_() { return 'tk' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }

/** Sahkan acara daripada antara muka → objek bersih, atau lempar ralat yang boleh dibaca pengguna. */
function sahAcara_(d) {
  d = d && typeof d === 'object' ? d : {};
  const k = kecil_(d.k), tajuk = ruang_(d.tajuk), mula = tarikh_(d.mula), akhir = tarikh_(d.akhir) || mula;
  if (TK_KALENDAR.indexOf(k) < 0) throw new Error('Pilih kalendar.');
  if (!tajuk) throw new Error('Isi tajuk aktiviti.');
  if (tajuk.length > TK_MAKS.tajuk) throw new Error('Tajuk terlalu panjang (maksimum ' + TK_MAKS.tajuk + ' aksara).');
  if (!mula) throw new Error('Tarikh mula tidak sah.');
  if (akhir < mula) throw new Error('Tarikh akhir tidak boleh lebih awal daripada tarikh mula.');
  if (bezaHari_(mula, akhir) >= TK_MAKS.hari) throw new Error('Aktiviti terlalu panjang (maksimum ' + TK_MAKS.hari + ' hari).');
  const masaMula = ruang_(d.masaMula) ? masa_(d.masaMula) : '', masaTamat = ruang_(d.masaTamat) ? masa_(d.masaTamat) : '';
  if (ruang_(d.masaMula) && !masaMula) throw new Error('Masa mula tidak sah.');
  if (ruang_(d.masaTamat) && !masaTamat) throw new Error('Masa tamat tidak sah.');
  if (masaTamat && !masaMula) throw new Error('Isi masa mula.');
  if (masaMula && masaTamat && mula === akhir && masaTamat <= masaMula) throw new Error('Masa tamat mesti selepas masa mula.');
  const tempat = ruang_(d.tempat), catatan = String(d.catatan == null ? '' : d.catatan).replace(/\r/g, '').trim();
  if (tempat.length > TK_MAKS.tempat) throw new Error('Tempat terlalu panjang.');
  if (catatan.length > TK_MAKS.catatan) throw new Error('Catatan terlalu panjang (maksimum ' + TK_MAKS.catatan + ' aksara).');
  return { k, tajuk, mula, akhir, masaMula, masaTamat, tempat, catatan };
}
/** Baris Sheet (lebar penuh) daripada acara; `asal` mengekalkan lajur lain pada baris sedia ada. */
function barisAcara_(t, a, asal) {
  const r = asal ? asal.slice() : new Array(t.lebar).fill('');
  const letak = (tajukLajur, nilai) => { const i = t.lajur[kecil_(tajukLajur)]; if (i !== undefined) r[i] = nilaiSel_(nilai); };
  Object.keys(TK_MEDAN).forEach(m => { if (a[m] !== undefined) letak(TK_MEDAN[m], a[m]); });
  letak('Dikemas Kini Oleh', a.oleh || ''); letak('Dikemas Kini', masaKini_());
  return r;
}
function barisIkutId_(t, id) {
  const i = t.lajur.id, n = t.sh.getLastRow() - 1;
  if (i === undefined || n < 1 || !id) return 0;
  const v = t.sh.getRange(2, i + 1, n, 1).getDisplayValues();
  for (let r = 0; r < n; r++) if (String(v[r][0]).trim() === id) return r + 2;
  return 0;
}

/**
 * PENTADBIR: tambah (tiada d.id) atau kemas kini (d.id) satu acara. Acara automatik yang diubah tidak lagi ditimpa oleh
 * segerak (Sumber menjadi "diubah:…"). → {ok, acara}
 */
function simpan(d) {
  wajibPentadbir_('menambah atau mengubah aktiviti');
  const a = sahAcara_(d), id = ruang_(d && d.id);
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tab_(true);
    a.oleh = SESI_.email;
    if (id) {
      const baris = barisIkutId_(t, id);
      if (!baris) throw new Error('Aktiviti ini tidak dijumpai (mungkin sudah dipadam). Muat semula takwim.');
      const asal = t.sh.getRange(baris, 1, 1, t.lebar).getDisplayValues()[0], sumber = String(asal[t.lajur.sumber] || '');
      a.id = id; a.sumber = /^auto:/.test(sumber) ? 'diubah:' + sumber.slice(5) : sumber;
      t.sh.getRange(baris, 1, 1, t.lebar).setValues([barisAcara_(t, a, asal.map(x => nilaiSel_(x)))]);
    } else {
      a.id = idBaharu_(); a.sumber = '';
      t.sh.getRange(t.sh.getLastRow() + 1, 1, 1, t.lebar).setValues([barisAcara_(t, a)]);
    }
    SpreadsheetApp.flush(); lupaCache_();
    return { ok: true, acara: keluar_(Object.assign({ auto: '' }, a)) };
  } finally {
    kunci.releaseLock();
  }
}

/** PENTADBIR: padam acara. Baris disalin ke tab TK_TAB_DIPADAM dahulu; acara automatik yang dipadam tidak ditambah semula. */
function padam(id) {
  wajibPentadbir_('memadam aktiviti');
  id = ruang_(id);
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tab_(false), baris = t ? barisIkutId_(t, id) : 0;
    if (!baris) throw new Error('Aktiviti ini tidak dijumpai (mungkin sudah dipadam). Muat semula takwim.');
    const asal = t.sh.getRange(baris, 1, 1, t.lebar).getDisplayValues()[0], data = {};
    Object.keys(t.lajur).forEach(h => { if (asal[t.lajur[h]] !== '') data[h] = asal[t.lajur[h]]; });
    const ss = ss_();
    let arkib = ss.getSheetByName(TK_TAB_DIPADAM);
    if (!arkib) {
      arkib = ss.insertSheet(TK_TAB_DIPADAM);
      arkib.getRange(1, 1, 1, 4).setValues([['Dipadam pada', 'Dipadam oleh', 'Tajuk', 'Data (JSON)']]).setFontWeight('bold');
      arkib.setFrozenRows(1);
    }
    arkib.getRange(arkib.getLastRow() + 1, 1, 1, 4).setValues([[masaKini_(), SESI_.email, nilaiSel_(asal[t.lajur.tajuk] || ''), "'" + JSON.stringify(data).slice(0, 45000)]]);
    const sumber = String(asal[t.lajur.sumber] || ''), m = /^(?:auto|diubah):(.+)$/.exec(sumber);
    if (m) lupaAuto_(m[1]);
    t.sh.deleteRow(baris);
    SpreadsheetApp.flush(); lupaCache_();
    return { ok: true, tajuk: String(asal[t.lajur.tajuk] || '') };
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ Tetapan (admin MyKUSESS) ============================ */

/** ADMIN: simpan {pentadbir: [emel…] | teks, paparan, autoCuti}. → tetapan baharu (+ maklumat segerak). */
function simpanTetapan(t) {
  wajibAdmin_('mengubah tetapan Takwimku');
  if (!t || typeof t !== 'object') throw new Error('Tetapan tidak sah.');
  const teks = Array.isArray(t.pentadbir) ? t.pentadbir.join('\n') : String(t.pentadbir || '');
  const bahagian = teks.split(/[\s,;]+/).map(kecil_).filter(Boolean), pentadbir = [];
  bahagian.forEach(x => {
    if (emelDalam_(x)[0] !== x) throw new Error('Alamat emel tidak sah: ' + x.slice(0, 80));
    if (pentadbir.indexOf(x) < 0) pentadbir.push(x);
  });
  if (pentadbir.length > TK_MAKS.pentadbir) throw new Error('Terlalu ramai pentadbir (maksimum ' + TK_MAKS.pentadbir + ').');
  const out = { pentadbir, paparan: t.paparan === 'minggu' ? 'minggu' : 'bulan', autoCuti: t.autoCuti !== false, dikemasKini: masaKini_(), oleh: SESI_.email };
  PropertiesService.getScriptProperties().setProperty('TK_TETAPAN', JSON.stringify(out));
  return Object.assign({ segerak: infoSegerak_() }, tetapan_());
}

/* ============================ Kalendar Umum automatik ============================ */

function infoSegerak_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('TK_SEGERAK') || 'null'); } catch (e) { return null; }
}
/** Kunci acara automatik yang dipadam oleh pentadbir (tidak ditambah semula oleh segerak). */
function autoDipadam_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('TK_AUTO_PADAM') || '[]') || []; } catch (e) { return []; }
}
function lupaAuto_(kunci) {
  const s = autoDipadam_();
  if (s.indexOf(kunci) < 0) s.push(kunci);
  PropertiesService.getScriptProperties().setProperty('TK_AUTO_PADAM', JSON.stringify(s.slice(-400)));
}

/**
 * Cuti umum daripada teks ICS kalendar cuti Malaysia Google: hanya "Cuti umum" seluruh negara dan yang menamakan
 * TK_NEGERI; perayaan (bukan cuti) dan cuti negeri lain dibuang. → [{kunci, tajuk, mula, akhir, catatan}]
 */
function cutiDaripadaIcs_(teks, dari, hingga) {
  const out = [], sudah = {};
  String(teks || '').replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).forEach(blok => {
    const m = {};
    blok.split('END:VEVENT')[0].split(/\r?\n/).forEach(b => { const i = b.indexOf(':'); if (i > 0) m[b.slice(0, i).split(';')[0]] = b.slice(i + 1); });
    const bersih = s => String(s || '').replace(/\\n/g, '\n').replace(/\\([,;\\])/g, '$1');
    const ket = bersih(m.DESCRIPTION).split('\n')[0].trim(), mula = /^(\d{4})(\d{2})(\d{2})$/.exec(m.DTSTART || ''), tamat = /^(\d{4})(\d{2})(\d{2})$/.exec(m.DTEND || '');
    if (!mula || !/^Cuti umum/i.test(ket)) return;
    if (/^Cuti umum di /i.test(ket) && ket.toLowerCase().indexOf(TK_NEGERI.toLowerCase()) < 0) return;
    const a = mula[1] + '-' + mula[2] + '-' + mula[3];
    let b = a;
    if (tamat) { const d = new Date(Date.UTC(+tamat[1], +tamat[2] - 1, +tamat[3] - 1)); b = d.toISOString().slice(0, 10); if (b < a) b = a; }
    if (b < dari || a > hingga) return;
    const tentatif = /tentatif/i.test(bersih(m.SUMMARY) + ' ' + bersih(m.DESCRIPTION));
    const tajuk = ruang_(bersih(m.SUMMARY).replace(/\s*\((cuti serantau|tentatif)\)/gi, '')) + (tentatif ? ' (tentatif)' : '');
    const kunci = 'cuti:' + a + ':' + kecil_(tajuk).replace(/[^a-z0-9]+/g, '-').slice(0, 50);
    if (!tajuk || sudah[kunci]) return;
    sudah[kunci] = 1;
    out.push({ kunci, tajuk, mula: a, akhir: b, catatan: (/^Cuti umum di /i.test(ket) ? 'Cuti umum negeri ' + TK_NEGERI + '.' : 'Cuti umum seluruh negara.') +
      (tentatif ? ' Tarikh tentatif dan mungkin berubah.' : '') });
  });
  return out;
}

/**
 * Isi / kemas kini acara automatik kalendar Umum: cuti umum (ICS) + cuti persekolahan KPM (TK_KPM), dari awal tahun ini
 * hingga hujung tahun hadapan. Acara dikenali melalui lajur Sumber ("auto:<kunci>"): yang berubah dikemas kini, yang
 * baharu ditambah, cuti umum akan datang yang hilang daripada sumber dibuang. Acara yang diubah ("diubah:…") atau
 * dipadam oleh pentadbir tidak disentuh. → {masa, tambah, kemas, buang, cuti, kpm, ralat}
 */
function segerak_(oleh) {
  const hari = hariIni_(), y = +hari.slice(0, 4), dari = y + '-01-01', hingga = (y + 1) + '-12-31';
  const hasil = { masa: masaKini_(), oleh: oleh || 'automatik', tambah: 0, kemas: 0, buang: 0, cuti: 0, kpm: 0, ralat: '' };
  let cuti = null;
  try {
    const r = UrlFetchApp.fetch(TK_ICS_URL, { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
    cuti = cutiDaripadaIcs_(r.getContentText(), dari, hingga);
    if (!cuti.length) throw new Error('tiada cuti dalam jawapan');
  } catch (e) { hasil.ralat = 'Cuti umum tidak dapat dibaca daripada kalendar Google: ' + String((e && e.message) || e).slice(0, 120); }
  const kpm = TK_KPM.filter(x => x[3] >= dari && x[2] <= hingga).map(x => ({ kunci: 'kpm:' + x[0], tajuk: x[1], mula: x[2], akhir: x[3],
    catatan: 'Kalendar Akademik KPM ' + x[0].slice(0, 4) + ', Kumpulan B (termasuk Selangor).' }));
  hasil.cuti = cuti ? cuti.length : 0; hasil.kpm = kpm.length;
  const sumber = (cuti || []).concat(kpm), dipadam = autoDipadam_();

  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tab_(true), n = t.sh.getLastRow() - 1, iS = t.lajur.sumber;
    const v = n > 0 ? t.sh.getRange(2, 1, n, t.lebar).getDisplayValues() : [];
    const ada = {}, diurus = {};
    v.forEach((r, i) => { const m = /^(auto|diubah):(.+)$/.exec(String(r[iS] || '').trim()); if (m) { diurus[m[2]] = 1; if (m[1] === 'auto') ada[m[2]] = i; } });
    const baharu = [], sah = {};
    sumber.forEach(s => {
      sah[s.kunci] = 1;
      const a = { k: 'umum', tajuk: s.tajuk, mula: s.mula, akhir: s.akhir, masaMula: '', masaTamat: '', tempat: '', catatan: s.catatan, sumber: 'auto:' + s.kunci, oleh: 'segerak' };
      if (ada[s.kunci] !== undefined) {
        const r = v[ada[s.kunci]], sama = ['tajuk', 'mula', 'akhir', 'catatan'].every(m => String(r[t.lajur[kecil_(TK_MEDAN[m])]] || '').trim() === a[m]);
        if (!sama) { a.id = String(r[t.lajur.id] || '').trim() || idBaharu_(); t.sh.getRange(ada[s.kunci] + 2, 1, 1, t.lebar).setValues([barisAcara_(t, a, r.map(x => nilaiSel_(x)))]); hasil.kemas++; }
      } else if (!diurus[s.kunci] && dipadam.indexOf(s.kunci) < 0) { a.id = idBaharu_(); baharu.push(barisAcara_(t, a)); }
    });
    // cuti umum AKAN DATANG yang tiada lagi dalam sumber (tarikh tentatif yang berubah): buang, dari bawah ke atas
    if (cuti) Object.keys(ada).filter(k => /^cuti:/.test(k) && !sah[k] && k.slice(5, 15) >= hari).map(k => ada[k]).sort((a, b) => b - a).forEach(i => { t.sh.deleteRow(i + 2); hasil.buang++; });
    if (baharu.length) { t.sh.getRange(t.sh.getLastRow() + 1, 1, baharu.length, t.lebar).setValues(baharu); hasil.tambah = baharu.length; }
    SpreadsheetApp.flush(); lupaCache_();
  } finally {
    kunci.releaseLock();
  }
  PropertiesService.getScriptProperties().setProperty('TK_SEGERAK', JSON.stringify(hasil));
  return hasil;
}

/** ADMIN: segerakkan cuti umum dan cuti persekolahan sekarang. */
function segerak() {
  wajibAdmin_('menyegerakkan cuti');
  return segerak_(SESI_.email);
}
/** Pencetus mingguan (dipasang oleh takwimkuUji): segerak jika admin tidak mematikan "cuti automatik". */
function takwimSegerak() {
  if (!tetapan_().autoCuti) return;
  segerak_('automatik');
}

/* ============================ Ujian (Run dari editor — juga meminta kebenaran) ============================ */

/** Jalankan sekali selepas deploy: memberi kebenaran, mencipta tab Takwim, mengisi cuti dan memasang pencetus mingguan. */
function takwimkuUji() {
  Logger.log('Sheet: %s', ss_().getName());
  const t = tab_(true);
  Logger.log('Tab %s: %s baris | lajur: %s', TK_TAB, Math.max(0, t.sh.getLastRow() - 1), Object.keys(t.lajur).join(' | '));
  const h = segerak_('takwimkuUji');
  Logger.log('Segerak cuti: %s cuti umum, %s cuti persekolahan KPM | ditambah %s, dikemas kini %s, dibuang %s%s', h.cuti, h.kpm, h.tambah, h.kemas, h.buang, h.ralat ? ' | RALAT: ' + h.ralat : '');
  const a = acaraSemua_(true);
  Logger.log('Acara dalam takwim: %s | akan datang: %s', a.length, a.filter(x => x.akhir >= hariIni_()).slice(0, 5).map(x => x.mula + ' ' + x.tajuk).join(' ; '));
  try {
    const ada = ScriptApp.getProjectTriggers().some(x => x.getHandlerFunction() === 'takwimSegerak');
    if (!ada) ScriptApp.newTrigger('takwimSegerak').timeBased().everyWeeks(1).onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(5).create();
    Logger.log('Pencetus mingguan takwimSegerak: %s', ada ? 'sudah ada' : 'dipasang (setiap Isnin, 5 pagi)');
  } catch (e) { Logger.log('Pencetus mingguan TIDAK dipasang: %s', e.message); }
  const tt = tetapan_();
  Logger.log('Pentadbir: %s | admin: %s', tt.pentadbir.length ? tt.pentadbir.join(', ') : 'tiada (tetapkan dalam app → Tetapan)', TK_ADMIN_EMEL.join(', '));
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + TK_FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: 'a.b.c' }), muteHttpExceptions: true
  }).getResponseCode();
  Logger.log('Semakan token Firebase: %s (400 = kunci API berfungsi)', kod);
}

/* ============================ Statistik penggunaan (portal MyKUSESS: Admin → Statistik) ============================
 * Bilangan kali app dibuka dan bilangan pengguna berlainan setiap hari, mengikut peranan. Disimpan dalam Script Properties
 * `ST_<yyyy-MM-dd>` = {b: {PERANAN: bil buka}, u: {PERANAN: bil pengguna}, s: {PERANAN: 'cincang cincang …'}}. `s` ialah cincangan pendek
 * (5 aksara) bagi tarikh + emel, hanya supaya pengguna yang sama tidak dikira dua kali pada hari itu; ia dibuang apabila hari bertukar.
 * Tiada emel, nama atau rekod disimpan. Kegagalan mengira tidak pernah menggagalkan panggilan asal (cuba-tangkap, kunci 800 ms). */
var ST_SIMPAN_HARI = 40;
function stTarikh_() { return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd'); }
/** Catat satu bukaan app oleh `emel` ('' = pelawat tanpa log masuk: dikira sebagai bukaan sahaja) dengan peranan itu. */
function stCatat_(peranan, emel) {
  try {
    var kunciSkrip = LockService.getScriptLock();
    if (!kunciSkrip.tryLock(800)) return;
    try {
      var p = PropertiesService.getScriptProperties(), hari = stTarikh_(), kunci = 'ST_' + hari;
      var r = String(peranan || 'LAIN').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 12) || 'LAIN', d = null;
      try { d = JSON.parse(p.getProperty(kunci) || 'null'); } catch (e) {}
      if (!d || !d.b) { d = { b: {}, u: {}, s: {} }; stKemas_(p, hari); }
      if (!d.u) d.u = {};
      if (!d.s) d.s = {};
      d.b[r] = (d.b[r] || 0) + 1;
      var e = String(emel || '').trim().toLowerCase();
      if (e) {
        var bait = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, hari + '|' + e), c = '';
        for (var i = 0; i < 3; i++) c += ('0' + (bait[i] & 255).toString(16)).slice(-2);
        c = c.slice(0, 5);
        var s = d.s[r] || '';
        if ((' ' + s + ' ').indexOf(' ' + c + ' ') < 0 && s.length < 7000) { d.s[r] = s ? s + ' ' + c : c; d.u[r] = (d.u[r] || 0) + 1; }
      }
      p.setProperty(kunci, JSON.stringify(d));
    } finally { kunciSkrip.releaseLock(); }
  } catch (e) {}
}
/** Hari baharu: buang cincangan hari-hari lepas (kiraan kekal) dan padam hari yang lebih lama daripada ST_SIMPAN_HARI. */
function stKemas_(p, hari) {
  var semua = p.getProperties(), had = new Date(Date.parse(hari + 'T00:00:00Z') - ST_SIMPAN_HARI * 86400000).toISOString().slice(0, 10);
  Object.keys(semua).forEach(function (k) {
    if (!/^ST_\d{4}-\d{2}-\d{2}$/.test(k) || k === 'ST_' + hari) return;
    if (k.slice(3) < had) { p.deleteProperty(k); return; }
    try { var d = JSON.parse(semua[k]); if (d && d.s) { delete d.s; p.setProperty(k, JSON.stringify(d)); } } catch (e) {}
  });
}
/** Kiraan yang disimpan → [{t: 'yyyy-MM-dd', buka: {PERANAN: n}, pengguna: {PERANAN: n}}], terbaharu dahulu. */
function stBaca_() {
  var semua = PropertiesService.getScriptProperties().getProperties(), out = [];
  Object.keys(semua).forEach(function (k) {
    if (!/^ST_\d{4}-\d{2}-\d{2}$/.test(k)) return;
    try { var d = JSON.parse(semua[k]); if (d && d.b) out.push({ t: k.slice(3), buka: d.b, pengguna: d.u || {} }); } catch (e) {}
  });
  return out.sort(function (a, b) { return a.t < b.t ? 1 : -1; });
}
/** Dipanggil oleh doPost selepas setiap panggilan yang berjaya: hanya `muatAwal` (app dibuka) yang dikira. */
function stPanggilan_(fn, hasil) {
  if (fn !== 'muatAwal' || !hasil) return;
  stCatat_(hasil.peranan, SESI_ ? SESI_.email : '');
}
/** ADMIN MyKUSESS: statistik penggunaan modul ini → {modul, versi, hariIni, hari: [{t, buka, pengguna}]}. */
function statistik() {
  if (!SESI_ || !SESI_.email || !(TK_ADMIN_EMEL.map(kecil_).indexOf(kecil_(SESI_.email)) >= 0)) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'takwimku', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
