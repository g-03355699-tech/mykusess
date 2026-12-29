/**
 * e-Booking MyKUSESS — API tempahan bilik khas (Apps Script Web App)
 *
 * Antara muka e-Booking dihoskan di Firebase (https://mykusess.web.app/ebooking/) dan guru log masuk dengan
 * akaun Google melalui Firebase Authentication (projek "mykusess"). Skrip ini ialah API JSON nipis ke:
 *   - Rekod:  Google Sheet EB_SPREADSHEET_ID, tab "DataBooking" (lajur sama seperti app AppSheet sedia ada:
 *             KeyID, TimeStamp, Nama, Bilik, Tarikh, Masa Mula, Masa Tamat, Tingkatan, Kelas, Subjek, Tujuan, Nota,
 *             Durasi Penggunaan, Emel). Lajur dipadankan ikut TAJUK; tiada lajur ditambah dan tab tidak dicipta.
 *   - Guru:   tab UsersGuru dalam sheet yang sama.
 *
 * AKSES — setiap panggilan mesti membawa token ID Firebase yang disahkan dengan Google (accounts:lookup).
 *   - Emel log masuk dicari pada SEMUA lajur tab UsersGuru; nama pada baris yang sepadan ialah nama penempah.
 *   - Hanya emel dalam tab UsersGuru (atau admin MyKUSESS dalam EB_ADMIN_EMEL) boleh menggunakan e-Booking.
 *   - Guru: menempah untuk diri sendiri; mengubah dan memadam tempahan SENDIRI sahaja.
 *   - Admin MyKUSESS: menempah bagi pihak mana-mana guru, mengubah dan memadam MANA-MANA tempahan, dan mengubah
 *     tetapan (senarai bilik, pilihan borang, had tempoh, had hari awal).
 *
 * PERATURAN TEMPAHAN (dikuatkuasakan di sini, bukan di antara muka)
 *   - Bertindih: bilik yang sama, tarikh yang sama dan masa yang bertindih ditolak untuk SEMUA pengguna.
 *   - Tempoh: satu tempahan tidak melebihi `maksMinit` (lalai 120 minit) — kecuali admin.
 *   - Hari awal: guru hanya boleh menempah untuk hari ini hingga `hariAwal` hari akan datang (lalai 2 hari kalendar)
 *     — kecuali admin.
 *
 * KELAJUAN — hanya rekod dalam tempoh yang diminta dibaca penuh: lajur Nama, Bilik & Tarikh dibaca dahulu untuk
 * mencari baris yang berkenaan, kemudian baris itu sahaja dibaca. Senarai tempoh lalai dihantar bersama muatAwal.
 *
 * MASA — lajur Masa Mula / Masa Tamat dibaca daripada teks yang DIPAPARKAN dalam Sheet ("7:30:00 AM", "07:30",
 * "7:30 PG"), jadi zon masa Sheet tidak menjejaskan bacaan. Masa ditulis sebagai teks "HH:mm:ss".
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh EDIT Sheet ini.
 */

const VERSI = '1.2.2';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const EB_SPREADSHEET_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const EB_TAB = 'DataBooking';
const EB_TAB_GID = 1410450245;
/** Baris yang dipadam disalin ke tab ini (dengan masa dan emel pemadam) sebelum dibuang daripada DataBooking. */
const EB_TAB_DIPADAM = 'DataBooking Dipadam';

const EB_GURU_TAB = 'UsersGuru';
const EB_GURU_TAB_GID = 92582127;

const EB_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const EB_URL = 'https://mykusess.web.app/ebooking/';

const EB_FIREBASE_PROJECT = 'mykusess';
const EB_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';

const EB_TZ = 'Asia/Kuala_Lumpur';
const EB_MAKS_JULAT = 400;          // hari: tempoh paling panjang bagi satu bacaan senarai

/** Lajur tab DataBooking: [kunci, tajuk lajur dalam Sheet, pola pengesanan jika tajuk sedikit berbeza]. */
const EB_LAJUR = [
  ['keyId', 'KeyID', /^(key ?id|id)$/],
  ['masa', 'TimeStamp', /^(time ?stamp|cap masa)$/],
  ['nama', 'Nama', /^nama( guru)?$/],
  ['bilik', 'Bilik', /^(bilik|lokasi)/],
  ['tarikh', 'Tarikh', /^tarikh/],
  ['mula', 'Masa Mula', /^masa mula|^mula/],
  ['tamat', 'Masa Tamat', /^masa (tamat|akhir)|^tamat/],
  ['tingkatan', 'Tingkatan', /^tingkatan/],
  ['kelas', 'Kelas', /^kelas/],
  ['subjek', 'Subjek', /^(subjek|mata pelajaran)/],
  ['tujuan', 'Tujuan', /^tujuan/],
  ['nota', 'Nota', /^nota/],
  ['durasi', 'Durasi Penggunaan', /^durasi/],
  ['emel', 'Emel', /^(alamat )?e-?(mel|mail)\b/]
];
/** Tanpa lajur ini tempahan tidak dapat dibaca atau ditulis. Lajur lain ditulis hanya jika wujud dalam tab. */
const EB_LAJUR_WAJIB = ['nama', 'bilik', 'tarikh', 'mula', 'tamat'];

/**
 * Tetapan lalai. Admin MyKUSESS boleh mengubahnya dalam tab Admin (disimpan dalam Script Properties).
 * Selagi admin belum menyimpan tetapan, senarai bilik dan pilihan digabungkan dengan nilai sebenar dalam DataBooking
 * (lihat tetapan_), supaya ejaan sama tepat dengan rekod AppSheet sedia ada.
 */
const EB_TETAPAN_LALAI = {
  maksMinit: 120,
  hariAwal: 2,
  tempoh: 'minggu',
  bilik: ['MAKMAL BESTARI (C)', 'BILIK KULIAH', 'BILIK BAHASA', 'PUSAT MEDIA', 'BILIK ABAD 21', 'HALL OF FAME', 'BILIK MATEMATIK',
    'BALAI BAHAGIA', 'DEWAN PRIMA', 'SERI BAYU', 'GRAHA PUSTAKA', 'SURAU', 'MAKMAL SAINS 2'].map(n => ({ nama: n, aktif: true })),
  pilihan: {
    tingkatan: ['1', '2', '3', '4', '5', 'TK'],
    kelas: ['BERLIAN', 'DELIMA', 'INTAN', 'MUTIARA', 'NILAM', 'TANPA KELAS'],
    subjek: ['BAHASA MELAYU', 'BAHASA INGGERIS', 'MATEMATIK', 'MATEMATIK TAMBAHAN', 'SAINS', 'FIZIK', 'KIMIA', 'BIOLOGI', 'SEJARAH',
      'GEOGRAFI', 'PENDIDIKAN ISLAM', 'PENDIDIKAN MORAL', 'BAHASA ARAB', 'ASAS SAINS KOMPUTER', 'SAINS KOMPUTER',
      'REKA BENTUK DAN TEKNOLOGI', 'PENDIDIKAN JASMANI DAN KESIHATAN', 'PENDIDIKAN SENI VISUAL', 'LAIN-LAIN'],
    tujuan: ['KELAS FORMAL PDPC', 'SELAIN KELAS']
  }
};
const EB_TEMPOH = ['hari', 'minggu', 'bulan'];
const EB_PILIHAN = ['tingkatan', 'kelas', 'subjek', 'tujuan'];
const EB_LABEL = { tingkatan: 'Tingkatan', kelas: 'Kelas', subjek: 'Subjek', tujuan: 'Tujuan' };
const EB_MAKS_PILIHAN = 80;
/** Subjek yang ditambah ke dalam senarai (automatik atau yang disimpan sebelum v1.2.2) jika belum ada: Bahasa Cina ada dalam jadual 2027 tetapi tiada
 *  dalam rekod AppSheet (pengguna, 29 Dis 2026). Selepas admin menyimpan tetapan (`subjekTambah: 1`), senarai admin dihormati sepenuhnya. */
const EB_SUBJEK_TAMBAH = 'BAHASA CINA';
function denganSubjekTambah_(senarai) {
  return senarai.some(s => /^(bahasa (cina|mandarin)|mandarin)$/i.test(s) || (/[\u4e00-\u9fff]/.test(s) && !/日本/.test(s))) ? senarai : senarai.concat([EB_SUBJEK_TAMBAH]);
}
/**
 * Medan yang boleh membawa LEBIH DARIPADA SATU pilihan (EnumList dalam AppSheet). Dalam Sheet nilainya dipisah koma,
 * cth "BERLIAN , INTAN". Senarai pilihan hanya mengandungi pilihan asas; gabungan tidak disenaraikan.
 */
const EB_BERBILANG = ['kelas'];
const EB_PEMISAH = ' , ';

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let SS_ = null;
let GURU_ = null;          // senarai guru: dibaca (cache / Sheet) sekali sahaja bagi setiap panggilan
let TETAPAN_ = null;       // tetapan: dibaca sekali sahaja bagi setiap panggilan

/* Cache skrip (CacheService): paling lama 6 jam bagi setiap nilai, dan 100 KB bagi setiap kunci. Sama seperti e-Relief v1.8.6. */
const EB_CACHE_GURU = 'eb_guru_v2';
const EB_CACHE_GURU_SAAT = 21600;        // senarai guru (tab UsersGuru): 6 jam
const EB_CACHE_GURU_SEMAK_MS = 60000;    // emel tidak dikenali / admin menekan Muat semula: UsersGuru dibaca semula, paling kerap sekali seminit
const EB_CACHE_TOKEN_SAAT = 3600;        // token ID Firebase: hingga tamat tempohnya (paling lama sejam)
const EB_CACHE_ZON = 'eb_zon_v1';
const EB_CACHE_ZON_SAAT = 21600;         // zon masa & lokaliti Sheet: 6 jam
const EB_CACHE_KUNCI_SAAT = 21600;       // lajur kunci UsersGuru (Ref AppSheet): 6 jam
const EB_CACHE_KEPING = 30000;           // aksara bagi setiap keping cache: ≤ 90 KB walaupun setiap aksara 3 bait

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const EB_API = { statistik, muatAwal, senarai, rekodSaya, analisis, tempah, kemaskini, padam, simpanTetapan };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; TAB_ = null; ZON_ = null; SESI_ = null; GURU_ = null; TETAPAN_ = null;     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(EB_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = EB_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'e-Booking MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(EB_SPREADSHEET_ID);
  return SS_;
}

/* ============================ Pengesahan token Firebase ============================ */

function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}

/* ============================ Cache skrip (nilai besar dipecah) ============================ */

/** Pecah teks kepada keping ≤ EB_CACHE_KEPING aksara (pasangan pengganti UTF-16 tidak dipisahkan). */
function kepingCache_(teks) {
  const keping = [];
  let i = 0;
  while (i < teks.length) {
    let j = Math.min(teks.length, i + EB_CACHE_KEPING);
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
 * (accounts:lookup); jika kunci API disekat, Firestore REST digunakan sebagai sandaran. Dicache hingga token itu tamat
 * tempoh (paling lama sejam), jadi akaun yang dinyahaktifkan dalam Firebase masih diterima sehingga tokennya tamat.
 */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'eb_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== EB_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + EB_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + EB_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + EB_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = kecil_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(EB_CACHE_TOKEN_SAAT, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Guru (tab UsersGuru) & akses ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function adminTetap_(emel) { return EB_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }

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
 */
function guru_(segar) {
  if (GURU_ && !segar) return GURU_;
  let lama = GURU_;
  if (!lama) {
    const simpan = cacheAmbil_(EB_CACHE_GURU);
    if (simpan) { try { const c = JSON.parse(simpan); if (c && Array.isArray(c.baris) && c.petaEmel) lama = c; } catch (e) {} }
  }
  if (lama && !segar) { GURU_ = lama; return lama; }
  const kini = Date.now();
  const out = { baris: [], nama: [], emel: [], petaEmel: {}, lajurNama: -1, ralat: '', dibaca: kini, disemak: kini };
  try {
    const ss = ss_();
    let sh = ss.getSheetByName(EB_GURU_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === EB_GURU_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + EB_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; out.lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + EB_GURU_TAB + '.');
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
    const baki = Math.floor(EB_CACHE_GURU_SAAT - (kini - (lama.dibaca || kini)) / 1000);
    cacheSimpan_(EB_CACHE_GURU, JSON.stringify(lama), Math.max(60, Math.min(EB_CACHE_GURU_SAAT, baki)));
    GURU_ = lama;
    return lama;
  }
  cacheSimpan_(EB_CACHE_GURU, JSON.stringify(out), out.ralat ? 120 : EB_CACHE_GURU_SAAT);
  GURU_ = out;
  return out;
}

/** Sudah lebih seminit sejak UsersGuru kali terakhir dibaca (atau cuba dibaca)? */
function guruBasi_(g) { return Date.now() - (g.disemak || g.dibaca || 0) >= EB_CACHE_GURU_SEMAK_MS; }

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
 * Guru bagi emel log masuk → {g, saya}. Emel yang tiada dalam salinan cache (cth guru yang baru ditambah ke UsersGuru):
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
      : guruPindah_(g, emel) ? 'TIADA_AKSES: Akaun ' + emel + ' bertanda TPS (telah pindah sekolah) dalam senarai guru ' + NAMA_SEKOLAH + ', jadi akses ke e-Booking sudah ditamatkan. Jika ini silap, hubungi admin MyKUSESS.'
      : 'TIADA_AKSES: Akaun ' + emel + ' tiada dalam senarai guru ' + NAMA_SEKOLAH + '. e-Booking hanya untuk guru sekolah ini.');
  }
  return { emel, nama: saya ? saya.nama : (SESI_.nama || emel), admin, guru: saya };
}

/* ============================ Tarikh & masa (waktu Malaysia) ============================ */

function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), EB_TZ, 'yyyy-MM-dd HH:mm:ss'); }
/**
 * Zon masa & lokaliti Sheet → {tz, bulanDahulu, segar}. Kedua-duanya tetapan Sheet yang hampir tidak pernah berubah:
 * dicache 6 jam dan diambil sekali bagi setiap panggilan. `segar` = mesti dibaca daripada Sheet dalam panggilan ini
 * (digunakan sebelum menulis tarikh, supaya zon masa yang baru ditukar tidak menghasilkan masa yang salah).
 */
let ZON_ = null;
function zon_(segar) {
  if (ZON_ && (!segar || ZON_.segar)) return ZON_;
  const cache = CacheService.getScriptCache();
  if (!segar) {
    try {
      const c = JSON.parse(cache.get(EB_CACHE_ZON) || 'null');
      if (c && typeof c.tz === 'string' && c.tz) { ZON_ = { tz: c.tz, bulanDahulu: c.bulanDahulu === true, segar: false }; return ZON_; }
    } catch (e) {}
  }
  let tz = EB_TZ, bulanDahulu = false, lengkap = true;
  try { tz = ss_().getSpreadsheetTimeZone() || EB_TZ; } catch (e) { lengkap = false; }
  try { bulanDahulu = /^en_(US|PH|CA)?$|^en$/i.test(String(ss_().getSpreadsheetLocale() || '')); } catch (e) { lengkap = false; }
  ZON_ = { tz, bulanDahulu, segar: true };
  if (lengkap) { try { cache.put(EB_CACHE_ZON, JSON.stringify({ tz, bulanDahulu }), EB_CACHE_ZON_SAAT); } catch (e) {} }
  return ZON_;
}
function tzSheet_(segar) { return zon_(segar).tz; }
/** Lokaliti Sheet menentukan sama ada teks "1/2/2026" bermaksud bulan/hari (en_US) atau hari/bulan. */
function bulanDahulu_() { return zon_().bulanDahulu; }
/** Zon masa tetap UTC+8 (tiada waktu jimat siang): tarikh boleh dikira terus tanpa Utilities.formatDate. */
const ZON_UTC8 = { 'Asia/Kuala_Lumpur': 1, 'Asia/Kuching': 1, 'Asia/Singapore': 1 };
function tarikhSah_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function tambahHari_(s, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
  return d.getUTCFullYear() + '-' + dua_(d.getUTCMonth() + 1) + '-' + dua_(d.getUTCDate());
}
function bezaHari_(a, b) {
  const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a), y = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b);
  return Math.round((Date.UTC(+y[1], +y[2] - 1, +y[3]) - Date.UTC(+x[1], +x[2] - 1, +x[3])) / 86400000);
}

/**
 * Nilai sel tarikh/masa → teks "yyyy-MM-dd HH:mm:ss" (waktu seperti yang dipaparkan dalam Sheet).
 * Sel boleh berupa Date (sel tarikh sebenar) atau teks yang ditulis oleh AppSheet / Google Forms.
 */
function teksMasa_(v) {
  if (v instanceof Date) {
    if (isNaN(v)) return '';
    if (!ZON_UTC8[tzSheet_()]) return Utilities.formatDate(v, tzSheet_(), 'yyyy-MM-dd HH:mm:ss');
    const d = new Date(v.getTime() + 8 * 3600000);
    return d.getUTCFullYear() + '-' + dua_(d.getUTCMonth() + 1) + '-' + dua_(d.getUTCDate()) + ' ' + dua_(d.getUTCHours()) + ':' + dua_(d.getUTCMinutes()) + ':' + dua_(d.getUTCSeconds());
  }
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (m) return m[1] + '-' + dua_(m[2]) + '-' + dua_(m[3]) + ' ' + dua_(m[4] || 0) + ':' + dua_(m[5] || 0) + ':' + dua_(m[6] || 0);
  m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp])?[Mm]?)?/.exec(s);
  if (!m) return '';
  let a = +m[1], b = +m[2], hari, bulan;
  if (a > 12) { hari = a; bulan = b; } else if (b > 12) { bulan = a; hari = b; } else if (bulanDahulu_()) { bulan = a; hari = b; } else { hari = a; bulan = b; }
  let jam = +(m[4] || 0);
  if (m[7]) { const pm = /p/i.test(m[7]); if (pm && jam < 12) jam += 12; if (!pm && jam === 12) jam = 0; }
  const t = m[3] + '-' + dua_(bulan) + '-' + dua_(hari);
  return tarikhSah_(t) ? t + ' ' + dua_(jam) + ':' + dua_(m[5] || 0) + ':' + dua_(m[6] || 0) : '';
}
function teksTarikh_(v) { return teksMasa_(v).slice(0, 10); }

/** Teks waktu Malaysia → Date yang dipaparkan dengan waktu yang sama dalam Sheet (walaupun zon Sheet berbeza). */
function keSel_(teks) { return Utilities.parseDate(teks, tzSheet_(true), 'yyyy-MM-dd HH:mm:ss'); }

/** Minit dari tengah malam → "HH:mm". */
function jamMinit_(m) { return dua_(Math.floor(m / 60)) + ':' + dua_(m % 60); }
/** "HH:mm" yang dihantar oleh antara muka → minit dari tengah malam, atau null. */
function minitBorang_(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v == null ? '' : v).trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}
/**
 * Sel masa → minit dari tengah malam, atau null jika tidak dapat dibaca.
 * `papar` ialah teks yang dipaparkan dalam Sheet ("7:30:00 AM", "07:30", "7:30 PG", "12/30/1899 13:00:00");
 * `nilai` (Date / pecahan hari) hanya digunakan jika teks paparan tidak mengandungi masa.
 */
function minitSel_(nilai, papar) {
  const m = /(\d{1,2}):(\d{2})(?::\d{2})?\s*(a\.?m\.?|p\.?m\.?|pg|ptg|pagi|petang|malam)?/i.exec(String(papar == null ? '' : papar));
  if (m) {
    let j = +m[1];
    const mi = +m[2], tanda = kecil_(m[3]).replace(/\./g, '');
    if (tanda) {
      const pm = tanda === 'pm' || tanda === 'ptg' || tanda === 'petang' || tanda === 'malam';
      if (pm && j < 12) j += 12;
      if (!pm && j === 12) j = 0;
    }
    return j > 23 || mi > 59 ? null : j * 60 + mi;
  }
  if (nilai instanceof Date && !isNaN(nilai)) {
    const t = Utilities.formatDate(nilai, tzSheet_(), 'HH:mm').split(':');
    return +t[0] * 60 + +t[1];
  }
  if (typeof nilai === 'number' && nilai >= 0 && nilai < 1) return Math.round(nilai * 1440);
  return null;
}
/** Tempoh dalam minit → "2 jam", "1 jam 30 minit", "45 minit". */
function tempohTeks_(minit) {
  const j = Math.floor(minit / 60), m = minit % 60;
  return (j ? j + ' jam' : '') + (j && m ? ' ' : '') + (m || !j ? m + ' minit' : '');
}
const EB_BLN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
/** "2026-11-30" → "30 Nov 2026". */
function tarikhPapar_(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? +m[3] + ' ' + EB_BLN[+m[2] - 1] + ' ' + m[1] : String(s); }

/* ============================ Tab DataBooking ============================ */

let TAB_ = null;

/**
 * Tab rekod + peta lajur {kunci: indeks}. Tab ini dikongsi dengan AppSheet: ia TIDAK dicipta dan tiada lajur
 * ditambah. Jika tab atau lajur wajib tiada, ralat yang jelas dipulangkan.
 */
function tabRekod_() {
  if (TAB_) return TAB_;
  const ss = ss_();
  let sh = ss.getSheetByName(EB_TAB);
  if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === EB_TAB_GID) || null;
  if (!sh) throw new Error('Tab "' + EB_TAB + '" tidak dijumpai dalam Google Sheet. Hubungi admin MyKUSESS.');
  const lebar = Math.max(1, sh.getLastColumn());
  const tajuk = sh.getRange(1, 1, 1, lebar).getValues()[0].map(ruang_), kepala = tajuk.map(kecil_);
  const peta = {};
  EB_LAJUR.forEach(l => { const i = kepala.indexOf(kecil_(l[1])); if (i >= 0) peta[l[0]] = i; });
  EB_LAJUR.forEach(l => {
    if (peta[l[0]] !== undefined) return;
    const diguna = Object.keys(peta).map(k => peta[k]);
    const i = kepala.findIndex((h, n) => h && diguna.indexOf(n) < 0 && l[2].test(h));
    if (i >= 0) peta[l[0]] = i;
  });
  const tiada = EB_LAJUR.filter(l => EB_LAJUR_WAJIB.indexOf(l[0]) >= 0 && peta[l[0]] === undefined).map(l => l[1]);
  if (tiada.length) throw new Error('Lajur ' + tiada.join(', ') + ' tidak dijumpai dalam tab ' + EB_TAB + '. Hubungi admin MyKUSESS.');
  TAB_ = { sh, peta, lebar, tajuk };
  return TAB_;
}

/** Bilangan baris data (tanpa baris tajuk). */
function bilBaris_(t) { return Math.max(0, t.sh.getLastRow() - 1); }

/**
 * Baca beberapa LAJUR sahaja bagi `bil` baris bermula dari baris `dari` → {kunci: [nilai…]}.
 * `papar` = true: teks seperti yang dipaparkan dalam Sheet (untuk masa dan pilihan); selainnya nilai sebenar.
 * Lajur yang berdekatan dibaca dalam satu panggilan; lajur yang tiada dalam tab → senarai kosong.
 */
function bacaLajur_(t, kunci, dari, bil, papar) {
  const out = {};
  kunci.forEach(k => { out[k] = new Array(Math.max(0, bil)).fill(''); });
  const ada = kunci.filter(k => t.peta[k] !== undefined);
  if (!ada.length || bil < 1) return out;
  const baca = rg => (papar ? rg.getDisplayValues() : rg.getValues());
  const idx = ada.map(k => t.peta[k]), kiri = Math.min.apply(null, idx), kanan = Math.max.apply(null, idx);
  if (kanan - kiri + 1 <= ada.length + 3) {
    const v = baca(t.sh.getRange(dari, kiri + 1, bil, kanan - kiri + 1));
    ada.forEach(k => { const c = t.peta[k] - kiri; for (let i = 0; i < bil; i++) out[k][i] = v[i][c]; });
  } else {
    ada.forEach(k => { const v = baca(t.sh.getRange(dari, t.peta[k] + 1, bil, 1)); for (let i = 0; i < bil; i++) out[k][i] = v[i][0]; });
  }
  return out;
}

/**
 * Langkah 1 — cari nombor baris yang tarikhnya dalam [dari, hingga] dengan membaca lajur Nama, Bilik dan Tarikh
 * SAHAJA. `tapis(nama, bilik)` (pilihan) menapis lagi. Pulangkan {baris: [menaik], tMin, tMaks} (tahun terawal/terakhir).
 */
function cariBaris_(t, dari, hingga, tapis) {
  const out = { baris: [], tMin: null, tMaks: null };
  const n = bilBaris_(t);
  if (n < 1) return out;
  const L = bacaLajur_(t, ['nama', 'bilik', 'tarikh'], 2, n);
  for (let i = 0; i < n; i++) {
    const tarikh = teksTarikh_(L.tarikh[i]);
    if (!tarikh) continue;
    const y = +tarikh.slice(0, 4);
    if (out.tMin === null || y < out.tMin) out.tMin = y;
    if (out.tMaks === null || y > out.tMaks) out.tMaks = y;
    if (tarikh < dari || tarikh > hingga) continue;
    if (tapis && !tapis(ruang_(L.nama[i]), ruang_(L.bilik[i]))) continue;
    out.baris.push(i + 2);
  }
  return out;
}

/**
 * Langkah 2 — baca baris penuh bagi nombor baris yang diberi sahaja (menaik) → {nomborBaris: {v: [nilai…], p: [teks…]}}.
 * Baris yang berdekatan dibaca dalam satu panggilan; jika terlalu berselerak, satu blok dari baris pertama ke terakhir.
 */
function bacaBaris_(t, baris) {
  const out = {};
  if (!baris.length) return out;
  let larian = [];
  baris.forEach(b => {
    const akhir = larian[larian.length - 1];
    if (akhir && b - akhir[1] <= 25) akhir[1] = b; else larian.push([b, b]);
  });
  if (larian.length > 6) larian = [[baris[0], baris[baris.length - 1]]];
  larian.forEach(x => {
    const rg = t.sh.getRange(x[0], 1, x[1] - x[0] + 1, t.lebar), v = rg.getValues(), p = rg.getDisplayValues();
    for (let i = 0; i < v.length; i++) out[x[0] + i] = { v: v[i], p: p[i] };
  });
  return out;
}

/** Satu baris Sheet → objek rekod mentah, atau null jika baris itu bukan tempahan (tiada nama / bilik / tarikh). */
function rekodBaris_(t, x, baris) {
  if (!x) return null;
  const nilai = k => (t.peta[k] === undefined ? '' : x.v[t.peta[k]]);
  const teks = k => (t.peta[k] === undefined ? '' : ruang_(x.p[t.peta[k]]));
  const tarikh = teksTarikh_(nilai('tarikh')), namaAsal = teks('nama'), bilik = teks('bilik');
  if (!tarikh || !namaAsal || !bilik) return null;
  return {
    baris, keyId: teks('keyId'), masa: teksMasa_(nilai('masa')), namaAsal, bilik, tarikh,
    mula: minitSel_(nilai('mula'), teks('mula')), tamat: minitSel_(nilai('tamat'), teks('tamat')),
    tingkatan: teks('tingkatan'), kelas: teks('kelas'), subjek: teks('subjek'), tujuan: teks('tujuan'),
    nota: String(nilai('nota') == null ? '' : nilai('nota')).trim()
  };
}

/** Masa rekod sah? (ada mula & tamat, dan tamat selepas mula) */
function masaSah_(r) { return r.mula !== null && r.tamat !== null && r.tamat > r.mula; }
/** Susunan: tarikh, kemudian masa mula, kemudian bilik. */
function susunJadual_(a, b) {
  if (a.tarikh !== b.tarikh) return a.tarikh < b.tarikh ? -1 : 1;
  const x = a.mula === null ? 9999 : a.mula, y = b.mula === null ? 9999 : b.mula;
  return x !== y ? x - y : a.bilik.localeCompare(b.bilik);
}

/** Tempahan dalam [dari, hingga] SAHAJA (baris lain tidak dibaca penuh). Pulangkan {rekod: [...], tMin, tMaks}. */
function bacaRekod_(dari, hingga, tapis) {
  const t = tabRekod_();
  const c = cariBaris_(t, dari, hingga, tapis);
  const mentah = bacaBaris_(t, c.baris), rekod = [];
  c.baris.forEach(b => {
    const r = rekodBaris_(t, mentah[b], b);
    if (r && r.tarikh >= dari && r.tarikh <= hingga) rekod.push(r);
  });
  return { rekod: rekod.sort(susunJadual_), tMin: c.tMin, tMaks: c.tMaks };
}

/** Kunci rekod: KeyID (kunci AppSheet); jika lajur itu tiada / kosong, cap masa. */
function kunciRekod_(r) { return r.keyId || r.masa; }

/** Satu rekod mengikut id "kunci|baris": baris itu dibaca terus; jika baris sudah beralih, dicari melalui lajur kunci. */
function rekodIkutId_(id) {
  const teks = String(id || ''), pisah = teks.lastIndexOf('|');
  const kunci = pisah < 0 ? teks : teks.slice(0, pisah), baris = pisah < 0 ? 0 : Number(teks.slice(pisah + 1));
  const t = tabRekod_(), n = bilBaris_(t);
  if (!n || !kunci) return null;
  const satu = b => rekodBaris_(t, bacaBaris_(t, [b])[b], b);
  if (baris >= 2 && baris <= n + 1 && Math.floor(baris) === baris) {
    const r = satu(baris);
    if (r && kunciRekod_(r) === kunci) return r;
  }
  if (t.peta.keyId !== undefined) {
    const L = bacaLajur_(t, ['keyId'], 2, n, true).keyId;
    for (let i = 0; i < n; i++) if (ruang_(L[i]) === kunci) { const r = satu(i + 2); if (r && kunciRekod_(r) === kunci) return r; }
  }
  if (t.peta.masa !== undefined) {
    const L = bacaLajur_(t, ['masa'], 2, n).masa;
    for (let i = 0; i < n; i++) if (teksMasa_(L[i]) === kunci) { const r = satu(i + 2); if (r && kunciRekod_(r) === kunci) return r; }
  }
  return null;
}

/**
 * Tulis nilai ke lajur yang dikenali SAHAJA pada satu baris (lajur lain — termasuk lajur formula — tidak disentuh).
 * Lajur bersebelahan ditulis dalam satu panggilan.
 */
function tulisBaris_(t, baris, nilai) {
  const idx = Object.keys(nilai).filter(k => t.peta[k] !== undefined).map(k => [t.peta[k], nilai[k]]).sort((a, b) => a[0] - b[0]);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[j][0] + 1) j++;
    t.sh.getRange(baris, idx[i][0] + 1, 1, j - i + 1).setValues([idx.slice(i, j + 1).map(x => x[1])]);
    i = j + 1;
  }
}

/**
 * Lajur "Nama" dalam AppSheet ialah Ref ke jadual guru: nilai yang disimpan ialah KUNCI jadual itu (mungkin nama,
 * emel atau ID). Teka lajur kunci dengan memadankan nilai Nama 300 baris terakhir dengan setiap lajur UsersGuru.
 * Pulangkan indeks lajur kunci (lalai: lajur Nama). Jawapan dicache sejam.
 */
function lajurKunci_(g) {
  if (!g.baris.length) return g.lajurNama;
  const bilLajur = Math.max.apply(null, g.baris.map(b => b.length));
  const cache = CacheService.getScriptCache(), kunciCache = 'eb_kunci_v1_' + g.lajurNama + '_' + bilLajur + '_' + g.baris.length;
  const simpan = cache.get(kunciCache);
  if (simpan !== null && /^\d+$/.test(simpan) && +simpan < bilLajur) return +simpan;
  const t = tabRekod_(), n = bilBaris_(t), ambil = Math.min(300, n);
  if (!ambil || t.peta.nama === undefined) return g.lajurNama;
  const sampel = bacaLajur_(t, ['nama'], n - ambil + 2, ambil).nama.map(x => kecil_(ruang_(x))).filter(String);
  if (!sampel.length) return g.lajurNama;
  let terbaik = g.lajurNama, markah = -1;
  for (let c = 0; c < bilLajur; c++) {
    const set = {};
    g.baris.forEach(b => { const v = kecil_(ruang_(b[c])); if (v) set[v] = 1; });
    const m = sampel.filter(s => set[s]).length + (c === g.lajurNama ? 0.5 : 0);   // seri → utamakan lajur Nama
    if (m > markah) { markah = m; terbaik = c; }
  }
  const hasil = markah >= Math.max(1, sampel.length * 0.5) ? terbaik : g.lajurNama;
  try { cache.put(kunciCache, String(hasil), EB_CACHE_KUNCI_SAAT); } catch (e) {}
  return hasil;
}

/** Peta nilai lajur Nama (kunci / nama / emel) → indeks guru, untuk memaparkan nama sebenar. */
function petaGuru_(g, lajurKunci) {
  const peta = {};
  g.baris.forEach((b, i) => {
    [kecil_(ruang_(b[lajurKunci])), kecil_(g.nama[i])].concat(g.emel[i]).forEach(k => { if (k && peta[k] === undefined) peta[k] = i; });
  });
  return peta;
}

/* ============================ Tetapan ============================ */

function salin_(o) { return JSON.parse(JSON.stringify(o)); }

/** Senarai teks unik (tidak peka huruf), tanpa kosong, had panjang dan bilangan. */
function senaraiUnik_(a, maksPanjang) {
  const out = [], ada = {};
  (Array.isArray(a) ? a : []).forEach(x => {
    const s = ruang_(x).slice(0, maksPanjang || 60), k = kecil_(s);
    if (s && !ada[k] && out.length < EB_MAKS_PILIHAN) { ada[k] = 1; out.push(s); }
  });
  return out;
}

/** Nilai berbilang pilihan (teks dipisah koma, atau senarai daripada antara muka) → pilihan asas tanpa kosong / pendua. */
function bahagian_(v) {
  const out = [], ada = {};
  String(Array.isArray(v) ? v.join(',') : (v == null ? '' : v)).split(',').forEach(x => {
    const s = ruang_(x), k = kecil_(s);
    if (s && !ada[k]) { ada[k] = 1; out.push(s); }
  });
  return out;
}

/** Bersihkan tetapan yang dihantar admin (atau yang disimpan): hanya kunci yang dikenali, jenis & had yang sah. */
function kemasTetapan_(t) {
  const out = salin_(EB_TETAPAN_LALAI);
  t = t && typeof t === 'object' ? t : {};
  const maks = Number(t.maksMinit);
  if (isFinite(maks) && maks >= 15 && maks <= 720) out.maksMinit = Math.round(maks);
  const awal = Number(t.hariAwal);
  if (isFinite(awal) && awal >= 0 && awal <= 365) out.hariAwal = Math.floor(awal);
  if (EB_TEMPOH.indexOf(t.tempoh) >= 0) out.tempoh = t.tempoh;
  if (Array.isArray(t.bilik)) {
    const bilik = [], ada = {};
    t.bilik.forEach(b => {
      const nama = ruang_(b && typeof b === 'object' ? b.nama : b).slice(0, 60), k = kecil_(nama);
      if (nama && !ada[k] && bilik.length < EB_MAKS_PILIHAN) { ada[k] = 1; bilik.push({ nama, aktif: !(b && typeof b === 'object' && b.aktif === false) }); }
    });
    if (bilik.length) out.bilik = bilik;
  }
  const pilihan = t.pilihan && typeof t.pilihan === 'object' ? t.pilihan : {};
  // medan berbilang pilihan: gabungan (cth "BERLIAN , INTAN") dipecahkan kepada pilihan asas
  EB_PILIHAN.forEach(k => { const s = senaraiUnik_(EB_BERBILANG.indexOf(k) >= 0 && Array.isArray(pilihan[k]) ? bahagian_(pilihan[k]) : pilihan[k]); if (s.length) out.pilihan[k] = s; });
  return out;
}

/**
 * Nilai sebenar dalam DataBooking: {bilik: [[nama, bil]…], tingkatan, kelas, subjek, tujuan} disusun ikut kekerapan.
 * Digunakan untuk (a) senarai lalai sebelum admin menyimpan tetapan, dan (b) memberitahu admin tentang bilik yang
 * ada dalam rekod tetapi tiada dalam senarai. Dicache 6 jam; ralat bacaan → kosong.
 */
function nilaiData_() {
  const cache = CacheService.getScriptCache(), kunci = 'eb_nilai_v2';
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const out = { bilik: [] };
  EB_PILIHAN.forEach(k => { out[k] = []; });
  let ok = true;
  try {
    const t = tabRekod_(), n = bilBaris_(t), medan = ['bilik'].concat(EB_PILIHAN);
    const L = bacaLajur_(t, medan, 2, n, true);
    medan.forEach(k => {
      const bil = {}, asal = {};
      const berbilang = EB_BERBILANG.indexOf(k) >= 0;          // "BERLIAN , INTAN" dikira sebagai BERLIAN dan INTAN
      for (let i = 0; i < n; i++) {
        (berbilang ? bahagian_(L[k][i]) : [ruang_(L[k][i])]).forEach(s => {
          const kk = kecil_(s);
          if (!s || s.length > 60) return;
          if (!bil[kk]) { bil[kk] = 0; asal[kk] = s; }
          bil[kk]++;
        });
      }
      out[k] = Object.keys(bil).map(kk => [asal[kk], bil[kk]]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, EB_MAKS_PILIHAN);
    });
  } catch (e) { ok = false; }
  try { cache.put(kunci, JSON.stringify(out), ok ? 21600 : 120); } catch (e) {}
  return out;
}

/**
 * Tetapan semasa. Sebelum admin menyimpan apa-apa (`auto: true`), senarai digabungkan dengan nilai dalam DataBooking:
 *   - bilik: semua bilik dalam rekod (paling kerap digunakan dahulu), kemudian bilik lalai yang belum pernah ditempah;
 *   - subjek: nilai dalam rekod (≥ 2 kali) mengikut abjad; jika rekod ada < 5 subjek, senarai lalai turut disertakan;
 *   - tingkatan, kelas, tujuan: senarai lalai, kemudian nilai lain dalam rekod (≥ 2 kali). Gabungan kelas dalam rekod
 *     ("BERLIAN , INTAN") dipecahkan kepada pilihan asas, jadi senarai Kelas tidak mengandungi gabungan.
 * Selepas disimpan, `bilikLain` menyenaraikan bilik yang ada dalam rekod tetapi tiada dalam senarai admin.
 */
function tetapan_() {
  if (TETAPAN_) return TETAPAN_;
  let simpan = null;
  try { simpan = JSON.parse(PropertiesService.getScriptProperties().getProperty('EB_TETAPAN') || 'null'); } catch (e) {}
  const t = kemasTetapan_(simpan), d = nilaiData_();
  if (!simpan) {
    t.auto = true;
    t.bilik = senaraiUnik_(d.bilik.map(x => x[0]).concat(EB_TETAPAN_LALAI.bilik.map(b => b.nama))).map(n => ({ nama: n, aktif: true }));
    const subjek = d.subjek.filter(x => x[1] >= 2).map(x => x[0]).sort((a, b) => a.localeCompare(b));
    t.pilihan.subjek = senaraiUnik_(subjek.length >= 5 ? subjek : subjek.concat(EB_TETAPAN_LALAI.pilihan.subjek));
    ['tingkatan', 'kelas', 'tujuan'].forEach(k => {
      t.pilihan[k] = senaraiUnik_(EB_TETAPAN_LALAI.pilihan[k].concat(d[k].filter(x => x[1] >= 2).map(x => x[0])));
    });
    t.bilikLain = [];
  } else {
    if (simpan.dikemasKini) { t.dikemasKini = String(simpan.dikemasKini); t.oleh = String(simpan.oleh || ''); }
    const ada = {};
    t.bilik.forEach(b => { ada[kecil_(b.nama)] = 1; });
    t.bilikLain = d.bilik.map(x => x[0]).filter(n => !ada[kecil_(n)]);
  }
  if (!simpan || !simpan.subjekTambah) t.pilihan.subjek = denganSubjekTambah_(t.pilihan.subjek);
  TETAPAN_ = t;
  return t;
}

function wajibAdmin_() {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah tetapan e-Booking.');
  return saya;
}

/** ADMIN: simpan tetapan. Hantar null untuk kembali kepada tetapan lalai (automatik daripada rekod). */
function simpanTetapan(t) {
  const saya = wajibAdmin_();
  const p = PropertiesService.getScriptProperties();
  CacheService.getScriptCache().remove('eb_nilai_v2');          // senarai bilik dalam rekod dibaca semula (bilikLain / senarai automatik terkini)
  TETAPAN_ = null;
  if (t === null || t === undefined) { p.deleteProperty('EB_TETAPAN'); return tetapan_(); }
  if (typeof t !== 'object') throw new Error('Tetapan tidak sah.');
  if (!Array.isArray(t.bilik) || !t.bilik.filter(b => ruang_(b && typeof b === 'object' ? b.nama : b)).length) throw new Error('Senarai bilik tidak boleh kosong.');
  if (t.bilik.length > EB_MAKS_PILIHAN) throw new Error('Terlalu banyak bilik (maksimum ' + EB_MAKS_PILIHAN + ').');
  if (!t.bilik.some(b => ruang_(b && typeof b === 'object' ? b.nama : b) && !(b && b.aktif === false))) throw new Error('Sekurang-kurangnya satu bilik mesti aktif.');
  EB_PILIHAN.forEach(k => {
    const s = t.pilihan && t.pilihan[k];
    if (!Array.isArray(s) || !s.filter(x => ruang_(x)).length) throw new Error('Senarai pilihan "' + EB_LABEL[k] + '" tidak boleh kosong.');
    if (s.length > EB_MAKS_PILIHAN) throw new Error('Terlalu banyak pilihan "' + EB_LABEL[k] + '" (maksimum ' + EB_MAKS_PILIHAN + ').');
  });
  const maks = Number(t.maksMinit), awal = Number(t.hariAwal);
  if (!(maks >= 15 && maks <= 720)) throw new Error('Had tempoh tempahan mesti antara 15 minit dan 12 jam.');
  if (!(awal >= 0 && awal <= 365)) throw new Error('Bilangan hari awal mesti antara 0 dan 365.');
  const kemas = kemasTetapan_(t);
  kemas.dikemasKini = masaKini_();
  kemas.oleh = saya.emel;
  kemas.subjekTambah = 1;
  const teks = JSON.stringify(kemas);
  if (teks.length > 9000) throw new Error('Tetapan terlalu panjang. Kurangkan bilangan atau panjang nama bilik / pilihan.');
  p.setProperty('EB_TETAPAN', teks);
  TETAPAN_ = null;
  return tetapan_();
}

/* ============================ API: mula, senarai ============================ */

/**
 * Panggilan pertama: kenal pasti pengguna. Bukan guru UsersGuru → peranan TIADA (amaran di antara muka).
 * @param {boolean} [segar]  butang Muat semula ditekan: bagi admin MyKUSESS, UsersGuru dibaca semula (paling kerap sekali
 *   seminit) supaya perubahan senarai guru terus berkuat kuasa untuk semua guru.
 */
function muatAwal(segar) {
  const emel = SESI_.email, admin = adminTetap_(emel);
  if (segar === true && admin && guruBasi_(guru_())) guru_(true);
  const k = kenalGuru_(emel), g = k.g, saya = k.saya;
  const asas = { emel, versi: VERSI, sekolah: NAMA_SEKOLAH, url: EB_URL };
  // PINDAH: guru bertanda TPS (telah pindah sekolah) dalam UsersGuru: tiada akses, dengan mesej yang menyatakannya
  if (!saya && !admin) return Object.assign(asas, { peranan: 'TIADA', sebab: g.ralat ? 'SEMAK_GAGAL' : guruPindah_(g, emel) ? 'PINDAH' : 'BUKAN_GURU' });
  const t = tetapan_(), kini = masaKini_();
  // senarai bagi tempoh lalai dihantar sekali, supaya app tidak perlu memanggil pelayan kali kedua semasa dibuka
  let senaraiAwal = null, amaranData = '';
  try { const j = julatLalai_(t.tempoh, kini.slice(0, 10)); senaraiAwal = senarai(j.dari, j.hingga); }
  catch (e) { amaranData = String((e && e.message) || e); }
  return Object.assign(asas, {
    peranan: 'GURU', admin, nama: saya ? saya.nama : (SESI_.nama || emel), dalamSenarai: !!saya,
    // hanya admin boleh menempah bagi pihak guru lain, jadi senarai nama guru dihantar kepada admin sahaja
    guru: admin ? g.nama.filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a.localeCompare(b)) : [],
    tetapan: t, kini, senaraiAwal,
    amaranGuru: g.ralat ? 'Senarai guru tidak dapat dibaca: ' + g.ralat : amaranData
  });
}
/** Tempoh lalai tab Senarai: hari ini, minggu ini (Isnin–Ahad) atau bulan ini. */
function julatLalai_(tempoh, hariIni) {
  if (tempoh === 'hari') return { dari: hariIni, hingga: hariIni };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hariIni), y = +m[1], b = +m[2] - 1;
  if (tempoh === 'minggu') {
    const isnin = tambahHari_(hariIni, -((new Date(Date.UTC(y, b, +m[3])).getUTCDay() + 6) % 7));
    return { dari: isnin, hingga: tambahHari_(isnin, 6) };
  }
  return { dari: m[1] + '-' + m[2] + '-01', hingga: m[1] + '-' + m[2] + '-' + dua_(new Date(Date.UTC(y, b + 1, 0)).getUTCDate()) };
}

/** Dua baris UsersGuru merujuk guru yang sama? (seorang guru boleh ada lebih daripada satu baris/emel) */
function guruSama_(g, i, saya) {
  return !!saya.guru && i !== undefined && (i === saya.guru.indeks || kecil_(g.nama[i]) === kecil_(saya.guru.nama));
}
function tahunSah_(tahun) {
  const y = Number(tahun);
  if (!(y >= 2000 && y <= 2100) || Math.floor(y) !== y) throw new Error('Tahun tidak sah.');
  return y;
}

/** Rekod mentah → objek untuk antara muka. `i` = indeks guru dalam UsersGuru (undefined jika nama tidak dikenali). */
function rekodPapar_(r, i, g, saya) {
  const milik = guruSama_(g, i, saya), sah = masaSah_(r);
  return {
    id: kunciRekod_(r) + '|' + r.baris, nama: i === undefined ? r.namaAsal : g.nama[i], bilik: r.bilik, tarikh: r.tarikh,
    mula: r.mula === null ? '' : jamMinit_(r.mula), tamat: r.tamat === null ? '' : jamMinit_(r.tamat), minit: sah ? r.tamat - r.mula : 0,
    tingkatan: r.tingkatan, kelas: r.kelas, subjek: r.subjek, tujuan: r.tujuan, nota: r.nota, masa: r.masa,
    milik, bolehEdit: saya.admin || milik, bolehPadam: saya.admin || milik
  };
}
function julatSah_(dari, hingga) {
  if (!tarikhSah_(dari) || !tarikhSah_(hingga) || hingga < dari) throw new Error('Tempoh tidak sah.');
  if (bezaHari_(dari, hingga) > EB_MAKS_JULAT) throw new Error('Tempoh terlalu panjang.');
}

/** Semua tempahan dalam [dari, hingga], disusun ikut tarikh dan masa mula. */
function senarai(dari, hingga) {
  const saya = wajibGuru_();
  julatSah_(dari, hingga);
  const g = guru_(), peta = petaGuru_(g, lajurKunci_(g));
  const rekod = bacaRekod_(dari, hingga).rekod.map(r => rekodPapar_(r, peta[kecil_(r.namaAsal)], g, saya));
  return { dari, hingga, kini: masaKini_(), rekod };
}

/** Rekod Saya: tempahan guru yang log masuk dalam [dari, hingga]. Admin yang tiada dalam UsersGuru tiada rekod peribadi. */
function rekodSaya(dari, hingga) {
  const saya = wajibGuru_();
  julatSah_(dari, hingga);
  const asas = { dari, hingga, kini: masaKini_(), dalamSenarai: !!saya.guru, nama: saya.nama };
  if (!saya.guru) return Object.assign(asas, { rekod: [] });
  const g = guru_(), peta = petaGuru_(g, lajurKunci_(g));
  const rekod = bacaRekod_(dari, hingga, nama => guruSama_(g, peta[kecil_(nama)], saya)).rekod
    .map(r => rekodPapar_(r, peta[kecil_(r.namaAsal)], g, saya));
  return Object.assign(asas, { rekod });
}

/**
 * Data analisis: tempahan padat bagi tahun `tahun` DAN tahun sebelumnya (untuk perbandingan). Kiraan dibuat oleh
 * antara muka supaya bulan/tahun boleh ditukar tanpa memanggil pelayan semula.
 *   baris: [iBilik, iGuru, tarikh, mula (minit), tamat (minit), iTingkatan, iKelas, iSubjek, iTujuan]
 *   mula/tamat = -1 jika masa dalam Sheet tidak dapat dibaca. Nota tidak dihantar.
 */
function analisis(tahun) {
  wajibGuru_();
  const y = tahunSah_(tahun);
  const dari = (y - 1) + '-01-01', hingga = y + '-12-31';
  const g = guru_(), t = tetapan_(), peta = petaGuru_(g, lajurKunci_(g));
  const dibaca = bacaRekod_(dari, hingga);
  const medan = ['bilik', 'guru', 'tingkatan', 'kelas', 'subjek', 'tujuan'], kamus = {}, cari = {};
  medan.forEach(k => { kamus[k] = []; cari[k] = {}; });
  const kod = (k, v) => {
    const n = kecil_(v);
    if (cari[k][n] === undefined) { cari[k][n] = kamus[k].length; kamus[k].push(v); }
    return cari[k][n];
  };
  const baris = dibaca.rekod.map(r => {
    const i = peta[kecil_(r.namaAsal)], sah = masaSah_(r);
    return [kod('bilik', r.bilik), kod('guru', i === undefined ? r.namaAsal : g.nama[i]), r.tarikh, sah ? r.mula : -1, sah ? r.tamat : -1,
      kod('tingkatan', r.tingkatan), kod('kelas', r.kelas), kod('subjek', r.subjek), kod('tujuan', r.tujuan)];
  });
  const tMin = Math.min(y, dibaca.tMin === null ? y : dibaca.tMin), tMaks = Math.max(y, dibaca.tMaks === null ? y : dibaca.tMaks);
  return Object.assign({
    tahun: y, dari, hingga, kini: masaKini_(), julatTahun: [Math.max(2000, tMin), Math.min(2100, tMaks)],
    bilGuru: g.nama.map(kecil_).filter((x, n, a) => a.indexOf(x) === n).length, bilBilik: t.bilik.filter(b => b.aktif).length, baris
  }, kamus);
}

/* ============================ API: tempah, kemas kini, padam ============================ */

/** Teks bebas: satu baris, had panjang, dan tidak boleh ditafsir sebagai formula oleh Sheet. */
function teksBebas_(v, maks) {
  const s = ruang_(v).slice(0, maks);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function pilih_(senarai, v) {
  const n = kecil_(ruang_(v));
  return n ? (senarai.find(x => kecil_(ruang_(x)) === n) || null) : null;
}

/**
 * Sahkan butiran borang → {bilik, tarikh, mula, tamat (minit), tingkatan, kelas, subjek, tujuan, nota}.
 * Kelas boleh lebih daripada satu (teks dipisah koma atau senarai) dan ditulis sebagai "BERLIAN , INTAN" mengikut susunan senarai.
 * `asal` (rekod sedia ada, semasa kemas kini): nilai yang tidak diubah diterima walaupun sudah tiada dalam senarai.
 */
function semakButiran_(d, t, admin, asal) {
  const kekal = k => !!asal && kecil_(ruang_(d[k])) === kecil_(asal[k]);
  let bilik;
  if (kekal('bilik')) bilik = asal.bilik;
  else {
    const b = t.bilik.find(x => kecil_(x.nama) === kecil_(ruang_(d.bilik)));
    if (!b) throw new Error(ruang_(d.bilik) ? 'Bilik "' + ruang_(d.bilik) + '" tiada dalam senarai bilik.' : 'Pilih bilik.');
    if (!b.aktif && !admin) throw new Error(b.nama + ' tidak dibuka untuk tempahan buat masa ini.');
    bilik = b.nama;
  }
  const tarikh = String(d.tarikh || '');
  if (!tarikhSah_(tarikh)) throw new Error('Pilih tarikh penggunaan.');
  const mula = minitBorang_(d.mula), tamat = minitBorang_(d.tamat);
  if (mula === null || tamat === null) throw new Error('Pilih masa mula dan masa tamat.');
  if (tamat <= mula) throw new Error('Masa tamat mesti selepas masa mula.');
  const out = { bilik, tarikh, mula, tamat, nota: teksBebas_(d.nota, 300) };
  EB_PILIHAN.forEach(k => {
    if (EB_BERBILANG.indexOf(k) >= 0) {
      // lebih daripada satu pilihan dibenarkan; setiap satu mesti daripada senarai (atau sudah ada pada rekod asal)
      const lama = asal ? bahagian_(asal[k]) : [], diminta = bahagian_(d[k]), set = a => a.map(kecil_).sort().join('|');
      if (asal && set(diminta) === set(lama)) { out[k] = asal[k]; return; }
      if (!diminta.length) throw new Error('Pilih ' + EB_LABEL[k] + '.');
      const sah = diminta.map(x => pilih_(t.pilihan[k], x) || lama.find(y => kecil_(y) === kecil_(x)) || null);
      const tiada = diminta.filter((x, i) => !sah[i]);
      if (tiada.length) throw new Error(EB_LABEL[k] + ' "' + tiada[0] + '" tiada dalam senarai pilihan.');
      const susunan = x => { const i = t.pilihan[k].findIndex(y => kecil_(y) === kecil_(x)); return i < 0 ? 999 : i; };
      out[k] = sah.sort((a, b) => susunan(a) - susunan(b)).join(EB_PEMISAH);
      return;
    }
    if (kekal(k)) { out[k] = asal[k]; return; }
    const v = pilih_(t.pilihan[k], d[k]);
    if (!v) throw new Error(ruang_(d[k]) ? EB_LABEL[k] + ' "' + ruang_(d[k]) + '" tiada dalam senarai pilihan.' : 'Pilih ' + EB_LABEL[k] + '.');
    out[k] = v;
  });
  return out;
}

/** Had untuk guru (admin dikecualikan): tarikh dalam tetingkap tempahan dan tempoh tidak melebihi had. */
function semakHad_(b, t, hariIni) {
  if (b.tarikh < hariIni) throw new Error('HAD_TARIKH: Tarikh ' + tarikhPapar_(b.tarikh) + ' sudah berlalu. Pilih hari ini atau tarikh akan datang.');
  if (b.tarikh > tambahHari_(hariIni, t.hariAwal)) {
    throw new Error('HAD_TARIKH: Tempahan hanya boleh dibuat seawal ' + t.hariAwal + ' hari sebelum tarikh penggunaan. Tempahan untuk ' +
      tarikhPapar_(b.tarikh) + ' dibuka mulai ' + tarikhPapar_(tambahHari_(b.tarikh, -t.hariAwal)) + '.');
  }
  if (b.tamat - b.mula > t.maksMinit) {
    throw new Error('HAD_TEMPOH: Tempoh tempahan terlalu lama (' + tempohTeks_(b.tamat - b.mula) + '). Maksimum satu tempahan ialah ' + tempohTeks_(t.maksMinit) + ' sahaja.');
  }
}

/** Tempahan lain bagi bilik & tarikh yang sama yang masanya bertindih dengan [mula, tamat), atau null. */
function tindih_(t, bilik, tarikh, mula, tamat, kecualiBaris) {
  const c = cariBaris_(t, tarikh, tarikh, (nama, bl) => kecil_(bl) === kecil_(bilik));
  const mentah = bacaBaris_(t, c.baris);
  for (let n = 0; n < c.baris.length; n++) {
    const b = c.baris[n];
    if (b === kecualiBaris) continue;
    const r = rekodBaris_(t, mentah[b], b);
    if (r && masaSah_(r) && mula < r.tamat && tamat > r.mula) return r;
  }
  return null;
}
function ralatTindih_(r, g, peta) {
  const i = peta[kecil_(r.namaAsal)];
  return new Error('BERTINDIH: ' + r.bilik + ' sudah ditempah oleh ' + (i === undefined ? r.namaAsal : g.nama[i]) + ' pada ' + tarikhPapar_(r.tarikh) +
    ', ' + jamMinit_(r.mula) + '–' + jamMinit_(r.tamat) + '. Pilih masa atau bilik lain.');
}

/** KeyID baharu gaya AppSheet (8 aksara heks). Mesti ada huruf a–d / f supaya Sheet tidak menukarnya kepada nombor. */
function idBaharu_(t) {
  const n = bilBaris_(t), ada = {};
  if (n && t.peta.keyId !== undefined) bacaLajur_(t, ['keyId'], 2, n, true).keyId.forEach(v => { ada[kecil_(v)] = 1; });
  for (let i = 0; i < 60; i++) {
    const id = Utilities.getUuid().replace(/-/g, '').slice(0, 8).toLowerCase();
    if (/[a-df]/.test(id) && !ada[id]) return id;
  }
  throw new Error('KeyID unik tidak dapat dijana. Cuba lagi.');
}
function durasiTeks_(minit) { return Math.floor(minit / 60) + ':' + dua_(minit % 60) + ':00'; }

/**
 * Nilai lajur Emel bagi tempahan baharu guru `iGuru`:
 *   1. emel pada tempahan terdahulu guru itu (600 baris terakhir), supaya sama dengan cara AppSheet merekodnya — guru
 *      mungkin log masuk AppSheet dengan ID DELIMa tetapi MyKUSESS dengan @kusess.edu.my;
 *   2. jika tiada: emel log masuk (tempahan sendiri), atau emel pertama guru itu dalam UsersGuru (admin bagi pihaknya).
 */
function emelTempahan_(t, g, iGuru, peta, saya) {
  if (t.peta.emel === undefined) return '';
  const n = bilBaris_(t), ambil = Math.min(600, n), sama = j => j !== undefined && (j === iGuru || kecil_(g.nama[j]) === kecil_(g.nama[iGuru]));
  if (ambil) {
    const L = bacaLajur_(t, ['nama', 'emel'], n - ambil + 2, ambil, true);
    for (let i = ambil - 1; i >= 0; i--) {
      const e = emelDalam_(L.emel[i])[0];
      if (e && sama(peta[kecil_(ruang_(L.nama[i]))])) return e;
    }
  }
  return saya.guru && sama(saya.guru.indeks) ? saya.emel : (g.emel[iGuru][0] || saya.emel);
}

/**
 * Buat tempahan. d = {bilik, tarikh "yyyy-MM-dd", mula "HH:mm", tamat "HH:mm", tingkatan, kelas, subjek, tujuan, nota,
 * nama (admin sahaja: menempah bagi pihak guru lain), cid (id klien: hantaran berulang tidak mencipta rekod kedua)}.
 */
function tempah(d) {
  const saya = wajibGuru_();
  d = d && typeof d === 'object' ? d : {};
  const g = guru_(), t = tetapan_();
  let iGuru = saya.guru ? saya.guru.indeks : -1;
  const diminta = ruang_(d.nama);
  if (diminta && !(saya.guru && kecil_(diminta) === kecil_(saya.guru.nama))) {
    if (!saya.admin) throw new Error('TIADA_AKSES: Guru hanya boleh menempah untuk diri sendiri.');
    iGuru = g.nama.findIndex(n => kecil_(n) === kecil_(diminta));
    if (iGuru < 0) throw new Error('Nama "' + diminta + '" tiada dalam senarai guru.');
  }
  if (iGuru < 0) throw new Error('Pilih nama guru untuk tempahan ini.');
  const namaGuru = g.nama[iGuru];
  const b = semakButiran_(d, t, saya.admin, null);
  const kini = masaKini_();
  if (!saya.admin) semakHad_(b, t, kini.slice(0, 10));

  const cache = CacheService.getScriptCache(), cid = String(d.cid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
  if (cid) { const sedia = cache.get('eb_cid_' + cid); if (sedia) { try { return JSON.parse(sedia); } catch (e) {} } }

  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const tab = tabRekod_(), lajurKunci = lajurKunci_(g), peta = petaGuru_(g, lajurKunci);
    const lain = tindih_(tab, b.bilik, b.tarikh, b.mula, b.tamat, 0);
    if (lain) throw ralatTindih_(lain, g, peta);
    const keyId = idBaharu_(tab), masa = masaKini_(), baris = tab.sh.getLastRow() + 1;
    tulisBaris_(tab, baris, {
      keyId, masa: keSel_(masa), nama: g.baris[iGuru][lajurKunci] || namaGuru, bilik: b.bilik, tarikh: keSel_(b.tarikh + ' 00:00:00'),
      mula: jamMinit_(b.mula) + ':00', tamat: jamMinit_(b.tamat) + ':00', tingkatan: b.tingkatan, kelas: b.kelas, subjek: b.subjek,
      tujuan: b.tujuan, nota: b.nota, durasi: durasiTeks_(b.tamat - b.mula), emel: emelTempahan_(tab, g, iGuru, peta, saya)
    });
    SpreadsheetApp.flush();
    const hasil = { ok: true, id: (tab.peta.keyId === undefined ? masa : keyId) + '|' + baris, nama: namaGuru, bilik: b.bilik, tarikh: b.tarikh,
      mula: jamMinit_(b.mula), tamat: jamMinit_(b.tamat), minit: b.tamat - b.mula };
    if (cid) { try { cache.put('eb_cid_' + cid, JSON.stringify(hasil), 900); } catch (e) {} }
    return hasil;
  } finally {
    kunci.releaseLock();
  }
}

/** Rekod `id` + semakan pemilikan: guru hanya tempahan sendiri, admin mana-mana tempahan. */
function rekodMilik_(id, saya, g, peta, perbuatan) {
  const r = rekodIkutId_(id);
  if (!r) throw new Error('Tempahan tidak dijumpai. Muat semula senarai.');
  if (!saya.admin && !guruSama_(g, peta[kecil_(r.namaAsal)], saya)) throw new Error('TIADA_AKSES: Anda hanya boleh ' + perbuatan + ' tempahan anda sendiri.');
  return r;
}

/**
 * Kemas kini tempahan (pemilik atau admin). Nama penempah tidak boleh diubah. Jika bilik, tarikh atau masa berubah,
 * semakan bertindih dibuat semula; untuk guru, had tarikh dan had tempoh juga disemak semula.
 */
function kemaskini(id, d) {
  const saya = wajibGuru_();
  d = d && typeof d === 'object' ? d : {};
  const g = guru_(), t = tetapan_();
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const tab = tabRekod_(), peta = petaGuru_(g, lajurKunci_(g));
    const r = rekodMilik_(id, saya, g, peta, 'mengubah');
    const b = semakButiran_(d, t, saya.admin, r);
    const jadualBerubah = kecil_(b.bilik) !== kecil_(r.bilik) || b.tarikh !== r.tarikh || b.mula !== r.mula || b.tamat !== r.tamat;
    if (jadualBerubah) {
      if (!saya.admin) semakHad_(b, t, masaKini_().slice(0, 10));
      const lain = tindih_(tab, b.bilik, b.tarikh, b.mula, b.tamat, r.baris);
      if (lain) throw ralatTindih_(lain, g, peta);
    }
    const nilai = {};
    if (kecil_(b.bilik) !== kecil_(r.bilik)) nilai.bilik = b.bilik;
    if (b.tarikh !== r.tarikh) nilai.tarikh = keSel_(b.tarikh + ' 00:00:00');
    if (b.mula !== r.mula) nilai.mula = jamMinit_(b.mula) + ':00';
    if (b.tamat !== r.tamat) nilai.tamat = jamMinit_(b.tamat) + ':00';
    if (b.mula !== r.mula || b.tamat !== r.tamat) nilai.durasi = durasiTeks_(b.tamat - b.mula);
    EB_PILIHAN.forEach(k => { if (b[k] !== r[k]) nilai[k] = b[k]; });
    if (b.nota !== teksBebas_(r.nota, 300)) nilai.nota = b.nota;
    const berubah = Object.keys(nilai).length;
    if (berubah) { tulisBaris_(tab, r.baris, nilai); SpreadsheetApp.flush(); }
    const i = peta[kecil_(r.namaAsal)];
    return { ok: true, berubah, id: kunciRekod_(r) + '|' + r.baris, nama: i === undefined ? r.namaAsal : g.nama[i], bilik: b.bilik, tarikh: b.tarikh,
      mula: jamMinit_(b.mula), tamat: jamMinit_(b.tamat), minit: b.tamat - b.mula };
  } finally {
    kunci.releaseLock();
  }
}

/**
 * Padam tempahan (pemilik atau admin). Salinan baris disimpan dalam tab EB_TAB_DIPADAM (masa + emel pemadam +
 * baris asal) sebelum baris dibuang daripada DataBooking.
 */
function padam(id) {
  const saya = wajibGuru_();
  const g = guru_();
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const tab = tabRekod_(), peta = petaGuru_(g, lajurKunci_(g));
    const r = rekodMilik_(id, saya, g, peta, 'memadam');
    const ss = ss_();
    let arkib = ss.getSheetByName(EB_TAB_DIPADAM);
    if (!arkib) {
      arkib = ss.insertSheet(EB_TAB_DIPADAM);
      const kepala = ['Dipadam pada', 'Dipadam oleh'].concat(tab.sh.getRange(1, 1, 1, tab.lebar).getValues()[0]);
      arkib.getRange(1, 1, 1, kepala.length).setValues([kepala]).setFontWeight('bold');
      arkib.setFrozenRows(1);
    }
    const salinan = [keSel_(masaKini_()), saya.emel].concat(tab.sh.getRange(r.baris, 1, 1, tab.lebar).getValues()[0]);
    arkib.getRange(arkib.getLastRow() + 1, 1, 1, salinan.length).setValues([salinan]);
    tab.sh.deleteRow(r.baris);
    SpreadsheetApp.flush();
    const i = peta[kecil_(r.namaAsal)];
    return { ok: true, nama: i === undefined ? r.namaAsal : g.nama[i], bilik: r.bilik, tarikh: r.tarikh,
      mula: r.mula === null ? '' : jamMinit_(r.mula), tamat: r.tamat === null ? '' : jamMinit_(r.tamat) };
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ Ujian (Run dari editor — juga meminta kebenaran) ============================ */

function ebookingUji() {
  Logger.log('Sheet: %s | zon masa: %s | lokaliti: %s', ss_().getName(), tzSheet_(true), ss_().getSpreadsheetLocale());
  const t = tabRekod_(), n = bilBaris_(t);
  const tiada = EB_LAJUR.filter(l => t.peta[l[0]] === undefined).map(l => l[1]);
  Logger.log('Tab %s: %s baris | lajur dikesan: %s%s', t.sh.getName(), n,
    EB_LAJUR.filter(l => t.peta[l[0]] !== undefined).map(l => l[1] + '=' + (t.peta[l[0]] + 1)).join(', '),
    tiada.length ? ' | TIADA (tidak akan ditulis): ' + tiada.join(', ') : '');
  const dikenali = Object.keys(t.peta).map(k => t.peta[k]), lain = t.tajuk.map((h, i) => (h && dikenali.indexOf(i) < 0 ? h + '=' + (i + 1) : '')).filter(String);
  Logger.log('Lajur lain dalam tab yang TIDAK ditulis oleh e-Booking: %s', lain.length ? lain.join(', ') : 'tiada');
  // tempahan baharu memerlukan akses EDIT ke Sheet ini (bukan sekadar lihat)
  try { Logger.log('Akaun yang menjalankan skrip boleh menulis ke tab %s: %s', EB_TAB, t.sh.getRange(1, 1).canEdit() ? 'YA' : 'TIDAK — kongsi Sheet sebagai Editor'); }
  catch (e) { Logger.log('Kebenaran menulis tidak dapat disemak: %s', e.message); }
  const cache = CacheService.getScriptCache();
  cache.remove('eb_nilai_v2');
  const kini = masaKini_(), minggu = julatLalai_('minggu', kini.slice(0, 10));
  const t1 = Date.now(), semua = bacaRekod_('0000-01-01', '9999-12-31').rekod, t2 = Date.now();
  const mingguIni = bacaRekod_(minggu.dari, minggu.hingga).rekod;
  Logger.log('Masa bacaan: semua %s tempahan %s ms | minggu ini (%s tempahan) %s ms', semua.length, t2 - t1, mingguIni.length, Date.now() - t2);
  Logger.log('Masa tidak dapat dibaca / tamat sebelum mula: %s daripada %s tempahan', semua.filter(r => !masaSah_(r)).length, semua.length);
  if (n) {
    const akhir = Math.max(2, n - 1), contoh = bacaBaris_(t, [akhir, n + 1]);
    [akhir, n + 1].forEach(b => { if (contoh[b]) Logger.log('Baris %s | paparan: %s | dibaca: %s', b, JSON.stringify(contoh[b].p), JSON.stringify(rekodBaris_(t, contoh[b], b))); });
  }
  const d = nilaiData_();
  Logger.log('Bilik dalam rekod: %s', d.bilik.map(x => x[0] + ' (' + x[1] + ')').join(', '));
  EB_PILIHAN.forEach(k => Logger.log('%s dalam rekod: %s', EB_LABEL[k], d[k].map(x => x[0] + ' (' + x[1] + ')').join(', ')));
  const tt = tetapan_();
  Logger.log('Tetapan: %s | had %s minit | %s hari awal | %s bilik (%s aktif)%s', tt.auto ? 'automatik (belum disimpan admin)' : 'disimpan ' + tt.dikemasKini,
    tt.maksMinit, tt.hariAwal, tt.bilik.length, tt.bilik.filter(b => b.aktif).length, tt.bilikLain.length ? ' | dalam rekod tetapi tiada dalam senarai: ' + tt.bilikLain.join(', ') : '');
  // senarai guru: dibaca semula daripada UsersGuru (cache diganti), kemudian cache itu disemak
  const g0 = Date.now(), g = guru_(true), g1 = Date.now();
  const teksGuru = JSON.stringify(g), dariCache = cacheAmbil_(EB_CACHE_GURU), g2 = Date.now();
  Logger.log('Cache senarai guru: %s aksara (%s bait) dalam %s keping | tersimpan dan dibaca semula: %s | baca UsersGuru %s ms, baca cache %s ms',
    teksGuru.length, Utilities.newBlob(teksGuru).getBytes().length, kepingCache_(teksGuru).length,
    dariCache === teksGuru ? 'YA' : 'TIDAK (UsersGuru akan dibaca pada setiap panggilan: maklumkan pembangun)', g1 - g0, g2 - g1);
  Logger.log('Guru (tab %s): %s orang%s', EB_GURU_TAB, g.baris.length, g.ralat ? ' | RALAT: ' + g.ralat : '');
  EB_ADMIN_EMEL.forEach(e => { const x = guruIkutEmel_(g, e); Logger.log('Admin %s → %s', e, x ? 'guru "' + x.nama + '"' : 'TIADA pada mana-mana baris UsersGuru'); });
  if (g.baris.length) {
    const lk = lajurKunci_(g), peta = petaGuru_(g, lk);
    Logger.log('Lajur Nama menyimpan nilai lajur ke-%s UsersGuru (%s) | nama dikenali: %s/%s tempahan',
      lk + 1, lk === g.lajurNama ? 'nama guru' : 'kunci lain', semua.filter(r => peta[kecil_(r.namaAsal)] !== undefined).length, semua.length);
  }
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + EB_FIREBASE_API_KEY, {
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
  return { modul: 'ebooking', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
