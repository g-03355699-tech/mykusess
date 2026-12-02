/**
 * ID DELIMa MyKUSESS — API permohonan reset kata laluan ID DELIMa (Apps Script Web App)
 *
 * Antara muka dihoskan di Firebase (https://mykusess.web.app/delima/). Murid, ibu bapa dan guru yang LUPA kata laluan ID DELIMa
 * (emel @moe-dl.edu.my) tidak boleh log masuk dengan Google, jadi borang ini TERBUKA (tanpa log masuk):
 *
 *   - mohon (awam): pemohon membuktikan dirinya dengan maklumat dalam rekod sekolah (Google Sheet DL_SPREADSHEET_ID):
 *       murid → nama penuh + ID DELIMa mesti sepadan dengan satu baris tab Users, dan No. KP dengan baris itu atau, jika tab
 *               Users tiada No. KP (keadaan sebenar sekolah ini), dengan baris tab APDM yang namanya sama;
 *       guru  → ID DELIMa + nombor telefon mesti sepadan dengan satu baris tab UsersGuru.
 *     Jika sepadan, kata laluan sementara dijana (perkataan Melayu + nombor, 8–12 aksara), dipaparkan kepada pemohon dan
 *     direkodkan dalam tab DL_TAB_MOHON dengan status "Menunggu". Skrip ini TIDAK menukar kata laluan: admin menetapkannya
 *     secara manual dalam konsol pentadbir DELIMa, kemudian menandakan permohonan itu selesai.
 *   - senarai, selesai, tolak, bilMenunggu: admin MyKUSESS sahaja (DL_ADMIN_EMEL), dengan token ID Firebase yang disahkan.
 *
 * KESELAMATAN
 *   - Jawapan kepada orang awam tidak mengandungi apa-apa daripada rekod sekolah (hanya ID DELIMa yang ditaip dan kata laluan
 *     sementara). Mesej "tidak sepadan" tidak menyatakan medan mana yang salah.
 *   - Percubaan yang gagal dihadkan bagi setiap ID DELIMa (DL_MAKS_GAGAL dalam DL_TEMPOH_GAGAL_SAAT) dan bagi seluruh sistem.
 *   - Permohonan berulang bagi ID yang masih menunggu memulangkan kata laluan sementara yang SAMA (tiada baris baharu).
 *   - Kata laluan sementara dipadam daripada tab apabila permohonan ditandakan selesai atau ditolak.
 *   - Tab Users, APDM dan UsersGuru dibaca sahaja.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh EDIT Sheet ini (tab DL_TAB_MOHON dicipta). Jalankan delimaUji sekali dalam editor.
 */

const VERSI = '1.1.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

/** Google Sheet yang sama dengan Wargaku: tab Users (murid: nama, ID DELIMa, kelas), APDM (murid: No. KP) dan UsersGuru (guru). */
const DL_SPREADSHEET_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const DL_TAB = { murid: 'Users', apdm: 'APDM', guru: 'UsersGuru' };
const DL_GURU_TAB_GID = 92582127;
/** Tab permohonan (dicipta oleh skrip ini). Bukan jadual AppSheet. */
const DL_TAB_MOHON = 'Reset DELIMa';
const DL_KEPALA = ['ID', 'Masa', 'Jenis', 'Nama', 'ID DELIMa', 'Kelas', 'Kata Laluan Sementara', 'Status', 'Diselesaikan Pada', 'Oleh', 'Catatan'];
const DL_STATUS = { tunggu: 'Menunggu', selesai: 'Selesai', tolak: 'Ditolak' };

const DL_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const DL_URL = 'https://mykusess.web.app/delima/';
const DL_DOMAIN = 'moe-dl.edu.my';

const DL_FIREBASE_PROJECT = 'mykusess';
const DL_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const DL_CACHE_TOKEN_SAAT = 3600;
const DL_TZ = 'Asia/Kuala_Lumpur';

/** Had percubaan yang gagal bagi satu ID DELIMa, dan had semua permohonan (berjaya atau gagal) bagi seluruh sistem. */
const DL_MAKS_GAGAL = 5;
const DL_TEMPOH_GAGAL_SAAT = 1800;
const DL_MAKS_SEMUA = 150;              // setiap DL_TEMPOH_SEMUA_SAAT
const DL_TEMPOH_SEMUA_SAAT = 600;
const DL_MAKS_SELESAI = 50;             // permohonan selesai / ditolak yang dipaparkan kepada admin

/** Pola tajuk lajur. Yang pertama sepadan diguna (sama seperti Wargaku). */
const DL_POLA = {
  nama: [/^nama$/, /^nama (penuh|murid|pelajar|guru)$/, /^nama\b(?!.*(kelas|bapa|ibu|penjaga|waris|sekolah|rumah))/],
  kp: [/^(no\.? ?)?(kp|k\/p|kad pengenalan|mykid|mykad|ic)\b/, /pengenalan|mykid|mykad|\bkp\b|\bic\b/],
  tingkatan: [/^tahap\/tgkt$/, /^(tingkatan|tgkt|tahap)\b/, /^tahun \/ tingkatan$/, /tingkatan/],
  kelas: [/^kelas$/, /^nama kelas$/, /^kelas\b/]
};
/** Lajur yang mungkin mengandungi ID DELIMa murid. */
const DL_POLA_EMEL = /emel|e-?mail|delima/;
/** Lajur telefon bimbit guru; talian pejabat / rumah / faks tidak dikira (sama seperti e-Relief). */
const DL_POLA_TEL = /tel|phone|\bhp\b|bimbit|whatsapp/;
const DL_POLA_TEL_BUKAN = /pejabat|ofis|office|rumah|faks|fax|sekolah/;

/**
 * Perkataan untuk kata laluan sementara: kata nama Melayu yang biasa, 4–8 huruf, mudah dieja dan tidak menyinggung.
 * Kata laluan = perkataan + nombor, 8–12 aksara (keputusan pengguna, 2 Dis 2026; cth kucing87, ayam9430, harimau35, rambutan4521).
 */
const DL_KATA = ['ayam', 'ikan', 'kuda', 'rusa', 'itik', 'buku', 'meja', 'topi', 'bola', 'awan', 'daun', 'epal', 'ciku', 'roti', 'nasi', 'kopi',
  'kucing', 'harimau', 'gajah', 'arnab', 'burung', 'singa', 'penyu', 'udang', 'ketam', 'lebah', 'helang', 'merak',
  'pisang', 'nanas', 'betik', 'mangga', 'durian', 'rambutan', 'manggis', 'limau', 'tembikai', 'jambu', 'kelapa', 'anggur', 'langsat',
  'pensel', 'kerusi', 'kasut', 'payung', 'basikal', 'kereta', 'perahu', 'bulan', 'bintang', 'pelangi', 'gunung', 'pantai', 'sungai',
  'bunga', 'pokok', 'cahaya', 'embun', 'permata', 'mutiara', 'jendela', 'pelita', 'wangsa', 'kembara'];

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;      // {email, nama, exp} jika permintaan membawa token yang sah; null untuk orang awam
let SS_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const DL_API = { statistik, muatAwal, mohon, senarai, selesai, tolak, bilMenunggu };
/** Fungsi yang tidak memerlukan log masuk. */
const DL_AWAM = { muatAwal: 1, mohon: 1 };

/** Permintaan: {fn, args: [...], idToken?} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; SESI_ = null;                    // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(DL_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    // token pilihan untuk muatAwal (menentukan sama ada pemanggil admin); mohon tidak memakainya; wajib untuk yang lain
    if (fn !== 'mohon' && (req.idToken || !DL_AWAM[fn])) SESI_ = sahToken_(req.idToken);
    const hasil = DL_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'ID DELIMa MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(DL_SPREADSHEET_ID);
  return SS_;
}

/* ============================ Pengesahan token Firebase (admin) ============================ */

function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}

function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }

/**
 * Sahkan token ID Firebase dan pulangkan sesi {email, nama, exp}. Token disahkan oleh Google sendiri
 * (accounts:lookup); jika kunci API disekat, Firestore REST digunakan sebagai sandaran. Dicache hingga token tamat tempoh (paling lama sejam).
 */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'dl_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== DL_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + DL_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + DL_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + DL_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = kecil_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(DL_CACHE_TOKEN_SAAT, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Utiliti ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function masaKini_() { return Utilities.formatDate(new Date(), DL_TZ, 'yyyy-MM-dd HH:mm:ss'); }
function adminTetap_(emel) { return DL_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }
function emelDalam_(teks) {
  return (String(teks == null ? '' : teks).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []).map(kecil_);
}
/** Nilai untuk ditulis ke sel: satu baris; awalan ' memaksa teks supaya Sheet tidak mentafsirnya sebagai formula atau nombor. */
function nilaiSel_(v) {
  const s = ruang_(v).slice(0, 300);
  return /^[=+\-@]/.test(s) || /^0\d+$/.test(s) || /^\d{11,}$/.test(s) ? "'" + s : s;
}
function wajibAdmin_(perbuatan) {
  if (!SESI_ || !SESI_.email) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  if (!adminTetap_(SESI_.email)) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh ' + perbuatan + '.');
  return SESI_.email;
}

/**
 * ID DELIMa yang ditaip → emel penuh huruf kecil. "m-1234567" diterima (domain ditambah); domain lain ditolak.
 */
function idDelima_(v) {
  let s = String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase();
  if (!s) throw new Error('Isi ID DELIMa.');
  if (s.length > 100) throw new Error('ID DELIMa tidak sah.');
  if (s.indexOf('@') < 0) s += '@' + DL_DOMAIN;
  if (!/^[a-z0-9._%+'-]+@[a-z0-9.-]+$/.test(s)) throw new Error('ID DELIMa tidak sah. Contoh: m-1234567@' + DL_DOMAIN);
  if (s.slice(s.indexOf('@') + 1) !== DL_DOMAIN) throw new Error('ID DELIMa mesti berakhir dengan @' + DL_DOMAIN + '.');
  return s;
}

/** Singkatan yang dianggap sama semasa membandingkan nama. */
const DL_SAMA = { BT: 'BINTI', BTE: 'BINTI', BTI: 'BINTI', BINTE: 'BINTI', B: 'BIN' };
/**
 * Kunci perbandingan nama: huruf besar, tanda baca dibuang, ruang dimampatkan; BT / BTE = BINTI, B = BIN, A/L = AL, A/P = AP.
 * "Nur Aisyah bt. Omar" = "NUR AISYAH BINTI OMAR"; "RAJ A/L KUMAR" = "RAJ AL KUMAR".
 */
function kunciNama_(v) {
  return String(v == null ? '' : v).toUpperCase().replace(/[\u2019'`.]/g, '').replace(/\bA\s*\/\s*([LP])\b/g, 'A$1')
    .replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').map(x => DL_SAMA[x] || x).join(' ');
}
/** Kunci No. KP: huruf dan angka sahaja; 11 digit (sifar di hadapan hilang dalam Sheet) dijadikan 12 digit. */
function kunciKp_(v) {
  const s = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^\d{11}$/.test(s) ? '0' + s : s;
}
/** Kunci nombor telefon Malaysia: digit tanpa kod negara 60 dan tanpa sifar di hadapan (019-300 2591 → 193002591). */
function kunciTel_(v) {
  let d = String(v == null ? '' : v).replace(/\D/g, '');
  if (/^60\d{8,10}$/.test(d)) d = d.slice(2);
  return d.replace(/^0+/, '');
}

/* ============================ Rekod sekolah (dibaca sahaja) ============================ */

/**
 * Tab `nama`: {sh, tajuk: [tajuk lajur…], lebar, mula (nombor baris data pertama), n (baris data)}.
 * Baris tajuk = baris pertama (dalam 10 baris teratas) yang mengandungi sel bermula "Nama".
 */
function jadual_(nama, gid) {
  const ss = ss_();
  let sh = ss.getSheetByName(nama) || ss.getSheets().find(x => kecil_(x.getName()) === kecil_(nama)) || null;
  if (!sh && gid) sh = ss.getSheets().find(x => x.getSheetId() === gid) || null;
  if (!sh) throw new Error('Tab "' + nama + '" tidak dijumpai dalam Google Sheet.');
  const lebar = Math.max(1, sh.getLastColumn()), akhir = Math.max(1, sh.getLastRow());
  const atas = sh.getRange(1, 1, Math.min(10, akhir), lebar).getDisplayValues();
  let kepala = atas.findIndex(r => r.some(x => /^nama\b/.test(kecil_(x))));
  if (kepala < 0) kepala = 0;
  return { sh, lebar, tajuk: atas[kepala].map(ruang_), mula: kepala + 2, n: Math.max(0, akhir - kepala - 1) };
}
/** Indeks lajur pertama yang tajuknya sepadan dengan pola peranan; -1 jika tiada. */
function lajurPeranan_(jd, peranan) {
  const kecil = jd.tajuk.map(kecil_), pola = DL_POLA[peranan] || [];
  for (let p = 0; p < pola.length; p++) { const i = kecil.findIndex(h => h && pola[p].test(h)); if (i >= 0) return i; }
  return -1;
}
function lajur_(jd, i) {
  if (i < 0 || !jd.n) return new Array(jd.n).fill('');
  return jd.sh.getRange(jd.mula, i + 1, jd.n, 1).getDisplayValues().map(r => String(r[0] == null ? '' : r[0]));
}

/**
 * Tab APDM: kunci nama (kunciNama_) semua baris yang No. KP-nya = `kp` → {kunciNama: 1}. Hanya lajur No. KP dibaca penuh.
 */
function namaApdm_(kp) {
  const ja = jadual_(DL_TAB.apdm), iNama = lajurPeranan_(ja, 'nama'), iKp = lajurPeranan_(ja, 'kp');
  if (iNama < 0 || iKp < 0) throw new Error('Lajur nama atau No. KP tidak dijumpai dalam tab ' + DL_TAB.apdm + '.');
  const out = Object.create(null);
  lajur_(ja, iKp).forEach((sel, n) => {
    if (kunciKp_(sel) === kp) out[kunciNama_(ja.sh.getRange(ja.mula + n, iNama + 1).getDisplayValue())] = 1;
  });
  return out;
}

/**
 * Murid: baris tab Users yang mengandungi ID DELIMa itu DAN nama penuhnya sepadan, dengan No. KP yang sepadan → {nama, kelas};
 * null jika tiada. No. KP disemak pada baris Users itu jika tab Users ada lajur No. KP dan sel itu berisi; selainnya pada tab
 * APDM: mesti ada baris APDM dengan No. KP itu yang NAMANYA sama dengan nama baris Users (itulah yang mengikat No. KP kepada
 * ID DELIMa). Laluan APDM ditolak jika nama itu dimiliki oleh lebih daripada seorang murid dalam tab Users (ID berlainan), kerana
 * No. KP seorang tidak boleh membuka akaun murid lain yang senama.
 * Hanya lajur emel / ID DELIMa dibaca dahulu untuk mencari baris; baris yang sepadan sahaja dibaca penuh.
 */
/** Bertanda TPS (telah pindah sekolah)? Perkataan penuh TPS pada nama guru, atau pada kelas / tingkatan / nama murid. Rekod bertanda TPS
 *  tidak dipadankan (permintaan pengguna, Dis 2026): ID DELIMa mereka kini diurus oleh sekolah baharu, bukan oleh sekolah ini. */
function tps_(teks) { return /(^|[^A-Za-z0-9])TPS(?![A-Za-z0-9])/i.test(String(teks == null ? '' : teks)); }

function padanMurid_(id, nama, kp) {
  const jd = jadual_(DL_TAB.murid);
  const iNama = lajurPeranan_(jd, 'nama'), iKp = lajurPeranan_(jd, 'kp');
  if (iNama < 0) throw new Error('Lajur nama tidak dijumpai dalam tab ' + DL_TAB.murid + '.');
  const lajurEmel = jd.tajuk.map((h, i) => i).filter(i => DL_POLA_EMEL.test(kecil_(jd.tajuk[i])));
  if (!lajurEmel.length) throw new Error('Lajur ID DELIMa / emel tidak dijumpai dalam tab ' + DL_TAB.murid + '.');
  const calon = {};
  lajurEmel.forEach(i => lajur_(jd, i).forEach((sel, n) => { if (sel.indexOf('@') >= 0 && emelDalam_(sel).indexOf(id) >= 0) calon[n] = 1; }));
  const iT = lajurPeranan_(jd, 'tingkatan'), iK = lajurPeranan_(jd, 'kelas'), kNama = kunciNama_(nama);
  const baris = Object.keys(calon).map(Number).sort((a, b) => a - b);
  let apdm = null;            // dibaca paling banyak sekali, dan hanya jika ada baris Users yang ID dan namanya sepadan
  const sahApdm = () => {
    if (apdm === null) {
      apdm = false;
      if (namaApdm_(kp)[kNama]) {
        // nama ini mesti milik seorang murid sahaja dalam tab Users: semua baris senama membawa ID DELIMa ini
        apdm = lajur_(jd, iNama).every((x, n) => kunciNama_(x) !== kNama || calon[n] === 1);
      }
    }
    return apdm;
  };
  for (let b = 0; b < baris.length; b++) {
    const r = jd.sh.getRange(jd.mula + baris[b], 1, 1, jd.lebar).getDisplayValues()[0];
    if (kunciNama_(r[iNama]) !== kNama) continue;
    if (tps_(iK < 0 ? '' : r[iK]) || tps_(iT < 0 ? '' : r[iT]) || tps_(r[iNama])) continue;      // murid bertanda TPS: bukan murid sekolah ini lagi
    const kpBaris = iKp < 0 ? '' : kunciKp_(r[iKp]);
    if (kpBaris ? kpBaris === kp : sahApdm())
      return { nama: ruang_(r[iNama]), kelas: ruang_([iT < 0 ? '' : r[iT], iK < 0 ? '' : r[iK]].join(' ')) };
  }
  return null;
}

/**
 * Guru: baris tab UsersGuru yang mengandungi ID DELIMa itu (mana-mana lajur) DAN nombor telefon bimbitnya sepadan → {nama}; null jika tiada.
 * Sel telefon boleh mengandungi lebih daripada satu nombor (dipisah / , ; atau "atau").
 */
function padanGuru_(id, tel) {
  const jd = jadual_(DL_TAB.guru, DL_GURU_TAB_GID);
  const iNama = lajurPeranan_(jd, 'nama');
  if (iNama < 0) throw new Error('Lajur nama tidak dijumpai dalam tab ' + DL_TAB.guru + '.');
  const lajurTel = jd.tajuk.map((h, i) => i).filter(i => DL_POLA_TEL.test(kecil_(jd.tajuk[i])) && !DL_POLA_TEL_BUKAN.test(kecil_(jd.tajuk[i])));
  if (!lajurTel.length) throw new Error('Lajur nombor telefon tidak dijumpai dalam tab ' + DL_TAB.guru + '.');
  const v = jd.n ? jd.sh.getRange(jd.mula, 1, jd.n, jd.lebar).getDisplayValues() : [];
  for (let r = 0; r < v.length; r++) {
    if (!v[r].some(sel => sel.indexOf('@') >= 0 && emelDalam_(sel).indexOf(id) >= 0)) continue;
    if (tps_(v[r][iNama])) continue;                                                             // guru bertanda TPS: bukan guru sekolah ini lagi
    const nombor = [];
    lajurTel.forEach(i => String(v[r][i]).split(/[\/,;]|\batau\b/i).forEach(x => { const k = kunciTel_(x); if (/^\d{8,11}$/.test(k)) nombor.push(k); }));
    if (nombor.indexOf(tel) >= 0) return { nama: ruang_(v[r][iNama]) };
  }
  return null;
}

/* ============================ Had percubaan ============================ */

function kunciCuba_(id) { return 'dl_cuba_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, id)).slice(0, 40); }
/** Tolak jika ID ini sudah terlalu banyak gagal, atau sistem menerima terlalu banyak permohonan; kira permohonan ini. */
function semakHad_(id) {
  const cache = CacheService.getScriptCache();
  const kunciSemua = 'dl_semua_' + Math.floor(Date.now() / (DL_TEMPOH_SEMUA_SAAT * 1000));
  const d = cache.getAll([kunciCuba_(id), kunciSemua]);
  if (Number(d[kunciCuba_(id)]) >= DL_MAKS_GAGAL)
    throw new Error('TERLALU_KERAP: Terlalu banyak percubaan yang tidak sepadan bagi ID DELIMa ini. Cuba lagi selepas ' + Math.round(DL_TEMPOH_GAGAL_SAAT / 60) + ' minit, atau hubungi admin MyKUSESS.');
  const semua = Number(d[kunciSemua]) || 0;
  if (semua >= DL_MAKS_SEMUA) throw new Error('TERLALU_KERAP: Terlalu banyak permohonan sedang diterima. Cuba lagi selepas 10 minit.');
  try { cache.put(kunciSemua, String(semua + 1), DL_TEMPOH_SEMUA_SAAT); } catch (e) {}
}
function catatGagal_(id) {
  const cache = CacheService.getScriptCache(), k = kunciCuba_(id);
  try { cache.put(k, String((Number(cache.get(k)) || 0) + 1), DL_TEMPOH_GAGAL_SAAT); } catch (e) {}
}

/* ============================ Kata laluan sementara ============================ */

/** Integer rawak 0 ≤ n < had daripada UUID (bukan Math.random). */
function rawak_(had) {
  return parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % had;
}
/**
 * Perkataan Melayu + nombor, 8–12 aksara: sekurang-kurangnya 2 digit (lebih jika perkataan pendek, supaya jumlahnya ≥ 8) dan
 * hingga 2 digit tambahan; digit pertama bukan sifar, bukan semua digit sama.
 */
function kataLaluan_() {
  const kata = DL_KATA[rawak_(DL_KATA.length)], bil = Math.max(2, 8 - kata.length) + rawak_(3);
  for (let cuba = 0; cuba < 20; cuba++) {
    let digit = String(1 + rawak_(9));
    while (digit.length < bil) digit += String(rawak_(10));
    if (!/^(\d)\1+$/.test(digit)) return kata + digit;
  }
  return kata + '2468135'.slice(0, bil);
}

/* ============================ Tab permohonan ============================ */

/**
 * Tab DL_TAB_MOHON: {sh, lajur: {tajuk kecil: indeks}, lebar}. `cipta`: tab dan lajur yang hilang dicipta (lajur lain tidak
 * disentuh). Tanpa `cipta`: null jika tab tiada.
 */
function tab_(cipta) {
  const ss = ss_();
  let sh = ss.getSheetByName(DL_TAB_MOHON);
  if (!sh) {
    if (!cipta) return null;
    sh = ss.insertSheet(DL_TAB_MOHON);
  }
  let lebar = sh.getLastColumn();
  let kepala = lebar && sh.getLastRow() ? sh.getRange(1, 1, 1, lebar).getDisplayValues()[0].map(ruang_) : [];
  const tiada = DL_KEPALA.filter(h => kepala.map(kecil_).indexOf(kecil_(h)) < 0);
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
const DL_MEDAN = { id: 'ID', masa: 'Masa', jenis: 'Jenis', nama: 'Nama', idDelima: 'ID DELIMa', kelas: 'Kelas', kataLaluan: 'Kata Laluan Sementara',
  status: 'Status', pada: 'Diselesaikan Pada', oleh: 'Oleh', catatan: 'Catatan' };
/** Semua permohonan: [{baris (nombor baris Sheet), id, masa, jenis, nama, idDelima, kelas, kataLaluan, status, pada, oleh, catatan}]. */
function permohonan_(t) {
  if (!t) return [];
  const akhir = t.sh.getLastRow();
  if (akhir < 2) return [];
  const v = t.sh.getRange(2, 1, akhir - 1, t.lebar).getDisplayValues(), out = [];
  v.forEach((r, n) => {
    const o = { baris: n + 2 };
    Object.keys(DL_MEDAN).forEach(k => { o[k] = ruang_(r[t.lajur[kecil_(DL_MEDAN[k])]]); });
    if (o.id) out.push(o);
  });
  return out;
}
function tulis_(t, baris, nilai) {
  Object.keys(nilai).forEach(k => { t.sh.getRange(baris, t.lajur[kecil_(DL_MEDAN[k])] + 1).setValue(nilaiSel_(nilai[k])); });
}

/* ============================ API awam ============================ */

/**
 * Panggilan pertama. Orang awam: {versi, sekolah, domain, admin: false}. Dengan token admin MyKUSESS: juga `senarai`.
 * Token akaun lain diterima tetapi tidak memberi apa-apa (`admin: false`, `emel`).
 */
function muatAwal() {
  const out = { versi: VERSI, sekolah: NAMA_SEKOLAH, url: DL_URL, domain: DL_DOMAIN, admin: false };
  if (!SESI_) return out;
  out.emel = SESI_.email;
  if (!adminTetap_(SESI_.email)) return out;
  out.admin = true; out.kini = masaKini_();
  try { out.senarai = senarai_(); } catch (e) { out.amaran = 'Senarai permohonan tidak dapat dibaca: ' + String((e && e.message) || e); }
  return out;
}

/**
 * AWAM: mohon reset kata laluan. d = {jenis: 'murid', nama, idDelima, kp} atau {jenis: 'guru', idDelima, telefon}.
 * → {jenis, idDelima, kataLaluan, masa, sedia} (`sedia` = permohonan yang sama masih menunggu: kata laluan yang sama dipulangkan).
 * Ralat: TIDAK_SEPADAN (tidak menyatakan medan mana), TERLALU_KERAP, RALAT_SISTEM.
 */
function mohon(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Permohonan tidak sah.');
  const jenis = d.jenis === 'murid' || d.jenis === 'guru' ? d.jenis : '';
  if (!jenis) throw new Error('Pilih Murid atau Guru.');
  const id = idDelima_(d.idDelima);
  let nama = '', kp = '', tel = '';
  if (jenis === 'murid') {
    nama = ruang_(d.nama).toUpperCase();
    if (nama.length > 150 || kunciNama_(nama).replace(/ /g, '').length < 3) throw new Error('Isi nama penuh murid seperti dalam kad pengenalan.');
    kp = kunciKp_(d.kp);
    if (kp.length < 6 || kp.length > 20) throw new Error('Isi nombor kad pengenalan murid (12 digit, tanpa sempang).');
  } else {
    tel = kunciTel_(d.telefon);
    if (!/^\d{8,11}$/.test(tel)) throw new Error('Isi nombor telefon bimbit yang sah. Contoh: 0123456789');
  }
  semakHad_(id);
  let padan;
  try { padan = jenis === 'murid' ? padanMurid_(id, nama, kp) : padanGuru_(id, tel); }
  catch (e) {
    console.error('ID DELIMa: rekod sekolah tidak dapat disemak: ' + String((e && e.message) || e));
    throw new Error('RALAT_SISTEM: Rekod sekolah tidak dapat disemak buat masa ini. Cuba lagi sebentar atau hubungi admin MyKUSESS.');
  }
  if (!padan) {
    catatGagal_(id);
    throw new Error('TIDAK_SEPADAN: Maklumat yang diisi tidak sepadan dengan rekod sekolah. ' + (jenis === 'murid'
      ? 'Semak ejaan nama penuh (seperti dalam kad pengenalan), ID DELIMa dan nombor kad pengenalan.'
      : 'Semak ID DELIMa dan nombor telefon yang didaftarkan dengan sekolah.'));
  }
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tab_(true);
    const sedia = permohonan_(t).filter(x => kecil_(x.idDelima) === id && x.status === DL_STATUS.tunggu && x.kataLaluan).pop();
    if (sedia) return { jenis, idDelima: id, kataLaluan: sedia.kataLaluan, masa: sedia.masa, sedia: true };
    const masa = masaKini_(), kataLaluan = kataLaluan_(), baris = new Array(t.lebar).fill('');
    const isi = { id: 'dl' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), masa, jenis: jenis === 'murid' ? 'Murid' : 'Guru', nama: padan.nama, idDelima: id,
      kelas: padan.kelas || '', kataLaluan, status: DL_STATUS.tunggu };
    Object.keys(isi).forEach(k => { baris[t.lajur[kecil_(DL_MEDAN[k])]] = nilaiSel_(isi[k]); });
    t.sh.getRange(t.sh.getLastRow() + 1, 1, 1, t.lebar).setValues([baris]);
    return { jenis, idDelima: id, kataLaluan, masa, sedia: false };
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ API admin ============================ */

/** {menunggu: [yang paling lama dahulu], selesai: [DL_MAKS_SELESAI yang terbaharu, tanpa kata laluan]}. */
function senarai_() {
  const semua = permohonan_(tab_(false));
  const ringkas = (x, penuh) => {
    const o = { id: x.id, masa: x.masa, jenis: x.jenis, nama: x.nama, idDelima: x.idDelima, kelas: x.kelas, status: x.status };
    if (penuh) o.kataLaluan = x.kataLaluan; else { o.pada = x.pada; o.oleh = x.oleh; o.catatan = x.catatan; }
    return o;
  };
  return { menunggu: semua.filter(x => x.status === DL_STATUS.tunggu).map(x => ringkas(x, true)),
    selesai: semua.filter(x => x.status !== DL_STATUS.tunggu).slice(-DL_MAKS_SELESAI).reverse().map(x => ringkas(x, false)) };
}
/** ADMIN: senarai permohonan. */
function senarai() {
  wajibAdmin_('melihat permohonan reset ID DELIMa');
  return senarai_();
}
/** ADMIN: bilangan permohonan yang menunggu (lencana pada jubin portal). */
function bilMenunggu() {
  wajibAdmin_('melihat permohonan reset ID DELIMa');
  const t = tab_(false);
  if (!t || t.sh.getLastRow() < 2) return { menunggu: 0 };
  const status = t.sh.getRange(2, t.lajur[kecil_(DL_MEDAN.status)] + 1, t.sh.getLastRow() - 1, 1).getDisplayValues();
  return { menunggu: status.filter(r => ruang_(r[0]) === DL_STATUS.tunggu).length };
}
function tindakan_(id, status, catatan, perbuatan) {
  const emel = wajibAdmin_(perbuatan);
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const t = tab_(false), x = permohonan_(t).filter(p => p.id === String(id || ''))[0];
    if (!x) throw new Error('Permohonan tidak dijumpai. Muat semula senarai.');
    if (x.status !== DL_STATUS.tunggu) throw new Error('Permohonan ini sudah ' + (x.status === DL_STATUS.selesai ? 'ditandakan selesai' : 'ditolak') + (x.oleh ? ' oleh ' + x.oleh : '') + '.');
    // kata laluan sementara tidak disimpan selepas tindakan diambil
    tulis_(t, x.baris, { status, pada: masaKini_(), oleh: emel, catatan: ruang_(catatan).slice(0, 200), kataLaluan: '' });
    SpreadsheetApp.flush();
    return senarai_();
  } finally {
    kunci.releaseLock();
  }
}
/** ADMIN: kata laluan sudah direset dalam konsol DELIMa → status Selesai; kata laluan sementara dipadam daripada tab. */
function selesai(id, catatan) { return tindakan_(id, DL_STATUS.selesai, catatan, 'menandakan permohonan selesai'); }
/** ADMIN: permohonan tidak akan diproses → status Ditolak; kata laluan sementara dipadam daripada tab. */
function tolak(id, catatan) { return tindakan_(id, DL_STATUS.tolak, catatan, 'menolak permohonan'); }

/* ============================ Ujian (Run dari editor — juga meminta kebenaran) ============================ */

function delimaUji() {
  Logger.log('Sheet: %s', ss_().getName());
  try {
    const jd = jadual_(DL_TAB.murid), iNama = lajurPeranan_(jd, 'nama'), iKp = lajurPeranan_(jd, 'kp');
    const lajurEmel = jd.tajuk.map((h, i) => i).filter(i => DL_POLA_EMEL.test(kecil_(jd.tajuk[i])));
    Logger.log('Tab %s: %s baris data (tajuk pada baris %s) | lajur nama: %s | lajur No. KP: %s | lajur ID DELIMa / emel: %s | tingkatan: %s | kelas: %s', DL_TAB.murid, String(jd.n), String(jd.mula - 1),
      iNama < 0 ? 'TIADA' : '"' + jd.tajuk[iNama] + '"', iKp < 0 ? 'tiada (No. KP disemak dalam tab ' + DL_TAB.apdm + ')' : '"' + jd.tajuk[iKp] + '"',
      lajurEmel.length ? lajurEmel.map(i => '"' + jd.tajuk[i] + '"').join(', ') : 'TIADA (murid tidak dapat disahkan)',
      lajurPeranan_(jd, 'tingkatan') < 0 ? 'tiada' : '"' + jd.tajuk[lajurPeranan_(jd, 'tingkatan')] + '"', lajurPeranan_(jd, 'kelas') < 0 ? 'tiada' : '"' + jd.tajuk[lajurPeranan_(jd, 'kelas')] + '"');
    if (iNama >= 0) {
      const nama = lajur_(jd, iNama), kp = lajur_(jd, iKp), ada = {};
      lajurEmel.forEach(i => lajur_(jd, i).forEach((sel, n) => { if (emelDalam_(sel).some(e => e.slice(e.indexOf('@') + 1) === DL_DOMAIN)) ada[n] = 1; }));
      // tab APDM: nama → ada No. KP; nama yang berulang dalam tab Users tidak boleh disahkan melalui APDM
      let namaKp = null, ralatApdm = '';
      try {
        const ja = jadual_(DL_TAB.apdm), aNama = lajurPeranan_(ja, 'nama'), aKp = lajurPeranan_(ja, 'kp');
        Logger.log('Tab %s: %s baris data (tajuk pada baris %s) | lajur nama: %s | lajur No. KP: %s', DL_TAB.apdm, String(ja.n), String(ja.mula - 1),
          aNama < 0 ? 'TIADA' : '"' + ja.tajuk[aNama] + '"', aKp < 0 ? 'TIADA' : '"' + ja.tajuk[aKp] + '"');
        if (aNama >= 0 && aKp >= 0) {
          namaKp = Object.create(null);
          const an = lajur_(ja, aNama), ak = lajur_(ja, aKp);
          let kp12 = 0;
          an.forEach((x, n) => { const k = kunciKp_(ak[n]); if (!ruang_(x) || k.length < 6) return; namaKp[kunciNama_(x)] = 1; if (/^\d{12}$/.test(k)) kp12++; });
          Logger.log('  %s murid APDM ada No. KP 12 digit', String(kp12));
        }
      } catch (e) { ralatApdm = e.message; Logger.log('Tab %s: RALAT %s', DL_TAB.apdm, e.message); }
      const bilNama = Object.create(null);
      nama.forEach(x => { const k = kunciNama_(x); if (k) bilNama[k] = (bilNama[k] || 0) + 1; });
      let murid = 0, adaId = 0, kpUsers = 0, melaluiApdm = 0, tiadaApdm = 0, senama = 0;
      const contohTiada = [];
      nama.forEach((x, n) => {
        if (!ruang_(x)) return;
        murid++;
        if (!ada[n]) return;
        adaId++;
        const k = kunciNama_(x);
        if (kunciKp_(kp[n]).length >= 6) kpUsers++;
        else if (namaKp && namaKp[k] && bilNama[k] === 1) melaluiApdm++;
        else if (namaKp && namaKp[k]) senama++;
        else { tiadaApdm++; if (contohTiada.length < 8) contohTiada.push(ruang_(x)); }
      });
      Logger.log('  %s murid dalam tab %s | %s ada ID DELIMa @%s | BOLEH MEMOHON: %s (No. KP dalam tab %s: %s; melalui nama yang sama dalam tab %s: %s)', String(murid), DL_TAB.murid,
        String(adaId), DL_DOMAIN, String(kpUsers + melaluiApdm), DL_TAB.murid, String(kpUsers), DL_TAB.apdm, String(melaluiApdm));
      Logger.log('  tidak boleh memohon: %s tiada nama yang sama dengan No. KP dalam tab %s (bekas murid, atau ejaan nama berbeza)%s | %s nama berulang dalam tab %s%s', String(tiadaApdm), DL_TAB.apdm,
        contohTiada.length ? ', cth ' + contohTiada.join('; ') : '', String(senama), DL_TAB.murid, ralatApdm ? ' | APDM tidak dapat dibaca' : '');
    }
  } catch (e) { Logger.log('Tab %s: RALAT %s', DL_TAB.murid, e.message); }
  try {
    const jd = jadual_(DL_TAB.guru, DL_GURU_TAB_GID), iNama = lajurPeranan_(jd, 'nama');
    const lajurTel = jd.tajuk.map((h, i) => i).filter(i => DL_POLA_TEL.test(kecil_(jd.tajuk[i])) && !DL_POLA_TEL_BUKAN.test(kecil_(jd.tajuk[i])));
    Logger.log('Tab %s: %s baris data | lajur nama: %s | lajur telefon bimbit: %s', DL_TAB.guru, String(jd.n), iNama < 0 ? 'TIADA' : '"' + jd.tajuk[iNama] + '"',
      lajurTel.length ? lajurTel.map(i => '"' + jd.tajuk[i] + '"').join(', ') : 'TIADA (guru tidak dapat disahkan)');
    const v = jd.n ? jd.sh.getRange(jd.mula, 1, jd.n, jd.lebar).getDisplayValues() : [];
    let guru = 0, lengkap = 0;
    v.forEach(r => {
      if (iNama < 0 || !ruang_(r[iNama])) return;
      guru++;
      const adaId = r.some(sel => emelDalam_(sel).some(e => e.slice(e.indexOf('@') + 1) === DL_DOMAIN));
      const adaTel = lajurTel.some(i => String(r[i]).split(/[\/,;]|\batau\b/i).some(x => /^\d{8,11}$/.test(kunciTel_(x))));
      if (adaId && adaTel) lengkap++;
    });
    Logger.log('  %s guru | %s ada ID DELIMa @%s dan nombor telefon yang sah (boleh memohon)', String(guru), String(lengkap), DL_DOMAIN);
  } catch (e) { Logger.log('Tab %s: RALAT %s', DL_TAB.guru, e.message); }
  const t = tab_(true), semua = permohonan_(t);
  Logger.log('Tab "%s": %s permohonan | %s menunggu', DL_TAB_MOHON, String(semua.length), String(semua.filter(x => x.status === DL_STATUS.tunggu).length));
  Logger.log('Contoh kata laluan sementara: %s', [1, 2, 3, 4, 5].map(() => kataLaluan_()).join(', '));
  DL_ADMIN_EMEL.forEach(e => Logger.log('Admin: %s', e));
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + DL_FIREBASE_API_KEY, {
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
  stCatat_((hasil.admin ? 'ADMIN' : 'AWAM'), SESI_ ? SESI_.email : '');
}
/** ADMIN MyKUSESS: statistik penggunaan modul ini → {modul, versi, hariIni, hari: [{t, buka, pengguna}]}. */
function statistik() {
  if (!SESI_ || !SESI_.email || !(adminTetap_(SESI_.email))) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'delima', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
