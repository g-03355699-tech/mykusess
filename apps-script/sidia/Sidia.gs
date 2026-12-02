/**
 * SiDIA MyKUSESS — API Sistem Rekod Disiplin Murid (Apps Script Web App)
 *
 * Antara muka SiDIA kini dihoskan di Firebase (https://mykusess.web.app/sidia/) dan pengguna
 * log masuk dengan akaun Google sekolah melalui Firebase Authentication (projek "mykusess").
 * Skrip ini hanyalah API JSON nipis yang membaca/menulis Google Sheet SiDIA yang SAMA
 * (tab TETAPAN, MURID, KESALAHAN, PENGGUNA, REKOD, LAPORAN, AMALAN_BAIK, REKOD_AMALAN).
 * Susunan lajur dan logik rekod dikekalkan daripada SiDIA v1.10.0 (Code.gs).
 *
 * KESELAMATAN — setiap panggilan mesti membawa token ID Firebase (idToken):
 *   1. Token disahkan dengan Google (Identity Toolkit accounts:lookup) — token palsu/tamat ditolak.
 *   2. Log masuk mesti melalui Google, emel disahkan, domain dalam SIDIA_DOMAIN.
 *   3. Peranan: emel dalam tab PENGGUNA → peranan daripada tab itu (tiada PIN).
 *      Jika tab PENGGUNA kosong:
 *        - AKAUN GURU = emel dalam tab UsersGuru (sheet guru) → terus masuk TANPA PIN,
 *          pilih peranan Guru / Guru Disiplin / Warden. Menu Admin masih memerlukan PIN Admin.
 *        - g-…@moe-dl.edu.my yang TIADA dalam UsersGuru → DITOLAK sepenuhnya dengan amaran
 *          "bukan warga sekolah" (moe-dl.edu.my ialah domain semua sekolah KPM). Tiada laluan PIN.
 *        - AKAUN MURID (m-…@moe-dl.edu.my) → mesti pilih Pengawas / Majlis Tertinggi dan masukkan PIN.
 *        - Akaun lain (cth @kusess.edu.my yang tiada dalam UsersGuru) → peranan + PIN, seperti dahulu.
 *   4. PIN salah berulang kali disekat 15 minit.
 *   Jika sheet guru tidak dapat dibaca, akaun g-… ditolak (selamat secara lalai) dengan mesej berasingan.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Salin URL /exec ke public/sidia/config.js (SIDIA_CFG.apiUrl) dan SIDIA_URL di bawah tidak perlu diubah.
 * Akaun yang deploy mesti boleh EDIT Google Sheet SiDIA.
 */

/** Versi SiDIA (edisi Firebase). Samakan dengan public/sidia/config.js. */
var SIDIA_VERSION = '2.4.0';
/** Google Sheet SiDIA (sama seperti versi Apps Script). */
var SIDIA_SPREADSHEET_ID = '13MwxgUaWbBmWaxJuB9vRFFoJKllOFoPtYSEHeBfsu9s';
/** Projek Firebase yang mengeluarkan token log masuk. */
var SIDIA_FIREBASE_PROJECT = 'mykusess';
/** Kunci web Firebase (awam; sama dengan public/firebase-config.js). Digunakan untuk mengesahkan token. */
var SIDIA_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
/** Domain akaun Google yang dibenarkan log masuk. */
var SIDIA_DOMAIN = ['moe-dl.edu.my', 'kusess.edu.my'];
/** Domain DELIMa: akaun bermula "m-" ialah akaun murid. */
var SIDIA_DOMAIN_DELIMA = 'moe-dl.edu.my';
/** Sheet guru (Guruku): emel dalam tab ini dikira akaun guru sekolah → masuk tanpa PIN. */
var SIDIA_GURU_SPREADSHEET_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
var SIDIA_GURU_TAB = 'UsersGuru';
var SIDIA_GURU_TAB_GID = 92582127;   // digunakan jika tab ditukar nama
/** Nama sekolah dalam amaran "bukan warga" jika TETAPAN › NAMA_SEKOLAH kosong. */
var SIDIA_NAMA_SEKOLAH = 'SM Sains Kuala Selangor';
/** Peranan yang boleh dipilih oleh akaun guru (tanpa PIN). */
var SIDIA_PERANAN_GURU = ['Guru', 'Guru Disiplin', 'Warden'];
/** Admin tetap (tanpa PIN, walaupun tiada dalam tab PENGGUNA). Samakan dengan firestore.rules & public/config.js.
 *  Admin tambahan diurus dalam web app (Admin › Akaun admin) dan disimpan dalam TETAPAN › EMEL_ADMIN. */
var SIDIA_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
/** Pautan web app untuk dikongsi. */
var SIDIA_URL = 'https://mykusess.web.app/sidia/';
/** PIN salah: bilangan cubaan dibenarkan dan tempoh sekatan (saat). */
/** Bilangan maksimum emel admin tambahan. */
var SIDIA_HAD_ADMIN = 30;
var SIDIA_HAD_CUBAAN_PIN = 10;
var SIDIA_TEMPOH_SEKAT = 900;

/** Sesi panggilan semasa (diisi oleh doPost selepas token disahkan). */
var SESI_ = null;
var SS_ = null;

/* =========================================================
 *  WEB APP (API JSON)
 * ========================================================= */

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
var SIDIA_API = {
  statistik: statistik,
  getConfig: getConfig, getBootstrap: getBootstrap,
  saveRecords: saveRecords, getRecent: getRecent, deleteBatch: deleteBatch,
  getReport: getReport, getStudentReport: getStudentReport, writeReport: writeReport,
  getPins: getPins, tukarPin: tukarPin, getAdminInfo: getAdminInfo, saveTetapanSekolah: saveTetapanSekolah, saveAdminEmel: saveAdminEmel,
  getOffensesEdit: getOffensesEdit, saveOffense: saveOffense, deleteOffense: deleteOffense,
  getAmalan: getAmalan, saveAmalan: saveAmalan, deleteAmalan: deleteAmalan, saveJenisAmalan: saveJenisAmalan
};

/** Permintaan: {fn: 'namaFungsi', args: [...], idToken: '<token ID Firebase>'} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(SIDIA_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    var hasil = SIDIA_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'SiDIA MyKUSESS API', versi: SIDIA_VERSION }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(SIDIA_SPREADSHEET_ID);
  return SS_;
}

/* =========================================================
 *  PENGESAHAN TOKEN FIREBASE
 * ========================================================= */

function b64Json_(part) {
  var s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}

function hex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/**
 * Sahkan token ID Firebase dan pulangkan sesi {email, nama, murid, exp}.
 * Token disahkan oleh Google sendiri (accounts:lookup). Jika kunci API disekat, Firestore REST
 * digunakan sebagai sandaran (ia menolak token palsu/tamat dengan 401). Keputusan dicache ≤10 minit.
 */
function sahToken_(idToken) {
  var t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google sekolah.');
  var cache = CacheService.getScriptCache();
  var kunci = 'sidia_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  var kini = Date.now();
  var simpan = cache.get(kunci);
  if (simpan) {
    try { var c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {}
  }

  var p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== SIDIA_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + SIDIA_FIREBASE_PROJECT || !p.sub) {
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  }
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  var email = '', disahkan = false;
  var res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + SIDIA_FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: t }), muteHttpExceptions: true
  });
  var kod = res.getResponseCode();
  if (kod === 200) {
    var u = (JSON.parse(res.getContentText()).users || [])[0];
    if (!u || u.localId !== p.sub) throw new Error('SESI_TAMAT: Sesi log masuk tidak sah. Log masuk semula.');
    if (u.disabled) throw new Error('AKSES_DITOLAK: Akaun ini telah dinyahaktifkan.');
    email = u.email; disahkan = u.emailVerified === true;
  } else if (kod === 400) {
    throw new Error('SESI_TAMAT: Sesi log masuk tidak sah atau tamat. Log masuk semula.');
  } else {
    var kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + SIDIA_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = lower_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google sekolah.');
  var domain = email.split('@')[1] || '';
  if (SIDIA_DOMAIN.indexOf(domain) < 0) {
    throw new Error('AKSES_DITOLAK: Akaun ' + email + ' tidak dibenarkan. Gunakan akaun @' + SIDIA_DOMAIN.join(' atau @') + '.');
  }
  var sesi = { email: email, nama: String(p.name || '').trim().slice(0, 80), murid: domain === SIDIA_DOMAIN_DELIMA && /^m-/.test(email), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(600, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

function currentEmail_() { return SESI_ ? SESI_.email : ''; }
function adminTetap_(email) { return SIDIA_ADMIN_EMEL.map(lower_).indexOf(lower_(email)) >= 0; }
function akaunMuridEmel_(email) { var e = lower_(email); return e.split('@')[1] === SIDIA_DOMAIN_DELIMA && /^m-/.test(e); }
/** Emel admin tambahan (TETAPAN › EMEL_ADMIN), huruf kecil. */
function senaraiAdminEmel_(s) {
  return splitList_(((s || getSettings_()).EMEL_ADMIN) || '').map(lower_).filter(function (e) { return /@/.test(e); });
}
/** Admin melalui emel: admin tetap, atau admin tambahan (akaun murid tidak pernah diterima). */
function adminEmel_(s, email) {
  if (adminTetap_(email)) return true;
  return !akaunMuridEmel_(email) && senaraiAdminEmel_(s).indexOf(lower_(email)) >= 0;
}

/* ---------- Akaun guru: tab UsersGuru dalam sheet guru ----------
 * Semua emel yang muncul dalam tab itu (mana-mana lajur) dikira akaun guru. Nama diambil daripada lajur
 * "Nama" jika ada. Dicache 5 minit; jika sheet tidak dapat dibaca, senarai dianggap kosong (ralat dicache 2 minit). */
/** Bertanda TPS (telah pindah sekolah)? Perkataan penuh TPS pada nama guru dalam UsersGuru (cth "TPS AHMAD BIN ALI").
 *  Akaun bertanda TPS tidak lagi boleh masuk ke SiDIA (permintaan pengguna, Dis 2026); barisnya kekal dalam Sheet sebagai rekod. */
function tps_(teks) { return /(^|[^A-Za-z0-9])TPS(?![A-Za-z0-9])/i.test(String(teks == null ? '' : teks)); }
function senaraiGuru_() {
  var cache = CacheService.getScriptCache(), kunci = 'sidia_guru_v2';
  var simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  var out = { emel: {}, bil: 0, ralat: '' };
  try {
    var ss = SpreadsheetApp.openById(SIDIA_GURU_SPREADSHEET_ID);
    var sh = ss.getSheetByName(SIDIA_GURU_TAB);
    if (!sh) ss.getSheets().forEach(function (x) { if (x.getSheetId() === SIDIA_GURU_TAB_GID) sh = x; });
    if (!sh) throw new Error('Tab "' + SIDIA_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    var v = sh.getDataRange().getDisplayValues();
    var lajurNama = -1;
    for (var i = 0; i < Math.min(10, v.length) && lajurNama < 0; i++) {
      for (var j = 0; j < v[i].length; j++) if (/^nama\b/.test(lower_(v[i][j]))) { lajurNama = j; break; }
    }
    v.forEach(function (row) {
      row.forEach(function (sel) {
        var e = lower_(sel);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return;
        var nama = lajurNama >= 0 ? String(row[lajurNama] || '').trim().slice(0, 80) : '';
        // emel yang sama pada beberapa baris (cth emel pejabat): baris yang TIDAK bertanda TPS diutamakan, supaya ia tidak tersekat
        if (out.emel[e] != null) { if (tps_(out.emel[e]) && !tps_(nama)) out.emel[e] = nama; return; }
        out.emel[e] = nama;
        out.bil++;
      });
    });
  } catch (err) {
    out.ralat = String(err && err.message || err);
  }
  try { cache.put(kunci, JSON.stringify(out), out.ralat ? 120 : 300); } catch (e) {}
  return out;
}

/** Akaun guru DELIMa (g-…@moe-dl.edu.my)? Domain ini dikongsi semua sekolah KPM. */
function delimaGuru_(email) {
  var e = lower_(email);
  return e.split('@')[1] === SIDIA_DOMAIN_DELIMA && /^g-/.test(e);
}

/**
 * Akaun guru sekolah ini? Pulangkan {nama} jika emel ada dalam tab UsersGuru, null jika tidak.
 * Akaun murid (m-…) tidak pernah dikira guru.
 */
function akaunGuru_(sesi) {
  if (!sesi || !sesi.email || sesi.murid) return null;
  var g = senaraiGuru_();
  if (Object.prototype.hasOwnProperty.call(g.emel, sesi.email) && !tps_(g.emel[sesi.email])) return { nama: g.emel[sesi.email] || sesi.nama };
  return null;
}

/**
 * Akaun g-…@moe-dl.edu.my yang tiada dalam UsersGuru bukan warga sekolah ini → ditolak sepenuhnya.
 * Pulangkan {mesej, bukanWarga} jika mesti ditolak, null jika tidak berkenaan.
 * (Emel dalam tab PENGGUNA / senarai admin disemak lebih awal oleh pemanggil dan tidak sampai ke sini.)
 */
function tolakGuruLuar_(sesi, s) {
  if (!sesi || !sesi.email) return null;
  var g = senaraiGuru_(), ada = Object.prototype.hasOwnProperty.call(g.emel, sesi.email);
  var sekolah = String((s && s.NAMA_SEKOLAH) || '').trim() || SIDIA_NAMA_SEKOLAH;
  // Guru bertanda TPS (telah pindah sekolah) dalam UsersGuru: ditolak sepenuhnya, apa jua domain emelnya (tiada laluan peranan + PIN)
  if (ada && tps_(g.emel[sesi.email])) {
    return { bukanWarga: true, mesej: 'AMARAN: Akaun ' + sesi.email + ' bertanda TPS (telah pindah sekolah) dalam senarai guru ' + sekolah +
      ', jadi akses ke SiDIA sudah ditamatkan. Jika ini silap, hubungi admin SiDIA.' };
  }
  if (!delimaGuru_(sesi.email) || ada) return null;
  if (g.ralat) {
    return { bukanWarga: false, mesej: 'Senarai guru ' + sekolah + ' tidak dapat disemak buat masa ini, jadi akaun ' + sesi.email +
      ' tidak dapat disahkan. Cuba lagi sebentar, atau hubungi admin SiDIA.' };
  }
  return { bukanWarga: true, mesej: 'AMARAN: Akaun ' + sesi.email + ' bukan warga ' + sekolah + ' (tiada dalam senarai guru sekolah). ' +
    'SiDIA hanya untuk kegunaan warga ' + sekolah + '. Akses ditolak. Jika anda guru sekolah ini, hubungi admin SiDIA untuk didaftarkan dalam senarai guru.' };
}
function perananGuru_(peranan) {
  var p = lower_(peranan), jumpa = '';
  SIDIA_PERANAN_GURU.forEach(function (x) { if (lower_(x) === p) jumpa = x; });
  return jumpa;
}

/* ---------- Sekatan cubaan PIN (bagi setiap akaun Google) ---------- */
function pinKiraan_(jenis, email) {
  return parseInt(CacheService.getScriptCache().get('sidia_' + jenis + '_' + email), 10) || 0;
}
function pinGagal_(jenis, email) {
  CacheService.getScriptCache().put('sidia_' + jenis + '_' + email, String(pinKiraan_(jenis, email) + 1), SIDIA_TEMPOH_SEKAT);
}

/* =========================================================
 *  TAB & LAJUR (sama seperti SiDIA v1.10.0 — susunan lajur REKOD tetap)
 * ========================================================= */

var SH = {
  TETAPAN: 'TETAPAN',
  MURID: 'MURID',
  KESALAHAN: 'KESALAHAN',
  PENGGUNA: 'PENGGUNA',
  REKOD: 'REKOD',
  LAPORAN: 'LAPORAN',
  MULA: 'MULA',
  AB_JENIS: 'AMALAN_BAIK',
  AB_REKOD: 'REKOD_AMALAN'
};

/* ---------- Amalan baik (mata merit murid) ---------- */
var AB_JENIS_HEADERS = ['Kod', 'Amalan Baik', 'Mata', 'Aktif'];
var AB_HEADERS = ['ID Rekod', 'Masa Rekod', 'Tarikh', 'ID Murid', 'Nama Murid', 'Kelas', 'Rumah',
  'Kod', 'Amalan Baik', 'Mata', 'Pelapor', 'Emel Pelapor', 'Peranan', 'Catatan', 'ID Kumpulan'];
// indeks lajur REKOD_AMALAN (0-based). Susunan tetap: lajur baharu hanya di hujung.
var AB = { ID: 0, MASA_REKOD: 1, TARIKH: 2, ID_MURID: 3, NAMA: 4, KELAS: 5, RUMAH: 6, KOD: 7, JENIS: 8,
  MATA: 9, PELAPOR: 10, EMEL: 11, PERANAN: 12, CATATAN: 13, KUMPULAN: 14 };
var DEFAULT_AB = [
  // [Kod, Amalan Baik, Mata, Aktif]
  ['AB01', 'MEMULANGKAN BARANG TERCICIR', 3, 'Ya'],
  ['AB02', 'BERSIKAP JUJUR DAN AMANAH', 3, 'Ya'],
  ['AB03', 'MEMBANTU RAKAN YANG MEMERLUKAN', 2, 'Ya'],
  ['AB04', 'MEMBANTU GURU / STAF SEKOLAH', 2, 'Ya'],
  ['AB05', 'MELAPORKAN SALAH LAKU ATAU PERKARA YANG MEMBAHAYAKAN', 3, 'Ya'],
  ['AB06', 'HADIR AWAL KE SURAU / MASJID UNTUK SOLAT BERJEMAAH', 2, 'Ya'],
  ['AB07', 'GOTONG-ROYONG MEMBERSIHKAN KAWASAN SEKOLAH', 2, 'Ya'],
  ['AB08', 'GOTONG-ROYONG ASRAMA / DORM', 2, 'Ya'],
  ['AB09', 'MEMBERSIHKAN SURAU / MASJID', 2, 'Ya'],
  ['AB10', 'MENJAGA KEBERSIHAN DAN KECERIAAN KELAS / DORM', 2, 'Ya'],
  ['AB11', 'MEMBANTU PERSIAPAN MAJLIS ATAU PROGRAM SEKOLAH', 3, 'Ya'],
  ['AB12', 'BERTUGAS SEMASA MAJLIS RASMI SEKOLAH', 3, 'Ya'],
  ['AB13', 'MEMBANTU DI PERPUSTAKAAN / PUSAT SUMBER', 2, 'Ya'],
  ['AB14', 'BERTUGAS DI PINTU PAGAR / KAWALAN TRAFIK', 2, 'Ya'],
  ['AB15', 'MENJADI CONTOH / TELADAN KEPADA RAKAN', 3, 'Ya'],
  ['AB16', 'SUKARELAWAN PROGRAM KOMUNITI / AMAL', 5, 'Ya'],
  ['AB17', 'MEWAKILI SEKOLAH DALAM PROGRAM KHIDMAT MASYARAKAT', 5, 'Ya'],
  ['AB18', 'LAIN-LAIN AMALAN BAIK', 1, 'Ya']
];

var REKOD_HEADERS = [
  'ID Rekod', 'Masa Rekod', 'Tarikh Kejadian', 'Masa Kejadian', 'ID Murid',
  'Nama Murid', 'Kelas', 'Rumah', 'Kod', 'Kesalahan', 'Kategori', 'Mata',
  'Pelapor', 'Emel Pelapor', 'Peranan', 'Lokasi', 'Catatan', 'ID Kumpulan'
];
// indeks lajur REKOD (0-based)
var R = {
  ID: 0, MASA_REKOD: 1, TARIKH: 2, MASA: 3, ID_MURID: 4, NAMA: 5, KELAS: 6,
  RUMAH: 7, KOD: 8, KESALAHAN: 9, KATEGORI: 10, MATA: 11, PELAPOR: 12,
  EMEL: 13, PERANAN: 14, LOKASI: 15, CATATAN: 16, KUMPULAN: 17
};

var DEFAULT_TETAPAN = [
  ['NAMA_APP', 'SiDIA', 'Nama yang dipaparkan di web app'],
  ['NAMA_SEKOLAH', 'SMK Contoh', 'Nama sekolah anda'],
  ['KOD_GURU', '', 'PIN untuk Guru, Warden & Guru Disiplin. Tukar melalui web app (Laporan › PIN akses) atau wizard'],
  ['KOD_MURID', '', 'PIN untuk Pengawas / murid bertugas'],
  ['KOD_MT', '', 'PIN Majlis Tertinggi (pengawas kanan): merekod dan melihat laporan'],
  ['KOD_ADMIN', '', 'PIN Admin: laporan, padam rekod orang lain, tukar PIN. Jika kosong, semua pengguna boleh lihat laporan'],
  ['KOD_AKSES', '', 'Lama (sebelum v1.2). Digunakan untuk Guru & Pengawas hanya jika KOD_GURU / KOD_MURID kosong'],
  ['PERANAN', 'Guru,Warden,Pengawas,Majlis Tertinggi,Guru Disiplin,Admin', 'Senarai peranan (pisahkan dengan koma)'],
  ['PERANAN_ADMIN', 'Admin,Guru Disiplin', 'Peranan dalam tab PENGGUNA yang dianggap admin'],
  ['LOKASI', 'Surau,Asrama,Kelas,Dewan Makan,Kantin,Padang,Pintu Pagar,Dewan', 'Senarai lokasi (pisahkan dengan koma)'],
  ['HAD_PADAM_JAM', '24', 'Pengguna biasa boleh padam rekod sendiri dalam tempoh ini (jam)'],
  ['ID_SPREADSHEET_MURID', '', 'Pilihan. Jika senarai murid berada dalam fail Google Sheet lain, tampal ID fail itu di sini'],
  ['TAB_MURID', 'MURID', 'Nama tab yang mengandungi senarai murid'],
  ['WEB_APP_URL', '', 'Pautan web app (diisi automatik oleh wizard)'],
  ['EMEL_ADMIN', '', 'Emel admin tambahan SiDIA (pisahkan dengan koma). Diurus dalam web app: Admin › Akaun admin']
];

/* =========================================================
 *  PENGGUNA, PERANAN & PIN
 * ========================================================= */

/* ---------- PIN & peranan ----------
 * Tiga kumpulan: 'guru' (Guru, Warden, Guru Disiplin, lain-lain), 'murid' (Pengawas/murid) dan 'admin'.
 * Setiap kumpulan mempunyai PIN sendiri dalam TETAPAN (KOD_GURU, KOD_MURID, KOD_ADMIN).
 * KOD_AKSES (versi lama) menjadi PIN guru & murid jika KOD_GURU / KOD_MURID kosong. */
function groupOf_(peranan) {
  var p = lower_(peranan);
  if (/admin/.test(p)) return 'admin';
  if (/majlis tertinggi|^mt$/.test(p)) return 'mt';   // mesti sebelum 'pengawas'
  if (/pengawas|murid|pelajar|ketua|prefect|exco/.test(p)) return 'murid';
  return 'guru';
}
function pinFor_(s, group) {
  if (group === 'admin') return String(s.KOD_ADMIN || '').trim();
  if (group === 'mt') return String(s.KOD_MT || '').trim();
  var k = group === 'murid' ? s.KOD_MURID : s.KOD_GURU;
  return String(k || s.KOD_AKSES || '').trim();
}

/**
 * Kenal pasti pengguna. Emel datang daripada token Firebase yang telah disahkan (SESI_), bukan daripada klien.
 *   - Admin tetap (SIDIA_ADMIN_EMEL) atau admin
 *     tambahan (TETAPAN › EMEL_ADMIN)           → Admin, tanpa PIN.
 *   - Emel dalam tab PENGGUNA                   → nama & peranan daripada tab itu, tanpa PIN.
 *   - Tab PENGGUNA berisi tetapi emel tiada     → ditolak (sama seperti SiDIA asal).
 *   - Tab PENGGUNA kosong, g-… bukan UsersGuru  → DITOLAK (bukan warga sekolah); tiada laluan PIN.
 *   - Tab PENGGUNA kosong, akaun GURU (UsersGuru)→ ctx = {nama, peranan}; Guru / Guru Disiplin / Warden, TANPA PIN.
 *   - Tab PENGGUNA kosong, akaun lain (murid…)  → ctx = {nama, peranan, pin}; PIN kumpulan WAJIB betul.
 * ctx.adminPin membuka menu Admin untuk pengguna bukan admin (kecuali akaun murid). Peranan pilihan sendiri
 * (termasuk Guru Disiplin) TIDAK memberi kuasa admin.
 */
function auth_(ctx) {
  ctx = ctx || {};
  if (!SESI_ || !SESI_.email) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google sekolah.');
  var s = getSettings_();
  var email = SESI_.email;
  var users = readUsers_();
  var adminRoles = splitList_(s.PERANAN_ADMIN || 'Admin,Guru Disiplin').map(lower_);
  var kodAdmin = pinFor_(s, 'admin');
  var adminPinMasuk = String(ctx.adminPin || '').trim();
  var adminByPin = false;
  if (kodAdmin && adminPinMasuk && !SESI_.murid && pinKiraan_('apin', email) < SIDIA_HAD_CUBAAN_PIN) {
    if (adminPinMasuk === kodAdmin) adminByPin = true; else pinGagal_('apin', email);
  }
  var u = null;
  users.forEach(function (x) { if (x.email === email) u = x; });
  var user;
  if (u) {
    user = { email: email, nama: u.nama || SESI_.nama || email, peranan: u.peranan || '', fromList: true };
    user.group = groupOf_(user.peranan);
    user.isAdmin = adminRoles.indexOf(lower_(user.peranan)) >= 0 || adminByPin || adminEmel_(s, email);
  } else if (adminEmel_(s, email)) {
    user = { email: email, nama: SESI_.nama || email, peranan: 'Admin', group: 'admin', fromList: true, isAdmin: true };
  } else if (users.length) {
    throw new Error('AKSES_DITOLAK: Emel ' + email + ' tiada dalam senarai pengguna SiDIA (tab PENGGUNA). Hubungi admin.');
  } else if (tolakGuruLuar_(SESI_, s)) {
    throw new Error('AKSES_DITOLAK: ' + tolakGuruLuar_(SESI_, s).mesej);
  } else if (akaunGuru_(SESI_)) {
    var guru = akaunGuru_(SESI_);
    var pg = perananGuru_(ctx.peranan);
    if (!pg) throw new Error('KOD_SALAH: Sila pilih peranan: ' + SIDIA_PERANAN_GURU.join(', ') + '.');
    user = { email: email, nama: String(ctx.nama || '').trim().slice(0, 80) || guru.nama || email, peranan: pg, group: 'guru', fromList: false, tanpaPin: true };
    user.isAdmin = adminByPin;
  } else {
    var peranan = String(ctx.peranan || '').trim().slice(0, 40);
    if (!peranan) throw new Error('KOD_SALAH: Sila pilih peranan dan masukkan PIN.');
    var group = groupOf_(peranan);
    if (SESI_.murid && group !== 'murid' && group !== 'mt') {
      throw new Error('AKSES_DITOLAK: Akaun murid (' + email + ') hanya boleh log masuk sebagai Pengawas atau Majlis Tertinggi.');
    }
    var pin = pinFor_(s, group);
    if (!pin) throw new Error('KOD_SALAH: PIN untuk peranan ' + peranan + ' belum ditetapkan. Minta admin menetapkannya di Admin › PIN akses.');
    if (pinKiraan_('pin', email) >= SIDIA_HAD_CUBAAN_PIN) {
      throw new Error('KOD_SALAH: Terlalu banyak cubaan PIN yang salah. Cuba lagi selepas ' + Math.round(SIDIA_TEMPOH_SEKAT / 60) + ' minit.');
    }
    if (String(ctx.pin || '').trim() !== pin) {
      pinGagal_('pin', email);
      throw new Error('KOD_SALAH: PIN tidak sah untuk peranan ' + peranan + '.');
    }
    user = { email: email, nama: String(ctx.nama || '').trim().slice(0, 80) || SESI_.nama, peranan: peranan, group: group, fromList: false };
    user.isAdmin = group === 'admin' || adminByPin;
  }
  user.pinMode = !user.fromList;
  user.canReport = user.isAdmin || user.group === 'mt';   // Majlis Tertinggi boleh melihat laporan
  return user;
}

/** Admin: lihat PIN semasa (untuk borang tukar PIN). */
function getPins(ctx) {
  var user = auth_(ctx);
  if (!user.isAdmin) throw new Error('ADMIN_DIPERLUKAN: Hanya admin boleh melihat PIN.');
  var s = getSettings_();
  return { guru: pinFor_(s, 'guru'), murid: pinFor_(s, 'murid'), mt: pinFor_(s, 'mt'), admin: pinFor_(s, 'admin') };
}

/** Admin: tukar PIN. pins = {guru, murid, mt, admin}. Semua pengguna kumpulan itu perlu log masuk semula. */
function tukarPin(ctx, pins) {
  var user = auth_(ctx);
  if (!user.isAdmin) throw new Error('ADMIN_DIPERLUKAN: Hanya admin boleh menukar PIN.');
  savePins_(pins || {}, true);
  var s = getSettings_();
  return { guru: pinFor_(s, 'guru'), murid: pinFor_(s, 'murid'), mt: pinFor_(s, 'mt'), admin: pinFor_(s, 'admin') };
}

/* ---------- Menu Admin (web app) ---------- */
function requireAdmin_(ctx) {
  var user = auth_(ctx);
  if (!user.isAdmin) throw new Error('ADMIN_DIPERLUKAN: Hanya admin boleh membuka menu ini.');
  return user;
}

/** Maklumat untuk menu Admin: tetapan, statistik, versi, pautan. */
function getAdminInfo(ctx) {
  requireAdmin_(ctx);
  var s = getSettings_();
  var murid = 0, kelas = {}, rumah = {};
  try { readStudents_().students.forEach(function (x) { murid++; kelas[x[2]] = 1; if (x[3]) rumah[x[3]] = 1; }); } catch (e) {}
  var rekod = Math.max(0, rekodSheet_().getLastRow() - 1);
  return {
    tetapan: { NAMA_SEKOLAH: s.NAMA_SEKOLAH, LOKASI: s.LOKASI, HAD_PADAM_JAM: s.HAD_PADAM_JAM },
    pins: { guru: pinFor_(s, 'guru'), murid: pinFor_(s, 'murid'), mt: pinFor_(s, 'mt'), admin: pinFor_(s, 'admin') },
    stat: { murid: murid, kelas: Object.keys(kelas).length, rumah: Object.keys(rumah).sort(), rekod: rekod, kesalahan: readOffensesSafe_().length },
    versi: SIDIA_VERSION, versiTerkini: '',
    sheetUrl: ss_().getUrl(),
    webAppUrl: SIDIA_URL,
    userListMode: readUsers_().length > 0,
    domain: SIDIA_DOMAIN,
    adminEmel: { tetap: SIDIA_ADMIN_EMEL.map(lower_), tambahan: senaraiAdminEmel_(s), had: SIDIA_HAD_ADMIN },
    guru: { peranan: SIDIA_PERANAN_GURU, senarai: senaraiGuru_().bil, ralat: senaraiGuru_().ralat, tab: SIDIA_GURU_TAB }
  };
}

/**
 * Admin: tetapkan senarai emel admin tambahan (menggantikan senarai sedia ada). Admin tetap tidak boleh dibuang.
 * Hanya akaun @domain dibenarkan, dan bukan akaun murid. Pulangan: {tetap, tambahan}.
 */
function saveAdminEmel(ctx, senarai) {
  requireAdmin_(ctx);
  if (!Array.isArray(senarai)) throw new Error('Senarai emel admin tidak sah.');
  var out = [], ada = {};
  senarai.forEach(function (x) {
    var e = lower_(x);
    if (!e) return;
    if (e.length > 100 || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e)) throw new Error('Emel tidak sah: ' + String(x).slice(0, 100));
    if (SIDIA_DOMAIN.indexOf(e.split('@')[1]) < 0) throw new Error('Emel ' + e + ' bukan akaun @' + SIDIA_DOMAIN.join(' atau @') + '.');
    if (akaunMuridEmel_(e)) throw new Error('Akaun murid (' + e + ') tidak boleh dijadikan admin.');
    if (adminTetap_(e) || ada[e]) return;     // admin tetap sudah sedia admin; buang pendua
    ada[e] = 1; out.push(e);
  });
  if (out.length > SIDIA_HAD_ADMIN) throw new Error('Terlalu banyak admin (maksimum ' + SIDIA_HAD_ADMIN + ').');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    setSetting_('EMEL_ADMIN', out.join(','));
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { tetap: SIDIA_ADMIN_EMEL.map(lower_), tambahan: out, had: SIDIA_HAD_ADMIN };
}

function saveTetapanSekolah(ctx, o) {
  requireAdmin_(ctx);
  o = o || {};
  var nama = String(o.NAMA_SEKOLAH || '').trim();
  if (!nama) throw new Error('Nama sekolah tidak boleh kosong.');
  var jam = parseFloat(o.HAD_PADAM_JAM);
  if (!(jam >= 0 && jam <= 720)) throw new Error('Had padam mesti antara 0 dan 720 jam.');
  setSetting_('NAMA_SEKOLAH', nama);
  setSetting_('LOKASI', splitList_(o.LOKASI || '').join(','));
  setSetting_('HAD_PADAM_JAM', String(jam));
  return true;
}

function savePins_(p, adminRequired) {
  var v = { guru: String(p.guru || '').trim(), murid: String(p.murid || '').trim(), admin: String(p.admin || '').trim(),
    mt: p.mt == null ? pinFor_(getSettings_(), 'mt') : String(p.mt).trim() };   // kekalkan PIN MT jika tidak dihantar
  var label = { guru: 'Guru & Warden', murid: 'Murid (Pengawas)', mt: 'Majlis Tertinggi', admin: 'Admin' };
  Object.keys(v).forEach(function (k) {
    if (v[k] && !/^\d{4,8}$/.test(v[k])) throw new Error('PIN ' + label[k] + ' mesti 4–8 digit nombor.');
  });
  if (adminRequired && !v.admin) throw new Error('PIN Admin tidak boleh kosong.');
  var keys = ['guru', 'murid', 'mt', 'admin'];
  for (var a = 0; a < keys.length; a++) for (var b = a + 1; b < keys.length; b++) {
    if (v[keys[a]] && v[keys[a]] === v[keys[b]]) throw new Error('PIN ' + label[keys[a]] + ' dan PIN ' + label[keys[b]] + ' mesti berbeza.');
  }
  setSetting_('KOD_GURU', v.guru);
  setSetting_('KOD_MURID', v.murid);
  setSetting_('KOD_MT', v.mt);
  setSetting_('KOD_ADMIN', v.admin);
  setSetting_('KOD_AKSES', ''); // kod lama tidak lagi sah selepas PIN baharu ditetapkan
}

function isOwner_(user, r) {
  var em = String(r[R.EMEL] || '').toLowerCase();
  if (user.email && em) return em === user.email;
  return lower_(r[R.PELAPOR]) === lower_(user.nama);
}

/* =========================================================
 *  DATA UTAMA & REKOD KESALAHAN
 * ========================================================= */

/** Maklumat awal (tanpa data murid) untuk paparan pilih peranan / PIN. Memerlukan token yang sah. */
function getConfig() {
  var s = getSettings_();
  var users = readUsers_();
  var email = currentEmail_();
  var me = null;
  users.forEach(function (u) { if (u.email === email) me = u; });
  var auto = !!me || adminEmel_(s, email);        // dikenali melalui emel: tiada nama/peranan/PIN perlu diisi
  var luar = (!auto && !users.length) ? tolakGuruLuar_(SESI_, s) : null;   // g-… bukan warga sekolah: ditolak
  var guru = (!auto && !users.length && !luar) ? akaunGuru_(SESI_) : null;   // akaun guru: pilih peranan sahaja, tanpa PIN
  var peranan = splitList_(s.PERANAN || 'Guru,Warden,Pengawas');
  if (guru) peranan = SIDIA_PERANAN_GURU.slice();
  else if (SESI_.murid) {
    peranan = peranan.filter(function (p) { var g = groupOf_(p); return g === 'murid' || g === 'mt'; });
    if (!peranan.length) peranan = ['Pengawas'];
  }
  return {
    namaApp: s.NAMA_APP || 'SiDIA',
    namaSekolah: s.NAMA_SEKOLAH || '',
    versi: SIDIA_VERSION,
    peranan: peranan,
    lokasi: splitList_(s.LOKASI || ''),
    needPin: !auto && !guru,
    userListMode: auto,
    email: email,
    nama: (guru && guru.nama) || SESI_.nama,
    akaunMurid: !!SESI_.murid,
    akaunGuru: !!guru,
    listedUser: me,
    bukanWarga: !!(luar && luar.bukanWarga),
    ditolak: luar ? luar.mesej : (!auto && users.length) ? 'Emel ' + email + ' tiada dalam senarai pengguna SiDIA. Hubungi admin sekolah.' : ''
  };
}

/** Data utama: murid + kesalahan. */
function getBootstrap(ctx) {
  var user = auth_(ctx);
  var info = readStudents_();
  return {
    user: user,
    students: info.students,
    offenses: readOffenses_(),
    kiraan: kiraanMurid_(),
    warnings: info.warnings
  };
}

/**
 * Bilangan rekod bagi setiap ID murid: {id: [tahun semasa, keseluruhan]}, dikira terus daripada tab REKOD.
 * Hanya lajur Tarikh Kejadian dan ID Murid dibaca, jadi pantas walaupun puluhan ribu rekod, dan sentiasa tepat
 * (termasuk selepas rekod dipadam terus dalam Google Sheet). Dipaparkan kepada semua pengguna.
 * ids (pilihan): hanya pulangkan kiraan bagi ID ini ([0, 0] jika tiada rekod).
 */
function kiraanMurid_(ids) {
  var sh = rekodSheet_(), last = sh.getLastRow(), all = {};
  var tahun = todayStr_().slice(0, 4);
  if (last >= 2) {
    var idv = sh.getRange(2, R.ID_MURID + 1, last - 1, 1).getDisplayValues();
    var tv = sh.getRange(2, R.TARIKH + 1, last - 1, 1).getValues();
    for (var i = 0; i < idv.length; i++) {
      var id = String(idv[i][0]).trim();
      if (!id) continue;
      var k = all[id] || (all[id] = [0, 0]);
      k[1]++;
      if (dateStr_(tv[i][0]).slice(0, 4) === tahun) k[0]++;
    }
  }
  if (!ids) return all;
  var out = {};
  ids.forEach(function (id) { id = String(id); out[id] = all[id] || [0, 0]; });
  return out;
}

/**
 * Simpan rekod secara pukal.
 * payload = {kod, tarikh:'yyyy-mm-dd', masa:'HH:mm', lokasi, catatan, ids:[...]}
 */
function saveRecords(ctx, payload) {
  var user = auth_(ctx);
  if (!user.nama) throw new Error('Sila isi nama pelapor.');
  payload = payload || {};
  var ids = (payload.ids || []).map(String);
  if (!ids.length) throw new Error('Tiada murid dipilih.');
  if (ids.length > 1000) throw new Error('Terlalu banyak murid dalam satu rekod (maksimum 1000).');

  var off = null;
  readOffenses_().forEach(function (o) { if (o.kod === payload.kod) off = o; });
  if (!off) throw new Error('Kesalahan "' + payload.kod + '" tidak dijumpai.');

  var tarikh = String(payload.tarikh || todayStr_());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarikh)) throw new Error('Format tarikh tidak sah.');
  var masa = String(payload.masa || '').slice(0, 5);

  var byId = {};
  readStudents_().students.forEach(function (s) { byId[s[0]] = s; });

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = rekodSheet_();
    // ID simpanan daripada telefon (peti keluar): jika sudah diterima sebelum ini, jangan tulis semula
    var cid = /^[a-z0-9]{8,24}$/.test(String(payload.cid || '')) ? String(payload.cid) : '';
    // semak pendua: murid + kesalahan + tarikh yang sama
    var existing = {}, sudahAda = 0;
    var last = sh.getLastRow();
    if (last >= 2) {
      var start = Math.max(2, last - 4000);
      var vals = sh.getRange(start, 1, last - start + 1, REKOD_HEADERS.length).getValues();
      vals.forEach(function (r) {
        if (cid && String(r[R.KUMPULAN]) === cid) sudahAda++;
        if (dateStr_(r[R.TARIKH]) === tarikh && String(r[R.KOD]) === off.kod) existing[String(r[R.ID_MURID])] = 1;
      });
    }
    if (sudahAda) {
      return { disimpan: sudahAda, sudahDiterima: true, pendua: [], tidakDijumpai: [], batch: cid, kiraan: kiraanMurid_(ids) };
    }

    var batch = cid || Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    var now = new Date();
    var parts = tarikh.split('-');
    var tarikhDate = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    var rows = [], skipped = [], notFound = [], seen = {};
    ids.forEach(function (id) {
      if (seen[id]) return; seen[id] = 1;
      var s = byId[id];
      if (!s) { notFound.push(id); return; }
      if (existing[id] && !payload.benarkanPendua) { skipped.push(s[1] + ' (' + s[2] + ')'); return; }
      rows.push([
        batch + '-' + (rows.length + 1), now, tarikhDate, masa ? "'" + masa : '', "'" + id,
        s[1], s[2], s[3], off.kod, off.kesalahan, off.kategori, off.mata,
        user.nama, user.email, user.peranan, payload.lokasi || '', payload.catatan || '', batch
      ]);
    });
    if (rows.length) {
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, REKOD_HEADERS.length).setValues(rows);
      SpreadsheetApp.flush();
    }
    return { disimpan: rows.length, pendua: skipped, tidakDijumpai: notFound, batch: rows.length ? batch : null,
      kiraan: kiraanMurid_(ids) };
  } finally {
    lock.releaseLock();
  }
}

/** Rekod terkini (dikumpul mengikut kumpulan simpanan). */
function getRecent(ctx, opts) {
  var user = auth_(ctx);
  opts = opts || {};
  if (user.group === 'murid' && !user.isAdmin) opts.milikSaya = true; // pengawas hanya lihat rekod sendiri
  var sh = rekodSheet_();
  var last = sh.getLastRow();
  if (last < 2) return { batches: [] };
  var start = Math.max(2, last - 1500);
  var vals = sh.getRange(start, 1, last - start + 1, REKOD_HEADERS.length).getValues();
  var s = getSettings_();
  var hadMs = (parseFloat(s.HAD_PADAM_JAM) || 24) * 3600 * 1000;
  var map = {}, order = [];
  for (var i = vals.length - 1; i >= 0; i--) {
    var r = vals[i];
    var b = String(r[R.KUMPULAN] || r[R.ID]);
    if (opts.milikSaya && !isOwner_(user, r)) continue;
    if (!map[b]) {
      if (order.length >= 40) continue;
      var t = r[R.MASA_REKOD] instanceof Date ? r[R.MASA_REKOD] : new Date(r[R.MASA_REKOD]);
      map[b] = {
        batch: b, masaRekod: fmtDateTime_(t), tarikh: dateStr_(r[R.TARIKH]), masa: String(r[R.MASA] || ''),
        kod: r[R.KOD], kesalahan: r[R.KESALAHAN], pelapor: r[R.PELAPOR], peranan: r[R.PERANAN],
        lokasi: r[R.LOKASI], catatan: r[R.CATATAN], murid: [],
        canDelete: user.isAdmin || (isOwner_(user, r) && (new Date() - t) < hadMs)
      };
      order.push(b);
    }
    map[b].murid.push([r[R.NAMA], r[R.KELAS]]);
  }
  return { batches: order.map(function (b) { map[b].murid.reverse(); return map[b]; }) };
}

function deleteBatch(ctx, batch, idMurid) {
  var user = auth_(ctx);
  batch = String(batch || '');
  if (!batch) throw new Error('Tiada ID kumpulan.');
  var s = getSettings_();
  var hadMs = (parseFloat(s.HAD_PADAM_JAM) || 24) * 3600 * 1000;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = rekodSheet_();
    var last = sh.getLastRow();
    if (last < 2) return { dipadam: 0 };
    var vals = sh.getRange(2, 1, last - 1, REKOD_HEADERS.length).getValues();
    var rowsToDelete = [], idTerlibat = {};
    vals.forEach(function (r, i) {
      if (String(r[R.KUMPULAN]) !== batch) return;
      if (idMurid && String(r[R.ID_MURID]) !== String(idMurid)) return;
      var t = r[R.MASA_REKOD] instanceof Date ? r[R.MASA_REKOD] : new Date(r[R.MASA_REKOD]);
      if (!user.isAdmin && !(isOwner_(user, r) && (new Date() - t) < hadMs)) {
        throw new Error('Anda tidak dibenarkan memadam rekod ini (bukan rekod anda atau melebihi had masa).');
      }
      rowsToDelete.push(i + 2);
      idTerlibat[String(r[R.ID_MURID]).replace(/^'/, '')] = 1;
    });
    // padam dari bawah, gabungkan baris berturutan
    for (var j = rowsToDelete.length - 1; j >= 0;) {
      var end = rowsToDelete[j], k = j;
      while (k > 0 && rowsToDelete[k - 1] === rowsToDelete[k] - 1) k--;
      sh.deleteRows(rowsToDelete[k], end - rowsToDelete[k] + 1);
      j = k - 1;
    }
    return { dipadam: rowsToDelete.length, kiraan: kiraanMurid_(Object.keys(idTerlibat)) };
  } finally {
    lock.releaseLock();
  }
}

/** Laporan untuk web app (termasuk data mentah untuk eksport CSV). */
function getReport(ctx, from, to) {
  var user = auth_(ctx);
  if (!user.canReport) throw new Error('ADMIN_DIPERLUKAN: Laporan hanya untuk Admin dan Majlis Tertinggi.');
  return buildReport_(from, to);
}

/**
 * Laporan Kesalahan Murid: semua rekod bagi seorang murid. Boleh digunakan oleh semua pengguna yang log masuk.
 * Pulangan: {murid:{id,nama,kelas,rumah}, rekod:[...], jumlahMata, tahap:{Ringan:n,...}}
 */
function getStudentReport(ctx, idMurid) {
  auth_(ctx);
  idMurid = String(idMurid || '').trim();
  if (!idMurid) throw new Error('Sila pilih murid.');
  var murid = null;
  try { readStudents_().students.forEach(function (s) { if (String(s[0]) === idMurid) murid = { id: s[0], nama: s[1], kelas: s[2], rumah: s[3] }; }); } catch (e) {}
  var sh = rekodSheet_(), last = sh.getLastRow();
  var vals = last >= 2 ? sh.getRange(2, 1, last - 1, REKOD_HEADERS.length).getValues() : [];
  var rekod = [], jumlahMata = 0, tahap = {};
  vals.forEach(function (r) {
    if (String(r[R.ID_MURID]).replace(/^'/, '').trim() !== idMurid) return;
    var mata = parseFloat(r[R.MATA]) || 0;
    var kat = String(r[R.KATEGORI] || '');
    jumlahMata += mata;
    tahap[kat] = (tahap[kat] || 0) + 1;
    if (!murid) murid = { id: idMurid, nama: r[R.NAMA], kelas: r[R.KELAS], rumah: r[R.RUMAH] };
    rekod.push({ tarikh: dateStr_(r[R.TARIKH]), masa: String(r[R.MASA] || '').replace(/^'/, ''), kod: String(r[R.KOD]), kesalahan: String(r[R.KESALAHAN]),
      kategori: kat, mata: mata, pelapor: String(r[R.PELAPOR] || ''), peranan: String(r[R.PERANAN] || ''),
      lokasi: String(r[R.LOKASI] || ''), catatan: String(r[R.CATATAN] || '') });
  });
  if (!murid) throw new Error('Murid tidak dijumpai.');
  rekod.sort(function (a, b) { return (b.tarikh + b.masa).localeCompare(a.tarikh + a.masa); });
  return { murid: murid, rekod: rekod, jumlahMata: Math.round(jumlahMata * 10) / 10, tahap: tahap };
}

/** Tulis laporan ke tab LAPORAN dan pulangkan pautan. */
function writeReport(ctx, from, to) {
  var user = auth_(ctx);
  if (!user.isAdmin) throw new Error('ADMIN_DIPERLUKAN: Laporan memerlukan kod admin.');
  var rep = buildReport_(from, to);
  var sh = writeReportSheet_(rep);
  return { url: ss_().getUrl() + '#gid=' + sh.getSheetId() };
}

/* =========================================================
 *  LAPORAN
 * ========================================================= */

function buildReport_(from, to) {
  from = String(from || '2000-01-01'); to = String(to || todayStr_());
  var sh = rekodSheet_();
  var last = sh.getLastRow();
  var vals = last >= 2 ? sh.getRange(2, 1, last - 1, REKOD_HEADERS.length).getValues() : [];
  var rumah = {}, kes = {}, kelas = {}, murid = {}, rows = [];

  // pastikan semua rumah muncul walaupun tiada kesalahan
  try { readStudents_().students.forEach(function (s) { var h = s[3] || '(Tiada rumah)'; if (!rumah[h]) rumah[h] = { rumah: h, kes: 0, mata: 0, murid: {} }; }); } catch (e) {}

  vals.forEach(function (r) {
    var d = dateStr_(r[R.TARIKH]);
    if (!d || d < from || d > to) return;
    var mata = parseFloat(r[R.MATA]) || 0;
    var h = String(r[R.RUMAH] || '(Tiada rumah)');
    var idm = String(r[R.ID_MURID]);
    if (!rumah[h]) rumah[h] = { rumah: h, kes: 0, mata: 0, murid: {} };
    rumah[h].kes++; rumah[h].mata += mata; rumah[h].murid[idm] = 1;

    var kk = String(r[R.KOD]);
    if (!kes[kk]) kes[kk] = { kod: kk, kesalahan: r[R.KESALAHAN], kes: 0, mata: 0 };
    kes[kk].kes++; kes[kk].mata += mata;

    var kl = String(r[R.KELAS]);
    if (!kelas[kl]) kelas[kl] = { kelas: kl, kes: 0, mata: 0 };
    kelas[kl].kes++; kelas[kl].mata += mata;

    if (!murid[idm]) murid[idm] = { id: idm, nama: r[R.NAMA], kelas: kl, rumah: h, kes: 0, mata: 0 };
    murid[idm].kes++; murid[idm].mata += mata;

    rows.push([d, String(r[R.MASA] || ''), idm, r[R.NAMA], kl, h, kk, r[R.KESALAHAN], r[R.KATEGORI], mata,
      r[R.PELAPOR], r[R.PERANAN], r[R.LOKASI], r[R.CATATAN]]);
  });

  var byMata = function (a, b) { return b.mata - a.mata || b.kes - a.kes; };
  return {
    from: from, to: to, jumlahKes: rows.length,
    rumah: Object.keys(rumah).map(function (k) { var o = rumah[k]; return { rumah: o.rumah, kes: o.kes, mata: o.mata, murid: Object.keys(o.murid).length }; }).sort(byMata),
    kesalahan: Object.keys(kes).map(function (k) { return kes[k]; }).sort(byMata),
    kelas: Object.keys(kelas).map(function (k) { return kelas[k]; }).sort(byMata),
    murid: Object.keys(murid).map(function (k) { return murid[k]; }).sort(byMata),
    rekodHeaders: ['Tarikh', 'Masa', 'ID Murid', 'Nama', 'Kelas', 'Rumah', 'Kod', 'Kesalahan', 'Kategori', 'Mata', 'Pelapor', 'Peranan', 'Lokasi', 'Catatan'],
    rekod: rows
  };
}

function writeReportSheet_(rep) {
  var ss = ss_();
  var sh = ss.getSheetByName(SH.LAPORAN) || ss.insertSheet(SH.LAPORAN);
  sh.clear();
  var s = getSettings_();
  var out = [];
  out.push(['LAPORAN DISIPLIN — ' + (s.NAMA_SEKOLAH || ''), '', '', '']);
  out.push(['Tempoh: ' + rep.from + ' hingga ' + rep.to + '   |   Jumlah kes: ' + rep.jumlahKes, '', '', '']);
  out.push(['', '', '', '']);
  out.push(['MATA DEMERIT MENGIKUT RUMAH', '', '', '']);
  out.push(['Rumah', 'Bil. Kes', 'Bil. Murid Terlibat', 'Jumlah Mata Ditolak']);
  rep.rumah.forEach(function (x) { out.push([x.rumah, x.kes, x.murid, x.mata]); });
  out.push(['', '', '', '']);
  out.push(['MENGIKUT KESALAHAN', '', '', '']);
  out.push(['Kod', 'Kesalahan', 'Bil. Kes', 'Jumlah Mata']);
  rep.kesalahan.forEach(function (x) { out.push([x.kod, x.kesalahan, x.kes, x.mata]); });
  out.push(['', '', '', '']);
  out.push(['MENGIKUT KELAS', '', '', '']);
  out.push(['Kelas', 'Bil. Kes', 'Jumlah Mata', '']);
  rep.kelas.forEach(function (x) { out.push([x.kelas, x.kes, x.mata, '']); });
  sh.getRange(1, 1, out.length, 4).setValues(out);

  // senarai murid di sebelah kanan
  var m = [['MURID (paling banyak mata)', '', '', '', ''], ['Nama', 'Kelas', 'Rumah', 'Bil. Kes', 'Mata']];
  rep.murid.forEach(function (x) { m.push([x.nama, x.kelas, x.rumah, x.kes, x.mata]); });
  sh.getRange(1, 6, m.length, 5).setValues(m);

  sh.getRange('A1').setFontSize(14).setFontWeight('bold');
  out.forEach(function (row, i) {
    if (/^(MATA DEMERIT|MENGIKUT)/.test(String(row[0]))) sh.getRange(i + 1, 1).setFontWeight('bold').setFontColor('#0f766e');
    if (['Rumah', 'Kod', 'Kelas'].indexOf(row[0]) >= 0) sh.getRange(i + 1, 1, 1, 4).setFontWeight('bold').setBackground('#e6f4f2');
  });
  sh.getRange(1, 6).setFontWeight('bold').setFontColor('#0f766e');
  sh.getRange(2, 6, 1, 5).setFontWeight('bold').setBackground('#e6f4f2');
  sh.setColumnWidth(1, 220); sh.setColumnWidth(2, 260); sh.setColumnWidth(6, 280);
  return sh;
}

/* =========================================================
 *  TETAPAN, PENGGUNA & SENARAI KESALAHAN
 * ========================================================= */

function getSettings_() {
  var sh = ss_().getSheetByName(SH.TETAPAN);
  var out = {};
  DEFAULT_TETAPAN.forEach(function (r) { out[r[0]] = r[1]; });
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
    var k = String(r[0]).trim().toUpperCase();
    if (k) out[k] = String(r[1]).trim();
  });
  return out;
}

function setSetting_(key, val) {
  var sh = ss_().getSheetByName(SH.TETAPAN);
  var last = sh.getLastRow();
  var keys = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues() : [];
  for (var i = 0; i < keys.length; i++) {
    if (String(keys[i][0]).trim().toUpperCase() === key) { sh.getRange(i + 2, 2).setValue(val); return; }
  }
  var desc = '';
  DEFAULT_TETAPAN.forEach(function (r) { if (r[0] === key) desc = r[2]; });
  sh.appendRow([key, val, desc]);
}

function ensureSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#e6f4f2');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readUsers_() {
  var sh = ss_().getSheetByName(SH.PENGGUNA);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues()
    .filter(function (r) { return /@/.test(r[0]); })
    .map(function (r) { return { email: lower_(r[0]), nama: String(r[1]).trim(), peranan: String(r[2]).trim() }; });
}

function readOffenses_() {
  var sh = ss_().getSheetByName(SH.KESALAHAN);
  if (!sh || sh.getLastRow() < 2) throw new Error('Tab KESALAHAN kosong. Jalankan menu SiDIA > Sediakan sistem.');
  return sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues()
    .filter(function (r) { return String(r[0]).trim() && String(r[1]).trim() && !/^(tidak|no|n|x|0)$/i.test(String(r[4]).trim()); })
    .map(function (r) {
      return {
        kod: String(r[0]).trim(), kesalahan: String(r[1]).trim(), kategori: String(r[2]).trim(),
        mata: parseFloat(r[3]) || 0, pantas: /^(ya|yes|y|1|true|✓|x)$/i.test(String(r[5]).trim())
      };
    });
}

function readOffensesSafe_() {
  try { return readOffenses_(); } catch (e) { return []; }
}

/** Guru, warden, guru disiplin dan admin boleh mengubah senarai kesalahan; pengawas tidak. */
function requireEditor_(ctx, apa) {
  var user = auth_(ctx);
  if ((user.group === 'murid' || user.group === 'mt') && !user.isAdmin) throw new Error('AKSES_DITOLAK: Pengawas tidak boleh ' + (apa || 'mengubah senarai kesalahan') + '.');
  return user;
}

function kesalahanSheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName(SH.KESALAHAN);
  if (!sh) sh = ensureSheet_(ss, SH.KESALAHAN, ['Kod', 'Kesalahan', 'Kategori', 'Mata', 'Aktif', 'Pantas']);
  return sh;
}

/** Bilangan rekod bagi setiap kod dalam tab REKOD. */
function kodUsage_() {
  var sh = rekodSheet_(), last = sh.getLastRow(), out = {};
  if (last < 2) return out;
  sh.getRange(2, R.KOD + 1, last - 1, 1).getDisplayValues().forEach(function (r) {
    var k = String(r[0]).trim().toUpperCase();
    if (k) out[k] = (out[k] || 0) + 1;
  });
  return out;
}

function offenseRows_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 6).getDisplayValues().map(function (r, i) {
    return { row: i + 2, kod: String(r[0]).trim(), kesalahan: String(r[1]).trim(), kategori: String(r[2]).trim(),
      mata: parseFloat(r[3]) || 0, aktif: !isNo_(r[4]), pantas: isYes_(r[5]) };
  }).filter(function (o) { return o.kod || o.kesalahan; });
}

/** Semua kesalahan (termasuk tidak aktif) untuk skrin sunting. */
function getOffensesEdit(ctx) {
  requireEditor_(ctx);
  var use = kodUsage_();
  return offenseRows_(kesalahanSheet_()).map(function (o) {
    delete o.row;
    o.guna = use[o.kod.toUpperCase()] || 0;
    return o;
  });
}

function normKategori_(k) {
  k = String(k || '').trim().toLowerCase();
  if (k === 'ringan' || k === '1') return 'Ringan';
  if (k === 'sederhana' || k === '2') return 'Sederhana';
  if (k === 'berat' || k === '3') return 'Berat';
  throw new Error('Kategori mesti Ringan, Sederhana atau Berat.');
}

/**
 * Tambah atau kemas kini satu kesalahan.
 * o = {kod, kesalahan, kategori, mata, aktif, pantas}; kodAsal = kod sebelum diubah ('' untuk kesalahan baharu).
 */
function saveOffense(ctx, o, kodAsal) {
  requireEditor_(ctx);
  o = o || {};
  var kod = String(o.kod || '').trim().toUpperCase();
  var teks = String(o.kesalahan || '').replace(/\s+/g, ' ').trim();
  kodAsal = String(kodAsal || '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9\-]{0,9}$/.test(kod)) throw new Error('Kod mesti 1–10 aksara (huruf, nombor atau -), cth R31.');
  if (teks.length < 3) throw new Error('Sila isi nama kesalahan.');
  if (teks.length > 300) throw new Error('Nama kesalahan terlalu panjang (maksimum 300 aksara).');
  var kategori = normKategori_(o.kategori);
  var mata = Number(o.mata);
  if (!isFinite(mata) || mata < 0 || mata > 100) throw new Error('Mata demerit mesti nombor antara 0 hingga 100.');
  mata = Math.round(mata * 10) / 10;

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = kesalahanSheet_();
    var rows = offenseRows_(sh);
    var asal = null, dup = null;
    rows.forEach(function (r) {
      var k = r.kod.toUpperCase();
      if (kodAsal && k === kodAsal) asal = r;
      if (k === kod && k !== kodAsal) dup = r;
    });
    if (dup) throw new Error('Kod ' + kod + ' sudah digunakan untuk "' + dup.kesalahan + '".');
    if (kodAsal && !asal) throw new Error('Kesalahan ' + kodAsal + ' tidak dijumpai. Muat semula senarai.');
    if (asal && kod !== kodAsal) {
      var n = kodUsage_()[kodAsal] || 0;
      if (n) throw new Error('Kod ' + kodAsal + ' sudah digunakan dalam ' + n + ' rekod, jadi kod tidak boleh ditukar. Nyahaktifkan kesalahan ini dan tambah kesalahan baharu.');
    }
    var row = [kod, teks, kategori, mata, o.aktif === false ? 'Tidak' : 'Ya', o.pantas ? 'Ya' : ''];
    var r = asal ? asal.row : Math.max(sh.getLastRow(), 1) + 1;
    sh.getRange(r, 1, 1, 1).setNumberFormat('@');
    sh.getRange(r, 1, 1, 6).setValues([row]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { offenses: readOffensesSafe_(), kod: kod };
}

/** Padam kesalahan yang belum pernah digunakan. Yang sudah digunakan hanya boleh dinyahaktifkan. */
function deleteOffense(ctx, kod) {
  requireEditor_(ctx);
  kod = String(kod || '').trim().toUpperCase();
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var n = kodUsage_()[kod] || 0;
    if (n) throw new Error('Kod ' + kod + ' sudah digunakan dalam ' + n + ' rekod. Nyahaktifkan sahaja supaya laporan lama kekal.');
    var sh = kesalahanSheet_();
    var t = offenseRows_(sh).filter(function (r) { return r.kod.toUpperCase() === kod; })[0];
    if (!t) throw new Error('Kesalahan ' + kod + ' tidak dijumpai.');
    sh.deleteRows(t.row, 1);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { offenses: readOffensesSafe_() };
}

/* =========================================================
 *  AMALAN BAIK
 *  Rekod: guru, warden, guru disiplin & admin (requireEditor_). Pengawas: lihat sahaja.
 *  Jenis amalan baik: guru & admin boleh tambah/ubah.
 * ========================================================= */
function abJenisSheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName(SH.AB_JENIS);
  if (sh) return sh;
  // Sheet versi lama (sebelum Amalan Baik): cipta tab dengan senarai lalai
  sh = ensureSheet_(ss, SH.AB_JENIS, AB_JENIS_HEADERS);
  if (sh.getLastRow() < 2) {
    sh.getRange(2, 1, DEFAULT_AB.length, 1).setNumberFormat('@');
    sh.getRange(2, 1, DEFAULT_AB.length, 4).setValues(DEFAULT_AB);
  }
  return sh;
}
function abSheet_() { var ss = ss_(); return ss.getSheetByName(SH.AB_REKOD) || ensureSheet_(ss, SH.AB_REKOD, AB_HEADERS); }

function abJenisRows_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 4).getDisplayValues().map(function (r, i) {
    return { row: i + 2, kod: String(r[0]).trim(), nama: String(r[1]).trim(), mata: parseFloat(r[2]) || 0, aktif: !isNo_(r[3]) };
  }).filter(function (o) { return o.kod && o.nama; });
}

function abOwner_(user, r) {
  var em = String(r[AB.EMEL] || '').toLowerCase();
  if (user.email && em) return em === user.email;
  return lower_(r[AB.PELAPOR]) === lower_(user.nama);
}

/**
 * Data tab Amalan baik: jenis, rekod terkini (ikut kumpulan), mata mengikut rumah (tahun semasa).
 * Semua pengguna boleh melihat; bolehTambah = guru/warden/admin.
 */
function getAmalan(ctx) {
  var user = auth_(ctx);
  var boleh = (user.group !== 'murid' && user.group !== 'mt') || user.isAdmin;
  var use = {};
  var sh = abSheet_(), last = sh.getLastRow();
  var vals = last >= 2 ? sh.getRange(2, 1, last - 1, AB_HEADERS.length).getValues() : [];
  var tahun = todayStr_().slice(0, 4);
  var rumah = {}, map = {}, order = [];
  try { readStudents_().students.forEach(function (st) { var h = st[3] || '(Tiada rumah)'; if (!rumah[h]) rumah[h] = { rumah: h, kes: 0, mata: 0 }; }); } catch (e) {}
  var hadMs = (parseFloat(getSettings_().HAD_PADAM_JAM) || 24) * 3600 * 1000;
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i], kod = String(r[AB.KOD]).trim().toUpperCase();
    use[kod] = (use[kod] || 0) + 1;
    if (dateStr_(r[AB.TARIKH]).slice(0, 4) === tahun) {
      var h = String(r[AB.RUMAH] || '(Tiada rumah)');
      if (!rumah[h]) rumah[h] = { rumah: h, kes: 0, mata: 0 };
      rumah[h].kes++; rumah[h].mata += parseFloat(r[AB.MATA]) || 0;
    }
  }
  for (var j = vals.length - 1; j >= 0 && order.length < 40; j--) {
    var x = vals[j], b = String(x[AB.KUMPULAN] || x[AB.ID]);
    if (!map[b]) {
      var t = x[AB.MASA_REKOD] instanceof Date ? x[AB.MASA_REKOD] : new Date(x[AB.MASA_REKOD]);
      map[b] = { batch: b, tarikh: dateStr_(x[AB.TARIKH]), kod: String(x[AB.KOD]), jenis: String(x[AB.JENIS]), mata: parseFloat(x[AB.MATA]) || 0,
        pelapor: String(x[AB.PELAPOR] || ''), catatan: String(x[AB.CATATAN] || ''), murid: [],
        bolehPadam: boleh && (user.isAdmin || (abOwner_(user, x) && (new Date() - t) < hadMs)) };
      order.push(b);
    }
    map[b].murid.push([String(x[AB.NAMA]), String(x[AB.KELAS])]);
  }
  return {
    bolehTambah: boleh,
    jenis: abJenisRows_(abJenisSheet_()).map(function (o) { delete o.row; o.guna = use[o.kod.toUpperCase()] || 0; return o; }),
    rekod: order.map(function (b) { map[b].murid.reverse(); return map[b]; }),
    rumah: Object.keys(rumah).map(function (k) { var o = rumah[k]; o.mata = Math.round(o.mata * 10) / 10; return o; })
      .sort(function (a, c) { return c.mata - a.mata || c.kes - a.kes; }),
    tahun: tahun
  };
}

/** Simpan rekod amalan baik secara pukal. payload = {kod, tarikh, catatan, ids, cid}. */
function saveAmalan(ctx, payload) {
  var user = requireEditor_(ctx, 'menambah rekod amalan baik');
  if (!user.nama) throw new Error('Sila isi nama pelapor.');
  payload = payload || {};
  var ids = (payload.ids || []).map(String);
  if (!ids.length) throw new Error('Tiada murid dipilih.');
  if (ids.length > 1000) throw new Error('Terlalu banyak murid dalam satu rekod (maksimum 1000).');
  var kod = String(payload.kod || '').trim().toUpperCase();
  var j = abJenisRows_(abJenisSheet_()).filter(function (o) { return o.kod.toUpperCase() === kod && o.aktif; })[0];
  if (!j) throw new Error('Jenis amalan baik "' + kod + '" tidak dijumpai atau tidak aktif.');
  var tarikh = String(payload.tarikh || todayStr_());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarikh)) throw new Error('Format tarikh tidak sah.');
  var cid = /^[a-z0-9]{8,24}$/.test(String(payload.cid || '')) ? String(payload.cid) : '';
  var byId = {};
  readStudents_().students.forEach(function (st) { byId[st[0]] = st; });

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = abSheet_(), last = sh.getLastRow(), existing = {}, sudahAda = 0;
    if (last >= 2) {
      var start = Math.max(2, last - 4000);
      sh.getRange(start, 1, last - start + 1, AB_HEADERS.length).getValues().forEach(function (r) {
        if (cid && String(r[AB.KUMPULAN]) === cid) sudahAda++;
        if (dateStr_(r[AB.TARIKH]) === tarikh && String(r[AB.KOD]).toUpperCase() === kod) existing[String(r[AB.ID_MURID])] = 1;
      });
    }
    if (sudahAda) return { disimpan: sudahAda, sudahDiterima: true, pendua: [], tidakDijumpai: [], batch: cid };
    var batch = cid || Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    var now = new Date(), p = tarikh.split('-'), tDate = new Date(+p[0], +p[1] - 1, +p[2]);
    var rows = [], skipped = [], notFound = [], seen = {};
    ids.forEach(function (id) {
      if (seen[id]) return; seen[id] = 1;
      var st = byId[id];
      if (!st) { notFound.push(id); return; }
      if (existing[id]) { skipped.push(st[1] + ' (' + st[2] + ')'); return; }
      rows.push([batch + '-' + (rows.length + 1), now, tDate, "'" + id, st[1], st[2], st[3], j.kod, j.nama, j.mata,
        user.nama, user.email, user.peranan, String(payload.catatan || '').slice(0, 300), batch]);
    });
    if (rows.length) {
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, AB_HEADERS.length).setValues(rows);
      SpreadsheetApp.flush();
    }
    return { disimpan: rows.length, pendua: skipped, tidakDijumpai: notFound, batch: rows.length ? batch : null };
  } finally {
    lock.releaseLock();
  }
}

/** Padam satu kumpulan rekod amalan baik (pemilik dalam had masa, atau admin). */
function deleteAmalan(ctx, batch) {
  var user = requireEditor_(ctx, 'memadam rekod amalan baik');
  batch = String(batch || '');
  if (!batch) throw new Error('Tiada ID kumpulan.');
  var hadMs = (parseFloat(getSettings_().HAD_PADAM_JAM) || 24) * 3600 * 1000;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = abSheet_(), last = sh.getLastRow();
    if (last < 2) return { dipadam: 0 };
    var vals = sh.getRange(2, 1, last - 1, AB_HEADERS.length).getValues(), rowsDel = [];
    vals.forEach(function (r, i) {
      if (String(r[AB.KUMPULAN]) !== batch) return;
      var t = r[AB.MASA_REKOD] instanceof Date ? r[AB.MASA_REKOD] : new Date(r[AB.MASA_REKOD]);
      if (!user.isAdmin && !(abOwner_(user, r) && (new Date() - t) < hadMs)) {
        throw new Error('Anda tidak dibenarkan memadam rekod ini (bukan rekod anda atau melebihi had masa).');
      }
      rowsDel.push(i + 2);
    });
    for (var k = rowsDel.length - 1; k >= 0;) {
      var end = rowsDel[k], m = k;
      while (m > 0 && rowsDel[m - 1] === rowsDel[m] - 1) m--;
      sh.deleteRows(rowsDel[m], end - rowsDel[m] + 1);
      k = m - 1;
    }
    return { dipadam: rowsDel.length };
  } finally {
    lock.releaseLock();
  }
}

/** Tambah atau ubah jenis amalan baik (guru & admin). o = {kod, nama, mata, aktif}. */
function saveJenisAmalan(ctx, o, kodAsal) {
  requireEditor_(ctx, 'mengubah jenis amalan baik');
  o = o || {};
  var kod = String(o.kod || '').trim().toUpperCase();
  var nama = String(o.nama || '').replace(/\s+/g, ' ').trim();
  kodAsal = String(kodAsal || '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9\-]{0,9}$/.test(kod)) throw new Error('Kod mesti 1–10 aksara (huruf, nombor atau -), cth AB18.');
  if (nama.length < 3) throw new Error('Sila isi nama amalan baik.');
  if (nama.length > 200) throw new Error('Nama terlalu panjang (maksimum 200 aksara).');
  var mata = Number(o.mata);
  if (!isFinite(mata) || mata < 0 || mata > 100) throw new Error('Mata mesti nombor antara 0 hingga 100.');
  mata = Math.round(mata * 10) / 10;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = abJenisSheet_(), rows = abJenisRows_(sh), asal = null, dup = null;
    rows.forEach(function (r) {
      var k = r.kod.toUpperCase();
      if (kodAsal && k === kodAsal) asal = r;
      if (k === kod && k !== kodAsal) dup = r;
    });
    if (dup) throw new Error('Kod ' + kod + ' sudah digunakan untuk "' + dup.nama + '".');
    if (kodAsal && !asal) throw new Error('Jenis ' + kodAsal + ' tidak dijumpai. Muat semula senarai.');
    if (asal && kod !== kodAsal) {
      var n = abSheet_().getLastRow() >= 2 ? abSheet_().getRange(2, AB.KOD + 1, abSheet_().getLastRow() - 1, 1).getDisplayValues()
        .filter(function (r) { return String(r[0]).trim().toUpperCase() === kodAsal; }).length : 0;
      if (n) throw new Error('Kod ' + kodAsal + ' sudah digunakan dalam ' + n + ' rekod, jadi kod tidak boleh ditukar.');
    }
    var r0 = asal ? asal.row : Math.max(sh.getLastRow(), 1) + 1;
    sh.getRange(r0, 1, 1, 1).setNumberFormat('@');
    sh.getRange(r0, 1, 1, 4).setValues([[kod, nama, mata, o.aktif === false ? 'Tidak' : 'Ya']]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return getAmalan(ctx);
}

/* =========================================================
 *  MURID & PEMBANTU
 * ========================================================= */

/**
 * Baca senarai murid. Lajur dikesan secara automatik daripada tajuk:
 * Nama (wajib), Kelas, Rumah, ID / No. MyKid / No. KP / Angka Giliran.
 * Pulangan: students = [[id, nama, kelas, rumah], ...]
 */
function readStudents_() {
  var s = getSettings_();
  var ss = s.ID_SPREADSHEET_MURID ? SpreadsheetApp.openById(s.ID_SPREADSHEET_MURID) : ss_();
  var tab = s.TAB_MURID || SH.MURID;
  var sh = ss.getSheetByName(tab);
  if (!sh) throw new Error('Tab murid "' + tab + '" tidak dijumpai. Semak TETAPAN > TAB_MURID.');
  var range = sh.getDataRange();
  var values = range.getDisplayValues();
  var rawValues = range.getValues(); // untuk No. KP yang disimpan sebagai nombor (dipapar 1.30927E+11)
  var hr = -1, map = null;
  for (var i = 0; i < Math.min(10, values.length); i++) {
    map = mapHeaders_(values[i]);
    if (map.nama >= 0) { hr = i; break; }
  }
  if (hr < 0) throw new Error('Tiada lajur "Nama" dijumpai dalam tab ' + tab + '.');
  var warnings = [];
  if (map.kelas < 0) warnings.push('Lajur Kelas tidak dijumpai.');
  if (map.rumah < 0) warnings.push('Lajur Rumah tidak dijumpai — laporan mata rumah tidak dapat dikira.');
  if (map.id < 0) warnings.push('Lajur ID/No. MyKid tidak dijumpai — nombor baris digunakan sebagai ID (jangan susun semula senarai).');

  var out = [], seen = {};
  for (var r = hr + 1; r < values.length; r++) {
    var row = values[r];
    var nama = String(row[map.nama] || '').trim();
    if (!nama) continue;
    var id = '';
    if (map.id >= 0) {
      var rv = rawValues[r][map.id];
      id = typeof rv === 'number' && rv % 1 === 0 && Math.abs(rv) >= 1e6 ? String(rv) : String(row[map.id] || '').trim();
      if (/^\d{11}$/.test(id)) id = '0' + id;
    }
    if (!id) id = 'R' + (r + 1);
    if (seen[id]) { warnings.push('ID berulang: ' + id); id = id + '_' + (r + 1); }
    seen[id] = 1;
    out.push([
      id, nama,
      map.kelas >= 0 ? String(row[map.kelas] || '').trim() : '',
      map.rumah >= 0 ? String(row[map.rumah] || '').trim().toUpperCase() : ''
    ]);
  }
  if (!out.length) warnings.unshift('Senarai murid kosong. Pentadbir perlu jalankan menu SiDIA › Mula di sini.');
  var hdr = values[hr];
  var detected = ['nama', 'kelas', 'rumah', 'id'].filter(function (k) { return map[k] >= 0; })
    .map(function (k) { return k + '="' + hdr[map[k]] + '"'; }).join(', ');
  return { students: out, warnings: warnings.slice(0, 10), detected: detected };
}

function mapHeaders_(row) {
  var h = row.map(function (x) { return lower_(x); });
  function find(pats, exclude) {
    for (var i = 0; i < h.length; i++) {
      if (!h[i] || (exclude && exclude.test(h[i]))) continue;
      for (var j = 0; j < pats.length; j++) if (pats[j].test(h[i])) return i;
    }
    return -1;
  }
  return {
    nama: find([/^nama( penuh)?( murid| pelajar)?$/, /^nama/, /^name/, /nama murid/, /nama pelajar/], /kelas|rumah|bapa|ibu|penjaga|guru/),
    kelas: find([/^kelas/, /^class/, /tingkatan/, /^ting/], /guru/),
    rumah: find([/^rumah/, /rumah sukan/, /^house/, /sukan/]),
    id: find([/^id( murid| pelajar)?$/, /mykid/, /mykad/, /no\.? ?(kp|k\/p|ic|kad)/, /kad pengenalan/, /angka giliran/, /no\.? ?(pend|daftar|matrik)/, /^id/])
  };
}

function rekodSheet_() {
  var ss = ss_();
  return ss.getSheetByName(SH.REKOD) || ensureSheet_(ss, SH.REKOD, REKOD_HEADERS);
}

function splitList_(s) {
  return String(s || '').split(/[,\n]/).map(function (x) { return x.trim(); }).filter(String);
}

function isYes_(v) { return v === true || /^(ya|yes|y|1|true|✓|x)$/i.test(String(v == null ? '' : v).trim()); }
function isNo_(v) { return v === false || /^(tidak|no|n|0|false)$/i.test(String(v == null ? '' : v).trim()); }
function lower_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function tz_() { return Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur'; }
function todayStr_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function fmtDateTime_(d) {
  if (!(d instanceof Date) || isNaN(d)) return '';
  return Utilities.formatDate(d, tz_(), 'dd/MM/yyyy HH:mm');
}
function dateStr_(v) {
  if (v instanceof Date) return isNaN(v) ? '' : Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  var s = String(v || '').trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s;
}

/* =========================================================
 *  UJIAN (Run dari editor Apps Script — juga meminta kebenaran akses kali pertama)
 * ========================================================= */
function sidiaUji() {
  var ss = ss_(), s = getSettings_();
  var murid = 0, amaran = [];
  try { var info = readStudents_(); murid = info.students.length; amaran = info.warnings; } catch (e) { amaran = [String(e.message || e)]; }
  var kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + SIDIA_FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: 'a.b.c' }), muteHttpExceptions: true
  }).getResponseCode();
  Logger.log('Sheet: %s', ss.getName());
  Logger.log('Sekolah: %s | murid: %s | kesalahan aktif: %s | rekod: %s', s.NAMA_SEKOLAH, murid, readOffensesSafe_().length, Math.max(0, rekodSheet_().getLastRow() - 1));
  Logger.log('Tab PENGGUNA: %s emel | PIN ditetapkan: guru=%s murid=%s mt=%s admin=%s', readUsers_().length,
    !!pinFor_(s, 'guru'), !!pinFor_(s, 'murid'), !!pinFor_(s, 'mt'), !!pinFor_(s, 'admin'));
  Logger.log('Admin tetap: %s | admin tambahan (EMEL_ADMIN): %s', SIDIA_ADMIN_EMEL.join(', '), senaraiAdminEmel_(s).join(', ') || '(tiada)');
  Logger.log('Semakan token Firebase: %s (400 = kunci API berfungsi)', kod);
  CacheService.getScriptCache().remove('sidia_guru_v1');
  var g = senaraiGuru_();
  Logger.log('Tab %s (sheet guru): %s emel%s', SIDIA_GURU_TAB, g.bil, g.ralat ? ' | RALAT: ' + g.ralat + ' → SEMUA akaun g-… akan ditolak sehingga sheet guru boleh dibaca' : ' | g-…@' + SIDIA_DOMAIN_DELIMA + ' di luar senarai ini ditolak');
  if (amaran.length) Logger.log('Amaran murid: %s', amaran.join(' | '));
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
/** Dipanggil oleh doPost selepas setiap panggilan yang berjaya: hanya `getBootstrap` (app dibuka) yang dikira. */
function stPanggilan_(fn, hasil) {
  if (fn !== 'getBootstrap' || !hasil) return;
  stCatat_((hasil.user && hasil.user.group), SESI_ ? SESI_.email : '');
}
/** ADMIN MyKUSESS: statistik penggunaan modul ini → {modul, versi, hariIni, hari: [{t, buka, pengguna}]}. */
function statistik() {
  if (!SESI_ || !SESI_.email || !(adminTetap_(SESI_.email))) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'sidia', versi: SIDIA_VERSION, hariIni: stTarikh_(), hari: stBaca_() };
}
