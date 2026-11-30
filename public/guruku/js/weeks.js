import { db } from "./firebase-config.js";
import { collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { cachedQuery, snapToArray } from "./cache.js";

// Senarai minggu persekolahan (nombor minggu e-RPH) disimpan di Firestore koleksi "weeks"
// (diurus di Admin > tab Minggu) sebab ia tak boleh dikira dgn formula tetap - ada
// minggu cuti persekolahan yang dilangkau drpd penomboran e-RPH sekolah.

let cachedWeeks = null;

export async function loadWeeks() {
  if (cachedWeeks) return cachedWeeks;
  cachedWeeks = await cachedQuery("weeks", "weeks", async () => snapToArray(await getDocs(query(collection(db, "weeks"), orderBy("week")))));
  return cachedWeeks;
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
  if (!w) return "";
  return `M${String(w.week).padStart(2, "0")}/${w.mondayDate.slice(0, 4)}`;
}

// Cari objek minggu {week, mondayDate} yang merangkumi tarikh (Isnin-Jumaat) yang diberi.
export function weekForDate(weeks, dateStr) {
  return weeks.find((x) => dateStr >= x.mondayDate && dateStr <= addDays(x.mondayDate, 4)) || null;
}

// Cari kod minggu (cth. M28/2026) yang merangkumi tarikh (Isnin-Jumaat) yang diberi.
export function weekCodeForDate(weeks, dateStr) {
  const w = weeks.find((x) => dateStr >= x.mondayDate && dateStr <= addDays(x.mondayDate, 4));
  return w ? weekCode(weeks, w.week) : "";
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
