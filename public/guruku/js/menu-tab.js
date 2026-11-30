import { db } from "./firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { cachedQuery } from "./cache.js";

// Susunan & paparan tab menu halaman Guru dan Ketua GB — ditetapkan Admin (tab Menu).
// Disimpan di meta/menuTab { guru: [{id, papar}], ketua: [{id, papar}] }, dicache (versi "menuTab").
// Tab yang tiada dlm tetapan (cth. tab baharu) dipapar di hujung mengikut susunan lalai.

export const MENU_TABS = {
  guru: [
    { id: "kehadiran", label: "Kehadiran" },
    { id: "laporan", label: "Laporan" },
    { id: "3k", label: "3K" },
    { id: "klinik", label: "Klinik" },
    { id: "jadual", label: "Jadual" },
    { id: "analisa", label: "Analisa" },
    { id: "kerosakan", label: "Kerosakan" },
    { id: "keberadaan", label: "Keberadaan" },
    { id: "moeis", label: "Hantar MOEIS" },
  ],
  ketua: [
    { id: "jadual", label: "Jadual" },
    { id: "kumpulan", label: "Kumpulan" },
    { id: "analisa", label: "Analisa" },
    { id: "senarai", label: "Senarai Guru" },
    { id: "tetapan", label: "Tetapan" },
  ],
};

export const MENU_PAGE_LABELS = { guru: "Halaman Guru", ketua: "Halaman Ketua Guru Bertugas" };

export function loadMenuTab() {
  return cachedQuery("menuTab", "menuTab", async () => {
    const snap = await getDoc(doc(db, "meta", "menuTab"));
    return snap.exists() ? snap.data() : {};
  }).catch(() => ({}));
}

// Gabung tetapan tersimpan dgn senarai lalai → [{id, label, papar}] ikut susunan akhir.
export function resolveMenu(page, saved) {
  const defs = MENU_TABS[page] || [];
  const byId = new Map(defs.map((d) => [d.id, d]));
  const out = [];
  (Array.isArray(saved) ? saved : []).forEach((s) => {
    const d = byId.get(s?.id);
    if (!d || out.some((o) => o.id === d.id)) return;
    out.push({ ...d, papar: s.papar !== false });
  });
  defs.forEach((d) => out.some((o) => o.id === d.id) || out.push({ ...d, papar: true }));
  return out;
}

// Susun semula butang .tab-btn dlm .tabs ikut tetapan Admin & sorok tab yg tidak dipapar, kemudian
// paparkan bar tab (disorok dlm HTML supaya susunan lalai tidak berkelip). Tab aktif TIDAK ditukar di
// sini — pemanggil klik tab pertama yg dipapar selepas datanya siap (lihat activateFirstTab).
export async function applyMenuTab(page) {
  const bar = document.querySelector(".tabs");
  if (!bar) return;
  const safety = setTimeout(() => (bar.style.visibility = ""), 4000); // Firestore lambat → papar juga
  try {
    const cfg = await loadMenuTab();
    resolveMenu(page, cfg[page]).forEach((m) => {
      const btn = bar.querySelector(`.tab-btn[data-tab="${m.id}"]`);
      if (!btn) return;
      bar.appendChild(btn); // pindah ke hujung → ikut susunan
      btn.hidden = !m.papar;
    });
    const n = bar.querySelectorAll(".tab-btn:not([hidden])").length || 1;
    bar.style.setProperty("--tab-cols", String(n));
    bar.style.setProperty("--tab-cols-m", String(n <= 4 ? n : Math.ceil(n / 2)));
  } finally {
    clearTimeout(safety);
    bar.style.visibility = "";
  }
}

// Buka tab pertama yg dipapar (ikut susunan Admin). force=false: hanya jika tab aktif disorok.
export function activateFirstTab({ force = true } = {}) {
  const first = document.querySelector(".tabs .tab-btn:not([hidden])");
  const active = document.querySelector(".tabs .tab-btn.active");
  if (first && first !== active && (force || !active || active.hidden)) first.click();
}
