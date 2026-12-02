// ===============================================
//  ID DELIMa (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/delima/). Borang terbuka (tanpa log masuk); admin log masuk dengan Google.
//  Data: Google Sheet sekolah (tab Users, UsersGuru; permohonan dalam tab "Reset DELIMa") melalui API Apps Script
//  (apps-script/delima/Delima.gs).
// ===============================================
var DELIMA_CFG = {
  versi: "1.1.0",          // samakan dengan VERSI dalam apps-script/delima/Delima.gs
  domain: "moe-dl.edu.my",
  // URL Web App (/exec) API ID DELIMa. Lihat apps-script/delima/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbx05Koj3701LJLRFlKn6K5nnQMxKrxHlePprkv-v8fTI6CMcqjvmdFGMwmnq2v1x5xO/exec",
};
