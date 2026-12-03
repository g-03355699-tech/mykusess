import { db, ALLOWED_EMAIL_DOMAINS, AUTO_GURU_EMAIL_DOMAINS } from "./firebase-config.js";
import { loadStaff, normName, cleanEmail, higherRole, ROLE_LABELS, STAFF_ROLES, EXTRA_ROLES } from "./staff.js";
import { requireAdmin } from "./auth.js";
import "./rangka.js"; // kepala laman (log keluar) + bar tab sebaris
import { generateAttendancePdf } from "./report-pdf.js";
import { icon } from "./icons.js";
import { weekRangeLabel } from "./weeks.js";
import {
  collection,
  getDocs,
  getDoc,
  doc,
  addDoc as fsAddDoc,
  updateDoc as fsUpdateDoc,
  deleteDoc as fsDeleteDoc,
  query,
  where,
  orderBy,
  increment,
  writeBatch as fsWriteBatch,
  serverTimestamp,
  setDoc as fsSetDoc,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { bumpVersion, CACHED_COLLECTIONS } from "./cache.js";
import { DEFAULT_WA_TEMPLATE, WA_PLACEHOLDERS, buildWaMessage, openWhatsApp, DEFAULT_WA_TEMPLATE_TINGKATAN, WA_PLACEHOLDERS_TINGKATAN, buildStatusTingkatan, waPreviewHtml } from "./whatsapp.js";
import { DEFAULT_LOKASI } from "./kerosakan-data.js";
import { MENU_TABS, MENU_PAGE_LABELS, resolveMenu } from "./menu-tab.js";

// Pembungkus tulisan Firestore: selepas menulis ke koleksi yang dicache di pelayar guru
// (murid, kelas, minggu, sebab, staff, ...), naikkan versinya dlm meta/dataVersion supaya
// semua pelayar ambil data baharu. Gunakan fungsi ini (bukan fs*) utk semua tulisan di sini.
function cachedCol(ref) {
  const col = (ref?.path || "").split("/")[0];
  return CACHED_COLLECTIONS.has(col) ? col : null;
}
async function addDoc(colRef, data) {
  const r = await fsAddDoc(colRef, data);
  await bumpVersion(cachedCol(colRef));
  return r;
}
async function updateDoc(ref, data) {
  await fsUpdateDoc(ref, data);
  await bumpVersion(cachedCol(ref));
}
async function deleteDoc(ref) {
  await fsDeleteDoc(ref);
  await bumpVersion(cachedCol(ref));
}
function writeBatch(dbRef) {
  const b = fsWriteBatch(dbRef);
  const cols = new Set();
  const note = (ref) => cachedCol(ref) && cols.add(cachedCol(ref));
  return {
    set(ref, data, opts) {
      note(ref);
      opts ? b.set(ref, data, opts) : b.set(ref, data);
      return this;
    },
    update(ref, data) {
      note(ref);
      b.update(ref, data);
      return this;
    },
    delete(ref) {
      note(ref);
      b.delete(ref);
      return this;
    },
    async commit() {
      await b.commit();
      await bumpVersion(...cols);
    },
  };
}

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

let classesCache = [];
let usersCache = [];
let currentAdminEmail = "";
let selectedClassId = null;

// Status segerak Kelas & Murid drpd tab APDM (ditulis oleh apps-script/SyncMurid.gs).
async function renderApdmStatus() {
  const el = $("#apdm-sync");
  try {
    const snap = await getDoc(doc(db, "meta", "apdmSync"));
    if (!snap.exists()) {
      el.innerHTML = `${icon("table")} Segerak tab APDM belum dipasang — kelas & murid diurus secara manual di bawah.`;
      el.className = "sync-status";
      return;
    }
    const m = snap.data();
    const at = m.at?.toDate?.() || (m.at ? new Date(m.at) : null);
    const when = at ? at.toLocaleString("ms-MY") : "-";
    if (m.status === "ralat") {
      el.innerHTML = `${icon("table")} Segerak APDM GAGAL pada ${escapeHtml(when)}: ${escapeHtml(m.error || "")}`;
      el.className = "sync-status ralat";
    } else {
      const ubah = m.ditambah || m.dikemaskini || m.dibuang || m.kelasBaharu;
      el.innerHTML = `${icon("table")} Kelas &amp; murid disegerak automatik drpd Google Sheet (tab APDM) — perubahan terakhir pada <strong>${escapeHtml(when)}</strong> — ${m.murid ?? "?"} murid, ${m.kelas ?? "?"} kelas${ubah ? ` (${m.ditambah || 0} baharu, ${m.dikemaskini || 0} dikemas kini, ${m.dibuang || 0} dibuang, ${m.kelasBaharu || 0} kelas baharu)` : ""}. Kemas kini murid dalam APDM; perubahan manual di sini boleh ditimpa.`;
      el.className = "sync-status ok";
    }
  } catch {
    el.textContent = "";
  }
}

requireAdmin(async (user, profile) => {
  currentAdminEmail = user.email || "";
  renderApdmStatus();
  userNameEl.textContent = profile?.name || user.displayName || user.email;
  await loadClasses();
  await loadTeachers();
  await loadReasons();
  await loadKlinikReasons();
  await loadWeeks();
  initReportDefaults();
  initLogDefaults();
});

// ---------- KELAS ----------
async function loadClasses() {
  const snap = await getDocs(query(collection(db, "classes"), orderBy("name")));
  classesCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  renderClassList();
  renderReportClassOptions();
}

function renderClassList() {
  const el = $("#class-manage-list");
  if (classesCache.length === 0) {
    el.innerHTML = '<p class="muted">Tiada kelas lagi.</p>';
    return;
  }
  el.innerHTML = classesCache
    .map(
      (c) => `
      <div class="list-row">
        <span>${escapeHtml(c.name)} <span class="muted">(${c.studentCount || 0} murid)</span></span>
        <div class="actions">
          <button class="btn btn-secondary" data-action="select" data-id="${c.id}">${icon("users")} Urus Murid</button>
          <button class="btn btn-secondary" data-action="rename" data-id="${c.id}">${icon("edit")} Nama Semula</button>
          <button class="btn btn-danger" data-action="delete" data-id="${c.id}">${icon("trash", "dc2626")} Padam</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => handleClassAction(btn.dataset.action, btn.dataset.id));
  });
}

$("#btn-add-class").addEventListener("click", async () => {
  const input = $("#new-class-name");
  const name = input.value.trim();
  if (!name) return;
  await addDoc(collection(db, "classes"), { name, teacherIds: [], studentCount: 0 });
  input.value = "";
  await loadClasses();
});

async function handleClassAction(action, classId) {
  const cls = classesCache.find((c) => c.id === classId);
  if (action === "select") {
    selectedClassId = classId;
    $("#student-manage-card").hidden = false;
    $("#student-manage-title").textContent = `Murid - ${cls.name}`;
    await loadStudents(classId);
  } else if (action === "rename") {
    const name = prompt("Nama kelas baharu:", cls.name);
    if (!name || !name.trim()) return;
    await updateDoc(doc(db, "classes", classId), { name: name.trim() });
    await loadClasses();
  } else if (action === "delete") {
    if (!confirm(`Padam kelas "${cls.name}" beserta semua muridnya? Tindakan ini tidak boleh dibatalkan.`)) return;
    const studentsSnap = await getDocs(query(collection(db, "students"), where("classId", "==", classId)));
    const batch = writeBatch(db);
    studentsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, "classes", classId));
    await batch.commit();
    if (selectedClassId === classId) {
      selectedClassId = null;
      $("#student-manage-card").hidden = true;
    }
    await loadClasses();
  }
}

// ---------- MURID ----------
async function loadStudents(classId) {
  const el = $("#student-manage-list");
  el.innerHTML = '<p class="muted">Memuatkan...</p>';
  const snap = await getDocs(
    query(collection(db, "students"), where("classId", "==", classId), orderBy("name"))
  );
  const students = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  if (students.length === 0) {
    el.innerHTML = '<p class="muted">Tiada murid lagi.</p>';
    return;
  }

  el.innerHTML = students
    .map(
      (s) => `
      <div class="list-row">
        <span>${escapeHtml(s.name)}</span>
        <div class="actions">
          <button class="btn btn-secondary" data-action="rename" data-id="${s.id}" data-name="${escapeHtml(s.name)}">${icon("edit")} Nama Semula</button>
          <button class="btn btn-danger" data-action="delete" data-id="${s.id}">${icon("trash", "dc2626")} Padam</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => handleStudentAction(btn.dataset.action, btn.dataset.id, btn.dataset.name));
  });
}

$("#btn-add-student").addEventListener("click", async () => {
  if (!selectedClassId) return;
  const input = $("#new-student-name");
  const name = input.value.trim();
  if (!name) return;
  await addDoc(collection(db, "students"), { name, classId: selectedClassId });
  await updateDoc(doc(db, "classes", selectedClassId), { studentCount: increment(1) });
  input.value = "";
  await loadStudents(selectedClassId);
  await loadClasses();
});

async function handleStudentAction(action, studentId, currentName) {
  if (action === "rename") {
    const name = prompt("Nama murid baharu:", currentName);
    if (!name || !name.trim()) return;
    await updateDoc(doc(db, "students", studentId), { name: name.trim() });
    await loadStudents(selectedClassId);
  } else if (action === "delete") {
    if (!confirm(`Padam murid "${currentName}"?`)) return;
    await deleteDoc(doc(db, "students", studentId));
    await updateDoc(doc(db, "classes", selectedClassId), { studentCount: increment(-1) });
    await loadStudents(selectedClassId);
    await loadClasses();
  }
}

// ---------- IMPORT CSV ----------
function parseCsvLine(line) {
  const result = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const header = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const row = {};
    header.forEach((h, i) => (row[h] = (cols[i] || "").trim()));
    return row;
  });
}

$("#btn-import-csv").addEventListener("click", async () => {
  const fileInput = $("#csv-file-input");
  const statusEl = $("#import-status");
  const file = fileInput.files[0];
  if (!file) {
    alert("Sila pilih fail CSV dahulu.");
    return;
  }

  statusEl.textContent = "Membaca fail...";
  const text = await file.text();
  const rows = parseCsv(text);

  const required = ["Nama", "Tahap/Tgkt", "Kelas", "IDapdm"];
  const missing = required.filter((c) => !(c in (rows[0] || {})));
  if (missing.length > 0) {
    statusEl.textContent = `Lajur tidak dijumpai dalam CSV: ${missing.join(", ")}`;
    return;
  }

  const seenIds = new Set();
  const cleanRows = [];
  let skippedInCsv = 0;
  for (const r of rows) {
    const idNumber = r["IDapdm"];
    if (!r["Nama"] || !idNumber) continue;
    if (seenIds.has(idNumber)) {
      skippedInCsv++;
      continue;
    }
    seenIds.add(idNumber);
    cleanRows.push({
      name: r["Nama"],
      className: `${r["Tahap/Tgkt"]} ${r["Kelas"]}`.trim(),
      idNumber,
    });
  }

  statusEl.textContent = "Menyemak murid sedia ada...";
  const existingSnap = await getDocs(collection(db, "students"));
  const existingIds = new Set(existingSnap.docs.map((d) => d.data().idNumber).filter(Boolean));

  const toImport = cleanRows.filter((r) => !existingIds.has(r.idNumber));
  const skippedExisting = cleanRows.length - toImport.length;

  if (toImport.length === 0) {
    statusEl.textContent = `Tiada murid baharu untuk diimport. (${skippedInCsv} pendua dalam CSV, ${skippedExisting} sudah wujud)`;
    return;
  }

  statusEl.textContent = "Menyediakan kelas...";
  const classNameToId = new Map(classesCache.map((c) => [c.name, c.id]));
  const neededClassNames = [...new Set(toImport.map((r) => r.className))];
  const newClassNames = neededClassNames.filter((n) => !classNameToId.has(n));

  for (const name of newClassNames) {
    const ref = await addDoc(collection(db, "classes"), { name, teacherIds: [], studentCount: 0 });
    classNameToId.set(name, ref.id);
  }

  const countPerClass = new Map();
  for (const r of toImport) {
    countPerClass.set(r.className, (countPerClass.get(r.className) || 0) + 1);
  }

  const CHUNK = 400;
  for (let i = 0; i < toImport.length; i += CHUNK) {
    const chunk = toImport.slice(i, i + CHUNK);
    const batch = writeBatch(db);
    for (const r of chunk) {
      const classId = classNameToId.get(r.className);
      const studentRef = doc(collection(db, "students"));
      batch.set(studentRef, { name: r.name, classId, idNumber: r.idNumber });
    }
    await batch.commit();
    statusEl.textContent = `Mengimport... (${Math.min(i + CHUNK, toImport.length)}/${toImport.length})`;
  }

  const countBatch = writeBatch(db);
  for (const [className, count] of countPerClass.entries()) {
    countBatch.update(doc(db, "classes", classNameToId.get(className)), { studentCount: increment(count) });
  }
  await countBatch.commit();

  statusEl.textContent = `Selesai! ${toImport.length} murid diimport, ${newClassNames.length} kelas baharu dicipta, ${skippedInCsv} pendua dalam CSV dilangkau, ${skippedExisting} sudah wujud dilangkau.`;

  fileInput.value = "";
  await loadClasses();
  if (selectedClassId) await loadStudents(selectedClassId);
});

// ---------- GURU (Senarai Guru induk + Akaun Log Masuk) ----------
let staffCache = [];
let editingStaffId = null; // null = tambah baharu

function staffByEmail(email) {
  const e = cleanEmail(email);
  return staffCache.find((s) => (s.emails || []).includes(e)) || null;
}

function isAllowedDomain(email) {
  return ALLOWED_EMAIL_DOMAINS.some((d) => email.endsWith(`@${d}`));
}

async function loadTeachers() {
  const [usersSnap, staff] = await Promise.all([getDocs(query(collection(db, "users"), orderBy("name"))), loadStaff({ fresh: true }), renderSyncStatus()]);
  usersCache = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  staffCache = staff;
  renderStaff();
  renderUsers();
}

// Status segerak drpd Google Sheet (ditulis oleh apps-script/SyncSenaraiGuru.gs).
async function renderSyncStatus() {
  const el = $("#staff-sync");
  try {
    const snap = await getDoc(doc(db, "meta", "staffSync"));
    if (!snap.exists()) {
      el.innerHTML = `${icon("table")} Segerak Google Sheet belum dipasang — senarai diurus secara manual di bawah.`;
      el.className = "sync-status";
      return;
    }
    const m = snap.data();
    const at = m.at?.toDate?.() || (m.at ? new Date(m.at) : null);
    const when = at ? at.toLocaleString("ms-MY") : "-";
    if (m.status === "ralat") {
      el.innerHTML = `${icon("table")} Segerak Google Sheet GAGAL pada ${escapeHtml(when)}: ${escapeHtml(m.error || "")}`;
      el.className = "sync-status ralat";
    } else {
      el.innerHTML = `${icon("table")} Disegerak automatik drpd Google Sheet (tab UsersGuru) — perubahan terakhir pada <strong>${escapeHtml(when)}</strong> — ${m.guru ?? "?"} guru${m.added || m.updated || m.removed ? ` (${m.added || 0} baharu, ${m.updated || 0} dikemas kini, ${m.removed || 0} dibuang)` : ""}. Nama &amp; e-mel dikemas kini dalam sheet; peranan diurus di sini.`;
      el.className = "sync-status ok";
    }
  } catch (e) {
    el.textContent = "";
  }
}

function roleBadge(role) {
  return `<span class="role-badge role-${escapeHtml(role)}">${escapeHtml(ROLE_LABELS[role] || role)}</span>`;
}

// Lencana peranan utama + peranan tambahan (cth. Guru + Pentadbir).
function roleBadges(s) {
  return roleBadge(s.role) + (s.extraRoles || []).filter((r) => EXTRA_ROLES[r]).map((r) => ` <span class="role-badge role-extra">${escapeHtml(EXTRA_ROLES[r])}</span>`).join("");
}

function renderStaff() {
  const filter = $("#staff-filter").value.trim().toLowerCase();
  const list = staffCache.filter(
    (s) => !filter || s.name.toLowerCase().includes(filter) || (s.emails || []).some((e) => e.includes(filter))
  );
  $("#staff-count").textContent = `(${staffCache.length})`;
  const loggedIn = new Set(usersCache.map((u) => cleanEmail(u.email)));
  $("#staff-list").innerHTML = list.length
    ? list
        .map(
          (s) => `
      <div class="list-row staff-row" data-id="${s.id}">
        <div class="staff-info">
          <div class="staff-name-line"><strong>${escapeHtml(s.name)}</strong> ${roleBadges(s)}${s.source === "sheet" ? ` <span class="sheet-tag" title="Nama & e-mel drpd Google Sheet">${icon("table")} Sheet</span>` : ""}</div>
          <div class="staff-emails">${
            (s.emails || []).length
              ? s.emails
                  .map((e) => `<span class="email-chip ${loggedIn.has(e) ? "on" : ""}" title="${loggedIn.has(e) ? "Sudah log masuk" : "Belum log masuk"}">${escapeHtml(e)}</span>`)
                  .join("")
              : '<span class="muted">Tiada e-mel</span>'
          }</div>
        </div>
        <div class="actions">
          <button class="btn btn-secondary btn-staff-edit" type="button">${icon("edit")} Edit</button>
          <button class="btn btn-danger btn-staff-delete" type="button">${icon("trash", "c62828")} Padam</button>
        </div>
      </div>`
        )
        .join("")
    : `<p class="muted">${staffCache.length ? "Tiada padanan." : "Senarai guru masih kosong. Tekan \"Jana dari Akaun Log Masuk\" atau Import Pukal."}</p>`;
}

function renderUsers() {
  const el = $("#teacher-list");
  const filter = $("#user-filter").value.trim().toLowerCase();
  const users = usersCache.filter(
    (u) => !filter || (u.name || "").toLowerCase().includes(filter) || (u.email || "").toLowerCase().includes(filter)
  );
  if (usersCache.length === 0) {
    el.innerHTML = '<p class="muted">Tiada pengguna lagi.</p>';
    return;
  }
  el.innerHTML = users
    .map((u) => {
      const s = staffByEmail(u.email);
      return `
      <div class="list-row" data-uid="${u.id}">
        <span><strong>${escapeHtml(u.name || u.email)}</strong> <span class="muted">${escapeHtml(u.email)}</span>
          ${s ? `<span class="linked-tag">${icon("link")} ${escapeHtml(s.name)}</span>` : '<span class="unlinked-tag">belum dalam Senarai Guru</span>'}
          ${s && s.role !== u.role ? `<span class="unlinked-tag" title="Pilih semula peranan yang betul untuk selaraskan kedua-dua e-mel">peranan Senarai Guru: ${escapeHtml(ROLE_LABELS[s.role] || s.role)}</span>` : ""}</span>
        <select class="role-select">
          ${["viewer", ...STAFF_ROLES].map((r) => `<option value="${r}" ${u.role === r ? "selected" : ""}>${ROLE_LABELS[r]}</option>`).join("")}
        </select>
      </div>`;
    })
    .join("");

  el.querySelectorAll(".role-select").forEach((select) => {
    select.addEventListener("change", async () => {
      const u = usersCache.find((x) => x.id === select.closest("[data-uid]").dataset.uid);
      const s = staffByEmail(u.email);
      if (!(await confirmSelfDemote(s ? s.emails : [u.email], select.value))) {
        select.value = u.role;
        return;
      }
      select.disabled = true;
      try {
        if (s && select.value !== "viewer") {
          // Akaun dalam Senarai Guru: tukar peranan guru → semua e-melnya ikut.
          await saveStaffMany([{ ...s, role: select.value, prevEmails: s.emails }]);
        } else {
          if (s) alert("Nota: akaun ini dalam Senarai Guru. Peranan Viewer hanya dikenakan pada akaun ini; ia akan kembali ke peranan guru bila log masuk semula selagi e-mel ini dalam Senarai Guru.");
          await updateDoc(doc(db, "users", u.id), { role: select.value });
        }
        await loadTeachers();
      } catch (e) {
        alert(`Gagal simpan: ${e.message}`);
        select.value = u.role;
      } finally {
        select.disabled = false;
      }
    });
  });
}

// Elak Admin tertukar peranan akaun sendiri drpd Admin secara tidak sengaja.
async function confirmSelfDemote(emails, newRole) {
  const mine = cleanEmail(currentAdminEmail);
  if (newRole === "admin" || !emails.map(cleanEmail).includes(mine)) return true;
  return confirm("Ini akaun anda sendiri. Jika peranan ditukar daripada Admin, anda akan hilang akses ke Panel Admin. Teruskan?");
}

// Simpan (tambah/kemas kini) beberapa rekod guru sekali gus:
//   staff/{id}, emailRoles/{email} bagi setiap e-mel, buang emailRoles e-mel yang dikeluarkan,
//   dan selaraskan peranan users/{uid} sedia ada yang guna e-mel tersebut.
async function saveStaffMany(items) {
  const ops = [];
  for (const item of items) {
    const ref = item.id ? doc(db, "staff", item.id) : doc(collection(db, "staff"));
    const emails = [...new Set((item.emails || []).map(cleanEmail).filter(Boolean))];
    const extraRoles = [...new Set(item.extraRoles || [])].filter((r) => EXTRA_ROLES[r]);
    const data = { name: item.name, emails, role: item.role, extraRoles, updatedAt: serverTimestamp() };
    if (item.source) data.source = item.source; // kekalkan tanda "sheet" (rekod drpd Google Sheet)
    ops.push((b) => b.set(ref, data));
    emails.forEach((e) => ops.push((b) => b.set(doc(db, "emailRoles", e), { role: item.role, extraRoles, staffId: ref.id, name: item.name })));
    (item.prevEmails || []).filter((e) => !emails.includes(e)).forEach((e) => ops.push((b) => b.delete(doc(db, "emailRoles", e))));
    usersCache
      .filter((u) => emails.includes(cleanEmail(u.email)) && u.role !== item.role)
      .forEach((u) => ops.push((b) => b.update(doc(db, "users", u.id), { role: item.role })));
  }
  for (let i = 0; i < ops.length; i += 450) {
    const batch = writeBatch(db);
    ops.slice(i, i + 450).forEach((op) => op(batch));
    await batch.commit();
  }
}

// Semak e-mel: domain dibenarkan & tidak digunakan oleh guru lain.
function validateEmails(emails, selfId) {
  for (const e of emails) {
    if (!isAllowedDomain(e)) return `E-mel ${e} bukan domain sekolah (${ALLOWED_EMAIL_DOMAINS.join(" / ")}).`;
    const other = staffByEmail(e);
    if (other && other.id !== selfId) return `E-mel ${e} sudah digunakan oleh ${other.name}.`;
  }
  return null;
}

function openStaffForm(s) {
  editingStaffId = s?.id || null;
  $("#staff-form-title").textContent = s ? "Edit Guru" : "Tambah Guru";
  const emails = s?.emails || [];
  const kusess = emails.find((e) => !e.endsWith("@moe-dl.edu.my")) || "";
  const delima = emails.find((e) => e.endsWith("@moe-dl.edu.my")) || "";
  $("#staff-name").value = s?.name || "";
  $("#staff-email-1").value = kusess;
  $("#staff-email-2").value = delima;
  $("#staff-role").value = s?.role || "guru";
  document.querySelectorAll(".staff-extra").forEach((cb) => (cb.checked = (s?.extraRoles || []).includes(cb.value)));
  // Rekod drpd Google Sheet: nama & e-mel diurus dlm sheet (akan ditimpa semasa segerak).
  const fromSheet = s?.source === "sheet";
  ["#staff-name", "#staff-email-1", "#staff-email-2"].forEach((sel) => ($(sel).disabled = fromSheet));
  $("#staff-sheet-note").hidden = !fromSheet;
  $("#staff-form").hidden = false;
  $("#staff-name").focus();
  $("#staff-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

$("#btn-staff-new").addEventListener("click", () => openStaffForm(null));
$("#btn-staff-cancel").addEventListener("click", () => ($("#staff-form").hidden = true));
$("#staff-filter").addEventListener("input", renderStaff);
$("#user-filter").addEventListener("input", renderUsers);

$("#btn-staff-save").addEventListener("click", async () => {
  const name = normName($("#staff-name").value);
  const emails = [cleanEmail($("#staff-email-1").value), cleanEmail($("#staff-email-2").value)].filter(Boolean);
  const role = $("#staff-role").value;
  const extraRoles = [...document.querySelectorAll(".staff-extra:checked")].map((cb) => cb.value);
  if (!name) {
    alert("Sila isi nama guru.");
    return;
  }
  const dupName = staffCache.find((s) => normName(s.name) === name && s.id !== editingStaffId);
  if (dupName) {
    alert(`Nama ${name} sudah ada dalam senarai.`);
    return;
  }
  const err = validateEmails(emails, editingStaffId);
  if (err) {
    alert(err);
    return;
  }
  const prev = staffCache.find((s) => s.id === editingStaffId);
  if (prev?.source === "sheet" && $("#staff-name").disabled) {
    // Hanya peranan boleh ditukar bagi rekod drpd sheet.
    if (!(await confirmSelfDemote(prev.emails, role))) return;
    try {
      await saveStaffMany([{ ...prev, role, extraRoles, prevEmails: prev.emails }]);
      $("#staff-form").hidden = true;
      $("#staff-status").textContent = `Peranan ${prev.name} disimpan.`;
      await loadTeachers();
    } catch (e) {
      alert(`Gagal simpan: ${e.message}`);
    }
    return;
  }
  if (!(await confirmSelfDemote([...emails, ...(prev?.emails || [])], role))) return;
  const btn = $("#btn-staff-save");
  btn.disabled = true;
  try {
    await saveStaffMany([{ id: editingStaffId, name, emails, role, extraRoles, source: prev?.source, prevEmails: prev?.emails || [] }]);
    $("#staff-form").hidden = true;
    $("#staff-status").textContent = `${name} disimpan.`;
    await loadTeachers();
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

$("#staff-list").addEventListener("click", async (e) => {
  const row = e.target.closest("[data-id]");
  if (!row) return;
  const s = staffCache.find((x) => x.id === row.dataset.id);
  if (e.target.closest(".btn-staff-edit")) {
    openStaffForm(s);
  } else if (e.target.closest(".btn-staff-delete")) {
    if (!confirm(`Padam ${s.name} drpd Senarai Guru?\n\nAkaun log masuknya tidak dipadam dan kekal dengan peranan semasa. Jadual yang sudah disimpan tidak terjejas.`)) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, "staff", s.id));
    (s.emails || []).forEach((em) => batch.delete(doc(db, "emailRoles", em)));
    await batch.commit();
    await loadTeachers();
  }
});

// Bina/kemas kini Senarai Guru drpd akaun yang sudah log masuk: akaun dgn nama sama (selepas buang
// "KPM-Guru", gelaran, dsb.) digabung sebagai seorang guru dgn dua e-mel & peranan tertinggi.
// Akaun DELIMA sahaja yang masih "viewer" (kemungkinan murid) dilangkau.
$("#btn-staff-pair").addEventListener("click", async () => {
  const status = $("#staff-status");
  const groups = new Map();
  for (const u of usersCache) {
    const key = normName(u.name || "");
    const email = cleanEmail(u.email);
    if (!key || !email || staffByEmail(email)) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(u);
  }
  const items = [];
  let skipped = 0;
  for (const [key, users] of groups) {
    const autoGuru = users.some((u) => AUTO_GURU_EMAIL_DOMAINS.some((d) => cleanEmail(u.email).endsWith(`@${d}`)));
    const bestRole = users.map((u) => u.role).reduce(higherRole, "viewer");
    const existing = staffCache.find((s) => normName(s.name) === key);
    if (!existing && !autoGuru && bestRole === "viewer") {
      skipped++;
      continue;
    }
    const emails = users.map((u) => cleanEmail(u.email));
    if (existing) {
      items.push({ ...existing, emails: [...existing.emails, ...emails], prevEmails: existing.emails });
    } else {
      items.push({ name: key, emails, role: bestRole === "viewer" ? "guru" : bestRole, prevEmails: [] });
    }
  }
  if (items.length === 0) {
    status.textContent = `Tiada akaun baharu untuk ditambah${skipped ? ` (${skipped} akaun Viewer DELIMA dilangkau)` : ""}.`;
    return;
  }
  const merged = items.filter((i) => i.emails.length > 1).length;
  if (!confirm(`${items.length} guru akan ditambah/dikemas kini (${merged} dengan lebih drpd satu e-mel). Peranan kedua-dua e-mel akan diselaraskan. Teruskan?`)) return;
  const btn = $("#btn-staff-pair");
  btn.disabled = true;
  try {
    await saveStaffMany(items);
    status.textContent = `${items.length} guru ditambah/dikemas kini${skipped ? `, ${skipped} akaun Viewer DELIMA dilangkau` : ""}. Semak senarai & betulkan padanan yang salah dengan butang Edit.`;
    await loadTeachers();
  } catch (e) {
    status.textContent = `Gagal: ${e.message}`;
  } finally {
    btn.disabled = false;
  }
});

$("#btn-staff-bulk").addEventListener("click", async () => {
  const status = $("#staff-bulk-status");
  const lines = $("#staff-bulk").value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) {
    status.textContent = "Sila tampal sekurang-kurangnya satu baris.";
    return;
  }
  const byName = new Map(); // nama → item (gabung baris berulang)
  const errors = [];
  lines.forEach((line, idx) => {
    const cols = line.split(/\t|,|;/).map((c) => c.trim()).filter(Boolean);
    const name = normName(cols.find((c) => !c.includes("@")) || "");
    const emails = cols.filter((c) => c.includes("@")).map(cleanEmail);
    if (!name) {
      errors.push(`Baris ${idx + 1}: tiada nama`);
      return;
    }
    const existing = staffCache.find((s) => normName(s.name) === name);
    const item = byName.get(name) || (existing ? { ...existing, prevEmails: existing.emails } : { name, emails: [], role: "guru", prevEmails: [] });
    item.emails = [...new Set([...(item.emails || []), ...emails])];
    const err = validateEmails(emails, existing?.id);
    if (err) errors.push(`Baris ${idx + 1}: ${err}`);
    else byName.set(name, item);
  });
  if (errors.length && !confirm(`${errors.length} baris bermasalah dan akan dilangkau:\n\n${errors.slice(0, 8).join("\n")}${errors.length > 8 ? "\n..." : ""}\n\nTeruskan import baris lain?`)) return;
  const items = [...byName.values()];
  if (items.length === 0) {
    status.textContent = "Tiada baris sah untuk diimport.";
    return;
  }
  const btn = $("#btn-staff-bulk");
  btn.disabled = true;
  try {
    await saveStaffMany(items);
    status.textContent = `${items.length} guru diimport/dikemas kini${errors.length ? `, ${errors.length} baris dilangkau` : ""}.`;
    $("#staff-bulk").value = "";
    await loadTeachers();
  } catch (e) {
    status.textContent = `Gagal import: ${e.message}`;
  } finally {
    btn.disabled = false;
  }
});

// ---------- SEBAB ----------
const DEFAULT_REASONS = ["Sakit", "Cuti", "Tanpa Sebab", "Lain-lain"];
let reasonsCache = [];
let dragSrcIndex = null;

async function loadReasons() {
  let snap = await getDocs(query(collection(db, "reasons"), orderBy("order")));

  if (snap.empty) {
    const batch = writeBatch(db);
    DEFAULT_REASONS.forEach((text, i) => {
      batch.set(doc(collection(db, "reasons")), { text, order: i });
    });
    await batch.commit();
    snap = await getDocs(query(collection(db, "reasons"), orderBy("order")));
  }

  reasonsCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  renderReasonList();
}

function renderReasonList() {
  const el = $("#reason-manage-list");
  el.innerHTML = reasonsCache
    .map(
      (r, i) => `
      <div class="list-row reason-row" draggable="true" data-id="${r.id}" data-index="${i}">
        <span class="reason-left">
          <span class="drag-handle" title="Seret untuk susun">${icon("grip")}</span>
          <span>${escapeHtml(r.text)}</span>
        </span>
        <div class="actions">
          <button class="btn btn-secondary" data-action="up" data-id="${r.id}" ${i === 0 ? "disabled" : ""}>${icon("chevron-up")}</button>
          <button class="btn btn-secondary" data-action="down" data-id="${r.id}" ${i === reasonsCache.length - 1 ? "disabled" : ""}>${icon("chevron-down")}</button>
          <button class="btn btn-secondary" data-action="rename" data-id="${r.id}" data-text="${escapeHtml(r.text)}">${icon("edit")} Nama Semula</button>
          <button class="btn btn-danger" data-action="delete" data-id="${r.id}">${icon("trash", "dc2626")} Padam</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => handleReasonAction(btn.dataset.action, btn.dataset.id, btn.dataset.text));
  });

  attachReasonDragHandlers(el);
}

function attachReasonDragHandlers(el) {
  el.querySelectorAll(".reason-row").forEach((row) => {
    row.addEventListener("dragstart", () => {
      dragSrcIndex = Number(row.dataset.index);
      row.classList.add("dragging");
    });
    row.addEventListener("dragend", () => {
      row.classList.remove("dragging");
      el.querySelectorAll(".reason-row").forEach((r) => r.classList.remove("drag-over"));
    });
    row.addEventListener("dragover", (e) => {
      e.preventDefault();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => {
      row.classList.remove("drag-over");
    });
    row.addEventListener("drop", async (e) => {
      e.preventDefault();
      row.classList.remove("drag-over");
      const targetIndex = Number(row.dataset.index);
      if (dragSrcIndex === null || targetIndex === dragSrcIndex) return;
      const [moved] = reasonsCache.splice(dragSrcIndex, 1);
      reasonsCache.splice(targetIndex, 0, moved);
      dragSrcIndex = null;
      renderReasonList();
      await persistReasonOrder();
    });
  });
}

async function persistReasonOrder() {
  const batch = writeBatch(db);
  reasonsCache.forEach((r, i) => {
    batch.update(doc(db, "reasons", r.id), { order: i });
  });
  await batch.commit();
}

$("#btn-add-reason").addEventListener("click", async () => {
  const input = $("#new-reason-text");
  const text = input.value.trim();
  if (!text) return;
  const maxOrder = reasonsCache.reduce((max, r) => Math.max(max, r.order ?? 0), -1);
  await addDoc(collection(db, "reasons"), { text, order: maxOrder + 1 });
  input.value = "";
  await loadReasons();
});

async function handleReasonAction(action, reasonId, currentText) {
  if (action === "rename") {
    const text = prompt("Sebab baharu:", currentText);
    if (!text || !text.trim()) return;
    await updateDoc(doc(db, "reasons", reasonId), { text: text.trim() });
    await loadReasons();
  } else if (action === "delete") {
    if (!confirm(`Padam sebab "${currentText}"?`)) return;
    await deleteDoc(doc(db, "reasons", reasonId));
    await loadReasons();
  } else if (action === "up" || action === "down") {
    const idx = reasonsCache.findIndex((r) => r.id === reasonId);
    const swapWith = action === "up" ? idx - 1 : idx + 1;
    if (idx === -1 || swapWith < 0 || swapWith >= reasonsCache.length) return;
    [reasonsCache[idx], reasonsCache[swapWith]] = [reasonsCache[swapWith], reasonsCache[idx]];
    renderReasonList();
    await persistReasonOrder();
  }
}

// ---------- SEBAB KLINIK ----------
const DEFAULT_KLINIK_REASONS = ["Demam", "Sakit Perut", "Pening/Loya", "Kecederaan/Luka", "Lain-lain"];
let klinikReasonsCache = [];
let dragSrcIndexKlinik = null;

async function loadKlinikReasons() {
  let snap = await getDocs(query(collection(db, "klinikReasons"), orderBy("order")));

  if (snap.empty) {
    const batch = writeBatch(db);
    DEFAULT_KLINIK_REASONS.forEach((text, i) => {
      batch.set(doc(collection(db, "klinikReasons")), { text, order: i });
    });
    await batch.commit();
    snap = await getDocs(query(collection(db, "klinikReasons"), orderBy("order")));
  }

  klinikReasonsCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  renderKlinikReasonList();
}

function renderKlinikReasonList() {
  const el = $("#klinik-reason-manage-list");
  el.innerHTML = klinikReasonsCache
    .map(
      (r, i) => `
      <div class="list-row reason-row" draggable="true" data-id="${r.id}" data-index="${i}">
        <span class="reason-left">
          <span class="drag-handle" title="Seret untuk susun">${icon("grip")}</span>
          <span>${escapeHtml(r.text)}</span>
        </span>
        <div class="actions">
          <button class="btn btn-secondary" data-action="up" data-id="${r.id}" ${i === 0 ? "disabled" : ""}>${icon("chevron-up")}</button>
          <button class="btn btn-secondary" data-action="down" data-id="${r.id}" ${i === klinikReasonsCache.length - 1 ? "disabled" : ""}>${icon("chevron-down")}</button>
          <button class="btn btn-secondary" data-action="rename" data-id="${r.id}" data-text="${escapeHtml(r.text)}">${icon("edit")} Nama Semula</button>
          <button class="btn btn-danger" data-action="delete" data-id="${r.id}">${icon("trash", "dc2626")} Padam</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => handleKlinikReasonAction(btn.dataset.action, btn.dataset.id, btn.dataset.text));
  });

  attachKlinikReasonDragHandlers(el);
}

function attachKlinikReasonDragHandlers(el) {
  el.querySelectorAll(".reason-row").forEach((row) => {
    row.addEventListener("dragstart", () => {
      dragSrcIndexKlinik = Number(row.dataset.index);
      row.classList.add("dragging");
    });
    row.addEventListener("dragend", () => {
      row.classList.remove("dragging");
      el.querySelectorAll(".reason-row").forEach((r) => r.classList.remove("drag-over"));
    });
    row.addEventListener("dragover", (e) => {
      e.preventDefault();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => {
      row.classList.remove("drag-over");
    });
    row.addEventListener("drop", async (e) => {
      e.preventDefault();
      row.classList.remove("drag-over");
      const targetIndex = Number(row.dataset.index);
      if (dragSrcIndexKlinik === null || targetIndex === dragSrcIndexKlinik) return;
      const [moved] = klinikReasonsCache.splice(dragSrcIndexKlinik, 1);
      klinikReasonsCache.splice(targetIndex, 0, moved);
      dragSrcIndexKlinik = null;
      renderKlinikReasonList();
      await persistKlinikReasonOrder();
    });
  });
}

async function persistKlinikReasonOrder() {
  const batch = writeBatch(db);
  klinikReasonsCache.forEach((r, i) => {
    batch.update(doc(db, "klinikReasons", r.id), { order: i });
  });
  await batch.commit();
}

$("#btn-add-klinik-reason").addEventListener("click", async () => {
  const input = $("#new-klinik-reason-text");
  const text = input.value.trim();
  if (!text) return;
  const maxOrder = klinikReasonsCache.reduce((max, r) => Math.max(max, r.order ?? 0), -1);
  await addDoc(collection(db, "klinikReasons"), { text, order: maxOrder + 1 });
  input.value = "";
  await loadKlinikReasons();
});

async function handleKlinikReasonAction(action, reasonId, currentText) {
  if (action === "rename") {
    const text = prompt("Sebab baharu:", currentText);
    if (!text || !text.trim()) return;
    await updateDoc(doc(db, "klinikReasons", reasonId), { text: text.trim() });
    await loadKlinikReasons();
  } else if (action === "delete") {
    if (!confirm(`Padam sebab "${currentText}"?`)) return;
    await deleteDoc(doc(db, "klinikReasons", reasonId));
    await loadKlinikReasons();
  } else if (action === "up" || action === "down") {
    const idx = klinikReasonsCache.findIndex((r) => r.id === reasonId);
    const swapWith = action === "up" ? idx - 1 : idx + 1;
    if (idx === -1 || swapWith < 0 || swapWith >= klinikReasonsCache.length) return;
    [klinikReasonsCache[idx], klinikReasonsCache[swapWith]] = [klinikReasonsCache[swapWith], klinikReasonsCache[idx]];
    renderKlinikReasonList();
    await persistKlinikReasonOrder();
  }
}

// ---------- MINGGU ----------
const DEFAULT_WEEKS = [
  { week: 1, mondayDate: "2026-01-12" },
  { week: 2, mondayDate: "2026-01-19" },
  { week: 3, mondayDate: "2026-01-26" },
  { week: 4, mondayDate: "2026-02-02" },
  { week: 5, mondayDate: "2026-02-09" },
  { week: 6, mondayDate: "2026-02-16" },
  { week: 7, mondayDate: "2026-02-23" },
  { week: 8, mondayDate: "2026-03-02" },
  { week: 9, mondayDate: "2026-03-09" },
  { week: 10, mondayDate: "2026-03-16" },
  { week: 11, mondayDate: "2026-03-30" },
  { week: 12, mondayDate: "2026-04-06" },
  { week: 13, mondayDate: "2026-04-13" },
  { week: 14, mondayDate: "2026-04-20" },
  { week: 15, mondayDate: "2026-04-27" },
  { week: 16, mondayDate: "2026-05-04" },
  { week: 17, mondayDate: "2026-05-11" },
  { week: 18, mondayDate: "2026-05-18" },
  { week: 19, mondayDate: "2026-06-08" },
  { week: 20, mondayDate: "2026-06-15" },
  { week: 21, mondayDate: "2026-06-22" },
  { week: 22, mondayDate: "2026-06-29" },
  { week: 23, mondayDate: "2026-07-06" },
  { week: 24, mondayDate: "2026-07-13" },
  { week: 25, mondayDate: "2026-07-20" },
  { week: 26, mondayDate: "2026-07-27" },
  { week: 27, mondayDate: "2026-08-03" },
  { week: 28, mondayDate: "2026-08-10" },
  { week: 29, mondayDate: "2026-08-17" },
  { week: 30, mondayDate: "2026-08-24" },
];
let weeksCache = [];

function isMonday(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).getDay() === 1;
}

async function loadWeeks() {
  let snap = await getDocs(query(collection(db, "weeks"), orderBy("week")));

  if (snap.empty) {
    const batch = writeBatch(db);
    DEFAULT_WEEKS.forEach((w) => {
      batch.set(doc(collection(db, "weeks")), w);
    });
    await batch.commit();
    snap = await getDocs(query(collection(db, "weeks"), orderBy("week")));
  }

  weeksCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  renderWeekList();
}

function renderWeekList() {
  const el = $("#week-manage-list");
  el.innerHTML = weeksCache
    .map(
      (w) => `
      <div class="list-row">
        <span>Minggu ${w.week} (${weekRangeLabel(weeksCache, w.week)})</span>
        <div class="actions">
          <button class="btn btn-secondary" data-action="edit-week" data-id="${w.id}" data-monday="${w.mondayDate}">${icon("edit")} Edit Tarikh</button>
          <button class="btn btn-danger" data-action="delete-week" data-id="${w.id}" data-week="${w.week}">${icon("trash", "dc2626")} Padam</button>
        </div>
      </div>`
    )
    .join("");

  el.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => handleWeekAction(btn.dataset.action, btn.dataset.id, btn.dataset));
  });
}

$("#btn-add-week").addEventListener("click", async () => {
  const numberInput = $("#new-week-number");
  const mondayInput = $("#new-week-monday");
  const week = Number(numberInput.value);
  const mondayDate = mondayInput.value;
  if (!week || !mondayDate) return;
  if (weeksCache.some((w) => w.week === week)) {
    alert(`Minggu ${week} sudah wujud dalam senarai.`);
    return;
  }
  if (!isMonday(mondayDate)) {
    alert("Tarikh mesti jatuh pada hari Isnin.");
    return;
  }
  await addDoc(collection(db, "weeks"), { week, mondayDate });
  numberInput.value = "";
  mondayInput.value = "";
  await loadWeeks();
});

async function handleWeekAction(action, weekId, data) {
  if (action === "edit-week") {
    const mondayDate = prompt("Tarikh Isnin baharu (YYYY-MM-DD):", data.monday);
    if (!mondayDate) return;
    if (!isMonday(mondayDate)) {
      alert("Tarikh mesti jatuh pada hari Isnin.");
      return;
    }
    await updateDoc(doc(db, "weeks", weekId), { mondayDate });
    await loadWeeks();
  } else if (action === "delete-week") {
    if (!confirm(`Padam Minggu ${data.week}?`)) return;
    await deleteDoc(doc(db, "weeks", weekId));
    await loadWeeks();
  }
}

// ---------- LAPORAN ----------
function renderReportClassOptions() {
  const sel = $("#report-class");
  const current = sel.value;
  sel.innerHTML =
    '<option value="">Semua Kelas</option>' +
    classesCache.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  sel.value = current;
}

function initReportDefaults() {
  const today = new Date();
  const tz = today.getTimezoneOffset() * 60000;
  const todayStr = new Date(today - tz).toISOString().slice(0, 10);
  $("#report-date").value = todayStr;
}

let lastReportRows = [];
let lastClassNameById = {};
let lastExpectedClasses = [];

$("#btn-run-report").addEventListener("click", async () => {
  const date = $("#report-date").value;
  const classId = $("#report-class").value;
  const resultsEl = $("#report-results");

  if (!date) return;

  resultsEl.innerHTML = '<p class="muted">Menjana laporan...</p>';

  const constraints = [where("date", "==", date)];
  if (classId) constraints.push(where("classId", "==", classId));

  const snap = await getDocs(query(collection(db, "attendance"), ...constraints));
  const rows = snap.docs.map((d) => d.data());

  lastReportRows = rows;
  lastClassNameById = Object.fromEntries(classesCache.map((c) => [c.id, c.name]));
  lastExpectedClasses = classId ? classesCache.filter((c) => c.id === classId) : classesCache;

  if (rows.length === 0) {
    resultsEl.innerHTML = '<p class="muted">Tiada rekod untuk tarikh ini.</p>';
    return;
  }

  const classNameById = lastClassNameById;
  rows.sort((a, b) => (classNameById[a.classId] || "").localeCompare(classNameById[b.classId] || ""));

  resultsEl.innerHTML = `
    <div style="overflow-x:auto;">
    <table>
      <thead>
        <tr><th>Kelas</th><th>Hadir</th><th>Jumlah</th><th>%</th></tr>
      </thead>
      <tbody>
        ${rows
          .map((r) => {
            const pct = r.totalCount ? Math.round((r.presentCount / r.totalCount) * 100) : 0;
            return `<tr>
              <td>${escapeHtml(classNameById[r.classId] || r.classId)}</td>
              <td>${r.presentCount}</td>
              <td>${r.totalCount}</td>
              <td>${pct}%</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>
    </div>`;
});

$("#btn-pdf-report").addEventListener("click", () => {
  generateAttendancePdf({
    rows: lastReportRows,
    classNameById: lastClassNameById,
    classesList: lastExpectedClasses,
    weekCode: $("#pdf-week-code").value.trim(),
    dutyTeachers: $("#pdf-duty-teachers").value,
  });
});

// ---------- LOG ----------
function initLogDefaults() {
  const today = new Date();
  const tz = today.getTimezoneOffset() * 60000;
  $("#log-date").value = new Date(today - tz).toISOString().slice(0, 10);
}

$("#btn-run-log").addEventListener("click", async () => {
  const date = $("#log-date").value;
  const resultsEl = $("#log-results");
  if (!date) return;

  resultsEl.innerHTML = '<p class="muted">Memuatkan log...</p>';

  const snap = await getDocs(query(collection(db, "attendance"), where("date", "==", date)));
  const rows = snap.docs.map((d) => d.data());

  if (rows.length === 0) {
    resultsEl.innerHTML = '<p class="muted">Tiada log kemaskini untuk tarikh ini.</p>';
    return;
  }

  const classNameById = Object.fromEntries(classesCache.map((c) => [c.id, c.name]));
  const userNameByUid = Object.fromEntries(usersCache.map((u) => [u.id, u.name || u.email]));

  rows.sort((a, b) => (b.savedAt?.toMillis?.() ?? 0) - (a.savedAt?.toMillis?.() ?? 0));

  resultsEl.innerHTML = `
    <div style="overflow-x:auto;">
    <table>
      <thead>
        <tr><th>Masa</th><th>Kelas</th><th>Guru</th><th>Hadir/Jumlah</th><th>Tidak Hadir</th></tr>
      </thead>
      <tbody>
        ${rows
          .map((r) => {
            const masa = r.savedAt?.toDate?.()
              ? r.savedAt.toDate().toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })
              : "-";
            const guru = userNameByUid[r.savedBy] || r.savedBy || "-";
            const absentNames = (r.absentees || []).map((a) => a.name).join(", ") || "-";
            return `<tr>
              <td>${masa}</td>
              <td>${escapeHtml(classNameById[r.classId] || r.classId)}</td>
              <td>${escapeHtml(guru)}</td>
              <td>${r.presentCount}/${r.totalCount}</td>
              <td>${escapeHtml(absentNames)}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>
    </div>`;
});

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

// ---------- TAB WHATSAPP: templat peringatan kehadiran (meta/whatsapp) ----------
const WA_SAMPLE = {
  date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
  classes: [
    ...["T1 Berlian", "T1 Delima", "T3 Intan"].map((name, i) => ({ id: "x" + i, name })),
    ...Array.from({ length: 22 }, (_, i) => ({ id: "y" + i, name: `T${(i % 5) + 1} Kelas${i}` })),
  ],
};
WA_SAMPLE.updatedIds = new Set(WA_SAMPLE.classes.filter((c) => c.id.startsWith("y")).map((c) => c.id));

function renderWaPreview() {
  const { text } = buildWaMessage($("#wa-template").value || DEFAULT_WA_TEMPLATE, WA_SAMPLE);
  // Format asas WhatsApp utk pratonton: *tebal*, _condong_, ~garis~
  $("#wa-preview").innerHTML = escapeHtml(text)
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/(^|\s)_([^_\n]+)_/g, "$1<em>$2</em>")
    .replace(/~([^~\n]+)~/g, "<s>$1</s>")
    .replace(/\n/g, "<br>");
}

async function loadWaTab() {
  let d = {};
  try {
    const snap = await getDoc(doc(db, "meta", "whatsapp"));
    d = snap.exists() ? snap.data() : {};
  } catch {
    // guna lalai
  }
  $("#wa-template").value = d.template || DEFAULT_WA_TEMPLATE;
  $("#wat-template").value = d.templateTingkatan || DEFAULT_WA_TEMPLATE_TINGKATAN;
  $("#wa-chips").innerHTML = WA_PLACEHOLDERS.map(([k, d]) => `<button type="button" class="wa-chip" data-k="${k}" title="${escapeHtml(d)}">${k}</button>`).join("");
  $("#wat-chips").innerHTML = WA_PLACEHOLDERS_TINGKATAN.map(([k, d]) => `<button type="button" class="wa-chip" data-k="${k}" title="${escapeHtml(d)}">${k}</button>`).join("");
  renderWaPreview();
  renderWatPreview();
}

// ---------- Templat Status Tingkatan (meta/whatsapp.templateTingkatan) ----------
const WAT_SAMPLE = {
  tahap: "T3",
  date: WA_SAMPLE.date,
  classes: [
    { id: "a", name: "T3 Berlian", studentCount: 29 },
    { id: "b", name: "T3 Delima", studentCount: 34 },
    { id: "c", name: "T3 Intan", studentCount: 32 },
  ],
  attByClassId: new Map([
    ["a", { absentees: [{ name: "LUTHFIYYAH BINTI AHMAD", reason: "PB" }, { name: "IRHAM HAKIMI BIN ROSLI", reason: "PB" }] }],
    ["b", { absentees: [] }],
  ]),
};

function renderWatPreview() {
  const { text } = buildStatusTingkatan({ ...WAT_SAMPLE, template: $("#wat-template").value || DEFAULT_WA_TEMPLATE_TINGKATAN });
  $("#wat-preview").innerHTML = waPreviewHtml(text, escapeHtml);
}

$("#wat-template").addEventListener("input", renderWatPreview);
$("#wat-chips").addEventListener("click", (e) => {
  const k = e.target.closest(".wa-chip")?.dataset.k;
  if (!k) return;
  const ta = $("#wat-template");
  const pos = ta.selectionStart ?? ta.value.length;
  ta.value = ta.value.slice(0, pos) + k + ta.value.slice(ta.selectionEnd ?? pos);
  ta.focus();
  ta.selectionStart = ta.selectionEnd = pos + k.length;
  renderWatPreview();
});
$("#btn-wat-reset").addEventListener("click", () => {
  if (!confirm("Gantikan templat dengan templat lalai? (Belum disimpan sehingga tekan Simpan.)")) return;
  $("#wat-template").value = DEFAULT_WA_TEMPLATE_TINGKATAN;
  renderWatPreview();
});
$("#btn-wat-save").addEventListener("click", async () => {
  const templateTingkatan = $("#wat-template").value.trim();
  if (!templateTingkatan) return alert("Templat tidak boleh kosong.");
  if (!templateTingkatan.includes("{senarai}") && !confirm("Templat tiada {senarai} — senarai kelas tidak akan dipaparkan. Simpan juga?")) return;
  const btn = $("#btn-wat-save");
  btn.disabled = true;
  try {
    await fsSetDoc(doc(db, "meta", "whatsapp"), { templateTingkatan, savedAt: serverTimestamp() }, { merge: true });
    await bumpVersion("whatsapp");
    $("#wat-save-status").textContent = `Disimpan pada ${new Date().toLocaleString("ms-MY")}.`;
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

$("#wa-template").addEventListener("input", renderWaPreview);
$("#wa-chips").addEventListener("click", (e) => {
  const k = e.target.closest(".wa-chip")?.dataset.k;
  if (!k) return;
  const ta = $("#wa-template");
  const pos = ta.selectionStart ?? ta.value.length;
  ta.value = ta.value.slice(0, pos) + k + ta.value.slice(ta.selectionEnd ?? pos);
  ta.focus();
  ta.selectionStart = ta.selectionEnd = pos + k.length;
  renderWaPreview();
});
$("#btn-wa-reset").addEventListener("click", () => {
  if (!confirm("Gantikan templat dengan templat lalai? (Belum disimpan sehingga tekan Simpan.)")) return;
  $("#wa-template").value = DEFAULT_WA_TEMPLATE;
  renderWaPreview();
});
$("#btn-wa-save").addEventListener("click", async () => {
  const template = $("#wa-template").value.trim();
  if (!template) {
    alert("Templat tidak boleh kosong.");
    return;
  }
  if (!template.includes("{senarai}") && !confirm("Templat tiada {senarai} — senarai kelas tidak akan dipaparkan. Simpan juga?")) return;
  const btn = $("#btn-wa-save");
  btn.disabled = true;
  try {
    await fsSetDoc(doc(db, "meta", "whatsapp"), { template, savedAt: serverTimestamp() }, { merge: true });
    await bumpVersion("whatsapp");
    $("#wa-save-status").textContent = `Disimpan pada ${new Date().toLocaleString("ms-MY")}.`;
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});
$("#btn-wa-test").addEventListener("click", () => openWhatsApp(buildWaMessage($("#wa-template").value || DEFAULT_WA_TEMPLATE, WA_SAMPLE).text));
document.querySelector('.tab-btn[data-tab="whatsapp"]').addEventListener("click", () => {
  if (!$("#wa-chips").children.length) loadWaTab();
});


// ---------- TAB KEROSAKAN: senarai lokasi (meta/kerosakan) & senarai Pentadbir ----------
async function loadRkTab() {
  try {
    const snap = await getDoc(doc(db, "meta", "kerosakan"));
    const l = snap.exists() ? snap.data().lokasi : null;
    $("#rk-lokasi-list").value = (Array.isArray(l) && l.length ? l : DEFAULT_LOKASI).join("\n");
    $("#rk-lokasi-status").textContent = snap.exists() ? "" : "Senarai contoh — belum disimpan.";
  } catch {
    $("#rk-lokasi-list").value = DEFAULT_LOKASI.join("\n");
  }
  try {
    const staff = await loadStaff({ fresh: true });
    const p = staff.filter((s) => (s.extraRoles || []).includes("pentadbir"));
    $("#rk-pentadbir-list").innerHTML = p.length
      ? `<div class="team-chips">${p.map((s) => `<span class="role-badge role-extra">${escapeHtml(s.name)}</span>`).join(" ")}</div>`
      : '<p class="muted">Belum ada guru berperanan Pentadbir — hanya Admin boleh kemas kini status.</p>';
  } catch {
    $("#rk-pentadbir-list").innerHTML = "";
  }
}

document.querySelector('.tab-btn[data-tab="kerosakan"]').addEventListener("click", loadRkTab);
$("#btn-rk-lokasi-reset").addEventListener("click", () => {
  if (!confirm("Gantikan dengan senarai contoh? (Belum disimpan sehingga tekan Simpan.)")) return;
  $("#rk-lokasi-list").value = DEFAULT_LOKASI.join("\n");
});
$("#btn-rk-lokasi-save").addEventListener("click", async () => {
  const lokasi = [...new Set($("#rk-lokasi-list").value.split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean))];
  if (!lokasi.length) return alert("Senarai lokasi tidak boleh kosong.");
  const btn = $("#btn-rk-lokasi-save");
  btn.disabled = true;
  try {
    await fsSetDoc(doc(db, "meta", "kerosakan"), { lokasi, savedAt: serverTimestamp() }, { merge: true });
    await bumpVersion("kerosakanLokasi");
    $("#rk-lokasi-list").value = lokasi.join("\n");
    $("#rk-lokasi-status").textContent = `${lokasi.length} lokasi disimpan pada ${new Date().toLocaleString("ms-MY")}.`;
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

// ---------- TAB MENU: susun & sorok tab halaman Guru / Ketua GB (meta/menuTab) ----------
let menuDraft = null; // {guru: [{id,label,papar}], ketua: [...]}

function renderMenuEditor() {
  $("#menu-editor").innerHTML = Object.keys(MENU_TABS)
    .map(
      (page) => `
    <div class="menu-page" data-page="${page}">
      <p class="lbl">${escapeHtml(MENU_PAGE_LABELS[page])}</p>
      ${menuDraft[page]
        .map(
          (m, i, arr) => `
        <div class="menu-row ${m.papar ? "" : "off"}" data-i="${i}">
          <span class="menu-no">${i + 1}</span>
          <span class="menu-label">${escapeHtml(m.label)}${i === arr.findIndex((x) => x.papar) ? ' <span class="muted">(lalai)</span>' : ""}</span>
          <label class="menu-papar"><input type="checkbox" data-act="papar" ${m.papar ? "checked" : ""} /> Papar</label>
          <button type="button" class="btn btn-secondary btn-icon" data-act="up" ${i === 0 ? "disabled" : ""} title="Naik">▲</button>
          <button type="button" class="btn btn-secondary btn-icon" data-act="down" ${i === arr.length - 1 ? "disabled" : ""} title="Turun">▼</button>
        </div>`
        )
        .join("")}
    </div>`
    )
    .join("");
}

async function loadMenuTabEditor() {
  let saved = {};
  try {
    const snap = await getDoc(doc(db, "meta", "menuTab"));
    saved = snap.exists() ? snap.data() : {};
  } catch {
    // guna lalai
  }
  menuDraft = Object.fromEntries(Object.keys(MENU_TABS).map((p) => [p, resolveMenu(p, saved[p])]));
  renderMenuEditor();
}

document.querySelector('.tab-btn[data-tab="menu"]').addEventListener("click", () => menuDraft || loadMenuTabEditor());
$("#menu-editor").addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  const row = e.target.closest(".menu-row");
  if (!el || !row) return;
  const list = menuDraft[row.closest(".menu-page").dataset.page];
  const i = Number(row.dataset.i);
  const act = el.dataset.act;
  if (act === "papar") {
    list[i].papar = el.checked;
    if (!list.some((m) => m.papar)) {
      alert("Sekurang-kurangnya satu tab mesti dipapar.");
      list[i].papar = true;
    }
  } else if (act === "up" && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
  else if (act === "down" && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
  else return;
  renderMenuEditor();
});
$("#btn-menu-reset").addEventListener("click", () => {
  menuDraft = Object.fromEntries(Object.keys(MENU_TABS).map((p) => [p, resolveMenu(p, [])]));
  renderMenuEditor();
  $("#menu-status").textContent = "Susunan lalai — tekan Simpan Susunan untuk guna.";
});
$("#btn-menu-save").addEventListener("click", async () => {
  if (!menuDraft) return;
  const btn = $("#btn-menu-save");
  btn.disabled = true;
  try {
    const data = Object.fromEntries(Object.entries(menuDraft).map(([p, l]) => [p, l.map((m) => ({ id: m.id, papar: m.papar }))]));
    await fsSetDoc(doc(db, "meta", "menuTab"), { ...data, savedAt: serverTimestamp() });
    await bumpVersion("menuTab");
    $("#menu-status").textContent = `Disimpan pada ${new Date().toLocaleString("ms-MY")}. Pengguna akan melihat susunan baharu bila membuka semula halaman.`;
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

// ---------- TAB E-RELIEF: sumber Keberadaan Guru (meta/keberadaanSumber; status meta/keberadaanSync) ----------
async function loadEreliefTab() {
  try {
    const [src, sync] = await Promise.all([getDoc(doc(db, "meta", "keberadaanSumber")), getDoc(doc(db, "meta", "keberadaanSync"))]);
    const d = src.exists() ? src.data() : {};
    $("#kb-url").value = d.url || "";
    $("#kb-tab").value = d.tab || "e-Relief";
    const el = $("#kb-admin-sync");
    if (!sync.exists()) {
      el.className = "sync-status";
      el.textContent = src.exists() ? "Belum disegerak — Run pasangPencetusKeberadaan dalam Apps Script." : "Belum ditetapkan.";
      return;
    }
    const m = sync.data();
    const at = m.at?.toDate?.() || (m.at ? new Date(m.at) : null);
    const when = at ? at.toLocaleString("ms-MY") : "-";
    if (m.status === "ralat") {
      el.className = "sync-status ralat";
      el.textContent = `Segerak e-Relief GAGAL pada ${when}: ${m.error || ""}`;
    } else {
      el.className = "sync-status ok";
      el.textContent = `✓ Segerak terakhir ${when} — tab "${m.tab || "-"}", ${m.rekod ?? "?"} rekod, ${m.hari ?? "?"} hari bekerja (${m.hariIni ?? 0} guru hari ini). Lajur dikesan: ${(m.lajur || []).join(", ") || "-"}.`;
    }
  } catch (e) {
    $("#kb-admin-sync").textContent = `Gagal memuatkan: ${e.message}`;
  }
}

document.querySelector('.tab-btn[data-tab="erelief"]').addEventListener("click", loadEreliefTab);
$("#btn-kb-save").addEventListener("click", async () => {
  const url = $("#kb-url").value.trim();
  const tab = $("#kb-tab").value.trim() || "e-Relief";
  const sheetId = (url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/) || [])[1];
  if (!sheetId) return alert("Pautan Google Sheet tidak sah. Salin pautan penuh (https://docs.google.com/spreadsheets/d/...).");
  const btn = $("#btn-kb-save");
  btn.disabled = true;
  try {
    await fsSetDoc(doc(db, "meta", "keberadaanSumber"), { url, sheetId, tab, savedAt: serverTimestamp() });
    $("#kb-save-status").textContent = `Disimpan pada ${new Date().toLocaleString("ms-MY")}. Segerak seterusnya akan guna tetapan ini (dalam 15 minit).`;
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

// ---------- TAB MOEIS: folder Drive & URL Web App (meta/moeisSumber) ----------
async function loadMoeisTab() {
  try {
    const snap = await getDoc(doc(db, "meta", "moeisSumber"));
    const d = snap.exists() ? snap.data() : {};
    $("#moeis-folder-url").value = d.folderUrl || "";
    $("#moeis-webapp-url").value = d.webAppUrl || "";
  } catch (e) {
    $("#moeis-save-status").textContent = `Gagal memuatkan: ${e.message}`;
  }
}
document.querySelector('.tab-btn[data-tab="moeis"]').addEventListener("click", loadMoeisTab);
$("#btn-moeis-save").addEventListener("click", async () => {
  const folderUrl = $("#moeis-folder-url").value.trim();
  const webAppUrl = $("#moeis-webapp-url").value.trim();
  const folderId = (folderUrl.match(/\/folders\/([a-zA-Z0-9_-]+)/) || [])[1];
  if (!folderId) return alert("Pautan folder Google Drive tidak sah (https://drive.google.com/drive/folders/...).");
  if (webAppUrl && !/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(webAppUrl)) return alert("URL Web App mesti dalam bentuk https://script.google.com/macros/s/.../exec");
  const btn = $("#btn-moeis-save");
  btn.disabled = true;
  try {
    await fsSetDoc(doc(db, "meta", "moeisSumber"), { folderUrl, folderId, webAppUrl, savedAt: serverTimestamp() });
    $("#moeis-save-status").textContent = `Disimpan pada ${new Date().toLocaleString("ms-MY")}.`;
  } catch (e) {
    alert(`Gagal simpan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});
$("#btn-moeis-uji").addEventListener("click", async () => {
  const url = $("#moeis-webapp-url").value.trim();
  if (!url) return alert("Isi URL Web App dahulu.");
  $("#moeis-save-status").textContent = "Menguji...";
  try {
    const r = await (await fetch(url)).json();
    $("#moeis-save-status").textContent = r.ok ? `✓ Sambungan berjaya (${r.khidmat}).` : "Respons tidak dijangka.";
  } catch (e) {
    $("#moeis-save-status").textContent = `Gagal disambung: ${e.message}. Pastikan Web App di-deploy dengan akses "Anyone".`;
  }
});
