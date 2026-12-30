import { db } from "./firebase-config.js";
import { weekForDate, addDays } from "./weeks.js";
import { doc, getDoc, getDocs, collection, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Jadual Guru Bertugas mingguan — dikongsi oleh ketua.js (urus), dashboard.js & guru.js (baca).
//   dutyRoster/{tahun}_{minggu} : satu dokumen setiap minggu e-RPH
//   dutySettings/{tahun}        : senarai tugasan, tugasan harian, catatan, nota kaki
//   (Ucapan Perhimpunan Rasmi = dutyRoster.perhimpunanRasmi setiap minggu — dijana, bukan disimpan di sini)
//   Nama guru diambil drpd Senarai Guru induk (koleksi staff, lihat staff.js).
//   dutySettings/{tahun}.giliran : [{minggu, mondayDate, teamId, kumpulan, pentadbir, cuti, catatan}] — kumpulan yang bertugas setiap minggu
//     (Admin → Minggu → Sediakan tahun baharu, js/tahun-baharu.js). Tugasan harian tetap disusun oleh KGB dlm dutyRoster.

export const HARI_MINGGU = ["ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT"];

export const DEFAULT_TUGASAN = ["KLINIK PAGI", "KLINIK PETANG", "KEHADIRAN", "LAPORAN HARIAN", "UCAPAN PAGI"];

export const DEFAULT_CATATAN = [
  "i. Waktu bertugas harian ialah dari 7.00 pagi hingga 4.30 ptg. (mohon dtg lebih awal)",
  "ii. Berucap pada perhimpunan pagi (Selasa, Rabu & Khamis) - U",
  "iii. Mengurus, membawa @ mengiring murid sakit ke klinik @ hospital (8.00 pagi & 2.30 ptg) - MS",
  "iv. Membuat laporan harian",
  "  - Laporan kehadiran",
  "  - Laporan murid sakit",
  "  - Laporan harian; laporan guru bertugas termasuk pelawat, murid sakit dan ucapan pengetua / guru bertugas",
  "  - Hantar softcopy kpd Ketua Guru Bertugas",
  "  - Laporan guru bertugas hari Isnin perlu dihantar kepada Pengetua selewat-lewatnya hari Rabu",
  "v. Mengisi borang penilaian markah 3K",
  "  - Laporan sekali seminggu",
  "  - Boleh dilaksanakan pada mana-mana hari",
  "  - 1 guru untuk satu tingkatan",
].join("\n");

export const DEFAULT_NOTA_KAKI = [
  "GB LAPORAN HARIAN - CATATAN UCAPAN PENGETUA SEWAKTU PERHIMPUNAN RASMI",
  "GB KEHADIRAN SELASA - PENCATAT MINIT MERCU",
].join("\n");

// Tugasan yang diperlukan setiap hari (untuk Agih Automatik). Lalai: semua tugasan, kecuali
// UCAPAN PAGI pada Isnin & Jumaat (perhimpunan pagi berucap hanya Selasa–Khamis).
export function defaultTugasanHarian(tugasan) {
  const tanpaUcapan = tugasan.filter((t) => !/UCAPAN/.test(t));
  return {
    ISNIN: tanpaUcapan,
    SELASA: [...tugasan],
    RABU: [...tugasan],
    KHAMIS: [...tugasan],
    JUMAAT: [...tanpaUcapan],
  };
}

export function rosterDocId(tahun, minggu) {
  return `${tahun}_${minggu}`;
}

export function defaultSettings() {
  return { tugasan: [...DEFAULT_TUGASAN], catatan: DEFAULT_CATATAN, notaKaki: DEFAULT_NOTA_KAKI };
}

export async function loadDutySettings(tahun) {
  const snap = await getDoc(doc(db, "dutySettings", String(tahun)));
  const s = snap.exists() ? { ...defaultSettings(), ...snap.data() } : defaultSettings();
  if (!s.tugasanHarian) s.tugasanHarian = defaultTugasanHarian(s.tugasan);
  return s;
}

// Senarai {guru, tugasan} untuk satu tarikh, atau null jika tarikh tiada dalam senarai minggu
// / jadual minggu itu belum disediakan.
export async function loadDutyForDate(weeks, dateStr) {
  const w = weekForDate(weeks, dateStr);
  if (!w) return null;
  const snap = await getDoc(doc(db, "dutyRoster", rosterDocId(w.mondayDate.slice(0, 4), w.week)));
  if (!snap.exists()) return null;
  return { roster: snap.data(), entries: snap.data().days?.[dateStr] || [] };
}

// Giliran satu minggu drpd tetapan tahun itu, atau null.
export function giliranMinggu(settings, minggu) {
  return (settings?.giliran || []).find((g) => g.minggu === Number(minggu)) || null;
}

export function teksGiliran(g) {
  if (!g) return "";
  if (g.cuti) return `Cuti${g.catatan ? ` — ${g.catatan}` : ""}`;
  return `${g.kumpulan}${g.pentadbir ? ` · Pentadbir bertugas: ${g.pentadbir}` : ""}`;
}

export async function loadDutyTeams(tahun) {
  const snap = await getDocs(query(collection(db, "dutyTeams"), where("tahun", "==", Number(tahun))));
  return snap.docs.map((d) => ({ id: d.id, members: [], ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || "", "ms", { numeric: true }));
}

// Nama unik (ikut susunan) drpd senarai {guru, tugasan}.
export function uniqueNames(entries) {
  return [...new Set(entries.map((e) => e.guru).filter(Boolean))];
}

// ---------- Paparan awam (laman utama, pelawat belum log masuk) ----------
// publicDuty/{YYYY-MM-DD}: salinan ringkas jadual satu hari — HANYA nama guru & tugasan, ketua
// kumpulan dan Ucapan Perhimpunan Rasmi. Boleh dibaca TANPA log masuk (lihat firestore.rules);
// ditulis oleh ketua.js setiap kali jadual disimpan (dan butang "Terbit Semula" di tab Tetapan).
export function publicDutyDocs(roster, team) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const date = addDays(roster.mondayDate, i);
    out.push({
      id: date,
      data: {
        date,
        tahun: roster.tahun,
        minggu: roster.minggu,
        kumpulan: team?.name || "",
        ketua: team?.ketuaName || "",
        cuti: (roster.cuti || []).includes(date),
        entries: (roster.days?.[date] || []).filter((e) => e.guru && e.tugasan).map((e) => ({ guru: e.guru, tugasan: e.tugasan })),
        upr: roster.perhimpunanRasmi?.guru ? { guru: roster.perhimpunanRasmi.guru, date: roster.perhimpunanRasmi.date || "" } : null,
      },
    });
  }
  return out;
}
