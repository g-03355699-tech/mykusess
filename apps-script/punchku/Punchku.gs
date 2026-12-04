/**
 * MyKUSESS Punchku — API JSON (Google Apps Script) untuk https://mykusess.web.app/punchku/
 *
 * Punchku merekod KEHADIRAN GURU DAN STAF ke sekolah (masuk dan keluar) dengan pagar geografi: telefon menghantar lokasi GPS apabila
 * butang ditekan, dan PELAYAN ini yang mengira jarak dari titik sekolah serta menolak rekod di luar jejari yang ditetapkan admin.
 * Masa rekod ialah jam pelayan (waktu Malaysia), bukan jam telefon.
 *
 * - Pengguna: semua orang dalam tab UsersGuru (Sheet KusessApp). Admin menetapkan siapa STAF (selainnya GURU) dan siapa PENTADBIR.
 * - Setiap orang melihat rekod sendiri. Laporan semua orang: pentadbir dan admin sahaja. Tetapan dan rekod manual: admin sahaja.
 * - Rekod disimpan dalam satu Google Sheet yang dicipta oleh skrip ini (Script Property PK_SS): satu tab "Rekod <yyyy-MM>" bagi setiap
 *   bulan, satu baris = satu orang pada satu hari (masuk + keluar). Koordinat TIDAK disimpan: hanya jarak dari titik sekolah dan
 *   ketepatan GPS (meter), supaya rekod yang meragukan boleh disemak tanpa menjejak pergerakan sesiapa.
 * - Hari cuti dibaca daripada Takwimku; sebab ketidakhadiran dibaca daripada e-Relief (kedua-duanya melalui API masing-masing; jika
 *   gagal, Punchku tetap berfungsi dan memaklumkannya).
 *
 * BATASAN YANG DIKETAHUI: lokasi yang dihantar pelayar boleh dipalsukan (aplikasi "fake GPS"); laman web tidak dapat mengesannya.
 * Punchku ialah rekod dalaman, bukan bukti kalis penipuan.
 *
 * Deploy: Execute as "Me", Who has access "Anyone". Setiap panggilan mesti membawa token ID Firebase MyKUSESS.
 */

const VERSI = '1.4.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const PK_INDUK_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';     // Sheet KusessApp: tab UsersGuru (guru dan staf)
const PK_GURU_TAB = 'UsersGuru';
const PK_GURU_TAB_GID = 92582127;
const PK_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const PK_FIREBASE_PROJECT = 'mykusess';
const PK_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const PK_TZ = 'Asia/Kuala_Lumpur';
const PK_NAMA_BUKU = 'Punchku MyKUSESS — rekod kehadiran guru dan staf';
// API modul lain (URL /exec yang sama dengan public/<modul>/config.js). Takwimku: bacaan terbuka. e-Relief: token pemanggil dihantar semula.
const PK_URL_TAKWIMKU = 'https://script.google.com/macros/s/AKfycbzOanQSLRFCQVPSfEi7Y5JwPH8eDtVPkcc09IuRA-t4CFMxWtbPKBhvChUuyiKHMgp-8Q/exec';
const PK_URL_ERELIEF = 'https://script.google.com/macros/s/AKfycbxPN0sRvqdoR07z-WuDYooy_LScaPl-Q8trbCOW9k338zic58Ux3sTv4DcwtF8esIEF_g/exec';

/* ============================ Struktur Sheet rekod ============================ */

// Satu baris = satu orang pada satu tarikh. Masa 'HH:mm:ss' (jam pelayan). Had Masuk / Had Balik = waktu bekerja orang itu SEMASA rekod
// dibuat, supaya menukar tetapan kemudian tidak mengubah kiraan lewat rekod lama. Lajur baharu hanya ditambah DI HUJUNG.
const PK_HDR = ['ID', 'Tarikh', 'Nama', 'Emel', 'Kumpulan', 'Masuk', 'Jarak Masuk (m)', 'Ketepatan Masuk (m)', 'Keluar', 'Jarak Keluar (m)',
  'Ketepatan Keluar (m)', 'Had Masuk', 'Had Balik', 'Lewat (minit)', 'Awal (minit)', 'Manual Oleh', 'Catatan', 'Dikemas Kini',
  'Time Slip', 'Time Slip (minit)'];
const PK_L = { id: 0, tarikh: 1, nama: 2, emel: 3, kump: 4, masuk: 5, jarakMasuk: 6, tepatMasuk: 7, keluar: 8, jarakKeluar: 9, tepatKeluar: 10,
  hadMasuk: 11, hadBalik: 12, lewat: 13, awal: 14, manual: 15, catatan: 16, kemas: 17, slip: 18, slipMinit: 19 };
// Time slip (v1.3.0): keluar sebentar atas urusan tugas atau urusan lain, kemudian masuk semula. Lajur Time Slip = JSON
// [{k: 'HH:mm:ss' keluar, jk: jarak (m), m: 'HH:mm:ss' masuk semula ('' = belum), jm: jarak (m), s: sebab}], mengikut turutan masa.
// Lajur Time Slip (minit) = jumlah minit time slip yang sudah ditutup (untuk bacaan manusia; kiraan sentiasa daripada JSON).
// Amaran admin (v1.4.0): seseorang tiada rekod masuk (rekod keluar sahaja) N kali atau lebih dalam satu bulan. 0 = amaran dimatikan.
const PK_AMARAN_TM = [0, 2, 3, 4, 5, 6, 8, 10];
const PK_AMARAN_TM_LALAI = 3;
const PK_MAKS_SLIP = 6;              // time slip paling banyak sehari
const PK_MAKS_SEBAB_SLIP = 120;

/* ============================ Tetapan lalai (admin mengubahnya dalam tab Admin) ============================ */

// Waktu bekerja lalai (keputusan pengguna, Dis 2026): guru 7:30 pagi hingga 2:30 petang; staf 8:00 pagi hingga 5:00 petang.
// bj = waktu balik pada hari JUMAAT (v1.2.0, keputusan pengguna): guru 12:00 tengah hari; staf sama seperti hari lain sehingga admin mengubahnya.
const PK_WAKTU_LALAI = { guru: { m: '07:30', b: '14:30', bj: '12:00' }, staf: { m: '08:00', b: '17:00', bj: '17:00' } };
const PK_JUMAAT = 5;          // hariMinggu_: 0 = Ahad
const PK_HARI_KERJA_LALAI = [1, 2, 3, 4, 5];          // 0 = Ahad … 6 = Sabtu
const PK_JEJARI = [50, 100, 150, 200, 300, 500, 1000];     // meter dari titik sekolah
const PK_KETEPATAN = [30, 50, 100, 200, 500];              // ketepatan GPS paling rendah yang diterima (± meter)
const PK_KUMP = { guru: 'Guru', staf: 'Staf' };
const PK_MAKS_CATATAN = 200;

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let TOKEN_ = '';       // token pemanggil (dihantar semula kepada API e-Relief sahaja)
let SS_ = null;        // Sheet rekod Punchku
let INDUK_ = null;     // Sheet KusessApp
let TETAPAN_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const PK_API = { statistik, muatAwal, rekod, rekodSaya, laporanHarian, laporanBulanan, pdfSaya, pdfHarian, pdfBulanan, simpanTetapan, rekodManual };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; INDUK_ = null; SESI_ = null; TETAPAN_ = null; TOKEN_ = '';     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(PK_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    TOKEN_ = String(req.idToken || '');
    const hasil = PK_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Punchku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Sheet KusessApp (UsersGuru). */
function induk_() {
  if (!INDUK_) INDUK_ = SpreadsheetApp.openById(PK_INDUK_ID);
  return INDUK_;
}

/* ============================ Pengesahan token Firebase (salinan Kelasku) ============================ */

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
  const kunci = 'pk_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== PK_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + PK_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + PK_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PK_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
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


/* ============================ Guru (tab UsersGuru) & akses (salinan Kelasku) ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function adminTetap_(emel) { return PK_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }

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
  const cache = CacheService.getScriptCache(), kunci = 'pk_guru_v1';
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const out = { baris: [], nama: [], emel: [], petaEmel: {}, lajurNama: -1, ralat: '' };
  try {
    const ss = induk_();
    let sh = ss.getSheetByName(PK_GURU_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === PK_GURU_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + PK_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; out.lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + PK_GURU_TAB + '.');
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

/** Pengguna semasa mesti guru dalam UsersGuru atau admin MyKUSESS. Pulangkan {emel, nama, admin, guru}. */
function wajibGuru_() {
  if (!SESI_ || !SESI_.email) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const emel = SESI_.email, g = guru_(), saya = guruIkutEmel_(g, emel);
  if (!saya && !adminTetap_(emel)) {
    throw new Error(g.ralat
      ? 'TIADA_AKSES: Senarai guru tidak dapat disemak buat masa ini. Cuba lagi sebentar atau hubungi admin MyKUSESS.'
      : guruPindah_(g, emel) ? 'TIADA_AKSES: Akaun ' + emel + ' bertanda TPS (telah pindah sekolah) dalam senarai guru ' + NAMA_SEKOLAH + ', jadi akses ke Punchku sudah ditamatkan. Jika ini silap, hubungi admin MyKUSESS.'
      : 'TIADA_AKSES: Akaun ' + emel + ' tiada dalam senarai guru dan staf ' + NAMA_SEKOLAH + '. Punchku hanya untuk guru dan staf sekolah ini.');
  }
  // Semua emel peribadi guru ini (emel yang dikongsi oleh guru berlainan, cth emel pejabat, tidak dikira)
  const semuaEmel = saya ? g.emel[saya.indeks].filter(e => g.petaEmel[e] === saya.indeks) : [];
  if (semuaEmel.indexOf(kecil_(emel)) < 0) semuaEmel.push(kecil_(emel));
  // Admin MyKUSESS dikenali melalui mana-mana emel peribadinya (ID DELIMa atau @kusess.edu.my pada baris UsersGuru yang sama)
  return { emel, nama: saya ? saya.nama : (SESI_.nama || emel), admin: semuaEmel.some(adminTetap_), guru: saya, semuaEmel };
}

/* ============================ Pembantu ============================ */

function harta_() { return PropertiesService.getScriptProperties(); }
function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), PK_TZ, 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return masaKini_().slice(0, 10); }
function teks_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function selamat_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function eh_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function json_(s, lalai) { try { const v = JSON.parse(s); return v == null ? lalai : v; } catch (e) { return lalai; } }
/** Kunci seorang ahli: nama tanpa mengira huruf besar / kecil dan ruang berlebihan (emel boleh lebih daripada satu bagi orang yang sama). */
function kunciNama_(n) { return kecil_(ruang_(n)); }

/* Tarikh ialah teks "yyyy-MM-dd" (waktu Malaysia); kiraan hari dibuat dalam UTC supaya tidak terjejas oleh zon pelayan. */
function tarikhSah_(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function bulanSah_(b) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(b || '')); }
function keUtc_(t) { return new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10))); }
function tambahHari_(t, n) { return new Date(keUtc_(t).getTime() + n * 86400000).toISOString().slice(0, 10); }
function hariMinggu_(t) { return keUtc_(t).getUTCDay(); }     // 0 = Ahad
function akhirBulan_(b) { return new Date(Date.UTC(+b.slice(0, 4), +b.slice(5, 7), 0)).toISOString().slice(0, 10); }
const PK_HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const PK_BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
function tarikhPenuh_(t) { const d = keUtc_(t); return PK_HARI[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + PK_BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
function tarikhRingkas_(t) { const d = keUtc_(t); return d.getUTCDate() + ' ' + PK_BULAN[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCFullYear(); }
function namaBulan_(b) { return PK_BULAN[+b.slice(5, 7) - 1] + ' ' + b.slice(0, 4); }
/** 'HH:mm' atau 'HH:mm:ss' yang sah? */
function masaSah_(s) { return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(s || '')); }
/** Minit sejak tengah malam bagi 'HH:mm[:ss]' (saat diabaikan); NaN jika tidak sah. */
function minit_(s) { return masaSah_(s) ? +String(s).slice(0, 2) * 60 + +String(s).slice(3, 5) : NaN; }
/** '07:18:05' → '7:18 pagi' (untuk PDF). */
function jam12_(s) {
  if (!masaSah_(s)) return '';
  const j = +String(s).slice(0, 2);
  return (j % 12 === 0 ? 12 : j % 12) + ':' + String(s).slice(3, 5) + (j < 12 ? ' pagi' : j === 12 ? ' tgh hari' : j < 19 ? ' petang' : ' malam');
}
/** Jarak (meter) antara dua titik di permukaan bumi (formula haversine). */
function jarak_(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = x => x * Math.PI / 180, dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.pow(Math.sin(dLng / 2), 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* ============================ Tetapan (Script Property PK_TETAPAN) ============================
 * {lat, lng, jejari, ketepatan, mula, waktu: {guru: {m, b, bj}, staf: {m, b, bj}}, hariKerja: [0..6], staf: [nama], pentadbir: [nama], masa, oleh}
 * waktu: m = masuk, b = balik, bj = balik pada hari Jumaat (waktuHari_ memilihnya mengikut tarikh).
 * lat / lng = null selagi admin belum menetapkan titik sekolah: tiada rekod boleh dibuat sehingga itu.
 * mula = tarikh Punchku mula digunakan (diisi sendiri apabila kawasan pertama kali disimpan; admin boleh mengubahnya). Hari sebelum tarikh
 * itu bukan "hari bekerja" dalam kiraan, supaya bulan pertama tidak dipenuhi "tidak hadir" bagi hari sebelum modul ini wujud.
 * staf / pentadbir disimpan sebagai NAMA seperti dalam UsersGuru (seorang boleh ada lebih daripada satu emel). */

function tetapan_() {
  if (TETAPAN_) return TETAPAN_;
  const t = json_(harta_().getProperty('PK_TETAPAN') || '{}', {});
  const waktu = k => {
    const w = (t.waktu || {})[k] || {}, m = masaSah_(w.m) ? w.m.slice(0, 5) : PK_WAKTU_LALAI[k].m, b = masaSah_(w.b) ? w.b.slice(0, 5) : PK_WAKTU_LALAI[k].b;
    // tetapan yang disimpan sebelum v1.2.0 tiada bj: guru memakai lalai Jumaat (12:00), staf memakai waktu balik biasanya
    return { m, b, bj: masaSah_(w.bj) ? w.bj.slice(0, 5) : jumaatLalai_(k, m, b) };
  };
  const ada = typeof t.lat === 'number' && typeof t.lng === 'number' && isFinite(t.lat) && isFinite(t.lng);
  TETAPAN_ = {
    lat: ada ? t.lat : null, lng: ada ? t.lng : null,
    jejari: PK_JEJARI.indexOf(t.jejari) >= 0 ? t.jejari : 200, ketepatan: PK_KETEPATAN.indexOf(t.ketepatan) >= 0 ? t.ketepatan : 100,
    mula: tarikhSah_(t.mula) ? t.mula : '',
    waktu: { guru: waktu('guru'), staf: waktu('staf') },
    hariKerja: Array.isArray(t.hariKerja) && t.hariKerja.length ? t.hariKerja.filter(h => h >= 0 && h <= 6) : PK_HARI_KERJA_LALAI.slice(),
    staf: Array.isArray(t.staf) ? t.staf.map(String) : [], pentadbir: Array.isArray(t.pentadbir) ? t.pentadbir.map(String) : [],
    amaranTiadaMasuk: PK_AMARAN_TM.indexOf(t.amaranTiadaMasuk) >= 0 ? t.amaranTiadaMasuk : PK_AMARAN_TM_LALAI,
    masa: t.masa || '', oleh: t.oleh || ''
  };
  return TETAPAN_;
}
/** Waktu balik hari Jumaat apabila admin belum menetapkannya: guru 12:00 tengah hari (jika selepas waktu masuk), staf seperti hari lain. */
function jumaatLalai_(kump, m, b) { return kump === 'guru' && PK_WAKTU_LALAI.guru.bj > m ? PK_WAKTU_LALAI.guru.bj : b; }
function kumpNama_(t, nama) { const k = kunciNama_(nama); return t.staf.some(n => kunciNama_(n) === k) ? 'staf' : 'guru'; }
function pentadbirNama_(t, nama) { const k = kunciNama_(nama); return t.pentadbir.some(n => kunciNama_(n) === k); }

/** Semua ahli (guru dan staf dalam UsersGuru yang tidak bertanda TPS), satu bagi setiap nama, tersusun: [{nama, kump, pentadbir}]. */
function orang_() {
  const g = guru_(), t = tetapan_(), sudah = {}, out = [];
  g.nama.forEach(n => {
    const k = kunciNama_(n);
    if (!k || sudah[k] || tps_(n)) return;
    sudah[k] = 1;
    out.push({ nama: n, kump: kumpNama_(t, n), pentadbir: pentadbirNama_(t, n) });
  });
  return out.sort((a, b) => (a.nama < b.nama ? -1 : a.nama > b.nama ? 1 : 0));
}

/** Pengguna semasa (wajibGuru_) + kumpulan dan peranan Punchku: {…, kump: 'guru' | 'staf', pentadbir}. Admin sentiasa boleh melihat laporan. */
function wajibOrang_() {
  const saya = wajibGuru_(), t = tetapan_();
  saya.kump = kumpNama_(t, saya.nama);
  saya.pentadbir = saya.admin || pentadbirNama_(t, saya.nama);
  return saya;
}
function wajibPentadbir_() {
  const saya = wajibOrang_();
  if (!saya.pentadbir) throw new Error('AKSES_DITOLAK: Laporan kehadiran semua guru dan staf hanya untuk pentadbir dan admin MyKUSESS.');
  return saya;
}
function wajibAdmin_(apa) {
  const saya = wajibOrang_();
  if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS boleh ' + apa + '.');
  return saya;
}

/* ============================ Sheet rekod ============================ */

/** Sheet rekod Punchku. cipta = true: dicipta jika belum ada (dipanggil di dalam kunci skrip sahaja). Sheet yang sudah didaftarkan tetapi
 *  tidak dapat dibuka TIDAK diganti dengan yang baharu (rekod tidak boleh berpecah kepada dua Sheet tanpa disedari). */
function buku_(cipta) {
  if (SS_) return SS_;
  const id = harta_().getProperty('PK_SS');
  if (id) {
    try { SS_ = SpreadsheetApp.openById(id); }
    catch (e) { throw new Error('Google Sheet rekod Punchku tidak dapat dibuka. Hubungi admin MyKUSESS. (' + String((e && e.message) || e).slice(0, 120) + ')'); }
    return SS_;
  }
  if (!cipta) return null;
  SS_ = SpreadsheetApp.create(PK_NAMA_BUKU);
  try { SS_.setSpreadsheetTimeZone(PK_TZ); } catch (e) {}
  harta_().setProperty('PK_SS', SS_.getId());
  return SS_;
}
/** Tab dengan tajuk `hdr`; semua lajur berformat teks supaya tarikh, nombor waktu dan JSON tidak ditukar oleh Sheets. */
function tab_(nama, hdr, cipta) {
  const ss = buku_(cipta);
  if (!ss) return null;
  let sh = ss.getSheetByName(nama);
  if (!sh && cipta) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, sh.getMaxRows(), hdr.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]).setFontWeight('bold');
    sh.setFrozenRows(1);
    const kosong = ss.getSheetByName('Sheet1');
    if (kosong && kosong.getLastRow() === 0) { try { ss.deleteSheet(kosong); } catch (e) {} }
  } else if (sh && cipta && sh.getLastColumn() < hdr.length) {
    // tab yang dicipta oleh versi terdahulu: lajur baharu di hujung (jika ada kelak) diberi tajuk dan format teks
    const lama = sh.getLastColumn();
    sh.getRange(1, lama + 1, sh.getMaxRows(), hdr.length - lama).setNumberFormat('@');
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]).setFontWeight('bold');
  }
  return sh;
}
function idBaru_(awalan) {
  return awalan + Utilities.formatDate(new Date(), PK_TZ, 'yyMMddHHmmss') + ('00' + Math.floor(Math.random() * 1000)).slice(-3);
}
function nombor_(x) { const n = Number(x); return x === '' || x == null || !isFinite(n) ? null : n; }
/** r = baris tab Rekod (teks) → objek rekod; i = indeks baris data (0 = baris 2). */
function rekodBaris_(r, i) {
  return { baris: i + 2, id: r[PK_L.id], tarikh: r[PK_L.tarikh], nama: r[PK_L.nama], emel: r[PK_L.emel], kump: r[PK_L.kump] === 'staf' ? 'staf' : 'guru',
    masuk: masaSah_(r[PK_L.masuk]) ? r[PK_L.masuk] : '', jarakMasuk: nombor_(r[PK_L.jarakMasuk]), tepatMasuk: nombor_(r[PK_L.tepatMasuk]),
    keluar: masaSah_(r[PK_L.keluar]) ? r[PK_L.keluar] : '', jarakKeluar: nombor_(r[PK_L.jarakKeluar]), tepatKeluar: nombor_(r[PK_L.tepatKeluar]),
    hadMasuk: r[PK_L.hadMasuk] || '', hadBalik: r[PK_L.hadBalik] || '', lewat: Number(r[PK_L.lewat]) || 0, awal: Number(r[PK_L.awal]) || 0,
    manual: r[PK_L.manual] || '', catatan: r[PK_L.catatan] || '', kemas: r[PK_L.kemas] || '', slip: slipBaca_(r[PK_L.slip]) };
}
/** Sel Time Slip (JSON) → [{k, jk, m, jm, s}]; entri yang tidak sah dibuang. Tab lama tanpa lajur ini memberi []. */
function slipBaca_(sel) {
  const v = json_(sel || '[]', []);
  return (Array.isArray(v) ? v : []).filter(x => x && masaSah_(x.k))
    .map(x => ({ k: x.k, jk: nombor_(x.jk), m: masaSah_(x.m) ? x.m : '', jm: nombor_(x.jm), s: teks_(x.s).slice(0, PK_MAKS_SEBAB_SLIP) }));
}
/** Tempoh satu time slip dalam minit (0 jika belum masuk semula). */
function slipMinit_(x) { return x.m ? Math.max(0, minit_(x.m) - minit_(x.k)) : 0; }
function slipJumlah_(slip) { return slip.reduce((n, x) => n + slipMinit_(x), 0); }
/** Time slip yang masih terbuka (keluar sebentar, belum masuk semula), atau null. */
function slipBuka_(r) { const x = r && r.slip.length ? r.slip[r.slip.length - 1] : null; return x && !x.m ? x : null; }
/** Time slip untuk antara muka: [{k, m, s, min}] (jarak tidak dihantar). */
function slipKlien_(slip) { return (slip || []).map(x => ({ k: x.k, m: x.m, s: x.s, min: slipMinit_(x) })); }
/** Satu time slip sebagai teks (PDF): 'Time slip 10:30 pagi – 11:45 pagi (75 min): Mesyuarat'. `hariIni` = tarikh rekod itu ialah hari ini. */
function slipTeks_(x, hariIni) {
  return 'Time slip ' + jam12_(x.k) + ' – ' + (x.m ? jam12_(x.m) + ' (' + x.min + ' min)' : hariIni ? 'belum masuk semula' : 'tiada rekod masuk semula') + (x.s ? ': ' + x.s : '');
}
/** Semua rekod satu bulan ('yyyy-MM'). */
function bacaBulan_(bulan) {
  const sh = tab_('Rekod ' + bulan, PK_HDR, false);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, PK_HDR.length).getDisplayValues().map(rekodBaris_).filter(x => x.id && tarikhSah_(x.tarikh) && x.nama);
}
/** Rekod seorang pada satu tarikh: lajur Tarikh dan Nama dibaca untuk mencari barisnya, kemudian baris itu sahaja dibaca penuh. */
function rekodOrang_(tarikh, nama) {
  const sh = tab_('Rekod ' + tarikh.slice(0, 7), PK_HDR, false);
  if (!sh || sh.getLastRow() < 2) return null;
  const n = sh.getLastRow() - 1, v = sh.getRange(2, PK_L.tarikh + 1, n, 2).getDisplayValues(), k = kunciNama_(nama);
  for (let i = n - 1; i >= 0; i--) {          // rekod hari ini berada di bahagian bawah tab
    if (v[i][0] === tarikh && kunciNama_(v[i][1]) === k) return rekodBaris_(sh.getRange(i + 2, 1, 1, PK_HDR.length).getDisplayValues()[0], i);
  }
  return null;
}
/** Tulis satu rekod (baris sedia ada jika r.baris, selainnya baris baharu). Dipanggil di dalam kunci skrip sahaja. */
function tulisRekod_(sh, r) {
  const teks = x => (x === null || x === undefined ? '' : String(x));
  const baris = [r.id, r.tarikh, r.nama, r.emel, r.kump, r.masuk, teks(r.jarakMasuk), teks(r.tepatMasuk), r.keluar, teks(r.jarakKeluar), teks(r.tepatKeluar),
    r.hadMasuk, r.hadBalik, String(r.lewat || 0), String(r.awal || 0), r.manual, r.catatan, r.kemas,
    r.slip && r.slip.length ? JSON.stringify(r.slip) : '', r.slip && r.slip.length ? String(slipJumlah_(r.slip)) : ''].map(selamat_);
  sh.getRange(r.baris || sh.getLastRow() + 1, 1, 1, baris.length).setValues([baris]);
  SpreadsheetApp.flush();
}
function rekodBaharu_(tarikh, o, emel, w) {
  return { baris: 0, id: idBaru_('P'), tarikh, nama: o.nama, emel: kecil_(emel), kump: o.kump, masuk: '', jarakMasuk: null, tepatMasuk: null, keluar: '', jarakKeluar: null, tepatKeluar: null,
    hadMasuk: w.m, hadBalik: w.b, lewat: 0, awal: 0, manual: '', catatan: '', kemas: '', slip: [] };
}
/** Rekod untuk antara muka (tanpa emel dan nombor baris). */
function rekodKlien_(r) {
  return r ? { tarikh: r.tarikh, masuk: r.masuk, keluar: r.keluar, lewat: r.lewat, awal: r.awal, jarakMasuk: r.jarakMasuk, jarakKeluar: r.jarakKeluar,
    hadMasuk: r.hadMasuk, hadBalik: r.hadBalik, manual: !!r.manual, catatan: r.catatan, slip: slipKlien_(r.slip) } : null;
}
/** Waktu bekerja satu kumpulan: {m, b, bj}. */
function waktuKump_(t, kump) { return t.waktu[kump === 'staf' ? 'staf' : 'guru']; }
/** Waktu bekerja satu kumpulan PADA SATU TARIKH → {m, b}: pada hari Jumaat waktu balik ialah bj. */
function waktuHari_(t, kump, tarikh) { const w = waktuKump_(t, kump); return { m: w.m, b: hariMinggu_(tarikh) === PK_JUMAAT ? w.bj : w.b }; }
function jarakTeks_(m) { return m >= 1000 ? (Math.round(m / 100) / 10) + ' km' : Math.round(m) + ' m'; }

/* ============================ Takwimku (hari cuti) dan e-Relief (sebab tidak hadir) ============================ */

/** POST JSON ke API modul MyKUSESS yang lain → data. Sebarang kegagalan dilontar (pemanggil menangkapnya: Punchku tidak boleh tergendala). */
function panggilModul_(url, fn, args, token) {
  const res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ fn, args, idToken: token || '' }),
    muteHttpExceptions: true, followRedirects: true });
  if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
  const j = JSON.parse(res.getContentText());
  if (!j || !j.ok) throw new Error(String((j && j.error) || 'jawapan tidak sah').replace(/^[A-Z_]+:\s*/, '').slice(0, 120));
  return j.data;
}

/**
 * Hari cuti dalam [dari, hingga] daripada kalendar Umum Takwimku → {senarai: [{mula, akhir, tajuk, semua}], ralat}. Dicache sejam.
 * - Cuti umum (acara automatik `auto: 'cuti'`, atau tajuk bermula "Cuti umum"): `semua = true`, iaitu cuti bagi guru DAN staf.
 * - Acara kalendar Umum lain yang tajuknya bermula "Cuti" (cuti persekolahan KPM, cuti peristiwa, cuti perayaan tambahan): cuti bagi GURU
 *   sahaja; staf tetap bekerja. Acara lain (cth "Hari pertama persekolahan") bukan cuti.
 */
function cuti_(dari, hingga) {
  const cache = CacheService.getScriptCache(), kunci = 'pk_cuti_v1_' + dari + '_' + hingga;
  const c = cache.get(kunci);
  if (c) { const v = json_(c, null); if (v && Array.isArray(v.senarai)) return v; }
  const out = { senarai: [], ralat: '' };
  try {
    const d = panggilModul_(PK_URL_TAKWIMKU, 'senarai', [dari, hingga], '');
    ((d && d.acara) || []).forEach(a => {
      if (!a || a.k !== 'umum' || !tarikhSah_(a.mula)) return;
      const tajuk = teks_(a.tajuk), umum = a.auto === 'cuti' || /^cuti umum/i.test(tajuk);
      if (!umum && !/^cuti(?![a-z])/i.test(tajuk)) return;
      out.senarai.push({ mula: a.mula, akhir: tarikhSah_(a.akhir) && a.akhir >= a.mula ? a.akhir : a.mula, tajuk: tajuk.slice(0, 80), semua: umum });
    });
  } catch (e) { out.ralat = String((e && e.message) || e).slice(0, 160); }
  try { const s = JSON.stringify(out); if (s.length < 90000) cache.put(kunci, s, out.ralat ? 120 : 3600); } catch (e) {}
  return out;
}
function cutiBulan_(bulan) { return cuti_(bulan + '-01', akhirBulan_(bulan)); }
/** Jenis satu tarikh bagi satu kumpulan → {bekerja, sebab}: sebelum Punchku digunakan, cuti (nama cutinya), bukan hari bekerja, atau hari bekerja. */
function jenisHari_(tarikh, kump, t, cuti) {
  if (t.mula && tarikh < t.mula) return { bekerja: false, sebab: 'Sebelum Punchku mula digunakan' };
  const c = cuti.senarai.filter(x => x.mula <= tarikh && x.akhir >= tarikh && (x.semua || kump !== 'staf'))[0];
  if (c) return { bekerja: false, sebab: c.tajuk };
  if (t.hariKerja.indexOf(hariMinggu_(tarikh)) < 0) return { bekerja: false, sebab: 'Bukan hari bekerja (' + PK_HARI[hariMinggu_(tarikh)] + ')' };
  return { bekerja: true, sebab: '' };
}

/**
 * Ketidakhadiran yang dimaklumkan dalam e-Relief bagi [dari, hingga] → {peta: {kunci nama: [{mula, hingga, sebab}]}, ralat}. Dicache 5 minit.
 * API e-Relief dipanggil dengan token pemanggil sendiri (pemanggil ialah ahli UsersGuru, jadi e-Relief menerimanya); hanya nama, tarikh
 * dan sebab diambil.
 */
function relief_(dari, hingga) {
  const cache = CacheService.getScriptCache(), kunci = 'pk_relief_v1_' + dari + '_' + hingga;
  const c = cache.get(kunci);
  if (c) { const v = json_(c, null); if (v && v.peta) return v; }
  const out = { peta: {}, ralat: '' };
  try {
    const d = panggilModul_(PK_URL_ERELIEF, 'senarai', [dari, hingga], TOKEN_);
    ((d && d.rekod) || []).forEach(r => {
      const k = kunciNama_(r && r.nama);
      if (!k || !tarikhSah_(r.mula)) return;
      (out.peta[k] = out.peta[k] || []).push({ mula: r.mula, hingga: tarikhSah_(r.hingga) && r.hingga >= r.mula ? r.hingga : r.mula, sebab: teks_(r.sebab).slice(0, 80) });
    });
  } catch (e) { out.ralat = String((e && e.message) || e).slice(0, 160); }
  try { const s = JSON.stringify(out); if (s.length < 90000) cache.put(kunci, s, out.ralat ? 60 : 300); } catch (e) {}
  return out;
}
/** e-Relief bagi satu bulan penuh. SEMUA paparan (laporan harian, laporan bulanan, Rekod saya) memakai julat bulan yang sama supaya
 *  berkongsi satu cache: panggilan ke API e-Relief ialah bahagian paling perlahan (beberapa saat), jadi ia dibuat sekali setiap 5 minit
 *  bagi setiap bulan, bukan sekali bagi setiap tab atau tarikh. */
function reliefBulan_(bulan) { return relief_(bulan + '-01', akhirBulan_(bulan)); }
/** Sebab e-Relief seorang pada satu tarikh ('' jika tiada makluman). */
function sebabRelief_(R, nama, tarikh) {
  const s = (R.peta[kunciNama_(nama)] || []).filter(x => x.mula <= tarikh && x.hingga >= tarikh)[0];
  return s ? (s.sebab || 'Dimaklumkan') : '';
}

/* ============================ API: mula dan rekod ============================ */

/** Amaran daripada kiraan → {had, bulan, orang: [{nama, kump, bil}]}: ahli yang tiadaMasuk >= had, paling banyak dahulu. had 0 = dimatikan. */
function amaranSusun_(had, bulan, senarai) {
  return { had, bulan, orang: !had ? [] : senarai.filter(o => o.bil >= had).sort((a, b) => b.bil - a.bil || (a.nama < b.nama ? -1 : a.nama > b.nama ? 1 : 0)) };
}
/**
 * Amaran admin bagi satu bulan tanpa menjana laporan penuh (dipakai oleh muatAwal admin; tiada panggilan e-Relief). Kiraannya SAMA dengan
 * kira_ / hitungBulanan_: rekod keluar tanpa rekod masuk, pada hari bekerja kumpulan orang itu, bagi ahli dalam senarai semasa sahaja.
 */
function amaranBulan_(bulan) {
  const t = tetapan_(), had = t.amaranTiadaMasuk;
  if (!had) return amaranSusun_(0, bulan, []);
  const cuti = cutiBulan_(bulan), ahli = {}, kira = {};
  orang_().forEach(o => { ahli[kunciNama_(o.nama)] = o; });
  bacaBulan_(bulan).forEach(r => {
    const k = kunciNama_(r.nama), o = ahli[k];
    if (!o || r.masuk || !r.keluar || !jenisHari_(r.tarikh, o.kump, t, cuti).bekerja) return;
    kira[k] = (kira[k] || 0) + 1;
  });
  return amaranSusun_(had, bulan, Object.keys(kira).map(k => ({ nama: ahli[k].nama, kump: ahli[k].kump, bil: kira[k] })));
}

function tetapanAdmin_() {
  const t = tetapan_(), id = harta_().getProperty('PK_SS');
  return { tetapan: { lat: t.lat, lng: t.lng, jejari: t.jejari, ketepatan: t.ketepatan, mula: t.mula, waktu: t.waktu, hariKerja: t.hariKerja,
      amaranTiadaMasuk: t.amaranTiadaMasuk, masa: t.masa, oleh: t.oleh },
    orang: orang_(), pilihan: { jejari: PK_JEJARI, ketepatan: PK_KETEPATAN, amaranTiadaMasuk: PK_AMARAN_TM }, amaran: amaranBulan_(hariIni_().slice(0, 7)), bukuUrl: id ? 'https://docs.google.com/spreadsheets/d/' + id + '/edit' : '' };
}

/** Panggilan pertama: siapa pemanggil, kawasan sekolah, waktu bekerjanya, jenis hari ini dan rekodnya hari ini. Admin: tetapan penuh + senarai ahli. */
function muatAwal() {
  const saya = wajibOrang_(), t = tetapan_(), kini = masaKini_(), hari = kini.slice(0, 10), cuti = cutiBulan_(hari.slice(0, 7));
  const out = { versi: VERSI, peranan: saya.kump === 'staf' ? 'STAF' : 'GURU',
    saya: { emel: saya.emel, nama: saya.nama, admin: saya.admin, pentadbir: saya.pentadbir, kump: saya.kump },
    hariIni: hari, jam: kini.slice(11, 19), kawasan: { lat: t.lat, lng: t.lng, jejari: t.jejari, ketepatan: t.ketepatan },
    waktu: waktuHari_(t, saya.kump, hari), waktuSemua: waktuKump_(t, saya.kump), jenisHari: jenisHari_(hari, saya.kump, t, cuti), ralatTakwim: cuti.ralat,
    rekod: rekodKlien_(rekodOrang_(hari, saya.nama)) };
  if (saya.admin) out.admin = tetapanAdmin_();
  return out;
}

/**
 * Rekod masuk atau keluar. d = {jenis: 'masuk' | 'keluar' | 'slipKeluar' | 'slipMasuk', lat, lng, ketepatan, sebab?}. PELAYAN mengira jarak dari
 * titik sekolah dan menolak rekod di luar jejari, atau apabila ketepatan GPS lebih rendah daripada had. Masa = jam pelayan. Masuk: sekali
 * sehari. Keluar: boleh diulang (masa terakhir dipakai), dan boleh direkod tanpa masuk (orang yang terlupa merekod masuk; admin boleh
 * menambahnya kemudian).
 * TIME SLIP (v1.3.0): slipKeluar = keluar sebentar (`sebab` wajib; perlu rekod masuk, tiada rekod keluar, tiada time slip terbuka);
 * slipMasuk = masuk semula (menutup time slip yang terbuka). Kedua-duanya melalui pagar geografi yang sama. Time slip tidak mengubah lewat,
 * awal atau kiraan hadir; rekod keluar (balik) dengan time slip terbuka diterima dan time slip itu kekal tanpa masa masuk semula.
 * → {rekod, hariIni, jam, jenis}
 */
function rekod(d) {
  const saya = wajibOrang_(), t = tetapan_();
  d = d || {};
  const jenis = ['masuk', 'keluar', 'slipKeluar', 'slipMasuk'].indexOf(d.jenis) >= 0 ? d.jenis : '';
  if (!jenis) throw new Error('Jenis rekod tidak sah.');
  const sebab = jenis === 'slipKeluar' ? teks_(d.sebab).slice(0, PK_MAKS_SEBAB_SLIP) : '';
  if (jenis === 'slipKeluar' && sebab.length < 3) throw new Error('Nyatakan sebab anda keluar sebentar.');
  if (t.lat === null) throw new Error('Kawasan sekolah belum ditetapkan. Hubungi admin MyKUSESS.');
  const lat = d.lat, lng = d.lng, tepat = d.ketepatan;
  if (typeof lat !== 'number' || typeof lng !== 'number' || typeof tepat !== 'number' || !isFinite(lat) || !isFinite(lng) || !isFinite(tepat) ||
      Math.abs(lat) > 90 || Math.abs(lng) > 180 || tepat < 0) throw new Error('Lokasi tidak diterima. Benarkan akses lokasi pada telefon anda dan cuba lagi.');
  if (tepat > t.ketepatan) throw new Error('LOKASI_KABUR: Lokasi anda belum cukup tepat (±' + Math.round(tepat) + ' m; had ±' + t.ketepatan + ' m). Hidupkan GPS, berdiri di kawasan terbuka dan cuba lagi.');
  const jarak = Math.round(jarak_(t.lat, t.lng, lat, lng));
  if (jarak > t.jejari) throw new Error('LUAR_KAWASAN: Anda berada ' + jarakTeks_(jarak) + ' dari titik sekolah. Kehadiran hanya boleh direkod dalam jejari ' + t.jejari + ' m.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const kini = masaKini_(), hari = kini.slice(0, 10), jam = kini.slice(11, 19), w = waktuHari_(t, saya.kump, hari);
    const bekerja = jenisHari_(hari, saya.kump, t, cutiBulan_(hari.slice(0, 7))).bekerja;
    const sh = tab_('Rekod ' + hari.slice(0, 7), PK_HDR, true);
    let r = rekodOrang_(hari, saya.nama);
    if (jenis === 'masuk') {
      if (r && r.masuk) throw new Error('Anda sudah merekod masuk pada ' + jam12_(r.masuk) + ' hari ini.');
      if (r && r.keluar) throw new Error('Rekod keluar hari ini sudah ada (' + jam12_(r.keluar) + '). Hubungi admin MyKUSESS jika rekod masuk perlu ditambah.');
      r = r || rekodBaharu_(hari, saya, saya.emel, w);
      r.masuk = jam; r.jarakMasuk = jarak; r.tepatMasuk = Math.round(tepat);
      r.lewat = bekerja ? Math.max(0, minit_(jam) - minit_(r.hadMasuk)) : 0;
    } else if (jenis === 'slipKeluar') {
      // Time slip: keluar sebentar. Perlu rekod masuk hari ini, belum ada rekod keluar (balik), dan tiada time slip yang masih terbuka.
      if (!r || !r.masuk) throw new Error('Rekod masuk dahulu sebelum merekod keluar sebentar.');
      if (r.keluar) throw new Error('Rekod keluar hari ini sudah ada (' + jam12_(r.keluar) + '). Time slip tidak boleh direkod selepas itu.');
      const buka = slipBuka_(r);
      if (buka) throw new Error('Anda sedang keluar sebentar sejak ' + jam12_(buka.k) + '. Rekod masuk semula dahulu.');
      if (r.slip.length >= PK_MAKS_SLIP) throw new Error('Had ' + PK_MAKS_SLIP + ' time slip sehari sudah dicapai. Hubungi admin MyKUSESS.');
      r.slip.push({ k: jam, jk: jarak, m: '', jm: null, s: sebab });
    } else if (jenis === 'slipMasuk') {
      const buka = slipBuka_(r);
      if (!buka) throw new Error('Tiada time slip yang sedang terbuka.');
      if (r.keluar) throw new Error('Rekod keluar hari ini sudah ada (' + jam12_(r.keluar) + '). Hubungi admin MyKUSESS jika masa masuk semula perlu ditambah.');
      buka.m = jam; buka.jm = jarak;
    } else {
      // Keluar (balik). Time slip yang masih terbuka kekal tanpa masa masuk semula: orang yang terlupa menekan Rekod MASUK SEMULA.
      r = r || rekodBaharu_(hari, saya, saya.emel, w);
      r.keluar = jam; r.jarakKeluar = jarak; r.tepatKeluar = Math.round(tepat);
      r.awal = bekerja ? Math.max(0, minit_(r.hadBalik) - minit_(jam)) : 0;
    }
    r.kemas = kini;
    tulisRekod_(sh, r);
    return { rekod: rekodKlien_(r), hariIni: hari, jam, jenis };
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Kiraan kehadiran (dikongsi oleh Rekod saya, laporan dan PDF) ============================ */

function kiraKosong_() { return { hariBekerja: 0, dikira: 0, hadir: 0, lewat: 0, minit: 0, tiadaMasuk: 0, tiadaKeluar: 0, tidakHadir: 0, relief: 0, slip: 0, slipMinit: 0 }; }
/**
 * Tambah satu hari seorang ke dalam kiraan `a`. Hanya HARI BEKERJA dikira (rekod pada hari cuti dipaparkan tetapi tidak dikira).
 * - hadir = ada rekod masuk atau keluar. lewat / minit daripada rekod itu. tiadaKeluar = ada masuk tanpa keluar, bagi hari yang sudah lepas.
 * - tiadaMasuk (v1.3.1) = ada rekod keluar TANPA rekod masuk: orang itu dikira hadir, tetapi lewat tidak dapat ditentukan (lewat = 0), jadi
 *   ia dikira berasingan supaya tidak tersembunyi dalam "tepat masa". Admin menambah masa masuk melalui rekod manual.
 * - Tanpa rekod pada hari yang sudah lepas: `relief` jika dimaklumkan dalam e-Relief (TIDAK dikira dalam peratus), selainnya `tidakHadir`.
 * - Hari ini tanpa rekod belum dikira (hari belum tamat).
 * - slip = bilangan time slip; slipMinit = minit di luar bagi time slip yang sudah ditutup. Time slip TIDAK mengubah hadir, lewat atau peratus.
 */
function kira_(a, tarikh, hariIni, bekerja, r, relief) {
  if (!bekerja) return;
  a.hariBekerja++;
  if (r && (r.masuk || r.keluar)) {
    a.hadir++; a.dikira++;
    if (r.lewat > 0) { a.lewat++; a.minit += r.lewat; }
    if (r.masuk && !r.keluar && tarikh < hariIni) a.tiadaKeluar++;
    if (!r.masuk) a.tiadaMasuk++;
    if (r.slip && r.slip.length) { a.slip += r.slip.length; a.slipMinit += slipJumlah_(r.slip); }
  } else if (tarikh < hariIni) {
    if (relief) a.relief++; else { a.tidakHadir++; a.dikira++; }
  }
}
function peratus_(a) { return a.dikira ? Math.round(a.hadir / a.dikira * 100) : null; }

/** Rekod bulanan seorang → {bulan, nama, kump, waktu, hari: [...], ringkas, ralatRelief, ralatTakwim}. Hari cuti tanpa rekod tidak disenaraikan. */
function hitungSaya_(saya, bulan, nama) {
  if (!bulanSah_(bulan)) throw new Error('Bulan tidak sah.');
  let sasaran = { nama: saya.nama, kump: saya.kump };
  if (nama && kunciNama_(nama) !== kunciNama_(saya.nama)) {
    if (!saya.pentadbir) throw new Error('AKSES_DITOLAK: Anda hanya boleh melihat rekod kehadiran anda sendiri.');
    sasaran = orang_().filter(x => kunciNama_(x.nama) === kunciNama_(nama))[0];
    if (!sasaran) throw new Error('Nama itu tiada dalam senarai guru dan staf.');
  }
  const t = tetapan_(), hari = hariIni_(), mula = bulan + '-01', akhir = akhirBulan_(bulan), hingga = akhir < hari ? akhir : hari;
  const cuti = cutiBulan_(bulan), R = mula > hari ? { peta: {}, ralat: '' } : reliefBulan_(bulan), k = kunciNama_(sasaran.nama), peta = {};
  bacaBulan_(bulan).forEach(r => { if (kunciNama_(r.nama) === k) peta[r.tarikh] = r; });
  const senarai = [], a = kiraKosong_();
  for (let tk = mula; tk <= hingga; tk = tambahHari_(tk, 1)) {
    const j = jenisHari_(tk, sasaran.kump, t, cuti), r = peta[tk] || null;
    if (!j.bekerja && !r) continue;
    const relief = r && (r.masuk || r.keluar) ? '' : sebabRelief_(R, sasaran.nama, tk);
    kira_(a, tk, hari, j.bekerja, r, relief);
    senarai.push({ t: tk, bekerja: j.bekerja, cuti: j.sebab, masuk: r ? r.masuk : '', keluar: r ? r.keluar : '', lewat: r ? r.lewat : 0, awal: r ? r.awal : 0,
      manual: !!(r && r.manual), catatan: r ? r.catatan : '', relief, slip: r ? slipKlien_(r.slip) : [] });
  }
  a.peratus = peratus_(a);
  return { bulan, hariIni: hari, nama: sasaran.nama, kump: sasaran.kump, waktu: waktuKump_(t, sasaran.kump), hari: senarai.reverse(), ringkas: a, ralatRelief: R.ralat, ralatTakwim: cuti.ralat };
}
/** Rekod bulanan sendiri; pentadbir dan admin boleh menamakan orang lain. */
function rekodSaya(bulan, nama) {
  return hitungSaya_(wajibOrang_(), String(bulan || ''), nama ? String(nama) : '');
}

/* ============================ Laporan (pentadbir dan admin) ============================ */

/**
 * Laporan harian semua ahli → {tarikh, hariIni, jam, jenisHari: {guru, staf}, orang: [{nama, kump, status, masuk, keluar, lewat, awal, jarak, manual, catatan, relief}],
 *   ringkas: {guru: {bil, masuk, lewat, belum, relief}, staf: {…}}, ralatRelief, ralatTakwim}
 * status: 'hadir' (tepat masa) | 'lewat' | 'tiadaMasuk' (rekod keluar sahaja: hadir, tetapi masa masuk tidak direkod) |
 *   'relief' (tiada rekod, ada makluman e-Relief) | 'belum' (tiada rekod, tiada makluman).
 * ringkas.masuk = orang yang ada rekod (termasuk tiadaMasuk); ringkas.tiadaMasuk = sebahagian daripadanya yang tiada rekod masuk.
 */
function hitungHarian_(tarikh) {
  if (!tarikhSah_(tarikh)) throw new Error('Tarikh tidak sah.');
  const t = tetapan_(), hari = hariIni_();
  if (tarikh > hari) throw new Error('Tarikh laporan tidak boleh selepas hari ini.');
  const cuti = cutiBulan_(tarikh.slice(0, 7)), R = reliefBulan_(tarikh.slice(0, 7)), peta = {};
  bacaBulan_(tarikh.slice(0, 7)).forEach(r => { if (r.tarikh === tarikh) peta[kunciNama_(r.nama)] = r; });
  // slip = orang yang ada time slip pada tarikh itu; luar = sedang keluar sebentar (time slip terbuka, belum rekod keluar)
  const ringkas = { guru: { bil: 0, masuk: 0, lewat: 0, tiadaMasuk: 0, belum: 0, relief: 0, slip: 0, luar: 0 }, staf: { bil: 0, masuk: 0, lewat: 0, tiadaMasuk: 0, belum: 0, relief: 0, slip: 0, luar: 0 } };
  const satu = (nama, kump, r) => {
    const ada = !!(r && (r.masuk || r.keluar)), relief = ada ? '' : sebabRelief_(R, nama, tarikh), a = ringkas[kump];
    const status = ada ? (!r.masuk ? 'tiadaMasuk' : r.lewat > 0 ? 'lewat' : 'hadir') : relief ? 'relief' : 'belum';
    a.bil++;
    if (ada) { a.masuk++; if (!r.masuk) a.tiadaMasuk++; else if (r.lewat > 0) a.lewat++; } else if (relief) a.relief++; else a.belum++;
    const slip = r ? slipKlien_(r.slip) : [], luar = !!(r && !r.keluar && slipBuka_(r));
    if (slip.length) a.slip++;
    if (luar) a.luar++;
    return { nama, kump, status, masuk: r ? r.masuk : '', keluar: r ? r.keluar : '', lewat: r ? r.lewat : 0, awal: r ? r.awal : 0, jarak: r ? r.jarakMasuk : null,
      manual: !!(r && r.manual), catatan: r ? r.catatan : '', relief, slip, luar };
  };
  const sudah = {}, senarai = orang_().map(o => { const k = kunciNama_(o.nama); sudah[k] = 1; return satu(o.nama, o.kump, peta[k] || null); });
  // rekod orang yang tidak lagi dalam senarai (cth kemudian ditanda TPS): tetap dipaparkan supaya tiada rekod yang tersembunyi
  Object.keys(peta).forEach(k => { if (!sudah[k]) senarai.push(satu(peta[k].nama, peta[k].kump, peta[k])); });
  return { tarikh, hariIni: hari, jam: masaKini_().slice(11, 16), jenisHari: { guru: jenisHari_(tarikh, 'guru', t, cuti), staf: jenisHari_(tarikh, 'staf', t, cuti) },
    waktu: { guru: waktuHari_(t, 'guru', tarikh), staf: waktuHari_(t, 'staf', tarikh) }, orang: senarai, ringkas, ralatRelief: R.ralat, ralatTakwim: cuti.ralat };
}
function laporanHarian(tarikh) {
  wajibPentadbir_();
  return hitungHarian_(String(tarikh || ''));
}

/**
 * Laporan bulanan semua ahli → {bulan, hariIni, hariBekerja: {guru, staf}, orang: [{nama, kump, hariBekerja, hadir, lewat, minit, tiadaKeluar, tidakHadir, relief, peratus}],
 *   ringkas: {guru: {bil, peratus, pernahLewat, tiadaKeluar, tidakHadir}, staf: {…}}, amaran: {had, bulan, orang: [{nama, kump, bil}]},
 *   ralatRelief, ralatTakwim}. amaran = ahli yang tiada rekod masuk `had` kali atau lebih (had ditetapkan admin; 0 = dimatikan).
 * Hanya hari sehingga hari ini dikira. peratus = hadir ÷ (hari bekerja yang dikira, tidak termasuk hari yang dimaklumkan dalam e-Relief).
 */
function hitungBulanan_(bulan) {
  if (!bulanSah_(bulan)) throw new Error('Bulan tidak sah.');
  const t = tetapan_(), hari = hariIni_(), mula = bulan + '-01', akhir = akhirBulan_(bulan), hingga = akhir < hari ? akhir : hari;
  if (mula > hari) throw new Error('Bulan itu belum tiba.');
  const cuti = cutiBulan_(bulan), R = reliefBulan_(bulan), peta = {};
  bacaBulan_(bulan).forEach(r => { peta[kunciNama_(r.nama) + '|' + r.tarikh] = r; });
  const tarikhSemua = [], jenis = { guru: {}, staf: {} }, hariBekerja = { guru: 0, staf: 0 };
  for (let tk = mula; tk <= hingga; tk = tambahHari_(tk, 1)) {
    tarikhSemua.push(tk);
    ['guru', 'staf'].forEach(k => { jenis[k][tk] = jenisHari_(tk, k, t, cuti).bekerja; if (jenis[k][tk]) hariBekerja[k]++; });
  }
  const jumlah = { guru: kiraKosong_(), staf: kiraKosong_() }, ringkas = { guru: { bil: 0, pernahLewat: 0 }, staf: { bil: 0, pernahLewat: 0 } };
  const senarai = orang_().map(o => {
    const k = kunciNama_(o.nama), a = kiraKosong_();
    tarikhSemua.forEach(tk => {
      const r = peta[k + '|' + tk] || null;
      kira_(a, tk, hari, jenis[o.kump][tk], r, r && (r.masuk || r.keluar) ? '' : sebabRelief_(R, o.nama, tk));
    });
    const j = jumlah[o.kump];
    Object.keys(a).forEach(x => { j[x] += a[x]; });
    ringkas[o.kump].bil++;
    if (a.lewat) ringkas[o.kump].pernahLewat++;
    return { nama: o.nama, kump: o.kump, hariBekerja: a.hariBekerja, hadir: a.hadir, lewat: a.lewat, minit: a.minit, tiadaMasuk: a.tiadaMasuk, tiadaKeluar: a.tiadaKeluar, tidakHadir: a.tidakHadir, relief: a.relief, slip: a.slip, slipMinit: a.slipMinit, peratus: peratus_(a) };
  });
  ['guru', 'staf'].forEach(k => Object.assign(ringkas[k], { peratus: peratus_(jumlah[k]), tiadaMasuk: jumlah[k].tiadaMasuk, tiadaKeluar: jumlah[k].tiadaKeluar, tidakHadir: jumlah[k].tidakHadir, lewat: jumlah[k].lewat,
    slip: jumlah[k].slip, slipMinit: jumlah[k].slipMinit }));
  const amaran = amaranSusun_(t.amaranTiadaMasuk, bulan, senarai.map(o => ({ nama: o.nama, kump: o.kump, bil: o.tiadaMasuk })));
  return { bulan, hariIni: hari, hariBekerja, orang: senarai, ringkas, amaran, ralatRelief: R.ralat, ralatTakwim: cuti.ralat };
}
function laporanBulanan(bulan) {
  wajibPentadbir_();
  return hitungBulanan_(String(bulan || ''));
}

/* ============================ PDF (HTML → PDF di pelayan, dipulangkan sebagai base64; tiada fail disimpan dalam Drive) ============================ */

const PK_WARNA = '#4d7c0f';
const PK_CSS_PDF = 'body{font-family:Arial,Helvetica,sans-serif;color:#1b1f24;font-size:9.5pt}' +
  'h1{font-size:13pt;margin:0}h2{font-size:11.5pt;text-align:center;margin:14px 0 8px}h3{font-size:10.5pt;margin:16px 0 5px;color:#3f6212}' +
  'table{border-collapse:collapse;width:100%}th{background:' + PK_WARNA + ';color:#fff;padding:4px 4px;font-size:8pt;border:1px solid ' + PK_WARNA + '}' +
  'td{padding:3px 5px;border:1px solid #cfd8bd;font-size:8.5pt}.c{text-align:center}.m{color:#c62828;font-weight:bold;text-align:center}' +
  '.k{color:#5f6670}.info td{border:0;padding:2px 14px 2px 0;font-size:9pt}.nota{color:#5f6670;font-size:8pt;margin-top:8px;line-height:1.5}' +
  '.kepala{border-bottom:2px solid ' + PK_WARNA + ';padding-bottom:6px}.kecil{color:#5f6670;font-size:8.5pt}';
function pdf_(badan, nama) {
  const html = '<html><head><meta charset="utf-8"><style>' + PK_CSS_PDF + '</style></head><body>' + badan + '</body></html>';
  const bait = Utilities.newBlob(html, 'text/html', nama + '.html').getAs('application/pdf').getBytes();
  return { nama: nama.replace(/[\\/:*?"<>|]/g, '') + '.pdf', b64: Utilities.base64Encode(bait) };
}
function kepalaPdf_(tajuk) {
  return '<div class="kepala"><h1>' + eh_(NAMA_SEKOLAH.toUpperCase()) + '</h1><span class="kecil">Punchku · MyKUSESS · mykusess.web.app/punchku</span></div><h2>' + eh_(tajuk) + '</h2>';
}
function kakiPdf_(saya, ralat) {
  return (ralat ? '<p class="nota">Nota: ' + eh_(ralat) + '</p>' : '') +
    '<p class="nota">Masa direkod mengikut jam pelayan. Lokasi disahkan dengan GPS telefon semasa butang ditekan; rekod bertanda "manual" ditambah oleh admin.<br>' +
    'Dijana oleh Punchku pada ' + eh_(tarikhRingkas_(hariIni_())) + ', ' + eh_(jam12_(masaKini_().slice(11, 16))) + ' · ' + eh_(saya.nama) + '</p>';
}
function ralatSumber_(L) {
  return [L.ralatTakwim ? 'hari cuti daripada Takwimku tidak dapat dibaca' : '', L.ralatRelief ? 'makluman e-Relief tidak dapat dibaca' : ''].filter(String).join('; ');
}
function kumpSah_(k) { return k === 'staf' ? 'staf' : 'guru'; }

function htmlSaya_(L, saya) {
  const a = L.ringkas;
  let h = kepalaPdf_('REKOD KEHADIRAN ' + namaBulan_(L.bulan).toUpperCase()) +
    '<table class="info"><tr><td>Nama</td><td><b>' + eh_(L.nama) + '</b></td><td>Kumpulan</td><td><b>' + PK_KUMP[L.kump] + '</b></td></tr>' +
    '<tr><td>Waktu bekerja</td><td><b>' + eh_(jam12_(L.waktu.m) + ' – ' + jam12_(L.waktu.b)) + '</b>' + (L.waktu.bj !== L.waktu.b ? '<br>Jumaat hingga ' + eh_(jam12_(L.waktu.bj)) : '') + '</td><td>Hari hadir</td><td><b>' + a.hadir + ' daripada ' + a.hariBekerja + ' hari bekerja</b></td></tr>' +
    '<tr><td>Lewat</td><td><b>' + a.lewat + ' kali (' + a.minit + ' minit)</b></td><td>Tiada rekod keluar</td><td><b>' + a.tiadaKeluar + ' hari</b></td></tr>' +
    '<tr><td>Tiada rekod masuk</td><td><b>' + a.tiadaMasuk + ' hari</b></td><td>Time slip</td><td><b>' + a.slip + ' kali (' + a.slipMinit + ' minit di luar)</b></td></tr></table><br>' +
    '<table><tr><th style="width:62px">Tarikh</th><th style="width:52px">Hari</th><th style="width:70px">Masuk</th><th style="width:70px">Keluar</th><th style="width:60px">Lewat (min)</th><th style="text-align:left">Catatan</th></tr>';
  L.hari.slice().reverse().forEach(x => {
    const cat = [!x.bekerja ? x.cuti : '', !x.masuk && !x.keluar ? (x.relief ? 'e-Relief: ' + x.relief : x.t < L.hariIni ? 'Tiada rekod' : 'Belum direkod') : '',
      x.masuk && !x.keluar && x.t < L.hariIni ? 'Tiada rekod keluar' : '', !x.masuk && x.keluar ? 'Tiada rekod masuk' : '', x.awal > 0 ? 'Keluar ' + x.awal + ' minit lebih awal' : '', x.manual ? 'Manual: ' + x.catatan : '']
      .concat((x.slip || []).map(s => slipTeks_(s, x.t === L.hariIni && !x.keluar))).filter(String).join('; ');
    h += '<tr><td class="c">' + eh_(tarikhRingkas_(x.t)) + '</td><td class="c">' + PK_HARI[hariMinggu_(x.t)] + '</td><td class="c">' + (eh_(jam12_(x.masuk)) || '&ndash;') + '</td><td class="c">' +
      (eh_(jam12_(x.keluar)) || '&ndash;') + '</td><td class="' + (x.lewat ? 'm' : 'c') + '">' + (x.lewat || '') + '</td><td>' + eh_(cat) + '</td></tr>';
  });
  if (!L.hari.length) h += '<tr><td colspan="6" class="c k">Tiada hari bekerja atau rekod dalam bulan ini setakat ini.</td></tr>';
  return h + '</table>' + kakiPdf_(saya, ralatSumber_(L));
}
function pdfSaya(bulan, nama) {
  const saya = wajibOrang_(), L = hitungSaya_(saya, String(bulan || ''), nama ? String(nama) : '');
  return pdf_(htmlSaya_(L, saya), 'Punchku ' + L.nama + ' ' + L.bulan);
}

function htmlHarian_(L, kump, saya) {
  const a = L.ringkas[kump], jh = L.jenisHari[kump], org = L.orang.filter(o => o.kump === kump);
  let h = kepalaPdf_('LAPORAN KEHADIRAN HARIAN ' + PK_KUMP[kump].toUpperCase()) +
    '<table class="info"><tr><td>Tarikh</td><td><b>' + eh_(tarikhPenuh_(L.tarikh)) + '</b></td><td>Waktu bekerja</td><td><b>' + eh_(jam12_(L.waktu[kump].m) + ' – ' + jam12_(L.waktu[kump].b)) + '</b></td></tr>' +
    '<tr><td>Sudah masuk</td><td><b>' + a.masuk + ' daripada ' + a.bil + '</b> (' + a.lewat + ' lewat' + (a.tiadaMasuk ? ', ' + a.tiadaMasuk + ' tiada rekod masuk' : '') + ')</td><td>Tiada rekod</td><td><b>' + a.belum + '</b> tanpa makluman, <b>' + a.relief + '</b> dalam e-Relief</td></tr>' +
    (a.slip ? '<tr><td>Time slip</td><td><b>' + a.slip + ' orang</b>' + (a.luar ? ' (' + a.luar + ' belum masuk semula)' : '') + '</td><td></td><td></td></tr>' : '') + '</table>' +
    (jh.bekerja ? '' : '<p class="nota"><b>' + eh_(jh.sebab) + '.</b> Hari ini bukan hari bekerja bagi ' + PK_KUMP[kump].toLowerCase() + '; ketiadaan rekod bukan ketidakhadiran.</p>') + '<br>';
  const jadual = (tajuk, senarai, catatan) => !senarai.length ? '' : '<h3>' + tajuk + ' (' + senarai.length + ')</h3><table><tr><th style="width:22px">Bil</th><th style="text-align:left">Nama</th><th style="width:70px">Masuk</th>' +
    '<th style="width:70px">Keluar</th><th style="width:60px">Lewat (min)</th><th style="text-align:left;width:32%">Catatan</th></tr>' +
    senarai.map((o, i) => '<tr><td class="c">' + (i + 1) + '</td><td>' + eh_(o.nama) + '</td><td class="c">' + (eh_(jam12_(o.masuk)) || '&ndash;') + '</td><td class="c">' + (eh_(jam12_(o.keluar)) || '&ndash;') +
      '</td><td class="' + (o.lewat ? 'm' : 'c') + '">' + (o.lewat || '') + '</td><td>' + eh_(catatan(o)) + '</td></tr>').join('') + '</table>';
  const catHadir = o => [o.manual ? 'Manual: ' + o.catatan : '', o.awal > 0 ? 'Keluar ' + o.awal + ' minit lebih awal' : '', !o.masuk && o.keluar ? 'Tiada rekod masuk' : '']
    .concat((o.slip || []).map(s => slipTeks_(s, L.tarikh === L.hariIni && !o.keluar))).filter(String).join('; ');
  h += jadual('Tiada rekod, tiada makluman', org.filter(o => o.status === 'belum'), () => (L.tarikh === L.hariIni ? 'Belum masuk setakat ' + jam12_(L.jam) : 'Tiada rekod'));
  h += jadual('Tiada rekod, dimaklumkan dalam e-Relief', org.filter(o => o.status === 'relief'), o => o.relief);
  h += jadual('Lewat', org.filter(o => o.status === 'lewat').sort((x, y) => y.lewat - x.lewat), catHadir);
  h += jadual('Tiada rekod masuk (rekod keluar sahaja)', org.filter(o => o.status === 'tiadaMasuk'), catHadir);
  h += jadual('Hadir tepat masa', org.filter(o => o.status === 'hadir'), catHadir);
  if (!org.length) h += '<p class="nota">Tiada ' + PK_KUMP[kump].toLowerCase() + ' dalam senarai.</p>';
  return h + kakiPdf_(saya, ralatSumber_(L));
}
function pdfHarian(tarikh, kump) {
  const saya = wajibPentadbir_(), L = hitungHarian_(String(tarikh || '')), k = kumpSah_(kump);
  return pdf_(htmlHarian_(L, k, saya), 'Punchku Harian ' + PK_KUMP[k] + ' ' + L.tarikh);
}

function htmlBulanan_(L, kump, saya) {
  const a = L.ringkas[kump], org = L.orang.filter(o => o.kump === kump);
  let h = kepalaPdf_('LAPORAN KEHADIRAN BULANAN ' + PK_KUMP[kump].toUpperCase() + ' · ' + namaBulan_(L.bulan).toUpperCase()) +
    '<table class="info"><tr><td>Hari bekerja setakat ' + eh_(tarikhRingkas_(L.hariIni < akhirBulan_(L.bulan) ? L.hariIni : akhirBulan_(L.bulan))) + '</td><td><b>' + L.hariBekerja[kump] + ' hari</b></td>' +
    '<td>Purata kehadiran</td><td><b>' + (a.peratus === null ? '–' : a.peratus + '%') + '</b></td></tr>' +
    '<tr><td>Pernah lewat</td><td><b>' + a.pernahLewat + ' daripada ' + a.bil + ' orang</b> (' + a.lewat + ' kali)</td><td>Tiada rekod keluar</td><td><b>' + a.tiadaKeluar + ' kali</b></td></tr>' +
    '<tr><td>Tiada rekod masuk</td><td><b>' + a.tiadaMasuk + ' kali</b></td><td></td><td></td></tr></table><br>' +
    '<table><tr><th style="width:22px">Bil</th><th style="text-align:left">Nama</th><th style="width:48px">Hadir</th><th style="width:44px">Lewat</th><th style="width:52px">Minit lewat</th>' +
    '<th style="width:52px">Tiada masuk</th><th style="width:52px">Tiada keluar</th><th style="width:52px">Tidak hadir</th><th style="width:52px">e-Relief</th><th style="width:62px">Time slip</th><th style="width:40px">%</th></tr>';
  org.forEach((o, i) => {
    h += '<tr><td class="c">' + (i + 1) + '</td><td>' + eh_(o.nama) + '</td><td class="c">' + o.hadir + ' / ' + o.hariBekerja + '</td><td class="' + (o.lewat ? 'm' : 'c') + '">' + o.lewat + '</td><td class="c">' + o.minit +
      '</td><td class="' + (o.tiadaMasuk ? 'm' : 'c') + '">' + o.tiadaMasuk + '</td><td class="c">' + o.tiadaKeluar + '</td><td class="' + (o.tidakHadir ? 'm' : 'c') + '">' + o.tidakHadir + '</td><td class="c">' + o.relief + '</td><td class="c">' + (o.slip ? o.slip + ' (' + o.slipMinit + ' min)' : '') + '</td><td class="c">' + (o.peratus === null ? '&ndash;' : o.peratus) + '</td></tr>';
  });
  if (!org.length) h += '<tr><td colspan="11" class="c k">Tiada ' + PK_KUMP[kump].toLowerCase() + ' dalam senarai.</td></tr>';
  const am = (L.amaran ? L.amaran.orang : []).filter(o => o.kump === kump);
  h += '</table>' + (am.length ? '<p class="nota"><b>Amaran: tiada rekod masuk ' + L.amaran.had + ' kali atau lebih</b>: ' + eh_(am.map(o => o.nama + ' (' + o.bil + ')').join(', ')) + '.</p>' : '') +
    '<p class="nota">Hadir = hari bekerja yang ada rekod masuk atau keluar. Tidak hadir = hari bekerja yang sudah lepas tanpa rekod dan tanpa makluman dalam e-Relief. ' +
    'Hari yang dimaklumkan dalam e-Relief tidak dikira dalam peratus. Cuti umum, cuti persekolahan (guru) dan hujung minggu tidak dikira. ' +
    'Tiada masuk = hari yang hanya ada rekod keluar: dikira hadir, tetapi lewat tidak dapat ditentukan. ' +
    'Time slip = bilangan kali keluar sebentar (jumlah minit di luar bagi yang sudah merekod masuk semula); ia tidak mengubah kiraan hadir.</p>';
  return h + kakiPdf_(saya, ralatSumber_(L));
}
function pdfBulanan(bulan, kump) {
  const saya = wajibPentadbir_(), L = hitungBulanan_(String(bulan || '')), k = kumpSah_(kump);
  return pdf_(htmlBulanan_(L, k, saya), 'Punchku Bulanan ' + PK_KUMP[k] + ' ' + L.bulan);
}

/* ============================ Admin: tetapan dan rekod manual ============================ */

/**
 * ADMIN: simpan tetapan. Hanya bahagian yang dihantar diubah. → tetapanAdmin_()
 *   d.kawasan = {lat, lng, jejari, ketepatan}; d.waktu = {guru: {m, b, bj?}, staf: {m, b, bj?}} (bj = balik hari Jumaat); d.hariKerja = [0..6];
 *   d.mula = 'yyyy-MM-dd'; d.amaran = {tiadaMasuk: 0 | 2 | 3 | …} (PK_AMARAN_TM; 0 = tiada amaran);
 *   d.orang = {staf: [nama], pentadbir: [nama]} (nama mesti ada dalam UsersGuru).
 */
function simpanTetapan(d) {
  const saya = wajibAdmin_('mengubah tetapan Punchku');
  d = d || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const t = json_(harta_().getProperty('PK_TETAPAN') || '{}', {});
    if (d.kawasan !== undefined) {
      const k = d.kawasan || {}, lat = Number(k.lat), lng = Number(k.lng), jejari = Number(k.jejari), tepat = Number(k.ketepatan);
      if (k.lat === '' || k.lng === '' || k.lat == null || k.lng == null || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0))
        throw new Error('Koordinat titik sekolah tidak sah. Latitud antara -90 dan 90, longitud antara -180 dan 180.');
      if (PK_JEJARI.indexOf(jejari) < 0) throw new Error('Jejari tidak sah.');
      if (PK_KETEPATAN.indexOf(tepat) < 0) throw new Error('Had ketepatan GPS tidak sah.');
      t.lat = Math.round(lat * 1e6) / 1e6; t.lng = Math.round(lng * 1e6) / 1e6; t.jejari = jejari; t.ketepatan = tepat;
      if (!tarikhSah_(t.mula)) t.mula = hariIni_();          // kawasan pertama kali ditetapkan = hari Punchku mula digunakan
    }
    if (d.mula !== undefined) {
      if (!tarikhSah_(d.mula)) throw new Error('Tarikh mula tidak sah.');
      t.mula = String(d.mula);
    }
    if (d.waktu !== undefined) {
      const baru = {};
      ['guru', 'staf'].forEach(k => {
        const w = ((d.waktu || {})[k]) || {}, m = String(w.m || ''), b = String(w.b || ''), hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
        if (!hhmm.test(m) || !hhmm.test(b) || b <= m)
          throw new Error('Waktu bekerja ' + PK_KUMP[k].toLowerCase() + ' tidak sah: waktu balik mesti selepas waktu masuk.');
        // bj (waktu balik hari Jumaat) pilihan: jika tidak dihantar (antara muka lama yang dicache), nilai sedia ada dikekalkan
        const lama = ((t.waktu || {})[k] || {}).bj, bj = w.bj === undefined || w.bj === '' ? (hhmm.test(String(lama || '')) && lama > m ? lama : jumaatLalai_(k, m, b)) : String(w.bj);
        if (!hhmm.test(bj) || bj <= m) throw new Error('Waktu balik hari Jumaat ' + PK_KUMP[k].toLowerCase() + ' tidak sah: mesti selepas waktu masuk.');
        baru[k] = { m, b, bj };
      });
      t.waktu = baru;
    }
    if (d.hariKerja !== undefined) {
      const h = (Array.isArray(d.hariKerja) ? d.hariKerja : []).map(Number).filter((x, i, s) => x >= 0 && x <= 6 && Math.floor(x) === x && s.indexOf(x) === i).sort();
      if (!h.length) throw new Error('Pilih sekurang-kurangnya satu hari bekerja.');
      t.hariKerja = h;
    }
    if (d.amaran !== undefined) {
      const n = Number((d.amaran || {}).tiadaMasuk);
      if (PK_AMARAN_TM.indexOf(n) < 0) throw new Error('Had amaran tiada rekod masuk tidak sah.');
      t.amaranTiadaMasuk = n;
    }
    if (d.orang !== undefined) {
      const sah = {};
      guru_().nama.forEach(n => { if (!tps_(n)) sah[kunciNama_(n)] = n; });
      const semak = senarai => (Array.isArray(senarai) ? senarai : []).map(n => {
        const tepatnya = sah[kunciNama_(n)];
        if (!tepatnya) throw new Error('Nama "' + teks_(n).slice(0, 60) + '" tiada dalam senarai guru dan staf.');
        return tepatnya;
      }).filter((n, i, s) => s.indexOf(n) === i);
      const o = d.orang || {}, staf = semak(o.staf), pentadbir = semak(o.pentadbir);
      if (JSON.stringify(staf).length + JSON.stringify(pentadbir).length > 8000) throw new Error('Senarai terlalu panjang untuk disimpan.');
      t.staf = staf; t.pentadbir = pentadbir;
    }
    t.masa = masaKini_(); t.oleh = saya.nama;
    harta_().setProperty('PK_TETAPAN', JSON.stringify(t));
    TETAPAN_ = null;
    return tetapanAdmin_();
  } finally {
    lock.releaseLock();
  }
}

/**
 * ADMIN: tambah atau betulkan rekod bagi pihak seseorang (cth terlupa merekod). d = {nama, tarikh, masuk?: 'HH:mm', keluar?: 'HH:mm', sebab}.
 * Masa yang tidak dihantar (kosong) dikekalkan. Rekod ditanda dalam lajur Manual Oleh (nama admin + masa) dan sebabnya dalam Catatan.
 */
function rekodManual(d) {
  const saya = wajibAdmin_('menambah rekod manual');
  d = d || {};
  const tarikh = String(d.tarikh || ''), masuk = String(d.masuk || ''), keluar = String(d.keluar || ''), sebab = teks_(d.sebab).slice(0, PK_MAKS_CATATAN), hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!tarikhSah_(tarikh)) throw new Error('Tarikh tidak sah.');
  if ((masuk && !hhmm.test(masuk)) || (keluar && !hhmm.test(keluar))) throw new Error('Masa tidak sah.');
  if (!masuk && !keluar) throw new Error('Isi masa masuk atau masa keluar.');
  if (sebab.length < 3) throw new Error('Nyatakan sebab rekod manual ini.');
  const o = orang_().filter(x => kunciNama_(x.nama) === kunciNama_(d.nama))[0];
  if (!o) throw new Error('Pilih nama daripada senarai guru dan staf.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const t = tetapan_(), kini = masaKini_(), hari = kini.slice(0, 10), w = waktuHari_(t, o.kump, tarikh);
    if (tarikh > hari) throw new Error('Tarikh rekod tidak boleh selepas hari ini.');
    if (tarikh === hari && [masuk, keluar].some(x => x && x > kini.slice(11, 16))) throw new Error('Masa itu belum tiba.');
    const bekerja = jenisHari_(tarikh, o.kump, t, cutiBulan_(tarikh.slice(0, 7))).bekerja;
    const sh = tab_('Rekod ' + tarikh.slice(0, 7), PK_HDR, true);
    const r = rekodOrang_(tarikh, o.nama) || rekodBaharu_(tarikh, o, '', w);
    if (masuk) { r.masuk = masuk + ':00'; r.jarakMasuk = null; r.tepatMasuk = null; r.lewat = bekerja ? Math.max(0, minit_(masuk) - minit_(r.hadMasuk || w.m)) : 0; }
    if (keluar) { r.keluar = keluar + ':00'; r.jarakKeluar = null; r.tepatKeluar = null; r.awal = bekerja ? Math.max(0, minit_(r.hadBalik || w.b) - minit_(keluar)) : 0; }
    if (r.masuk && r.keluar && r.keluar < r.masuk) throw new Error('Masa keluar mesti selepas masa masuk (' + jam12_(r.masuk) + ').');
    r.hadMasuk = r.hadMasuk || w.m; r.hadBalik = r.hadBalik || w.b;
    r.manual = saya.nama + ' · ' + kini; r.catatan = sebab; r.kemas = kini;
    tulisRekod_(sh, r);
    return Object.assign({ nama: o.nama, amaran: amaranBulan_(hari.slice(0, 7)) }, rekodKlien_(r));
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Uji (jalankan sekali dari editor) ============================ */

/**
 * Minta kebenaran yang belum diberi (salinan Jadualku). Sejak "granular OAuth consent", Run dalam editor tidak semestinya meminta semua
 * skop: requireAllScopes menamatkan pelaksanaan dan memaparkan tetingkap kebenaran; pautan kebenaran juga dilog sebagai jalan kedua.
 */
function mintaKebenaran_() {
  let info = null;
  try { info = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL); } catch (e) { return; }
  if (!info || info.getAuthorizationStatus() !== ScriptApp.AuthorizationStatus.REQUIRED) return;
  let url = '';
  try { url = info.getAuthorizationUrl() || ''; } catch (e) {}
  Logger.log('KEBENARAN BELUM LENGKAP. Benarkan SEMUA akses dalam tetingkap yang muncul, kemudian Run punchkuUji sekali lagi. ' +
    'Jika tiada tetingkap muncul, buka pautan ini dalam tab baharu: %s', url || '(tiada pautan)');
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
}

/**
 * Jalankan fungsi ini SEKALI dari editor selepas clasp push supaya Google meminta kebenaran (Sheets dan permintaan luar). Ia mencipta
 * Google Sheet rekod Punchku (jika belum ada), menyemak tab UsersGuru, dan mencuba API Takwimku. Salin log kepada pembantu jika diminta.
 */
function punchkuUji() {
  mintaKebenaran_();
  try { induk_().getName(); }
  catch (e) {
    if (/permission|authoriz/i.test(String(e && e.message))) {
      throw new Error('Kebenaran untuk membuka Google Sheet belum diberi. Run punchkuUji sekali lagi dan benarkan SEMUA akses; jika tiada tetingkap kebenaran, ' +
        'buang akses "MyKUSESS Punchku API" di https://myaccount.google.com/permissions kemudian Run semula. (' + e.message + ')');
    }
  }
  const g = guru_();
  let buku = '', ralatBuku = '', pdf = 'ok';
  try { const ss = buku_(true); buku = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/edit'; } catch (e) { ralatBuku = String((e && e.message) || e); }
  try { pdf_('<p>Ujian</p>', 'uji'); } catch (e) { pdf = String((e && e.message) || e); }
  const t = tetapan_(), hari = hariIni_(), cuti = cutiBulan_(hari.slice(0, 7)), o = orang_();
  const out = { versi: VERSI, ahli: o.length, guru: o.filter(x => x.kump === 'guru').length, staf: o.filter(x => x.kump === 'staf').length, pentadbir: o.filter(x => x.pentadbir).length,
    ralatSenarai: g.ralat, bukuRekod: buku, ralatBuku, pdf, titikSekolah: t.lat === null ? 'BELUM DITETAPKAN (tab Admin)' : t.lat + ', ' + t.lng + ' · jejari ' + t.jejari + ' m',
    waktu: 'guru ' + t.waktu.guru.m + '–' + t.waktu.guru.b + ' (Jumaat ' + t.waktu.guru.bj + '), staf ' + t.waktu.staf.m + '–' + t.waktu.staf.b + ' (Jumaat ' + t.waktu.staf.bj + ')',
    takwimku: cuti.ralat ? 'GAGAL: ' + cuti.ralat : cuti.senarai.length + ' cuti dalam ' + hari.slice(0, 7) + (cuti.senarai.length ? ' (' + cuti.senarai.map(x => x.tajuk).join('; ').slice(0, 200) + ')' : ''),
    eRelief: 'diuji apabila pentadbir membuka tab Laporan (memerlukan token log masuk)' };
  console.log(JSON.stringify(out, null, 2));
  return out;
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
  stCatat_(hasil.peranan === 'STAF' ? 'STAF' : 'GURU', SESI_ ? SESI_.email : '');
}
/** ADMIN MyKUSESS: statistik penggunaan modul ini → {modul, versi, hariIni, hari: [{t, buka, pengguna}]}. */
function statistik() {
  if (!SESI_ || !SESI_.email || !(adminTetap_(SESI_.email))) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'punchku', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
