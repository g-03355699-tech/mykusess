import { db } from "./firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { cachedQuery } from "./cache.js";

// Peringatan WhatsApp: kelas yang belum kemas kini kehadiran pada tarikh dipilih.
// Templat disimpan di meta/whatsapp {template} (Admin → tab WhatsApp), dicache (versi "whatsapp").
// WhatsApp tidak benarkan web app hantar terus ke kumpulan — butang membuka WhatsApp dgn mesej
// siap ditulis; pengguna pilih kumpulan & tekan Hantar.

// Alamat laman utama Guruku untuk {pautan}: folder halaman semasa, supaya betul di gurukusess.web.app (akar)
// dan juga apabila Guruku dihoskan dalam subfolder (cth mykusess.web.app/guruku/).
const pautanGuruku = () => new URL("./", location.href).href;

export const DEFAULT_WA_TEMPLATE = [
  "*PERINGATAN KEHADIRAN MURID* 📋",
  "{hari}, {tarikh}",
  "",
  "Assalamualaikum dan salam sejahtera. Kehadiran bagi *{bilangan} daripada {jumlahKelas} kelas* berikut masih *belum dikemas kini*:",
  "",
  "{senarai}",
  "",
  "Mohon guru kelas / guru bertugas mengemas kini kehadiran di:",
  "{pautan}",
  "",
  "Terima kasih. 🙏",
].join("\n");

export const WA_PLACEHOLDERS = [
  ["{hari}", "Hari (cth. Selasa)"],
  ["{tarikh}", "Tarikh (cth. 24 November 2026)"],
  ["{senarai}", "Senarai kelas belum dikemas kini, ikut tingkatan"],
  ["{bilangan}", "Bilangan kelas belum dikemas kini"],
  ["{jumlahKelas}", "Jumlah semua kelas"],
  ["{sudah}", "Bilangan kelas sudah dikemas kini"],
  ["{pautan}", "Pautan web app"],
];

const HARI = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];

// meta/whatsapp { template (peringatan), templateTingkatan (status tingkatan) } — dicache bersama.
function loadWaTemplates() {
  return cachedQuery("waTemplates", "whatsapp", async () => {
    const snap = await getDoc(doc(db, "meta", "whatsapp"));
    const d = snap.exists() ? snap.data() : {};
    return { template: d.template || "", templateTingkatan: d.templateTingkatan || "" };
  });
}

export function loadWaTemplate() {
  return loadWaTemplates().then((d) => d.template || DEFAULT_WA_TEMPLATE);
}

export function loadWaTemplateTingkatan() {
  return loadWaTemplates().then((d) => d.templateTingkatan || DEFAULT_WA_TEMPLATE_TINGKATAN);
}

// "T1 Berlian", "T1 Delima", "T2 Intan" → "• T1: Berlian, Delima\n• T2: Intan"
export function senaraiKelas(classNames) {
  const groups = new Map();
  [...classNames].sort((a, b) => a.localeCompare(b, "ms", { numeric: true })).forEach((name) => {
    const i = name.indexOf(" ");
    const tahap = i === -1 ? name : name.slice(0, i);
    const sub = i === -1 ? "" : name.slice(i + 1);
    if (!groups.has(tahap)) groups.set(tahap, []);
    if (sub) groups.get(tahap).push(sub);
  });
  return [...groups.entries()].map(([t, subs]) => `• ${t}${subs.length ? `: ${subs.join(", ")}` : ""}`).join("\n");
}

// classes: [{name}], updatedIds: Set id kelas yg sudah dikemas kini
export function buildWaMessage(template, { date, classes, updatedIds }) {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const pending = classes.filter((c) => !updatedIds.has(c.id));
  const vals = {
    "{hari}": HARI[dt.getDay()],
    "{tarikh}": `${d} ${BULAN[m - 1]} ${y}`,
    "{senarai}": senaraiKelas(pending.map((c) => c.name)) || "-",
    "{bilangan}": String(pending.length),
    "{jumlahKelas}": String(classes.length),
    "{sudah}": String(classes.length - pending.length),
    "{pautan}": pautanGuruku(),
  };
  return { text: template.replace(/\{[a-zA-Z]+\}/g, (k) => (k in vals ? vals[k] : k)), pending: pending.length };
}

export function openWhatsApp(text) {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}

// ---------- Status kehadiran satu tingkatan (tab Kehadiran → "Status Tingkatan") ----------
// Format setiap kelas: "[KELAS] - X/Y - Nama A (sebab), Nama B (sebab)".

// "MUHAMMAD AQIL BIN SALLEH" → "Muhammad Aqil" (nama sebelum BIN/BINTI/A/L/A/P, huruf besar awal).
export function namaRingkas(nama) {
  const asal = String(nama || "").replace(/\s+/g, " ").trim();
  const depan = asal.split(/\s+(?:BIN|BINTI|BT|BTE|BINTE|A\/L|A\/P|AL|AP)\.?(?:\s+|$)/i)[0] || asal;
  return depan.toLowerCase().replace(/(^|[\s\-(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}

// "T3" → "TINGKATAN 3"; lain-lain dikekalkan.
export function labelTingkatan(tahap) {
  const m = /^T(\d+)$/i.exec(tahap || "");
  return m ? `TINGKATAN ${m[1]}` : String(tahap || "").toUpperCase();
}

export const DEFAULT_WA_TEMPLATE_TINGKATAN = [
  "*KEDATANGAN KELAS {tingkatan}*",
  "{hari} {tarikh}",
  "",
  "{senarai}",
  "",
  "{ringkasan}",
  "",
  "Kemas kini kehadiran di:",
  "{pautan}",
].join("\n");

export const WA_PLACEHOLDERS_TINGKATAN = [
  ["{tingkatan}", "cth. TINGKATAN 3"],
  ["{hari}", "Hari (cth. Selasa)"],
  ["{tarikh}", "Tarikh (cth. 24/11/2026)"],
  ["{senarai}", "Satu baris setiap kelas: KELAS - hadir/jumlah - nama (sebab)"],
  ["{ringkasan}", "Jumlah hadir: 61/65 (+ bil. kelas belum dikemas kini)"],
  ["{hadir}", "Jumlah murid hadir (kelas sudah direkod)"],
  ["{jumlah}", "Jumlah murid (kelas sudah direkod)"],
  ["{belum}", "Bilangan kelas belum dikemas kini"],
  ["{pautan}", "Pautan web app"],
];

// classes: [{id, name, studentCount}] (semua kelas); attByClassId: Map classId → dokumen attendance.
// template: templat Admin (lalai DEFAULT_WA_TEMPLATE_TINGKATAN).
export function buildStatusTingkatan({ tahap, date, classes, attByClassId, ringkas = true, template = DEFAULT_WA_TEMPLATE_TINGKATAN }) {
  const [y, m, d] = date.split("-").map(Number);
  const hari = HARI[new Date(y, m - 1, d).getDay()];
  const kelas = classes
    .filter((c) => (c.name.split(" ")[0] || c.name) === tahap)
    .sort((a, b) => a.name.localeCompare(b.name, "ms", { numeric: true }));
  let hadir = 0, jumlah = 0, belum = 0;
  const baris = kelas.map((c) => {
    const att = attByClassId.get(c.id);
    const total = c.studentCount || 0;
    if (!att) {
      belum++;
      return `${c.name} - _belum dikemas kini_`;
    }
    const absent = att.absentees || [];
    hadir += total - absent.length;
    jumlah += total;
    const senarai = absent.map((a) => `${ringkas ? namaRingkas(a.name) : a.name}${a.reason ? ` (${a.reason})` : ""}`).join(", ");
    return `${c.name} - ${total - absent.length}/${total}${senarai ? ` - ${senarai}` : ""}`;
  });
  const vals = {
    "{tingkatan}": labelTingkatan(tahap),
    "{hari}": hari,
    "{tarikh}": `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`,
    "{senarai}": baris.join("\n") || "-",
    "{ringkasan}": jumlah ? `*Jumlah hadir:* ${hadir}/${jumlah}${belum ? ` (${belum} kelas belum dikemas kini)` : ""}` : belum ? `${belum} kelas belum dikemas kini.` : "",
    "{hadir}": String(hadir),
    "{jumlah}": String(jumlah),
    "{belum}": String(belum),
    "{pautan}": pautanGuruku(),
  };
  const text = (template || DEFAULT_WA_TEMPLATE_TINGKATAN)
    .replace(/\{[a-zA-Z]+\}/g, (k) => (k in vals ? vals[k] : k))
    .replace(/\n{3,}/g, "\n\n") // baris kosong berganda (cth. {ringkasan} kosong)
    .trim();
  return { text, kelas: kelas.length, belum };
}

// Format asas WhatsApp → HTML utk pratonton (*tebal*, _condong_, ~garis~). Input mesti teks biasa.
export function waPreviewHtml(text, escapeHtml) {
  return escapeHtml(text)
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/(^|\s)_([^_\n]+)_/g, "$1<em>$2</em>")
    .replace(/~([^~\n]+)~/g, "<s>$1</s>")
    .replace(/\n/g, "<br>");
}
