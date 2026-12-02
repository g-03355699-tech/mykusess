/**
 * Statistik MyKUSESS — anggaran penggunaan Firestore portal untuk admin (Apps Script Web App)
 *
 * Portal MyKUSESS (https://mykusess.web.app) ialah satu-satunya pelanggan biasa Firestore projek Firebase `mykusess` (jubin, makluman dan
 * tetapan). Setiap kali portal dibuka, ia mengira dokumen yang dibaca, ditulis dan dipadamnya dan melaporkan bilangan itu ke sini
 * (`catat`, tanpa log masuk). Admin → Statistik membaca jumlah harian itu (`firestore`, admin sahaja) berbanding had percuma harian.
 *
 * MENGAPA ANGGARAN: angka rasmi disimpan oleh Google dalam Cloud Monitoring, tetapi API itu hanya boleh dipanggil oleh projek yang ada akaun
 * pengebilan (log pengguna, 3 Dis 2026: "This API method requires billing to be enabled"); projek `mykusess` berada pada pelan percuma
 * Spark. v1 skrip ini memanggil Cloud Monitoring dan tidak pernah berfungsi atas sebab itu. Angka rasmi: Firebase Console → Firestore → Usage.
 *
 * APA YANG DISIMPAN: bilangan sahaja, dalam Script Properties skrip ini. Tiada emel, nama, alamat IP atau kandungan dokumen.
 * Skrip ini tidak membuka Firestore, Google Sheet atau Drive.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 */

const VERSI = '2.0.0';
const ST_PROJEK = 'mykusess';                       // projek Firebase yang dianggarkan
const ST_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const ST_FIREBASE_PROJECT = 'mykusess';
const ST_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const ST_TZ = 'Asia/Kuala_Lumpur';
const ST_HARI = 31;                                 // tempoh yang dipaparkan
const ST_SIMPAN_HARI = 40;                          // jumlah harian yang lebih lama dipadam

/** Had percuma harian Firestore (pelan Spark). Kiraan had ditetapkan semula sekitar tengah malam waktu Pasifik (AS). */
const ST_HAD = { baca: 50000, tulis: 20000, padam: 20000 };
const ST_ZON_HAD = 'America/Los_Angeles';

/** Had satu laporan `catat`. Titik akhir itu terbuka (tanpa log masuk), jadi satu panggilan tidak boleh menambah lebih daripada ini.
 *  Satu bukaan portal membaca kira-kira 30 hingga 90 dokumen; sesi admin yang panjang melapor beberapa kali. */
const ST_MAKS = { b: 400, t: 100, p: 100 };

let SESI_ = null;

/** Fungsi admin: memerlukan token ID Firebase admin MyKUSESS. */
const ST_API = { firestore };
/** Fungsi terbuka: dipanggil oleh portal tanpa log masuk. Hanya menambah bilangan; tidak memulangkan apa-apa data. */
const ST_AWAM = { catat };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SESI_ = null;
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || ''), args = Array.isArray(req.args) ? req.args : [];
    let hasil;
    if (Object.prototype.hasOwnProperty.call(ST_AWAM, fn)) {
      hasil = ST_AWAM[fn].apply(null, args);
    } else {
      if (!Object.prototype.hasOwnProperty.call(ST_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
      SESI_ = sahToken_(req.idToken);
      if (ST_ADMIN_EMEL.map(kecil_).indexOf(kecil_(SESI_.email)) < 0) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik.');
      hasil = ST_API[fn].apply(null, args);
    }
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Statistik MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================ Pengesahan token Firebase (sama seperti modul lain) ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}
function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }

/** Sahkan token ID Firebase dan pulangkan sesi {email, nama, exp}. Token disahkan oleh Google sendiri (accounts:lookup). Dicache ≤10 minit. */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'st_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== ST_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + ST_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + ST_FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: t }), muteHttpExceptions: true
  });
  const kod = res.getResponseCode();
  if (kod === 400) throw new Error('SESI_TAMAT: Sesi log masuk tidak sah atau tamat. Log masuk semula.');
  // Tiada sandaran di sini: jika Google tidak dapat mengesahkan token, admin tidak dibenarkan masuk (statistik bukan fungsi kritikal)
  if (kod !== 200) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '). Cuba lagi.');
  const u = (JSON.parse(res.getContentText()).users || [])[0];
  if (!u || u.localId !== p.sub) throw new Error('SESI_TAMAT: Sesi log masuk tidak sah. Log masuk semula.');
  if (u.disabled) throw new Error('AKSES_DITOLAK: Akaun ini telah dinyahaktifkan.');
  const email = kecil_(u.email);
  if (!email || u.emailVerified !== true) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(600, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Kiraan ============================
 * Script Properties:
 *   FS_<yyyy-MM-dd>  hari mengikut waktu Malaysia: {b: bacaan, t: tulisan, p: pemadaman, m: bukaan portal, n: bilangan laporan}
 *   FK_<yyyy-MM-dd>  hari mengikut waktu Pasifik (tempoh had harian Google): {b, t, p}
 *   FS_MULA          hari pertama yang dikira (waktu Malaysia)
 */

function iso_(ms) { return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z'); }
/** Tarikh (yyyy-MM-dd) dalam zon waktu itu bagi satu saat (ms). */
function tarikhZon_(ms, zon) { return Utilities.formatDate(new Date(ms), zon, 'yyyy-MM-dd'); }
/** Saat (ms) tengah malam terakhir dalam zon waktu itu, sebelum atau pada `ms`. */
function tengahMalam_(ms, zon) {
  const f = Utilities.formatDate(new Date(ms), zon, 'HH:mm:ss').split(':').map(Number);
  return ms - (f[0] * 3600 + f[1] * 60 + f[2]) * 1000 - (ms % 1000);
}
/** Integer 0..maks; apa-apa yang bukan nombor positif menjadi 0. */
function bil_(x, maks) { const n = Math.floor(Number(x)); return n > 0 && isFinite(n) ? Math.min(n, maks) : 0; }
function bacaKira_(teks) { try { const d = JSON.parse(teks || 'null'); return d && typeof d === 'object' ? d : null; } catch (e) { return null; } }

/**
 * TERBUKA (tanpa log masuk): portal melaporkan operasi Firestore yang baru dibuatnya.
 *   d = {b: dokumen dibaca, t: ditulis, p: dipadam, m: 1 jika ini laporan pertama bagi satu bukaan portal}
 * Hanya bilangan ditambah; setiap nilai dihadkan (ST_MAKS). Tidak memulangkan data. Jika kunci sibuk, laporan itu tidak dikira.
 */
function catat(d) {
  d = (d && typeof d === 'object') ? d : {};
  const b = bil_(d.b, ST_MAKS.b), t = bil_(d.t, ST_MAKS.t), p = bil_(d.p, ST_MAKS.p), m = d.m ? 1 : 0;
  if (!(b || t || p)) return null;
  const kunci = LockService.getScriptLock();
  if (!kunci.tryLock(5000)) return null;
  try {
    const harta = PropertiesService.getScriptProperties(), kini = Date.now();
    const hari = tarikhZon_(kini, ST_TZ), hariHad = tarikhZon_(kini, ST_ZON_HAD);
    let h = bacaKira_(harta.getProperty('FS_' + hari));
    const hariBaharu = !h;
    if (!h) h = { b: 0, t: 0, p: 0, m: 0, n: 0 };
    const k = bacaKira_(harta.getProperty('FK_' + hariHad)) || { b: 0, t: 0, p: 0 };
    h.b = (h.b || 0) + b; h.t = (h.t || 0) + t; h.p = (h.p || 0) + p; h.m = (h.m || 0) + m; h.n = (h.n || 0) + 1;
    k.b = (k.b || 0) + b; k.t = (k.t || 0) + t; k.p = (k.p || 0) + p;
    const tulis = {};
    tulis['FS_' + hari] = JSON.stringify(h);
    tulis['FK_' + hariHad] = JSON.stringify(k);
    if (hariBaharu) kemas_(harta, kini, tulis);
    harta.setProperties(tulis);
  } finally { kunci.releaseLock(); }
  return null;
}

/** Hari baharu: tetapkan FS_MULA jika belum ada, dan padam jumlah yang terlalu lama (FS_ > ST_SIMPAN_HARI hari, FK_ > 3 hari). */
function kemas_(harta, kini, tulis) {
  const semua = harta.getProperties();
  if (!semua.FS_MULA) tulis.FS_MULA = tarikhZon_(kini, ST_TZ);
  const hadFs = tarikhZon_(kini - ST_SIMPAN_HARI * 86400000, ST_TZ), hadFk = tarikhZon_(kini - 3 * 86400000, ST_ZON_HAD);
  Object.keys(semua).forEach(kunci => {
    const m = /^(FS|FK)_(\d{4}-\d{2}-\d{2})$/.exec(kunci);
    if (m && m[2] < (m[1] === 'FS' ? hadFs : hadFk)) harta.deleteProperty(kunci);
  });
}

/**
 * ADMIN: anggaran penggunaan Firestore projek `mykusess`, seperti yang dilaporkan oleh portal.
 *   → {versi, projek, kini, sedia: true, anggaran: true, sejak (hari pertama dikira, '' jika belum ada laporan), had,
 *      kuota: {mula (ISO), setSemula (ISO), baca, tulis, padam}, hari: [{t, baca, tulis, padam, buka, laporan}]}
 * `hari` = 31 hari terakhir mengikut waktu Malaysia (terbaharu dahulu). `kuota` = jumlah sejak tengah malam waktu Pasifik, iaitu tempoh
 * yang dikira oleh had percuma harian Google.
 */
function firestore() {
  const semua = PropertiesService.getScriptProperties().getProperties(), kini = Date.now();
  const mulaHad = tengahMalam_(kini, ST_ZON_HAD), k = bacaKira_(semua['FK_' + tarikhZon_(kini, ST_ZON_HAD)]) || {};
  const hari = [];
  for (let i = 0; i < ST_HARI; i++) {
    const t = tarikhZon_(kini - i * 86400000, ST_TZ), h = bacaKira_(semua['FS_' + t]) || {};
    hari.push({ t, baca: h.b || 0, tulis: h.t || 0, padam: h.p || 0, buka: h.m || 0, laporan: h.n || 0 });
  }
  return { versi: VERSI, projek: ST_PROJEK, kini: Utilities.formatDate(new Date(kini), ST_TZ, 'yyyy-MM-dd HH:mm:ss'), sedia: true, anggaran: true,
    sejak: String(semua.FS_MULA || ''), had: ST_HAD,
    kuota: { mula: iso_(mulaHad), setSemula: iso_(mulaHad + 86400000), baca: k.b || 0, tulis: k.t || 0, padam: k.p || 0 }, hari };
}

/* ============================ Ujian (Run dari editor) ============================ */

function statistikUji() {
  Logger.log('Statistik MyKUSESS API v%s | projek: %s | akaun: %s', VERSI, ST_PROJEK, (function () { try { return Session.getEffectiveUser().getEmail(); } catch (e) { return '(tidak diketahui)'; } })());
  const d = firestore();
  Logger.log('ANGGARAN yang dilaporkan oleh portal%s. Angka rasmi: Firebase Console → Firestore → Usage.', d.sejak ? ' sejak ' + d.sejak : ' (belum ada laporan: buka https://mykusess.web.app sekali)');
  Logger.log('Sejak set semula had (%s): %s bacaan / %s | %s tulisan / %s | %s pemadaman / %s', d.kuota.mula,
    String(d.kuota.baca), String(d.had.baca), String(d.kuota.tulis), String(d.had.tulis), String(d.kuota.padam), String(d.had.padam));
  d.hari.slice(0, 7).forEach(h => Logger.log('%s: %s bacaan | %s tulisan | %s pemadaman | %s bukaan portal | %s laporan', h.t, String(h.baca), String(h.tulis), String(h.padam), String(h.buka), String(h.laporan)));
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + ST_FIREBASE_API_KEY,
    { method: 'post', contentType: 'application/json', payload: '{"idToken":"x"}', muteHttpExceptions: true }).getResponseCode();
  Logger.log('Semakan token Firebase: %s (400 = kunci API berfungsi)', String(kod));
}
