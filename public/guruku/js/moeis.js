import { db, auth } from "./firebase-config.js";
import { collection, doc, getDoc, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Tab "Hantar MOEIS" (guru.html): guru menghantar PDF laporan kehadiran bulanan (drpd MOEIS) ke
// folder Google Drive sekolah melalui Apps Script Web App (apps-script/HantarMoeis.gs), yang
// menyimpannya ke TINGKATAN n / folder kelas / "T1 BERLIAN - NOVEMBER 2026.pdf" (salinan jika sudah ada).
//   meta/moeisSumber          : folderUrl, folderId, webAppUrl (Admin → tab MOEIS)
//   moeis/{tahun}_{bulan}_{classId} : kelas, fileName, laluan, url, olehNama, at, bil (ditulis Apps Script)

const $ = (sel) => document.querySelector(sel);
const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
const HAD_MB = 10;

let classes = [];
let sumber = null;
let fail = null; // File
let loaded = false;
let statusMap = new Map(); // classId → rekod moeis
let popKelas = null; // kelas yang popup hantarnya sedang dibuka (tekan kotak kelas dlm Status Penghantaran)
let popFail = null; // File yang dipilih dlm popup
let popSibuk = false; // sedang menghantar: popup tidak boleh ditutup

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

const tahapOf = (name) => name.split(" ")[0] || name;
const subOf = (name) => (name.includes(" ") ? name.slice(name.indexOf(" ") + 1) : name);
const nomborTing = (t) => String(t).replace(/\D/g, "");

function bulanDipilih() {
  const [y, m] = ($("#moeis-bulan").value || "").split("-").map(Number);
  return { tahun: y, bulan: m };
}

export function initMoeis(allClasses) {
  classes = allClasses;
  // 12 bulan terakhir; lalai: bulan lepas pada 1–10 hb (laporan biasanya dihantar awal bulan), selainnya bulan ini.
  const now = new Date();
  const lalai = new Date(now.getFullYear(), now.getMonth() - (now.getDate() <= 10 ? 1 : 0), 1);
  const opts = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const v = `${d.getFullYear()}-${d.getMonth() + 1}`;
    opts.push(`<option value="${v}" ${d.getTime() === lalai.getTime() ? "selected" : ""}>${BULAN[d.getMonth()]} ${d.getFullYear()}</option>`);
  }
  $("#moeis-bulan").innerHTML = opts.join("");
  kemasNavBulan();
  const tahapList = [...new Set(classes.map((c) => tahapOf(c.name)))].sort((a, b) => a.localeCompare(b, "ms", { numeric: true }));
  $("#moeis-ting").innerHTML =
    '<option value="">Pilih tingkatan...</option>' + tahapList.map((t) => `<option value="${escapeHtml(t)}">Tingkatan ${escapeHtml(nomborTing(t) || t)}</option>`).join("");
  renderKelas();
  document.querySelector('.tab-btn[data-tab="moeis"]').addEventListener("click", () => {
    if (loaded) return;
    loaded = true;
    loadSumber();
    loadStatus();
  });
}

async function loadSumber() {
  try {
    const snap = await getDoc(doc(db, "meta", "moeisSumber"));
    sumber = snap.exists() ? snap.data() : null;
  } catch {
    sumber = null;
  }
  const link = $("#moeis-folder");
  link.hidden = !sumber?.folderUrl;
  if (sumber?.folderUrl) link.href = sumber.folderUrl;
  if (!sumber?.webAppUrl) $("#moeis-msg").innerHTML = '<span class="moeis-ralat">Penghantaran belum disediakan oleh Admin (Panel Admin → tab MOEIS).</span>';
  renderPreview();
}

function renderKelas() {
  const t = $("#moeis-ting").value;
  const list = classes.filter((c) => tahapOf(c.name) === t).sort((a, b) => a.name.localeCompare(b.name, "ms"));
  $("#moeis-kelas").innerHTML =
    `<option value="">${t ? "Pilih kelas..." : "Pilih tingkatan dahulu"}</option>` +
    list.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  $("#moeis-kelas").disabled = !t;
  renderPreview();
}

// Nama fail & folder destinasi bagi satu kelas pada bulan yang dipilih.
function namaFailBagi(c) {
  const { tahun, bulan } = bulanDipilih();
  if (!c || !bulan) return null;
  const n = nomborTing(tahapOf(c.name));
  return { c, n, nama: `T${n} ${subOf(c.name).toUpperCase()} - ${BULAN[bulan - 1].toUpperCase()} ${tahun}.pdf` };
}

function namaFail() {
  return namaFailBagi(classes.find((x) => x.id === $("#moeis-kelas").value));
}

const destinasiHtml = (f) =>
  `Akan disimpan sebagai:<br><b>Drive › TINGKATAN ${escapeHtml(f.n)} › folder ${escapeHtml(f.n + subOf(f.c.name).toUpperCase())} › ${escapeHtml(f.nama)}</b>`;

// Fail yang dipilih mesti PDF dan tidak melebihi had. Pulangkan mesej ralat, atau "" jika boleh dihantar.
function ralatFail(f) {
  if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return "Sila pilih fail PDF.";
  if (f.size > HAD_MB * 1024 * 1024) return `Fail melebihi ${HAD_MB} MB.`;
  return "";
}

const saizFail = (f) => `${Math.max(1, Math.round(f.size / 1024))} KB · PDF`;

function renderPreview() {
  const f = namaFail();
  const rec = f ? statusMap.get(f.c.id) : null;
  $("#moeis-dest").hidden = !f;
  if (f) {
    $("#moeis-dest").innerHTML = destinasiHtml(f);
  }
  $("#moeis-ada").hidden = !rec;
  if (rec) {
    $("#moeis-ada").textContent = `ℹ️ Laporan bulan ini untuk kelas ini sudah dihantar (${tarikh(rec.at)} oleh ${rec.olehNama || "-"}). Fail baharu akan disimpan sebagai salinan — fail lama tidak dipadam.`;
  }
  $("#btn-moeis-hantar").disabled = !(f && fail && sumber?.webAppUrl);
}

function tarikh(at) {
  const d = at?.toDate?.() || (at ? new Date(at) : null);
  return d ? d.toLocaleDateString("ms-MY", { day: "numeric", month: "numeric" }) : "-";
}

$("#moeis-ting").addEventListener("change", renderKelas);
$("#moeis-kelas").addEventListener("change", renderPreview);
$("#moeis-bulan").addEventListener("change", () => {
  kemasNavBulan();
  $("#moeis-status-msg").textContent = "";
  renderPreview();
  loadStatus();
});

// Butang ‹ › di sisi pilihan bulan. Senarai bulan disusun terbaharu dahulu: ‹ = bulan sebelum (ke bawah senarai).
function kemasNavBulan() {
  const sel = $("#moeis-bulan");
  $("#moeis-bulan-prev").disabled = sel.selectedIndex >= sel.options.length - 1;
  $("#moeis-bulan-next").disabled = sel.selectedIndex <= 0;
}

function alihBulan(langkah) {
  const sel = $("#moeis-bulan");
  const i = sel.selectedIndex + langkah;
  if (i < 0 || i >= sel.options.length) return;
  sel.selectedIndex = i;
  sel.dispatchEvent(new Event("change"));
}

$("#moeis-bulan-prev").addEventListener("click", () => alihBulan(1));
$("#moeis-bulan-next").addEventListener("click", () => alihBulan(-1));

$("#moeis-fail").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  e.target.value = "";
  if (!f) return;
  const ralat = ralatFail(f);
  if (ralat) return alert(ralat);
  fail = f;
  $("#moeis-fail-info").hidden = false;
  $("#moeis-fail-nama").textContent = f.name;
  $("#moeis-fail-saiz").textContent = saizFail(f);
  $("#moeis-fail-label").textContent = "Tukar Fail PDF";
  renderPreview();
});

function keBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(new Error("Fail tidak dapat dibaca."));
    r.readAsDataURL(file);
  });
}

// Hantar PDF satu kelas bagi bulan yang dipilih ke Apps Script (yang menyimpannya ke Drive & menulis moeis/{...}).
// Pulangkan jawapan {url, laluan, fileName}; lontar ralat jika gagal.
async function hantarPdf(c, file) {
  const { tahun, bulan } = bulanDipilih();
  const [idToken, data] = await Promise.all([auth.currentUser.getIdToken(), keBase64(file)]);
  // text/plain (permintaan "mudah") — tiada CORS preflight ke Apps Script.
  const res = await fetch(sumber.webAppUrl, {
    method: "POST",
    body: JSON.stringify({ idToken, tingkatan: tahapOf(c.name), kelas: subOf(c.name), classId: c.id, tahun, bulan, data }),
  });
  const out = await res.json().catch(() => ({ ok: false, error: `Respons tidak sah (${res.status}).` }));
  if (!out.ok) throw new Error(out.error || "Gagal menghantar.");
  return out;
}

const berjayaHtml = (out) =>
  `<span class="moeis-ok">✅ Berjaya dihantar: <a href="${escapeHtml(out.url)}" target="_blank" rel="noopener">${escapeHtml(out.laluan || out.fileName)}</a></span>`;

$("#btn-moeis-hantar").addEventListener("click", async () => {
  const f = namaFail();
  if (!f || !fail || !sumber?.webAppUrl) return;
  const btn = $("#btn-moeis-hantar");
  btn.disabled = true;
  $("#btn-moeis-label").textContent = "Menghantar...";
  $("#moeis-msg").textContent = "";
  try {
    const out = await hantarPdf(f.c, fail);
    $("#moeis-msg").innerHTML = berjayaHtml(out);
    fail = null;
    $("#moeis-fail-info").hidden = true;
    $("#moeis-fail-label").textContent = "Pilih Fail PDF";
    await loadStatus();
  } catch (e) {
    $("#moeis-msg").innerHTML = `<span class="moeis-ralat">Gagal: ${escapeHtml(e.message)}</span>`;
  } finally {
    $("#btn-moeis-label").textContent = "Hantar ke Google Drive";
    renderPreview();
  }
});

// Status penghantaran bulan dipilih: semua kelas ikut tingkatan (1 pertanyaan, ~1 bacaan setiap kelas sudah hantar).
async function loadStatus() {
  const { tahun, bulan } = bulanDipilih();
  if (!bulan) return;
  $("#moeis-status-tajuk").textContent = `${BULAN[bulan - 1]} ${tahun}`;
  try {
    const snap = await getDocs(query(collection(db, "moeis"), where("tahun", "==", tahun), where("bulan", "==", bulan)));
    statusMap = new Map(snap.docs.map((d) => [d.data().classId, d.data()]));
  } catch (e) {
    $("#moeis-status").innerHTML = `<p class="muted">Gagal memuatkan status: ${escapeHtml(e.message)}</p>`;
    return;
  }
  const sudah = classes.filter((c) => statusMap.has(c.id)).length;
  $("#moeis-sum").innerHTML = `<div class="s3-bar"><i style="width:${classes.length ? Math.round((sudah / classes.length) * 100) : 0}%"></i></div><span>${sudah} / ${classes.length} kelas</span>`;
  const groups = new Map();
  [...classes].sort((a, b) => a.name.localeCompare(b.name, "ms", { numeric: true })).forEach((c) => {
    const t = tahapOf(c.name);
    if (!groups.has(t)) groups.set(t, []);
    groups.get(t).push(c);
  });
  $("#moeis-status").innerHTML = [...groups.entries()]
    .map(
      ([t, list]) => `
      <p class="lbl">Tingkatan ${escapeHtml(nomborTing(t) || t)}</p>
      <div class="moeis-grid">${list
        .map((c) => {
          const r = statusMap.get(c.id);
          const nama = escapeHtml(c.name.replace(/^T/, ""));
          // Sudah dihantar (hijau): paparan sahaja. Belum: butang yang membuka popup hantar bagi kelas itu.
          return r
            ? `<div class="moeis-st ok">${nama}<small>✓ ${escapeHtml(tarikh(r.at))} · ${escapeHtml((r.olehNama || "").split(" ")[0])}</small></div>`
            : `<button type="button" class="moeis-st" data-kelas="${escapeHtml(c.id)}" aria-label="Hantar laporan ${nama}">${nama}<small>Belum · tekan</small></button>`;
        })
        .join("")}</div>`
    )
    .join("");
  renderPreview();
}

// ---------- Popup hantar bagi satu kelas (tekan kotak kelas yang belum dihantar) ----------
function lukisPopup() {
  const f = namaFailBagi(popKelas);
  if (!f) return;
  const { tahun, bulan } = bulanDipilih();
  $("#mo-tajuk").textContent = `Hantar Laporan · ${popKelas.name.replace(/^T/, "")}`;
  $("#mo-bulan").textContent = `${BULAN[bulan - 1]} ${tahun}`;
  $("#mo-dest").innerHTML = destinasiHtml(f);
  $("#mo-fail-info").hidden = !popFail;
  if (popFail) {
    $("#mo-fail-nama").textContent = popFail.name;
    $("#mo-fail-saiz").textContent = saizFail(popFail);
  }
  $("#mo-fail-label").textContent = popFail ? "Tukar Fail PDF" : "Pilih Fail PDF";
  $("#btn-mo-label").textContent = popSibuk ? "Menghantar..." : "Hantar ke Google Drive";
  $("#btn-mo-hantar").disabled = popSibuk || !popFail || !sumber?.webAppUrl;
  $("#btn-mo-batal").disabled = popSibuk;
}

function bukaPopup(c) {
  popKelas = c;
  popFail = null;
  popSibuk = false;
  $("#mo-msg").innerHTML = sumber?.webAppUrl ? "" : '<span class="moeis-ralat">Penghantaran belum disediakan oleh Admin (Panel Admin → tab MOEIS).</span>';
  lukisPopup();
  $("#mo-pop").hidden = false;
  document.body.classList.add("mo-buka");
}

function tutupPopup() {
  if (popSibuk) return; // jangan tutup semasa fail sedang dihantar
  popKelas = null;
  popFail = null;
  $("#mo-pop").hidden = true;
  document.body.classList.remove("mo-buka");
}

$("#moeis-status").addEventListener("click", (e) => {
  const kotak = e.target.closest("button.moeis-st[data-kelas]");
  const c = kotak && classes.find((x) => x.id === kotak.dataset.kelas);
  if (c && !statusMap.has(c.id)) bukaPopup(c);
});

$("#mo-fail").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  e.target.value = "";
  if (!f || !popKelas) return;
  const ralat = ralatFail(f);
  if (ralat) {
    $("#mo-msg").innerHTML = `<span class="moeis-ralat">${escapeHtml(ralat)}</span>`;
    return;
  }
  popFail = f;
  $("#mo-msg").textContent = "";
  lukisPopup();
});

$("#btn-mo-hantar").addEventListener("click", async () => {
  if (!popKelas || !popFail || popSibuk || !sumber?.webAppUrl) return;
  const c = popKelas;
  popSibuk = true;
  $("#mo-msg").textContent = "";
  lukisPopup();
  try {
    const out = await hantarPdf(c, popFail);
    popSibuk = false;
    tutupPopup();
    $("#moeis-status-msg").innerHTML = berjayaHtml(out);
    await loadStatus(); // kotak kelas itu bertukar hijau
  } catch (e) {
    popSibuk = false;
    $("#mo-msg").innerHTML = `<span class="moeis-ralat">Gagal: ${escapeHtml(e.message)}</span>`;
    lukisPopup();
  }
});

$("#btn-mo-batal").addEventListener("click", tutupPopup);
$("#mo-x").addEventListener("click", tutupPopup);
$("#mo-latar").addEventListener("click", tutupPopup);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && popKelas) tutupPopup();
});
