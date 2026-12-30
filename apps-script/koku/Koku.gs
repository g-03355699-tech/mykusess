/**
 * MyKUSESS Koku — API JSON (Google Apps Script) untuk https://mykusess.web.app/koku/
 *
 * Koku mengurus kokurikulum sekolah: ahli, carta organisasi, perancangan, perjumpaan (kehadiran + OPR) bagi setiap kelab / persatuan,
 * badan beruniform dan sukan / permainan; rekod pertandingan (peserta, pencapaian, OPR); markah rumah sukan dan PAJSK.
 *
 * - SEMUA rekod disimpan dalam satu Google Sheet yang dicipta skrip (Script Property KO_SS), dan gambar serta PDF OPR dalam satu folder
 *   Google Drive (KO_FOLDER): <tahun>/<komponen>/<unit>/Perjumpaan | Pertandingan. (Permintaan pengguna, Dis 2026.)
 * - Guru dalam UsersGuru melihat semua unit; guru penasihat mengurus unitnya; pengurus (setiausaha / PK) dan admin mengurus semua.
 * - Murid (ID DELIMa dalam tab Users) hanya menerima rekodnya sendiri, termasuk markah PAJSK.
 * - Murid daripada tab APDM. No. KP TIDAK disimpan, dan dihantar ke antara muka untuk slip kokurikulum sahaja (slip, slipSaya): murid dikenali dengan id cincangan (idMurid_).
 * - Markah rumah = setiap PESERTA mendapat markah untuk rumahnya sendiri (rumah daripada tab Users). Markah tidak disimpan pada rekod:
 *   ia dikira daripada jadual markah semasa, jadi menukar jadual mengemas kini semua kiraan tahun itu.
 *
 * Deploy: Execute as "Me", Who has access "Anyone". Setiap panggilan mesti membawa token ID Firebase MyKUSESS.
 */

const VERSI = '1.14.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const KO_INDUK_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';     // Sheet KusessApp: tab UsersGuru, Users dan APDM
const KO_GURU_TAB = 'UsersGuru';
const KO_GURU_TAB_GID = 92582127;
const KO_APDM_TAB = 'APDM';
const KO_USERS_TAB = 'Users';
const KO_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const KO_FIREBASE_PROJECT = 'mykusess';
const KO_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const KO_TZ = 'Asia/Kuala_Lumpur';
const KO_NAMA_BUKU = 'Koku MyKUSESS — rekod kokurikulum';
const KO_NAMA_FOLDER = 'Koku MyKUSESS';
const KO_TAHUN_MULA = 2026;           // tahun persekolahan lalai. JANGAN guna tahun kalendar: APDM dikemas kini oleh admin, jadi admin membuka tahun baharu
const KO_MAKS_GAMBAR = 4;
const KO_MAKS_GAMBAR_B64 = 4000000;   // ±3 MB setiap gambar (antara muka mengecilkannya kepada ±300 KB)
const KO_MAKS_PDF_B64 = 14000000;
const KO_MAKS_PESERTA = 900;

const KO_KOMPONEN = { kelab: 'Kelab & Persatuan', uniform: 'Badan Beruniform', sukan: 'Sukan & Permainan' };
const KO_PERINGKAT = { sekolah: 'Sekolah', daerah: 'Daerah', negeri: 'Negeri', zon: 'Zon', kebangsaan: 'Kebangsaan', antarabangsa: 'Antarabangsa' };
const KO_PENCAPAIAN = { johan: 'Johan', naib: 'Naib Johan', ketiga: 'Ketiga', keempat: 'Keempat', kelima: 'Kelima', emas: 'Emas', perak: 'Perak', gangsa: 'Gangsa',
  saguhati: 'Saguhati', sertai: 'Penyertaan', pel2: 'Pelibatan II', pel3: 'Pelibatan III' };
// Jawatan boleh ditambah butiran (cth "AJK Dokumentasi"); kategori markah = jawatan terpanjang di bawah yang menjadi awalannya (jawatanAsas_)
const KO_JAWATAN = ['Pengerusi', 'Naib Pengerusi', 'Ketua', 'Naib Ketua', 'Setiausaha', 'Naib Setiausaha', 'Bendahari', 'Naib Bendahari', 'AJK', 'Ahli Aktif', 'Ahli'];
const KO_STATUS = ['draf', 'hantar', 'semak', 'sah', 'pulang'];

// Unit permulaan (senarai rasmi unit kokurikulum sekolah 2026). Ditulis ke tab Unit apabila Sheet dicipta; selepas itu tab Unit ialah sumbernya.
const KO_UNIT_LALAI = {
  kelab: ['Persatuan Bahasa Melayu', 'Persatuan Bahasa Inggeris', 'Kelab Seni Teater', 'Persatuan Murid Islam', 'Kelab STEM', 'Kelab Inovasi & RBT', 'Kelab Geografi',
    'Kelab Kaunseling & Kerjaya', 'Kelab Sejarah & Rukun Negara', 'Kelab Pengguna', 'Kelab TVPSS (Pusat Sumber & NILAM)', 'Kelab Pencinta Alam / UNESCO',
    'Kelab Usahawan Muda (PROTUNe)', 'Kelab Koperasi', 'Kelab Seni Muzik', 'Kelab Bahas Bahasa Inggeris / Scrabble', 'Kelab Bahasa & Kesusasteraan (Bahas BM / Sahibba)',
    'Kelab Pencegahan Jenayah / PROSTAR', 'Kelab Doktor Muda'],
  uniform: ['Bulan Sabit Merah Malaysia (BSMM)', 'Kadet Bomba', 'Kadet Polis', 'Kadet Remaja Sekolah', 'Pandu Puteri', 'Pengakap', 'Puteri Islam'],
  sukan: ['Badminton', 'Bola Jaring', 'Bola Keranjang', 'Bola Sepak', 'Bola Tampar', 'Catur', 'Hoki', 'Kriket', 'Memanah', 'Ping Pong', 'Ragbi', 'Ragbi Sentuh', 'Silat',
    'Sofbol', 'Taekwondo', 'Tenis', 'Tenpin Boling']
};

/* ============================ Struktur Sheet rekod ============================
 * Setiap baris ada ID dan lajur Dipadam (cap masa = dipadam; baris tidak dibuang). Tab bertahun dinamakan "<nama> <tahun>".
 * Lajur baharu hanya di HUJUNG senarai (sebelum itu jangan sisip atau susun semula): lajur dibaca mengikut kedudukan. */
const KO_TAB = {
  tetapan: { nama: 'Tetapan', hdr: ['ID', 'Nilai', 'Oleh', 'Dikemas Kini', 'Dipadam'] },
  unit: { nama: 'Unit', hdr: ['ID', 'Komponen', 'Nama', 'Dikemas Kini', 'Dipadam'] },
  penasihat: { nama: 'Penasihat', tahunan: true, tambahan: true, hdr: ['ID', 'Unit ID', 'Unit', 'Guru', 'Dikemas Kini', 'Dipadam', 'Ditambah Oleh'] },      // Ditambah Oleh: hanya baris tambahPenasihat
  ahli: { nama: 'Ahli', tahunan: true, tambahan: true, hdr: ['ID', 'Unit ID', 'Unit', 'Murid ID', 'Nama', 'Kelas', 'Jantina', 'Jawatan', 'Oleh', 'Dikemas Kini', 'Dipadam', 'Pangkat'] },
  rancang: { nama: 'Perancangan', tahunan: true, hdr: ['ID', 'Unit ID', 'Unit', 'Bil', 'Tarikh', 'Aktiviti', 'Oleh', 'Dikemas Kini', 'Dipadam'] },
  jumpa: { nama: 'Perjumpaan', tahunan: true, hdr: ['ID', 'Unit ID', 'Unit', 'Bil', 'Tarikh', 'Masa Mula', 'Masa Tamat', 'Tempat', 'Aktiviti', 'Anjuran', 'Objektif', 'Laporan',
    'KBAT', 'Nilai Murni', 'Guru Hadir', 'Bil Ahli', 'Hadir L', 'Hadir P', 'Tidak Hadir', 'Bersebab', 'Ahli', 'Ketidakhadiran', 'Gambar', 'PDF', 'Status', 'Disediakan Oleh',
    'Disemak Oleh', 'Disahkan Oleh', 'Catatan Semakan', 'Masa Rekod', 'Dikemas Kini', 'Dipadam'] },
  tanding: { nama: 'Pertandingan', tahunan: true, tambahan: true, hdr: ['ID', 'Unit ID', 'Unit', 'Nama', 'Peringkat', 'Tarikh Mula', 'Tarikh Tamat', 'Masa', 'Tempat', 'Anjuran', 'Guru Pengiring',
    'Perbelanjaan', 'Sumber', 'Objektif', 'Pencapaian', 'Impak', 'Penambahbaikan', 'Kira Rumah', 'Bil Peserta', 'Bil L', 'Bil P', 'Gambar', 'PDF', 'Status', 'Disediakan Oleh',
    'Disemak Oleh', 'Disahkan Oleh', 'Catatan Semakan', 'Masa Rekod', 'Dikemas Kini', 'Dipadam', 'Isu'] },
  peserta: { nama: 'Peserta', tahunan: true, hdr: ['ID', 'Pertandingan ID', 'Pertandingan', 'Murid ID', 'Nama', 'Kelas', 'Jantina', 'Rumah', 'Acara', 'Pencapaian', 'Dikemas Kini', 'Dipadam'] },
  profil: { nama: 'Profil', hdr: ['ID', 'Unit', 'Visi', 'Misi', 'Logo', 'Perlembagaan', 'Perlembagaan Nama', 'Perlembagaan Jenis', 'Perlembagaan Masa', 'Perlembagaan Oleh', 'Oleh', 'Dikemas Kini', 'Dipadam'] },
  laporan: { nama: 'Laporan', tahunan: true, hdr: ['ID', 'Unit ID', 'Unit', 'Pencapaian', 'Impak', 'Kekuatan', 'Cabaran', 'Cadangan', 'Catatan', 'Ketua', 'Tarikh', 'PDF', 'Oleh', 'Dikemas Kini', 'Dipadam'] },
  nilai: { nama: 'Penilaian', tahunan: true, hdr: ['ID', 'Unit ID', 'Unit', 'Murid ID', 'Nama', 'Kelas', 'Komitmen', 'Khidmat', 'Oleh', 'Dikemas Kini', 'Dipadam'] },
  bonus: { nama: 'Bonus', tahunan: true, hdr: ['ID', 'Murid ID', 'Nama', 'Kelas', 'Jawatan', 'Markah', 'Oleh', 'Dikemas Kini', 'Dipadam'] },
  dokumen: { nama: 'Dokumen', hdr: ['ID', 'Tahun', 'Kategori', 'Jenis', 'Tajuk', 'Tarikh', 'Catatan', 'Terhad', 'Fail', 'Nama Fail', 'Jenis Fail', 'Saiz', 'Pautan', 'Oleh', 'Masa Rekod', 'Dikemas Kini', 'Dipadam'] },
  sus: { nama: 'Sukan Untuk Semua', tahunan: true, hdr: ['ID', 'Nama', 'Jenis', 'Tarikh', 'Masa', 'Tempat', 'Sasaran', 'Guru', 'Laporan', 'Gambar', 'Murid', 'Bil Murid', 'Kelas', 'Oleh', 'Masa Rekod', 'Dikemas Kini', 'Dipadam'] }
};

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let SS_ = null;        // Sheet rekod Koku
let INDUK_ = null;     // Sheet KusessApp
let APDM_ = null;
let TETAPAN_ = null;
let TAHUN_ = null;      // tahun yang sedang dibuka dalam antara muka (req.tahun)
let BACA_ = {};        // tab yang sudah dibaca dalam panggilan ini

/** Fungsi yang boleh dipanggil dari antara muka. Selain muatAwal dan slipSaya (murid), semuanya untuk guru sahaja (wajibKoku_). */
const KO_API = { statistik, muatAwal, senaraiMurid, unit, simpanUnit, padamUnit, tambahAhli, importAhli, ubahJawatan, buangAhli, simpanRancang, simpanJumpa,
  simpanTanding, senaraiTanding, rekod, padamRekod, tindakan, simpanPdf, menunggu, rumah, pajsk, simpanTetapan, segerakKelas,
  profil, simpanProfil, simpanPerlembagaan, failPerlembagaan, laporan, simpanLaporan, simpanPdfLaporan, slip, slipSaya, simpanBonus, salinPenasihat, tambahPenasihat, pantau, belumUnit, penilaian, simpanPenilaian, ubahPangkat,
  dokumen, simpanDokumen, padamDokumen, failDokumen, sus, susProgram, simpanSus, simpanSusKelas, padamSus };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; INDUK_ = null; SESI_ = null; TETAPAN_ = null; APDM_ = null; BACA_ = {};     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(KO_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    TAHUN_ = Number(req.tahun) || null;
    SESI_ = sahToken_(req.idToken);
    const hasil = KO_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Koku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================ Token Firebase dan senarai guru (salinan Kelasku) ============================ */

/** Sheet KusessApp (UsersGuru, APDM). */
function induk_() {
  if (!INDUK_) INDUK_ = SpreadsheetApp.openById(KO_INDUK_ID);
  return INDUK_;
}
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
  const kunci = 'ko_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== KO_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + KO_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + KO_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + KO_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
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
function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function adminTetap_(emel) { return KO_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }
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
  const cache = CacheService.getScriptCache(), kunci = 'ko_guru_v1';
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const out = { baris: [], nama: [], emel: [], petaEmel: {}, lajurNama: -1, ralat: '' };
  try {
    const ss = induk_();
    let sh = ss.getSheetByName(KO_GURU_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === KO_GURU_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + KO_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; out.lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + KO_GURU_TAB + '.');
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

/* ============================ Pembantu ============================ */

function harta_() { return PropertiesService.getScriptProperties(); }
function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), KO_TZ, 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return masaKini_().slice(0, 10); }
function teks_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function normKelas_(k) { return teks_(k).toUpperCase(); }
function selamat_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function json_(s, lalai) { try { const v = JSON.parse(s); return v == null ? lalai : v; } catch (e) { return lalai; } }
function tarikhSah_(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function keUtc_(t) { return new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10))); }
function idBaru_(awalan) {
  return awalan + Utilities.formatDate(new Date(), KO_TZ, 'yyMMddHHmmss') + ('00' + Math.floor(Math.random() * 1000)).slice(-3);
}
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
  Logger.log('KEBENARAN BELUM LENGKAP. Benarkan SEMUA akses dalam tetingkap yang muncul, kemudian Run kokuUji sekali lagi. ' +
    'Jika tiada tetingkap muncul, buka pautan ini dalam tab baharu: %s', url || '(tiada pautan)');
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
}

/* ============================ Siapa pengguna ini ============================ */

const samaNama_ = (a, b) => kunciNama_(a) === kunciNama_(b);
function kunciNama_(x) { return teks_(x).toUpperCase().replace(/[^A-Z0-9@ ]/g, '').replace(/\s+/g, ' ').trim(); }
function dalamNama_(senarai, nama) { return (senarai || []).some(x => samaNama_(x, nama)); }

/** {peranan: 'GURU' | 'MURID' | 'TIADA', …}. Guru disemak dahulu; murid = ID DELIMa dalam tab Users yang sepadan dengan seorang murid APDM. */
function siapa_() {
  if (!SESI_ || !SESI_.email) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const emel = SESI_.email, g = guru_(), saya = guruIkutEmel_(g, emel);
  if (saya || adminTetap_(emel)) {
    const milik = saya ? g.emel[saya.indeks].filter(e => g.petaEmel[e] === saya.indeks) : [];
    const nama = saya ? saya.nama : (SESI_.nama || emel), admin = adminTetap_(emel) || milik.some(adminTetap_), t = tetapan_();
    return { peranan: 'GURU', emel, nama, admin, urus: admin || dalamNama_(t.pengurus, nama), pengesah: admin || dalamNama_(t.pengesah, nama),
      penyelaras: Object.keys(KO_KOMPONEN).filter(k => admin || dalamNama_(t.penyelaras[k], nama)),
      ubahRumah: admin || dalamNama_(t.ubahRumah, nama), ubahPajsk: admin || dalamNama_(t.ubahPajsk, nama) };
  }
  if (guruPindah_(g, emel)) return { peranan: 'TIADA', emel, sebab: 'PINDAH' };
  let m = null;
  try { m = muridEmel_(emel); } catch (e) { return { peranan: 'TIADA', emel, sebab: 'SEMAK_GAGAL' }; }
  if (m && m.pindah) return { peranan: 'TIADA', emel, sebab: 'PINDAH' };
  if (m && m.id) return { peranan: 'MURID', emel, nama: m.nama, murid: m };
  return { peranan: 'TIADA', emel, sebab: m ? 'TIADA_PADANAN' : g.ralat ? 'SEMAK_GAGAL' : 'BUKAN_WARGA' };
}
function wajibKoku_() {
  const s = siapa_();
  if (s.peranan !== 'GURU') throw new Error('TIADA_AKSES: Fungsi ini hanya untuk guru ' + NAMA_SEKOLAH + '.');
  return s;
}

/* ============================ Murid: APDM dan Users ============================ */

const TINGKATAN_ = { SATU: '1', DUA: '2', TIGA: '3', EMPAT: '4', LIMA: '5', ENAM: '6', PERALIHAN: 'P' };
const LJ_KP_ = ['NO. PENGENALAN', 'NO PENGENALAN', 'NO. KP', 'NO KP', 'NO. KP MURID', 'NO KP MURID', 'KP', 'MYKID', 'NO. MYKID', 'NO MYKID',
  'NO. KAD PENGENALAN', 'NO KAD PENGENALAN', 'NO. IC', 'NO IC', 'IC'];

/** Id murid untuk antara muka dan rekod: cincangan No. KP (No. KP sendiri tidak pernah keluar daripada skrip ini). Kekal sama walaupun kelas bertukar. */
function idMurid_(kp) { return 'm' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'koku|' + kp)).slice(0, 12); }

/** Murid bersekolah dalam APDM: {murid: [{id, nama, kelas, j: 'L' | 'P', rumah}], ikutId, kelas: [nama], ralat}. Dicache 10 minit. */
function apdm_() {
  if (APDM_) return APDM_;
  const cache = CacheService.getScriptCache(), kunci = 'ko_murid_v2', c = json_(cache.get(kunci) || 'null', null);
  const out = { murid: [], ralat: '' };
  if (c && Array.isArray(c)) out.murid = c.map(x => ({ id: x[0], nama: x[1], kelas: x[2], j: x[3], rumah: x[4] }));
  else {
    try {
      const sh = tabInduk_(KO_APDM_TAB);
      out.murid = huraiMurid_(sh.getDataRange().getDisplayValues());
      try { pasangRumah_(out.murid); } catch (e) { console.warn('Rumah sukan tidak dibaca: ' + e); }
      try { cache.put(kunci, JSON.stringify(out.murid.map(m => [m.id, m.nama, m.kelas, m.j, m.rumah])), 600); } catch (e) {}
    } catch (err) { out.ralat = String((err && err.message) || err); }
  }
  out.ikutId = {};
  const kelas = {};
  out.murid.forEach(m => { out.ikutId[m.id] = m; kelas[m.kelas] = 1; });
  out.kelas = Object.keys(kelas).sort();
  APDM_ = out;
  return out;
}
function tabInduk_(nama) {
  const ss = induk_(), sh = ss.getSheetByName(nama) || ss.getSheets().find(x => normKelas_(x.getName()) === normKelas_(nama));
  if (!sh) throw new Error('Tab "' + nama + '" tidak dijumpai dalam Sheet KusessApp.');
  return sh;
}
function huraiMurid_(v, denganKp) {      // denganKp: untuk slip sahaja (kpMurid_)
  const hi = v.findIndex(r => { const h = r.map(normKelas_); return (h.indexOf('NAMA') >= 0 || h.indexOf('NAMA MURID') >= 0) &&
    (h.indexOf('NAMA KELAS') >= 0 || h.indexOf('KELAS') >= 0) && LJ_KP_.some(x => h.indexOf(x) >= 0); });
  if (hi < 0) throw new Error('Tajuk lajur APDM tidak dikenali (perlukan NAMA, NO. PENGENALAN dan NAMA KELAS). Hubungi admin MyKUSESS.');
  const h = v[hi].map(normKelas_);
  const lj = (...n) => { for (const x of n) { const i = h.indexOf(x); if (i >= 0) return i; } return -1; };
  const c = { nama: lj('NAMA', 'NAMA MURID'), kp: lj(...LJ_KP_), ting: lj('TAHUN / TINGKATAN', 'TINGKATAN', 'TAHUN'), kelas: lj('NAMA KELAS', 'KELAS'), status: lj('STATUS PENGAJIAN'), j: lj('JANTINA') };
  const murid = [], ada = {};
  v.slice(hi + 1).forEach(r => {
    const nm = normKelas_(r[c.nama]);
    let kp = String(r[c.kp] == null ? '' : r[c.kp]).replace(/\D/g, '');
    if (kp.length === 11) kp = '0' + kp;
    if (!nm || !kp) return;
    const st = c.status < 0 ? '' : normKelas_(r[c.status]);
    if (st && st !== 'BERSEKOLAH') return;
    const tg = c.ting < 0 ? '' : normKelas_(r[c.ting]).replace(/^(TINGKATAN|TAHUN)\s*/, '');
    const kod = TINGKATAN_[tg] || (/^\d$/.test(tg) ? tg : ''), kl = normKelas_(r[c.kelas]);
    if (!kl) return;
    const id = idMurid_(kp);
    if (ada[id]) return;          // No. KP berulang dalam APDM
    ada[id] = 1;
    const jt = c.j < 0 ? '' : normKelas_(r[c.j]);
    // jantina: lajur JANTINA, atau digit terakhir No. KP (ganjil = lelaki)
    const j = /^(L|LELAKI)$/.test(jt) ? 'L' : /^(P|PEREMPUAN)$/.test(jt) ? 'P' : Number(kp.slice(-1)) % 2 ? 'L' : 'P';
    murid.push({ id, nama: nm, kelas: ((kod && kl.indexOf(kod + ' ') !== 0 ? kod + ' ' : '') + kl).trim(), j, rumah: '' });
    if (denganKp) murid[murid.length - 1].kp = kp;
  });
  if (!murid.length) throw new Error('Tiada murid dijumpai dalam tab APDM.');
  return murid.sort((a, b) => (a.kelas < b.kelas ? -1 : a.kelas > b.kelas ? 1 : a.nama < b.nama ? -1 : a.nama > b.nama ? 1 : 0));
}

const KO_POLA = {
  nama: [/^nama$/, /^nama (penuh|murid|pelajar)$/, /^nama\b(?!.*(kelas|bapa|ibu|penjaga|waris|sekolah|rumah))/],
  tingkatan: [/^tahap\/tgkt$/, /^(tingkatan|tgkt|tahap)\b/, /tingkatan/],
  kelas: [/^kelas$/, /^nama kelas$/, /^kelas\b/],
  rumah: [/^rumah ?sukan$/, /rumah ?sukan/, /^rumah$/, /^(rumah|house)\b/]
};
/** Tab Users: {baris: [{nama, ting, kelas, rumah, emel: [...], tps}], tiadaRumah}. Lajur dikenali daripada tajuk (sama seperti Wargaku). */
function users_() {
  const v = tabInduk_(KO_USERS_TAB).getDataRange().getDisplayValues();
  let k = v.slice(0, 10).findIndex(r => r.some(x => /^nama\b/.test(kecil_(x))));
  if (k < 0) k = 0;
  const h = (v[k] || []).map(kecil_), cari = p => { for (const re of KO_POLA[p]) { const i = h.findIndex(x => x && re.test(x)); if (i >= 0) return i; } return -1; };
  const c = { nama: cari('nama'), ting: cari('tingkatan'), kelas: cari('kelas'), rumah: cari('rumah') };
  if (c.nama < 0) throw new Error('Lajur nama tidak dijumpai dalam tab ' + KO_USERS_TAB + '.');
  const lajurEmel = h.map((x, i) => i).filter(i => /emel|e-?mail|delima/.test(h[i])), sel = (r, i) => (i < 0 ? '' : ruang_(r[i]));
  return { tiadaRumah: c.rumah < 0, baris: v.slice(k + 1).filter(r => ruang_(r[c.nama])).map(r => ({ nama: sel(r, c.nama), ting: sel(r, c.ting), kelas: sel(r, c.kelas), rumah: namaRumah_(sel(r, c.rumah)),
    emel: lajurEmel.reduce((a, i) => a.concat(emelDalam_(r[i])), []), tps: tps_(sel(r, c.kelas)) || tps_(sel(r, c.ting)) || tps_(sel(r, c.nama)) })) };
}
// Singkatan rumah yang ditaip dalam tab Users sebenar (log kokuUji 29 Dis 2026: 10 murid)
const KO_RUMAH_SINGKAT = { WJ: 'Waja', ST: 'Satria', PD: 'Perdana', WR: 'Wira' };
/** "RUMAH WAJA" / "waja" / "WJ" → "Waja". */
function namaRumah_(x) {
  const n = teks_(x).replace(/^rumah\s+/i, '');
  return KO_RUMAH_SINGKAT[n.toUpperCase().replace(/[^A-Z]/g, '')] || n.toLowerCase().replace(/(^|\s)\S/g, s => s.toUpperCase()).slice(0, 30);
}
/** Adakah baris Users (tingkatan, kelas) merujuk kelas APDM ini? Akhiran seperti DLP diabaikan. */
function kelasSepadan_(u, kelasApdm) {
  const a = normKelas_(kelasApdm).split(' '), k = normKelas_(u.kelas).split(' ').filter(x => !/^\d$/.test(x))[0], t = (/\d/.exec(u.ting) || /\d/.exec(u.kelas) || [''])[0];
  return (!k || a.indexOf(k) >= 0) && (!t || a[0] === t);
}
/** Baris Users bagi seorang murid APDM, dipadankan mengikut nama (dan kelas jika nama itu berulang). */
function pilihUsers_(senarai, kelasApdm) {
  const s = (senarai || []).filter(u => !u.tps);
  if (s.length < 2) return s[0] || null;
  const k = s.filter(u => kelasSepadan_(u, kelasApdm));
  return k.length === 1 ? k[0] : (k.length ? k : s).every((u, i, a) => u.rumah === a[0].rumah) ? (k[0] || s[0]) : null;
}
function pasangRumah_(murid) {
  const peta = {};
  users_().baris.forEach(u => { const k = kunciNama_(u.nama); (peta[k] = peta[k] || []).push(u); });
  murid.forEach(m => { const u = pilihUsers_(peta[kunciNama_(m.nama)], m.kelas); m.rumah = u ? u.rumah : ''; });
}
/** Murid yang log masuk: {id, nama, kelas, j, rumah} | {pindah: 1} | {} (ada dalam Users, tiada padanan APDM) | null (bukan murid). */
function muridEmel_(emel) {
  const cache = CacheService.getScriptCache(), kunci = 'ko_e1_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, kecil_(emel))).slice(0, 40), a = apdm_();
  if (a.ralat) throw new Error(a.ralat);
  const c = json_(cache.get(kunci) || 'null', null);
  if (c && c.id && a.ikutId[c.id]) return a.ikutId[c.id];
  const ada = users_().baris.filter(u => u.emel.indexOf(kecil_(emel)) >= 0);
  if (!ada.length) return null;
  const aktif = ada.filter(u => !u.tps);
  if (!aktif.length) return { pindah: 1 };
  for (const u of aktif) {
    const s = a.murid.filter(m => samaNama_(m.nama, u.nama)), k = s.length > 1 ? s.filter(m => kelasSepadan_(u, m.kelas)) : s;
    if (k.length === 1) { try { cache.put(kunci, JSON.stringify({ id: k[0].id }), 3600); } catch (e) {} return k[0]; }
  }
  return {};
}
/**
 * Kelas murid BAGI SATU TAHUN kokurikulum: {id murid: kelas}, daripada senarai ahli tahun itu. APDM hanya tahu kelas semasa: ia dinaikkan ke tahun
 * baharu sebelum tahun kokurikulum bertukar (log 29 Dis 2026: 2 NILAM sudah menjadi 3 NILAM, Tingkatan 5 tanpa nombor tingkatan), jadi rekod tahun
 * kokurikulum TIDAK BOLEH memakai kelas APDM terus. Kelas ditetapkan semasa ahli ditambah; admin mengemas kininya dengan segerakKelas.
 */
function kelasTahun_(tahun) {
  const out = {};
  baca_('ahli', tahun).forEach(r => { if (r.Kelas) out[r['Murid ID']] = r.Kelas; });
  return out;
}
const susunKelas_ = k => k.filter((x, i, a) => x && a.indexOf(x) === i).sort();
/** Semua murid (untuk memilih ahli dan peserta), dengan kelas bagi tahun kokurikulum yang sedang dibuka. */
function senaraiMurid() {
  wajibKoku_();
  const murid = Object.values(muridTahun_(tahunSah_(tahunMinta_()))).map(m => [m.id, m.nama, m.kelas, m.j, m.rumah]).sort((x, y) => (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : x[1] < y[1] ? -1 : 1));
  return { murid, kelas: susunKelas_(murid.map(m => m[2])) };
}
/** PENGURUS: samakan kelas ahli tahun semasa dengan APDM (guna selepas pertukaran kelas). Ditolak jika APDM sudah dinaikkan ke tahun berikutnya (tingkatan > separuh ahli berbeza). */
function segerakKelas() {
  const saya = wajibKoku_();
  if (!saya.urus) throw new Error('AKSES_DITOLAK: Hanya admin atau pengurus kokurikulum boleh mengemas kini kelas.');
  return denganKunci_(() => {
    const t = tetapan_().tahun, a = apdm_(), r = baca_('ahli', t);
    if (a.ralat) throw new Error('Senarai murid APDM tidak dapat dibaca: ' + a.ralat);
    const beza = r.filter(x => a.ikutId[x['Murid ID']] && a.ikutId[x['Murid ID']].kelas !== x.Kelas), murid = {};
    if (!beza.length) return { bil: 0 };
    const ting = k => (/^\d/.test(k) ? k.charAt(0) : ''), naik = beza.filter(x => ting(x.Kelas) !== ting(a.ikutId[x['Murid ID']].kelas));
    if (naik.length * 2 > r.length) throw new Error('APDM sudah dinaikkan ke kelas tahun berikutnya, jadi kelas ahli ' + t + ' tidak diubah.');
    const sh = tab_('ahli', t, false), lajur = KO_TAB.ahli.hdr.indexOf('Kelas') + 1, rg = sh.getRange(2, lajur, sh.getLastRow() - 1, 1), v = rg.getDisplayValues();
    beza.forEach(x => { v[x._b - 2][0] = a.ikutId[x['Murid ID']].kelas; murid[x['Murid ID']] = 1; });
    rg.setValues(v);
    BACA_ = {};
    return { bil: Object.keys(murid).length };
  });
}

/* ============================ Sheet rekod: baca dan tulis ============================ */

/** Sheet rekod. `cipta` hanya di dalam kunci skrip. Sheet yang tidak dapat dibuka TIDAK diganti, supaya rekod tidak berpecah. */
function buku_(cipta) {
  if (SS_) return SS_;
  const id = harta_().getProperty('KO_SS');
  if (id) {
    try { SS_ = SpreadsheetApp.openById(id); }
    catch (e) { throw new Error('Google Sheet rekod Koku tidak dapat dibuka. Hubungi admin MyKUSESS. (' + String((e && e.message) || e).slice(0, 120) + ')'); }
    return SS_;
  }
  if (!cipta) return null;
  SS_ = SpreadsheetApp.create(KO_NAMA_BUKU);
  try { SS_.setSpreadsheetTimeZone(KO_TZ); } catch (e) {}
  harta_().setProperty('KO_SS', SS_.getId());
  try { DriveApp.getFileById(SS_.getId()).moveTo(folderAkar_()); } catch (e) { console.warn('Sheet rekod tidak dipindahkan ke folder Koku: ' + e); }
  const masa = masaKini_(), semua = [];
  unitLalai_().forEach(u => semua.push({ ID: u.id, Komponen: u.k, Nama: u.n, 'Dikemas Kini': masa }));
  tambahBaris_('unit', '', semua);
  return SS_;
}
function unitLalai_() {
  const awalan = { kelab: 'K', uniform: 'U', sukan: 'S' }, out = [];
  Object.keys(KO_UNIT_LALAI).forEach(k => KO_UNIT_LALAI[k].forEach((n, i) => out.push({ id: awalan[k] + dua_(i + 1), k, n })));
  return out;
}
function tab_(jenis, tahun, cipta) {
  const t = KO_TAB[jenis], ss = buku_(cipta), nama = t.nama + (t.tahunan ? ' ' + tahun : '');
  if (!ss) return null;
  let sh = ss.getSheetByName(nama);
  if (!sh && cipta) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, sh.getMaxRows(), t.hdr.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, t.hdr.length).setValues([t.hdr]).setFontWeight('bold');
    sh.setFrozenRows(1);
    const kosong = ss.getSheetByName('Sheet1');
    if (kosong && kosong.getLastRow() === 0) { try { ss.deleteSheet(kosong); } catch (e) {} }
  }
  if (sh && t.tambahan) luaskan_(sh, t.hdr);
  return sh;
}
/** Tab yang dicipta oleh versi lama: tambah lajur baharu (sentiasa di hujung) tanpa menyentuh data sedia ada. */
function luaskan_(sh, hdr) {
  const ada = sh.getLastColumn(), perlu = hdr.length - ada, maks = sh.getMaxColumns();
  if (perlu <= 0) return;
  if (maks < hdr.length) sh.insertColumnsAfter(maks, hdr.length - maks);
  sh.getRange(1, ada + 1, sh.getMaxRows(), perlu).setNumberFormat('@');
  sh.getRange(1, ada + 1, 1, perlu).setValues([hdr.slice(ada)]).setFontWeight('bold');
}
/** Baris yang belum dipadam, sebagai objek {tajuk: teks, _b: nombor baris}. */
function baca_(jenis, tahun) {
  const kunci = jenis + '|' + (KO_TAB[jenis].tahunan ? tahun : '');
  if (BACA_[kunci]) return BACA_[kunci];
  const hdr = KO_TAB[jenis].hdr, padam = hdr.indexOf('Dipadam'), sh = tab_(jenis, tahun, false), n = sh ? sh.getLastRow() - 1 : 0, out = [];
  if (n > 0) {
    sh.getRange(2, 1, n, hdr.length).getDisplayValues().forEach((r, i) => {
      if (!r[0] || r[padam]) return;
      const o = { _b: i + 2 };
      hdr.forEach((h, j) => { o[h] = r[j]; });
      out.push(o);
    });
  }
  return (BACA_[kunci] = out);
}
function keBaris_(jenis, o) { return KO_TAB[jenis].hdr.map(h => selamat_(o[h] == null ? '' : String(o[h]))); }
function tambahBaris_(jenis, tahun, senarai) {
  if (!senarai.length) return;
  const sh = tab_(jenis, tahun, true), mula = sh.getLastRow() + 1, perlu = mula + senarai.length - 1 - sh.getMaxRows();
  if (perlu > 0) sh.insertRowsAfter(sh.getMaxRows(), perlu + 200);
  sh.getRange(mula, 1, senarai.length, KO_TAB[jenis].hdr.length).setValues(senarai.map(o => keBaris_(jenis, o)));
  BACA_ = {};
}
function tulisBaris_(jenis, tahun, o) {
  tab_(jenis, tahun, true).getRange(o._b, 1, 1, KO_TAB[jenis].hdr.length).setValues([keBaris_(jenis, o)]);
  BACA_ = {};
}
/** Tanda baris sebagai dipadam (baris kekal dalam Sheet). */
function padamBaris_(jenis, tahun, senarai) {
  const sh = senarai.length ? tab_(jenis, tahun, false) : null, masa = masaKini_();
  senarai.forEach(o => sh.getRange(o._b, KO_TAB[jenis].hdr.indexOf('Dipadam') + 1).setValue(masa));
  BACA_ = {};
}
/** Jalankan tulisan di dalam kunci skrip, supaya dua guru yang menyimpan serentak tidak saling menimpa. */
function denganKunci_(kerja) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { BACA_ = {}; TETAPAN_ = null; const h = kerja(); SpreadsheetApp.flush(); return h; } finally { lock.releaseLock(); }
}

/* ============================ Folder Drive ============================ */

function folderAkar_() {
  const id = harta_().getProperty('KO_FOLDER');
  if (id) return DriveApp.getFolderById(id);
  const f = DriveApp.createFolder(KO_NAMA_FOLDER);
  harta_().setProperty('KO_FOLDER', f.getId());
  return f;
}
function subFolder_(induk, nama) {
  const n = teks_(nama).replace(/[\\/:*?"<>|]/g, '-').slice(0, 80), it = induk.getFoldersByName(n);
  return it.hasNext() ? it.next() : induk.createFolder(n);
}
function folderUnit_(tahun, u, jenis) { return ['' + tahun, KO_KOMPONEN[u.k], u.n, KO_TAB[jenis].nama].reduce(subFolder_, folderAkar_()); }
function baitB64_(b64, had, apa) {
  const s = String(b64 || '').replace(/^data:[^,]*,/, '');
  if (s.length > had) throw new Error(apa + ' terlalu besar.');
  try { return Utilities.base64Decode(s); } catch (e) { throw new Error(apa + ' rosak. Pilih semula.'); }
}
/** Simpan gambar baharu dan kekalkan yang lama: [{id} | {b64}] → [id]. Hanya id yang memang milik rekod itu diterima. */
function simpanGambar_(senarai, lama, folder, asas) {
  const mahu = (Array.isArray(senarai) ? senarai : []).slice(0, KO_MAKS_GAMBAR), out = [];
  const bait = mahu.map(g => {
    if (!g || !g.b64) return null;
    const b = baitB64_(g.b64, KO_MAKS_GAMBAR_B64, 'Gambar'), h = hex_(b.slice(0, 4));
    if (h.indexOf('ffd8ff') !== 0 && h !== '89504e47') throw new Error('Gambar mesti dalam format JPG atau PNG.');
    return { b, png: h === '89504e47' };
  });
  let f = null;
  mahu.forEach((g, i) => {
    if (bait[i]) {
      f = f || folder();
      out.push(f.createFile(Utilities.newBlob(bait[i].b, bait[i].png ? 'image/png' : 'image/jpeg', asas + ' - gambar ' + (i + 1) + (bait[i].png ? '.png' : '.jpg'))).getId());
    } else if (g && lama.indexOf(String(g.id)) >= 0 && out.indexOf(String(g.id)) < 0) out.push(String(g.id));
  });
  lama.filter(id => out.indexOf(id) < 0).forEach(buangFail_);
  return out;
}
function buangFail_(id) { if (id) try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { console.warn('Fail ' + id + ' tidak dibuang: ' + e); } }
function dataGambar_(id) {
  try { const b = DriveApp.getFileById(id).getBlob(); return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()); } catch (e) { return ''; }
}

/* ============================ Tetapan (tab Tetapan, baris ID "utama") ============================
 * mRumah: {sertai: {peringkat: markah}, capai: {peringkat: {pencapaian: markah}}}. pajsk (= markah SLIP sekolah, 100; bukan PAJSK KPM): {hadir: markah penuh kehadiran, sebab: Bersebab dikira hadir?,
 * jawatan: {jawatan: markah}, sertai dan capai seperti mRumah, had: jumlah maksimum}. Markah yang belum ditetapkan tidak wujud dalam objek (bukan 0).
 * Nilai di bawah ialah jadual RASMI sekolah (tangkapan skrin sistem lama, 30 Dis 2026), dipakai selagi jadual itu belum disimpan dalam Tetapan.
 * Belum ditentukan sekolah, jadi JANGAN diisi sendiri: saguhati; tempat keempat dan kelima bagi markah rumah. */
const KO_MARKAH_ARAS = { sekolah: 8, daerah: 11, negeri: 14, zon: 11, kebangsaan: 17, antarabangsa: 20 };
/** Johan = markah penglibatan peringkat itu; setiap tempat berikutnya kurang 1 (sekolah: 8, 7, 6, 5, 4 … antarabangsa: 20, 19, 18, 17, 16). */
const markahTempat_ = tempat => { const o = {}; Object.keys(KO_MARKAH_ARAS).forEach(p => { o[p] = {}; tempat.forEach((c, i) => { o[p][c] = KO_MARKAH_ARAS[p] - i; }); }); return o; };
const KO_CAPAI_PAJSK = markahTempat_(['johan', 'naib', 'ketiga', 'keempat', 'kelima']), KO_CAPAI_RUMAH = markahTempat_(['johan', 'naib', 'ketiga']);
/** Pingat ada markah rumah dan slip (pengguna, 30 Dis 2026). Selagi tiada markah pingat ditetapkan: emas = johan, perak = naib johan, gangsa = ketiga peringkat itu. PAJSK KPM tidak mengira pingat. */
function denganPingat_(capai) {
  const setara = { emas: 'johan', perak: 'naib', gangsa: 'ketiga' };
  if (Object.keys(capai).some(p => Object.keys(setara).some(c => capai[p][c] != null))) return capai;
  Object.keys(capai).forEach(p => Object.keys(setara).forEach(c => { if (capai[p][setara[c]] != null) capai[p][c] = capai[p][setara[c]]; }));
  return capai;
}
/** Pangkat badan beruniform: Jadual 3A, 3D, 3F, 3G dan 3I, Garis Panduan PAJSK KPM terkini. Pandu Puteri memakai jawatan biasa. Unit dikenali melalui namanya. */
const KO_PANGKAT = [
  [/remaja|\bkrs\b/i, { 'Pegawai Waran I': 10, 'Pegawai Waran II': 10, 'Staf Sarjan': 8, Sarjan: 7, Koperal: 6, 'Lans Koperal': 5 }],
  [/polis/i, { 'Sub Inspektor': 10, 'Sarjan Mejar': 8, Sarjan: 7, Koperal: 6, 'Lans Koperal': 5 }],
  [/bomba/i, { 'Pegawai Kadet': 10, 'Staf Sarjan': 8, Sarjan: 7, Koperal: 6, 'Lans Koperal': 5 }],
  [/pengakap/i, { 'Ketua Trup': 10, 'Penolong Ketua Trup': 8, 'Ketua Patrol': 7, 'Penolong Ketua Patrol': 6, Kuartermaster: 5 }],
  [/puteri islam/i, { 'Mega Puteri': 10, 'Puteri Megasari': 8, 'Puteri Bistaria': 7, 'Puteri Kejora': 6, 'Puteri Saujana': 5, 'Ketua Pasukan': 5, 'Puteri Mestika': 4 }],
  [/sabit merah|bsmm/i, { 'Ketua Seksyen Utama': 10, 'Penolong Ketua Seksyen': 8, 'Ketua Platun': 7, 'Penolong Ketua Platun': 6 }]
];
/** {pangkat: markah} bagi unit ini; null = unit tanpa pangkat. */
function pangkatUnit_(u) { const x = u && u.k === 'uniform' ? KO_PANGKAT.filter(z => z[0].test(u.n))[0] : null; return x ? x[1] : null; }
function pangkatSah_(u, pangkat) {
  const p = teks_(pangkat), t = pangkatUnit_(u);
  if (p && !(t && Object.prototype.hasOwnProperty.call(t, p))) throw new Error('Pangkat "' + p.slice(0, 40) + '" tiada bagi ' + u.n + '.');
  return p;
}
const KO_HADIR_PENUH = 50;          // slip kokurikulum sekolah: agihan kehadiran 50
/** Markah jawatan: Jadual 3, Garis Panduan PAJSK KPM terkini (sepadan dengan slip sekolah: 10 dan 7). Dipakai oleh slip dan PAJSK. */
const KO_MARKAH_JAWATAN = { Pengerusi: 10, Ketua: 10, 'Naib Pengerusi': 8, 'Naib Ketua': 8, Setiausaha: 7, Bendahari: 7, 'Naib Setiausaha': 6, 'Naib Bendahari': 6, AJK: 5, 'Ahli Aktif': 4, Ahli: 2 };
/** PAJSK KPM, 110 markah bagi setiap komponen (pengguna memilih garis panduan terkini, 30 Dis 2026). Nilai rasmi: tidak boleh diubah dalam Tetapan kecuali jawatan. */
const KO_KPM = { penuh: 110, hadir: 40, jumpa: 12, maksKomitmen: 4,
  pelibatan: { I: { antarabangsa: 20, kebangsaan: 17, negeri: 14, zon: 11, daerah: 11 }, II: { antarabangsa: 15, kebangsaan: 12, negeri: 10, zon: 8, daerah: 8 }, III: { antarabangsa: 10, kebangsaan: 8, negeri: 6, zon: 4, daerah: 4 } },
  capai: KO_CAPAI_PAJSK,
  komitmen: { pimpin: ['Menunjukkan kepemimpinan', 3], urus: ['Mengurus aktiviti', 3], bantu: ['Membantu guru atau rakan', 2], sedia: ['Menyedia peralatan', 2], kemas: ['Mengemas peralatan', 2], bersih: ['Membersih kawasan', 2],
    masa: ['Menepati waktu', 2], minat: ['Menunjukkan minat', 2], sungguh: ['Menunjukkan kesungguhan', 2], arahan: ['Mengikut arahan', 2], cuba: ['Mencuba', 2], kerjasama: ['Memberi kerjasama', 2], murni: ['Nilai murni lain', 2] },
  khidmat: { peserta: ['Atlet atau peserta', 10], teknikal: ['Kemahiran khusus (pengadil, jurulatih)', 10], jawatankuasa: ['Jawatankuasa program', 8], sokongan: ['Sokongan', 5] } };
const pelibatan_ = c => (c === 'pel2' ? 'II' : c === 'pel3' ? 'III' : 'I');
const berisi_ = (o, lalai) => (o && typeof o === 'object' && Object.keys(o).length ? o : JSON.parse(JSON.stringify(lalai)));
// Slip kokurikulum (daripada slip contoh sekolah, Dis 2026): nama pengetua dan lajur Agihan Markah; boleh diubah dalam Tetapan
const KO_PENGETUA = 'FEIZATUL AKMAR NOR BINTI NURBI', KO_AGIHAN = { hadir: 50, jawatan: 10, sertai: 20, capai: 20 };
function tetapan_() {
  if (TETAPAN_) return TETAPAN_;
  const r = harta_().getProperty('KO_SS') ? baca_('tetapan').filter(x => x.ID === 'utama')[0] : null, t = r ? json_(r.Nilai, {}) : {}, py = t.penyelaras || {}, pj = t.pajsk || {}, sl = t.slip || {};
  TETAPAN_ = { tahun: Number(t.tahun) || KO_TAHUN_MULA, kemasHingga: t.kemasHingga || '', sasaran: Number(t.sasaran) || 12, penaung: t.penaung || '', pk: t.pk || '', pengurus: t.pengurus || [], pengesah: t.pengesah || [],
    penyelaras: { kelab: py.kelab || [], uniform: py.uniform || [], sukan: py.sukan || [] }, ubahRumah: t.ubahRumah || [], ubahPajsk: t.ubahPajsk || [], mRumah: { sertai: berisi_((t.mRumah || {}).sertai, KO_MARKAH_ARAS), capai: denganPingat_(berisi_((t.mRumah || {}).capai, KO_CAPAI_RUMAH)) },
    pajsk: { hadir: pj.hadir == null ? KO_HADIR_PENUH : pj.hadir, sebab: !!pj.sebab, jawatan: berisi_(pj.jawatan, KO_MARKAH_JAWATAN), sertai: berisi_(pj.sertai, KO_MARKAH_ARAS), capai: denganPingat_(berisi_(pj.capai, KO_CAPAI_PAJSK)), had: pj.had == null ? 100 : pj.had },
    slip: { pengetua: sl.pengetua == null ? KO_PENGETUA : sl.pengetua, agihan: Object.assign({}, KO_AGIHAN, sl.agihan) } };
  return TETAPAN_;
}
function markah_(x, apa) {
  if (x === '' || x == null) return null;
  const n = Number(x);
  if (!isFinite(n) || n < 0 || n > 1000) throw new Error('Markah ' + apa + ' mesti nombor antara 0 dan 1000.');
  return Math.round(n * 100) / 100;
}
function jadualMarkah_(d, kunci, apa) {
  const out = {};
  kunci.forEach(k => { const m = markah_((d || {})[k], apa); if (m !== null) out[k] = m; });
  return out;
}
/** {sertai: {peringkat}, capai: {peringkat: {pencapaian}}} yang sah. */
function jadualAras_(d, apa) {
  const capai = {};
  Object.keys(KO_PERINGKAT).forEach(k => { const j = jadualMarkah_(((d || {}).capai || {})[k], Object.keys(KO_PENCAPAIAN), apa); if (Object.keys(j).length) capai[k] = j; });
  return { sertai: jadualMarkah_((d || {}).sertai, Object.keys(KO_PERINGKAT), apa), capai };
}
function senaraiGuruSah_(senarai) {
  const g = guru_().nama.filter(n => !tps_(n)), out = [];
  (Array.isArray(senarai) ? senarai : []).slice(0, 40).forEach(x => {
    const n = g.filter(y => samaNama_(y, x))[0];
    if (!n) throw new Error('Guru "' + teks_(x).slice(0, 60) + '" tiada dalam senarai guru.');
    if (out.indexOf(n) < 0) out.push(n);
  });
  return out;
}
/** Simpan medan yang dihantar sahaja. Tahun dan akses: admin; maklumat umum: pengurus; jadual markah: admin atau guru yang diberi akses. */
function simpanTetapan(d) {
  const saya = wajibKoku_();
  d = d || {};
  const perlu = (medan, boleh, siapa) => { if (medan.some(m => d[m] !== undefined) && !boleh) throw new Error('AKSES_DITOLAK: Hanya ' + siapa + ' boleh mengubah tetapan ini.'); };
  perlu(['tahun', 'kemasHingga', 'pengurus', 'pengesah', 'ubahRumah', 'ubahPajsk'], saya.admin, 'admin MyKUSESS');
  perlu(['sasaran', 'penaung', 'pk', 'penyelaras'], saya.urus, 'admin atau pengurus kokurikulum');
  perlu(['mRumah'], saya.ubahRumah, 'guru yang diberi akses markah rumah');
  perlu(['pajsk'], saya.ubahPajsk, 'guru yang diberi akses markah PAJSK');
  perlu(['slip'], bolehBonus_(saya), 'pengurus kokurikulum atau guru yang diberi akses markah PAJSK');
  denganKunci_(() => {
    buku_(true);
    const t = json_(JSON.stringify(tetapan_()), {});
    if (d.tahun !== undefined) {
      const n = Number(d.tahun), maks = Number(hariIni_().slice(0, 4)) + 1;
      if (!(n >= KO_TAHUN_MULA && n <= maks && n % 1 === 0)) throw new Error('Tahun mesti antara ' + KO_TAHUN_MULA + ' dan ' + maks + '.');
      t.tahun = n;
    }
    if (d.kemasHingga !== undefined) {
      if (d.kemasHingga && !tarikhSah_(d.kemasHingga)) throw new Error('Tarikh akhir kemas kini tidak sah.');
      t.kemasHingga = String(d.kemasHingga || '');
    }
    if (d.sasaran !== undefined) {
      const n = Number(d.sasaran);
      if (!(n >= 1 && n <= 60 && n % 1 === 0)) throw new Error('Sasaran perjumpaan mesti antara 1 dan 60.');
      t.sasaran = n;
    }
    ['penaung', 'pk'].forEach(k => { if (d[k] !== undefined) t[k] = teks_(d[k]).slice(0, 80); });
    ['pengurus', 'pengesah', 'ubahRumah', 'ubahPajsk'].forEach(k => { if (d[k] !== undefined) t[k] = senaraiGuruSah_(d[k]); });
    if (d.penyelaras !== undefined) Object.keys(KO_KOMPONEN).forEach(k => { if ((d.penyelaras || {})[k] !== undefined) t.penyelaras[k] = senaraiGuruSah_(d.penyelaras[k]); });
    if (d.mRumah !== undefined) t.mRumah = jadualAras_(d.mRumah, 'rumah');
    if (d.pajsk !== undefined) {
      const p = d.pajsk || {}, aras = jadualAras_(p, 'PAJSK'), had = markah_(p.had, 'PAJSK');
      t.pajsk = { hadir: markah_(p.hadir, 'PAJSK'), sebab: !!p.sebab, jawatan: jadualMarkah_(p.jawatan, KO_JAWATAN, 'PAJSK'), sertai: aras.sertai, capai: aras.capai, had: had === null ? 100 : had };
    }
    if (d.slip !== undefined) {
      const s = d.slip || {}, ag = {};
      Object.keys(KO_AGIHAN).forEach(k => { const n = markah_((s.agihan || {})[k], 'agihan'); ag[k] = n === null ? KO_AGIHAN[k] : n; });
      t.slip = { pengetua: teks_(s.pengetua).toUpperCase().slice(0, 80), agihan: ag };
    }
    const lama = baca_('tetapan').filter(x => x.ID === 'utama')[0], o = { ID: 'utama', Nilai: JSON.stringify(t), Oleh: saya.nama, 'Dikemas Kini': masaKini_() };
    if (lama) tulisBaris_('tetapan', '', Object.assign(lama, o)); else tambahBaris_('tetapan', '', [o]);
    TETAPAN_ = null;
  });
  return muatAwal();
}

/* ============================ Unit dan guru penasihat ============================ */

function unit_() {
  if (!harta_().getProperty('KO_SS')) return unitLalai_();
  return baca_('unit').map(r => ({ id: r.ID, k: r.Komponen, n: r.Nama, _r: r })).filter(u => KO_KOMPONEN[u.k]);
}
function unitSah_(id) {
  const u = unit_().filter(x => x.id === String(id))[0];
  if (!u) throw new Error('Unit tidak dijumpai. Muat semula halaman.');
  return u;
}
function penasihat_(tahun) {
  const out = {};
  baca_('penasihat', tahun).forEach(r => { (out[r['Unit ID']] = out[r['Unit ID']] || []).push(r.Guru); });
  return out;
}
function bolehUnit_(saya, idUnit, tahun) { return saya.urus || dalamNama_(penasihat_(tahun)[idUnit], saya.nama); }
function wajibUnit_(saya, idUnit) {
  const u = unitSah_(idUnit), tahun = tahunKerja_();
  if (!bolehUnit_(saya, u.id, tahun)) throw new Error('AKSES_DITOLAK: Hanya guru penasihat ' + u.n + ', pengurus kokurikulum atau admin boleh mengubah rekod ini.');
  return u;
}
/* ---------- Tahun kerja ----------
 * Antara muka menghantar tahun yang sedang dibuka (req.tahun). Tulisan dibenarkan bagi tahun semasa, dan bagi tahun SEBELUMNYA sehingga tarikh
 * `kemasHingga` yang ditetapkan admin. Semua fungsi menulis memakai tahunKerja_(), jangan tetapan_().tahun, supaya rekod tidak masuk ke tahun yang salah. */
const tahunMinta_ = () => (TAHUN_ >= KO_TAHUN_MULA && TAHUN_ % 1 === 0 ? TAHUN_ : tetapan_().tahun);
function bolehTulis_(tahun) {
  const t = tetapan_();
  return tahun === t.tahun || (tahun === t.tahun - 1 && tahun >= KO_TAHUN_MULA && !!t.kemasHingga && hariIni_() <= t.kemasHingga);
}
function tahunKerja_() {
  const n = tahunMinta_();
  if (!bolehTulis_(n)) throw new Error('Rekod tahun ' + n + ' sudah ditutup, jadi ia tidak boleh diubah. Muat semula halaman dan pilih tahun ' + tetapan_().tahun + '.');
  return n;
}
/** "3 NILAM" → "2 NILAM"; "NILAM" (tamat Tingkatan 5) → "5 NILAM"; Tingkatan 1 dan TPS → '' (belum masuk / telah pindah). */
function kelasSebelum_(k) {
  if (tps_(k) || /^(1|P)\b/.test(k)) return '';
  return /^[2-6] /.test(k) ? (Number(k.charAt(0)) - 1) + k.slice(1) : /^\d/.test(k) ? '' : '5 ' + k;
}
/**
 * Murid bagi tahun t: {id: {id, nama, kelas, j, rumah}}. Kelas daripada senarai ahli tahun itu; bagi murid tanpa rekod, kelas APDM ditolak setahun jika APDM
 * sudah dinaikkan (tingkatan lebih separuh ahli tahun t berbeza satu). Ahli yang tiada lagi dalam APDM (tamat, pindah) dikekalkan.
 */
function muridTahun_(t) {
  const a = apdm_(), kt = kelasTahun_(t), out = {}, ting = k => (/^\d/.test(k) ? Number(k.charAt(0)) : 0);
  if (a.ralat) throw new Error('Senarai murid APDM tidak dapat dibaca: ' + a.ralat);
  let sama = 0, naik = 0;
  a.murid.forEach(m => { const k = kt[m.id]; if (!k) return; const x = ting(k), y = ting(m.kelas); if (x === y) sama++; else if (y === x + 1 || (x === 5 && !y)) naik++; });
  a.murid.forEach(m => { const k = kt[m.id] || (naik > sama ? kelasSebelum_(m.kelas) : m.kelas); if (k) out[m.id] = { id: m.id, nama: m.nama, kelas: k, j: m.j, rumah: m.rumah }; });
  baca_('ahli', t).forEach(r => { if (!out[r['Murid ID']]) out[r['Murid ID']] = { id: r['Murid ID'], nama: r.Nama, kelas: r.Kelas, j: r.Jantina, rumah: '' }; });
  return out;
}
function tahunSah_(tahun) {
  const kini = tetapan_().tahun, n = tahun ? Number(tahun) : kini;
  if (!(n >= KO_TAHUN_MULA && n <= kini + 1 && n % 1 === 0)) throw new Error('Tahun tidak sah.');
  return n;
}
/** PENGURUS: salin guru penasihat tahun lepas ke tahun semasa, bagi unit yang penasihatnya belum ditetapkan oleh pengurus. Guru yang menambah diri
 * sendiri (Ditambah Oleh) tidak menghalang salinan unit itu. Guru TPS atau yang tiada dalam UsersGuru ditinggalkan. */
function salinPenasihat() {
  const saya = wajibKoku_();
  if (!saya.urus) throw new Error('AKSES_DITOLAK: Hanya admin atau pengurus kokurikulum boleh menyalin guru penasihat.');
  return denganKunci_(() => {
    buku_(true);
    const t = tetapan_().tahun, lama = penasihat_(t - 1), kini = penasihat_(t), tetap = {}, guru = guru_().nama.filter(n => !tps_(n)), masa = masaKini_(), baris = [], tinggal = [], unitS = [], ada = [];
    if (t <= KO_TAHUN_MULA || !Object.keys(lama).length) throw new Error('Tiada guru penasihat tahun ' + (t - 1) + ' untuk disalin.');
    baca_('penasihat', t).forEach(r => { if (!r['Ditambah Oleh']) tetap[r['Unit ID']] = 1; });
    unit_().forEach(u => {
      if (!lama[u.id]) return;
      if (tetap[u.id]) { ada.push(u.n); return; }
      let n = 0;
      lama[u.id].forEach(g => { if (dalamNama_(kini[u.id], g)) return; if (!dalamNama_(guru, g)) { tinggal.push(g + ' (' + u.n + ')'); return; } n++; baris.push({ ID: idBaru_('G') + baris.length, 'Unit ID': u.id, Unit: u.n, Guru: g, 'Dikemas Kini': masa }); });
      if (n) unitS.push(u.n);
    });
    tambahBaris_('penasihat', t, baris);
    return { unit: unitS.length, guru: baris.length, ada: ada.length, tinggal };
  });
}
/**
 * Mana-mana guru: tambah guru penasihat (diri sendiri atau guru lain) kepada sesuatu unit (keputusan pengguna, 30 Dis 2026). MENAMBAH SAHAJA: membuang
 * penasihat kekal untuk pengurus (simpanUnit). Guru yang sudah menjadi penasihat diabaikan. `Ditambah Oleh` = nama guru yang menambah.
 */
function tambahPenasihat(idUnit, senarai) {
  const saya = wajibKoku_(), g = senaraiGuruSah_(senarai);
  if (!g.length) throw new Error('Pilih sekurang-kurangnya seorang guru.');
  if (g.length > 10) throw new Error('Maksimum 10 guru setiap kali.');
  return denganKunci_(() => {
    buku_(true);
    const u = unitSah_(idUnit), tahun = tahunKerja_(), masa = masaKini_(), kini = penasihat_(tahun)[u.id] || [], baharu = g.filter(x => !dalamNama_(kini, x));
    tambahBaris_('penasihat', tahun, baharu.map((x, i) => ({ ID: idBaru_('G') + i, 'Unit ID': u.id, Unit: u.n, Guru: x, 'Dikemas Kini': masa, 'Ditambah Oleh': saya.nama })));
    return Object.assign(unitPenuh_(saya, u, tahun), { guruBaharu: baharu });
  });
}
/** PENGURUS: cipta / ubah unit dan guru penasihatnya bagi tahun yang sedang dibuka. d = {id?, k, n, penasihat: [nama]}. */
function simpanUnit(d) {
  const saya = wajibKoku_();
  if (!saya.urus) throw new Error('AKSES_DITOLAK: Hanya admin atau pengurus kokurikulum boleh mengurus unit.');
  d = d || {};
  const n = teks_(d.n).slice(0, 80), g = senaraiGuruSah_(d.penasihat);
  if (n.length < 3) throw new Error('Nama unit diperlukan.');
  return denganKunci_(() => {
    buku_(true);
    const tahun = tahunKerja_(), masa = masaKini_(), semua = unit_();
    let u = d.id ? unitSah_(d.id) : null;
    const k = u ? u.k : String(d.k);
    if (!KO_KOMPONEN[k]) throw new Error('Komponen unit tidak sah.');
    if (semua.some(x => x.k === k && samaNama_(x.n, n) && (!u || x.id !== u.id))) throw new Error('Unit "' + n + '" sudah ada.');
    if (!u) { u = { id: idBaru_('X'), k, n }; tambahBaris_('unit', '', [{ ID: u.id, Komponen: k, Nama: n, 'Dikemas Kini': masa }]); }
    else if (u.n !== n) tulisBaris_('unit', '', Object.assign(u._r, { Nama: n, 'Dikemas Kini': masa }));
    const lama = baca_('penasihat', tahun).filter(r => r['Unit ID'] === u.id), baharu = g.filter(x => !lama.some(r => samaNama_(r.Guru, x)));
    padamBaris_('penasihat', tahun, lama.filter(r => !g.some(x => samaNama_(r.Guru, x))));
    tambahBaris_('penasihat', tahun, baharu.map((x, i) => ({ ID: idBaru_('G') + i, 'Unit ID': u.id, Unit: n, Guru: x, 'Dikemas Kini': masa })));
    return unitPenuh_(saya, unitSah_(u.id), tahun);
  });
}
function padamUnit(id) {
  const saya = wajibKoku_();
  if (!saya.urus) throw new Error('AKSES_DITOLAK: Hanya admin atau pengurus kokurikulum boleh memadam unit.');
  denganKunci_(() => {
    buku_(true);
    const u = unitSah_(id), t = tetapan_().tahun;
    if (tahunKerja_() !== t) throw new Error('Unit hanya boleh dipadam dalam tahun semasa (' + t + ').');
    if (['ahli', 'jumpa', 'tanding'].some(j => baca_(j, t).some(r => r['Unit ID'] === u.id))) throw new Error('Unit ini masih ada ahli atau rekod bagi tahun ' + t + ', jadi ia tidak boleh dipadam.');
    padamBaris_('unit', '', [u._r]);
  });
  return muatAwal();
}

/* ============================ Pemetaan baris → klien ============================ */

function jawatanAsas_(j) {
  const k = kecil_(j);
  return KO_JAWATAN.filter(x => k === kecil_(x) || k.indexOf(kecil_(x) + ' ') === 0).sort((a, b) => b.length - a.length)[0] || 'Ahli';
}
function ahliKlien_(r, semasa) {
  const m = semasa ? apdm_().ikutId[r['Murid ID']] : null;          // nama dan rumah terkini daripada APDM; kelas = kelas tahun itu (kelasTahun_)
  return { id: r.ID, m: r['Murid ID'], n: m ? m.nama : r.Nama, k: r.Kelas || (m ? m.kelas : ''), j: m ? m.j : r.Jantina, r: m ? m.rumah : '', jw: r.Jawatan || 'Ahli', pk: r.Pangkat || '', keluar: !!(semasa && !apdm_().ralat && !m) };
}
function jumpaRingkas_(r) {
  return { id: r.ID, u: r['Unit ID'], un: r.Unit, bil: Number(r.Bil), tarikh: r.Tarikh, aktiviti: r.Aktiviti, ahli: Number(r['Bil Ahli']) || 0, hadir: (Number(r['Hadir L']) || 0) + (Number(r['Hadir P']) || 0), st: r.Status, oleh: r['Disediakan Oleh'] };
}
function tandingRingkas_(r) {
  return { id: r.ID, u: r['Unit ID'], un: r.Unit, n: r.Nama, p: r.Peringkat, tarikh: r['Tarikh Mula'], tamat: r['Tarikh Tamat'], murid: Number(r['Bil Peserta']) || 0, capai: r.Pencapaian, rumah: r['Kira Rumah'] === 'Ya', st: r.Status, oleh: r['Disediakan Oleh'] };
}
const ikutTarikh_ = (a, b) => (a.tarikh < b.tarikh ? 1 : a.tarikh > b.tarikh ? -1 : a.id < b.id ? 1 : -1);

function unitPenuh_(saya, u, tahun) {
  const semasa = tahun === tetapan_().tahun, milik = r => r['Unit ID'] === u.id;
  const ahli = baca_('ahli', tahun).filter(milik).map(r => ahliKlien_(r, semasa)), pangkat = x => KO_JAWATAN.indexOf(jawatanAsas_(x.jw));
  ahli.sort((a, b) => pangkat(a) - pangkat(b) || (a.k < b.k ? -1 : a.k > b.k ? 1 : a.n < b.n ? -1 : 1));
  return { unit: { id: u.id, k: u.k, n: u.n }, pangkat: pangkatUnit_(u), tahun, penasihat: penasihat_(tahun)[u.id] || [], boleh: bolehTulis_(tahun) && bolehUnit_(saya, u.id, tahun), ahli,
    jumpa: baca_('jumpa', tahun).filter(milik).map(r => Object.assign(jumpaRingkas_(r), { guru: json_(r['Guru Hadir'], []) })).sort((a, b) => b.bil - a.bil),
    rancang: baca_('rancang', tahun).filter(milik).map(r => ({ bil: Number(r.Bil), tarikh: r.Tarikh, aktiviti: r.Aktiviti })).sort((a, b) => a.bil - b.bil),
    tanding: baca_('tanding', tahun).filter(milik).map(tandingRingkas_).sort(ikutTarikh_) };
}
function unit(id, tahun) { const saya = wajibKoku_(); return unitPenuh_(saya, unitSah_(id), tahunSah_(tahun)); }

/* ============================ Muat awal ============================ */

function muatAwal(tahun) {
  const s = siapa_();
  if (s.peranan === 'TIADA') return { peranan: 'TIADA', emel: s.emel, sebab: s.sebab };
  const t = tetapan_(), th = tahunSah_(tahun);
  if (s.peranan === 'MURID') return rekodMurid_(s.murid, th, t);
  const ps = penasihat_(th), bil = {}, jm = {}, a = apdm_();
  baca_('ahli', th).forEach(r => { bil[r['Unit ID']] = (bil[r['Unit ID']] || 0) + 1; });
  baca_('jumpa', th).forEach(r => { const x = jumpaRingkas_(r), j = (jm[x.u] = jm[x.u] || { n: 0, h: 0, a: 0 }); j.n++; j.h += x.hadir; j.a += x.ahli; });
  const out = { peranan: 'GURU', saya: { nama: s.nama, admin: s.admin, urus: s.urus, pengesah: s.pengesah, penyelaras: s.penyelaras, ubahRumah: s.ubahRumah, ubahPajsk: s.ubahPajsk },
    tahun: th, tahunSemasa: t.tahun, tahunMula: KO_TAHUN_MULA, hariIni: hariIni_(), tetapan: t, kpm: KO_KPM, kelas: susunKelas_(Object.values(kelasTahun_(th))), ralatApdm: a.ralat, guru: guru_().nama.filter(n => !tps_(n)),
    unit: unit_().map(u => { const j = jm[u.id] || { n: 0, h: 0, a: 0 }, p = ps[u.id] || [];
      return { id: u.id, k: u.k, n: u.n, ahli: bil[u.id] || 0, jumpa: j.n, hadir: j.a ? Math.round(j.h / j.a * 100) : null, penasihat: p, saya: dalamNama_(p, s.nama) }; }),
    bilTanding: baca_('tanding', th).length, menunggu: bolehTulis_(th) ? menungguSaya_(s, th).length : 0,
    tulis: bolehTulis_(th), tahunKemas: bolehTulis_(t.tahun - 1) ? t.tahun - 1 : null };
  if (s.admin) {
    const ss = buku_(false), f = harta_().getProperty('KO_FOLDER');
    out.pautan = { sheet: ss ? 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/edit' : '', folder: f ? 'https://drive.google.com/drive/folders/' + f : '' };
  }
  return out;
}

/* ============================ Ahli ============================ */

/** Ahli kepada unit lain dalam komponen yang sama: {id murid: nama unit}. Seorang murid = satu unit bagi setiap komponen. */
function ahliLain_(u, tahun) {
  const komp = {}, out = {};
  unit_().forEach(x => { komp[x.id] = x.k; });
  baca_('ahli', tahun).forEach(r => { if (r['Unit ID'] !== u.id && komp[r['Unit ID']] === u.k) out[r['Murid ID']] = r.Unit; });
  return out;
}
function masukAhli_(saya, u, tahun, ids, pangkat) {
  const murid = muridTahun_(tahun), ada = {}, lain = ahliLain_(u, tahun), langkau = [], baharu = [], masa = masaKini_();
  baca_('ahli', tahun).filter(r => r['Unit ID'] === u.id).forEach(r => { ada[r['Murid ID']] = 1; });
  ids.map(String).forEach(id => {
    const m = murid[id];
    if (!m || ada[id]) return;
    ada[id] = 1;
    if (lain[id]) { langkau.push({ n: m.nama, u: lain[id] }); return; }
    baharu.push({ ID: idBaru_('A') + baharu.length, 'Unit ID': u.id, Unit: u.n, 'Murid ID': id, Nama: m.nama, Kelas: m.kelas, Jantina: m.j, Jawatan: 'Ahli', Pangkat: (pangkat || {})[id] || '', Oleh: saya.nama, 'Dikemas Kini': masa });
  });
  tambahBaris_('ahli', tahun, baharu);
  return Object.assign(unitPenuh_(saya, u, tahun), { ditambah: baharu.length, langkau });
}
function tambahAhli(idUnit, ids) {
  const saya = wajibKoku_();
  if (!Array.isArray(ids) || !ids.length || ids.length > 500) throw new Error('Pilih sekurang-kurangnya seorang murid.');
  return denganKunci_(() => { buku_(true); const u = wajibUnit_(saya, idUnit); return masukAhli_(saya, u, tahunKerja_(), ids); });
}
/** Bawa masuk ahli tahun sebelumnya yang masih bersekolah. Kelas daripada APDM semasa; jawatan bermula semula sebagai Ahli, pangkat dikekalkan. */
function importAhli(idUnit) {
  const saya = wajibKoku_();
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, idUnit), t = tahunKerja_(), lama = baca_('ahli', t - 1).filter(r => r['Unit ID'] === u.id), a = apdm_();
    if (!lama.length) throw new Error('Tiada senarai ahli ' + u.n + ' bagi tahun ' + (t - 1) + ' dalam Koku.');
    // Tingkatan 5 tahun lepas sudah tamat walaupun APDM mungkin masih menyenaraikannya sebagai bersekolah
    const terus = lama.filter(r => a.ikutId[r['Murid ID']] && !/^5/.test(r.Kelas) && !tps_(a.ikutId[r['Murid ID']].kelas)), pk = {};
    terus.forEach(r => { pk[r['Murid ID']] = r.Pangkat; });
    const out = masukAhli_(saya, u, t, terus.map(r => r['Murid ID']), pk);
    out.tamat = lama.length - terus.length;
    return out;
  });
}
function barisAhli_(saya, id) {
  const t = tahunKerja_(), r = baca_('ahli', t).filter(x => x.ID === String(id))[0];
  if (!r) throw new Error('Ahli tidak dijumpai. Muat semula halaman.');
  return { r, t, u: wajibUnit_(saya, r['Unit ID']) };
}
/** pangkat tidak dihantar = kekal; '' = tiada pangkat. */
function ubahJawatan(id, jawatan, pangkat) {
  const saya = wajibKoku_(), j = teks_(jawatan).slice(0, 60) || 'Ahli';
  return denganKunci_(() => {
    const x = barisAhli_(saya, id), pk = pangkat == null ? x.r.Pangkat : pangkatSah_(x.u, pangkat);
    tulisBaris_('ahli', x.t, Object.assign(x.r, { Jawatan: j, Pangkat: pk, Oleh: saya.nama, 'Dikemas Kini': masaKini_() }));
    return unitPenuh_(saya, x.u, x.t);
  });
}
/** Tetapkan pangkat ramai ahli sekali gus; memulangkan data tab Penilaian. */
function ubahPangkat(idUnit, ids, pangkat) {
  const saya = wajibKoku_();
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, idUnit), t = tahunKerja_(), pk = pangkatSah_(u, pangkat), pilih = {}, sh = tab_('ahli', t, true), lajur = h => KO_TAB.ahli.hdr.indexOf(h) + 1, masa = masaKini_();
    (Array.isArray(ids) ? ids : []).forEach(x => { pilih[String(x)] = 1; });
    const ahli = baca_('ahli', t).filter(r => r['Unit ID'] === u.id && pilih[r['Murid ID']]);
    if (!ahli.length) throw new Error('Pilih sekurang-kurangnya seorang ahli unit ini.');
    ahli.forEach(r => { sh.getRange(r._b, lajur('Pangkat')).setValue(pk); sh.getRange(r._b, lajur('Oleh'), 1, 2).setValues([[saya.nama, masa]]); });
    BACA_ = {};
    return Object.assign(penilaianKlien_(saya, u, t), { disimpan: ahli.length });
  });
}
function buangAhli(id) {
  const saya = wajibKoku_();
  return denganKunci_(() => { const x = barisAhli_(saya, id); padamBaris_('ahli', x.t, [x.r]); return unitPenuh_(saya, x.u, x.t); });
}

/* ============================ Perancangan tahunan ============================ */

function tarikhTahun_(t, tahun, apa) {
  if (!tarikhSah_(t)) throw new Error(apa + ' tidak sah.');
  if (Number(t.slice(0, 4)) !== tahun) throw new Error(apa + ' mesti dalam tahun ' + tahun + '. Tahun kokurikulum dibuka oleh admin dalam Tetapan.');
  return t;
}
/** Ganti seluruh perancangan unit: senarai = [{tarikh ('' = belum ditetapkan), aktiviti}]; Bil = kedudukan. */
function simpanRancang(idUnit, senarai) {
  const saya = wajibKoku_();
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, idUnit), t = tahunKerja_(), masa = masaKini_();
    const baharu = (Array.isArray(senarai) ? senarai : []).slice(0, 60).map(x => ({ tarikh: x && x.tarikh ? tarikhTahun_(String(x.tarikh), t, 'Tarikh perancangan') : '', aktiviti: teks_(x && x.aktiviti).slice(0, 160) })).filter(x => x.aktiviti);
    const lama = baca_('rancang', t).filter(r => r['Unit ID'] === u.id);
    tambahBaris_('rancang', t, baharu.map((x, i) => ({ ID: idBaru_('R') + i, 'Unit ID': u.id, Unit: u.n, Bil: i + 1, Tarikh: x.tarikh, Aktiviti: x.aktiviti, Oleh: saya.nama, 'Dikemas Kini': masa })));
    padamBaris_('rancang', t, lama);
    return unitPenuh_(saya, u, t);
  });
}

/* ============================ Perjumpaan dan pertandingan ============================ */

const teksBlok_ = (x, n) => String(x == null ? '' : x).replace(/\r/g, '').split('\n').map(b => b.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, n);
const senaraiPendek_ = (x, n) => (Array.isArray(x) ? x : []).map(y => teks_(y).slice(0, 40)).filter((y, i, a) => y && a.indexOf(y) === i).slice(0, n);
const jamSah_ = x => { const s = teks_(x); if (s && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw new Error('Masa tidak sah.'); return s; };
function barisRekod_(jenis, id, tahun) {
  if (jenis !== 'jumpa' && jenis !== 'tanding') throw new Error('Jenis rekod tidak sah.');
  const r = baca_(jenis, tahun).filter(x => x.ID === String(id))[0];
  if (!r) throw new Error('Rekod tidak dijumpai. Muat semula halaman.');
  return r;
}
/** Rekod yang sudah disahkan dikunci: ia mesti dipulangkan dahulu sebelum boleh diubah atau dipadam. */
function bolehSunting_(r) { if (r && r.Status === 'sah') throw new Error('Rekod ini sudah disahkan. Ia perlu dipulangkan dahulu sebelum boleh diubah.'); }

/** d = {id?, unit, bil, tarikh, mula, tamat, tempat, aktiviti, anjuran, objektif, laporan, kbat, nilai, guru, tiada: [{i, s: 't' | 'b', c}], gambar: [{id} | {b64}]}. */
function simpanJumpa(d) {
  const saya = wajibKoku_();
  d = d || {};
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, d.unit), t = tahunKerja_(), lama = d.id ? barisRekod_('jumpa', d.id, t) : null, bil = Number(d.bil);
    if (lama && lama['Unit ID'] !== u.id) throw new Error('Rekod ini milik unit lain.');
    bolehSunting_(lama);
    const tarikh = tarikhTahun_(String(d.tarikh || ''), t, 'Tarikh perjumpaan'), aktiviti = teks_(d.aktiviti).slice(0, 200);
    if (tarikh > hariIni_()) throw new Error('Tarikh perjumpaan belum tiba.');
    if (!(bil >= 1 && bil <= 99 && bil % 1 === 0)) throw new Error('Bilangan perjumpaan tidak sah.');
    if (!aktiviti) throw new Error('Isi aktiviti perjumpaan.');
    if (baca_('jumpa', t).some(r => r['Unit ID'] === u.id && Number(r.Bil) === bil && (!lama || r.ID !== lama.ID))) throw new Error('Perjumpaan bil. ' + bil + ' sudah direkod bagi unit ini.');
    const mula = jamSah_(d.mula), tamat = jamSah_(d.tamat);
    if (mula && tamat && tamat <= mula) throw new Error('Masa tamat mesti selepas masa mula.');
    // Senarai ahli perjumpaan itu ditetapkan semasa rekod pertama disimpan: ahli yang masuk atau keluar kemudian tidak mengubah kehadiran lama
    const ahli = lama ? json_(lama.Ahli, []) : baca_('ahli', t).filter(r => r['Unit ID'] === u.id).map(r => { const a = ahliKlien_(r, true); return [a.m, a.n, a.k, a.j]; });
    if (!ahli.length) throw new Error('Unit ini belum ada ahli. Tambah ahli dahulu sebelum merekod kehadiran.');
    const st = {};
    (Array.isArray(d.tiada) ? d.tiada : []).forEach(x => { if (x && (x.s === 't' || x.s === 'b')) st[String(x.i)] = { s: x.s, c: x.s === 'b' ? teks_(x.c).slice(0, 80) : '' }; });
    const tiada = ahli.filter(a => st[a[0]]).map(a => ({ i: a[0], s: st[a[0]].s, c: st[a[0]].c })), hadir = ahli.filter(a => !st[a[0]]), masa = masaKini_();
    const gambar = simpanGambar_(d.gambar, lama ? json_(lama.Gambar, []) : [], () => folderUnit_(t, u, 'jumpa'), 'Perjumpaan ' + bil + ' ' + tarikh);
    const o = Object.assign(lama || { ID: idBaru_('J'), 'Masa Rekod': masa }, { 'Unit ID': u.id, Unit: u.n, Bil: bil, Tarikh: tarikh, 'Masa Mula': mula, 'Masa Tamat': tamat, Tempat: teks_(d.tempat).slice(0, 100),
      Aktiviti: aktiviti, Anjuran: teks_(d.anjuran).slice(0, 120), Objektif: teksBlok_(d.objektif, 1000), Laporan: teksBlok_(d.laporan, 2500), KBAT: JSON.stringify(senaraiPendek_(d.kbat, 6)),
      'Nilai Murni': JSON.stringify(senaraiPendek_(d.nilai, 8)), 'Guru Hadir': JSON.stringify(senaraiGuruSah_(d.guru)), 'Bil Ahli': ahli.length, 'Hadir L': hadir.filter(a => a[3] === 'L').length,
      'Hadir P': hadir.filter(a => a[3] === 'P').length, 'Tidak Hadir': tiada.filter(x => x.s === 't').length, Bersebab: tiada.filter(x => x.s === 'b').length, Ahli: JSON.stringify(ahli),
      Ketidakhadiran: JSON.stringify(tiada), Gambar: JSON.stringify(gambar) }, rekodDraf_(saya, masa));
    if (lama) tulisBaris_('jumpa', t, o); else tambahBaris_('jumpa', t, [o]);
    return { id: o.ID, unit: unitPenuh_(saya, u, t) };
  });
}
/** Sebarang suntingan mengembalikan rekod kepada draf dan membuang tanda semak / sah. */
function rekodDraf_(saya, masa) { return { Status: 'draf', 'Disediakan Oleh': saya.nama, 'Disemak Oleh': '', 'Disahkan Oleh': '', 'Catatan Semakan': '', 'Dikemas Kini': masa }; }

/** d = {id?, unit, n, p, tarikh, tamat, masa, tempat, anjuran, guru, belanja, sumber, objektif, capai, impak, isu, baik, rumah, peserta: [{m, a (acara), c (pencapaian)}], gambar}. */
function simpanTanding(d) {
  const saya = wajibKoku_();
  d = d || {};
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, d.unit), t = tahunKerja_(), lama = d.id ? barisRekod_('tanding', d.id, t) : null, nama = teks_(d.n).slice(0, 160), muridT = muridTahun_(t);
    bolehSunting_(lama);
    if (lama) wajibUnit_(saya, lama['Unit ID']);
    if (nama.length < 3) throw new Error('Isi nama pertandingan atau program.');
    if (!KO_PERINGKAT[d.p]) throw new Error('Pilih peringkat pertandingan.');
    const mula = tarikhTahun_(String(d.tarikh || ''), t, 'Tarikh pertandingan'), tamat = d.tamat ? tarikhTahun_(String(d.tamat), t, 'Tarikh tamat') : mula;
    if (tamat < mula) throw new Error('Tarikh tamat mesti selepas tarikh mula.');
    const lamaP = lama ? baca_('peserta', t).filter(r => r['Pertandingan ID'] === lama.ID) : [], petaLama = {}, ada = {};
    lamaP.forEach(r => { petaLama[r['Murid ID']] = r; });
    const peserta = [];
    (Array.isArray(d.peserta) ? d.peserta : []).forEach(x => {
      const id = String((x && x.m) || ''), m = muridT[id], l = petaLama[id], acara = teks_(x && x.a).slice(0, 80), kunci = id + '|' + kecil_(acara);
      if (!m && !l) throw new Error('Seorang peserta tiada dalam APDM. Muat semula halaman.');
      if (!KO_PENCAPAIAN[x.c]) throw new Error('Pilih pencapaian bagi setiap peserta.');
      if (ada[kunci]) throw new Error((m ? m.nama : l.Nama) + ' disenaraikan dua kali bagi acara yang sama.');
      ada[kunci] = 1;
      peserta.push({ 'Murid ID': id, Nama: m ? m.nama : l.Nama, Kelas: (l && l.Kelas) || m.kelas, Jantina: m ? m.j : l.Jantina, Rumah: (m && m.rumah) || (l && l.Rumah) || '', Acara: acara, Pencapaian: x.c });
    });
    if (!peserta.length) throw new Error('Pilih sekurang-kurangnya seorang murid.');
    if (peserta.length > KO_MAKS_PESERTA) throw new Error('Maksimum ' + KO_MAKS_PESERTA + ' penyertaan bagi satu rekod.');
    const unik = peserta.filter((x, i) => peserta.findIndex(y => y['Murid ID'] === x['Murid ID']) === i), masa = masaKini_();
    const gambar = simpanGambar_(d.gambar, lama ? json_(lama.Gambar, []) : [], () => folderUnit_(t, u, 'tanding'), nama.slice(0, 60) + ' ' + mula);
    const o = Object.assign(lama || { ID: idBaru_('T'), 'Masa Rekod': masa }, { 'Unit ID': u.id, Unit: u.n, Nama: nama, Peringkat: d.p, 'Tarikh Mula': mula, 'Tarikh Tamat': tamat, Masa: teks_(d.masa).slice(0, 60),
      Tempat: teks_(d.tempat).slice(0, 120), Anjuran: teks_(d.anjuran).slice(0, 120), 'Guru Pengiring': JSON.stringify(senaraiGuruSah_(d.guru)), Perbelanjaan: teks_(d.belanja).slice(0, 40), Sumber: teks_(d.sumber).slice(0, 80),
      Objektif: teksBlok_(d.objektif, 1000), Pencapaian: teksBlok_(d.capai, 600), Impak: teksBlok_(d.impak, 1000), Isu: teksBlok_(d.isu, 1000), Penambahbaikan: teksBlok_(d.baik, 1000), 'Kira Rumah': d.rumah ? 'Ya' : '', 'Bil Peserta': unik.length,
      'Bil L': unik.filter(x => x.Jantina === 'L').length, 'Bil P': unik.filter(x => x.Jantina === 'P').length, Gambar: JSON.stringify(gambar) }, rekodDraf_(saya, masa));
    if (lama) tulisBaris_('tanding', t, o); else tambahBaris_('tanding', t, [o]);
    tambahBaris_('peserta', t, peserta.map((x, i) => Object.assign({ ID: o.ID + '-' + (i + 1), 'Pertandingan ID': o.ID, Pertandingan: nama, 'Dikemas Kini': masa }, x)));
    padamBaris_('peserta', t, lamaP);
    return { id: o.ID, unit: unitPenuh_(saya, u, t) };
  });
}
function senaraiTanding(tahun) { wajibKoku_(); return baca_('tanding', tahunSah_(tahun)).map(tandingRingkas_).sort(ikutTarikh_); }

/** Butiran penuh satu rekod (untuk borang dan OPR); gambar sebagai data URL. */
function rekod(jenis, id, tahun) {
  const saya = wajibKoku_(), t = tahunSah_(tahun), r = barisRekod_(jenis, id, t);
  return rekodKlien_(saya, jenis, r, t, true);
}
function rekodKlien_(saya, jenis, r, tahun, penuh) {
  const u = unit_().filter(x => x.id === r['Unit ID'])[0] || { id: r['Unit ID'], k: '', n: r.Unit }, semasa = bolehTulis_(tahun), sah = r.Status === 'sah';
  const semak = saya.penyelaras.indexOf(u.k) >= 0, menunggu = r.Status === 'hantar' || r.Status === 'semak', edit = semasa && bolehUnit_(saya, u.id, tahun);
  const out = { jenis, id: r.ID, unit: u.id, un: r.Unit, k: u.k, tahun, st: r.Status, sedia: r['Disediakan Oleh'], semak: r['Disemak Oleh'], sah: r['Disahkan Oleh'], catatan: r['Catatan Semakan'], anjuran: r.Anjuran, tempat: r.Tempat, objektif: r.Objektif,
    boleh: { ubah: edit && !sah, padam: edit && !sah, hantar: edit && (r.Status === 'draf' || r.Status === 'pulang'), semak: semasa && semak && r.Status === 'hantar', sah: semasa && saya.pengesah && menunggu,
      pulang: semasa && ((menunggu && (semak || saya.pengesah)) || (sah && saya.pengesah)) } };
  if (jenis === 'jumpa') Object.assign(out, { bil: Number(r.Bil), tarikh: r.Tarikh, mula: r['Masa Mula'], tamat: r['Masa Tamat'], aktiviti: r.Aktiviti, laporan: r.Laporan, kbat: json_(r.KBAT, []), nilai: json_(r['Nilai Murni'], []), guru: json_(r['Guru Hadir'], []),
    ahli: json_(r.Ahli, []), tiada: json_(r.Ketidakhadiran, []), hL: Number(r['Hadir L']) || 0, hP: Number(r['Hadir P']) || 0 });
  else Object.assign(out, { n: r.Nama, p: r.Peringkat, tarikh: r['Tarikh Mula'], tamat: r['Tarikh Tamat'], masa: r.Masa, guru: json_(r['Guru Pengiring'], []), belanja: r.Perbelanjaan, sumber: r.Sumber, capai: r.Pencapaian, impak: r.Impak, isu: r.Isu, baik: r.Penambahbaikan,
    rumah: r['Kira Rumah'] === 'Ya', bL: Number(r['Bil L']) || 0, bP: Number(r['Bil P']) || 0,
    peserta: baca_('peserta', tahun).filter(x => x['Pertandingan ID'] === r.ID).map(x => ({ m: x['Murid ID'], n: x.Nama, k: x.Kelas, j: x.Jantina, r: x.Rumah, a: x.Acara, c: x.Pencapaian })) });
  if (penuh) out.gambar = json_(r.Gambar, []).map(g => ({ id: g, url: dataGambar_(g) }));
  return out;
}
function padamRekod(jenis, id) {
  const saya = wajibKoku_();
  return denganKunci_(() => {
    const t = tahunKerja_(), r = barisRekod_(jenis, id, t), u = wajibUnit_(saya, r['Unit ID']);
    bolehSunting_(r);
    if (jenis === 'tanding') padamBaris_('peserta', t, baca_('peserta', t).filter(x => x['Pertandingan ID'] === r.ID));
    padamBaris_(jenis, t, [r]);
    return unitPenuh_(saya, u, t);
  });
}

/* ============================ Semakan OPR: draf → hantar → (semak penyelaras) → sah ============================
 * Penyelaras boleh menyemak dahulu, tetapi pengesah boleh mengesahkan terus rekod yang dihantar (keputusan pengguna, Dis 2026). */
function tindakan(jenis, id, aksi, catatan) {
  const saya = wajibKoku_();
  return denganKunci_(() => {
    const t = tahunKerja_(), r = barisRekod_(jenis, id, t), b = rekodKlien_(saya, jenis, r, t, false).boleh, c = teks_(catatan).slice(0, 300);
    if (['hantar', 'semak', 'sah', 'pulang'].indexOf(aksi) < 0) throw new Error('Tindakan tidak sah.');
    if (!b[aksi]) throw new Error('AKSES_DITOLAK: Tindakan ini tidak dibenarkan bagi rekod ini. Muat semula halaman untuk melihat statusnya.');
    if (aksi === 'pulang' && !c) throw new Error('Nyatakan sebab rekod dipulangkan.');
    const o = { Status: aksi, 'Dikemas Kini': masaKini_(), 'Catatan Semakan': aksi === 'pulang' ? c : '' };
    if (aksi === 'semak') o['Disemak Oleh'] = saya.nama;
    if (aksi === 'sah') o['Disahkan Oleh'] = saya.nama;
    if (aksi === 'pulang' || aksi === 'hantar') { o['Disemak Oleh'] = ''; o['Disahkan Oleh'] = ''; }
    tulisBaris_(jenis, t, Object.assign(r, o));
    return rekodKlien_(saya, jenis, r, t, true);
  });
}
/** Simpan PDF OPR (dijana dalam pelayar) ke folder Drive unit; PDF lama rekod itu diganti. */
function simpanPdf(jenis, id, b64) {
  const saya = wajibKoku_(), bait = baitB64_(b64, KO_MAKS_PDF_B64, 'PDF');
  if (hex_(bait.slice(0, 4)) !== '25504446') throw new Error('Fail bukan PDF.');
  return denganKunci_(() => {
    const t = tahunKerja_(), r = barisRekod_(jenis, id, t), u = unitSah_(r['Unit ID']);
    if (!bolehUnit_(saya, u.id, t) && !saya.pengesah && saya.penyelaras.indexOf(u.k) < 0) throw new Error('AKSES_DITOLAK: Anda tidak boleh menyimpan OPR unit ini.');
    const nama = ('OPR ' + (jenis === 'jumpa' ? 'Perjumpaan ' + r.Bil + ' ' + u.n + ' ' + r.Tarikh : r.Nama + ' ' + r['Tarikh Mula'])).replace(/[\\/:*?"<>|]/g, '-').slice(0, 140) + '.pdf';
    const f = folderUnit_(t, u, jenis).createFile(Utilities.newBlob(bait, 'application/pdf', nama)), lama = r.PDF;
    tulisBaris_(jenis, t, Object.assign(r, { PDF: f.getId() }));
    buangFail_(lama);
    return { ok: true, nama };
  });
}
function menungguSaya_(saya, tahun) {
  if (!saya.pengesah && !saya.penyelaras.length) return [];
  const komp = {}, out = [];
  unit_().forEach(u => { komp[u.id] = u.k; });
  ['jumpa', 'tanding'].forEach(j => baca_(j, tahun).forEach(r => {
    if ((r.Status === 'hantar' && (saya.pengesah || saya.penyelaras.indexOf(komp[r['Unit ID']]) >= 0)) || (r.Status === 'semak' && saya.pengesah)) out.push(Object.assign({ jenis: j }, j === 'jumpa' ? jumpaRingkas_(r) : tandingRingkas_(r)));
  }));
  return out.sort((a, b) => -ikutTarikh_(a, b));
}
function menunggu() { const saya = wajibKoku_(), n = tahunMinta_(); return bolehTulis_(n) ? menungguSaya_(saya, n) : []; }

/* ============================ Profil unit: visi, misi, logo dan perlembagaan ============================
 * Satu baris bagi setiap unit (tab Profil, ID = ID unit); kekal merentas tahun. Fail dalam folder "Profil unit" / komponen / unit. */
const KO_FAIL_JENIS = { '25504446': ['pdf', 'application/pdf'], '504b0304': ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], d0cf11e0: ['doc', 'application/msword'] };

function barisProfil_(u) { return baca_('profil').filter(r => r.ID === u.id)[0] || null; }
function folderProfil_(u) { return ['Profil unit', KO_KOMPONEN[u.k], u.n].reduce(subFolder_, folderAkar_()); }
function profilKlien_(saya, u) {
  const r = barisProfil_(u) || {};
  return { unit: u.id, visi: r.Visi || '', misi: r.Misi || '', logo: r.Logo ? dataGambar_(r.Logo) : '', boleh: bolehTulis_(tahunMinta_()) && bolehUnit_(saya, u.id, tahunMinta_()),
    fail: r.Perlembagaan ? { nama: r['Perlembagaan Nama'], jenis: r['Perlembagaan Jenis'], masa: r['Perlembagaan Masa'], oleh: r['Perlembagaan Oleh'] } : null };
}
function profil(idUnit) { const saya = wajibKoku_(); return profilKlien_(saya, unitSah_(idUnit)); }
function tulisProfil_(saya, u, o) {
  const lama = barisProfil_(u), b = Object.assign(lama || { ID: u.id }, { Unit: u.n, Oleh: saya.nama, 'Dikemas Kini': masaKini_() }, o);
  if (lama) tulisBaris_('profil', '', b); else tambahBaris_('profil', '', [b]);
}
/** d = {visi, misi, logo?}: logo tiada = kekalkan, '' = buang, base64 = ganti. */
function simpanProfil(idUnit, d) {
  const saya = wajibKoku_();
  d = d || {};
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, idUnit), lama = (barisProfil_(u) || {}).Logo || '', o = { Visi: teksBlok_(d.visi, 1500), Misi: teksBlok_(d.misi, 3000) };
    if (typeof d.logo === 'string') o.Logo = simpanGambar_(d.logo ? [{ b64: d.logo }] : [], lama ? [lama] : [], () => folderProfil_(u), 'Logo ' + u.n)[0] || '';
    tulisProfil_(saya, u, o);
    return profilKlien_(saya, u);
  });
}
/** Muat naik (ganti) atau buang (b64 kosong) fail perlembagaan: PDF atau Word. */
function simpanPerlembagaan(idUnit, nama, b64) {
  const saya = wajibKoku_(), bait = b64 ? baitB64_(b64, KO_MAKS_PDF_B64, 'Fail') : null, jenis = bait ? KO_FAIL_JENIS[hex_(bait.slice(0, 4))] : null;
  if (bait && !jenis) throw new Error('Perlembagaan mesti fail PDF atau Word.');
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, idUnit), lama = (barisProfil_(u) || {}).Perlembagaan;
    const n = bait ? (teks_(nama).replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[\\/:*?"<>|]/g, '-').slice(0, 100) || 'Perlembagaan ' + u.n) + '.' + jenis[0] : '';
    const id = bait ? folderProfil_(u).createFile(Utilities.newBlob(bait, jenis[1], n)).getId() : '';
    tulisProfil_(saya, u, { Perlembagaan: id, 'Perlembagaan Nama': n, 'Perlembagaan Jenis': bait ? jenis[0] : '', 'Perlembagaan Masa': bait ? masaKini_() : '', 'Perlembagaan Oleh': bait ? saya.nama : '' });
    buangFail_(lama);
    return profilKlien_(saya, u);
  });
}
function failPerlembagaan(idUnit) {
  wajibKoku_();
  const r = barisProfil_(unitSah_(idUnit));
  if (!r || !r.Perlembagaan) throw new Error('Perlembagaan unit ini belum dimuat naik.');
  let b;
  try { b = DriveApp.getFileById(r.Perlembagaan).getBlob(); } catch (e) { throw new Error('Fail perlembagaan tidak dijumpai dalam Google Drive. Muat naik semula.'); }
  return { nama: r['Perlembagaan Nama'], jenis: r['Perlembagaan Jenis'], b64: Utilities.base64Encode(b.getBytes()) };
}

/* ============================ Laporan tahunan unit ============================
 * Dijana daripada perjumpaan dan pertandingan yang sudah dihantar. Tab Laporan menyimpan HANYA teks yang diubah oleh guru; medan kosong =
 * teks automatik (dibina oleh antara muka), supaya laporan sentiasa mengikut rekod terkini. */
const KO_LAPORAN = { pencapaian: 'Pencapaian', impak: 'Impak', kekuatan: 'Kekuatan', cabaran: 'Cabaran', cadangan: 'Cadangan' };

function laporanKlien_(saya, u, tahun) {
  const milik = r => r['Unit ID'] === u.id, kira = r => DIKIRA_.indexOf(r.Status) >= 0, naik = (a, b) => -ikutTarikh_(a, b);
  const jS = baca_('jumpa', tahun).filter(milik), tS = baca_('tanding', tahun).filter(milik), j = jS.filter(kira), t = tS.filter(kira), r = baca_('laporan', tahun).filter(milik)[0] || {}, capai = {};
  baca_('peserta', tahun).forEach(p => { const x = capai[p['Pertandingan ID']] = capai[p['Pertandingan ID']] || {}, k = x[p.Pencapaian] = x[p.Pencapaian] || {}; k[p['Murid ID']] = 1; });
  const himpun = l => { const n = {}; j.forEach(x => json_(x[l], []).forEach(k => { n[k] = (n[k] || 0) + 1; })); return Object.keys(n).sort((a, b) => n[b] - n[a]); };
  const simpan = { ketua: r.Ketua || '', tarikh: r.Tarikh || '', catatan: json_(r.Catatan, {}), masa: r['Dikemas Kini'] || '', oleh: r.Oleh || '' };
  Object.keys(KO_LAPORAN).forEach(k => { simpan[k] = r[KO_LAPORAN[k]] || ''; });
  return { unit: u.id, un: u.n, k: u.k, tahun, penasihat: penasihat_(tahun)[u.id] || [], ahli: baca_('ahli', tahun).filter(milik).length, dirancang: baca_('rancang', tahun).filter(milik).length || tetapan_().sasaran,
    boleh: bolehTulis_(tahun) && bolehUnit_(saya, u.id, tahun), draf: jS.length + tS.length - j.length - t.length, nilai: himpun('Nilai Murni'), kbat: himpun('KBAT'),
    jumpa: j.map(jumpaRingkas_).sort(naik),
    tanding: t.map(x => { const c = capai[x.ID] || {}, n = {}; Object.keys(c).forEach(k => { n[k] = Object.keys(c[k]).length; }); return Object.assign(tandingRingkas_(x), { impak: x.Impak, isu: x.Isu, baik: x.Penambahbaikan, c: n }); }).sort(naik),
    logo: ((barisProfil_(u) || {}).Logo && dataGambar_(barisProfil_(u).Logo)) || '', simpan };
}
function laporan(idUnit, tahun) { const saya = wajibKoku_(); return laporanKlien_(saya, unitSah_(idUnit), tahunSah_(tahun)); }
/** d = {pencapaian, impak, kekuatan, cabaran, cadangan ('' = teks automatik), catatan: {id rekod: teks}, ketua, tarikh}. */
function simpanLaporan(idUnit, d) {
  const saya = wajibKoku_();
  d = d || {};
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, idUnit), t = tahunKerja_(), lama = baca_('laporan', t).filter(r => r['Unit ID'] === u.id)[0], rekodS = {}, catatan = {}, c = d.catatan || {};
    if (d.tarikh && !tarikhSah_(d.tarikh)) throw new Error('Tarikh laporan tidak sah.');
    ['jumpa', 'tanding'].forEach(j => baca_(j, t).forEach(r => { if (r['Unit ID'] === u.id) rekodS[r.ID] = 1; }));
    Object.keys(c).forEach(k => { const x = teks_(c[k]).slice(0, 200); if (rekodS[k] && x) catatan[k] = x; });
    const o = Object.assign(lama || { ID: idBaru_('L') }, { 'Unit ID': u.id, Unit: u.n, Catatan: JSON.stringify(catatan), Ketua: dalamNama_(penasihat_(t)[u.id], d.ketua) ? teks_(d.ketua) : '', Tarikh: d.tarikh || '', Oleh: saya.nama, 'Dikemas Kini': masaKini_() });
    Object.keys(KO_LAPORAN).forEach(k => { o[KO_LAPORAN[k]] = teksBlok_(d[k], 3000); });
    if (lama) tulisBaris_('laporan', t, o); else tambahBaris_('laporan', t, [o]);
    return laporanKlien_(saya, u, t);
  });
}
/** Simpan PDF laporan tahunan ke folder Drive unit; PDF lama diganti. */
function simpanPdfLaporan(idUnit, b64) {
  const saya = wajibKoku_(), bait = baitB64_(b64, KO_MAKS_PDF_B64, 'PDF');
  if (hex_(bait.slice(0, 4)) !== '25504446') throw new Error('Fail bukan PDF.');
  return denganKunci_(() => {
    const u = wajibUnit_(saya, idUnit), t = tahunKerja_(), r = baca_('laporan', t).filter(x => x['Unit ID'] === u.id)[0], nama = ('Laporan tahunan ' + u.n + ' ' + t).replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
    if (!r) throw new Error('Simpan laporan dahulu.');
    const f = folderUnit_(t, u, 'laporan').createFile(Utilities.newBlob(bait, 'application/pdf', nama)), lama = r.PDF;
    tulisBaris_('laporan', t, Object.assign(r, { PDF: f.getId() }));
    buangFail_(lama);
    return { ok: true, nama };
  });
}

/* ============================ Pemantauan unit ============================
 * Status pengisian setiap unit bagi tahun yang dibuka, untuk penyelaras, PK dan pengurus (semua guru boleh melihatnya; permintaan pengguna, 30 Dis 2026).
 * Bilangan dan ya / tidak sahaja: JANGAN masukkan nama murid. Antara muka (PERKARA) menentukan apa yang dikira lengkap. */
const KO_JAWATAN_UTAMA = [['Pengerusi', 'Ketua'], ['Setiausaha'], ['Bendahari']];
function pantau(tahun) {
  wajibKoku_();
  const th = tahunSah_(tahun), hari = hariIni_(), ps = penasihat_(th), g = guru_(), aktif = g.nama.filter(n => !tps_(n)), profilS = {};
  const kumpul = j => { const o = {}; baca_(j, th).forEach(r => { (o[r['Unit ID']] = o[r['Unit ID']] || []).push(r); }); return o; };
  const ahli = kumpul('ahli'), rancang = kumpul('rancang'), jumpa = kumpul('jumpa'), tanding = kumpul('tanding'), lap = kumpul('laporan'), nilai = kumpul('nilai');
  baca_('profil').forEach(r => { profilS[r.ID] = r; });
  return { tahun: th, sasaran: tetapan_().sasaran, unit: unit_().map(u => {
    const a = ahli[u.id] || [], rc = rancang[u.id] || [], j = jumpa[u.id] || [], t = tanding[u.id] || [], l = (lap[u.id] || [])[0], p = profilS[u.id] || {}, rekodS = j.concat(t), jw = {}, st = {}, guru = ps[u.id] || [];
    a.forEach(r => { jw[jawatanAsas_(r.Jawatan)] = 1; });
    KO_STATUS.forEach(s => { st[s] = rekodS.filter(r => r.Status === s).length; });
    let bil = 0, hadir = 0;
    j.forEach(r => { const x = jumpaRingkas_(r); bil += x.ahli; hadir += x.hadir; });
    return { id: u.id, k: u.k, n: u.n, guru, guruLama: g.ralat ? [] : guru.filter(n => !dalamNama_(aktif, n)), ahli: a.length, dinilai: (nilai[u.id] || []).filter(r => a.some(x => x['Murid ID'] === r['Murid ID'])).length, tiadaJawatan: KO_JAWATAN_UTAMA.filter(s => !s.some(x => jw[x])).map(s => s[0]),
      rancang: rc.length, jumpa: j.length, lewat: rc.filter(r => r.Tarikh && r.Tarikh < hari && !j.some(x => Number(x.Bil) === Number(r.Bil) || x.Tarikh === r.Tarikh)).length, hadir: bil ? Math.round(hadir / bil * 100) : null,
      opr: st, tanpaPdf: rekodS.filter(r => DIKIRA_.indexOf(r.Status) >= 0 && !r.PDF).length, tanding: t.length, laporan: l ? (l.PDF ? 2 : 1) : 0, visi: !!p.Visi, misi: !!p.Misi, logo: !!p.Logo, perlembagaan: !!p.Perlembagaan,
      kemas: a.concat(rc, rekodS, l ? [l] : [], profilS[u.id] ? [p] : []).reduce((m, r) => (r['Dikemas Kini'] > m ? r['Dikemas Kini'] : m), '') };
  }) };
}

/* ============================ Murid belum berunit ============================ */

/**
 * Murid semasa yang belum ada unit bagi sekurang-kurangnya satu komponen. murid = [[id, nama, kelas, jantina, kelab, uniform, sukan]] ('' = tiada unit);
 * kelas = [[kelas, bilangan semua murid]]. Tidak disenaraikan: tiada dalam APDM, bertanda TPS, atau kelas tanpa nombor tingkatan (tamat Tingkatan 5);
 * `keluar` = bilangan ahli antara mereka.
 */
function belumUnit(tahun) {
  wajibKoku_();
  const th = tahunSah_(tahun), a = apdm_(), semua = muridTahun_(th), komp = {}, ada = {}, kod = Object.keys(KO_KOMPONEN), kelas = {}, murid = [];
  let keluar = 0;
  unit_().forEach(u => { komp[u.id] = u; });
  baca_('ahli', th).forEach(r => { const u = komp[r['Unit ID']], id = r['Murid ID']; if (u) (ada[id] = ada[id] || {})[u.k] = u.n; });
  Object.values(semua).forEach(m => {
    const kini = a.ikutId[m.id], x = ada[m.id] || {};
    if (!muridAktif_(kini, m)) { if (ada[m.id]) keluar++; return; }
    kelas[m.kelas] = (kelas[m.kelas] || 0) + 1;
    if (!kod.every(k => x[k])) murid.push([m.id, m.nama, m.kelas, m.j].concat(kod.map(k => x[k] || '')));
  });
  murid.sort((x, y) => (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : x[1] < y[1] ? -1 : 1));
  return { tahun: th, keluar, kelas: Object.keys(kelas).sort().map(k => [k, kelas[k]]), murid };
}

/* ============================ Pengurusan kokurikulum: dokumen ============================
 * Pusat dokumen peringkat sekolah (bukan unit). Senarai dokumen teras disesuaikan daripada Instrumen Pemantauan Kokurikulum, Modul Pengurusan Sukan, Kokurikulum
 * dan Aktiviti Pendidikan Luar, JPN Pulau Pinang (Pengurusan Fail Kokurikulum; Pelaksanaan 14 Program Utama). `teras` = dikira dalam semakan fail.
 * Kategori `kekal` (pekeliling, templat) tidak bertahun: dipaparkan dalam semua tahun. Fail dalam folder "Pengurusan Kokurikulum" / tahun / kategori. */
const KO_DOK = {
  jk: { nama: 'Jawatankuasa kokurikulum', jenis: ['Carta organisasi', 'Surat pelantikan', 'Notis mesyuarat', 'Minit mesyuarat', 'Takwim kokurikulum'], teras: 5 },
  rancang: { nama: 'Perancangan dan kewangan', jenis: ['Perancangan strategik', 'Belanjawan dan perbelanjaan', 'Pelan operasi'], teras: 2 },
  program: { nama: 'Program dan kertas kerja', jenis: ['Kertas kerja', 'Laporan program', 'Minit mesyuarat pengelolaan', 'Kebenaran dan keselamatan'], teras: 2 },
  pantau: { nama: 'Pemantauan dan PAJSK', jenis: ['Rekod pemantauan', 'Analisis PAJSK', 'Laporan tahunan kokurikulum'], teras: 3 },
  pekeliling: { nama: 'Pekeliling dan garis panduan', jenis: ['Surat pekeliling', 'Surat siaran', 'Garis panduan', 'Akta dan peraturan'], teras: 1, kekal: true },
  templat: { nama: 'Templat dan borang', jenis: ['Borang', 'Templat surat', 'Templat kertas kerja', 'Templat laporan'], teras: 0, kekal: true }
};
const KO_DOK_LAIN = 'Lain-lain';
/** Jenis fail dikenali daripada bait pertama; fail Office moden (zip) dan lama dibezakan dengan sambungan namanya. {sambungan: [bait, MIME]} */
const KO_DOK_FAIL = { pdf: ['25504446', 'application/pdf'], jpg: ['ffd8ff', 'image/jpeg'], png: ['89504e47', 'image/png'],
  docx: ['504b0304', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], xlsx: ['504b0304', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  pptx: ['504b0304', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'], doc: ['d0cf11e0', 'application/msword'], xls: ['d0cf11e0', 'application/vnd.ms-excel'], ppt: ['d0cf11e0', 'application/vnd.ms-powerpoint'] };

/** Memuat naik dan melihat dokumen terhad: admin, pengurus, pengesah (PK Kokurikulum) dan penyelaras. */
const bolehDok_ = saya => saya.urus || saya.pengesah || saya.penyelaras.length > 0;
/** Mengubah dan membuang: pengurus atau pengesah; penyelaras hanya dokumen yang dimuat naiknya sendiri. */
const bolehUbahDok_ = (saya, r) => saya.urus || saya.pengesah || (bolehDok_(saya) && samaNama_(r.Oleh, saya.nama));
function wajibDok_() {
  const saya = wajibKoku_();
  if (!bolehDok_(saya)) throw new Error('AKSES_DITOLAK: Hanya admin, pengurus kokurikulum, pengesah atau penyelaras boleh mengurus dokumen.');
  return saya;
}
function barisDok_(id) {
  const r = baca_('dokumen').filter(x => x.ID === String(id))[0];
  if (!r) throw new Error('Dokumen tidak dijumpai. Muat semula halaman.');
  return r;
}
function dokumenKlien_(saya, th) {
  const lihat = bolehDok_(saya), tulis = bolehTulis_(th);
  return { tahun: th, urus: lihat, boleh: lihat && tulis, kategori: Object.keys(KO_DOK).map(k => Object.assign({ id: k }, KO_DOK[k])),
    dokumen: baca_('dokumen').filter(r => KO_DOK[r.Kategori] && (KO_DOK[r.Kategori].kekal || r.Tahun === '' + th) && (lihat || r.Terhad !== 'Ya')).map(r => ({ id: r.ID, k: r.Kategori, j: r.Jenis, t: r.Tajuk, tarikh: r.Tarikh, c: r.Catatan,
      terhad: r.Terhad === 'Ya', fail: r.Fail ? { nama: r['Nama Fail'], jenis: r['Jenis Fail'], saiz: Number(r.Saiz) || 0 } : null, pautan: r.Pautan, oleh: r.Oleh, masa: r['Dikemas Kini'], ubah: tulis && bolehUbahDok_(saya, r) }))
      .sort((a, b) => (a.tarikh < b.tarikh ? 1 : a.tarikh > b.tarikh ? -1 : a.id < b.id ? 1 : -1)) };
}
function dokumen(tahun) { const saya = wajibKoku_(); return dokumenKlien_(saya, tahunSah_(tahun)); }
function failDok_(nama, b64) {
  const bait = baitB64_(b64, KO_MAKS_PDF_B64, 'Fail'), h = hex_(bait.slice(0, 4)), sam = (/\.([A-Za-z0-9]{1,5})$/.exec(teks_(nama)) || [])[1] || '', s = kecil_(sam) === 'jpeg' ? 'jpg' : kecil_(sam);
  if (!KO_DOK_FAIL[s] || h.indexOf(KO_DOK_FAIL[s][0]) !== 0) throw new Error('Fail mesti PDF, Word, Excel, PowerPoint, JPG atau PNG.');
  return { bait, s, nama: (teks_(nama).replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[\\/:*?"<>|]/g, '-').slice(0, 100) || 'Dokumen') + '.' + s };
}
/** d = {id?, k, j, t, tarikh, c, terhad, nama + b64 (fail) | pautan}. Tiada fail baharu dan tiada pautan = kekalkan yang lama. */
function simpanDokumen(d) {
  const saya = wajibDok_();
  d = d || {};
  const kat = Object.prototype.hasOwnProperty.call(KO_DOK, d.k) ? KO_DOK[d.k] : null, tajuk = teks_(d.t).slice(0, 160), pautan = teks_(d.pautan), fail = d.b64 ? failDok_(d.nama, d.b64) : null;
  if (!kat) throw new Error('Pilih kategori dokumen.');
  if (kat.jenis.concat(KO_DOK_LAIN).indexOf(d.j) < 0) throw new Error('Pilih jenis dokumen.');
  if (tajuk.length < 3) throw new Error('Isi tajuk dokumen.');
  if (d.tarikh && !tarikhSah_(d.tarikh)) throw new Error('Tarikh dokumen tidak sah.');
  if (pautan && (pautan.length > 600 || !/^https:\/\/[^\s"'<>\\]+$/i.test(pautan))) throw new Error('Pautan mesti bermula dengan https://');
  return denganKunci_(() => {
    buku_(true);
    const th = tahunKerja_(), lama = d.id ? barisDok_(d.id) : null;
    if (lama && !bolehUbahDok_(saya, lama)) throw new Error('AKSES_DITOLAK: Penyelaras hanya boleh mengubah dokumen yang dimuat naiknya sendiri.');
    if (lama && !KO_DOK[lama.Kategori].kekal && lama.Tahun !== '' + th) throw new Error('Dokumen ini milik tahun ' + lama.Tahun + '. Buka tahun itu dahulu.');
    if (!fail && !pautan && !(lama && (lama.Fail || lama.Pautan))) throw new Error('Pilih fail atau isi pautan.');
    const masa = masaKini_(), o = Object.assign(lama || { ID: idBaru_('D'), 'Masa Rekod': masa, Oleh: saya.nama }, { Tahun: kat.kekal ? '' : th, Kategori: d.k, Jenis: d.j, Tajuk: tajuk, Tarikh: d.tarikh || hariIni_(), Catatan: teks_(d.c).slice(0, 300),
      Terhad: d.terhad ? 'Ya' : '', 'Dikemas Kini': masa }), buang = lama && (fail || pautan) ? lama.Fail : '';
    if (fail) {
      const folder = ['Pengurusan Kokurikulum', kat.kekal ? 'Rujukan' : '' + th, kat.nama].reduce(subFolder_, folderAkar_());
      Object.assign(o, { Fail: folder.createFile(Utilities.newBlob(fail.bait, KO_DOK_FAIL[fail.s][1], fail.nama)).getId(), 'Nama Fail': fail.nama, 'Jenis Fail': fail.s, Saiz: fail.bait.length, Pautan: '' });
    } else if (pautan) Object.assign(o, { Fail: '', 'Nama Fail': '', 'Jenis Fail': '', Saiz: '', Pautan: pautan });
    if (lama) tulisBaris_('dokumen', '', o); else tambahBaris_('dokumen', '', [o]);
    buangFail_(buang);
    return dokumenKlien_(saya, th);
  });
}
function padamDokumen(id) {
  const saya = wajibDok_();
  return denganKunci_(() => {
    const th = tahunKerja_(), r = barisDok_(id);
    if (!bolehUbahDok_(saya, r)) throw new Error('AKSES_DITOLAK: Penyelaras hanya boleh membuang dokumen yang dimuat naiknya sendiri.');
    if (!KO_DOK[r.Kategori].kekal && r.Tahun !== '' + th) throw new Error('Dokumen ini milik tahun ' + r.Tahun + '. Buka tahun itu dahulu.');
    padamBaris_('dokumen', '', [r]);
    buangFail_(r.Fail);
    return dokumenKlien_(saya, th);
  });
}
function failDokumen(id) {
  const saya = wajibKoku_(), r = barisDok_(id);
  if (r.Terhad === 'Ya' && !bolehDok_(saya)) throw new Error('AKSES_DITOLAK: Dokumen ini terhad kepada pengurusan kokurikulum.');
  if (!r.Fail) throw new Error('Dokumen ini ialah pautan, bukan fail.');
  let b;
  try { b = DriveApp.getFileById(r.Fail).getBlob(); } catch (e) { throw new Error('Fail tidak dijumpai dalam Google Drive. Muat naik semula.'); }
  return { nama: r['Nama Fail'], jenis: r['Jenis Fail'], mime: (KO_DOK_FAIL[r['Jenis Fail']] || [])[1] || 'application/octet-stream', b64: Utilities.base64Encode(b.getBytes()) };
}

/* ============================ Sukan Untuk Semua ============================
 * Asas: Buku Panduan Pelaksanaan Dasar 1Murid 1Sukan (KPM, 2011): setiap murid menyertai sekurang-kurangnya satu sukan, tumpuan kepada murid yang kurang aktif, penilaian
 * berasaskan kehadiran dan penyertaan, dan laporan keseluruhan tahunan. `teras` = program yang disemak dalam jubin ini (merentas desa, sukantara, antara rumah / kelas, balapan dan padang).
 * Penyertaan direkod SEKALI bagi setiap kelas dalam setiap program: lajur Murid = ID murid yang menyertai, lajur Kelas = kelas yang sudah direkod (termasuk yang tiada seorang pun menyertai).
 * TIDAK memberi markah rumah, slip atau PAJSK: pertandingan yang memberi markah tetap direkod dalam Pertandingan. */
const KO_SUS = { desa: 'Merentas desa', tara: 'Sukantara', rumah: 'Sukan antara rumah', kelas: 'Sukan antara kelas / tingkatan', balapan: 'Kejohanan balapan dan padang', dorm: 'Sukan antara dorm',
  cergas: 'Senamrobik dan kecergasan', rakyat: 'Sukan rakyat dan permainan tradisional', rekreasi: 'Rekreasi dan cabaran', negara: 'Hari Sukan Negara', lain: 'Lain-lain' };
const KO_SUS_TERAS = [['desa'], ['tara'], ['rumah', 'kelas'], ['balapan']];

/** Murid yang dikira bagi statistik sekolah: masih dalam APDM, tidak pindah (TPS) dan kelasnya bernombor tingkatan. */
const muridAktif_ = (kini, m) => !!kini && !tps_(kini.kelas) && !tps_(m.kelas) && /^(\d|P )/.test(m.kelas);
const bolehSus_ = saya => saya.urus || saya.penyelaras.indexOf('sukan') >= 0;
const bolehRekodSus_ = (saya, r) => bolehSus_(saya) || dalamNama_(json_(r.Guru, []), saya.nama);
const muridSus_ = r => String(r.Murid || '').split(' ').filter(Boolean);
function barisSus_(id, tahun) {
  const r = baca_('sus', tahun).filter(x => x.ID === String(id))[0];
  if (!r) throw new Error('Program tidak dijumpai. Muat semula halaman.');
  return r;
}
function wajibRekodSus_(saya, r) { if (!bolehRekodSus_(saya, r)) throw new Error('AKSES_DITOLAK: Hanya guru bertugas program ini, penyelaras sukan, pengurus kokurikulum atau admin boleh merekodnya.'); }
function susRingkas_(saya, r, tahun) {
  return { id: r.ID, n: r.Nama, j: r.Jenis, tarikh: r.Tarikh, masa: r.Masa, tempat: r.Tempat, sasaran: json_(r.Sasaran, []), guru: json_(r.Guru, []), bil: Number(r['Bil Murid']) || 0, kelas: json_(r.Kelas, []), boleh: bolehTulis_(tahun) && bolehRekodSus_(saya, r) };
}
/** Halaman utama: program, penyertaan setiap kelas dan murid yang belum menyertai mana-mana program tahun itu. Tiada No. KP. */
function susKlien_(saya, th) {
  const a = apdm_(), semua = muridTahun_(th), kira = {}, kelas = {}, j = { L: [0, 0], P: [0, 0] }, belum = [], rekod = baca_('sus', th);
  rekod.forEach(r => muridSus_(r).forEach(id => { kira[id] = (kira[id] || 0) + 1; }));
  Object.values(semua).forEach(m => {
    if (!muridAktif_(a.ikutId[m.id], m)) return;
    const x = (kelas[m.kelas] = kelas[m.kelas] || [0, 0, 0]), n = kira[m.id] || 0;
    x[0]++; x[2] += n; if (j[m.j]) j[m.j][0]++;
    if (n) { x[1]++; if (j[m.j]) j[m.j][1]++; } else belum.push([m.id, m.nama, m.kelas, m.j]);
  });
  belum.sort((x, y) => (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : x[1] < y[1] ? -1 : 1));
  return { tahun: th, hariIni: hariIni_(), boleh: bolehTulis_(th) && bolehSus_(saya), jenis: KO_SUS, teras: KO_SUS_TERAS, program: rekod.map(r => susRingkas_(saya, r, th)).sort(ikutTarikh_),
    kelas: Object.keys(kelas).sort().map(k => [k].concat(kelas[k])), jantina: j, belum };
}
function sus(tahun) { const saya = wajibKoku_(); return susKlien_(saya, tahunSah_(tahun)); }
function susPenuh_(saya, r, th) {
  return Object.assign(susRingkas_(saya, r, th), { tahun: th, urus: bolehTulis_(th) && bolehSus_(saya), laporan: r.Laporan, murid: muridSus_(r), oleh: r.Oleh, gambar: json_(r.Gambar, []).map(g => ({ id: g, url: dataGambar_(g) })) });
}
function susProgram(id, tahun) { const saya = wajibKoku_(), th = tahunSah_(tahun); return susPenuh_(saya, barisSus_(id, th), th); }
/** d = {id?, n, j, tarikh, masa, tempat, sasaran: ['1'…'6'] (kosong = semua murid), guru, laporan, gambar}. Tarikh akan datang = program yang dirancang. */
function simpanSus(d) {
  const saya = wajibKoku_();
  d = d || {};
  return denganKunci_(() => {
    buku_(true);
    const th = tahunKerja_(), lama = d.id ? barisSus_(d.id, th) : null, nama = teks_(d.n).slice(0, 160);
    if (lama) wajibRekodSus_(saya, lama);
    else if (!bolehSus_(saya)) throw new Error('AKSES_DITOLAK: Hanya penyelaras sukan, pengurus kokurikulum atau admin boleh menambah program.');
    if (nama.length < 3) throw new Error('Isi nama program.');
    if (!Object.prototype.hasOwnProperty.call(KO_SUS, d.j)) throw new Error('Pilih jenis program.');
    const tarikh = tarikhTahun_(String(d.tarikh || ''), th, 'Tarikh program'), masa = masaKini_();
    if (tarikh > hariIni_() && lama && json_(lama.Kelas, []).length) throw new Error('Penyertaan sudah direkod, jadi tarikh program tidak boleh ditukar ke hari akan datang.');
    const guru = bolehSus_(saya) ? senaraiGuruSah_(d.guru) : json_(lama.Guru, []);          // guru bertugas tidak boleh mengubah senarai guru
    const gambar = simpanGambar_(d.gambar, lama ? json_(lama.Gambar, []) : [], () => ['' + th, 'Sukan Untuk Semua'].reduce(subFolder_, folderAkar_()), nama.slice(0, 60) + ' ' + tarikh);
    const o = Object.assign(lama || { ID: idBaru_('P'), 'Masa Rekod': masa, Murid: '', 'Bil Murid': 0, Kelas: '[]' }, { Nama: nama, Jenis: d.j, Tarikh: tarikh, Masa: teks_(d.masa).slice(0, 60), Tempat: teks_(d.tempat).slice(0, 120),
      Sasaran: JSON.stringify((Array.isArray(d.sasaran) ? d.sasaran : []).map(String).filter((x, i, a) => /^[1-6P]$/.test(x) && a.indexOf(x) === i).sort()), Guru: JSON.stringify(guru), Laporan: teksBlok_(d.laporan, 2500), Gambar: JSON.stringify(gambar), Oleh: saya.nama, 'Dikemas Kini': masa });
    if (lama) tulisBaris_('sus', th, o); else tambahBaris_('sus', th, [o]);
    return susPenuh_(saya, barisSus_(o.ID, th), th);
  });
}
/** Penyertaan SATU kelas: ids = murid yang menyertai; null = buang rekod kelas itu. Kelas lain tidak disentuh, jadi beberapa guru boleh merekod serentak. */
function simpanSusKelas(id, kelas, ids) {
  const saya = wajibKoku_(), k = normKelas_(kelas);
  return denganKunci_(() => {
    const th = tahunKerja_(), r = barisSus_(id, th), semua = muridTahun_(th), dalam = {};
    wajibRekodSus_(saya, r);
    if (r.Tarikh > hariIni_()) throw new Error('Program ini belum berlangsung. Penyertaan boleh direkod mulai tarikh program.');
    Object.values(semua).forEach(m => { if (normKelas_(m.kelas) === k) dalam[m.id] = 1; });
    if (!Object.keys(dalam).length) throw new Error('Kelas tidak dijumpai. Muat semula halaman.');
    const pilih = (Array.isArray(ids) ? ids : []).map(String).filter((x, i, a) => a.indexOf(x) === i);
    if (pilih.some(x => !dalam[x])) throw new Error('Seorang murid tiada dalam kelas ' + k + '. Muat semula halaman.');
    const murid = muridSus_(r).filter(x => !dalam[x]).concat(pilih), rekod = json_(r.Kelas, []).filter(x => x !== k).concat(ids === null ? [] : [k]).sort();
    tulisBaris_('sus', th, Object.assign(r, { Murid: murid.join(' '), 'Bil Murid': murid.length, Kelas: JSON.stringify(rekod), 'Dikemas Kini': masaKini_() }));
    return susPenuh_(saya, barisSus_(id, th), th);
  });
}
function padamSus(id) {
  const saya = wajibKoku_();
  return denganKunci_(() => {
    const th = tahunKerja_(), r = barisSus_(id, th);
    if (!bolehSus_(saya)) throw new Error('AKSES_DITOLAK: Hanya penyelaras sukan, pengurus kokurikulum atau admin boleh memadam program.');
    padamBaris_('sus', th, [r]);
    return susKlien_(saya, th);
  });
}

/* ============================ Markah rumah sukan ============================ */

const DIKIRA_ = ['hantar', 'semak', 'sah'];          // draf dan rekod yang dipulangkan belum dikira
/** Setiap penyertaan memberi markah kepada rumah murid itu sendiri (keputusan pengguna, Dis 2026): markah penglibatan peringkat itu + markah tempat. */
function rumah(tahun) {
  wajibKoku_();
  const th = tahunSah_(tahun), m = tetapan_().mRumah, tanding = {}, jumlah = {}, acara = {};
  apdm_().murid.forEach(x => { if (x.rumah && jumlah[x.rumah] === undefined) jumlah[x.rumah] = 0; });
  baca_('tanding', th).forEach(r => { if (r['Kira Rumah'] === 'Ya' && DIKIRA_.indexOf(r.Status) >= 0) tanding[r.ID] = tandingRingkas_(r); });
  let tanpa = 0;
  baca_('peserta', th).forEach(p => {
    const t = tanding[p['Pertandingan ID']];
    if (!t || pelibatan_(p.Pencapaian) !== 'I') return;          // petugas dan penyokong tidak memberi markah rumah
    const a = (acara[t.id] = acara[t.id] || { id: t.id, n: t.n, tarikh: t.tarikh, m: {} }), x = (m.sertai[t.p] || 0) + ((m.capai[t.p] || {})[p.Pencapaian] || 0);
    if (!p.Rumah) { tanpa++; return; }
    jumlah[p.Rumah] = Math.round(((jumlah[p.Rumah] || 0) + x) * 100) / 100;
    a.m[p.Rumah] = Math.round(((a.m[p.Rumah] || 0) + x) * 100) / 100;
  });
  return { tahun: th, tanpaRumah: tanpa, rumah: Object.keys(jumlah).map(n => ({ n, m: jumlah[n] })).sort((a, b) => b.m - a.m || (a.n < b.n ? -1 : 1)),
    acara: Object.keys(acara).map(k => acara[k]).sort(ikutTarikh_) };
}

/* ============================ PAJSK ============================ */

/** Bahan kiraan bagi semua murid tahun itu, dikumpulkan sekali sahaja. */
function bahanPajsk_(tahun) {
  const komp = {}, ahli = {}, hadir = {}, sertai = {}, tanding = {}, nilai = {}, pangkat = {}, jumpa = {}, push = (o, k, v) => { (o[k] = o[k] || []).push(v); };
  unit_().forEach(u => { komp[u.id] = u.k; pangkat[u.id] = pangkatUnit_(u) || {}; });
  baca_('ahli', tahun).forEach(r => push(ahli, r['Murid ID'] + '|' + komp[r['Unit ID']], { u: r['Unit ID'], un: r.Unit, jw: r.Jawatan || 'Ahli', pk: r.Pangkat || '', mpk: pangkat[r['Unit ID']][r.Pangkat] || 0 }));
  // d: [indeks dalam jumpa[unit], 'h' | 't' | 'b', sebab] bagi setiap perjumpaan murid itu
  baca_('jumpa', tahun).slice().sort((a, c) => Number(a.Bil) - Number(c.Bil)).forEach(r => {
    const st = {}, u = r['Unit ID'], i = (jumpa[u] = jumpa[u] || []).push({ bil: Number(r.Bil), tarikh: r.Tarikh, aktiviti: r.Aktiviti }) - 1;
    json_(r.Ketidakhadiran, []).forEach(x => { st[x.i] = x; });
    json_(r.Ahli, []).forEach(a => { const h = (hadir[a[0] + '|' + u] = hadir[a[0] + '|' + u] || { h: 0, b: 0, n: 0, d: [] }), s = st[a[0]]; h.n++; if (!s) h.h++; else if (s.s === 'b') h.b++; h.d.push(s ? [i, s.s, s.c || ''] : [i, 'h', '']); });
  });
  baca_('tanding', tahun).forEach(r => { if (DIKIRA_.indexOf(r.Status) >= 0) tanding[r.ID] = { n: r.Nama, p: r.Peringkat, k: komp[r['Unit ID']], tarikh: r['Tarikh Mula'], tamat: r['Tarikh Tamat'] }; });
  baca_('peserta', tahun).forEach(p => { const t = tanding[p['Pertandingan ID']]; if (t) push(sertai, p['Murid ID'], { t, a: p.Acara, c: p.Pencapaian }); });
  baca_('nilai', tahun).forEach(r => { nilai[r['Murid ID'] + '|' + r['Unit ID']] = { km: json_(r.Komitmen, []), kh: r.Khidmat }; });
  return { ahli, hadir, sertai, nilai, jumpa };
}
/** Bahan satu komponen: {ahli, s (penyertaan), h, dikira (kali hadir), jw (kategori jawatan)}; null = bukan ahli mana-mana unit komponen itu. */
function komponen_(b, p, idMurid, k) {
  const ahli = (b.ahli[idMurid + '|' + k] || [])[0];
  if (!ahli) return null;
  const h = b.hadir[idMurid + '|' + ahli.u] || { h: 0, b: 0, n: 0, d: [] }, dikira = h.h + (p.sebab ? h.b : 0), asas = jawatanAsas_(ahli.jw);
  // Ahli aktif (garis panduan KPM): hadir sekurang-kurangnya enam kali atau 50%
  return { ahli, h, dikira, jw: asas === 'Ahli' && (dikira >= 6 || (h.n && dikira / h.n >= .5)) ? 'Ahli Aktif' : asas, s: (b.sertai[idMurid] || []).filter(x => x.t.k === k) };
}
const jawatanSahaja_ = (p, x) => (p.jawatan[x.jw] != null ? p.jawatan[x.jw] : x.jw === 'Ahli Aktif' ? p.jawatan.Ahli : 0) || 0;
/** Yang tertinggi antara jawatan (Jadual 3) dan pangkat badan beruniform. */
const markahJawatan_ = (p, x) => Math.max(jawatanSahaja_(p, x), x.ahli.mpk);
/** Penyertaan dengan markah TERTINGGI: {m, x} atau null. */
const tertinggi_ = (s, nilai) => s.reduce((a, x) => { const m = nilai(x); return m != null && (a === null || m > a.m) ? { m, x } : a; }, null);
const bundar_ = n => Math.round(n * 100) / 100;
const pencapaian_ = pc => (pc ? KO_PENCAPAIAN[pc.x.c] + ', ' + KO_PERINGKAT[pc.x.t.p] : '');
/** Markah SLIP sekolah bagi satu komponen (jadual dalam Tetapan). */
function kiraKoko_(b, p, idMurid, k) {
  const x = komponen_(b, p, idMurid, k);
  if (!x) return null;
  const s = x.s.filter(y => pelibatan_(y.c) === 'I'), ps = tertinggi_(s, y => p.sertai[y.t.p]), pc = tertinggi_(s, y => (p.capai[y.t.p] || {})[y.c]);
  const out = { mHadir: p.hadir == null || !x.h.n ? 0 : bundar_(p.hadir * x.dikira / x.h.n), mJawatan: markahJawatan_(p, x), mSertai: ps ? ps.m : 0, mCapai: pc ? pc.m : 0 };
  out.jumlah = Math.min(p.had, bundar_(out.mHadir + out.mJawatan + out.mSertai + out.mCapai));
  return out;
}
/** Markah PAJSK KPM bagi satu komponen (110). Pelibatan peringkat sekolah dinilai dalam khidmat sumbangan; penilaian guru atau rekod pertandingan, yang mana lebih tinggi. */
function kiraPajsk_(b, p, idMurid, k) {
  const x = komponen_(b, p, idMurid, k);
  if (!x) return null;
  const nl = b.nilai[idMurid + '|' + x.ahli.u] || { km: [], kh: '' }, ps = tertinggi_(x.s, y => KO_KPM.pelibatan[pelibatan_(y.c)][y.t.p]), pc = tertinggi_(x.s, y => (KO_KPM.capai[y.t.p] || {})[y.c]);
  const auto = tertinggi_(x.s.filter(y => y.t.p === 'sekolah'), y => KO_KPM.khidmat[KHIDMAT_SEKOLAH_[pelibatan_(y.c)]][1]), khAuto = auto ? KHIDMAT_SEKOLAH_[pelibatan_(auto.x.c)] : '', mk = z => (KO_KPM.khidmat[z] || ['', 0])[1];
  const kh = mk(khAuto) > mk(nl.kh) ? khAuto : KO_KPM.khidmat[nl.kh] ? nl.kh : '';
  const out = { un: x.ahli.un, jw: x.ahli.jw + (x.jw === 'Ahli Aktif' && x.ahli.jw === 'Ahli' ? ' aktif' : '') + (x.ahli.pk ? ' · ' + x.ahli.pk : ''), h: x.h.h, b: x.h.b, n: x.h.n, km: nl.km, kh, khAuto,
    u: x.ahli.u, dikira: x.dikira, hd: x.h.d, td: x.s.map(penyertaan_).sort((a, c) => (a.tarikh < c.tarikh ? -1 : 1)), j1: jawatanSahaja_(p, x), j2: x.ahli.mpk, nSertai: ps ? ps.x.t.n : '', nCapai: pc ? pc.x.t.n : '', nKhidmat: kh && kh === khAuto ? auto.x.t.n : '',
    mHadir: bundar_(KO_KPM.hadir * Math.min(KO_KPM.jumpa, x.dikira) / KO_KPM.jumpa), mJawatan: markahJawatan_(p, x), mSertai: ps ? ps.m : 0, bSertai: ps ? KO_PERINGKAT[ps.x.t.p] + ', Pelibatan ' + pelibatan_(ps.x.c) : '',
    mCapai: pc ? pc.m : 0, bCapai: pencapaian_(pc), mKomitmen: Math.min(10, nl.km.reduce((a, y) => a + (KO_KPM.komitmen[y] || ['', 0])[1], 0)), mKhidmat: mk(kh), bKhidmat: kh ? KO_KPM.khidmat[kh][0] : '' };
  out.jumlah = bundar_(out.mHadir + out.mJawatan + out.mSertai + out.mCapai + out.mKomitmen + out.mKhidmat);
  out.peratus = bundar_(out.jumlah / KO_KPM.penuh * 100);
  return out;
}
/** Satu penyertaan dengan markah PAJSK yang dibawanya: ms (pelibatan), mc (pencapaian), mk (khidmat, peringkat sekolah). */
const penyertaan_ = y => ({ n: y.t.n, p: y.t.p, tarikh: y.t.tarikh, tamat: y.t.tamat, a: y.a, c: y.c, v: pelibatan_(y.c), ms: KO_KPM.pelibatan[pelibatan_(y.c)][y.t.p] || 0, mc: (KO_KPM.capai[y.t.p] || {})[y.c] || 0,
  mk: y.t.p === 'sekolah' ? KO_KPM.khidmat[KHIDMAT_SEKOLAH_[pelibatan_(y.c)]][1] : 0 });
const KHIDMAT_SEKOLAH_ = { I: 'peserta', II: 'jawatankuasa', III: 'sokongan' };
/** Tiga komponen + jumlah: purata dua peratus terbaik + ekstra kurikulum (bonus slip), had 100. */
function jumlahPajsk_(b, p, id, bonus) {
  const o = {}, bn = (bonus || {}).markah || 0;
  Object.keys(KO_KOMPONEN).forEach(k => { o[k] = kiraPajsk_(b, p, id, k); });
  const t = Object.keys(KO_KOMPONEN).map(k => (o[k] ? o[k].peratus : 0)).sort((a, c) => c - a), purata = bundar_((t[0] + t[1]) / 2), jumlah = Math.min(100, bundar_(purata + bn));
  // penyertaan bagi komponen yang murid itu bukan ahli: dipaparkan, tetapi tidak dikira
  const lain = (b.sertai[id] || []).filter(y => !o[y.t.k]).map(y => Object.assign(penyertaan_(y), { k: y.t.k }));
  return Object.assign(o, { purata, ekstra: bn, nEkstra: (bonus || {}).jawatan || '', jumlah, gred: gred_(jumlah), lain });
}
/** Senarai perjumpaan unit murid-murid ini sahaja: {id unit: [{bil, tarikh, aktiviti}]}; dirujuk oleh indeks dalam `hd`. */
function jumpaUnit_(b, senarai) {
  const out = {};
  senarai.forEach(m => Object.keys(KO_KOMPONEN).forEach(k => { if (m[k]) out[m[k].u] = b.jumpa[m[k].u] || []; }));
  return out;
}
function pajsk(kelas, tahun) {
  wajibKoku_();
  const th = tahunSah_(tahun), a = apdm_(), p = tetapan_().pajsk, k = normKelas_(kelas);
  // Murid dan kelas daripada senarai ahli TAHUN ITU (bukan APDM): murid yang belum menjadi ahli mana-mana unit tidak disenaraikan
  const murid = {};
  baca_('ahli', th).forEach(r => { if (normKelas_(r.Kelas) === k) murid[r['Murid ID']] = r.Nama; });
  if (!Object.keys(murid).length) throw new Error('Tiada ahli dari kelas ini bagi tahun ' + th + '.');
  const b = bahanPajsk_(th), bn = bonus_(th);
  const senarai = Object.keys(murid).sort((x, y) => (murid[x] < murid[y] ? -1 : 1)).map(id => {
    const m = a.ikutId[id] || { nama: murid[id], rumah: '' };
    return Object.assign({ id, n: m.nama, r: m.rumah }, jumlahPajsk_(b, p, id, bn[id]));
  });
  return { tahun: th, kelas: k, sebab: p.sebab, jumpa: jumpaUnit_(b, senarai), murid: senarai };
}

/* ============================ Penilaian PAJSK oleh guru penasihat: komitmen dan khidmat sumbangan ============================ */

function penilaianKlien_(saya, u, tahun) {
  const semasa = tahun === tetapan_().tahun, b = bahanPajsk_(tahun), p = tetapan_().pajsk, ada = {};
  baca_('nilai', tahun).forEach(r => { if (r['Unit ID'] === u.id) ada[r['Murid ID']] = 1; });
  return { unit: u.id, tahun, pangkat: pangkatUnit_(u), boleh: bolehTulis_(tahun) && bolehUnit_(saya, u.id, tahun), murid: baca_('ahli', tahun).filter(r => r['Unit ID'] === u.id).map(r => { const a = ahliKlien_(r, semasa); return { m: a.m, n: a.n, k: a.k, dinilai: !!ada[a.m], p: kiraPajsk_(b, p, a.m, u.k) }; })
    .sort((x, y) => (x.k < y.k ? -1 : x.k > y.k ? 1 : x.n < y.n ? -1 : 1)) };
}
function penilaian(idUnit, tahun) { const saya = wajibKoku_(); return penilaianKlien_(saya, unitSah_(idUnit), tahunSah_(tahun)); }
/** Nilai seorang atau ramai ahli sekali gus. d = {komitmen: [kunci], khidmat: kunci | ''}; menggantikan penilaian lama murid itu. */
function simpanPenilaian(idUnit, ids, d) {
  const saya = wajibKoku_(), km = (Array.isArray((d || {}).komitmen) ? d.komitmen : []).filter((x, i, a) => a.indexOf(x) === i), kh = String((d || {}).khidmat || '');
  if (km.some(x => !Object.prototype.hasOwnProperty.call(KO_KPM.komitmen, x)) || (kh && !Object.prototype.hasOwnProperty.call(KO_KPM.khidmat, kh))) throw new Error('Pilihan penilaian tidak sah.');
  if (km.length > KO_KPM.maksKomitmen) throw new Error('Pilih maksimum ' + KO_KPM.maksKomitmen + ' ciri komitmen.');
  return denganKunci_(() => {
    buku_(true);
    const u = wajibUnit_(saya, idUnit), t = tahunKerja_(), pilih = {}, lama = {}, masa = masaKini_(), baharu = [], ubah = [];
    (Array.isArray(ids) ? ids : []).forEach(x => { pilih[String(x)] = 1; });
    const ahli = baca_('ahli', t).filter(r => r['Unit ID'] === u.id && pilih[r['Murid ID']]);
    if (!ahli.length) throw new Error('Pilih sekurang-kurangnya seorang ahli unit ini.');
    baca_('nilai', t).forEach(r => { if (r['Unit ID'] === u.id) lama[r['Murid ID']] = r; });
    ahli.forEach((r, i) => {
      const o = Object.assign(lama[r['Murid ID']] || { ID: idBaru_('N') + i }, { 'Unit ID': u.id, Unit: u.n, 'Murid ID': r['Murid ID'], Nama: r.Nama, Kelas: r.Kelas, Komitmen: JSON.stringify(km), Khidmat: kh, Oleh: saya.nama, 'Dikemas Kini': masa });
      (lama[r['Murid ID']] ? ubah : baharu).push(o);
    });
    ubah.forEach(o => tulisBaris_('nilai', t, o));
    tambahBaris_('nilai', t, baharu);
    return Object.assign(penilaianKlien_(saya, u, t), { disimpan: ahli.length });
  });
}
/** MURID: rekod sendiri sahaja (unit, kehadiran, pertandingan, PAJSK). Jangan masukkan nama murid lain di sini. */
function rekodMurid_(m, tahun, t) {
  const b = bahanPajsk_(tahun), out = { peranan: 'MURID', saya: { nama: m.nama, kelas: kelasTahun_(tahun)[m.id] || m.kelas, rumah: m.rumah }, tahun, tahunSemasa: t.tahun, tahunMula: KO_TAHUN_MULA, kpm: KO_KPM, sebab: t.pajsk.sebab, pajsk: jumlahPajsk_(b, t.pajsk, m.id, bonus_(tahun)[m.id]) };
  out.jumpa = jumpaUnit_(b, [out.pajsk]);
  out.tanding = (b.sertai[m.id] || []).map(x => ({ n: x.t.n, p: x.t.p, tarikh: x.t.tarikh, a: x.a, c: x.c })).sort((a, c) => (a.tarikh < c.tarikh ? 1 : -1));
  return out;
}

/* ============================ Slip kokurikulum ============================
 * Markah slip sekolah (100 setiap komponen: 50 + 10 + 20 + 20), berasingan daripada PAJSK KPM. Jumlah = purata dua komponen terbaik + bonus jawatan bukan kokurikulum, dibundarkan ke bawah (seperti slip sekolah: 87.5 + 5 = 92), had 100.
 * Had gred dan bonus maksimum: Garis Panduan PAJSK KPM. No. KP penuh hanya untuk guru yang mengurus markah dan murid itu sendiri; guru lain melihat empat digit akhir. */
const KO_GRED = [['A', 80], ['B', 60], ['C', 40], ['D', 20], ['E', 0]];
const KO_BONUS_MAKS = 10;
const gred_ = n => KO_GRED.filter(g => n >= g[1])[0][0];

/** {id murid: No. KP}: dibaca terus daripada APDM apabila slip diminta sahaja; tidak dicache dan tidak disimpan. */
function kpMurid_() {
  const out = {};
  try { huraiMurid_(tabInduk_(KO_APDM_TAB).getDataRange().getDisplayValues(), true).forEach(m => { out[m.id] = m.kp; }); } catch (e) { console.warn('No. KP tidak dibaca: ' + e); }
  return out;
}
function bonus_(tahun) {
  const out = {};
  baca_('bonus', tahun).forEach(r => { out[r['Murid ID']] = { jawatan: r.Jawatan, markah: Number(r.Markah) || 0 }; });
  return out;
}
function kiraSlip_(b, p, id, bonus) {
  const o = {}, bn = bonus || { jawatan: '', markah: 0 };
  Object.keys(KO_KOMPONEN).forEach(k => { const x = kiraKoko_(b, p, id, k); o[k] = x && { hadir: x.mHadir, jawatan: x.mJawatan, sertai: x.mSertai, capai: x.mCapai, jumlah: x.jumlah }; });
  const terbaik = Object.keys(KO_KOMPONEN).map(k => (o[k] ? o[k].jumlah : 0)).sort((a, c) => c - a), purata = Math.round((terbaik[0] + terbaik[1]) / 2 * 100) / 100;
  const jumlah = Math.min(100, Math.floor(Math.round((purata + bn.markah) * 100) / 100));
  return Object.assign(o, { purata, bonus: bn.markah, jbonus: bn.jawatan, jumlah, gred: gred_(jumlah) });
}
function maklumatSlip_(tahun) { const t = tetapan_(); return { tahun, pengetua: t.slip.pengetua, pk: t.pk, agihan: t.slip.agihan, bonusMaks: KO_BONUS_MAKS }; }
const bolehBonus_ = saya => saya.urus || saya.ubahPajsk;
function slipKelas_(saya, kelas, th) {
  const k = normKelas_(kelas), murid = {}, a = apdm_();
  baca_('ahli', th).forEach(r => { if (normKelas_(r.Kelas) === k) murid[r['Murid ID']] = r.Nama; });
  if (!Object.keys(murid).length) throw new Error('Tiada ahli dari kelas ini bagi tahun ' + th + '.');
  const b = bahanPajsk_(th), p = tetapan_().pajsk, bn = bonus_(th), kp = kpMurid_(), penuh = bolehBonus_(saya) || saya.pengesah;
  return Object.assign(maklumatSlip_(th), { kelas: k, boleh: bolehTulis_(th) && bolehBonus_(saya), murid: Object.keys(murid).sort((x, y) => (murid[x] < murid[y] ? -1 : 1)).map(id => {
    const no = kp[id] || '';
    return Object.assign({ id, n: (a.ikutId[id] || {}).nama || murid[id], k, kp: penuh || !no ? no : '********' + no.slice(-4) }, kiraSlip_(b, p, id, bn[id]));
  }) });
}
/** MURID: slip sendiri sahaja. Murid dikenal daripada akaun yang log masuk, bukan daripada hujah. */
function slipSaya(tahun) {
  const s = siapa_(), th = tahunSah_(tahun), m = s.murid;
  if (s.peranan !== 'MURID') throw new Error('TIADA_AKSES: Fungsi ini hanya untuk murid.');
  return Object.assign(maklumatSlip_(th), { murid: [Object.assign({ id: m.id, n: m.nama, k: kelasTahun_(th)[m.id] || m.kelas, kp: kpMurid_()[m.id] || '' }, kiraSlip_(bahanPajsk_(th), tetapan_().pajsk, m.id, bonus_(th)[m.id]))] });
}
function slip(kelas, tahun) { const saya = wajibKoku_(); return slipKelas_(saya, kelas, tahunSah_(tahun)); }
/** Jawatan bidang bukan kokurikulum dan markah bonusnya (0–10); kedua-duanya kosong = buang. */
function simpanBonus(idMurid, jawatan, markah) {
  const saya = wajibKoku_(), j = teks_(jawatan).slice(0, 80), kosong = !j && (markah === '' || markah == null || Number(markah) === 0), n = kosong ? 0 : Number(markah);
  if (!bolehBonus_(saya)) throw new Error('AKSES_DITOLAK: Hanya admin, pengurus kokurikulum atau guru yang diberi akses markah PAJSK boleh mengisi markah bonus.');
  if (!kosong && !j) throw new Error('Isi jawatan bidang bukan kokurikulum.');
  if (!(n >= 0 && n <= KO_BONUS_MAKS) || markah === '' && !kosong) throw new Error('Markah bonus mesti antara 0 dan ' + KO_BONUS_MAKS + '.');
  return denganKunci_(() => {
    buku_(true);
    const t = tahunKerja_(), id = String(idMurid), ahli = baca_('ahli', t).filter(r => r['Murid ID'] === id)[0], lama = baca_('bonus', t).filter(r => r['Murid ID'] === id);
    if (!ahli) throw new Error('Murid ini belum menjadi ahli mana-mana unit.');
    if (kosong) padamBaris_('bonus', t, lama);
    else {
      const o = Object.assign(lama[0] || { ID: idBaru_('B') }, { 'Murid ID': id, Nama: ahli.Nama, Kelas: ahli.Kelas, Jawatan: j, Markah: Math.round(n * 100) / 100, Oleh: saya.nama, 'Dikemas Kini': masaKini_() });
      if (lama[0]) tulisBaris_('bonus', t, o); else tambahBaris_('bonus', t, [o]);
    }
    return slipKelas_(saya, ahli.Kelas, t);
  });
}

/* ============================ Penyediaan: Run sekali dalam editor ============================ */

/** Beri kebenaran, cipta Sheet rekod dan folder Drive, dan log apa yang dibaca. Tiada nama murid dilog. */
function kokuUji() {
  mintaKebenaran_();
  const out = { versi: VERSI }, cuba = (k, f) => { try { out[k] = f(); } catch (e) { out[k] = 'RALAT: ' + String((e && e.message) || e); } };
  cuba('guru', () => { const g = guru_(); return g.nama.length + (g.ralat ? ' · ' + g.ralat : ''); });
  try { CacheService.getScriptCache().remove('ko_murid_v2'); } catch (e) {}
  cuba('murid', () => { const a = apdm_(); return a.murid.length + ' murid, ' + a.kelas.length + ' kelas' + (a.ralat ? ' · ' + a.ralat : ''); });
  cuba('rumah', () => { const n = {}; apdm_().murid.forEach(m => { const r = m.rumah || '(tiada)'; n[r] = (n[r] || 0) + 1; }); return n; });
  cuba('kelas', () => { const n = {}; apdm_().murid.forEach(m => { n[m.kelas] = (n[m.kelas] || 0) + 1; }); return Object.keys(n).sort().map(k => k + ' (' + n[k] + ')').join(', '); });
  cuba('kelasMuridTanpaRumah', () => apdm_().murid.filter(m => !m.rumah).map(m => m.kelas).join(', ') || 'tiada');
  cuba('lajurRumah', () => (users_().tiadaRumah ? 'TIADA lajur rumah sukan dikenali dalam tab Users' : 'ok'));
  cuba('folder', () => 'https://drive.google.com/drive/folders/' + folderAkar_().getId());
  cuba('sheet', () => { const lock = LockService.getScriptLock(); lock.waitLock(25000); try { return 'https://docs.google.com/spreadsheets/d/' + buku_(true).getId() + '/edit'; } finally { lock.releaseLock(); } });
  cuba('unit', () => unit_().length);
  cuba('internet', () => UrlFetchApp.fetch('https://www.googleapis.com/robots.txt', { muteHttpExceptions: true }).getResponseCode());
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
  stCatat_(hasil.peranan, SESI_ ? SESI_.email : '');
}
/** ADMIN MyKUSESS: statistik penggunaan modul ini → {modul, versi, hariIni, hari: [{t, buka, pengguna}]}. */
function statistik() {
  if (!SESI_ || !SESI_.email || !(adminTetap_(SESI_.email))) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'koku', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
