import { db } from "./firebase-config.js";
import { collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { cachedQuery, snapToArray } from "./cache.js";

// Senarai Guru induk (diurus Admin, tab Guru):
//   staff/{id}          : name, emails: [kusess, delima, ...] (huruf kecil), role
//   emailRoles/{email}  : role, extraRoles, staffId, name — salinan peranan ikut e-mel, supaya peraturan
//                         Firestore boleh benarkan akaun mana-mana e-mel guru tersebut ambil
//                         peranan yang sama semasa log masuk (lihat firestore.rules & auth.js).
// Senarai ini juga sumber nama guru untuk jadual Ketua Guru Bertugas.

export const STAFF_ROLES = ["guru", "ketua", "admin"];

export const ROLE_LABELS = {
  viewer: "Viewer",
  guru: "Guru",
  ketua: "Ketua Guru Bertugas",
  admin: "Admin",
};

export const ROLE_RANK = { viewer: 0, guru: 1, ketua: 2, admin: 3 };

// Peranan TAMBAHAN (boleh digabung dgn peranan utama di atas — seorang guru boleh jadi Guru/Ketua GB/
// Admin DAN Pentadbir). Disimpan dlm staff.extraRoles & emailRoles.extraRoles; peraturan Firestore
// membacanya terus drpd emailRoles/{e-mel sendiri}.
export const EXTRA_ROLES = { pentadbir: "Pentadbir" };
export const EXTRA_ROLE_DESC = { pentadbir: "urus laporan kerosakan (status & tindakan)" };

export function higherRole(a, b) {
  return (ROLE_RANK[a] ?? 0) >= (ROLE_RANK[b] ?? 0) ? a : b;
}

// Nama untuk padanan akaun: buang "KPM-Guru" (akhiran nama paparan akaun DELIMA), gelaran
// di depan (PN./EN./TN./HAJAH/HJ./CIKGU/...), seragamkan BT/BTE → BINTI, huruf besar & ruang tunggal.
// PENTING: kekalkan sama dgn normName() dalam apps-script/SyncSenaraiGuru.gs.
const TITLE_RE = /^(CIKGU|CG|PUAN|PN|ENCIK|EN|TUAN|TN|HAJAH|HAJI|HJH|HJ|DR|USTAZ|USTAZAH|MR|MRS|MS)\.?\s+/;

export function normName(name) {
  let n = (name || "")
    .toUpperCase()
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, "")
    .replace(/\bKPM\s*-?\s*GURU\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  while (TITLE_RE.test(n)) n = n.replace(TITLE_RE, "");
  return n.replace(/\b(BT|BTE)\b\.?/g, "BINTI").replace(/\s+/g, " ").trim();
}

export function cleanEmail(email) {
  return (email || "").replace(/[\s\u200B-\u200F\u202A-\u202E]/g, "").toLowerCase();
}

// { fresh: true } = baca terus (Panel Admin). Lain-lain guna cache (versi "staff", maks 6 jam kerana
// segerak Google Sheet versi lama mungkin tidak menaikkan versi).
export async function loadStaff({ fresh = false } = {}) {
  const run = async () => snapToArray(await getDocs(query(collection(db, "staff"), orderBy("name")))).map((s) => ({ emails: [], role: "guru", extraRoles: [], ...s, updatedAt: null }));
  return fresh ? run() : cachedQuery("staff", "staff", run, { maxAgeMs: 6 * 3600 * 1000 });
}
