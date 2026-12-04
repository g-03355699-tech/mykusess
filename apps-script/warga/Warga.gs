/**
 * Wargaku MyKUSESS — API direktori guru dan murid (Apps Script Web App)
 *
 * Antara muka Wargaku dihoskan di Firebase (https://mykusess.web.app/warga/) dan guru log masuk dengan akaun Google
 * melalui Firebase Authentication (projek "mykusess"). Skrip ini ialah API JSON nipis ke Google Sheet WG_SPREADSHEET_ID:
 *   - tab UsersGuru → tab Guru;  tab Users → tab Murid;  tab APDM → butiran APDM seorang murid
 *   - gambar: fail dalam folder Drive WG_FOLDER_GAMBAR (private), dihantar sebagai lakaran kecil / gambar sederhana
 *
 * SULIT — data ini maklumat peribadi warga sekolah.
 *   - Setiap panggilan mesti membawa token ID Firebase yang disahkan dengan Google (accounts:lookup).
 *   - Hanya emel dalam tab UsersGuru (atau admin MyKUSESS dalam WG_ADMIN_EMEL) menerima apa-apa data. Murid, ibu bapa
 *     dan orang awam ditolak walaupun log masuk.
 *   - Lajur yang disorok (lalai: kata laluan, PIN, token, ID kad; admin boleh mengubahnya) TIDAK dihantar kepada guru.
 *   - Hanya admin MyKUSESS boleh menambah, mengubah dan memadam rekod guru / murid, mengemas kini gambar (fail baharu
 *     dalam folder gambar Drive), dan mengubah tetapan.
 *     Baris yang dipadam disalin ke tab "Wargaku Dipadam" dahulu. Tab APDM dibaca sahaja.
 *
 * STRUKTUR TIDAK DITETAPKAN — lajur setiap tab dibaca daripada baris tajuk (baris pertama yang mengandungi "Nama").
 * Peranan lajur (nama, tingkatan, kelas, gambar, padanan APDM) dikesan daripada tajuk dan boleh ditukar oleh admin.
 * Tiada lajur ditambah dan tiada tab data dicipta.
 *
 * EKSPORT — eksportKelas memulangkan senarai murid satu kelas (nama, tahap/tingkatan, kelas, jantina, rumah sukan, emel)
 * kepada guru; fail CSV / Excel / PDF dijana oleh antara muka. Lajur yang disorok daripada guru tidak disertakan.
 *
 * GURU YANG DISOROK — guru yang sudah berpindah tidak dihantar kepada guru lain: nama atau jawatannya mengandungi satu
 * perkataan yang ditetapkan admin (lalai "TPS" = telah pindah sekolah), atau admin menyoroknya secara individu
 * (Script Property WG_SOROK_GURU). Admin masih menerimanya (bertanda). Tab UsersGuru TIDAK diubah, dan guru itu masih
 * boleh log masuk selagi barisnya ada dalam UsersGuru.
 *
 * KELAJUAN — senarai murid hanya membaca lajur nama, tingkatan dan kelas; butiran dibaca sebaris apabila diminta.
 * Senarai log masuk guru dicache 6 jam (dipecah jika melebihi 100 KB) dan token hingga tamat tempohnya; emel yang tidak
 * dikenali atau admin yang menekan Muat semula → UsersGuru dibaca semula, paling kerap sekali seminit.
 * Senarai fail gambar dicache 6 jam; lakaran dicache 6 jam.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh EDIT Sheet ini dan EDIT folder gambar (gambar baharu disimpan di situ).
 */

const VERSI = '1.6.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const WG_SPREADSHEET_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const WG_TAB = { guru: 'UsersGuru', murid: 'Users', apdm: 'APDM' };
const WG_LABEL = { guru: 'guru', murid: 'murid', apdm: 'APDM' };
const WG_GURU_TAB = 'UsersGuru';
const WG_GURU_TAB_GID = 92582127;
/** Baris yang dipadam disalin ke tab ini (masa, emel admin, tab asal, nama, data baris sebagai JSON) sebelum dibuang. */
const WG_TAB_DIPADAM = 'Wargaku Dipadam';
/** Nama tab arkib sebelum modul dijenamakan semula kepada Wargaku (v1.2.1): ditukar nama apabila rekod seterusnya dipadam. */
const WG_TAB_DIPADAM_LAMA = 'Warga Dipadam';
/** Folder Drive gambar (lalai): gambar murid, gambar guru. Semua folder dibaca sebagai satu peta nama fail; admin boleh
 *  menambah atau membuang folder dalam tab Admin. */
const WG_FOLDER_GAMBAR = ['11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou', '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII'];
/** Folder untuk gambar BAHARU (simpanGambar) apabila nilai sedia ada dalam lajur gambar tidak menamakan folder. */
const WG_FOLDER_SIMPAN = { murid: '11s7VZdTHeJWVET8Whd1dEaCmyG2yCoou', guru: '10uSAB9nfOqKum2Jo6lyvi5rK4g1rwcII' };
const WG_MAKS_GAMBAR_B64 = 700000;   // aksara base64 gambar yang dimuat naik (antara muka mengecilkannya kepada ±300 KB)
/** Versi bentuk tetapan yang disimpan. < 2: disimpan sebelum folder gambar guru wujud dalam senarai lalai. */
const WG_VERSI_TETAPAN = 2;

const WG_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const WG_URL = 'https://mykusess.web.app/warga/';
/** Portal MyKUSESS (aksesPortal): guru = emel pada baris UsersGuru (bukan TPS) DAN domain ini sahaja (keputusan pengguna, 4 Dis 2026:
 *  ID DELIMa dan emel sekolah). Emel peribadi pada baris guru (cth gmail) tidak membuka jubin guru di portal. */
const WG_DOMAIN_GURU = ['moe-dl.edu.my', 'kusess.edu.my'];

const WG_FIREBASE_PROJECT = 'mykusess';
const WG_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';

const WG_TZ = 'Asia/Kuala_Lumpur';
/** Lajur yang tajuknya sepadan disorok daripada guru secara lalai (admin boleh mengubahnya dalam tab Admin). */
const WG_SOROK = /pass|kata ?laluan|\bpin\b|token|\botp\b|idmykusess|id ?kad/;
/** Lajur yang tajuknya sepadan TIDAK dipaparkan kepada sesiapa, termasuk admin (pautan imej kod QR: QRcodeImgLink,
 *  QRmykusess). Kod QR dijana oleh antara muka daripada lajur peranan `qr`. Admin boleh mengubahnya dalam tab Admin. */
const WG_BUANG = /^qr|qr ?code/;
const WG_MAKS_GAMBAR = 24;           // gambar bagi satu panggilan
const WG_SAIZ = { kecil: 160, besar: 480 };
const WG_MAKS_MEDAN = 500;           // aksara bagi satu sel yang ditulis
/** Perkataan lalai (selagi admin belum menyimpan): guru yang nama / jawatannya mengandunginya disorok. TPS = telah pindah sekolah. */
const WG_SOROK_KATA = ['TPS'];

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let SS_ = null;
let JADUAL_ = {};
let GURU_ = null;          // senarai log masuk guru: dibaca (cache / Sheet) sekali sahaja bagi setiap panggilan
let TETAPAN_ = null;       // tetapan: dibaca sekali sahaja bagi setiap panggilan
let SOROK_ = null;         // nama guru yang disorok: dibaca sekali sahaja bagi setiap panggilan

/* Cache skrip (CacheService): paling lama 6 jam bagi setiap nilai, dan 100 KB bagi setiap kunci. Sama seperti e-Relief v1.8.6. */
const WG_CACHE_GURU = 'wg_guru_v2';
const WG_CACHE_GURU_SAAT = 21600;        // senarai log masuk guru (tab UsersGuru): 6 jam
const WG_CACHE_GURU_SEMAK_MS = 60000;    // emel tidak dikenali / admin menekan Muat semula: UsersGuru dibaca semula, paling kerap sekali seminit
const WG_CACHE_TOKEN_SAAT = 3600;        // token ID Firebase: hingga tamat tempohnya (paling lama sejam)
const WG_CACHE_KEPING = 30000;           // aksara bagi setiap keping cache: ≤ 90 KB walaupun setiap aksara 3 bait

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const WG_API = { statistik, aksesPortal, muatAwal, guru, murid, eksportKelas, butiran, apdm, gambar, simpan, tambah, padam, simpanGambar, simpanTetapan, simpanSorokGuru };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; JADUAL_ = {}; SESI_ = null; GURU_ = null; TETAPAN_ = null; SOROK_ = null;     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(WG_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = WG_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Wargaku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(WG_SPREADSHEET_ID);
  return SS_;
}

/* ============================ Pengesahan token Firebase ============================ */

function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}

/* ============================ Cache skrip (nilai besar dipecah) ============================ */

/** Pecah teks kepada keping ≤ WG_CACHE_KEPING aksara (pasangan pengganti UTF-16 tidak dipisahkan). */
function kepingCache_(teks) {
  const keping = [];
  let i = 0;
  while (i < teks.length) {
    let j = Math.min(teks.length, i + WG_CACHE_KEPING);
    const kod = teks.charCodeAt(j - 1);
    if (j < teks.length && kod >= 0xD800 && kod <= 0xDBFF) j--;
    keping.push(teks.slice(i, j));
    i = j;
  }
  return keping.length ? keping : [''];
}

/**
 * Simpan teks dalam cache skrip. CacheService menolak nilai melebihi 100 KB (dahulu senarai guru yang besar gagal
 * disimpan secara senyap, lalu UsersGuru dibaca pada setiap panggilan), jadi teks panjang dipecah kepada beberapa kunci
 * (`kunci`, `kunci_1`, …). Keping pertama membawa bilangan keping dan cap set, supaya keping daripada simpanan yang
 * berlainan tidak bercampur. Pulangkan true jika tersimpan.
 */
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

function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }

/**
 * Sahkan token ID Firebase dan pulangkan sesi {email, nama, exp}. Token disahkan oleh Google sendiri
 * (accounts:lookup); jika kunci API disekat, Firestore REST digunakan sebagai sandaran. Dicache ≤10 minit.
 */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'wg_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== WG_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + WG_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + WG_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + WG_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = kecil_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(WG_CACHE_TOKEN_SAAT, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Guru (tab UsersGuru) & akses ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function adminTetap_(emel) { return WG_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }

/** Semua alamat emel dalam satu sel (sel boleh mengandungi lebih daripada satu emel, dipisah koma / ruang / baris). */
function emelDalam_(teks) {
  return (String(teks == null ? '' : teks).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []).map(kecil_);
}

/**
 * Baca tab UsersGuru: {baris: [[sel…]], nama: [...], emel: [[emel…]], petaEmel: {emel: indeks}, lajurNama, ralat}.
 * Setiap baris guru mesti ada nama dan sekurang-kurangnya satu emel. SEMUA emel pada baris itu (mana-mana lajur, cth
 * ID DELIMa @moe-dl.edu.my dan emel @kusess.edu.my) merujuk guru yang sama, jadi guru boleh log masuk dengan mana-mana
 * satu. Emel yang muncul pada baris guru yang BERLAINAN (cth emel pejabat) tidak dikira akaun peribadi (petaEmel = -1).
 * Dicache 6 jam (ralat 2 minit) dan diambil sekali sahaja bagi setiap panggilan. `segar` = baca UsersGuru semula sekarang;
 * jika bacaan semula itu gagal, salinan yang baik dikekalkan. `dibaca` / `disemak` = bila UsersGuru dibaca / cuba dibaca.
 * Rekod guru yang ditambah / diubah / dipadam melalui Wargaku mengosongkan cache ini (selepasTulis_).
 */
function guru_(segar) {
  if (GURU_ && !segar) return GURU_;
  let lama = GURU_;
  if (!lama) {
    const simpan = cacheAmbil_(WG_CACHE_GURU);
    if (simpan) { try { const c = JSON.parse(simpan); if (c && Array.isArray(c.baris) && c.petaEmel) lama = c; } catch (e) {} }
  }
  if (lama && !segar) { GURU_ = lama; return lama; }
  const kini = Date.now();
  const out = { baris: [], nama: [], emel: [], petaEmel: {}, lajurNama: -1, ralat: '', dibaca: kini, disemak: kini };
  try {
    const ss = ss_();
    let sh = ss.getSheetByName(WG_GURU_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === WG_GURU_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + WG_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; out.lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + WG_GURU_TAB + '.');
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
  if (out.ralat && lama && !lama.ralat) {
    // bacaan semula gagal: salinan yang baik kekal hingga tamat tempoh asalnya, dan percubaan seterusnya selepas seminit
    lama.disemak = kini;
    const baki = Math.floor(WG_CACHE_GURU_SAAT - (kini - (lama.dibaca || kini)) / 1000);
    cacheSimpan_(WG_CACHE_GURU, JSON.stringify(lama), Math.max(60, Math.min(WG_CACHE_GURU_SAAT, baki)));
    GURU_ = lama;
    return lama;
  }
  cacheSimpan_(WG_CACHE_GURU, JSON.stringify(out), out.ralat ? 120 : WG_CACHE_GURU_SAAT);
  GURU_ = out;
  return out;
}

/** Sudah lebih seminit sejak UsersGuru kali terakhir dibaca (atau cuba dibaca)? */
function guruBasi_(g) { return Date.now() - (g.disemak || g.dibaca || 0) >= WG_CACHE_GURU_SEMAK_MS; }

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

/**
 * Guru bagi emel log masuk → {g, saya}. Emel yang tiada dalam salinan cache (cth guru yang baru ditambah terus dalam Google Sheet):
 * UsersGuru dibaca semula, paling kerap sekali seminit, sebelum akaun itu ditolak.
 */
function kenalGuru_(emel) {
  let g = guru_(), saya = guruIkutEmel_(g, emel);
  if (!saya && !g.ralat && !adminTetap_(emel) && guruBasi_(g)) { g = guru_(true); saya = guruIkutEmel_(g, emel); }
  return { g, saya };
}

/** Pengguna semasa mesti guru dalam UsersGuru atau admin MyKUSESS. Pulangkan {emel, nama, admin, guru}. */
function wajibGuru_() {
  if (!SESI_ || !SESI_.email) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const emel = SESI_.email, k = kenalGuru_(emel), g = k.g, saya = k.saya, admin = adminTetap_(emel);
  if (!saya && !admin) {
    throw new Error(g.ralat
      ? 'TIADA_AKSES: Senarai guru tidak dapat disemak buat masa ini. Cuba lagi sebentar atau hubungi admin MyKUSESS.'
      : guruPindah_(g, emel) ? 'TIADA_AKSES: Akaun ' + emel + ' bertanda TPS (telah pindah sekolah) dalam senarai guru ' + NAMA_SEKOLAH + ', jadi akses ke Wargaku sudah ditamatkan. Jika ini silap, hubungi admin MyKUSESS.'
      : 'TIADA_AKSES: Akaun ' + emel + ' tiada dalam senarai guru ' + NAMA_SEKOLAH + '. Wargaku hanya untuk guru sekolah ini.');
  }
  return { emel, nama: saya ? saya.nama : (SESI_.nama || emel), admin, guru: saya };
}

function salin_(o) { return JSON.parse(JSON.stringify(o)); }
function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), WG_TZ, 'yyyy-MM-dd HH:mm:ss'); }

/* ============================ Jadual (tab) & lajur ============================ */

/**
 * Tab `jenis` (guru | murid | apdm): {sh, tajuk: [tajuk lajur…], lebar, mula (nombor baris data pertama), n (baris data)}.
 * Baris tajuk = baris pertama (dalam 10 baris teratas) yang mengandungi sel bermula "Nama". Tab tidak dicipta.
 */
function jadual_(jenis) {
  if (JADUAL_[jenis]) return JADUAL_[jenis];
  const nama = WG_TAB[jenis];
  if (!nama) throw new Error('Jenis rekod tidak dikenali.');
  const ss = ss_();
  let sh = ss.getSheetByName(nama) || ss.getSheets().find(x => kecil_(x.getName()) === kecil_(nama)) || null;
  if (!sh && jenis === 'guru') sh = ss.getSheets().find(x => x.getSheetId() === WG_GURU_TAB_GID) || null;
  if (!sh) throw new Error('Tab "' + nama + '" tidak dijumpai dalam Google Sheet. Hubungi admin MyKUSESS.');
  const lebar = Math.max(1, sh.getLastColumn()), akhir = Math.max(1, sh.getLastRow());
  const atas = sh.getRange(1, 1, Math.min(10, akhir), lebar).getDisplayValues();
  let kepala = atas.findIndex(r => r.some(x => /^nama\b/.test(kecil_(x))));
  if (kepala < 0) kepala = 0;
  JADUAL_[jenis] = { jenis, sh, lebar, tajuk: atas[kepala].map(ruang_), mula: kepala + 2, n: Math.max(0, akhir - kepala - 1) };
  return JADUAL_[jenis];
}
/** Teks paparan satu lajur (indeks 0) bagi semua baris data. */
function lajur_(jd, i) {
  if (i < 0 || !jd.n) return new Array(jd.n).fill('');
  return jd.sh.getRange(jd.mula, i + 1, jd.n, 1).getDisplayValues().map(r => ruang_(r[0]));
}
/** Teks paparan satu baris penuh (nombor baris Sheet). */
function baris_(jd, baris) { return jd.sh.getRange(baris, 1, 1, jd.lebar).getDisplayValues()[0].map(x => String(x == null ? '' : x).trim()); }
function indeks_(jd, tajuk) { const k = kecil_(tajuk); return k ? jd.tajuk.findIndex(h => kecil_(h) === k) : -1; }

/** Pola tajuk bagi setiap peranan lajur. Yang pertama sepadan diguna; admin boleh menukarnya dalam tab Admin. */
const WG_POLA = {
  nama: [/^nama$/, /^nama (penuh|murid|pelajar|guru)$/, /^nama\b(?!.*(kelas|bapa|ibu|penjaga|waris|sekolah|rumah))/],
  tingkatan: [/^tahap\/tgkt$/, /^(tingkatan|tgkt|tahap)\b/, /^tahun \/ tingkatan$/, /tingkatan/],
  kelas: [/^kelas$/, /^nama kelas$/, /^kelas\b/],
  gambar: [/^(gambar|foto|photo|image|imej)\b/, /gambar|foto|photo|image|imej/],
  emel: [/^(emel|e-mel|email|e-mail)$/, /^id ?delima/, /emel|e-?mail|delima/],
  kp: [/^(no\.? ?)?(kp|k\/p|kad pengenalan|mykid|mykad|ic)\b/, /pengenalan|mykid|mykad|\bkp\b|\bic\b/],
  sub: [/^jawatan\b/, /^(gred|opsyen|subjek|panitia|unit)\b/, /jawatan/],
  jantina: [/^jantina$/, /^(jantina|gender|sex)\b/, /jantina/],
  rumah: [/^rumah ?sukan$/, /rumah ?sukan/, /^rumah$/, /^(rumah|house)\b/],       // "Alamat Rumah" / "No Tel Rumah" tidak sepadan
  qr: [/^id ?mykusess$/, /id ?mykusess/]
};
function kesan_(jd, peranan) {
  const kecil = jd.tajuk.map(kecil_), pola = WG_POLA[peranan] || [];
  for (let p = 0; p < pola.length; p++) { const i = kecil.findIndex(h => h && pola[p].test(h)); if (i >= 0) return jd.tajuk[i]; }
  return '';
}
const WG_PERANAN = { guru: ['nama', 'sub', 'gambar', 'emel'], murid: ['nama', 'tingkatan', 'kelas', 'gambar', 'emel', 'jantina', 'rumah', 'kp', 'qr', 'kunci'], apdm: ['nama', 'kunci'] };

/* ============================ Tetapan ============================ */

function idFolder_(x) {
  const s = String(x == null ? '' : x).trim(), m = /folders\/([A-Za-z0-9_-]{20,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{20,})/.exec(s) || /^([A-Za-z0-9_-]{20,})$/.exec(s);
  return m ? m[1] : '';
}

/**
 * Tetapan semasa (Script Properties WG_TETAPAN) digabungkan dengan struktur sebenar setiap tab:
 *   {auto, folder: [id…], guru|murid|apdm: {tajuk: [...], sorok: [...], buang: [...], peranan: {nama, …}, ralat}}
 * Selagi admin belum menyimpan (`auto`), lajur sulit (WG_SOROK) disorok, lajur pautan kod QR (WG_BUANG) dibuang
 * daripada paparan dan peranan dikesan daripada tajuk. `sorok` = admin sahaja; `buang` = tiada sesiapa.
 * Padanan APDM: `murid.peranan.kunci` ↔ `apdm.peranan.kunci` (No. KP jika kedua-dua tab ada, selainnya nama).
 * `sorokGuru` = sorokGuru_() (disimpan berasingan). Dibaca sekali sahaja bagi setiap panggilan.
 */
function tetapan_() {
  if (TETAPAN_) return TETAPAN_;
  let simpan = null;
  try { simpan = JSON.parse(PropertiesService.getScriptProperties().getProperty('WG_TETAPAN') || 'null'); } catch (e) {}
  const s = simpan && typeof simpan === 'object' ? simpan : {};
  const folder = (Array.isArray(s.folder) ? s.folder : []).map(idFolder_).filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 10);
  // tetapan yang disimpan sebelum v1.1.1 hanya mengenali folder gambar murid: folder lalai yang baharu ditambah sekali
  if (folder.length && !(Number(s.v) >= WG_VERSI_TETAPAN)) WG_FOLDER_GAMBAR.forEach(id => { if (folder.indexOf(id) < 0 && folder.length < 10) folder.push(id); });
  const out = { auto: !simpan, folder: folder.length ? folder : WG_FOLDER_GAMBAR.slice() };
  if (simpan && simpan.dikemasKini) { out.dikemasKini = String(simpan.dikemasKini); out.oleh = String(simpan.oleh || ''); }
  Object.keys(WG_TAB).forEach(j => {
    const sj = s[j] && typeof s[j] === 'object' ? s[j] : {}, o = out[j] = { tajuk: [], sorok: [], buang: [], peranan: {}, ralat: '' };
    let jd;
    try { jd = jadual_(j); } catch (e) { o.ralat = String((e && e.message) || e); return; }
    o.tajuk = jd.tajuk.filter((h, i, a) => h && a.indexOf(h) === i);
    o.sorok = Array.isArray(sj.sorok) ? o.tajuk.filter(h => sj.sorok.some(x => kecil_(x) === kecil_(h))) : o.tajuk.filter(h => WG_SOROK.test(kecil_(h)));
    // tetapan yang disimpan sebelum v1.1 tiada `buang`: guna lalai
    o.buang = Array.isArray(sj.buang) ? o.tajuk.filter(h => sj.buang.some(x => kecil_(x) === kecil_(h))) : o.tajuk.filter(h => WG_BUANG.test(kecil_(h)));
    o.sorok = o.sorok.filter(h => o.buang.indexOf(h) < 0);
    const sp = sj.peranan && typeof sj.peranan === 'object' ? sj.peranan : {};
    WG_PERANAN[j].forEach(p => {
      if (p === 'kunci') return;
      const pilih = sp[p] !== undefined ? (indeks_(jd, sp[p]) >= 0 ? jd.tajuk[indeks_(jd, sp[p])] : '') : kesan_(jd, p);
      o.peranan[p] = pilih;
    });
    o.kunciDisimpan = sp.kunci !== undefined && indeks_(jd, sp.kunci) >= 0 ? jd.tajuk[indeks_(jd, sp.kunci)] : '';
  });
  // padanan Users ↔ APDM
  const m = out.murid, a = out.apdm;
  if (!m.ralat && !a.ralat) {
    const kpApdm = kesan_(jadual_('apdm'), 'kp');
    m.peranan.kunci = m.kunciDisimpan || (m.peranan.kp && kpApdm ? m.peranan.kp : m.peranan.nama);
    a.peranan.kunci = a.kunciDisimpan || (m.peranan.kp && kpApdm && !m.kunciDisimpan ? kpApdm : a.peranan.nama);
  }
  Object.keys(WG_TAB).forEach(j => { delete out[j].kunciDisimpan; });
  out.sorokGuru = sorokGuru_();
  TETAPAN_ = out;
  return out;
}

/**
 * Guru yang disorok daripada senarai (Script Property WG_SOROK_GURU, berasingan daripada WG_TETAPAN):
 *   {lalai, kata: [perkataan…], nama: [nama penuh…], dikemasKini, oleh}
 * `kata`: guru yang nama atau jawatannya mengandungi perkataan itu disorok. `nama`: disorok secara individu oleh admin.
 * Selagi admin belum menyimpan (`lalai`): kata = WG_SOROK_KATA, tiada nama.
 */
function sorokGuru_() {
  if (SOROK_) return SOROK_;
  let s = null;
  try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty('WG_SOROK_GURU') || 'null'); } catch (e) {}
  const ada = !!s && typeof s === 'object' && !Array.isArray(s);
  const bersih = (a, maks, had) => (Array.isArray(a) ? a : []).map(x => ruang_(x).slice(0, maks))
    .filter((x, i, b) => x && b.findIndex(y => kecil_(y) === kecil_(x)) === i).slice(0, had);
  const out = { lalai: !ada, kata: ada ? bersih(s.kata, 40, 20) : WG_SOROK_KATA.slice(), nama: ada ? bersih(s.nama, 150, 400) : [] };
  if (ada && s.dikemasKini) { out.dikemasKini = String(s.dikemasKini); out.oleh = String(s.oleh || ''); }
  SOROK_ = out;
  return out;
}

/**
 * Penyemak guru yang disorok: (nama, jawatan) → '' (dipaparkan) | 'nama' (disorok secara individu) | 'kata'.
 * Perkataan dipadankan sebagai perkataan penuh tanpa mengira huruf besar / kecil: "TPS" sepadan dengan
 * "AHMAD BIN ALI (TPS)" dan "TPS - AHMAD", tetapi tidak dengan "LATPSAH".
 */
function penyorok_(s) {
  const nama = Object.create(null);            // tiada sifat warisan: nama seperti "constructor" tidak dianggap disorok
  s.nama.forEach(x => { nama[kecil_(ruang_(x))] = 1; });
  const pola = s.kata.map(k => kecil_(ruang_(k))).filter(String)
    .map(k => new RegExp('(^|[^a-z0-9])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)'));
  return (namaGuru, jawatan) => {
    const n = kecil_(ruang_(namaGuru)), j = kecil_(ruang_(jawatan));
    if (nama[n]) return 'nama';
    return pola.some(p => p.test(n) || (j && p.test(j))) ? 'kata' : '';
  };
}

/** Tetapan untuk antara muka: admin menerima semuanya; guru hanya apa yang diperlukan untuk paparan. */
function tetapanKlien_(t, admin) {
  if (admin) return t;
  return { adaApdm: !t.apdm.ralat && !!t.apdm.peranan.kunci && !!t.murid.peranan.kunci, ralatMurid: t.murid.ralat ? 'Senarai murid tidak dapat dibaca.' : '' };
}

function wajibAdmin_(perbuatan) {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh ' + perbuatan + '.');
  return saya;
}

/** ADMIN: simpan tetapan {folder: [...], guru|murid|apdm: {sorok: [...], buang: [...], peranan: {...}}}. null = pulih lalai. */
function simpanTetapan(t) {
  const saya = wajibAdmin_('mengubah tetapan Wargaku');
  const p = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  if (t === null || t === undefined) { p.deleteProperty('WG_TETAPAN'); TETAPAN_ = null; return tetapan_(); }
  if (typeof t !== 'object') throw new Error('Tetapan tidak sah.');
  const out = { folder: [] };
  (Array.isArray(t.folder) ? t.folder : String(t.folder || '').split(/[\n,]+/)).forEach(x => {
    if (!ruang_(x)) return;
    const id = idFolder_(x);
    if (!id) throw new Error('Pautan folder gambar tidak sah: ' + ruang_(x).slice(0, 80));
    if (out.folder.indexOf(id) < 0) out.folder.push(id);
  });
  if (out.folder.length > 10) throw new Error('Terlalu banyak folder gambar (maksimum 10).');
  Object.keys(WG_TAB).forEach(j => {
    const sj = t[j] && typeof t[j] === 'object' ? t[j] : {};
    let jd = null;
    try { jd = jadual_(j); } catch (e) {}
    const ada = h => !jd || indeks_(jd, h) >= 0;
    const o = out[j] = { sorok: [], buang: [], peranan: {} };
    ['sorok', 'buang'].forEach(k => (Array.isArray(sj[k]) ? sj[k] : []).forEach(h => {
      const s = ruang_(h).slice(0, 80);
      if (s && ada(s) && o[k].indexOf(s) < 0 && o[k].length < 200) o[k].push(s);
    }));
    if (!Array.isArray(sj.buang)) delete o.buang;        // tidak dihantar (antara muka lama): kekal lalai WG_BUANG
    else o.sorok = o.sorok.filter(h => !o.buang.some(x => kecil_(x) === kecil_(h)));
    const sp = sj.peranan && typeof sj.peranan === 'object' ? sj.peranan : {};
    WG_PERANAN[j].forEach(k => {
      if (sp[k] === undefined) return;
      const s = ruang_(sp[k]).slice(0, 80);
      if (s && !ada(s)) throw new Error('Lajur "' + s + '" tiada dalam tab ' + WG_TAB[j] + '.');
      o.peranan[k] = s;
    });
    if (jd && o.peranan.nama === '') throw new Error('Pilih lajur nama untuk tab ' + WG_TAB[j] + '.');
    if (jd && o.peranan.nama && o.sorok.concat(o.buang || []).some(h => kecil_(h) === kecil_(o.peranan.nama))) throw new Error('Lajur nama tidak boleh disorok (tab ' + WG_TAB[j] + ').');
  });
  out.v = WG_VERSI_TETAPAN;
  out.dikemasKini = masaKini_();
  out.oleh = saya.emel;
  const teks = JSON.stringify(out);
  if (teks.length > 9000) throw new Error('Tetapan terlalu panjang. Kurangkan bilangan lajur yang disorok.');
  p.setProperty('WG_TETAPAN', teks);
  try { cache.remove('wg_fail_v1'); } catch (e) {}
  TETAPAN_ = null;
  return tetapan_();
}

/**
 * ADMIN: simpan guru yang disorok {kata: [perkataan…] atau teks dipisah koma, nama: [nama penuh…]}. null = pulih lalai
 * (perkataan WG_SOROK_KATA, tiada nama). → {tetapan, guru} (tetapan dan senarai guru yang baharu, dalam panggilan yang sama).
 * Tab UsersGuru tidak diubah.
 */
function simpanSorokGuru(s) {
  const saya = wajibAdmin_('mengubah senarai guru yang disorok');
  const p = PropertiesService.getScriptProperties();
  if (s === null || s === undefined) p.deleteProperty('WG_SOROK_GURU');
  else {
    if (typeof s !== 'object' || Array.isArray(s)) throw new Error('Tetapan tidak sah.');
    const senarai = (v, maks, had, apa) => {
      const out = [];
      v.forEach(x => {
        const t = ruang_(x);
        if (!t) return;
        if (t.length > maks) throw new Error(apa + ' terlalu panjang (maksimum ' + maks + ' aksara): ' + t.slice(0, 40) + '…');
        if (!out.some(y => kecil_(y) === kecil_(t))) out.push(t);
      });
      if (out.length > had) throw new Error('Terlalu banyak ' + apa.toLowerCase() + ' (maksimum ' + had + ').');
      return out;
    };
    const kata = senarai(Array.isArray(s.kata) ? s.kata : String(s.kata == null ? '' : s.kata).split(/[\n,;]+/), 40, 20, 'Perkataan');
    kata.forEach(k => {
      if (k.replace(/[^A-Za-z0-9]/g, '').length < 2) throw new Error('Perkataan "' + k + '" terlalu pendek (sekurang-kurangnya 2 huruf atau angka).');
    });
    const nama = senarai(Array.isArray(s.nama) ? s.nama : [], 150, 400, 'Nama');
    const teks = JSON.stringify({ kata, nama, dikemasKini: masaKini_(), oleh: saya.emel });
    if (teks.length > 9000) throw new Error('Terlalu banyak nama disorok secara individu. Tambah perkataan (cth TPS) pada nama guru itu dalam Google Sheet.');
    p.setProperty('WG_SOROK_GURU', teks);
  }
  SOROK_ = null; TETAPAN_ = null;
  const t = tetapan_();
  let guru = null;
  try { guru = senaraiGuru_(t, true); } catch (e) {}
  return { tetapan: t, guru };
}

/* ============================ Rekod ============================ */

/**
 * Lajur yang dihantar: admin semua lajur bertajuk; guru tanpa lajur yang disorok. Lajur yang dibuang (`tj.buang`) tidak
 * dihantar kepada sesiapa. → [{i, tajuk, sorok}]
 */
function lajurPapar_(jd, tj, admin) {
  const sorok = {}, buang = {};
  tj.sorok.forEach(h => { sorok[kecil_(h)] = 1; });
  (tj.buang || []).forEach(h => { buang[kecil_(h)] = 1; });
  const out = [], sudah = {};
  jd.tajuk.forEach((h, i) => {
    const k = kecil_(h);
    if (!h || sudah[k]) return;          // lajur tanpa tajuk / tajuk berulang tidak dipaparkan
    sudah[k] = 1;
    if (buang[k]) return;
    if (admin || !sorok[k]) out.push({ i, tajuk: h, sorok: !!sorok[k] });
  });
  return out;
}
/** id rekod = "baris|nama". Baris itu disemak; jika sudah beralih, nama dicari (mesti unik). → nombor baris atau 0. */
function barisIkutId_(jd, tj, id) {
  const teks = String(id || ''), pisah = teks.indexOf('|');
  const baris = pisah < 0 ? 0 : Number(teks.slice(0, pisah)), nama = kecil_(ruang_(pisah < 0 ? teks : teks.slice(pisah + 1)));
  const iNama = indeks_(jd, tj.peranan.nama);
  if (!nama || iNama < 0) return 0;
  if (baris >= jd.mula && baris < jd.mula + jd.n && Math.floor(baris) === baris &&
    kecil_(ruang_(jd.sh.getRange(baris, iNama + 1).getDisplayValue())) === nama) return baris;
  const semua = lajur_(jd, iNama), jumpa = [];
  semua.forEach((x, i) => { if (kecil_(x) === nama) jumpa.push(jd.mula + i); });
  return jumpa.length === 1 ? jumpa[0] : 0;
}

/* ============================ API: mula, guru, murid ============================ */

/**
 * Panggilan pertama: kenal pasti pengguna. Bukan guru UsersGuru → peranan TIADA (amaran di antara muka), tiada data.
 * @param {boolean} [segar]  butang Muat semula ditekan: bagi admin MyKUSESS, UsersGuru dibaca semula (paling kerap sekali
 *   seminit) supaya perubahan senarai guru terus berkuat kuasa untuk semua guru.
 */
function muatAwal(segar) {
  const emel = SESI_.email, admin = adminTetap_(emel);
  if (segar === true && admin && guruBasi_(guru_())) guru_(true);
  const k = kenalGuru_(emel), g = k.g, saya = k.saya;
  const asas = { emel, versi: VERSI, sekolah: NAMA_SEKOLAH, url: WG_URL };
  // PINDAH: guru bertanda TPS (telah pindah sekolah) dalam UsersGuru: tiada akses, dengan mesej yang menyatakannya
  if (!saya && !admin) return Object.assign(asas, { peranan: 'TIADA', sebab: g.ralat ? 'SEMAK_GAGAL' : guruPindah_(g, emel) ? 'PINDAH' : 'BUKAN_GURU' });
  const t = tetapan_();
  let senarai = null, amaran = g.ralat ? 'Senarai guru tidak dapat dibaca: ' + g.ralat : '';
  try { senarai = senaraiGuru_(t, admin); } catch (e) { amaran = amaran || String((e && e.message) || e); }
  return Object.assign(asas, {
    peranan: 'GURU', admin, nama: saya ? saya.nama : (SESI_.nama || emel), dalamSenarai: !!saya, kini: masaKini_(),
    tetapan: tetapanKlien_(t, admin), guru: senarai, amaranGuru: amaran
  });
}

/**
 * Portal MyKUSESS: adakah akaun yang log masuk dikira GURU (untuk memaparkan jubin guru di halaman Utama)?
 * Pulangkan {guru, nama?, sebab?} sahaja: tiada data lain. Ini hanya paparan jubin: setiap modul tetap menyemak aksesnya sendiri.
 * sebab: BUKAN_GURU | PINDAH (TPS) | DOMAIN (emel peribadi pada baris guru) | SEMAK_GAGAL (UsersGuru tidak dapat dibaca).
 */
function aksesPortal() {
  const emel = SESI_.email;
  if (adminTetap_(emel)) return { guru: true, admin: true };
  const domain = emel.split('@')[1] || '';
  const k = kenalGuru_(emel);
  if (k.saya) return WG_DOMAIN_GURU.indexOf(domain) >= 0 ? { guru: true, nama: k.saya.nama } : { guru: false, sebab: 'DOMAIN' };
  return { guru: false, sebab: k.g.ralat ? 'SEMAK_GAGAL' : guruPindah_(k.g, emel) ? 'PINDAH' : 'BUKAN_GURU' };
}

/**
 * Semua guru: {tajuk: [{tajuk, sorok}], peranan: {nama, sub, emel, gambar}, rekod: [{id, n: [nilai ikut tajuk], sorok?}]}.
 * Rekod mengikut susunan baris dalam Google Sheet (tidak disusun mengikut abjad).
 * Guru yang disorok (penyorok_) TIDAK dihantar kepada guru; admin menerimanya dengan `sorok` = 'kata' | 'nama'.
 */
function senaraiGuru_(t, admin) {
  const jd = jadual_('guru'), tj = t.guru;
  if (tj.ralat) throw new Error(tj.ralat);
  const lajur = lajurPapar_(jd, tj, admin), iNama = indeks_(jd, tj.peranan.nama), iSub = indeks_(jd, tj.peranan.sub);
  if (iNama < 0) throw new Error('Lajur nama tidak dijumpai dalam tab ' + WG_TAB.guru + '.');
  const v = jd.n ? jd.sh.getRange(jd.mula, 1, jd.n, jd.lebar).getDisplayValues() : [], rekod = [], sorok = penyorok_(sorokGuru_());
  v.forEach((r, n) => {
    const nama = ruang_(r[iNama]);
    if (!nama) return;
    const s = sorok(nama, iSub < 0 ? '' : r[iSub]);
    if (s && !admin) return;
    const o = { id: (jd.mula + n) + '|' + nama, n: lajur.map(l => String(r[l.i] == null ? '' : r[l.i]).trim()) };
    if (s) o.sorok = s;
    rekod.push(o);
  });
  return { tajuk: lajur.map(l => ({ tajuk: l.tajuk, sorok: l.sorok })), peranan: perananPapar_(tj, lajur), rekod };
}
/** Peranan yang lajurnya dihantar kepada pemanggil (lajur yang disorok tidak didedahkan sebagai peranan). */
function perananPapar_(tj, lajur) {
  const out = {};
  Object.keys(tj.peranan).forEach(p => { out[p] = lajur.some(l => kecil_(l.tajuk) === kecil_(tj.peranan[p])) ? tj.peranan[p] : ''; });
  return out;
}
function guru() {
  const saya = wajibGuru_();
  return senaraiGuru_(tetapan_(), saya.admin);
}

/**
 * Indeks murid (ringkas, untuk pohon tingkatan → kelas dan carian):
 *   {tingkatan: [...], kelas: [...], baris: [[nama, iTingkatan, iKelas, nomborBaris]…], jumlah}
 * Butiran lain dibaca melalui butiran() apabila seorang murid dibuka.
 */
function murid() {
  wajibGuru_();
  const t = tetapan_(), tj = t.murid;
  if (tj.ralat) throw new Error(tj.ralat);
  const jd = jadual_('murid'), iNama = indeks_(jd, tj.peranan.nama);
  if (iNama < 0) throw new Error('Lajur nama tidak dijumpai dalam tab ' + WG_TAB.murid + '.');
  const nama = lajur_(jd, iNama), ting = lajur_(jd, indeks_(jd, tj.peranan.tingkatan)), kelas = lajur_(jd, indeks_(jd, tj.peranan.kelas));
  const kamus = { t: [], k: [] }, cari = { t: {}, k: {} };
  const kod = (j, v) => { const k = kecil_(v); if (cari[j][k] === undefined) { cari[j][k] = kamus[j].length; kamus[j].push(v); } return cari[j][k]; };
  const baris = [];
  for (let i = 0; i < jd.n; i++) if (nama[i]) baris.push([nama[i], kod('t', ting[i] || 'Tiada tingkatan'), kod('k', kelas[i] || 'Tiada kelas'), jd.mula + i]);
  return { tingkatan: kamus.t, kelas: kamus.k, baris, jumlah: baris.length };
}

/** Medan eksport senarai kelas mengikut susunan lajur fail: [peranan lajur dalam tab Users, tajuk dalam fail]. */
const WG_EKSPORT = [['nama', 'Nama'], ['tingkatan', 'Tahap/Tingkatan'], ['kelas', 'Kelas'], ['jantina', 'Jantina'], ['rumah', 'Rumah Sukan'], ['emel', 'Emel']];

/**
 * Senarai murid satu kelas untuk dieksport (fail CSV / Excel / PDF dijana oleh antara muka):
 *   {tingkatan, kelas, lajur: [{kunci, tajuk}], rekod: [[nilai ikut lajur]…] (mengikut abjad nama), tiada: [tajuk…], disorok: [tajuk…], kini}
 * `tingkatan` dan `kelas` = label daripada indeks murid() (termasuk "Tiada tingkatan" / "Tiada kelas"; huruf besar / kecil tidak dikira).
 * Nama, tingkatan dan kelas sentiasa disertakan, sama seperti indeks murid(). Jantina, rumah sukan dan emel hanya jika lajurnya
 * dihantar kepada pemanggil (lajurPapar_): lajur yang disorok daripada guru dilaporkan dalam `disorok`; lajur yang tidak dijumpai
 * dalam tab Users atau ditetapkan "Tidak dipaparkan" dilaporkan dalam `tiada`. Tiada apa-apa ditulis.
 */
function eksportKelas(tingkatan, kelas) {
  const saya = wajibGuru_();
  if (typeof tingkatan !== 'string' || typeof kelas !== 'string') throw new Error('Kelas tidak sah.');
  const kT = kecil_(ruang_(tingkatan)), kK = kecil_(ruang_(kelas));
  if (!kT || !kK || kT.length > 100 || kK.length > 100) throw new Error('Kelas tidak sah.');
  const t = tetapan_(), tj = t.murid;
  if (tj.ralat) throw new Error(tj.ralat);
  const jd = jadual_('murid'), iNama = indeks_(jd, tj.peranan.nama);
  if (iNama < 0) throw new Error('Lajur nama tidak dijumpai dalam tab ' + WG_TAB.murid + '.');
  const boleh = {}, buang = {};
  lajurPapar_(jd, tj, saya.admin).forEach(l => { boleh[l.i] = true; });
  (tj.buang || []).forEach(h => { buang[kecil_(h)] = true; });
  const teras = { nama: true, tingkatan: true, kelas: true }, lajur = [], tiada = [], disorok = [];
  WG_EKSPORT.forEach(m => {
    const i = indeks_(jd, tj.peranan[m[0]]);
    if (teras[m[0]]) lajur.push({ kunci: m[0], tajuk: m[1], i });           // i < 0 (tiada lajur tingkatan / kelas): nilai kosong
    else if (i < 0 || buang[kecil_(jd.tajuk[i])]) tiada.push(m[1]);
    else if (!boleh[i]) disorok.push(m[1]);
    else lajur.push({ kunci: m[0], tajuk: m[1], i });
  });
  // lajur yang berdekatan dibaca dalam satu panggilan; jika berselerak, satu panggilan bagi setiap lajur
  const idx = lajur.map(l => l.i).filter(i => i >= 0), kiri = Math.min.apply(null, idx), kanan = Math.max.apply(null, idx);
  let ambil = () => [];
  if (jd.n && kanan - kiri < 16) {
    const v = jd.sh.getRange(jd.mula, kiri + 1, jd.n, kanan - kiri + 1).getDisplayValues();
    ambil = i => v.map(r => ruang_(r[i - kiri]));
  } else if (jd.n) ambil = i => lajur_(jd, i);
  const data = lajur.map(l => (l.i < 0 ? null : ambil(l.i))), rekod = [];
  let labelT = '', labelK = '';
  for (let r = 0; r < jd.n; r++) {
    if (!data[0][r]) continue;
    const vT = data[1] ? data[1][r] : '', vK = data[2] ? data[2][r] : '';
    if (kecil_(vT || 'Tiada tingkatan') !== kT || kecil_(vK || 'Tiada kelas') !== kK) continue;
    labelT = labelT || vT || 'Tiada tingkatan'; labelK = labelK || vK || 'Tiada kelas';
    rekod.push(data.map(d => (d ? d[r] : '')));
  }
  if (!rekod.length) throw new Error('Tiada murid dalam kelas ini. Muat semula senarai.');
  rekod.sort((a, b) => a[0].localeCompare(b[0]));
  return { tingkatan: labelT, kelas: labelK, lajur: lajur.map(l => ({ kunci: l.kunci, tajuk: l.tajuk })), rekod, tiada, disorok, kini: masaKini_() };
}

/**
 * Butiran seorang guru / murid: {id, tajuk: [{tajuk, sorok}], n: [...], peranan}.
 * Murid sahaja, dalam panggilan yang sama (supaya paparan tidak menunggu panggilan kedua):
 *   qr   = nilai lajur peranan `qr` (IDmykusess) untuk dijana sebagai kod QR oleh antara muka. Dihantar kepada semua
 *          guru walaupun lajur itu disorok: teksnya tidak dipaparkan sebagai medan, tetapi kod QR memang mengandunginya.
 *   apdm = hasil apdm_() (butang APDM dan butang WhatsApp penjaga); tiada jika APDM gagal dibaca (antara muka memanggil apdm()).
 */
function butiran(jenis, id) {
  const saya = wajibGuru_();
  if (jenis !== 'guru' && jenis !== 'murid') throw new Error('Jenis rekod tidak dikenali.');
  const t = tetapan_(), tj = t[jenis];
  if (tj.ralat) throw new Error(tj.ralat);
  const jd = jadual_(jenis), baris = barisIkutId_(jd, tj, id);
  if (!baris) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
  const r = baris_(jd, baris), lajur = lajurPapar_(jd, tj, saya.admin);
  if (jenis === 'guru' && !saya.admin) {               // guru yang disorok tidak didedahkan melalui id yang diteka
    const iSub = indeks_(jd, tj.peranan.sub);
    if (penyorok_(sorokGuru_())(r[indeks_(jd, tj.peranan.nama)], iSub < 0 ? '' : r[iSub])) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
  }
  const out = { id: baris + '|' + ruang_(r[indeks_(jd, tj.peranan.nama)]), tajuk: lajur.map(l => ({ tajuk: l.tajuk, sorok: l.sorok })),
    n: lajur.map(l => r[l.i]), peranan: perananPapar_(tj, lajur) };
  if (jenis === 'murid') {
    const iQr = indeks_(jd, tj.peranan.qr);
    out.qr = iQr < 0 ? '' : ruang_(r[iQr]).slice(0, 300);
    try { out.apdm = apdm_(saya, t, r); } catch (e) {}
  }
  return out;
}

/* ============================ API: APDM ============================ */

/** Kunci padanan: digit sahaja bagi No. KP; huruf & angka sahaja (huruf besar) bagi nama. */
function kunciPadan_(v, kp) {
  const s = String(v == null ? '' : v).toUpperCase();
  return kp ? s.replace(/\D/g, '') : s.replace(/[^A-Z0-9]/g, '');
}
/**
 * Maklumat APDM bagi satu baris murid (`r` = teks paparan baris Users): baris tab APDM yang kuncinya sepadan.
 * → {jumpa: true, tajuk, n, padanan, berganda} atau {jumpa: false, sebab}. Tab APDM dibaca sahaja.
 */
function apdm_(saya, t, r) {
  if (t.apdm.ralat) return { jumpa: false, sebab: t.apdm.ralat };
  const jm = jadual_('murid'), ja = jadual_('apdm');
  const iKunciM = indeks_(jm, t.murid.peranan.kunci), iKunciA = indeks_(ja, t.apdm.peranan.kunci);
  if (iKunciM < 0 || iKunciA < 0) return { jumpa: false, sebab: 'Lajur padanan APDM belum ditetapkan. Hubungi admin MyKUSESS.' };
  const kp = WG_POLA.kp.some(p => p.test(kecil_(t.murid.peranan.kunci))) && WG_POLA.kp.some(p => p.test(kecil_(t.apdm.peranan.kunci)));
  const kunci = kunciPadan_(r[iKunciM], kp);
  if (!kunci) return { jumpa: false, sebab: 'Murid ini tiada nilai pada lajur "' + t.murid.peranan.kunci + '", jadi rekod APDM tidak dapat dipadankan.' };
  const semua = lajur_(ja, iKunciA), jumpa = [];
  semua.forEach((x, i) => { if (kunciPadan_(x, kp) === kunci) jumpa.push(ja.mula + i); });
  if (!jumpa.length) return { jumpa: false, sebab: 'Tiada rekod APDM yang sepadan (dipadankan melalui ' + t.murid.peranan.kunci + ').' };
  const a = baris_(ja, jumpa[jumpa.length - 1]), lajur = lajurPapar_(ja, t.apdm, saya.admin).filter(l => a[l.i] !== '');
  return { jumpa: true, tajuk: lajur.map(l => ({ tajuk: l.tajuk, sorok: l.sorok })), n: lajur.map(l => a[l.i]),
    padanan: t.murid.peranan.kunci + ' = ' + t.apdm.peranan.kunci, berganda: jumpa.length > 1 ? jumpa.length : 0 };
}
/** Maklumat APDM seorang murid (id rekod Users). Juga disertakan dalam butiran('murid', id). */
function apdm(id) {
  const saya = wajibGuru_(), t = tetapan_();
  if (t.murid.ralat) throw new Error(t.murid.ralat);
  if (t.apdm.ralat) return { jumpa: false, sebab: t.apdm.ralat };
  const jm = jadual_('murid'), baris = barisIkutId_(jm, t.murid, id);
  if (!baris) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
  return apdm_(saya, t, baris_(jm, baris));
}

/* ============================ Gambar (folder Drive) ============================ */

function cacheBesarLetak_(kunci, teks, saat) {
  const cache = CacheService.getScriptCache(), n = Math.ceil(teks.length / 90000);
  if (n > 40) return;
  const data = {};
  for (let i = 0; i < n; i++) data[kunci + '_' + i] = teks.slice(i * 90000, (i + 1) * 90000);
  data[kunci] = String(n);
  try { cache.putAll(data, saat); } catch (e) {}
}
function cacheBesarAmbil_(kunci) {
  const cache = CacheService.getScriptCache(), n = Number(cache.get(kunci));
  if (!(n >= 1)) return null;
  const kunciBhg = [];
  for (let i = 0; i < n; i++) kunciBhg.push(kunci + '_' + i);
  const d = cache.getAll(kunciBhg);
  let teks = '';
  for (let i = 0; i < n; i++) { if (d[kunciBhg[i]] === undefined) return null; teks += d[kunciBhg[i]]; }
  return teks;
}

/** Kunci nama fail: huruf kecil, tanpa sambungan (.jpg), ruang dimampatkan. */
function kunciFail_(nama) { return kecil_(ruang_(nama)).replace(/\.(jpe?g|png|gif|webp|heic|bmp)$/, ''); }
const WG_IMEJ = /\.(jpe?g|png|gif|webp|heic|bmp)$/i;

/** Fail & subfolder dalam satu folder melalui Drive REST (pantas). null jika API tidak tersedia. */
function failRest_(idFolder) {
  const fail = [], sub = [];
  let token = '';
  do {
    const url = 'https://www.googleapis.com/drive/v3/files?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true' +
      '&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType)') +
      '&q=' + encodeURIComponent("'" + idFolder + "' in parents and trashed = false") + (token ? '&pageToken=' + encodeURIComponent(token) : '');
    const r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    const j = JSON.parse(r.getContentText());
    (j.files || []).forEach(f => { if (f.mimeType === 'application/vnd.google-apps.folder') sub.push(f.id); else fail.push({ id: f.id, nama: f.name }); });
    token = j.nextPageToken || '';
  } while (token && fail.length < 30000);
  return { fail, sub };
}
/** Sama, melalui DriveApp (lebih perlahan; digunakan jika Drive REST tidak tersedia). */
function failDriveApp_(idFolder) {
  const folder = DriveApp.getFolderById(idFolder), fail = [], sub = [];
  const it = folder.getFiles();
  while (it.hasNext() && fail.length < 30000) { const f = it.next(); fail.push({ id: f.getId(), nama: f.getName() }); }
  const is = folder.getFolders();
  while (is.hasNext() && sub.length < 40) sub.push(is.next().getId());
  return { fail, sub };
}
/**
 * Peta semua fail gambar dalam folder gambar (dan subfolder, dua aras):
 *   {peta: {kunciFail: idFail}, bil, setiap: {idFolder: bilangan fail baharu | 'RALAT: …'}, cara, ralat}.
 * Dicache 6 jam (10 minit jika ada folder yang gagal dibaca, 2 minit jika kosong).
 */
function petaFail_(folder) {
  const sedia = cacheBesarAmbil_('wg_fail_v1');
  if (sedia) { try { const j = JSON.parse(sedia); if (j.folder === folder.join(',')) return j; } catch (e) {} }
  const out = { folder: folder.join(','), peta: {}, bil: 0, setiap: {}, cara: '', ralat: '' };
  let baki = 40;
  const imbas = (id, aras) => {
    let d = null;
    try { d = failRest_(id); if (d) out.cara = out.cara || 'Drive REST'; } catch (e) {}
    if (!d) { d = failDriveApp_(id); out.cara = 'DriveApp'; }
    d.fail.forEach(f => {
      if (!WG_IMEJ.test(f.nama)) return;
      const k = kunciFail_(f.nama);
      if (out.peta[k] === undefined) { out.peta[k] = f.id; out.bil++; }
    });
    if (aras < 2) d.sub.forEach(s => { if (baki-- > 0) imbas(s, aras + 1); });
  };
  folder.forEach(id => {
    const sebelum = out.bil;
    try { imbas(id, 0); out.setiap[id] = out.bil - sebelum; }
    catch (e) { const r = String((e && e.message) || e); out.setiap[id] = 'RALAT: ' + r.slice(0, 120); out.ralat = out.ralat || r; }
  });
  cacheBesarLetak_('wg_fail_v1', JSON.stringify(out), !out.bil ? 120 : out.ralat ? 600 : 21600);
  return out;
}

/** Fail gambar bagi satu rekod: cuba setiap calon (nilai lajur gambar, emel, No. KP, nama) → id fail atau ''. */
function failRekod_(peta, calon) {
  for (let c = 0; c < calon.length; c++) {
    const s = String(calon[c] == null ? '' : calon[c]).trim();
    if (!s) continue;
    const m = /\/d\/([A-Za-z0-9_-]{25,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{25,})/.exec(s);
    if (m) return m[1];
    const asas = s.split(/[\\/]/).pop();                     // AppSheet: "Users_Images/abc.Gambar.123456.jpg"
    const cuba = [kunciFail_(asas), kunciFail_(asas.split('@')[0])];
    for (let i = 0; i < cuba.length; i++) if (cuba[i] && peta[cuba[i]]) return peta[cuba[i]];
  }
  return '';
}

/** Lakaran beberapa fail (lebar px) sebagai data URL: {idFail: 'data:image/…;base64,…'}. Dicache 6 jam. */
function lakaran_(idFail, px) {
  const cache = CacheService.getScriptCache(), out = {}, kunci = id => 'wg_g' + px + '_' + id;
  const unik = idFail.filter((x, i, a) => x && a.indexOf(x) === i);
  if (!unik.length) return out;
  const sedia = cache.getAll(unik.map(kunci));
  const tiada = unik.filter(id => { const v = sedia[kunci(id)]; if (v) out[id] = v; return !v; });
  if (!tiada.length) return out;
  const token = ScriptApp.getOAuthToken();
  let jawapan = [];
  try {
    jawapan = UrlFetchApp.fetchAll(tiada.map(id => ({ url: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + px,
      headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true, followRedirects: true })));
  } catch (e) { jawapan = []; }
  const baharu = {};
  tiada.forEach((id, i) => {
    let blob = null;
    try {
      const r = jawapan[i];
      if (r && r.getResponseCode() === 200) { const b = r.getBlob(); if (/^image\//.test(String(b.getContentType() || ''))) blob = b; }
    } catch (e) {}
    if (!blob) {                                           // sandaran: DriveApp (satu fail satu panggilan)
      try {
        const f = DriveApp.getFileById(id);
        blob = f.getThumbnail();
        if ((!blob || px > 220) && /^image\//.test(String(f.getMimeType() || '')) && f.getSize() < 350000) blob = f.getBlob();
      } catch (e) {}
    }
    if (!blob) return;
    const bait = blob.getBytes();
    if (!bait.length || bait.length > 700000) return;
    const url = 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(bait);
    out[id] = url;
    if (url.length < 95000) baharu[kunci(id)] = url;
  });
  try { if (Object.keys(baharu).length) cache.putAll(baharu, 21600); } catch (e) {}
  return out;
}

/**
 * Gambar beberapa rekod: gambar('murid', [id…], 'kecil' | 'besar') → {id: dataURL} (rekod tanpa gambar tidak disertakan).
 * Fail dicari dalam folder gambar mengikut nilai lajur gambar, kemudian emel / ID DELIMa, No. KP dan nama.
 */
function gambar(jenis, ids, saiz) {
  const saya = wajibGuru_();
  if (jenis !== 'guru' && jenis !== 'murid') throw new Error('Jenis rekod tidak dikenali.');
  const px = WG_SAIZ[saiz] || WG_SAIZ.kecil;
  const senarai = (Array.isArray(ids) ? ids : []).map(String).slice(0, WG_MAKS_GAMBAR);
  if (!senarai.length) return {};
  const t = tetapan_(), tj = t[jenis];
  if (tj.ralat) throw new Error(tj.ralat);
  const jd = jadual_(jenis), iNama = indeks_(jd, tj.peranan.nama);
  const lajur = ['gambar', 'emel', 'kp', 'nama'].map(p => indeks_(jd, tj.peranan[p])).filter((i, n, a) => i >= 0 && a.indexOf(i) === n);
  const data = lajur.map(i => lajur_(jd, i)), nama = lajur_(jd, iNama);
  // gambar guru yang disorok tidak dihantar kepada guru
  let disorok = () => '';
  if (jenis === 'guru' && !saya.admin) {
    const s = sorokGuru_();
    if (s.kata.length || s.nama.length) {
      const sorok = penyorok_(s), iSub = indeks_(jd, tj.peranan.sub), sub = iSub < 0 || !s.kata.length ? null : lajur_(jd, iSub);
      disorok = n => sorok(nama[n], sub ? sub[n] : '');
    }
  }
  const peta = petaFail_(t.folder).peta, fail = {};
  senarai.forEach(id => {
    const pisah = id.indexOf('|'), baris = Number(id.slice(0, pisah)), n = baris - jd.mula;
    if (pisah < 0 || !(n >= 0 && n < jd.n) || kecil_(nama[n]) !== kecil_(ruang_(id.slice(pisah + 1))) || disorok(n)) return;
    const f = failRekod_(peta, data.map(d => d[n]));
    if (f) fail[id] = f;
  });
  const lakar = lakaran_(Object.keys(fail).map(id => fail[id]), px), out = {};
  Object.keys(fail).forEach(id => { if (lakar[fail[id]]) out[id] = lakar[fail[id]]; });
  return out;
}

/* ============================ API: tambah, ubah, padam (admin MyKUSESS) ============================ */

/**
 * Nilai untuk ditulis ke sel: satu baris, had panjang. Awalan ' memaksa teks supaya Sheet tidak mentafsirnya sebagai
 * formula (= + - @) dan tidak membuang sifar di hadapan / menukar nombor panjang (No. KP, telefon) kepada nombor.
 */
function nilaiSel_(v) {
  const s = ruang_(v).slice(0, WG_MAKS_MEDAN);
  return /^[=+\-@]/.test(s) || /^0\d+$/.test(s) || /^\d{11,}$/.test(s) ? "'" + s : s;
}
function jenisTulis_(jenis) {
  if (jenis !== 'guru' && jenis !== 'murid') throw new Error('Hanya rekod guru dan murid boleh diubah. Tab APDM dibaca sahaja.');
}
/** {tajuk: nilai} daripada antara muka → [[indeks lajur, nilai]…] bagi lajur yang wujud dalam tab. */
function nilaiLajur_(jd, nilai) {
  const out = [], sudah = {};
  Object.keys(nilai && typeof nilai === 'object' ? nilai : {}).forEach(h => {
    const i = indeks_(jd, h);
    if (i < 0) throw new Error('Lajur "' + ruang_(h).slice(0, 60) + '" tiada dalam tab ' + WG_TAB[jd.jenis] + '.');
    if (!sudah[i]) { sudah[i] = 1; out.push([i, ruang_(nilai[h]).slice(0, WG_MAKS_MEDAN)]); }
  });
  return out.sort((a, b) => a[0] - b[0]);
}
/** Tulis [[indeks, nilai]…] pada satu baris; lajur bersebelahan dalam satu panggilan; lajur lain tidak disentuh. */
function tulisSel_(jd, baris, sel) {
  let i = 0;
  while (i < sel.length) {
    let j = i;
    while (j + 1 < sel.length && sel[j + 1][0] === sel[j][0] + 1) j++;
    jd.sh.getRange(baris, sel[i][0] + 1, 1, j - i + 1).setValues([sel.slice(i, j + 1).map(x => nilaiSel_(x[1]))]);
    i = j + 1;
  }
}
function selepasTulis_(jenis) {
  SpreadsheetApp.flush();
  if (jenis === 'guru') { GURU_ = null; try { CacheService.getScriptCache().remove(WG_CACHE_GURU); } catch (e) {} }       // senarai log masuk dibaca semula
}

/** ADMIN: ubah rekod. nilai = {tajuk lajur: nilai baharu}; hanya sel yang berubah ditulis. */
function simpan(jenis, id, nilai) {
  wajibAdmin_('mengubah rekod');
  jenisTulis_(jenis);
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tetapan_(), tj = t[jenis], jd = jadual_(jenis), baris = barisIkutId_(jd, tj, id);
    if (!baris) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
    const asal = baris_(jd, baris), iNama = indeks_(jd, tj.peranan.nama);
    const sel = nilaiLajur_(jd, nilai).filter(x => x[1] !== ruang_(asal[x[0]]));
    if (sel.some(x => x[0] === iNama && !x[1])) throw new Error('Nama tidak boleh dikosongkan.');
    if (sel.length) { tulisSel_(jd, baris, sel); selepasTulis_(jenis); }
    const nama = sel.filter(x => x[0] === iNama).map(x => x[1])[0] || ruang_(asal[iNama]);
    return { ok: true, berubah: sel.length, id: baris + '|' + nama, nama };
  } finally {
    kunci.releaseLock();
  }
}

/** ADMIN: tambah rekod baharu di hujung tab. nilai = {tajuk lajur: nilai}; nama wajib. */
function tambah(jenis, nilai) {
  wajibAdmin_('menambah rekod');
  jenisTulis_(jenis);
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tetapan_(), tj = t[jenis], jd = jadual_(jenis), iNama = indeks_(jd, tj.peranan.nama);
    const sel = nilaiLajur_(jd, nilai).filter(x => x[1] !== '');
    const nama = (sel.filter(x => x[0] === iNama)[0] || [0, ''])[1];
    if (iNama < 0 || !nama) throw new Error('Isi nama.');
    if (jenis === 'guru' && lajur_(jd, iNama).some(x => kecil_(x) === kecil_(nama))) throw new Error('Guru bernama ' + nama + ' sudah ada dalam senarai.');
    const baris = jd.sh.getLastRow() + 1;
    tulisSel_(jd, baris, sel);
    selepasTulis_(jenis);
    return { ok: true, id: baris + '|' + nama, nama };
  } finally {
    kunci.releaseLock();
  }
}

/** ADMIN: padam rekod. Baris disalin ke tab WG_TAB_DIPADAM (masa, emel admin, tab asal, nama, data JSON) sebelum dibuang. */
function padam(jenis, id) {
  const saya = wajibAdmin_('memadam rekod');
  jenisTulis_(jenis);
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tetapan_(), tj = t[jenis], jd = jadual_(jenis), baris = barisIkutId_(jd, tj, id);
    if (!baris) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
    const ss = ss_();
    let arkib = ss.getSheetByName(WG_TAB_DIPADAM);
    if (!arkib) { const lama = ss.getSheetByName(WG_TAB_DIPADAM_LAMA); if (lama) { lama.setName(WG_TAB_DIPADAM); arkib = lama; } }
    if (!arkib) {
      arkib = ss.insertSheet(WG_TAB_DIPADAM);
      arkib.getRange(1, 1, 1, 5).setValues([['Dipadam pada', 'Dipadam oleh', 'Tab asal', 'Rekod', 'Data (JSON: tajuk lajur → nilai)']]).setFontWeight('bold');
      arkib.setFrozenRows(1);
    }
    // satu sel JSON, bukan lajur asal: tab arkib tidak akan dikesan sebagai senarai murid / guru oleh app lain
    const asal = baris_(jd, baris), nama = ruang_(asal[indeks_(jd, tj.peranan.nama)]), data = {};
    jd.tajuk.forEach((h, i) => { if (h && asal[i] !== '') data[h] = asal[i]; });
    arkib.getRange(arkib.getLastRow() + 1, 1, 1, 5).setValues([[masaKini_(), saya.emel, WG_TAB[jenis], nilaiSel_(nama), "'" + JSON.stringify(data).slice(0, 45000)]]);
    jd.sh.deleteRow(baris);
    selepasTulis_(jenis);
    return { ok: true, nama };
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ API: kemas kini gambar (admin MyKUSESS) ============================ */

/** Tambah satu fail ke dalam peta fail yang dicache, supaya gambar baharu dijumpai tanpa membaca semula semua folder. */
function petaTambah_(folder, namaFail, idFail) {
  const sedia = cacheBesarAmbil_('wg_fail_v1');
  if (!sedia) return;
  try {
    const j = JSON.parse(sedia);
    if (j.folder !== folder.join(',')) return;
    const k = kunciFail_(namaFail);
    if (j.peta[k] === undefined) j.bil++;
    j.peta[k] = idFail;
    cacheBesarLetak_('wg_fail_v1', JSON.stringify(j), 21600);
  } catch (e) {}
}

/**
 * Folder Drive dan awalan laluan untuk gambar baharu. AppSheet menulis lajur gambar sebagai "<nama folder>/<nama fail>"
 * (cth "Users_Images/…jpg"), jadi awalan sedia ada (baris ini, selainnya baris lain) menentukan folder: folder gambar
 * yang NAMANYA sama dengan awalan itu. Tiada awalan / tiada folder senama → WG_FOLDER_SIMPAN[jenis] dan nama foldernya.
 * → {folder (objek DriveApp), dir}
 */
function sasaranGambar_(jenis, t, jd, iGambar, nilaiSemasa) {
  const awalan = v => { const m = /^([^\/\\]+)[\/\\][^\/\\]+$/.exec(ruang_(v)); return m ? ruang_(m[1]) : ''; };
  let dir = awalan(nilaiSemasa);
  if (!dir) { const semua = lajur_(jd, iGambar); for (let i = 0; i < semua.length && !dir; i++) dir = awalan(semua[i]); }
  const buka = {};
  const folder = id => { if (buka[id] === undefined) { try { buka[id] = DriveApp.getFolderById(id); } catch (e) { buka[id] = null; } } return buka[id]; };
  let id = dir ? t.folder.filter(f => folder(f) && kecil_(folder(f).getName()) === kecil_(dir))[0] || '' : '';
  if (!id) {
    id = t.folder.indexOf(WG_FOLDER_SIMPAN[jenis]) >= 0 ? WG_FOLDER_SIMPAN[jenis] : t.folder[0];
    if (!folder(id)) throw new Error('Folder gambar ' + WG_LABEL[jenis] + ' tidak dapat dibuka. Semak folder gambar dalam tab Admin dan kebenaran akaun yang deploy.');
    dir = ruang_(folder(id).getName());
  }
  return { folder: folder(id), dir };
}

/**
 * ADMIN: gambar baharu untuk seorang guru / murid. g = {data: JPEG base64 (antara muka sudah mengecilkannya)}.
 * Fail disimpan dalam folder gambar yang berkenaan dengan nama cara AppSheet "<emel atau nama>.<lajur>.<HHmmss>.jpg",
 * kemudian lajur gambar baris itu ditulis "<nama folder>/<nama fail>". Fail lama TIDAK dipadam.
 */
function simpanGambar(jenis, id, g) {
  wajibAdmin_('mengemas kini gambar');
  jenisTulis_(jenis);
  const b64 = String((g && g.data) || '').replace(/^data:image\/jpeg;base64,/, '').replace(/\s+/g, '');
  if (!b64) throw new Error('Tiada gambar diterima.');
  if (b64.length > WG_MAKS_GAMBAR_B64) throw new Error('Gambar terlalu besar. Cuba ambil semula atau pilih gambar lain.');
  let bait = null;
  try { bait = Utilities.base64Decode(b64); } catch (e) {}
  if (!bait || bait.length < 100 || (bait[0] & 255) !== 0xFF || (bait[1] & 255) !== 0xD8 || (bait[2] & 255) !== 0xFF) throw new Error('Gambar tidak sah (mesti JPEG).');
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tetapan_(), tj = t[jenis], jd = jadual_(jenis), baris = barisIkutId_(jd, tj, id);
    if (!baris) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
    const iGambar = indeks_(jd, tj.peranan.gambar);
    if (iGambar < 0) throw new Error('Lajur gambar belum ditetapkan untuk tab ' + WG_TAB[jenis] + ' (tab Admin → Peranan lajur).');
    const r = baris_(jd, baris), nama = ruang_(r[indeks_(jd, tj.peranan.nama)]), iEmel = indeks_(jd, tj.peranan.emel);
    const s = sasaranGambar_(jenis, t, jd, iGambar, r[iGambar]);
    const asas = ((iEmel >= 0 && emelDalam_(r[iEmel])[0]) || nama).replace(/[^A-Za-z0-9@._-]+/g, '_').slice(0, 80);
    const lajur = jd.tajuk[iGambar].replace(/[^A-Za-z0-9_-]+/g, '') || 'Gambar';
    let namaFail = asas + '.' + lajur + '.' + Utilities.formatDate(new Date(), WG_TZ, 'HHmmss') + '.jpg';
    for (let n = 2; s.folder.getFilesByName(namaFail).hasNext() && n < 50; n++) namaFail = namaFail.replace(/(-\d+)?\.jpg$/, '-' + n + '.jpg');
    const fail = s.folder.createFile(Utilities.newBlob(bait, 'image/jpeg', namaFail));
    const nilai = s.dir + '/' + namaFail;
    try { tulisSel_(jd, baris, [[iGambar, nilai]]); selepasTulis_(jenis); }
    catch (e) { try { fail.setTrashed(true); } catch (e2) {} throw e; }     // rekod gagal ditulis: jangan tinggalkan fail yatim
    petaTambah_(t.folder, namaFail, fail.getId());
    return { ok: true, id: baris + '|' + nama, nama, nilai, folder: s.dir };
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ Ujian (Run dari editor — juga meminta kebenaran) ============================ */

function wargaUji() {
  Logger.log('Sheet: %s', ss_().getName());
  const cache = CacheService.getScriptCache();
  cache.remove('wg_fail_v1');
  const t = tetapan_();
  Object.keys(WG_TAB).forEach(j => {
    if (t[j].ralat) { Logger.log('Tab %s: RALAT %s', WG_TAB[j], t[j].ralat); return; }
    const jd = jadual_(j);
    Logger.log('Tab %s: %s baris data (tajuk pada baris %s) | %s lajur: %s', WG_TAB[j], jd.n, jd.mula - 1, t[j].tajuk.length, t[j].tajuk.join(' | '));
    Logger.log('  peranan: %s | disorok daripada guru: %s | tidak dipaparkan kepada sesiapa: %s', JSON.stringify(t[j].peranan),
      t[j].sorok.length ? t[j].sorok.join(', ') : 'tiada', t[j].buang.length ? t[j].buang.join(', ') : 'tiada');
  });
  Logger.log('Tetapan: %s', t.auto ? 'automatik (belum disimpan admin)' : 'disimpan ' + t.dikemasKini);
  if (!t.murid.ralat) {
    const jm = jadual_('murid');
    Logger.log('Eksport senarai kelas (tab %s): %s', WG_TAB.murid, WG_EKSPORT.map(m => {
      const i = indeks_(jm, t.murid.peranan[m[0]]), h = i < 0 ? '' : jm.tajuk[i];
      return m[1] + ' = ' + (!h ? 'TIADA LAJUR (tetapkan dalam Admin → Peranan lajur)' : '"' + h + '"' +
        (t.murid.buang.some(x => kecil_(x) === kecil_(h)) ? ' (tidak dipaparkan: tidak dieksport)' : t.murid.sorok.some(x => kecil_(x) === kecil_(h)) ? ' (admin sahaja)' : ''));
    }).join(' | '));
  }
  // senarai log masuk guru: dibaca semula daripada UsersGuru (cache diganti), kemudian cache itu disemak
  const g0 = Date.now(), g = guru_(true), g1 = Date.now();
  const teksGuru = JSON.stringify(g), dariCache = cacheAmbil_(WG_CACHE_GURU), g2 = Date.now();
  Logger.log('Cache senarai guru: %s aksara (%s bait) dalam %s keping | tersimpan dan dibaca semula: %s | baca UsersGuru %s ms, baca cache %s ms',
    teksGuru.length, Utilities.newBlob(teksGuru).getBytes().length, kepingCache_(teksGuru).length,
    dariCache === teksGuru ? 'YA' : 'TIDAK (UsersGuru akan dibaca pada setiap panggilan: maklumkan pembangun)', g1 - g0, g2 - g1);
  Logger.log('Guru yang boleh log masuk: %s orang%s', g.baris.length, g.ralat ? ' | RALAT: ' + g.ralat : '');
  if (!t.guru.ralat) {
    try {
      const s = sorokGuru_(), semua = senaraiGuru_(t, true).rekod, ds = semua.filter(r => r.sorok);
      Logger.log('Guru yang disorok daripada senarai: %s daripada %s | perkataan: %s%s | disorok secara individu: %s nama', ds.length, semua.length,
        s.kata.length ? s.kata.join(', ') : 'tiada', s.lalai ? ' (lalai, belum disimpan admin)' : '', s.nama.length);
      ds.forEach(r => Logger.log('  disorok (%s): %s', r.sorok === 'nama' ? 'individu' : 'perkataan', r.id.slice(r.id.indexOf('|') + 1)));
    } catch (e) { Logger.log('Guru yang disorok: RALAT %s', e.message); }
  }
  WG_ADMIN_EMEL.forEach(e => { const x = guruIkutEmel_(g, e); Logger.log('Admin %s → %s', e, x ? 'guru "' + x.nama + '"' : 'TIADA pada mana-mana baris UsersGuru'); });
  const pf = petaFail_(t.folder), namaFail = Object.keys(pf.peta);
  Logger.log('Folder gambar: %s fail gambar (cara: %s)%s | contoh nama fail: %s', pf.bil, pf.cara || '-', pf.ralat ? ' | RALAT: ' + pf.ralat : '', namaFail.slice(0, 5).join(', '));
  t.folder.forEach(id => {
    let nama = '?';
    try { nama = DriveApp.getFolderById(id).getName(); } catch (e) { nama = 'TIDAK DAPAT DIBUKA'; }
    Logger.log('  folder %s "%s": %s', id, nama, typeof pf.setiap[id] === 'number' ? pf.setiap[id] + ' fail gambar' : pf.setiap[id] || 'tidak dibaca');
  });
  ['murid', 'guru'].forEach(j => {
    if (t[j].ralat) return;
    const jd = jadual_(j), iG = indeks_(jd, t[j].peranan.gambar);
    if (iG < 0) { Logger.log('Gambar baharu %s: tiada lajur gambar (kemas kini gambar tidak tersedia)', WG_LABEL[j]); return; }
    try { const s = sasaranGambar_(j, t, jd, iG, ''); Logger.log('Gambar baharu %s → folder "%s", lajur "%s" ditulis "%s/<nama fail>"', WG_LABEL[j], s.folder.getName(), jd.tajuk[iG], s.dir); }
    catch (e) { Logger.log('Gambar baharu %s: RALAT %s', WG_LABEL[j], e.message); }
  });
  ['murid', 'guru'].forEach(j => {
    if (t[j].ralat) return;
    const jd = jadual_(j), tj = t[j], ambil = Math.min(60, jd.n);
    const lajur = ['gambar', 'emel', 'kp', 'nama'].map(p => indeks_(jd, tj.peranan[p])).filter((i, n, a) => i >= 0 && a.indexOf(i) === n);
    const data = lajur.map(i => lajur_(jd, i));
    let jumpa = 0, contoh = '';
    for (let n = 0; n < ambil; n++) { const f = failRekod_(pf.peta, data.map(d => d[n])); if (f) { jumpa++; contoh = contoh || f; } }
    Logger.log('Gambar %s: %s daripada %s baris pertama dipadankan dengan fail%s', WG_LABEL[j], jumpa, ambil,
      indeks_(jd, tj.peranan.gambar) >= 0 ? ' | contoh nilai lajur gambar: ' + data[0].filter(String).slice(0, 2).join(' ; ') : ' | tiada lajur gambar: dipadankan melalui emel / No. KP / nama');
    if (contoh) { const l = lakaran_([contoh], WG_SAIZ.kecil)[contoh]; Logger.log('  lakaran contoh: %s', l ? 'OK (' + l.length + ' aksara)' : 'GAGAL dijana'); }
  });
  if (!t.murid.ralat && !t.apdm.ralat) {
    const jm = jadual_('murid'), ja = jadual_('apdm');
    const kp = WG_POLA.kp.some(p => p.test(kecil_(t.murid.peranan.kunci))) && WG_POLA.kp.some(p => p.test(kecil_(t.apdm.peranan.kunci)));
    const set = {};
    lajur_(ja, indeks_(ja, t.apdm.peranan.kunci)).forEach(x => { const k = kunciPadan_(x, kp); if (k) set[k] = 1; });
    const km = lajur_(jm, indeks_(jm, t.murid.peranan.kunci)).map(x => kunciPadan_(x, kp)).filter(String);
    Logger.log('Padanan APDM: Users."%s" ↔ APDM."%s" (%s) | %s daripada %s murid ada rekod APDM', t.murid.peranan.kunci, t.apdm.peranan.kunci, kp ? 'No. KP' : 'nama',
      km.filter(k => set[k]).length, km.length);
  }
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + WG_FIREBASE_API_KEY, {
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
  if (!SESI_ || !SESI_.email || !(adminTetap_(SESI_.email))) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'warga', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
