import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Cache pelayar (localStorage) utk koleksi yang jarang berubah — jimat kuota bacaan Firestore
// (pelan Spark: 50k reads/hari). Setiap halaman hanya baca SATU dokumen meta/dataVersion
// ({students, classes, weeks, reasons, klinikReasons, staff, dutyRoster: Timestamp}); jika versi
// koleksi sama dgn yang dicache, data diambil drpd localStorage tanpa bacaan Firestore.
// Penulis (admin.js, ketua.js, Apps Script) WAJIB panggil bumpVersion(...) selepas menulis.

const PREFIX = "hadirkusess-cache-v1:";
let versionsPromise = null;

export function loadVersions() {
  if (!versionsPromise) {
    versionsPromise = getDoc(doc(db, "meta", "dataVersion"))
      .then((s) => (s.exists() ? s.data() : {}))
      .catch(() => ({}));
  }
  return versionsPromise;
}

function verString(v) {
  if (!v) return "0";
  if (typeof v.toMillis === "function") return String(v.toMillis());
  if (typeof v.seconds === "number") return String(v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6));
  return String(v);
}

// key       : kunci cache unik (cth. "students", "dutyRoster:2026")
// field     : medan versi dlm meta/dataVersion
// run       : async () => data (mesti boleh JSON — array objek biasa)
// maxAgeMs  : had umur cache walaupun versi sama (utk data yg ditulis tanpa bumpVersion)
export async function cachedQuery(key, field, run, { maxAgeMs = 7 * 24 * 3600 * 1000 } = {}) {
  const ver = verString((await loadVersions())[field]);
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw) {
      const c = JSON.parse(raw);
      if (c.ver === ver && Date.now() - (c.at || 0) < maxAgeMs) return c.data;
    }
  } catch {
    // localStorage tiada / rosak — baca terus drpd Firestore
  }
  const data = await run();
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ ver, at: Date.now(), data }));
  } catch {
    // penuh / disekat — abaikan
  }
  return data;
}

// Paksa semakan semula versi (1 bacaan) — cth. bila buka tab yg perlu data terkini.
export function refreshVersions() {
  versionsPromise = null;
}

// Tandakan koleksi telah berubah supaya semua pelayar ambil data baharu (1 tulisan).
export async function bumpVersion(...fields) {
  const uniq = [...new Set(fields.filter(Boolean))];
  if (!uniq.length) return;
  await setDoc(doc(db, "meta", "dataVersion"), Object.fromEntries(uniq.map((f) => [f, serverTimestamp()])), { merge: true });
  versionsPromise = null;
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX) && uniq.some((f) => k === PREFIX + f || k.startsWith(PREFIX + f + ":")))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // abaikan
  }
}

// Koleksi yang dicache (nama medan versi = nama koleksi).
export const CACHED_COLLECTIONS = new Set(["students", "classes", "weeks", "reasons", "klinikReasons", "staff", "dutyRoster"]);

// Tukar QuerySnapshot → array objek biasa utk cache.
export function snapToArray(snap) {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
