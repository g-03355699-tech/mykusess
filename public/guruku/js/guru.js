import { db } from "./firebase-config.js";
import { requireGuru } from "./auth.js";
import "./rangka.js"; // kepala laman (log keluar) + bar tab sebaris
import { generateAttendancePdf, ringkasMingguan, generateThreeKPdf, generateKlinikPdf, generateAnalisaGuruPdf, generateDutyRosterPdf, anugerahBintang, sediaFonPdf } from "./report-pdf.js";
import { RUBRIK_3K_SEMASA, ANUGERAH_3K, NOTA_ANUGERAH_3K, rubrikRekod3k, itemRubrik3k, markahPenuh3k, indeksTahap3k } from "./threek-rubrik.js";
import { loadWeeks, defaultWeek, weekOptionsHtml, weekDateStr, weekCode, weekCodeForDate, addDays, weekForDate, semuaMinggu, senaraiTahun, tahunMinggu, kodMinggu, pasangPilihTahun } from "./weeks.js";
import { icon } from "./icons.js";
import { loadDutyForDate, uniqueNames, rosterDocId, loadDutySettings, HARI_MINGGU, giliranMinggu, teksGiliran, maklumatGiliran, loadDutyTeams } from "./duty.js";
import { buildHistory, rosterTasks, uprRoster, TASK_3K, TASK_PR } from "./agih.js";
import { normName, loadStaff } from "./staff.js";
import { cachedQuery, snapToArray } from "./cache.js";
import { asingKelas, namaPaparKelas } from "./kelas.js";
import { loadWaTemplate, loadWaTemplateTingkatan, buildWaMessage, openWhatsApp, buildStatusTingkatan, waPreviewHtml } from "./whatsapp.js";
import { initKerosakan } from "./kerosakan.js";
import { initKeberadaan } from "./keberadaan.js";
import { initUcapan } from "./ucapan.js";
import { applyMenuTab, activateFirstTab } from "./menu-tab.js";

// Murid satu kelas (dicache ikut kelas) — tab Kehadiran. ~1 bacaan setiap murid kelas itu,
// hanya bila cache kosong / data murid berubah.
function loadClassStudents(classId) {
  return cachedQuery(`students:${classId}`, "students", async () =>
    snapToArray(await getDocs(query(collection(db, "students"), where("classId", "==", classId), orderBy("name")))).map((s) => ({
      id: s.id,
      name: s.name,
      classId: s.classId,
    }))
  );
}

// Semua murid (dicache) — hanya utk carian tab Klinik; dimuat bila tab Klinik dibuka sahaja.
function loadStudentsCached() {
  return cachedQuery("students", "students", async () =>
    snapToArray(await getDocs(query(collection(db, "students"), orderBy("name")))).map((s) => ({ id: s.id, name: s.name, classId: s.classId }))
  );
}
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  addDoc,
  writeBatch,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const OTHER_REASON = "Lain-lain";
let REASONS = [OTHER_REASON];

// Rubrik 3K: lihat js/threek-rubrik.js. Rekod lama (tanpa medan `rubrik`) kekal dipaparkan dgn rubrik asalnya.
// threekRubrik = rubrik jadual markah yang sedang dipaparkan dalam tab Semakan.
let threekRubrik = RUBRIK_3K_SEMASA;
const threekItems = () => itemRubrik3k(threekRubrik);

const $ = (sel) => document.querySelector(sel);

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => (p.hidden = true));
    btn.classList.add("active");
    $(`#tab-${btn.dataset.tab}`).hidden = false;
  });
});

const dateInput = $("#date-input");
const classSelect = $("#class-select");
const studentsCard = $("#students-card");
const studentList = $("#student-list");
const statusLine = $("#status-line");
const saveBtn = $("#btn-save");
const saveBtnLabel = $("#btn-save-label");
const userNameEl = $("#user-name");

function todayStr() {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

const params = new URLSearchParams(window.location.search);
dateInput.value = params.get("date") || todayStr();

let currentUser = null;
let currentProfile = null;
let allowedClasses = []; // kelas yang masih bersekolah
let kelasTamat = []; // kohort yang sudah tamat (cth. T5 2026) — lihat js/kelas.js
let weeksList = [];

requireGuru(async (user, profile) => {
  currentUser = user;
  currentProfile = profile;
  userNameEl.textContent = profile?.name || user.displayName || user.email;
  initKerosakan(user, profile);
  // Pautan terus (?date= / ?classId= / ?tingkatan= / ?tab=) kekalkan tab dipilih; jika tidak, tab
  // pertama ikut susunan Admin dibuka selepas data asas dimuat.
  const deepLink = ["date", "classId", "tingkatan", "minggu", "tab"].some((k) => params.has(k));
  const menuReady = applyMenuTab("guru");
  const [, , weeks] = await Promise.all([loadClasses(), loadReasons(), loadWeeks(), menuReady]);
  weeksList = weeks;
  initKeberadaan(weeks);
  initUcapan(user, profile, weeks);
  renderReportClassOptions();
  initReportDefaults();
  renderTingkatanOptions();
  initThreeKDefaults();
  applyThreeKParams();
  // Pautan lama ?tab=laporan: laporan kini berada dlm tab Kehadiran.
  const tabDiminta = params.get("tab") === "laporan" ? "kehadiran" : params.get("tab") || "";
  if (params.get("tab") === "laporan") showHadirPane("laporan");
  const wantedTab = $(`.tab-btn[data-tab="${CSS.escape(tabDiminta)}"]:not([hidden])`);
  if (wantedTab) wantedTab.click();
  else activateFirstTab({ force: !deepLink });

  const wantedClassId = params.get("classId");
  if (wantedClassId && [...classSelect.options].some((o) => o.value === wantedClassId)) {
    classSelect.value = wantedClassId;
    loadStudents();
  }
});

async function loadClasses() {
  const kelas = asingKelas(await cachedQuery("classes", "classes", async () => snapToArray(await getDocs(query(collection(db, "classes"), orderBy("name"))))));
  allowedClasses = kelas.aktif;
  kelasTamat = kelas.tamat;

  if (allowedClasses.length === 0) {
    classSelect.innerHTML = '<option value="">Pilih kelas...</option>';
    statusLine.textContent = "Tiada kelas didaftarkan. Hubungi Admin.";
    return;
  }

  await refreshClassOptions();
}

async function refreshClassOptions() {
  const date = dateInput.value;
  const attSnap = await getDocs(query(collection(db, "attendance"), where("date", "==", date)));
  const attByClassId = new Map(attSnap.docs.map((d) => [d.data().classId, d.data()]));
  updateWaButton({ date, classes: allowedClasses, updatedIds: new Set(attByClassId.keys()), attByClassId });

  const selected = classSelect.value;
  classSelect.innerHTML =
    '<option value="">Pilih kelas...</option>' +
    allowedClasses
      .map((c) => {
        const total = c.studentCount || 0;
        const data = attByClassId.get(c.id);
        const updated = !!data;
        const present = updated ? total - (data.absentees?.length || 0) : "-";
        const color = updated ? "var(--color-green)" : "var(--color-red)";
        return `<option value="${c.id}" style="color:${color}">${escapeHtml(c.name)} (${present}/${total})</option>`;
      })
      .join("");

  if (selected) classSelect.value = selected;
}

async function loadReasons() {
  const rows = await cachedQuery("reasons", "reasons", async () => snapToArray(await getDocs(query(collection(db, "reasons"), orderBy("order")))));
  const list = rows.map((r) => r.text).filter(Boolean);
  if (list.length > 0) REASONS = list;
}

classSelect.addEventListener("change", loadStudents);
dateInput.addEventListener("change", () => {
  refreshClassOptions();
  loadStudents();
  // Laporan harian mengikut tarikh yang baru dipilih semasa merekod.
  if (dateInput.value && $("#report-date").value !== dateInput.value) {
    $("#report-date").value = dateInput.value;
    $("#report-date").dispatchEvent(new Event("change"));
  }
});

async function loadStudents() {
  const classId = classSelect.value;
  if (!classId) {
    studentsCard.hidden = true;
    return;
  }

  studentsCard.hidden = false;
  studentList.innerHTML = '<p class="muted">Memuatkan murid...</p>';
  statusLine.textContent = "";

  const students = await loadClassStudents(classId);

  if (students.length === 0) {
    studentList.innerHTML = '<p class="muted">Tiada murid didaftarkan dalam kelas ini.</p>';
    return;
  }

  const date = dateInput.value;
  const attRef = doc(db, "attendance", `${classId}_${date}`);
  const attSnap = await getDoc(attRef);
  const existingAbsentees = attSnap.exists() ? attSnap.data().absentees || [] : [];
  const absentMap = new Map(existingAbsentees.map((a) => [a.studentId, a.reason]));

  const total = students.length;
  if (attSnap.exists()) {
    const present = total - existingAbsentees.length;
    const savedAt = attSnap.data().savedAt?.toDate?.();
    const savedText = savedAt
      ? `Rekod sedia ada disimpan pada ${savedAt.toLocaleString("ms-MY")}.`
      : "Rekod sedia ada untuk tarikh ini.";
    statusLine.textContent = `${savedText} (${present}/${total})`;
  } else {
    statusLine.textContent = `Belum disimpan. (-/${total})`;
  }

  studentList.innerHTML = students
    .map((s) => {
      const isAbsent = absentMap.has(s.id);
      const saved = absentMap.get(s.id);
      // Sebab tersimpan yang tiada dalam senarai admin = sebab ditaip manual.
      const isOther = isAbsent && !!saved && !REASONS.includes(saved);
      const selected = isOther ? OTHER_REASON : saved || REASONS[0];
      const options = REASONS.includes(OTHER_REASON) ? REASONS : [...REASONS, OTHER_REASON];
      return `
      <div class="student-row" data-id="${s.id}" data-name="${escapeHtml(s.name)}">
        <input type="checkbox" class="absent-check" ${isAbsent ? "checked" : ""} />
        <span class="student-name">${escapeHtml(s.name)}</span>
        <select class="reason-select" ${isAbsent ? "" : "disabled"}>
          ${options
            .map(
              (r) =>
                `<option value="${escapeHtml(r)}" ${r === selected ? "selected" : ""}>${escapeHtml(r)}</option>`
            )
            .join("")}
        </select>
        <input type="text" class="reason-other" placeholder="Taip sebab..."
          value="${isOther ? escapeHtml(saved) : ""}"
          ${isAbsent ? "" : "disabled"} ${isAbsent && selected === OTHER_REASON ? "" : "hidden"} />
      </div>`;
    })
    .join("");

  $("#murid-cari-wrap").hidden = false;
  $("#murid-cari").value = "";
  cariMurid();

  studentList.querySelectorAll(".student-row").forEach((row) => {
    const chk = row.querySelector(".absent-check");
    const select = row.querySelector(".reason-select");
    const other = row.querySelector(".reason-other");

    chk.addEventListener("change", () => {
      select.disabled = !chk.checked;
      other.disabled = !chk.checked;
      other.hidden = !chk.checked || select.value !== OTHER_REASON;
      if (!chk.checked) other.value = "";
    });

    select.addEventListener("change", () => {
      const isOther = select.value === OTHER_REASON;
      other.hidden = !isOther;
      if (!isOther) other.value = "";
      else other.focus();
    });
  });
}

saveBtn.addEventListener("click", async () => {
  const classId = classSelect.value;
  const date = dateInput.value;
  if (!classId || !date) return;

  const rows = [...studentList.querySelectorAll(".student-row")];
  const absentRows = rows.filter((row) => row.querySelector(".absent-check").checked);

  const incomplete = absentRows.find(
    (row) =>
      row.querySelector(".reason-select").value === OTHER_REASON &&
      !row.querySelector(".reason-other").value.trim()
  );
  if (incomplete) {
    alert(`Sila nyatakan sebab untuk ${incomplete.dataset.name}.`);
    incomplete.querySelector(".reason-other").focus();
    return;
  }

  const absentees = absentRows.map((row) => {
    const select = row.querySelector(".reason-select");
    const other = row.querySelector(".reason-other").value.trim();
    return {
      studentId: row.dataset.id,
      name: row.dataset.name,
      reason: select.value === OTHER_REASON ? other : select.value,
    };
  });

  saveBtn.disabled = true;
  saveBtnLabel.textContent = "Menyimpan...";
  try {
    await setDoc(doc(db, "attendance", `${classId}_${date}`), {
      classId,
      date,
      totalCount: rows.length,
      presentCount: rows.length - absentees.length,
      absentees,
      savedBy: currentUser.uid,
      savedAt: serverTimestamp(),
    });
    statusLine.textContent = `Berjaya disimpan. (${rows.length - absentees.length}/${rows.length})`;
    refreshClassOptions();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    saveBtn.disabled = false;
    saveBtnLabel.textContent = "Simpan";
  }
});

// ---------- LAPORAN (bahagian "Laporan & Cetak" dlm tab Kehadiran sejak V1.65) ----------
function renderReportClassOptions() {
  const sel = $("#report-class");
  sel.innerHTML =
    '<option value="">Semua Kelas</option>' +
    allowedClasses.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
}

function initReportDefaults() {
  $("#report-date").value = dateInput.value || todayStr();
  const weekCodeSelect = $("#pdf-week-code");
  if (weeksList.length === 0) {
    weekCodeSelect.innerHTML = "";
    weekCodeSelect.disabled = true;
  } else {
    // kod minggu unik merentas tahun, jadi laporan tarikh lama kekal mendapat kod tahunnya sendiri
    weekCodeSelect.innerHTML = semuaMinggu(weeksList)
      .map((w) => `<option value="${kodMinggu(w)}" data-monday="${w.mondayDate}">${kodMinggu(w)}</option>`)
      .join("");
    syncWeekCodeToDate();
    const semasa = weekForDate(weeksList, todayStr()) || weeksList.find((w) => w.week === defaultWeek(weeksList));
    $("#report-week").innerHTML = semuaMinggu(weeksList)
      .map((w) => `<option value="${w.mondayDate}" ${w === semasa ? "selected" : ""}>${kodMinggu(w)} (${ddmm(w.mondayDate)} - ${ddmm(addDays(w.mondayDate, 4))})</option>`)
      .join("");
  }
  fillStaffDatalist();
  fillDutyTeachersFromRoster();
}

// Kod Minggu ikut minggu tarikh laporan (fallback: minggu semasa).
function syncWeekCodeToDate() {
  const w = weekForDate(weeksList, $("#report-date").value);
  const sel = $("#pdf-week-code");
  const target = w ? kodMinggu(w) : weekCode(weeksList, defaultWeek(weeksList));
  if ([...sel.options].some((o) => o.value === target)) sel.value = target;
}

// ---- Senarai Guru Bertugas utk PDF Laporan (baris boleh tambah / buang) ----
function dutyTeacherRowHtml(name) {
  return `
    <div class="duty-teacher-row">
      <input type="text" class="duty-teacher-name" list="staff-names" value="${escapeHtml(name || "")}" placeholder="Nama guru" />
      <button class="btn btn-danger duty-teacher-del" type="button" title="Buang">${icon("trash", "c62828")}</button>
    </div>`;
}

function setDutyTeachers(names) {
  $("#duty-teacher-rows").innerHTML = (names.length ? names : [""]).map(dutyTeacherRowHtml).join("");
}

function getDutyTeachers() {
  return [...document.querySelectorAll(".duty-teacher-name")].map((i) => i.value.replace(/\s+/g, " ").trim()).filter(Boolean);
}

async function fillStaffDatalist() {
  try {
    const staff = await loadStaff();
    $("#staff-names").innerHTML = staff.map((s) => `<option value="${escapeHtml(s.name)}"></option>`).join("");
  } catch {
    // datalist pilihan sahaja
  }
}

// Semua jadual bertugas setahun (dicache; dikongsi laporan kehadiran, tab Jadual & Analisa).
function rostersYear(tahun) {
  return cachedQuery(`dutyRoster:${tahun}`, "dutyRoster", async () => snapToArray(await getDocs(query(collection(db, "dutyRoster"), where("tahun", "==", tahun)))));
}

async function rosterForWeek(mondayDate) {
  const w = semuaMinggu(weeksList).find((x) => x.mondayDate === mondayDate);
  if (!w) return null;
  const tahun = tahunMinggu(w);
  return (await rostersYear(tahun)).find((r) => r.id === rosterDocId(tahun, w.week)) || null;
}

// Isi "Guru Bertugas" PDF Laporan Kehadiran dgn guru bertugas tugasan KEHADIRAN pada tarikh laporan
// (ikut jadual KGB bagi Kod Minggu dipilih). Jika tiada pada tarikh itu (cth. cuti / tarikh di luar
// minggu), guna guru KEHADIRAN minggu itu. Fallback akhir: nama guru log masuk. Boleh tambah / buang.
const isTugasKehadiran = (t) => /KEHADIRAN/i.test(t || "");

async function fillDutyTeachersFromRoster() {
  const hint = $("#duty-teacher-hint");
  const opt = $("#pdf-week-code").selectedOptions[0];
  const date = $("#report-date").value;
  let names = [];
  let sumber = "";
  try {
    const roster = opt ? await rosterForWeek(opt.dataset.monday) : null;
    if (roster) {
      const pada = (list) => [...new Set((list || []).filter((e) => e.guru && isTugasKehadiran(e.tugasan)).map((e) => e.guru))];
      names = pada(roster.days?.[date]);
      sumber = `tugasan Kehadiran ${date.split("-").reverse().join("/")}`;
      if (!names.length) {
        names = pada(Object.keys(roster.days || {}).sort().flatMap((d) => roster.days[d]));
        sumber = `tugasan Kehadiran minggu ${opt.value}`;
      }
    }
  } catch {
    // jadual tak wajib
  }
  if (names.length) {
    hint.textContent = `Diisi drpd jadual Ketua Guru Bertugas — ${sumber} (${names.length} guru). Boleh tambah atau buang.`;
  } else {
    names = [currentProfile?.name || currentUser?.displayName || ""].filter(Boolean);
    hint.textContent = "Tiada guru bertugas Kehadiran dalam jadual minggu ini — isi nama secara manual.";
  }
  setDutyTeachers(names);
}

$("#report-date").addEventListener("change", () => {
  syncWeekCodeToDate();
  if (modLaporan !== "harian") return;
  kosongkanHasil();
  fillDutyTeachersFromRoster();
});
$("#pdf-week-code").addEventListener("change", fillDutyTeachersFromRoster);
$("#btn-duty-teacher-add").addEventListener("click", () => {
  $("#duty-teacher-rows").insertAdjacentHTML("beforeend", dutyTeacherRowHtml(""));
  $("#duty-teacher-rows .duty-teacher-row:last-child input").focus();
});
$("#duty-teacher-rows").addEventListener("click", (e) => {
  if (!e.target.closest(".duty-teacher-del")) return;
  e.target.closest(".duty-teacher-row").remove();
  if (!document.querySelector(".duty-teacher-row")) setDutyTeachers([]);
});

// ---- Harian / mingguan: jana, cetak dan PDF ----
let modLaporan = "harian";
const tarikhMinggu = (monday) => HARI_MINGGU.map((_, i) => addDays(monday, i));
const ddmm = (d) => d.split("-").slice(1).reverse().map(Number).join("/");

function showHadirPane(name) {
  document.querySelectorAll("#hadir-seg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.pane === name));
  $("#hadir-pane-rekod").hidden = name !== "rekod";
  $("#hadir-pane-laporan").hidden = name !== "laporan";
  if (name === "laporan") sediaFonPdf(); // supaya Cetak / PDF menjana serta-merta
}
document.querySelectorAll("#hadir-seg .seg-btn").forEach((b) => b.addEventListener("click", () => showHadirPane(b.dataset.pane)));

function kosongkanHasil() {
  $("#report-results").innerHTML = "";
  $("#report-status").textContent = "";
}

function setModLaporan(mod) {
  modLaporan = mod;
  const mingguan = mod === "mingguan";
  document.querySelectorAll("#report-mod .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mod === mod);
    b.setAttribute("aria-checked", String(b.dataset.mod === mod));
  });
  $("#report-date-field").hidden = mingguan;
  $("#report-week-field").hidden = !mingguan;
  $("#report-harian-wrap").hidden = !mingguan;
  $("#report-guru-harian").hidden = mingguan;
  $("#report-guru-mingguan").hidden = !mingguan;
  kosongkanHasil();
  if (mingguan) fillGuruMingguan();
  else fillDutyTeachersFromRoster();
}
document.querySelectorAll("#report-mod .seg-btn").forEach((b) => b.addEventListener("click", () => setModLaporan(b.dataset.mod)));

// Laporan mingguan: guru bertugas Kehadiran bagi setiap hari drpd jadual KGB; boleh diubah (cth. guru ganti).
async function fillGuruMingguan() {
  const monday = $("#report-week").value;
  if (!monday) return;
  const roster = await rosterForWeek(monday).catch(() => null);
  if ($("#report-week").value !== monday || modLaporan !== "mingguan") return; // pilihan sudah ditukar semasa memuat
  $("#duty-teacher-hint").textContent = roster
    ? "Guru bertugas Kehadiran setiap hari, diisi drpd jadual Ketua Guru Bertugas. Boleh diubah."
    : "Jadual minggu ini belum disusun. Isi nama secara manual jika perlu.";
  $("#report-guru-mingguan").innerHTML = tarikhMinggu(monday)
    .map((date, i) => {
      const nama = uniqueNames((roster?.days?.[date] || []).filter((e) => isTugasKehadiran(e.tugasan)));
      return `
      <div class="field">
        <label for="guru-hari-${i}">${HARI_MINGGU[i]} ${ddmm(date)}</label>
        <input type="text" id="guru-hari-${i}" class="guru-hari" data-date="${date}" list="staff-names" value="${escapeHtml(nama.join("; ")).replace(/"/g, "&quot;")}" placeholder="Nama guru (asingkan dengan ;)" />
      </div>`;
    })
    .join("");
}

$("#report-week").addEventListener("change", () => {
  kosongkanHasil();
  fillGuruMingguan();
});
$("#report-class").addEventListener("change", kosongkanHasil);

// Baca rekod kehadiran bagi pilihan semasa dan paparkan. Pulangkan null jika tiada rekod atau gagal.
async function janaLaporan() {
  const mingguan = modLaporan === "mingguan";
  const mula = mingguan ? $("#report-week").value : $("#report-date").value;
  const classId = $("#report-class").value;
  const resultsEl = $("#report-results");
  if (!mula) return null;
  const dates = mingguan ? tarikhMinggu(mula) : [mula];

  $("#report-status").textContent = "";
  resultsEl.innerHTML = '<p class="muted">Menjana laporan...</p>';
  try {
    // Kelas ditapis di sini (bukan dlm query) supaya julat tarikh + kelas tidak memerlukan indeks Firestore.
    const julat = mingguan ? [where("date", ">=", dates[0]), where("date", "<=", dates[4])] : [where("date", "==", mula)];
    const [snap, roster] = await Promise.all([
      getDocs(query(collection(db, "attendance"), ...julat)),
      mingguan ? rosterForWeek(mula).catch(() => null) : null,
    ]);
    const classNameById = Object.fromEntries([...allowedClasses, ...kelasTamat].map((c) => [c.id, namaPaparKelas(c.name)]));
    const namaKelas = (r) => classNameById[r.classId] || r.classId;
    const rows = snap.docs
      .map((d) => d.data())
      .filter((r) => dates.includes(r.date) && (!classId || r.classId === classId))
      .sort((a, b) => namaKelas(a).localeCompare(namaKelas(b), "ms", { numeric: true }));
    const laporan = {
      mingguan,
      dates,
      rows,
      classNameById,
      classesList: classId ? allowedClasses.filter((c) => c.id === classId) : allowedClasses,
      cuti: roster?.cuti || [],
      teamId: roster?.teamId || null,
    };
    if (!rows.length) {
      resultsEl.innerHTML = `<p class="muted">Tiada rekod kehadiran untuk ${mingguan ? "minggu" : "tarikh"} ini.</p>`;
      return null;
    }
    resultsEl.innerHTML = mingguan ? jadualMingguanHtml(laporan) : jadualHarianHtml(laporan);
    return laporan;
  } catch (e) {
    resultsEl.innerHTML = `<p class="muted">Gagal menjana laporan: ${escapeHtml(e.message)}</p>`;
    return null;
  }
}

const peratus = (hadir, jumlah) => (jumlah ? Math.round((hadir / jumlah) * 100) : 0);
const jumlahkan = (rows, medan) => rows.reduce((s, r) => s + (r[medan] || 0), 0);

function jadualHarianHtml({ rows, classNameById, classesList }) {
  const hadir = jumlahkan(rows, "presentCount");
  const murid = jumlahkan(rows, "totalCount");
  return `
    <div style="overflow-x:auto;">
    <table>
      <thead>
        <tr><th>Kelas</th><th>Hadir</th><th>Jumlah</th><th>%</th></tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r) => `<tr>
              <td>${escapeHtml(classNameById[r.classId] || r.classId)}</td>
              <td>${r.presentCount}</td>
              <td>${r.totalCount}</td>
              <td>${peratus(r.presentCount, r.totalCount)}%</td>
            </tr>`
          )
          .join("")}
      </tbody>
      <tfoot>
        <tr style="font-weight:700;">
          <td>JUMLAH (${rows.length}/${classesList.length})</td>
          <td>${hadir}</td>
          <td>${murid}</td>
          <td>${peratus(hadir, murid)}%</td>
        </tr>
      </tfoot>
    </table>
    </div>`;
}

function jadualMingguanHtml(laporan) {
  const r = ringkasMingguan(laporan);
  const sel = (s) => `<td class="${s.jenis === "tiada" ? "lap-tiada" : s.jenis === "cuti" ? "muted" : ""}">${escapeHtml(s.teks)}</td>`;
  return `
    <div class="agih-wrap"><table class="lap-minggu">
      <thead><tr><th>Kelas</th>${laporan.dates.map((d, i) => `<th>${HARI_MINGGU[i].slice(0, 3)}<br>${ddmm(d)}</th>`).join("")}<th>%</th></tr></thead>
      <tbody>${r.kelas.map((k) => `<tr><td>${escapeHtml(k.nama)}</td>${k.hari.map(sel).join("")}<td>${k.peratus}</td></tr>`).join("")}</tbody>
      <tfoot>
        <tr><td>JUMLAH</td>${r.jumlah.hari.map(sel).join("")}<td>${r.jumlah.peratus}</td></tr>
        <tr><td>% HADIR</td>${r.jumlah.peratusHari.map((p) => `<td>${p}</td>`).join("")}<td></td></tr>
      </tfoot>
    </table></div>
    <p class="muted agih-note">Angka = hadir / jumlah murid. <span class="lap-tiada">Tanda - merah</span> = kehadiran belum direkod.</p>`;
}

$("#btn-run-report").addEventListener("click", janaLaporan);

// Cetak / PDF sentiasa membaca rekod terkini dahulu, jadi Jana Laporan tidak wajib ditekan.
async function eksportLaporan(cetak) {
  // Tetingkap cetak mesti dibuka terus dlm klik ini; jika dibuka selepas data dimuat, pelayar menyekatnya.
  const tetingkap = cetak ? window.open("", "_blank") : null;
  if (tetingkap) tetingkap.document.write('<title>Laporan Kehadiran</title><p style="font-family:sans-serif">Menyediakan laporan...</p>');
  const butang = [$("#btn-print-report"), $("#btn-pdf-report")];
  butang.forEach((b) => (b.disabled = true));
  try {
    const laporan = await janaLaporan();
    if (!laporan) {
      tetingkap?.close();
      return;
    }
    const opts = { rows: laporan.rows, classNameById: laporan.classNameById, classesList: laporan.classesList, tetingkap };
    if (laporan.mingguan) {
      const monday = laporan.dates[0];
      const w = semuaMinggu(weeksList).find((x) => x.mondayDate === monday);
      const { settings, teams } = await dataGiliran(tahunMinggu(w)).catch(() => ({ settings: null, teams: [] }));
      const giliran = giliranMinggu(settings, w.week);
      const team = teams.find((t) => t.id === (laporan.teamId || giliran?.teamId));
      opts.weekCode = kodMinggu(w);
      opts.dutyByDate = Object.fromEntries([...document.querySelectorAll(".guru-hari")].map((i) => [i.dataset.date, i.value.split(";").map((n) => n.replace(/\s+/g, " ").trim()).filter(Boolean)]));
      opts.mingguan = {
        dates: laporan.dates,
        ringkasan: ringkasMingguan(laporan),
        sertakanHarian: $("#report-harian").checked,
        ketua: team?.ketuaName || "",
        ...maklumatGiliran(settings, w.week, team),
      };
    } else {
      opts.weekCode = $("#pdf-week-code").value.trim();
      opts.dutyTeachers = getDutyTeachers().join("\n");
    }
    generateAttendancePdf(opts);
    if (cetak && !tetingkap) $("#report-status").textContent = "Pelayar menyekat tetingkap cetak, jadi PDF dimuat turun. Buka fail itu untuk mencetak.";
  } finally {
    butang.forEach((b) => (b.disabled = false));
  }
}
$("#btn-print-report").addEventListener("click", () => eksportLaporan(true));
$("#btn-pdf-report").addEventListener("click", () => eksportLaporan(false));

// ---------- 3K ----------
let threekClasses = [];

function classTahap(className) {
  const spaceIdx = className.indexOf(" ");
  return spaceIdx === -1 ? className : className.slice(0, spaceIdx);
}

function renderTingkatanOptions() {
  const sel = $("#threek-tingkatan");
  const values = [...new Set(allowedClasses.map((c) => classTahap(c.name)))].sort((a, b) =>
    a.localeCompare(b, "ms", { numeric: true })
  );
  sel.innerHTML =
    '<option value="">Pilih tingkatan...</option>' +
    values.map((t) => `<option value="${escapeHtml(t)}">Tingkatan ${escapeHtml(t)}</option>`).join("");
}

function initThreeKDefaults() {
  const mingguSelect = $("#threek-minggu");
  if (weeksList.length === 0) {
    mingguSelect.innerHTML = "";
    $("#threek-tingkatan").disabled = true;
    mingguSelect.disabled = true;
    $("#threek-empty-msg").hidden = false;
    return;
  }
  mingguSelect.innerHTML = weekOptionsHtml(weeksList, defaultWeek(weeksList));
  pasangPilihTahun(mingguSelect, weeksList);
  pasangPilihTahun($("#s3-minggu"), weeksList);
  $("#s3-minggu").innerHTML = mingguSelect.innerHTML;
  $("#s3-minggu").value = mingguSelect.value;
  $("#threek-tarikh").value = todayStr();
  $("#threek-guru").value = currentProfile?.name || currentUser?.displayName || "";
}

function applyThreeKParams() {
  const wantedTingkatan = params.get("tingkatan");
  const wantedMinggu = params.get("minggu");
  const tingkatanSelect = $("#threek-tingkatan");
  if (wantedTingkatan && [...tingkatanSelect.options].some((o) => o.value === wantedTingkatan)) {
    tingkatanSelect.value = wantedTingkatan;
  }
  const mingguSelect = $("#threek-minggu");
  if (wantedMinggu && [...mingguSelect.options].some((o) => o.value === wantedMinggu)) {
    mingguSelect.value = wantedMinggu;
  }
  $("#s3-minggu").value = mingguSelect.value;
  if (wantedTingkatan || wantedMinggu) {
    $('.tab-btn[data-tab="3k"]').click();
    showThreeKPane(wantedTingkatan ? "semakan" : "status");
    loadThreeK();
  }
}

$("#threek-tingkatan").addEventListener("change", loadThreeK);
$("#threek-minggu").addEventListener("change", () => {
  $("#s3-minggu").value = $("#threek-minggu").value; // minggu dikongsi dgn tab Status
  s3Data = null;
  loadThreeK();
});
$("#threek-tarikh").addEventListener("change", loadThreeK);

async function loadThreeK() {
  const tingkatan = $("#threek-tingkatan").value;
  const minggu = $("#threek-minggu").value;
  const tarikh = $("#threek-tarikh").value;
  const threekCard = $("#threek-card");
  const threekResults = $("#threek-results");
  const threekStatusLine = $("#threek-status-line");

  if (!tingkatan || !minggu || !tarikh) {
    threekCard.hidden = true;
    threekClasses = [];
    return;
  }
  if (threekPane === "status") {
    threekCard.hidden = true; // jadual markah hanya dlm tab Semakan
  }

  const tahun = Number(weekDateStr(weeksList, Number(minggu)).slice(0, 4));
  threekClasses = allowedClasses.filter((c) => classTahap(c.name) === tingkatan);

  threekCard.hidden = threekPane !== "semakan";
  threekStatusLine.textContent = "";

  if (threekClasses.length === 0) {
    threekResults.innerHTML = '<p class="muted">Tiada kelas didaftarkan dalam tingkatan ini.</p>';
    return;
  }

  const docId = `${tahun}_${minggu}_${tingkatan}`;
  const threekRef = doc(db, "threeK", docId);
  const threekSnap = await getDoc(threekRef);
  const existingScores = threekSnap.exists() ? threekSnap.data().scores || {} : {};
  // Rekod yang disimpan sebelum V1.50 memakai rubrik lama; rekod baharu memakai rubrik semasa.
  threekRubrik = rubrikRekod3k(threekSnap.exists() ? threekSnap.data() : null);

  if (threekSnap.exists()) {
    const savedAt = threekSnap.data().savedAt?.toDate?.();
    threekStatusLine.textContent = savedAt
      ? `Rekod sedia ada disimpan pada ${savedAt.toLocaleString("ms-MY")}.`
      : "Rekod sedia ada untuk minggu ini.";
    const savedGuru = threekSnap.data().guruBertugas;
    if (savedGuru) $("#threek-guru").value = savedGuru;
  } else {
    threekStatusLine.textContent = "Belum disimpan.";
    // Belum disimpan: guna guru 3K yang ditetapkan Ketua Guru Bertugas utk tingkatan ini.
    try {
      const rosterSnap = await getDoc(doc(db, "dutyRoster", rosterDocId(tahun, minggu)));
      const guru3k = rosterSnap.exists() ? rosterSnap.data().threeK?.[tingkatan] : null;
      if (guru3k) $("#threek-guru").value = guru3k;
    } catch {
      // abaikan
    }
  }

  renderThreeKTable(existingScores);
}

// Rubrik penuh (butiran, tahap dan anugerah bintang) sebagai blok yang boleh dibuka di atas jadual markah.
function rubrikPenuhHtml() {
  const items = threekItems();
  if (!items.some((i) => i.butiran)) return "";
  return `
    <details class="threek-panduan">
      <summary>Rubrik pemarkahan (${markahPenuh3k(threekRubrik)} markah)</summary>
      <ol>
        ${items
          .map(
            (item) => `
          <li>
            <strong>${escapeHtml(item.label)}</strong> <span class="threek-penuh">${item.markahPenuh} markah</span>
            <ul>${(item.butiran || []).map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
            <div class="threek-tahap">${(item.tahap || []).map(([nama, min, maks]) => `<span>${escapeHtml(nama)} <b>${min}-${maks}</b></span>`).join("")}</div>
          </li>`
          )
          .join("")}
      </ol>
      <div class="threek-tahap threek-anugerah">${ANUGERAH_3K.map(([bintang, min, maks]) => `<span>${"★".repeat(bintang)} <b>${min}-${maks}</b></span>`).join("")}</div>
      <p class="muted threek-rubrik">${escapeHtml(NOTA_ANUGERAH_3K)}</p>
    </details>`;
}

// Lukis jadual markah bagi rubrik semasa (threekRubrik). scores = markah sedia ada {classId: {item1.., jumlah}}.
function renderThreeKTable(scores) {
  const items = threekItems();
  const markahPenuhKeseluruhan = markahPenuh3k(threekRubrik);
  const kodKelas = kodRingkasKelas(threekClasses);
  const rubrikLama = threekRubrik !== RUBRIK_3K_SEMASA;

  $("#threek-results").innerHTML = `
    ${
      rubrikLama
        ? `<div class="threek-lama">Rekod ini dinilai dengan <strong>rubrik lama</strong> (${items.length} item, ${markahPenuhKeseluruhan} markah).
            <button type="button" class="btn btn-secondary" id="btn-threek-rubrik-baharu">Nilai semula dengan rubrik baharu</button></div>`
        : ""
    }
    ${rubrikPenuhHtml()}
    <div style="overflow-x:auto;">
    <table class="threek-table">
      <thead>
        <tr>
          <th>Item Semakan</th>
          ${threekClasses.map((c) => `<th class="threek-kelas" title="${escapeHtml(c.name)}">${escapeHtml(kodKelas.get(c.id))}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${items.map((item, idx) => {
          const itemNo = idx + 1;
          return `
          <tr>
            <td>
              <strong>${itemNo}. ${escapeHtml(item.label)}</strong>
              <div class="muted threek-rubrik">Markah penuh: ${item.markahPenuh}</div>
            </td>
            ${threekClasses
              .map((c, colIdx) => {
                // Markah di luar julat (cth. rekod rosak) dihadkan kpd 0..markah penuh item.
                const value = Math.min(item.markahPenuh, Math.max(0, Number(scores[c.id]?.[`item${itemNo}`]) || 0));
                return `<td><button type="button" class="threek-score" data-col="${colIdx}" data-item="${itemNo}" value="${value}" aria-label="${escapeHtml(c.name)}, item ${itemNo}">${value}</button></td>`;
              })
              .join("")}
          </tr>`;
        }).join("")}
      </tbody>
      <tfoot>
        <tr>
          <td><strong>JUMLAH (${markahPenuhKeseluruhan})</strong></td>
          ${threekClasses.map((c, colIdx) => `<td class="threek-jumlah" data-col="${colIdx}">0</td>`).join("")}
        </tr>
      </tfoot>
    </table>
    </div>`;

  threekClasses.forEach((c, colIdx) => updateThreeKJumlah(colIdx));
  sediaFonPdf(); // fon Laporan 3K dimuat sekarang supaya butang PDF menjana serta-merta
}

// Rekod rubrik lama: guru boleh menilai semula minggu itu dgn rubrik baharu. Markah lama hanya diganti apabila Simpan ditekan.
$("#threek-results").addEventListener("click", (e) => {
  if (!e.target.closest("#btn-threek-rubrik-baharu")) return;
  if (!confirm("Nilai semula minggu ini dengan rubrik baharu?\n\nJadual markah dikosongkan. Markah lama hanya diganti apabila anda menekan Simpan.")) return;
  tutupPapan();
  threekRubrik = RUBRIK_3K_SEMASA;
  renderThreeKTable({});
  $("#threek-status-line").textContent = "Rubrik baharu dipilih. Markah lama diganti apabila anda menekan Simpan.";
});

function updateThreeKJumlah(colIdx) {
  const selects = document.querySelectorAll(`.threek-score[data-col="${colIdx}"]`);
  const total = [...selects].reduce((s, sel) => s + Number(sel.value), 0);
  const cell = document.querySelector(`.threek-jumlah[data-col="${colIdx}"]`);
  if (cell) cell.textContent = total;
}

function collectThreeKScores() {
  const scores = {};
  threekClasses.forEach((c, colIdx) => {
    const itemScores = {};
    let jumlah = 0;
    threekItems().forEach((item, idx) => {
      const itemNo = idx + 1;
      const sel = document.querySelector(`.threek-score[data-col="${colIdx}"][data-item="${itemNo}"]`);
      const value = Number(sel?.value || 0);
      itemScores[`item${itemNo}`] = value;
      jumlah += value;
    });
    itemScores.jumlah = jumlah;
    scores[c.id] = itemScores;
  });
  return scores;
}

$("#btn-threek-save").addEventListener("click", async () => {
  const tingkatan = $("#threek-tingkatan").value;
  const minggu = $("#threek-minggu").value;
  const tarikh = $("#threek-tarikh").value;
  const guruBertugas = $("#threek-guru").value.trim();
  if (!tingkatan || !minggu || !tarikh || threekClasses.length === 0) return;

  const tahun = Number(weekDateStr(weeksList, Number(minggu)).slice(0, 4));
  const scores = collectThreeKScores();

  const threekSaveBtn = $("#btn-threek-save");
  const threekSaveBtnLabel = $("#btn-threek-save-label");
  threekSaveBtn.disabled = true;
  threekSaveBtnLabel.textContent = "Menyimpan...";
  try {
    await setDoc(doc(db, "threeK", `${tahun}_${minggu}_${tingkatan}`), {
      tingkatan,
      minggu: Number(minggu),
      tahun,
      tarikhSemakan: tarikh,
      guruBertugas,
      rubrik: threekRubrik, // nombor rubrik (js/threek-rubrik.js) yang dipakai utk markah ini
      scores,
      savedBy: currentUser.uid,
      savedAt: serverTimestamp(),
    });
    $("#threek-status-line").textContent = "Berjaya disimpan.";
    s3Data = null; // status 3K perlu dimuat semula
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    threekSaveBtn.disabled = false;
    threekSaveBtnLabel.textContent = "Simpan";
  }
});

$("#btn-threek-pdf").addEventListener("click", () => {
  const tingkatan = $("#threek-tingkatan").value;
  const minggu = $("#threek-minggu").value;
  const tarikh = $("#threek-tarikh").value;
  if (!tingkatan || !minggu || !tarikh || threekClasses.length === 0) {
    alert("Sila pilih tingkatan dan pastikan jadual dimuatkan dahulu sebelum eksport PDF.");
    return;
  }

  generateThreeKPdf({
    tingkatan,
    minggu,
    tahun: Number(weekDateStr(weeksList, Number(minggu)).slice(0, 4)),
    tarikhSemakan: tarikh,
    guruBertugas: $("#threek-guru").value.trim(),
    classes: threekClasses,
    items: threekItems(),
    scoresByClassId: collectThreeKScores(),
  });
});

// ---------- KLINIK ----------
let allStudents = [];
let KLINIK_REASONS = ["Lain-lain"];
// Murid dipilih utk ditambah sekaligus: [{student, reason, other}]
let klinikPilihan = [];

const klinikDateInput = $("#klinik-date");
const klinikSearchInput = $("#klinik-search");
const klinikSearchResults = $("#klinik-search-results");
const klinikSelectedCard = $("#klinik-selected-card");
const klinikPilihList = $("#klinik-pilih-list");
const klinikAddBtn = $("#btn-klinik-add");
const klinikClearBtn = $("#btn-klinik-clear");
const klinikListEl = $("#klinik-list");
const klinikStatusLine = $("#klinik-status-line");

async function loadAllStudents() {
  const classNameById = Object.fromEntries(allowedClasses.map((c) => [c.id, c.name]));
  const idTamat = new Set(kelasTamat.map((c) => c.id));
  allStudents = (await loadStudentsCached()).filter((s) => !idTamat.has(s.classId)).map((s) => ({ ...s, className: classNameById[s.classId] || "" }));
}

async function loadKlinikReasons() {
  const snap = { docs: (await cachedQuery("klinikReasons", "klinikReasons", async () => snapToArray(await getDocs(query(collection(db, "klinikReasons"), orderBy("order")))))).map((r) => ({ id: r.id, data: () => r })) };
  const list = snap.docs.map((d) => d.data().text).filter(Boolean);
  if (list.length > 0) KLINIK_REASONS = list;
}

// Tab Klinik dimuat secara malas (senarai penuh murid hanya diperlukan utk carian Klinik).
let klinikReady = null;
function ensureKlinik() {
  if (!klinikReady) {
    klinikReady = (async () => {
      klinikSearchInput.placeholder = "Memuatkan senarai murid...";
      await Promise.all([loadAllStudents(), loadKlinikReasons()]);
      initKlinikDefaults();
      klinikSearchInput.placeholder = "Taip nama murid...";
    })();
  }
  return klinikReady;
}

document.querySelector('.tab-btn[data-tab="klinik"]').addEventListener("click", () => ensureKlinik());

function initKlinikDefaults() {
  klinikDateInput.value = todayStr();
  loadKlinikList();
}

klinikDateInput.addEventListener("change", loadKlinikList);



klinikSearchInput.addEventListener("input", async () => {
  await ensureKlinik();
  const qText = klinikSearchInput.value.trim().toLowerCase();
  if (!qText) {
    klinikSearchResults.hidden = true;
    klinikSearchResults.innerHTML = "";
    return;
  }

  const matches = allStudents.filter((s) => s.name.toLowerCase().includes(qText)).slice(0, 8);

  klinikSearchResults.innerHTML =
    matches.length === 0
      ? '<div class="search-result-row muted">Tiada murid sepadan.</div>'
      : matches
          .map(
            (s) => `
        <div class="search-result-row" data-id="${s.id}">
          <span class="search-result-name">${escapeHtml(s.name)}</span>
          <span class="search-result-class">${escapeHtml(s.className)}</span>
        </div>`
          )
          .join("");
  klinikSearchResults.hidden = false;

  klinikSearchResults.querySelectorAll(".search-result-row[data-id]").forEach((row) => {
    row.addEventListener("click", () => selectKlinikStudent(row.dataset.id));
  });
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".klinik-search-field")) {
    klinikSearchResults.hidden = true;
  }
});

function selectKlinikStudent(studentId) {
  const student = allStudents.find((s) => s.id === studentId);
  klinikSearchInput.value = "";
  klinikSearchResults.hidden = true;
  klinikSearchResults.innerHTML = "";
  klinikSearchInput.focus();
  if (!student) return;
  if (klinikPilihan.some((p) => p.student.id === studentId)) return; // sudah dlm senarai
  const sudah = lastKlinikDate === klinikDateInput.value && lastKlinikRows.some((r) => r.studentId === studentId);
  if (sudah && !confirm(`${student.name} sudah direkod ke klinik pada tarikh ini. Tambah sekali lagi?`)) return;
  // Sebab lalai = sebab murid terakhir dipilih (mudah bila ramai murid sakit sama).
  const last = klinikPilihan[klinikPilihan.length - 1];
  klinikPilihan.push({ student, reason: last ? last.reason : KLINIK_REASONS[0] || "", other: "" });
  renderPilihan();
}

function renderPilihan() {
  klinikSelectedCard.hidden = klinikPilihan.length === 0;
  $("#klinik-pilih-count").textContent = klinikPilihan.length;
  $("#btn-klinik-add-label").textContent = klinikPilihan.length > 1 ? `Tambah ${klinikPilihan.length} murid` : "Tambah";
  klinikPilihList.innerHTML = klinikPilihan
    .map(
      (p, i) => `
    <div class="klinik-pilih-row" data-i="${i}">
      <div class="klinik-pilih-top">
        <span><strong>${escapeHtml(p.student.name)}</strong> <span class="muted">${escapeHtml(p.student.className || "")}</span></span>
        <button type="button" class="klinik-pilih-del" title="Buang drpd senarai" aria-label="Buang">×</button>
      </div>
      <select class="klinik-pilih-reason">${KLINIK_REASONS.map((r) => `<option value="${escapeHtml(r)}" ${r === p.reason ? "selected" : ""}>${escapeHtml(r)}</option>`).join("")}</select>
      <input type="text" class="klinik-pilih-other" placeholder="Nyatakan sebab sakit..." value="${escapeHtml(p.other)}" ${p.reason === "Lain-lain" ? "" : "hidden"} />
    </div>`
    )
    .join("");
}

klinikPilihList.addEventListener("click", (e) => {
  if (!e.target.closest(".klinik-pilih-del")) return;
  klinikPilihan.splice(Number(e.target.closest(".klinik-pilih-row").dataset.i), 1);
  renderPilihan();
});
klinikPilihList.addEventListener("change", (e) => {
  const row = e.target.closest(".klinik-pilih-row");
  if (!row || !e.target.classList.contains("klinik-pilih-reason")) return;
  const p = klinikPilihan[Number(row.dataset.i)];
  p.reason = e.target.value;
  if (p.reason !== "Lain-lain") p.other = "";
  renderPilihan();
  if (p.reason === "Lain-lain") klinikPilihList.querySelector(`.klinik-pilih-row[data-i="${row.dataset.i}"] .klinik-pilih-other`)?.focus();
});
klinikPilihList.addEventListener("input", (e) => {
  if (!e.target.classList.contains("klinik-pilih-other")) return;
  klinikPilihan[Number(e.target.closest(".klinik-pilih-row").dataset.i)].other = e.target.value;
});

klinikClearBtn.addEventListener("click", () => {
  if (klinikPilihan.length > 1 && !confirm(`Kosongkan ${klinikPilihan.length} murid yang dipilih?`)) return;
  klinikPilihan = [];
  renderPilihan();
});

// ---- Sesi klinik (Pagi / Petang). Lalai ikut waktu semasa: < 12:00 Pagi, selepas itu Petang. ----
const SESI_LABEL = { PAGI: "Sesi Pagi", PETANG: "Sesi Petang" };
let klinikSesi = new Date().getHours() < 12 ? "PAGI" : "PETANG";

function renderSesi() {
  document.querySelectorAll("#klinik-sesi .seg-btn").forEach((b) => {
    const on = b.dataset.sesi === klinikSesi;
    b.classList.toggle("active", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
}
renderSesi();
document.querySelector("#klinik-sesi").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sesi]");
  if (!b) return;
  klinikSesi = b.dataset.sesi;
  renderSesi();
});

klinikAddBtn.addEventListener("click", async () => {
  if (!klinikPilihan.length) return;
  const date = klinikDateInput.value;
  if (!date) return;
  const kosong = klinikPilihan.find((p) => p.reason === "Lain-lain" && !p.other.trim());
  if (kosong) {
    alert(`Sila nyatakan sebab sakit untuk ${kosong.student.name}.`);
    return;
  }

  klinikAddBtn.disabled = true;
  try {
    // Satu batch utk semua murid dipilih (satu dokumen setiap murid, auto-ID).
    const batch = writeBatch(db);
    const addedByName = currentProfile?.name || currentUser.displayName || currentUser.email;
    klinikPilihan.forEach((p) =>
      batch.set(doc(collection(db, "klinik")), {
        date,
        studentId: p.student.id,
        name: p.student.name,
        classId: p.student.classId,
        className: p.student.className,
        reason: p.reason === "Lain-lain" ? p.other.trim() : p.reason,
        sesi: klinikSesi,
        addedBy: currentUser.uid,
        addedByName,
        createdAt: serverTimestamp(),
      })
    );
    await batch.commit();
    klinikPilihan = [];
    renderPilihan();
    await loadKlinikList();
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    klinikAddBtn.disabled = false;
  }
});


let lastKlinikRows = [];
let lastKlinikDate = null;

async function loadKlinikList() {
  const date = klinikDateInput.value;
  if (!date) return;

  klinikListEl.innerHTML = '<tr><td colspan="4" class="muted">Memuatkan...</td></tr>';

  const snap = await getDocs(query(collection(db, "klinik"), where("date", "==", date), orderBy("name")));
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  lastKlinikRows = rows;
  lastKlinikDate = date;

  const nPagi = rows.filter((r) => r.sesi === "PAGI").length;
  const nPetang = rows.filter((r) => r.sesi === "PETANG").length;
  klinikStatusLine.textContent = `${rows.length} murid direkod untuk tarikh ini (Pagi ${nPagi}, Petang ${nPetang}${rows.length - nPagi - nPetang ? `, tanpa sesi ${rows.length - nPagi - nPetang}` : ""}).`;

  if (rows.length === 0) {
    klinikListEl.innerHTML = '<tr><td colspan="4" class="muted">Tiada murid direkod untuk tarikh ini.</td></tr>';
    return;
  }

  // Kumpul ikut sesi: Pagi, Petang, kemudian rekod lama tanpa sesi.
  const kumpulan = [
    ["PAGI", rows.filter((r) => r.sesi === "PAGI")],
    ["PETANG", rows.filter((r) => r.sesi === "PETANG")],
    ["", rows.filter((r) => r.sesi !== "PAGI" && r.sesi !== "PETANG")],
  ].filter(([, l]) => l.length);
  klinikListEl.innerHTML = kumpulan
    .map(
      ([sesi, list]) =>
        `<tr class="sesi-head"><td colspan="4">${sesi ? SESI_LABEL[sesi] : "Tanpa sesi"} (${list.length})</td></tr>` +
        list
          .map(
            (r) => `
      <tr>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.className || "")}</td>
        <td>${escapeHtml(r.reason || "")}</td>
        <td><button class="btn btn-danger" data-id="${r.id}" data-name="${escapeHtml(r.name)}">Padam</button></td>
      </tr>`
          )
          .join("")
    )
    .join("");

  klinikListEl.querySelectorAll("button[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm(`Padam rekod klinik untuk "${btn.dataset.name}"?`)) return;
      await deleteDoc(doc(db, "klinik", btn.dataset.id));
      await loadKlinikList();
    });
  });
}

$("#btn-klinik-pdf").addEventListener("click", async () => {
  const weeks = await loadWeeks();
  const guruBertugas = currentProfile?.name || currentUser?.displayName || currentUser?.email || "";
  generateKlinikPdf({
    date: lastKlinikDate,
    rows: lastKlinikRows,
    weekCode: weekCodeForDate(weeks, lastKlinikDate),
    guruBertugas,
  });
});

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

// ---------- ANALISA (tugasan guru bertugas pengguna yang log masuk) ----------
// Guru dikenal pasti ikut rekod Senarai Guru (emailRoles → staff), jadi akaun kusess & DELIMA
// nampak analisa yang sama. Fallback: nama profil (dinormalkan).
let analisaMe = null; // {name, staffId}
let lastAnalisaSaya = null;
let analisaLoaded = false;

async function resolveMe() {
  if (analisaMe) return analisaMe;
  let staffId = null;
  let name = normName(currentProfile?.name || currentUser?.displayName || "");
  try {
    const er = await getDoc(doc(db, "emailRoles", (currentUser.email || "").toLowerCase()));
    if (er.exists()) {
      staffId = er.data().staffId || null;
      const st = staffId ? await getDoc(doc(db, "staff", staffId)) : null;
      name = st?.exists() ? st.data().name : er.data().name || name;
    }
  } catch {
    // abaikan
  }
  analisaMe = { name, staffId };
  return analisaMe;
}

function initAnalisaYears() {
  const years = new Set(senaraiTahun(weeksList));
  const thisYear = weeksList.tahun || new Date().getFullYear();
  years.add(thisYear);
  $("#analisa-year").innerHTML = [...years]
    .sort()
    .map((y) => `<option value="${y}" ${y === thisYear ? "selected" : ""}>${y}</option>`)
    .join("");
}

function fmtDdMmYy(dateStr) {
  const [y, m, d] = (dateStr || "").split("-");
  return d ? `${d}/${m}/${y}` : "";
}

const labelTugas = (t) => (t === TASK_PR ? "Ucapan Perhimpunan Rasmi" : t === TASK_3K ? "Pengisian Markah 3K" : t);

async function renderAnalisa() {
  const el = $("#analisa-result");
  el.innerHTML = '<div class="card"><p class="muted">Memuatkan...</p></div>';
  const me = await resolveMe();
  const tahun = Number($("#analisa-year").value);
  $("#analisa-me").textContent = `${me.name}${me.staffId ? "" : " (tiada dalam Senarai Guru — dipadankan ikut nama profil)"}`;
  const [snap, teamsSnap, settings] = await Promise.all([
    rostersYear(tahun).then((rows) => ({ docs: rows.map((r) => ({ id: r.id, data: () => r })) })),
    getDocs(query(collection(db, "dutyTeams"), where("tahun", "==", tahun))),
    loadDutySettings(tahun),
  ]);
  const rosters = snap.docs.map((d) => d.data()).sort((a, b) => (a.mondayDate < b.mondayDate ? -1 : 1));
  const mine = rosters.filter((r) => rosterTasks(r).has(me.name));
  if (!mine.length) {
    lastAnalisaSaya = null;
    el.innerHTML = '<div class="card"><p class="muted">Tiada tugasan guru bertugas untuk anda dalam jadual tahun ini.</p></div>';
    return;
  }

  // Minggu ini & akan datang.
  const today = todayStr();
  const thisMonday = addDays(today, -((new Date(today + "T00:00:00").getDay() + 6) % 7));
  const upcoming = mine.filter((r) => r.mondayDate >= thisMonday);
  const akanDatang = upcoming.map((r) => {
    const butiran = [];
    HARI_MINGGU.forEach((hari, i) => {
      const date = addDays(r.mondayDate, i);
      const tasks = (r.days?.[date] || []).filter((e) => e.guru === me.name).map((e) => e.tugasan);
      if (tasks.length) butiran.push(`${hari} ${fmtDdMmYy(date)}: ${tasks.join(", ")}`);
      else if ((r.tidakHadir?.[date] || []).includes(me.name)) butiran.push(`${hari} ${fmtDdMmYy(date)}: tidak dapat bertugas`);
    });
    const tk = Object.entries(r.threeK || {}).filter(([, g]) => g === me.name).map(([t]) => t.replace(/^T/i, ""));
    if (tk.length) butiran.push(`3K: Tingkatan ${tk.join(", ")}`);
    if (uprRoster(r)?.guru === me.name) butiran.push(`Ucapan Perhimpunan Rasmi: Isnin ${fmtDdMmYy(r.perhimpunanRasmi.date)}`);
    return { minggu: r.minggu, tarikh: `${fmtDdMmYy(r.mondayDate)} - ${fmtDdMmYy(addDays(r.mondayDate, 4))}`, butiran };
  });
  const upcomingHtml = upcoming.length
    ? upcoming
        .map((r) => {
          const items = [];
          HARI_MINGGU.forEach((hari, i) => {
            const date = addDays(r.mondayDate, i);
            const tasks = (r.days?.[date] || []).filter((e) => e.guru === me.name).map((e) => e.tugasan);
            if (tasks.length) items.push(`<li><strong>${hari}</strong> ${fmtDdMmYy(date)} — ${escapeHtml(tasks.join(", "))}</li>`);
            else if ((r.tidakHadir?.[date] || []).includes(me.name)) items.push(`<li class="muted"><strong>${hari}</strong> ${fmtDdMmYy(date)} — ditanda tidak dapat bertugas</li>`);
          });
          const tk = Object.entries(r.threeK || {}).filter(([, g]) => g === me.name).map(([t]) => t);
          if (tk.length) items.push(`<li><strong>3K</strong> — Tingkatan ${escapeHtml(tk.map((t) => t.replace(/^T/i, "")).join(", "))} (sekali seminggu)</li>`);
          if (uprRoster(r)?.guru === me.name) items.push(`<li><strong>Ucapan Perhimpunan Rasmi</strong> — Isnin ${fmtDdMmYy(r.perhimpunanRasmi.date)}</li>`);
          return `<div class="upcoming-week"><div class="upcoming-head">Minggu ${r.minggu} <span class="duty-date">${fmtDdMmYy(r.mondayDate)} – ${fmtDdMmYy(addDays(r.mondayDate, 4))}</span></div><ul>${items.join("")}</ul></div>`;
        })
        .join("")
    : '<p class="muted">Tiada jadual bertugas akan datang yang sudah disusun.</p>';

  // Statistik keseluruhan & ulangan.
  const h = buildHistory(rosters, "9999-12-31");
  const myCum = h.cum.get(me.name) || new Map();
  let ulangan = 0;
  let prev = null;
  const sejarahPdf = [];
  const historyRows = mine.map((r) => {
    const list = rosterTasks(r).get(me.name) || [];
    const set = new Set(list);
    const rep = prev ? [...set].filter((t) => prev.has(t)) : [];
    ulangan += rep.length;
    prev = set;
    const counts = {};
    list.forEach((t) => (counts[t] = (counts[t] || 0) + 1));
    const txt = Object.entries(counts).map(([t, c]) => `${labelTugas(t)}${c > 1 ? ` ×${c}` : ""}`).join(", ");
    sejarahPdf.push({ minggu: r.minggu, tarikh: fmtDdMmYy(r.mondayDate), tugasan: txt.replace(/×/g, "x"), ulang: rep.map(labelTugas).join(", ") });
    return `<li><strong>M${r.minggu}</strong> <span class="muted">${fmtDdMmYy(r.mondayDate)}</span><br>${escapeHtml(txt)}${rep.length ? ` <span class="ulang-tag">↻ sama minggu lepas: ${escapeHtml(rep.map(labelTugas).join(", "))}</span>` : ""}</li>`;
  });

  // Perbandingan dgn ahli kumpulan (jika ada).
  const team = me.staffId ? teamsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).find((t) => (t.members || []).includes(me.staffId)) : null;
  let peers = [];
  if (team) {
    const teamRosters = rosters.filter((r) => r.teamId === team.id);
    const names = new Set();
    (teamRosters.length ? teamRosters : mine).forEach((r) => rosterTasks(r).forEach((_, n) => names.add(n)));
    peers = [...names];
  }
  const tasks = [...settings.tugasan, TASK_3K, ...(rosters.some(uprRoster) ? [TASK_PR] : [])];
  const avg = (t) => (peers.length ? peers.reduce((s, n) => s + (h.cum.get(n)?.get(t) || 0), 0) / peers.length : null);
  const rows = tasks
    .map((t) => {
      const v = myCum.get(t) || 0;
      const a = avg(t);
      const diff = a === null ? "" : v - a >= 1 ? '<span class="lebih">lebih</span>' : a - v >= 1 ? '<span class="kurang">kurang</span>' : '<span class="sama">seimbang</span>';
      return `<tr><td>${escapeHtml(labelTugas(t))}</td><td class="center"><strong>${v}</strong></td>${a === null ? "" : `<td class="center">${a.toFixed(1)}</td><td class="center">${diff}</td>`}</tr>`;
    })
    .join("");
  const totalAvg = peers.length ? peers.reduce((s, n) => s + (h.total.get(n) || 0), 0) / peers.length : null;
  lastAnalisaSaya = {
    tahun,
    nama: me.name,
    kumpulan: team?.name || "",
    mingguBertugas: mine.length,
    jumlah: h.total.get(me.name) || 0,
    purataJumlah: totalAvg === null ? null : totalAvg.toFixed(1),
    ulangan,
    tugas: tasks.map((t) => {
      const v = myCum.get(t) || 0;
      const a = avg(t);
      return { label: labelTugas(t), saya: v, purata: a, status: a === null ? "" : v - a >= 1 ? "LEBIH" : a - v >= 1 ? "KURANG" : "SEIMBANG" };
    }),
    akanDatang,
    sejarah: sejarahPdf.slice().reverse(),
  };

  el.innerHTML = `
    <div class="card">
      <button class="btn btn-secondary btn-block" id="btn-analisa-pdf" type="button">${icon("file-pdf")} PDF Analisa Saya</button>
    </div>
    <div class="card">
      <h3>${icon("calendar")} Minggu Ini &amp; Akan Datang</h3>
      ${upcomingHtml}
    </div>
    <div class="card">
      <div class="analisa-stats">
        <div><b>${mine.length}</b><span>minggu bertugas</span></div>
        <div><b>${h.total.get(me.name) || 0}</b><span>jumlah tugas${totalAvg !== null ? ` (purata kumpulan ${totalAvg.toFixed(1)})` : ""}</span></div>
        <div class="${ulangan ? "" : "ok"}"><b>${ulangan}</b><span>tugas sama minggu berturut-turut</span></div>
      </div>
      <div class="agih-wrap"><table class="analisa-me-table">
        <thead><tr><th>Tugasan</th><th class="center">Saya</th>${peers.length ? `<th class="center" title="Purata ahli ${escapeHtml(team.name || "kumpulan")}">Purata</th><th class="center">Status</th>` : ""}</tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <p class="muted agih-note">Dikira drpd semua jadual guru bertugas ${tahun} yang telah disimpan (termasuk minggu akan datang yang sudah disusun).</p>
    </div>
    <div class="card">
      <h3>${icon("notes")} Sejarah Tugasan</h3>
      <ul class="analisa-history">${historyRows.reverse().join("")}</ul>
    </div>`;
}

document.querySelector('.tab-btn[data-tab="analisa"]').addEventListener("click", () => {
  if (!analisaLoaded) {
    analisaLoaded = true;
    initAnalisaYears();
  }
  renderAnalisa();
});
$("#analisa-year").addEventListener("change", renderAnalisa);
$("#analisa-result").addEventListener("click", (e) => {
  if (e.target.closest("#btn-analisa-pdf") && lastAnalisaSaya) generateAnalisaGuruPdf(lastAnalisaSaya);
});

// ---------- TAB JADUAL (jadual guru bertugas minggu itu — baca sahaja + PDF) ----------
let jadualReady = false;
let jadualRoster = null;

function initJadualTab() {
  const sel = $("#jadual-week");
  if (!weeksList.length) {
    sel.disabled = true;
    $("#jadual-status").textContent = "Tiada senarai minggu disediakan.";
    return;
  }
  const w = weekForDate(weeksList, todayStr());
  sel.innerHTML = weekOptionsHtml(weeksList, w && tahunMinggu(w) === weeksList.tahun ? w.week : defaultWeek(weeksList));
  pasangPilihTahun(sel, weeksList);
}

// Giliran kumpulan (Admin → Minggu → Sediakan tahun baharu): kumpulan bertugas minggu dipilih + jadual giliran setahun.
const giliranCache = new Map(); // tahun -> Promise<{settings, teams, staff}>
function dataGiliran(tahun) {
  if (!giliranCache.has(tahun)) {
    const p = Promise.all([loadDutySettings(tahun), loadDutyTeams(tahun), loadStaff()]).then(([settings, teams, staff]) => ({ settings, teams, staff }));
    p.catch(() => giliranCache.delete(tahun));
    giliranCache.set(tahun, p);
  }
  return giliranCache.get(tahun);
}

async function giliranHtml(w, me, denganAhli) {
  const { settings, teams, staff } = await dataGiliran(tahunMinggu(w));
  if (!(settings.giliran || []).length) return "";
  const nama = new Map(staff.map((s) => [s.id, s.name]));
  const kumpulanSaya = new Set(teams.filter((t) => t.members.includes(me.staffId)).map((t) => t.id));
  const g = giliranMinggu(settings, w.week);
  const team = g && teams.find((t) => t.id === g.teamId);
  const ahli = (team?.members || []).filter((id) => nama.has(id));
  const semasa = !g || !denganAhli ? "" : `
    <div class="card card-compact" id="giliran-minggu">
      <h3>${icon("users-group")} Kumpulan bertugas minggu ini</h3>
      <p><strong>${escapeHtml(teksGiliran(g))}</strong></p>
      ${ahli.length ? `<ul class="duty-today duty-compact">${ahli.map((id) => `<li class="${id === me.staffId ? "is-me" : ""}"><span class="duty-name">${escapeHtml(nama.get(id))}</span>${id === team.ownerKey ? '<span class="duty-task">Ketua</span>' : ""}</li>`).join("")}</ul>` : ""}
      ${g.cuti ? "" : '<p class="muted">Tugasan harian belum disusun oleh Ketua Guru Bertugas.</p>'}
    </div>`;
  const saya = settings.giliran.filter((x) => kumpulanSaya.has(x.teamId));
  return `${semasa}
    <details class="card card-compact giliran-tahun" id="giliran-tahun">
      <summary><strong>Giliran kumpulan ${tahunMinggu(w)}</strong>${saya.length ? ` <span class="muted">· giliran anda: ${saya.map((x) => `M${x.minggu}`).join(", ")}</span>` : ""}</summary>
      <div class="agih-wrap"><table class="analisa-me-table"><thead><tr><th>Minggu</th><th>Tarikh</th><th>Kumpulan</th></tr></thead><tbody>${settings.giliran
        .map((x) => `<tr class="${kumpulanSaya.has(x.teamId) ? "giliran-saya" : ""}"><td>${x.minggu}</td><td>${fmtDdMmYy(x.mondayDate)} – ${fmtDdMmYy(addDays(x.mondayDate, 4))}</td><td>${escapeHtml(x.cuti ? teksGiliran(x) : x.kumpulan)}${x.pentadbir ? `<br><span class="muted">${escapeHtml(x.pentadbir)}</span>` : ""}</td></tr>`)
        .join("")}</tbody></table></div>
    </details>`;
}

async function renderJadual() {
  const el = $("#jadual-view");
  const status = $("#jadual-status");
  const minggu = Number($("#jadual-week").value);
  const w = weeksList.find((x) => x.week === minggu);
  if (!w) return;
  el.innerHTML = '<div class="card"><p class="muted">Memuatkan...</p></div>';
  const [roster, me] = await Promise.all([rosterForWeek(w.mondayDate), resolveMe().catch(() => ({ name: "" }))]);
  const giliran = await giliranHtml(w, me, !roster).catch(() => "");
  if (Number($("#jadual-week").value) !== minggu) return; // minggu sudah ditukar semasa memuat
  jadualRoster = roster;
  $("#btn-jadual-pdf").disabled = !roster;
  if (!roster) {
    status.textContent = "";
    el.innerHTML = giliran.includes('id="giliran-minggu"') ? giliran : `<div class="card"><p class="muted">Jadual minggu ini belum disediakan oleh Ketua Guru Bertugas.</p></div>${giliran}`;
    return;
  }
  const savedAt = roster.savedAt?.seconds ? new Date(roster.savedAt.seconds * 1000) : null;
  status.textContent = `Disusun${roster.savedByName ? ` oleh ${roster.savedByName}` : ""}${savedAt ? ` pada ${savedAt.toLocaleString("ms-MY")}` : ""}.`;
  const mine = (n) => n && n === me.name;
  const days = HARI_MINGGU.map((hari, i) => {
    const date = addDays(w.mondayDate, i);
    const entries = roster.days?.[date] || [];
    const cuti = (roster.cuti || []).includes(date);
    const off = roster.tidakHadir?.[date] || [];
    return `
      <div class="card card-compact jadual-day">
        <div class="duty-day-head"><h3>${icon("calendar")} ${hari}</h3><span class="duty-date">${fmtDdMmYy(date)}</span></div>
        ${
          cuti
            ? '<p class="muted">Cuti — tiada guru bertugas.</p>'
            : entries.length
              ? `<ul class="duty-today duty-compact">${entries
                  .map((e) => `<li class="${mine(e.guru) ? "is-me" : ""}"><span class="duty-name">${escapeHtml(e.guru)}</span><span class="duty-task">${escapeHtml(e.tugasan)}</span></li>`)
                  .join("")}</ul>`
              : '<p class="muted">Tiada guru bertugas.</p>'
        }
        ${off.length ? `<p class="muted jadual-off">Tidak dapat bertugas: ${escapeHtml(off.join(", "))}</p>` : ""}
      </div>`;
  }).join("");
  const tk = Object.entries(roster.threeK || {}).sort(([a], [b]) => a.localeCompare(b));
  const upr = uprRoster(roster)?.guru;
  el.innerHTML =
    days +
    `<div class="card card-compact">
      <h3>${icon("list-check")} Pengisian Markah 3K</h3>
      ${tk.length ? `<ul class="duty-today duty-compact">${tk.map(([t, g]) => `<li class="${mine(g) ? "is-me" : ""}"><span class="duty-name">${escapeHtml(g)}</span><span class="duty-task">Tingkatan ${escapeHtml(t.replace(/^T/i, ""))}</span></li>`).join("")}</ul>` : '<p class="muted">Belum ditetapkan.</p>'}
      ${upr ? `<h3 class="mt-16">${icon("microphone")} Ucapan Perhimpunan Rasmi</h3><ul class="duty-today duty-compact"><li class="${mine(upr) ? "is-me" : ""}"><span class="duty-name">${escapeHtml(upr)}</span><span class="duty-task">Isnin ${fmtDdMmYy(roster.perhimpunanRasmi.date)}</span></li></ul>` : ""}
    </div>` +
    giliran;
}

$("#btn-jadual-pdf").addEventListener("click", async () => {
  const r = jadualRoster;
  if (!r) return;
  const tahun = Number(r.mondayDate.slice(0, 4));
  const [{ settings, teams }, rosters] = await Promise.all([dataGiliran(tahun), rostersYear(tahun)]);
  const ucapanRasmi = rosters
    .filter((x) => uprRoster(x) && (!r.teamId || x.teamId === r.teamId))
    .map((x) => ({ date: x.perhimpunanRasmi.date, guru: x.perhimpunanRasmi.guru }))
    .sort((a, b) => ((a.date || "") < (b.date || "") ? -1 : 1));
  generateDutyRosterPdf({
    tahun,
    minggu: r.minggu,
    weekCode: kodMinggu({ week: r.minggu, mondayDate: r.mondayDate }),
    ...maklumatGiliran(settings, r.minggu, teams.find((t) => t.id === r.teamId)),
    days: HARI_MINGGU.map((hari, i) => {
      const date = addDays(r.mondayDate, i);
      return { hari, date, entries: r.days?.[date] || [], cuti: (r.cuti || []).includes(date) };
    }),
    threeK: Object.entries(r.threeK || {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([t, g]) => ({ tingkatan: t.replace(/^T/i, ""), guru: g })),
    ucapanRasmi,
    ucapanSemasa: uprRoster(r)?.date || "",
    catatan: settings.catatan,
    notaKaki: settings.notaKaki,
  });
});

$("#jadual-week").addEventListener("change", renderJadual);
document.querySelector('.tab-btn[data-tab="jadual"]').addEventListener("click", () => {
  if (!jadualReady) {
    jadualReady = true;
    initJadualTab();
  }
  renderJadual();
});

// ---------- Peringatan WhatsApp (kelas belum kemas kini kehadiran) ----------
let waState = null; // {date, classes, updatedIds}

async function updateWaButton(state) {
  waState = state;
  const btn = $("#btn-wa");
  const label = $("#btn-wa-label");
  const pending = state.classes.filter((c) => !state.updatedIds.has(c.id)).length;
  btn.disabled = pending === 0 || state.classes.length === 0;
  label.textContent = state.classes.length === 0 ? "Peringatan WhatsApp" : pending ? `Peringatan WhatsApp (${pending} kelas belum)` : "Semua kelas sudah dikemas kini ✓";
  renderTgkt();
}

$("#btn-wa").addEventListener("click", async () => {
  if (!waState) return;
  const template = await loadWaTemplate();
  const { text } = buildWaMessage(template, waState);
  openWhatsApp(text);
});

// ---------- Status kehadiran satu tingkatan → WhatsApp ----------
// Guna data yg sama dgn senarai kelas (satu pertanyaan attendance ikut tarikh) — tiada bacaan tambahan.
let tgktPilih = "";
let tgktTemplate = null; // dimuat sekali bila panel dibuka

function senaraiTahap() {
  return [...new Set(allowedClasses.map((c) => c.name.split(" ")[0] || c.name))].sort((a, b) => a.localeCompare(b, "ms", { numeric: true }));
}

function renderTgkt() {
  if (!waState || $("#tgkt-panel").hidden) return;
  const tahapList = senaraiTahap();
  if (!tahapList.includes(tgktPilih)) {
    const sel = allowedClasses.find((c) => c.id === classSelect.value);
    tgktPilih = sel ? sel.name.split(" ")[0] : tahapList[0] || "";
  }
  $("#tgkt-pilih").innerHTML = tahapList
    .map((t) => `<button type="button" class="seg-btn ${t === tgktPilih ? "active" : ""}" data-t="${escapeHtml(t)}" role="radio">${escapeHtml(t)}</button>`)
    .join("");
  if (!tgktPilih) {
    $("#tgkt-preview").textContent = "Tiada kelas.";
    return;
  }
  const r = buildStatusTingkatan({ tahap: tgktPilih, date: waState.date, classes: allowedClasses, attByClassId: waState.attByClassId, ringkas: $("#tgkt-ringkas").checked, template: tgktTemplate });
  $("#tgkt-preview").innerHTML = waPreviewHtml(r.text, escapeHtml);
  $("#tgkt-note").textContent = r.belum ? `${r.belum} daripada ${r.kelas} kelas belum dikemas kini — masih boleh dihantar.` : "";
}

$("#btn-tgkt-toggle").addEventListener("click", async () => {
  $("#tgkt-panel").hidden = !$("#tgkt-panel").hidden;
  if (!tgktTemplate) tgktTemplate = await loadWaTemplateTingkatan().catch(() => null);
  renderTgkt();
});
$("#tgkt-pilih").addEventListener("click", (e) => {
  const b = e.target.closest(".seg-btn");
  if (!b) return;
  tgktPilih = b.dataset.t;
  renderTgkt();
});
$("#tgkt-ringkas").addEventListener("change", renderTgkt);
$("#btn-tgkt-hantar").addEventListener("click", () => {
  if (!waState || !tgktPilih) return;
  openWhatsApp(buildStatusTingkatan({ tahap: tgktPilih, date: waState.date, classes: allowedClasses, attByClassId: waState.attByClassId, ringkas: $("#tgkt-ringkas").checked, template: tgktTemplate }).text);
});

// ---------- 3K: tab Status (dibuka dahulu) | Semakan ----------
// Status satu minggu: setiap tingkatan — sudah/separuh/belum dinilai, guru, markah & bintang setiap kelas.
// Bacaan: 1 dokumen threeK setiap tingkatan + 1 dutyRoster (guru 3K dijadualkan), hanya bila tab dibuka.
let threekPane = "status";
let s3Data = null; // {minggu, tahun, rows: [{tahap, classes, doc, status, guru3k, mine}]}
let s3Pilih = "";

function showThreeKPane(name) {
  threekPane = name;
  document.querySelectorAll("#threek-seg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.pane === name));
  $("#threek-pane-status").hidden = name !== "status";
  $("#threek-pane-semakan").hidden = name !== "semakan";
  $("#threek-card").hidden = name !== "semakan" || !$("#threek-tingkatan").value || threekClasses.length === 0;
  if (name === "status") loadStatus3k();
}

document.querySelectorAll("#threek-seg .seg-btn").forEach((b) => b.addEventListener("click", () => showThreeKPane(b.dataset.pane)));
document.querySelector('.tab-btn[data-tab="3k"]').addEventListener("click", () => {
  if (threekPane === "status") loadStatus3k();
});

$("#s3-minggu").addEventListener("change", () => {
  $("#threek-minggu").value = $("#s3-minggu").value;
  s3Data = null;
  loadStatus3k();
  loadThreeK();
});

function tarikhPendek(s) {
  const [y, m, d] = (s || "").split("-");
  return y ? `${d}/${m}/${y}` : "-";
}

async function loadStatus3k() {
  const minggu = Number($("#s3-minggu").value);
  if (!minggu || !weeksList.length) return;
  if (s3Data && s3Data.minggu === minggu) return renderStatus3k();
  const tahun = Number(weekDateStr(weeksList, minggu).slice(0, 4));
  $("#s3-detail").innerHTML = '<p class="muted">Memuatkan...</p>';
  const tahapList = [...new Set(allowedClasses.map((c) => classTahap(c.name)))].sort((a, b) => a.localeCompare(b, "ms", { numeric: true }));
  try {
    const [rosterSnap, me, ...snaps] = await Promise.all([
      getDoc(doc(db, "dutyRoster", rosterDocId(tahun, minggu))).catch(() => null),
      resolveMe(),
      ...tahapList.map((t) => getDoc(doc(db, "threeK", `${tahun}_${minggu}_${t}`))),
    ]);
    const jadual3k = rosterSnap?.exists() ? rosterSnap.data().threeK || {} : {};
    const rows = tahapList.map((tahap, i) => {
      const d = snaps[i].exists() ? snaps[i].data() : null;
      const scores = d?.scores || {};
      const classes = allowedClasses
        .filter((c) => classTahap(c.name) === tahap)
        .map((c) => ({ ...c, jumlah: Number(scores[c.id]?.jumlah) || 0 }));
      const siap = classes.filter((c) => c.jumlah > 0).length;
      const status = classes.length && siap === classes.length ? "ok" : siap ? "part" : "no";
      const guru3k = jadual3k[tahap] || "";
      return { tahap, classes, doc: d, siap, status, guru3k, mine: !!guru3k && normName(guru3k) === normName(me.name) };
    });
    s3Data = { minggu, tahun, rows };
    if (!rows.some((r) => r.tahap === s3Pilih)) s3Pilih = (rows.find((r) => r.mine) || rows.find((r) => r.status !== "ok") || rows[0])?.tahap || "";
  } catch (e) {
    $("#s3-detail").innerHTML = `<p class="muted">Gagal memuatkan status: ${escapeHtml(e.message)}</p>`;
    return;
  }
  renderStatus3k();
}

function renderStatus3k() {
  const { rows } = s3Data;
  if (!rows.length) {
    $("#s3-sum").innerHTML = "";
    $("#s3-tabs").innerHTML = "";
    $("#s3-detail").innerHTML = '<p class="muted">Tiada kelas didaftarkan.</p>';
    return;
  }
  const ok = rows.filter((r) => r.status === "ok").length;
  $("#s3-sum").innerHTML = `<div class="s3-bar"><i style="width:${Math.round((ok / rows.length) * 100)}%"></i></div><span>${ok} / ${rows.length} tingkatan dinilai</span>`;
  $("#s3-tabs").innerHTML = rows
    .map((r) => `<button type="button" class="seg-btn s3-${r.status} ${r.tahap === s3Pilih ? "active" : ""}" data-t="${escapeHtml(r.tahap)}" role="tab">${escapeHtml(r.tahap)}<i></i></button>`)
    .join("");
  const r = rows.find((x) => x.tahap === s3Pilih) || rows[0];
  const label = /^T\d+$/i.test(r.tahap) ? `TINGKATAN ${r.tahap.slice(1)}` : r.tahap.toUpperCase();
  const stLabel = r.status === "ok" ? "✓ SUDAH DINILAI" : r.status === "part" ? `SEPARUH (${r.siap}/${r.classes.length} KELAS)` : "BELUM DINILAI";
  // Bintang dikira drpd peratus markah penuh rubrik rekod itu (rekod sebelum V1.50: 65 markah).
  const rubrikRekod = rubrikRekod3k(r.doc);
  const penuh = markahPenuh3k(rubrikRekod);
  const rubrikLama = !!r.doc && rubrikRekod !== RUBRIK_3K_SEMASA;
  const meta = r.doc
    ? `${escapeHtml(tarikhPendek(r.doc.tarikhSemakan))} · ${escapeHtml(r.doc.guruBertugas || "-")}${rubrikLama ? ` · rubrik lama (${penuh} markah)` : ""}`
    : r.guru3k
      ? `Guru dijadualkan: ${escapeHtml(r.guru3k)}`
      : "Guru 3K belum dijadualkan oleh Ketua Guru Bertugas.";
  const cls = r.classes
    .map((c) => {
      const sub = c.name.includes(" ") ? c.name.slice(c.name.indexOf(" ") + 1) : c.name;
      if (!c.jumlah) return `<span class="zero">${escapeHtml(sub)} belum</span>`;
      const bintang = anugerahBintang(Math.round((c.jumlah / penuh) * 100));
      return `<span>${escapeHtml(sub)} <b>${c.jumlah}</b>${rubrikLama ? `/${penuh}` : ""} ${"★".repeat(bintang)}</span>`;
    })
    .join("");
  $("#s3-detail").innerHTML = `
    <div class="s3-row s3-${r.status}">
      <div class="s3-top"><span class="s3-t">${escapeHtml(label)}${r.mine ? ' <span class="s3-mine">TUGASAN ANDA</span>' : ""}</span><span class="s3-st">${stLabel}</span></div>
      <div class="s3-meta">${meta}</div>
      <div class="s3-cls">${cls || '<span class="muted">Tiada kelas.</span>'}</div>
      <button type="button" class="btn ${r.status === "ok" ? "btn-secondary" : "btn-primary"} btn-block mt-16" id="btn-s3-nilai">${
        r.status === "ok" ? "Lihat / Edit Markah" : `Nilai ${escapeHtml(label.charAt(0) + label.slice(1).toLowerCase())} Sekarang`
      }</button>
    </div>`;
}

$("#s3-tabs").addEventListener("click", (e) => {
  const b = e.target.closest(".seg-btn");
  if (!b || !s3Data) return;
  s3Pilih = b.dataset.t;
  renderStatus3k();
});

$("#s3-detail").addEventListener("click", (e) => {
  if (!e.target.closest("#btn-s3-nilai")) return;
  $("#threek-tingkatan").value = s3Pilih;
  $("#threek-minggu").value = $("#s3-minggu").value;
  showThreeKPane("semakan");
  loadThreeK();
  $("#threek-seg").scrollIntoView({ behavior: "smooth", block: "start" });
});

// "T1 Berlian" → "1B", "T4 Sains 1" → "4S1" (tajuk lajur jadual 3K — supaya muat tanpa tatal ke tepi).
// Jika kod bertindih dlm tingkatan yg sama, guna 3 huruf pertama (cth. "1Ber", "1Bes").
function kodRingkasKelas(classes) {
  const kod = (c, panjang) => {
    const [tahap, ...rest] = c.name.split(" ");
    const t = tahap.replace(/^T/i, "");
    if (!rest.length) return tahap;
    const sub = panjang
      ? rest.join("").slice(0, 3)
      : rest.map((w) => (/^\d+$/.test(w) ? w : w[0])).join("");
    return `${t}${sub.charAt(0).toUpperCase()}${sub.slice(1)}`;
  };
  const awal = classes.map((c) => kod(c, false));
  return new Map(classes.map((c, i) => [c.id, awal.filter((k) => k === awal[i]).length > 1 ? kod(c, true) : awal[i]]));
}

// ---------- 3K: papan nombor markah (ganti dropdown) ----------
// Tekan kotak markah → papan butang timbul dari bawah. Pilih nombor → markah diisi & terus ke ITEM seterusnya
// bagi kelas yang sama, kemudian item 1 kelas berikutnya.
// Item bermarkah besar (lebih 20, cth. 50) yang ada tahap: pilih TAHAP dahulu (Cemerlang, Baik, ...), kemudian
// markah dalam tahap itu, supaya butang kekal besar pada telefon. Item lain: semua nombor 0..markah penuh.
let mkCell = null;
let mkTahap = 0; // indeks tahap yang sedang dipaparkan (item bertahap sahaja)

const mkBertahap = (item) => !!item.tahap && item.markahPenuh > 20;

function lukisPapanNombor() {
  const item = threekItems()[Number(mkCell.dataset.item) - 1];
  const nilai = Number(mkCell.value);
  const bertahap = mkBertahap(item);
  const [, min, maks] = bertahap ? item.tahap[mkTahap] : ["", 0, item.markahPenuh];
  $("#mk-tahap").hidden = !item.tahap;
  $("#mk-tahap").innerHTML = (item.tahap || [])
    .map(([nama, a, b], i) =>
      bertahap
        ? `<button type="button" data-tahap="${i}" class="${i === mkTahap ? "sel" : ""}">${escapeHtml(nama)} <b>${a}-${b}</b></button>`
        : `<span>${escapeHtml(nama)} <b>${a}-${b}</b></span>`
    )
    .join("");
  $("#mk-grid").innerHTML = Array.from({ length: maks - min + 1 }, (_, i) => {
    const n = min + i;
    return `<button type="button" data-n="${n}" class="${n === nilai ? "sel" : n === item.markahPenuh ? "full" : ""}">${n}</button>`;
  }).join("");
}

function mkCells() {
  // Urutan pengisian: ikut kelas (lajur), kemudian item.
  return [...document.querySelectorAll("#threek-results .threek-score")].sort(
    (a, b) => a.dataset.col - b.dataset.col || a.dataset.item - b.dataset.item
  );
}

function bukaPapan(cell) {
  document.querySelectorAll(".threek-score.on").forEach((c) => c.classList.remove("on"));
  mkCell = cell;
  if (!cell) return tutupPapan();
  cell.classList.add("on");
  const item = threekItems()[Number(cell.dataset.item) - 1];
  const kelas = threekClasses[Number(cell.dataset.col)];
  const nilai = Number(cell.value);
  $("#mk-kelas").textContent = kelas?.name || ""; // nama penuh di papan
  $("#mk-item").textContent = `${cell.dataset.item}. ${item.label}`;
  $("#mk-butiran").textContent = (item.butiran || []).join(" · "); // perkara yang disemak bagi item ini
  $("#mk-butiran").hidden = !item.butiran;
  $("#mk-penuh").textContent = `Penuh ${item.markahPenuh}`;
  // Tahap yang dibuka dahulu: tahap markah sedia ada; belum dinilai (0) → tahap tertinggi.
  mkTahap = nilai > 0 ? Math.max(0, indeksTahap3k(item, nilai)) : 0;
  lukisPapanNombor();
  const cells = mkCells();
  $("#mk-prev").disabled = cells.indexOf(cell) <= 0;
  $("#mk-papan").hidden = false;
  document.body.classList.add("mk-buka");
  cell.scrollIntoView({ block: "nearest", inline: "nearest" });
  // Pastikan kotak tidak terlindung oleh papan.
  const r = cell.getBoundingClientRect();
  const atasPapan = window.innerHeight - $("#mk-sheet").offsetHeight - 12;
  if (r.bottom > atasPapan) window.scrollBy({ top: r.bottom - atasPapan, behavior: "smooth" });
}

function tutupPapan() {
  document.querySelectorAll(".threek-score.on").forEach((c) => c.classList.remove("on"));
  mkCell = null;
  $("#mk-papan").hidden = true;
  document.body.classList.remove("mk-buka");
}

$("#threek-results").addEventListener("click", (e) => {
  const cell = e.target.closest(".threek-score");
  if (cell) bukaPapan(cell);
});

$("#mk-grid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-n]");
  if (!b || !mkCell) return;
  mkCell.value = b.dataset.n;
  mkCell.textContent = b.dataset.n;
  updateThreeKJumlah(mkCell.dataset.col);
  const cells = mkCells();
  bukaPapan(cells[cells.indexOf(mkCell) + 1] || null); // item seterusnya; tutup selepas kotak terakhir
});

// Tukar tahap: hanya senarai nombor berubah; markah belum diisi.
$("#mk-tahap").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tahap]");
  if (!b || !mkCell) return;
  mkTahap = Number(b.dataset.tahap);
  lukisPapanNombor();
});

$("#mk-prev").addEventListener("click", () => {
  const cells = mkCells();
  const i = cells.indexOf(mkCell);
  if (i > 0) bukaPapan(cells[i - 1]);
});
$("#mk-tutup").addEventListener("click", tutupPapan);
$("#mk-latar").addEventListener("click", tutupPapan);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && mkCell) tutupPapan();
});
document.querySelectorAll(".tab-btn, #threek-seg .seg-btn").forEach((b) => b.addEventListener("click", tutupPapan));

// ---------- Kehadiran: carian nama murid ----------
// Taip sebahagian nama → senarai ditapis & disusun ikut padanan paling tepat:
// nama bermula dgn carian > perkataan bermula dgn carian > semua perkataan carian sepadan awalan
// perkataan nama (cth. "adam nau") > mengandungi carian. Enter = tandakan murid teratas tidak hadir.
// Baris yg disorok kekal dlm DOM, jadi tanda tidak hadir tetap disimpan.
function skorNama(nama, q) {
  const n = nama.toUpperCase();
  const pecah = (t) => t.split(/[\s'@.\-]+/).filter(Boolean);
  // Nama sendiri (sebelum BIN/BINTI/A/L/A/P) diutamakan berbanding nama bapa.
  const diri = n.split(/\s(?:BIN|BINTI|BINTE|BT|A\/L|A\/P)\s/)[0];
  const kataDiri = pecah(diri);
  const kata = pecah(n);
  const qk = q.split(/\s+/).filter(Boolean);
  if (n.startsWith(q)) return 100;
  if (kataDiri.some((k) => k.startsWith(q))) return 85;
  if (qk.length > 1 && qk.every((w) => kata.some((k) => k.startsWith(w)))) return 70;
  if (kata.some((k) => k.startsWith(q))) return 50;
  if (n.includes(q)) return 30;
  return 0;
}

function cariMurid() {
  const q = $("#murid-cari").value.replace(/\s+/g, " ").trim().toUpperCase();
  const rows = [...studentList.querySelectorAll(".student-row")];
  rows.forEach((r, i) => r.dataset.asal ??= String(i));
  $("#murid-cari-kosong").hidden = !q;
  if (!q) {
    rows.sort((a, b) => a.dataset.asal - b.dataset.asal).forEach((r) => {
      r.hidden = false;
      r.classList.remove("murid-tepat");
      studentList.appendChild(r);
    });
    $("#murid-cari-info").textContent = "";
    return;
  }
  const skor = rows.map((r) => ({ r, s: skorNama(r.dataset.name || "", q) }));
  skor.sort((a, b) => b.s - a.s || a.r.dataset.asal - b.r.dataset.asal);
  let jumpa = 0;
  skor.forEach(({ r, s }, i) => {
    r.hidden = s === 0;
    r.classList.toggle("murid-tepat", s > 0 && i === 0);
    if (s) jumpa++;
    studentList.appendChild(r);
  });
  $("#murid-cari-info").textContent = jumpa
    ? `${jumpa} padanan — tekan Enter untuk tandakan murid teratas (berbingkai) tidak hadir.`
    : "Tiada nama sepadan.";
}

$("#murid-cari").addEventListener("input", cariMurid);
$("#murid-cari").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const top = studentList.querySelector(".student-row.murid-tepat");
  if (!top) return;
  const chk = top.querySelector(".absent-check");
  if (!chk.checked) {
    chk.checked = true;
    chk.dispatchEvent(new Event("change"));
  }
  $("#murid-cari").value = "";
  cariMurid();
  top.scrollIntoView({ block: "center", behavior: "smooth" });
  top.classList.add("murid-kilat");
  setTimeout(() => top.classList.remove("murid-kilat"), 1200);
});
$("#murid-cari-kosong").addEventListener("click", () => {
  $("#murid-cari").value = "";
  cariMurid();
  $("#murid-cari").focus();
});
