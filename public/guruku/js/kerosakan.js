import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  updateDoc,
  serverTimestamp,
  getCountFromServer,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { icon } from "./icons.js";
import { openWhatsApp } from "./whatsapp.js";
import { generateKerosakanPdf } from "./report-pdf.js";
import { canUrusKerosakan } from "./auth.js";
import { DEFAULT_LOKASI, KATEGORI, STATUS_LABEL, loadLokasiKerosakan } from "./kerosakan-data.js";

// Tab Kerosakan (guru.html): guru lapor kerosakan; Admin / Pentadbir kemas kini status.
//   kerosakan/{id}        : tarikh, lokasi, butiran, kategori, keterangan, tahap, status, catatan,
//                           thumb (gambar kecil ~10 KB, data URL), adaGambar, reportedBy, reportedByName,
//                           createdAt, updatedAt, updatedByName, selesaiPada
//   kerosakanGambar/{id}  : data (gambar penuh dikecilkan ~100–300 KB, data URL) — dibaca bila gambar ditekan
//   meta/kerosakan        : lokasi: [] — senarai lokasi (Admin → tab Kerosakan), dicache (versi "kerosakanLokasi")
// Gambar disimpan dlm Firestore (bukan Storage) supaya kekal dlm pelan percuma Spark.

const STATUS_CLASS = { BAHARU: "s-baru", TINDAKAN: "s-tindakan", SELESAI: "s-selesai" };
const FILTER_LABEL = { buka: "Belum selesai", selesai: "Selesai", semua: "Semua laporan (terkini)", saya: "Laporan saya" };
const HAD_SENARAI = 50;

const $ = (sel) => document.querySelector(sel);

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function todayStr() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function tarikhPapar(s) {
  const [y, m, d] = (s || "").split("-");
  return y ? `${d}/${m}/${y}` : "-";
}

const kategoriLabel = (id) => KATEGORI.find((k) => k.id === id)?.label || id || "-";
const lokasiPenuh = (r) => [r.lokasi, r.butiran].filter(Boolean).join(" — ");
const isJpegDataUrl = (s) => typeof s === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const masa = (t) => (t?.toMillis ? t.toMillis() : t?.seconds ? t.seconds * 1000 : 0);

// ---------- Gambar: kecilkan dlm pelayar (kanvas → JPEG) ----------
function bacaImej(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gambar tidak dapat dibaca. Sila cuba gambar lain (JPG/PNG)."));
    };
    img.src = url;
  });
}

function keJpeg(img, maxDim, quality) {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

async function kecilkanGambar(file) {
  const { img, url } = await bacaImej(file);
  try {
    let full = "";
    for (const [dim, q] of [[1280, 0.7], [1024, 0.6], [800, 0.55], [640, 0.5]]) {
      full = keJpeg(img, dim, q);
      if (full.length < 700000) break; // dokumen Firestore maks 1 MB
    }
    return { full, thumb: keJpeg(img, 200, 0.6) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- Mesej WhatsApp ----------
function waMessage(r) {
  return [
    `*LAPORAN KEROSAKAN*${r.tahap === "SEGERA" ? " ⚠️ *SEGERA*" : ""}`,
    "",
    `*Kategori:* ${kategoriLabel(r.kategori)}`,
    `*Lokasi:* ${lokasiPenuh(r)}`,
    `*Keterangan:* ${r.keterangan}`,
    `*Dilapor oleh:* ${r.reportedByName || "-"} (${tarikhPapar(r.tarikh)})`,
    `*Status:* ${STATUS_LABEL[r.status] || r.status}`,
    ...(r.catatan ? [`*Tindakan:* ${r.catatan}`] : []),
    "",
    "Semak / kemas kini status di:",
    new URL("guru.html?tab=kerosakan", location.href).href,   // relatif kepada halaman semasa (akar atau subfolder)
  ].join("\n");
}

// ---------- Tab ----------
let me = null; // {uid, name, urus}
let lokasiList = DEFAULT_LOKASI;
let kategori = "";
let tahap = "BIASA";
let foto = null; // {full, thumb}
let filter = "buka";
let items = [];
let lastSent = null;
let loaded = false;

export function initKerosakan(user, profile) {
  me = { uid: user.uid, name: profile?.name || user.displayName || user.email, urus: canUrusKerosakan(profile) };
  $("#rk-kategori").innerHTML = KATEGORI.map(
    (k) => `<button type="button" class="kat-btn" data-k="${k.id}" role="radio">${icon(k.icon)}<span>${escapeHtml(k.label)}</span></button>`
  ).join("");
  document.querySelector('.tab-btn[data-tab="kerosakan"]').addEventListener("click", () => {
    if (!loaded) {
      loaded = true;
      loadLokasi();
      refresh();
    }
  });
}

async function loadLokasi() {
  lokasiList = await loadLokasiKerosakan();
  const cur = $("#rk-lokasi").value;
  $("#rk-lokasi").innerHTML =
    '<option value="">Pilih lokasi...</option>' + lokasiList.map((l) => `<option ${l === cur ? "selected" : ""}>${escapeHtml(l)}</option>`).join("");
}

$("#rk-kategori").addEventListener("click", (e) => {
  const b = e.target.closest(".kat-btn");
  if (!b) return;
  kategori = b.dataset.k;
  document.querySelectorAll("#rk-kategori .kat-btn").forEach((x) => x.classList.toggle("active", x === b));
});

$("#rk-tahap").addEventListener("click", (e) => {
  const b = e.target.closest(".seg-btn");
  if (!b) return;
  tahap = b.dataset.tahap;
  document.querySelectorAll("#rk-tahap .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
});

function renderFoto() {
  $("#rk-foto-thumb").hidden = !foto;
  $("#rk-foto-img").src = foto ? foto.thumb : "";
  $("#rk-foto-label").textContent = foto ? "Tukar Gambar" : "Ambil / Pilih Gambar";
  $("#rk-foto-info").textContent = foto ? `Gambar dikecilkan: ${Math.round((foto.full.length * 3) / 4 / 1024)} KB` : "";
}

$("#rk-foto").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  $("#rk-foto-info").textContent = "Memproses gambar...";
  try {
    foto = await kecilkanGambar(file);
  } catch (err) {
    foto = null;
    alert(err.message);
  }
  renderFoto();
});

$("#rk-foto-del").addEventListener("click", () => {
  foto = null;
  renderFoto();
});

$("#btn-rk-hantar").addEventListener("click", async () => {
  const lokasi = $("#rk-lokasi").value;
  const butiran = $("#rk-butiran").value.replace(/\s+/g, " ").trim();
  const keterangan = $("#rk-keterangan").value.trim();
  if (!lokasi) return alert("Sila pilih lokasi.");
  if (!kategori) return alert("Sila pilih kategori kerosakan.");
  if (!keterangan) return alert("Sila isi keterangan kerosakan.");
  const btn = $("#btn-rk-hantar");
  btn.disabled = true;
  try {
    const ref = doc(collection(db, "kerosakan"));
    const data = {
      tarikh: todayStr(),
      lokasi,
      butiran,
      kategori,
      keterangan,
      tahap,
      status: "BAHARU",
      catatan: "",
      thumb: foto ? foto.thumb : "",
      adaGambar: !!foto,
      reportedBy: me.uid,
      reportedByName: me.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const b = writeBatch(db);
    b.set(ref, data);
    if (foto) b.set(doc(db, "kerosakanGambar", ref.id), { data: foto.full, createdAt: serverTimestamp() });
    await b.commit();
    lastSent = { id: ref.id, ...data };
    $("#rk-sent-msg").innerHTML = `✅ Laporan <strong>${escapeHtml(kategoriLabel(kategori))}</strong> di ${escapeHtml(lokasiPenuh(data))} dihantar.${
      tahap === "SEGERA" ? " Laporan <strong>SEGERA</strong> — maklumkan kepada pentadbir melalui WhatsApp:" : ""
    }`;
    $("#rk-sent").hidden = false;
    $("#rk-sent").classList.toggle("segera", tahap === "SEGERA");
    // Kosongkan borang (lokasi dikekalkan — mudah lapor beberapa kerosakan di tempat sama).
    $("#rk-butiran").value = "";
    $("#rk-keterangan").value = "";
    kategori = "";
    document.querySelectorAll("#rk-kategori .kat-btn").forEach((x) => x.classList.remove("active"));
    $("#rk-tahap .seg-btn[data-tahap='BIASA']").click();
    foto = null;
    renderFoto();
    await refresh();
  } catch (e) {
    alert(`Gagal hantar laporan: ${e.message}`);
  } finally {
    btn.disabled = false;
  }
});

$("#btn-rk-sent-wa").addEventListener("click", () => lastSent && openWhatsApp(waMessage(lastSent)));

// ---------- Senarai ----------
async function loadSummary() {
  const col = collection(db, "kerosakan");
  try {
    const counts = await Promise.all(
      Object.keys(STATUS_LABEL).map((s) => getCountFromServer(query(col, where("status", "==", s))).then((r) => [s, r.data().count]))
    );
    $("#rk-sum").innerHTML = counts
      .map(([s, n]) => `<div class="${STATUS_CLASS[s]}"><strong>${n}</strong>${escapeHtml(STATUS_LABEL[s])}</div>`)
      .join("");
  } catch {
    $("#rk-sum").innerHTML = "";
  }
}

async function loadList() {
  const col = collection(db, "kerosakan");
  $("#rk-status-line").textContent = "Memuatkan...";
  let q;
  if (filter === "buka") q = query(col, where("status", "in", ["BAHARU", "TINDAKAN"]));
  else if (filter === "selesai") q = query(col, where("status", "==", "SELESAI"), orderBy("updatedAt", "desc"), limit(HAD_SENARAI));
  else if (filter === "semua") q = query(col, orderBy("createdAt", "desc"), limit(HAD_SENARAI));
  else q = query(col, where("reportedBy", "==", me.uid));
  try {
    const snap = await getDocs(q);
    items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (filter === "selesai") items.sort((a, b) => masa(b.updatedAt) - masa(a.updatedAt));
    else if (filter === "buka")
      // Segera dahulu, kemudian Baharu sebelum Dalam Tindakan, kemudian terkini.
      items.sort((a, b) => (b.tahap === "SEGERA") - (a.tahap === "SEGERA") || (a.status === "TINDAKAN") - (b.status === "TINDAKAN") || masa(b.createdAt) - masa(a.createdAt));
    else items.sort((a, b) => masa(b.createdAt) - masa(a.createdAt));
    $("#rk-status-line").textContent = items.length
      ? `${items.length} laporan${(filter === "selesai" || filter === "semua") && items.length >= HAD_SENARAI ? ` (${HAD_SENARAI} terkini)` : ""}.`
      : filter === "buka"
        ? "Tiada kerosakan yang belum selesai. 👍"
        : "Tiada laporan.";
  } catch (e) {
    items = [];
    $("#rk-status-line").textContent = `Gagal memuatkan: ${e.message}`;
  }
  renderList();
}

function refresh() {
  return Promise.all([loadSummary(), loadList()]);
}

function bolehPadam(r) {
  return me.urus || (r.reportedBy === me.uid && r.status === "BAHARU");
}

function renderList() {
  $("#rk-list").innerHTML = items
    .map((r) => {
      const kat = KATEGORI.find((k) => k.id === r.kategori);
      return `
      <div class="rk-item ${STATUS_CLASS[r.status] || ""}" data-id="${escapeHtml(r.id)}">
        ${isJpegDataUrl(r.thumb) ? `<button type="button" class="rk-thumb" data-act="foto" title="Lihat gambar"><img src="${r.thumb}" alt="Gambar kerosakan" /></button>` : ""}
        <div class="rk-body">
          <div class="rk-top">
            <span class="rk-title">${kat ? icon(kat.icon) : ""} ${escapeHtml(kategoriLabel(r.kategori))}${r.tahap === "SEGERA" ? ' <span class="tag-segera">SEGERA</span>' : ""}</span>
            <span class="st">${escapeHtml((STATUS_LABEL[r.status] || r.status || "").toUpperCase())}</span>
          </div>
          <div class="rk-desc">${escapeHtml(r.keterangan)}</div>
          <div class="rk-meta">📍 ${escapeHtml(lokasiPenuh(r))}<br>${escapeHtml(tarikhPapar(r.tarikh))} · ${escapeHtml(r.reportedByName || "-")}</div>
          ${r.catatan ? `<div class="rk-note"><strong>Tindakan:</strong> ${escapeHtml(r.catatan)}${r.updatedByName ? ` <span class="muted">— ${escapeHtml(r.updatedByName)}</span>` : ""}</div>` : ""}
          <div class="rk-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-act="wa">${icon("whatsapp")} WhatsApp</button>
            ${bolehPadam(r) ? `<button type="button" class="btn btn-danger btn-sm" data-act="padam">${icon("trash", "c62828")} Padam</button>` : ""}
          </div>
          ${
            me.urus
              ? `<details class="rk-urus">
            <summary>Kemas Kini Status (Admin / Pentadbir)</summary>
            <div class="field"><select class="rk-status-pilih">${Object.entries(STATUS_LABEL)
              .map(([k, v]) => `<option value="${k}" ${k === r.status ? "selected" : ""}>${v}</option>`)
              .join("")}</select></div>
            <div class="field"><input type="text" class="rk-catatan" maxlength="300" placeholder="Catatan tindakan (cth. kontraktor dimaklumkan)" value="${escapeHtml(r.catatan || "")}" /></div>
            <button type="button" class="btn btn-primary btn-block" data-act="simpan">Kemas Kini Status</button>
          </details>`
              : ""
          }
        </div>
      </div>`;
    })
    .join("");
}

$("#rk-filter").addEventListener("click", (e) => {
  const b = e.target.closest(".rk-pill");
  if (!b || b.dataset.f === filter) return;
  filter = b.dataset.f;
  document.querySelectorAll("#rk-filter .rk-pill").forEach((x) => x.classList.toggle("active", x === b));
  loadList();
});

$("#rk-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-act]");
  const row = e.target.closest(".rk-item");
  if (!btn || !row) return;
  const r = items.find((x) => x.id === row.dataset.id);
  if (!r) return;
  const act = btn.dataset.act;
  if (act === "wa") {
    openWhatsApp(waMessage(r));
  } else if (act === "foto") {
    bukaGambar(r);
  } else if (act === "padam") {
    if (!confirm(`Padam laporan ${kategoriLabel(r.kategori)} di ${lokasiPenuh(r)}?`)) return;
    try {
      const b = writeBatch(db);
      if (r.adaGambar) b.delete(doc(db, "kerosakanGambar", r.id));
      b.delete(doc(db, "kerosakan", r.id));
      await b.commit();
      await refresh();
    } catch (err) {
      alert(`Gagal padam: ${err.message}`);
    }
  } else if (act === "simpan") {
    const status = row.querySelector(".rk-status-pilih").value;
    const catatan = row.querySelector(".rk-catatan").value.replace(/\s+/g, " ").trim();
    btn.disabled = true;
    try {
      const data = { status, catatan, updatedAt: serverTimestamp(), updatedByName: me.name };
      if (status === "SELESAI" && r.status !== "SELESAI") data.selesaiPada = todayStr();
      await updateDoc(doc(db, "kerosakan", r.id), data);
      await refresh();
    } catch (err) {
      alert(`Gagal kemas kini: ${err.message}`);
      btn.disabled = false;
    }
  }
});

async function bukaGambar(r) {
  const box = $("#rk-lightbox");
  const img = $("#rk-lightbox-img");
  img.src = r.thumb;
  $("#rk-lightbox-msg").textContent = "Memuatkan gambar penuh...";
  box.hidden = false;
  try {
    const snap = await getDoc(doc(db, "kerosakanGambar", r.id));
    const data = snap.exists() ? snap.data().data : null;
    if (isJpegDataUrl(data)) img.src = data;
    $("#rk-lightbox-msg").textContent = `${kategoriLabel(r.kategori)} · ${lokasiPenuh(r)}`;
  } catch {
    $("#rk-lightbox-msg").textContent = "Gagal memuatkan gambar penuh.";
  }
}

$("#rk-lightbox").addEventListener("click", () => {
  $("#rk-lightbox").hidden = true;
  $("#rk-lightbox-img").src = "";
});

$("#btn-rk-pdf").addEventListener("click", () =>
  generateKerosakanPdf({
    tajuk: FILTER_LABEL[filter],
    rows: items.map((r) => ({
      tarikh: tarikhPapar(r.tarikh),
      lokasi: lokasiPenuh(r),
      kategori: kategoriLabel(r.kategori),
      keterangan: r.keterangan || "",
      tahap: r.tahap === "SEGERA" ? "SEGERA" : "BIASA",
      status: r.status,
      statusLabel: STATUS_LABEL[r.status] || r.status,
      catatan: [r.catatan, r.selesaiPada ? `Selesai ${tarikhPapar(r.selesaiPada)}` : ""].filter(Boolean).join(" · "),
      pelapor: r.reportedByName || "-",
    })),
  })
);
