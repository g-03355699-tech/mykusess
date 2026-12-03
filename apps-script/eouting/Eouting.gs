/**
 * e-Outing MyKUSESS — API rekod outing dan balik bermalam (Apps Script Web App)
 *
 * Antara muka: tab "Rekod" dalam portal Murid / Ibu Bapa Wardenku (jubin e-Outing MyKUSESS, https://mykusess.web.app/wardenku/?buka=rekod).
 * Rekod dibaca TERUS daripada tab "Kehadiran" Google Sheet e-Outing (rekod keluar / masuk yang ditulis oleh sistem pondok jaga);
 * senarai murid daripada tab "Users" Sheet yang sama. Tiada apa-apa disalin ke Firestore, dan Sheet DIBACA SAHAJA: skrip ini tidak
 * memanggil sebarang kaedah tulis (ujian API menyemaknya).
 *
 * Skrip ini BERASINGAN daripada Apps Script Wardenku (permohonan, makluman, analisis): ia milik akaun MyKUSESS dan di-deploy dengan
 * clasp seperti API MyKUSESS yang lain, supaya menambah tab Rekod tidak menyentuh skrip Wardenku yang sedang berjalan.
 *
 * AKSES (dikuatkuasakan di sini, bukan di antara muka). Setiap panggilan mesti membawa token ID Firebase projek Wardenku
 * (e-outing-kusess; log masuk Google):
 *   - GURU  : emel yang ada peranan guru / warden / suwarden / pentadbir / admin dalam koleksi Firestore `staffRoles` Wardenku
 *             → SEMUA rekod: ringkasan mengikut tarikh (bilangan rekod setiap hari) dan senarai nama murid untuk cadangan carian;
 *               rekod satu tarikh (`tarikh`), atau carian nama murid (`q`, EO_HAD rekod setiap halaman).
 *   - MURID : ID DELIMa murid (…@moe-dl.edu.my) yang ada pada lajur Emel tab Users → rekod murid ITU sahaja.
 *   - Akaun lain (termasuk ibu bapa, dan murid bertanda TPS): tiada rekod (`peranan: TIADA`).
 * Peranan staf dibaca daripada staffRoles/{emel} melalui Firestore REST dengan token pengguna itu sendiri (peraturan Firestore hanya
 * membenarkan seseorang membaca dokumen emelnya sendiri), jadi skrip ini tidak memerlukan akaun perkhidmatan.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh MEMBUKA Google Sheet EO_SPREADSHEET_ID. Jalankan eoutingUji sekali dalam editor (kebenaran + semakan).
 */

const VERSI = '1.1.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';

const EO_SPREADSHEET_ID = '1-ZVnd5e8DumXuCVbUIANPt9f2iH_EmwbvPfmOYfHZ9U';     // Google Sheet e-Outing
const EO_TAB_KEHADIRAN = 'Kehadiran';
const EO_TAB_MURID = 'Users';
const EO_FIREBASE_PROJECT = 'e-outing-kusess';                                 // projek Firebase Wardenku (token log masuk)
const EO_FIREBASE_API_KEY = 'AIzaSyCwFY1541914WtNPFonVGYALmtfKSNhIh8';         // kunci klien awam Wardenku
const EO_PERANAN_GURU = ['guru', 'warden', 'suwarden', 'pentadbir', 'admin'];
const EO_DOMAIN_MURID = 'moe-dl.edu.my';
const EO_TZ = 'Asia/Kuala_Lumpur';

const EO_HAD = 100;                 // rekod setiap halaman (guru)
const EO_HAD_MURID = 500;           // had rekod seorang murid
const EO_CARI_MIN = 3;              // carian nama: sekurang-kurangnya 3 aksara
const EO_CACHE_TOKEN_SAAT = 3600;
const EO_CACHE_PERANAN_SAAT = 300;  // peranan staf: 5 minit (perubahan dalam Wardenku berkuat kuasa selepas itu)

let SESI_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. Semuanya memerlukan token. */
const EO_API = { rekod };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SESI_ = null;                                                  // tiada keadaan dibawa dari panggilan lain
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(EO_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = EO_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'e-Outing MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================ Pengesahan token Firebase (projek Wardenku) ============================ */

function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}
function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function cincang_(teks) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(teks))); }
function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function ruang_(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }
function firestore_(laluan) { return 'https://firestore.googleapis.com/v1/projects/' + EO_FIREBASE_PROJECT + '/databases/(default)/documents/' + laluan; }

/**
 * Sahkan token ID Firebase dan pulangkan sesi {email, exp, token}. Token disahkan oleh Google sendiri (accounts:lookup); jika kunci
 * API disekat, Firestore REST digunakan sebagai sandaran. Dicache hingga token tamat tempoh (paling lama sejam).
 */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'eo_tok_' + cincang_(t);
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return { email: c.email, exp: c.exp, token: t }; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== EO_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + EO_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk e-Outing.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Log masuk semula.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + EO_FIREBASE_API_KEY, {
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
    // settings/kiosk boleh dibaca umum: Firestore menjawab 200 / 404 bagi token yang sah dan 401 bagi token palsu atau luput
    const kod2 = UrlFetchApp.fetch(firestore_('settings/kiosk'), { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t } }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = kecil_(email);
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(EO_CACHE_TOKEN_SAAT, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return { email, exp: p.exp, token: t };
}

/* ============================ Siapa pengguna ini ============================ */

/** Peranan staf Wardenku bagi sesi ini (staffRoles/{emel}, dibaca dengan token pengguna sendiri) → senarai peranan ([] jika bukan staf). */
function perananStaf_(sesi) {
  const cache = CacheService.getScriptCache(), kunci = 'eo_staf_' + cincang_(sesi.email).slice(0, 40);
  const simpan = cache.get(kunci);
  if (simpan) { try { return JSON.parse(simpan); } catch (e) {} }
  const res = UrlFetchApp.fetch(firestore_('staffRoles/' + encodeURIComponent(sesi.email)), { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + sesi.token } });
  const kod = res.getResponseCode();
  let peranan = [];
  if (kod === 200) {
    const nilai = (((JSON.parse(res.getContentText()).fields || {}).roles || {}).arrayValue || {}).values || [];
    peranan = nilai.map(v => String(v.stringValue || '')).filter(Boolean);
  } else if (kod === 401) {
    throw new Error('SESI_TAMAT: Sesi log masuk tidak sah atau tamat. Log masuk semula.');
  } else if (kod !== 404 && kod !== 403) {
    throw new Error('Peranan akaun tidak dapat disemak (' + kod + '). Cuba lagi.');
  }
  try { cache.put(kunci, JSON.stringify(peranan), EO_CACHE_PERANAN_SAAT); } catch (e) {}
  return peranan;
}

/** Bertanda TPS (telah pindah sekolah)? Sama seperti modul MyKUSESS lain: perkataan penuh TPS pada nama, kelas atau tingkatan. */
function tps_(teks) { return /(^|[^A-Za-z0-9])TPS(?![A-Za-z0-9])/i.test(String(teks == null ? '' : teks)); }

/** ID kad / kod QR dinormalkan untuk perbandingan (huruf kecil; awalan "mykusses:" pada kod QR dibuang). */
function kunciId_(x) { return kecil_(x).replace(/^mykusses:/, ''); }
function kunciNama_(x) { return ruang_(x).toUpperCase(); }

function lajur_(kepala, nama) {
  const h = kepala.map(kecil_);
  for (let i = 0; i < nama.length; i++) { const c = h.indexOf(nama[i]); if (c >= 0) return c; }
  return -1;
}

/** Murid bagi ID DELIMa ini (tab Users) → {nama, tingkatan, kelas, id: [...]}, {pindah: 1} jika semua barisnya bertanda TPS, atau null. */
function murid_(ss, emel) {
  const sh = ss.getSheetByName(EO_TAB_MURID);
  if (!sh) throw new Error('Tab "' + EO_TAB_MURID + '" tidak dijumpai dalam Google Sheet e-Outing.');
  const v = sh.getDataRange().getDisplayValues();
  if (!v.length) return null;
  const c = { nama: lajur_(v[0], ['nama']), tk: lajur_(v[0], ['tahap/tgkt', 'tingkatan']), kls: lajur_(v[0], ['kelas']), emel: lajur_(v[0], ['emel']),
    apdm: lajur_(v[0], ['idapdm']), myk: lajur_(v[0], ['idmykusess']), qr: lajur_(v[0], ['qrmykusess']) };
  if (c.nama < 0 || c.emel < 0) throw new Error('Lajur Nama / Emel tidak dijumpai dalam tab ' + EO_TAB_MURID + '.');
  const e = kecil_(emel);
  let pilih = null, pindah = false;
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    if (kecil_(r[c.emel]) !== e || !ruang_(r[c.nama])) continue;
    const sel = (k) => (k >= 0 ? ruang_(r[k]) : '');
    if (tps_(sel(c.kls)) || tps_(sel(c.tk)) || tps_(sel(c.nama))) { pindah = true; continue; }
    pilih = { nama: sel(c.nama), tingkatan: sel(c.tk), kelas: sel(c.kls), id: [sel(c.apdm), sel(c.myk), sel(c.qr)].map(kunciId_).filter(Boolean) };
    break;
  }
  return pilih || (pindah ? { pindah: 1 } : null);
}

/** Peranan sesi ini: {peranan: 'guru'} | {peranan: 'murid', murid} | {peranan: 'TIADA', sebab}. */
function siapa_(ss) {
  const staf = perananStaf_(SESI_);
  if (staf.some(r => EO_PERANAN_GURU.indexOf(r) >= 0)) return { peranan: 'guru' };
  if (!SESI_.email.endsWith('@' + EO_DOMAIN_MURID)) return { peranan: 'TIADA', sebab: 'BUKAN_WARGA' };
  const m = murid_(ss, SESI_.email);
  if (!m) return { peranan: 'TIADA', sebab: 'BUKAN_WARGA' };
  if (m.pindah) return { peranan: 'TIADA', sebab: 'PINDAH' };
  return { peranan: 'murid', murid: m };
}

/* ============================ Tab Kehadiran ============================ */

/** "26-11-2026" / "26/11/2026" / "2026-11-26" → "2026-11-26" ('' jika bukan tarikh). */
function tarikh_(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}
/** "12:37:53 pm" / "13:05" / "5:51 PTG" → "12:37" (24 jam; '' jika bukan masa). */
function masa_(s) {
  const m = String(s || '').trim().toLowerCase().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm|pg|ptg|tgh|mlm|pagi|petang|malam)?/);
  if (!m) return '';
  let h = +m[1];
  const ap = m[3];
  if (ap === 'pm' || ap === 'ptg' || ap === 'petang' || ap === 'mlm' || ap === 'malam') { if (h < 12) h += 12; }
  else if (ap === 'tgh') { if (h < 11) h += 12; }
  else if ((ap === 'am' || ap === 'pg' || ap === 'pagi') && h === 12) h = 0;
  if (h > 23 || +m[2] > 59) return '';
  return ('0' + h).slice(-2) + ':' + m[2];
}

/** Semua rekod tab Kehadiran yang ada nama dan sekurang-kurangnya satu tarikh, terbaharu dahulu. `kunci` dan `id` untuk tapisan dalaman sahaja. */
function kehadiran_(ss) {
  const sh = ss.getSheetByName(EO_TAB_KEHADIRAN);
  if (!sh) throw new Error('Tab "' + EO_TAB_KEHADIRAN + '" tidak dijumpai dalam Google Sheet e-Outing.');
  const v = sh.getDataRange().getDisplayValues();
  if (!v.length) return [];
  const c = { qr: lajur_(v[0], ['data qr murid']), apdm: lajur_(v[0], ['idapdm']), nama: lajur_(v[0], ['nama']), tk: lajur_(v[0], ['tingkatan']),
    kls: lajur_(v[0], ['kelas']), sebab: lajur_(v[0], ['sebab']), dK: lajur_(v[0], ['tarikh keluar']), mK: lajur_(v[0], ['masa keluar']),
    dM: lajur_(v[0], ['tarikh masuk']), mM: lajur_(v[0], ['masa masuk']) };
  if (c.nama < 0 || c.dK < 0 || c.dM < 0) throw new Error('Lajur Nama / Tarikh Keluar / Tarikh Masuk tidak dijumpai dalam tab ' + EO_TAB_KEHADIRAN + '.');
  const rekod = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i], sel = (k) => (k >= 0 ? ruang_(r[k]) : '');
    const nama = sel(c.nama), dK = tarikh_(sel(c.dK)), dM = tarikh_(sel(c.dM));
    if (!nama || (!dK && !dM)) continue;
    const mK = dK ? masa_(sel(c.mK)) : '', mM = dM ? masa_(sel(c.mM)) : '';
    rekod.push({
      nama, kelas: [sel(c.tk), sel(c.kls)].filter(Boolean).join(' '), sebab: sel(c.sebab), dK, mK, dM, mM,
      susun: (dK || dM) + ' ' + ((dK ? mK : mM) || '00:00') + ' ' + ('000000' + i).slice(-7),      // tarikh keluar (atau masuk), kemudian baris Sheet
      kunci: kunciNama_(nama), id: [sel(c.apdm), sel(c.qr)].map(kunciId_).filter(Boolean),
    });
  }
  rekod.sort((a, b) => (a.susun < b.susun ? 1 : a.susun > b.susun ? -1 : 0));
  return rekod;
}

function papar_(x) { return { nama: x.nama, kelas: x.kelas, sebab: x.sebab, dK: x.dK, mK: x.mK, dM: x.dM, mM: x.mM }; }

/** Rekod ini milik murid ini? ID APDM / kod QR / ID kad yang sama; nama hanya dipakai jika rekod itu tiada sebarang ID. */
function milikMurid_(x, m, kunciNamaMurid) {
  if (x.id.length) return x.id.some(k => m.id.indexOf(k) >= 0);
  return x.kunci === kunciNamaMurid;
}

/* ============================ API ============================ */

/** Tarikh kumpulan sesuatu rekod: tarikh keluar, atau tarikh masuk jika tiada rekod keluar. */
function hari_(x) { return x.dK || x.dM; }

/**
 * Rekod outing dan balik bermalam.
 *   guru  : {peranan:'guru', jumlahSemua, hari: [{t, bil}] (setiap tarikh dan bilangan rekodnya, terbaharu dahulu), …} dan salah satu:
 *             - {q}            carian nama murid (≥ 3 aksara), `mula` = indeks rekod pertama → {q, jumlah, mula, had, rekod}
 *             - {tarikh}       semua rekod satu tarikh ("yyyy-MM-dd")                         → {tarikh, jumlah, rekod}
 *             - tanpa kedua-duanya: rekod tarikh TERKINI                                      → {tarikh, jumlah, rekod}
 *           {nama: true} menambah `nama`: senarai nama murid yang ada rekod (untuk cadangan carian), diminta sekali semasa mula.
 *   murid : → {peranan:'murid', murid: {nama, kelas}, jumlah, rekod} (rekod murid itu sahaja; pilihan diabaikan)
 *   lain  : → {peranan:'TIADA', sebab: 'BUKAN_WARGA' | 'PINDAH'} tanpa sebarang rekod
 * Setiap rekod: {nama, kelas, sebab, dK, mK, dM, mM} (tarikh "yyyy-MM-dd", masa "HH:mm"; '' jika tiada).
 */
function rekod(pilihan) {
  const p = pilihan && typeof pilihan === 'object' ? pilihan : {};
  const ss = SpreadsheetApp.openById(EO_SPREADSHEET_ID);
  const s = siapa_(ss);
  const asas = { versi: VERSI, sekolah: NAMA_SEKOLAH, peranan: s.peranan, emel: SESI_.email };
  if (s.peranan === 'TIADA') return Object.assign(asas, { sebab: s.sebab });

  const semua = kehadiran_(ss);
  if (s.peranan === 'murid') {
    const kn = kunciNama_(s.murid.nama);
    const milik = semua.filter(x => milikMurid_(x, s.murid, kn));
    return Object.assign(asas, { murid: { nama: s.murid.nama, kelas: [s.murid.tingkatan, s.murid.kelas].filter(Boolean).join(' ') },
      jumlah: milik.length, rekod: milik.slice(0, EO_HAD_MURID).map(papar_) });
  }

  // ringkasan mengikut tarikh (rekod sudah tersusun terbaharu dahulu, jadi tarikh juga)
  const hari = [], indeksHari = {};
  semua.forEach(x => { const t = hari_(x); if (indeksHari[t] === undefined) { indeksHari[t] = hari.length; hari.push({ t, bil: 0 }); } hari[indeksHari[t]].bil++; });
  const out = Object.assign(asas, { jumlahSemua: semua.length, hari });
  if (p.nama === true) {
    const ada = {};
    semua.forEach(x => { if (!ada[x.kunci]) ada[x.kunci] = x.nama; });
    out.nama = Object.keys(ada).sort().map(k => ada[k]);
  }

  const q = kunciNama_(String(p.q == null ? '' : p.q).slice(0, 80));
  if (q) {
    if (q.length < EO_CARI_MIN) throw new Error('Taip sekurang-kurangnya ' + EO_CARI_MIN + ' huruf nama murid.');
    const tapis = semua.filter(x => x.kunci.indexOf(q) >= 0);
    const mula = Math.max(0, Math.min(tapis.length, Math.floor(Number(p.mula) || 0)));
    return Object.assign(out, { q, jumlah: tapis.length, mula, had: EO_HAD, rekod: tapis.slice(mula, mula + EO_HAD).map(papar_) });
  }
  let tarikh = '';
  if (p.tarikh != null && p.tarikh !== '') {
    tarikh = /^\d{4}-\d{2}-\d{2}$/.test(String(p.tarikh)) ? String(p.tarikh) : '';
    if (!tarikh) throw new Error('Tarikh tidak sah.');
  } else if (hari.length) tarikh = hari[0].t;                     // tiada pilihan: tarikh terkini
  const milikHari = tarikh ? semua.filter(x => hari_(x) === tarikh) : [];
  return Object.assign(out, { q: '', tarikh, jumlah: milikHari.length, rekod: milikHari.map(papar_) });
}

/* ============================ Semakan dalam editor ============================ */

/** Jalankan sekali dalam editor Apps Script: memberi kebenaran (Sheet + sambungan luar) dan melaporkan apa yang dibaca. Tiada nama murid dilog. */
function eoutingUji() {
  UrlFetchApp.fetch(firestore_('settings/kiosk'), { muteHttpExceptions: true });                    // kebenaran sambungan luar
  const ss = SpreadsheetApp.openById(EO_SPREADSHEET_ID);
  Logger.log('Google Sheet: %s', ss.getName());
  const k = ss.getSheetByName(EO_TAB_KEHADIRAN), u = ss.getSheetByName(EO_TAB_MURID);
  Logger.log('Tab %s: %s · Tab %s: %s', EO_TAB_KEHADIRAN, k ? 'ada' : 'TIADA', EO_TAB_MURID, u ? 'ada' : 'TIADA');
  if (!k || !u) return;
  const baris = Math.max(0, k.getLastRow() - 1), rekodSah = kehadiran_(ss);
  Logger.log('Kehadiran: %s baris, %s rekod dibaca, %s dilangkau (tiada nama atau tiada tarikh yang dikenali)', String(baris), String(rekodSah.length), String(baris - rekodSah.length));
  Logger.log('  tanpa masa keluar yang dikenali: %s · belum masuk: %s · tanpa ID (dipadankan dengan nama): %s',
    String(rekodSah.filter(x => x.dK && !x.mK).length), String(rekodSah.filter(x => x.dK && !x.dM).length), String(rekodSah.filter(x => !x.id.length).length));
  if (rekodSah.length) Logger.log('  tarikh terawal %s, terkini %s', rekodSah[rekodSah.length - 1].dK || rekodSah[rekodSah.length - 1].dM, rekodSah[0].dK || rekodSah[0].dM);
  const v = u.getDataRange().getDisplayValues(), cE = lajur_(v[0], ['emel']), cN = lajur_(v[0], ['nama']);
  const murid = v.slice(1).filter(r => ruang_(r[cN]));
  Logger.log('Users: %s murid, %s ada ID DELIMa (boleh log masuk), %s bertanda TPS', String(murid.length),
    String(murid.filter(r => cE >= 0 && kecil_(r[cE]).endsWith('@' + EO_DOMAIN_MURID)).length), String(murid.filter(r => r.some(tps_)).length));
  Logger.log('Selesai. Versi %s.', VERSI);
}
