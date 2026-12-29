/**
 * e-Relief MyKUSESS — API borang ketidakhadiran guru (Apps Script Web App)
 *
 * Antara muka e-Relief dihoskan di Firebase (https://mykusess.web.app/erelief/) dan guru log masuk dengan
 * akaun Google melalui Firebase Authentication (projek "mykusess"). Skrip ini ialah API JSON nipis ke:
 *   - Rekod:     Google Sheet ER_SPREADSHEET_ID, tab "e-Relief" (lajur sama seperti app AppSheet sedia ada:
 *                Timestamp, Nama, Mengapa tidak hadir, Tarikh cuti bermula, Tarikh cuti berakhir, Penganjur,
 *                Tempat, Nota:, Adakah perlu direlief?, Alamat e-mail, Jenis Dokumen, Muat Naik Dokumen, Muat Naik Imej)
 *   - Lampiran:  PDF → folder ER_FOLDER_PDF, gambar → folder ER_FOLDER_IMEJ (private)
 *   - Guru:      tab UsersGuru dalam sheet guru (ER_GURU_SPREADSHEET_ID)
 *
 * AKSES — setiap panggilan mesti membawa token ID Firebase yang disahkan dengan Google (accounts:lookup).
 *   - Emel log masuk dicari pada SEMUA lajur tab UsersGuru; nama pada baris yang sepadan digunakan untuk semua proses
 *     (borang, Rekod Saya, lampiran). Guru boleh log masuk dengan ID DELIMa atau emel @kusess.edu.my pada barisnya.
 *   - Hanya emel dalam tab UsersGuru (atau admin MyKUSESS dalam ER_ADMIN_EMEL) boleh menggunakan e-Relief.
 *   - Tetapan borang hanya boleh diubah oleh admin MyKUSESS.
 *   - Lampiran hanya boleh dibuka oleh guru berkenaan, orang yang mengisi borang itu, atau admin.
 *   - Guru (atau pengisi borang) hanya boleh MENAMBAH lampiran pada rekodnya; butiran lain kekal.
 *   - Hanya admin MyKUSESS boleh mengubah butiran rekod (sebab, penganjur, tempat, relief, jenis dokumen, nota, ganti
 *     lampiran) dan memadam rekod. Nama, tarikh dan Timestamp tidak boleh diubah kerana status lewat dikira daripadanya.
 *   - Rekod hanya boleh dipadam oleh admin MyKUSESS: baris dipindahkan ke tab "e-Relief Dipadam" (dengan masa dan
 *     emel admin) dan lampirannya dialihkan ke Tong Sampah Drive.
 *   - Rekod Saya: rekod guru yang log masuk sahaja. Analisis: ringkasan semua rekod (tanpa nota, tempat, emel
 *     atau lampiran) untuk semua guru dalam UsersGuru, sama seperti tab Senarai.
 *   - Penggantian: jadual guru ganti satu hari daripada tab "Penggantian" (dibaca sahaja) untuk semua guru dalam
 *     UsersGuru. Nombor WhatsApp guru ganti diambil daripada lajur telefon UsersGuru.
 *   - Analisis penggantian: ringkasan tab "Penggantian" (tanpa bilik, catatan atau nombor telefon) untuk semua guru
 *     dalam UsersGuru, sama seperti Analisis ketidakhadiran.
 *
 *   - PDF penggantian: fail PDF jadual ganti dalam satu folder Google Drive (dibaca sahaja; admin menetapkan foldernya dalam
 *     Tetapan) untuk semua guru dalam UsersGuru, dipaparkan sebagai kalendar bulanan. Hanya fail PDF dalam folder itu dihidangkan.
 *
 * KELAJUAN — hanya rekod dalam tempoh yang diminta dibaca penuh: lajur Nama & tarikh dibaca dahulu untuk mencari
 * baris yang berkenaan, kemudian baris itu sahaja dibaca. Senarai tempoh lalai dihantar bersama muatAwal.
 * Senarai guru (UsersGuru) dicache 6 jam, token log masuk hingga tamat tempohnya, zon masa Sheet 6 jam; senarai guru,
 * tetapan dan zon masa dibaca sekali sahaja bagi setiap panggilan. Admin menekan Muat semula → UsersGuru dibaca semula.
 *
 * LEWAT — borang untuk cuti yang bermula pada hari H dikira lewat jika diisi selepas jam `jamLewat` (lalai 14:00)
 * pada hari H-1. Status dikira daripada lajur Timestamp dan Tarikh cuti bermula (tiada lajur tambahan ditulis).
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh EDIT Sheet rekod & dua folder lampiran, dan LIHAT sheet guru.
 */

const VERSI = '1.12.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';
/** Google Sheet rekod dan tab e-Relief (gid digunakan jika tab ditukar nama). */
const ER_SPREADSHEET_ID = '1XU3BRvKWlwcWDyoDAqGKDzTi1bS60uUhVmciCdwvzBU';
const ER_TAB = 'e-Relief';
const ER_TAB_GID = 620543778;
/** Rekod yang dipadam oleh admin dipindahkan ke tab ini (dicipta apabila rekod pertama dipadam). */
const ER_TAB_DIPADAM = 'e-Relief Dipadam';
/** Tab jadual penggantian (guru ganti). DIBACA SAHAJA oleh skrip ini; diisi oleh penyusun jadual ganti. */
const ER_TAB_GANTI = 'Penggantian';
/** Folder Google Drive untuk lampiran. */
const ER_FOLDER_PDF = '1pTDfgWYmVX2eDPTkSZH_v3-BBUr0A4P_';
const ER_FOLDER_IMEJ = '1h4j1MOtU8x2MOG8UoqT07FSOQCV_Cna0';
/** Folder PDF jadual ganti (tab Penggantian → PDF penggantian). Lalai; admin boleh menukarnya dalam tab Tetapan. Dibaca sahaja. */
const ER_FOLDER_PDF_GANTI = '1_rwn7UyhVVfHQ87av9hn5sG96QeEGwbh';
const ER_MAKS_PDF_GANTI = 15 * 1024 * 1024;     // PDF penggantian yang lebih besar tidak dihidangkan
/** Sheet guru: hanya emel dalam tab ini boleh menggunakan e-Relief. */
const ER_GURU_SPREADSHEET_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const ER_GURU_TAB = 'UsersGuru';
const ER_GURU_TAB_GID = 92582127;
/** Admin MyKUSESS: boleh mengubah tetapan borang. Samakan dengan firestore.rules & public/config.js. */
const ER_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const ER_URL = 'https://mykusess.web.app/erelief/';
/** Firebase: projek yang mengeluarkan token & kunci web (awam; sama dengan public/firebase-config.js). */
const ER_FIREBASE_PROJECT = 'mykusess';
const ER_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
/** Semua masa direkod dan dibandingkan dalam waktu Malaysia. */
const ER_TZ = 'Asia/Kuala_Lumpur';
/** Saiz maksimum lampiran (bait). */
const ER_MAKS_PDF = 5 * 1024 * 1024;
const ER_MAKS_IMEJ = 5 * 1024 * 1024;
const ER_MAKS_HARI = 366;

/* Cache skrip (CacheService): paling lama 6 jam bagi setiap nilai, dan 100 KB bagi setiap kunci. */
const ER_CACHE_GURU = 'er_guru_v4';
const ER_CACHE_GURU_SAAT = 21600;        // senarai guru (tab UsersGuru): 6 jam
const ER_CACHE_GURU_SEMAK_MS = 60000;    // emel tidak dikenali / admin menekan Muat semula: UsersGuru dibaca semula, paling kerap sekali seminit
const ER_CACHE_TOKEN_SAAT = 3600;        // token ID Firebase: hingga tamat tempohnya (paling lama sejam)
const ER_CACHE_ZON = 'er_zon_v1';
const ER_CACHE_ZON_SAAT = 21600;         // zon masa & lokaliti Sheet rekod: 6 jam
const ER_CACHE_KUNCI_SAAT = 21600;       // lajur kunci UsersGuru (Ref AppSheet): 6 jam
const ER_CACHE_PDF_GANTI = 'er_pdfganti_v1';
const ER_CACHE_PDF_GANTI_SAAT = 300;     // senarai fail PDF penggantian: 5 minit
const ER_CACHE_KEPING = 30000;           // aksara bagi setiap keping cache: ≤ 90 KB walaupun setiap aksara 3 bait

/** Lajur tab e-Relief: [kunci, tajuk lajur dalam Sheet, pola pengesanan jika tajuk sedikit berbeza]. */
const ER_LAJUR = [
  ['masa', 'Timestamp', /^(timestamp|cap masa|masa keyin)$/],
  ['nama', 'Nama', /^nama( guru)?$/],
  ['sebab', 'Mengapa tidak hadir', /^mengapa tidak hadir|^sebab/],
  ['mula', 'Tarikh cuti bermula', /bermula|^tarikh mula/],
  ['hingga', 'Tarikh cuti berakhir', /berakhir|^hingga|^tarikh akhir/],
  ['penganjur', 'Penganjur', /^penganjur/],
  ['tempat', 'Tempat', /^tempat/],
  ['nota', 'Nota:', /^nota/],
  ['relief', 'Adakah perlu direlief?', /direlief|perlu.*relief/],
  ['emel', 'Alamat e-mail', /^alamat e-?m|^e-?mail|^e-?mel/],
  ['jenisDokumen', 'Jenis Dokumen', /^jenis dokumen/],
  ['dokumen', 'Muat Naik Dokumen', /^muat naik dokumen/],
  ['imej', 'Muat Naik Imej', /^muat naik (imej|gambar)/]
];

/** Lajur tab Penggantian: [kunci, tajuk lajur dalam Sheet, pola pengesanan jika tajuk sedikit berbeza]. */
const ER_LAJUR_GANTI = [
  ['tarikh', 'Tarikh', /^tarikh/],
  ['waktu', 'Waktu', /^waktu/],
  ['masa', 'Masa', /^masa/],
  ['tiada', 'Guru Tidak Hadir', /^guru (tidak hadir|tiada)/],
  ['kodTiada', 'Kod Tidak Hadir', /^kod (guru )?(tidak hadir|tiada)/],
  ['sebab', 'Sebab', /^sebab/],
  ['kelas', 'Kelas', /^kelas/],
  ['subjek', 'Subjek', /^(subjek|mata pelajaran)/],
  ['bilik', 'Bilik', /^(bilik|tempat)/],
  ['ganti', 'Guru Ganti', /^guru (ganti|pengganti|relief)/],
  ['status', 'Status', /^status/],
  ['catatan', 'Catatan', /^(catatan|nota)/],
  ['id', 'ID', /^id$/]
];
/** Lajur telefon bimbit guru dalam UsersGuru (cth "No Telefon", "NoTelefon"); talian pejabat / rumah / faks tidak dikira. */
const ER_POLA_TEL = /tel|phone|\bhp\b|bimbit|whatsapp/i;
const ER_POLA_TEL_BUKAN = /pejabat|ofis|office|rumah|faks|fax|sekolah/i;

/** Tetapan lalai borang. Admin MyKUSESS boleh mengubahnya dalam tab Tetapan (disimpan dalam Script Properties).
 *  Nilai pilihan mesti sama tepat dengan data sedia ada dalam Sheet (cth "Cuti Kecemasan  (EL)" ada dua ruang). */
const ER_TETAPAN_LALAI = {
  jamLewat: 14,
  tempoh: 'minggu',
  folderPdfGanti: ER_FOLDER_PDF_GANTI,      // id folder Drive PDF penggantian
  paparanGanti: 'pdf',                      // paparan lalai tab Penggantian: 'pdf' (PDF penggantian) atau 'jadual' (Jadual penggantian)
  // Sebab yang TIDAK memerlukan lampiran bukti. Lalai kosong: semua sebab memerlukan lampiran, dan rekod tanpa PDF / gambar
  // bertanda "Tiada lampiran" dalam tab Senarai. Admin memilih pengecualian dalam tab Tetapan.
  tanpaLampiran: [],
  amaranLewat: 'Borang untuk cuti hari berikutnya perlu diisi sebelum jam {jam}. Permohonan ini direkod sebagai LEWAT.',
  medan: {
    nama: { label: 'Nama', wajib: true, papar: true },
    sebab: { label: 'Sebab', wajib: true, papar: true },
    mula: { label: 'Tarikh cuti bermula', wajib: true, papar: true },
    hingga: { label: 'Hingga', wajib: true, papar: true },
    penganjur: { label: 'Penganjur', wajib: false, papar: true },
    tempat: { label: 'Tempat', wajib: false, papar: true },
    relief: { label: 'Adakah perlu direlief?', wajib: true, papar: true },
    jenisDokumen: { label: 'Jenis Dokumen', wajib: false, papar: true },
    dokumen: { label: 'Muat Naik Dokumen', wajib: false, papar: true },
    imej: { label: 'Muat Naik Imej', wajib: false, papar: true },
    nota: { label: 'Nota:', wajib: false, papar: true }
  },
  pilihan: {
    sebab: ['Cuti Sakit (MC)', 'Cuti Rehat Khas (CRK)', 'Guru Pengiring Pelajar (IRING)', 'Mesyuarat Dalaman (MEETING INT)',
      'Mesyuarat Di Luar (MEETING EXT)', 'Kursus (KURSUS)', 'Bengkel (BENGKEL)', 'Taklimat (TAKLIMAT)', 'Guru Bertugas Pagi (GB1)',
      'Guru Bertugas Petang (GB2)', 'Urusan Rasmi Dalaman (INT PROG)', 'Urusan Rasmi di Luar (EXT PROG)', 'Appointment/time slip (APPO)',
      'Cuti Tanpa Rekod (CTR)', 'Cuti Tanpa Gaji (CTG)', 'Cuti Bersalin (MATERNITY)', 'Pindah Sekolah (PINDAH)',
      'Pengawas Peperiksaan Awam (INVIGILATE)', 'Lawatan Penandaarasan (VISIT)', 'Cuti Kecemasan  (EL)', 'Cuti Kuarantin (KUARANTIN)',
      'Umrah/Haji (UH)', 'Alasan Tidak Diketahui (UNKNOWN)'],
    penganjur: ['KPM', 'JPN', 'PPD', 'LAIN-LAIN AGENSI KERAJAAN', 'LAIN-LAIN AGENSI BUKAN KERAJAAN', 'SEKOLAH', 'PERSATUAN GURU'],
    relief: ['Ya', 'Tidak. Ada guru lain yang akan ganti suka sama suka (Jual beli kelas)'],
    jenisDokumen: ['Surat Panggilan', 'Sijil Cuti Sakit', 'Tangkap Layar Permohonan', 'Jadual Bertugas', 'Lain-lain eviden']
  }
};
/** Medan teras: sentiasa dipapar dan wajib (hanya label boleh diubah). */
const ER_MEDAN_TERAS = ['nama', 'sebab', 'mula', 'hingga'];
const ER_TEMPOH = ['hari', 'minggu', 'bulan'];
const ER_PAPARAN_GANTI = ['pdf', 'jadual'];

/* ============================ Web app (API JSON) ============================ */

let SESI_ = null;
let SS_ = null;
let GURU_ = null;          // senarai guru: dibaca (cache / Sheet) sekali sahaja bagi setiap panggilan
let TETAPAN_ = null;       // tetapan borang: dibaca sekali sahaja bagi setiap panggilan

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const ER_API = { statistik, muatAwal, senarai, penggantian, pdfGanti, failPdfGanti, rekodSaya, analisis, analisisGanti, hantar, kemaskini, padam, lampiran, simpanTetapan };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SS_ = null; TAB_ = null; ZON_ = null; SESI_ = null; GURU_ = null; TETAPAN_ = null;     // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(ER_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = ER_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;            // masa pemprosesan pelayan
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const q = (e && e.parameter) || {};
  if (q.ics) return icsGet_(q);
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'e-Relief MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================ Fail .ics (Simpan ke kalendar iPhone) ============================ */

/**
 * GET ?ics=1&t=tajuk&m=mula&a=tamat&l=tempat&d=catatan&u=id → satu acara iCalendar (text/calendar).
 * iPhone hanya memaparkan "Tambah ke Kalendar" terus apabila fail .ics dibuka daripada URL sebenar dengan jenis
 * text/calendar; fail yang dibina dalam pelayar (blob) dimuat turun. Tiada token dan tiada data Sheet dibaca:
 * semua butiran datang daripada pautan (dibina oleh antara muka) dan hanya dibentuk semula sebagai acara.
 * Masa: m/a sama ada "yyyyMMddTHHmmssZ" (UTC) atau "yyyyMMdd" (sepanjang hari, tarikh tamat tidak termasuk).
 */
function icsGet_(q) {
  const teks = (v, maks, baris) => String(v == null ? '' : v).replace(baris ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maks);
  const m = String(q.m || ''), a = String(q.a || ''), masa = /^\d{8}T\d{6}Z$/, hari = /^\d{8}$/;
  const sah = (masa.test(m) && masa.test(a) || hari.test(m) && hari.test(a)) && a > m && tarikhSah_(m.slice(0, 4) + '-' + m.slice(4, 6) + '-' + m.slice(6, 8)) &&
    tarikhSah_(a.slice(0, 4) + '-' + a.slice(4, 6) + '-' + a.slice(6, 8));
  const tajuk = teks(q.t, 150);
  if (!sah || !tajuk) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Pautan kalendar tidak sah.' })).setMimeType(ContentService.MimeType.JSON);
  }
  const ics = teksIcs_({ id: teks(q.u, 80) || m, tajuk, tempat: teks(q.l, 100), catatan: teks(q.d, 1500, true), mula: m, tamat: a, bermasa: masa.test(m) });
  return ContentService.createTextOutput(ics).setMimeType(ContentService.MimeType.ICAL);
}

/** Teks iCalendar satu acara; sama dengan teksIcs dalam public/erelief/index.html (peringatan 10 minit jika bermasa). */
function teksIcs_(a) {
  const lari = s => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyKUSESS//e-Relief//MS', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + String(a.id).replace(/[^A-Za-z0-9._-]+/g, '-') + '@erelief.mykusess', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z']
    .concat(a.bermasa ? ['DTSTART:' + a.mula, 'DTEND:' + a.tamat] : ['DTSTART;VALUE=DATE:' + a.mula, 'DTEND;VALUE=DATE:' + a.tamat],
      ['SUMMARY:' + lari(a.tajuk), a.tempat ? 'LOCATION:' + lari(a.tempat) : '', 'DESCRIPTION:' + lari(a.catatan)],
      a.bermasa ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + lari(a.tajuk), 'TRIGGER:-PT10M', 'END:VALARM'] : [],
      ['END:VEVENT', 'END:VCALENDAR']).filter(Boolean).join('\r\n') + '\r\n';
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(ER_SPREADSHEET_ID);
  return SS_;
}

/* ============================ Cache skrip (nilai besar dipecah) ============================ */

/** Pecah teks kepada keping ≤ ER_CACHE_KEPING aksara (pasangan pengganti UTF-16 tidak dipisahkan). */
function kepingCache_(teks) {
  const keping = [];
  let i = 0;
  while (i < teks.length) {
    let j = Math.min(teks.length, i + ER_CACHE_KEPING);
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

/* ============================ Pengesahan token Firebase ============================ */

function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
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
  const kunci = 'er_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== ER_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + ER_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + ER_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + ER_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = kecil_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(ER_CACHE_TOKEN_SAAT, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Guru (tab UsersGuru) & akses ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function adalahEmel_(x) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x || '').trim()); }
function adminTetap_(emel) { return ER_ADMIN_EMEL.map(kecil_).indexOf(kecil_(emel)) >= 0; }

/** Semua alamat emel dalam satu sel (sel boleh mengandungi lebih daripada satu emel, dipisah koma / ruang / baris). */
function emelDalam_(teks) {
  return (String(teks == null ? '' : teks).match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []).map(kecil_);
}

/**
 * Nombor untuk wa.me (kod negara tanpa +) daripada sel telefon Malaysia; '' jika tiada nombor yang sah.
 * Sel boleh mengandungi lebih daripada satu nombor (dipisah / , ; atau "atau"): nombor bimbit (601…) diutamakan,
 * selainnya nombor sah yang pertama.
 */
function nomborWs_(sel) {
  const sah = [];
  String(sel == null ? '' : sel).split(/[\/,;]|\batau\b/i).forEach(bahagian => {
    let d = bahagian.replace(/\D/g, '');
    if (/^0\d{8,10}$/.test(d)) d = '6' + d;              // 019-111 2222 → 60191112222
    else if (/^1\d{8,9}$/.test(d)) d = '60' + d;         // sifar di hadapan hilang dalam Sheet: 191112222
    if (/^\d{10,15}$/.test(d)) sah.push(d);
  });
  return sah.filter(d => /^601/.test(d))[0] || sah[0] || '';
}

/**
 * Baca tab UsersGuru: {baris: [[sel…]], nama: [...], emel: [[emel…]], tel: [nombor wa.me…], petaEmel: {emel: indeks}, lajurNama, ralat}.
 * Setiap baris guru mesti ada nama dan sekurang-kurangnya satu emel. SEMUA emel pada baris itu (mana-mana lajur, cth
 * ID DELIMa @moe-dl.edu.my dan emel @kusess.edu.my) merujuk guru yang sama, jadi guru boleh log masuk dengan mana-mana
 * satu. Emel yang muncul pada baris guru yang BERLAINAN (cth emel pejabat) tidak dikira akaun peribadi (petaEmel = -1).
 * `tel` = nombor WhatsApp daripada lajur telefon bimbit (jika ada), untuk butang WhatsApp guru ganti.
 * Dicache 6 jam (ralat 2 minit) dan diambil sekali sahaja bagi setiap panggilan. `segar` = baca UsersGuru semula sekarang;
 * jika bacaan semula itu gagal, salinan yang baik dikekalkan. `dibaca` / `disemak` = bila UsersGuru dibaca / cuba dibaca.
 */
function guru_(segar) {
  if (GURU_ && !segar) return GURU_;
  let lama = GURU_;
  if (!lama) {
    const simpan = cacheAmbil_(ER_CACHE_GURU);
    if (simpan) { try { const c = JSON.parse(simpan); if (c && Array.isArray(c.baris) && c.petaEmel) lama = c; } catch (e) {} }
  }
  if (lama && !segar) { GURU_ = lama; return lama; }
  const kini = Date.now();
  const out = { baris: [], nama: [], emel: [], tel: [], petaEmel: {}, lajurNama: -1, ralat: '', dibaca: kini, disemak: kini };
  try {
    const ss = SpreadsheetApp.openById(ER_GURU_SPREADSHEET_ID);
    let sh = ss.getSheetByName(ER_GURU_TAB);
    if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === ER_GURU_TAB_GID) || null;
    if (!sh) throw new Error('Tab "' + ER_GURU_TAB + '" tidak dijumpai dalam sheet guru.');
    const v = sh.getDataRange().getDisplayValues();
    let kepala = -1;
    for (let i = 0; i < Math.min(10, v.length) && kepala < 0; i++) {
      const j = v[i].findIndex(x => /^nama\b/.test(kecil_(x)));
      if (j >= 0) { kepala = i; out.lajurNama = j; }
    }
    if (kepala < 0) throw new Error('Lajur "Nama" tidak dijumpai dalam tab ' + ER_GURU_TAB + '.');
    const lajurTel = v[kepala].map((x, j) => j).filter(j => ER_POLA_TEL.test(v[kepala][j]) && !ER_POLA_TEL_BUKAN.test(v[kepala][j]));
    for (let r = kepala + 1; r < v.length; r++) {
      const nama = ruang_(v[r][out.lajurNama]);
      const emelBaris = [];
      v[r].forEach(sel => emelDalam_(sel).forEach(e => { if (emelBaris.indexOf(e) < 0) emelBaris.push(e); }));
      if (!nama || !emelBaris.length) continue;
      const i = out.baris.length;
      out.baris.push(v[r].slice(0, 20).map(x => String(x).trim()));     // sel mentah: nilai kunci ditulis tepat seperti dalam Sheet
      out.nama.push(nama);
      out.emel.push(emelBaris);
      out.tel.push(lajurTel.map(j => nomborWs_(v[r][j])).filter(String)[0] || '');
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
    const baki = Math.floor(ER_CACHE_GURU_SAAT - (kini - (lama.dibaca || kini)) / 1000);
    cacheSimpan_(ER_CACHE_GURU, JSON.stringify(lama), Math.max(60, Math.min(ER_CACHE_GURU_SAAT, baki)));
    GURU_ = lama;
    return lama;
  }
  cacheSimpan_(ER_CACHE_GURU, JSON.stringify(out), out.ralat ? 120 : ER_CACHE_GURU_SAAT);
  GURU_ = out;
  return out;
}

/** Sudah lebih seminit sejak UsersGuru kali terakhir dibaca (atau cuba dibaca)? */
function guruBasi_(g) { return Date.now() - (g.disemak || g.dibaca || 0) >= ER_CACHE_GURU_SEMAK_MS; }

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
      : guruPindah_(g, emel) ? 'TIADA_AKSES: Akaun ' + emel + ' bertanda TPS (telah pindah sekolah) dalam senarai guru ' + NAMA_SEKOLAH + ', jadi akses ke e-Relief sudah ditamatkan. Jika ini silap, hubungi admin MyKUSESS.'
      : 'TIADA_AKSES: Akaun ' + emel + ' tiada dalam senarai guru ' + NAMA_SEKOLAH + '. e-Relief hanya untuk guru sekolah ini.');
  }
  return { emel, nama: saya ? saya.nama : (SESI_.nama || emel), admin, guru: saya };
}

function wajibAdmin_() {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh mengubah tetapan e-Relief.');
  return saya;
}

/* ============================ Tetapan borang ============================ */

function salin_(o) { return JSON.parse(JSON.stringify(o)); }
/** ID folder Google Drive daripada pautan (…/folders/<id>, …?id=<id>) atau ID itu sendiri; '' jika tidak sah. */
function idFolder_(x) {
  const s = String(x == null ? '' : x).trim();
  const m = /folders\/([A-Za-z0-9_-]{20,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{20,})/.exec(s) || /^([A-Za-z0-9_-]{20,})$/.exec(s);
  return m ? m[1] : '';
}

/** Bersihkan tetapan yang dihantar admin (atau yang disimpan): hanya kunci yang dikenali, jenis & had yang sah. */
function kemasTetapan_(t) {
  const out = salin_(ER_TETAPAN_LALAI);
  t = t && typeof t === 'object' ? t : {};
  const jam = Number(t.jamLewat);
  if (isFinite(jam) && jam >= 0 && jam <= 23) out.jamLewat = Math.floor(jam);
  if (ER_TEMPOH.indexOf(t.tempoh) >= 0) out.tempoh = t.tempoh;
  if (idFolder_(t.folderPdfGanti)) out.folderPdfGanti = idFolder_(t.folderPdfGanti);
  if (ER_PAPARAN_GANTI.indexOf(t.paparanGanti) >= 0) out.paparanGanti = t.paparanGanti;
  const amaran = ruang_(t.amaranLewat).slice(0, 300);
  if (amaran) out.amaranLewat = amaran;
  const medan = t.medan && typeof t.medan === 'object' ? t.medan : {};
  Object.keys(out.medan).forEach(k => {
    const m = medan[k] && typeof medan[k] === 'object' ? medan[k] : {};
    const label = ruang_(m.label).slice(0, 60);
    if (label) out.medan[k].label = label;
    if (ER_MEDAN_TERAS.indexOf(k) < 0) {
      if (typeof m.papar === 'boolean') out.medan[k].papar = m.papar;
      if (typeof m.wajib === 'boolean') out.medan[k].wajib = m.wajib;
      if (!out.medan[k].papar) out.medan[k].wajib = false;
    }
  });
  if (Array.isArray(t.tanpaLampiran)) {
    const ada = {};
    t.tanpaLampiran.forEach(x => {
      const v = String(x == null ? '' : x).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120), n = kecil_(ruang_(v));
      if (!v || ada[n] || out.tanpaLampiran.length >= 60) return;
      ada[n] = 1; out.tanpaLampiran.push(v);
    });
  }
  const pilihan = t.pilihan && typeof t.pilihan === 'object' ? t.pilihan : {};
  Object.keys(out.pilihan).forEach(k => {
    if (!Array.isArray(pilihan[k])) return;
    const ada = {}, senarai = [];
    pilihan[k].forEach(x => {
      // ruang berganda dikekalkan (cth "Cuti Kecemasan  (EL)") supaya sepadan dengan rekod sedia ada
      const v = String(x == null ? '' : x).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
      const n = kecil_(ruang_(v));
      if (!v || ada[n]) return;
      ada[n] = 1; senarai.push(v);
    });
    if (senarai.length && senarai.length <= 60) out.pilihan[k] = senarai;
  });
  return out;
}

function tetapan_() {
  if (TETAPAN_) return TETAPAN_;
  let simpan = null;
  try { simpan = JSON.parse(PropertiesService.getScriptProperties().getProperty('ER_TETAPAN') || 'null'); } catch (e) {}
  const t = kemasTetapan_(simpan);
  if (simpan && simpan.skema !== 2) t.tempoh = ER_TETAPAN_LALAI.tempoh;     // disimpan sebelum v1.2: paparan lalai kini minggu
  if (simpan && simpan.dikemasKini) { t.dikemasKini = String(simpan.dikemasKini); t.oleh = String(simpan.oleh || ''); }
  TETAPAN_ = t;
  return t;
}

/** ADMIN: simpan tetapan borang. Hantar null untuk kembali kepada tetapan lalai. */
function simpanTetapan(t) {
  const saya = wajibAdmin_();
  const p = PropertiesService.getScriptProperties();
  if (t === null || t === undefined) { p.deleteProperty('ER_TETAPAN'); TETAPAN_ = null; try { CacheService.getScriptCache().remove(ER_CACHE_PDF_GANTI); } catch (e) {} return tetapan_(); }
  if (typeof t !== 'object') throw new Error('Tetapan tidak sah.');
  ['sebab', 'penganjur', 'relief', 'jenisDokumen'].forEach(k => {
    const s = t.pilihan && t.pilihan[k];
    if (s !== undefined && (!Array.isArray(s) || !s.filter(x => ruang_(x)).length)) throw new Error('Senarai pilihan "' + k + '" tidak boleh kosong.');
    if (Array.isArray(s) && s.length > 60) throw new Error('Terlalu banyak pilihan "' + k + '" (maksimum 60).');
  });
  if (ruang_(t.folderPdfGanti) && !idFolder_(t.folderPdfGanti)) throw new Error('Pautan folder PDF penggantian tidak sah. Tampal pautan folder Google Drive itu (…/folders/…).');
  const kemas = kemasTetapan_(t), folderKini = tetapan_().folderPdfGanti;
  if (t.folderPdfGanti === undefined) kemas.folderPdfGanti = folderKini;       // tidak dihantar (antara muka lama): folder semasa dikekalkan
  if (t.paparanGanti === undefined) kemas.paparanGanti = tetapan_().paparanGanti;
  if (kemas.folderPdfGanti !== folderKini) {
    try { DriveApp.getFolderById(kemas.folderPdfGanti).getName(); }
    catch (e) { throw new Error('Folder PDF penggantian itu tidak dapat dibuka oleh e-Relief. Kongsi folder itu (Pelihat) dengan akaun Google yang deploy API e-Relief, kemudian simpan semula.'); }
  }
  kemas.dikemasKini = masaKini_();
  kemas.oleh = saya.emel;
  kemas.skema = 2;
  const teks = JSON.stringify(kemas);
  if (teks.length > 9000) throw new Error('Tetapan terlalu panjang. Kurangkan bilangan atau panjang pilihan.');
  p.setProperty('ER_TETAPAN', teks);
  TETAPAN_ = null;
  try { CacheService.getScriptCache().remove(ER_CACHE_PDF_GANTI); } catch (e) {}       // folder mungkin bertukar
  return tetapan_();
}

/* ============================ Tarikh & masa (waktu Malaysia) ============================ */

function dua_(n) { return ('0' + n).slice(-2); }
function masaKini_() { return Utilities.formatDate(new Date(), ER_TZ, 'yyyy-MM-dd HH:mm:ss'); }
/**
 * Zon masa & lokaliti Sheet rekod → {tz, bulanDahulu, segar}. Kedua-duanya tetapan Sheet yang hampir tidak pernah berubah:
 * dicache 6 jam dan diambil sekali bagi setiap panggilan. `segar` = mesti dibaca daripada Sheet dalam panggilan ini
 * (digunakan sebelum menulis tarikh, supaya zon masa yang baru ditukar tidak menghasilkan masa yang salah).
 */
let ZON_ = null;
function zon_(segar) {
  if (ZON_ && (!segar || ZON_.segar)) return ZON_;
  const cache = CacheService.getScriptCache();
  if (!segar) {
    try {
      const c = JSON.parse(cache.get(ER_CACHE_ZON) || 'null');
      if (c && typeof c.tz === 'string' && c.tz) { ZON_ = { tz: c.tz, bulanDahulu: c.bulanDahulu === true, segar: false }; return ZON_; }
    } catch (e) {}
  }
  let tz = ER_TZ, bulanDahulu = false, lengkap = true;
  try { tz = ss_().getSpreadsheetTimeZone() || ER_TZ; } catch (e) { lengkap = false; }
  try { bulanDahulu = /^en_(US|PH|CA)?$|^en$/i.test(String(ss_().getSpreadsheetLocale() || '')); } catch (e) { lengkap = false; }
  ZON_ = { tz, bulanDahulu, segar: true };
  if (lengkap) { try { cache.put(ER_CACHE_ZON, JSON.stringify({ tz, bulanDahulu }), ER_CACHE_ZON_SAAT); } catch (e) {} }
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

/**
 * Lewat? Borang untuk cuti bermula pada `mula` mesti diisi selewat-lewatnya jam `jam`:00 pada hari sebelumnya.
 * @param {string} masa  "yyyy-MM-dd HH:mm:ss" masa borang diisi
 * @param {string} mula  "yyyy-MM-dd" tarikh cuti bermula
 */
function lewat_(masa, mula, jam) {
  if (!masa || !tarikhSah_(mula)) return false;
  return masa > tambahHari_(mula, -1) + ' ' + dua_(jam) + ':00:00';
}

/* ============================ Tab e-Relief ============================ */

let TAB_ = null;

/** Tab rekod + peta lajur {kunci: indeks}. Tab dicipta jika tiada; lajur yang tiada ditambah di hujung apabila `tulis`. */
function tabRekod_(tulis) {
  if (TAB_ && TAB_.sh && (!tulis || TAB_.lengkap)) return TAB_;
  const ss = ss_();
  let sh = ss.getSheetByName(ER_TAB);
  if (!sh) sh = ss.getSheets().find(x => x.getSheetId() === ER_TAB_GID) || null;
  if (!sh) {
    if (!tulis) return { sh: null, peta: {}, lebar: 0 };
    sh = ss.insertSheet(ER_TAB);
    sh.getRange(1, 1, 1, ER_LAJUR.length).setValues([ER_LAJUR.map(x => x[1])]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  let lebar = Math.max(1, sh.getLastColumn());
  const kepala = sh.getRange(1, 1, 1, lebar).getValues()[0].map(x => kecil_(ruang_(x)));
  const peta = {};
  ER_LAJUR.forEach(l => { const i = kepala.indexOf(kecil_(l[1])); if (i >= 0) peta[l[0]] = i; });
  ER_LAJUR.forEach(l => {
    if (peta[l[0]] !== undefined) return;
    const diguna = Object.keys(peta).map(k => peta[k]);
    const i = kepala.findIndex((h, n) => h && diguna.indexOf(n) < 0 && l[2].test(h));
    if (i >= 0) peta[l[0]] = i;
  });
  let lengkap = !ER_LAJUR.some(l => peta[l[0]] === undefined);
  if (tulis && !lengkap) {
    const tiada = ER_LAJUR.filter(l => peta[l[0]] === undefined);
    const mulaLajur = kepala.filter(String).length ? lebar + 1 : 1;
    sh.getRange(1, mulaLajur, 1, tiada.length).setValues([tiada.map(l => l[1])]).setFontWeight('bold');
    tiada.forEach((l, n) => { peta[l[0]] = mulaLajur - 1 + n; });
    lebar = mulaLajur - 1 + tiada.length;
    lengkap = true;
  }
  TAB_ = { sh, peta, lebar, lengkap };
  return TAB_;
}

/** Bilangan baris data (tanpa baris tajuk). */
function bilBaris_(t) { return t.sh ? Math.max(0, t.sh.getLastRow() - 1) : 0; }

/**
 * Baca beberapa LAJUR sahaja bagi `bil` baris bermula dari baris `dari` → {kunci: [nilai…]}.
 * Lajur yang berdekatan dibaca dalam satu panggilan; lajur yang tiada dalam tab → senarai kosong.
 */
function bacaLajur_(t, kunci, dari, bil) {
  const out = {};
  kunci.forEach(k => { out[k] = new Array(bil).fill(''); });
  const ada = kunci.filter(k => t.peta[k] !== undefined);
  if (!ada.length || bil < 1) return out;
  const idx = ada.map(k => t.peta[k]), kiri = Math.min.apply(null, idx), kanan = Math.max.apply(null, idx);
  if (kanan - kiri + 1 <= ada.length + 3) {
    const v = t.sh.getRange(dari, kiri + 1, bil, kanan - kiri + 1).getValues();
    ada.forEach(k => { const c = t.peta[k] - kiri; for (let i = 0; i < bil; i++) out[k][i] = v[i][c]; });
  } else {
    ada.forEach(k => { const v = t.sh.getRange(dari, t.peta[k] + 1, bil, 1).getValues(); for (let i = 0; i < bil; i++) out[k][i] = v[i][0]; });
  }
  return out;
}

/**
 * Langkah 1 — cari nombor baris yang tempoh cutinya bertindih dengan [dari, hingga] dengan membaca lajur Nama dan
 * dua lajur tarikh SAHAJA. `tapisNama(nama)` (pilihan) menapis lagi mengikut nilai lajur Nama.
 * Pulangkan {baris: [nombor baris menaik], tMin, tMaks} (tMin/tMaks = tahun terawal/terakhir semua rekod).
 */
function cariBaris_(t, dari, hingga, tapisNama) {
  const out = { baris: [], tMin: null, tMaks: null };
  const n = bilBaris_(t);
  if (n < 1 || t.peta.mula === undefined) return out;
  const L = bacaLajur_(t, ['nama', 'mula', 'hingga'], 2, n);
  for (let i = 0; i < n; i++) {
    const mula = teksTarikh_(L.mula[i]);
    if (!mula) continue;
    const nama = ruang_(L.nama[i]);
    if (!nama) continue;
    let akhir = teksTarikh_(L.hingga[i]);
    if (!akhir || akhir < mula) akhir = mula;
    const y1 = +mula.slice(0, 4), y2 = +akhir.slice(0, 4);
    if (out.tMin === null || y1 < out.tMin) out.tMin = y1;
    if (out.tMaks === null || y2 > out.tMaks) out.tMaks = y2;
    if (mula > hingga || akhir < dari) continue;
    if (tapisNama && !tapisNama(nama)) continue;
    out.baris.push(i + 2);
  }
  return out;
}

/**
 * Langkah 2 — baca baris penuh bagi nombor baris yang diberi sahaja (menaik) → {nomborBaris: [sel…]}.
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
    const v = t.sh.getRange(x[0], 1, x[1] - x[0] + 1, t.lebar).getValues();
    for (let i = 0; i < v.length; i++) out[x[0] + i] = v[i];
  });
  return out;
}

/** Satu baris Sheet → objek rekod mentah, atau null jika baris itu bukan rekod (tiada nama / tarikh mula). */
function rekodBaris_(t, r, baris) {
  if (!r) return null;
  const ambil = k => (t.peta[k] === undefined ? '' : r[t.peta[k]]);
  const mula = teksTarikh_(ambil('mula')), namaAsal = ruang_(ambil('nama'));
  if (!mula || !namaAsal) return null;
  let hingga = teksTarikh_(ambil('hingga'));
  if (!hingga || hingga < mula) hingga = mula;
  return {
    baris, masa: teksMasa_(ambil('masa')), namaAsal, mula, hingga,
    sebab: String(ambil('sebab') || '').trim(), penganjur: ruang_(ambil('penganjur')), tempat: ruang_(ambil('tempat')),
    nota: String(ambil('nota') || '').trim(), relief: ruang_(ambil('relief')), emel: kecil_(ambil('emel')),
    jenisDokumen: ruang_(ambil('jenisDokumen')), dokumen: String(ambil('dokumen') || '').trim(), imej: String(ambil('imej') || '').trim()
  };
}

/**
 * Rekod yang tempoh cutinya bertindih dengan [dari, hingga] SAHAJA (baris lain tidak dibaca penuh).
 * Pulangkan {rekod: [...], tMin, tMaks}.
 */
function bacaRekod_(dari, hingga, tapisNama) {
  const t = tabRekod_(false);
  const c = cariBaris_(t, dari, hingga, tapisNama);
  const mentah = bacaBaris_(t, c.baris), rekod = [];
  c.baris.forEach(b => {
    const r = rekodBaris_(t, mentah[b], b);
    if (r && r.mula <= hingga && r.hingga >= dari) rekod.push(r);
  });
  return { rekod, tMin: c.tMin, tMaks: c.tMaks };
}

/** Satu rekod mengikut id "masa|baris": baris itu dibaca terus; jika baris sudah beralih, dicari melalui Timestamp. */
function rekodIkutId_(id) {
  const bahagian = String(id || '').split('|'), masa = bahagian[0], baris = Number(bahagian[1]);
  const t = tabRekod_(false), n = bilBaris_(t);
  if (!n || !masa) return null;
  if (baris >= 2 && baris <= n + 1 && Math.floor(baris) === baris) {
    const r = rekodBaris_(t, t.sh.getRange(baris, 1, 1, t.lebar).getValues()[0], baris);
    if (r && r.masa === masa) return r;
  }
  const lajurMasa = bacaLajur_(t, ['masa'], 2, n).masa;
  for (let i = 0; i < n; i++) {
    if (teksMasa_(lajurMasa[i]) === masa) return rekodBaris_(t, t.sh.getRange(i + 2, 1, 1, t.lebar).getValues()[0], i + 2);
  }
  return null;
}

/**
 * Lajur "Nama" dalam AppSheet ialah Ref ke jadual guru: nilai yang disimpan ialah KUNCI jadual itu (mungkin nama,
 * emel atau ID). Teka lajur kunci dengan memadankan nilai Nama 300 baris terakhir dengan setiap lajur UsersGuru.
 * Pulangkan indeks lajur kunci (lalai: lajur Nama). Jawapan dicache 6 jam.
 */
function lajurKunci_(g) {
  if (!g.baris.length) return g.lajurNama;
  const bilLajur = Math.max.apply(null, g.baris.map(b => b.length));
  const cache = CacheService.getScriptCache(), kunciCache = 'er_kunci_v2_' + g.lajurNama + '_' + bilLajur + '_' + g.baris.length;
  const simpan = cache.get(kunciCache);
  if (simpan !== null && /^\d+$/.test(simpan) && +simpan < bilLajur) return +simpan;
  const t = tabRekod_(false), n = bilBaris_(t), ambil = Math.min(300, n);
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
  try { cache.put(kunciCache, String(hasil), ER_CACHE_KUNCI_SAAT); } catch (e) {}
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

/* ============================ API: mula, senarai ============================ */

/**
 * Panggilan pertama: kenal pasti pengguna. Bukan guru UsersGuru → peranan TIADA (amaran di antara muka).
 * @param {boolean} [segar]  butang Muat semula ditekan: bagi admin MyKUSESS, UsersGuru dibaca semula (paling kerap sekali
 *   seminit) supaya perubahan senarai guru / nombor telefon terus berkuat kuasa untuk semua guru.
 */
function muatAwal(segar) {
  const emel = SESI_.email, admin = adminTetap_(emel);
  if (segar === true && admin && guruBasi_(guru_())) guru_(true);
  const k = kenalGuru_(emel), g = k.g, saya = k.saya;
  const asas = { emel, versi: VERSI, sekolah: NAMA_SEKOLAH, url: ER_URL };
  // PINDAH: guru bertanda TPS (telah pindah sekolah) dalam UsersGuru: tiada akses, dengan mesej yang menyatakannya
  if (!saya && !admin) return Object.assign(asas, { peranan: 'TIADA', sebab: g.ralat ? 'SEMAK_GAGAL' : guruPindah_(g, emel) ? 'PINDAH' : 'BUKAN_GURU' });
  const nama = g.nama.filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a.localeCompare(b));
  const t = tetapan_(), kini = masaKini_();
  // senarai bagi tempoh lalai dihantar sekali, supaya app tidak perlu memanggil pelayan kali kedua semasa dibuka
  let senaraiAwal = null;
  try { const j = julatLalai_(t.tempoh, kini.slice(0, 10)); senaraiAwal = senarai(j.dari, j.hingga); } catch (e) {}
  return Object.assign(asas, {
    peranan: 'GURU', admin, nama: saya ? saya.nama : (SESI_.nama || emel), dalamSenarai: !!saya,
    guru: nama, tetapan: admin ? t : Object.assign({}, t, { folderPdfGanti: undefined }), kini, senaraiAwal,       // id folder Drive hanya untuk admin (tab Tetapan)
    amaranGuru: g.ralat ? 'Senarai guru tidak dapat dibaca: ' + g.ralat : ''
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

/** Rekod mentah → objek untuk antara muka. `i` = indeks guru dalam UsersGuru (undefined jika nama tidak dikenali). */
function rekodPapar_(r, i, g, saya, t) {
  const milik = saya.admin || r.emel === saya.emel || guruSama_(g, i, saya);
  return {
    id: r.masa + '|' + r.baris, masa: r.masa, nama: i === undefined ? r.namaAsal : g.nama[i], mula: r.mula, hingga: r.hingga,
    hari: bezaHari_(r.mula, r.hingga) + 1, sebab: r.sebab, penganjur: r.penganjur, tempat: r.tempat, nota: r.nota, relief: r.relief,
    emel: r.emel, jenisDokumen: r.jenisDokumen, adaDokumen: !!r.dokumen, adaImej: !!r.imej, bolehLampiran: !!milik,
    // guru: hanya menambah lampiran pada ruang yang masih kosong; admin: mengubah butiran & memadam
    bolehTambahLampiran: !saya.admin && !!milik && (!r.dokumen || !r.imej), bolehEdit: !!saya.admin, bolehPadam: !!saya.admin,
    lewat: lewat_(r.masa, r.mula, t.jamLewat)
  };
}
/** Susunan: tarikh mula terkini dahulu, kemudian masa diisi terkini. */
function susunTerkini_(a, b) {
  return a.mula < b.mula ? 1 : a.mula > b.mula ? -1 : (a.masa < b.masa ? 1 : a.masa > b.masa ? -1 : 0);
}
function tahunSah_(tahun) {
  const y = Number(tahun);
  if (!(y >= 2000 && y <= 2100) || Math.floor(y) !== y) throw new Error('Tahun tidak sah.');
  return y;
}

/**
 * Senarai guru yang tiada di sekolah: rekod yang tempoh cutinya bertindih dengan [dari, hingga].
 * Disusun ikut tarikh mula (terkini dahulu). Setiap rekod membawa butiran penuh untuk paparan maklumat.
 */
function senarai(dari, hingga) {
  const saya = wajibGuru_();
  if (!tarikhSah_(dari) || !tarikhSah_(hingga) || hingga < dari) throw new Error('Tempoh senarai tidak sah.');
  if (bezaHari_(dari, hingga) > 400) throw new Error('Tempoh senarai terlalu panjang.');
  const g = guru_(), t = tetapan_(), peta = petaGuru_(g, lajurKunci_(g));
  const rekod = bacaRekod_(dari, hingga).rekod.map(r => rekodPapar_(r, peta[kecil_(r.namaAsal)], g, saya, t)).sort(susunTerkini_);
  return { dari, hingga, kini: masaKini_(), jamLewat: t.jamLewat, rekod };
}

/* ============================ API: penggantian (tab Penggantian, dibaca sahaja) ============================ */

/** Tab Penggantian + peta lajur {kunci: indeks}. Nama tab dipadankan tanpa mengira huruf besar/kecil. Tiada apa-apa ditulis. */
function tabGanti_() {
  const ss = ss_();
  let sh = ss.getSheetByName(ER_TAB_GANTI);
  if (!sh) sh = ss.getSheets().find(x => kecil_(x.getName()) === kecil_(ER_TAB_GANTI)) || null;
  if (!sh) return { sh: null, peta: {}, lebar: 0 };
  const kepala = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(x => kecil_(ruang_(x)));
  const peta = {};
  ER_LAJUR_GANTI.forEach(l => { const i = kepala.indexOf(kecil_(l[1])); if (i >= 0) peta[l[0]] = i; });
  ER_LAJUR_GANTI.forEach(l => {
    if (peta[l[0]] !== undefined) return;
    const diguna = Object.keys(peta).map(k => peta[k]);
    const i = kepala.findIndex((h, n) => h && diguna.indexOf(n) < 0 && l[2].test(h));
    if (i >= 0) peta[l[0]] = i;
  });
  // lebar = hingga lajur terakhir yang dikenali sahaja (lajur kosong / lajur lain di kanan tidak dibaca)
  const idx = Object.keys(peta).map(k => peta[k]);
  return { sh, peta, lebar: idx.length ? Math.max.apply(null, idx) + 1 : 0 };
}

/** Amaran jika tab Penggantian atau lajur wajibnya (Tarikh, Guru Ganti) tiada; '' jika lengkap. */
function amaranTabGanti_(t) {
  if (!t.sh) return 'Tab "' + ER_TAB_GANTI + '" tidak dijumpai dalam Google Sheet e-Relief.';
  const tiadaLajur = ['tarikh', 'ganti'].filter(k => t.peta[k] === undefined).map(k => ER_LAJUR_GANTI.find(l => l[0] === k)[1]);
  return tiadaLajur.length ? 'Lajur "' + tiadaLajur.join('", "') + '" tidak dijumpai dalam tab ' + ER_TAB_GANTI + '.' : '';
}

/** Nombor waktu dalam teks lajur Waktu; "PK" (Pembentukan Karakter) dan "ASM" (perhimpunan) = waktu 0 dalam jadual yang bermula 4 Januari 2027. */
const ER_MULA_WAKTU_0 = '2027-01-04';
function nomborWaktu_(teks) { return (String(teks || '').replace(/\b(PK|ASM)\b/gi, '0').match(/\d+/g) || []).map(Number); }
/** Sel Waktu / Masa sebagai teks (sel masa sebenar → "HH:mm"). */
function teksSel_(v) { return v instanceof Date ? teksMasa_(v).slice(11, 16) : ruang_(v); }

/**
 * Jadual penggantian (guru ganti) bagi SATU hari; lalai hari ini (waktu Malaysia).
 * Lajur Tarikh sahaja dibaca untuk mencari baris hari itu, kemudian baris itu sahaja dibaca.
 * Setiap rekod: {id, waktu, masa, tiada, kodTiada, sebab, kelas, subjek, bilik, ganti, status, catatan, saya, ws}.
 *   kodTiada = kod ringkas guru yang tidak hadir (lajur Kod Tidak Hadir), dipaparkan di bawah namanya dalam PDF Jadual Ganti.
 *   saya = pengguna ialah guru ganti; ws = nombor WhatsApp guru ganti (UsersGuru), kosong untuk pengguna sendiri.
 * Disusun mengikut waktu. `amaran` diisi jika tab atau lajur wajib tiada.
 */
function penggantian(tarikh) {
  const saya = wajibGuru_(), kini = masaKini_();
  const hari = tarikh === undefined || tarikh === null || tarikh === '' ? kini.slice(0, 10) : String(tarikh);
  if (!tarikhSah_(hari)) throw new Error('Tarikh penggantian tidak sah.');
  return Object.assign({ tarikh: hari, kini }, bacaGanti_(hari, saya));
}

/** Rekod penggantian hari `hari` untuk pengguna `saya` (hasil wajibGuru_) → {rekod, amaran}. */
function bacaGanti_(hari, saya) {
  const out = { rekod: [], amaran: '' };
  const t = tabGanti_();
  out.amaran = amaranTabGanti_(t);
  if (out.amaran) return out;
  const n = bilBaris_(t);
  if (n < 1) return out;
  const lajurTarikh = bacaLajur_(t, ['tarikh'], 2, n).tarikh, baris = [];
  for (let i = 0; i < n; i++) if (teksTarikh_(lajurTarikh[i]) === hari) baris.push(i + 2);
  const mentah = bacaBaris_(t, baris), g = guru_(), peta = petaGuru_(g, g.lajurNama);
  const namaSaya = kecil_(ruang_(saya.nama));
  baris.forEach(b => {
    const r = mentah[b], ambil = k => (t.peta[k] === undefined ? '' : r[t.peta[k]]);
    const tiada = ruang_(ambil('tiada')), ganti = ruang_(ambil('ganti')), kelas = ruang_(ambil('kelas'));
    if (!tiada && !ganti && !kelas) return;                       // baris tanpa butiran
    const iT = peta[kecil_(tiada)], iG = peta[kecil_(ganti)];
    const milik = !!ganti && !!saya.guru && (guruSama_(g, iG, saya) || kecil_(ganti) === namaSaya);
    out.rekod.push({
      id: ruang_(ambil('id')) || hari + '|' + b, waktu: teksSel_(ambil('waktu')), masa: teksSel_(ambil('masa')),
      tiada: iT === undefined ? tiada : g.nama[iT], kodTiada: ruang_(ambil('kodTiada')), sebab: ruang_(ambil('sebab')), kelas, subjek: ruang_(ambil('subjek')),
      bilik: ruang_(ambil('bilik')), ganti: iG === undefined ? ganti : g.nama[iG], status: ruang_(ambil('status')),
      catatan: String(ambil('catatan') || '').trim(), saya: milik, ws: milik || iG === undefined ? '' : ((g.tel || [])[iG] || '')
    });
  });
  const no = x => { const m = nomborWaktu_(x.waktu); return m.length ? m[0] : 999; };
  out.rekod.sort((a, b) => no(a) - no(b) || (a.masa < b.masa ? -1 : a.masa > b.masa ? 1 : 0) || a.kelas.localeCompare(b.kelas));
  return out;
}

/**
 * Rekod Saya: semua rekod guru yang log masuk (sebagai guru yang tidak hadir) yang bertindih dengan tahun `tahun`.
 * Admin yang tiada dalam UsersGuru tiada rekod peribadi (dalamSenarai: false).
 */
function rekodSaya(tahun) {
  const saya = wajibGuru_(), y = tahunSah_(tahun);
  const dari = y + '-01-01', hingga = y + '-12-31', t = tetapan_();
  const asas = { tahun: y, dari, hingga, kini: masaKini_(), jamLewat: t.jamLewat, dalamSenarai: !!saya.guru, nama: saya.nama };
  if (!saya.guru) return Object.assign(asas, { rekod: [] });
  const g = guru_(), peta = petaGuru_(g, lajurKunci_(g));
  const rekod = bacaRekod_(dari, hingga, nama => guruSama_(g, peta[kecil_(nama)], saya)).rekod
    .map(r => rekodPapar_(r, peta[kecil_(r.namaAsal)], g, saya, t)).sort(susunTerkini_);
  return Object.assign(asas, { rekod });
}

/**
 * Data analisis: rekod padat yang bertindih dengan tahun `tahun` DAN tahun sebelumnya (untuk perbandingan).
 * Kiraan dibuat oleh antara muka supaya bulan/tahun boleh ditukar tanpa memanggil pelayan semula.
 *   baris: [iGuru, iSebab, mula, hingga, lewat(0/1), awal, iRelief, iPenganjur, adaLampiran(0/1)]
 *   awal = bilangan hari borang diisi sebelum cuti bermula (negatif = selepas cuti bermula; null = tiada cap masa)
 * Nota, tempat, emel dan lampiran tidak dihantar.
 */
function analisis(tahun) {
  wajibGuru_();
  const y = tahunSah_(tahun);
  const dari = (y - 1) + '-01-01', hingga = y + '-12-31';
  const g = guru_(), t = tetapan_(), peta = petaGuru_(g, lajurKunci_(g));
  const dibaca = bacaRekod_(dari, hingga);
  const kamus = { guru: [], sebab: [], relief: [], penganjur: [] }, cari = { guru: {}, sebab: {}, relief: {}, penganjur: {} };
  const kod = (k, v) => {
    const n = kecil_(v);
    if (cari[k][n] === undefined) { cari[k][n] = kamus[k].length; kamus[k].push(v); }
    return cari[k][n];
  };
  const baris = [];
  const tMin = Math.min(y, dibaca.tMin === null ? y : dibaca.tMin), tMaks = Math.max(y, dibaca.tMaks === null ? y : dibaca.tMaks);
  dibaca.rekod.forEach(r => {
    const i = peta[kecil_(r.namaAsal)];
    baris.push([
      kod('guru', i === undefined ? r.namaAsal : g.nama[i]), kod('sebab', ruang_(r.sebab)), r.mula, r.hingga,
      lewat_(r.masa, r.mula, t.jamLewat) ? 1 : 0, r.masa ? bezaHari_(r.masa.slice(0, 10), r.mula) : null,
      kod('relief', r.relief), kod('penganjur', r.penganjur), r.dokumen || r.imej ? 1 : 0
    ]);
  });
  const bilGuru = g.nama.map(kecil_).filter((x, n, a) => a.indexOf(x) === n).length;
  return {
    tahun: y, dari, hingga, kini: masaKini_(), jamLewat: t.jamLewat, bilGuru, julatTahun: [Math.max(2000, tMin), Math.min(2100, tMaks)],
    guru: kamus.guru, sebab: kamus.sebab, relief: kamus.relief, penganjur: kamus.penganjur, baris
  };
}

/**
 * Data analisis penggantian: baris padat tab Penggantian bagi tahun `tahun` DAN tahun sebelumnya (untuk perbandingan).
 * Kiraan dibuat oleh antara muka supaya bulan/tahun boleh ditukar tanpa memanggil pelayan semula.
 *   baris: [tarikh, iTiada, iGanti (-1 = tiada guru ganti), iSebab, iKelas, iSubjek, waktuMula, waktuAkhir, iStatus]
 *   waktuMula / waktuAkhir = nombor waktu daripada lajur Waktu ("1–2" → 1, 2; -1 jika tiada nombor; waktu 0 sah mulai 4 Januari 2027)
 *   saya = indeks pengguna dalam kamus `ganti` (-1 jika dia tiada penggantian dalam tempoh itu)
 * Lajur Tarikh dibaca dahulu untuk mencari baris dua tahun itu; baris lain tidak dibaca penuh.
 * Bilik, catatan, ID dan nombor telefon tidak dihantar.
 */
function analisisGanti(tahun) {
  const saya = wajibGuru_(), y = tahunSah_(tahun);
  const dari = (y - 1) + '-01-01', hingga = y + '-12-31', g = guru_();
  const kamus = { tiada: [], ganti: [], sebab: [], kelas: [], subjek: [], status: [] }, cari = { tiada: {}, ganti: {}, sebab: {}, kelas: {}, subjek: {}, status: {} };
  const kod = (k, v) => {
    const n = kecil_(v);
    if (cari[k][n] === undefined) { cari[k][n] = kamus[k].length; kamus[k].push(v); }
    return cari[k][n];
  };
  const out = {
    tahun: y, dari, hingga, kini: masaKini_(), bilGuru: g.nama.map(kecil_).filter((x, n, a) => a.indexOf(x) === n).length, julatTahun: [y, y],
    tiada: kamus.tiada, ganti: kamus.ganti, sebab: kamus.sebab, kelas: kamus.kelas, subjek: kamus.subjek, status: kamus.status, baris: [], saya: -1, amaran: ''
  };
  const t = tabGanti_();
  out.amaran = amaranTabGanti_(t);
  if (out.amaran) return out;
  const n = bilBaris_(t);
  if (n < 1) return out;
  const lajurTarikh = bacaLajur_(t, ['tarikh'], 2, n).tarikh, nombor = [], tarikhBaris = {};
  let tMin = y, tMaks = y;
  for (let i = 0; i < n; i++) {
    const tk = teksTarikh_(lajurTarikh[i]);
    if (!tk) continue;
    const th = +tk.slice(0, 4);
    if (th < tMin) tMin = th;
    if (th > tMaks) tMaks = th;
    if (tk < dari || tk > hingga) continue;
    nombor.push(i + 2); tarikhBaris[i + 2] = tk;
  }
  out.julatTahun = [Math.max(2000, tMin), Math.min(2100, tMaks)];
  const mentah = bacaBaris_(t, nombor), peta = petaGuru_(g, g.lajurNama), namaSaya = kecil_(ruang_(saya.nama));
  nombor.forEach(b => {
    const r = mentah[b], ambil = k => (t.peta[k] === undefined ? '' : r[t.peta[k]]);
    const tiada = ruang_(ambil('tiada')), ganti = ruang_(ambil('ganti')), kelas = ruang_(ambil('kelas'));
    if (!tiada && !ganti && !kelas) return;                       // baris tanpa butiran
    const iT = peta[kecil_(tiada)], iG = peta[kecil_(ganti)];
    const awal = tarikhBaris[b] >= ER_MULA_WAKTU_0 ? 0 : 1, w = nomborWaktu_(teksSel_(ambil('waktu'))).filter(x => x >= awal && x <= 30);
    const w1 = w.length ? w[0] : -1, w2 = w.length ? Math.max(w1, w[w.length - 1]) : -1;
    const kodGanti = ganti ? kod('ganti', iG === undefined ? ganti : g.nama[iG]) : -1;
    if (ganti && saya.guru && (guruSama_(g, iG, saya) || kecil_(ganti) === namaSaya)) out.saya = kodGanti;
    out.baris.push([tarikhBaris[b], kod('tiada', iT === undefined ? (tiada || '-') : g.nama[iT]), kodGanti, kod('sebab', ruang_(ambil('sebab'))), kod('kelas', kelas),
      kod('subjek', ruang_(ambil('subjek'))), w1, w2, kod('status', ruang_(ambil('status')))]);
  });
  return out;
}

/* ============================ API: hantar borang ============================ */

/** Teks bebas: satu baris, had panjang, dan tidak boleh ditafsir sebagai formula oleh Sheet. */
function teksBebas_(v, maks) {
  const s = ruang_(v).slice(0, maks);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function pilih_(senarai, v) {
  const n = kecil_(ruang_(v));
  return n ? (senarai.find(x => kecil_(ruang_(x)) === n) || null) : null;
}
function namaFail_(s) { return String(s || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60); }

/** Sahkan lampiran {data: base64} dan pulangkan {bait, jenis, ext} atau null jika tiada. */
function semakFail_(f, medan, label) {
  if (!f || !f.data) return null;
  let bait;
  try { bait = Utilities.base64Decode(String(f.data)); } catch (e) { throw new Error(label + ': fail tidak dapat dibaca.'); }
  const b = n => bait[n] & 255;
  if (medan === 'dokumen') {
    if (bait.length > ER_MAKS_PDF) throw new Error(label + ': fail PDF melebihi ' + Math.round(ER_MAKS_PDF / 1048576) + ' MB.');
    if (bait.length < 5 || String.fromCharCode(b(0), b(1), b(2), b(3)) !== '%PDF') throw new Error(label + ': hanya fail PDF dibenarkan.');
    return { bait, jenis: 'application/pdf', ext: 'pdf' };
  }
  if (bait.length > ER_MAKS_IMEJ) throw new Error(label + ': gambar melebihi ' + Math.round(ER_MAKS_IMEJ / 1048576) + ' MB.');
  if (bait.length > 3 && b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF) return { bait, jenis: 'image/jpeg', ext: 'jpg' };
  if (bait.length > 8 && b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4E && b(3) === 0x47) return { bait, jenis: 'image/png', ext: 'png' };
  throw new Error(label + ': hanya gambar JPG atau PNG dibenarkan.');
}

/**
 * Simpan satu borang ketidakhadiran.
 * @param {{nama,sebab,mula,hingga,penganjur,tempat,relief,jenisDokumen,nota,cid}} d
 * @param {{dokumen?:{data}, imej?:{data}}} fail  lampiran base64 (PDF / gambar)
 */
function hantar(d, fail) {
  const saya = wajibGuru_();
  d = d && typeof d === 'object' ? d : {};
  fail = fail && typeof fail === 'object' ? fail : {};
  const t = tetapan_(), g = guru_(), M = t.medan;
  const guna = k => M[k].papar;
  const wajib = (k, kosong) => { if (guna(k) && M[k].wajib && kosong) throw new Error('Sila isi "' + M[k].label + '".'); };

  // --- guru ---
  const namaMasuk = kecil_(ruang_(d.nama));
  const iGuru = g.nama.findIndex(n => kecil_(n) === namaMasuk);
  if (!namaMasuk) throw new Error('Sila pilih "' + M.nama.label + '".');
  if (iGuru < 0) throw new Error('Nama guru tiada dalam senarai guru. Pilih nama daripada senarai.');
  const namaGuru = g.nama[iGuru];

  // --- sebab & tarikh ---
  const sebab = pilih_(t.pilihan.sebab, d.sebab);
  if (!sebab) throw new Error('Sila pilih "' + M.sebab.label + '" daripada senarai.');
  const mula = String(d.mula || ''), hingga = String(d.hingga || '');
  if (!tarikhSah_(mula)) throw new Error('"' + M.mula.label + '" tidak sah.');
  if (!tarikhSah_(hingga)) throw new Error('"' + M.hingga.label + '" tidak sah.');
  if (hingga < mula) throw new Error('"' + M.hingga.label + '" tidak boleh lebih awal daripada "' + M.mula.label + '".');
  const hari = bezaHari_(mula, hingga) + 1;
  if (hari > ER_MAKS_HARI) throw new Error('Tempoh cuti terlalu panjang (maksimum ' + ER_MAKS_HARI + ' hari bagi satu borang).');
  const kini = masaKini_();
  if (Math.abs(bezaHari_(kini.slice(0, 10), mula)) > 400) throw new Error('"' + M.mula.label + '" terlalu jauh daripada tarikh hari ini.');

  // --- medan pilihan ---
  let penganjur = '', relief = '', jenisDokumen = '';
  if (guna('penganjur') && ruang_(d.penganjur)) {
    penganjur = pilih_(t.pilihan.penganjur, d.penganjur);
    if (!penganjur) throw new Error('Pilihan "' + M.penganjur.label + '" tidak sah.');
  }
  wajib('penganjur', !penganjur);
  if (guna('relief') && ruang_(d.relief)) {
    relief = pilih_(t.pilihan.relief, d.relief);
    if (!relief) throw new Error('Pilihan "' + M.relief.label + '" tidak sah.');
  }
  wajib('relief', !relief);
  if (guna('jenisDokumen') && ruang_(d.jenisDokumen)) {
    jenisDokumen = pilih_(t.pilihan.jenisDokumen, d.jenisDokumen);
    if (!jenisDokumen) throw new Error('Pilihan "' + M.jenisDokumen.label + '" tidak sah.');
  }
  wajib('jenisDokumen', !jenisDokumen);
  const tempat = guna('tempat') ? teksBebas_(d.tempat, 200) : '';
  wajib('tempat', !tempat);
  const nota = guna('nota') ? teksBebas_(d.nota, 500) : '';
  wajib('nota', !nota);
  const fDok = guna('dokumen') ? semakFail_(fail.dokumen, 'dokumen', M.dokumen.label) : null;
  wajib('dokumen', !fDok);
  const fImej = guna('imej') ? semakFail_(fail.imej, 'imej', M.imej.label) : null;
  wajib('imej', !fImej);

  // --- hantar semula permintaan yang sama (talian lemah): jangan tulis dua kali ---
  const cid = /^[a-z0-9]{8,32}$/.test(String(d.cid || '')) ? String(d.cid) : '';
  const cache = CacheService.getScriptCache();
  if (cid) {
    const dulu = cache.get('er_cid_' + cid);
    if (dulu) { try { return Object.assign(JSON.parse(dulu), { sudahDiterima: true }); } catch (e) {} }
  }

  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  const dicipta = [];
  try {
    const lajurKunci = lajurKunci_(g);
    const peta = petaGuru_(g, lajurKunci);
    const sedia = bacaRekod_(mula, hingga).rekod;          // rekod yang sama mesti bertindih dengan tempoh ini
    if (sedia.some(r => peta[kecil_(r.namaAsal)] === iGuru && r.mula === mula && r.hingga === hingga && kecil_(ruang_(r.sebab)) === kecil_(ruang_(sebab)))) {
      throw new Error('Rekod yang sama sudah wujud untuk ' + namaGuru + ' (' + mula + (hingga !== mula ? ' hingga ' + hingga : '') + ', ' + ruang_(sebab) + ').');
    }
    // Timestamp ialah kunci jadual dalam AppSheet: mesti unik hingga ke saat
    let masa = masaKini_();
    const digunakan = {}, tabLama = tabRekod_(false), bilLama = bilBaris_(tabLama), bilSemak = Math.min(60, bilLama);
    if (bilSemak) bacaLajur_(tabLama, ['masa'], bilLama - bilSemak + 2, bilSemak).masa.forEach(v => { digunakan[teksMasa_(v)] = 1; });   // baris terbaharu sahaja
    while (digunakan[masa]) {
      const dt = new Date(Utilities.parseDate(masa, ER_TZ, 'yyyy-MM-dd HH:mm:ss').getTime() + 1000);
      masa = Utilities.formatDate(dt, ER_TZ, 'yyyy-MM-dd HH:mm:ss');
    }

    // lampiran: disimpan sebagai laluan "NamaFolder/fail" (format yang sama digunakan oleh AppSheet)
    const asasNama = 'eRelief_' + masa.replace(/[-:]/g, '').replace(' ', '_') + '_' + namaFail_(namaGuru);
    const simpanFail = (f, idFolder) => {
      if (!f) return '';
      let folder;
      try { folder = DriveApp.getFolderById(idFolder); }
      catch (e) { throw new Error('Folder lampiran tidak dapat dibuka. Hubungi admin MyKUSESS.'); }
      const fail1 = folder.createFile(Utilities.newBlob(f.bait, f.jenis, asasNama + '.' + f.ext));
      dicipta.push(fail1);
      return folder.getName() + '/' + fail1.getName();
    };
    const laluanDok = simpanFail(fDok, ER_FOLDER_PDF);
    const laluanImej = simpanFail(fImej, ER_FOLDER_IMEJ);

    const tab = tabRekod_(true);
    const nilai = {
      masa: keSel_(masa), nama: g.baris[iGuru][lajurKunci] || namaGuru, sebab,
      mula: keSel_(mula + ' 00:00:00'), hingga: keSel_(hingga + ' 00:00:00'),
      penganjur, tempat, nota, relief, emel: saya.emel, jenisDokumen, dokumen: laluanDok, imej: laluanImej
    };
    const baris = new Array(tab.lebar).fill('');
    Object.keys(nilai).forEach(k => { baris[tab.peta[k]] = nilai[k]; });
    tab.sh.getRange(tab.sh.getLastRow() + 1, 1, 1, tab.lebar).setValues([baris]);
    SpreadsheetApp.flush();

    const lewat = lewat_(masa, mula, t.jamLewat);
    const hasil = { ok: true, masa, nama: namaGuru, mula, hingga, hari, lewat, jamLewat: t.jamLewat };
    if (cid) { try { cache.put('er_cid_' + cid, JSON.stringify(hasil), 900); } catch (e) {} }
    return hasil;
  } catch (err) {
    dicipta.forEach(f => { try { f.setTrashed(true); } catch (e) {} });
    throw err;
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ API: kemas kini rekod ============================ */

/**
 * Kemas kini rekod sedia ada.
 *   - GURU berkenaan / orang yang mengisi borang itu: hanya MENAMBAH lampiran PDF atau gambar pada ruang yang masih
 *     kosong, cth selepas surat rasmi diterima (dan memilih Jenis Dokumen jika masih kosong). Semua yang lain kekal.
 *   - ADMIN MyKUSESS: mengubah sebab, penganjur, tempat, relief, jenis dokumen, nota, dan mengganti lampiran.
 * Nama, tarikh dan Timestamp TIDAK boleh diubah oleh sesiapa (status lewat dikira daripadanya).
 * Medan yang tidak dihantar (undefined) atau sama seperti sedia ada tidak disentuh; nilai lama di luar senarai pilihan
 * semasa dikekalkan selagi tidak diubah. Lampiran baharu menggantikan rujukan lama (fail lama kekal dalam Drive).
 * @param {string} id  id rekod daripada senarai ("masa|baris")
 * @param {{sebab,penganjur,tempat,relief,jenisDokumen,nota}} d
 * @param {{dokumen?:{data}, imej?:{data}}} fail
 */
function kemaskini(id, d, fail) {
  const saya = wajibGuru_();
  d = d && typeof d === 'object' ? d : {};
  fail = fail && typeof fail === 'object' ? fail : {};
  const t = tetapan_(), g = guru_(), M = t.medan;
  const fDok = M.dokumen.papar ? semakFail_(fail.dokumen, 'dokumen', M.dokumen.label) : null;
  const fImej = M.imej.papar ? semakFail_(fail.imej, 'imej', M.imej.label) : null;

  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  const dicipta = [];
  try {
    const r = rekodIkutId_(id);
    if (!r) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
    const peta = petaGuru_(g, lajurKunci_(g)), i = peta[kecil_(r.namaAsal)];
    const admin = saya.admin, milik = r.emel === saya.emel || guruSama_(g, i, saya);
    if (!admin && !milik) {
      throw new Error('TIADA_AKSES: Lampiran hanya boleh ditambah oleh guru berkenaan atau orang yang mengisi borang itu; rekod hanya boleh diubah oleh admin MyKUSESS.');
    }
    if (!admin) {
      // GURU: hanya MENAMBAH lampiran pada ruang yang masih kosong (dan Jenis Dokumen jika masih kosong). Semua yang lain kekal.
      const diubah = k => d[k] !== undefined && kecil_(ruang_(d[k])) !== kecil_(ruang_(r[k]));
      if (['sebab', 'penganjur', 'relief', 'tempat', 'nota'].some(diubah) || (ruang_(r.jenisDokumen) && diubah('jenisDokumen'))) {
        throw new Error('TIADA_AKSES: Guru hanya boleh menambah lampiran. Butiran lain rekod hanya boleh diubah oleh admin MyKUSESS.');
      }
      if (fDok && r.dokumen) throw new Error('TIADA_AKSES: Rekod ini sudah ada lampiran PDF. Hanya admin MyKUSESS boleh menggantikannya.');
      if (fImej && r.imej) throw new Error('TIADA_AKSES: Rekod ini sudah ada lampiran gambar. Hanya admin MyKUSESS boleh menggantikannya.');
      if (!fDok && !fImej) throw new Error('Pilih fail PDF atau gambar untuk ditambah.');
    }
    const baharu = {};
    /** Medan pilihan: tidak dihantar / tidak berubah → kekal; berubah → mesti daripada senarai pilihan semasa. */
    const pilihan = (k, senarai, teras) => {
      if (d[k] === undefined || (!teras && !M[k].papar)) return;
      const masuk = ruang_(d[k]);
      if (kecil_(masuk) === kecil_(ruang_(r[k]))) return;
      if (!masuk) {
        if (teras || M[k].wajib) throw new Error('Sila isi "' + M[k].label + '".');
        baharu[k] = ''; return;
      }
      const p = pilih_(senarai, masuk);
      if (!p) throw new Error('Pilihan "' + M[k].label + '" tidak sah.');
      baharu[k] = p;
    };
    const teks = (k, maks) => {
      if (d[k] === undefined || !M[k].papar) return;
      const masuk = teksBebas_(d[k], maks);
      if (masuk === ruang_(r[k])) return;
      if (!masuk && M[k].wajib) throw new Error('Sila isi "' + M[k].label + '".');
      baharu[k] = masuk;
    };
    if (admin) {
      pilihan('sebab', t.pilihan.sebab, true);
      pilihan('penganjur', t.pilihan.penganjur);
      pilihan('relief', t.pilihan.relief);
      teks('tempat', 200);
      teks('nota', 500);
    }
    pilihan('jenisDokumen', t.pilihan.jenisDokumen);

    if (baharu.sebab !== undefined) {          // sebab ditukar: jangan sampai menjadi pendua rekod lain
      const sama = bacaRekod_(r.mula, r.hingga).rekod.some(x => x.baris !== r.baris && kecil_(x.namaAsal) === kecil_(r.namaAsal) &&
        x.mula === r.mula && x.hingga === r.hingga && kecil_(ruang_(x.sebab)) === kecil_(ruang_(baharu.sebab)));
      if (sama) throw new Error('Rekod lain dengan tarikh dan sebab yang sama sudah wujud.');
    }

    const namaGuru = i === undefined ? r.namaAsal : g.nama[i];
    const cap = masaKini_().replace(/[-:]/g, '').replace(' ', '_');
    const asasNama = 'eRelief_' + (r.masa || cap).replace(/[-:]/g, '').replace(' ', '_') + '_' + namaFail_(namaGuru) + '_k' + cap;
    const simpanFail = (f, idFolder) => {
      let folder;
      try { folder = DriveApp.getFolderById(idFolder); }
      catch (e) { throw new Error('Folder lampiran tidak dapat dibuka. Hubungi admin MyKUSESS.'); }
      const fail1 = folder.createFile(Utilities.newBlob(f.bait, f.jenis, asasNama + '.' + f.ext));
      dicipta.push(fail1);
      return folder.getName() + '/' + fail1.getName();
    };
    if (fDok) baharu.dokumen = simpanFail(fDok, ER_FOLDER_PDF);
    if (fImej) baharu.imej = simpanFail(fImej, ER_FOLDER_IMEJ);

    const berubah = Object.keys(baharu);
    if (berubah.length) {
      const tab = tabRekod_(true);
      berubah.forEach(k => { tab.sh.getRange(r.baris, tab.peta[k] + 1, 1, 1).setValues([[baharu[k]]]); });
      SpreadsheetApp.flush();
    }
    const tabKini = tabRekod_(false);
    const kini = rekodBaris_(tabKini, tabKini.sh.getRange(r.baris, 1, 1, tabKini.lebar).getValues()[0], r.baris) || r;
    return { ok: true, berubah, rekod: rekodPapar_(kini, i, g, saya, t) };
  } catch (err) {
    dicipta.forEach(f => { try { f.setTrashed(true); } catch (e) {} });
    throw err;
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ API: padam rekod (admin MyKUSESS) ============================ */

/**
 * ADMIN: padam satu rekod. Baris itu disalin dahulu ke tab "e-Relief Dipadam" (dua lajur pertama: masa dipadam dan
 * emel admin), kemudian dipadam daripada tab e-Relief. Lampiran PDF / gambar rekod itu dialihkan ke Tong Sampah Drive
 * (boleh dipulihkan dalam 30 hari); jika fail tidak dapat dialihkan (cth bukan milik akaun skrip), rekod tetap dipadam
 * dan bilangannya dilaporkan.
 * @param {string} id  id rekod daripada senarai ("masa|baris")
 */
function padam(id) {
  const saya = wajibGuru_();
  if (!saya.admin) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh memadam rekod e-Relief.');
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const r = rekodIkutId_(id);
    if (!r) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
    const tab = tabRekod_(false), g = guru_();
    const i = petaGuru_(g, lajurKunci_(g))[kecil_(r.namaAsal)];
    const baris = tab.sh.getRange(r.baris, 1, 1, tab.lebar).getValues()[0];

    // 1. simpan salinan
    const ss = ss_();
    let arkib = ss.getSheetByName(ER_TAB_DIPADAM);
    if (!arkib) {
      arkib = ss.insertSheet(ER_TAB_DIPADAM);
      const kepala = ['Dipadam pada', 'Dipadam oleh'].concat(tab.sh.getRange(1, 1, 1, tab.lebar).getValues()[0]);
      arkib.getRange(1, 1, 1, kepala.length).setValues([kepala]).setFontWeight('bold');
      arkib.setFrozenRows(1);
    }
    const salinan = [keSel_(masaKini_()), saya.emel].concat(baris);
    arkib.getRange(arkib.getLastRow() + 1, 1, 1, salinan.length).setValues([salinan]);

    // 2. padam baris
    tab.sh.deleteRow(r.baris);
    SpreadsheetApp.flush();

    // 3. lampiran → Tong Sampah Drive
    let dibuang = 0, gagal = 0;
    [['dokumen', ER_FOLDER_PDF], ['imej', ER_FOLDER_IMEJ]].forEach(x => {
      if (!r[x[0]]) return;
      try {
        const f = failLampiran_(r[x[0]], x[1]);
        if (f) { f.setTrashed(true); dibuang++; }
      } catch (e) { gagal++; }
    });
    return { ok: true, nama: i === undefined ? r.namaAsal : g.nama[i], mula: r.mula, hingga: r.hingga, sebab: ruang_(r.sebab), lampiranDibuang: dibuang, lampiranGagal: gagal };
  } finally {
    kunci.releaseLock();
  }
}

/* ============================ API: PDF penggantian (folder Google Drive, dibaca sahaja) ============================ */

const ER_BULAN_NAMA = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mac: 3, mar: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, june: 6,
  jul: 7, julai: 7, july: 7, ogo: 8, ogos: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11,
  dis: 12, disember: 12, dec: 12, december: 12 };

/**
 * Tarikh "yyyy-MM-dd" daripada nama fail PDF; '' jika tiada tarikh yang sah. Bentuk yang dikenali (pemisah - . _ / atau ruang):
 * 2026-11-11, 11-11-2026, 11 Nov 2026 / 11 November 2026 / 11nov2026, 20261111, 11112026, dan tahun dua digit dengan pemisah (11-11-26).
 * Hari ditulis dahulu (cara Malaysia); jika itu bukan tarikh yang sah, bulan dahulu dicuba (11-25-2026).
 */
function tarikhNama_(nama) {
  const s = String(nama == null ? '' : nama).replace(/\.pdf$/i, ''), P = '[-._/ ]';
  const sah = (y, b, h) => { const t = y + '-' + dua_(+b) + '-' + dua_(+h); return +y >= 2000 && +y <= 2100 && tarikhSah_(t) ? t : ''; };
  let t = '';
  const cuba = (pola, f) => { const re = new RegExp(pola, 'gi'); let m; while (!t && (m = re.exec(s))) t = f(m); };
  cuba('(?<!\\d)(20\\d{2})' + P + '(\\d{1,2})' + P + '(\\d{1,2})(?!\\d)', m => sah(m[1], m[2], m[3]));
  cuba('(?<!\\d)(\\d{1,2})' + P + '(\\d{1,2})' + P + '(20\\d{2})(?!\\d)', m => sah(m[3], m[2], m[1]) || sah(m[3], m[1], m[2]));
  cuba('(?<!\\d)(\\d{1,2})' + P + '?([a-z]{3,9})' + P + '?(20\\d{2})(?!\\d)', m => (ER_BULAN_NAMA[m[2].toLowerCase()] ? sah(m[3], ER_BULAN_NAMA[m[2].toLowerCase()], m[1]) : ''));
  cuba('(?<!\\d)(20\\d{2})(\\d{2})(\\d{2})(?!\\d)', m => sah(m[1], m[2], m[3]));
  cuba('(?<!\\d)(\\d{2})(\\d{2})(20\\d{2})(?!\\d)', m => sah(m[3], m[2], m[1]));
  cuba('(?<!\\d)(\\d{1,2})' + P + '(\\d{1,2})' + P + '(\\d{2})(?!\\d)', m => sah('20' + m[3], m[2], m[1]));
  return t;
}

/**
 * Bulan "yyyy-MM" bagi fail LAPORAN BULANAN penggantian; '' jika fail itu bukan laporan bulanan. Nama fail mesti mengandungi perkataan
 * "laporan" dan satu bulan TANPA hari: 202611 / 2026-11 / 2026 11, atau nama bulan bersama tahun (Nov 2026, Disember 2026).
 * Nama yang mengandungi tarikh penuh (tarikhNama_) ialah PDF harian, bukan laporan bulanan.
 * Nama fail sebenar (tangkapan skrin pengguna, 6 Dis 2026): "202611 NOV LAPORAN.pdf", "202612 DEC LAPORAN.pdf".
 */
function bulanLaporan_(nama) {
  const s = String(nama == null ? '' : nama).replace(/\.pdf$/i, '');
  if (!/laporan/i.test(s) || tarikhNama_(s)) return '';
  const sah = (y, b) => (+y >= 2000 && +y <= 2100 && +b >= 1 && +b <= 12 ? y + '-' + dua_(+b) : '');
  const angka = /(?<!\d)(20\d{2})[-._/ ]?(\d{2})(?!\d)/.exec(s);
  if (angka && sah(angka[1], angka[2])) return sah(angka[1], angka[2]);
  const tahun = /(?<!\d)(20\d{2})(?!\d)/.exec(s), bulan = (s.toLowerCase().match(/[a-z]+/g) || []).map(k => ER_BULAN_NAMA[k]).find(Boolean);
  return tahun && bulan ? sah(tahun[1], bulan) : '';
}

/** Fail dan subfolder dalam satu folder melalui Drive REST (pantas). null jika API tidak tersedia. */
function pdfRest_(idFolder) {
  const fail = [], sub = [];
  let token = '';
  do {
    const url = 'https://www.googleapis.com/drive/v3/files?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true' +
      '&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType,size,createdTime)') +
      '&q=' + encodeURIComponent("'" + idFolder + "' in parents and trashed = false") + (token ? '&pageToken=' + encodeURIComponent(token) : '');
    const r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    const j = JSON.parse(r.getContentText());
    (j.files || []).forEach(f => {
      if (f.mimeType === 'application/vnd.google-apps.folder') sub.push(f.id);
      else fail.push({ id: f.id, nama: f.name, jenis: f.mimeType, saiz: Number(f.size) || 0, dicipta: f.createdTime ? new Date(f.createdTime).getTime() : 0 });
    });
    token = j.nextPageToken || '';
  } while (token && fail.length < 5000);
  return { fail, sub };
}
/** Sama, melalui DriveApp (lebih perlahan; digunakan jika Drive REST tidak tersedia). */
function pdfDriveApp_(idFolder) {
  const folder = DriveApp.getFolderById(idFolder), fail = [], sub = [];
  const it = folder.getFiles();
  while (it.hasNext() && fail.length < 5000) {
    const f = it.next();
    fail.push({ id: f.getId(), nama: f.getName(), jenis: f.getMimeType(), saiz: f.getSize(), dicipta: f.getDateCreated().getTime() });
  }
  const is = folder.getFolders();
  while (is.hasNext() && sub.length < 60) sub.push(is.next().getId());
  return { fail, sub };
}

/**
 * Semua fail PDF dalam folder PDF penggantian (tetapan `folderPdfGanti`) dan subfoldernya (dua aras, cth tahun / bulan):
 *   {folder, fail: [{id, nama, tarikh, anggaran, saiz}] (mengikut tarikh), cara, ralat, dibaca}
 * tarikh = tarikh dalam nama fail (tarikhNama_). Nama tanpa tarikh: tarikh fail itu dicipta dalam Drive, waktu Malaysia (anggaran: true).
 * Dicache 5 minit (ralat: 1 minit). `segar` = baca Drive semula sekarang. Folder dan failnya tidak diubah.
 */
function senaraiPdfGanti_(segar) {
  const folder = tetapan_().folderPdfGanti;
  if (!segar) {
    const simpan = cacheAmbil_(ER_CACHE_PDF_GANTI);
    if (simpan) { try { const c = JSON.parse(simpan); if (c && c.folder === folder && Array.isArray(c.fail)) return c; } catch (e) {} }
  }
  const out = { folder, fail: [], cara: '', ralat: '', dibaca: Date.now() };
  let baki = 60;
  const imbas = (id, aras) => {
    let d = null;
    try { d = pdfRest_(id); if (d) out.cara = out.cara || 'Drive REST'; } catch (e) {}
    // Drive REST memulangkan senarai kosong (bukan ralat) bagi folder yang tidak boleh dibuka: sahkan dengan DriveApp
    if (d && !aras && !d.fail.length && !d.sub.length) DriveApp.getFolderById(id).getName();
    if (!d) { d = pdfDriveApp_(id); out.cara = 'DriveApp'; }
    d.fail.forEach(f => {
      if (f.jenis !== 'application/pdf' && !/\.pdf$/i.test(f.nama)) return;
      const t = tarikhNama_(f.nama);
      out.fail.push({ id: f.id, nama: ruang_(f.nama).slice(0, 150), tarikh: t || (f.dicipta ? Utilities.formatDate(new Date(f.dicipta), ER_TZ, 'yyyy-MM-dd') : ''),
        anggaran: !t, saiz: Number(f.saiz) || 0 });
    });
    if (aras < 2) d.sub.forEach(s => { if (baki-- > 0) { try { imbas(s, aras + 1); } catch (e) {} } });
  };
  try { imbas(folder, 0); } catch (e) { out.ralat = String((e && e.message) || e).slice(0, 200); }
  out.fail.sort((a, b) => (a.tarikh < b.tarikh ? -1 : a.tarikh > b.tarikh ? 1 : a.nama.localeCompare(b.nama)));
  cacheSimpan_(ER_CACHE_PDF_GANTI, JSON.stringify(out), out.ralat ? 60 : ER_CACHE_PDF_GANTI_SAAT);
  return out;
}

/**
 * PDF penggantian untuk paparan kalendar: {kini, fail: [{id, nama, tarikh, anggaran, saiz, laporan}], amaran}. Semua guru UsersGuru.
 * `laporan` = bulan "yyyy-MM" bagi laporan bulanan (bulanLaporan_), '' bagi PDF harian. Laporan bulanan dipaparkan di bawah kalendar
 * bulan itu, bukan pada tarikh ia dimuat naik. Dikira daripada nama fail di sini, jadi bentuk cache senarai tidak berubah.
 * @param {boolean} [segar]  butang Muat semula ditekan: folder dibaca semula (paling kerap sekali seminit).
 */
function pdfGanti(segar) {
  const saya = wajibGuru_();
  let s = senaraiPdfGanti_(false);
  if (segar === true && Date.now() - (s.dibaca || 0) >= 60000) s = senaraiPdfGanti_(true);
  return { kini: masaKini_(), fail: s.fail.map(f => ({ id: f.id, nama: f.nama, tarikh: f.tarikh, anggaran: f.anggaran, saiz: f.saiz, laporan: bulanLaporan_(f.nama) })),
    amaran: !s.ralat ? '' : 'Folder PDF penggantian tidak dapat dibuka. ' + (saya.admin
      ? 'Semak pautan folder dalam tab Tetapan, dan pastikan folder itu dikongsi dengan akaun Google yang deploy API e-Relief. (' + s.ralat + ')'
      : 'Hubungi admin MyKUSESS.') };
}

/**
 * Kandungan satu PDF penggantian (base64) untuk dipaparkan atau dimuat turun. Hanya fail PDF yang berada dalam folder PDF penggantian
 * (atau subfoldernya) dihidangkan: id mesti ada dalam senarai folder itu.
 */
function failPdfGanti(id) {
  wajibGuru_();
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{10,100}$/.test(id)) throw new Error('Fail PDF tidak sah.');
  let s = senaraiPdfGanti_(false), f = s.fail.find(x => x.id === id);
  if (!f && Date.now() - (s.dibaca || 0) >= 60000) { s = senaraiPdfGanti_(true); f = s.fail.find(x => x.id === id); }
  if (!f) throw new Error('Fail PDF tidak dijumpai dalam folder PDF penggantian. Muat semula dan cuba lagi.');
  const besar = 'Fail PDF ini terlalu besar untuk dibuka dalam e-Relief (melebihi ' + Math.round(ER_MAKS_PDF_GANTI / 1048576) + ' MB).';
  if (f.saiz > ER_MAKS_PDF_GANTI) throw new Error(besar);
  let bait;
  try { bait = DriveApp.getFileById(id).getBlob().getBytes(); }
  catch (e) { throw new Error('Fail PDF tidak dapat dibuka. Muat semula dan cuba lagi.'); }
  if (bait.length > ER_MAKS_PDF_GANTI) throw new Error(besar);
  return { id, nama: f.nama, tarikh: f.tarikh, jenis: 'application/pdf', data: Utilities.base64Encode(bait) };
}

/* ============================ API: lampiran ============================ */

/** Cari fail lampiran daripada nilai sel: "Folder/nama.ext" (AppSheet / e-Relief), nama fail, atau pautan Drive. */
function failLampiran_(nilai, idFolder) {
  const s = String(nilai || '').trim();
  if (!s) return null;
  const folder = DriveApp.getFolderById(idFolder);
  const id = (/[?&]id=([A-Za-z0-9_-]{20,})/.exec(s) || /\/d\/([A-Za-z0-9_-]{20,})/.exec(s) || [])[1];
  if (id) {
    let f;
    try { f = DriveApp.getFileById(id); } catch (e) { return null; }
    const induk = f.getParents();
    while (induk.hasNext()) { if (induk.next().getId() === idFolder) return f; }
    return null;                       // fail di luar folder lampiran e-Relief tidak dihidangkan
  }
  const nama = s.split('/').pop();
  const it = folder.getFilesByName(nama);
  return it.hasNext() ? it.next() : null;
}

/**
 * Buka lampiran satu rekod (base64). Hanya guru berkenaan, pengisi borang, atau admin.
 * @param {string} id     id rekod daripada senarai ("masa|baris")
 * @param {string} medan  'dokumen' atau 'imej'
 */
function lampiran(id, medan) {
  const saya = wajibGuru_();
  if (medan !== 'dokumen' && medan !== 'imej') throw new Error('Jenis lampiran tidak sah.');
  const r = rekodIkutId_(id);
  if (!r) throw new Error('Rekod tidak dijumpai. Muat semula senarai.');
  const g = guru_();
  const i = petaGuru_(g, lajurKunci_(g))[kecil_(r.namaAsal)];
  const milik = saya.admin || r.emel === saya.emel || guruSama_(g, i, saya);
  if (!milik) throw new Error('TIADA_AKSES: Lampiran hanya boleh dibuka oleh guru berkenaan atau admin.');
  let f;
  try { f = failLampiran_(r[medan], medan === 'dokumen' ? ER_FOLDER_PDF : ER_FOLDER_IMEJ); }
  catch (e) { throw new Error('Folder lampiran tidak dapat dibuka. Hubungi admin MyKUSESS.'); }
  if (!f) throw new Error('Fail lampiran tidak dijumpai dalam folder e-Relief.');
  const blob = f.getBlob();
  return { nama: f.getName(), jenis: blob.getContentType() || (medan === 'dokumen' ? 'application/pdf' : 'image/jpeg'), data: Utilities.base64Encode(blob.getBytes()) };
}

/* ============================ Ujian (Run dari editor — juga meminta kebenaran) ============================ */

function ereliefUji() {
  Logger.log('Sheet rekod: %s | zon masa: %s | lokaliti: %s', ss_().getName(), tzSheet_(true), ss_().getSpreadsheetLocale());
  const t = tabRekod_(false);
  if (!t.sh) Logger.log('AMARAN: tab "%s" belum wujud — akan dicipta apabila borang pertama dihantar.', ER_TAB);
  else {
    const tiada = ER_LAJUR.filter(l => t.peta[l[0]] === undefined).map(l => l[1]);
    Logger.log('Tab %s: %s baris | lajur dikesan: %s%s', t.sh.getName(), Math.max(0, t.sh.getLastRow() - 1),
      ER_LAJUR.filter(l => t.peta[l[0]] !== undefined).map(l => l[1] + '=' + String.fromCharCode(65 + t.peta[l[0]])).join(', '),
      tiada.length ? ' | TIADA (akan ditambah di hujung): ' + tiada.join(', ') : '');
  }
  // senarai guru: dibaca semula daripada UsersGuru (cache diganti), kemudian cache itu disemak
  const g0 = Date.now(), g = guru_(true), g1 = Date.now();
  const teksGuru = JSON.stringify(g), dariCache = cacheAmbil_(ER_CACHE_GURU), g2 = Date.now();
  Logger.log('Cache senarai guru: %s aksara (%s bait) dalam %s keping | tersimpan dan dibaca semula: %s | baca UsersGuru %s ms, baca cache %s ms',
    teksGuru.length, Utilities.newBlob(teksGuru).getBytes().length, kepingCache_(teksGuru).length,
    dariCache === teksGuru ? 'YA' : 'TIDAK (UsersGuru akan dibaca pada setiap panggilan: maklumkan pembangun)', g1 - g0, g2 - g1);
  const t1 = Date.now(), rekod = bacaRekod_('0000-01-01', '9999-12-31').rekod, t2 = Date.now();
  const mingguIni = julatLalai_('minggu', masaKini_().slice(0, 10));
  const bilMinggu = bacaRekod_(mingguIni.dari, mingguIni.hingga).rekod.length;
  Logger.log('Masa bacaan: semua rekod %s ms | minggu ini (%s rekod) %s ms', t2 - t1, bilMinggu, Date.now() - t2);
  Logger.log('Guru (tab %s): %s orang%s', ER_GURU_TAB, g.baris.length, g.ralat ? ' | RALAT: ' + g.ralat : '');
  // tab Penggantian: lajur yang dikesan, bilangan baris, nama guru yang dikenali dan nombor WhatsApp yang tersedia
  const tg = tabGanti_();
  if (!tg.sh) Logger.log('AMARAN: tab "%s" tidak dijumpai — tab Penggantian dalam app akan memaparkan amaran.', ER_TAB_GANTI);
  else {
    const tiadaG = ER_LAJUR_GANTI.filter(l => tg.peta[l[0]] === undefined).map(l => l[1]);
    const nG = bilBaris_(tg), ambilG = Math.min(300, nG), petaNama = petaGuru_(g, g.lajurNama);
    Logger.log('Tab %s: %s baris | lajur dikesan: %s%s', tg.sh.getName(), nG,
      ER_LAJUR_GANTI.filter(l => tg.peta[l[0]] !== undefined).map(l => l[1] + '=' + (tg.peta[l[0]] + 1)).join(', '),
      tiadaG.length ? ' | TIADA: ' + tiadaG.join(', ') : '');
    if (ambilG && tg.peta.ganti !== undefined) {
      const L = bacaLajur_(tg, ['tarikh', 'ganti'], nG - ambilG + 2, ambilG);
      const nama = L.ganti.map(x => kecil_(ruang_(x))).filter(String);
      Logger.log('Penggantian (%s baris terakhir): tarikh sah %s | guru ganti dikenali dalam UsersGuru %s/%s | contoh tarikh "%s" → %s',
        ambilG, L.tarikh.filter(x => teksTarikh_(x)).length, nama.filter(x => petaNama[x] !== undefined).length, nama.length,
        L.tarikh[ambilG - 1], teksTarikh_(L.tarikh[ambilG - 1]));
    }
    Logger.log('Nombor WhatsApp guru (lajur telefon UsersGuru): %s/%s guru', (g.tel || []).filter(String).length, g.baris.length);
    // Butang WhatsApp guru ganti tidak muncul apabila (1) nama dalam tab Penggantian tidak sama dengan UsersGuru, (2) guru itu tiada
    // nombor telefon yang sah, atau (3) guru itu ada lebih daripada satu baris dalam UsersGuru dan baris pertama tiada nombor: senaraikan namanya
    const senaraiNama = a => (a.length ? a.slice(0, 60).join(' | ') + (a.length > 60 ? ' | … dan ' + (a.length - 60) + ' lagi' : '') : 'tiada');
    if (ambilG && tg.peta.ganti !== undefined) {
      const kira = {}, asal = {};
      bacaLajur_(tg, ['ganti'], nG - ambilG + 2, ambilG).ganti.forEach(x => { const n = ruang_(x), k = kecil_(n); if (k) { kira[k] = (kira[k] || 0) + 1; asal[k] = asal[k] || n; } });
      const kunci = Object.keys(kira).sort();
      Logger.log('WhatsApp guru ganti — nama dalam tab %s yang TIDAK SAMA dengan mana-mana nama UsersGuru (%s baris terakhir; betulkan ejaan): %s', tg.sh.getName(), ambilG,
        senaraiNama(kunci.filter(k => petaNama[k] === undefined).map(k => asal[k] + ' (' + kira[k] + ' kelas)')));
      Logger.log('WhatsApp guru ganti — guru ganti yang dikenali tetapi TIADA nombor telefon yang sah: %s',
        senaraiNama(kunci.filter(k => petaNama[k] !== undefined && !(g.tel || [])[petaNama[k]]).map(k => asal[k])));
    }
    const barisNama = {};
    g.nama.forEach((n, i) => { const k = kecil_(n); (barisNama[k] = barisNama[k] || []).push(i); });
    Logger.log('UsersGuru — guru tanpa nombor telefon yang sah (kosong, terlalu pendek, atau dua nombor yang tidak dipisah dengan / , ; atau "atau"): %s',
      senaraiNama(g.nama.filter((n, i) => !(g.tel || [])[i])));
    Logger.log('UsersGuru — nama yang ada lebih daripada satu baris (baris PERTAMA yang dipakai untuk nombor WhatsApp): %s',
      senaraiNama(Object.keys(barisNama).filter(k => barisNama[k].length > 1).map(k => g.nama[barisNama[k][0]] + ' (' + barisNama[k].length + ' baris' +
        ((g.tel || [])[barisNama[k][0]] ? '' : ', baris pertama tiada nombor') + ')')));
    const hariIni = bacaGanti_(masaKini_().slice(0, 10), { nama: '', guru: null });
    Logger.log('Penggantian hari ini: %s rekod%s%s', hariIni.rekod.length, hariIni.amaran ? ' | AMARAN: ' + hariIni.amaran : '',
      hariIni.rekod.length ? ' | contoh: ' + JSON.stringify(Object.assign({}, hariIni.rekod[0], { ws: hariIni.rekod[0].ws ? '(ada)' : '' })) : '');
  }
  const domain = {};
  Object.keys(g.petaEmel).forEach(e => { const d = e.split('@')[1]; domain[d] = (domain[d] || 0) + 1; });
  Logger.log('Emel yang dikenali sebagai akaun guru: %s alamat %s | dikongsi lebih seorang guru (ditolak): %s',
    Object.keys(g.petaEmel).length, JSON.stringify(domain), Object.keys(g.petaEmel).filter(e => g.petaEmel[e] < 0).length);
  ER_ADMIN_EMEL.forEach(e => { const x = guruIkutEmel_(g, e); Logger.log('Admin %s → %s', e, x ? 'guru "' + x.nama + '"' : 'TIADA pada mana-mana baris UsersGuru'); });
  if (g.baris.length) {
    const lk = lajurKunci_(g), peta = petaGuru_(g, lk);
    const kenal = rekod.filter(r => peta[kecil_(r.namaAsal)] !== undefined).length;
    Logger.log('Rekod dibaca: %s | lajur Nama menyimpan nilai lajur ke-%s UsersGuru (%s) | nama dikenali: %s/%s',
      rekod.length, lk + 1, lk === g.lajurNama ? 'nama guru' : 'kunci lain', kenal, rekod.length);
    if (rekod.length) Logger.log('Contoh rekod terakhir: %s', JSON.stringify(rekod[rekod.length - 1]));
  }
  // PDF penggantian: folder, bilangan fail PDF dan dari mana tarikhnya diambil
  try {
    const sp = senaraiPdfGanti_(true), ikutNama = sp.fail.filter(f => !f.anggaran).length;
    let namaFolder = 'TIDAK DAPAT DIBUKA';
    try { namaFolder = DriveApp.getFolderById(sp.folder).getName(); } catch (e) {}
    Logger.log('PDF penggantian: folder "%s" (%s) | %s fail PDF (cara: %s)%s | tarikh daripada nama fail: %s | daripada tarikh fail dicipta: %s | contoh: %s',
      namaFolder, sp.folder, sp.fail.length, sp.cara || '-', sp.ralat ? ' | RALAT: ' + sp.ralat : '', ikutNama, sp.fail.length - ikutNama,
      sp.fail.slice(-3).map(f => f.nama + ' → ' + f.tarikh + (f.anggaran ? ' (anggaran)' : '')).join(' ; ') || 'tiada');
    const lap = sp.fail.filter(f => bulanLaporan_(f.nama));
    Logger.log('Laporan bulanan (nama fail ada "laporan" + bulan): %s fail | %s', lap.length, lap.map(f => f.nama + ' → ' + bulanLaporan_(f.nama)).join(' ; ') || 'tiada');
  } catch (e) { Logger.log('PDF penggantian: RALAT %s', e.message); }
  [['PDF', ER_FOLDER_PDF], ['gambar', ER_FOLDER_IMEJ]].forEach(x => {
    try { Logger.log('Folder %s: %s', x[0], DriveApp.getFolderById(x[1]).getName()); }
    catch (e) { Logger.log('RALAT folder %s: %s', x[0], e.message); }
  });
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + ER_FIREBASE_API_KEY, {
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
  return { modul: 'erelief', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
