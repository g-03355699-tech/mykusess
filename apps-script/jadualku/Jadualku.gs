/**
 * Jadualku MyKUSESS — API jadual waktu guru, kelas dan bilik (Apps Script Web App)
 *
 * Antara muka dihoskan di Firebase (https://mykusess.web.app/jadualku/). Jadual waktu ialah fail PDF dalam SATU folder Google
 * Drive (tetapan `folder`, ditetapkan admin). Jenis setiap jadual dikenali daripada NAMA FAIL, cth:
 *     2026 V4.16 4 NILAM DLP.pdf               → kelas  (tingkatan 4, NILAM DLP)
 *     2026 V4.16 ADLIN FARAHIN BINTI ABU KHIR.pdf → guru   (nama yang sama dalam tab UsersGuru = "Jadual saya" guru itu)
 *     2026 V4.16 MAKMAL FIZIK 1.pdf             → bilik
 *     2026 V4.16 JADUAL INDUK GURU.pdf          → induk
 * Awalan "<tahun> V<versi>" ialah versi jadual: versi terkini (atau versi yang dipilih admin) ialah versi semasa yang dipaparkan.
 * Versi yang lebih lama boleh dipilih oleh pengguna sebagai rujukan (tetapan `versiLama`).
 *
 * AKSES (dikuatkuasakan di sini, bukan di antara muka). Setiap panggilan mesti membawa token ID Firebase (log masuk Google):
 *   - GURU  : emel pada satu baris tab UsersGuru (ID DELIMa atau emel lain pada baris itu), atau admin MyKUSESS (JW_ADMIN_EMEL)
 *             → semua jadual: guru, kelas, bilik dan induk.
 *   - MURID : ID DELIMa murid dalam tab Users → jadual KELAS sahaja (semua kelas, atau kelas sendiri sahaja: tetapan `lihat`).
 *             Jadual guru, bilik dan induk tidak pernah dihantar kepada murid: senarai mahupun kandungan fail.
 *   - Akaun lain: tiada data (`peranan: TIADA`).
 *   - Jadual yang admin pilih untuk disorok (tetapan `sorok`) tidak dihantar kepada guru atau murid: senarai mahupun kandungan fail.
 *
 * Folder Drive dan Google Sheet DIBACA SAHAJA: skrip ini tidak memanggil sebarang kaedah tulis (ujian API menyemaknya). Skop Drive
 * ialah drive.readonly. Skop Sheet terpaksa `spreadsheets` penuh kerana SpreadsheetApp.openById menolak spreadsheets.readonly
 * (v1.0.0 memakai readonly: senarai guru dan murid tidak dapat dibaca langsung). Tetapan disimpan dalam Script Properties (JW_TETAPAN).
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh membuka Google Sheet JW_SPREADSHEET_ID dan folder jadual. Jalankan jadualkuUji sekali dalam editor.
 */

const VERSI = '1.4.2';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

/** Google Sheet sekolah ("DataKehadiran"): tab UsersGuru (guru) dan Users (murid). Dibaca sahaja. */
const JW_SPREADSHEET_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const JW_TAB_GURU = 'UsersGuru';
const JW_TAB_GURU_GID = 92582127;
const JW_TAB_MURID = 'Users';
/** Folder jadual lalai (kosong: admin menampal pautan folder dalam tab Admin). */
const JW_FOLDER = '';

const JW_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
/** Portal MyKUSESS (`peranan`): hanya akaun dengan domain ini dikira guru atau murid (ID DELIMa dan emel sekolah). */
const JW_DOMAIN_PORTAL = ['moe-dl.edu.my', 'kusess.edu.my'];
const JW_URL = 'https://mykusess.web.app/jadualku/';
const JW_FIREBASE_PROJECT = 'mykusess';
const JW_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const JW_TZ = 'Asia/Kuala_Lumpur';

const JW_MAKS_PDF = 15 * 1024 * 1024;     // PDF yang lebih besar tidak dihidangkan
const JW_MAKS_FAIL = 3000;                // had bilangan fail yang diimbas dalam folder
const JW_HARI_BAHARU = 7;                 // jadual yang failnya diubah dalam tempoh ini bertanda Baharu

const JW_CACHE_GURU = 'jw_guru_v1';
const JW_CACHE_GURU_SAAT = 21600;         // senarai guru: 6 jam
const JW_CACHE_GURU_SEMAK_MS = 60000;     // emel tidak dikenali: UsersGuru dibaca semula, paling kerap sekali seminit
const JW_CACHE_MURID_SAAT = 21600;        // murid yang dikenali: 6 jam
const JW_CACHE_BUKAN_SAAT = 120;          // emel yang tiada dalam tab Users: 2 minit
const JW_CACHE_TOKEN_SAAT = 3600;
const JW_CACHE_FAIL = 'jw_fail_v1';
const JW_CACHE_FAIL_SAAT = 300;           // senarai fail folder: 5 minit
const JW_CACHE_KEPING = 30000;

const JW_JENIS = ['guru', 'kelas', 'bilik', 'induk'];
const JW_LIHAT = ['semua', 'sendiri'];                                   // murid: semua kelas | kelas sendiri sahaja
// sorok: {kunci nama fail: 1} = jadual yang admin pilih untuk TIDAK dipaparkan kepada sesiapa (v1.1.0; dahulu jenis 'sorok')
// versiLama: siapa boleh membuka versi jadual yang LEBIH LAMA daripada versi semasa, sebagai rujukan (v1.2.0)
const JW_VERSI_LAMA = ['semua', 'guru', 'tiada'];                       // guru dan murid | guru sahaja | tiada sesiapa (admin sentiasa boleh)
// tahunMurid: tahun jadual TERTINGGI yang dipaparkan kepada murid (v1.3.0). Kelas murid dibaca daripada tab Users, jadi jadual tahun
// baharu (cth "2027 V1.00") hanya sah untuk murid selepas admin mengemas kini tab itu dan membuka tahun tersebut. Sengaja BUKAN
// tahun kalendar dan BUKAN "versi terkini": selagi belum dibuka, murid kekal pada versi terakhir tahun yang dibuka. Guru tidak terlibat.
const JW_TAHUN_MULA = 2026;
const JW_TETAPAN_LALAI = { folder: JW_FOLDER, lihat: 'semua', kuasa: '', versi: 'auto', versiLama: 'semua', tahunMurid: JW_TAHUN_MULA, makluman: '', jenis: {}, milik: {}, sorok: {} };

/** Pola tajuk lajur tab Users (sama seperti Wargaku dan ID DELIMa). */
const JW_POLA = {
  nama: [/^nama$/, /^nama (penuh|murid|pelajar|guru)$/, /^nama\b(?!.*(kelas|bapa|ibu|penjaga|waris|sekolah|rumah))/],
  tingkatan: [/^tahap\/tgkt$/, /^(tingkatan|tgkt|tahap)\b/, /^tahun \/ tingkatan$/, /tingkatan/],
  kelas: [/^kelas$/, /^nama kelas$/, /^kelas\b/]
};
const JW_POLA_EMEL = /emel|e-?mail|delima/;

/** Perkataan dalam nama fail yang menandakan jadual induk, bilik, atau nama orang. */
const JW_KATA_INDUK = /\b(INDUK|MASTER|KESELURUHAN)\b/;
const JW_KATA_BILIK = /\b(MAKMAL|BILIK|DEWAN|BENGKEL|PUSAT|SURAU|STUDIO|GELANGGANG|PADANG|KANTIN|LAB|GIM|GIMNASIUM|PERPUSTAKAAN|STOR|KOLAM|BLOK|RUANG|LAMAN|MUSOLLA|AUDITORIUM|GALERI)\b/;
const JW_KATA_ORANG = /\b(BIN|BINTI|AL|AP|ANAK|AK)\b/;
/** Singkatan yang dianggap sama semasa membandingkan nama. */
const JW_SAMA = { BT: 'BINTI', BTE: 'BINTI', BTI: 'BINTI', BINTE: 'BINTI', B: 'BIN' };
/** Perkataan yang diabaikan apabila nama fail guru tidak sama tepat dengan UsersGuru (gelaran dan kata hubung). */
const JW_BUKAN_INTI = { BIN: 1, BINTI: 1, AL: 1, AP: 1, ANAK: 1, AK: 1, HJ: 1, HAJI: 1, HJH: 1, HAJAH: 1, DR: 1, PN: 1, PUAN: 1, EN: 1, ENCIK: 1, CIK: 1,
  CG: 1, CIKGU: 1, USTAZ: 1, USTAZAH: 1, UST: 1, USTZH: 1, TN: 1, TUAN: 1, DATO: 1, DATIN: 1 };
const JW_ANGKA = { SATU: 1, DUA: 2, TIGA: 3, EMPAT: 4, LIMA: 5, ENAM: 6 };

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let SS_ = null;
let GURU_ = null;          // senarai guru: dibaca (cache / Sheet) sekali sahaja bagi setiap panggilan
let TETAPAN_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. Semuanya memerlukan token. */
const JW_API = { statistik, muatAwal, fail, simpanTetapan, peranan };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; SESI_ = null; GURU_ = null; TETAPAN_ = null;     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(JW_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = JW_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Jadualku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(JW_SPREADSHEET_ID);
  return SS_;
}

/* ============================ Cache skrip (nilai besar dipecah; sama seperti e-Relief) ============================ */

/** Pecah teks kepada keping ≤ JW_CACHE_KEPING aksara (pasangan pengganti UTF-16 tidak dipisahkan). */
function kepingCache_(teks) {
  const keping = [];
  let i = 0;
  while (i < teks.length) {
    let j = Math.min(teks.length, i + JW_CACHE_KEPING);
    const kod = teks.charCodeAt(j - 1);
    if (j < teks.length && kod >= 0xD800 && kod <= 0xDBFF) j--;
    keping.push(teks.slice(i, j));
    i = j;
  }
  return keping.length ? keping : [''];
}

/** Simpan teks dalam cache skrip; teks panjang dipecah kepada beberapa kunci (CacheService menolak nilai > 100 KB). */
function cacheSimpan_(kunci, teks, saat) {
  try {
    const keping = kepingCache_(String(teks));
    const cap = Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
    const semua = {};
    semua[kunci] = keping.length + '|' + cap + '|' + keping[0];
    for (let i = 1; i < keping.length; i++) semua[kunci + '_' + i] = cap + '|' + keping[i];
    const cache = CacheService.getScriptCache();
    if (keping.length === 1) cache.put(kunci, semua[kunci], saat);
    else cache.putAll(semua, saat);
    return true;
  } catch (e) {
    return false;
  }
}

/** Teks yang disimpan oleh cacheSimpan_; null jika tiada, tamat tempoh atau tidak lengkap. */
function cacheAmbil_(kunci) {
  try {
    const cache = CacheService.getScriptCache(), kepala = cache.get(kunci);
    const m = /^(\d+)\|([a-z0-9]+)\|/.exec(kepala || '');
    if (!m) return null;
    let teks = kepala.slice(m[0].length);
    if (+m[1] > 1) {
      const kunciLain = [];
      for (let i = 1; i < +m[1]; i++) kunciLain.push(kunci + '_' + i);
      const lain = cache.getAll(kunciLain);
      for (let i = 0; i < kunciLain.length; i++) {
        const v = lain[kunciLain[i]];
        if (typeof v !== 'string' || v.indexOf(m[2] + '|') !== 0) return null;
        teks += v.slice(m[2].length + 1);
      }
    }
    return teks;
  } catch (e) {
    return null;
  }
}

/* ============================ Pengesahan token Firebase ============================ */

function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}

function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function cincang_(teks) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(teks))); }

/**
 * Sahkan token ID Firebase dan pulangkan sesi {email, nama, exp}. Token disahkan oleh Google sendiri (accounts:lookup);
 * jika kunci API disekat, Firestore REST digunakan sebagai sandaran. Dicache hingga token tamat tempoh (paling lama sejam).
 */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan ID DELIMa anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'jw_tok_' + cincang_(t);
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== JW_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + JW_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + JW_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + JW_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = kecil_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(JW_CACHE_TOKEN_SAAT, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Utiliti ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), JW_TZ, 'yyyy-MM-dd HH:mm:ss'); }
function tarikhMs_(ms) { return ms ? Utilities.formatDate(new Date(ms), JW_TZ, 'yyyy-MM-dd') : ''; }
function adminTetap_(emel) { return JW_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }
function salin_(o) { return JSON.parse(JSON.stringify(o)); }
function emelDalam_(teks) {
  return (String(teks == null ? '' : teks).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []).map(kecil_);
}
function tarikhSah_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
/** ID folder Google Drive daripada pautan (…/folders/<id>, …?id=<id>) atau ID itu sendiri; '' jika tidak sah. */
function idFolder_(x) {
  const s = String(x == null ? '' : x).trim();
  const m = /folders\/([A-Za-z0-9_-]{20,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{20,})/.exec(s) || /^([A-Za-z0-9_-]{20,})$/.exec(s);
  return m ? m[1] : '';
}

/**
 * Kunci perbandingan nama: huruf besar, tanda baca dibuang, ruang dimampatkan; BT / BTE = BINTI, B = BIN, A/L = AL, A/P = AP.
 * "Ayu Dalila bt. Kasim" = "AYU DALILA BINTI KASIM".
 */
function kunciNama_(v) {
  return String(v == null ? '' : v).toUpperCase().replace(/[\u2019'`.]/g, '').replace(/\bA\s*\/\s*([LP])\b/g, 'A$1')
    .replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').map(x => JW_SAMA[x] || x).join(' ');
}
/** Perkataan inti nama (tanpa BIN / BINTI / gelaran), untuk padanan longgar nama fail guru dengan UsersGuru. */
function intiNama_(kunci) { return String(kunci || '').split(' ').filter(x => x && !JW_BUKAN_INTI[x]); }

/**
 * Tingkatan semasa (1–6) daripada sel "Tahap/Tgkt": "T4", "4", "TINGKATAN 4", "TINGKATAN EMPAT". Nilai lain (cth "T5 [2024]"
 * bagi bekas murid, "TPS") → 0.
 */
function tingkatan_(v) {
  const s = kunciNama_(v);
  let m = /^(?:T|TING|TINGKATAN|TGKT|TKT|F|FORM)?\s?([1-6])$/.exec(s);
  if (m) return +m[1];
  m = /^(?:TINGKATAN|TING|TGKT|T)\s(SATU|DUA|TIGA|EMPAT|LIMA|ENAM)$/.exec(s);
  return m ? JW_ANGKA[m[1]] : 0;
}

/* ============================ Guru (tab UsersGuru) ============================ */

/**
 * Baca tab UsersGuru: {nama: [...], kunci: [kunciNama…], emel: [[emel…]], petaEmel: {emel: indeks}, ralat, dibaca, disemak}.
 * SEMUA emel pada satu baris (ID DELIMa @moe-dl.edu.my, emel @kusess.edu.my) merujuk guru itu. Emel yang muncul pada baris guru yang
 * BERLAINAN (cth emel pejabat) tidak dikira akaun peribadi (petaEmel = -1). Dicache 6 jam (ralat: 2 minit).
 */
function guru_(segar) {
  if (GURU_ && !segar) return GURU_;
  let lama = GURU_;
  if (!lama) {
    const simpan = cacheAmbil_(JW_CACHE_GURU);
    if (simpan) { try { const c = JSON.parse(simpan); if (c && Array.isArray(c.nama) && c.petaEmel) lama = c; } catch (e) {} }
  }
  if (lama && !segar) { GURU_ = lama; return lama; }
  const kini = Date.now();
  const out = { nama: [], kunci: [], emel: [], petaEmel: {}, ralat: '', dibaca: kini, disemak: kini };
  try {
    const ss = ss_();
    let sh = ss.getSheetByName(JW_TAB_GURU);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === JW_TAB_GURU_GID) || null;
    if (!sh) throw new Error('Tab "' + JW_TAB_GURU + '" tidak dijumpai dalam Google Sheet sekolah.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1, lajurNama = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + JW_TAB_GURU + '.');
    for (let r = kepala + 1; r < v.length; r++) {
      const nama = ruang_(v[r][lajurNama]);
      const emelBaris = [];
      v[r].forEach(sel => emelDalam_(sel).forEach(e => { if (emelBaris.indexOf(e) < 0) emelBaris.push(e); }));
      if (!nama || !emelBaris.length) continue;
      const i = out.nama.length;
      out.nama.push(nama);
      out.kunci.push(kunciNama_(nama));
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
  if (out.ralat && lama && !lama.ralat) {
    lama.disemak = kini;
    const baki = Math.floor(JW_CACHE_GURU_SAAT - (kini - (lama.dibaca || kini)) / 1000);
    cacheSimpan_(JW_CACHE_GURU, JSON.stringify(lama), Math.max(60, Math.min(JW_CACHE_GURU_SAAT, baki)));
    GURU_ = lama;
    return lama;
  }
  cacheSimpan_(JW_CACHE_GURU, JSON.stringify(out), out.ralat ? 120 : JW_CACHE_GURU_SAAT);
  GURU_ = out;
  return out;
}

function guruBasi_(g) { return Date.now() - (g.disemak || g.dibaca || 0) >= JW_CACHE_GURU_SEMAK_MS; }

/** Bertanda TPS (telah pindah sekolah)? Perkataan penuh TPS pada nama guru (cth "TPS AHMAD BIN ALI") atau pada kelas / tingkatan murid.
 *  Akaun bertanda TPS tidak lagi boleh log masuk ke MyKUSESS (permintaan pengguna, Dis 2026); barisnya kekal dalam Sheet sebagai rekod. */
function tps_(teks) { return /(^|[^A-Za-z0-9])TPS(?![A-Za-z0-9])/i.test(String(teks == null ? '' : teks)); }
/** Guru bagi emel ini: {nama, indeks} atau null. Guru bertanda TPS dikira bukan guru sekolah ini lagi (null). */
function guruIkutEmel_(g, emel) {
  const e = kecil_(emel), i = Object.prototype.hasOwnProperty.call(g.petaEmel, e) ? g.petaEmel[e] : -1;
  return i < 0 || tps_(g.nama[i]) ? null : { nama: g.nama[i], indeks: i };
}
/** Emel ini milik guru yang bertanda TPS dalam UsersGuru? (untuk mesej penolakan yang tepat) */
function guruPindah_(g, emel) {
  const e = kecil_(emel), i = Object.prototype.hasOwnProperty.call(g.petaEmel, e) ? g.petaEmel[e] : -1;
  return i >= 0 && tps_(g.nama[i]);
}

/* ============================ Murid (tab Users) ============================ */

/**
 * Tab `nama`: {sh, tajuk, lebar, mula (nombor baris data pertama), n (baris data)}. Baris tajuk = baris pertama (dalam 10 baris
 * teratas) yang mengandungi sel bermula "Nama".
 */
function jadual_(nama) {
  const ss = ss_();
  const sh = ss.getSheetByName(nama) || ss.getSheets().find(x => kecil_(x.getName()) === kecil_(nama)) || null;
  if (!sh) throw new Error('Tab "' + nama + '" tidak dijumpai dalam Google Sheet sekolah.');
  const lebar = Math.max(1, sh.getLastColumn()), akhir = Math.max(1, sh.getLastRow());
  const atas = sh.getRange(1, 1, Math.min(10, akhir), lebar).getDisplayValues();
  let kepala = atas.findIndex(r => r.some(x => /^nama\b/.test(kecil_(x))));
  if (kepala < 0) kepala = 0;
  return { sh, lebar, tajuk: atas[kepala].map(ruang_), mula: kepala + 2, n: Math.max(0, akhir - kepala - 1) };
}
function lajurPeranan_(jd, peranan) {
  const kecil = jd.tajuk.map(kecil_), pola = JW_POLA[peranan] || [];
  for (let p = 0; p < pola.length; p++) { const i = kecil.findIndex(h => h && pola[p].test(h)); if (i >= 0) return i; }
  return -1;
}
function lajur_(jd, i) {
  if (i < 0 || !jd.n) return new Array(jd.n).fill('');
  return jd.sh.getRange(jd.mula, i + 1, jd.n, 1).getDisplayValues().map(r => String(r[0] == null ? '' : r[0]));
}

/**
 * Tingkatan dan nama kelas daripada sel Tahap/Tgkt dan Kelas → {tkt (1–6 atau 0), kelas}. Jika sel Kelas sendiri bermula dengan
 * tingkatan ("4 NILAM"), angka itu dibuang daripada nama kelas dan diguna jika Tahap/Tgkt tidak memberi tingkatan.
 */
function kelasMurid_(selTkt, selKelas) {
  let tkt = tingkatan_(selTkt), kelas = ruang_(selKelas).toUpperCase();
  const m = /^(?:T(?:ING(?:KATAN)?)?\.?\s*)?([1-6])\s*[-_.]?\s*([A-Z].*)$/.exec(kelas);
  if (m && (!tkt || tkt === +m[1])) { tkt = +m[1]; kelas = m[2]; }
  return { tkt, kelas };
}

/**
 * Murid bagi ID DELIMa ini (tab Users) → {nama, tkt, kelas}, {pindah: 1} jika semua barisnya bertanda TPS, atau null. Hanya lajur emel dibaca dahulu; baris yang sepadan sahaja
 * dibaca penuh. Jika emel itu ada pada lebih satu baris, baris dengan tingkatan semasa (1–6) diutamakan (baris lain = rekod lama).
 * Dicache mengikut emel: 6 jam jika dikenali, 2 minit jika tidak.
 */
function murid_(emel) {
  const e = kecil_(emel), kunci = 'jw_m2_' + cincang_(e).slice(0, 40);     // m2: v1.3.1 (murid bertanda TPS tidak lagi dikenali)
  const cache = CacheService.getScriptCache(), simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); return c && (c.nama || c.pindah) ? c : null; } catch (x) {} }
  const jd = jadual_(JW_TAB_MURID);
  const iNama = lajurPeranan_(jd, 'nama'), iT = lajurPeranan_(jd, 'tingkatan'), iK = lajurPeranan_(jd, 'kelas');
  if (iNama < 0) throw new Error('Lajur nama tidak dijumpai dalam tab ' + JW_TAB_MURID + '.');
  const lajurEmel = jd.tajuk.map((h, i) => i).filter(i => JW_POLA_EMEL.test(kecil_(jd.tajuk[i])));
  if (!lajurEmel.length) throw new Error('Lajur ID DELIMa / emel tidak dijumpai dalam tab ' + JW_TAB_MURID + '.');
  const calon = {};
  lajurEmel.forEach(i => lajur_(jd, i).forEach((sel, n) => { if (sel.indexOf('@') >= 0 && emelDalam_(sel).indexOf(e) >= 0) calon[n] = 1; }));
  let pilih = null, pindah = false;
  Object.keys(calon).map(Number).sort((a, b) => a - b).forEach(n => {
    const r = jd.sh.getRange(jd.mula + n, 1, 1, jd.lebar).getDisplayValues()[0], nama = ruang_(r[iNama]);
    if (!nama) return;
    // baris bertanda TPS (telah pindah sekolah) pada kelas, tingkatan atau nama: bukan murid sekolah ini lagi
    if (tps_(iK < 0 ? '' : r[iK]) || tps_(iT < 0 ? '' : r[iT]) || tps_(nama)) { pindah = true; return; }
    const k = kelasMurid_(iT < 0 ? '' : r[iT], iK < 0 ? '' : r[iK]);
    const m = { nama, tkt: k.tkt, kelas: k.kelas };
    if (!pilih || (!pilih.tkt && m.tkt)) pilih = m;
  });
  if (!pilih && pindah) pilih = { pindah: 1 };          // SEMUA baris murid ini bertanda TPS: {pindah: 1} (tiada nama) → akses ditolak
  try { cache.put(kunci, JSON.stringify(pilih || { tiada: 1 }), pilih && pilih.nama ? JW_CACHE_MURID_SAAT : JW_CACHE_BUKAN_SAAT); } catch (x) {}
  return pilih;
}

/* ============================ Siapa pengguna ini ============================ */

/**
 * Peranan pengguna semasa: {peranan: 'GURU' | 'MURID' | 'TIADA', emel, nama, admin, guru: {nama, indeks} | null, murid, sebab}.
 * Guru (UsersGuru) atau admin MyKUSESS → GURU. Selainnya ID DELIMa dalam tab Users → MURID. Emel yang tiada dalam salinan cache
 * senarai guru: UsersGuru dibaca semula (paling kerap sekali seminit) sebelum disemak sebagai murid.
 */
function siapa_() {
  if (!SESI_ || !SESI_.email) throw new Error('SESI_TAMAT: Sila log masuk dengan ID DELIMa anda.');
  const emel = SESI_.email, admin = adminTetap_(emel);
  let g = guru_(), saya = guruIkutEmel_(g, emel);
  if (saya || admin) return { peranan: 'GURU', emel, nama: saya ? saya.nama : (SESI_.nama || emel), admin, guru: saya, murid: null };
  let murid = null, ralatMurid = '';
  try { murid = murid_(emel); } catch (e) { ralatMurid = String((e && e.message) || e); }
  if (murid && murid.nama) return { peranan: 'MURID', emel, nama: murid.nama, admin: false, guru: null, murid };
  if (!g.ralat && guruBasi_(g)) {          // mungkin guru yang baru ditambah ke UsersGuru
    g = guru_(true); saya = guruIkutEmel_(g, emel);
    if (saya) return { peranan: 'GURU', emel, nama: saya.nama, admin: false, guru: saya, murid: null };
  }
  // PINDAH: guru atau murid bertanda TPS (telah pindah sekolah) dalam senarai: tiada akses, dengan mesej yang menyatakannya
  const pindah = guruPindah_(g, emel) || !!(murid && murid.pindah);
  return { peranan: 'TIADA', emel, nama: '', admin: false, guru: null, murid: null, sebab: pindah ? 'PINDAH' : g.ralat || ralatMurid ? 'SEMAK_GAGAL' : 'BUKAN_WARGA' };
}
/**
 * PORTAL MyKUSESS (v1.4.1): kumpulan pengguna ini bagi paparan jubin → {peranan: 'GURU' | 'MURID' | 'LAIN', nama, sebab}.
 * GURU = ada dalam UsersGuru (guru dan staf) atau admin; MURID = ada dalam tab Users; LAIN = akaun Google yang tiada dalam kedua-duanya,
 * bertanda TPS, emel peribadi pada baris guru / murid, atau senarai tidak dapat disemak (sebab: BUKAN_WARGA | PINDAH | DOMAIN |
 * SEMAK_GAGAL). Tidak melontar bagi akaun di luar senarai,
 * tidak membaca jadual, dan tidak dikira dalam statistik Jadualku (hanya muatAwal dikira). Ia kawalan PAPARAN portal sahaja: setiap
 * modul tetap menyemak aksesnya sendiri.
 */
function peranan() {
  const s = siapa_();
  if (s.peranan === 'TIADA') return { peranan: 'LAIN', nama: '', sebab: s.sebab || '' };
  // v1.4.2 (keputusan pengguna, 4 Dis 2026): di portal, guru dan murid dikenali melalui ID DELIMa atau emel sekolah SAHAJA. Emel peribadi
  // pada baris yang sama (cth Gmail guru, atau emel ibu bapa pada baris murid) tidak membuka jubin guru / murid: sebab DOMAIN.
  const domain = (s.emel.split('@')[1] || '').toLowerCase();
  if (!s.admin && JW_DOMAIN_PORTAL.indexOf(domain) < 0) return { peranan: 'LAIN', nama: '', sebab: 'DOMAIN' };
  return { peranan: s.peranan, nama: s.nama, sebab: '' };
}
/** Pengguna semasa mesti guru atau murid sekolah ini. */
function wajibWarga_() {
  const s = siapa_();
  if (s.peranan === 'TIADA') {
    throw new Error(s.sebab === 'SEMAK_GAGAL'
      ? 'TIADA_AKSES: Senarai guru dan murid tidak dapat disemak buat masa ini. Cuba lagi sebentar atau hubungi admin MyKUSESS.'
      : s.sebab === 'PINDAH' ? 'TIADA_AKSES: Akaun ' + s.emel + ' bertanda TPS (telah pindah sekolah) dalam senarai ' + NAMA_SEKOLAH + ', jadi akses ke Jadualku sudah ditamatkan.'
      : 'TIADA_AKSES: Akaun ' + s.emel + ' tiada dalam senarai guru atau murid ' + NAMA_SEKOLAH + '.');
  }
  return s;
}
function wajibAdmin_() {
  const s = siapa_();
  if (!s.admin) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah tetapan Jadualku.');
  return s;
}

/* ============================ Tetapan ============================ */

/** Bersihkan tetapan (yang dihantar admin atau yang disimpan): hanya kunci yang dikenali, jenis dan had yang sah. */
function kemasTetapan_(t) {
  t = t && typeof t === 'object' ? t : {};
  const out = salin_(JW_TETAPAN_LALAI);
  const folder = idFolder_(t.folder);
  if (folder) out.folder = folder;
  if (JW_LIHAT.indexOf(t.lihat) >= 0) out.lihat = t.lihat;
  if (tarikhSah_(t.kuasa)) out.kuasa = t.kuasa;
  const versi = ruang_(t.versi).toUpperCase();
  if (/^(19|20)\d{2} V\d+(\.\d+){0,3}$/.test(versi)) out.versi = versi;
  if (JW_VERSI_LAMA.indexOf(t.versiLama) >= 0) out.versiLama = t.versiLama;
  const tahunMurid = Number(t.tahunMurid);
  if (tahunMurid >= JW_TAHUN_MULA && tahunMurid < 2100 && Math.floor(tahunMurid) === tahunMurid) out.tahunMurid = tahunMurid;
  out.makluman = ruang_(t.makluman).slice(0, 300);
  const peta = (asal, sah) => {
    const o = {};
    if (asal && typeof asal === 'object') Object.keys(asal).slice(0, 2000).forEach(k => {
      const kunci = kunciNama_(k).slice(0, 120), nilai = sah(asal[k]);
      if (kunci && nilai) o[kunci] = nilai;
    });
    return o;
  };
  out.jenis = peta(t.jenis, v => (JW_JENIS.indexOf(v) >= 0 ? v : ''));            // kunci nama fail → jenis yang ditetapkan admin
  out.milik = peta(t.milik, v => kunciNama_(v).slice(0, 120));                     // kunci nama fail → kunci nama guru (UsersGuru)
  out.sorok = peta(t.sorok, v => (v ? 1 : ''));                                    // kunci nama fail → 1: tidak dipaparkan kepada sesiapa
  // tetapan v1.0: jenis 'sorok' → senarai sorok (jenis asal fail itu dikenali semula daripada namanya)
  if (t.jenis && typeof t.jenis === 'object') Object.keys(t.jenis).slice(0, 2000).forEach(k => { if (t.jenis[k] === 'sorok' && kunciNama_(k)) out.sorok[kunciNama_(k).slice(0, 120)] = 1; });
  return out;
}

function tetapan_() {
  if (TETAPAN_) return TETAPAN_;
  let t = null;
  try { t = JSON.parse(PropertiesService.getScriptProperties().getProperty('JW_TETAPAN') || 'null'); } catch (e) {}
  TETAPAN_ = kemasTetapan_(t);
  return TETAPAN_;
}

/* ============================ Folder jadual (Google Drive, dibaca sahaja) ============================ */

/** Fail dan subfolder dalam satu folder melalui Drive REST (pantas). null jika API tidak tersedia. */
function failRest_(idFolder) {
  const fail = [], sub = [];
  let token = '';
  do {
    const url = 'https://www.googleapis.com/drive/v3/files?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true' +
      '&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType,size,modifiedTime)') +
      '&q=' + encodeURIComponent("'" + idFolder + "' in parents and trashed = false") + (token ? '&pageToken=' + encodeURIComponent(token) : '');
    const r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    const j = JSON.parse(r.getContentText());
    (j.files || []).forEach(f => {
      if (f.mimeType === 'application/vnd.google-apps.folder') sub.push(f.id);
      else fail.push({ id: f.id, nama: f.name, jenis: f.mimeType, saiz: Number(f.size) || 0, ubah: f.modifiedTime ? new Date(f.modifiedTime).getTime() : 0 });
    });
    token = j.nextPageToken || '';
  } while (token && fail.length < JW_MAKS_FAIL);
  return { fail, sub };
}
/** Sama, melalui DriveApp (lebih perlahan; digunakan jika Drive REST tidak tersedia). */
function failDriveApp_(idFolder) {
  const folder = DriveApp.getFolderById(idFolder), fail = [], sub = [];
  const it = folder.getFiles();
  while (it.hasNext() && fail.length < JW_MAKS_FAIL) {
    const f = it.next();
    fail.push({ id: f.getId(), nama: f.getName(), jenis: f.getMimeType(), saiz: f.getSize(), ubah: f.getLastUpdated().getTime() });
  }
  const is = folder.getFolders();
  while (is.hasNext() && sub.length < 40) sub.push(is.next().getId());
  return { fail, sub };
}

/**
 * Semua fail PDF dalam folder jadual dan subfoldernya (satu aras, sekiranya fail disusun dalam subfolder kelak):
 *   {folder, fail: [{id, nama, saiz, ubah}], cara, ralat, dibaca}
 * Dicache 5 minit (ralat: 1 minit). `segar` = baca Drive semula sekarang. Folder dan failnya tidak diubah.
 */
function senaraiFail_(segar) {
  const folder = tetapan_().folder;
  if (!folder) return { folder: '', fail: [], cara: '', ralat: 'TIADA_FOLDER', dibaca: Date.now() };
  if (!segar) {
    const simpan = cacheAmbil_(JW_CACHE_FAIL);
    if (simpan) { try { const c = JSON.parse(simpan); if (c && c.folder === folder && Array.isArray(c.fail)) return c; } catch (e) {} }
  }
  const out = { folder, fail: [], cara: '', ralat: '', dibaca: Date.now() };
  let baki = 40;
  const imbas = (id, aras) => {
    let d = null;
    try { d = failRest_(id); if (d) out.cara = out.cara || 'Drive REST'; } catch (e) {}
    // Drive REST memulangkan senarai kosong (bukan ralat) bagi folder yang tidak boleh dibuka: sahkan dengan DriveApp
    if (d && !aras && !d.fail.length && !d.sub.length) DriveApp.getFolderById(id).getName();
    if (!d) { d = failDriveApp_(id); out.cara = 'DriveApp'; }
    d.fail.forEach(f => {
      if (f.jenis !== 'application/pdf' && !/\.pdf$/i.test(f.nama)) return;
      if (out.fail.length < JW_MAKS_FAIL) out.fail.push({ id: f.id, nama: ruang_(f.nama).slice(0, 160), saiz: Number(f.saiz) || 0, ubah: Number(f.ubah) || 0 });
    });
    if (aras < 1) d.sub.forEach(s => { if (baki-- > 0) { try { imbas(s, aras + 1); } catch (e) {} } });
  };
  try { imbas(folder, 0); } catch (e) { out.ralat = String((e && e.message) || e).slice(0, 200); }
  cacheSimpan_(JW_CACHE_FAIL, JSON.stringify(out), out.ralat ? 60 : JW_CACHE_FAIL_SAAT);
  return out;
}

/* ============================ Nama fail → jenis jadual ============================ */

/**
 * Pecahkan nama fail: "2026 V4.16 4 NILAM DLP.pdf" → {tahun: 2026, versi: '4.16', tag: '2026 V4.16', nama: '4 NILAM DLP'}.
 * Tanpa awalan versi: {tahun: 0, versi: '', tag: '', nama: <nama fail tanpa .pdf>}.
 */
function huraiNama_(namaFail) {
  const asas = ruang_(String(namaFail == null ? '' : namaFail).replace(/\.pdf$/i, ''));
  const m = /^((?:19|20)\d{2})\s+V\s*(\d+(?:\.\d+){0,3})\s+(.+)$/i.exec(asas);
  return m ? { tahun: +m[1], versi: m[2], tag: m[1] + ' V' + m[2], nama: ruang_(m[3]) } : { tahun: 0, versi: '', tag: '', nama: asas };
}
/** Banding dua versi {tahun, versi}: tahun dahulu, kemudian setiap bahagian nombor (4.16 lebih baharu daripada 4.9). */
function bandingVersi_(a, b) {
  if (a.tahun !== b.tahun) return a.tahun - b.tahun;
  const x = String(a.versi).split('.').map(Number), y = String(b.versi).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}
/** Nama kelas dalam nama fail: "4 NILAM DLP", "T4 NILAM", "4NILAM" → {tkt: 4, kelas: 'NILAM DLP'}; selainnya null. */
function kelasNama_(nama) {
  const m = /^(?:T(?:ING(?:KATAN)?)?\.?\s*)?([1-6])\s*[-_.]?\s*([A-Z].*)$/i.exec(ruang_(nama));
  return m ? { tkt: +m[1], kelas: ruang_(m[2]).toUpperCase() } : null;
}

/**
 * Guru UsersGuru bagi satu nama fail (kunciNama_) → indeks, atau -1. Padanan tepat dahulu. Jika tiada: padanan longgar pada
 * perkataan inti (tanpa BIN / BINTI / gelaran): set yang sama, atau satu set terkandung dalam yang lain (sekurang-kurangnya dua
 * perkataan), dan hanya jika SEORANG guru sahaja yang sepadan.
 */
function padanGuru_(g, kunci) {
  const tepat = g.kunci.indexOf(kunci);
  if (tepat >= 0) return tepat;
  const inti = intiNama_(kunci);
  if (inti.length < 2) return -1;
  const dalam = (kecilSet, besarSet) => kecilSet.every(x => besarSet.indexOf(x) >= 0);
  const calon = [];
  g.kunci.forEach((k, i) => {
    const lain = intiNama_(k);
    if (lain.length < 2) return;
    if (inti.length <= lain.length ? dalam(inti, lain) : dalam(lain, inti)) calon.push(i);
  });
  return calon.length === 1 ? calon[0] : -1;
}

/**
 * Kelaskan fail folder → {butir: [...], tag (versi butir itu), tagSemasa (versi semasa), versiAda: [{tag, tahun, versi, bil}] (terbaharu
 * dahulu), ralat, dibaca, cara}. `tagMinta` = versi lain yang hendak dilihat (cth versi lama untuk rujukan); jika tiada dalam folder,
 * versi semasa dipulangkan. Pemanggil mesti menyemak dahulu bahawa pengguna dibenarkan melihat versi itu (versiBoleh_).
 * Setiap butir: {id, fail (nama fail asal), nama (paparan), k (kunci nama, kekal antara versi), jenis, auto (jenis yang diteka),
 *   agak (jenis diteka tanpa tanda yang jelas), sorok (admin memilih untuk tidak memaparkannya), tkt, kelas, guru (indeks UsersGuru
 *   atau -1), tag, ubah, saiz}.
 * Susunan penentuan jenis: tetapan admin (`jenis`) → kata INDUK → nama kelas (bermula dengan tingkatan) → nama guru dalam
 * UsersGuru → kata bilik (MAKMAL, BILIK, …) → nama orang (BIN / BINTI / A/L / A/P) → padanan longgar guru → bilik (agak).
 * Versi semasa = tetapan `versi` jika ada dalam folder, selainnya versi terkini. Hanya fail versi yang dipilih dan fail tanpa awalan
 * versi dikekalkan.
 */
function kelaskan_(s, t, g, tagMinta, tahunMaks) {
  const semua = s.fail.map(f => Object.assign({ id: f.id, fail: f.nama, saiz: f.saiz, ubah: f.ubah }, huraiNama_(f.nama)));
  const petaVersi = {};
  semua.forEach(b => { if (b.tag) { petaVersi[b.tag] = petaVersi[b.tag] || { tag: b.tag, tahun: b.tahun, versi: b.versi, bil: 0 }; petaVersi[b.tag].bil++; } });
  const versiAda = Object.keys(petaVersi).map(k => petaVersi[k]).sort((a, b) => bandingVersi_(b, a));
  const tagGuru = versiSemasa_(versiAda, t, 0), tagSemasa = versiSemasa_(versiAda, t, tahunMaks);
  const tag = tagMinta && petaVersi[tagMinta] ? tagMinta : tagSemasa;
  const butir = [], sedia = {};
  semua.forEach(b => {
    if (b.tag && b.tag !== tag) return;
    const kNama = kunciNama_(b.nama);
    if (!kNama) return;
    const o = { id: b.id, fail: b.fail, nama: b.nama.toUpperCase(), k: kNama, jenis: '', auto: '', agak: false, sorok: !!t.sorok[kNama], tkt: 0, kelas: '', guru: -1,
      tag: b.tag, ubah: b.ubah, saiz: b.saiz };
    const kls = kelasNama_(b.nama);
    let iGuru = g.ralat ? -1 : g.kunci.indexOf(kNama);
    if (JW_KATA_INDUK.test(kNama)) o.auto = 'induk';
    else if (kls) o.auto = 'kelas';
    else if (iGuru >= 0) o.auto = 'guru';
    else if (JW_KATA_BILIK.test(kNama)) o.auto = 'bilik';
    else if (JW_KATA_ORANG.test(kNama)) { o.auto = 'guru'; iGuru = g.ralat ? -1 : padanGuru_(g, kNama); }
    else {
      iGuru = g.ralat ? -1 : padanGuru_(g, kNama);
      if (iGuru >= 0) o.auto = 'guru'; else { o.auto = 'bilik'; o.agak = true; }
    }
    o.jenis = t.jenis[kNama] || o.auto;
    if (t.jenis[kNama]) o.agak = false;
    if (o.jenis === 'kelas') {
      if (kls) { o.tkt = kls.tkt; o.kelas = kls.kelas; o.nama = kls.tkt + ' ' + kls.kelas; o.k = kls.tkt + ' ' + kunciNama_(kls.kelas); }
      else o.kelas = o.nama;
    }
    if (o.jenis === 'guru') {
      const milik = t.milik[kNama];
      if (milik && !g.ralat && g.kunci.indexOf(milik) >= 0) iGuru = g.kunci.indexOf(milik);
      else if (iGuru < 0 && !g.ralat) iGuru = padanGuru_(g, kNama);
      o.guru = iGuru;
      if (iGuru >= 0) o.nama = g.nama[iGuru].toUpperCase();
    }
    // dua fail bagi jadual yang sama (cth salinan): yang diubah paling akhir dikekalkan
    const kunciUnik = o.jenis + '|' + o.k + '|' + (o.jenis === 'guru' && o.guru >= 0 ? o.guru : '');
    if (sedia[kunciUnik] !== undefined) { if (butir[sedia[kunciUnik]].ubah < o.ubah) butir[sedia[kunciUnik]] = o; return; }
    sedia[kunciUnik] = butir.length;
    butir.push(o);
  });
  const susun = (a, b) => (a.tkt - b.tkt) || a.nama.localeCompare(b.nama);
  butir.sort((a, b) => (JW_JENIS.indexOf(a.jenis) - JW_JENIS.indexOf(b.jenis)) || susun(a, b));
  // Baharu: fail diubah dalam JW_HARI_BAHARU hari, selagi itu bukan kebanyakan fail (versi baharu dimuat naik sekali gus)
  const had = Date.now() - JW_HARI_BAHARU * 86400000, nampak = butir.filter(b => !b.sorok);
  const baru = nampak.filter(b => b.ubah >= had);
  const tanda = tag === tagSemasa && baru.length > 0 && baru.length * 2 <= nampak.length;      // versi lama: tiada tanda Baharu
  butir.forEach(b => { b.baharu = tanda && !b.sorok && b.ubah >= had; });
  // tagGuru: versi semasa tanpa had tahun (yang dilihat guru); tahunGuru: tahunnya. Berbeza daripada tagSemasa hanya bagi murid yang
  // tahun jadual baharunya belum dibuka admin.
  return { butir, tag, tagSemasa, tagGuru, tahunGuru: tagGuru ? petaVersi[tagGuru].tahun : 0, versiAda, ralat: s.ralat, dibaca: s.dibaca, cara: s.cara };
}

/**
 * Versi semasa (tag) daripada senarai versi dalam folder (terbaharu dahulu): tetapan `versi` jika ada dalam folder, selainnya versi
 * terkini. `tahunMaks` (murid sahaja; 0 = tiada had): jika tahun versi itu melebihi had, versi TERKINI dalam had itu dipulangkan, atau
 * '' jika tiada (hanya fail tanpa awalan versi dipaparkan).
 */
function versiSemasa_(versiAda, t, tahunMaks) {
  const pilih = t.versi !== 'auto' ? versiAda.filter(v => v.tag === t.versi)[0] : null, semasa = pilih || versiAda[0];
  if (!semasa) return '';
  if (!tahunMaks || semasa.tahun <= tahunMaks) return semasa.tag;
  const layak = versiAda.filter(v => v.tahun <= tahunMaks)[0];
  return layak ? layak.tag : '';
}

/**
 * Versi (tag, terbaharu dahulu) yang BOLEH dilihat oleh pengguna ini. Admin: semua versi dalam folder. Pengguna lain: versi semasa, dan
 * versi yang LEBIH LAMA daripadanya jika tetapan `versiLama` membenarkan (semua | guru | tiada). Versi yang lebih baharu daripada versi
 * semasa (cth jadual tahun depan yang sudah dimuat naik tetapi belum dipaparkan oleh admin) tidak pernah ditawarkan kepada pengguna lain.
 */
function versiBoleh_(s, t, J) {
  if (s.admin) return J.versiAda.map(v => v.tag);
  const semasa = J.versiAda.filter(v => v.tag === J.tagSemasa)[0];
  if (!semasa) return [];
  const lama = t.versiLama === 'semua' || (t.versiLama === 'guru' && s.peranan === 'GURU');
  return J.versiAda.filter(v => v.tag === semasa.tag || (lama && bandingVersi_(v, semasa) < 0)).map(v => v.tag);
}

/**
 * Jadual yang dikelaskan untuk pengguna `siapa` → {J0 (versi semasa), J (versi yang dipulangkan), boleh: [tag yang boleh dilihat]}.
 * `tagMinta` dihormati hanya jika pengguna itu boleh melihat versi tersebut; selainnya versi semasa. `segar`: folder dibaca semula
 * jika salinan cache sudah lebih seminit.
 */
function jadualUntuk_(siapa, tagMinta, segar) {
  let s = senaraiFail_(false);
  if (segar && Date.now() - (s.dibaca || 0) >= 60000) s = senaraiFail_(true);
  // Murid: jadual tahun yang belum dibuka admin (tetapan tahunMurid) tidak menjadi versi semasa mereka dan tidak ditawarkan (versiBoleh_
  // hanya memberi versi semasa dan yang lebih lama), jadi fail versi itu juga ditolak oleh fail().
  const t = tetapan_(), g = guru_(), had = siapa.peranan === 'MURID' ? t.tahunMurid : 0;
  const J0 = kelaskan_(s, t, g, '', had), boleh = versiBoleh_(siapa, t, J0);
  const tag = typeof tagMinta === 'string' && boleh.indexOf(ruang_(tagMinta).toUpperCase()) >= 0 ? ruang_(tagMinta).toUpperCase() : J0.tagSemasa;
  return { J0, J: tag === J0.tag ? J0 : kelaskan_(s, t, g, tag, had), boleh };
}

/**
 * Butir kelas bagi murid {tkt, kelas}: nama kelas yang sama tepat; jika tiada, satu-satunya kelas tingkatan itu yang perkataan pertamanya
 * sama. Jadual yang disorok tidak dikira.
 */
function kelasSaya_(butir, murid) {
  if (!murid || !murid.tkt || !murid.kelas) return null;
  const kelas = butir.filter(b => b.jenis === 'kelas' && !b.sorok && b.tkt === murid.tkt), kunci = kunciNama_(murid.kelas);
  const tepat = kelas.filter(b => kunciNama_(b.kelas) === kunci);
  if (tepat.length) return tepat[0];
  const pertama = kunci.split(' ')[0], longgar = kelas.filter(b => kunciNama_(b.kelas).split(' ')[0] === pertama);
  return longgar.length === 1 ? longgar[0] : null;
}

/**
 * Butir yang BOLEH dilihat oleh pengguna ini. Murid: jenis kelas sahaja (dan hanya kelas sendiri jika tetapan `lihat` = sendiri).
 * Guru: guru, kelas, bilik, induk. Jadual yang disorok admin (b.sorok) tidak dilihat oleh sesiapa kecuali admin (yang boleh membukanya
 * untuk semakan; ia tiada dalam senarai jadual admin). Setiap fungsi yang memulangkan jadual mesti melalui fungsi ini.
 */
function bolehLihat_(s, J, t) {
  if (s.peranan === 'GURU') return J.butir.filter(b => s.admin || !b.sorok);
  if (s.peranan !== 'MURID') return [];
  const kelas = J.butir.filter(b => b.jenis === 'kelas' && !b.sorok);
  if (t.lihat !== 'sendiri') return kelas;
  const saya = kelasSaya_(J.butir, s.murid);
  return saya ? [saya] : [];
}

/** Butir untuk dihantar ke antara muka (tanpa nama fail asal dan medan dalaman). */
function butirPapar_(b) {
  const o = { id: b.id, k: b.jenis + ':' + b.k, jenis: b.jenis, nama: b.nama, kemas: tarikhMs_(b.ubah), saiz: b.saiz };
  if (b.jenis === 'kelas') { o.tkt = b.tkt; o.kelas = b.kelas; }
  if (b.baharu) o.baharu = true;
  return o;
}

/* ============================ API ============================ */

/**
 * Panggilan pertama. → {versi, sekolah, peranan, emel, …}
 *   TIADA: {sebab: 'BUKAN_WARGA' | 'SEMAK_GAGAL'}, tiada data lain.
 *   MURID: {nama, kelas (label kelas daripada rekod), milik (id jadual kelas sendiri atau ''), lihat, jadual: [butir kelas]}.
 *   GURU : {nama, admin, milik (id jadual sendiri atau ''), jadual: [butir guru, kelas, bilik, induk]}; admin juga `tetapan` dan `semakan`.
 * Semua: versiJadual (versi jadual yang dipulangkan, cth "2026 V4.16"), versiSemasa, versiAda (versi yang boleh dipilih oleh pengguna
 * ini, terbaharu dahulu), versiLama (true = yang dipulangkan bukan versi semasa), kuasa, makluman, kemasTerakhir, kini, amaran.
 * @param {boolean} [segar]  butang Muat semula: folder dibaca semula (paling kerap sekali seminit); admin: UsersGuru juga.
 * @param {string} [versi]   versi lain yang hendak dilihat (rujukan). Diabaikan jika pengguna tidak dibenarkan melihatnya.
 */
function muatAwal(segar, versi) {
  const s = siapa_();
  const out = { versi: VERSI, sekolah: NAMA_SEKOLAH, url: JW_URL, peranan: s.peranan, emel: s.emel };
  if (s.peranan === 'TIADA') { out.sebab = s.sebab; return out; }
  if (segar === true && s.admin) guru_(true);
  const t = tetapan_(), JJ = jadualUntuk_(s, versi, segar === true), J = JJ.J, J0 = JJ.J0, nampak = bolehLihat_(s, J, t);
  out.nama = s.nama; out.admin = s.admin; out.kini = masaKini_();
  out.versiJadual = J.tag; out.versiSemasa = J0.tagSemasa; out.versiAda = JJ.boleh; out.versiLama = J.tag !== J0.tagSemasa;
  out.kuasa = t.kuasa; out.makluman = t.makluman;
  out.jadual = nampak.filter(b => !b.sorok).map(butirPapar_);
  out.kemasTerakhir = tarikhMs_(Math.max.apply(null, [0].concat(nampak.filter(b => !b.sorok).map(b => b.ubah))));
  out.milik = '';
  if (s.peranan === 'MURID') {
    const saya = kelasSaya_(J.butir, s.murid);
    out.kelas = s.murid.tkt && s.murid.kelas ? s.murid.tkt + ' ' + s.murid.kelas : '';
    out.lihat = t.lihat;
    if (saya) out.milik = saya.id;
    // jadual tahun baharu sudah dipaparkan kepada guru tetapi belum dibuka kepada murid (senarai kelas murid belum dikemas kini)
    if (J0.tagGuru !== J0.tagSemasa) out.tahunMenunggu = J0.tahunGuru;
  } else if (s.guru) {
    const saya = J.butir.filter(b => b.jenis === 'guru' && !b.sorok && b.guru === s.guru.indeks)[0];
    if (saya) out.milik = saya.id;
  }
  const amaran = [];
  if (J.ralat) {
    amaran.push(J.ralat === 'TIADA_FOLDER'
      ? (s.admin ? 'Folder jadual waktu belum ditetapkan. Buka tab Admin dan tampal pautan folder Google Drive.' : 'Jadual waktu belum disediakan. Hubungi admin MyKUSESS.')
      : 'Folder jadual waktu tidak dapat dibuka. ' + (s.admin
        ? 'Semak pautan folder dalam tab Admin, dan pastikan folder itu dikongsi dengan akaun Google yang deploy API Jadualku. (' + J.ralat + ')'
        : 'Hubungi admin MyKUSESS.'));
  }
  // Senarai guru tidak dapat dibaca: guru dan murid lain tidak dapat log masuk, dan fail guru tidak dapat dipadankan. Hanya admin yang sampai ke sini.
  if (s.admin && guru_().ralat) amaran.push(amaranGuru_(guru_().ralat));
  if (amaran.length) out.amaran = amaran.join(' ');
  if (s.admin) {
    // semakan sentiasa bagi versi SEMASA (J0), walaupun admin sedang melihat versi lain
    const g = guru_(), ada = {};
    J0.butir.forEach(b => { if (b.jenis === 'guru' && b.guru >= 0) ada[b.guru] = 1; });
    const bil = {};
    JW_JENIS.forEach(j => { bil[j] = J0.butir.filter(b => b.jenis === j && !b.sorok).length; });      // bilangan yang dipaparkan
    bil.sorok = J0.butir.filter(b => b.sorok).length;
    out.tetapan = { folder: t.folder, lihat: t.lihat, kuasa: t.kuasa, versi: t.versi, versiLama: t.versiLama, tahunMurid: t.tahunMurid, makluman: t.makluman, jenis: t.jenis, milik: t.milik, sorok: t.sorok };
    // apa yang dilihat MURID sekarang: versi semasa mereka ('' = tiada jadual berversi), dan sama ada jadual tahun baharu sedang menunggu
    const versiMurid = versiSemasa_(J0.versiAda, t, t.tahunMurid);
    out.murid = { tahun: t.tahunMurid, tahunMula: JW_TAHUN_MULA, tahunMaks: Number(masaKini_().slice(0, 4)) + 1, versi: versiMurid, versiGuru: J0.tagSemasa,
      tahunGuru: J0.tahunGuru, menunggu: versiMurid !== J0.tagSemasa };
    out.semakan = {
      versiAda: J0.versiAda.map(v => ({ tag: v.tag, bil: v.bil })), versiDipakai: J0.tagSemasa, bil, cara: J0.cara,
      fail: J0.butir.map(b => ({ id: b.id, kunci: kunciNama_(huraiNama_(b.fail).nama), fail: b.fail, nama: b.nama, jenis: b.jenis, auto: b.auto, agak: b.agak, sorok: b.sorok,
        padan: b.jenis !== 'guru' || b.guru >= 0 || !!g.ralat })),      // senarai guru tidak dapat dibaca: padanan tidak diketahui, jangan tandakan
      guru: g.nama.slice(), guruAda: Object.keys(ada).length, guruTanpa: g.nama.filter((n, i) => !ada[i] && !tps_(n)), ralatGuru: g.ralat ? amaranGuru_(g.ralat) : ''     // guru bertanda TPS tidak dikira "tanpa jadual"
    };
  }
  return out;
}

/** Amaran untuk admin apabila tab UsersGuru tidak dapat dibaca, dengan tindakan yang perlu diambil. */
function amaranGuru_(ralat) {
  const kebenaran = /permission|authoriz|kebenaran|izin/i.test(ralat);
  return 'Senarai guru (Google Sheet sekolah) tidak dapat dibaca, jadi guru dan murid lain tidak dapat masuk dan fail guru tidak dapat dipadankan. ' +
    (kebenaran
      ? 'Buka editor skrip Jadualku, jalankan fungsi jadualkuUji dan benarkan SEMUA akses dalam tetingkap yang muncul; pastikan juga akaun yang deploy boleh membuka Google Sheet itu.'
      : 'Semak tab ' + JW_TAB_GURU + ' dalam Google Sheet sekolah, kemudian tekan Muat semula.') + ' (' + String(ralat).slice(0, 200) + ')';
}

/**
 * Kandungan satu jadual (PDF, base64) untuk dipaparkan atau dimuat turun → {id, nama (nama fail), jenis, data}.
 * Hanya fail dalam folder jadual, dalam versi semasa (atau versi `versi` jika pengguna ini boleh melihat versi itu: versiBoleh_), DAN
 * yang boleh dilihat oleh pengguna ini (bolehLihat_) dihidangkan: murid tidak boleh mengambil jadual guru, bilik atau induk mana-mana
 * versi walaupun mengetahui id failnya.
 * @param {string} [versi]  versi jadual itu jika bukan versi semasa (cth "2026 V4.16").
 */
function fail(id, versi) {
  const s = wajibWarga_();
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{10,100}$/.test(id)) throw new Error('Jadual tidak sah.');
  const t = tetapan_();
  let J = jadualUntuk_(s, versi, false).J, b = bolehLihat_(s, J, t).filter(x => x.id === id)[0];
  if (!b && Date.now() - (J.dibaca || 0) >= 60000) { J = jadualUntuk_(s, versi, true).J; b = bolehLihat_(s, J, t).filter(x => x.id === id)[0]; }
  if (!b) throw new Error('Jadual ini tidak dijumpai atau tidak dibenarkan untuk akaun anda. Muat semula dan cuba lagi.');
  const besar = 'Fail jadual ini terlalu besar untuk dibuka dalam Jadualku (melebihi ' + Math.round(JW_MAKS_PDF / 1048576) + ' MB).';
  if (b.saiz > JW_MAKS_PDF) throw new Error(besar);
  let bait;
  try { bait = DriveApp.getFileById(id).getBlob().getBytes(); }
  catch (e) { throw new Error('Fail jadual tidak dapat dibuka. Muat semula dan cuba lagi.'); }
  if (bait.length > JW_MAKS_PDF) throw new Error(besar);
  return { id, nama: /\.pdf$/i.test(b.fail) ? b.fail : b.fail + '.pdf', jenis: 'application/pdf', data: Utilities.base64Encode(bait) };
}

/**
 * ADMIN: simpan tetapan {folder (pautan atau id), lihat, kuasa, versi, versiLama, tahunMurid, makluman, jenis: {kunci nama fail: jenis}, milik: {kunci nama
 * fail: nama guru}, sorok: {kunci nama fail: 1}}. Folder mesti boleh dibuka oleh akaun yang deploy. → muatAwal yang baharu.
 */
function simpanTetapan(t) {
  wajibAdmin_();
  t = t && typeof t === 'object' ? t : {};
  const teksFolder = ruang_(t.folder);
  if (teksFolder && !idFolder_(teksFolder)) throw new Error('Pautan folder Google Drive tidak sah. Salin pautan folder daripada bar alamat Google Drive.');
  if (ruang_(t.kuasa) && !tarikhSah_(t.kuasa)) throw new Error('Tarikh berkuat kuasa tidak sah.');
  if (t.tahunMurid != null && t.tahunMurid !== '') {
    const n = Number(t.tahunMurid), maks = Number(masaKini_().slice(0, 4)) + 1;
    if (!(n >= JW_TAHUN_MULA && n <= maks) || Math.floor(n) !== n) throw new Error('Tahun jadual untuk murid mesti antara ' + JW_TAHUN_MULA + ' dan ' + maks + '.');
  } else t = Object.assign({}, t, { tahunMurid: tetapan_().tahunMurid });     // tidak dihantar: kekalkan nilai sedia ada
  const baharu = kemasTetapan_(t);
  if (!teksFolder) baharu.folder = '';
  if (baharu.folder) {
    try { DriveApp.getFolderById(baharu.folder).getName(); }
    catch (e) { throw new Error('Folder itu tidak dapat dibuka. Pastikan folder dikongsi dengan akaun Google yang deploy API Jadualku.'); }
  }
  PropertiesService.getScriptProperties().setProperty('JW_TETAPAN', JSON.stringify(baharu));
  TETAPAN_ = null;
  try { CacheService.getScriptCache().remove(JW_CACHE_FAIL); } catch (e) {}
  senaraiFail_(true);
  return muatAwal(false);
}

/* ============================ Ujian (Run dari editor — juga meminta kebenaran) ============================ */

/**
 * Minta kebenaran yang belum diberi. Sejak "granular OAuth consent", Run dalam editor TIDAK lagi meminta kebenaran bagi skop yang baru
 * ditambah ke appsscript.json: skrip terus berjalan dengan kebenaran lama dan panggilan yang memerlukan skop baharu gagal dengan
 * "You do not have permission to call …". requireAllScopes menamatkan pelaksanaan dan memaparkan tetingkap kebenaran; pautan
 * kebenaran juga dilog sebagai jalan kedua.
 */
function mintaKebenaran_() {
  let info = null;
  try { info = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL); } catch (e) { return; }
  if (!info || info.getAuthorizationStatus() !== ScriptApp.AuthorizationStatus.REQUIRED) return;
  let url = '';
  try { url = info.getAuthorizationUrl() || ''; } catch (e) {}
  Logger.log('KEBENARAN BELUM LENGKAP. Benarkan SEMUA akses dalam tetingkap yang muncul, kemudian Run jadualkuUji sekali lagi. ' +
    'Jika tiada tetingkap muncul, buka pautan ini dalam tab baharu: %s', url || '(tiada pautan)');
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
}

function jadualkuUji() {
  mintaKebenaran_();
  let namaSheet = '';
  try { namaSheet = ss_().getName(); }
  catch (e) {
    // kebenaran belum diberi: jangan teruskan dengan senyap (pelaksanaan yang gagal membuat editor meminta kebenaran)
    if (/permission|authoriz/i.test(String(e && e.message))) {
      throw new Error('Kebenaran untuk membuka Google Sheet belum diberi. Run jadualkuUji sekali lagi dan benarkan SEMUA akses; jika tiada tetingkap kebenaran, ' +
        'buang akses "MyKUSESS Jadualku API" di https://myaccount.google.com/permissions kemudian Run semula. (' + e.message + ')');
    }
    namaSheet = 'RALAT: ' + e.message;
  }
  Logger.log('Jadualku API v%s | Sheet: %s', VERSI, namaSheet);
  const g = guru_(true);
  Logger.log('Guru (tab %s): %s orang%s', JW_TAB_GURU, String(g.nama.length), g.ralat ? ' | RALAT: ' + g.ralat : '');
  const murid = [];
  try {
    const jd = jadual_(JW_TAB_MURID), iNama = lajurPeranan_(jd, 'nama'), iT = lajurPeranan_(jd, 'tingkatan'), iK = lajurPeranan_(jd, 'kelas');
    const lajurEmel = jd.tajuk.map((h, i) => i).filter(i => JW_POLA_EMEL.test(kecil_(jd.tajuk[i])));
    Logger.log('Tab %s: %s baris data | lajur nama: %s | tingkatan: %s | kelas: %s | ID DELIMa / emel: %s', JW_TAB_MURID, String(jd.n),
      iNama < 0 ? 'TIADA' : '"' + jd.tajuk[iNama] + '"', iT < 0 ? 'TIADA' : '"' + jd.tajuk[iT] + '"', iK < 0 ? 'TIADA' : '"' + jd.tajuk[iK] + '"',
      lajurEmel.length ? lajurEmel.map(i => '"' + jd.tajuk[i] + '"').join(', ') : 'TIADA (murid tidak dapat dikenali)');
    const nama = lajur_(jd, iNama), tk = lajur_(jd, iT), kl = lajur_(jd, iK), ada = {};
    lajurEmel.forEach(i => lajur_(jd, i).forEach((sel, n) => { if (emelDalam_(sel).length) ada[n] = 1; }));
    let bilPindah = 0;
    nama.forEach((x, n) => { if (!ruang_(x) || !ada[n]) return; if (tps_(kl[n]) || tps_(tk[n]) || tps_(x)) bilPindah++; else murid.push(kelasMurid_(tk[n], kl[n])); });
    Logger.log('  %s murid ada ID DELIMa / emel | %s dalam tingkatan semasa (1–6) | selebihnya (cth bekas murid) boleh log masuk tetapi tiada "Kelas saya"',
      String(murid.length), String(murid.filter(m => m.tkt).length));
    Logger.log('  %s murid bertanda TPS (telah pindah sekolah): TIDAK boleh log masuk', String(bilPindah));
  } catch (e) { Logger.log('Tab %s: RALAT %s', JW_TAB_MURID, e.message); }

  const t = tetapan_();
  if (!t.folder) { Logger.log('Folder jadual: BELUM DITETAPKAN (admin: tab Admin → tampal pautan folder)'); }
  else {
    let namaFolder = 'TIDAK DAPAT DIBUKA';
    try { namaFolder = DriveApp.getFolderById(t.folder).getName(); } catch (e) {}
    const s = senaraiFail_(true), J = kelaskan_(s, t, g);
    const ikut = j => J.butir.filter(b => (j === 'sorok' ? b.sorok : b.jenis === j && !b.sorok));
    const senaraiNama = a => (a.length ? a.slice(0, 40).join(' | ') + (a.length > 40 ? ' | … dan ' + (a.length - 40) + ' lagi' : '') : 'tiada');
    Logger.log('Folder jadual: "%s" (%s) | %s fail PDF (cara: %s)%s', namaFolder, t.folder, String(s.fail.length), s.cara || '-', s.ralat ? ' | RALAT: ' + s.ralat : '');
    Logger.log('Versi dalam folder: %s | dipaparkan: %s (tetapan: %s) | versi lama boleh dilihat oleh: %s', J.versiAda.map(v => v.tag + ' = ' + v.bil + ' fail').join(' ; ') || 'tiada awalan versi',
      J.tag || '-', t.versi, t.versiLama);
    const vMurid = versiSemasa_(J.versiAda, t, t.tahunMurid);
    Logger.log('Tahun jadual dibuka kepada murid: %s | murid melihat: %s%s', String(t.tahunMurid), vMurid || 'tiada jadual berversi',
      vMurid !== J.tagSemasa ? ' (BERBEZA daripada guru: jadual ' + J.tahunGuru + ' belum dibuka kepada murid; buka dalam tab Admin selepas tab ' + JW_TAB_MURID + ' dikemas kini)' : '');
    Logger.log('Dikelaskan: %s guru | %s kelas | %s bilik | %s induk | %s disorok', String(ikut('guru').length), String(ikut('kelas').length),
      String(ikut('bilik').length), String(ikut('induk').length), String(ikut('sorok').length));
    Logger.log('Kelas: %s', senaraiNama(ikut('kelas').map(b => b.nama)));
    Logger.log('Bilik: %s', senaraiNama(ikut('bilik').map(b => b.nama + (b.agak ? ' (diteka)' : ''))));
    Logger.log('Induk: %s', senaraiNama(ikut('induk').map(b => b.nama)));
    Logger.log('Disorok oleh admin (tidak dipaparkan kepada sesiapa): %s', senaraiNama(ikut('sorok').map(b => b.nama)));
    Logger.log('Fail guru yang TIDAK SAMA dengan mana-mana nama UsersGuru (tidak muncul sebagai "Jadual saya"): %s',
      senaraiNama(ikut('guru').filter(b => b.guru < 0).map(b => b.nama)));
    const ada = {};
    ikut('guru').forEach(b => { if (b.guru >= 0) ada[b.guru] = 1; });
    Logger.log('Guru bertanda TPS (telah pindah sekolah): %s orang, TIDAK boleh log masuk', String(g.nama.filter(n => tps_(n)).length));
    Logger.log('Guru UsersGuru TANPA fail jadual (tidak termasuk TPS): %s', senaraiNama(g.nama.filter((n, i) => !ada[i] && !tps_(n))));
    // kelas murid (tab Users) lawan fail kelas
    const kira = {};
    murid.filter(m => m.tkt).forEach(m => { const k = m.tkt + ' ' + m.kelas; kira[k] = (kira[k] || 0) + 1; });
    const tanpa = Object.keys(kira).sort().filter(k => { const p = k.indexOf(' '); return !kelasSaya_(J.butir, { tkt: +k.slice(0, p), kelas: k.slice(p + 1) }); });
    Logger.log('Kelas murid dalam tab %s: %s | TANPA fail jadual kelas yang sepadan: %s', JW_TAB_MURID,
      senaraiNama(Object.keys(kira).sort().map(k => k + ' (' + kira[k] + ')')), senaraiNama(tanpa));
  }
  JW_ADMIN_EMEL.forEach(e => { const x = guruIkutEmel_(g, e); Logger.log('Admin %s → %s', e, x ? 'guru "' + x.nama + '"' : 'tiada pada mana-mana baris UsersGuru'); });
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + JW_FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: 'a.b.c' }), muteHttpExceptions: true
  }).getResponseCode();
  Logger.log('Semakan token Firebase: %s (400 = kunci API berfungsi)', String(kod));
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
  if (!SESI_ || !SESI_.email || !(adminTetap_(SESI_.email))) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'jadualku', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
