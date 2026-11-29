// ===============================================
//  e-Relief (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/erelief/) + Firebase Authentication (Google).
//  Data: Google Sheet (tab e-Relief) & folder Drive lampiran, melalui API Apps Script (apps-script/erelief/Erelief.gs).
//  Tetapan borang (label, pilihan, had masa lewat) disimpan di pelayan dan diubah dalam tab Tetapan oleh admin MyKUSESS.
// ===============================================
var ERELIEF_CFG = {
  versi: "1.3.0",          // samakan dengan VERSI dalam apps-script/erelief/Erelief.gs
  // URL Web App (/exec) API e-Relief. Lihat apps-script/erelief/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbxPN0sRvqdoR07z-WuDYooy_LScaPl-Q8trbCOW9k338zic58Ux3sTv4DcwtF8esIEF_g/exec",
};
