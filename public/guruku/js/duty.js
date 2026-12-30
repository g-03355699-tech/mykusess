import { db } from "./firebase-config.js";
import { weekForDate, addDays } from "./weeks.js";
import { uprRoster } from "./agih.js";
import { doc, getDoc, getDocs, collection, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Jadual Guru Bertugas mingguan — dikongsi oleh ketua.js (urus), dashboard.js & guru.js (baca).
//   dutyRoster/{tahun}_{minggu} : satu dokumen setiap minggu e-RPH
//   dutySettings/{tahun}        : senarai tugasan, tugasan harian, catatan, nota kaki
//   (Ucapan Perhimpunan Rasmi = dutyRoster.perhimpunanRasmi, sehingga 2026 sahaja — lihat uprRoster dlm agih.js)
//   Nama guru diambil drpd Senarai Guru induk (koleksi staff, lihat staff.js).
//   dutySettings/{tahun}.giliran : [{minggu, mondayDate, teamId, kumpulan, pentadbir, cuti, catatan}] — kumpulan yang bertugas setiap minggu
//     (Admin → Minggu → Sediakan tahun baharu, js/tahun-baharu.js). Tugasan harian tetap disusun oleh KGB dlm dutyRoster.

export const HARI_MINGGU = ["ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT"];

export const DEFAULT_TUGASAN = ["KLINIK PAGI", "KLINIK PETANG", "KEHADIRAN", "LAPORAN HARIAN", "UCAPAN PAGI"];

const CATATAN_2026 = [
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

export const DEFAULT_CATATAN = `${CATATAN_2026}
vi. Guru bertugas asrama - perlu berada di kawasan asrama pada jam 2.00 ptg hingga jam 4.30 petang.`;

// Tahun baharu mewarisi catatan tahun sebelumnya, jadi catatan 2026 yang TIDAK pernah diubah dinaikkan kepada senarai semasa mulai
// 2027 (V1.64). Catatan yang disunting KGB / Admin dikekalkan; `catatanVersi` ditulis semasa Tetapan disimpan.
const rapat = (s) => String(s || "").replace(/\s+/g, " ").trim();
function catatanTahun(tahun, simpanan) {
  if (Number(tahun) < 2027) return simpanan?.catatan ?? CATATAN_2026;
  if (simpanan?.catatan === undefined) return DEFAULT_CATATAN;
  return !simpanan.catatanVersi && rapat(simpanan.catatan) === rapat(CATATAN_2026) ? DEFAULT_CATATAN : simpanan.catatan;
}

const NOTA_UCAPAN_2026 = "GB LAPORAN HARIAN - CATATAN UCAPAN PENGETUA SEWAKTU PERHIMPUNAN RASMI";
const NOTA_UCAPAN = "GB LAPORAN HARIAN - CATATAN UCAPAN PENTADBIR/GURU BERTUGAS SEWAKTU PERHIMPUNAN RASMI";

export const DEFAULT_NOTA_KAKI = [
  NOTA_UCAPAN,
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

// Sama seperti catatanTahun: baris nota lama ditukar kepada teks V1.66 mulai 2027, kecuali nota sudah disunting (`notaVersi`).
function notaTahun(tahun, simpanan) {
  if (Number(tahun) < 2027) return simpanan?.notaKaki ?? DEFAULT_NOTA_KAKI.replace(NOTA_UCAPAN, NOTA_UCAPAN_2026);
  if (simpanan?.notaKaki === undefined) return DEFAULT_NOTA_KAKI;
  if (simpanan.notaVersi) return simpanan.notaKaki;
  return simpanan.notaKaki
    .split(/\r?\n/)
    .map((b) => (rapat(b).toUpperCase() === NOTA_UCAPAN_2026 ? NOTA_UCAPAN : b))
    .join("\n");
}

export async function loadDutySettings(tahun) {
  const snap = await getDoc(doc(db, "dutySettings", String(tahun)));
  const s = snap.exists() ? { ...defaultSettings(), ...snap.data() } : defaultSettings();
  const simpanan = snap.exists() ? snap.data() : null;
  s.catatan = catatanTahun(tahun, simpanan);
  s.notaKaki = notaTahun(tahun, simpanan);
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

// Kumpulan, ketua dan pentadbir bertugas utk kepala PDF. Kumpulan = teamId jadual itu, atau kumpulan mengikut giliran jika tiada.
export function maklumatGiliran(settings, minggu, teams, teamId) {
  const g = giliranMinggu(settings, minggu);
  const team = (teams || []).find((t) => t.id === (teamId || g?.teamId));
  const kumpulan = team?.name || g?.kumpulan || "";
  return { kumpulan: kumpulan.replace(/^kumpulan\s+(?=\S)/i, ""), ketua: team?.ketuaName || "", pentadbir: g?.pentadbir || "" };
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
  const upr = uprRoster(roster);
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
        upr: upr ? { guru: upr.guru, date: upr.date || "" } : null,
      },
    });
  }
  return out;
}
