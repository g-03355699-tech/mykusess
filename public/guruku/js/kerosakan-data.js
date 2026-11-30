import { db } from "./firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { cachedQuery } from "./cache.js";

// Data & tetapan laporan kerosakan (tanpa DOM — diguna guru.js melalui kerosakan.js, dan admin.js).
export const DEFAULT_LOKASI = [
  "Blok Pentadbiran",
  "Blok Akademik A",
  "Blok Akademik B",
  "Blok Akademik C",
  "Makmal Sains",
  "Makmal Komputer",
  "Pusat Sumber",
  "Bilik Guru",
  "Surau",
  "Dewan Besar",
  "Dewan Makan",
  "Asrama Putera",
  "Asrama Puteri",
  "Kantin",
  "Padang & Gelanggang",
  "Tandas",
  "Kawasan Luar / Laluan",
  "Lain-lain",
];

export const KATEGORI = [
  { id: "ELEKTRIK", label: "Elektrik", icon: "bulb" },
  { id: "PAIP", label: "Paip & Air", icon: "droplet" },
  { id: "PERABOT", label: "Perabot", icon: "armchair" },
  { id: "BANGUNAN", label: "Bangunan", icon: "building" },
  { id: "ICT", label: "ICT", icon: "device-desktop" },
  { id: "LAIN", label: "Lain-lain", icon: "dots" },
];

export const STATUS_LABEL = { BAHARU: "Baharu", TINDAKAN: "Dalam Tindakan", SELESAI: "Selesai" };

export function loadLokasiKerosakan() {
  return cachedQuery("kerosakanLokasi", "kerosakanLokasi", async () => {
    const snap = await getDoc(doc(db, "meta", "kerosakan"));
    const l = snap.exists() ? snap.data().lokasi : null;
    return { lokasi: Array.isArray(l) && l.length ? l : DEFAULT_LOKASI };
  })
    .then((d) => d.lokasi || DEFAULT_LOKASI)
    .catch(() => DEFAULT_LOKASI);
}
