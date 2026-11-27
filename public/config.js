// ===============================================
//  MyKUSESS — Senarai Aplikasi
//  Tambah app baharu: salin satu blok { ... } dan ubah.
//  peranan: "guru", "warden", "ibubapa", "murid"
// ===============================================

const PORTAL = {
  nama: "MyKUSESS",
  versi: "1.1.0",          // naikkan setiap kali kemaskini
  tarikhVersi: "28 Nov 2026",
  sekolah: "SM Sains Kuala Selangor",
  hubungi: "https://wa.me/60193002591",
};

const APPS = [
  {
    id: "guruku",
    nama: "Guruku",
    keterangan: "Aplikasi pengurusan untuk guru",
    ikon: "👩‍🏫",
    warna: "#2563eb",
    url: "https://gurukusess.web.app",
    peranan: ["guru"],
  },
  {
    id: "kelasku",
    nama: "Kelasku",
    keterangan: "Yuran murid, resit & surat MC untuk guru kelas",
    ikon: "🏫",
    warna: "#0d9488",
    url: "https://GANTI-URL-KELASKU",
    peranan: ["guru"],
  },
  {
    id: "wardenku",
    nama: "Wardenku",
    keterangan: "Pengurusan asrama untuk warden",
    ikon: "🛏️",
    warna: "#7c3aed",
    url: "https://wardenkusess.web.app",
    peranan: ["warden"],
  },
  {
    id: "pbdku",
    nama: "PBDku",
    keterangan: "Muat turun laporan PBD anak dengan ID DELIMa murid",
    ikon: "📄",
    warna: "#0891b2",
    url: "https://script.google.com/macros/s/AKfycbxK2RLdI2U6wATCyL9MejUUmC5QW7vqCmr_lYHbPveZOI58J07rSn0uV89G80C3UYyKqQ/exec",
    peranan: ["ibubapa", "murid"],
    nota: "Gagal dibuka? Buka dalam tetingkap Incognito dan log masuk dengan ID DELIMa anak sahaja.",
  },
  {
    id: "sidia",
    nama: "SiDIA",
    keterangan: "Sistem SiDIA",
    ikon: "📊",
    warna: "#ea580c",
    url: "https://GANTI-URL-SIDIA",
    peranan: ["guru", "ibubapa", "murid"],
  },
];
