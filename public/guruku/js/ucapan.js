import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { icon } from "./icons.js";
import { weekForDate, kodMinggu, addDays } from "./weeks.js";
import { loadDutyForDate, loadDutySettings, giliranMinggu, uniqueNames } from "./duty.js";
import { loadStaff } from "./staff.js";
import { canManageDuty } from "./auth.js";
import { tarikhPanjang } from "./keberadaan.js";
import { generateUcapanPagiPdf } from "./report-pdf.js";

// Tab Ucapan Pagi (guru.html): guru bertugas mencatat ucapan semasa perhimpunan pagi dan mengeksport laporan PDF.
//   ucapanPagi/{id} : date, nama (siapa yang berucap), ucapan, by, byName, createdAt, updatedAt?, updatedByName?
// SATU dokumen setiap ucapan (bukan satu setiap hari) supaya dua guru boleh mencatat serentak tanpa saling menimpa.
// Pencatat boleh mengubah / memadam catatannya sendiri; Ketua Guru Bertugas dan Admin boleh mengubah semua.

const $ = (sel) => document.querySelector(sel);
const HAD_NAMA = 120;
const HAD_UCAPAN = 6000;

let me = null; // {uid, name, urus}
let weeks = [];
let loaded = false;
let items = [];
let bertugas = null; // maklumat guru bertugas bagi tarikh dipilih
let editId = null;

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML.replace(/"/g, "&quot;");
}

function todayStr() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const masa = (t) => (t?.toMillis ? t.toMillis() : t?.seconds ? t.seconds * 1000 : 0);
const rapi = (s) => String(s || "").replace(/\s+/g, " ").trim();
// Baris baharu dikekalkan (satu perkara sebaris); ruang di hujung baris dan baris kosong berlebihan dibuang.
const rapiUcapan = (s) => String(s || "").replace(/\r/g, "").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();

// ---------- Draf: catatan yang belum disimpan tidak hilang jika halaman dimuat semula ----------
const kunciDraf = () => `guruku-ucapan-draf:${me.uid}`;
function simpanDraf() {
  if (editId) return;
  try {
    const nama = $("#up-nama").value;
    const ucapan = $("#up-ucapan").value;
    if (nama.trim() || ucapan.trim()) localStorage.setItem(kunciDraf(), JSON.stringify({ date: $("#up-date").value, nama, ucapan }));
    else localStorage.removeItem(kunciDraf());
  } catch {
    // localStorage disekat: draf tidak disimpan
  }
}
function bacaDraf() {
  try {
    return JSON.parse(localStorage.getItem(kunciDraf()) || "null");
  } catch {
    return null;
  }
}

// ---------- Mula ----------
export function initUcapan(user, profile, weeksList) {
  me = { uid: user.uid, name: profile?.name || user.displayName || user.email, urus: canManageDuty(profile?.role) };
  weeks = weeksList;
  $("#up-date").value = todayStr();
  document.querySelector('.tab-btn[data-tab="ucapan"]').addEventListener("click", () => {
    if (loaded) return;
    loaded = true;
    const draf = bacaDraf();
    if (draf) {
      if (draf.date) $("#up-date").value = draf.date;
      $("#up-nama").value = draf.nama || "";
      $("#up-ucapan").value = draf.ucapan || "";
      $("#up-status").textContent = "Catatan yang belum disimpan dipulihkan.";
    }
    muatNama();
    render();
  });
}

// Cadangan nama: Senarai Guru. Nama lain (cth. pengawas, penceramah jemputan) boleh ditaip terus.
async function muatNama() {
  try {
    const staff = await loadStaff();
    $("#up-nama-senarai").innerHTML = staff.map((s) => `<option value="${escapeHtml(s.name)}"></option>`).join("");
  } catch {
    // cadangan sahaja; borang tetap boleh digunakan
  }
}

async function maklumatBertugas(date) {
  const w = weekForDate(weeks, date);
  const hasil = { minggu: w ? kodMinggu(w) : "", kumpulan: "", ketua: "", guru: [], pengucap: [] };
  if (!w) return hasil;
  try {
    const jadual = await loadDutyForDate(weeks, date);
    const entries = jadual?.entries || [];
    hasil.guru = uniqueNames(entries);
    hasil.pengucap = uniqueNames(entries.filter((e) => /UCAPAN/i.test(e.tugasan || "")));
    let teamId = jadual?.roster.teamId;
    if (!teamId) teamId = giliranMinggu(await loadDutySettings(Number(w.mondayDate.slice(0, 4))), w.week)?.teamId;
    const team = teamId ? await getDoc(doc(db, "dutyTeams", teamId)) : null;
    if (team?.exists()) {
      hasil.kumpulan = team.data().name || "";
      hasil.ketua = team.data().ketuaName || "";
    }
  } catch {
    // jadual tidak dapat dibaca: laporan masih boleh dijana tanpa maklumat ini
  }
  return hasil;
}

// ---------- Senarai ----------
async function render() {
  const date = $("#up-date").value;
  if (!date) return;
  $("#up-list").innerHTML = '<p class="muted">Memuatkan...</p>';
  $("#btn-up-pdf").disabled = true;
  try {
    const [snap, info] = await Promise.all([getDocs(query(collection(db, "ucapanPagi"), where("date", "==", date))), maklumatBertugas(date)]);
    if ($("#up-date").value !== date) return; // tarikh sudah ditukar semasa memuat
    items = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => masa(a.createdAt) - masa(b.createdAt));
    bertugas = info;
  } catch (e) {
    $("#up-list").innerHTML = `<p class="muted">Gagal memuatkan: ${escapeHtml(e.message)}</p>`;
    return;
  }
  renderBertugas();
  renderList();
}

function renderBertugas() {
  const el = $("#up-bertugas");
  el.innerHTML = bertugas.pengucap.length
    ? `<span class="muted">Bertugas Ucapan Pagi:</span> ${bertugas.pengucap.map((n) => `<button type="button" class="up-cip" data-nama="${escapeHtml(n)}" title="Isi nama ini">${escapeHtml(n)}</button>`).join(" ")}`
    : "";
  el.hidden = !bertugas.pengucap.length;
}

function renderList() {
  const date = $("#up-date").value;
  $("#up-tajuk").textContent = `${tarikhPanjang(date)} (${items.length} ucapan)`;
  $("#btn-up-pdf").disabled = !items.length;
  $("#up-list").innerHTML = items.length
    ? items
        .map((r, i) => {
          const boleh = me.urus || r.by === me.uid;
          return `
      <article class="up-item" data-id="${escapeHtml(r.id)}">
        <h4>${i + 1}. ${escapeHtml(r.nama)}</h4>
        <p class="up-teks">${escapeHtml(r.ucapan)}</p>
        <p class="muted up-oleh">Dicatat oleh ${escapeHtml(r.byName || "-")}${r.updatedByName ? `, dikemas kini oleh ${escapeHtml(r.updatedByName)}` : ""}</p>
        ${
          boleh
            ? `<div class="actions">
          <button class="btn btn-secondary" type="button" data-action="edit">${icon("edit")} Ubah</button>
          <button class="btn btn-danger" type="button" data-action="delete">${icon("trash", "c62828")} Padam</button>
        </div>`
            : ""
        }
      </article>`;
        })
        .join("")
    : '<p class="muted">Belum ada ucapan dicatat untuk tarikh ini.</p>';
}

// ---------- Borang ----------
function setEdit(item) {
  editId = item?.id || null;
  $("#up-form-tajuk").textContent = item ? "Ubah Ucapan" : "Catat Ucapan";
  $("#btn-up-simpan-label").textContent = item ? "Kemas Kini Ucapan" : "Simpan Ucapan";
  $("#btn-up-batal").hidden = !item;
  $("#up-nama").value = item?.nama || "";
  $("#up-ucapan").value = item?.ucapan || "";
}

const adaIsi = () => !!($("#up-nama").value.trim() || $("#up-ucapan").value.trim());

function tukarTarikh() {
  if (!$("#up-date").value) $("#up-date").value = todayStr();
  if (editId) setEdit(null); // catatan yang diubah milik tarikh lama
  $("#up-status").textContent = "";
  simpanDraf();
  render();
}

// Hari bekerja sebelum / berikut.
function lompat(arah) {
  let d = $("#up-date").value || todayStr();
  do d = addDays(d, arah);
  while ([0, 6].includes(new Date(`${d}T00:00:00`).getDay()));
  $("#up-date").value = d;
  tukarTarikh();
}

$("#up-date").addEventListener("change", tukarTarikh);
$("#up-prev").addEventListener("click", () => lompat(-1));
$("#up-next").addEventListener("click", () => lompat(1));
$("#up-nama").addEventListener("input", simpanDraf);
$("#up-ucapan").addEventListener("input", simpanDraf);
$("#up-bertugas").addEventListener("click", (e) => {
  const cip = e.target.closest(".up-cip");
  if (!cip) return;
  $("#up-nama").value = cip.dataset.nama;
  simpanDraf();
  $("#up-ucapan").focus();
});
$("#btn-up-batal").addEventListener("click", () => {
  setEdit(null);
  $("#up-status").textContent = "";
});

$("#btn-up-simpan").addEventListener("click", async () => {
  const date = $("#up-date").value;
  const nama = rapi($("#up-nama").value).slice(0, HAD_NAMA);
  const ucapan = rapiUcapan($("#up-ucapan").value).slice(0, HAD_UCAPAN);
  const status = $("#up-status");
  if (!nama || !ucapan) {
    status.textContent = !nama ? "Sila isi nama yang berucap." : "Sila isi ucapan atau maklumat yang disampaikan.";
    (!nama ? $("#up-nama") : $("#up-ucapan")).focus();
    return;
  }
  const btn = $("#btn-up-simpan");
  btn.disabled = true;
  status.textContent = "Menyimpan...";
  try {
    if (editId) await updateDoc(doc(db, "ucapanPagi", editId), { nama, ucapan, updatedAt: serverTimestamp(), updatedByName: me.name });
    else await addDoc(collection(db, "ucapanPagi"), { date, nama, ucapan, by: me.uid, byName: me.name, createdAt: serverTimestamp() });
    setEdit(null);
    simpanDraf();
    status.textContent = `Ucapan ${nama} disimpan.`;
    await render();
  } catch (e) {
    status.textContent = `Gagal simpan: ${e.message}. Catatan anda masih ada dalam borang.`;
  } finally {
    btn.disabled = false;
  }
});

$("#up-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const item = items.find((r) => r.id === btn.closest(".up-item").dataset.id);
  if (!item) return;
  if (btn.dataset.action === "edit") {
    if (!editId && adaIsi() && !confirm("Borang masih mengandungi catatan yang belum disimpan. Gantikan dengan ucapan ini?")) return;
    setEdit(item);
    $("#up-status").textContent = "";
    $("#up-borang").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (!confirm(`Padam ucapan ${item.nama}? Tindakan ini tidak boleh dibatalkan.`)) return;
  try {
    await deleteDoc(doc(db, "ucapanPagi", item.id));
    if (editId === item.id) setEdit(null);
    $("#up-status").textContent = `Ucapan ${item.nama} dipadam.`;
    await render();
  } catch (err) {
    alert(`Gagal padam: ${err.message}`);
  }
});

// ---------- PDF ----------
$("#btn-up-pdf").addEventListener("click", () => {
  if (!items.length) return;
  // Fon PDF hanya mempunyai huruf Latin: beritahu guru jika ada tulisan lain (cth. Jawi, Cina) yang akan tertinggal.
  const bukanLatin = items.some((r) => /[^\p{Script=Latin}\P{L}]/u.test(`${r.nama}${r.ucapan}`));
  if (bukanLatin && !confirm("Ucapan mengandungi tulisan bukan Rumi (cth. Jawi atau Cina) yang tidak dapat dicetak dalam PDF. Teruskan tanpa tulisan itu?")) return;
  if (adaIsi() && !confirm("Borang masih mengandungi catatan yang belum disimpan, dan tidak akan masuk dalam laporan. Teruskan?")) return;
  generateUcapanPagiPdf({
    date: $("#up-date").value,
    minggu: bertugas.minggu,
    kumpulan: bertugas.kumpulan,
    ketua: bertugas.ketua,
    guruBertugas: bertugas.guru,
    pencatat: [...new Set(items.map((r) => r.byName).filter(Boolean))],
    rows: items.map((r) => ({ nama: r.nama, ucapan: r.ucapan })),
  });
});
