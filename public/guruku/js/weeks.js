import { db } from "./firebase-config.js";
import { collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { cachedQuery, snapToArray } from "./cache.js";

// Senarai minggu persekolahan (nombor minggu e-RPH) disimpan di Firestore koleksi "weeks"
// (diurus di Admin > tab Minggu) sebab ia tak boleh dikira dgn formula tetap - ada
// minggu cuti persekolahan yang dilangkau drpd penomboran e-RPH sekolah.

//
// BERBILANG TAHUN (V1.60): koleksi "weeks" menyimpan minggu semua tahun, dan nombor minggu berulang setiap tahun.
// loadWeeks() memulangkan minggu TAHUN AKTIF sahaja (jadi carian mengikut nombor minggu kekal unik), dengan sifat `.semua` =
// minggu semua tahun. Fungsi yang bermula daripada TARIKH (weekForDate, weekCodeForDate) mencari dalam semua tahun.
// Tahun aktif = pilihan pengguna dlm tab pelayar ini (sessionStorage), jika tidak tahun minggu semasa / akan datang yang terdekat.

const KUNCI_TAHUN = "gk_tahun";
let cachedWeeks = null;

export const tahunMinggu = (w) => Number(w.mondayDate.slice(0, 4));
export const semuaMinggu = (weeks) => weeks.semua || weeks;
export const senaraiTahun = (weeks) => [...new Set(semuaMinggu(weeks).map(tahunMinggu))].sort();
export const kodMinggu = (w) => `M${String(w.week).padStart(2, "0")}/${w.mondayDate.slice(0, 4)}`;

function hariIniStr(base = new Date()) {
  return new Date(base - base.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function tahunAuto(semua) {
  const hari = hariIniStr();
  const w = semua.find((x) => addDays(x.mondayDate, 4) >= hari) || semua[semua.length - 1];
  return w ? tahunMinggu(w) : new Date().getFullYear();
}

function tahunAktif(semua) {
  let pilih = 0;
  try {
    pilih = Number(sessionStorage.getItem(KUNCI_TAHUN)) || 0;
  } catch {
    // sessionStorage disekat — guna tahun automatik
  }
  return semua.some((w) => tahunMinggu(w) === pilih) ? pilih : tahunAuto(semua);
}

export async function loadWeeks() {
  if (cachedWeeks) return cachedWeeks;
  const semua = [...(await cachedQuery("weeks", "weeks", async () => snapToArray(await getDocs(query(collection(db, "weeks"), orderBy("week"))))))]
    .filter((w) => w.mondayDate)
    .sort((a, b) => (a.mondayDate < b.mondayDate ? -1 : 1));
  const tahun = tahunAktif(semua);
  cachedWeeks = semua.filter((w) => tahunMinggu(w) === tahun);
  cachedWeeks.semua = semua;
  cachedWeeks.tahun = tahun;
  return cachedWeeks;
}

// Pilihan tahun di atas dropdown minggu; hanya muncul jika ada lebih drpd satu tahun. Menukar tahun memuat semula halaman.
export function pasangPilihTahun(select, weeks) {
  const tahun = senaraiTahun(weeks);
  if (!select || tahun.length < 2 || select.previousElementSibling?.classList.contains("pilih-tahun")) return;
  const s = document.createElement("select");
  s.className = `pilih-tahun ${select.className}`.trim();
  s.setAttribute("aria-label", "Tahun");
  s.innerHTML = tahun.map((t) => `<option value="${t}" ${t === weeks.tahun ? "selected" : ""}>Tahun ${t}</option>`).join("");
  s.addEventListener("change", () => {
    try {
      if (Number(s.value) === tahunAuto(semuaMinggu(weeks))) sessionStorage.removeItem(KUNCI_TAHUN);
      else sessionStorage.setItem(KUNCI_TAHUN, s.value);
    } catch {
      // abaikan
    }
    const tab = document.querySelector(".tab-btn.active")?.dataset.tab;
    location.href = `${location.pathname}${tab ? `?tab=${encodeURIComponent(tab)}` : ""}`;
  });
  select.insertAdjacentElement("beforebegin", s);
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function fmtDdMm(dateStr) {
  const [, m, d] = dateStr.split("-");
  return `${d}/${m}`;
}

export function weekRangeLabel(weeks, weekNum) {
  const w = weeks.find((x) => x.week === weekNum);
  if (!w) return "";
  return `${fmtDdMm(w.mondayDate)} - ${fmtDdMm(addDays(w.mondayDate, 4))}`;
}

export function weekDateStr(weeks, weekNum) {
  const w = weeks.find((x) => x.week === weekNum);
  return w ? w.mondayDate : null;
}

export function weekCode(weeks, weekNum) {
  const w = weeks.find((x) => x.week === weekNum);
  return w ? kodMinggu(w) : "";
}

// Cari objek minggu {week, mondayDate} yang merangkumi tarikh (Isnin-Jumaat) yang diberi.
export function weekForDate(weeks, dateStr) {
  return semuaMinggu(weeks).find((x) => dateStr >= x.mondayDate && dateStr <= addDays(x.mondayDate, 4)) || null;
}

// Cari kod minggu (cth. M28/2026) yang merangkumi tarikh (Isnin-Jumaat) yang diberi.
export function weekCodeForDate(weeks, dateStr) {
  const w = weekForDate(weeks, dateStr);
  return w ? kodMinggu(w) : "";
}

export function weekOptionsHtml(weeks, selectedWeek) {
  return weeks
    .map((w) => `<option value="${w.week}" ${w.week === selectedWeek ? "selected" : ""}>Minggu ${w.week} (${weekRangeLabel(weeks, w.week)})</option>`)
    .join("");
}

// Minggu pertama dlm senarai yang Jumaatnya belum lepas; fallback minggu terakhir kalau semua dah lepas.
export function defaultWeek(weeks, base = new Date()) {
  if (weeks.length === 0) return null;
  const tz = base.getTimezoneOffset() * 60000;
  const todayStr = new Date(base - tz).toISOString().slice(0, 10);
  for (const w of weeks) {
    if (addDays(w.mondayDate, 4) >= todayStr) return w.week;
  }
  return weeks[weeks.length - 1].week;
}
