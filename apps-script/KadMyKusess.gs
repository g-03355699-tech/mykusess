/**
 * MyKUSESS — Permohonan Penggantian Kad MyKUSESS (Apps Script Web App)
 *
 *  - Maklumat murid dibaca TERUS dari tab "Users" (Google Sheet Sistem e-Outing) — padan lajur "Emel" (ID DELIMa).
 *  - Setiap permohonan direkod dalam tab "Permohonan Kad" (dicipta automatik) dalam sheet yang sama.
 *  - Resit bayaran (JPG/PNG/PDF ≤ 3MB) disimpan dalam folder Google Drive (dicipta automatik jika KAD_FOLDER_RESIT kosong).
 *  - E-mel notifikasi dihantar kepada admin bagi setiap permohonan baharu (KAD_EMEL_NOTIFIKASI).
 *
 * Tindakan AWAM (borang):        kad_cari, kad_hantar
 * Tindakan ADMIN (token Firebase projek mykusess, emel dalam KAD_ADMIN):  kad_senarai, kad_status, kad_resit
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Salin URL /exec ke MyKUSESS → Admin → Permohonan Kad → Tetapan.
 * Semua nama global berawalan "kad"/"KAD_".
 */

const KAD_SPREADSHEET_ID = "1-ZVnd5e8DumXuCVbUIANPt9f2iH_EmwbvPfmOYfHZ9U"; // Sheet Sistem Outing dan Pulang Bermalam
const KAD_TAB_USERS = "Users";
const KAD_TAB = "Permohonan Kad";
const KAD_FOLDER_RESIT = "";            // kosong = cipta folder "MyKUSESS - Resit Ganti Kad" secara automatik
const KAD_YURAN = 10;                   // RM
const KAD_DOMAIN_DELIMA = "moe-dl.edu.my";
const KAD_ADMIN = ["ibrahim.kadri@kusess.edu.my"];          // samakan dengan firestore.rules & config.js
const KAD_EMEL_NOTIFIKASI = ["ibrahim.kadri@kusess.edu.my"]; // kosongkan [] jika tidak mahu e-mel
const KAD_FIREBASE_PROJECT = "mykusess";
const KAD_TZ = "Asia/Kuala_Lumpur";
const KAD_MAKS_FAIL = 3 * 1024 * 1024;
const KAD_JENIS_FAIL = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
const KAD_SEBAB = ["Hilang", "Rosak", "Dicuri", "Lain-lain"];
const KAD_STATUS = ["Baharu", "Diproses", "Siap Dicetak", "Telah Diserahkan", "Ditolak"];

const KAD_HEADER = ["ID Permohonan", "Tarikh Mohon", "Status", "ID DELIMa", "Nama Murid", "Tingkatan", "Kelas", "Dormitori",
  "ID Kad Lama", "Dimohon Oleh", "Nama Pemohon", "No. Telefon", "Sebab", "Catatan Pemohon", "Bayaran (RM)",
  "Resit URL", "Resit ID", "Catatan Admin", "Dikemas Kini Oleh", "Dikemas Kini"];

/* ===================== Web App ===================== */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    out = kadHandle_(req);
    out.ok = true;
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: "MyKUSESS Kad", yuran: KAD_YURAN }))
    .setMimeType(ContentService.MimeType.JSON);
}

function kadHandle_(req) {
  const a = String(req.action || "");
  if (a.indexOf("enrolmen") === 0) {
    if (typeof enrHandle_ !== "function") throw new Error("Fail EnrolmenMyKusess.gs belum ditambah ke projek Apps Script.");
    return enrHandle_(req);
  }
  if (a === "kad_cari") return { murid: kadCariAwam_(req.delima), yuran: KAD_YURAN, sebab: KAD_SEBAB };
  if (a === "kad_hantar") return kadHantar_(req.data || {}, req.fail || null);
  const admin = kadSahkanAdmin_(req.idToken);
  if (a === "kad_senarai") return kadSenarai_();
  if (a === "kad_status") return kadStatus_(req.id, req.status, req.catatan, admin);
  if (a === "kad_resit") return kadResit_(req.id);
  throw new Error("Tindakan tidak dikenali: " + a);
}

/* ===================== Utiliti ===================== */
function kadNow_() { return Utilities.formatDate(new Date(), KAD_TZ, "d/M/yyyy HH:mm:ss"); }
function kadTeks_(x, maks) { return String(x == null ? "" : x).trim().slice(0, maks || 300); }
function kadSs_() { return SpreadsheetApp.openById(KAD_SPREADSHEET_ID); }
function kadNormDelima_(s) {
  let v = String(s || "").trim().toLowerCase().replace(/\s+/g, "");
  if (v && v.indexOf("@") < 0) v += "@" + KAD_DOMAIN_DELIMA;
  return v;
}
function kadTab_() {
  const ss = kadSs_();
  let sh = ss.getSheetByName(KAD_TAB);
  if (!sh) {
    sh = ss.insertSheet(KAD_TAB); // ditambah di hujung; tab lain tidak disentuh
    sh.getRange(1, 1, 1, KAD_HEADER.length).setValues([KAD_HEADER]).setFontWeight("bold");
    sh.setFrozenRows(1);
  } else {
    const ada = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map((x) => String(x).trim());
    const tiada = KAD_HEADER.filter((n) => !ada.includes(n));
    if (tiada.length) sh.getRange(1, ada.filter(String).length + 1, 1, tiada.length).setValues([tiada]).setFontWeight("bold");
  }
  return sh;
}
function kadFolder_() {
  if (KAD_FOLDER_RESIT) return DriveApp.getFolderById(KAD_FOLDER_RESIT);
  const p = PropertiesService.getScriptProperties(), id = p.getProperty("KAD_FOLDER_ID");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder("MyKUSESS - Resit Ganti Kad");
  p.setProperty("KAD_FOLDER_ID", f.getId());
  return f;
}

/* ===================== Murid (tab Users) ===================== */
function kadLajurUsers_() {
  const v = kadSs_().getSheetByName(KAD_TAB_USERS).getDataRange().getDisplayValues();
  const h = v[0].map((x) => String(x).trim().toLowerCase()), c = (n) => h.indexOf(n);
  return { v, c: { nama: c("nama"), tk: c("tahap/tgkt"), kls: c("kelas"), dorm: c("dormitri"), emel: c("emel"), myk: c("idmykusess") } };
}
function kadCariMurid_(delima) {
  const e = kadNormDelima_(delima);
  if (!e || !e.endsWith("@" + KAD_DOMAIN_DELIMA)) throw new Error("Masukkan ID DELIMa murid (…@" + KAD_DOMAIN_DELIMA + ").");
  const { v, c } = kadLajurUsers_();
  if (c.emel < 0 || c.nama < 0) throw new Error("Lajur 'Emel' / 'Nama' tidak dijumpai dalam tab Users.");
  const r = v.slice(1).find((row) => String(row[c.emel]).trim().toLowerCase() === e);
  if (!r) throw new Error("ID DELIMa " + e + " tiada dalam rekod murid. Semak ejaan atau hubungi warden.");
  return { delima: e, nama: String(r[c.nama]).trim(), tingkatan: c.tk >= 0 ? r[c.tk] : "", kelas: c.kls >= 0 ? r[c.kls] : "",
    dorm: c.dorm >= 0 ? r[c.dorm] : "", idKad: c.myk >= 0 ? r[c.myk] : "" };
}
// Versi awam: tiada ID kad dipulangkan
function kadCariAwam_(delima) {
  const m = kadCariMurid_(delima);
  return { delima: m.delima, nama: m.nama, tingkatan: m.tingkatan, kelas: m.kelas, dorm: m.dorm };
}

/* ===================== Hantar permohonan ===================== */
function kadHantar_(d, fail) {
  const m = kadCariMurid_(d.delima);
  const oleh = d.oleh === "ibubapa" ? "Ibu Bapa / Penjaga" : "Murid";
  const namaPemohon = oleh === "Murid" ? m.nama : kadTeks_(d.namaPemohon, 120);
  const telefon = kadTeks_(d.telefon, 20).replace(/[^\d+]/g, "");
  const sebab = KAD_SEBAB.includes(d.sebab) ? d.sebab : "";
  if (!namaPemohon) throw new Error("Isi nama ibu bapa / penjaga.");
  if (telefon.replace(/\D/g, "").length < 9) throw new Error("No. telefon tidak sah.");
  if (!sebab) throw new Error("Pilih sebab penggantian kad.");
  if (!d.sah) throw new Error("Sila tandakan pengesahan.");
  if (!fail || !fail.base64) throw new Error("Sila muat naik resit bayaran RM" + KAD_YURAN + ".");

  // Had: 3 permohonan sehari bagi seorang murid (elak spam)
  const cache = CacheService.getScriptCache(), kunci = "kad_had_" + m.delima;
  const kiraan = Number(cache.get(kunci) || 0);
  if (kiraan >= 3) throw new Error("Terlalu banyak permohonan untuk murid ini hari ini. Hubungi pihak sekolah.");

  const jenis = KAD_JENIS_FAIL[fail.jenis];
  if (!jenis) throw new Error("Resit mesti JPG, PNG atau PDF.");
  const bytes = Utilities.base64Decode(String(fail.base64));
  if (bytes.length > KAD_MAKS_FAIL) throw new Error("Fail resit melebihi 3MB.");

  const id = "K" + Utilities.formatDate(new Date(), KAD_TZ, "yyMMddHHmmss") + Math.random().toString(36).slice(2, 5).toUpperCase();
  const namaFail = `${id} ${m.nama} ${m.tingkatan} ${m.kelas}.${jenis}`.replace(/[\\/:*?"<>|]/g, "-");
  const f = kadFolder_().createFile(Utilities.newBlob(bytes, fail.jenis, namaFail));

  const now = kadNow_();
  const row = { "ID Permohonan": id, "Tarikh Mohon": now, "Status": "Baharu", "ID DELIMa": m.delima, "Nama Murid": m.nama,
    "Tingkatan": m.tingkatan, "Kelas": m.kelas, "Dormitori": m.dorm, "ID Kad Lama": m.idKad, "Dimohon Oleh": oleh,
    "Nama Pemohon": namaPemohon, "No. Telefon": telefon, "Sebab": sebab, "Catatan Pemohon": kadTeks_(d.catatan, 500),
    "Bayaran (RM)": KAD_YURAN, "Resit URL": f.getUrl(), "Resit ID": f.getId(), "Dikemas Kini": now };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = kadTab_();
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((x) => String(x).trim());
    const rng = sh.getRange(sh.getLastRow() + 1, 1, 1, h.length);
    rng.setNumberFormat("@");
    rng.setValues([h.map((n) => (n in row ? String(row[n]) : ""))]);
  } finally { lock.releaseLock(); }
  cache.put(kunci, String(kiraan + 1), 86400);

  if (KAD_EMEL_NOTIFIKASI.length) {
    try {
      MailApp.sendEmail({
        to: KAD_EMEL_NOTIFIKASI.join(","),
        subject: `[MyKUSESS] Permohonan ganti kad baharu — ${m.nama} (${m.tingkatan} ${m.kelas})`,
        htmlBody: `<p>Permohonan penggantian kad MyKUSESS baharu:</p><table cellpadding="4">
          <tr><td>ID</td><td><b>${id}</b></td></tr><tr><td>Murid</td><td>${m.nama} — ${m.tingkatan} ${m.kelas}</td></tr>
          <tr><td>Pemohon</td><td>${namaPemohon} (${oleh}) · ${telefon}</td></tr><tr><td>Sebab</td><td>${sebab}</td></tr>
          <tr><td>Resit</td><td><a href="${f.getUrl()}">Lihat resit</a></td></tr></table>
          <p>Urus di <a href="https://mykusess.web.app/#admin">MyKUSESS → Admin → Permohonan Kad</a>.</p>`,
      });
    } catch (e) { console.warn("E-mel notifikasi gagal: " + e); }
  }
  return { id, nama: m.nama };
}

/* ===================== Admin ===================== */
function kadB64Json_(part) {
  const pad = part + "===".slice((part.length + 3) % 4);
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(pad)).getDataAsString());
}
// Sahkan token Firebase (projek mykusess): Firestore REST menolak token palsu/tamat dengan 401.
function kadSahkanAdmin_(idToken) {
  const t = String(idToken || "");
  if (t.split(".").length !== 3) throw new Error("Sila log masuk sebagai admin.");
  const p = kadB64Json_(t.split(".")[1]);
  if (p.aud !== KAD_FIREBASE_PROJECT) throw new Error("Token bukan untuk projek MyKUSESS.");
  if (!p.exp || p.exp * 1000 < Date.now()) throw new Error("Sesi tamat. Log masuk semula.");
  const email = String(p.email || "").toLowerCase();
  if (!KAD_ADMIN.map((x) => x.toLowerCase()).includes(email)) throw new Error("Akaun " + email + " bukan admin.");
  const url = `https://firestore.googleapis.com/v1/projects/${KAD_FIREBASE_PROJECT}/databases/(default)/documents/settings/kad`;
  const kod = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { Authorization: "Bearer " + t } }).getResponseCode();
  if (kod === 401 || kod === 403) throw new Error("Sesi log masuk tidak sah. Log masuk semula.");
  return email;
}
function kadSenarai_() {
  const sh = kadTab_(), v = sh.getDataRange().getDisplayValues(), h = v[0].map((x) => String(x).trim());
  const senarai = v.slice(1).filter((r) => r[0]).map((r) => { const o = {}; h.forEach((n, i) => (o[n] = r[i])); return o; }).reverse();
  return { senarai, baharu: senarai.filter((o) => o["Status"] === "Baharu").length, statusPilihan: KAD_STATUS };
}
function kadCariBaris_(sh, id) {
  const ids = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).getDisplayValues().map((r) => r[0]);
  const i = ids.indexOf(String(id));
  if (i < 0) throw new Error("Permohonan " + id + " tidak dijumpai.");
  return i + 2;
}
function kadStatus_(id, status, catatan, admin) {
  if (!KAD_STATUS.includes(status)) throw new Error("Status tidak sah.");
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = kadTab_(), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((x) => String(x).trim());
    const r = kadCariBaris_(sh, id), set = (n, val) => { const c = h.indexOf(n); if (c >= 0) sh.getRange(r, c + 1).setNumberFormat("@").setValue(val); };
    set("Status", status); set("Catatan Admin", kadTeks_(catatan, 500)); set("Dikemas Kini Oleh", admin); set("Dikemas Kini", kadNow_());
  } finally { lock.releaseLock(); }
  return kadSenarai_();
}
function kadResit_(id) {
  const sh = kadTab_(), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((x) => String(x).trim());
  const r = kadCariBaris_(sh, id), fid = sh.getRange(r, h.indexOf("Resit ID") + 1).getDisplayValue();
  const b = DriveApp.getFileById(fid).getBlob();
  return { jenis: b.getContentType(), base64: Utilities.base64Encode(b.getBytes()), nama: b.getName() };
}

/* ===================== Ujian (Run dari editor) ===================== */
function kadUjiAkses() {
  const sh = kadTab_(), u = kadSs_().getSheetByName(KAD_TAB_USERS), f = kadFolder_();
  const { c } = kadLajurUsers_();
  Logger.log("OK: tab '%s' sedia; Users %s baris; lajur Emel=%s Nama=%s; folder resit: %s",
    sh.getName(), u.getLastRow() - 1, c.emel, c.nama, f.getUrl());
}
