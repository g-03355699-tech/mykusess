// ===============================================
//  e-Relief (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/erelief/) + Firebase Authentication (Google).
//  Data: Google Sheet (tab e-Relief; tab Penggantian dibaca sahaja) & folder Drive lampiran, melalui API Apps Script (apps-script/erelief/Erelief.gs).
//  Tetapan borang (label, pilihan, had masa lewat) disimpan di pelayan dan diubah dalam tab Tetapan oleh admin MyKUSESS.
// ===============================================
var ERELIEF_CFG = {
  versi: "1.11.0",          // samakan dengan VERSI dalam apps-script/erelief/Erelief.gs
  // URL Web App (/exec) API e-Relief. Lihat apps-script/erelief/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbxPN0sRvqdoR07z-WuDYooy_LScaPl-Q8trbCOW9k338zic58Ux3sTv4DcwtF8esIEF_g/exec",
  // Jadual waktu sekolah: [mula, tamat] bagi waktu ke-1 hingga ke-16. Digunakan oleh pemilih "tidak sepanjang hari" dalam borang,
  // dan oleh tab Penggantian jika lajur Masa kosong.
  waktu: [
    ["07:30", "08:00"], ["08:00", "08:30"], ["08:30", "09:00"], ["09:00", "09:30"],
    ["09:30", "10:00"], ["10:00", "10:30"], ["10:30", "11:00"], ["11:00", "11:30"],
    ["11:30", "12:00"], ["12:00", "12:30"], ["12:30", "13:00"], ["13:00", "14:00"],
    ["14:00", "14:30"], ["14:30", "15:00"], ["15:00", "15:30"], ["15:30", "16:00"],
  ],
};
