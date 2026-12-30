import { db } from "./firebase-config.js";
import { signIn, logOut, watchAuth, canRecord, canManageDuty } from "./auth.js";
import { loadDutyForDate } from "./duty.js";
import { uprRoster } from "./agih.js";
import { cachedQuery, snapToArray } from "./cache.js";
import { icon } from "./icons.js";
import { loadWaTemplate, buildWaMessage, openWhatsApp } from "./whatsapp.js";
import { loadWeeks, defaultWeek, weekDateStr, weekOptionsHtml, pasangPilihTahun } from "./weeks.js";
import { asingKelas, ringkasTamat } from "./kelas.js";
import { rubrikRekod3k, markahPenuh3k } from "./threek-rubrik.js";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  query,
  where,
  orderBy,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = (sel) => document.querySelector(sel);

const loginSection = $("#login-section");
const appSection = $("#app-section");
const authLoading = $("#auth-loading");
const ketuaBtn = $("#btn-ketua");
const dutyTodayEl = $("#duty-today");
const userBadge = $("#user-badge");
const userNameEl = $("#user-name");
const adminBtn = $("#btn-admin");
const guruBtn = $("#btn-guru");
const dateInput = $("#date-input");
const classListEl = $("#class-list");
const threekWeekSelect = $("#threek-week-select");
const threekListEl = $("#threek-list");
const loginBtn = $("#btn-login");
const logoutBtn = $("#btn-logout");


function todayStr() {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

dateInput.value = todayStr();

let weeksList = [];

loginBtn.addEventListener("click", async () => {
  try {
    await signIn();
  } catch (e) {
    alert(e.message);
  }
});

logoutBtn.addEventListener("click", () => logOut());
dateInput.addEventListener("change", () => {
  loadClasses();
  renderDutyToday();
});
threekWeekSelect.addEventListener("change", () => renderThreeKList());
guruBtn.addEventListener("click", () => {
  window.location.href = `guru.html?date=${dateInput.value}`;
});
ketuaBtn.addEventListener("click", () => {
  window.location.href = "ketua.html";
});
adminBtn.addEventListener("click", () => {
  window.location.href = "admin.html";
});

watchAuth(async (user, profile) => {
  // Skrin log masuk / app hanya dipaparkan selepas Firebase selesai pulihkan sesi,
  // supaya pengguna yang sudah log masuk tak nampak skrin log masuk seketika.
  authLoading.hidden = true;
  if (!user) {
    userNameEl.textContent = "";
    loginSection.hidden = false;
    appSection.hidden = true;
    userBadge.hidden = true;
    renderAwam();
    return;
  }
  loginSection.hidden = true;
  appSection.hidden = false;
  userBadge.hidden = false;
  userNameEl.textContent = profile?.name || user.displayName || user.email;
  adminBtn.hidden = profile?.role !== "admin";
  guruBtn.hidden = !canRecord(profile?.role);
  ketuaBtn.hidden = !canManageDuty(profile?.role);

  weeksList = await loadWeeks();
  if (weeksList.length === 0) {
    threekWeekSelect.innerHTML = "";
    threekWeekSelect.disabled = true;
    threekListEl.innerHTML = '<li class="class-item muted">Tiada senarai minggu disediakan. Sila hubungi Admin.</li>';
  } else {
    threekWeekSelect.innerHTML = weekOptionsHtml(weeksList, defaultWeek(weeksList));
  pasangPilihTahun(threekWeekSelect, weeksList);
  }

  loadClasses();
  renderDutyToday();
});

let allClasses = [];

function groupByTahap(classes) {
  const groups = new Map();
  for (const c of classes) {
    const spaceIdx = c.name.indexOf(" ");
    const tahap = spaceIdx === -1 ? c.name : c.name.slice(0, spaceIdx);
    const subName = spaceIdx === -1 ? c.name : c.name.slice(spaceIdx + 1);
    if (!groups.has(tahap)) groups.set(tahap, []);
    groups.get(tahap).push({ ...c, subName });
  }
  return groups;
}

async function loadClasses() {
  classListEl.innerHTML = '<li class="class-item muted">Memuatkan...</li>';
  const kelas = asingKelas(await cachedQuery("classes", "classes", async () => snapToArray(await getDocs(query(collection(db, "classes"), orderBy("name"))))));
  allClasses = kelas.aktif;

  if (allClasses.length === 0) {
    classListEl.innerHTML = '<li class="class-item muted">Tiada kelas lagi. Sila tambah kelas di Admin.</li>';
    threekListEl.innerHTML = '<li class="class-item muted">Tiada kelas lagi. Sila tambah kelas di Admin.</li>';
    return;
  }

  const date = dateInput.value || todayStr();

  const attSnap = await getDocs(query(collection(db, "attendance"), where("date", "==", date)));
  const attByClassId = new Map(attSnap.docs.map((d) => [d.data().classId, d.data()]));

  updateWaButton({ date, classes: allClasses, updatedIds: new Set(attByClassId.keys()) });

  const rows = allClasses.map((c) => {
    const total = c.studentCount || 0;
    const data = attByClassId.get(c.id);
    if (data) {
      const present = total - (data.absentees?.length || 0);
      return { ...c, present, total, updated: true };
    }
    return { ...c, present: null, total, updated: false };
  });

  const groups = groupByTahap(rows);

  classListEl.innerHTML = [...groups.keys()]
    .sort()
    .map((tahap) => {
      const subs = groups.get(tahap);
      const total = subs.reduce((sum, s) => sum + s.total, 0);
      const allUpdated = subs.every((s) => s.updated);
      const present = allUpdated ? subs.reduce((sum, s) => sum + s.present, 0) : null;

      const subsHtml = subs
        .map(
          (s) => `
          <li class="class-item clickable" data-class-id="${s.id}">
            <span class="class-name">${icon("school")} ${escapeHtml(s.subName)}</span>
            <span class="class-count ${s.updated ? "count-green" : "count-red"}">${s.updated ? s.present : "-"}/${s.total}</span>
          </li>`
        )
        .join("");

      return `
        <li>
          <details class="tingkatan-group">
            <summary class="class-item">
              <span class="class-name"><span class="arrow">▸</span>${icon("layers")} ${escapeHtml(tahap)}</span>
              <span class="class-count ${allUpdated ? "count-green" : "count-red"}">${allUpdated ? present : "-"}/${total}</span>
            </summary>
            <ul class="class-list tingkatan-sublist">${subsHtml}</ul>
          </details>
        </li>`;
    })
    .join("") + barisTamat(kelas.tamat, date);

  classListEl.querySelectorAll("[data-class-id]").forEach((el) => {
    el.addEventListener("click", () => {
      window.location.href = `guru.html?date=${date}&classId=${el.dataset.classId}`;
    });
  });

  renderThreeKList();
}

// Kohort yang sudah tamat: satu baris makluman, tidak dikira dan tidak boleh ditekan.
// Dipaparkan sehingga 1 Februari tahun berikutnya (T5 2026: sehingga 1/2/2027), mengikut tarikh yang dipilih.
function barisTamat(tamat, date) {
  return ringkasTamat(tamat)
    .filter((r) => r.murid > 0 && date <= `${r.tahun + 1}-02-01`)
    .map((r) => `<li class="class-item muted kelas-tamat"><span>T5 ${r.tahun} (tamat)</span><span>${r.murid} murid</span></li>`)
    .join("");
}

async function renderThreeKList() {
  if (weeksList.length === 0) return;

  if (allClasses.length === 0) {
    threekListEl.innerHTML = '<li class="class-item muted">Tiada kelas lagi. Sila tambah kelas di Admin.</li>';
    return;
  }

  threekListEl.innerHTML = '<li class="class-item muted">Memuatkan...</li>';

  const minggu = Number(threekWeekSelect.value);
  const tahun = Number(weekDateStr(weeksList, minggu).slice(0, 4));

  const groups = groupByTahap(allClasses);
  const tahapList = [...groups.keys()].sort();

  const snaps = await Promise.all(
    tahapList.map((tahap) => getDoc(doc(db, "threeK", `${tahun}_${minggu}_${tahap}`)))
  );

  threekListEl.innerHTML = tahapList
    .map((tahap, idx) => {
      const subs = groups.get(tahap);
      const scores = snaps[idx].exists() ? snaps[idx].data().scores || {} : {};
      // Markah penuh mengikut rubrik rekod itu (rekod sebelum V1.50: 65; rubrik semasa: 100).
      const markahPenuh = markahPenuh3k(rubrikRekod3k(snaps[idx].exists() ? snaps[idx].data() : null));

      const subsWithStatus = subs.map((s) => {
        const jumlah = scores[s.id]?.jumlah;
        const updated = typeof jumlah === "number" && jumlah > 0;
        return { ...s, updated, jumlah: jumlah || 0 };
      });

      const allUpdated = subsWithStatus.every((s) => s.updated);
      const totalPenuh = subs.length * markahPenuh;
      const totalJumlah = subsWithStatus.reduce((sum, s) => sum + s.jumlah, 0);

      const subsHtml = subsWithStatus
        .map(
          (s) => `
          <li class="class-item clickable" data-tingkatan="${escapeHtml(tahap)}">
            <span class="class-name">${icon("school")} ${escapeHtml(s.subName)}</span>
            <span class="class-count ${s.updated ? "count-green" : "count-red"}">${s.updated ? s.jumlah : "-"}/${markahPenuh}</span>
          </li>`
        )
        .join("");

      return `
        <li>
          <details class="tingkatan-group">
            <summary class="class-item">
              <span class="class-name"><span class="arrow">▸</span>${icon("layers")} ${escapeHtml(tahap)}</span>
              <span class="class-count ${allUpdated ? "count-green" : "count-red"}">${allUpdated ? totalJumlah : "-"}/${totalPenuh}</span>
            </summary>
            <ul class="class-list tingkatan-sublist">${subsHtml}</ul>
          </details>
        </li>`;
    })
    .join("");

  threekListEl.querySelectorAll("[data-tingkatan]").forEach((el) => {
    el.addEventListener("click", () => {
      window.location.href = `guru.html?tingkatan=${encodeURIComponent(el.dataset.tingkatan)}&minggu=${minggu}`;
    });
  });
}

// Guru bertugas & tugasan bagi tarikh dipilih, drpd jadual Ketua Guru Bertugas (1 bacaan).
async function renderDutyToday() {
  const date = dateInput.value || todayStr();
  dutyTodayEl.innerHTML = '<li class="muted">Memuatkan...</li>';
  try {
    const result = await loadDutyForDate(weeksList, date);
    if (!result) {
      dutyTodayEl.innerHTML = '<li class="muted">Jadual guru bertugas belum disediakan untuk tarikh ini.</li>';
      return;
    }
    if (result.entries.length === 0) {
      const cuti = (result.roster.cuti || []).includes(date);
      dutyTodayEl.innerHTML = `<li class="muted">${cuti ? "Cuti — tiada guru bertugas." : "Tiada guru bertugas pada tarikh ini."}</li>`;
      return;
    }
    dutyTodayEl.innerHTML = result.entries
      .map((e) => `<li><span class="duty-name">${escapeHtml(e.guru)}</span><span class="duty-task">${escapeHtml(e.tugasan)}</span></li>`)
      .join("");
  } catch (e) {
    dutyTodayEl.innerHTML = `<li class="muted">Gagal memuatkan jadual: ${escapeHtml(e.message)}</li>`;
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

// Tab Kehadiran | Program 3K dlm satu kad (kurang skrol). Tab terakhir diingat.
const SEG_KEY = "hadirkusess-dashboard-tab";
function showPane(name) {
  document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.pane === name));
  document.querySelectorAll(".seg-pane").forEach((p) => (p.hidden = p.id !== `pane-${name}`));
  try {
    localStorage.setItem(SEG_KEY, name);
  } catch {
    // abaikan
  }
}
document.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => showPane(b.dataset.pane)));
try {
  const saved = localStorage.getItem(SEG_KEY);
  if (saved === "threek" || saved === "kehadiran") showPane(saved);
} catch {
  // abaikan
}

// ---------- Peringatan WhatsApp (kelas belum kemas kini kehadiran) ----------
let waState = null; // {date, classes, updatedIds}

async function updateWaButton(state) {
  waState = state;
  const btn = $("#btn-wa");
  const label = $("#btn-wa-label");
  const pending = state.classes.filter((c) => !state.updatedIds.has(c.id)).length;
  btn.disabled = pending === 0 || state.classes.length === 0;
  label.textContent = state.classes.length === 0 ? "Peringatan WhatsApp" : pending ? `Peringatan WhatsApp (${pending} kelas belum)` : "Semua kelas sudah dikemas kini ✓";
}

$("#btn-wa").addEventListener("click", async () => {
  if (!waState) return;
  const template = await loadWaTemplate();
  const { text } = buildWaMessage(template, waState);
  openWhatsApp(text);
});

// ---------- Paparan awam (belum log masuk): guru bertugas hari ini ----------
// Baca publicDuty/{tarikh} (salinan ringkas yg ditulis ketua.js — boleh dibaca tanpa log masuk).
const HARI = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
let awamDate = todayStr();

function tarikhPanjang(s, pendek = false) {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return pendek ? `${HARI[dt.getDay()]}, ${d} ${BULAN[m - 1].slice(0, 3)}` : `${HARI[dt.getDay()]}, ${d} ${BULAN[m - 1]} ${y}`;
}

function geserTarikh(s, n) {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function inisial(nama) {
  const w = nama.replace(/\b(BIN|BINTI|A\/L|A\/P|BT|BTE)\b.*$/, "").replace(/[^A-Za-z ]/g, " ").trim().split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] || "") + (w[1]?.[0] || "")).toUpperCase() || "?";
}

async function renderAwam() {
  const today = todayStr();
  $("#awam-tarikh").innerHTML = `${escapeHtml(tarikhPanjang(awamDate))}${awamDate === today ? ' <span class="today-pill">HARI INI</span>' : ""}`;
  $("#awam-sub").textContent = "";
  const body = $("#awam-body");
  body.innerHTML = '<p class="muted">Memuatkan...</p>';
  const wanted = awamDate;
  let d = null;
  try {
    const snap = await getDoc(doc(db, "publicDuty", wanted));
    d = snap.exists() ? snap.data() : null;
  } catch (e) {
    if (wanted === awamDate) body.innerHTML = `<p class="muted">Gagal memuatkan jadual: ${escapeHtml(e.message)}</p>`;
    return;
  }
  if (wanted !== awamDate) return; // pengguna sudah tukar tarikh
  if (d) $("#awam-sub").textContent = [d.minggu ? `Minggu M${String(d.minggu).padStart(2, "0")}/${d.tahun}` : "", d.kumpulan].filter(Boolean).join(" · ");
  if (!d || d.cuti || !(d.entries || []).length) {
    const [y, m, dd] = wanted.split("-").map(Number);
    const hujungMinggu = [0, 6].includes(new Date(y, m - 1, dd).getDay());
    body.innerHTML = `<div class="awam-kosong"><div>${d?.cuti || hujungMinggu ? "🌴" : "📋"}</div>${
      d?.cuti ? "Cuti — tiada guru bertugas." : hujungMinggu ? "Tiada guru bertugas pada hari ini." : "Jadual guru bertugas belum disediakan untuk tarikh ini."
    }</div>`;
    return;
  }
  // Satu baris setiap guru, semua tugasannya sebagai label.
  const byGuru = new Map();
  d.entries.forEach((e) => {
    if (!byGuru.has(e.guru)) byGuru.set(e.guru, []);
    if (!byGuru.get(e.guru).includes(e.tugasan)) byGuru.get(e.guru).push(e.tugasan);
  });
  const upr = uprRoster({ tahun: d.tahun, perhimpunanRasmi: d.upr });
  const extra = [
    d.ketua ? `<div><b>Ketua Guru Bertugas:</b> ${escapeHtml(d.ketua)}</div>` : "",
    upr ? `<div><b>Ucapan Perhimpunan Rasmi</b>${upr.date ? ` (${escapeHtml(tarikhPanjang(upr.date, true))})` : ""}: ${escapeHtml(upr.guru)}</div>` : "",
  ].join("");
  body.innerHTML =
    `<ul class="awam-list">${[...byGuru.entries()]
      .map(
        ([guru, tugas]) =>
          `<li><span class="awam-av">${escapeHtml(inisial(guru))}</span><div><div class="awam-name">${escapeHtml(guru)}</div><div class="awam-tasks">${tugas
            .map((t) => `<span>${escapeHtml(t)}</span>`)
            .join("")}</div></div></li>`
      )
      .join("")}</ul>` + (extra ? `<div class="awam-extra">${extra}</div>` : "");
}

$("#awam-prev").addEventListener("click", () => {
  awamDate = geserTarikh(awamDate, -1);
  renderAwam();
});
$("#awam-next").addEventListener("click", () => {
  awamDate = geserTarikh(awamDate, 1);
  renderAwam();
});
