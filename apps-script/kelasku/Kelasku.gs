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

const VERSI = '3.20.1';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const KL_INDUK_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';     // Sheet KusessApp: tab UsersGuru dan APDM
const KL_GURU_TAB = 'UsersGuru';
const KL_GURU_TAB_GID = 92582127;
const KL_APDM_TAB = 'APDM';
// Senarai guru kelas (kunci guru kelas, v3.18.0): Sheet BERASINGAN daripada KusessApp. Tajuk baris 1: KELAS | NAMA KELAS | GURU KELAS (short aSc) | NAMA PENUH
const KL_MENTOR_ID = '16SfEroeC1PDWBjzB8cIC2za9R0SuaLZYJNdZJvTWzlg';
const KL_MENTOR_TAB = 'MENTOR';
const KL_MENTOR_TAB_GID = 1682467590;
const KL_MENTOR_TAHUN = 2027;        // tahun persekolahan senarai itu (pengguna, 9 Dis 2026: "senarai guru kelas … adalah untuk tahun 2027"); admin boleh menukarnya (KL_ADMIN.tahunGuru)
const KL_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const KL_TAHUN_MULA = 2026;                   // tahun persekolahan yang dibuka selagi admin belum menetapkannya (tab Admin → Tahun persekolahan)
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
let RUANG_MINTA_ = ''; // id ruang yang dipilih dalam antara muka (guru yang ada lebih daripada satu ruang)
let TAHUN_MINTA_ = ''; // tahun arkib yang sedang dilihat ('' = tahun semasa)
let ARKIB_ = null;     // {tahun, ss} apabila melihat arkib: ss_() membuka Sheet arkib dan hanya fungsi baca dibenarkan
let BACA_SAHAJA_ = false;  // laporan admin (kiraLaporanRuang_): sh_() dan baca_() tidak mencipta tab atau menambah lajur
/** Fungsi yang tidak menulis apa-apa: satu-satunya yang dibenarkan semasa melihat rekod tahun lama. */
const KL_BACA = { muatAwal: 1, lihatLampiran: 1, resitCetak: 1, resitPdf: 1, suratCetak: 1, suratPdf: 1, penyataPdf: 1, bacaLog: 1, senaraiKelas: 1, laporanYuran: 1, tetapanAdmin: 1, senaraiRuang: 1 };

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const KL_API = { statistik, muatAwal, sediaRuang, segerakMurid, tukarKelas, simpanBayaran, padamBayaran, pulihBayaran,
  simpanSurat, padamSurat, simpanMurid, padamMurid, simpanYuran, simpanTetapan, lihatLampiran,
  semakLama, importLama, senaraiRuang, lepasKelas, senaraiKelas, laporanYuran, tetapanAdmin, simpanTetapanAdmin,
  tambahRakan, buangRakan, simpanAmbilan, tandaPeringatan, mulaTahunBaharu, bacaResit, penyataPdf, resitPdf, resitCetak,
  suratCetak, suratPdf, padamKekalBayaran, bacaLog, bacaSurat, tambahMuridPukal, importTelefon, tetapkanAmbilan,
  bacaFailMurid, importMuridFail, janaPenyata, batalPenyata, tetapkanPenaja, simpanBayaranPenaja, statusMoeis, hantarMoeis };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; RUANG_ = null; INDUK_ = null; SESI_ = null; ARKIB_ = null; BACA_SAHAJA_ = false; ADMIN_T_ = null;     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(KL_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    RUANG_MINTA_ = String(req.ruang || '').replace(/[^-\w]/g, '').slice(0, 40);
    TAHUN_MINTA_ = String(req.tahun || '').replace(/\D/g, '').slice(0, 4);
    if (TAHUN_MINTA_ && !KL_BACA[fn]) throw new Error('ARKIB: Rekod tahun ' + TAHUN_MINTA_ + ' ialah arkib dan hanya boleh dilihat. Kembali ke tahun semasa untuk merekod.');
    SESI_ = sahToken_(req.idToken);
    const hasil = KL_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const out = { ok: true, app: 'Kelasku MyKUSESS API', versi: VERSI };
  // ?semak=moeis: adakah akaun deploy boleh membaca dan menulis folder Drive MOEIS (bilangan folder sahaja; tiada nama, ID atau fail)
  if (e && e.parameter && e.parameter.semak === 'moeis') {
    ADMIN_T_ = null;
    const s = moeisSemak_(false);
    out.moeis = { baca: s.baca, tulis: s.tulis, tingkatan: s.tingkatan, kelas: s.kelas };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Sheet KusessApp (UsersGuru, APDM). */
function induk_() {
  if (!INDUK_) INDUK_ = SpreadsheetApp.openById(KL_INDUK_ID);
  return INDUK_;
}

/** Sheet ruang guru semasa. Semua bacaan dan tulisan rekod melalui fungsi ini, jadi tidak boleh tersasar ke Sheet guru lain. */
function ss_() {
  if (!RUANG_) throw new Error('PERLU_SEDIA: Ruang Kelasku anda belum disediakan.');
  if (!SS_) SS_ = SpreadsheetApp.openById(ARKIB_ ? ARKIB_.ss : RUANG_.ss);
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
      : guruPindah_(g, emel) ? 'TIADA_AKSES: Akaun ' + emel + ' bertanda TPS (telah pindah sekolah) dalam senarai guru ' + NAMA_SEKOLAH + ', jadi akses ke Kelasku sudah ditamatkan. Jika ini silap, hubungi admin MyKUSESS.'
      : 'TIADA_AKSES: Akaun ' + emel + ' tiada dalam senarai guru ' + NAMA_SEKOLAH + '. Kelasku hanya untuk guru sekolah ini.');
  }
  // Semua emel peribadi guru ini (emel yang dikongsi oleh guru berlainan, cth emel pejabat, tidak dikira)
  const semuaEmel = saya ? g.emel[saya.indeks].filter(e => g.petaEmel[e] === saya.indeks) : [];
  if (semuaEmel.indexOf(kecil_(emel)) < 0) semuaEmel.push(kecil_(emel));
  // Admin MyKUSESS dikenali melalui mana-mana emel peribadinya (ID DELIMa atau @kusess.edu.my pada baris UsersGuru yang sama)
  return { emel, nama: saya ? saya.nama : (SESI_.nama || emel), admin: semuaEmel.some(adminTetap_), guru: saya, semuaEmel };
}

/* ---------- Tetapan admin (Script Property KL_ADMIN) ----------
 * {pelapor: [emel], lalai: {had, kadarRendah, kadarBiasa, arahan}, yuran: [{kod, nama, amaunL, amaunP, ikutKadar, hari, aktif}], tahun, masa, oleh}
 * pelapor = guru yang dibenarkan admin melihat laporan (tab Admin, laporan sahaja). lalai / yuran = nilai permulaan bagi ruang guru
 * BAHARU sahaja (sediaTab_); ruang sedia ada tidak disentuh. */
let ADMIN_T_ = null;
function tetapanAdminMentah_() {
  if (!ADMIN_T_) { try { ADMIN_T_ = JSON.parse(harta_().getProperty('KL_ADMIN') || '{}') || {}; } catch (e) { ADMIN_T_ = {}; } }
  return ADMIN_T_;
}
/** Boleh melihat laporan semua kelas: admin MyKUSESS, atau guru yang disenaraikan admin dalam Tetapan admin → Akses laporan. */
function bolehLapor_(saya) {
  if (saya.admin) return true;
  const s = (tetapanAdminMentah_().pelapor || []).map(kecil_);
  return saya.semuaEmel.some(e => s.indexOf(e) >= 0);
}
/**
 * Tahun persekolahan yang DIBUKA oleh admin (tab Admin → Tahun persekolahan). Guru tidak boleh memulakan tahun selepas ini
 * (mulaTahunBaharu, simpanTetapan), dan ruang baharu bermula dengan tahun ini. Sengaja BUKAN tahun kalendar: senarai murid APDM
 * dikemas kini oleh admin, jadi tahun baharu hanya dibuka selepas admin mengesahkan APDM sudah membawa kelas tahun itu.
 */
function tahunDibuka_() {
  const n = Number(tetapanAdminMentah_().tahun);
  return n >= KL_TAHUN_MULA && n < 2100 ? Math.floor(n) : KL_TAHUN_MULA;
}
/** Jenis yuran permulaan bagi ruang baharu (baris tab Yuran): tetapan admin, selainnya YURAN_LALAI. */
function yuranLalai_() {
  const y = tetapanAdminMentah_().yuran;
  if (!Array.isArray(y) || !y.length) return YURAN_LALAI;
  return y.map((x, i) => [selamat_(x.kod), selamat_(x.nama), r2_(x.amaunL), r2_(x.amaunP), x.ikutKadar ? 'Y' : 'T', x.ikutKadar ? (Number(x.hari) || 0) : '', i + 1, x.aktif ? 'Y' : 'T']);     // selamat_: tidak pernah menjadi formula
}
/** Baris tab Tetapan permulaan bagi ruang baharu: TETAPAN_LALAI dengan nilai yang ditetapkan admin. */
function tetapanLalai_() {
  const t = tetapanAdminMentah_().lalai || {};
  const peta = { TAHUN: String(tahunDibuka_()), HAD_PENDAPATAN: t.had, KADAR_RENDAH: t.kadarRendah, KADAR_BIASA: t.kadarBiasa, ARAHAN_BAYARAN: t.arahan };
  return TETAPAN_LALAI.map(r => [r[0], peta[r[0]] == null || peta[r[0]] === '' ? r[1] : selamat_(String(peta[r[0]])), r[2]]);
}

function salin_(o) { return JSON.parse(JSON.stringify(o)); }
function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), KL_TZ, 'yyyy-MM-dd HH:mm:ss'); }

/* ============================ Pembantu Sheet ============================ */

function sh_(nama, ssArg) {
  const ss = ssArg || ss_();
  let s = ss.getSheetByName(nama);
  if (!s && BACA_SAHAJA_) throw new Error('Tab "' + nama + '" tiada dalam Google Sheet ini.');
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
      if (!BACA_SAHAJA_) s.getRange(1, hdr.length + 1).setValue(h).setFontWeight('bold').setBackground('#12386b').setFontColor('#ffffff');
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
  o.TAHUN = String(tahunDibuka_());     // Sheet tanpa baris TAHUN: tahun yang dibuka admin, bukan tahun kalendar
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

/** Jika klien meminta tahun arkib, tetapkan ARKIB_ (mesti salah satu arkib ruang ini) supaya ss_() membuka Sheet tahun itu. */
function pilihArkib_(r) {
  ARKIB_ = null; SS_ = null;
  if (!TAHUN_MINTA_) return;
  ARKIB_ = (r.arkib || []).find(a => String(a.tahun) === TAHUN_MINTA_) || null;
  if (!ARKIB_) throw new Error('Rekod tahun ' + TAHUN_MINTA_ + ' tidak dijumpai dalam arkib ruang ini.');
}

/** Pengguna semasa mesti guru yang sudah ada ruang. Menetapkan RUANG_ supaya ss_() membuka Sheet guru itu sahaja. */
function akses_() {
  const saya = wajibGuru_();
  const p = pilihRuang_(saya);
  if (!p.r) throw new Error('PERLU_SEDIA: Ruang Kelasku anda belum disediakan. Muat semula halaman.');
  RUANG_ = p.r; SS_ = null;
  pilihArkib_(p.r);
  saya.pemilik = p.r === p.sendiri;
  saya.ruangSemua = p.semua;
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
  const yl = yuranLalai_(), tl = tetapanLalai_();     // nilai permulaan: tetapan admin (tab Admin), selainnya nilai terbina
  if (sy.getLastRow() < 2) sy.getRange(2, 1, yl.length, yl[0].length).setValues(yl);
  const st = sh_(SH_TETAPAN, ss);
  if (st.getLastRow() < 2) st.getRange(2, 1, tl.length, 3).setNumberFormat('@').setValues(tl);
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
  const cache = CacheService.getScriptCache(), kunci = 'kl_kelas_v2';
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const out = { kelas: [], ralat: '' };
  try {
    // Selepas APDM dinaikkan ke tahun baharu, murid Tingkatan 5 yang tamat kekal tersenarai tanpa nombor ("BERLIAN") dan murid pindah menjadi "TPS":
    // bukan kelas yang boleh dipilih. Jika tiada satu pun bernombor (APDM tanpa lajur tingkatan), semua kelas dikekalkan.
    const semua = apdm_().kelas, aktif = semua.filter(k => /^([1-6]|P) /.test(k.nama) && !/(^|\s)TPS$/.test(k.nama));
    out.kelas = aktif.length ? aktif : semua;
  } catch (err) { out.ralat = String((err && err.message) || err); }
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

/* ---------- Satu kelas, satu ruang (v3.12.0) ----------
 * Dua guru yang memilih kelas yang sama mendapat dua Sheet berasingan: bayaran direkod dua kali dan laporan admin mengira murid kelas
 * itu dua kali. Jadi kelas yang sudah direkod oleh ruang guru LAIN bagi tahun persekolahan yang sama tidak boleh dipilih lagi; guru
 * kedua (cth penolong guru kelas) ditambah sebagai Rakan guru oleh pemilik ruang itu. */

/** Tahun persekolahan ruang `r` (nombor) daripada ringkasan laporannya `KL_L_<id>` (ditulis oleh muat_ setiap kali guru itu membuka
 *  atau mengubah rekod); 0 = belum diketahui. `semua` = harta_().getProperties(). */
function tahunRuang_(r, semua) {
  let L = null;
  try { L = JSON.parse(semua['KL_L_' + r.id] || 'null'); } catch (e) {}
  return L && L.ss === r.ss && /^20\d\d$/.test(String(L.tahun)) ? Number(L.tahun) : 0;
}

/**
 * Kelas yang sudah direkod oleh ruang guru lain bagi tahun `tahun`: {NAMA KELAS (normKelas_): nama guru pemilik ruang}.
 * Tidak dikira: ruang `kecualiId` (ruang guru itu sendiri); ruang yang pemiliknya bukan lagi guru sekolah ini (bertanda TPS atau
 * sudah tiada dalam UsersGuru), supaya guru pengganti tidak tersekat; dan ruang yang rekodnya bagi tahun LAIN (cth guru yang belum
 * memulakan tahun baharu masih memegang kelas tahun lepasnya). Ruang yang tahunnya belum diketahui dikira (lebih selamat menyekat).
 */
function kelasDiambil_(tahun, kecualiId) {
  const semua = harta_().getProperties(), g = guru_(), out = {}, mahu = Number(tahun) || 0;
  Object.keys(semua).forEach(k => {
    if (k.indexOf('KL_R_') !== 0) return;
    let r = null;
    try { r = JSON.parse(semua[k]); } catch (e) {}
    if (!r || !r.id || r.id === kecualiId || !Array.isArray(r.kelas)) return;
    if (!g.ralat && !(r.emel || []).some(e => guruIkutEmel_(g, e) || adminTetap_(e))) return;
    const th = tahunRuang_(r, semua);
    if (th && mahu && th !== mahu) return;
    r.kelas.forEach(n => { const kk = normKelas_(n); if (kk && !out[kk]) out[kk] = r.nama; });
  });
  return out;
}

/** Senarai kelas APDM dengan `guru` (nama pemilik) pada kelas yang sudah direkod oleh ruang lain; kelas yang bebas tidak diubah. */
function tandaDiambil_(senarai, tahun, kecualiId) {
  const d = kelasDiambil_(tahun, kecualiId);
  return senarai.map(k => d[normKelas_(k.nama)] ? { nama: k.nama, bil: k.bil, guru: d[normKelas_(k.nama)] } : k);
}

/* ---------- Kunci guru kelas (v3.18.0) ----------
 * Guru kelas setiap kelas dibaca daripada tab MENTOR (Sheet KL_MENTOR_ID; diselenggara oleh sekolah): lajur NAMA KELAS dan NAMA PENUH.
 * Guru dipadankan dengan UsersGuru melalui NAMA SAHAJA (keputusan pengguna, 9 Dis 2026): tiada emel dalam tab itu. Admin menghidupkan
 * kunci (KL_ADMIN.kunciGuru). Apabila kunci hidup, hanya guru kelas itu boleh mendaftar kelasnya: sediaRuang, tukarKelas (kelas yang
 * BAHARU ditambah) dan mulaTahunBaharu. Guru lain hanya melihat senarai kelas yang sudah ada guru kelas dengan BILANGAN murid yang
 * telah membayar (ringkasKelasGuru_: tiada nama murid, tiada RM). Ruang yang sudah wujud tidak dikunci atau dipadam oleh kunci ini.
 * Tab MENTOR tidak dapat dibaca semasa kunci hidup = tiada sesiapa boleh mendaftar (selamat secara lalai).
 * SENARAI ITU UNTUK SATU TAHUN PERSEKOLAHAN (tahunGuruKelas_, lalai 2027): kunci hanya berkuat kuasa bagi pendaftaran TAHUN ITU
 * (v3.18.1). Pendaftaran bagi tahun lain (cth 2026 selagi 2027 belum dibuka) tidak dikunci walaupun kunci dihidupkan. */
function tahunGuruKelas_() { const n = Number(tetapanAdminMentah_().tahunGuru); return n >= KL_TAHUN_MULA ? n : KL_MENTOR_TAHUN; }
/** Kunci guru kelas berkuat kuasa bagi pendaftaran tahun persekolahan `tahun`? */
function kunciGuru_(tahun) { return !!tetapanAdminMentah_().kunciGuru && Number(tahun) === tahunGuruKelas_(); }
/** Nama kelas untuk padanan: huruf besar, tanpa catatan dalam kurungan ("1 BERLIAN (DLP)" → "1 BERLIAN"). */
function kunciKelas_(k) { return normKelas_(String(k == null ? '' : k).replace(/\([^)]*\)/g, ' ')); }
/** Nama orang untuk padanan: huruf besar, tanda baca dibuang ("A/L" → "A L", "MOHD." → "MOHD"). */
function kunciNama_(n) { return String(n == null ? '' : n).toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim(); }
/** Tab MENTOR: {baris: [{kelas (seperti ditulis), nama (NAMA PENUH)}], ralat}. Cache 10 minit; `segar` = baca semula sekarang. */
function mentor_(segar) {
  const cache = CacheService.getScriptCache(), kunci = 'kl_mentor_v1';
  if (!segar) { const simpan = cache.get(kunci); if (simpan) { try { return JSON.parse(simpan); } catch (e) {} } }
  const out = { baris: [], ralat: '' };
  try {
    const ss = SpreadsheetApp.openById(KL_MENTOR_ID);
    let sh = ss.getSheetByName(KL_MENTOR_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === KL_MENTOR_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + KL_MENTOR_TAB + '" tidak dijumpai dalam Sheet senarai guru kelas.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1, lajurKelas = -1, lajurNama = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const t = v[i].map(x => kunciNama_(x));
      const a = t.indexOf('NAMA KELAS'), b = t.indexOf('NAMA PENUH');
      if (a >= 0 && b >= 0) { kepala = i; lajurKelas = a; lajurNama = b; }
    }
    if (kepala < 0) throw new Error('Lajur "NAMA KELAS" dan "NAMA PENUH" tidak dijumpai dalam tab ' + KL_MENTOR_TAB + '.');
    for (let r = kepala + 1; r < v.length; r++) {
      const kelas = ruang_(v[r][lajurKelas]), nama = ruang_(v[r][lajurNama]);
      if (kunciKelas_(kelas)) out.baris.push({ kelas, nama });
    }
  } catch (err) {
    out.ralat = String((err && err.message) || err);
  }
  try { cache.put(kunci, JSON.stringify(out), out.ralat ? 60 : 600); } catch (e) {}
  return out;
}
/**
 * Guru kelas setiap kelas: {peta: {KELAS (kunciKelas_): {kelas, nama, indeks}}, ralat}. indeks = baris guru itu dalam guru_() yang NAMANYA
 * sama (kunciNama_; guru bertanda TPS tidak dikira), atau -1 jika tiada padanan atau lebih daripada seorang guru bernama sama.
 */
function guruKelasPeta_(segar) {
  const m = mentor_(segar), g = guru_(), ikutNama = {}, peta = {};
  g.nama.forEach((n, i) => { if (tps_(n)) return; const k = kunciNama_(n); ikutNama[k] = k in ikutNama ? -1 : i; });
  m.baris.forEach(b => {
    const k = kunciKelas_(b.kelas), n = kunciNama_(b.nama);
    if (!peta[k]) peta[k] = { kelas: b.kelas, nama: b.nama, indeks: n && n in ikutNama ? ikutNama[n] : -1 };
  });
  return { peta, ralat: m.ralat };
}
/** Kelas yang guru ini menjadi guru kelasnya menurut tab MENTOR: {KELAS (kunciKelas_): 1}. */
function kelasGuru_(saya) {
  const peta = guruKelasPeta_().peta, out = {};
  if (saya.guru) Object.keys(peta).forEach(k => { if (peta[k].indeks === saya.guru.indeks) out[k] = 1; });
  return out;
}
/** Tolak (BUKAN_GURU_KELAS) jika kunci berkuat kuasa bagi `tahun` dan ada kelas dalam `kelas` yang guru kelasnya (tab MENTOR) bukan guru ini. `kekal` = kelas yang
 *  sudah ada dalam ruangnya (Tukar kelas): ia boleh dikekalkan, supaya kunci tidak mengunci guru daripada rekod sedia adanya. */
function wajibGuruKelas_(saya, kelas, kekal, tahun) {
  if (!kunciGuru_(tahun)) return;
  const milik = kelasGuru_(saya), tetap = {};
  (kekal || []).forEach(k => { tetap[kunciKelas_(k)] = 1; });
  const bukan = kelas.filter(k => !milik[kunciKelas_(k)] && !tetap[kunciKelas_(k)]);
  if (!bukan.length) return;
  throw new Error('BUKAN_GURU_KELAS: Anda tidak disenaraikan sebagai guru kelas ' + bukan.join(', ') + '. Hanya guru kelas dalam senarai guru kelas sekolah' +
    ' boleh membuka rekod kelas. Jika anda guru kelas itu, hubungi admin MyKUSESS. Penolong guru kelas ditambah oleh guru kelas di Tetapan → Rakan guru.');
}
/** Tanda `bukan: 1` pada kelas yang tidak boleh dipilih guru ini kerana kunci guru kelas (kelas dalam `kekal` dikecualikan). */
function tandaBukan_(senarai, saya, kekal, tahun) {
  if (!kunciGuru_(tahun)) return senarai;
  const milik = kelasGuru_(saya), tetap = {};
  (kekal || []).forEach(k => { tetap[kunciKelas_(k)] = 1; });
  return senarai.map(k => milik[kunciKelas_(k.nama)] || tetap[kunciKelas_(k.nama)] ? k : Object.assign({}, k, { bukan: 1 }));
}
/**
 * Senarai kelas yang sudah ada guru kelas (ada ruang Kelasku), untuk guru yang BUKAN guru kelas: BILANGAN sahaja.
 *   [{kelas, guru (nama), murid, selesai (murid tanpa baki penjaga), yuran: [{nama, siap}], masa}]
 * Daripada ringkasan KL_L_ yang sudah disimpan (tiada Sheet dibuka); murid = null jika ringkasan kelas itu belum ada.
 * Tiada nama murid, No. KP, RM, emel guru atau pautan. Ruang yang pemiliknya bukan lagi guru sekolah ini tidak disenaraikan.
 */
function ringkasKelasGuru_() {
  const semua = harta_().getProperties(), g = guru_(), out = [];
  Object.keys(semua).forEach(k => {
    if (k.indexOf('KL_R_') !== 0) return;
    let r = null, L = null;
    try { r = JSON.parse(semua[k]); } catch (e) {}
    if (!r || !r.id || !Array.isArray(r.kelas) || !r.kelas.length) return;
    if (!g.ralat && !(r.emel || []).some(e => guruIkutEmel_(g, e) || adminTetap_(e))) return;
    try { L = JSON.parse(semua['KL_L_' + r.id] || 'null'); } catch (e) {}
    if (!L || L.ss !== r.ss || !Array.isArray(L.baris)) L = null;
    r.kelas.forEach(n => {
      const b = L ? L.baris.find(x => normKelas_(x.kelas) === normKelas_(n)) : null;
      out.push({ kelas: n, guru: r.nama, murid: b ? b.murid : null, selesai: b ? (b.selesai || 0) + (b.taja || 0) : 0,
        yuran: b ? (b.yuran || []).map(y => ({ nama: y.nama, siap: y.siap || 0 })) : [], masa: L ? (L.masa || '') : '' });
    });
  });
  return out.sort((a, b) => String(a.kelas).localeCompare(String(b.kelas)) || String(a.guru).localeCompare(String(b.guru)));
}

/** Tolak (KELAS_DIAMBIL) jika mana-mana kelas dalam `kelas` sudah direkod oleh ruang lain. `kekal` = kelas yang sudah ada dalam ruang
 *  guru ini (Tukar kelas): ia boleh dikekalkan walaupun bertindih, supaya pertindihan lama tidak mengunci guru itu. */
function wajibKelasBebas_(kelas, tahun, kecualiId, kekal) {
  const d = kelasDiambil_(tahun, kecualiId), tetap = {};
  (kekal || []).forEach(k => { tetap[normKelas_(k)] = 1; });
  const tindih = kelas.filter(k => d[normKelas_(k)] && !tetap[normKelas_(k)]);
  if (!tindih.length) return;
  throw new Error('KELAS_DIAMBIL: Kelas ini sudah direkod dalam Kelasku oleh guru lain: ' + tindih.map(k => k + ' (' + d[normKelas_(k)] + ')').join(', ') +
    '. Satu kelas hanya boleh ada satu rekod supaya bayaran tidak direkod dua kali. Jika anda penolong guru kelas itu, minta guru tersebut menambah anda' +
    ' di Tetapan → Rakan guru. Jika ini silap, hubungi admin MyKUSESS.');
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
  // APDM sudah dinaikkan ke tahun berikutnya sedangkan ruang ini masih tahun lama: kelas yang sama nama kini berisi murid LAIN. Jangan campurkan.
  const ting = k => (/^\d/.test(normKelas_(k)) ? Number(normKelas_(k).charAt(0)) : 0);
  let sama = 0, naik = 0;
  a.murid.forEach(m => { const row = ikutKp[m.kp]; if (!row) return; const x = ting(n_(d, row, 'Kelas')), y = ting(m.kelas); if (x === y) sama++; else if (y === x + 1 || (x === 5 && !y)) naik++; });
  if (naik > sama) throw new Error('APDM sudah dinaikkan ke kelas tahun berikutnya, jadi senarai murid tidak disegerak supaya murid kelas baharu tidak masuk ke rekod tahun ini. Rekod sedia ada tidak berubah.');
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

function sayaKlien_(saya) { return { emel: saya.emel, nama: saya.nama, admin: saya.admin, pelapor: bolehLapor_(saya) }; }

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
  const yuran = bacaYuran_(), bayaran = semua.filter(b => !b.dipadam);
  // Tab Ringkasan dikemas kini di sini: setiap API tulis memulangkan muat_(), jadi ia selari selepas sebarang perubahan
  let gidRingkasan = '';
  try { if (!ARKIB_) gidRingkasan = kemasRingkasan_(t, yuran, murid, bayaran); } /* arkib tidak pernah ditulis */ catch (e) { console.warn('Tab Ringkasan tidak dikemas kini: ' + e); }
  // Ringkasan bilangan untuk laporan admin (laporanYuran) disimpan di sini juga, supaya laporan itu selari tanpa membuka Sheet setiap guru
  try { if (!ARKIB_) simpanLaporan_(r, t.tahun, ringkasYuran_(t, yuran, murid, bayaran), '', false, gunaRuang_(bayaran, surat)); } catch (e) { console.warn('Ringkasan laporan tidak disimpan: ' + e); }
  return {
    versi: VERSI, sedia: true, saya: sayaKlien_(saya), emelPelayan: emelPelayan_(), tahunDibuka: tahunDibuka_(),
    arkib: ARKIB_ ? String(ARKIB_.tahun) : '',     // tahun arkib yang sedang dilihat (baca sahaja)
    ruang: { id: r.id, nama: r.nama, kelas: r.kelas, emel: r.emel, dicipta: r.dicipta, kongsiGagal: r.kongsiGagal || [], dilepas: r.dilepas || [],
      pemilik: saya.pemilik !== false, rakan: (r.rakan || []).map(k => ({ nama: k.nama, emel: k.emel })),
      arkib: (r.arkib || []).map(a => ({ tahun: a.tahun, ssUrl: pautanSs_(a.ss) })),
      ssUrl: pautanSs_(ARKIB_ ? ARKIB_.ss : r.ss), folderUrl: pautanFolder_(r.folder),
      ringkasanUrl: gidRingkasan === '' ? '' : pautanSs_(r.ss) + '#gid=' + gidRingkasan },
    // semua ruang yang boleh dibuka guru ini (ruang sendiri + ruang yang dikongsi oleh guru lain)
    ruangSemua: (saya.ruangSemua || [r]).map(x => ({ id: x.id, nama: x.nama, kelas: x.kelas, sendiri: x.emel.some(e => saya.semuaEmel.indexOf(e) >= 0) })),
    tetapan: t, yuran, murid,
    bayaran, sampah: semua.filter(b => b.dipadam), surat
  };
}

/* ---------- Tab Ringkasan (dalam Google Sheet guru) ---------- */
const KL_WARNA_STATUS = { 'Selesai': '#e6f4ea', 'Separa': '#fff6dc', 'Belum bayar': '#fde8e6', 'Menunggu penaja': '#e7eef8' };

/**
 * Tulis tab Ringkasan: satu baris bagi setiap murid dengan caj, bayaran dan tarikh bayar setiap jenis yuran, baki ibu bapa,
 * baki penaja dan status (susun atur sama dengan Kelasku lama). Dipanggil oleh muat_() dengan data yang sudah dibaca, dan
 * hanya menulis apabila kandungannya berubah (cap jari disimpan dalam Script Properties `KL_RK_<id>`), jadi membuka app tidak menulis apa-apa.
 * Perubahan yang dibuat terus dalam Sheet dikesan apabila app dibuka semula. Pulangkan gid tab.
 */
function kemasRingkasan_(t, yuranSemua, murid, bayaran) {
  const bayar = {}, adaBayar = {};
  bayaran.forEach(b => {
    const k = b.kp + '|' + b.kod, x = bayar[k] = bayar[k] || { amaun: 0, tarikh: [] };
    x.amaun = r2_(x.amaun + b.amaun);
    if (b.tarikh && x.tarikh.indexOf(b.tarikh) < 0) x.tarikh.push(b.tarikh);
    adaBayar[b.kod] = 1;
  });
  const yuran = yuranSemua.filter(y => y.aktif || adaBayar[y.kod]);     // yuran tidak aktif yang ada bayaran tetap ditunjukkan
  const hdr = ['Bil', 'Nama', 'No KP', 'Kelas', 'Penaja'];
  yuran.forEach(y => hdr.push(y.kod + ' Dikenakan', y.kod + ' Dibayar', y.kod + ' Tarikh'));
  hdr.push('Jumlah Baki', 'Baki Ibu Bapa', 'Baki Penaja', 'Status');
  const rows = murid.slice().sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama)).map((m, i) => {
    const r = [i + 1, m.nama, m.kp, m.kelas, m.penaja];
    let baki = 0, dibayar = 0, bakiIbu = 0, bakiPenaja = 0;
    yuran.forEach(y => {
      const c = caj_(m, y, t), b = bayar[m.kp + '|' + y.kod] || { amaun: 0, tarikh: [] }, k = Math.max(0, r2_(c - b.amaun));
      dibayar += b.amaun; baki += k;
      if (ditaja_(m, y.kod)) bakiPenaja += k; else bakiIbu += k;
      r.push(c, b.amaun || '', b.tarikh.sort().join(', '));
    });
    r.push(r2_(baki), r2_(bakiIbu), r2_(bakiPenaja), baki <= 0.005 ? 'Selesai' : bakiIbu <= 0.005 ? 'Menunggu penaja' : dibayar > 0 ? 'Separa' : 'Belum bayar');
    return r.map(selamat_);
  });

  const ss = ss_(), capHdr = hdr.join('|'), tajuk = 'Ringkasan Yuran ' + (RUANG_.kelas.join(', ') || 'Semua Kelas') + ' ' + t.tahun;
  const cap = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([tajuk, hdr, rows])));
  let s = ss.getSheetByName(SH_RINGKASAN);
  // cap jari disimpan dalam kunci sendiri (bukan dalam objek ruang) supaya bacaan serentak tidak menimpa daftar ruang
  let asal = {};
  try { asal = JSON.parse(harta_().getProperty('KL_RK_' + RUANG_.id) || '{}'); } catch (e) {}
  if (s && asal.ss === RUANG_.ss && asal.cap === cap) return s.getSheetId();     // tiada perubahan
  const bina = !s || asal.ss !== RUANG_.ss || asal.hdr !== capHdr;              // tab baharu atau lajur yuran berubah → format semula
  if (!s) s = ss.insertSheet(SH_RINGKASAN);
  const n = hdr.length, bilBaris = Math.max(1, s.getMaxRows() - 2);
  if (bina) {
    s.clear();
    s.getRange(2, 1, 1, n).setValues([hdr]).setFontWeight('bold').setBackground('#12386b').setFontColor('#ffffff').setWrap(true);
    s.getRange(3, 6, bilBaris, n - 6).setNumberFormat('#,##0.00');
    s.getRange(3, 3, bilBaris, 1).setNumberFormat('@');
    yuran.forEach((y, i) => s.getRange(3, 8 + i * 3, bilBaris, 1).setNumberFormat('@'));
    s.setFrozenRows(2);
    s.setFrozenColumns(2);
  } else {
    s.getRange(3, 1, bilBaris, n).clearContent();
    s.getRange(3, n, bilBaris, 1).setBackground(null);
  }
  s.getRange(1, 1).setValue(tajuk + ' — dikemas kini ' + Utilities.formatDate(new Date(), KL_TZ, 'dd/MM/yyyy HH:mm')).setFontWeight('bold').setFontSize(12);
  if (rows.length) {
    s.getRange(3, 1, rows.length, n).setValues(rows);
    s.getRange(3, n, rows.length, 1).setBackgrounds(rows.map(r => [KL_WARNA_STATUS[r[n - 1]] || '#ffffff']));
  }
  if (bina) { try { s.autoResizeColumns(1, n); } catch (e) {} }
  harta_().setProperty('KL_RK_' + RUANG_.id, JSON.stringify({ ss: RUANG_.ss, cap, hdr: capHdr }));
  return s.getSheetId();
}

/** Panggilan pertama: data ruang guru, atau {sedia:false} + senarai kelas APDM jika guru belum pernah menggunakan Kelasku. */
function muatAwal() {
  const saya = wajibGuru_();
  const p = pilihRuang_(saya), r = p.r;
  saya.pemilik = !!r && r === p.sendiri; saya.ruangSemua = p.semua;
  if (!r) {
    const a = kelasApdm_();
    // kunciGuru: hanya guru kelas yang ditetapkan admin boleh mendaftar; kelasBerguru = senarai baca sahaja (bilangan murid) untuk guru lain
    return { versi: VERSI, sedia: false, saya: sayaKlien_(saya), emelPelayan: emelPelayan_(), kelasApdm: tandaBukan_(tandaDiambil_(a.kelas, tahunDibuka_(), ''), saya, [], tahunDibuka_()), ralatApdm: a.ralat,
      kunciGuru: kunciGuru_(tahunDibuka_()), ralatGuruKelas: kunciGuru_(tahunDibuka_()) ? guruKelasPeta_().ralat : '', kelasBerguru: ringkasKelasGuru_() };
  }
  RUANG_ = r;
  pilihArkib_(r);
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
      wajibGuruKelas_(saya, kelas, [], tahunDibuka_());     // kunci guru kelas (jika senarai tab MENTOR untuk tahun ini)
      wajibKelasBebas_(kelas, tahunDibuka_(), '', []);     // dalam kunci skrip: dua guru yang menekan serentak tidak boleh sama-sama lulus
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
    RUANG_ = r; saya.pemilik = true; saya.ruangSemua = [r].concat(ruangKongsi_(saya));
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
  wajibPemilik_(g);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const kelas = kelasSah_(senarai), asal = RUANG_.kelas.join(', ');
    wajibGuruKelas_(g, kelas, RUANG_.kelas, tetapan_().tahun);
    wajibKelasBebas_(kelas, tetapan_().tahun, RUANG_.id, RUANG_.kelas);
    RUANG_.kelas = kelas; delete RUANG_.dilepas;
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

/**
 * Senarai kelas APDM untuk skrin Tukar kelas, Tahun baharu dan Sediakan ruang sendiri: {kelas: [{nama, bil, guru?}], ralat}.
 * `guru` = nama guru yang sudah merekod kelas itu bagi tahun `tahun` (lalai: tahun yang dibuka); ruang guru ini sendiri tidak dikira.
 */
function senaraiKelas(tahun) {
  const saya = wajibGuru_(), a = kelasApdm_(), sendiri = ruangSaya_(saya);
  const th = /^20\d\d$/.test(String(tahun)) ? Number(tahun) : tahunDibuka_();
  // Tukar kelas (tahun ruang itu) boleh mengekalkan kelas sedia ada; Tahun baharu tidak
  const kekal = sendiri && String(th) === String(tahunRuang_(sendiri, harta_().getProperties()) || th) ? sendiri.kelas : [];
  return { kelas: tandaBukan_(tandaDiambil_(a.kelas, th, sendiri ? sendiri.id : ''), saya, kekal, th), ralat: a.ralat, kunciGuru: kunciGuru_(th) };
}

/** Admin MyKUSESS: senarai semua ruang guru (untuk sokongan). */
function senaraiRuang() {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS.');
  return senaraiRuang_();
}
function senaraiRuang_() {
  const semua = harta_().getProperties(), out = [];
  Object.keys(semua).forEach(k => {
    if (k.indexOf('KL_R_') !== 0) return;
    try {
      const r = JSON.parse(semua[k]);
      out.push({ id: r.id, nama: r.nama, emel: r.emel, kelas: r.kelas || [], dicipta: r.dicipta, kongsiGagal: r.kongsiGagal || [],
        tahun: tahunRuang_(r, semua) || '', dilepas: r.dilepas || [], ssUrl: pautanSs_(r.ss), folderUrl: pautanFolder_(r.folder) });
    } catch (e) {}
  });
  return out.sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
}

/**
 * Admin MyKUSESS: lepaskan satu kelas daripada ruang seorang guru (v3.13.0), supaya guru lain boleh memilihnya (satu kelas, satu
 * ruang). Untuk guru yang tersalah pilih kelas atau tidak dapat dihubungi. HANYA daftar ruang (`KL_R_<id>.kelas`) yang diubah:
 * Google Sheet guru itu TIDAK dibuka dan tiada murid, bayaran atau surat yang dipadam, jadi baris kelas itu kekal dalam laporan
 * selagi muridnya masih ada dalam tab Murid guru tersebut. Ruang boleh tinggal tanpa kelas; guru itu memilih kelas baharu di
 * Tetapan → Tukar kelas. `dilepas` (6 terakhir: {kelas, masa, oleh}) dipaparkan kepada guru itu dan dikosongkan oleh tukarKelas /
 * mulaTahunBaharu. Pulangkan senarai ruang terkini.
 */
function lepasKelas(idRuang, kelas) {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const r = bacaRuang_(String(idRuang || '').replace(/[^-\w]/g, '').slice(0, 40));
    if (!r || !r.id) throw new Error('Ruang guru tidak dijumpai. Muat semula senarai ruang guru.');
    const mahu = normKelas_(kelas), asal = (r.kelas || []).find(k => normKelas_(k) === mahu);
    if (!asal) throw new Error('Kelas ' + teks_(kelas) + ' tiada dalam rekod ' + r.nama + '. Muat semula senarai ruang guru.');
    r.kelas = r.kelas.filter(k => normKelas_(k) !== mahu);
    r.dilepas = (r.dilepas || []).concat([{ kelas: asal, masa: masaKini_(), oleh: saya.nama }]).slice(-6);
    tulisRuang_(r);
    return senaraiRuang_();
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Tab Admin: laporan semua kelas dan tetapan admin ============================
 * Laporan merentas semua ruang guru: bilangan murid mengikut status yuran, jumlah kutipan dan tertunggak (RM) dan penggunaan
 * Kelasku. AGREGAT SAHAJA: tiada nama murid, No. KP, resit, surat, emel guru atau pautan Sheet. Ringkasan setiap ruang disimpan
 * dalam Script Properties `KL_L_<id ruang>`: dikemas kini setiap kali guru itu membuka atau mengubah rekodnya (muat_), dan dikira
 * terus daripada Sheet (baca sahaja) bagi ruang yang belum ada ringkasan. Dibuka oleh admin MyKUSESS dan guru yang disenaraikan
 * admin dalam Tetapan admin → Akses laporan (bolehLapor_). */

const KL_MASA_LAPORAN = 20000;        // ms: satu panggilan laporanYuran berhenti mengira ruang baharu selepas tempoh ini (antara muka menyambung)
const KL_LAPORAN_SEGAR = 3600000;     // ms: ringkasan yang tidak berubah ditulis semula paling kerap sekali sejam (cap masa "dikira")
const KL_VERSI_LAPORAN = 5;           // bentuk ringkasan KL_L_: ringkasan versi lain dikira semula daripada Sheet (3: pecahan `kadar`; 4, 5: maksud `taja` = menunggu bayaran penaja)
const KL_KAEDAH_TAJAAN = 'Tajaan';    // kaedah bayaran pukal penaja (simpanBayaranPenaja); htmlResit_ menamakan penaja bagi kaedah ini

/**
 * Ringkasan yuran bagi setiap kelas dalam satu ruang:
 *   [{kelas, murid, selesai, taja, separa, belum, bayar, baki, yuran: [{kod, nama, siap, taja, separa, belum, bayar, baki}]}]
 * Formula dan status sama dengan tab Yuran guru (kira_ / kira di antara muka): selesai = tiada baki penjaga dan tiada baki penaja;
 * taja = tiada baki penjaga tetapi masih menunggu bayaran penaja (v3.16.0; sama dengan "Menunggu penaja" dalam tab Ringkasan);
 * separa = ada bayaran tetapi masih berbaki; belum = belum ada bayaran. bayar = jumlah dikutip (RM), baki = jumlah tertunggak (RM).
 * Bagi setiap jenis yuran aktif: siap = murid yang yuran itu sudah selesai (dibayar penuh, ditaja atau tiada caj), seperti kotak x/y
 * dalam tab Yuran; taja = antaranya yang ditaja; separa / belum = murid yang masih berbaki; bayar / baki dalam RM.
 * Yuran ikut kadar harian (cth yuran makan) turut membawa pecahan mengikut kadar murid, kadar tertinggi dahulu:
 *   kadar: [{k (RM sehari), murid (murid pada kadar itu), bil (antaranya yang telah membayar), bayar (RM dibayar)}]
 * (sama dengan kutipanYuran di antara muka; bilangan dan jumlah sahaja, tiada nama murid).
 */
function ringkasYuran_(t, yuran, murid, bayaran) {
  const ikutKp = {}, aktif = yuran.filter(y => y.aktif), kelas = {};
  bayaran.forEach(b => { (ikutKp[b.kp] = ikutKp[b.kp] || []).push(b); });
  murid.forEach(m => {
    const nama = normKelas_(m.kelas) || '(TIADA KELAS)';
    const k = kelas[nama] = kelas[nama] || { kelas: nama, murid: 0, selesai: 0, taja: 0, separa: 0, belum: 0, bayar: 0, baki: 0,
      yuran: aktif.map(y => Object.assign({ kod: y.kod, nama: y.nama, siap: 0, taja: 0, separa: 0, belum: 0, bayar: 0, baki: 0 }, y.ikutKadar ? { kadar: [] } : {})) };
    const h = kira_(m, yuran, t, ikutKp[m.kp] || []);
    k.murid++;
    k[h.baki <= 0 ? (h.bakiTaja > 0 ? 'taja' : 'selesai') : h.bayar > 0 ? 'separa' : 'belum']++;
    k.bayar = r2_(k.bayar + h.bayar); k.baki = r2_(k.baki + h.baki);
    aktif.forEach((y, i) => {
      const b = h.baris.find(x => x.y.kod === y.kod), s = k.yuran[i];
      if (!b) { s.siap++; return; }
      s.bayar = r2_(s.bayar + b.bayar); s.baki = r2_(s.baki + b.baki);
      if (b.bakiTaja > 0) { s.siap++; s.taja++; } else if (b.baki <= 0) s.siap++; else if (b.bayar > 0) s.separa++; else s.belum++;
      if (!s.kadar) return;
      const q = r2_(kadar_(m, t));
      let g = s.kadar.find(x => x.k === q);
      if (!g) s.kadar.push(g = { k: q, murid: 0, bil: 0, bayar: 0 });
      g.murid++; g.bayar = r2_(g.bayar + b.bayar);
      if (b.bayar > 0) g.bil++;
    });
  });
  Object.keys(kelas).forEach(n => kelas[n].yuran.forEach(s => { if (s.kadar) s.kadar.sort((a, b) => b.k - a.k); }));
  return Object.keys(kelas).sort().map(n => kelas[n]);
}

/** Penggunaan satu ruang: {resit: bilangan resit direkod, surat: bilangan surat / MC, akhir: tarikh rekod terakhir (yyyy-MM-dd)}. */
function gunaRuang_(bayaran, surat) {
  const id = {};
  let akhir = '';
  bayaran.forEach(b => { id[b.id] = 1; if (b.masa > akhir) akhir = b.masa; });
  (surat || []).forEach(x => { if (x.masa > akhir) akhir = x.masa; });
  return { resit: Object.keys(id).length, surat: (surat || []).length, akhir: String(akhir).slice(0, 10) };
}

/**
 * Simpan ringkasan satu ruang: {v, ss, tahun, masa, dikira (ms), cap, baris, guna, aktif, aktifMs, ralat}. Ditulis hanya jika kandungannya
 * berubah atau cap "aktif" sudah lebih sejam (supaya membuka app tidak menulis setiap kali); `paksa` = sentiasa tulis (laporan
 * baru mengiranya daripada Sheet, jadi cap masa "dikira" mesti baharu). `aktif` = kali terakhir guru itu sendiri membuka atau
 * merekod (hanya muat_ yang mengubahnya; kiraan oleh laporan mengekalkan nilai lama). Pulangkan objek yang disimpan.
 */
function simpanLaporan_(r, tahun, baris, ralat, paksa, guna) {
  const kunci = 'KL_L_' + r.id, kini = Date.now();
  guna = guna || { resit: 0, surat: 0, akhir: '' };
  let isi = JSON.stringify([r.ss, String(tahun || ''), baris, ralat || '', guna]);
  if (isi.length > 7000) {          // had saiz satu nilai Script Properties: butiran setiap jenis yuran dibuang dahulu
    baris = baris.map(b => Object.assign({}, b, { yuran: [] }));
    isi = JSON.stringify([r.ss, String(tahun || ''), baris, ralat || '', guna]);
  }
  const cap = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, isi)).slice(0, 16);
  let asal = null;
  try { asal = JSON.parse(harta_().getProperty(kunci) || 'null'); } catch (e) {}
  if (asal && asal.v !== KL_VERSI_LAPORAN) asal = null;
  const sama = !!asal && asal.ss === r.ss;
  if (!paksa && sama && asal.cap === cap && kini - (asal.aktifMs || 0) < KL_LAPORAN_SEGAR) return asal;
  const masa = masaKini_().slice(0, 16);
  const L = { v: KL_VERSI_LAPORAN, ss: r.ss, tahun: String(tahun || ''), masa, dikira: kini, cap, baris, guna,
    aktif: paksa ? ((sama && asal.aktif) || '') : masa, aktifMs: paksa ? ((sama && asal.aktifMs) || 0) : kini, ralat: ralat || '' };
  harta_().setProperty(kunci, JSON.stringify(L));
  return L;
}

/**
 * Kira ringkasan satu ruang terus daripada Google Sheet guru itu (untuk laporan). BACA SAHAJA: tiada tab dicipta, tiada lajur
 * ditambah dan tab Ringkasan guru tidak disentuh. Ini satu-satunya tempat Sheet ruang lain dibuka: RUANG_ ditukar sementara dan
 * dipulihkan, dan hanya ringkasYuran_ / gunaRuang_ (agregat) yang keluar dari sini.
 */
function kiraLaporanRuang_(r) {
  const asal = { ruang: RUANG_, ss: SS_, arkib: ARKIB_, baca: BACA_SAHAJA_ };
  RUANG_ = r; SS_ = null; ARKIB_ = null; BACA_SAHAJA_ = true;
  try {
    const t = tetapan_(), dm = baca_(SH_MURID);
    const murid = dm.rows.map(x => muridDariBaris_(dm, x)).filter(m => m.kp && m.nama), ada = {};
    murid.forEach(m => { ada[m.kp] = 1; });
    const db = baca_(SH_BAYARAN);
    const bayaran = db.rows.map(x => bayaranDariBaris_(db, x)).filter(b => ada[b.kp] && !b.dipadam);
    let surat = [];
    try { const ds = baca_(SH_SURAT); surat = ds.rows.map(x => suratDariBaris_(ds, x)).filter(x => ada[x.kp] && !x.dipadam); } catch (e) {}     // tab Surat tiada: 0 surat
    return simpanLaporan_(r, t.tahun, ringkasYuran_(t, bacaYuran_(), murid, bayaran), '', true, gunaRuang_(bayaran, surat));
  } catch (e) {
    console.warn('Laporan: ruang ' + r.id + ' tidak dapat dibaca: ' + e);
    return simpanLaporan_(r, '', [], 'Google Sheet kelas ini tidak dapat dibaca.', true);
  } finally {
    RUANG_ = asal.ruang; SS_ = asal.ss; ARKIB_ = asal.arkib; BACA_SAHAJA_ = asal.baca;
  }
}

/**
 * Laporan semua kelas (admin MyKUSESS dan guru yang dibenarkan admin):
 *   → {kini, sejak, tertunda, jumlahGuru, ruang: [{id, guru, kelas: [...], rakan, dicipta, tahun, masa, aktif, guna, ralat, menunggu,
 *      baris: [...]}], ralatApdm, tiadaRuang: [kelas APDM tanpa ruang]}
 * @param {boolean|number} [sejak]  true = kira semula semua ruang daripada Sheet (butang Kira semula); nombor = cap masa `sejak` yang
 *   dipulangkan oleh panggilan terdahulu (sambungan). Tanpa nilai: ringkasan tersimpan dipakai, dan hanya ruang tanpa ringkasan dikira.
 * Satu panggilan mengira selama ±20 saat sahaja; `tertunda` > 0 bermaksud antara muka perlu memanggil lagi dengan `sejak` yang sama.
 */
function laporanYuran(sejak) {
  const saya = wajibGuru_();
  if (!bolehLapor_(saya)) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS atau guru yang dibenarkan admin boleh melihat laporan semua kelas.');
  const mula = Date.now();
  sejak = sejak === true ? mula : (Number(sejak) > 0 ? Number(sejak) : 0);
  const semua = harta_().getProperties(), ruang = [];
  Object.keys(semua).forEach(k => {
    if (k.indexOf('KL_R_') !== 0) return;
    try { const r = JSON.parse(semua[k]); if (r && r.id && r.ss) ruang.push(r); } catch (e) {}
  });
  ruang.sort((a, b) => String((a.kelas || [])[0] || '').localeCompare(String((b.kelas || [])[0] || '')) || String(a.nama).localeCompare(String(b.nama)));
  let tertunda = 0;
  const out = ruang.map(r => {
    let L = null;
    try { L = JSON.parse(semua['KL_L_' + r.id] || 'null'); } catch (e) {}
    // tiada ringkasan, ringkasan Sheet tahun lama, atau ringkasan bentuk lama (sebelum v3.9)
    if (!L || L.v !== KL_VERSI_LAPORAN || L.ss !== r.ss || !Array.isArray(L.baris)) L = null;
    if (!L || (L.dikira || 0) < sejak) {
      if (Date.now() - mula < KL_MASA_LAPORAN) L = kiraLaporanRuang_(r);
      else tertunda++;
    }
    return { id: r.id, guru: r.nama, kelas: r.kelas || [], rakan: (r.rakan || []).length, dicipta: String(r.dicipta || '').slice(0, 10),
      tahun: L ? L.tahun : '', masa: L ? L.masa : '', aktif: L ? (L.aktif || '') : '', guna: L && L.guna ? L.guna : { resit: 0, surat: 0, akhir: '' },
      ralat: L ? (L.ralat || '') : '', menunggu: !L || (L.dikira || 0) < sejak, baris: L ? L.baris : [] };
  });
  // kelas dalam APDM yang belum ada mana-mana ruang Kelasku (guru kelasnya belum menggunakan Kelasku)
  const ada = {};
  ruang.forEach(r => (r.kelas || []).forEach(k => { ada[normKelas_(k)] = 1; }));
  const apdm = kelasApdm_();
  return { kini: masaKini_(), sejak, tertunda, jumlahGuru: guru_().nama.filter(n => !tps_(n)).length, ruang: out, ralatApdm: apdm.ralat || '',     // guru bertanda TPS tidak dikira
    tiadaRuang: apdm.kelas.filter(k => !ada[normKelas_(k.nama)]).map(k => ({ kelas: k.nama, murid: k.bil })) };
}

/** Tetapan admin untuk antara muka: {pelapor: [{emel, nama}], lalai: {...}, yuran: [...], yuranAsal: bool, masa, oleh}. Admin sahaja. */
function tetapanAdmin(segar) {     // segar = true: baca semula tab MENTOR sekarang (butang Muat semula dalam kad Guru kelas)
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS.');
  return tetapanAdminKlien_(segar === true);
}
function tetapanAdminKlien_(segar) {
  const t = tetapanAdminMentah_(), g = guru_(), tl = {}, a = t.lalai || {};
  TETAPAN_LALAI.forEach(r => { tl[r[0]] = r[1]; });
  [['HAD_PENDAPATAN', a.had], ['KADAR_RENDAH', a.kadarRendah], ['KADAR_BIASA', a.kadarBiasa], ['ARAHAN_BAYARAN', a.arahan]].forEach(x => { if (x[1] != null && x[1] !== '') tl[x[0]] = x[1]; });
  const asal = !(Array.isArray(t.yuran) && t.yuran.length);
  return {
    pelapor: (t.pelapor || []).map(e => { const x = guruIkutEmel_(g, e); return { emel: e, nama: x ? x.nama : '' }; }),
    lalai: { had: Number(tl.HAD_PENDAPATAN) || 0, kadarRendah: Number(tl.KADAR_RENDAH) || 0, kadarBiasa: Number(tl.KADAR_BIASA) || 0, arahan: tl.ARAHAN_BAYARAN || '' },
    yuran: asal ? YURAN_LALAI.map(r => ({ kod: r[0], nama: r[1], amaunL: Number(r[2]) || 0, amaunP: Number(r[3]) || 0, ikutKadar: r[4] === 'Y', hari: Number(r[5]) || 0, aktif: r[7] === 'Y' }))
      : t.yuran.map(y => ({ kod: y.kod, nama: y.nama, amaunL: y.amaunL, amaunP: y.amaunP, ikutKadar: !!y.ikutKadar, hari: y.hari, aktif: !!y.aktif })),
    yuranAsal: asal,
    tahun: tahunDibuka_(), tahunMula: KL_TAHUN_MULA, tahunMaks: Number(masaKini_().slice(0, 4)) + 1,
    guruKelas: guruKelasKlien_(t, g, segar),
    moeis: Object.assign({ id: moeisFolderId_(), pautan: pautanFolder_(moeisFolderId_()), lalai: moeisFolderId_() === KL_MOEIS_FOLDER, emelPelayan: emelPelayan_() }, moeisSemak_(segar)),
    masa: t.masa || '', oleh: t.oleh || ''
  };
}
/**
 * Guru kelas untuk tab Admin (baca sahaja; sumbernya tab MENTOR):
 *   {kunci, tahun (tahun persekolahan senarai itu), ralat, emelPelayan, kelas: [{nama, bil (murid APDM), guru (NAMA PENUH dalam tab
 *    MENTOR), padan (ada dalam UsersGuru), direkod (nama guru yang ruangnya sudah merekod kelas itu BAGI TAHUN ITU) | '', beza}]}
 * Kelas APDM yang tiada dalam tab MENTOR disenaraikan dengan guru kosong; kelas tab MENTOR yang tiada dalam APDM dengan bil 0.
 */
function guruKelasKlien_(t, g, segar) {
  const gk = guruKelasPeta_(segar), semua = harta_().getProperties(), direkod = {}, mahu = tahunGuruKelas_();
  Object.keys(semua).forEach(k => {
    if (k.indexOf('KL_R_') !== 0) return;
    let r = null;
    try { r = JSON.parse(semua[k]); } catch (e) {}
    if (!r || !Array.isArray(r.kelas)) return;
    if (tahunRuang_(r, semua) !== mahu) return;     // hanya rekod yang diketahui bagi tahun senarai itu
    const x = (r.emel || []).map(e => guruIkutEmel_(g, e)).filter(Boolean)[0];
    r.kelas.forEach(n => { const kk = kunciKelas_(n); if (kk && !direkod[kk]) direkod[kk] = { nama: r.nama, indeks: x ? x.indeks : -1 }; });
  });
  const kelas = {};
  kelasApdm_().kelas.forEach(k => { kelas[kunciKelas_(k.nama)] = { nama: k.nama, bil: k.bil }; });
  Object.keys(gk.peta).forEach(k => { if (!kelas[k]) kelas[k] = { nama: gk.peta[k].kelas, bil: 0 }; });
  return { kunci: !!t.kunciGuru, tahun: mahu, ralat: gk.ralat, emelPelayan: emelPelayan_(), kelas: Object.keys(kelas).sort().map(k => {
    const p = gk.peta[k], d = direkod[k];
    return { nama: kelas[k].nama, bil: kelas[k].bil, guru: p ? p.nama : '', padan: !!p && p.indeks >= 0, direkod: d ? d.nama : '',
      beza: !!d && !!p && p.indeks >= 0 && d.indeks !== p.indeks };
  }) };
}
/**
 * Simpan tetapan admin. Hanya medan yang dihantar diubah:
 *   d.pelapor = [emel]  guru (dalam UsersGuru) yang boleh melihat laporan; maksimum 10
 *   d.lalai   = {had, kadarRendah, kadarBiasa, arahan}  nilai permulaan tab Tetapan bagi ruang guru baharu
 *   d.yuran   = [{kod, nama, amaunL, amaunP, ikutKadar, hari, aktif}]  jenis yuran permulaan bagi ruang baharu; [] = pulih nilai terbina
 *   d.tahun   = 'yyyy'  tahun persekolahan yang dibuka (KL_TAHUN_MULA hingga tahun kalendar + 1): kunci Mula tahun baharu
 *   d.moeisFolder = pautan / ID folder Drive untuk Hantar MOEIS ('' = folder terbina); mesti boleh ditulis oleh akaun deploy
 * Ruang guru sedia ada tidak disentuh.
 */
function simpanTetapanAdmin(d) {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('AKSES_DITOLAK: Hanya admin MyKUSESS.');
  d = d || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ADMIN_T_ = null;
    const t = tetapanAdminMentah_(), g = guru_();
    if (Array.isArray(d.pelapor)) {
      const lihat = {}, senarai = [];
      d.pelapor.forEach(x => {
        const e = kecil_(x), guru = guruIkutEmel_(g, e);
        if (!e) return;
        if (!guru) throw new Error('Emel ' + teks_(x) + ' tiada dalam senarai guru sekolah (UsersGuru).');
        if (lihat[guru.indeks]) return;
        lihat[guru.indeks] = 1;
        senarai.push(e);
      });
      if (senarai.length > 10) throw new Error('Maksimum 10 orang dalam Akses laporan.');
      t.pelapor = senarai;
    }
    if (d.lalai && typeof d.lalai === 'object') {
      const had = num_(d.lalai.had) || 0, rendah = num_(d.lalai.kadarRendah) || 0, biasa = num_(d.lalai.kadarBiasa) || 0;
      if (had < 0 || rendah < 0 || biasa < 0 || had > 1000000 || rendah > 1000 || biasa > 1000) throw new Error('Had pendapatan atau kadar harian tidak sah.');
      t.lalai = { had, kadarRendah: rendah, kadarBiasa: biasa, arahan: teks_(d.lalai.arahan).slice(0, 500) };
    }
    if (Array.isArray(d.yuran)) {
      const kodSah = /^[A-Z0-9_]{2,20}$/, lihat = {};
      if (d.yuran.length > 12) throw new Error('Maksimum 12 jenis yuran.');
      t.yuran = d.yuran.map(y => {
        const kod = teks_(y.kod).toUpperCase(), nama = teks_(y.nama).slice(0, 80);
        if (!kodSah.test(kod)) throw new Error('Kod yuran "' + kod + '" tidak sah (huruf besar, nombor, _ sahaja).');
        if (lihat[kod]) throw new Error('Kod yuran ' + kod + ' berulang.');
        lihat[kod] = 1;
        if (!nama) throw new Error('Nama yuran bagi ' + kod + ' diperlukan.');
        const o = { kod, nama, amaunL: Math.max(0, r2_(y.amaunL)), amaunP: Math.max(0, r2_(y.amaunP)), ikutKadar: !!y.ikutKadar, hari: Math.max(0, Math.round(Number(y.hari) || 0)), aktif: !!y.aktif };
        if (o.ikutKadar) { o.amaunL = 0; o.amaunP = 0; } else o.hari = 0;
        return o;
      });
    }
    if (d.kunciGuru != null) t.kunciGuru = !!d.kunciGuru;
    if (d.moeisFolder != null) {     // pautan atau ID folder Drive MOEIS; '' = kembali kepada folder terbina (KL_MOEIS_FOLDER)
      const id = idFolderDrive_(d.moeisFolder);
      if (teks_(d.moeisFolder) && !id) throw new Error('Pautan folder Drive tidak dikenali. Tampal pautan folder itu (https://drive.google.com/drive/folders/…).');
      if (id && id !== KL_MOEIS_FOLDER) {
        let meta = null;
        try { meta = Drive.Files.get(id, { fields: 'id,name,mimeType,trashed,capabilities(canAddChildren)', supportsAllDrives: true }); } catch (e) {}
        if (!meta || meta.mimeType !== KL_MIME_FOLDER || meta.trashed) throw new Error('Folder itu tidak dapat dibuka oleh akaun pelayan Kelasku (' + emelPelayan_() + '). Kongsikan folder itu kepada akaun tersebut sebagai Editor, kemudian cuba lagi.');
        if (meta.capabilities && meta.capabilities.canAddChildren === false) throw new Error('Akaun pelayan Kelasku (' + emelPelayan_() + ') hanya boleh melihat folder itu. Jadikan akaun tersebut Editor, kemudian cuba lagi.');
        t.moeisFolder = id;
      } else delete t.moeisFolder;
    }
    if (d.tahunGuru != null && d.tahunGuru !== '') {     // tahun persekolahan senarai guru kelas (tab MENTOR)
      const n = Number(teks_(d.tahunGuru)), maks = Number(masaKini_().slice(0, 4)) + 1;
      if (!/^20\d\d$/.test(teks_(d.tahunGuru)) || n < KL_TAHUN_MULA || n > maks) throw new Error('Tahun senarai guru kelas mesti antara ' + KL_TAHUN_MULA + ' dan ' + maks + '.');
      t.tahunGuru = String(n);
    }
    if (d.tahun != null && d.tahun !== '') {
      const n = Number(teks_(d.tahun)), maks = Number(masaKini_().slice(0, 4)) + 1;
      if (!/^20\d\d$/.test(teks_(d.tahun)) || n < KL_TAHUN_MULA || n > maks) throw new Error('Tahun persekolahan mesti antara ' + KL_TAHUN_MULA + ' dan ' + maks + '.');
      t.tahun = String(n);
    }
    t.masa = masaKini_().slice(0, 16); t.oleh = saya.nama;
    harta_().setProperty('KL_ADMIN', JSON.stringify(t));
    ADMIN_T_ = t;
    return tetapanAdminKlien_();
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Hantar MOEIS ============================
 * Laporan kehadiran bulanan setiap kelas (PDF yang dimuat turun daripada MOEIS) dihantar oleh guru ke folder Google Drive sekolah:
 *   {folder induk} / TINGKATAN {n} / {n}{KELAS}… / "T{n} {KELAS} - {BULAN} {TAHUN}.pdf"
 * Dipindahkan daripada Guruku (v3.19.0; pengguna, 9 Dis 2026: "fungsinya lebih kepada guru kelas/mentor"). Susunan folder dan nama fail
 * SAMA dengan Guruku (HantarMoeis.gs), jadi laporan yang pernah dihantar melalui Guruku terus dikira sudah dihantar.
 *   - Semua guru dalam UsersGuru boleh menghantar dan melihat status SEMUA kelas, termasuk guru yang bukan guru kelas (keputusan
 *     pengguna): wajibGuru_() sahaja, BUKAN akses_(), jadi guru tanpa ruang Kelasku pun boleh.
 *   - Status dibaca TERUS daripada folder Drive (tiada tab / Sheet): satu kelas sudah dihantar jika FOLDER KELASnya mengandungi fail bagi
 *     bulan itu. Bulan dikenal pasti daripada nama fail (moeisHurai_), kerana guru juga memuat naik terus ke Drive dengan nama bebas
 *     ("NOVEMBER.pdf", "BULAN 11.pdf", "11 NOV 2026 …"). Senarai folder dicache 6 jam, senarai fail 10 minit; dikemas kini selepas hantar.
 *   - Satu kelas dihantar SEKALI bagi satu bulan: penghantaran kedua ditolak. Fail yang tersilap dibuang terus dalam folder Drive.
 * Folder induk: KL_MOEIS_FOLDER, atau folder yang ditetapkan admin (tab Admin → Tetapan → Folder MOEIS; KL_ADMIN.moeisFolder).
 */
const KL_MOEIS_FOLDER = '1tgG0ccmrOzKEzlnp4eIqrYHJsLO_5kNg';
const KL_MOEIS_MAKS_MB = 10;
const KL_MOEIS_BULAN = ['JANUARI', 'FEBRUARI', 'MAC', 'APRIL', 'MEI', 'JUN', 'JULAI', 'OGOS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DISEMBER'];
const KL_MIME_FOLDER = 'application/vnd.google-apps.folder';
const KL_MOEIS_CACHE_FOLDER = 21600;     // saat: senarai folder tingkatan dan kelas
const KL_MOEIS_CACHE_STATUS = 600;       // saat: senarai fail setiap folder kelas (semua bulan)

/** Nama untuk dipadankan: huruf besar dan nombor sahaja ("1 BERLIAN - Pn. Aminah" → "1BERLIANPNAMINAH"), seperti Guruku. */
function kunciMoeis_(s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
/** ID folder Drive daripada pautan folder atau ID itu sendiri; '' jika tidak dikenali. */
function idFolderDrive_(v) {
  const s = teks_(v), m = /\/folders\/([-\w]{15,})/.exec(s) || /[?&]id=([-\w]{15,})/.exec(s) || /^([-\w]{15,})$/.exec(s);
  return m ? m[1] : '';
}
function moeisFolderId_() { return idFolderDrive_(tetapanAdminMentah_().moeisFolder) || KL_MOEIS_FOLDER; }

/** Kelas daripada APDM untuk MOEIS: [{nama: '1 BERLIAN', n: 1, k: 'BERLIAN', kunci: '1BERLIAN'}]; kurungan seperti "(DLP)" dibuang. */
function moeisKelas_() {
  const a = kelasApdm_(), lihat = {}, out = [];
  if (a.ralat && !a.kelas.length) throw new Error('Senarai kelas APDM tidak dapat dibaca buat masa ini. Cuba lagi sebentar.');
  a.kelas.forEach(x => {
    const nama = kunciKelas_(x.nama), m = /^(\d)\s+(.+)$/.exec(nama);
    if (!m || lihat[nama]) return;
    lihat[nama] = 1;
    out.push({ nama, n: Number(m[1]), k: m[2], kunci: kunciMoeis_(nama) });
  });
  return out.sort((x, y) => (x.nama < y.nama ? -1 : 1));
}

/** Bulan yang diminta: {tahun, bulan}. Bulan akan datang ditolak (laporannya belum wujud). */
function moeisBulan_(d) {
  const tahun = Number(d && d.tahun), bulan = Number(d && d.bulan), kini = masaKini_();
  if (!(tahun >= 2020 && tahun < 2100) || !(bulan >= 1 && bulan <= 12) || tahun !== Math.floor(tahun) || bulan !== Math.floor(bulan)) throw new Error('Bulan laporan tidak sah.');
  if (tahun * 12 + bulan > Number(kini.slice(0, 4)) * 12 + Number(kini.slice(5, 7))) throw new Error('Bulan ' + KL_MOEIS_BULAN[bulan - 1] + ' ' + tahun + ' belum bermula.');
  return { tahun, bulan };
}

/**
 * Anak setiap folder dalam `ids` → [[fail, …], …] mengikut susunan ids. SATU pertanyaan bagi SATU folder, semuanya dihantar serentak
 * (UrlFetchApp.fetchAll ke Drive REST v3; Shared Drive disokong). JANGAN gabungkan beberapa `'x' in parents` dengan OR dalam satu
 * pertanyaan: Drive memulangkan hasil yang TIDAK LENGKAP tanpa ralat (disahkan pada folder sebenar, 9 Dis 2026: 2 daripada 25 folder
 * kelas dan 0 daripada 36 fail, sedangkan pertanyaan satu folder demi satu memulangkan semuanya).
 */
function moeisIsi_(ids, syarat, medan) {
  const out = ids.map(() => []);
  if (!ids.length) return out;
  const token = ScriptApp.getOAuthToken();
  const url = (id, halaman) => 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("'" + id + "' in parents and " + syarat) +
    '&fields=' + encodeURIComponent('nextPageToken,files(' + medan + ')') + '&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true' +
    (halaman ? '&pageToken=' + encodeURIComponent(halaman) : '');
  let baki = ids.map((id, i) => ({ i, id, halaman: '' }));
  for (let pusingan = 0; baki.length && pusingan < 10; pusingan++) {
    const jawapan = UrlFetchApp.fetchAll(baki.map(b => ({ url: url(b.id, b.halaman), headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true })));
    const lagi = [];
    jawapan.forEach((r, k) => {
      if (r.getResponseCode() !== 200) throw new Error('Folder Drive MOEIS tidak dapat dibaca buat masa ini (HTTP ' + r.getResponseCode() + '). Cuba lagi sebentar.');
      const j = JSON.parse(r.getContentText());
      (j.files || []).forEach(x => out[baki[k].i].push(x));
      if (j.nextPageToken) lagi.push({ i: baki[k].i, id: baki[k].id, halaman: j.nextPageToken });
    });
    baki = lagi;
  }
  return out;
}

/**
 * Folder MOEIS: {id, nama, tulis, ting: [{id, nama}], sub: [{id, nama, induk}]}. ting = subfolder "TINGKATAN n" dalam folder induk;
 * sub = folder kelas di bawahnya. Dicache 6 jam; segar = baca semula sekarang. Melontar ralat jika folder induk tidak dapat dibuka
 * oleh akaun deploy (senarai Drive sendiri hanya kosong bagi folder tanpa akses, jadi folder itu dibuka dahulu).
 */
function moeisFolder_(segar) {
  const induk = moeisFolderId_(), cache = CacheService.getScriptCache(), kunci = 'kl_moeis_f2_' + induk;
  if (!segar) {
    const s = cache.get(kunci);
    if (s) { try { return JSON.parse(s); } catch (e) {} }
  }
  let meta;
  try { meta = Drive.Files.get(induk, { fields: 'id,name,mimeType,trashed,capabilities(canAddChildren)', supportsAllDrives: true }); }
  catch (e) { throw new Error('Folder Drive MOEIS tidak dapat dibuka oleh pelayan Kelasku. Maklumkan admin MyKUSESS.'); }
  if (!meta || meta.mimeType !== KL_MIME_FOLDER || meta.trashed) throw new Error('Folder Drive MOEIS tidak dijumpai (bukan folder, atau sudah dibuang). Maklumkan admin MyKUSESS.');
  const folder = "mimeType = '" + KL_MIME_FOLDER + "' and trashed = false", ikutNama = (x, y) => (String(x.nama) < String(y.nama) ? -1 : 1);
  const ting = moeisIsi_([induk], folder, 'id,name')[0].filter(x => /^TINGKATAN\d/.test(kunciMoeis_(x.name))).slice(0, 20).map(x => ({ id: x.id, nama: String(x.name) })).sort(ikutNama);
  const sub = [];
  moeisIsi_(ting.map(t => t.id), folder, 'id,name').forEach((senarai, i) => {
    senarai.map(x => ({ id: x.id, nama: String(x.name), induk: ting[i].id })).sort(ikutNama).forEach(x => sub.push(x));
  });
  const out = { id: induk, nama: meta.name || '', tulis: !(meta.capabilities && meta.capabilities.canAddChildren === false), ting, sub };
  try { cache.put(kunci, JSON.stringify(out), KL_MOEIS_CACHE_FOLDER); } catch (e) {}
  return out;
}

/** Semakan folder MOEIS untuk admin (kad Folder MOEIS) dan doGet ?semak=moeis: tidak pernah melontar ralat. */
function moeisSemak_(segar) {
  try {
    const f = moeisFolder_(segar);
    return { baca: true, tulis: !!f.tulis, nama: f.nama, tingkatan: f.ting.length, kelas: f.sub.length, ralat: '' };
  } catch (e) {
    return { baca: false, tulis: false, nama: '', tingkatan: 0, kelas: 0, ralat: String((e && e.message) || e).slice(0, 300) };
  }
}

/* Bulan dikenal pasti daripada NAMA FAIL. Guru juga memuat naik laporan terus ke folder kelas dengan nama bebas ("NOVEMBER.pdf",
 * "11 NOV 2026 kehadiran_kelas_sebulan.pdf", "BULAN 11.pdf", "kehadiran_kelas_2B bln 11.pdf", "nov.pdf", "11 NOVEMBER.pdf" …), jadi nama
 * gaya Guruku ("T3 BERLIAN - NOVEMBER 2026.pdf") hanyalah satu daripada bentuknya. Kelas ditentukan oleh FOLDER, bukan nama fail. */
const KL_MOEIS_KATA = [['JANUARI', 'JAN', 'JANUARY'], ['FEBRUARI', 'FEB', 'FEBRUARY'], ['MAC', 'MARCH', 'MAR'], ['APRIL', 'APR'], ['MEI', 'MAY'], ['JUN', 'JUNE'],
  ['JULAI', 'JUL', 'JULY'], ['OGOS', 'OGO', 'AUGUST', 'AUG'], ['SEPTEMBER', 'SEPT', 'SEP'], ['OKTOBER', 'OKT', 'OCTOBER', 'OCT'], ['NOVEMBER', 'NOV'], ['DISEMBER', 'DIS', 'DECEMBER', 'DEC']];
const KL_MOEIS_KELONGGARAN = 3 * 86400000;     // ms: fail tanpa tahun yang dicipta beberapa hari sebelum bulan itu bermula masih dikira
/**
 * Bulan dan tahun yang dinyatakan oleh nama fail → {bulan: [1..12, …], tahun: yyyy | 0}.
 *   1. perkataan bulan (Melayu, singkatan atau Inggeris) sebagai perkataan penuh: "kehadiran_kelas_MAC", "December2026Kehadiran", "5M DIS";
 *   2. jika tiada: "BULAN 11" / "bln 11" / "bulan6";
 *   3. jika tiada: nombor di pangkal nama, hanya apabila jelas ia bulan ("03 kehadiran", "10 laporan", "3. kehadiran", "11"); nombor satu
 *      digit yang lain ("1 DELIMA …") ialah tingkatan, bukan bulan.
 * Tahun hanya daripada empat digit (20xx); "26" tidak ditafsir sebagai tahun.
 */
function moeisHurai_(nama) {
  const asas = String(nama == null ? '' : nama).toUpperCase().replace(/\.[A-Z0-9]{2,5}$/, '');
  const kata = asas.replace(/([A-Z])(\d)/g, '$1 $2').replace(/(\d)([A-Z])/g, '$1 $2').split(/[^A-Z0-9]+/).filter(Boolean);
  const bulan = [], tambah = b => { if (bulan.indexOf(b) < 0) bulan.push(b); };
  let tahun = 0;
  kata.forEach(k => {
    if (/^20\d\d$/.test(k)) tahun = Number(k);
    KL_MOEIS_KATA.forEach((senarai, i) => { if (senarai.indexOf(k) >= 0) tambah(i + 1); });
  });
  if (!bulan.length) {
    kata.forEach((k, i) => { if ((k === 'BULAN' || k === 'BLN') && /^(0?[1-9]|1[0-2])$/.test(kata[i + 1] || '')) tambah(Number(kata[i + 1])); });
  }
  if (!bulan.length) {
    const m = /^\s*(0[1-9]|1[0-2])(?!\d)/.exec(asas) || /^\s*([1-9])\s*[.)]/.exec(asas) || /^\s*([1-9]|1[0-2])\s*$/.exec(asas);
    if (m) tambah(Number(m[1]));
  }
  return { bulan, tahun };
}
/**
 * Adakah fail itu laporan bagi {tahun, bulan}? Nama dengan tahun: tahun itu mesti sama. Nama tanpa tahun ("NOVEMBER.pdf"): fail itu
 * milik bulan tersebut yang paling hampir SEBELUM ia dicipta, iaitu dicipta dalam tempoh setahun dari permulaan bulan itu (supaya
 * "NOVEMBER.pdf" tahun ini tidak dikira sebagai November tahun depan jika folder yang sama terus digunakan).
 */
function moeisPadan_(nama, dicipta, tahun, bulan) {
  const h = moeisHurai_(nama);
  if (h.bulan.indexOf(bulan) < 0) return false;
  if (h.tahun) return h.tahun === tahun;
  const t = new Date(dicipta).getTime();
  if (isNaN(t)) return true;
  return t >= Date.UTC(tahun, bulan - 1, 1) - KL_MOEIS_KELONGGARAN && t < Date.UTC(tahun + 1, bulan - 1, 1) - KL_MOEIS_KELONGGARAN;
}
/** Nama penghantar: daripada keterangan fail ("Dihantar melalui … oleh NAMA (emel) pada …"), selainnya nama pemilik fail dalam Drive. */
function moeisOleh_(x) {
  const m = /oleh\s+(.+?)\s+\(/.exec(String(x.description || ''));
  return ruang_(m ? m[1] : ((x.owners || [])[0] || {}).displayName || '').slice(0, 80);
}

/**
 * Semua fail dalam setiap folder kelas: {masa 'HH:mm', fail: {idFolderKelas: [{i (id), n (nama), c (createdTime), o (penghantar)}]}}.
 * Satu bacaan meliputi semua bulan, jadi menukar bulan tidak membaca Drive semula. Dicache 10 minit, satu kunci bagi satu folder
 * tingkatan (had CacheService 100 KB setiap kunci); segar = baca semula sekarang.
 */
function moeisData_(f, segar) {
  const cache = CacheService.getScriptCache(), kunci = f.ting.map(t => 'kl_moeis_d1_' + t.id), out = { masa: masaKini_().slice(11, 16), fail: {} };
  if (!segar && kunci.length) {
    const ada = cache.getAll(kunci);
    if (kunci.every(k => ada[k])) {
      try {
        kunci.forEach((k, i) => { const d = JSON.parse(ada[k]); if (!i) out.masa = d.masa; Object.keys(d.f).forEach(id => { out.fail[id] = d.f[id]; }); });
        return out;
      } catch (e) { out.fail = {}; }
    }
  }
  const isi = moeisIsi_(f.sub.map(s => s.id), "mimeType != '" + KL_MIME_FOLDER + "' and trashed = false", 'id,name,createdTime,description,owners(displayName)');
  const simpan = {};
  f.ting.forEach(t => { simpan['kl_moeis_d1_' + t.id] = { masa: out.masa, f: {} }; });
  f.sub.forEach((s, i) => {
    out.fail[s.id] = isi[i].map(x => ({ i: x.id, n: String(x.name || ''), c: x.createdTime || '', o: moeisOleh_(x) }));
    if (simpan['kl_moeis_d1_' + s.induk]) simpan['kl_moeis_d1_' + s.induk].f[s.id] = out.fail[s.id];
  });
  Object.keys(simpan).forEach(k => { try { cache.put(k, JSON.stringify(simpan[k]), KL_MOEIS_CACHE_STATUS); } catch (e) {} });
  return out;
}

/**
 * Status penghantaran satu bulan:
 *   {tahun, bulan, namaBulan, folder (pautan), kelas: [{nama, n, hantar: null | {nama (fail), url, pada 'yyyy-MM-dd HH:mm', oleh, bil}}],
 *    sudah, jumlah, dikira 'HH:mm'}
 * Satu kelas sudah dihantar jika folder kelasnya (nama tanpa simbol bermula dengan {n}{KELAS}, cth "1BERLIAN-…") mengandungi fail bagi
 * bulan itu (moeisPadan_); fail terbaharu dipaparkan dan `bil` = bilangan fail bulan itu.
 */
function moeisStatus_(tahun, bulan, segar) {
  const kelas = moeisKelas_(), f = moeisFolder_(segar), d = moeisData_(f, segar), kunciFolder = f.sub.map(s => kunciMoeis_(s.nama));
  const out = { tahun, bulan, namaBulan: KL_MOEIS_BULAN[bulan - 1], folder: pautanFolder_(f.id), sudah: 0, jumlah: kelas.length, dikira: d.masa,
    kelas: kelas.map(c => {
      const padan = [];
      f.sub.forEach((s, i) => {
        if (kunciFolder[i].indexOf(c.kunci) !== 0) return;
        (d.fail[s.id] || []).forEach(x => { if (moeisPadan_(x.n, x.c, tahun, bulan)) padan.push(x); });
      });
      padan.sort((a, b) => (String(a.c) < String(b.c) ? 1 : -1));
      return { nama: c.nama, n: c.n, hantar: padan.length ? moeisButir_(padan[0], padan.length) : null };
    }) };
  out.sudah = out.kelas.filter(c => c.hantar).length;
  return out;
}
function moeisButir_(x, bil) {
  let pada = '';
  try { pada = Utilities.formatDate(new Date(x.c), KL_TZ, 'yyyy-MM-dd HH:mm'); } catch (e) {}
  return { nama: x.n, url: pautanFail_(x.i), pada, oleh: x.o || '', bil };
}

/** API: status penghantaran MOEIS bagi {tahun, bulan}; segar = baca semula folder Drive sekarang. Mana-mana guru dalam UsersGuru. */
function statusMoeis(d) {
  wajibGuru_();
  const b = moeisBulan_(d);
  return moeisStatus_(b.tahun, b.bulan, !!(d && d.segar === true));
}

/** Subfolder yang namanya (tanpa simbol) sama dengan `awalan`, atau yang pertama bermula dengannya; dicipta jika tiada. Seperti Guruku. */
function moeisAnak_(induk, awalan, namaBaharu) {
  const k = kunciMoeis_(awalan), it = induk.getFolders();
  let padan = null;
  while (it.hasNext()) {
    const f = it.next(), n = kunciMoeis_(f.getName());
    if (n === k) return f;
    if (!padan && n.indexOf(k) === 0) padan = f;
  }
  return padan || induk.createFolder(namaBaharu);
}

/**
 * API: hantar laporan MOEIS satu kelas. d = {kelas: '1 BERLIAN', tahun, bulan, b64 (PDF, had 10 MB)}. Mana-mana guru dalam UsersGuru.
 * Pulangkan {fail: {nama, url, laluan}, status} (status = statusMoeis bulan itu dengan kelas ini sudah bertanda dihantar).
 */
function hantarMoeis(d) {
  const saya = wajibGuru_();
  d = d || {};
  const b = moeisBulan_(d), nama = kunciKelas_(d.kelas), c = moeisKelas_().filter(x => x.nama === nama)[0];
  if (!c) throw new Error('Kelas ' + (nama || '(kosong)') + ' tiada dalam senarai kelas APDM.');
  const b64 = String(d.b64 || '');
  if (!b64) throw new Error('Pilih fail PDF laporan dahulu.');
  if (b64.length > Math.ceil(KL_MOEIS_MAKS_MB * 1024 * 1024 * 4 / 3) + 4) throw new Error('Fail melebihi ' + KL_MOEIS_MAKS_MB + ' MB.');
  let bait;
  try { bait = Utilities.base64Decode(b64); } catch (e) { throw new Error('Fail rosak. Pilih semula fail PDF itu.'); }
  if (bait.length < 5 || String.fromCharCode(bait[0] & 255, bait[1] & 255, bait[2] & 255, bait[3] & 255) !== '%PDF') throw new Error('Fail mesti PDF (laporan kehadiran yang dimuat turun daripada MOEIS).');
  const bulanNama = KL_MOEIS_BULAN[b.bulan - 1], cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);     // dua guru tidak mencipta folder atau fail yang sama serentak
  try {
    let induk;
    try { induk = DriveApp.getFolderById(moeisFolderId_()); }
    catch (e) { throw new Error('Folder Drive MOEIS tidak dapat dibuka oleh pelayan Kelasku. Maklumkan admin MyKUSESS.'); }
    let fTing, fKelas, fail, namaFail;
    try {
      fTing = moeisAnak_(induk, 'TINGKATAN ' + c.n, 'TINGKATAN ' + c.n);
      fKelas = moeisAnak_(fTing, c.kunci, c.kunci);
    } catch (e) { throw new Error('Folder kelas dalam Drive MOEIS tidak dapat disediakan (pelayan Kelasku tiada kebenaran menulis). Maklumkan admin MyKUSESS.'); }
    // sudah dihantar (melalui Kelasku atau Guruku, atau dimuat naik terus ke Drive)? Satu kelas, satu laporan bagi satu bulan
    const kunciData = 'kl_moeis_d1_' + fTing.getId(), it = fKelas.getFiles();
    while (it.hasNext()) {
      const x = it.next();
      if (x.isTrashed() || !moeisPadan_(x.getName(), x.getDateCreated().getTime(), b.tahun, b.bulan)) continue;
      const m = /oleh\s+(.+?)\s+\(/.exec(String(x.getDescription() || ''));
      cache.remove(kunciData);     // status yang dicache sudah lapuk
      throw new Error('SUDAH_DIHANTAR: Laporan ' + c.nama + ' bagi ' + bulanNama + ' ' + b.tahun + ' sudah dihantar' + (m ? ' oleh ' + ruang_(m[1]) : '') +
        ' (fail "' + x.getName() + '"). Jika fail itu tersilap, minta admin MyKUSESS membuangnya dalam folder Drive, kemudian hantar semula.');
    }
    const asas = 'T' + c.n + ' ' + c.k + ' - ' + bulanNama + ' ' + b.tahun;
    namaFail = asas + '.pdf';
    for (let i = 2; fKelas.getFilesByName(namaFail).hasNext(); i++) namaFail = asas + ' (' + i + ').pdf';
    try { fail = fKelas.createFile(Utilities.newBlob(bait, 'application/pdf', namaFail)); }
    catch (e) { throw new Error('Fail tidak dapat disimpan dalam folder Drive MOEIS (pelayan Kelasku tiada kebenaran menulis). Maklumkan admin MyKUSESS.'); }
    const pada = masaKini_().slice(0, 16);
    try { fail.setDescription('Dihantar melalui Kelasku oleh ' + saya.nama + ' (' + saya.emel + ') pada ' + pada); } catch (e) {}
    // folder kelas baharu dicipta: senarai folder yang dicache sudah lapuk
    let peta = null;
    try { peta = JSON.parse(cache.get('kl_moeis_f2_' + induk.getId()) || 'null'); } catch (e) {}
    const lapuk = !peta || !peta.sub.some(x => x.id === fKelas.getId());
    let status;
    try { status = moeisStatus_(b.tahun, b.bulan, lapuk); }
    catch (e) { status = { tahun: b.tahun, bulan: b.bulan, namaBulan: bulanNama, folder: pautanFolder_(induk.getId()), sudah: 0, jumlah: 0, dikira: pada.slice(11), kelas: moeisKelas_().map(x => ({ nama: x.nama, n: x.n, hantar: null })) }; }
    // senarai Drive mungkin belum membawa fail yang baru dicipta: ia dimasukkan ke dalam data yang dicache dan kelas ini ditanda terus
    try {
      const d = JSON.parse(cache.get(kunciData) || 'null');
      if (d && !(d.f[fKelas.getId()] || []).some(x => x.i === fail.getId())) {
        (d.f[fKelas.getId()] = d.f[fKelas.getId()] || []).push({ i: fail.getId(), n: namaFail, c: new Date().toISOString(), o: saya.nama });
        cache.put(kunciData, JSON.stringify(d), KL_MOEIS_CACHE_STATUS);
      }
    } catch (e) {}
    status.kelas.forEach(x => {
      if (x.nama === c.nama) x.hantar = { nama: namaFail, url: fail.getUrl(), pada, oleh: saya.nama, bil: Math.max(1, x.hantar ? x.hantar.bil : 0) };
    });
    status.jumlah = status.kelas.length;
    status.sudah = status.kelas.filter(x => x.hantar).length;
    return { fail: { nama: namaFail, url: fail.getUrl(), laluan: fTing.getName() + ' \u203a ' + fKelas.getName() + ' \u203a ' + namaFail }, status };
  } finally {
    lock.releaseLock();
  }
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
    ingat: tarikhStr_(n_(d, row, 'Peringatan Terakhir'), 'yyyy-MM-dd HH:mm'),
    catatan: teks_(n_(d, row, 'Catatan')),
    penyataId: teks_(n_(d, row, 'Penyata ID')),
    penyataUrl: teks_(n_(d, row, 'Penyata ID')) ? pautanFail_(teks_(n_(d, row, 'Penyata ID'))) : ''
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
      if (resitId && !resitDikongsi_(resitId, d.id)) buangFail_(resitId);     // slip pukal penaja yang masih dipakai rekod murid lain dikekalkan
      resitId = f.id; resitUrl = f.url;
    } else if (d.buangResit && resitId) {
      if (!resitDikongsi_(resitId, d.id)) buangFail_(resitId);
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
    const amaran = kemasPenyataSenyap_(g, m.kp);
    const out = muat_(g);
    out.idSimpan = id;
    if (amaran) out.amaran = amaran;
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
    const amaran = kemasPenyataSenyap_(g, b0.kp);
    const out = muat_(g);
    if (amaran) out.amaran = amaran;
    return out;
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
    const amaran = row ? kemasPenyataSenyap_(g, kp) : '';
    const out = muat_(g);
    out.kpSimpan = kp;
    if (amaran) out.amaran = amaran;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Murid yang ditaja (v3.16.0): isytihar pukal, kemudian rekod bayaran pukal penaja ----------
 * Aliran kerja guru (ditetapkan pengguna, 9 Dis 2026): (1) guru menerima senarai murid yang ditaja; (2) guru mengisytiharkan mereka
 * (tetapkanPenaja, atau Butiran murid): yuran yang ditaja tidak dituntut daripada penjaga, bayar = 0 dan baki penaja = caj; (3) guru
 * menerima slip bayaran pukal bank daripada penaja; (4) guru merekodnya sekali (simpanBayaranPenaja): bayar = caj, baki = 0.
 * Mengisytihar TIDAK merekod apa-apa bayaran (bayaran automatik v3.15.0 dibuang dalam v3.16.0). */

/**
 * Isytihar murid yang ditaja secara pukal. d = {penaja, ditaja: [kod yuran] (kosong = semua yuran), kp: [No. KP]}.
 * penaja kosong = buang penaja daripada murid itu. Hanya medan Penaja dan Yuran Ditaja yang diubah; tiada bayaran direkod atau dipadam.
 */
function tetapkanPenaja(d) {
  const g = akses_();
  d = d || {};
  const penaja = teks_(d.penaja).slice(0, 80), sah = {};
  bacaYuran_().forEach(y => { sah[y.kod] = 1; });
  const ditaja = !penaja ? [] : (Array.isArray(d.ditaja) ? d.ditaja : []).map(k => teks_(k).toUpperCase()).filter((k, i, s) => sah[k] && s.indexOf(k) === i);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const dm = baca_(SH_MURID), mahu = {}, penyata = [];
    (Array.isArray(d.kp) ? d.kp : []).slice(0, 500).forEach(k => { mahu[kp_(k)] = 1; });
    if (!Object.keys(mahu).length) throw new Error('Tanda sekurang-kurangnya seorang murid.');
    let bil = 0;
    dm.rows.forEach(r => {
      const kp = kp_(n_(dm, r, 'No KP'));
      if (!mahu[kp]) return;
      const lama = teks_(n_(dm, r, 'Penaja')), lamaDitaja = senaraiKod_(n_(dm, r, 'Yuran Ditaja')).join(',');
      if (lama === penaja && lamaDitaja === ditaja.join(',')) return;
      tulisBaris_(dm, SH_MURID, r.baris, [barisBaru_(dm, { 'Penaja': penaja, 'Yuran Ditaja': ditaja.join(',') }, r.r)]);
      log_(g, 'UBAH_MURID', { kp, nama: teks_(n_(dm, r, 'Nama')) }, 'Penaja: ' + (lama || '-') + ' → ' + (penaja || '-') +
        '; Yuran Ditaja: ' + (lamaDitaja || '-') + ' → ' + (ditaja.join(',') || '-'));
      bil++;
      if (teks_(n_(dm, r, 'Penyata ID'))) penyata.push(kp);
    });
    SpreadsheetApp.flush();
    const amaran = penyata.map(kp => kemasPenyataSenyap_(g, kp)).filter(Boolean);
    const out = muat_(g);
    out.bilPenaja = bil;
    if (amaran.length) out.amaran = amaran.slice(0, 3).join(' ');
    return out;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Rekod satu bayaran pukal penaja (satu slip bank) untuk ramai murid sekali gus.
 * d = {penaja, tarikh: 'yyyy-MM-dd', rujukan, bank, catatan, kp: [No. KP murid dalam slip itu], kod: [kod yuran] (kosong = semua yuran
 *      yang ditaja), jumlah (pilihan: jumlah yang dipaparkan kepada guru), resit: {b64} (slip, disimpan SEKALI)}
 * Bagi setiap murid itu yang penajanya `penaja`: setiap yuran yang ditaja dan masih berbaki mendapat baris bayaran bagi baki
 * penajanya (bakiTaja = caj - sudah dibayar), jadi bayar = caj dan baki = 0. Satu rekod (ID sendiri) bagi setiap murid, supaya resit,
 * penyata, Sampah dan log berfungsi seperti bayaran biasa; semuanya berkongsi No. rujukan dan fail slip yang sama (resitDikongsi_).
 * Kaedah `Tajaan` (htmlResit_ menamakan penaja). Murid tanpa baki penaja dilangkau; tiada langsung = ralat, tiada apa ditulis.
 * `jumlah` diberi dan tidak sama dengan kiraan pelayan (rekod berubah sejak dipaparkan) = ditolak, supaya amaun yang direkod sentiasa
 * amaun yang guru padankan dengan slip. → muat_() + penajaBayar: {bil (murid), jumlah (RM), id: [...]}
 */
function simpanBayaranPenaja(d) {
  const g = akses_();
  d = d || {};
  const penaja = teks_(d.penaja);
  if (!penaja) throw new Error('Pilih penaja.');
  const tarikh = keTarikh_(d.tarikh);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const t = tetapan_(), yuran = bacaYuran_(), dm = baca_(SH_MURID), db = baca_(SH_BAYARAN);
    const mahu = {}, kodMahu = {}, ikutKp = {}, idAda = {};
    (Array.isArray(d.kp) ? d.kp : []).slice(0, 500).forEach(k => { mahu[kp_(k)] = 1; });
    const kod = (Array.isArray(d.kod) ? d.kod : []).map(k => teks_(k).toUpperCase()).filter(Boolean);
    kod.forEach(k => { kodMahu[k] = 1; });
    db.rows.forEach(r => {
      const b = bayaranDariBaris_(db, r);
      idAda[b.id] = 1;
      if (!b.dipadam) (ikutKp[b.kp] = ikutKp[b.kp] || []).push(b);
    });
    const senarai = [];
    dm.rows.forEach(r => {
      const m = muridDariBaris_(dm, r);
      if (!m.kp || !mahu[m.kp] || kecil_(m.penaja) !== kecil_(penaja)) return;
      const item = kira_(m, yuran, t, ikutKp[m.kp] || []).baris.filter(x => x.bakiTaja > 0 && (!kod.length || kodMahu[x.y.kod]))
        .map(x => ({ kod: x.y.kod, amaun: x.bakiTaja }));
      if (item.length) senarai.push({ m, item });
    });
    if (!senarai.length) throw new Error('Tiada baki penaja untuk direkod bagi murid yang ditanda.');
    const jumlah = r2_(senarai.reduce((s, x) => s + x.item.reduce((j, i) => j + i.amaun, 0), 0));
    if (d.jumlah != null && d.jumlah !== '' && Math.abs(r2_(d.jumlah) - jumlah) > 0.005)
      throw new Error('Jumlah bayaran penaja telah berubah (kini RM ' + jumlah.toFixed(2) + '). Muat semula dan semak senarai murid sebelum merekod.');

    let resitId = '', resitUrl = '';
    if (d.resit && d.resit.b64) {
      const f = simpanFail_('Resit', 'Penaja_' + penaja + '_' + Utilities.formatDate(new Date(), KL_TZ, 'yyyyMMdd_HHmmss'), d.resit.b64);
      resitId = f.id; resitUrl = f.url;
    }
    const idUnik = () => { let id; do { id = idBaru_('B'); } while (idAda[id]); idAda[id] = 1; return id; };     // ramai murid dalam saat yang sama
    const masa = new Date(), rujukan = teks_(d.rujukan).slice(0, 80), bank = teks_(d.bank).slice(0, 40);
    const catatan = (teks_(d.catatan) || 'Bayaran pukal penaja: ' + penaja).slice(0, 300), data = [], id = [];
    senarai.forEach(x => {
      const idMurid = idUnik();
      id.push(idMurid);
      x.item.forEach(i => data.push(barisBaru_(db, {
        'ID': idMurid, 'No KP': x.m.kp, 'Nama': x.m.nama, 'Kelas': x.m.kelas, 'Kod Yuran': i.kod, 'Amaun': i.amaun,
        'Tarikh Bayar': tarikh, 'No Rujukan': rujukan, 'Kaedah': KL_KAEDAH_TAJAAN, 'Bank': bank, 'Resit ID': resitId, 'Resit URL': resitUrl,
        'Catatan': catatan, 'Direkod Oleh': oleh_(g), 'Masa Rekod': masa
      })));
    });
    tambahBaris_(db, SH_BAYARAN, data);
    senarai.forEach((x, i) => log_(g, 'TAMBAH_BAYARAN', x.m, id[i] + ' · bayaran pukal penaja ' + penaja + ' · ' +
      ringkasBayaran_(x.item.map(y => ({ kod: y.kod, amaun: y.amaun, tarikh: d.tarikh, rujukan, resitId })))));
    SpreadsheetApp.flush();
    const amaran = senarai.filter(x => x.m.penyataId).map(x => kemasPenyataSenyap_(g, x.m.kp)).filter(Boolean);
    const out = muat_(g);
    out.penajaBayar = { bil: senarai.length, jumlah, id };
    if (amaran.length) out.amaran = amaran.slice(0, 3).join(' ');
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Benar jika lampiran resit itu masih dirujuk oleh rekod bayaran LAIN (slip pukal penaja dikongsi oleh rekod beberapa murid),
 *  termasuk rekod dalam Sampah: fail seperti itu tidak boleh dibuang apabila satu daripada rekodnya diedit atau dipadam kekal. */
function resitDikongsi_(resitId, idBayaran) {
  if (!resitId) return false;
  const db = baca_(SH_BAYARAN);
  return db.rows.some(r => teks_(n_(db, r, 'Resit ID')) === resitId && teks_(n_(db, r, 'ID')) !== teks_(idBayaran));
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
  const barisTahun = d.rows.find(r => teks_(n_(d, r, 'Kunci')) === 'TAHUN');
  if (nilai.TAHUN !== (barisTahun ? teks_(n_(d, barisTahun, 'Nilai')) : '') && Number(nilai.TAHUN) > tahunDibuka_()) {
    throw new Error('TAHUN_DIKUNCI: Admin MyKUSESS belum membuka tahun ' + nilai.TAHUN + '. Tahun tidak boleh diubah kepada tahun yang belum dibuka.');
  }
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
/* v3.9.1: antara muka import sudah DIBUANG (hanya admin pernah menggunakan Kelasku lama). semakLama / importLama dikekalkan di
 * pelayan, tidak dipanggil oleh antara muka, sehingga admin mengesahkan importnya sendiri lengkap; selepas itu boleh dibuang.
 * Rekod yang sudah diimport ialah SALINAN dalam Sheet ruang guru (termasuk lampiran dalam tab ResitData) dan tidak bergantung
 * pada fungsi ini atau pada Sheet lama. */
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
    try { const x = JSON.parse(semua[k]); return x.ss === id || (x.arkib || []).some(a => a.ss === id); } catch (e) { return false; }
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
  wajibPemilik_(g);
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

/* ============================ Rakan guru (satu kelas, dua guru) ============================ */
/* KL_K_<emel> → senarai id ruang yang DIKONGSI kepada emel itu. Rakan boleh merekod; urusan ruang kekal pada pemilik. */

function idKongsi_(emel) {
  try { const a = JSON.parse(harta_().getProperty('KL_K_' + kecil_(emel)) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
/** Ruang yang dikongsi kepada guru ini oleh guru lain (dan guru ini masih tersenarai sebagai rakan). */
function ruangKongsi_(saya) {
  const lihat = {}, out = [];
  saya.semuaEmel.forEach(e => idKongsi_(e).forEach(id => {
    if (lihat[id]) return;
    lihat[id] = 1;
    const r = bacaRuang_(id);
    if (r && (r.rakan || []).some(k => k.emel.some(x => saya.semuaEmel.indexOf(x) >= 0))) out.push(r);
  }));
  return out;
}
/** Ruang untuk panggilan ini: yang diminta klien (jika guru ada akses), selainnya ruang sendiri, selainnya ruang kongsi pertama. */
function pilihRuang_(saya) {
  const sendiri = ruangSaya_(saya), kongsi = ruangKongsi_(saya);
  const semua = (sendiri ? [sendiri] : []).concat(kongsi);
  const r = semua.find(x => x.id === RUANG_MINTA_) || semua[0] || null;
  return { r, sendiri, semua };
}
function wajibPemilik_(g) { if (!g.pemilik) throw new Error('AKSES_DITOLAK: Hanya pemilik ruang (guru kelas) boleh membuat perubahan ini.'); }

function tambahRakan(emel) {
  const g = akses_();
  wajibPemilik_(g);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const senarai = guru_(), rakan = guruIkutEmel_(senarai, kecil_(emel));
    if (!rakan) throw new Error('Emel ' + teks_(emel) + ' tiada dalam senarai guru sekolah (UsersGuru).');
    const emelRakan = senarai.emel[rakan.indeks].filter(e => senarai.petaEmel[e] === rakan.indeks);
    if (emelRakan.some(e => g.semuaEmel.indexOf(e) >= 0)) throw new Error('Itu akaun anda sendiri.');
    const r = RUANG_;
    r.rakan = r.rakan || [];
    if (r.rakan.some(k => k.nama === rakan.nama)) throw new Error(rakan.nama + ' sudah menjadi rakan guru.');
    if (r.rakan.length >= 3) throw new Error('Maksimum 3 rakan guru.');
    r.kongsiGagal = (r.kongsiGagal || []).concat(kongsi_(r, emelRakan));
    r.rakan.push({ nama: rakan.nama, emel: emelRakan });
    tulisRuang_(r);
    const h = harta_();
    emelRakan.forEach(e => { const a = idKongsi_(e); if (a.indexOf(r.id) < 0) a.push(r.id); h.setProperty('KL_K_' + e, JSON.stringify(a)); });
    log_(g, 'TAMBAH_RAKAN', null, rakan.nama + ' <' + emelRakan.join(', ') + '>');
    return muat_(g);
  } finally {
    lock.releaseLock();
  }
}

function buangRakan(nama) {
  const g = akses_();
  wajibPemilik_(g);
  const r = RUANG_, k = (r.rakan || []).find(x => x.nama === teks_(nama));
  if (!k) throw new Error('Rakan guru tidak dijumpai.');
  r.rakan = r.rakan.filter(x => x !== k);
  tulisRuang_(r);
  const h = harta_();
  k.emel.forEach(e => {
    const a = idKongsi_(e).filter(id => id !== r.id);
    if (a.length) h.setProperty('KL_K_' + e, JSON.stringify(a)); else h.deleteProperty('KL_K_' + e);
    try { DriveApp.getFolderById(r.folder).removeEditor(e); } catch (err) { console.warn('Gagal nyahkongsi ' + e + ': ' + err); }
  });
  log_(g, 'BUANG_RAKAN', null, k.nama);
  return muat_(g);
}

/* ============================ Ambilan, peringatan, tahun baharu ============================ */

/** Tulis satu nilai tetapan dalam Sheet ruang semasa. */
function tulisTetapan_(kunci, nilai, ket) {
  const d = baca_(SH_TETAPAN), row = d.rows.find(r => teks_(n_(d, r, 'Kunci')) === kunci);
  if (row) d.s.getRange(row.baris, d.idx['Nilai'] + 1).setNumberFormat('@').setValue(selamat_(String(nilai)));
  else tambahBaris_(d, SH_TETAPAN, [barisBaru_(d, { 'Kunci': kunci, 'Nilai': String(nilai), 'Keterangan': ket || '' })]);
}

/** Senarai ambilan (bilangan hari YMA berbeza bagi murid yang masuk lewat). Ambilan 1 = bilangan hari dalam Jenis yuran. */
function simpanAmbilan(senarai) {
  const g = akses_();
  const guna = {};
  const baru = (senarai || []).map(a => ({ id: teks_(a.id).replace(/[^A-Za-z0-9]/g, '').slice(0, 8), nama: teks_(a.nama).slice(0, 40), hari: Math.round(num_(a.hari) || 0) }))
    .filter(a => a.nama && a.hari > 0).slice(0, 10);
  baru.forEach(a => {
    if (!a.id || guna[a.id]) { let i = 2; while (guna['A' + i] || baru.some(b => b.id === 'A' + i && b !== a)) i++; a.id = 'A' + i; }
    guna[a.id] = 1;
  });
  const dibuang = tetapan_().ambilan.filter(a => !guna[a.id]);
  if (dibuang.length) {
    const d = baca_(SH_MURID);
    const ada = d.rows.filter(r => dibuang.some(a => a.id === teks_(n_(d, r, 'Ambilan'))));
    if (ada.length) throw new Error('Ambilan ' + dibuang.map(a => a.nama).join(', ') + ' masih digunakan oleh ' + ada.length + ' murid. Pindahkan murid tersebut dahulu.');
  }
  tulisTetapan_('AMBILAN', JSON.stringify(baru), 'Ambilan & bilangan hari YMA (dikemas kini oleh app)');
  log_(g, 'TETAPAN_AMBILAN', null, baru.map(a => a.nama + ' ' + a.hari + ' hari').join('; ') || 'Tiada ambilan tambahan');
  SpreadsheetApp.flush();
  return muat_(g);
}

/** Tetapkan ambilan bagi ramai murid sekali gus. id kosong = Ambilan 1 (bilangan hari dalam Jenis yuran). */
function tetapkanAmbilan(kps, id) {
  const g = akses_();
  id = teks_(id);
  const a = id ? tetapan_().ambilan.find(x => x.id === id) : null;
  if (id && !a) throw new Error('Ambilan tidak dijumpai.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const d = baca_(SH_MURID), set = {};
    (Array.isArray(kps) ? kps : []).slice(0, 500).forEach(k => { set[kp_(k)] = 1; });
    let bil = 0;
    d.rows.forEach(r => {
      if (!set[kp_(n_(d, r, 'No KP'))] || teks_(n_(d, r, 'Ambilan')) === id) return;
      tulisBaris_(d, SH_MURID, r.baris, [barisBaru_(d, { 'Ambilan': id }, r.r)]);
      bil++;
    });
    if (bil) log_(g, 'TETAPKAN_AMBILAN', null, bil + ' murid ditetapkan ke ' + (a ? a.nama + ' (' + a.hari + ' hari)' : 'Ambilan 1 (lalai)'));
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.bilAmbilan = bil;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Catat bahawa peringatan baki telah dihantar melalui WhatsApp. Pulangkan masa 'yyyy-MM-dd HH:mm'. */
function tandaPeringatan(kp, kepada, baki) {
  const g = akses_();
  const cm = cariMurid_(kp_(kp));
  if (!cm) throw new Error('Murid tidak dijumpai.');
  const kini = new Date();
  tulisBaris_(cm.d, SH_MURID, cm.row.baris, [barisBaru_(cm.d, { 'Peringatan Terakhir': kini }, cm.row.r)]);
  log_(g, 'PERINGATAN', cm.m, 'Peringatan baki ' + (baki ? 'RM' + r2_(baki).toFixed(2) + ' ' : '') + 'dihantar melalui WhatsApp kepada ' + teks_(kepada).slice(0, 40));
  return tarikhStr_(kini, 'yyyy-MM-dd HH:mm');
}

/**
 * Mula tahun baharu: Sheet semasa diarkibkan (kekal dalam folder guru) dan Sheet baharu dicipta dengan jenis yuran dan
 * tetapan yang sama. Murid kelas baharu disegerak daripada APDM; bayaran bermula kosong. d = {tahun, kelas: [...]}.
 */
function mulaTahunBaharu(d) {
  const g = akses_();
  wajibPemilik_(g);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const tahun = teks_(d && d.tahun), t = tetapan_(), r = RUANG_, lama = ss_();
    if (!/^20\d\d$/.test(tahun)) throw new Error('Tahun tidak sah.');
    if (Number(tahun) <= Number(t.tahun)) throw new Error('Tahun baharu mesti selepas ' + t.tahun + '.');
    if (Number(tahun) > tahunDibuka_()) throw new Error('TAHUN_DIKUNCI: Admin MyKUSESS belum membuka tahun ' + tahun + '. Senarai murid APDM perlu dikemas kini dahulu; cuba lagi selepas admin membukanya.');
    const kelas = kelasSah_(d && d.kelas);
    wajibGuruKelas_(g, kelas, [], tahun);
    wajibKelasBebas_(kelas, tahun, r.id, []);     // kelas tahun baharu yang sudah direkod oleh guru lain bagi tahun itu
    const baru = SpreadsheetApp.create('Kelasku ' + tahun + ' — ' + r.nama);
    try { baru.setSpreadsheetTimeZone(KL_TZ); } catch (e) {}
    DriveApp.getFileById(baru.getId()).moveTo(DriveApp.getFolderById(r.folder));
    sediaTab_(baru);
    [SH_YURAN, SH_TETAPAN].forEach(nama => {
      const v = lama.getSheetByName(nama).getDataRange().getValues(), sasar = baru.getSheetByName(nama);
      if (sasar.getLastRow() > 1) sasar.getRange(2, 1, sasar.getLastRow() - 1, sasar.getLastColumn()).clearContent();
      if (v.length > 1) sasar.getRange(2, 1, v.length - 1, v[0].length).setValues(v.slice(1).map(x => x.map(selamat_)));
    });
    try { lama.rename('Kelasku ' + t.tahun + ' — ' + r.nama + ' (arkib)'); } catch (e) {}
    log_(g, 'TAHUN_BAHARU', null, 'Sheet ini diarkibkan; tahun ' + tahun + ' bermula dalam Sheet baharu.');
    r.arkib = [{ tahun: t.tahun, ss: r.ss }].concat(r.arkib || []);
    r.ss = baru.getId(); r.kelas = kelas; delete r.dilepas;
    tulisRuang_(r);
    SS_ = baru;
    tulisTetapan_('TAHUN', tahun, 'Tahun persekolahan');
    let hasil = null, amaran = '';
    try { hasil = segerak_(); } catch (err) { amaran = 'Murid belum disegerak: ' + String((err && err.message) || err); }
    log_(g, 'TAHUN_BAHARU', null, 'Disalin daripada tahun ' + t.tahun + ' (jenis yuran dan tetapan). Kelas ' + kelas.join(', '));
    SpreadsheetApp.flush();
    const out = muat_(g);
    if (hasil) out.segerak = hasil;
    if (amaran) out.amaran = amaran;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Baca resit automatik (OCR Google Drive) ============================ */

/** Baca gambar / PDF resit: {ok, isi: {jumlah, tarikh, rujukan, bank, kaedah, yuranAkaun}} atau {ok:false, ralat, petunjuk}. Fail tidak disimpan. */
function bacaResit(resit) {
  akses_();
  if (!resit || !resit.b64) return { ok: false, ralat: 'Tiada fail.' };
  if (String(resit.b64).length > KL_MAKS_FAIL_B64) return { ok: false, ralat: 'Fail terlalu besar untuk dibaca.' };
  const o = { langkah: 'Drive API' };
  try {
    const teks = ocrTeks_(resit, o), yuran = bacaYuran_();
    const isi = huraiResit_(teks, yuran.map(y => y.akaun.replace(/\D/g, '')));
    const digit = teks.replace(/\D/g, '');     // nombor akaun penerima dalam resit → yuran yang berkenaan
    isi.yuranAkaun = yuran.filter(y => y.aktif && y.akaun.replace(/\D/g, '').length >= 8 && digit.indexOf(y.akaun.replace(/\D/g, '')) >= 0).map(y => y.kod);
    return { ok: true, isi };
  } catch (e) {
    const msg = String((e && e.message) || e);
    console.error('bacaResit gagal di langkah "' + o.langkah + '": ' + msg);
    return { ok: false, ralat: o.langkah + ': ' + msg.slice(0, 200), petunjuk: petunjukOcr_(msg) };
  }
}

const BANK_OCR_ = [
  [/maybank|m2u|\bmae\b|malayan banking/i, 'Maybank'], [/cimb|octo/i, 'CIMB'], [/bank\s*islam|\bbimb\b|go\s*by\s*bank\s*islam/i, 'Bank Islam'],
  [/\brhb\b/i, 'RHB'], [/public\s*bank|\bpbe\b|pb\s*engage/i, 'Public Bank'], [/\bbsn\b|bank\s*simpanan/i, 'BSN'],
  [/bank\s*rakyat|irakyat/i, 'Bank Rakyat'], [/ambank|amonline/i, 'AmBank'], [/hong\s*leong|\bhlb\b/i, 'Hong Leong'],
  [/affin/i, 'Affin'], [/agrobank|agronet/i, 'Agrobank'], [/muamalat/i, 'Bank Muamalat'], [/alliance/i, 'Alliance'],
  [/touch\s*'?n\s*go|\btng\b/i, "Touch 'n Go eWallet"], [/\bboost\b/i, 'Boost'], [/gxbank|\bgx\b/i, 'GXBank'],
  [/bank\s*of\s*china/i, 'Bank of China'], [/\buob\b/i, 'UOB'], [/\bocbc\b/i, 'OCBC'], [/hsbc/i, 'HSBC'], [/standard\s*chartered/i, 'Standard Chartered']
];

const BULAN_OCR_ = { jan: 1, feb: 2, mar: 3, mac: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, ogo: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dis: 12 };

/** abai = senarai nombor (digit sahaja) yang bukan No. rujukan, cth. akaun bayaran yuran. */
function huraiResit_(teks, abai) {
  abai = (abai || []).filter(x => x && x.length >= 6);
  const baris = String(teks || '').replace(/\r/g, '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = {};
  const sel = i => baris[i] || '';

  // --- Jumlah
  const KATA_JUM = /(amount|jumlah|amaun|total|nilai|paid|dibayar|bayaran|transfer)/i;
  const BUKAN = /(fee|caj|charge|baki|balance|available|limit|had)/i;
  const reRM = /(?:RM|MYR)\s*:?\s*([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{2})?|[0-9]+(?:\.[0-9]{2})?)/i;
  const reNom = /(^|\s)([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2})(\s|$)/;
  const calon = [];
  baris.forEach((b, i) => {
    let m = b.match(reRM), nilai = null, skor = 0, rujuk = b;
    if (m) nilai = m[1];
    else if (KATA_JUM.test(b)) {
      m = b.match(reNom);
      if (m) nilai = m[2];
      else { const n = sel(i + 1); const m2 = n.match(reRM) || n.match(reNom); if (m2) { nilai = m2[1] || m2[2]; rujuk = b + ' ' + n; } }
    }
    if (nilai == null) return;
    const v = Number(String(nilai).replace(/,/g, ''));
    if (!(v > 0 && v < 100000)) return;
    skor += KATA_JUM.test(rujuk) ? 3 : 0;
    skor += /RM|MYR/i.test(rujuk) ? 2 : 0;
    skor += /\.\d{2}\b/.test(String(nilai)) ? 1 : 0;
    if (BUKAN.test(b)) skor -= 5;
    calon.push({ v, skor, i });
  });
  calon.sort((a, b) => b.skor - a.skor || a.i - b.i);
  if (calon.length && calon[0].skor > 0) out.jumlah = calon[0].v;

  // --- Tarikh
  const kini = new Date();
  const sah = (y, mo, d) => {
    if (y < 100) y += 2000;
    const t = new Date(y, mo - 1, d);
    if (t.getMonth() !== mo - 1 || t.getDate() !== d) return null;
    const hari = (kini - t) / 86400000;
    if (hari < -2 || hari > 730) return null;
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  };
  const cariTarikh = b => {
    let m = b.match(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/);
    if (m) { const r = sah(+m[1], +m[2], +m[3]); if (r) return r; }
    m = b.match(/\b(\d{1,2})\s*[-\/ ]?\s*([A-Za-z]{3,9})\.?\s*[-\/ ,]?\s*(\d{4}|\d{2})\b/);
    if (m) { const mo = BULAN_OCR_[m[2].slice(0, 3).toLowerCase()]; if (mo) { const r = sah(+m[3], mo, +m[1]); if (r) return r; } }
    m = b.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
    if (m) { const mo = BULAN_OCR_[m[1].slice(0, 3).toLowerCase()]; if (mo) { const r = sah(+m[3], mo, +m[2]); if (r) return r; } }
    m = b.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})\b/);
    if (m) { const r = sah(+m[3], +m[2], +m[1]); if (r) return r; }
    return null;
  };
  const urut = baris.map((b, i) => i).sort((a, b) => (/(date|tarikh|time|masa)/i.test(baris[b]) ? 1 : 0) - (/(date|tarikh|time|masa)/i.test(baris[a]) ? 1 : 0));
  for (const i of urut) {
    const r = cariTarikh(baris[i]) || (/(date|tarikh)/i.test(baris[i]) ? cariTarikh(sel(i + 1)) : null);
    if (r) { out.tarikh = r; break; }
  }

  // --- No. rujukan
  const KATA_RUJ = /(reference\s*(no|number|id)?|ref\.?\s*(no|id)?\b|rujukan|no\.?\s*resit|receipt\s*(no|number)|transaction\s*(id|no|ref|number)|id\s*transaksi|no\.?\s*transaksi|txn\s*(id|no)?|approval\s*code|trace\s*no|seq(uence)?\s*no)/i;
  const token = t => {
    const m = String(t || '').match(/\b([A-Z0-9][A-Z0-9\-\/]{5,39})\b/gi);
    return m ? m.find(x => /\d/.test(x) && !/^\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}$/.test(x) && !/^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}$/.test(x) && !/^RM/i.test(x) && !/^(19|20)\d{2}$/.test(x)) : null;
  };
  const LABEL = /^(beneficiary|recipient|receiving|amount|jumlah|amaun|date|tarikh|time|masa|status|from|to|account|akaun|bank|note|nota)\b/i;
  for (let i = 0; i < baris.length && !out.rujukan; i++) {
    const b = baris[i];
    if (!KATA_RUJ.test(b) || /(recipient|penerima|beneficiary)/i.test(b)) continue;
    const lepas = b.replace(KATA_RUJ, '').replace(/^[\s:.\-#]+/, '');
    let r = token(lepas);
    // Resit dua lajur: nombor rujukan mungkin selepas baris tarikh/masa — semak hingga 3 baris seterusnya
    for (let j = i + 1; !r && j <= i + 3 && j < baris.length; j++) {
      const n = baris[j];
      if (KATA_RUJ.test(n) || LABEL.test(n)) break;
      if (cariTarikh(n) && !token(n.replace(/\b\d{1,2}[:.]\d{2}(\s*[AP]M)?\b/gi, ''))) continue;
      r = token(n);
    }
    if (r) out.rujukan = r;
  }
  // Resit dua lajur (label dahulu, nilai kemudian): cari baris yang hanya mengandungi satu token rujukan
  if (!out.rujukan) {
    const bukanRuj = n => {
      const d = n.replace(/\D/g, '');
      if (abai.some(a => d === a || (d.length >= 8 && a.indexOf(d) >= 0))) return true;     // akaun yuran
      if (/^(\+?6?01\d{8,9})$/.test(d)) return true;                                       // no. telefon
      if (/^\d{12}$/.test(d) && /^\d{6}(0[1-9]|1[0-6]|2[1-9]|[3-9]\d)\d{4}$/.test(d)) return true;  // No. KP
      return false;
    };
    const iRuj = baris.findIndex(b => KATA_RUJ.test(b) && !/(recipient|penerima|beneficiary)/i.test(b));
    const calonR = [];
    baris.forEach((b, i) => {
      if (/(co\.?\s*reg|registration|no\.?\s*syarikat|\(\d{6,}-?[a-z]?\))/i.test(b)) return;
      if (/(rm|myr)\s*\d/i.test(b) || cariTarikh(b) || /\d{1,2}:\d{2}/.test(b)) return;
      const m = b.match(/^[#:\s]*([A-Z0-9][A-Z0-9\-\/]{5,39})\s*$/i);
      if (!m || !/\d/.test(m[1]) || bukanRuj(m[1])) return;
      calonR.push({ t: m[1], i, jarak: iRuj >= 0 ? (i > iRuj ? i - iRuj : 100 + iRuj - i) : i });
    });
    calonR.sort((a, b) => a.jarak - b.jarak);
    if (calonR.length) out.rujukan = calonR[0].t;
  }
  if (!out.rujukan) delete out.rujukan;

  // --- Bank & kaedah
  const semua = baris.join(' ');
  // Bank pembayar = nama bank yang muncul paling awal (kepala resit). Abaikan baris akaun/bank penerima.
  const LBL_TERIMA = /^(to|kepada|beneficiary|receiving|recipient|penerima|bank penerima|payee)\b/i;
  let terbaik = null;
  baris.forEach((b, i) => {
    if (/\d{8,}/.test(b.replace(/[\s-]/g, '')) && !/(co\.?\s*reg)/i.test(b)) return;     // baris nombor akaun penerima
    if (LBL_TERIMA.test(b) || (i > 0 && LBL_TERIMA.test(baris[i - 1]) && !KATA_JUM.test(b))) return;
    if (/(receiving bank|bank penerima|beneficiary bank)/i.test(b)) return;
    for (const [re, nama] of BANK_OCR_) {
      if (re.test(b)) { if (!terbaik || i < terbaik.i) terbaik = { i, nama }; break; }
    }
  });
  if (terbaik) out.bank = terbaik.nama;
  else for (const [re, nama] of BANK_OCR_) { if (re.test(semua)) { out.bank = nama; break; } }
  if (/(cash\s*deposit|\bcdm\b|deposit\s*tunai)/i.test(semua)) out.kaedah = 'Deposit tunai / CDM';
  else if (/(cheque|\bcek\b)/i.test(semua)) out.kaedah = 'Cek';
  else if (/(duitnow|\bfpx\b|\bibg\b|instant\s*transfer|interbank|fund\s*transfer|pindahan|transfer|jompay)/i.test(semua)) out.kaedah = 'Pindahan online / FPX';
  return out;
}

/** OCR gambar/PDF (base64) melalui Google Drive; pulangkan teks. Fail Doc sementara dipadam. */
function ocrTeks_(fail, o) {
  o = o || {};
  const mime = fail.mime === 'application/pdf' ? 'application/pdf' : 'image/jpeg';
  let id = '';
  try {
    o.langkah = 'Drive API';
    if (typeof Drive === 'undefined') throw new Error('Drive is not defined');
    const blob = Utilities.newBlob(Utilities.base64Decode(fail.b64), mime, mime === 'application/pdf' ? 'ocr.pdf' : 'ocr.jpg');
    o.langkah = 'OCR (tukar ke Google Docs)';
    const f = Drive.Files.create({ name: 'OCR sementara Kelasku', mimeType: 'application/vnd.google-apps.document' },
                                 blob, { ocrLanguage: 'en', fields: 'id' });
    id = f.id;
    o.langkah = 'baca teks OCR';
    return eksportTeks_(id);
  } finally {
    if (id) { try { Drive.Files.remove(id); } catch (e) { try { Drive.Files.update({ trashed: true }, id); } catch (e2) {} } }
  }
}

function eksportTeks_(id) {
  const ralat = [];
  try {
    const r = Drive.Files.export(id, 'text/plain', { alt: 'media' });
    if (typeof r === 'string' && r) return r;
    if (r && typeof r.getDataAsString === 'function') return r.getDataAsString('UTF-8');
    if (r && r.length) return Utilities.newBlob(r).getDataAsString('UTF-8');
    ralat.push('Drive.Files.export: tiada teks');
  } catch (e) {
    const msg = String((e && e.message) || e);
    const m = msg.match(/Response code:\s*200\.?\s*Message:\s*([\s\S]*)$/i);
    if (m) return m[1].replace(/\.\s*$/, '');
    ralat.push('Drive.Files.export: ' + msg.slice(0, 200));
  }
  try {
    const res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=text%2Fplain', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (res.getResponseCode() === 200) return res.getContentText('UTF-8');
    ralat.push('eksport HTTP ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 160));
  } catch (e) { ralat.push('UrlFetchApp: ' + String((e && e.message) || e).slice(0, 200)); }
  throw new Error(ralat.join(' | '));
}

function petunjukOcr_(msg) {
  if (/Drive is not defined|Drive.*undefined/i.test(msg))
    return 'Drive API belum diaktifkan dalam projek Apps Script. Ganti appsscript.json dengan versi terkini (atau Services → + → Drive API v3), simpan, dan deploy versi baharu.';
  if (/external_request|UrlFetchApp|permission|kebenaran|authoriz|not have permission|insufficient/i.test(msg))
    return 'Kebenaran “perkhidmatan luar” belum diluluskan. Pastikan appsscript.json dalam projek sama dengan versi terkini (ada script.external_request), deploy versi baharu, buka app semula dan tekan Allow.';
  if (/limit|quota|rate/i.test(msg)) return 'Had penggunaan Google Drive dicapai buat sementara — cuba lagi sebentar lagi.';
  if (/convert|unsupported|ocr/i.test(msg)) return 'Google Drive tidak dapat menukar fail ini kepada teks. Cuba tangkapan skrin yang lebih jelas.';
  return 'Isi borang secara manual. Jika berulang, hantar tangkapan skrin mesej ini kepada pembangun.';
}

function eh_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function rmS_(n) { return 'RM ' + r2_(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

function tarikhBM_(s) {
  const b = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
  return m ? (+m[3]) + ' ' + b[+m[2] - 1] + ' ' + m[1] : (s || '');
}

/* ============================ Baca surat / MC automatik (OCR) ============================ */

/** Baca gambar / PDF surat: {ok, isi: {mula, akhir, hari, jenis, klinik, sebab, namaPadan}} atau {ok:false, ralat, petunjuk}. Fail tidak disimpan. */
function bacaSurat(fail, kp) {
  akses_();
  if (!fail || !fail.b64) return { ok: false, ralat: 'Tiada fail.' };
  if (String(fail.b64).length > KL_MAKS_FAIL_B64) return { ok: false, ralat: 'Fail terlalu besar untuk dibaca.' };
  const o = { langkah: 'Drive API' };
  try {
    const teks = ocrTeks_(fail, o), c = kp ? cariMurid_(kp_(kp)) : null;
    return { ok: true, isi: huraiSurat_(teks, c ? c.m.nama : '') };
  } catch (e) {
    const msg = String((e && e.message) || e);
    console.error('bacaSurat gagal di langkah "' + o.langkah + '": ' + msg);
    return { ok: false, ralat: o.langkah + ': ' + msg.slice(0, 200), petunjuk: petunjukOcr_(msg) };
  }
}

function semuaTarikh_(teks) {
  const kini = new Date(), hasil = [];
  const sah = (y, mo, d) => {
    if (y < 100) y += 2000;
    const t = new Date(y, mo - 1, d);
    if (t.getFullYear() !== y || t.getMonth() !== mo - 1 || t.getDate() !== d) return null;
    const hari = (kini - t) / 86400000;
    if (hari < -180 || hari > 730) return null;
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  };
  const bln = x => BULAN_OCR_[String(x).slice(0, 3).toLowerCase()];
  const corak = [
    [/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/g, m => sah(+m[1], +m[2], +m[3])],
    [/\b(\d{1,2})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(\d{4}|\d{2})\b/g, m => sah(+m[3], +m[2], +m[1])],
    [/\b(\d{1,2})(?:st|nd|rd|th)?\s*[-\/ ]?\s*([A-Za-z]{3,9})\.?\s*[-\/ ,]?\s*(\d{4})\b/g, m => bln(m[2]) ? sah(+m[3], bln(m[2]), +m[1]) : null],
    [/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g, m => bln(m[1]) ? sah(+m[3], bln(m[1]), +m[2]) : null]
  ];
  corak.forEach(([re, f]) => {
    let m;
    while ((m = re.exec(teks))) {
      const t = f(m);
      if (t && !hasil.some(h => m.index < h.j && m.index + m[0].length > h.i)) hasil.push({ t, i: m.index, j: m.index + m[0].length });
    }
  });
  return hasil.sort((a, b) => a.i - b.i);
}

const NOMBOR_KATA_ = { satu: 1, one: 1, dua: 2, two: 2, tiga: 3, three: 3, empat: 4, four: 4, lima: 5, five: 5, enam: 6, six: 6,
  tujuh: 7, seven: 7, lapan: 8, eight: 8, sembilan: 9, nine: 9, sepuluh: 10, ten: 10 };

function huraiSurat_(teks, namaMurid) {
  const asal = String(teks || '').replace(/\r/g, '');
  const baris = asal.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const rata = baris.join(' ');
  const out = {};
  const tambahHari = (t, n) => new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10) + n)).toISOString().slice(0, 10);

  // --- Bilangan hari, cth. "2 hari", "dua (2) hari", "2 day(s)", "selama 3 hari"
  let m = rata.match(/\b(\d{1,2})\s*\)?\s*(?:hari|days?\b|day\(s\))/i);
  if (m && +m[1] > 0 && +m[1] <= 60) out.hari = +m[1];
  else {
    m = rata.match(/\b(satu|dua|tiga|empat|lima|enam|tujuh|lapan|sembilan|sepuluh|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:hari|days?)\b/i);
    if (m) out.hari = NOMBOR_KATA_[m[1].toLowerCase()];
  }

  // --- Tarikh: julat "dari A hingga B" / "from A to B" / "A - B", jika tidak tarikh mula + bil. hari
  const tarikh = semuaTarikh_(rata);
  for (let k = 0; k + 1 < tarikh.length && !out.mula; k++) {
    const antara = rata.slice(tarikh[k].j, tarikh[k + 1].i);
    if (/^\s*(?:hingga|sehingga|sampai|ke|to|till|until|-|–|—|&|dan)\s*$/i.test(antara) && tarikh[k + 1].t >= tarikh[k].t) {
      out.mula = tarikh[k].t; out.akhir = tarikh[k + 1].t;
    }
  }
  if (!out.mula && tarikh.length) {
    // utamakan tarikh selepas kata "dari/from/mulai/pada/on/bermula"
    const lepasKata = tarikh.filter(x => /(?:dari|daripada|from|mulai|bermula|pada|on|tarikh)\s*:?\s*$/i.test(rata.slice(Math.max(0, x.i - 25), x.i)));
    out.mula = (lepasKata[0] || tarikh[0]).t;
    out.akhir = out.hari ? tambahHari(out.mula, out.hari - 1) : out.mula;
  }
  if (out.mula && (!out.hari || out.akhir !== tambahHari(out.mula, out.hari - 1))) out.hari = Math.round((Date.parse(out.akhir) - Date.parse(out.mula)) / 86400000) + 1;

  // --- Jenis surat
  if (/(cuti\s*sakit|sijil\s*(cuti\s*)?sakit|medical\s*cert|\bM\.?C\b|unfit|tidak\s*sihat|klinik|clinic|hospital|poliklinik|doktor|doctor|\bDr\.?\s)/i.test(rata)) out.jenis = 'Surat sakit / MC';
  else if (/(pertandingan|kejohanan|perkhemahan|lawatan|program|jabatan|pejabat\s*pendidikan|\bPPD\b|\bJPN\b|\bKPM\b|rasmi|wakil)/i.test(rata)) out.jenis = 'Surat rasmi / pertandingan';
  else if (/(anak\s*saya|bapa|ibu|penjaga|waris|ayah|emak)/i.test(rata)) out.jenis = 'Surat ibu bapa';

  // --- Klinik / hospital (baris awal yang mengandungi nama premis)
  const calonPremis = baris.filter(b => /(klinik|clinic|poliklinik|hospital|pusat\s*kesihatan|medical\s*cent(?:re|er)|surgery|dispensary)/i.test(b) && b.length <= 90 &&
    !/(sijil|certificate|cuti\s*sakit|email|@)/i.test(b));
  const premis = calonPremis.find(b => b.split(/\s+/).length >= 3) || calonPremis[0];
  if (premis) out.klinik = premis.replace(/\s*(tel|no\.?\s*tel|phone|fax)\b.*$/i, '').replace(/\s*\(\s*[\dA-Z\-]{6,}\s*\)\s*$/i, '').trim();

  // --- Sebab (surat ibu bapa / diagnosis)
  m = rata.match(/(?:suffering\s+from|diagnosed\s+(?:with|as)|treatment\s+for|(?:men)?gh?idap(?:i)?|didapati\s+(?:men)?gh?idap(?:i)?|diagnosis|diagnos[ae]|penyakit|keadaan|kerana|disebabkan|atas\s*sebab|sebab|reason)\s*:?\s*([^.\n]{3,90})/i);
  if (m) out.sebab = m[1].replace(/\s+(?:dan|and)\s+(?:tidak|tak)\b.*$/i, '').replace(/\s+I\s+consider\b.*$/i, '').replace(/[\s,;:]+$/, '').trim();

  // --- Surat rasmi / pertandingan: perkara (tajuk surat), tempat dan penganjur → Catatan (maklumat tambahan)
  if (out.jenis !== 'Surat sakit / MC') {
    const medan = (corak) => { const x = baris.map(b => corak.exec(b)).filter(Boolean)[0]; return x ? x[1].replace(/[\s.,;:]+$/, '').trim() : ''; };
    out.perkara = medan(/^(?:perkara|per|tajuk|subject|re)\s*[:\-]\s*(.{6,140})$/i);
    if (!out.perkara && out.jenis === 'Surat rasmi / pertandingan') {
      // tanpa "Perkara:": tajuk surat rasmi biasanya satu baris HURUF BESAR yang menamakan program itu
      const tajuk = baris.filter(b => b.length >= 15 && b.length <= 140 && b === b.toUpperCase() &&
        /(PERTANDINGAN|KEJOHANAN|PERKHEMAHAN|LAWATAN|PROGRAM|KURSUS|BENGKEL|KARNIVAL|SUKAN|LATIHAN|PELEPASAN|PENYERTAAN|JEMPUTAN)/.test(b))[0];
      if (tajuk) out.perkara = tajuk.replace(/[\s.,;:]+$/, '').trim();
    }
    out.tempat = medan(/^(?:tempat|lokasi|venue)\s*[:\-]\s*(.{3,100})$/i);
    out.penganjur = medan(/^(?:anjuran|penganjur|dianjurkan\s+oleh)\s*[:\-]?\s*(.{3,100})$/i);
    ['perkara', 'tempat', 'penganjur'].forEach(k => { if (!out[k]) delete out[k]; });
  }

  // --- Semak nama murid dalam surat
  if (namaMurid) {
    const abai = /^(BIN|BINTI|BT|BTE|B|A\/L|A\/P|AL|AP|ANAK|BINTE|MOHD|MUHAMMAD|MUHAMAD|NUR|NURUL|SITI|AHMAD)$/;
    const huruf = rata.toUpperCase();
    const token = String(namaMurid).toUpperCase().split(/\s+/).filter(t => t.length >= 3 && !abai.test(t));
    const jumpa = token.filter(t => new RegExp('\\b' + t.replace(/[^A-Z0-9]/g, '') + '\\b').test(huruf)).length;
    out.namaPadan = token.length ? (jumpa >= Math.min(2, token.length) ? 'ya' : (jumpa ? 'separa' : 'tidak')) : '';
  }
  return out;
}

/* ============================ Import murid daripada fail APDM (xls / xlsx / csv) ============================ */

/**
 * Baca fail senarai murid APDM: ditukar kepada Google Sheet sementara (dipadam serta-merta) dan dihurai dengan huraiMurid_.
 * Pulangkan {kelas: [{nama, bil}], murid: [...]} untuk guru memilih kelas sebelum mengimport.
 */
function bacaFailMurid(fail) {
  akses_();
  if (!fail || !fail.b64) throw new Error('Tiada fail.');
  if (String(fail.b64).length > 14 * 1024 * 1024) throw new Error('Fail terlalu besar (had 10 MB).');
  if (typeof Drive === 'undefined') throw new Error('Perkhidmatan Drive lanjutan belum diaktifkan pada pelayan Kelasku.');
  const nama = teks_(fail.nama || 'murid.xlsx').slice(0, 120);
  if (!/\.(csv|xls|xlsx)$/i.test(nama)) throw new Error('Pilih fail senarai murid APDM berformat xls, xlsx atau csv.');
  const mime = /\.csv$/i.test(nama) ? 'text/csv' : /\.xls$/i.test(nama) ? 'application/vnd.ms-excel'
    : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  let id = '', v;
  try {
    id = Drive.Files.create({ name: 'Import sementara Kelasku', mimeType: 'application/vnd.google-apps.spreadsheet' },
      Utilities.newBlob(Utilities.base64Decode(fail.b64), mime, nama), { fields: 'id' }).id;
    v = SpreadsheetApp.openById(id).getSheets()[0].getDataRange().getDisplayValues();
  } finally {
    if (id) { try { Drive.Files.remove(id); } catch (e) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e2) {} } }
  }
  return huraiMurid_(v, '', 'Lajur NAMA dan NAMA KELAS / NO. PENGENALAN tidak dijumpai. Gunakan fail senarai murid APDM (xls / xlsx / csv).');
}

/**
 * Simpan murid yang dipilih daripada fail APDM (senarai dihantar semula oleh antara muka dan disahkan di sini). Murid baharu
 * ditambah; murid sedia ada (ikut No KP) hanya dilengkapkan medan penjaga, rumah dan jantina yang KOSONG.
 */
function importMuridFail(senarai, sumber) {
  const g = akses_();
  if (!Array.isArray(senarai) || !senarai.length) throw new Error('Tiada murid dipilih.');
  if (senarai.length > 400) throw new Error('Terlalu ramai murid sekali import (had 400). Pilih kelas anda sahaja.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const d = baca_(SH_MURID), ada = {}, data = [], langkau = [], ikutKelas = {};
    d.rows.forEach(r => { ada[kp_(n_(d, r, 'No KP'))] = r; });
    let dikemas = 0;
    senarai.forEach(m => {
      m = m || {};
      const kp = String(m.kp || '').replace(/\D/g, ''), nama = ruang_(m.nama).toUpperCase().slice(0, 120), kelas = normKelas_(m.kelas).slice(0, 40);
      if (!/^\d{12}$/.test(kp) || !nama || !kelas) { langkau.push((nama || kp || '?') + ' (No KP atau kelas tidak sah)'); return; }
      const jantina = /^[LP]$/.test(m.jantina) ? m.jantina : '';
      const penjaga = { 'Nama Bapa': ruang_(m.namaBapa).toUpperCase().slice(0, 120), 'Nama Ibu': ruang_(m.namaIbu).toUpperCase().slice(0, 120),
        'No Tel Penjaga': telBersih_(m.telBapa).slice(0, 16), 'No Tel Penjaga 2': telBersih_(m.telIbu).slice(0, 16), 'Rumah': ruang_(m.rumah).slice(0, 40), 'Jantina': jantina };
      const sedia = ada[kp];
      if (sedia) {
        if (!sedia.baris) return;     // No KP berulang dalam fail
        const k = Object.keys(penjaga).filter(x => penjaga[x] && !teks_(n_(d, sedia, x)));
        if (k.length) { const isi = {}; k.forEach(x => { isi[x] = penjaga[x]; }); tulisBaris_(d, SH_MURID, sedia.baris, [barisBaru_(d, isi, sedia.r)]); dikemas++; }
        return;
      }
      ada[kp] = { r: [], baris: 0 };
      ikutKelas[kelas] = (ikutKelas[kelas] || 0) + 1;
      data.push(barisBaru_(d, Object.assign({ 'No KP': kp, 'Nama': nama, 'Kelas': kelas, 'Pend Bapa': num_(m.pendBapa), 'Pend Ibu': num_(m.pendIbu) }, penjaga)));
    });
    tambahBaris_(d, SH_MURID, data);
    if (g.pemilik) {     // kelas yang diimport menjadi kelas guru (untuk segerak APDM seterusnya)
      const sedia = {};
      RUANG_.kelas.forEach(k => { sedia[normKelas_(k)] = 1; });
      const baru = Object.keys(ikutKelas).filter(k => !sedia[k]).slice(0, Math.max(0, 6 - RUANG_.kelas.length));
      if (baru.length) { RUANG_.kelas = RUANG_.kelas.concat(baru); tulisRuang_(RUANG_); }
    }
    if (data.length || dikemas) log_(g, 'IMPORT_MURID', null, data.length + ' murid diimport dari ' + (teks_(sumber).slice(0, 80) || 'fail APDM') +
      (data.length ? ': ' + Object.keys(ikutKelas).map(k => k + ' (' + ikutKelas[k] + ')').join(', ') : '') +
      (dikemas ? ' · maklumat kosong dilengkapkan bagi ' + dikemas + ' murid sedia ada' : '') + (langkau.length ? ' · ' + langkau.length + ' dilangkau' : ''));
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.pukal = { tambah: data.length, dikemas, langkau: langkau.slice(0, 50), kelas: Object.keys(ikutKelas) };
    return out;
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Murid pukal dan no. telefon pukal (tampal teks) ============================ */

/**
 * Tambah ramai murid dengan menampal teks. Setiap baris: [Bil], Nama, No KP, [Jantina], [Rumah], [Suntikan Y/T],
 * [Gambar Y/T], [Pend Bapa], [Pend Ibu]; lajur dipisah tab (salin dari Sheets / Excel), koma atau dua ruang.
 */
function tambahMuridPukal(kelas, teks) {
  const g = akses_();
  kelas = normKelas_(kelas).slice(0, 40);
  if (!kelas) throw new Error('Sila pilih kelas.');
  if (String(teks || '').length > 60000) throw new Error('Teks terlalu panjang. Tampal sehingga 300 murid sekali.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const d = baca_(SH_MURID), ada = {}, data = [], langkau = [];
    d.rows.forEach(r => { ada[kp_(n_(d, r, 'No KP'))] = 1; });
    String(teks || '').split(/\r?\n/).forEach(baris => {
      let c = baris.split('\t').map(s => s.trim());
      if (c.length < 2) c = baris.split(/\s{2,}|,/).map(s => s.trim());
      if (!/\d{6}/.test(baris) && c.some(x => /^(nama|no\.? ?kp)\b/i.test(x))) return;     // baris tajuk
      if (/^\d{1,4}$/.test(c[0] || '')) c.shift();          // buang lajur Bil
      const nama = ruang_(c[0] || '').toUpperCase().slice(0, 120), kp = kp_(c[1]);
      if (!nama || !kp) return;     // baris kosong
      if (!/^\d{12}$/.test(kp)) { langkau.push(nama + ' (No KP tidak sah)'); return; }
      if (ada[kp]) { langkau.push(nama + ' (sudah wujud)'); return; }
      if (data.length >= 300) { langkau.push(nama + ' (melebihi 300 murid)'); return; }
      ada[kp] = 1;
      data.push(barisBaru_(d, {
        'No KP': kp, 'Nama': nama, 'Kelas': kelas, 'Jantina': (c[2] || '').toUpperCase().charAt(0), 'Rumah': (c[3] || '').slice(0, 40),
        'Kebenaran Suntikan': yt_(c[4]), 'Kebenaran Photo': yt_(c[5]), 'Pend Bapa': num_(c[6]), 'Pend Ibu': num_(c[7])
      }));
    });
    tambahBaris_(d, SH_MURID, data);
    if (data.length) log_(g, 'IMPORT_MURID', null, data.length + ' murid ditambah ke kelas ' + kelas + (langkau.length ? ' · ' + langkau.length + ' dilangkau' : ''));
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.pukal = { tambah: data.length, langkau: langkau.slice(0, 50) };
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Kemas kini no. telefon penjaga secara pukal. Setiap baris: No KP (atau nama penuh), tel bapa / penjaga 1, [tel ibu / penjaga 2]. */
function importTelefon(teks) {
  const g = akses_();
  if (String(teks || '').length > 60000) throw new Error('Teks terlalu panjang.');
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const d = baca_(SH_MURID), ikutKp = {}, ikutNama = {}, langkau = [];
    d.rows.forEach(r => { const m = muridDariBaris_(d, r); ikutKp[m.kp] = r; ikutNama[m.nama] = r; });
    let kemas = 0;
    String(teks || '').split(/\r?\n/).forEach(baris => {
      let c = baris.split('\t').map(x => x.trim());
      if (c.length < 2) c = baris.split(/,|;/).map(x => x.trim());
      if (/^\d{1,4}$/.test(c[0] || '') && c.length > 2) c.shift();       // buang lajur Bil
      const kunci = c[0] || '';
      if (!kunci || /^(NO\.? ?KP|NAMA)\b/i.test(kunci)) return;
      const row = ikutKp[kp_(kunci)] || ikutNama[ruang_(kunci).toUpperCase()];
      if (!row) { langkau.push(kunci.slice(0, 60) + ' (tidak dijumpai)'); return; }
      const t1 = telBersih_(c[1]), t2 = telBersih_(c[2]);
      if (!t1 && !t2) { langkau.push(teks_(n_(d, row, 'Nama')) + ' (tiada nombor)'); return; }
      const obj = {};
      if (t1) obj['No Tel Penjaga'] = t1;
      if (t2) obj['No Tel Penjaga 2'] = t2;
      row.r = barisBaru_(d, obj, row.r);
      tulisBaris_(d, SH_MURID, row.baris, [row.r]);
      kemas++;
    });
    if (kemas) log_(g, 'IMPORT_TELEFON', null, kemas + ' murid dikemas kini' + (langkau.length ? ' · ' + langkau.length + ' dilangkau' : ''));
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.importTel = { kemas, langkau: langkau.slice(0, 50) };
    return out;
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Penyata dan resit PDF ============================ */
/* PDF dijana atas permintaan dan dipulangkan kepada guru (muat turun / kongsi). Tiada fail atau pautan awam dicipta. */

/** Kedudukan yuran seorang murid (formula sama dengan antara muka): {baris: [{y, caj, bayar, taja, baki, bakiTaja}], caj, bayar, baki, bakiTaja}.
 *  baki = yang dituntut daripada penjaga (yuran ditaja: 0); bakiTaja = yang menunggu bayaran penaja (yuran ditaja: caj - bayar). */
function kira_(m, yuran, t, bayaran) {
  const bayar = {};
  bayaran.forEach(b => { bayar[b.kod] = r2_((bayar[b.kod] || 0) + b.amaun); });
  const baris = yuran.filter(y => y.aktif || bayar[y.kod]).map(y => {
    const c = caj_(m, y, t), b = bayar[y.kod] || 0, taja = ditaja_(m, y.kod);
    const kurang = Math.max(0, r2_(c - b));
    return { y, caj: c, bayar: b, taja, baki: taja ? 0 : kurang, bakiTaja: taja ? kurang : 0 };
  });
  return { baris, caj: r2_(baris.filter(x => !x.taja).reduce((s, x) => s + x.caj, 0)),
    bayar: r2_(baris.reduce((s, x) => s + x.bayar, 0)), baki: r2_(baris.reduce((s, x) => s + x.baki, 0)),
    bakiTaja: r2_(baris.reduce((s, x) => s + x.bakiTaja, 0)) };
}
function bayaranMurid_(kp) {
  const db = baca_(SH_BAYARAN);
  return db.rows.map(r => bayaranDariBaris_(db, r)).filter(b => b.kp === kp && !b.dipadam);
}
const KL_CSS_PDF = 'body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#1b1f24;margin:28px}h1{font-size:15pt;margin:0;color:#12386b}' +
  'h2{font-size:12pt;margin:18px 0 6px;color:#12386b}.sub{color:#5f6670;font-size:10pt;margin:2px 0 14px}table{width:100%;border-collapse:collapse}' +
  'th{background:#12386b;color:#fff;text-align:left;padding:6px 8px;font-size:10pt}td{padding:6px 8px;border-bottom:1px solid #cfd8e6;font-size:10.5pt}' +
  '.k{text-align:right;white-space:nowrap}.j td{font-weight:bold;border-top:2px solid #12386b}.info td{border:0;padding:2px 8px 2px 0}.nota{color:#5f6670;font-size:9.5pt;margin-top:18px}';
function pdf_(badan, nama, gayaSebaris) {
  // gayaSebaris: badan membawa gayanya sendiri (resit) supaya PDF sama dengan pratonton
  const html = '<html><head><meta charset="utf-8">' + (gayaSebaris ? '</head><body style="margin:24px">' : '<style>' + KL_CSS_PDF + '</style></head><body>') + badan + '</body></html>';
  const bait = Utilities.newBlob(html, 'text/html', nama + '.html').getAs('application/pdf').getBytes();
  return { nama: nama.replace(/[\\/:*?"<>|]/g, '') + '.pdf', b64: Utilities.base64Encode(bait) };
}
/** Sama seperti pdf_ tetapi memulangkan blob PDF (untuk disimpan sebagai fail Drive). */
function blobPdf_(badan, nama) {
  const html = '<html><head><meta charset="utf-8"><style>' + KL_CSS_PDF + '</style></head><body>' + badan + '</body></html>';
  return Utilities.newBlob(html, 'text/html', nama + '.html').getAs('application/pdf').setName(nama.replace(/[\\/:*?"<>|]/g, '') + '.pdf');
}
function infoMurid_(m) {
  return '<table class="info"><tr><td>Nama murid</td><td><b>' + eh_(m.nama) + '</b></td></tr><tr><td>Kelas</td><td>' + eh_(m.kelas) + '</td></tr>' +
    '<tr><td>No. KP</td><td>' + eh_(kpSeparuh_(m.kp)) + '</td></tr></table>';
}

/** Kandungan penyata yuran seorang murid: {badan (HTML), nama}. Tiada pendapatan isi rumah; No. KP separa sahaja. */
function penyataBahan_(m, g) {
  const t = tetapan_(), bayaran = bayaranMurid_(m.kp), h = kira_(m, bacaYuran_(), t, bayaran);
  const kini = Utilities.formatDate(new Date(), KL_TZ, 'yyyy-MM-dd');
  const kumpulan = {};
  bayaran.forEach(b => { const x = kumpulan[b.id] = kumpulan[b.id] || { tarikh: b.tarikh, rujukan: b.rujukan, item: [], jumlah: 0 }; x.item.push(b.kod); x.jumlah = r2_(x.jumlah + b.amaun); });
  const namaY = kod => { const y = h.baris.find(x => x.y.kod === kod); return y ? y.y.nama : kod; };
  const akaun = {};
  h.baris.filter(x => x.baki > 0 && x.y.akaun).forEach(x => { const k = x.y.bank + ' ' + x.y.akaun + (x.y.namaAkaun ? ' (' + x.y.namaAkaun + ')' : ''); (akaun[k] = akaun[k] || []).push(x.y.nama); });
  const badan = '<h1>' + eh_(t.namaSekolah) + '</h1><div class="sub">Penyata Yuran ' + eh_(t.tahun) + ' · setakat ' + eh_(tarikhBM_(kini)) + '</div>' + infoMurid_(m) +
    (m.penaja ? '<p>Penaja: <b>' + eh_(m.penaja) + '</b></p>' : '') +
    '<h2>Kedudukan yuran</h2><table><tr><th>Yuran</th><th class="k">Caj</th><th class="k">Dibayar</th><th class="k">Baki</th></tr>' +
    h.baris.map(x => '<tr><td>' + eh_(x.y.nama) + (x.taja ? ' (ditaja)' : '') + '</td><td class="k">' + rmS_(x.caj) + '</td><td class="k">' + rmS_(x.bayar) + '</td><td class="k">' + (x.taja ? '-' : rmS_(x.baki)) + '</td></tr>').join('') +
    '<tr class="j"><td>Jumlah</td><td class="k">' + rmS_(h.caj) + '</td><td class="k">' + rmS_(h.bayar) + '</td><td class="k">' + rmS_(h.baki) + '</td></tr></table>' +
    '<h2>Bayaran diterima</h2>' + (Object.keys(kumpulan).length
      ? '<table><tr><th>Tarikh</th><th>Butiran</th><th>No. rujukan</th><th class="k">Jumlah</th></tr>' +
        Object.keys(kumpulan).map(id => kumpulan[id]).sort((a, b) => a.tarikh.localeCompare(b.tarikh)).map(x => '<tr><td>' + eh_(tarikhBM_(x.tarikh)) + '</td><td>' + eh_(x.item.map(namaY).join(', ')) + '</td><td>' + eh_(x.rujukan || '-') + '</td><td class="k">' + rmS_(x.jumlah) + '</td></tr>').join('') + '</table>'
      : '<p>Belum ada bayaran direkodkan.</p>') +
    (h.baki > 0 ? '<h2>Cara bayaran</h2>' + Object.keys(akaun).map(k => '<p><b>' + eh_(k) + '</b><br>' + eh_(akaun[k].join(', ')) + '</p>').join('') + (t.arahan ? '<p>' + eh_(t.arahan) + '</p>' : '') : '<p><b>Semua yuran telah selesai. Terima kasih.</b></p>') +
    '<p class="nota">Disediakan oleh ' + eh_(g.nama) + ', guru kelas ' + eh_(m.kelas) + '. Penyata ini dijana oleh komputer melalui Kelasku MyKUSESS.</p>';
  return { badan, nama: 'Penyata Yuran ' + t.tahun + ' - ' + m.nama };
}
/** Penyata yuran seorang murid untuk ibu bapa: {nama, b64} (PDF atas permintaan). */
function penyataPdf(kp) {
  const g = akses_(), cm = cariMurid_(kp_(kp));
  if (!cm) throw new Error('Murid tidak dijumpai.');
  const b = penyataBahan_(cm.m, g);
  return pdf_(b.badan, b.nama);
}

/* ---------- Pautan penyata untuk ibu bapa (fail PDF dalam folder guru, boleh dibuka oleh sesiapa yang ada pautannya) ---------- */

function tulisPenyataId_(kp, id) {
  const d = baca_(SH_MURID), row = d.rows.find(r => kp_(n_(d, r, 'No KP')) === kp);
  if (row) tulisBaris_(d, SH_MURID, row.baris, [barisBaru_(d, { 'Penyata ID': id }, row.r)]);
}
/** Cipta atau kemas kini fail penyata murid. Pautan kekal sama selagi fail asal boleh dikemas kini. Pulangkan {id, baharu}. */
function kemasPenyata_(m, g) {
  const b = penyataBahan_(m, g), blob = blobPdf_(b.badan, b.nama);
  if (m.penyataId) {
    try {
      if (!dalamRuang_(DriveApp.getFileById(m.penyataId))) throw new Error('fail di luar ruang');
      Drive.Files.update({ name: blob.getName() }, m.penyataId, blob);
      return { id: m.penyataId, baharu: false };
    } catch (e) { console.warn('Penyata ' + m.penyataId + ' tidak dapat dikemas kini, dicipta semula: ' + e); }
  }
  const fail = subFolder_('Penyata').createFile(blob), id = fail.getId();
  try {
    try { Drive.Permissions.create({ role: 'reader', type: 'anyone' }, id); }
    catch (e1) { fail.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  } catch (e) {
    try { fail.setTrashed(true); } catch (e2) {}
    throw new Error('Akaun pelayan Kelasku tidak dibenarkan berkongsi fail kepada "sesiapa yang ada pautan" (tetapan domain Google). Gunakan Penyata PDF dan hantar fail itu kepada penjaga.');
  }
  tulisPenyataId_(m.kp, id);
  return { id, baharu: true };
}
/** Selepas rekod murid berubah: kemas kini penyata awamnya jika ada. Tidak pernah menggagalkan operasi utama; pulangkan amaran atau ''. */
function kemasPenyataSenyap_(g, kp) {
  try {
    const cm = cariMurid_(kp);
    if (!cm || !cm.m.penyataId) return '';
    return kemasPenyata_(cm.m, g).baharu ? 'Pautan penyata ' + cm.m.nama + ' telah BERTUKAR. Hantar pautan baharu kepada penjaga.' : '';
  } catch (e) {
    return 'Penyata untuk ibu bapa belum dikemas kini: ' + String((e && e.message) || e).slice(0, 160);
  }
}
/** Cipta (atau segarkan) pautan penyata seorang murid. Pulangkan data penuh + penyata: {url, baharu}. */
function janaPenyata(kp) {
  const g = akses_();
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const cm = cariMurid_(kp_(kp));
    if (!cm) throw new Error('Murid tidak dijumpai.');
    const r = kemasPenyata_(cm.m, g);
    if (r.baharu) log_(g, 'PENYATA', cm.m, 'Pautan penyata untuk ibu bapa dicipta');
    SpreadsheetApp.flush();
    const out = muat_(g);
    out.penyata = { url: pautanFail_(r.id), baharu: r.baharu && !!cm.m.penyataId };
    return out;
  } finally {
    lock.releaseLock();
  }
}
/** Tarik balik pautan penyata: fail dibuang dan pautan lama tidak lagi boleh dibuka. */
function batalPenyata(kp) {
  const g = akses_();
  const cm = cariMurid_(kp_(kp));
  if (!cm) throw new Error('Murid tidak dijumpai.');
  if (!cm.m.penyataId) throw new Error('Murid ini tiada pautan penyata.');
  try { const fail = DriveApp.getFileById(cm.m.penyataId); if (dalamRuang_(fail)) fail.setTrashed(true); } catch (e) { console.warn('Penyata tidak dibuang: ' + e); }
  tulisPenyataId_(cm.m.kp, '');
  log_(g, 'PENYATA', cm.m, 'Pautan penyata ditarik balik');
  SpreadsheetApp.flush();
  return muat_(g);
}

/* ---------- Resit penerimaan bayaran (pratonton untuk dicetak + PDF), dengan lampiran resit pembayaran ---------- */

const KL_SATU = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan'];
function perkataan999_(n) {
  const r = Math.floor(n / 100), p = Math.floor((n % 100) / 10), s = n % 10, o = [], dua = n % 100;
  if (r) o.push(r === 1 ? 'seratus' : KL_SATU[r] + ' ratus');
  if (dua >= 20) { o.push(KL_SATU[p] + ' puluh'); if (s) o.push(KL_SATU[s]); }
  else if (dua >= 11) o.push(dua === 11 ? 'sebelas' : KL_SATU[s] + ' belas');
  else if (dua === 10) o.push('sepuluh');
  else if (dua) o.push(KL_SATU[dua]);
  return o.join(' ');
}
function angkaPerkataan_(n) {
  n = Math.floor(n);
  if (!n) return 'kosong';
  const o = [], juta = Math.floor(n / 1e6), ribu = Math.floor((n % 1e6) / 1000), baki = n % 1000;
  if (juta) o.push(perkataan999_(juta) + ' juta');
  if (ribu) o.push(ribu === 1 ? 'seribu' : perkataan999_(ribu) + ' ribu');
  if (baki) o.push(perkataan999_(baki));
  return o.join(' ');
}
/** 834 → "Ringgit Malaysia lapan ratus tiga puluh empat sahaja". */
function ringgitPerkataan_(amaun) {
  const rm = Math.floor(r2_(amaun) + 1e-9), sen = Math.round((r2_(amaun) - rm) * 100);
  return 'Ringgit Malaysia ' + angkaPerkataan_(rm) + (sen ? ' dan sen ' + angkaPerkataan_(sen) : '') + ' sahaja';
}
/** No. KP pada dokumen bercetak: hanya sebahagian dipaparkan. */
function kpSeparuh_(kp) { return /^\d{12}$/.test(kp) ? kp.slice(0, 6) + '-\u2022\u2022-\u2022\u2022' + kp.slice(10) : kp; }

/** Data URL lampiran: tab ResitData (rekod lama), selainnya fail Drive DALAM folder ruang ini. '' jika tiada atau terlalu besar. */
function dataLampiran_(id) {
  const data = bacaDataResit_(id);
  if (data) return data;
  const fail = DriveApp.getFileById(id);
  if (!dalamRuang_(fail)) return '';
  const blob = fail.getBlob(), bait = blob.getBytes();
  return bait.length > KL_MAKS_PAPAR ? '' : 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(bait);
}

/**
 * Gambar halaman lampiran PDF yang dijana oleh pelayar (PDF.js) untuk dibenamkan dalam PDF: {indeks: [dataUrl JPEG...]}.
 * Hanya data URL JPEG base64 yang sah diterima (≤ 4 halaman setiap lampiran, ≤ 1.5 MB setiap gambar); selainnya dibuang.
 */
function gambarSah_(g) {
  const out = {};
  if (!g || typeof g !== 'object') return out;
  Object.keys(g).slice(0, KL_MAKS_FAIL_SURAT).forEach(k => {
    if (!/^\d$/.test(k) || !Array.isArray(g[k])) return;
    const sah = g[k].filter(s => typeof s === 'string' && s.length <= 2000000 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/]+=*$/.test(s)).slice(0, 4);
    if (sah.length) out[k] = sah;
  });
  return out;
}
/** Kandungan satu lampiran dalam dokumen bercetak: gambar terus, gambar halaman PDF (jika dibekalkan), atau nota. */
function htmlLampiran_(src, indeks, gambar, alt, tinggi) {
  const img = (s, t) => '<div style="text-align:center;margin-bottom:8px;page-break-inside:avoid;break-inside:avoid"><img src="' + s + '" alt="' + alt + '" style="max-width:100%;max-height:' + t + 'mm;border:1px solid #c9ced6;border-radius:6px"></div>';
  const hal = gambar && gambar[indeks];
  let isi;
  if (/^data:image\//.test(src)) isi = img(src, tinggi);
  else if (hal) isi = hal.map(s => img(s, hal.length > 1 ? 230 : tinggi)).join('');
  else isi = '<div style="font-size:10pt;color:#5f6670">' + (src ? 'Lampiran asal dalam format PDF. Rujuk fail yang disimpan bersama rekod ini.' : 'Lampiran tidak dapat dimuatkan.') + '</div>';
  return '<div data-lampiran="' + indeks + '">' + isi + '</div>';
}
/** Lampiran berformat PDF bagi pratonton: {indeks: dataUrl} supaya pelayar boleh menukarnya kepada gambar. */
function petaPdf_(senarai) {
  const out = {};
  senarai.forEach((s, i) => { if (/^data:application\/pdf/.test(s || '')) out[i] = s; });
  return out;
}

/** Butiran satu bayaran (semua baris dengan ID itu) bersama murid, tetapan dan baki terkini. */
function resit_(id) {
  const db = baca_(SH_BAYARAN);
  const baris = db.rows.map(r => bayaranDariBaris_(db, r)).filter(b => b.id === teks_(id) && !b.dipadam);
  if (!baris.length) throw new Error('Rekod bayaran tidak dijumpai.');
  const cm = cariMurid_(baris[0].kp);
  if (!cm) throw new Error('Murid tidak dijumpai.');
  const t = tetapan_(), yuran = bacaYuran_();
  let lampiran = '';
  if (baris[0].resitId) { try { lampiran = dataLampiran_(baris[0].resitId); } catch (e) { console.warn('Lampiran resit ' + baris[0].resitId + ' tidak dapat dibaca: ' + e); } }
  return { b: baris[0], baris, m: cm.m, t, yuran, lampiran, jumlah: r2_(baris.reduce((s, b) => s + b.amaun, 0)),
    baki: kira_(cm.m, yuran, t, bayaranMurid_(cm.m.kp)).baki };
}

/** HTML resit penerimaan (gaya sebaris supaya sama dalam pratonton, cetakan dan PDF). Semua data melalui eh_. */
function htmlResit_(x, g, gambar) {
  const b = x.b, m = x.m, t = x.t;
  const namaY = kod => { const y = x.yuran.find(v => v.kod === kod); return y ? y.nama : kod; };
  const td = 'padding:5px 8px;border-bottom:1px solid #e3e8ef;font-size:10.5pt';
  const lbl = 'padding:3px 12px 3px 0;color:#5f6670;font-size:10pt;white-space:nowrap;vertical-align:top';
  const val = 'padding:3px 0;font-size:10.5pt;vertical-align:top';
  const baris = (label, nilai) => '<tr><td style="' + lbl + '">' + label + '</td><td style="' + val + '">' + nilai + '</td></tr>';
  const penaja = /tajaan|penaja/i.test(b.kaedah || '') && m.penaja;
  return '<div class="resit-cetak" style="font-family:Arial,Helvetica,sans-serif;color:#1b1f24;max-width:600px;margin:0 auto;background:#fff">' +
    '<div style="text-align:center;border-bottom:3px solid #12386b;padding-bottom:10px">' +
      '<div style="font-size:15pt;font-weight:bold">' + eh_(t.namaSekolah) + '</div>' +
      '<div style="font-size:11.5pt;font-weight:bold;letter-spacing:1px;color:#12386b;margin-top:4px">RESIT PENERIMAAN BAYARAN YURAN ' + eh_(t.tahun) + '</div></div>' +
    '<table style="margin-top:12px;border-collapse:collapse;width:auto">' +
      baris('No. resit', '<b style="word-break:break-all">' + eh_(b.id) + '</b>') +
      baris('Tarikh bayar', eh_(tarikhBM_(b.tarikh))) +
      baris('Kaedah', eh_([b.kaedah || '-', b.bank].filter(Boolean).join(' \u00B7 '))) +
      (b.rujukan ? baris('No. rujukan', eh_(b.rujukan)) : '') +
      baris('Tarikh direkod', eh_(b.masa)) + '</table>' +
    '<div style="margin-top:10px;padding:10px 12px;background:#f2f4f7;border-radius:8px">' +
      '<div style="font-size:9.5pt;color:#5f6670">Diterima daripada</div>' +
      '<div style="font-size:10.5pt;margin-top:2px">' + (penaja ? '<b>' + eh_(m.penaja) + '</b> (penaja) bagi pihak murid:' : 'Ibu bapa / penjaga murid:') + '</div>' +
      '<div style="font-size:12pt;font-weight:bold;margin-top:2px">' + eh_(m.nama) + '</div>' +
      '<div style="font-size:10pt;color:#3b4350">' + eh_(m.kelas || '-') + ' \u00B7 No. KP ' + eh_(kpSeparuh_(m.kp)) + '</div></div>' +
    '<table style="width:100%;border-collapse:collapse;margin-top:12px">' +
      '<tr style="background:#12386b;color:#fff"><th style="padding:6px 8px;text-align:left;font-size:10pt;width:36px;background:#12386b;color:#fff">Bil</th>' +
      '<th style="padding:6px 8px;text-align:left;font-size:10pt;background:#12386b;color:#fff">Butiran</th><th style="padding:6px 8px;text-align:right;font-size:10pt;background:#12386b;color:#fff">Amaun (RM)</th></tr>' +
      x.baris.map((i, n) => '<tr><td style="' + td + '">' + (n + 1) + '</td><td style="' + td + '">' + eh_(namaY(i.kod)) + '</td><td style="' + td + ';text-align:right">' + r2_(i.amaun).toFixed(2) + '</td></tr>').join('') +
      '<tr><td style="border:0"></td><td style="padding:8px;font-weight:bold;font-size:11pt;text-align:right;border:0">JUMLAH</td>' +
      '<td style="padding:8px;font-weight:bold;font-size:12pt;text-align:right;border-top:2px solid #1b1f24;border-bottom:3px double #1b1f24;white-space:nowrap">' + rmS_(x.jumlah) + '</td></tr></table>' +
    '<div style="font-size:10pt;font-style:italic;margin-top:4px">' + eh_(ringgitPerkataan_(x.jumlah)) + '</div>' +
    (b.catatan ? '<div style="font-size:10pt;margin-top:8px"><span style="color:#5f6670">Catatan:</span> ' + eh_(b.catatan) + '</div>' : '') +
    '<div style="font-size:10pt;margin-top:8px"><span style="color:#5f6670">Baki yuran terkini:</span> <b>' + rmS_(x.baki) + '</b></div>' +
    (b.resitId ? '<div style="margin-top:16px;page-break-inside:avoid;break-inside:avoid">' +
      '<div style="font-size:10.5pt;font-weight:bold;color:#12386b;border-bottom:1px solid #12386b;padding-bottom:4px;margin-bottom:8px">Lampiran: Resit pembayaran</div>' +
      htmlLampiran_(x.lampiran, 0, gambar, 'Resit pembayaran', 150) + '</div>' : '') +
    '<div style="font-size:9pt;color:#5f6670;margin-top:16px">Direkodkan oleh ' + eh_(String(b.oleh || g.nama).replace(/\s*<.*>$/, '')) + '. Resit ini dijana oleh komputer melalui Kelasku MyKUSESS dan tidak memerlukan tandatangan.</div></div>';
}
function namaResit_(x) { return 'Resit ' + x.b.id + ' - ' + x.m.nama; }

/** Pratonton resit untuk dicetak: {nama, html}. */
function resitCetak(id) {
  const g = akses_(), x = resit_(id);
  return { nama: namaResit_(x), html: htmlResit_(x, g), pdf: petaPdf_([x.lampiran]) };
}

/** Resit yang sama sebagai PDF: {nama, b64}. */
function resitPdf(id, gambar) {
  const g = akses_(), x = resit_(id);
  return pdf_(htmlResit_(x, g, gambarSah_(gambar)), namaResit_(x), true);
}

/* ---------- Rekod surat / MC untuk dicetak (pratonton + PDF), dengan lampiran ---------- */

function surat_(id) {
  const ds = baca_(SH_SURAT), row = ds.rows.find(r => teks_(n_(ds, r, 'ID')) === teks_(id));
  if (!row) throw new Error('Rekod surat tidak dijumpai.');
  const x = suratDariBaris_(ds, row);
  if (x.dipadam) throw new Error('Rekod surat ini telah dipadam.');
  const cm = cariMurid_(x.kp);
  x.m = cm ? cm.m : { nama: x.nama, kelas: x.kelas, kp: x.kp };
  x.lampiran = x.fail.slice(0, KL_MAKS_FAIL_SURAT).map(f => { try { return dataLampiran_(f.id); } catch (e) { return ''; } });
  return x;
}
function htmlSurat_(x, gambar) {
  const lbl = 'padding:4px 12px 4px 0;color:#5f6670;font-size:10pt;white-space:nowrap;vertical-align:top';
  const val = 'padding:4px 0;font-size:10.5pt;vertical-align:top';
  const baris = (label, nilai) => '<tr><td style="' + lbl + '">' + label + '</td><td style="' + val + '">' + nilai + '</td></tr>';
  const hari = Math.round((keTarikh_(x.akhir) - keTarikh_(x.mula)) / 86400000) + 1;
  return '<div class="resit-cetak" style="font-family:Arial,Helvetica,sans-serif;color:#1b1f24;max-width:600px;margin:0 auto;background:#fff">' +
    '<div style="text-align:center;border-bottom:3px solid #12386b;padding-bottom:10px"><div style="font-size:12.5pt;font-weight:bold;letter-spacing:1px;color:#12386b">REKOD SURAT / MC KETIDAKHADIRAN</div></div>' +
    '<div style="margin-top:12px;padding:10px 12px;background:#f2f4f7;border-radius:8px"><div style="font-size:12pt;font-weight:bold">' + eh_(x.m.nama) + '</div>' +
      '<div style="font-size:10pt;color:#3b4350">' + eh_(x.m.kelas || '-') + ' \u00B7 No. KP ' + eh_(kpSeparuh_(x.m.kp)) + '</div></div>' +
    '<table style="margin-top:10px;border-collapse:collapse;width:auto">' +
      baris('Tarikh tidak hadir', '<b>' + eh_(tarikhBM_(x.mula)) + (x.akhir !== x.mula ? ' hingga ' + eh_(tarikhBM_(x.akhir)) : '') + '</b> (' + hari + ' hari)') +
      baris('Jenis surat', eh_(x.jenis || '-')) + (x.catatan ? baris('Catatan', eh_(x.catatan)) : '') +
      baris('Disimpan oleh', eh_(String(x.oleh || '-').replace(/\s*<.*>$/, '')) + ', ' + eh_(x.masa)) + '</table>' +
    (x.fail.length ? x.fail.map((f, i) => {
      const src = x.lampiran[i] || '';
      return '<div style="margin-top:16px;page-break-inside:avoid;break-inside:avoid"><div style="font-size:10.5pt;font-weight:bold;color:#12386b;border-bottom:1px solid #12386b;padding-bottom:4px;margin-bottom:8px">Lampiran' +
        (x.fail.length > 1 ? ' ' + (i + 1) : '') + ': Surat / MC</div>' +
        htmlLampiran_(src, i, gambar, 'Surat / MC', 170) + '</div>';
    }).join('') : '<div style="font-size:10pt;color:#5f6670;margin-top:14px">Tiada fail surat dilampirkan.</div>') + '</div>';
}
function namaSurat_(x) { return 'Surat MC ' + x.mula + ' - ' + x.m.nama; }
/** Pratonton rekod surat untuk dicetak: {nama, html}. */
function suratCetak(id) { akses_(); const x = surat_(id); return { nama: namaSurat_(x), html: htmlSurat_(x), pdf: petaPdf_(x.lampiran) }; }
/** Rekod surat yang sama sebagai PDF: {nama, b64}. */
function suratPdf(id, gambar) { akses_(); const x = surat_(id); return pdf_(htmlSurat_(x, gambarSah_(gambar)), namaSurat_(x), true); }

/* ---------- Sampah: padam kekal; log audit ---------- */

/** Padam kekal satu bayaran yang berada dalam Sampah (pemilik ruang sahaja). Lampiran resitnya juga dibuang. */
function padamKekalBayaran(id) {
  const g = akses_();
  wajibPemilik_(g);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const db = baca_(SH_BAYARAN);
    const rows = db.rows.filter(r => teks_(n_(db, r, 'ID')) === teks_(id));
    if (!rows.length) throw new Error('Rekod bayaran tidak dijumpai.');
    if (!teks_(n_(db, rows[0], 'Dipadam'))) throw new Error('Hanya rekod dalam Sampah boleh dipadam kekal.');
    const b = rows.map(r => bayaranDariBaris_(db, r));
    log_(g, 'PADAM_KEKAL_BAYARAN', { kp: b[0].kp, nama: teks_(n_(db, rows[0], 'Nama')) }, teks_(id) + ' · ' + ringkasBayaran_(b));
    padamBaris_(db.s, rows.map(r => r.baris));
    if (b[0].resitId && !resitDikongsi_(b[0].resitId, id)) buangFail_(b[0].resitId);
    SpreadsheetApp.flush();
    return muat_(g);
  } finally {
    lock.releaseLock();
  }
}

/** Log perubahan terkini (300 terbaharu, terbaharu dahulu). kp diberi → log murid itu sahaja. */
function bacaLog(kp) {
  akses_();
  const d = baca_(SH_LOG), mahu = kp ? kp_(kp) : '';
  return d.rows.filter(r => !mahu || kp_(n_(d, r, 'No KP')) === mahu).slice(-300).reverse().map(r => ({
    masa: tarikhStr_(n_(d, r, 'Masa'), 'yyyy-MM-dd HH:mm'), oleh: teks_(n_(d, r, 'Oleh')).replace(/\s*<.*>$/, ''), tindakan: teks_(n_(d, r, 'Tindakan')),
    kp: kp_(n_(d, r, 'No KP')), nama: teks_(n_(d, r, 'Nama')), butiran: teks_(n_(d, r, 'Butiran')) }));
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
  // kunci guru kelas: tab MENTOR terbaca? berapa kelas, dan nama guru kelas yang TIADA padanan dalam UsersGuru
  const gk = guruKelasPeta_(true), kk = Object.keys(gk.peta);
  out.mentor = { ralat: gk.ralat, kelas: kk.length, padan: kk.filter(k => gk.peta[k].indeks >= 0).length,
    tiadaPadanan: kk.filter(k => gk.peta[k].indeks < 0).map(k => gk.peta[k].kelas + ': ' + (gk.peta[k].nama || '(kosong)')), kunci: !!tetapanAdminMentah_().kunciGuru, tahunSenarai: tahunGuruKelas_(), tahunDibuka: tahunDibuka_() };
  out.moeis = moeisSemak_(true);     // folder Drive Hantar MOEIS: terbaca? boleh ditulis? bilangan folder tingkatan dan kelas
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
  return { modul: 'kelasku', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
