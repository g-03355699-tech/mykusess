import { db } from "./firebase-config.js";
import { requireKetua } from "./auth.js";
import "./rangka.js"; // kepala laman (log keluar) + bar tab sebaris
import { applyMenuTab, activateFirstTab } from "./menu-tab.js";
import { icon } from "./icons.js";
import { asingKelas } from "./kelas.js";
import { loadWeeks, defaultWeek, weekOptionsHtml, weekCode, addDays, semuaMinggu, senaraiTahun, pasangPilihTahun } from "./weeks.js";
import { generateDutyRosterPdf, generateAnalisaKumpulanPdf } from "./report-pdf.js";
import { HARI_MINGGU, rosterDocId, loadDutySettings, defaultTugasanHarian, publicDutyDocs, giliranMinggu, teksGiliran } from "./duty.js";
import { loadStaff, ROLE_LABELS } from "./staff.js";
import { cachedQuery, snapToArray, bumpVersion, refreshVersions } from "./cache.js";
import { agihAutomatik, buildHistory, rosterTasks, TASK_3K, TASK_PR } from "./agih.js";
import {
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  query,
  orderBy,
  where,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = (sel) => document.querySelector(sel);
const userNameEl = $("#user-name");

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => (p.hidden = true));
    btn.classList.add("active");
    $(`#tab-${btn.dataset.tab}`).hidden = false;
  });
});

let currentUser = null;
let currentProfile = null;
let weeksList = [];
let teachers = []; // [{id, name}]
let tahapList = []; // ["T1", "T2", ...] drpd nama kelas
let settingsByYear = new Map(); // tahun -> settings
let teamsByYear = new Map(); // tahun -> [{id, name, ownerKey, ketuaName, members: [staffId]}]
let currentTeamId = ""; // kumpulan dipilih di tab Jadual ("" = semua guru)
let myOwnerKey = ""; // staffId KGB (drpd emailRoles) atau uid jika tiada dlm Senarai Guru
let dirty = false;

requireKetua(async (user, profile) => {
  currentUser = user;
  currentProfile = profile;
  userNameEl.textContent = profile?.name || user.displayName || user.email;

  const [weeks, , , ownerKey] = await Promise.all([loadWeeks(), loadTeachers(), loadTahap(), resolveOwnerKey(user), applyMenuTab("ketua")]);
  weeksList = weeks;
  myOwnerKey = ownerKey;
  initYearOptions();
  await Promise.all([loadSettingsTab(), loadTeamTab()]);
  activateFirstTab();

  const weekSelect = $("#roster-week");
  if (weeksList.length === 0) {
    $("#roster-empty-msg").hidden = false;
    weekSelect.disabled = true;
    return;
  }
  weekSelect.innerHTML = weekOptionsHtml(weeksList, defaultWeek(weeksList));
  pasangPilihTahun(weekSelect, weeksList);
  await loadRoster();
});

window.addEventListener("beforeunload", (e) => {
  if (dirty) e.preventDefault();
});

function selectedWeek() {
  const minggu = Number($("#roster-week").value);
  const w = weeksList.find((x) => x.week === minggu);
  return w ? { minggu, mondayDate: w.mondayDate, tahun: Number(w.mondayDate.slice(0, 4)) } : null;
}

async function settingsFor(tahun) {
  if (!settingsByYear.has(tahun)) settingsByYear.set(tahun, await loadDutySettings(tahun));
  return settingsByYear.get(tahun);
}

async function loadTahap() {
  const classes = await cachedQuery("classes", "classes", async () => snapToArray(await getDocs(query(collection(db, "classes"), orderBy("name")))));
  const set = new Set();
  asingKelas(classes).aktif.forEach((c) => {
    const name = c.name || "";
    const i = name.indexOf(" ");
    set.add(i === -1 ? name : name.slice(0, i));
  });
  tahapList = [...set].sort();
}

// ---------- KUMPULAN (dikongsi Jadual & tab Kumpulan) ----------
// Kenal pasti KGB ikut rekod Senarai Guru (sama utk e-mel kusess & DELIMA), fallback uid.
async function resolveOwnerKey(user) {
  try {
    const snap = await getDoc(doc(db, "emailRoles", (user.email || "").toLowerCase()));
    if (snap.exists() && snap.data().staffId) return snap.data().staffId;
  } catch {
    // abaikan
  }
  return user.uid;
}

function myTeamId(tahun) {
  return `${tahun}_${myOwnerKey}`;
}

function myDisplayName() {
  return teachers.find((t) => t.id === myOwnerKey)?.name || currentProfile?.name || currentUser?.displayName || "";
}

async function teamsFor(tahun) {
  if (!teamsByYear.has(tahun)) {
    const snap = await getDocs(query(collection(db, "dutyTeams"), where("tahun", "==", tahun)));
    const list = snap.docs.map((d) => ({ id: d.id, members: [], ...d.data() }));
    list.sort((a, b) => (a.name || "").localeCompare(b.name || "", "ms", { numeric: true }));
    teamsByYear.set(tahun, list);
  }
  return teamsByYear.get(tahun);
}

function memberNames(team) {
  const byId = new Map(teachers.map((t) => [t.id, t.name]));
  return (team?.members || []).map((id) => byId.get(id)).filter(Boolean);
}

// Pengecualian tugasan (nama → Set tugasan) bagi kumpulan dipilih; "Semua guru" → gabungan semua kumpulan.
function larangNow() {
  const w = selectedWeek();
  const teams = w ? teamsByYear.get(w.tahun) || [] : [];
  const pilih = currentTeamId ? teams.filter((t) => t.id === currentTeamId) : teams;
  const byId = new Map(teachers.map((t) => [t.id, t.name]));
  const out = {};
  pilih.forEach((t) =>
    Object.entries(t.tidakBoleh || {}).forEach(([id, l]) => {
      const n = byId.get(id);
      if (n) out[n] = [...new Set([...(out[n] || []), ...l])];
    })
  );
  return out;
}

function dilarang(nama, tugasan) {
  return !!nama && (larangNow()[nama] || []).includes(tugasan);
}

// Nama yang dipaparkan dlm dropdown guru jadual: ahli kumpulan dipilih, atau semua guru.
function activeNames() {
  const w = selectedWeek();
  const team = w ? (teamsByYear.get(w.tahun) || []).find((t) => t.id === currentTeamId) : null;
  return team ? memberNames(team) : teachers.map((t) => t.name);
}

async function renderTeamSelect(preferredId) {
  const w = selectedWeek();
  const teams = await teamsFor(w.tahun);
  const ids = teams.map((t) => t.id);
  currentTeamId = ids.includes(preferredId) ? preferredId : ids.includes(myTeamId(w.tahun)) ? myTeamId(w.tahun) : "";
  $("#roster-team").innerHTML =
    teams
      .map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === currentTeamId ? "selected" : ""}>${escapeHtml(t.name)} (${memberNames(t).length} guru)${t.id === myTeamId(w.tahun) ? " — kumpulan saya" : ""}</option>`)
      .join("") + `<option value="" ${currentTeamId === "" ? "selected" : ""}>Semua guru (${teachers.length})</option>`;
  $("#roster-team-hint").hidden = ids.includes(myTeamId(w.tahun));
}

$("#roster-team").addEventListener("change", async () => {
  currentTeamId = $("#roster-team").value;
  await rerenderRosterKeepState();
});

// ---------- JADUAL MINGGUAN ----------
// `date` (pilihan): tanda guru yang tidak dapat bertugas pada tarikh itu.
function teacherOptions(selected, date) {
  const names = activeNames();
  if (selected && !names.includes(selected)) names.unshift(selected);
  const off = new Set(date ? tidakHadirState[date] || [] : []);
  return (
    '<option value="">Pilih guru...</option>' +
    names
      .map((n) => `<option value="${escapeHtml(n)}" ${n === selected ? "selected" : ""}>${escapeHtml(n)}${off.has(n) ? " — tidak dapat bertugas" : ""}</option>`)
      .join("")
  );
}

// Guru tidak dapat bertugas minggu ini: {"YYYY-MM-DD": [nama]} — sumber kebenaran ialah kotak
// tanda dlm #roster-avail; disalin ke sini supaya dropdown & agihan boleh merujuknya.
let tidakHadirState = {};

function tugasanOptions(tugasanList, selected) {
  const list = [...tugasanList];
  if (selected && !list.includes(selected)) list.push(selected);
  return list.map((t) => `<option value="${escapeHtml(t)}" ${t === selected ? "selected" : ""}>${escapeHtml(t)}</option>`).join("");
}

function dutyRowHtml(entry, tugasanList, date) {
  const conflict = entry.guru && (tidakHadirState[date] || []).includes(entry.guru);
  return `
    <div class="duty-row ${conflict ? "conflict" : ""}">
      <select class="duty-guru">${teacherOptions(entry.guru, date)}</select>
      <div class="duty-row-bottom">
        <select class="duty-tugasan">${tugasanOptions(tugasanList, entry.tugasan)}</select>
        <button class="btn btn-danger duty-del" type="button" title="Buang">${icon("trash", "c62828")}</button>
      </div>
    </div>`;
}

function fmtTarikh(dateStr) {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

async function renderRoster(data) {
  const w = selectedWeek();
  const settings = await settingsFor(w.tahun);
  const days = data?.days || {};
  const cuti = new Set(data?.cuti || []);
  tidakHadirState = data?.tidakHadir || {};
  renderAvail(w);

  $("#roster-days").innerHTML = HARI_MINGGU.map((hari, i) => {
    const date = addDays(w.mondayDate, i);
    const entries = days[date] || [];
    const isCuti = cuti.has(date);
    return `
      <div class="card duty-day ${isCuti ? "is-cuti" : ""}" data-date="${date}" data-hari="${hari}">
        <div class="duty-day-head">
          <h3>${icon("calendar")} ${hari}</h3>
          <span class="duty-date">${fmtTarikh(date)}</span>
          <label class="cuti-toggle"><input type="checkbox" class="duty-cuti" ${isCuti ? "checked" : ""} /> Cuti</label>
        </div>
        <div class="duty-rows">${entries.map((e) => dutyRowHtml(e, settings.tugasan, date)).join("")}</div>
        <p class="muted duty-empty" ${entries.length ? "hidden" : ""}>${isCuti ? "Cuti — tiada guru bertugas." : "Tiada guru bertugas lagi."}</p>
        <button class="btn btn-secondary btn-block duty-add" type="button">${icon("plus")} Tambah Guru</button>
      </div>`;
  }).join("");

  // Ucapan (laporan GB) di Perhimpunan Rasmi pada Isnin minggu persekolahan berikutnya.
  const prDate = nextMondayDate(w);
  $("#pr-date-label").textContent = `Isnin ${fmtTarikh(prDate)}`;
  $("#pr-guru").innerHTML = teacherOptions(data?.perhimpunanRasmi?.guru || "");

  const threeK = data?.threeK || {};
  $("#roster-threek").innerHTML = tahapList.length
    ? tahapList
        .map(
          (t) => `
        <div class="field threek-duty" data-tingkatan="${escapeHtml(t)}">
          <label>Tingkatan ${escapeHtml(t.replace(/^T/i, ""))}</label>
          <select class="threek-duty-guru">${teacherOptions(threeK[t] || "")}</select>
        </div>`
        )
        .join("")
    : '<p class="muted">Tiada kelas didaftarkan.</p>';

  $("#roster-no-teachers").hidden = teachers.length > 0;
  updateConflicts();
  renderSummary();
  dirty = false;
}

// ---------- GURU TIDAK DAPAT BERTUGAS ----------
function renderAvail(w) {
  const dates = HARI_MINGGU.map((_, i) => addDays(w.mondayDate, i));
  const names = [...activeNames()];
  Object.values(tidakHadirState).flat().forEach((n) => names.includes(n) || names.push(n));
  if (names.length === 0) {
    $("#roster-avail").innerHTML = '<p class="muted">Tiada guru.</p>';
    return;
  }
  $("#roster-avail").innerHTML = `
    <div class="agih-wrap"><table class="agih-table avail-table">
      <thead><tr><th>Guru</th>${HARI_PENDEK.map((h, i) => `<th title="${fmtTarikh(dates[i])}">${h}</th>`).join("")}</tr></thead>
      <tbody>${names
        .map(
          (n) => `<tr>
            <td class="agih-name">${escapeHtml(n)}</td>
            ${dates
              .map((d) => `<td><input type="checkbox" class="avail-off" data-date="${d}" data-name="${escapeHtml(n)}" ${(tidakHadirState[d] || []).includes(n) ? "checked" : ""} aria-label="${escapeHtml(n)} tidak dapat bertugas ${fmtTarikh(d)}" /></td>`)
              .join("")}
          </tr>`
        )
        .join("")}</tbody>
    </table></div>`;
}

function readAvail() {
  const out = {};
  document.querySelectorAll("#roster-avail .avail-off:checked").forEach((c) => (out[c.dataset.date] ||= []).push(c.dataset.name));
  return out;
}

// Tanda baris yang guru-nya tidak dapat bertugas pada hari itu, & tunjuk butang Ganti.
function updateConflicts() {
  let n = 0;
  let nLarang = 0;
  document.querySelectorAll(".duty-day").forEach((day) => {
    const off = new Set(tidakHadirState[day.dataset.date] || []);
    day.querySelectorAll(".duty-row").forEach((row) => {
      const g = row.querySelector(".duty-guru").value;
      const larang = dilarang(g, row.querySelector(".duty-tugasan")?.value);
      const c = off.has(g) || larang;
      row.classList.toggle("conflict", c);
      row.classList.toggle("larang", larang);
      if (c) n++;
      if (larang) nLarang++;
    });
  });
  document.querySelectorAll(".threek-duty").forEach((el) => {
    const larang = dilarang(el.querySelector(".threek-duty-guru").value, TASK_3K);
    el.classList.toggle("larang", larang);
    if (larang) (n++, nLarang++);
  });
  const prField = $("#pr-guru")?.closest(".field");
  if (prField) {
    const larang = dilarang($("#pr-guru").value, TASK_PR);
    prField.classList.toggle("larang", larang);
    if (larang) (n++, nLarang++);
  }
  const warn = $("#avail-warning");
  warn.hidden = n === 0;
  warn.textContent = n
    ? `${n} tugasan diberi kepada guru yang tidak dapat bertugas${nLarang ? " atau dikecualikan drpd tugasan itu" : ""} (ditanda merah). Tekan Ganti Automatik atau ubah secara manual.`
    : "";
  $("#btn-roster-ganti").hidden = n === 0;
}

$("#roster-avail").addEventListener("change", async (e) => {
  if (!e.target.classList.contains("avail-off")) return;
  tidakHadirState = readAvail();
  dirty = true;
  // Kemas kini label dropdown tanpa lukis semula grid (kekal posisi skrol).
  document.querySelectorAll(".duty-day").forEach((day) => {
    day.querySelectorAll(".duty-guru").forEach((sel) => {
      const v = sel.value;
      sel.innerHTML = teacherOptions(v, day.dataset.date);
    });
  });
  updateConflicts();
  renderSummary();
});

// Ganti hanya baris bercanggah dgn guru tersedia yg paling kurang beban & belum bertugas hari itu.
$("#btn-roster-ganti").addEventListener("click", () => {
  const names = activeNames();
  const { days, threeK, perhimpunanRasmi } = collectRoster();
  const load = new Map(names.map((n) => [n, 0]));
  Object.values(days).flat().forEach((e) => load.has(e.guru) && load.set(e.guru, load.get(e.guru) + 1));
  Object.values(threeK).forEach((g) => load.has(g) && load.set(g, load.get(g) + 1));
  if (perhimpunanRasmi?.guru && load.has(perhimpunanRasmi.guru)) load.set(perhimpunanRasmi.guru, load.get(perhimpunanRasmi.guru) + 1);
  let replaced = 0;
  let gagal = 0;
  document.querySelectorAll(".duty-day").forEach((day) => {
    const date = day.dataset.date;
    const off = new Set(tidakHadirState[date] || []);
    day.querySelectorAll(".duty-row.conflict").forEach((row) => {
      const used = new Set([...day.querySelectorAll(".duty-guru")].map((s) => s.value));
      const tugas = row.querySelector(".duty-tugasan").value;
      const avail = names.filter((n) => !off.has(n) && !dilarang(n, tugas));
      const pool = avail.filter((n) => !used.has(n)).length ? avail.filter((n) => !used.has(n)) : avail;
      if (!pool.length) {
        gagal++;
        return;
      }
      const best = pool.reduce((a, b) => (load.get(a) + Math.random() * 0.5 <= load.get(b) + Math.random() * 0.5 ? a : b));
      const sel = row.querySelector(".duty-guru");
      const old = sel.value;
      if (load.has(old)) load.set(old, load.get(old) - 1);
      load.set(best, load.get(best) + 1);
      sel.innerHTML = teacherOptions(best, date);
      replaced++;
    });
  });
  // 3K & Ucapan Perhimpunan Rasmi yang diberi kpd guru dikecualikan.
  const gantiSelect = (sel, task) => {
    const pool = names.filter((n) => !dilarang(n, task));
    if (!pool.length) return (gagal++, undefined);
    const best = pool.reduce((a, b) => (load.get(a) + Math.random() * 0.5 <= load.get(b) + Math.random() * 0.5 ? a : b));
    if (load.has(sel.value)) load.set(sel.value, load.get(sel.value) - 1);
    load.set(best, load.get(best) + 1);
    sel.innerHTML = teacherOptions(best);
    replaced++;
  };
  document.querySelectorAll(".threek-duty.larang .threek-duty-guru").forEach((sel) => gantiSelect(sel, TASK_3K));
  if ($("#pr-guru")?.closest(".field").classList.contains("larang")) gantiSelect($("#pr-guru"), TASK_PR);
  dirty = true;
  updateConflicts();
  renderSummary();
  $("#roster-status").textContent = `${replaced} tugasan diganti${gagal ? `, ${gagal} tiada pengganti (semua ahli tidak dapat bertugas)` : ""} — semak & Simpan Jadual.`;
});

// Isnin minggu persekolahan seterusnya (ikut senarai minggu e-RPH; cuti sekolah dilangkau).
function nextMondayDate(w) {
  const semua = semuaMinggu(weeksList); // minggu terakhir tahun ini → minggu pertama tahun berikutnya, jika sudah disediakan
  const idx = semua.findIndex((x) => x.mondayDate === w.mondayDate);
  return semua[idx + 1]?.mondayDate || addDays(w.mondayDate, 7);
}

// Ringkasan agihan: guru × hari (bil. tugas), 3K & jumlah — bantu KGB agih tugas secara adil.
const HARI_PENDEK = ["ISN", "SEL", "RAB", "KHA", "JUM"];

function renderSummary() {
  const el = $("#roster-summary");
  if (!el) return;
  const { days, threeK, perhimpunanRasmi } = collectRoster();
  const dates = Object.keys(days).sort();
  const names = [...activeNames()];
  dates.forEach((d) => days[d].forEach((e) => names.includes(e.guru) || names.push(e.guru)));
  Object.values(threeK).forEach((g) => names.includes(g) || names.push(g));
  const prGuru = perhimpunanRasmi?.guru || "";
  if (prGuru && !names.includes(prGuru)) names.push(prGuru);
  if (names.length === 0) {
    el.innerHTML = '<p class="muted">Tiada guru.</p>';
    return;
  }
  const rows = names.map((name) => {
    const perDay = dates.map((d) => days[d].filter((e) => e.guru === name).map((e) => e.tugasan));
    const tk = Object.entries(threeK).filter(([, g]) => g === name).map(([t]) => t);
    const pr = prGuru === name ? 1 : 0;
    const total = perDay.reduce((s, l) => s + l.length, 0) + tk.length + pr;
    return { name, perDay, tk, pr, total };
  });
  const totals = rows.map((r) => r.total);
  const max = Math.max(...totals);
  const min = Math.min(...totals);
  const avg = totals.reduce((s, x) => s + x, 0) / rows.length;
  rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  el.innerHTML = `
    <div class="agih-wrap"><table class="agih-table">
      <thead><tr><th>Guru</th>${HARI_PENDEK.map((h) => `<th>${h}</th>`).join("")}<th>3K</th><th title="Ucapan Perhimpunan Rasmi">UPR</th><th>Jum</th></tr></thead>
      <tbody>${rows
        .map((r) => {
          const cls = r.total === 0 ? "zero" : r.total === max && max - min >= 2 ? "high" : "";
          return `<tr class="${cls}">
            <td class="agih-name">${escapeHtml(r.name)}</td>
            ${r.perDay
              .map((l, i) => {
                const off = (tidakHadirState[dates[i]] || []).includes(r.name);
                return `<td class="${off ? "agih-off" : ""}" title="${off ? "Tidak dapat bertugas. " : ""}${escapeHtml(l.join(", "))}">${l.length || (off ? "✕" : "·")}</td>`;
              })
              .join("")}
            <td class="agih-3k" title="3K ${escapeHtml(r.tk.join(", "))}">${r.tk.length ? escapeHtml(r.tk.join(" ")) : "·"}</td>
            <td class="agih-3k">${r.pr ? "✓" : "·"}</td>
            <td class="agih-total">${r.total}</td>
          </tr>`;
        })
        .join("")}</tbody>
    </table></div>
    <p class="muted agih-note">${rows.length} guru · purata ${avg.toFixed(1)} tugas seorang · paling sedikit ${min}, paling banyak ${max}. Sentuh nombor untuk lihat tugasan.</p>`;
}

// Tambah / buang baris (event delegation).
$("#roster-days").addEventListener("click", async (e) => {
  const day = e.target.closest(".duty-day");
  if (!day) return;
  if (e.target.closest(".duty-add")) {
    const settings = await settingsFor(selectedWeek().tahun);
    day.querySelector(".duty-rows").insertAdjacentHTML("beforeend", dutyRowHtml({ guru: "", tugasan: settings.tugasan[0] || "" }, settings.tugasan, day.dataset.date));
    day.querySelector(".duty-empty").hidden = true;
    day.querySelector(".duty-rows .duty-row:last-child .duty-guru").focus();
    dirty = true;
  } else if (e.target.closest(".duty-del")) {
    e.target.closest(".duty-row").remove();
    day.querySelector(".duty-empty").hidden = day.querySelectorAll(".duty-row").length > 0;
    dirty = true;
    renderSummary();
  }
});

document.addEventListener("change", (e) => {
  const cutiBox = e.target.closest(".duty-cuti");
  if (cutiBox) {
    const day = cutiBox.closest(".duty-day");
    day.classList.toggle("is-cuti", cutiBox.checked);
    if (cutiBox.checked && day.querySelectorAll(".duty-row").length && confirm("Buang guru bertugas pada hari cuti ini?")) {
      day.querySelectorAll(".duty-row").forEach((r) => r.remove());
    }
    const empty = day.querySelector(".duty-empty");
    empty.hidden = day.querySelectorAll(".duty-row").length > 0;
    empty.textContent = cutiBox.checked ? "Cuti — tiada guru bertugas." : "Tiada guru bertugas lagi.";
  }
  if (e.target.closest(".duty-guru, .duty-tugasan, .threek-duty-guru, #pr-guru")) updateConflicts();
  if (e.target.closest(".duty-guru, .duty-tugasan, .threek-duty-guru, #pr-guru")) markRepeats();
  if (e.target.closest("#roster-days, #roster-threek, #pr-guru")) {
    dirty = true;
    renderSummary();
  }
});

function collectRoster() {
  const days = {};
  document.querySelectorAll(".duty-day").forEach((day) => {
    days[day.dataset.date] = [...day.querySelectorAll(".duty-row")]
      .map((row) => ({ guru: row.querySelector(".duty-guru").value, tugasan: row.querySelector(".duty-tugasan").value }))
      .filter((r) => r.guru);
  });
  const threeK = {};
  document.querySelectorAll(".threek-duty").forEach((el) => {
    const v = el.querySelector(".threek-duty-guru").value;
    if (v) threeK[el.dataset.tingkatan] = v;
  });
  const cuti = [...document.querySelectorAll(".duty-day")].filter((d) => d.querySelector(".duty-cuti")?.checked).map((d) => d.dataset.date);
  const w = selectedWeek();
  const prGuru = $("#pr-guru")?.value || "";
  const perhimpunanRasmi = prGuru && w ? { guru: prGuru, date: nextMondayDate(w) } : null;
  const tidakHadir = document.querySelector("#roster-avail .avail-off") ? readAvail() : tidakHadirState;
  return { days, threeK, cuti, perhimpunanRasmi, tidakHadir };
}

// Lukis semula jadual (cth. selepas senarai guru/tugasan berubah) tanpa hilang input semasa.
async function rerenderRosterKeepState() {
  if (!selectedWeek()) return;
  const wasDirty = dirty;
  await renderRoster(collectRoster());
  markRepeats();
  dirty = wasDirty;
}

let lastLoadedWeek = null;

async function loadRoster() {
  const w = selectedWeek();
  if (!w) return;
  lastLoadedWeek = $("#roster-week").value;
  const status = $("#roster-status");
  status.textContent = "Memuatkan...";
  const [snap, settings] = await Promise.all([getDoc(doc(db, "dutyRoster", rosterDocId(w.tahun, w.minggu))), settingsFor(w.tahun)]);
  const giliran = giliranMinggu(settings, w.minggu);
  if (snap.exists()) {
    const d = snap.data();
    const savedAt = d.savedAt?.toDate?.();
    status.textContent = `Disimpan${d.savedByName ? ` oleh ${d.savedByName}` : ""}${savedAt ? ` pada ${savedAt.toLocaleString("ms-MY")}` : ""}.`;
  } else {
    status.textContent = "Jadual minggu ini belum disediakan.";
  }
  $("#roster-giliran").hidden = !giliran;
  $("#roster-giliran").textContent = giliran ? `Giliran minggu ${w.minggu}: ${teksGiliran(giliran)}` : "";
  // Minggu yang belum disusun: kumpulan mengikut giliran, dan minggu cuti bermula dengan semua hari bertanda Cuti.
  await renderTeamSelect(snap.exists() ? snap.data().teamId : giliran?.teamId || null);
  await renderRoster(snap.exists() ? snap.data() : giliran?.cuti ? { cuti: HARI_MINGGU.map((_, i) => addDays(w.mondayDate, i)) } : null);
  await refreshHistory();
}

$("#roster-week").addEventListener("change", async () => {
  if (dirty && !confirm("Perubahan jadual belum disimpan. Teruskan tukar minggu?")) {
    $("#roster-week").value = lastLoadedWeek;
    return;
  }
  await loadRoster();
});

// ---------- AGIH AUTOMATIK (logik dlm js/agih.js) ----------
// Sejarah = semua jadual tahun itu yang disimpan (1 query setiap tahun, dicache).
const rostersByYear = new Map();

async function rostersFor(tahun) {
  if (!rostersByYear.has(tahun)) {
    rostersByYear.set(
      tahun,
      await cachedQuery(`dutyRoster:${tahun}`, "dutyRoster", async () => snapToArray(await getDocs(query(collection(db, "dutyRoster"), where("tahun", "==", tahun)))))
    );
  }
  return rostersByYear.get(tahun);
}

// Sejarah sebelum minggu dipilih (jadual minggu ini sendiri tidak dikira).
let historyNow = null;

async function refreshHistory() {
  const w = selectedWeek();
  if (!w) return;
  const rosters = (await rostersFor(w.tahun)).filter((r) => r.id !== rosterDocId(w.tahun, w.minggu));
  historyNow = buildHistory(rosters, w.mondayDate);
  markRepeats();
}

// Tanda tugasan yang sama dgn minggu bertugas lepas guru tersebut.
function markRepeats() {
  const last = historyNow?.last || new Map();
  let n = 0;
  document.querySelectorAll(".duty-row").forEach((row) => {
    const g = row.querySelector(".duty-guru")?.value;
    const t = row.querySelector(".duty-tugasan")?.value;
    const r = !!g && (last.get(g) || new Set()).has(t);
    row.classList.toggle("repeat", r);
    if (r) n++;
  });
  document.querySelectorAll(".threek-duty").forEach((el) => {
    const g = el.querySelector(".threek-duty-guru").value;
    const r = !!g && (last.get(g) || new Set()).has(TASK_3K);
    el.classList.toggle("repeat", r);
    if (r) n++;
  });
  const pr = $("#pr-guru");
  if (pr) {
    const r = !!pr.value && (last.get(pr.value) || new Set()).has(TASK_PR);
    pr.closest(".field").classList.toggle("repeat", r);
    if (r) n++;
  }
  return n;
}

$("#btn-roster-auto").addEventListener("click", async () => {
  const w = selectedWeek();
  if (!w) return;
  const names = activeNames();
  if (names.length === 0) {
    alert("Tiada guru untuk diagih. Sila tetapkan kumpulan di tab Kumpulan.");
    return;
  }
  if (!currentTeamId && !confirm(`Tiada kumpulan dipilih — agih kepada SEMUA ${names.length} guru? (Disyorkan: pilih kumpulan anda dahulu.)`)) return;
  const current = collectRoster();
  const hasData = Object.values(current.days).some((l) => l.length) || Object.keys(current.threeK).length || current.perhimpunanRasmi;
  if (hasData && !confirm("Gantikan jadual semasa dengan agihan automatik?")) return;
  const settings = await settingsFor(w.tahun);
  const harian = settings.tugasanHarian || defaultTugasanHarian(settings.tugasan);
  const dates = HARI_MINGGU.map((hari, i) => {
    const date = addDays(w.mondayDate, i);
    return { date, hari, cuti: current.cuti.includes(date) };
  });
  $("#roster-status").textContent = "Mengira agihan paling adil...";
  await refreshHistory();
  const result = agihAutomatik({ names, harianByHari: harian, dates, tahap: tahapList, tidakHadir: current.tidakHadir, history: historyNow, tidakBoleh: larangNow() });
  await renderRoster({ days: result.days, threeK: result.threeK, cuti: current.cuti, perhimpunanRasmi: { guru: result.prGuru }, tidakHadir: current.tidakHadir });
  const kosong = Object.values(result.days).flat().filter((e) => !e.guru).length;
  if (kosong) alert(`${kosong} tugasan tidak dapat diagih kerana semua ahli tidak dapat bertugas pada hari tersebut. Sila isi secara manual (pilih "Semua guru" untuk guru ganti).`);
  dirty = true;
  const ulang = markRepeats();
  const pernah = names.filter((n) => historyNow.weeks.get(n)).length;
  $("#roster-status").textContent = `Agihan automatik (ikut sejarah ${pernah ? `${Math.max(...names.map((n) => historyNow.weeks.get(n) || 0))} minggu bertugas lepas` : "— tiada sejarah lagi"}): beza beban ${result.metrics.spread} tugas, ${ulang} tugasan sama seperti minggu bertugas lepas${ulang ? " (ditanda ↻, tidak dapat dielak sepenuhnya)" : ""}. Semak & Simpan Jadual.`;
  $("#roster-days").scrollIntoView({ behavior: "smooth", block: "start" });
});

$("#btn-roster-save").addEventListener("click", async () => {
  const w = selectedWeek();
  if (!w) return;
  const btn = $("#btn-roster-save");
  const label = $("#btn-roster-save-label");
  btn.disabled = true;
  label.textContent = "Menyimpan...";
  try {
    const { days, threeK, cuti, perhimpunanRasmi, tidakHadir } = collectRoster();
    const konflik = document.querySelectorAll(".duty-row.conflict").length;
    if (konflik && !confirm(`${konflik} tugasan masih diberi kepada guru yang tidak dapat bertugas. Simpan juga?`)) {
      btn.disabled = false;
      label.textContent = "Simpan Jadual";
      return;
    }
    const roster = {
      tahun: w.tahun,
      minggu: w.minggu,
      mondayDate: w.mondayDate,
      days,
      threeK,
      cuti,
      perhimpunanRasmi,
      tidakHadir,
      teamId: currentTeamId || null,
      savedBy: currentUser.uid,
      savedByName: currentProfile?.name || currentUser.displayName || currentUser.email,
      savedAt: serverTimestamp(),
    };
    await setDoc(doc(db, "dutyRoster", rosterDocId(w.tahun, w.minggu)), roster);
    dirty = false;
    // Salinan awam (laman utama pelawat) — kegagalan tidak membatalkan simpanan jadual.
    terbitAwam([roster]).catch((e) => console.error("Gagal terbit jadual awam:", e));
    rostersByYear.delete(w.tahun); // sejarah berubah — muat semula bila perlu
    bumpVersion("dutyRoster").catch(() => {}); // pelayar lain (Analisa) ambil jadual terkini
    $("#roster-status").textContent = `Disimpan pada ${new Date().toLocaleString("ms-MY")}.`;
    label.textContent = "Disimpan ✓";
    setTimeout(() => (label.textContent = "Simpan Jadual"), 1500);
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
    label.textContent = "Simpan Jadual";
  } finally {
    btn.disabled = false;
  }
});

// Tulis publicDuty/{tarikh} bagi setiap jadual (5 hari setiap minggu).
async function terbitAwam(rosters) {
  const teams = new Map();
  for (const t of new Set(rosters.map((r) => r.tahun))) (await teamsFor(t)).forEach((tm) => teams.set(tm.id, tm));
  const docs = rosters.filter((r) => r.mondayDate).flatMap((r) => publicDutyDocs(r, teams.get(r.teamId)));
  for (let i = 0; i < docs.length; i += 400) {
    const b = writeBatch(db);
    docs.slice(i, i + 400).forEach((d) => b.set(doc(db, "publicDuty", d.id), { ...d.data, updatedAt: serverTimestamp() }));
    await b.commit();
  }
  return docs.length;
}

$("#btn-terbit-awam").addEventListener("click", async () => {
  const tahun = Number($("#settings-year").value);
  const btn = $("#btn-terbit-awam");
  btn.disabled = true;
  $("#terbit-awam-status").textContent = "Menerbitkan...";
  try {
    rostersByYear.delete(tahun);
    refreshVersions();
    const rosters = await rostersFor(tahun);
    const n = await terbitAwam(rosters);
    $("#terbit-awam-status").textContent = `${rosters.length} jadual mingguan (${n} hari) ${tahun} diterbitkan ke laman utama.`;
  } catch (e) {
    $("#terbit-awam-status").textContent = `Gagal: ${e.message}`;
  } finally {
    btn.disabled = false;
  }
});

// Senarai Ucapan Perhimpunan Rasmi setahun = guru UPR drpd setiap jadual mingguan yang disimpan
// (bagi kumpulan dipilih; semua jika tiada), + nilai semasa minggu yang sedang disunting.
async function ucapanListFor(tahun, teamId, current) {
  const rosters = await rostersFor(tahun);
  const list = rosters
    .filter((r) => r.id !== current?.id && (!teamId || r.teamId === teamId))
    .filter((r) => r.perhimpunanRasmi?.guru)
    .map((r) => ({ date: r.perhimpunanRasmi.date, guru: r.perhimpunanRasmi.guru, minggu: r.minggu, teamId: r.teamId }));
  if (current?.pr?.guru) list.push({ date: current.pr.date, guru: current.pr.guru, teamId });
  return list.sort((a, b) => ((a.date || "") < (b.date || "") ? -1 : 1));
}

$("#btn-roster-pdf").addEventListener("click", async () => {
  const w = selectedWeek();
  if (!w) return;
  const settings = await settingsFor(w.tahun);
  const ucapanRasmi = await ucapanListFor(w.tahun, currentTeamId, { id: rosterDocId(w.tahun, w.minggu), pr: collectRoster().perhimpunanRasmi });
  const { days, threeK, cuti, perhimpunanRasmi } = collectRoster();
  generateDutyRosterPdf({
    tahun: w.tahun,
    minggu: w.minggu,
    weekCode: weekCode(weeksList, w.minggu),
    days: HARI_MINGGU.map((hari, i) => {
      const date = addDays(w.mondayDate, i);
      return { hari, date, entries: days[date] || [], cuti: cuti.includes(date) };
    }),
    perhimpunanRasmi,
    threeK: tahapList.map((t) => ({ tingkatan: t.replace(/^T/i, ""), guru: threeK[t] || "" })),
    ucapanRasmi,
    ucapanSemasa: collectRoster().perhimpunanRasmi?.date || "",
    catatan: settings.catatan,
    notaKaki: settings.notaKaki,
  });
});

// ---------- TAB ANALISA (agihan tugas sepanjang tahun) ----------
let lastAnalisa = null;

$("#analisa-result").addEventListener("click", (e) => {
  if (e.target.closest("#btn-analisa-pdf") && lastAnalisa) generateAnalisaKumpulanPdf(lastAnalisa);
});

async function loadAnalisa() {
  const tahun = Number($("#analisa-year").value);
  const teams = await teamsFor(tahun);
  const sel = $("#analisa-team");
  const prev = sel.value;
  const w = selectedWeek();
  const def = prev || (teams.some((t) => t.id === myTeamId(tahun)) ? myTeamId(tahun) : teams[0]?.id || "");
  sel.innerHTML =
    teams.map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === def ? "selected" : ""}>${escapeHtml(t.name)}</option>`).join("") +
    `<option value="__all" ${def === "__all" || !teams.length ? "selected" : ""}>Semua guru (semua kumpulan)</option>`;
  await renderAnalisa();
}

async function renderAnalisa() {
  const tahun = Number($("#analisa-year").value);
  const teamId = $("#analisa-team").value;
  const teams = await teamsFor(tahun);
  const team = teams.find((t) => t.id === teamId);
  const settings = await settingsFor(tahun);
  let rosters = (await rostersFor(tahun)).slice().sort((a, b) => (a.mondayDate < b.mondayDate ? -1 : 1));
  if (team) rosters = rosters.filter((r) => r.teamId === team.id || [...rosterTasks(r).keys()].some((n) => memberNames(team).includes(n)));
  const names = team ? memberNames(team) : [];
  rosters.forEach((r) => rosterTasks(r).forEach((_, n) => (!team && !names.includes(n) ? names.push(n) : null)));
  names.sort();
  const el = $("#analisa-result");
  if (!rosters.length || !names.length) {
    lastAnalisa = null;
    el.innerHTML = '<p class="muted">Belum ada jadual yang disimpan untuk pilihan ini.</p>';
    return;
  }
  const tasks = [...settings.tugasan, TASK_3K, TASK_PR];
  const label = (t) => (t === TASK_PR ? "UPR" : t === TASK_3K ? "3K" : t.split(" ").map((w) => w.slice(0, 3)).join(" "));
  const h = buildHistory(rosters, "9999-12-31");
  // Ulangan: tugas sama dlm dua minggu bertugas berturut-turut guru itu.
  const ulangan = new Map(names.map((n) => [n, 0]));
  const prev = new Map();
  const perWeek = new Map(names.map((n) => [n, []]));
  rosters.forEach((r) => {
    rosterTasks(r).forEach((list, n) => {
      if (!ulangan.has(n)) return;
      const set = new Set(list);
      const p = prev.get(n);
      if (p) set.forEach((t) => p.has(t) && ulangan.set(n, ulangan.get(n) + 1));
      prev.set(n, set);
      const counts = {};
      list.forEach((t) => (counts[t] = (counts[t] || 0) + 1));
      perWeek.get(n).push({ minggu: r.minggu, items: Object.entries(counts).map(([t, c]) => `${label(t)}${c > 1 ? `×${c}` : ""}`), repeat: p ? [...set].filter((t) => p.has(t)).map(label) : [] });
    });
  });
  const colStats = tasks.map((t) => {
    const v = names.map((n) => h.cum.get(n)?.get(t) || 0);
    return { min: Math.min(...v), max: Math.max(...v) };
  });
  const totals = names.map((n) => h.total.get(n) || 0);
  const tMin = Math.min(...totals);
  const tMax = Math.max(...totals);
  const cell = (v, st) => {
    const cls = st.max - st.min >= 2 ? (v === st.max ? "hi" : v === st.min ? "lo" : "") : "";
    return `<td class="${cls}">${v || "·"}</td>`;
  };
  const totalUlangan = [...ulangan.values()].reduce((s, x) => s + x, 0);
  const fullLabel = (t) => (t === TASK_PR ? "UCAPAN PERHIMPUNAN RASMI" : t === TASK_3K ? "MARKAH 3K" : t);
  lastAnalisa = {
    tahun,
    kumpulan: team?.name || "Semua guru",
    ketua: team?.ketuaName || "",
    mingguBertugas: rosters.length,
    julat: `${tMin} - ${tMax}`,
    ulanganJumlah: totalUlangan,
    tasks: tasks.map((t) => ({ key: t, label: fullLabel(t) })),
    colStats,
    totalStats: { min: tMin, max: tMax },
    rows: names.map((n) => ({
      nama: n,
      minggu: h.weeks.get(n) || 0,
      counts: tasks.map((t) => h.cum.get(n)?.get(t) || 0),
      jumlah: h.total.get(n) || 0,
      ulangan: ulangan.get(n) || 0,
      sejarah: perWeek
        .get(n)
        .map((x) => `M${x.minggu}: ${x.items.join(", ")}${x.repeat.length ? ` (*${x.repeat.join(", ")})` : ""}`)
        .join("\n"),
    })),
  };
  el.innerHTML = `
    <button class="btn btn-secondary btn-block" id="btn-analisa-pdf" type="button">${icon("file-pdf")} PDF Analisa</button>
    <div class="analisa-stats">
      <div><b>${rosters.length}</b><span>minggu bertugas</span></div>
      <div><b>${tMin}–${tMax}</b><span>julat jumlah tugas seorang</span></div>
      <div class="${totalUlangan ? "" : "ok"}"><b>${totalUlangan}</b><span>ulangan tugas sama minggu ke minggu</span></div>
    </div>
    <div class="agih-wrap"><table class="agih-table analisa-table">
      <thead><tr><th>Guru</th><th title="Minggu bertugas">Mgg</th>${tasks.map((t) => `<th title="${escapeHtml(t)}">${escapeHtml(label(t))}</th>`).join("")}<th>Jum</th><th title="Ulangan tugas sama minggu bertugas berturut-turut">↻</th></tr></thead>
      <tbody>${names
        .map(
          (n) => `<tr>
            <td class="agih-name">${escapeHtml(n)}</td>
            <td>${h.weeks.get(n) || 0}</td>
            ${tasks.map((t, i) => cell(h.cum.get(n)?.get(t) || 0, colStats[i])).join("")}
            ${cell(h.total.get(n) || 0, { min: tMin, max: tMax }).replace("<td", '<td data-total="1"').replace('class="', 'class="agih-total ')}
            <td class="${ulangan.get(n) ? "ulang" : ""}">${ulangan.get(n) || "·"}</td>
          </tr>`
        )
        .join("")}</tbody>
      <tfoot><tr><td class="agih-name">Beza (maks − min)</td><td></td>${colStats.map((s) => `<td class="${s.max - s.min >= 2 ? "beza-hi" : ""}">${s.max - s.min}</td>`).join("")}<td>${tMax - tMin}</td><td></td></tr></tfoot>
    </table></div>
    <p class="muted agih-note"><span class="agih-key high">kuning</span> = paling banyak, <span class="agih-key zero">merah</span> = paling sedikit (bila beza ≥ 2). Agih Automatik mengambil kira jadual ini supaya tugasan diseimbangkan pada minggu bertugas seterusnya.</p>
    <h3 class="mt-16">Sejarah setiap guru</h3>
    ${names
      .map(
        (n) => `<details class="analisa-guru"><summary><span>${escapeHtml(n)}</span><span class="muted">${h.weeks.get(n) || 0} minggu · ${h.total.get(n) || 0} tugas</span></summary>
          <ul>${perWeek
            .get(n)
            .map((x) => `<li><strong>M${x.minggu}</strong> ${escapeHtml(x.items.join(", "))}${x.repeat.length ? ` <span class="ulang-tag">↻ ${escapeHtml(x.repeat.join(", "))}</span>` : ""}</li>`)
            .join("") || '<li class="muted">Belum bertugas.</li>'}</ul></details>`
      )
      .join("")}`;
}

$("#analisa-year").addEventListener("change", () => {
  $("#analisa-team").value = "";
  loadAnalisa();
});
$("#analisa-team").addEventListener("change", renderAnalisa);
document.querySelector('.tab-btn[data-tab="analisa"]').addEventListener("click", () => {
  rostersByYear.clear(); // ambil jadual terkini (mungkin disimpan oleh KGB lain)
  refreshVersions();
  loadAnalisa();
});

// ---------- TAB KUMPULAN ----------
let teamMembers = new Set(); // staffId ahli kumpulan yang sedang diedit
let editingOwnerKey = "";
let editingTeamId = null; // ID dokumen dutyTeams yang sedang diedit ({tahun}_{staffId ketua}); null = belum pilih ketua
const BARU = "__baru"; // pilihan Admin: kumpulan baharu utk Ketua lain
const isAdminNow = () => currentProfile?.role === "admin";
let teamTidakBoleh = {}; // staffId → [tugasan dikecualikan] (kumpulan yang sedang diedit)
let larangTasks = []; // senarai tugasan utk pilihan pengecualian
const labelLarang = (t) => (t === TASK_3K ? "MARKAH 3K" : t === TASK_PR ? "UCAPAN PERHIMPUNAN RASMI" : t); // staffId ketua kumpulan yang sedang diedit

// preferredId: kumpulan yg hendak dibuka. ketuaPilih: (Admin, pilihan BARU) staffId ketua dipilih.
async function loadTeamTab(preferredId, ketuaPilih) {
  const tahun = Number($("#team-year").value);
  const teams = await teamsFor(tahun);
  const mine = myTeamId(tahun);
  const admin = isAdminNow();
  // Admin pilih ketua yg sudah ada kumpulan → terus buka kumpulan itu.
  if (preferredId === BARU && ketuaPilih && teams.some((t) => t.id === `${tahun}_${ketuaPilih}`)) {
    preferredId = `${tahun}_${ketuaPilih}`;
    ketuaPilih = null;
  }
  const opts = teams.map((t) => ({ id: t.id, label: `${t.name}${t.id === mine ? " — kumpulan saya" : t.ketuaName ? ` (${t.ketuaName})` : ""}` }));
  if (!teams.some((t) => t.id === mine)) opts.unshift({ id: mine, label: "Kumpulan saya (baharu)" });
  if (admin) opts.push({ id: BARU, label: "＋ Kumpulan baharu untuk Ketua lain…" });
  const selId = opts.some((o) => o.id === preferredId) ? preferredId : mine;
  $("#team-select").innerHTML = opts.map((o) => `<option value="${escapeHtml(o.id)}" ${o.id === selId ? "selected" : ""}>${escapeHtml(o.label)}</option>`).join("");

  const team = teams.find((t) => t.id === selId);
  if (selId === BARU) {
    editingOwnerKey = ketuaPilih || "";
    editingTeamId = ketuaPilih ? `${tahun}_${ketuaPilih}` : null;
  } else {
    editingOwnerKey = team?.ownerKey || myOwnerKey;
    editingTeamId = selId;
  }
  const ketuaNama = teachers.find((t) => t.id === editingOwnerKey)?.name || team?.ketuaName || "";

  // Medan "Ketua Guru Bertugas" (Admin sahaja): dipilih terus utk kumpulan baharu; kumpulan sedia ada melalui butang Tukar ketua.
  tutupTukarKetua();
  $("#tukar-ketua-siap").hidden = true;
  $("#btn-tukar-ketua").hidden = !(admin && team);
  const field = $("#team-ketua-field");
  field.hidden = !admin;
  if (admin) {
    const sel = $("#team-ketua-pilih");
    const susun = [...teachers].sort((x, y) => (y.role === "ketua") - (x.role === "ketua") || x.name.localeCompare(y.name));
    sel.innerHTML =
      '<option value="">Pilih ketua...</option>' +
      susun.map((t) => `<option value="${t.id}" ${t.id === editingOwnerKey ? "selected" : ""}>${escapeHtml(t.name)}${t.role === "ketua" ? " — Ketua GB" : ""}</option>`).join("");
    sel.disabled = selId !== BARU;
    $("#team-ketua-pilih-note").textContent =
      selId === BARU
        ? "Pilih Ketua Guru Bertugas bagi kumpulan ini. Kumpulan akan muncul sebagai \"kumpulan saya\" apabila ketua tersebut log masuk."
        : team
          ? "Tekan Tukar ketua untuk memindahkan kumpulan ini kepada ketua lain."
          : "Untuk ketua lain, pilih \"＋ Kumpulan baharu untuk Ketua lain…\".";
  }

  $("#team-name").value = team?.name || (ketuaNama ? `Kumpulan ${ketuaNama}` : "");
  $("#team-owner").textContent = team
    ? `Ketua: ${team.ketuaName || "-"}${team.savedAt?.toDate ? ` · dikemas kini ${team.savedAt.toDate().toLocaleString("ms-MY")}` : ""}`
    : selId === BARU && !editingOwnerKey
      ? "Pilih ketua dahulu."
      : "Kumpulan baharu — belum disimpan.";
  $("#btn-team-delete").hidden = !team;
  teamMembers = new Set(team?.members || []);
  teamTidakBoleh = JSON.parse(JSON.stringify(team?.tidakBoleh || {}));
  const st = await settingsFor(tahun);
  larangTasks = [...(st.tugasan || []), TASK_3K, TASK_PR];
  // "Ketua turut bertugas": ketua = ahli kumpulan. Kumpulan baharu → lalai YA.
  if (!team && editingOwnerKey && teachers.some((t) => t.id === editingOwnerKey)) teamMembers.add(editingOwnerKey);
  renderTeamEditor();
}

$("#team-ketua-pilih").addEventListener("change", () => loadTeamTab(BARU, $("#team-ketua-pilih").value));

function renderTeamEditor() {
  const filter = $("#team-filter").value.trim().toLowerCase();
  const members = teachers.filter((t) => teamMembers.has(t.id));
  const ketua = teachers.find((t) => t.id === editingOwnerKey);
  const toggle = $("#team-ketua-ikut");
  toggle.disabled = !ketua;
  toggle.checked = !!ketua && teamMembers.has(ketua.id);
  $("#team-ketua-note").textContent = ketua
    ? toggle.checked
      ? `${ketua.name} dimasukkan dalam agihan tugas seperti ahli lain.`
      : `${ketua.name} hanya menyelia — tidak diberi tugas dalam agihan.`
    : !editingOwnerKey
      ? "Pilih Ketua Guru Bertugas dahulu."
      : "Ketua tiada dalam Senarai Guru — tandakan nama ketua dalam senarai di bawah jika turut bertugas.";
  $("#team-count").textContent = `(${members.length})`;
  $("#team-selected").innerHTML = members.length
    ? members
        .map((t) => `<button type="button" class="team-chip" data-id="${t.id}" title="Buang drpd kumpulan">${escapeHtml(t.name)}${t.id === editingOwnerKey ? " (Ketua)" : ""} <span aria-hidden="true">×</span></button>`)
        .join("")
    : '<p class="muted">Belum ada ahli. Tandakan nama guru di bawah.</p>';
  const list = teachers.filter((t) => !filter || t.name.toLowerCase().includes(filter));
  $("#team-checklist").innerHTML = list.length
    ? list
        .map(
          (t) => `
      <label class="team-check ${teamMembers.has(t.id) ? "on" : ""}">
        <input type="checkbox" data-id="${t.id}" ${teamMembers.has(t.id) ? "checked" : ""} />
        <span>${escapeHtml(t.name)}</span>
      </label>`
        )
        .join("")
    : '<p class="muted">Tiada padanan.</p>';
  renderLarangEditor(members);
}

function renderLarangEditor(members) {
  const el = $("#team-larang");
  if (!members.length) {
    el.innerHTML = '<p class="muted">Pilih ahli kumpulan dahulu.</p>';
    return;
  }
  el.innerHTML = members
    .map((t) => {
      const tb = teamTidakBoleh[t.id] || [];
      const ringkas = tb.length ? `<span class="larang-sum on">Tidak: ${escapeHtml(tb.map(labelLarang).join(", "))}</span>` : '<span class="larang-sum">Boleh semua tugasan</span>';
      return `
      <details class="larang-row" data-id="${t.id}" ${tb.length ? "open" : ""}>
        <summary><span class="larang-name">${escapeHtml(t.name)}</span>${ringkas}</summary>
        <p class="muted larang-hint">Tandakan tugasan yang guru ini <strong>tidak boleh</strong> lakukan:</p>
        <div class="checkbox-list">${larangTasks
          .map((k) => `<label class="${tb.includes(k) ? "larang-on" : ""}"><input type="checkbox" value="${escapeHtml(k)}" ${tb.includes(k) ? "checked" : ""} /> ${escapeHtml(labelLarang(k))}</label>`)
          .join("")}</div>
      </details>`;
    })
    .join("");
}

$("#team-larang").addEventListener("change", (e) => {
  const row = e.target.closest(".larang-row");
  if (!row) return;
  const ticked = [...row.querySelectorAll("input:checked")].map((i) => i.value);
  if (ticked.length) teamTidakBoleh[row.dataset.id] = ticked;
  else delete teamTidakBoleh[row.dataset.id];
  if (larangTasks.filter((k) => !ticked.includes(k)).length === 0) alert("Guru ini dikecualikan drpd SEMUA tugasan — ia tidak akan diberi apa-apa tugas. Pertimbangkan untuk membuangnya drpd kumpulan.");
  const members = teachers.filter((t) => teamMembers.has(t.id));
  renderLarangEditor(members);
  const again = document.querySelector(`.larang-row[data-id="${row.dataset.id}"]`);
  if (again) again.open = true;
});

$("#team-year").addEventListener("change", () => loadTeamTab());
$("#team-select").addEventListener("change", () => loadTeamTab($("#team-select").value));
$("#team-filter").addEventListener("input", renderTeamEditor);

$("#team-ketua-ikut").addEventListener("change", (e) => {
  if (!editingOwnerKey) return;
  e.target.checked ? teamMembers.add(editingOwnerKey) : teamMembers.delete(editingOwnerKey);
  renderTeamEditor();
});

$("#team-checklist").addEventListener("change", (e) => {
  const id = e.target.dataset?.id;
  if (!id) return;
  e.target.checked ? teamMembers.add(id) : teamMembers.delete(id);
  renderTeamEditor();
});

$("#team-selected").addEventListener("click", (e) => {
  const chip = e.target.closest(".team-chip");
  if (!chip) return;
  teamMembers.delete(chip.dataset.id);
  renderTeamEditor();
});

$("#btn-team-save").addEventListener("click", async () => {
  const tahun = Number($("#team-year").value);
  const id = editingTeamId;
  if (!id) {
    alert("Sila pilih Ketua Guru Bertugas bagi kumpulan ini dahulu.");
    return;
  }
  const name = $("#team-name").value.replace(/\s+/g, " ").trim();
  if (!name) {
    alert("Sila isi nama kumpulan.");
    return;
  }
  if (teamMembers.size === 0) {
    alert("Sila pilih sekurang-kurangnya seorang ahli.");
    return;
  }
  const existing = (teamsByYear.get(tahun) || []).find((t) => t.id === id);
  const btn = $("#btn-team-save");
  btn.disabled = true;
  try {
    const data = {
      tahun,
      name,
      ownerKey: existing?.ownerKey || editingOwnerKey,
      ketuaName: existing?.ketuaName || teachers.find((t) => t.id === editingOwnerKey)?.name || myDisplayName(),
      members: [...teamMembers],
      ketuaBertugas: teamMembers.has(existing?.ownerKey || editingOwnerKey),
      tidakBoleh: Object.fromEntries(Object.entries(teamTidakBoleh).filter(([id, l]) => teamMembers.has(id) && l.length)),
      savedBy: currentUser.uid,
      savedAt: serverTimestamp(),
    };
    await setDoc(doc(db, "dutyTeams", id), data);
    teamsByYear.delete(tahun);
    await loadTeamTab(id);
    const w = selectedWeek();
    if (w && w.tahun === tahun) {
      await renderTeamSelect(currentTeamId || id);
      await rerenderRosterKeepState();
    }
    alert(`${name} disimpan (${teamMembers.size} ahli).`);
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

$("#btn-team-delete").addEventListener("click", async () => {
  const tahun = Number($("#team-year").value);
  const id = editingTeamId;
  const team = (teamsByYear.get(tahun) || []).find((t) => t.id === id);
  if (!team || !confirm(`Padam ${team.name}? Jadual yang sudah disimpan tidak terjejas.`)) return;
  await deleteDoc(doc(db, "dutyTeams", id));
  teamsByYear.delete(tahun);
  await loadTeamTab();
  const w = selectedWeek();
  if (w && w.tahun === tahun) {
    await renderTeamSelect(currentTeamId);
    await rerenderRosterKeepState();
  }
});

// ---------- TUKAR KETUA (Admin) ----------
// ID dokumen kumpulan = {tahun}_{staffId ketua}, jadi menukar ketua bermakna memindahkan dokumen itu. Semua rujukan
// teamId tahun itu (dutySettings.giliran, dutyRoster) ditukar dlm batch yang sama supaya tiada giliran atau jadual terputus.
function tutupTukarKetua() {
  $("#tukar-ketua").hidden = true;
}

function semakPerananKetua() {
  const t = teachers.find((x) => x.id === $("#tukar-ketua-baharu").value);
  const el = $("#tukar-ketua-peranan");
  el.hidden = !t || t.role === "ketua" || t.role === "admin";
  el.textContent = el.hidden ? "" : `${t.name} belum ada peranan Ketua Guru Bertugas. Tetapkan di Admin → Guru supaya beliau boleh menyusun jadual.`;
}
$("#tukar-ketua-baharu").addEventListener("change", semakPerananKetua);

$("#btn-tukar-ketua").addEventListener("click", async () => {
  const teams = await teamsFor(Number($("#team-year").value));
  const team = teams.find((t) => t.id === editingTeamId);
  if (!team) return;
  const mengetuai = new Map(teams.map((t) => [t.ownerKey, t.name]));
  const susun = teachers
    .filter((t) => t.id !== team.ownerKey)
    .sort((x, y) => (y.role === "ketua") - (x.role === "ketua") || x.name.localeCompare(y.name));
  $("#tukar-ketua-baharu").innerHTML =
    '<option value="">Pilih ketua baharu...</option>' +
    susun
      .map((t) => {
        const lain = mengetuai.get(t.id);
        const nota = lain ? ` — ketua ${lain}` : t.role === "ketua" ? " — Ketua GB" : "";
        return `<option value="${escapeHtml(t.id)}" ${lain ? "disabled" : ""}>${escapeHtml(t.name + nota)}</option>`;
      })
      .join("");
  const adaLama = teachers.some((t) => t.id === team.ownerKey);
  $("#tukar-ketua-lama").checked = adaLama && teamMembers.has(team.ownerKey);
  $("#tukar-ketua-lama").disabled = !adaLama;
  $("#tukar-ketua-lama-teks").textContent = `${team.ketuaName || "Ketua lama"} kekal dalam kumpulan sebagai ahli`;
  semakPerananKetua();
  $("#tukar-ketua-siap").hidden = true;
  $("#tukar-ketua").hidden = false;
});
$("#btn-tukar-ketua-batal").addEventListener("click", tutupTukarKetua);

$("#btn-tukar-ketua-simpan").addEventListener("click", async () => {
  const tahun = Number($("#team-year").value);
  const idLama = editingTeamId;
  const baharu = teachers.find((t) => t.id === $("#tukar-ketua-baharu").value);
  if (!baharu) return alert("Sila pilih ketua baharu.");
  const idBaharu = `${tahun}_${baharu.id}`;
  let nama = $("#team-name").value.replace(/\s+/g, " ").trim();
  if (!nama) return alert("Sila isi nama kumpulan.");

  const btn = $("#btn-tukar-ketua-simpan");
  btn.disabled = true;
  try {
    // Baca semula daripada pelayan: kumpulan atau giliran mungkin sudah diubah di peranti lain.
    const [lamaSnap, baharuSnap, tetapanSnap, jadualSnap] = await Promise.all([
      getDoc(doc(db, "dutyTeams", idLama)),
      getDoc(doc(db, "dutyTeams", idBaharu)),
      getDoc(doc(db, "dutySettings", String(tahun))),
      getDocs(query(collection(db, "dutyRoster"), where("tahun", "==", tahun))),
    ]);
    if (!lamaSnap.exists()) throw new Error("Kumpulan ini sudah tiada. Muat semula halaman.");
    if (baharuSnap.exists()) throw new Error(`${baharu.name} sudah mengetuai ${baharuSnap.data().name}.`);
    const lama = lamaSnap.data();
    if (!confirm(`Tukar ketua ${nama} ${tahun}?\n\nDaripada: ${lama.ketuaName || "-"}\nKepada: ${baharu.name}`)) return;

    // Ahli dan pengecualian seperti yang dipaparkan sekarang. Ketua baharu bertugas jika ketua lama bertugas atau beliau sudah menjadi ahli.
    const ahli = new Set(teamMembers);
    if (ahli.has(lama.ownerKey)) ahli.add(baharu.id);
    if ($("#tukar-ketua-lama").checked) ahli.add(lama.ownerKey);
    else ahli.delete(lama.ownerKey);
    if (nama === `Kumpulan ${lama.ketuaName}`) nama = `Kumpulan ${baharu.name}`;
    const cap = { savedBy: currentUser.uid, savedAt: serverTimestamp() };

    const batch = writeBatch(db);
    batch.set(doc(db, "dutyTeams", idBaharu), {
      ...lama,
      name: nama,
      ownerKey: baharu.id,
      ketuaName: baharu.name,
      members: [...ahli],
      ketuaBertugas: ahli.has(baharu.id),
      tidakBoleh: Object.fromEntries(Object.entries(teamTidakBoleh).filter(([id, l]) => ahli.has(id) && l.length)),
      ...cap,
    });
    batch.delete(doc(db, "dutyTeams", idLama));
    const giliran = tetapanSnap.exists() ? tetapanSnap.data().giliran || [] : [];
    const bilGiliran = giliran.filter((g) => g.teamId === idLama).length;
    if (bilGiliran) {
      const giliranBaharu = giliran.map((g) => (g.teamId === idLama ? { ...g, teamId: idBaharu, kumpulan: nama } : g));
      batch.set(doc(db, "dutySettings", String(tahun)), { giliran: giliranBaharu, ...cap }, { merge: true });
    }
    const jadual = jadualSnap.docs.filter((d) => d.data().teamId === idLama);
    jadual.forEach((d) => batch.set(doc(db, "dutyRoster", d.id), { teamId: idBaharu }, { merge: true }));
    await batch.commit();

    teamsByYear.delete(tahun);
    settingsByYear.delete(tahun);
    rostersByYear.delete(tahun);
    if (jadual.length) bumpVersion("dutyRoster").catch(() => {});
    // Salinan awam memaparkan nama ketua: terbit semula minggu ini dan akan datang sahaja.
    const kini = new Date();
    const hariIni = new Date(kini - kini.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const terbit = jadual.map((d) => ({ ...d.data(), teamId: idBaharu })).filter((r) => r.mondayDate && addDays(r.mondayDate, 6) >= hariIni);
    if (terbit.length) terbitAwam(terbit).catch((e) => console.error("Gagal terbit jadual awam:", e));

    if (currentTeamId === idLama) currentTeamId = idBaharu;
    await loadTeamTab(idBaharu);
    const w = selectedWeek();
    if (w && w.tahun === tahun) {
      await renderTeamSelect(currentTeamId);
      await rerenderRosterKeepState();
    }
    const siap = $("#tukar-ketua-siap");
    siap.textContent =
      `${nama} kini diketuai ${baharu.name}. Dipindahkan: ${ahli.size} ahli, ${bilGiliran} minggu giliran, ${jadual.length} jadual mingguan.` +
      (["ketua", "admin"].includes(baharu.role) ? "" : " Tetapkan peranan Ketua Guru Bertugas beliau di Admin → Guru.");
    siap.hidden = false;
  } catch (e) {
    alert(`Ketua tidak ditukar: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

// ---------- SENARAI GURU (baca sahaja; diurus Admin dlm koleksi staff) ----------
async function loadTeachers() {
  const staff = await loadStaff();
  teachers = staff.map((s) => ({ id: s.id, name: s.name, role: s.role }));
  renderTeachers();
}

function normName(n) {
  return n.replace(/\s+/g, " ").trim();
}

function renderTeachers() {
  const filter = $("#teacher-filter").value.trim().toLowerCase();
  const list = teachers.filter((t) => t.name.toLowerCase().includes(filter));
  $("#teacher-count").textContent = `(${teachers.length})`;
  $("#teacher-list").innerHTML = list.length
    ? list
        .map(
          (t) => `
        <div class="duty-today-row">
          <span class="duty-name">${escapeHtml(t.name)}</span>
          ${t.role !== "guru" ? `<span class="duty-task">${escapeHtml(ROLE_LABELS[t.role] || t.role)}</span>` : ""}
        </div>`
        )
        .join("")
    : `<p class="muted">${teachers.length ? "Tiada padanan." : "Senarai guru masih kosong. Sila minta Admin isi Senarai Guru."}</p>`;
}

$("#teacher-filter").addEventListener("input", renderTeachers);

// ---------- TETAPAN (ikut tahun) ----------
function initYearOptions() {
  const years = new Set(senaraiTahun(weeksList));
  const thisYear = weeksList.tahun || new Date().getFullYear();
  years.add(thisYear);
  const yearOpts = [...years]
    .sort()
    .map((y) => `<option value="${y}" ${y === thisYear ? "selected" : ""}>${y}</option>`)
    .join("");
  $("#team-year").innerHTML = yearOpts;
  $("#analisa-year").innerHTML = yearOpts;
  $("#settings-year").innerHTML = [...years]
    .sort()
    .map((y) => `<option value="${y}" ${y === thisYear ? "selected" : ""}>${y}</option>`)
    .join("");
}

async function loadSettingsTab() {
  const tahun = Number($("#settings-year").value);
  const s = await settingsFor(tahun);
  renderUcapanAuto(tahun);
  $("#settings-tugasan").value = (s.tugasan || []).join("\n");
  $("#settings-catatan").value = s.catatan || "";
  $("#settings-nota").value = s.notaKaki || "";
  renderHarianGrid(s.tugasan || [], s.tugasanHarian || defaultTugasanHarian(s.tugasan || []));
}

function renderHarianGrid(tugasan, harian) {
  $("#settings-harian").innerHTML = HARI_MINGGU.map(
    (hari) => `
    <div class="harian-row" data-hari="${hari}">
      <strong>${hari}</strong>
      <div class="checkbox-list">${tugasan
        .map((t) => `<label><input type="checkbox" value="${escapeHtml(t)}" ${(harian[hari] || []).includes(t) ? "checked" : ""} /> ${escapeHtml(t)}</label>`)
        .join("")}</div>
    </div>`
  ).join("");
}

function collectHarian(tugasan) {
  const out = {};
  document.querySelectorAll("#settings-harian .harian-row").forEach((row) => {
    const checked = [...row.querySelectorAll("input:checked")].map((i) => i.value);
    out[row.dataset.hari] = tugasan.filter((t) => checked.includes(t)); // ikut susunan senarai tugasan
  });
  return out;
}

$("#settings-year").addEventListener("change", loadSettingsTab);

document.querySelector('.tab-btn[data-tab="tetapan"]').addEventListener("click", () => {
  rostersByYear.clear(); // ambil jadual terkini (mungkin baru disimpan / oleh KGB lain)
  refreshVersions();
  renderUcapanAuto(Number($("#settings-year").value));
});

async function renderUcapanAuto(tahun) {
  const el = $("#ucapan-list");
  el.innerHTML = '<p class="muted">Memuatkan...</p>';
  const [list, teams] = await Promise.all([ucapanListFor(tahun, null, null), teamsFor(tahun)]);
  const teamName = new Map(teams.map((t) => [t.id, t.name]));
  el.innerHTML = list.length
    ? `<div class="agih-wrap"><table class="analisa-me-table"><thead><tr><th>Tarikh (Isnin)</th><th>Guru</th><th>Kumpulan</th></tr></thead><tbody>${list
        .map((u) => `<tr><td>${fmtTarikh(u.date || "")}</td><td>${escapeHtml(u.guru)}</td><td class="muted">${escapeHtml(teamName.get(u.teamId) || "-")}</td></tr>`)
        .join("")}</tbody></table></div>`
    : '<p class="muted">Belum ada jadual mingguan yang disimpan dengan guru Ucapan Perhimpunan Rasmi.</p>';
}

$("#btn-settings-save").addEventListener("click", async () => {
  const tahun = Number($("#settings-year").value);
  const tugasan = [...new Set($("#settings-tugasan").value.split(/\r?\n/).map((t) => normName(t).toUpperCase()).filter(Boolean))];
  if (tugasan.length === 0) {
    alert("Senarai tugasan tidak boleh kosong.");
    return;
  }
  // Tugasan baharu (belum ada dlm grid) ditambah ke semua hari; Isnin/Jumaat tanpa ucapan ikut lalai.
  const gridTugasan = [...document.querySelectorAll("#settings-harian .harian-row:first-child input")].map((i) => i.value);
  const harian = collectHarian(tugasan);
  const lalai = defaultTugasanHarian(tugasan);
  tugasan.filter((t) => !gridTugasan.includes(t)).forEach((t) => HARI_MINGGU.forEach((h) => lalai[h].includes(t) && harian[h].push(t)));
  HARI_MINGGU.forEach((h) => (harian[h] = tugasan.filter((t) => harian[h].includes(t))));
  const data = { tugasan, tugasanHarian: harian, catatan: $("#settings-catatan").value.trim(), notaKaki: $("#settings-nota").value.trim() };
  const btn = $("#btn-settings-save");
  btn.disabled = true;
  try {
    await setDoc(doc(db, "dutySettings", String(tahun)), { ...data, savedBy: currentUser.uid, savedAt: serverTimestamp() }, { merge: true }); // merge: giliran kumpulan (tahun-baharu.js) kekal
    settingsByYear.set(tahun, { ...(settingsByYear.get(tahun) || {}), ...data });
    await loadSettingsTab();
    alert("Tetapan disimpan.");
    // Kemas kini dropdown tugasan di tab Jadual jika tahun sama.
    const w = selectedWeek();
    if (w && w.tahun === tahun) await rerenderRosterKeepState();
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML.replace(/"/g, "&quot;");
}
