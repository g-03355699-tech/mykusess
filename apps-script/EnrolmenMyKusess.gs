/**
 * MyKUSESS — Data Enrolmen (agregat SAHAJA) dari tab "APDM".
 * Tambah fail ini ke projek Apps Script yang SAMA dengan KadMyKusess.gs (Web App & URL yang sama).
 *
 * PRIVASI: hanya jumlah/kiraan dipulangkan — TIADA nama, No. KP, tarikh lahir atau ID murid keluar dari skrip.
 * Hasil dicache 30 minit (CacheService). Admin boleh paksa muat semula (enrolmen_segar).
 * Semua nama global berawalan "enr"/"ENR_".
 */
const ENR_SPREADSHEET_ID = "167l6bqv-w8nM_khRn37eyo6DUOWBT0RxNLKNBcj9pUo";
const ENR_TAB = "APDM";
const ENR_CACHE = "enr_agregat_v1";
const ENR_TINGKATAN = { "SATU": 1, "DUA": 2, "TIGA": 3, "EMPAT": 4, "LIMA": 5, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5 };

function enrHandle_(req) {
  if (req.action === "enrolmen") return { data: enrData_(false) };
  if (req.action === "enrolmen_segar") { kadSahkanAdmin_(req.idToken); return { data: enrData_(true) }; }
  throw new Error("Tindakan tidak dikenali: " + req.action);
}

function enrData_(paksa) {
  const cache = CacheService.getScriptCache();
  if (!paksa) { const c = cache.get(ENR_CACHE); if (c) return JSON.parse(c); }
  const v = SpreadsheetApp.openById(ENR_SPREADSHEET_ID).getSheetByName(ENR_TAB).getDataRange().getDisplayValues();
  const h = v[0].map((x) => String(x).trim().toUpperCase()), c = (n) => h.indexOf(n);
  const col = { status: c("STATUS PENGAJIAN"), tk: c("TAHUN / TINGKATAN"), kelas: c("NAMA KELAS"), dlp: c("STATUS DLP"),
    bidang: c("KETERANGAN BIDANG"), jantina: c("JANTINA"), kaum: c("KAUM"), agama: c("AGAMA"), asrama: c("STATUS ASRAMA"), oku: c("STATUS OKU") };
  if (col.tk < 0 || col.kelas < 0 || col.jantina < 0) throw new Error("Lajur APDM tidak dijumpai (TAHUN / TINGKATAN, NAMA KELAS, JANTINA).");
  const g = (r, i) => (i >= 0 ? String(r[i] || "").trim().toUpperCase() : "");
  const tambah = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
  const out = { jumlah: 0, jantina: { L: 0, P: 0 }, asrama: { ya: 0, tidak: 0 }, dlp: { ya: 0, tidak: 0 },
    bidang: {}, kaum: {}, agama: {}, oku: 0, tingkatan: {}, dikemaskini: new Date().toISOString() };

  v.slice(1).forEach((r) => {
    if (!g(r, col.kelas) && !g(r, col.tk)) return;                         // baris kosong
    if (col.status >= 0 && g(r, col.status) && g(r, col.status) !== "BERSEKOLAH") return;
    const t = ENR_TINGKATAN[g(r, col.tk).split(/\s+/).pop()] || 0;
    const j = g(r, col.jantina).startsWith("P") ? "P" : "L";
    out.jumlah++; out.jantina[j]++;
    out.asrama[g(r, col.asrama) === "YA" ? "ya" : "tidak"]++;
    out.dlp[g(r, col.dlp) === "YA" ? "ya" : "tidak"]++;
    if (t >= 4) tambah(out.bidang, g(r, col.bidang) || "TIADA BIDANG");
    tambah(out.kaum, g(r, col.kaum)); tambah(out.agama, g(r, col.agama));
    if (g(r, col.oku) === "YA") out.oku++;
    const tk = out.tingkatan[t] = out.tingkatan[t] || { jumlah: 0, L: 0, P: 0, kelas: {} };
    tk.jumlah++; tk[j]++;
    const k = tk.kelas[g(r, col.kelas) || "-"] = tk.kelas[g(r, col.kelas) || "-"] || { jumlah: 0, L: 0, P: 0 };
    k.jumlah++; k[j]++;
  });
  try { cache.put(ENR_CACHE, JSON.stringify(out), 1800); } catch (e) {}
  return out;
}

function enrUji() { Logger.log(JSON.stringify(enrData_(true)).slice(0, 800)); }
