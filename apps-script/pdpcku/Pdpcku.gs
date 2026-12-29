/**
 * MyKUSESS PdPcku — API JSON (Google Apps Script) untuk https://mykusess.web.app/pdpcku/
 *
 * PdPcku merekod KEBERADAAN MURID DALAM KELAS pada setiap waktu PdPc: guru yang masuk ke kelas menanda murid yang tiada, supaya murid
 * yang ada di sekolah tetapi tidak masuk kelas bagi mata pelajaran tertentu dapat dikesan. (Kehadiran ke sekolah, sekali sehari,
 * direkod dalam Guruku; modul ini tidak menggantikannya.)
 *
 * - Semua guru dalam tab UsersGuru boleh merekod dan melihat laporan. Murid dan akaun lain tiada akses.
 * - Senarai murid dan kelas dibaca daripada tab APDM (Sheet KusessApp). No. KP TIDAK dihantar ke antara muka dan tidak disimpan dalam
 *   rekod: setiap murid dikenali dengan id cincangan (idMurid_).
 * - Rekod disimpan dalam satu Google Sheet yang dicipta oleh skrip ini dalam Drive akaun deploy (Script Property PC_SS): satu tab
 *   "Sesi <yyyy-MM>" bagi setiap bulan (satu baris = satu sesi) dan tab "Kumpulan" (kumpulan gabungan, cth bahasa asing).
 * - Kelas bergabung: satu sesi boleh meliputi beberapa kelas, atau satu "kumpulan" yang ahlinya dipilih daripada beberapa kelas.
 *   Status setiap murid bagi setiap waktu diambil daripada sesi yang menyenaraikan murid itu (yang terkini mengatasi).
 *
 * Deploy: Execute as "Me", Who has access "Anyone". Setiap panggilan mesti membawa token ID Firebase MyKUSESS.
 */

const VERSI = '1.5.1';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const PC_INDUK_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';     // Sheet KusessApp: tab UsersGuru dan APDM
const PC_GURU_TAB = 'UsersGuru';
const PC_GURU_TAB_GID = 92582127;
const PC_APDM_TAB = 'APDM';
const PC_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const PC_FIREBASE_PROJECT = 'mykusess';
const PC_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const PC_TZ = 'Asia/Kuala_Lumpur';
const PC_NAMA_BUKU = 'PdPcku MyKUSESS — rekod kehadiran murid dalam kelas';
// Ejaan jenama sebelum v1.3.2 (huruf C besar). Sheet rekod yang masih memakai nama lalai lama ini dinamakan semula apabila admin membuka app.
const PC_NAMA_BUKU_LAMA = 'PdPCku MyKUSESS — rekod kehadiran murid dalam kelas';
const PC_HARI_BELAKANG = 30;          // guru boleh merekod atau membetulkan sesi sehingga 30 hari ke belakang (admin: tiada had)
const PC_MAKS_KELAS = 8;              // kelas dalam satu sesi (kelas bergabung)
const PC_MAKS_AHLI = 120;             // murid dalam satu kumpulan / sesi
const PC_MAKS_KUMPULAN = 300;

/* ============================ Struktur Sheet rekod ============================ */

// Satu baris = satu sesi (guru masuk ke satu kelas / kumpulan bagi satu julat waktu). Ahli = id semua murid dalam sesi itu (JSON);
// Catatan = murid yang BUKAN hadir tepat pada masanya sahaja: [{i: id, n: nama, k: kelas, s: 't' (tiada) | 'b' (bersebab) | 'l' (lewat), c: sebab, m?: minit lewat}].
// Lewat (v1.3.0) = murid masuk kelas m minit selepas sesi bermula (gandaan 5). Ia DIKIRA HADIR. Waktu pertama sesi ditanda lewat; waktu
// berikutnya ditanda lewat hanya jika murid tiba selepas waktu itu bermula (lewatPada_), selainnya hadir. Bil Lewat = bilangan murid lewat.
// Guru Diganti (v1.2.0) = '' (guru mata pelajaran itu sendiri), nama guru yang diganti, atau 'Ya' (guru ganti / relief, guru asal tidak dinyatakan).
// Nota Guru (v1.2.0) = catatan pilihan guru tentang sesi itu (cth kelas kotor, murid lambat masuk); dipaparkan dalam laporan harian.
// Dua lajur itu ditambah DI HUJUNG supaya tab bulan yang sudah ada rekod kekal sah (tab_ melengkapkan tajuknya pada tulisan pertama).
const PC_HDR_SESI = ['ID', 'Tarikh', 'Waktu Mula', 'Waktu Akhir', 'Mata Pelajaran', 'Jenis', 'Kelas', 'Kumpulan ID', 'Kumpulan', 'Guru', 'Emel Guru',
  'Bil Murid', 'Bil Tiada', 'Bil Bersebab', 'Masa Rekod', 'Dikemas Kini', 'Dipadam', 'Ahli', 'Catatan', 'Guru Diganti', 'Nota Guru', 'Bil Lewat'];
const PC_LAJUR_RINGKAS = 17;          // lajur tanpa Ahli dan Catatan (bacaan ringan untuk senarai sesi)
const PC_LAJUR_GANTI = 20;            // lajur Guru Diganti (Nota Guru dan Bil Lewat selepasnya): dibaca berasingan dalam bacaan ringan
const PC_LANGKAH_LEWAT = 5;           // tempoh lewat direkod dalam gandaan 5 minit (permintaan pengguna, Dis 2026)
const PC_HDR_KUMP = ['ID', 'Nama', 'Mata Pelajaran', 'Kelas', 'Ahli', 'Pemilik', 'Emel Pemilik', 'Dikemas Kini', 'Dipadam'];
const PC_TAB_KUMP = 'Kumpulan';

/* ============================ Tetapan lalai (admin boleh mengubahnya dalam tab Admin) ============================ */

// 16 waktu sehari termasuk satu waktu rehat dan satu waktu makan tengah hari (permintaan pengguna, Dis 2026). Masa di bawah hanyalah
// nilai permulaan (30 minit setiap waktu dari 7:30 pagi); admin menetapkan masa sebenar. j: 'pdp' | 'rehat' | 'makan'.
function waktuLalai_() {
  const out = [];
  for (let i = 0; i < 16; i++) {
    const m = 450 + i * 30, jam = x => dua_(Math.floor(x / 60)) + ':' + dua_(x % 60);
    out.push({ m: jam(m), t: jam(m + 30), j: i === 5 ? 'rehat' : i === 11 ? 'makan' : 'pdp' });
  }
  return out;
}
/* Jadual waktu 2027 (V1.72, berkuat kuasa 4 Januari 2027; permintaan pengguna, Dis 2026). Nombor bermula dengan waktu 0: Pembentukan Karakter
 * (PK) pada Selasa hingga Jumaat, perhimpunan pada Isnin. Masa hari Isnin berbeza, dan kedudukan rehat hari Jumaat berbeza. Hari Jumaat tamat pada
 * waktu 9 (Tingkatan 2 dan 3: waktu 8) tanpa makan tengah hari. Hari Isnin tamat pada waktu 15 (pengguna: waktu 16 tiada kelas). Rehat pertama = Tingkatan 1-3 (medan j), rehat kedua = Tingkatan 4-5 (medan j2). Sabtu dan Ahad (jika ada sesi)
 * memakai jadual `biasa`. Admin boleh mengubah setiap satu dalam tab Admin. */
const PC_MULA_2027 = '2027-01-04';
const PC_JENIS_HARI = { isnin: 'Isnin', biasa: 'Selasa hingga Khamis', jumaat: 'Jumaat' };
const PC_SUBJEK_PK = ['PK', 'Pembentukan Karakter'];
/** Senarai waktu 0..bil: waktu 0 dari 7:30 selama `minit0`, waktu lain 30 minit, makan tengah hari (jika ada) 60 minit. */
function binaWaktu_(minit0, jenis0, bil, makan, rehatA, rehatB) {
  const out = [], jam = x => dua_(Math.floor(x / 60)) + ':' + dua_(x % 60);
  let kini = 450;
  for (let n = 0; n <= bil; n++) {
    const tempoh = n === 0 ? minit0 : n === makan ? 60 : 30, asas = n === 0 ? jenis0 : n === makan ? 'makan' : 'pdp';
    const j = n === rehatA ? 'rehat' : asas, j2 = n === rehatB ? 'rehat' : asas, w = { m: jam(kini), t: jam(kini + tempoh), j };
    if (j2 !== j) w.j2 = j2;
    out.push(w);
    kini += tempoh;
  }
  return out;
}
/** Nombor waktu terakhir bagi tingkatan yang tamat lebih awal daripada senarai hari itu: {isnin, biasa, jumaat: {'<tingkatan>': nombor waktu}}. */
function akhirLalai_(mula) { return { isnin: {}, biasa: {}, jumaat: mula === PC_MULA_2027 ? { '2': 8, '3': 8 } : {} }; }
function jadualLalai_() {
  return [{ mula: PC_MULA_2027, awal: 0, isnin: binaWaktu_(30, 'himpun', 15, 11, 5, 7), biasa: binaWaktu_(15, 'pdp', 16, 12, 5, 7), jumaat: binaWaktu_(15, 'pdp', 9, -1, 3, 5), akhir: akhirLalai_(PC_MULA_2027) }];
}
const PC_SUBJEK_LALAI = [['BM', 'Bahasa Melayu'], ['BI', 'Bahasa Inggeris'], ['MT', 'Matematik'], ['MTT', 'Matematik Tambahan'], ['SN', 'Sains'],
  ['FZ', 'Fizik'], ['KM', 'Kimia'], ['BIO', 'Biologi'], ['SEJ', 'Sejarah'], ['PI', 'Pendidikan Islam'], ['PM', 'Pendidikan Moral'],
  ['GEO', 'Geografi'], ['BA', 'Bahasa Arab'], ['BJ', 'Bahasa Jepun'], ['BP', 'Bahasa Perancis'], ['BC', 'Bahasa Cina'], ['BK', 'Bahasa Korea'],
  ['RBT', 'Reka Bentuk dan Teknologi'], ['ASK', 'Asas Sains Komputer'], ['SK', 'Sains Komputer'], ['PSV', 'Pendidikan Seni Visual'],
  ['PJPK', 'Pendidikan Jasmani dan Kesihatan'], PC_SUBJEK_PK, ['LAIN', 'Lain-lain']];
const PC_SEBAB_LALAI = ['Sakit / bilik rawatan', 'Urusan rasmi sekolah', 'Dipanggil guru / pentadbir', 'Outing / PB', 'Lain-lain'];

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let SS_ = null;        // Sheet rekod PdPcku
let INDUK_ = null;     // Sheet KusessApp
let TETAPAN_ = null;
let APDM_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const PC_API = { statistik, muatAwal, bukaSesi, simpanSesi, padamSesi, senaraiSesi, muridKelas, simpanKumpulan, padamKumpulan,
  laporanHarian, laporanMingguan, pdfHarian, pdfMingguan, simpanTetapan };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; INDUK_ = null; SESI_ = null; TETAPAN_ = null; APDM_ = null;     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(PC_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = PC_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'PdPcku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Sheet KusessApp (UsersGuru, APDM). */
function induk_() {
  if (!INDUK_) INDUK_ = SpreadsheetApp.openById(PC_INDUK_ID);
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
  const kunci = 'pc_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== PC_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + PC_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + PC_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PC_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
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
function adminTetap_(emel) { return PC_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }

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
  const cache = CacheService.getScriptCache(), kunci = 'pc_guru_v1';
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const out = { baris: [], nama: [], emel: [], petaEmel: {}, lajurNama: -1, ralat: '' };
  try {
    const ss = induk_();
    let sh = ss.getSheetByName(PC_GURU_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === PC_GURU_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + PC_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; out.lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + PC_GURU_TAB + '.');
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
      : guruPindah_(g, emel) ? 'TIADA_AKSES: Akaun ' + emel + ' bertanda TPS (telah pindah sekolah) dalam senarai guru ' + NAMA_SEKOLAH + ', jadi akses ke PdPcku sudah ditamatkan. Jika ini silap, hubungi admin MyKUSESS.'
      : 'TIADA_AKSES: Akaun ' + emel + ' tiada dalam senarai guru ' + NAMA_SEKOLAH + '. PdPcku hanya untuk guru sekolah ini.');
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
function masaKini_() { return Utilities.formatDate(new Date(), PC_TZ, 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return masaKini_().slice(0, 10); }
function teks_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function normKelas_(k) { return teks_(k).toUpperCase(); }
function selamat_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function eh_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function json_(s, lalai) { try { const v = JSON.parse(s); return v == null ? lalai : v; } catch (e) { return lalai; } }

/* Tarikh ialah teks "yyyy-MM-dd" (waktu Malaysia); kiraan hari dibuat dalam UTC supaya tidak terjejas oleh zon pelayan. */
function tarikhSah_(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function keUtc_(t) { return new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10))); }
function tambahHari_(t, n) { return new Date(keUtc_(t).getTime() + n * 86400000).toISOString().slice(0, 10); }
function hariMinggu_(t) { return keUtc_(t).getUTCDay(); }     // 0 = Ahad
const PC_HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const PC_BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
function tarikhPenuh_(t) { const d = keUtc_(t); return PC_HARI[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + PC_BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
function tarikhRingkas_(t) { const d = keUtc_(t); return d.getUTCDate() + ' ' + PC_BULAN[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCFullYear(); }
/** Julat waktu untuk dibaca manusia: 3 → "3", 3..4 → "3–4". */
function julat_(w1, w2) { return w1 === w2 ? String(w1) : w1 + '–' + w2; }

/* ============================ Tetapan (Script Property PC_TETAPAN) ============================
 * {waktu: [{m: 'HH:mm', t: 'HH:mm', j: 'pdp' | 'rehat' | 'makan'}], subjek: [{k: kod, n: nama}], sebab: [teks], masa, oleh}
 * `j` = jenis bagi tingkatan 1 hingga 3; `j2` (pilihan) = jenis bagi tingkatan 4 ke atas jika berbeza (lihat aras_ / jenis_).
 * Nombor waktu = kedudukan dalam senarai (bermula 1), termasuk rehat dan makan tengah hari. Rekod menyimpan nombor waktu, jadi menukar
 * BILANGAN atau KEDUDUKAN waktu selepas ada rekod mengubah cara rekod lama dipaparkan (antara muka memberi amaran kepada admin).
 *
 * JADUAL BERTARIKH (v1.5.0): `waktu` di atas ialah jadual 2026. Property PC_JADUAL = [{mula: 'yyyy-MM-dd', awal: 0, isnin, biasa, jumaat, akhir}] ialah jadual yang
 * berkuat kuasa mulai `mula` (senarai waktu yang berasingan bagi Isnin, Selasa hingga Khamis, dan Jumaat). Sentiasa ambil jadual melalui
 * tPada_(t, tarikh): ia memulangkan tetapan dengan `waktu` bagi TARIKH itu dan `awal` = nombor waktu yang pertama (1 bagi 2026, 0 bagi 2027).
 * Dalam kod dan API, w1 / w2 ialah KEDUDUKAN dalam senarai (bermula 1). Dalam Sheet dan paparan ia ialah NOMBOR waktu (kedudukan - 1 + awal). Penukaran
 * dibuat di tiga tempat sahaja: sesiDariBaris_ (baca), simpanSesi (tulis) dan no_ / julatT_ (paparan). */

function tetapan_() {
  if (TETAPAN_) return TETAPAN_;
  const t = json_(harta_().getProperty('PC_TETAPAN') || '{}', {}), jadual = json_(harta_().getProperty('PC_JADUAL') || '[]', []);
  TETAPAN_ = {
    jadual: Array.isArray(jadual) && jadual.length ? jadual.map(x => Object.assign({ akhir: akhirLalai_(x.mula) }, x)).sort((a, b) => (a.mula < b.mula ? -1 : 1)) : jadualLalai_(),
    waktu: Array.isArray(t.waktu) && t.waktu.length ? t.waktu : waktuLalai_(),
    subjek: Array.isArray(t.subjek) && t.subjek.length ? t.subjek : PC_SUBJEK_LALAI.map(x => ({ k: x[0], n: x[1] })),
    sebab: Array.isArray(t.sebab) && t.sebab.length ? t.sebab : PC_SEBAB_LALAI.slice(),
    masa: t.masa || '', oleh: t.oleh || ''
  };
  // senarai mata pelajaran yang disimpan sebelum v1.5.0 belum ada Pembentukan Karakter; selepas admin menyimpannya semula (pk: 1), pilihannya dihormati
  if (!t.pk && !TETAPAN_.subjek.some(s => s.k === PC_SUBJEK_PK[0] || s.n === PC_SUBJEK_PK[1])) TETAPAN_.subjek = TETAPAN_.subjek.concat([{ k: PC_SUBJEK_PK[0], n: PC_SUBJEK_PK[1] }]);
  return TETAPAN_;
}
/** Jadual bertarikh yang berkuat kuasa pada `tarikh`, atau null (jadual 2026). */
function jadualPada_(t, tarikh) { return t.jadual.filter(x => String(tarikh) >= x.mula).slice(-1)[0] || null; }
/** Tetapan bagi satu tarikh: {...t, waktu: senarai waktu hari itu, awal: nombor waktu pertama, set: tarikh mula jadual itu ('' = 2026)}. */
function tPada_(t, tarikh) {
  const j = jadualPada_(t, tarikh);
  if (!j) return Object.assign({}, t, { awal: 1, set: '' });
  const h = hariMinggu_(tarikh), hari = h === 1 ? 'isnin' : h === 5 ? 'jumaat' : 'biasa', akhir = j.akhir[hari] || {}, awalTamat = Object.keys(akhir);
  // `tamat` pada satu waktu = tingkatan yang kelasnya sudah tamat sebelum waktu itu (lihat jenis_)
  const waktu = !awalTamat.length ? j[hari] : j[hari].map((w, i) => { const x = awalTamat.filter(k => i + j.awal > akhir[k]); return x.length ? Object.assign({}, w, { tamat: x }) : w; });
  return Object.assign({}, t, { waktu, awal: j.awal, set: j.mula });
}
/** Kedudukan dalam senarai → nombor waktu yang dibaca manusia dan disimpan dalam Sheet. */
function no_(T, w) { return w - 1 + T.awal; }
function julatT_(T, w1, w2) { return julat_(no_(T, w1), no_(T, w2)); }
/* Rehat dan makan tengah hari tidak sama bagi semua tingkatan (maklum balas pengguna, Dis 2026): setiap waktu ada jenis bagi dua ARAS.
 * Aras 'a' = menengah rendah (tingkatan 1 hingga 3, peralihan): medan `j`. Aras 'b' = menengah atas (tingkatan 4 ke atas): medan `j2`,
 * atau `j` jika `j2` tiada. Masa loceng (`m`, `t`) sama bagi kedua-dua aras. Aras seorang murid = aras kelasnya.
 * aras_ memulangkan huruf aras DAN tingkatan ('a2', 'b4'; 'a' / 'b' sahaja juga diterima oleh jenis_) kerana sesetengah tingkatan tamat lebih awal:
 * jenis 'tamat' = tiada kelas lagi bagi tingkatan itu pada waktu tersebut (v1.5.1; cth Jumaat waktu 9 bagi Tingkatan 2 dan 3). */
const PC_ARAS = { a: 'Tingkatan 1–3', b: 'Tingkatan 4–5' };
function aras_(kelas) { const k = String(kelas || '').trim(), n = parseInt(k, 10); return n >= 4 || (k && isNaN(n) && !/^P /.test(k)) ? 'b' + (n || 5) : 'a' + (n || 'P'); }          // tanpa nombor = tamat Tingkatan 5
function jenis_(w, aras) { return !w ? '' : w.tamat && aras.length > 1 && w.tamat.indexOf(aras.slice(1)) >= 0 ? 'tamat' : aras[0] === 'b' ? (w.j2 || w.j) : w.j; }
/** Nombor waktu PdPc sahaja (tanpa rehat dan makan tengah hari) bagi satu aras. */
function waktuPdp_(t, aras) { const out = []; t.waktu.forEach((w, i) => { if (jenis_(w, aras) === 'pdp') out.push(i + 1); }); return out; }
/** Minit sejak tengah malam bagi 'HH:mm'; NaN jika bukan masa yang sah. */
function minitJam_(s) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; }
/** Minit dari mula waktu w1 hingga mula waktu w (rehat di tengahnya dikira kerana jam terus berjalan). Tanpa masa yang sah: 30 minit setiap waktu. */
function minitKe_(t, w1, w) {
  const a = minitJam_((t.waktu[w1 - 1] || {}).m), b = minitJam_((t.waktu[w - 1] || {}).m);
  return isFinite(a) && isFinite(b) && b >= a ? b - a : (w - w1) * 30;
}
/** Tempoh lewat paling lama bagi sesi w1..w2: 5 minit sebelum sesi tamat (murid yang tiba selepas itu direkod Tiada), sekurang-kurangnya 5. */
function hadLewat_(t, w1, w2) {
  const a = minitJam_((t.waktu[w1 - 1] || {}).m), b = minitJam_((t.waktu[w2 - 1] || {}).t), tempoh = isFinite(a) && isFinite(b) && b > a ? b - a : (w2 - w1 + 1) * 30;
  return Math.max(PC_LANGKAH_LEWAT, Math.floor((tempoh - PC_LANGKAH_LEWAT) / PC_LANGKAH_LEWAT) * PC_LANGKAH_LEWAT);
}
/** Murid lewat m minit dalam sesi yang bermula pada waktu w1: adakah waktu w ditanda lewat? Waktu pertama sentiasa lewat; waktu berikutnya
 *  lewat hanya jika murid tiba SELEPAS waktu itu bermula (cth dua waktu 30 minit, lewat 40 minit: kedua-duanya lewat; lewat 20 minit: waktu pertama sahaja). */
function lewatPada_(t, w1, w, m) { return w === w1 || minitKe_(t, w1, w) < m; }
/** Minit lewat murid `id` dalam sesi `s` (0 jika tidak lewat). */
function minitLewat_(s, id) {
  const c = ((s && s.catat) || []).filter(x => x.i === id && x.s === 'l')[0];
  return c ? Number(c.m) || PC_LANGKAH_LEWAT : 0;
}
function kodSubjek_(t, nama) {
  const s = t.subjek.filter(x => x.n === nama)[0];
  return s ? s.k : teks_(nama).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
}

/** Sahkan satu senarai waktu daripada tab Admin. awal = nombor waktu pertama; tanda = teks tambahan bagi mesej ralat (cth ' (Isnin)'). */
function sahSenaraiWaktu_(senarai, awal, tanda) {
  const JENIS = ['pdp', 'rehat', 'makan', 'himpun'];
  if (!Array.isArray(senarai) || senarai.length < 4 || senarai.length > 24) throw new Error('Bilangan waktu mesti antara 4 dan 24' + tanda + '.');
  let akhir = '';
  const out = senarai.map((w, i) => {
    const no = i + awal, m = teks_(w && w.m), tm = teks_(w && w.t), j = teks_(w && w.j), j2 = teks_(w && w.j2) || j;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(m) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(tm)) throw new Error('Masa waktu ' + no + tanda + ' tidak sah (guna format 24 jam, cth 07:30).');
    if (tm <= m) throw new Error('Waktu ' + no + tanda + ': masa tamat mesti selepas masa mula.');
    if (m < akhir) throw new Error('Waktu ' + no + tanda + ' bermula sebelum waktu ' + (no - 1) + ' tamat.');
    if (JENIS.indexOf(j) < 0 || JENIS.indexOf(j2) < 0) throw new Error('Jenis waktu ' + no + tanda + ' tidak sah.');
    akhir = tm;
    return j2 === j ? { m, t: tm, j } : { m, t: tm, j, j2 };          // j2 disimpan hanya jika berbeza
  });
  ['a', 'b'].forEach(ar => { if (!out.some(w => jenis_(w, ar) === 'pdp')) throw new Error('Sekurang-kurangnya satu waktu mesti waktu PdPc (' + PC_ARAS[ar] + ')' + tanda + '.'); });
  return out;
}
/** ADMIN: simpan tetapan. d = {waktu? (jadual 2026), jadual? ({mula, isnin, biasa, jumaat, akhir?}), subjek?, sebab?}; hanya medan yang dihantar diubah. Pulangkan tetapan terkini. */
function simpanTetapan(d) {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS boleh mengubah tetapan PdPcku.');
  d = d || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const t = json_(harta_().getProperty('PC_TETAPAN') || '{}', {});
    if (d.waktu !== undefined) t.waktu = sahSenaraiWaktu_(d.waktu, 1, '');
    if (d.jadual !== undefined) {
      // satu jadual bertarikh dikemas kini; tarikh kuat kuasa dan nombor waktu pertama tidak diubah dari antara muka
      const semua = tetapan_().jadual, asal = semua.filter(x => d.jadual && x.mula === d.jadual.mula)[0];
      if (!asal) throw new Error('Jadual waktu itu tidak dijumpai. Muat semula halaman.');
      const baharu = { mula: asal.mula, awal: asal.awal };
      Object.keys(PC_JENIS_HARI).forEach(h => { baharu[h] = sahSenaraiWaktu_(d.jadual[h], asal.awal, ' (' + PC_JENIS_HARI[h] + ')'); });
      const akhir = d.jadual.akhir || asal.akhir;
      baharu.akhir = { isnin: {}, biasa: {}, jumaat: {} };
      Object.keys(PC_JENIS_HARI).forEach(h => Object.keys(akhir[h] || {}).forEach(k => {
        const n = Number(akhir[h][k]), had = baharu[h].length - 1 + asal.awal;
        if (!/^[1-6]$/.test(k) || n !== Math.floor(n) || n < asal.awal + 1) throw new Error('Waktu terakhir Tingkatan ' + k + ' (' + PC_JENIS_HARI[h] + ') tidak sah.');
        if (n < had) baharu.akhir[h][k] = n;          // sama dengan atau melebihi waktu terakhir hari itu = tiada pengecualian
      }));
      harta_().setProperty('PC_JADUAL', JSON.stringify(semua.map(x => (x.mula === asal.mula ? baharu : x))));
    }
    if (d.subjek !== undefined) {
      if (!Array.isArray(d.subjek) || !d.subjek.length || d.subjek.length > 60) throw new Error('Senarai mata pelajaran mesti ada 1 hingga 60 butir.');
      const kodAda = {}, namaAda = {};
      t.subjek = d.subjek.map(s => {
        const k = teks_(s && s.k).toUpperCase(), n = teks_(s && s.n).slice(0, 50);
        if (!/^[A-Z0-9]{1,6}$/.test(k)) throw new Error('Singkatan "' + k + '" tidak sah (1 hingga 6 huruf atau angka).');
        if (n.length < 2) throw new Error('Nama mata pelajaran bagi ' + k + ' diperlukan.');
        if (kodAda[k] || namaAda[n.toUpperCase()]) throw new Error('Mata pelajaran ' + k + ' / ' + n + ' berulang.');
        kodAda[k] = 1; namaAda[n.toUpperCase()] = 1;
        return { k, n };
      });
      t.pk = 1;
    }
    if (d.sebab !== undefined) {
      if (!Array.isArray(d.sebab) || !d.sebab.length || d.sebab.length > 10) throw new Error('Senarai sebab mesti ada 1 hingga 10 butir.');
      t.sebab = d.sebab.map(x => teks_(x).slice(0, 40)).filter((x, i, a) => x && a.indexOf(x) === i);
      if (!t.sebab.length) throw new Error('Senarai sebab kosong.');
    }
    t.masa = masaKini_(); t.oleh = saya.nama;
    harta_().setProperty('PC_TETAPAN', JSON.stringify(t));
    TETAPAN_ = null;
    return tetapanKlien_(saya);
  } finally {
    lock.releaseLock();
  }
}
function tetapanKlien_(saya) {
  const t = tetapan_(), out = { waktu: t.waktu, jadual: t.jadual, subjek: t.subjek, sebab: t.sebab };
  if (saya && saya.admin) { out.masa = t.masa; out.oleh = t.oleh; }
  return out;
}

/* ============================ Murid (tab APDM) ============================ */

const TINGKATAN_ = { SATU: '1', DUA: '2', TIGA: '3', EMPAT: '4', LIMA: '5', ENAM: '6', PERALIHAN: 'P' };
const LJ_KP_ = ['NO. PENGENALAN', 'NO PENGENALAN', 'NO. KP', 'NO KP', 'NO. KP MURID', 'NO KP MURID', 'KP', 'MYKID', 'NO. MYKID', 'NO MYKID',
  'NO. KAD PENGENALAN', 'NO KAD PENGENALAN', 'NO. IC', 'NO IC', 'IC'];

/** Id murid untuk antara muka dan rekod: cincangan No. KP (No. KP sendiri tidak pernah keluar daripada skrip ini). */
function idMurid_(kp) { return 'm' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'pdpcku|' + kp)).slice(0, 10); }

/**
 * Senarai murid bersekolah daripada tab APDM: {murid: [{id, nama, kelas}], kelas: [{nama, bil}], ralat}. Tajuk lajur seperti Kelasku
 * (NAMA, NO. PENGENALAN, TAHUN / TINGKATAN, NAMA KELAS, STATUS PENGAJIAN); murid yang statusnya bukan BERSEKOLAH tidak dikira.
 * Dicache 10 minit (ralat 1 minit).
 */
function apdm_() {
  if (APDM_) return APDM_;
  const cache = CacheService.getScriptCache(), kunci = 'pc_murid_v1';
  const simpan = cache.get(kunci);
  let out = null;
  if (simpan) { const c = json_(simpan, null); if (c && Array.isArray(c.m)) out = { murid: c.m.map(x => ({ id: x[0], nama: x[1], kelas: x[2] })), ralat: c.r || '' }; }
  if (!out) {
    out = { murid: [], ralat: '' };
    try {
      const ss = induk_();
      let sh = ss.getSheetByName(PC_APDM_TAB);
      if (!sh) sh = ss.getSheets().find(x => normKelas_(x.getName()) === PC_APDM_TAB) || null;
      if (!sh) throw new Error('Tab "' + PC_APDM_TAB + '" tidak dijumpai dalam Sheet KusessApp.');
      out.murid = huraiMurid_(sh.getDataRange().getDisplayValues());
    } catch (err) {
      out.ralat = String((err && err.message) || err);
    }
    try { cache.put(kunci, JSON.stringify({ m: out.murid.map(m => [m.id, m.nama, m.kelas]), r: out.ralat }), out.ralat ? 60 : 600); } catch (e) {}
  }
  const bil = {};
  out.murid.forEach(m => { bil[m.kelas] = (bil[m.kelas] || 0) + 1; });
  out.semuaKelas = Object.keys(bil).sort().map(k => ({ nama: k, bil: bil[k] }));
  const aktif = out.semuaKelas.filter(k => kelasAktif_(k.nama));
  out.kelas = aktif.length ? aktif : out.semuaKelas;          // tiada satu pun bernombor = APDM tanpa lajur tingkatan: jangan sembunyikan semua
  out.ikutId = {};
  out.murid.forEach(m => { out.ikutId[m.id] = m; });
  APDM_ = out;
  return out;
}
/**
 * Kelas yang masih belajar: bermula dengan tingkatan (1–6 atau P). Apabila APDM dinaikkan ke tahun baharu, murid Tingkatan 5 yang tamat kekal tersenarai
 * tanpa nombor ("BERLIAN") dan murid pindah menjadi "TPS": kelas ini tidak ditawarkan untuk sesi baharu, tetapi rekod lama muridnya masih dibaca.
 */
function kelasAktif_(k) { return /^([1-6]|P) /.test(k) && !/(^|\s)TPS$/.test(k); }
function huraiMurid_(v) {
  const hi = v.findIndex(r => { const h = r.map(normKelas_); return (h.indexOf('NAMA') >= 0 || h.indexOf('NAMA MURID') >= 0) &&
    (h.indexOf('NAMA KELAS') >= 0 || h.indexOf('KELAS') >= 0) && LJ_KP_.some(x => h.indexOf(x) >= 0); });
  if (hi < 0) throw new Error('Tajuk lajur APDM tidak dikenali (perlukan NAMA, NO. PENGENALAN dan NAMA KELAS). Hubungi admin MyKUSESS.');
  const h = v[hi].map(normKelas_);
  const lj = (...n) => { for (const x of n) { const i = h.indexOf(x); if (i >= 0) return i; } return -1; };
  const c = { nama: lj('NAMA', 'NAMA MURID'), kp: lj(...LJ_KP_), ting: lj('TAHUN / TINGKATAN', 'TINGKATAN', 'TAHUN'), kelas: lj('NAMA KELAS', 'KELAS'), status: lj('STATUS PENGAJIAN') };
  const murid = [], ada = {};
  v.slice(hi + 1).forEach(r => {
    const nm = normKelas_(r[c.nama]);
    let kp = String(r[c.kp] == null ? '' : r[c.kp]).replace(/\D/g, '');
    if (kp.length === 11) kp = '0' + kp;
    if (!nm || !kp) return;
    const st = c.status < 0 ? '' : normKelas_(r[c.status]);
    if (st && st !== 'BERSEKOLAH') return;
    const tg = c.ting < 0 ? '' : normKelas_(r[c.ting]).replace(/^(TINGKATAN|TAHUN)\s*/, '');
    const kod = TINGKATAN_[tg] || (/^\d$/.test(tg) ? tg : '');
    const kl = normKelas_(r[c.kelas]);
    if (!kl) return;
    const id = idMurid_(kp);
    if (ada[id]) return;          // No. KP berulang dalam APDM
    ada[id] = 1;
    murid.push({ id, nama: nm, kelas: ((kod && kl.indexOf(kod + ' ') !== 0 ? kod + ' ' : '') + kl).trim() });
  });
  if (!murid.length) throw new Error('Tiada murid dijumpai dalam tab APDM.');
  return murid.sort((a, b) => (a.kelas < b.kelas ? -1 : a.kelas > b.kelas ? 1 : (a.nama < b.nama ? -1 : a.nama > b.nama ? 1 : 0)));
}

/** Senarai murid bagi kelas yang dipilih (untuk membina kumpulan gabungan): [{id, nama, kelas}]. */
function muridKelas(senarai) {
  wajibGuru_();
  const kelas = kelasSah_(senarai), mahu = {};
  kelas.forEach(k => { mahu[k] = 1; });
  return apdm_().murid.filter(m => mahu[m.kelas]);
}
/* ---------- Kelas murid pada sesuatu tarikh ----------
 * APDM hanya tahu kelas SEKARANG. Apabila ia dinaikkan ke tahun baharu, laporan dan suntingan bagi tarikh lama mesti memakai kelas pada tarikh itu.
 * Kelas lama dibaca daripada sesi satu kelas (Ahli + Kelas) dan catatan murid dalam bulan itu, sesi paling hampir dengan `tarikh` diutamakan. Murid
 * tanpa rekod: kelas APDM ditolak setahun. Dipakai hanya jika kebanyakan murid memang setingkat lebih rendah pada tarikh itu; selainnya APDM terus. */
function kelasSebelum_(k) {
  if (/(^|\s)TPS$/.test(k) || /^(1|P) /.test(k)) return '';          // pindah, atau belum masuk sekolah ini
  return /^[2-6] /.test(k) ? (Number(k.charAt(0)) - 1) + k.slice(1) : /^\d/.test(k) ? '' : '5 ' + k;
}
/** → {murid, ikutId, kelas, semuaKelas, lama}: bentuk yang sama dengan apdm_(), bagi `tarikh`. sesi = semua sesi (penuh) bulan / minggu itu. */
function muridPada_(tarikh, sesi) {
  const a = apdm_(), peta = {}, ting = k => (/^\d/.test(k) ? Number(k.charAt(0)) : 0), jauh = s => Math.abs(Date.parse(s.tarikh) - Date.parse(tarikh));
  if (a.ralat) throw new Error('Senarai murid APDM tidak dapat dibaca: ' + a.ralat);
  sesi.slice().sort((x, y) => jauh(y) - jauh(x)).forEach(s => {
    if (!s.kumpulan && s.kelas.length === 1) (s.ahli || []).forEach(id => { peta[id] = s.kelas[0]; });
    (s.catat || []).forEach(x => { if (x.k) peta[x.i] = x.k; });
  });
  let sama = 0, naik = 0;
  Object.keys(peta).forEach(id => { const m = a.ikutId[id]; if (!m) return; const x = ting(peta[id]), y = ting(m.kelas); if (x === y) sama++; else if (y === x + 1 || (x === 5 && !y)) naik++; });
  if (naik <= sama) return Object.assign({ lama: false }, a);
  const murid = susunMurid_(a.murid.map(m => ({ id: m.id, nama: m.nama, kelas: peta[m.id] || kelasSebelum_(m.kelas) })).filter(m => m.kelas)), ikutId = {}, bil = {};
  murid.forEach(m => { ikutId[m.id] = m; bil[m.kelas] = (bil[m.kelas] || 0) + 1; });
  const kelas = Object.keys(bil).sort().map(k => ({ nama: k, bil: bil[k] }));
  return { murid, ikutId, kelas, semuaKelas: kelas, ralat: '', lama: true };
}
/** Nama kelas yang dihantar klien → nama tepat dalam APDM (atau dalam `sumber` = muridPada_ bagi tarikh lama). */
function kelasSah_(senarai, sumber) {
  const a = sumber || apdm_();
  if (a.ralat) throw new Error('Senarai murid APDM tidak dapat dibaca: ' + a.ralat);
  const ada = {}, out = [];
  a.semuaKelas.forEach(k => { ada[normKelas_(k.nama)] = k.nama; });
  (Array.isArray(senarai) ? senarai : [senarai]).forEach(k => {
    const n = normKelas_(k);
    if (!n) return;
    if (!ada[n]) throw new Error('Kelas "' + n.slice(0, 40) + '" tiada dalam ' + (a.lama ? 'rekod murid pada tarikh itu.' : 'APDM.'));
    if (out.indexOf(ada[n]) < 0) out.push(ada[n]);
  });
  if (!out.length) throw new Error('Pilih sekurang-kurangnya satu kelas.');
  if (out.length > PC_MAKS_KELAS) throw new Error('Maksimum ' + PC_MAKS_KELAS + ' kelas dalam satu sesi.');
  return out.sort();
}

/* ============================ Sheet rekod ============================ */

/** Sheet rekod PdPcku. cipta = true: dicipta jika belum ada (dipanggil di dalam kunci skrip sahaja). Sheet yang sudah didaftarkan tetapi
 *  tidak dapat dibuka TIDAK diganti dengan yang baharu (rekod tidak boleh berpecah kepada dua Sheet tanpa disedari). */
function buku_(cipta) {
  if (SS_) return SS_;
  const id = harta_().getProperty('PC_SS');
  if (id) {
    try { SS_ = SpreadsheetApp.openById(id); }
    catch (e) { throw new Error('Google Sheet rekod PdPcku tidak dapat dibuka. Hubungi admin MyKUSESS. (' + String((e && e.message) || e).slice(0, 120) + ')'); }
    return SS_;
  }
  if (!cipta) return null;
  SS_ = SpreadsheetApp.create(PC_NAMA_BUKU);
  try { SS_.setSpreadsheetTimeZone(PC_TZ); } catch (e) {}
  harta_().setProperty('PC_SS', SS_.getId());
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
    // tab yang dicipta oleh versi terdahulu: lajur baharu di hujung (cth Guru Diganti, Nota Guru) diberi tajuk dan format teks
    const lama = sh.getLastColumn();
    sh.getRange(1, lama + 1, sh.getMaxRows(), hdr.length - lama).setNumberFormat('@');
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]).setFontWeight('bold');
  }
  return sh;
}
function idBaru_(awalan) {
  return awalan + Utilities.formatDate(new Date(), PC_TZ, 'yyMMddHHmmss') + ('00' + Math.floor(Math.random() * 1000)).slice(-3);
}

/** r = baris tab Sesi; ekor = [Guru Diganti, Nota Guru, Bil Lewat] apabila r hanya mengandungi lajur ringkas. */
function sesiDariBaris_(r, i, ekor) {
  const penuh = r.length > PC_LAJUR_RINGKAS, j = jadualPada_(tetapan_(), r[1]), anjak = j ? 1 - j.awal : 0;          // nombor waktu dalam Sheet → kedudukan
  return { baris: i + 2, id: r[0], tarikh: r[1], w1: (Number(r[2]) || 0) + anjak, w2: (Number(r[3]) || 0) + anjak, subjek: r[4], jenis: r[5],
    kelas: r[6] ? String(r[6]).split(' | ') : [], kumpulan: r[7], namaKumpulan: r[8], guru: r[9], emel: r[10],
    bil: Number(r[11]) || 0, tiada: Number(r[12]) || 0, sebab: Number(r[13]) || 0, masa: r[14], kemas: r[15], dipadam: r[16],
    ahli: penuh ? json_(r[17] || '[]', []) : null, catat: penuh ? json_(r[18] || '[]', []) : null,
    ganti: String((penuh ? r[PC_LAJUR_GANTI - 1] : ekor && ekor[0]) || ''), nota: String((penuh ? r[PC_LAJUR_GANTI] : ekor && ekor[1]) || ''),
    lewat: Number(penuh ? r[PC_LAJUR_GANTI + 1] : ekor && ekor[2]) || 0 };
}
/** Sesi aktif (belum dipadam) bagi bulan 'yyyy-MM'. penuh = false: tanpa lajur Ahli dan Catatan (ringan; Guru Diganti dan Nota Guru dibaca berasingan). */
function bacaSesi_(bulan, penuh) {
  const sh = tab_('Sesi ' + bulan, PC_HDR_SESI, false);
  if (!sh || sh.getLastRow() < 2) return [];
  const n = sh.getLastRow() - 1, v = sh.getRange(2, 1, n, penuh ? PC_HDR_SESI.length : PC_LAJUR_RINGKAS).getDisplayValues();
  let ekor = null;
  if (!penuh) { try { ekor = sh.getRange(2, PC_LAJUR_GANTI, n, 3).getDisplayValues(); } catch (e) {} }
  return v.map((r, i) => sesiDariBaris_(r, i, ekor ? ekor[i] : null)).filter(s => s.id && !s.dipadam);
}
function sesiTarikh_(tarikh, penuh) { return bacaSesi_(tarikh.slice(0, 7), penuh).filter(s => s.tarikh === tarikh); }
function milik_(s, saya) { return saya.semuaEmel.indexOf(kecil_(s.emel)) >= 0; }
/** Kunci sasaran satu sesi: kumpulan yang sama, atau set kelas yang sama. */
function kunciSasaran_(s) { return s.kumpulan ? 'K|' + s.kumpulan : 'C|' + s.kelas.slice().sort().join('|'); }
function sesiKlien_(s) {
  return { id: s.id, tarikh: s.tarikh, w1: s.w1, w2: s.w2, subjek: s.subjek, jenis: s.jenis, kelas: s.kelas, kumpulan: s.kumpulan,
    namaKumpulan: s.namaKumpulan, guru: s.guru, bil: s.bil, tiada: s.tiada, sebab: s.sebab, lewat: s.lewat || 0, kemas: s.kemas || s.masa, ganti: s.ganti || '', nota: s.nota || '' };
}

/* ============================ Kumpulan gabungan ============================ */

function bacaKumpulan_() {
  const sh = tab_(PC_TAB_KUMP, PC_HDR_KUMP, false);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, PC_HDR_KUMP.length).getDisplayValues().map((r, i) => ({ baris: i + 2, id: r[0], nama: r[1], subjek: r[2],
    kelas: r[3] ? String(r[3]).split(' | ') : [], ahli: json_(r[4] || '[]', []), pemilik: r[5], emel: r[6], masa: r[7], dipadam: r[8] })).filter(k => k.id && !k.dipadam);
}
function kumpulanKlien_(k, saya) {
  return { id: k.id, nama: k.nama, subjek: k.subjek, kelas: k.kelas, ahli: k.ahli, bil: k.ahli.length, pemilik: k.pemilik, milik: saya.semuaEmel.indexOf(kecil_(k.emel)) >= 0 };
}

/** Cipta atau kemas kini kumpulan gabungan. d = {id?, nama, subjek, ahli: [id murid]}. Hanya pemilik atau admin boleh mengubahnya. */
function simpanKumpulan(d) {
  const saya = wajibGuru_();
  d = d || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const t = tetapan_(), a = apdm_();
    if (a.ralat) throw new Error('Senarai murid APDM tidak dapat dibaca: ' + a.ralat);
    const nama = teks_(d.nama).slice(0, 60), subjek = teks_(d.subjek);
    if (nama.length < 3) throw new Error('Nama kumpulan diperlukan (sekurang-kurangnya 3 aksara).');
    if (subjek && !t.subjek.some(s => s.n === subjek)) throw new Error('Mata pelajaran tidak dikenali.');
    const ahli = [];
    (Array.isArray(d.ahli) ? d.ahli : []).forEach(id => { id = String(id); if (a.ikutId[id] && ahli.indexOf(id) < 0) ahli.push(id); });
    if (ahli.length < 2) throw new Error('Pilih sekurang-kurangnya 2 murid.');
    if (ahli.length > PC_MAKS_AHLI) throw new Error('Maksimum ' + PC_MAKS_AHLI + ' murid dalam satu kumpulan.');
    const kelas = ahli.map(id => a.ikutId[id].kelas).filter((k, i, s) => s.indexOf(k) === i).sort();
    const sh = tab_(PC_TAB_KUMP, PC_HDR_KUMP, true), semua = bacaKumpulan_();
    let k = d.id ? semua.filter(x => x.id === String(d.id))[0] : null;
    if (d.id && !k) throw new Error('Kumpulan tidak dijumpai. Muat semula halaman.');
    if (k && !saya.admin && saya.semuaEmel.indexOf(kecil_(k.emel)) < 0) throw new Error('AKSES_DITOLAK: Hanya guru yang mencipta kumpulan ini atau admin boleh mengubahnya.');
    if (semua.some(x => x.nama.toUpperCase() === nama.toUpperCase() && (!k || x.id !== k.id))) throw new Error('Kumpulan bernama "' + nama + '" sudah wujud.');
    if (!k && semua.length >= PC_MAKS_KUMPULAN) throw new Error('Terlalu banyak kumpulan. Padam kumpulan yang tidak digunakan.');
    const baris = [k ? k.id : idBaru_('K'), nama, subjek, kelas.join(' | '), JSON.stringify(ahli), k ? k.pemilik : saya.nama, k ? k.emel : kecil_(saya.emel), masaKini_(), ''].map(selamat_);
    sh.getRange(k ? k.baris : sh.getLastRow() + 1, 1, 1, baris.length).setValues([baris]);
    SpreadsheetApp.flush();
    return { id: baris[0], kumpulan: bacaKumpulan_().map(x => kumpulanKlien_(x, saya)) };
  } finally {
    lock.releaseLock();
  }
}
/** Padam kumpulan (tanda Dipadam; rekod sesi yang lama tidak terjejas kerana sesi menyimpan ahlinya sendiri). */
function padamKumpulan(id) {
  const saya = wajibGuru_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const k = bacaKumpulan_().filter(x => x.id === String(id))[0];
    if (!k) throw new Error('Kumpulan tidak dijumpai. Muat semula halaman.');
    if (!saya.admin && saya.semuaEmel.indexOf(kecil_(k.emel)) < 0) throw new Error('AKSES_DITOLAK: Hanya guru yang mencipta kumpulan ini atau admin boleh memadamnya.');
    tab_(PC_TAB_KUMP, PC_HDR_KUMP, false).getRange(k.baris, PC_HDR_KUMP.length).setValue(masaKini_());
    SpreadsheetApp.flush();
    return { kumpulan: bacaKumpulan_().map(x => kumpulanKlien_(x, saya)) };
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Status murid bagi satu hari ============================ */

/**
 * Status setiap murid pada setiap waktu bagi satu tarikh, daripada semua sesi tarikh itu (dengan Ahli dan Catatan).
 * → {st: {id: ['h' | 'l' | 't' | 'b', …ikut indeks waktu]}, dari: {id: [sesi, …]}}. Sesi yang dikemas kini lebih lewat mengatasi yang lebih awal.
 * 'l' = lewat masuk kelas (dikira hadir): hanya pada waktu yang murid itu tiba selepas ia bermula (lewatPada_); waktu sesi selebihnya 'h'.
 * `kecuali` = id sesi yang tidak dikira (sesi yang sedang disunting). Waktu rehat dan makan tengah hari tidak pernah berstatus: ia
 * ditentukan bagi setiap murid mengikut ARAS kelasnya (aras_), jadi dalam sesi yang merentas rehat, atau sesi gabungan dua aras, setiap
 * murid hanya berstatus pada waktu PdPc arasnya sendiri. Murid yang sudah tiada dalam APDM memakai aras kelas pertama sesi itu.
 */
function statusHari_(sesi, t, kecuali, sumber) {
  const st = {}, dari = {}, a = sumber || apdm_(), arasId = {};
  sesi.slice().sort((x, y) => ((x.kemas || x.masa) < (y.kemas || y.masa) ? -1 : (x.kemas || x.masa) > (y.kemas || y.masa) ? 1 : 0)).forEach(s => {
    if (s.id === kecuali || !s.ahli) return;
    const c = {}, lalai = aras_(s.kelas[0]);
    (s.catat || []).forEach(x => { c[x.i] = x; });
    for (let w = s.w1; w <= s.w2; w++) {
      const pdp = {};          // aras murid → adakah waktu ini waktu PdPc baginya
      s.ahli.forEach(id => {
        if (!arasId[id]) arasId[id] = a.ikutId[id] ? aras_(a.ikutId[id].kelas) : lalai;
        const ar = arasId[id];
        if (pdp[ar] === undefined) pdp[ar] = jenis_(t.waktu[w - 1], ar) === 'pdp';
        if (!pdp[ar]) return;
        const x = c[id];
        (st[id] = st[id] || [])[w - 1] = !x ? 'h' : x.s !== 'l' ? x.s : lewatPada_(t, s.w1, w, Number(x.m) || PC_LANGKAH_LEWAT) ? 'l' : 'h';
        (dari[id] = dari[id] || [])[w - 1] = s;
      });
    }
  });
  return { st, dari };
}
/** Status seorang murid sebagai rentetan sepanjang bilangan waktu: h hadir, l lewat (hadir), t tiada, b bersebab, x belum direkod, - bukan waktu PdPc arasnya. */
function rentetan_(arr, t, aras) {
  let s = '';
  for (let i = 0; i < t.waktu.length; i++) s += jenis_(t.waktu[i], aras) !== 'pdp' ? '-' : (arr && arr[i]) || 'x';
  return s;
}
/**
 * Analisis seorang murid bagi satu hari → {h, l, t, b, ponteng, sepanjang, tiada: [{w1, w2, subjek, guru, sesi}], sebab: [sama], lewat: [sama]}.
 * h = waktu hadir TERMASUK waktu lewat (lewat ialah hadir); l = waktu lewat sahaja; lewat = satu butir bagi setiap sesi murid itu lewat.
 * ponteng = ada waktu "tiada" PADA HARI murid itu direkod hadir sekurang-kurangnya sekali (ada di sekolah tetapi tidak masuk kelas).
 * sepanjang = tiada dalam semua waktu yang direkod, tanpa satu pun "hadir" (mungkin tidak hadir ke sekolah): tidak dikira ponteng.
 */
function analisis_(arr, dariArr, t, aras) {
  const out = { h: 0, l: 0, t: 0, b: 0, ponteng: false, sepanjang: false, tiada: [], sebab: [], lewat: [] };
  if (!arr) return out;
  let semasa = null;
  for (let i = 0; i < t.waktu.length; i++) {
    const s = arr[i], sesi = dariArr && dariArr[i];
    if (s === 'h') out.h++; else if (s === 'l') { out.h++; out.l++; } else if (s === 't') out.t++; else if (s === 'b') out.b++;
    if (s === 't' || s === 'b' || s === 'l') {
      if (semasa && semasa.s === s && semasa.sesi === sesi) semasa.w2 = i + 1;
      else {
        semasa = { s, sesi, w1: i + 1, w2: i + 1, subjek: sesi ? sesi.subjek : '', guru: sesi ? sesi.guru : '' };
        (s === 't' ? out.tiada : s === 'b' ? out.sebab : out.lewat).push(semasa);
      }
    } else if (jenis_(t.waktu[i], aras) === 'pdp') semasa = null;          // rehat / makan di tengah julat tidak memutuskannya
  }
  out.ponteng = out.t > 0 && out.h > 0;
  out.sepanjang = out.t > 0 && out.h === 0;
  return out;
}

/* ============================ API: mula ============================ */

/** Sesi guru ini hari ini, dan pintasan (gabungan kelas / kumpulan + mata pelajaran yang pernah direkodnya sebagai guru mata pelajaran, terbaharu dahulu). */
function ringkasSaya_(saya) {
  const hari = hariIni_(), bulan = hari.slice(0, 7), lepas = tambahHari_(bulan + '-01', -1).slice(0, 7);
  const semua = bacaSesi_(bulan, false).concat(bacaSesi_(lepas, false)).filter(s => milik_(s, saya))
    .sort((a, b) => (a.tarikh + dua_(a.w1) > b.tarikh + dua_(b.w1) ? -1 : 1));
  const hw = hariMinggu_(hari), peta = {}, pintasan = [], t = tetapan_(), set = d => (jadualPada_(t, d) || { mula: '' }).mula, setIni = set(hari);
  semua.forEach(s => {
    if (s.ganti) return;          // sesi sebagai guru ganti (relief) bukan kelas guru itu sendiri: tidak dijadikan pintasan
    const k = kunciSasaran_(s) + '|' + s.subjek;
    let p = peta[k];
    if (!p) {
      if (pintasan.length >= 10) return;
      p = peta[k] = { subjek: s.subjek, jenis: s.jenis, kelas: s.kelas, kumpulan: s.kumpulan, namaKumpulan: s.namaKumpulan, bil: s.bil,
        terakhir: { tarikh: s.tarikh, w1: s.w1, w2: s.w2 }, hariSama: null, hariIni: false };
      pintasan.push(p);
    }
    if (s.tarikh === hari) p.hariIni = true;
    else if (!p.hariSama && hariMinggu_(s.tarikh) === hw && set(s.tarikh) === setIni) p.hariSama = { w1: s.w1, w2: s.w2 };
  });
  return { sesiHariIni: semua.filter(s => s.tarikh === hari).sort((a, b) => a.w1 - b.w1).map(sesiKlien_), pintasan };
}

/** Panggilan pertama: tetapan, kelas APDM, kumpulan, sesi guru itu hari ini dan pintasannya. */
function muatAwal() {
  const saya = wajibGuru_(), a = apdm_();
  const out = { versi: VERSI, peranan: 'GURU', saya: { emel: saya.emel, nama: saya.nama, admin: saya.admin }, hariIni: hariIni_(), jam: masaKini_().slice(11, 16),
    hariBelakang: PC_HARI_BELAKANG, tetapan: tetapanKlien_(saya), kelas: a.kelas, ralatApdm: a.ralat,
    kumpulan: bacaKumpulan_().map(k => kumpulanKlien_(k, saya)),
    guru: guru_().nama.filter((n, i, s) => !tps_(n) && s.indexOf(n) === i).sort() };          // nama guru (untuk "menggantikan"); tiada emel
  Object.assign(out, ringkasSaya_(saya));
  if (saya.admin) {
    const id = harta_().getProperty('PC_SS');
    out.bukuUrl = id ? 'https://docs.google.com/spreadsheets/d/' + id + '/edit' : '';
    // nama fail Sheet rekod mengikut ejaan jenama semasa; nama yang ditukar sendiri oleh admin tidak disentuh, dan kegagalan tidak menjejaskan app
    if (id) { try { const ss = buku_(false); if (ss && ss.getName() === PC_NAMA_BUKU_LAMA) ss.rename(PC_NAMA_BUKU); } catch (e) {} }
  }
  return out;
}

/* ============================ API: sesi ============================ */

/** Sahkan tarikh, waktu dan mata pelajaran satu sesi. Pulangkan {tarikh, w1, w2, subjek}; w1 / w2 = kedudukan dalam jadual tarikh itu. */
function sahSesi_(d, saya) {
  const t = tetapan_(), tarikh = String((d && d.tarikh) || ''), hari = hariIni_();
  if (!tarikhSah_(tarikh)) throw new Error('Tarikh tidak sah.');
  if (tarikh > hari) throw new Error('Tarikh sesi tidak boleh selepas hari ini.');
  if (!saya.admin && tarikh < tambahHari_(hari, -PC_HARI_BELAKANG)) throw new Error('Sesi lebih daripada ' + PC_HARI_BELAKANG + ' hari yang lalu tidak boleh direkod atau diubah. Hubungi admin MyKUSESS.');
  const w1 = Number(d.w1), w2 = Number(d.w2 || d.w1), n = tPada_(t, tarikh).waktu.length;
  if (!(w1 >= 1 && w2 <= n && w1 <= w2) || w1 !== Math.floor(w1) || w2 !== Math.floor(w2)) throw new Error('Waktu tidak sah.');
  const subjek = teks_(d.subjek);
  if (!t.subjek.some(s => s.n === subjek)) throw new Error('Pilih mata pelajaran.');
  return { tarikh, w1, w2, subjek };
}
/** Waktu pertama dan terakhir mesti waktu PdPc bagi setiap aras kelas dalam sasaran (rehat dan makan berbeza mengikut aras). */
function sahWaktu_(v, sasar) {
  const t = tPada_(tetapan_(), v.tarikh);
  sasar.kelas.map(aras_).filter((x, i, s) => s.indexOf(x) === i).forEach(ar => {
    const j = [v.w1, v.w2].map(w => jenis_(t.waktu[w - 1], ar));
    if (j.indexOf('himpun') >= 0) throw new Error('Waktu pertama dan terakhir mesti waktu PdPc, bukan perhimpunan.');
    if (j.indexOf('tamat') >= 0) throw new Error('Kelas Tingkatan ' + ar.slice(1) + ' sudah tamat sebelum waktu ' + no_(t, v.w2) + ' pada hari ' + PC_HARI[hariMinggu_(v.tarikh)] + '.');
    if (j[0] !== 'pdp' || j[1] !== 'pdp')
      throw new Error('Waktu pertama dan terakhir mesti waktu PdPc, bukan rehat atau makan tengah hari (' + PC_ARAS[ar[0]] + ').');
  });
}
/** Murid mengikut `a` = muridPada_(tarikh sesi). Sasaran satu sesi: kumpulan gabungan (d.kumpulan = id) atau satu / beberapa kelas (d.kelas). → {jenis, kelas, kumpulan, namaKumpulan, murid}. */
function sasaran_(d, a) {
  if (d && d.kumpulan) {
    const k = bacaKumpulan_().filter(x => x.id === String(d.kumpulan))[0];
    if (!k) throw new Error('Kumpulan tidak dijumpai. Muat semula halaman.');
    const murid = k.ahli.map(id => a.ikutId[id]).filter(Boolean);     // murid yang sudah tiada dalam APDM digugurkan
    if (!murid.length) throw new Error('Tiada murid kumpulan ini dalam APDM. Kemas kini kumpulan itu.');
    return { jenis: 'kumpulan', kelas: murid.map(m => m.kelas).filter((x, i, s) => s.indexOf(x) === i).sort(), kumpulan: k.id, namaKumpulan: k.nama, murid: susunMurid_(murid) };
  }
  const kelas = kelasSah_(d && d.kelas, a), mahu = {};
  kelas.forEach(k => { mahu[k] = 1; });
  const murid = a.murid.filter(m => mahu[m.kelas]);
  if (murid.length > PC_MAKS_AHLI * 3) throw new Error('Terlalu ramai murid dalam satu sesi.');
  return { jenis: 'kelas', kelas, kumpulan: '', namaKumpulan: '', murid };
}
function susunMurid_(murid) {
  return murid.slice().sort((a, b) => (a.kelas < b.kelas ? -1 : a.kelas > b.kelas ? 1 : (a.nama < b.nama ? -1 : a.nama > b.nama ? 1 : 0)));
}
/** Sesi guru ini sendiri bagi sasaran dan tarikh yang sama yang waktunya bertindih (untuk disunting, bukan diduakan). */
function sesiSendiri_(senarai, saya, sasar, w1, w2) {
  const kunci = kunciSasaran_({ kumpulan: sasar.kumpulan, kelas: sasar.kelas });
  return senarai.filter(s => milik_(s, saya) && kunciSasaran_(s) === kunci && s.w1 <= w2 && s.w2 >= w1)[0] || null;
}

/**
 * Buka senarai murid bagi satu sesi. d = {tarikh, w1, w2, subjek, kelas: [...]} atau {…, kumpulan: id}.
 * → {…sesi, murid: [{id, nama, kelas, lain}], sedia: {id, catat, …} | null, hadLewat: minit lewat paling lama, jam: 'HH:mm' sekarang, bertindih: [{guru, subjek, w1, w2}]}
 * lain = status murid itu pada waktu LAIN hari tersebut (rentetan_), supaya guru nampak murid yang hadir sebelum ini tetapi tiada sekarang.
 */
function bukaSesi(d) {
  const saya = wajibGuru_(), v = sahSesi_(d, saya), bulanS = bacaSesi_(v.tarikh.slice(0, 7), true), P = muridPada_(v.tarikh, bulanS), sasar = sasaran_(d, P), t = tPada_(tetapan_(), v.tarikh);
  sahWaktu_(v, sasar);
  const hari = bulanS.filter(s => s.tarikh === v.tarikh);
  const sedia = (d && d.id ? hari.filter(s => s.id === String(d.id) && (saya.admin || milik_(s, saya)))[0] : null) || sesiSendiri_(hari, saya, sasar, v.w1, v.w2);
  const H = statusHari_(hari, t, sedia ? sedia.id : '', P), idSet = {};
  sasar.murid.forEach(m => { idSet[m.id] = 1; });
  const bertindih = hari.filter(s => (!sedia || s.id !== sedia.id) && s.w1 <= v.w2 && s.w2 >= v.w1 && (s.ahli || []).some(id => idSet[id]))
    .map(s => ({ guru: s.guru, subjek: s.subjek, w1: s.w1, w2: s.w2, sasaran: s.namaKumpulan || s.kelas.join(', ') }));
  return { tarikh: v.tarikh, w1: sedia ? sedia.w1 : v.w1, w2: sedia ? sedia.w2 : v.w2, subjek: sedia ? sedia.subjek : v.subjek, jenis: sasar.jenis, kelas: sasar.kelas,
    kumpulan: sasar.kumpulan, namaKumpulan: sasar.namaKumpulan,
    murid: sasar.murid.map(m => ({ id: m.id, nama: m.nama, kelas: m.kelas, lain: rentetan_(H.st[m.id], t, aras_(m.kelas)) })),
    lainSubjek: subjekWaktu_(hari, t, sedia ? sedia.id : '', idSet),
    sedia: sedia ? { id: sedia.id, catat: (sedia.catat || []).map(x => ({ i: x.i, s: x.s, c: x.c || '', m: Number(x.m) || 0 })), kemas: sedia.kemas || sedia.masa, guru: sedia.guru,
      ganti: sedia.ganti || '', nota: sedia.nota || '' } : null,
    hadLewat: hadLewat_(t, sedia ? sedia.w1 : v.w1, sedia ? sedia.w2 : v.w2), jam: masaKini_().slice(11, 16), bertindih };
}
/** Mata pelajaran yang direkod pada setiap waktu hari itu bagi murid-murid ini: {'<id murid>': ['', 'Matematik', …]} dipadatkan kepada
 *  peta waktu → nama (jika semua murid yang direkod pada waktu itu berkongsi satu mata pelajaran) untuk petunjuk dalam senarai. */
function subjekWaktu_(hari, t, kecuali, idSet) {
  const out = [];
  hari.forEach(s => {
    if (s.id === kecuali || !(s.ahli || []).some(id => idSet[id])) return;
    for (let w = s.w1; w <= s.w2; w++) { if (t.waktu[w - 1]) out[w - 1] = out[w - 1] && out[w - 1] !== s.subjek ? out[w - 1] + ' / ' + s.subjek : s.subjek; }
  });
  for (let i = 0; i < t.waktu.length; i++) out[i] = out[i] || '';
  return out;
}

/**
 * Simpan kehadiran satu sesi. d = {id?, tarikh, w1, w2, subjek, kelas | kumpulan, catat: [{i: id murid, s: 't' | 'b' | 'l', c: sebab, m: minit lewat}], ganti?, nota?}.
 * s = 'l' (lewat masuk kelas): m dibundarkan kepada gandaan 5 dan dihadkan kepada hadLewat_ sesi itu; murid itu dikira hadir.
 * ganti = true / 'Ya' / nama guru yang diganti apabila perekod ialah guru ganti (relief); nota = catatan pilihan guru tentang sesi itu.
 * Murid yang tiada dalam `catat` direkod HADIR. Sesi guru itu sendiri bagi sasaran dan waktu yang sama dikemas kini (tidak diduakan).
 * → {id, baharu, bil, tiada, sebab, lewat, perhatian: [{nama, kelas, nota}], sesiHariIni, pintasan}
 */
function simpanSesi(d) {
  const saya = wajibGuru_();
  d = d || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const v = sahSesi_(d, saya), bulan = v.tarikh.slice(0, 7), bulanS = bacaSesi_(bulan, true), P = muridPada_(v.tarikh, bulanS), sasar = sasaran_(d, P), t = tPada_(tetapan_(), v.tarikh);
    sahWaktu_(v, sasar);
    const idSet = {}, hadLewat = hadLewat_(t, v.w1, v.w2);
    sasar.murid.forEach(m => { idSet[m.id] = m; });
    const catat = [], sudah = {};
    (Array.isArray(d.catat) ? d.catat : []).forEach(x => {
      const id = String((x && x.i) || ''), s = x && x.s;
      if (!idSet[id] || sudah[id] || (s !== 't' && s !== 'b' && s !== 'l')) return;
      sudah[id] = 1;
      const c = s === 'b' ? (t.sebab.indexOf(teks_(x.c)) >= 0 ? teks_(x.c) : t.sebab[t.sebab.length - 1]) : '';
      const rekod = { i: id, n: idSet[id].nama, k: idSet[id].kelas, s, c };
      if (s === 'l') rekod.m = Math.min(hadLewat, Math.max(PC_LANGKAH_LEWAT, Math.round((Number(x.m) || 0) / PC_LANGKAH_LEWAT) * PC_LANGKAH_LEWAT));
      catat.push(rekod);
    });
    const sh = tab_('Sesi ' + bulan, PC_HDR_SESI, true), hari = bulanS.filter(s => s.tarikh === v.tarikh);
    let sedia = null;
    if (d.id) {
      sedia = hari.filter(s => s.id === String(d.id))[0];
      if (!sedia) throw new Error('Sesi ini tidak dijumpai (mungkin sudah dipadam). Buka semula senarai murid.');
      if (!saya.admin && !milik_(sedia, saya)) throw new Error('AKSES_DITOLAK: Sesi ini direkod oleh ' + sedia.guru + '. Hanya guru itu atau admin boleh mengubahnya.');
    } else sedia = sesiSendiri_(hari, saya, sasar, v.w1, v.w2);
    const kini = masaKini_(), id = sedia ? sedia.id : idBaru_('S'), perekod = sedia ? sedia.guru : saya.nama;
    // Guru ganti (relief): '' | nama guru yang diganti (mesti dalam UsersGuru, bukan perekod sendiri) | 'Ya'. Catatan guru: pilihan, ≤ 300 aksara.
    // Medan yang tidak dihantar (antara muka versi lama) mengekalkan nilai sedia ada.
    let ganti = d.ganti === undefined ? (sedia ? sedia.ganti : '') : teks_(d.ganti === true ? 'Ya' : d.ganti).slice(0, 80);
    if (ganti) { const padan = guru_().nama.filter(n => n.toUpperCase() === ganti.toUpperCase())[0]; ganti = padan && padan !== perekod ? padan : 'Ya'; }
    const nota = d.nota === undefined ? (sedia ? sedia.nota : '') : teks_(d.nota).slice(0, 300);
    const baris = [id, v.tarikh, String(no_(t, v.w1)), String(no_(t, v.w2)), v.subjek, sasar.jenis, sasar.kelas.join(' | '), sasar.kumpulan, sasar.namaKumpulan,
      perekod, sedia ? sedia.emel : kecil_(saya.emel), String(sasar.murid.length), String(catat.filter(x => x.s === 't').length),
      String(catat.filter(x => x.s === 'b').length), sedia ? sedia.masa : kini, kini, '', JSON.stringify(sasar.murid.map(m => m.id)), JSON.stringify(catat), ganti, nota,
      String(catat.filter(x => x.s === 'l').length)].map(selamat_);
    sh.getRange(sedia ? sedia.baris : sh.getLastRow() + 1, 1, 1, baris.length).setValues([baris]);
    SpreadsheetApp.flush();
    // murid yang ditanda tiada tetapi hadir pada waktu lain hari itu: mungkin tidak masuk kelas
    const H = statusHari_(sesiTarikh_(v.tarikh, true), t, '', P), perhatian = [];
    catat.filter(x => x.s === 't').forEach(x => {
      const a = analisis_(H.st[x.i], H.dari[x.i], t, aras_(x.k));
      if (a.ponteng) perhatian.push({ nama: x.n, kelas: x.k, nota: 'Hadir pada ' + a.h + ' waktu lain hari ini' });
    });
    return Object.assign({ id, baharu: !sedia, bil: sasar.murid.length, tiada: catat.filter(x => x.s === 't').length, sebab: catat.filter(x => x.s === 'b').length,
      lewat: catat.filter(x => x.s === 'l').length, perhatian }, ringkasSaya_(saya));
  } finally {
    lock.releaseLock();
  }
}

/** Padam satu sesi (tanda Dipadam; baris kekal dalam Sheet). Hanya guru yang merekodnya atau admin. */
function padamSesi(id, tarikh) {
  const saya = wajibGuru_();
  if (!tarikhSah_(tarikh)) throw new Error('Tarikh tidak sah.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const s = sesiTarikh_(tarikh, false).filter(x => x.id === String(id))[0];
    if (!s) throw new Error('Sesi ini tidak dijumpai (mungkin sudah dipadam).');
    if (!saya.admin && !milik_(s, saya)) throw new Error('AKSES_DITOLAK: Sesi ini direkod oleh ' + s.guru + '. Hanya guru itu atau admin boleh memadamnya.');
    if (!saya.admin && tarikh < tambahHari_(hariIni_(), -PC_HARI_BELAKANG)) throw new Error('Sesi lebih daripada ' + PC_HARI_BELAKANG + ' hari yang lalu tidak boleh dipadam.');
    tab_('Sesi ' + tarikh.slice(0, 7), PC_HDR_SESI, false).getRange(s.baris, 17).setValue(masaKini_() + ' ' + saya.nama);
    SpreadsheetApp.flush();
    return ringkasSaya_(saya);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Senarai sesi untuk disunting atau dipadam. Tanpa hujah: sesi guru ini sendiri dalam PC_HARI_BELAKANG hari lepas, terbaharu dahulu.
 * {semua: true, tarikh}: ADMIN sahaja, sesi SEMUA guru bagi satu tarikh (lalai hari ini).
 * → {semua, tarikh | dari + hingga, sesi: [sesiKlien_ + milik]}
 */
function senaraiSesi(d) {
  const saya = wajibGuru_(), hari = hariIni_();
  d = d || {};
  const klien = s => Object.assign(sesiKlien_(s), { milik: milik_(s, saya) });
  if (d.semua) {
    if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS boleh melihat sesi semua guru.');
    const tarikh = String(d.tarikh || hari);
    if (!tarikhSah_(tarikh)) throw new Error('Tarikh tidak sah.');
    return { semua: true, tarikh, sesi: sesiTarikh_(tarikh, false).sort((a, b) => a.w1 - b.w1 || (a.guru < b.guru ? -1 : a.guru > b.guru ? 1 : 0)).map(klien) };
  }
  const dari = tambahHari_(hari, -PC_HARI_BELAKANG), bulan = [hari.slice(0, 7)];
  if (dari.slice(0, 7) !== bulan[0]) bulan.push(dari.slice(0, 7));
  const sesi = [].concat.apply([], bulan.map(b => bacaSesi_(b, false))).filter(s => milik_(s, saya) && s.tarikh >= dari && s.tarikh <= hari)
    .sort((a, b) => (a.tarikh > b.tarikh ? -1 : a.tarikh < b.tarikh ? 1 : a.w1 - b.w1));
  return { semua: false, dari, hingga: hari, sesi: sesi.map(klien) };
}

/* ============================ Laporan harian (satu kelas) ============================ */

/**
 * Laporan harian satu kelas → {tarikh, kelas, bil, awal: nombor waktu pertama hari itu, waktu: [kedudukan waktu PdPc; nombor = kedudukan - 1 + awal], kod: [singkatan mata pelajaran setiap waktu],
 *   murid: [{nama, st, sub?}], sesi: [{w1, w2, subjek, kod, guru, sasaran, ganti, nota}], ringkas: {tidakMasuk, sepanjang, bersebab, lewat, direkod, slot, peratus},
 *   perhatian: [{nama, jenis: 'ponteng' | 'sepanjang' | 'lewat' | 'sebab', waktu, subjek, guru, nota, minit?}]}
 * st = rentetan status bagi waktu PdPc sahaja (h / l / t / b / x), selari dengan `waktu`. Lewat dikira hadir dalam `peratus`. kod[i] = '+' apabila waktu itu ada lebih daripada satu
 * mata pelajaran (kelas bergabung); `sub` (hanya jika ada) = singkatan mata pelajaran murid itu sendiri pada waktu-waktu bertanda '+'.
 */
function hitungHarian_(tarikh, namaKelas) {
  if (!tarikhSah_(tarikh)) throw new Error('Tarikh tidak sah.');
  const bulanS = bacaSesi_(tarikh.slice(0, 7), true), a = muridPada_(tarikh, bulanS), kelas = kelasSah_([namaKelas], a)[0], t = tPada_(tetapan_(), tarikh), ar = aras_(kelas), pdp = waktuPdp_(t, ar);
  const murid = a.murid.filter(m => m.kelas === kelas), idSet = {};
  murid.forEach(m => { idSet[m.id] = 1; });
  const hari = bulanS.filter(s => s.tarikh === tarikh), H = statusHari_(hari, t, '', a);
  const sesi = hari.filter(s => (s.ahli || []).some(id => idSet[id])).sort((x, y) => x.w1 - y.w1 || x.w2 - y.w2);
  const kodWaktu = {};
  sesi.forEach(s => { for (let w = s.w1; w <= s.w2; w++) { const k = kodSubjek_(t, s.subjek); kodWaktu[w] = kodWaktu[w] && kodWaktu[w] !== k ? '+' : k; } });
  let h = 0, tt = 0, b = 0, tidakMasuk = 0, sepanjang = 0, bersebab = 0, lewat = 0;
  const perhatian = [], direkod = {};
  const baris = murid.map(m => {
    const arr = H.st[m.id], an = analisis_(arr, H.dari[m.id], t, ar);
    h += an.h; tt += an.t; b += an.b;
    pdp.forEach(w => { if (arr && arr[w - 1]) direkod[w] = 1; });
    if (an.ponteng) {
      tidakMasuk++;
      an.tiada.forEach(x => perhatian.push({ nama: m.nama, jenis: 'ponteng', waktu: julatT_(t, x.w1, x.w2), subjek: x.subjek, guru: x.guru, nota: 'Hadir pada ' + an.h + ' waktu lain' }));
    } else if (an.sepanjang) {
      sepanjang++;
      perhatian.push({ nama: m.nama, jenis: 'sepanjang', waktu: julatT_(t, an.tiada[0].w1, an.tiada[an.tiada.length - 1].w2), subjek: '', guru: '',
        nota: 'Tiada dalam semua ' + an.t + ' waktu yang direkod. Mungkin tidak hadir ke sekolah.' });
    }
    if (an.b) {
      bersebab++;
      an.sebab.forEach(x => {
        const c = ((x.sesi && x.sesi.catat) || []).filter(y => y.i === m.id)[0];
        perhatian.push({ nama: m.nama, jenis: 'sebab', waktu: julatT_(t, x.w1, x.w2), subjek: x.subjek, guru: x.guru, nota: 'Bersebab: ' + ((c && c.c) || 'tidak dinyatakan') });
      });
    }
    if (an.l) {
      lewat++;
      an.lewat.forEach(x => {
        const minit = minitLewat_(x.sesi, m.id);
        perhatian.push({ nama: m.nama, jenis: 'lewat', waktu: julatT_(t, x.w1, x.w2), subjek: x.subjek, guru: x.guru, minit, nota: 'Lewat ' + minit + ' minit' });
      });
    }
    // waktu yang ada lebih daripada satu mata pelajaran (kelas bergabung / kumpulan): singkatan mata pelajaran murid itu sendiri
    const dari = H.dari[m.id] || [], sub = pdp.map(w => (kodWaktu[w] === '+' && dari[w - 1] ? kodSubjek_(t, dari[w - 1].subjek) : ''));
    const brs = { nama: m.nama, st: pdp.map(w => (arr && arr[w - 1]) || 'x').join('') };
    if (sub.some(Boolean)) brs.sub = sub;
    return brs;
  });
  const susun = { ponteng: 0, sepanjang: 1, lewat: 2, sebab: 3 };
  perhatian.sort((x, y) => susun[x.jenis] - susun[y.jenis] || (x.nama < y.nama ? -1 : x.nama > y.nama ? 1 : 0));
  return { tarikh, kelas, senaraiKelas: a.kelas.map(k => k.nama), bil: murid.length, awal: t.awal, waktu: pdp, kod: pdp.map(w => kodWaktu[w] || ''), murid: baris,
    sesi: sesi.map(s => ({ w1: s.w1, w2: s.w2, subjek: s.subjek, kod: kodSubjek_(t, s.subjek), guru: s.guru, sasaran: s.namaKumpulan || s.kelas.join(', '), ganti: s.ganti || '', nota: s.nota || '' })),
    ringkas: { tidakMasuk, sepanjang, bersebab, lewat, direkod: Object.keys(direkod).length, slot: pdp.length, peratus: h + tt + b ? Math.round(h / (h + tt + b) * 100) : null },
    perhatian };
}
function laporanHarian(tarikh, kelas) {
  wajibGuru_();
  return hitungHarian_(String(tarikh || ''), kelas);
}

/* ============================ Laporan mingguan ============================ */

/**
 * Laporan mingguan (Isnin hingga Ahad bagi minggu yang mengandungi `tarikh`). skop: 'sekolah' | 'tingkatan' (nilai = '4') | 'kelas' (nilai = nama).
 * → {mula, akhir, hari: [tarikh hari persekolahan], skop, nilai, label, ringkas: {murid, tiga, waktuTiada, sesi, guru, direkod, jangka, lewat, kaliLewat},
 *    murid: [{nama, kelas, jumlah, hari: [bil setiap hari], subjek: [{n, bil}]}], kelas: [{nama, bil, direkod, jangka, tiada, murid, lewat}],
 *    subjek: [{n, bil}], sepanjang: [{nama, kelas, hari: [tarikh]}],
 *    lewat: [{nama, kelas, kali, minit, hari: [kali setiap hari], subjek: [{n, bil}]}]}
 * Lewat (v1.3.0): kali = bilangan sesi murid itu lewat masuk kelas; minit = jumlah minit lewat. Lewat dikira hadir, bukan tidak masuk kelas.
 * "Tidak masuk kelas" = waktu berstatus Tiada pada hari murid itu direkod hadir sekurang-kurangnya sekali (analisis_.ponteng).
 * Hari persekolahan = Isnin hingga Jumaat, serta Sabtu / Ahad yang ada sesi direkod.
 */
function hitungMingguan_(tarikh, skop, nilai) {
  if (!tarikhSah_(tarikh)) throw new Error('Tarikh tidak sah.');
  // waktu PdPc berbeza mengikut hari dan tingkatan: pdpPada(tarikh)(aras) = kedudukan waktu PdPc
  const asas = tetapan_(), pdpPada = tk => { const T = tPada_(asas, tk), ada = {}; return ar => ada[ar] = ada[ar] || waktuPdp_(T, ar); };
  const mula = tambahHari_(tarikh, -((hariMinggu_(tarikh) + 6) % 7)), akhir = tambahHari_(mula, 6), idSet = {}, kelasBil = {}, bulanDibaca = {}, semuaBulan = [];
  for (let i = 0; i < 7; i++) {
    const b = tambahHari_(mula, i).slice(0, 7);
    if (!bulanDibaca[b]) { bulanDibaca[b] = 1; semuaBulan.push(...bacaSesi_(b, true)); }
  }
  const semua = semuaBulan.filter(s => s.tarikh >= mula && s.tarikh <= akhir), a = muridPada_(mula, semuaBulan);
  skop = ['tingkatan', 'kelas'].indexOf(skop) >= 0 ? skop : 'sekolah';
  let murid = a.murid, label = 'Seluruh sekolah';
  if (skop === 'kelas') { const k = kelasSah_([nilai], a)[0]; murid = murid.filter(m => m.kelas === k); nilai = k; label = k; }
  else if (skop === 'tingkatan') {
    nilai = teks_(nilai).toUpperCase().slice(0, 2);
    murid = murid.filter(m => m.kelas.split(' ')[0] === nilai);
    if (!murid.length) throw new Error('Tiada kelas tingkatan ' + nilai + (a.lama ? ' pada minggu itu.' : ' dalam APDM.'));
    label = 'Tingkatan ' + nilai;
  } else nilai = '';
  // murid yang sudah tamat atau pindah dikira hanya bagi minggu yang ada rekodnya, supaya liputan tahun baharu tidak terjejas
  const adaRekod = {}, namaAktif = {};
  semua.forEach(s => (s.ahli || []).forEach(id => { adaRekod[id] = 1; }));
  a.kelas.forEach(k => { namaAktif[k.nama] = 1; });
  murid = murid.filter(m => namaAktif[m.kelas] || adaRekod[m.id]);
  murid.forEach(m => { idSet[m.id] = m; kelasBil[m.kelas] = (kelasBil[m.kelas] || 0) + 1; });
  const hari = [], ikutMurid = {}, ikutLewat = {}, sepanjang = {}, kelasStat = {}, subjekStat = {}, guru = {};
  let bilSesi = 0, waktuTiada = 0, kaliLewat = 0;
  Object.keys(kelasBil).forEach(k => { kelasStat[k] = { nama: k, bil: kelasBil[k], direkod: 0, tiada: 0, murid: 0, lewat: 0 }; });
  for (let i = 0; i < 7; i++) {
    const tk = tambahHari_(mula, i), sesiHari = semua.filter(s => s.tarikh === tk && (s.ahli || []).some(id => idSet[id]));
    if (i >= 5 && !sesiHari.length) continue;          // Sabtu / Ahad tanpa rekod bukan hari persekolahan
    hari.push(tk);
    if (!sesiHari.length) continue;
    bilSesi += sesiHari.length;
    sesiHari.forEach(s => { guru[kecil_(s.emel) || s.guru] = 1; });
    const t = tPada_(asas, tk), pdp = pdpPada(tk), H = statusHari_(sesiHari, t, '', a), slotKelas = {};
    Object.keys(H.st).forEach(id => {
      const m = idSet[id];
      if (!m) return;
      const ar = aras_(m.kelas), arr = H.st[id], an = analisis_(arr, H.dari[id], t, ar);
      const sk = slotKelas[m.kelas] = slotKelas[m.kelas] || {};
      pdp(ar).forEach(w => { if (arr[w - 1]) sk[w] = 1; });
      if (an.ponteng) {
        const r = ikutMurid[id] = ikutMurid[id] || { nama: m.nama, kelas: m.kelas, jumlah: 0, ikutHari: {}, ikutSubjek: {} };
        r.jumlah += an.t; r.ikutHari[tk] = an.t; waktuTiada += an.t;
        an.tiada.forEach(x => { const n = x.w2 - x.w1 + 1 - bukanPdp_(t, x.w1, x.w2, ar); r.ikutSubjek[x.subjek] = (r.ikutSubjek[x.subjek] || 0) + n; subjekStat[x.subjek] = (subjekStat[x.subjek] || 0) + n; });
        kelasStat[m.kelas].tiada += an.t;
      } else if (an.sepanjang) {
        const r = sepanjang[id] = sepanjang[id] || { nama: m.nama, kelas: m.kelas, hari: [] };
        r.hari.push(tk);
      }
      if (an.l) {
        const r = ikutLewat[id] = ikutLewat[id] || { nama: m.nama, kelas: m.kelas, kali: 0, minit: 0, ikutHari: {}, ikutSubjek: {} };
        an.lewat.forEach(x => { r.kali++; r.minit += minitLewat_(x.sesi, id); r.ikutHari[tk] = (r.ikutHari[tk] || 0) + 1; r.ikutSubjek[x.subjek] = (r.ikutSubjek[x.subjek] || 0) + 1; });
        kelasStat[m.kelas].lewat += an.lewat.length; kaliLewat += an.lewat.length;
      }
    });
    Object.keys(slotKelas).forEach(k => { kelasStat[k].direkod += Object.keys(slotKelas[k]).length; });
  }
  const ikutBil = o => Object.keys(o).map(n => ({ n, bil: o[n] })).sort((x, y) => y.bil - x.bil || (x.n < y.n ? -1 : 1));
  const senarai = Object.keys(ikutMurid).map(id => { const r = ikutMurid[id]; kelasStat[r.kelas].murid++;
    return { nama: r.nama, kelas: r.kelas, jumlah: r.jumlah, hari: hari.map(h => r.ikutHari[h] || 0), subjek: ikutBil(r.ikutSubjek) }; })
    .sort((x, y) => y.jumlah - x.jumlah || (x.nama < y.nama ? -1 : 1));
  const senaraiLewat = Object.keys(ikutLewat).map(id => { const r = ikutLewat[id];
    return { nama: r.nama, kelas: r.kelas, kali: r.kali, minit: r.minit, hari: hari.map(h => r.ikutHari[h] || 0), subjek: ikutBil(r.ikutSubjek) }; })
    .sort((x, y) => y.kali - x.kali || y.minit - x.minit || (x.nama < y.nama ? -1 : 1));
  // liputan: hanya hari persekolahan yang sudah tiba dikira (minggu yang sedang berjalan tidak dihukum bagi hari yang belum berlaku)
  const kini = hariIni_(), pdpHari = hari.filter(h => h <= kini).map(pdpPada);
  const kelas = Object.keys(kelasStat).sort().map(k => Object.assign(kelasStat[k], { jangka: pdpHari.reduce((n, pdp) => n + pdp(aras_(k)).length, 0) }));
  return { mula, akhir, hari, skop, nilai, label, senaraiKelas: a.kelas.map(k => k.nama), bilKelas: kelas.length, bilMurid: murid.length,
    ringkas: { murid: senarai.length, tiga: senarai.filter(x => x.jumlah >= 3).length, waktuTiada, sesi: bilSesi, guru: Object.keys(guru).length,
      direkod: kelas.reduce((s, k) => s + k.direkod, 0), jangka: kelas.reduce((s, k) => s + k.jangka, 0), lewat: senaraiLewat.length, kaliLewat },
    murid: senarai, kelas, subjek: ikutBil(subjekStat), lewat: senaraiLewat,
    sepanjang: Object.keys(sepanjang).map(id => sepanjang[id]).sort((x, y) => (x.kelas + x.nama < y.kelas + y.nama ? -1 : 1)) };
}
/** Bilangan waktu bukan PdPc (rehat / makan) dalam julat w1..w2. */
function bukanPdp_(t, w1, w2, aras) { let n = 0; for (let w = w1; w <= w2; w++) if (jenis_(t.waktu[w - 1], aras) !== 'pdp') n++; return n; }
function laporanMingguan(tarikh, skop, nilai) {
  wajibGuru_();
  return hitungMingguan_(String(tarikh || ''), skop, nilai);
}

/* ============================ PDF laporan (HTML → PDF di pelayan, dipulangkan sebagai base64) ============================ */

const PC_WARNA = '#5b21b6';
const PC_CSS_PDF = 'body{font-family:Arial,Helvetica,sans-serif;color:#1b1f24;font-size:9.5pt}' +
  'h1{font-size:13pt;margin:0}h2{font-size:11.5pt;text-align:center;margin:14px 0 8px}h3{font-size:10.5pt;margin:16px 0 5px;color:#4c1d95}' +
  'table{border-collapse:collapse;width:100%}th{background:' + PC_WARNA + ';color:#fff;padding:4px 3px;font-size:8pt;border:1px solid ' + PC_WARNA + '}' +
  'td{padding:3px 5px;border:1px solid #cfc8de;font-size:8.5pt}.c{text-align:center}.t{background:#fde8e6;color:#c62828;font-weight:bold;text-align:center}' +
  '.b{background:#fff3d6;color:#8a5a00;font-weight:bold;text-align:center}.h{color:#1e7a3a;text-align:center}.x{color:#b9b4c7;text-align:center}' +
  '.l{background:#e1edfc;color:#1553a8;font-weight:bold;text-align:center}' +
  '.info td{border:0;padding:2px 14px 2px 0;font-size:9pt}.nota{color:#5f6670;font-size:8pt;margin-top:8px;line-height:1.5}.kepala{border-bottom:2px solid ' + PC_WARNA + ';padding-bottom:6px}' +
  '.kecil{color:#5f6670;font-size:8.5pt}';
function pdf_(badan, nama) {
  const html = '<html><head><meta charset="utf-8"><style>' + PC_CSS_PDF + '</style></head><body>' + badan + '</body></html>';
  const bait = Utilities.newBlob(html, 'text/html', nama + '.html').getAs('application/pdf').getBytes();
  return { nama: nama.replace(/[\\/:*?"<>|]/g, '') + '.pdf', b64: Utilities.base64Encode(bait) };
}
function kepalaPdf_(tajuk) {
  return '<div class="kepala"><h1>' + eh_(NAMA_SEKOLAH.toUpperCase()) + '</h1><span class="kecil">PdPcku · MyKUSESS · mykusess.web.app/pdpcku</span></div><h2>' + eh_(tajuk) + '</h2>';
}
function kakiPdf_(saya) {
  return '<p class="nota">Dijana oleh PdPcku pada ' + eh_(tarikhRingkas_(hariIni_())) + ', ' + eh_(masaKini_().slice(11, 16)) + ' · ' + eh_(saya.nama) + '</p>';
}
const PC_SEL = { h: '&#10003;', l: 'L', t: 'T', b: 'S', x: '&ndash;' };

function htmlHarian_(L, saya) {
  const r = L.ringkas, tiada = L.perhatian.filter(p => p.jenis === 'ponteng' || p.jenis === 'sepanjang'), sebab = L.perhatian.filter(p => p.jenis === 'sebab'),
    lewat = L.perhatian.filter(p => p.jenis === 'lewat');
  let h = kepalaPdf_('LAPORAN HARIAN KEHADIRAN MURID DALAM KELAS (PdPc)') +
    '<table class="info"><tr><td>Tarikh</td><td><b>' + eh_(tarikhPenuh_(L.tarikh)) + '</b></td><td>Kelas</td><td><b>' + eh_(L.kelas) + ' (' + L.bil + ' murid)</b></td></tr>' +
    '<tr><td>Waktu direkod</td><td><b>' + r.direkod + ' daripada ' + r.slot + '</b></td><td>Murid tidak masuk kelas</td><td><b>' + r.tidakMasuk + ' orang</b></td></tr>' +
    '<tr><td>Murid lewat masuk kelas</td><td><b>' + (r.lewat || 0) + ' orang</b></td><td></td><td></td></tr></table><br>' +
    '<table><tr><th style="width:22px">Bil</th><th style="text-align:left">Nama murid</th>' + L.waktu.map((w, i) => '<th style="width:24px">' + no_(L, w) + (L.kod[i] ? '<br><span style="font-weight:normal;font-size:6.5pt">' + eh_(L.kod[i]) + '</span>' : '') + '</th>').join('') + '<th style="width:30px">Tiada</th></tr>';
  L.murid.forEach((m, i) => {
    const bilT = m.st.split('t').length - 1, ada = /[tbl]/.test(m.st);
    h += '<tr><td class="c">' + (i + 1) + '</td><td' + (ada ? ' style="font-weight:bold"' : '') + '>' + eh_(m.nama) + '</td>' + m.st.split('').map((c, j) => '<td class="' + c + '">' + PC_SEL[c] +
        (m.sub && m.sub[j] ? '<br><span style="font-weight:normal;font-size:6pt;color:#5f6670">' + eh_(m.sub[j]) + '</span>' : '') + '</td>').join('') +
      '<td class="' + (bilT ? 't' : 'c') + '">' + (bilT || '') + '</td></tr>';
  });
  const gabung = L.kod.indexOf('+') >= 0;
  h += '</table><p class="nota"><b>Petunjuk:</b> &#10003; hadir · <b>L</b> lewat masuk kelas (dikira hadir) · <b>T</b> tiada dalam kelas · <b>S</b> bersebab · &ndash; waktu belum direkod oleh guru. Nombor lajur ialah nombor waktu; waktu rehat dan makan tengah hari tidak disenaraikan.' + (L.awal === 0 && hariMinggu_(L.tarikh) !== 1 ? ' Waktu 0 = Pembentukan Karakter (PK).' : '') +
    (gabung ? ' <b>+</b> = murid kelas ini berada dalam lebih daripada satu mata pelajaran pada waktu itu (kelas bergabung); singkatan mata pelajaran setiap murid ditulis di bawah tandanya.' : '') + '</p>';
  const jadual = (tajuk, senarai) => !senarai.length ? '' : '<h3>' + tajuk + '</h3><table><tr><th style="width:22px">Bil</th><th style="text-align:left">Nama</th><th style="width:50px">Waktu</th><th style="text-align:left">Mata pelajaran / guru</th><th style="text-align:left">Catatan</th></tr>' +
    senarai.map((p, i) => '<tr><td class="c">' + (i + 1) + '</td><td>' + eh_(p.nama) + '</td><td class="c">' + eh_(p.waktu) + '</td><td>' + eh_(p.subjek ? p.subjek + ' · ' + p.guru : 'Semua waktu yang direkod') + '</td><td>' + eh_(p.nota) + '</td></tr>').join('') + '</table>';
  h += jadual('Murid yang tidak masuk kelas', tiada) + jadual('Murid lewat masuk kelas', lewat) + jadual('Murid bersebab', sebab);
  if (!tiada.length && !sebab.length && !lewat.length) h += '<p class="nota">Tiada murid yang direkod tiada, lewat atau bersebab pada hari ini.</p>';
  const gantiTeks = s => (s.ganti ? ' (guru ganti' + (s.ganti !== 'Ya' ? ' bagi ' + s.ganti : '') + ')' : ''), catatan = L.sesi.filter(s => s.nota);
  if (catatan.length) h += '<h3>Catatan guru</h3><table><tr><th style="width:50px">Waktu</th><th style="text-align:left;width:34%">Mata pelajaran / guru</th><th style="text-align:left">Catatan</th></tr>' +
    catatan.map(s => '<tr><td class="c">' + julatT_(L, s.w1, s.w2) + '</td><td>' + eh_(s.subjek + ' · ' + s.guru + gantiTeks(s)) + '</td><td>' + eh_(s.nota) + '</td></tr>').join('') + '</table>';
  if (L.sesi.length) h += '<h3>Sesi yang direkod</h3><table><tr><th style="width:50px">Waktu</th><th style="width:54px">Singkatan</th><th style="text-align:left">Mata pelajaran</th><th style="text-align:left">Guru</th><th style="text-align:left">Kelas / kumpulan</th></tr>' +
    L.sesi.map(s => '<tr><td class="c">' + julatT_(L, s.w1, s.w2) + '</td><td class="c">' + eh_(s.kod) + '</td><td>' + eh_(s.subjek) + '</td><td>' + eh_(s.guru + gantiTeks(s)) + '</td><td>' + eh_(s.sasaran) + '</td></tr>').join('') + '</table>';
  return h + kakiPdf_(saya);
}
function pdfHarian(tarikh, kelas) {
  const saya = wajibGuru_(), L = hitungHarian_(String(tarikh || ''), kelas);
  return pdf_(htmlHarian_(L, saya), 'PdPcku Harian ' + L.kelas + ' ' + L.tarikh);
}

function htmlMingguan_(L, saya) {
  const r = L.ringkas, namaHari = L.hari.map(h => PC_HARI[hariMinggu_(h)].slice(0, 3));
  let h = kepalaPdf_('LAPORAN MINGGUAN KEHADIRAN MURID DALAM KELAS (PdPc)') +
    '<table class="info"><tr><td>Minggu</td><td><b>' + eh_(tarikhRingkas_(L.mula)) + ' hingga ' + eh_(tarikhRingkas_(L.akhir)) + '</b></td><td>Skop</td><td><b>' + eh_(L.label) + ' · ' + L.bilKelas + ' kelas</b></td></tr>' +
    '<tr><td>Sesi direkod</td><td><b>' + r.sesi + ' oleh ' + r.guru + ' guru</b></td><td>Waktu PdPc direkod</td><td><b>' + r.direkod + ' / ' + r.jangka + (r.jangka ? ' (' + Math.round(r.direkod / r.jangka * 100) + '%)' : '') + '</b></td></tr>' +
    '<tr><td>Murid tidak masuk kelas</td><td><b>' + r.murid + ' orang</b> (' + r.tiga + ' orang 3 waktu atau lebih)</td><td>Jumlah waktu Tiada</td><td><b>' + r.waktuTiada + '</b></td></tr>' +
    '<tr><td>Murid lewat masuk kelas</td><td><b>' + (r.lewat || 0) + ' orang</b> (' + (r.kaliLewat || 0) + ' kali)</td><td></td><td></td></tr></table>';
  h += '<h3>Murid yang tidak masuk kelas</h3>';
  if (!L.murid.length) h += '<p class="nota">Tiada murid yang direkod tidak masuk kelas pada minggu ini.</p>';
  else h += '<table><tr><th style="width:22px">Bil</th><th style="text-align:left">Nama murid</th><th style="width:70px">Kelas</th>' + namaHari.map(n => '<th style="width:28px">' + n + '</th>').join('') +
    '<th style="width:38px">Jumlah</th><th style="text-align:left">Mata pelajaran</th></tr>' +
    L.murid.map((m, i) => '<tr><td class="c">' + (i + 1) + '</td><td><b>' + eh_(m.nama) + '</b></td><td>' + eh_(m.kelas) + '</td>' + m.hari.map(n => '<td class="' + (n ? 't' : 'x') + '">' + (n || '&middot;') + '</td>').join('') +
      '<td class="t">' + m.jumlah + '</td><td>' + eh_(m.subjek.map(s => s.n + ' ' + s.bil).join(' · ')) + '</td></tr>').join('') + '</table>';
  const lw = L.lewat || [];
  if (lw.length) h += '<h3>Murid yang lewat masuk kelas</h3><table><tr><th style="width:22px">Bil</th><th style="text-align:left">Nama murid</th><th style="width:70px">Kelas</th>' + namaHari.map(n => '<th style="width:28px">' + n + '</th>').join('') +
    '<th style="width:34px">Kali</th><th style="width:44px">Minit</th><th style="text-align:left">Mata pelajaran</th></tr>' +
    lw.map((m, i) => '<tr><td class="c">' + (i + 1) + '</td><td><b>' + eh_(m.nama) + '</b></td><td>' + eh_(m.kelas) + '</td>' + m.hari.map(n => '<td class="' + (n ? 'l' : 'x') + '">' + (n || '&middot;') + '</td>').join('') +
      '<td class="l">' + m.kali + '</td><td class="c">' + m.minit + '</td><td>' + eh_(m.subjek.map(s => s.n + ' ' + s.bil).join(' · ')) + '</td></tr>').join('') + '</table>';
  h += '<h3>Ikut kelas</h3><table><tr><th style="text-align:left">Kelas</th><th>Murid</th><th>Waktu direkod</th><th>Tiada (waktu)</th><th>Murid tidak masuk kelas</th><th>Lewat (kali)</th></tr>' +
    L.kelas.map(k => '<tr><td>' + eh_(k.nama) + '</td><td class="c">' + k.bil + '</td><td class="c">' + k.direkod + ' / ' + k.jangka + '</td><td class="' + (k.tiada ? 't' : 'c') + '">' + k.tiada + '</td><td class="c">' + k.murid +
      '</td><td class="' + (k.lewat ? 'l' : 'c') + '">' + (k.lewat || 0) + '</td></tr>').join('') + '</table>';
  if (L.subjek.length) h += '<h3>Ikut mata pelajaran</h3><table style="width:60%"><tr><th style="text-align:left">Mata pelajaran</th><th>Tiada (waktu)</th></tr>' +
    L.subjek.map(s => '<tr><td>' + eh_(s.n) + '</td><td class="t">' + s.bil + '</td></tr>').join('') + '</table>';
  if (L.sepanjang.length) h += '<h3>Tiada sepanjang hari yang direkod (mungkin tidak hadir ke sekolah)</h3><table><tr><th style="width:22px">Bil</th><th style="text-align:left">Nama murid</th><th style="width:70px">Kelas</th><th style="text-align:left">Hari</th></tr>' +
    L.sepanjang.map((m, i) => '<tr><td class="c">' + (i + 1) + '</td><td>' + eh_(m.nama) + '</td><td>' + eh_(m.kelas) + '</td><td>' + eh_(m.hari.map(x => PC_HARI[hariMinggu_(x)]).join(', ')) + '</td></tr>').join('') + '</table>';
  h += '<p class="nota">"Tidak masuk kelas" ialah waktu berstatus Tiada pada hari murid itu direkod hadir sekurang-kurangnya sekali. Murid yang tiada sepanjang hari dan murid bersebab tidak dikira. ' +
    'Murid lewat masuk kelas dikira hadir: "Kali" ialah bilangan sesi murid itu lewat dan "Minit" ialah jumlah minit lewatnya. ' +
    'Waktu yang tidak direkod oleh guru tidak dikira sebagai hadir atau tiada.</p>';
  return h + kakiPdf_(saya);
}
function pdfMingguan(tarikh, skop, nilai) {
  const saya = wajibGuru_(), L = hitungMingguan_(String(tarikh || ''), skop, nilai);
  return pdf_(htmlMingguan_(L, saya), 'PdPcku Mingguan ' + L.label + ' ' + L.mula);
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
  Logger.log('KEBENARAN BELUM LENGKAP. Benarkan SEMUA akses dalam tetingkap yang muncul, kemudian Run pdpckuUji sekali lagi. ' +
    'Jika tiada tetingkap muncul, buka pautan ini dalam tab baharu: %s', url || '(tiada pautan)');
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
}

/**
 * Jalankan fungsi ini SEKALI dari editor selepas clasp push supaya Google meminta kebenaran (Sheets dan permintaan luar). Ia mencipta
 * Google Sheet rekod PdPcku (jika belum ada) dan menyemak tab UsersGuru dan APDM. Salin log yang dipaparkan kepada pembantu jika diminta.
 */
function pdpckuUji() {
  mintaKebenaran_();
  try { induk_().getName(); }
  catch (e) {
    // kebenaran belum diberi: jangan teruskan dengan senyap (pelaksanaan yang gagal membuat editor meminta kebenaran)
    if (/permission|authoriz/i.test(String(e && e.message))) {
      throw new Error('Kebenaran untuk membuka Google Sheet belum diberi. Run pdpckuUji sekali lagi dan benarkan SEMUA akses; jika tiada tetingkap kebenaran, ' +
        'buang akses "MyKUSESS PdPcku API" di https://myaccount.google.com/permissions kemudian Run semula. (' + e.message + ')');
    }
  }
  const g = guru_(), a = apdm_();
  try { UrlFetchApp.fetch('https://www.googleapis.com/robots.txt', { muteHttpExceptions: true }); } catch (e) {}
  let buku = '', ralatBuku = '', pdf = 'ok';
  try { const ss = buku_(true); tab_(PC_TAB_KUMP, PC_HDR_KUMP, true); buku = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/edit'; } catch (e) { ralatBuku = String((e && e.message) || e); }
  try { pdf_('<p>Ujian</p>', 'uji'); } catch (e) { pdf = String((e && e.message) || e); }
  const t = tetapan_();
  const out = { versi: VERSI, guru: g.nama.length, ralatGuru: g.ralat, murid: a.murid.length, kelasApdm: a.semuaKelas.map(k => k.nama + ' (' + k.bil + ')').join(', '), ralatApdm: a.ralat,
    bukuRekod: buku, ralatBuku, pdf, waktu: t.waktu.length + ' waktu (PdPc: ' + waktuPdp_(t, 'a').length + ' bagi ' + PC_ARAS.a + ', ' + waktuPdp_(t, 'b').length + ' bagi ' + PC_ARAS.b + ')',
    jadual: t.jadual.map(j => 'mulai ' + j.mula + ': ' + Object.keys(PC_JENIS_HARI).map(h => PC_JENIS_HARI[h] + ' waktu ' + j.awal + ' hingga ' + (j[h].length - 1 + j.awal)).join(', ')).join('; '), subjek: t.subjek.length };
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
  stCatat_('GURU', SESI_ ? SESI_.email : '');
}
/** ADMIN MyKUSESS: statistik penggunaan modul ini → {modul, versi, hariIni, hari: [{t, buka, pengguna}]}. */
function statistik() {
  if (!SESI_ || !SESI_.email || !(adminTetap_(SESI_.email))) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'pdpcku', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
