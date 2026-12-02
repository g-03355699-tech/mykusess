/**
 * Statistik MyKUSESS — API penggunaan Firestore dan Hosting untuk admin (Apps Script Web App)
 *
 * Portal MyKUSESS (https://mykusess.web.app, Admin → Statistik) memanggil API ini untuk memaparkan bilangan bacaan, tulisan dan pemadaman
 * Firestore projek Firebase `mykusess` setiap hari, berbanding had percuma harian. Angka itu disimpan oleh Google dalam Cloud Monitoring
 * (bukan dalam Firestore), jadi pelayar tidak boleh membacanya: skrip ini mengambilnya dengan kebenaran akaun yang men-deploy-nya.
 *
 * AKSES: hanya admin MyKUSESS (ST_ADMIN_EMEL), dengan token ID Firebase (log masuk Google di portal). Skrip ini MEMBACA metrik sahaja:
 * skop `monitoring.read`. Ia tidak membuka Firestore, Google Sheet atau Drive.
 *
 * PERSEDIAAN (sekali): akaun yang deploy mesti ada peranan Monitoring Viewer + Service Usage Consumer (atau Owner / Editor) pada projek
 * `mykusess` (skrip dimiliki akaun DELIMa, projek Firebase dimiliki akaun kusess.edu.my), Cloud Monitoring API mesti hidup untuk projek
 * itu, dan fungsi `statistikUji` mesti dijalankan sekali dalam editor untuk memberi kebenaran. Lihat apps-script/statistik/README.md.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 */

const VERSI = '1.0.1';
const ST_PROJEK = 'mykusess';                       // projek Firebase / Google Cloud yang dipantau
const ST_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
const ST_FIREBASE_PROJECT = 'mykusess';
const ST_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
const ST_TZ = 'Asia/Kuala_Lumpur';
const ST_HARI = 31;                                 // tempoh yang diambil
const ST_CACHE_SAAT = 600;                          // jawapan dicache 10 minit (metrik Google sendiri lewat beberapa minit)

/** Had percuma harian Firestore (pelan Spark). Kiraan had ditetapkan semula sekitar tengah malam waktu Pasifik (AS). */
const ST_HAD = { baca: 50000, tulis: 20000, padam: 20000 };
const ST_ZON_HAD = 'America/Los_Angeles';
const ST_PAUTAN_IAM = 'https://console.cloud.google.com/iam-admin/iam?project=' + ST_PROJEK;

/** Metrik Cloud Monitoring: nama semasa dahulu, nama lama sebagai sandaran (mana yang ada data dipakai). */
const ST_METRIK = {
  baca: ['firestore.googleapis.com/document/read_ops_count', 'firestore.googleapis.com/document/read_count'],
  tulis: ['firestore.googleapis.com/document/write_ops_count', 'firestore.googleapis.com/document/write_count'],
  padam: ['firestore.googleapis.com/document/delete_ops_count', 'firestore.googleapis.com/document/delete_count'],
  hosting: ['firebasehosting.googleapis.com/network/sent_bytes_count']          // bait yang dihantar oleh Firebase Hosting (pilihan)
};

let SESI_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. Semuanya memerlukan token admin. */
const ST_API = { firestore };

/** Permintaan: {fn, args: [...], idToken} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  const t0 = Date.now();
  try {
    SESI_ = null;
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(ST_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    if (ST_ADMIN_EMEL.map(kecil_).indexOf(kecil_(SESI_.email)) < 0) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik.');
    const hasil = ST_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  out.ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'Statistik MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================ Pengesahan token Firebase (sama seperti modul lain) ============================ */

function kecil_(x) { return String(x == null ? '' : x).trim().toLowerCase(); }
function b64Json_(part) {
  let s = String(part);
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString());
}
function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }

/** Sahkan token ID Firebase dan pulangkan sesi {email, nama, exp}. Token disahkan oleh Google sendiri (accounts:lookup). Dicache ≤10 minit. */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun Google anda.');
  const cache = CacheService.getScriptCache();
  const kunci = 'st_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== ST_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + ST_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + ST_FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: t }), muteHttpExceptions: true
  });
  const kod = res.getResponseCode();
  if (kod === 400) throw new Error('SESI_TAMAT: Sesi log masuk tidak sah atau tamat. Log masuk semula.');
  // Tiada sandaran di sini: jika Google tidak dapat mengesahkan token, admin tidak dibenarkan masuk (statistik bukan fungsi kritikal)
  if (kod !== 200) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '). Cuba lagi.');
  const u = (JSON.parse(res.getContentText()).users || [])[0];
  if (!u || u.localId !== p.sub) throw new Error('SESI_TAMAT: Sesi log masuk tidak sah. Log masuk semula.');
  if (u.disabled) throw new Error('AKSES_DITOLAK: Akaun ini telah dinyahaktifkan.');
  const email = kecil_(u.email);
  if (!email || u.emailVerified !== true) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google.');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(600, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Cloud Monitoring ============================ */

function iso_(ms) { return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z'); }

/** URL projects.timeSeries.list: jumlah satu metrik bagi setiap tempoh `saat`, merentas semua siri (pangkalan data, jenis). */
function urlSiri_(metrik, mulaMs, tamatMs, saat, tokenHalaman) {
  const q = ['filter=' + encodeURIComponent('metric.type="' + metrik + '"'),
    'interval.startTime=' + encodeURIComponent(iso_(mulaMs)), 'interval.endTime=' + encodeURIComponent(iso_(tamatMs)),
    'aggregation.alignmentPeriod=' + saat + 's', 'aggregation.perSeriesAligner=ALIGN_SUM', 'aggregation.crossSeriesReducer=REDUCE_SUM', 'pageSize=5000'];
  if (tokenHalaman) q.push('pageToken=' + encodeURIComponent(tokenHalaman));
  return 'https://monitoring.googleapis.com/v3/projects/' + ST_PROJEK + '/timeSeries?' + q.join('&');
}

/**
 * Mesej dan petunjuk daripada jawapan ralat Cloud Monitoring → {kod, mesej, petunjuk, pautan}. Petunjuk menyatakan apa yang perlu dibuat
 * oleh admin (hidupkan API, beri kebenaran, atau beri peranan), supaya halaman Statistik boleh memaparkannya terus.
 */
function akaunSkrip_() { try { return String(Session.getEffectiveUser().getEmail() || ''); } catch (e) { return ''; } }

/** Skrip berjalan sebagai akaun yang men-deploy-nya. Jika akaun itu bukan pemilik projek Firebase, pemilik mesti memberinya dua peranan. */
function petunjukIam_() {
  const akaun = akaunSkrip_();
  return 'Akaun yang menjalankan skrip ini' + (akaun ? ' (' + akaun + ')' : '') + ' belum diberi kebenaran pada projek ' + ST_PROJEK +
    '. Buka pautan di bawah (halaman IAM) dengan akaun PEMILIK projek Firebase, tekan Grant access, masukkan emel akaun skrip itu dan beri DUA peranan: ' +
    'Monitoring Viewer dan Service Usage Consumer. Simpan, tunggu seminit, kemudian jalankan statistikUji sekali lagi.';
}

function huraiRalat_(kod, teks) {
  let mesej = '', status = '';
  try { const j = JSON.parse(teks); mesej = String((j.error && j.error.message) || ''); status = String((j.error && j.error.status) || ''); } catch (e) { mesej = String(teks || '').slice(0, 300); }
  const pautan = (/https:\/\/console\.(?:developers|cloud)\.google\.com\/[^\s"']+/.exec(mesej) || [''])[0].replace(/[.,)]+$/, '');
  let petunjuk = 'Cuba lagi sebentar. Jika berulang, jalankan fungsi statistikUji dalam editor skrip Statistik dan baca lognya.';
  if (/insufficient authentication scopes|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(mesej + status)) {
    petunjuk = 'Kebenaran membaca metrik belum diberi. Buka editor skrip Statistik MyKUSESS, jalankan fungsi statistikUji dan benarkan SEMUA akses.';
  } else if (/has not been used in project|is disabled|SERVICE_DISABLED/i.test(mesej + status)) {
    petunjuk = 'Cloud Monitoring API belum dihidupkan. Buka pautan di bawah dengan akaun pemilik projek, tekan Enable, tunggu seminit dan cuba lagi.';
  } else if (kod === 403 || /serviceusage\.services\.use|USER_PROJECT_DENIED|PERMISSION_DENIED|monitoring\.timeSeries\.list/i.test(mesej + status)) {
    return { kod, mesej: mesej.slice(0, 400), petunjuk: petunjukIam_(), pautan: ST_PAUTAN_IAM };
  } else if (kod === 401) {
    petunjuk = 'Kebenaran skrip tamat atau belum diberi. Jalankan fungsi statistikUji dalam editor skrip Statistik MyKUSESS.';
  } else if (kod === 404) {
    petunjuk = 'Projek ' + ST_PROJEK + ' tidak dijumpai oleh akaun yang deploy skrip ini. Pastikan skrip di-deploy dengan akaun yang memiliki projek Firebase itu.';
  }
  return { kod, mesej: mesej.slice(0, 400), petunjuk, pautan };
}

/**
 * Ambil beberapa siri sekali gus. `minta` = [{kunci, metrik, mula, tamat, saat}] → {siri: {kunci: [{t (ms mula tempoh), n}]}, ralat}.
 * Pengepala X-Goog-User-Project menetapkan projek yang dipantau sebagai projek kuota, supaya Cloud Monitoring API tidak perlu
 * dihidupkan dalam projek Cloud tersembunyi skrip ini. Jika akaun tidak dibenarkan memakai projek itu sebagai projek kuota, cubaan
 * kedua dibuat tanpa pengepala itu; jika cubaan kedua juga gagal, penolakan PERTAMA yang dilaporkan (ralat cubaan kedua menunjuk ke
 * projek tersembunyi skrip, yang tidak boleh dibuka oleh pengguna: log pengguna 3 Dis 2026).
 */
function ambilSiri_(minta) {
  const token = ScriptApp.getOAuthToken();
  const panggil = (denganProjek) => {
    const kepala = { Authorization: 'Bearer ' + token };
    if (denganProjek) kepala['X-Goog-User-Project'] = ST_PROJEK;
    const jawapan = UrlFetchApp.fetchAll(minta.map(m => ({ url: urlSiri_(m.metrik, m.mula, m.tamat, m.saat), headers: kepala, muteHttpExceptions: true })));
    return jawapan.map(r => ({ kod: r.getResponseCode(), teks: r.getContentText() }));
  };
  let jawapan = panggil(true), tolakProjek = null;
  const ditolak = jawapan.filter(j => j.kod === 403 && /serviceusage\.services\.use|USER_PROJECT_DENIED/i.test(j.teks))[0];
  if (ditolak) { tolakProjek = huraiRalat_(403, ditolak.teks); jawapan = panggil(false); }
  const siri = {};
  let ralat = null;
  jawapan.forEach((j, i) => {
    const m = minta[i];
    if (j.kod !== 200) {
      // metrik yang tidak dikenali (400 / 404 bagi nama metrik) bukan ralat persediaan: siri itu kosong
      if (!(m.pilihan || /Cannot find metric|not a valid metric|unknown metric|does not match any/i.test(j.teks))) ralat = ralat || huraiRalat_(j.kod, j.teks);
      siri[m.kunci] = [];
      return;
    }
    const titik = [];
    try {
      (JSON.parse(j.teks).timeSeries || []).forEach(s => (s.points || []).forEach(p => {
        const n = Number((p.value && (p.value.int64Value != null ? p.value.int64Value : p.value.doubleValue)) || 0);
        if (n) titik.push({ t: Date.parse(p.interval.startTime), n: Math.round(n) });
      }));
    } catch (e) {}
    siri[m.kunci] = titik;
  });
  if (ralat && tolakProjek) ralat = tolakProjek;
  return { siri, ralat };
}

/** Tarikh (yyyy-MM-dd) dalam zon waktu itu bagi satu saat (ms). */
function tarikhZon_(ms, zon) { return Utilities.formatDate(new Date(ms), zon, 'yyyy-MM-dd'); }
/** Saat (ms) tengah malam terakhir dalam zon waktu itu, sebelum atau pada `ms`. */
function tengahMalam_(ms, zon) {
  const f = Utilities.formatDate(new Date(ms), zon, 'HH:mm:ss').split(':').map(Number);
  return ms - (f[0] * 3600 + f[1] * 60 + f[2]) * 1000 - (ms % 1000);
}

/**
 * ADMIN: penggunaan Firestore projek `mykusess`.
 *   → {versi, projek, kini, sedia: true, had, kuota: {mula (ISO), setSemula (ISO), baca, tulis, padam}, hari: [{t, baca, tulis, padam, hosting}],
 *      metrik: {baca, tulis, padam}, lewatMinit}
 *   atau, jika persediaan belum lengkap, {versi, projek, kini, sedia: false, ralat: {kod, mesej, petunjuk, pautan}}.
 * `hari` = 31 hari terakhir mengikut waktu Malaysia (terbaharu dahulu). `kuota` = jumlah sejak tengah malam waktu Pasifik, iaitu tempoh
 * yang dikira oleh had percuma harian. Dicache 10 minit; `segar` = ambil semula sekarang.
 */
function firestore(segar) {
  const cache = CacheService.getScriptCache(), kunciCache = 'st_firestore_v1';
  if (segar !== true) { const c = cache.get(kunciCache); if (c) { try { return JSON.parse(c); } catch (e) {} } }
  const kini = Date.now(), jam = Math.floor(kini / 3600000) * 3600000, mula = jam - ST_HARI * 86400000;
  const asas = { versi: VERSI, projek: ST_PROJEK, kini: Utilities.formatDate(new Date(kini), ST_TZ, 'yyyy-MM-dd HH:mm:ss') };

  // setiap metrik: siri sejam (jam penuh, sejajar dengan jam UTC supaya sempadan hari tepat) + jam semasa yang belum lengkap (seminit);
  // nama semasa dan nama lama diminta bersama
  const minta = [];
  Object.keys(ST_METRIK).forEach(k => ST_METRIK[k].forEach((metrik, i) => {
    minta.push({ kunci: k + '|' + i + '|jam', metrik, mula, tamat: jam, saat: 3600, pilihan: k === 'hosting' || i > 0 });
    if (kini - jam >= 120000) minta.push({ kunci: k + '|' + i + '|kini', metrik, mula: jam, tamat: kini, saat: 60, pilihan: true });
  }));
  let r;
  try { r = ambilSiri_(minta); }
  catch (e) { return Object.assign(asas, { sedia: false, ralat: { kod: 0, mesej: String((e && e.message) || e).slice(0, 400), pautan: '',
    petunjuk: 'Skrip Statistik belum dibenarkan memanggil Google. Buka editor skrip Statistik MyKUSESS, jalankan fungsi statistikUji dan benarkan SEMUA akses.' } }); }
  if (r.ralat) return Object.assign(asas, { sedia: false, ralat: r.ralat });

  // bagi setiap jenis: nama metrik yang ada data (nama semasa diutamakan)
  const titik = {}, dipakai = {};
  Object.keys(ST_METRIK).forEach(k => {
    let pilih = 0;
    for (let i = 0; i < ST_METRIK[k].length; i++) { if ((r.siri[k + '|' + i + '|jam'] || []).length || (r.siri[k + '|' + i + '|kini'] || []).length) { pilih = i; break; } }
    titik[k] = (r.siri[k + '|' + pilih + '|jam'] || []).concat(r.siri[k + '|' + pilih + '|kini'] || []);
    dipakai[k] = ST_METRIK[k][pilih];
  });

  const mulaHad = tengahMalam_(kini, ST_ZON_HAD), kuota = { mula: iso_(mulaHad), setSemula: iso_(mulaHad + 86400000), baca: 0, tulis: 0, padam: 0 };
  const ikutHari = {};
  for (let i = 0; i < ST_HARI; i++) ikutHari[tarikhZon_(kini - i * 86400000, ST_TZ)] = { baca: 0, tulis: 0, padam: 0, hosting: 0 };
  Object.keys(titik).forEach(k => titik[k].forEach(p => {
    const h = ikutHari[tarikhZon_(p.t, ST_TZ)];
    if (h) h[k] += p.n;
    if (k !== 'hosting' && p.t >= mulaHad) kuota[k] += p.n;
  }));
  const out = Object.assign(asas, { sedia: true, had: ST_HAD, kuota, lewatMinit: 5,
    hari: Object.keys(ikutHari).sort().reverse().map(t => Object.assign({ t }, ikutHari[t])),
    metrik: { baca: dipakai.baca, tulis: dipakai.tulis, padam: dipakai.padam } });
  try { cache.put(kunciCache, JSON.stringify(out), ST_CACHE_SAAT); } catch (e) {}
  return out;
}

/* ============================ Ujian (Run dari editor — juga meminta kebenaran) ============================ */

/** Minta kebenaran yang belum diberi (Run dalam editor tidak lagi memintanya sendiri bagi skop yang baru ditambah). */
function mintaKebenaran_() {
  let info = null;
  try { info = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL); } catch (e) { return; }
  if (!info || info.getAuthorizationStatus() !== ScriptApp.AuthorizationStatus.REQUIRED) return;
  let url = '';
  try { url = info.getAuthorizationUrl() || ''; } catch (e) {}
  Logger.log('KEBENARAN BELUM LENGKAP. Benarkan SEMUA akses dalam tetingkap yang muncul, kemudian Run statistikUji sekali lagi. ' +
    'Jika tiada tetingkap muncul, buka pautan ini dalam tab baharu: %s', url || '(tiada pautan)');
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
}

function statistikUji() {
  mintaKebenaran_();
  Logger.log('Statistik MyKUSESS API v%s | projek dipantau: %s | akaun: %s', VERSI, ST_PROJEK, (function () { try { return Session.getEffectiveUser().getEmail(); } catch (e) { return '(tidak diketahui)'; } })());
  const d = firestore(true);
  if (!d.sedia) {
    Logger.log('BELUM SEDIA (kod %s): %s', String(d.ralat.kod), d.ralat.mesej);
    Logger.log('APA PERLU DIBUAT: %s', d.ralat.petunjuk);
    if (d.ralat.pautan) Logger.log('PAUTAN: %s', d.ralat.pautan);
    return;
  }
  Logger.log('SEDIA. Metrik: %s', JSON.stringify(d.metrik));
  Logger.log('Sejak set semula had (%s): %s bacaan / %s | %s tulisan / %s | %s pemadaman / %s', d.kuota.mula,
    String(d.kuota.baca), String(d.had.baca), String(d.kuota.tulis), String(d.had.tulis), String(d.kuota.padam), String(d.had.padam));
  d.hari.slice(0, 7).forEach(h => Logger.log('%s: %s bacaan | %s tulisan | %s pemadaman | Hosting %s MB', h.t, String(h.baca), String(h.tulis), String(h.padam), (h.hosting / 1048576).toFixed(1)));
  if (!d.hari.some(h => h.baca || h.tulis || h.padam)) Logger.log('Tiada data dalam 31 hari. Jika portal memang digunakan, maklumkan nama metrik di atas kepada pembangun.');
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + ST_FIREBASE_API_KEY,
    { method: 'post', contentType: 'application/json', payload: '{"idToken":"x"}', muteHttpExceptions: true }).getResponseCode();
  Logger.log('Semakan token Firebase: %s (400 = kunci API berfungsi)', String(kod));
}
