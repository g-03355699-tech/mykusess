// ===============================================
//  PBDku (edisi Firebase) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/pbdku/) + Firebase Authentication (Google).
//  Data: Google Sheet PBDku & folder Drive yang sama, melalui API Apps Script (apps-script/pbdku/Pbdku.gs).
// ===============================================
var PBDKU_CFG = {
  versi: "2.1.2",          // samakan dengan VERSI dalam apps-script/pbdku/Pbdku.gs
  // URL Web App (/exec) API PBDku. Lihat apps-script/pbdku/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbzuxUmY-lw5BkOPQXyWc0cFsFhlLxSCdeslc8yruInBdsVrihVHBfaSSckDsW0X3VRG/exec",
  // Domain akaun Google yang dibenarkan (semakan sebenar dibuat di pelayan: PBD_DOMAIN dalam Pbdku.gs)
  domain: ["moe-dl.edu.my", "kusess.edu.my"],
};
