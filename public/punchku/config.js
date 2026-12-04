
// ===============================================
//  Punchku (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/punchku/). Log masuk: Firebase Authentication (Google).
//  Data: satu Google Sheet rekod dalam Drive akaun deploy, melalui API Apps Script (apps-script/punchku/Punchku.gs).
//  Senarai guru dan staf daripada tab UsersGuru (Sheet KusessApp). Lokasi (GPS) dibaca dalam pelayar dan disahkan oleh pelayan.
// ===============================================
var PUNCHKU_CFG = {
  versi: "1.1.0",          // samakan dengan VERSI dalam apps-script/punchku/Punchku.gs
  // URL Web App (/exec) API Punchku. Lihat apps-script/punchku/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbxDvgmr0U9oz2SIiTInWyg7ZtR0Wm32edX2rkBk1fDE5sVZaWc-MJrXTm6bxRmZlye9Uw/exec",
};
