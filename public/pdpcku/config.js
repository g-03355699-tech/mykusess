// ===============================================
//  PdPCku (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/pdpcku/). Log masuk: Firebase Authentication (Google).
//  Data: satu Google Sheet rekod dalam Drive akaun deploy, melalui API Apps Script (apps-script/pdpcku/Pdpcku.gs).
//  Senarai murid daripada tab APDM; senarai guru daripada tab UsersGuru (Sheet KusessApp).
// ===============================================
var PDPCKU_CFG = {
  versi: "1.1.0",          // samakan dengan VERSI dalam apps-script/pdpcku/Pdpcku.gs
  // URL Web App (/exec) API PdPCku. Lihat apps-script/pdpcku/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbwS-iBxCd7Sp4_11Qpd1xVn-bPkTvVVAVrt8tiZFeMA_vgFeQOugTJxzbr90IxfoYxO/exec",
};
