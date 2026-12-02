// ===============================================
//  Wargaku (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/warga/) + Firebase Authentication (Google).
//  Data: Google Sheet (tab UsersGuru, Users, APDM) dan folder gambar Drive, melalui API Apps Script
//  (apps-script/warga/Warga.gs). Untuk guru sahaja: lajur yang dipaparkan ditentukan oleh pelayan.
// ===============================================
var WARGA_CFG = {
  versi: "1.4.1",          // samakan dengan VERSI dalam apps-script/warga/Warga.gs
  // URL Web App (/exec) API Wargaku. Lihat apps-script/warga/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbx1AMQyMuRFTIMoSzZCICAfMDTYui1ndQ70Isq1WdDtakC4Zyr_OM9XpeBqhUda6fmzcA/exec",
};
