/**
 * PBDku MyKUSESS — API edaran laporan murid (PDF) kepada ibu bapa (Apps Script Web App)
 *
 * Antara muka PBDku kini dihoskan di Firebase (https://mykusess.web.app/pbdku/) dan pengguna log masuk
 * dengan akaun Google melalui Firebase Authentication (projek "mykusess"):
 *   - Ibu bapa: akaun DELIMa anak (…@moe-dl.edu.my) → hanya laporan anak itu.
 *   - Admin: pemilik skrip, emel dalam PBD_ADMIN_EMEL, atau emel dalam tab Admin.
 * Skrip ini ialah API JSON nipis ke data yang SAMA seperti PBDku v1.0.7 (Code.gs):
 *   - Rekod:   Google Sheet PBDku (tab Laporan, Admin, Log)            → PBD_SPREADSHEET_ID
 *   - Murid:   Google Sheet senarai murid & ID DELIMa (tab "users")    → PBD_SENARAI_ID / PBD_TAB_DELIMA
 *   - PDF:     folder Google Drive (subfolder ikut kelas), private     → PBD_FOLDER_ID
 *
 * KESELAMATAN — setiap panggilan mesti membawa token ID Firebase (idToken). Token disahkan dengan Google
 * (accounts:lookup); emel pengguna datang daripada token itu, bukan daripada klien. Hanya log masuk Google
 * dengan domain dalam PBD_DOMAIN diterima. Fail hanya boleh dibuka jika FileID ada dalam tab Laporan DAN
 * (pengguna admin ATAU laporan itu milik murid yang log masuk).
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Akaun yang deploy mesti boleh EDIT Sheet PBDku & folder PDF, dan LIHAT Sheet senarai murid.
 */

const VERSI = '2.2.0';
const NAMA_SEKOLAH = 'SM Sains Kuala Selangor';
/** Google Sheet PBDku (tab Laporan, Admin, Log) — sama seperti versi Apps Script. */
const PBD_SPREADSHEET_ID = '1rmtZbfI3AUFkb1sGznRtd7Ip6aM0Ypp9kFaAhr2ERd0';
/** Google Sheet senarai murid & ID DELIMa, dan tab yang dibaca (boleh ditukar oleh pemilik dalam Tetapan). */
const PBD_SENARAI_ID = '167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo';
const PBD_TAB_DELIMA = 'users';
/** Folder Google Drive tempat PDF disimpan (subfolder ikut kelas dicipta automatik). */
const PBD_FOLDER_ID = '1N18BqXVjoO7wCzT2Gmcb98R_SrtMbjAL';
/** Pautan web app untuk ibu bapa. */
const PBD_URL = 'https://mykusess.web.app/pbdku/';
/** Firebase: projek yang mengeluarkan token & kunci web (awam; sama dengan public/firebase-config.js). */
const PBD_FIREBASE_PROJECT = 'mykusess';
const PBD_FIREBASE_API_KEY = 'AIzaSyD-blyJvW1bBWnxuHGyyE0kVIvEcD9G4Ew';
/** Domain akaun Google yang dibenarkan log masuk. */
const PBD_DOMAIN = ['moe-dl.edu.my', 'kusess.edu.my'];
/** Admin tetap dengan hak pemilik (selain akaun yang deploy skrip). Samakan dengan firestore.rules & public/config.js. */
const PBD_ADMIN_EMEL = ['ibrahim.kadri@kusess.edu.my'];
/** Saiz maksimum satu PDF murid (bait). */
const PBD_MAKS_PDF = 10 * 1024 * 1024;
const TAB = { laporan: 'Laporan', admin: 'Admin', log: 'Log' };
const KEPALA = {
  Laporan: ['Masa', 'Tajuk', 'Kelas', 'NoKP', 'Nama', 'ID DELIMa', 'FileID', 'Saiz (KB)', 'Dimuat naik oleh'],
  Admin: ['Emel', 'Nama', 'Catatan'],
  Log: ['Masa', 'Emel', 'Tindakan', 'Butiran', 'FileID']
};

/* ============================ Web app (API JSON) ============================ */

/** Sesi panggilan semasa (diisi oleh doPost selepas token disahkan) dan Sheet PBDku. */
let SESI_ = null;
let SS_ = null;

/** Fungsi yang boleh dipanggil dari antara muka. Fungsi lain tidak boleh dicapai. */
const PBD_API = {
  statistik,
  muatAwal, lihatSebagaiIbuBapa, senaraiPratonton, muatTurun, lihatLaporan,
  padankan, semakSedia, simpanLaporan, senaraiLaporan, padamLaporan, simpanTetapan, ujiSenarai
};

/** Permintaan: {fn: 'namaFungsi', args: [...], idToken: '<token ID Firebase>'} → {ok, data} atau {ok:false, error}. */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    if (!Object.prototype.hasOwnProperty.call(PBD_API, fn)) throw new Error('Fungsi tidak dikenali: ' + fn);
    SESI_ = sahToken_(req.idToken);
    const hasil = PBD_API[fn].apply(null, Array.isArray(req.args) ? req.args : []);
    stPanggilan_(fn, hasil);                      // statistik penggunaan (tidak pernah menggagalkan panggilan)
    out = { ok: true, data: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'PBDku MyKUSESS API', versi: VERSI }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(PBD_SPREADSHEET_ID);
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
 * Sahkan token ID Firebase dan pulangkan sesi {email, nama, exp}.
 * Token disahkan oleh Google sendiri (accounts:lookup). Jika kunci API disekat, Firestore REST digunakan
 * sebagai sandaran (ia menolak token palsu/tamat dengan 401). Keputusan dicache ≤10 minit.
 */
function sahToken_(idToken) {
  const t = String(idToken || ''), parts = t.split('.');
  if (parts.length !== 3 || t.length > 8192) throw new Error('SESI_TAMAT: Sila log masuk dengan akaun DELIMa.');
  const cache = CacheService.getScriptCache();
  const kunci = 'pbd_tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  const kini = Date.now();
  const simpan = cache.get(kunci);
  if (simpan) { try { const c = JSON.parse(simpan); if (c && c.exp * 1000 > kini) return c; } catch (e) {} }

  let p;
  try { p = b64Json_(parts[1]); } catch (e) { throw new Error('SESI_TAMAT: Token log masuk tidak sah. Log masuk semula.'); }
  if (!p || p.aud !== PBD_FIREBASE_PROJECT || p.iss !== 'https://securetoken.google.com/' + PBD_FIREBASE_PROJECT || !p.sub)
    throw new Error('AKSES_DITOLAK: Token bukan untuk MyKUSESS.');
  if (!p.exp || p.exp * 1000 <= kini) throw new Error('SESI_TAMAT: Sesi log masuk tamat. Cuba lagi.');

  let email = '', disahkan = false;
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + PBD_FIREBASE_API_KEY, {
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
    const kod2 = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PBD_FIREBASE_PROJECT + '/databases/(default)/documents/settings/umum', {
      muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t }
    }).getResponseCode();
    if (kod2 !== 200 && kod2 !== 404) throw new Error('SESI_TAMAT: Sesi log masuk tidak dapat disahkan (' + kod + '/' + kod2 + '). Cuba lagi.');
    email = p.email; disahkan = p.email_verified === true;
  }

  email = String(email || '').trim().toLowerCase();
  if (!email || !disahkan) throw new Error('AKSES_DITOLAK: Emel akaun ini belum disahkan.');
  if (!p.firebase || p.firebase.sign_in_provider !== 'google.com') throw new Error('AKSES_DITOLAK: Sila log masuk dengan akaun Google (DELIMa).');
  if (PBD_DOMAIN.indexOf(email.split('@')[1] || '') < 0)
    throw new Error('AKSES_DITOLAK: Akaun ' + email + ' tidak dibenarkan. Gunakan akaun DELIMa anak anda (…@moe-dl.edu.my).');
  const sesi = { email, nama: String(p.name || '').trim().slice(0, 80), exp: p.exp };
  try { cache.put(kunci, JSON.stringify(sesi), Math.max(1, Math.min(600, Math.floor(p.exp - kini / 1000)))); } catch (e) {}
  return sesi;
}

/* ============================ Ibu bapa & pratonton ============================ */

/** Panggilan pertama dari halaman: kenal pasti pengguna & peranan. */
function muatAwal() {
  const emel = emelSemasa_();
  const url = PBD_URL;
  if (!emel) return { peranan: 'TIADA', sebab: 'TIADA_EMEL', versi: VERSI, sekolah: NAMA_SEKOLAH, url };

  if (adalahAdmin_(emel)) {
    sediaTab_();
    return {
      peranan: 'ADMIN', emel, versi: VERSI, sekolah: NAMA_SEKOLAH, url,
      nama: namaAdmin_(emel),
      pemilik: adalahPemilik_(emel),
      tetapan: bacaTetapan_(),
      ringkasan: ringkasan_()
    };
  }

  if (PropertiesService.getScriptProperties().getProperty('TUTUP'))
    return { peranan: 'TIADA', sebab: 'DITUTUP', emel, versi: VERSI, sekolah: NAMA_SEKOLAH, url };

  const murid = cariMuridIkutEmel_(emel);
  if (!murid) return { peranan: 'TIADA', sebab: emelPindah_(emel) ? 'PINDAH' : 'TIADA_MURID', emel, versi: VERSI, sekolah: NAMA_SEKOLAH, url };

  const laporan = laporanMurid_(murid, emel).map(r => ({
    id: r.fileId, tajuk: r.tajuk, kelas: r.kelas, masa: tarikhIso_(r.masa), saiz: r.saiz
  }));
  log_(emel, 'LOG_MASUK', murid.nama);
  return {
    peranan: 'IBUBAPA', emel, versi: VERSI, sekolah: NAMA_SEKOLAH, url,
    murid: { nama: murid.nama, kelas: murid.kelas || (laporan[0] && laporan[0].kelas) || '' },
    laporan
  };
}

/**
 * ADMIN: lihat paparan ibu bapa bagi seorang murid (tanpa perlu akaun DELIMa murid).
 * @param {string} kunci  ID DELIMa, No. KP atau nama murid
 */
function lihatSebagaiIbuBapa(kunci) {
  const emelAdmin = wajibAdmin_();
  const q = String(kunci || '').trim();
  if (!q) throw new Error('Sila masukkan ID DELIMa, No. KP atau nama murid.');
  const s = senaraiMurid_().senarai;
  const qEmel = q.toLowerCase(), qKp = q.replace(/\D/g, ''), qNama = normNama_(q);
  let murid = s.find(m => m.delima === qEmel || m.delima === qEmel + '@moe-dl.edu.my')
    || (qKp.length === 12 && s.find(m => m.kp === qKp))
    || s.find(m => normNama_(m.nama) === qNama)
    || (qNama.length >= 4 && s.find(m => normNama_(m.nama).indexOf(qNama) >= 0));
  let amaran = '';
  if (!murid) {   // tiada dalam senarai DELIMa — cuba cari dalam laporan yang dimuat naik
    const r = bacaLaporan_().find(x => (qKp.length === 12 && x.kp === qKp) || normNama_(x.nama) === qNama
      || (qNama.length >= 4 && normNama_(x.nama).indexOf(qNama) >= 0));
    if (!r) throw new Error('Murid "' + q + '" tidak dijumpai dalam senarai DELIMa atau laporan.');
    murid = { nama: r.nama, kp: r.kp, kelas: r.kelas, delima: '' };
    amaran = 'Murid ini TIADA dalam senarai ID DELIMa — ibu bapa belum boleh log masuk. Tambah murid ke Sheet senarai.';
  }
  const laporan = laporanMurid_(murid, murid.delima || '-').map(r => ({
    id: r.fileId, tajuk: r.tajuk, kelas: r.kelas, masa: tarikhIso_(r.masa), saiz: r.saiz
  }));
  log_(emelAdmin, 'PRATONTON_IBUBAPA', murid.nama);
  return {
    peranan: 'IBUBAPA', pratonton: true, amaran,
    emel: murid.delima || '(tiada ID DELIMa)', versi: VERSI, sekolah: NAMA_SEKOLAH, url: PBD_URL,
    murid: { nama: murid.nama, kelas: murid.kelas || (laporan[0] && laporan[0].kelas) || '' },
    laporan
  };
}

/** ADMIN: senarai ringkas murid untuk pilihan pratonton. */
function senaraiPratonton() {
  wajibAdmin_();
  return senaraiMurid_().senarai.map(m => ({ nama: m.nama, kelas: m.kelas, delima: m.delima }));
}

/** Muat turun satu laporan (base64). Ibu bapa hanya boleh ambil fail anak sendiri. */
function muatTurun(fileId) { return ambilLaporan_(fileId, 'MUAT_TURUN'); }

/** Pratonton (lihat dalam app) satu laporan — semakan akses sama seperti muat turun. */
function lihatLaporan(fileId) { return ambilLaporan_(fileId, 'LIHAT'); }

function ambilLaporan_(fileId, jenis) {
  const emel = emelSemasa_();
  if (!emel) throw new Error('TIADA_AKSES');
  const baris = bacaLaporan_().find(r => r.fileId === fileId);
  if (!baris) throw new Error('Laporan tidak dijumpai.');

  const admin = adalahAdmin_(emel);
  if (!admin) {
    if (PropertiesService.getScriptProperties().getProperty('TUTUP')) throw new Error('Semakan laporan telah ditutup.');
    const murid = cariMuridIkutEmel_(emel);
    const boleh = murid && laporanMurid_(murid, emel).some(r => r.fileId === fileId);
    if (!boleh) { log_(emel, 'DITOLAK', fileId); throw new Error('Anda tidak dibenarkan membuka laporan ini.'); }
  }

  const blob = DriveApp.getFileById(fileId).getBlob();
  log_(emel, (admin ? 'ADMIN_' : '') + jenis, `${baris.nama} · ${baris.tajuk}`, fileId);
  return {
    namaFail: `${bersihNamaFail_(baris.tajuk)}_${bersihNamaFail_(baris.nama)}.pdf`,
    data: Utilities.base64Encode(blob.getBytes())
  };
}

/* ============================ Admin ============================ */

/**
 * Padankan senarai halaman (hasil baca PDF di pelayar) dengan senarai murid DELIMa.
 * @param {Array<{kp:string,nama:string}>} item
 */
function padankan(item) {
  wajibAdmin_();
  const s = senaraiMurid_();
  const sedia = bacaLaporan_();
  return (item || []).map(x => {
    const m = padanMurid_(s, x.kp, x.nama);
    return {
      kp: x.kp, nama: x.nama,
      jumpa: !!(m && m.delima),
      delima: m ? m.delima : '',
      kelasSenarai: m ? m.kelas : '',
      namaSenarai: m ? m.nama : ''
    };
  });
}

/** Semak sama ada tajuk + kelas sudah pernah dimuat naik (untuk amaran ganti). */
function semakSedia(tajuk, kelas) {
  wajibAdmin_();
  return bacaLaporan_().filter(r => r.tajuk === tajuk && r.kelas === kelas).length;
}

/**
 * Simpan satu laporan murid. Jika tajuk + No. KP sama sudah wujud, fail lama diganti.
 * @param {{tajuk,kelas,kp,nama,delima,data}} x  data = PDF base64
 */
function simpanLaporan(x) {
  const emel = wajibAdmin_();
  x = x || {};
  const tajuk = String(x.tajuk || '').trim();
  const kelas = String(x.kelas || '').trim().toUpperCase();
  const kp = String(x.kp || '').replace(/\D/g, '');
  const nama = String(x.nama || '').trim().toUpperCase();
  if (!tajuk || !kelas || !nama || !x.data) throw new Error('Maklumat laporan tidak lengkap.');

  const bait = Utilities.base64Decode(String(x.data));
  if (bait.length > PBD_MAKS_PDF) throw new Error('Fail PDF terlalu besar (maksimum ' + Math.round(PBD_MAKS_PDF / 1048576) + ' MB bagi seorang murid).');
  if (bait.length < 5 || String.fromCharCode(bait[0], bait[1], bait[2], bait[3]) !== '%PDF') throw new Error('Fail bukan PDF yang sah.');
  const blob = Utilities.newBlob(bait, 'application/pdf', `${kp || bersihNamaFail_(nama)}_${bersihNamaFail_(tajuk)}.pdf`);
  const fail = folderKelas_(kelas).createFile(blob);
  const saiz = Math.round(bait.length / 1024);

  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const sh = tab_(TAB.laporan);
    const data = sh.getDataRange().getValues();
    let ganti = -1;
    for (let i = 1; i < data.length; i++) {
      const samaKp = kp && String(data[i][3]).replace(/\D/g, '') === kp;
      const samaNama = !kp && normNama_(data[i][4]) === normNama_(nama);
      if (data[i][1] === tajuk && (samaKp || samaNama)) { ganti = i; break; }
    }
    const baris = [new Date(), tajuk, kelas, kp ? "'" + kp : '', nama, x.delima || '', fail.getId(), saiz, emel];
    if (ganti > 0) {
      try { DriveApp.getFileById(data[ganti][6]).setTrashed(true); } catch (e) {}
      sh.getRange(ganti + 1, 1, 1, baris.length).setValues([baris]);
    } else {
      sh.appendRow(baris);
    }
  } finally { kunci.releaseLock(); }
  return { ok: true, fileId: fail.getId(), saiz };
}

/**
 * ID DELIMa SEMASA bagi satu baris laporan. Lajur "ID DELIMa" dalam tab Laporan diisi semasa muat naik, jadi laporan murid
 * yang ketika itu belum ada ID kekal kosong di situ. Fungsi yang dipulangkan mencarinya semula dalam senarai murid: ikut
 * No. KP, kemudian ikut nama (tab "users" tiada No. KP). Nama yang dikongsi oleh murid ber-ID berlainan tidak dipakai, dan
 * nama tidak dipadankan jika kedua-dua pihak ada No. KP yang berbeza.
 */
function pencariDelima_() {
  const ikutKp = {}, ikutNama = {};
  let senarai = [];
  try { senarai = senaraiMurid_().senarai; } catch (e) { console.warn('Senarai murid tidak dapat dibaca; ID DELIMa yang disimpan digunakan: ' + e); }
  senarai.forEach(m => {
    if (m.kp) ikutKp[m.kp] = m.delima;
    const n = normNama_(m.nama);
    if (!n) return;
    ikutNama[n] = ikutNama[n] && ikutNama[n].delima !== m.delima ? { delima: '', kp: '' } : { delima: m.delima, kp: m.kp || '' };
  });
  return r => {
    if (r.delima) return r.delima;
    if (r.kp && ikutKp[r.kp]) return ikutKp[r.kp];
    const x = ikutNama[normNama_(r.nama)];
    return x && x.delima && (!r.kp || !x.kp || x.kp === r.kp) ? x.delima : '';
  };
}

/**
 * Senarai laporan untuk paparan admin.
 * @param {boolean} segar  baca semula Sheet senarai murid sekarang (selepas ID DELIMa dikemas kini), bukan salinan cache 10 minit
 */
function senaraiLaporan(segar) {
  wajibAdmin_();
  if (segar === true) CacheService.getScriptCache().remove('pbd_senarai');
  const st = statusIbuBapa_();
  const cariDelima = pencariDelima_();
  return bacaLaporan_().map(r => {
    const delima = cariDelima(r);
    const m = delima ? st.masuk[delima] : null;
    const d = st.fail[r.fileId] || (delima && st.emelTajuk[delima + '|' + r.tajuk]) || null;
    const l = st.lihat[r.fileId] || null;
    return {
      id: r.fileId, tajuk: r.tajuk, kelas: r.kelas, kp: r.kp, nama: r.nama,
      delima, masa: tarikhIso_(r.masa), saiz: r.saiz,
      bilMasuk: m ? m.kali : 0, akhirMasuk: m ? tarikhIso_(m.akhir) : '',
      bilMuatTurun: d ? d.kali : 0, akhirMuatTurun: d ? tarikhIso_(d.akhir) : '',
      bilLihat: l ? l.kali : 0, akhirLihat: l ? tarikhIso_(l.akhir) : ''
    };
  });
}

/** Ringkasan aktiviti ibu bapa daripada tab Log (log masuk ikut emel, muat turun ikut fail). */
function statusIbuBapa_() {
  const masuk = {}, fail = {}, emelTajuk = {}, lihat = {};
  const sh = ss_().getSheetByName(TAB.log);
  if (!sh || sh.getLastRow() < 2) return { masuk, fail, emelTajuk, lihat };
  const tambah = (peta, k, masa) => {
    const x = peta[k] = peta[k] || { kali: 0, akhir: masa };
    x.kali++; if (masa > x.akhir) x.akhir = masa;
  };
  sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().forEach(r => {
    const masa = r[0] instanceof Date ? r[0] : new Date(r[0]);
    const emel = String(r[1]).toLowerCase(), t = r[2];
    if (t === 'LOG_MASUK') tambah(masuk, emel, masa);
    else if (t === 'LIHAT' && r[4]) tambah(lihat, String(r[4]), masa);
    else if (t === 'MUAT_TURUN') {
      if (r[4]) tambah(fail, String(r[4]), masa);
      else tambah(emelTajuk, emel + '|' + String(r[3]).split(' \u00B7 ').slice(1).join(' \u00B7 '), masa);   // rekod lama
    }
  });
  return { masuk, fail, emelTajuk, lihat };
}

/** Padam laporan (fail ke Trash + buang baris). */
function padamLaporan(ids) {
  const emel = wajibAdmin_();
  const set = new Set((Array.isArray(ids) ? ids : []).map(String).filter(Boolean));
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const sh = tab_(TAB.laporan);
    const data = sh.getDataRange().getValues();
    let bil = 0;
    for (let i = data.length - 1; i >= 1; i--) {
      if (set.has(String(data[i][6]))) {
        try { DriveApp.getFileById(data[i][6]).setTrashed(true); } catch (e) {}
        sh.deleteRow(i + 1); bil++;
      }
    }
    log_(emel, 'PADAM', `${bil} laporan`);
    return { bil, ringkasan: ringkasan_() };
  } finally { kunci.releaseLock(); }
}

/** Simpan tetapan: URL Sheet senarai murid + senarai admin tambahan. */
function simpanTetapan(t) {
  const emel = wajibAdmin_();
  t = t || {};
  const p = PropertiesService.getScriptProperties();
  if ((t.senaraiUrl || t.tabDelima !== undefined || t.tabKp !== undefined) && !adalahPemilik_(emel))
    throw new Error('Hanya pemilik PBDku boleh menukar Sheet senarai murid.');
  const url = String(t.senaraiUrl || '').trim();
  if (url) {
    const id = idDariUrl_(url);
    try { SpreadsheetApp.openById(id).getName(); }
    catch (e) { throw new Error('Sheet senarai murid tidak dapat dibuka. Pastikan URL betul dan anda (pemilik skrip) ada akses.'); }
    if (id !== idSenarai_()) { p.setProperty('TAB_DELIMA', ''); p.setProperty('TAB_KP', ''); }
    p.setProperty('SENARAI_ID', id);
  }
  if (t.tutup !== undefined) p.setProperty('TUTUP', t.tutup ? '1' : '');
  if (t.tabDelima !== undefined) p.setProperty('TAB_DELIMA', t.tabDelima || '');
  if (t.tabKp !== undefined) p.setProperty('TAB_KP', t.tabKp || '');
  if (Array.isArray(t.admin)) {
    const sh = tab_(TAB.admin);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
    const baris = t.admin.map(a => [String(a.emel || '').trim().toLowerCase(), a.nama || '', ''])
      .filter(a => /@/.test(a[0]));
    if (baris.length) sh.getRange(2, 1, baris.length, 3).setValues(baris);
  }
  CacheService.getScriptCache().remove('pbd_senarai');
  log_(emel, 'TETAPAN', 'Dikemas kini');
  return bacaTetapan_();
}

/** Uji Sheet senarai murid: pulangkan bilangan murid & contoh lajur dikesan. */
function ujiSenarai() {
  if (!adalahPemilik_(wajibAdmin_())) throw new Error('Hanya pemilik PBDku boleh menguji Sheet senarai murid.');
  CacheService.getScriptCache().remove('pbd_senarai');
  const s = senaraiMurid_();
  const id = idSenarai_();
  const semuaTab = [];
  if (id) SpreadsheetApp.openById(id).getSheets().forEach(sh => {
    const v = sh.getRange(1, 1, Math.min(10, Math.max(1, sh.getLastRow())), Math.max(1, sh.getLastColumn())).getValues();
    let jenis = '';
    for (const baris of v) {
      const k = cariLajur_(baris);
      if (k.nama >= 0 && k.delima >= 0) { jenis = 'delima'; break; }
      if (k.nama >= 0 && k.kp >= 0) { jenis = 'kp'; break; }
    }
    semuaTab.push({ nama: sh.getName(), jenis, baris: sh.getLastRow() });
  });
  return {
    semuaTab,
    bil: s.senarai.length,
    adaKp: s.senarai.some(m => m.kp),
    adaKelas: s.senarai.some(m => m.kelas),
    tab: s.tab,
    tabKp: s.tabKp || [],
    kpDigabung: s.kpDigabung || 0,
    tanpaKp: s.tanpaKp || 0,
    contoh: s.senarai.slice(0, 3).map(m => ({ nama: m.nama, delima: m.delima, kelas: m.kelas }))
  };
}

/* ============================ Senarai murid (Sheet berasingan) ============================ */

/**
 * Baca semua tab dalam Sheet senarai. Lajur dikesan ikut tajuk (dalam 10 baris pertama):
 *   Nama | ID DELIMa / Emel | No. KP (pilihan) | Kelas (pilihan)
 * - Satu tab satu kelas pun boleh: nama tab digunakan sebagai kelas jika tiada lajur Kelas.
 * - ID DELIMa dan No. KP boleh berada dalam TAB BERLAINAN: tab yang ada Nama + No. KP
 *   (tanpa ID DELIMa) digabungkan dengan tab ID DELIMa ikut nama murid.
 */
/** ID Sheet senarai murid: pilihan pemilik dalam Tetapan, atau lalai PBD_SENARAI_ID. */
function idSenarai_() {
  return PropertiesService.getScriptProperties().getProperty('SENARAI_ID') || PBD_SENARAI_ID;
}
/** Tab ID DELIMa: pilihan pemilik ('' = auto semua tab), atau lalai PBD_TAB_DELIMA jika belum pernah dipilih. */
function tabDelima_() {
  const p = PropertiesService.getScriptProperties();
  const v = p.getProperty('TAB_DELIMA');
  if (v !== null && v !== undefined) return v;
  return p.getProperty('SENARAI_ID') ? '' : PBD_TAB_DELIMA;
}
/** Cari tab ikut nama tanpa mengira huruf besar/kecil ("users" = "Users"). */
function tabIkutNama_(ss, nama) {
  const n = String(nama || '').trim().toLowerCase();
  if (!n) return null;
  return ss.getSheetByName(nama) || ss.getSheets().find(sh => sh.getName().trim().toLowerCase() === n) || null;
}

function senaraiMurid_() {
  const cache = CacheService.getScriptCache();
  const c = cache.get('pbd_senarai');
  if (c) return JSON.parse(c);

  const id = idSenarai_();
  const p = PropertiesService.getScriptProperties();
  const tabD = tabDelima_(), tabK = p.getProperty('TAB_KP') || '';
  const ss = SpreadsheetApp.openById(id);
  const senarai = [], tabDibaca = [], tabKp = [];
  const petaKp = {};          // normNama -> { kp, kelas } daripada tab No. KP

  // Jika admin memilih tab, baca tab itu sahaja (Sheet induk sekolah biasanya ada banyak tab lain).
  const helaian = tabD
    ? [tabIkutNama_(ss, tabD), tabK && tabK.toLowerCase() !== tabD.toLowerCase() ? tabIkutNama_(ss, tabK) : null].filter(Boolean)
    : ss.getSheets();
  helaian.forEach(sh => {
    const v = sh.getDataRange().getValues();
    if (v.length < 2) return;
    let h = -1, col = null;
    for (let r = 0; r < Math.min(10, v.length) && h < 0; r++) {
      const k = cariLajur_(v[r]);
      if (k.nama >= 0 && (k.delima >= 0 || k.kp >= 0)) { h = r; col = k; }
    }
    if (h < 0) return;
    if (tabD && tabK && sh.getName().trim().toLowerCase() === tabK.toLowerCase() && tabK.toLowerCase() !== tabD.toLowerCase()) col.delima = -1;   // tab No. KP: abaikan lajur emel
    const namaTab = sh.getName().trim().toUpperCase();
    const namaDari = r => [v[r][col.nama], col.namaAkhir >= 0 ? v[r][col.namaAkhir] : '']
      .map(x => String(x || '').trim()).filter(Boolean).join(' ');
    const kelasDari = r => col.kelas >= 0 ? String(v[r][col.kelas] || '').trim().toUpperCase() : '';

    if (col.delima >= 0) {                      // tab ID DELIMa
      tabDibaca.push(sh.getName());
      for (let r = h + 1; r < v.length; r++) {
        const nama = namaDari(r);
        const delima = String(v[r][col.delima] || '').trim().toLowerCase();
        if (!nama || !delima) continue;
        senarai.push({
          nama: nama.toUpperCase(),
          delima: /@/.test(delima) ? delima : delima + '@moe-dl.edu.my',
          kp: col.kp >= 0 ? bersihKp_(v[r][col.kp]) : '',
          kelas: kelasDari(r),
          tab: namaTab
        });
      }
    } else {                                    // tab No. KP sahaja
      tabKp.push(sh.getName());
      for (let r = h + 1; r < v.length; r++) {
        const n = normNama_(namaDari(r));
        const kp = bersihKp_(v[r][col.kp]);
        if (n && kp) petaKp[n] = { kp, kelas: kelasDari(r) || namaTab };
      }
    }
  });

  let kpDigabung = 0;
  senarai.forEach(m => {
    const x = petaKp[normNama_(m.nama)];
    if (!m.kp && x) { m.kp = x.kp; kpDigabung++; }
    if (!m.kelas) m.kelas = (x && x.kelas) || m.tab;
    delete m.tab;
  });
  const hasil = { senarai, tab: tabDibaca, tabKp, kpDigabung, tanpaKp: senarai.filter(m => !m.kp).length };
  try { cache.put('pbd_senarai', JSON.stringify(hasil), 600); } catch (e) {}
  return hasil;
}

function bersihKp_(v) {
  const s = typeof v === 'number' ? v.toFixed(0) : String(v || '');
  const d = s.replace(/\D/g, '');
  return d.length === 12 ? d : '';
}

function cariLajur_(baris) {
  const k = { nama: -1, namaAkhir: -1, kp: -1, kelas: -1, delima: -1 };
  const kecil = baris.map(t => String(t).toLowerCase().trim());
  k.delima = kecil.findIndex(s => /delima/.test(s));
  if (k.delima < 0) k.delima = kecil.findIndex(s => /e-?mel|email|id\s*google|id\s*pengguna/.test(s));
  kecil.forEach((s, i) => {
    if (i === k.delima || !s) return;
    if (k.kp < 0 && (/pengenalan|mykid|mykad|\bk\/?p\b|\bic\b|no\.?\s*kp/.test(s))) k.kp = i;
    else if (k.kelas < 0 && /^kelas|kelas$|^tingkatan$/.test(s)) k.kelas = i;
    else if (k.nama < 0 && /nama|first name|full name|given name/.test(s)) k.nama = i;
    else if (k.namaAkhir < 0 && /last name|family name|surname/.test(s)) k.namaAkhir = i;
  });
  return k;
}

function padanMurid_(s, kp, nama) {
  kp = String(kp || '').replace(/\D/g, '');
  if (kp) { const m = s.senarai.find(x => x.kp && x.kp === kp); if (m) return m; }
  const n = normNama_(nama);
  return n ? s.senarai.find(x => normNama_(x.nama) === n) || null : null;
}

/** Bertanda TPS (telah pindah sekolah)? Perkataan penuh TPS pada kelas atau nama murid dalam senarai murid.
 *  Akaun bertanda TPS tidak lagi boleh log masuk ke PBDku (permintaan pengguna, Dis 2026); admin masih boleh membuka laporannya. */
function tps_(teks) { return /(^|[^A-Za-z0-9])TPS(?![A-Za-z0-9])/i.test(String(teks == null ? '' : teks)); }
function muridPindah_(m) { return !!m && (tps_(m.kelas) || tps_(m.nama)); }

/** Murid bagi ID DELIMa yang log masuk. Murid bertanda TPS tidak dipulangkan (kecuali ID itu juga ada pada baris yang tidak bertanda). */
function cariMuridIkutEmel_(emel) {
  return senaraiMurid_().senarai.find(m => m.delima === emel && !muridPindah_(m)) || null;
}
/** ID DELIMa ini hanya ada pada baris murid yang bertanda TPS? (untuk mesej penolakan yang tepat) */
function emelPindah_(emel) {
  const baris = senaraiMurid_().senarai.filter(m => m.delima === emel);
  return baris.length > 0 && baris.every(muridPindah_);
}

function laporanMurid_(murid, emel) {
  const n = normNama_(murid.nama);
  // Padanan ikut nama: apabila salah satu pihak tiada No. KP (tab "users" tiada No. KP), dan hanya jika nama itu unik dalam
  // senarai murid, supaya laporan murid lain yang senama tidak terbuka. Jika kedua-duanya tiada No. KP, nama memadai (asal).
  const unik = !!n && senaraiMurid_().senarai.filter(m => normNama_(m.nama) === n).length <= 1;
  return bacaLaporan_()
    .filter(r => r.delima === emel || (murid.kp && r.kp === murid.kp) ||
      (!!n && normNama_(r.nama) === n && ((!murid.kp && !r.kp) || (unik && !(murid.kp && r.kp)))))
    .sort((a, b) => new Date(b.masa) - new Date(a.masa));
}

/* ============================ Utiliti ============================ */

/** Emel pengguna semasa: daripada token Firebase yang telah disahkan (bukan daripada klien). */
function emelSemasa_() {
  return SESI_ ? SESI_.email : '';
}

/** Akaun yang men-deploy skrip (pemilik data dalam Drive). */
function emelPemilik_() {
  try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; }
}

function adalahAdmin_(emel) {
  if (!emel) return false;
  if (adalahPemilik_(emel)) return true;
  const sh = ss_().getSheetByName(TAB.admin);
  if (!sh || sh.getLastRow() < 2) return false;
  return sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().some(r => String(r[0]).trim().toLowerCase() === emel);
}

function namaAdmin_(emel) {
  const sh = ss_().getSheetByName(TAB.admin);
  if (sh && sh.getLastRow() > 1) {
    const r = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().find(x => String(x[0]).toLowerCase() === emel);
    if (r && r[1]) return r[1];
  }
  return emel.split('@')[0];
}

/** Pemilik: akaun yang men-deploy skrip, atau admin tetap (PBD_ADMIN_EMEL). Boleh menukar Sheet senarai & melihat pautan data. */
function adalahPemilik_(emel) {
  if (!emel) return false;
  return emel === emelPemilik_() || PBD_ADMIN_EMEL.map(x => x.toLowerCase()).indexOf(emel) >= 0;
}

function wajibAdmin_() {
  const emel = emelSemasa_();
  if (!adalahAdmin_(emel)) throw new Error('TIADA_AKSES');
  return emel;
}

function bacaTetapan_() {
  const p = PropertiesService.getScriptProperties();
  const id = idSenarai_();
  const pemilik = adalahPemilik_(emelSemasa_());
  const sh = tab_(TAB.admin);
  const admin = sh.getLastRow() > 1
    ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().filter(r => r[0]).map(r => ({ emel: r[0], nama: r[1] }))
    : [];
  return {
    adaSenarai: !!id,
    senaraiUrl: pemilik && id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : '',
    pemilik: emelPemilik_() || PBD_ADMIN_EMEL[0],
    admin,
    tutup: !!p.getProperty('TUTUP'),
    tabDelima: pemilik ? tabDelima_() : '',
    tabKp: pemilik ? p.getProperty('TAB_KP') || '' : '',
    dataUrl: pemilik ? ss_().getUrl() : '',
    folderUrl: pemilik ? folderUtama_().getUrl() : ''
  };
}

function ringkasan_() {
  const peta = {}, cariDelima = pencariDelima_();
  bacaLaporan_().forEach(r => {
    const k = r.tajuk + '\u0001' + r.kelas;
    const x = peta[k] = peta[k] || { tajuk: r.tajuk, kelas: r.kelas, bil: 0, tanpaDelima: 0, masa: r.masa };
    x.bil++; if (!cariDelima(r)) x.tanpaDelima++;
    if (new Date(r.masa) > new Date(x.masa)) x.masa = r.masa;
  });
  return Object.values(peta).map(x => Object.assign(x, { masa: tarikhIso_(x.masa) }))
    .sort((a, b) => a.tajuk.localeCompare(b.tajuk) || a.kelas.localeCompare(b.kelas));
}

function bacaLaporan_() {
  const sh = ss_().getSheetByName(TAB.laporan);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues().filter(r => r[6]).map(r => ({
    masa: r[0], tajuk: String(r[1]), kelas: String(r[2]), kp: String(r[3]).replace(/\D/g, ''),
    nama: String(r[4]), delima: String(r[5]).toLowerCase(), fileId: String(r[6]), saiz: r[7]
  }));
}

function sediaTab_() {
  const ss = ss_();
  Object.keys(KEPALA).forEach(n => {
    let sh = ss.getSheetByName(n);
    if (!sh) {
      sh = ss.insertSheet(n);
      sh.getRange(1, 1, 1, KEPALA[n].length).setValues([KEPALA[n]])
        .setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      if (n === TAB.laporan) sh.getRange('D:D').setNumberFormat('@');
    } else if (sh.getRange(1, KEPALA[n].length).getValue() === '') {     // naik taraf: lajur baharu
      sh.getRange(1, 1, 1, KEPALA[n].length).setValues([KEPALA[n]])
        .setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
    }
  });
}

function tab_(n) { sediaTab_(); return ss_().getSheetByName(n); }

/** Folder Drive untuk semua PDF (PBD_FOLDER_ID). */
function folderUtama_() {
  try { return DriveApp.getFolderById(PBD_FOLDER_ID); }
  catch (e) { throw new Error('Folder PDF PBDku tidak dapat dibuka. Pastikan akaun pemilik skrip boleh mengedit folder itu.'); }
}

function folderKelas_(kelas) {
  const induk = folderUtama_();
  const it = induk.getFoldersByName(kelas);
  return it.hasNext() ? it.next() : induk.createFolder(kelas);
}

function log_(emel, tindakan, butiran, fileId) {
  try { tab_(TAB.log).appendRow([new Date(), emel, tindakan, butiran || '', fileId || '']); } catch (e) {}
}

function normNama_(s) {
  return String(s || '').toUpperCase().replace(/\b(BINTI|BIN|BT|B|A\/L|A\/P|AL|AP)\b/g, ' ')
    .replace(/[^A-Z]/g, '');
}

function bersihNamaFail_(s) { return String(s || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, ''); }

function idDariUrl_(url) { const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(url); return m ? m[1] : url; }

function tarikhIso_(d) {
  try { return Utilities.formatDate(new Date(d), 'Asia/Kuala_Lumpur', "yyyy-MM-dd'T'HH:mm"); } catch (e) { return ''; }
}

/** Jalankan sekali dari editor untuk beri kebenaran (authorize) & semak sambungan. */
function pbdUji() {
  sediaTab_();
  Logger.log('Pemilik skrip: %s', emelPemilik_());
  Logger.log('Sheet PBDku: %s | laporan: %s', ss_().getName(), bacaLaporan_().length);
  Logger.log('Folder PDF: %s (%s)', folderUtama_().getName(), folderUtama_().getUrl());
  CacheService.getScriptCache().remove('pbd_senarai');
  try {
    const s = senaraiMurid_();
    Logger.log('Senarai murid: %s murid daripada tab [%s] | tab No. KP [%s] | tanpa No. KP: %s', s.senarai.length, s.tab.join(', '), (s.tabKp || []).join(', '), s.tanpaKp);
    if (!s.senarai.length) Logger.log('AMARAN: tiada murid dibaca. Semak nama tab ("%s") dan lajur Nama + Emel / ID DELIMa.', tabDelima_());
  } catch (e) { Logger.log('RALAT senarai murid: %s', e.message); }
  const kod = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + PBD_FIREBASE_API_KEY, {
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
  if (!SESI_ || !SESI_.email || !(PBD_ADMIN_EMEL.map(function (x) { return String(x).trim().toLowerCase(); }).indexOf(String(SESI_.email).trim().toLowerCase()) >= 0)) throw new Error('TIADA_AKSES: Hanya admin MyKUSESS boleh melihat statistik penggunaan.');
  return { modul: 'pbdku', versi: VERSI, hariIni: stTarikh_(), hari: stBaca_() };
}
