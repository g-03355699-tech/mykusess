import { db } from "./firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { weekForDate, weekCode, addDays } from "./weeks.js";
import { rosterDocId } from "./duty.js";
import { generateKeberadaanPdf } from "./report-pdf.js";

// Tab Keberadaan (guru.html): guru yang tiada di sekolah (cuti / urusan rasmi) mengikut tarikh,
// disegerak drpd sheet e-Relief (AppSheet) oleh apps-script/SyncKeberadaan.gs.
//   keberadaan/{YYYY-MM-DD} : date, entries: [{nama, jenis, kod, kategori ("CUTI"|"RASMI"), penganjur,
//                             tempat, nota, relief, mula, akhir}], updatedAt
//   meta/keberadaanSync     : at, status, rekod, hari, error (status segerak)
// Bacaan: 1 dokumen sehari (+1 status); PDF minggu: 5 hari + jadual & kumpulan guru bertugas.

const $ = (sel) => document.querySelector(sel);
const HARI = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];

let weeks = [];
let loaded = false;
let current = { date: "", entries: [] };
const cache = new Map(); // tarikh → entries (dlm sesi halaman)

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function todayStr() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function parts(s) {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d, dt: new Date(y, m - 1, d) };
}

export function tarikhPanjang(s) {
  const { y, m, d, dt } = parts(s);
  return `${HARI[dt.getDay()]}, ${d} ${BULAN[m - 1]} ${y}`;
}

const dm = (s) => {
  const { m, d } = parts(s);
  return `${d}/${m}`;
};

// Bil. hari bekerja antara dua tarikh (termasuk kedua-duanya).
function hariBekerja(a, b) {
  let n = 0;
  for (let d = a; d <= b; d = addDays(d, 1)) if (![0, 6].includes(parts(d).dt.getDay())) n++;
  return n;
}

const julat = (e) => (e.mula && e.akhir && e.mula !== e.akhir ? `${dm(e.mula)}–${dm(e.akhir)}` : dm(e.mula || current.date));
const reliefPendek = (r) => (/^ya/i.test(r || "") ? "Ya" : r ? "Tidak" : "-");

async function loadDay(date) {
  if (cache.has(date)) return cache.get(date);
  const snap = await getDoc(doc(db, "keberadaan", date));
  const entries = snap.exists() ? snap.data().entries || [] : [];
  cache.set(date, entries);
  return entries;
}

export function initKeberadaan(weeksList) {
  weeks = weeksList;
  $("#kb-date").value = todayStr();
  document.querySelector('.tab-btn[data-tab="keberadaan"]').addEventListener("click", () => {
    if (loaded) return;
    loaded = true;
    loadStatus();
    render();
  });
}

async function loadStatus() {
  const el = $("#kb-sync");
  try {
    const snap = await getDoc(doc(db, "meta", "keberadaanSync"));
    if (!snap.exists()) {
      el.className = "kb-sync ralat";
      el.textContent = "Segerak e-Relief belum dipasang. Sila hubungi Admin.";
      return;
    }
    const m = snap.data();
    const at = m.at?.toDate?.() || (m.at ? new Date(m.at) : null);
    const masa = at ? at.toLocaleString("ms-MY", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "-";
    el.className = m.status === "ralat" ? "kb-sync ralat" : "kb-sync";
    el.textContent = m.status === "ralat" ? `Segerak e-Relief GAGAL (${masa}): ${m.error || ""}` : `✓ Disegerak daripada e-Relief · ${masa}`;
  } catch {
    el.textContent = "";
  }
}

function itemHtml(e, date) {
  const multi = e.mula && e.akhir && e.mula !== e.akhir;
  const meta = [
    multi ? `Hari ${hariBekerja(e.mula, date)} daripada ${hariBekerja(e.mula, e.akhir)} (${julat(e)})` : "",
    e.penganjur ? `Penganjur: ${e.penganjur}` : "",
    e.nota ? `Nota: ${e.nota}` : "",
    e.relief ? `Relief: ${/^ya/i.test(e.relief) ? "ya" : e.relief.replace(/^tidak\.?\s*/i, "tidak ").trim()}` : "",
  ].filter(Boolean);
  return `
    <div class="kb-item ${e.kategori === "CUTI" ? "cuti" : "rasmi"}">
      <div class="kb-top"><span class="kb-nama">${escapeHtml(e.nama)}</span>${e.kod ? `<span class="kb-code">${escapeHtml(e.kod)}</span>` : ""}</div>
      <div class="kb-tujuan">${escapeHtml([e.jenis, e.tempat].filter(Boolean).join(" — "))}</div>
      ${meta.length ? `<div class="kb-meta">${escapeHtml(meta.join(" · "))}</div>` : ""}
    </div>`;
}

async function render() {
  const date = $("#kb-date").value || todayStr();
  const body = $("#kb-body");
  if ([0, 6].includes(parts(date).dt.getDay())) {
    current = { date, entries: [] };
    $("#kb-sum").innerHTML = "";
    body.innerHTML = '<p class="muted kb-kosong">Hujung minggu — tiada rekod.</p>';
    return;
  }
  body.innerHTML = '<p class="muted">Memuatkan...</p>';
  let entries;
  try {
    entries = await loadDay(date);
  } catch (e) {
    body.innerHTML = `<p class="muted">Gagal memuatkan: ${escapeHtml(e.message)}</p>`;
    return;
  }
  if (date !== ($("#kb-date").value || todayStr())) return; // tarikh sudah ditukar
  current = { date, entries };
  const rasmi = entries.filter((e) => e.kategori !== "CUTI");
  const cuti = entries.filter((e) => e.kategori === "CUTI");
  $("#kb-sum").innerHTML = `
    <div class="kb-s-jumlah"><strong>${entries.length}</strong>Jumlah guru</div>
    <div class="kb-s-rasmi"><strong>${rasmi.length}</strong>Urusan rasmi</div>
    <div class="kb-s-cuti"><strong>${cuti.length}</strong>Cuti</div>`;
  if (!entries.length) {
    body.innerHTML = '<p class="muted kb-kosong">Tiada rekod guru keluar / bercuti pada tarikh ini. 👍</p>';
    return;
  }
  body.innerHTML =
    (rasmi.length ? `<p class="lbl">Urusan Rasmi (${rasmi.length})</p>${rasmi.map((e) => itemHtml(e, date)).join("")}` : "") +
    (cuti.length ? `<p class="lbl">Cuti (${cuti.length})</p>${cuti.map((e) => itemHtml(e, date)).join("")}` : "");
}

$("#kb-date").addEventListener("change", render);
$("#kb-prev").addEventListener("click", () => geser(-1));
$("#kb-next").addEventListener("click", () => geser(1));

// Lompat hari bekerja sebelum/berikut.
function geser(n) {
  let d = $("#kb-date").value || todayStr();
  do d = addDays(d, n);
  while ([0, 6].includes(parts(d).dt.getDay()));
  $("#kb-date").value = d;
  render();
}

function rowsFor(entries) {
  return entries.map((e) => ({
    nama: e.nama,
    jenis: `${e.jenis}${e.kod ? ` (${e.kod})` : ""}`,
    penganjur: e.penganjur || "-",
    tempat: e.tempat || "-",
    tarikh: julat(e),
    relief: reliefPendek(e.relief),
  }));
}

// Kumpulan & KGB minggu itu (drpd jadual guru bertugas yg disimpan).
async function kumpulanMinggu(w) {
  if (!w) return {};
  try {
    const r = await getDoc(doc(db, "dutyRoster", rosterDocId(w.mondayDate.slice(0, 4), w.week)));
    if (!r.exists()) return {};
    const teamId = r.data().teamId;
    const t = teamId ? await getDoc(doc(db, "dutyTeams", teamId)) : null;
    return t?.exists() ? { kumpulan: t.data().name || "", ketua: t.data().ketuaName || "" } : { ketua: r.data().savedByName || "" };
  } catch {
    return {};
  }
}

$("#btn-kb-pdf-hari").addEventListener("click", async () => {
  const date = current.date || todayStr();
  const w = weekForDate(weeks, date);
  generateKeberadaanPdf({
    tajuk: `LAPORAN KEBERADAAN GURU — ${tarikhPanjang(date).toUpperCase()}`,
    julatLabel: tarikhPanjang(date),
    kodMinggu: w ? weekCode(weeks, w.week) : "",
    ...(await kumpulanMinggu(w)),
    days: [{ label: tarikhPanjang(date).toUpperCase(), rows: rowsFor(current.entries) }],
    fail: `Keberadaan_Guru_${date}`,
  });
});

$("#btn-kb-pdf-minggu").addEventListener("click", async () => {
  const btn = $("#btn-kb-pdf-minggu");
  const date = $("#kb-date").value || todayStr();
  const w = weekForDate(weeks, date);
  // Isnin minggu e-RPH; jika tarikh tiada dlm senarai minggu, Isnin minggu kalendar.
  const dt = parts(date).dt;
  const isnin = w ? w.mondayDate : addDays(date, -((dt.getDay() + 6) % 7));
  const dates = [0, 1, 2, 3, 4].map((i) => addDays(isnin, i));
  btn.disabled = true;
  try {
    const [lists, kumpulan] = await Promise.all([Promise.all(dates.map(loadDay)), kumpulanMinggu(w)]);
    const { d: d1, m: m1, y } = parts(dates[0]);
    const { d: d5, m: m5 } = parts(dates[4]);
    generateKeberadaanPdf({
      tajuk: `LAPORAN KEBERADAAN GURU${w ? ` — MINGGU ${weekCode(weeks, w.week)}` : ""}`,
      julatLabel: m1 === m5 ? `${d1} – ${d5} ${BULAN[m5 - 1]} ${y}` : `${d1} ${BULAN[m1 - 1]} – ${d5} ${BULAN[m5 - 1]} ${y}`,
      kodMinggu: w ? weekCode(weeks, w.week) : "",
      ...kumpulan,
      days: dates.map((d, i) => ({ label: tarikhPanjang(d).toUpperCase(), rows: rowsFor(lists[i]) })),
      fail: `Keberadaan_Guru_${w ? weekCode(weeks, w.week).replace("/", "_") : isnin}`,
    });
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});
