import { auth, db, googleProvider, ALLOWED_EMAIL_DOMAINS, AUTO_GURU_EMAIL_DOMAINS } from "./firebase-config.js";
import { ROLE_RANK } from "./staff.js";
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

function defaultRoleForEmail(email) {
  const lower = email?.toLowerCase() || "";
  const isAutoGuru = AUTO_GURU_EMAIL_DOMAINS.some((domain) => lower.endsWith(`@${domain}`));
  return isAutoGuru ? "guru" : "viewer";
}

function isAllowedEmail(email) {
  const lower = email?.toLowerCase() || "";
  return ALLOWED_EMAIL_DOMAINS.some((domain) => lower.endsWith(`@${domain}`));
}

// Rekod emailRoles yang Admin tetapkan utk e-mel ini dalam Senarai Guru ({role, extraRoles} atau null).
async function staffEntry(email) {
  try {
    const snap = await getDoc(doc(db, "emailRoles", email.toLowerCase()));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

// Cipta users/{uid} kali pertama log masuk, atau selaraskan peranan dgn Senarai Guru
// supaya e-mel kusess & DELIMA seorang guru sentiasa dapat peranan yang sama.
// Pulangkan profil terkini (+ extraRoles drpd Senarai Guru, cth. ["pentadbir"]).
async function ensureUserDoc(user) {
  const ref = doc(db, "users", user.uid);
  const [snap, entry] = await Promise.all([getDoc(ref), staffEntry(user.email)]);
  const extraRoles = Array.isArray(entry?.extraRoles) ? entry.extraRoles : [];
  return { ...(await syncRole(ref, snap, entry?.role || null, user)), extraRoles };
}

async function syncRole(ref, snap, staffRole, user) {
  if (!snap.exists()) {
    const profile = {
      name: user.displayName || "",
      email: user.email,
      role: staffRole || defaultRoleForEmail(user.email),
      createdAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  }
  const profile = snap.data();
  // Hanya NAIKKAN peranan (cth. akaun DELIMA viewer → guru/ketua). Jangan sekali-kali turunkan di
  // sini: penurunan dibuat oleh Admin (saveStaffMany kemas kini users/{uid} terus), dan rekod
  // Senarai Guru baharu (cth. drpd Google Sheet) boleh bermula dgn "guru" walaupun akaun itu Admin.
  if (staffRole && (ROLE_RANK[staffRole] ?? 0) > (ROLE_RANK[profile.role] ?? 0)) {
    try {
      await updateDoc(ref, { role: staffRole });
      return { ...profile, role: staffRole };
    } catch {
      // Abaikan — kekal peranan sedia ada.
    }
  }
  return profile;
}

export async function signIn() {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  if (!isAllowedEmail(user.email)) {
    await signOut(auth);
    const domainList = ALLOWED_EMAIL_DOMAINS.map((d) => `@${d}`).join(" / ");
    throw new Error(`Sila log masuk menggunakan e-mel ${domainList}`);
  }
  // Dokumen users/{uid} dicipta/diselaras dalam watchAuth (onAuthStateChanged).
  return user;
}

export function logOut() {
  return signOut(auth);
}

// callback(user, profile) dipanggil setiap kali status log masuk berubah.
// user & profile kedua-duanya null jika belum log masuk.
export function watchAuth(callback) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      callback(null, null);
      return;
    }
    if (!isAllowedEmail(user.email)) {
      // signIn() akan log keluar & papar amaran domain.
      callback(null, null);
      return;
    }
    let profile = null;
    try {
      profile = await ensureUserDoc(user);
    } catch (e) {
      console.error("Gagal sediakan profil pengguna:", e);
    }
    callback(user, profile);
  });
}

// Guna pada halaman yang wajib log masuk (guru.html, admin.html).
// Redirect ke index.html jika belum log masuk.
export function requireAuth(onReady) {
  return watchAuth((user, profile) => {
    if (!user) {
      window.location.href = "index.html";
      return;
    }
    onReady(user, profile);
  });
}

// Peranan (rendah → tinggi): viewer < guru < ketua (Ketua Guru Bertugas) < admin.
// "ketua" boleh buat semua yang "guru" boleh, tambah urus jadual guru bertugas mingguan.
export function canRecord(role) {
  return role === "guru" || role === "ketua" || role === "admin";
}

export function canManageDuty(role) {
  return role === "ketua" || role === "admin";
}

// Peranan tambahan (Senarai Guru → extraRoles), cth. hasExtraRole(profile, "pentadbir").
export function hasExtraRole(profile, r) {
  return (profile?.extraRoles || []).includes(r);
}

// Kemas kini status laporan kerosakan: Admin atau Pentadbir.
export function canUrusKerosakan(profile) {
  return profile?.role === "admin" || hasExtraRole(profile, "pentadbir");
}

// Guna pada guru.html — hanya role "guru"/"ketua"/"admin" boleh rekod kehadiran & 3K.
export function requireGuru(onReady) {
  return requireAuth((user, profile) => {
    if (!canRecord(profile?.role)) {
      alert("Akaun anda belum diberi akses Guru. Sila hubungi Admin.");
      window.location.href = "index.html";
      return;
    }
    onReady(user, profile);
  });
}

// Guna pada ketua.html — hanya Ketua Guru Bertugas / Admin boleh susun jadual bertugas.
export function requireKetua(onReady) {
  return requireAuth((user, profile) => {
    if (!canManageDuty(profile?.role)) {
      alert("Halaman ini hanya untuk Ketua Guru Bertugas atau Admin.");
      window.location.href = "index.html";
      return;
    }
    onReady(user, profile);
  });
}

export function requireAdmin(onReady) {
  return requireAuth((user, profile) => {
    if (profile?.role !== "admin") {
      alert("Halaman ini hanya untuk Admin.");
      window.location.href = "index.html";
      return;
    }
    onReady(user, profile);
  });
}
