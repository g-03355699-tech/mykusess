// ===============================================
//  Kelasku (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/kelasku/). Log masuk: Firebase Authentication (Google).
//  Data: satu Google Sheet + folder Drive bagi setiap guru, melalui API Apps Script pusat
//  (apps-script/kelasku/Kelasku.gs).
// ===============================================
var KELASKU_CFG = {
  versi: "3.10.0",          // samakan dengan VERSI dalam apps-script/kelasku/Kelasku.gs
  // URL Web App (/exec) API Kelasku. Lihat apps-script/kelasku/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbxaiGDLFHEGvZc2dyWHSuNgza2YD20Fq_ND3dJuAUXbMFrI8lRSqEWrmyYxeDU7EQ87/exec",
};
