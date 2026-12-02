// ===============================================
//  Jadualku (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/jadualku/) + Firebase Authentication (Google, ID DELIMa).
//  Data: fail PDF jadual waktu dalam satu folder Google Drive (dibaca sahaja), melalui API Apps Script
//  (apps-script/jadualku/Jadualku.gs). Folder, capaian murid dan padanan nama fail diurus dalam tab Admin oleh admin MyKUSESS.
// ===============================================
var JADUALKU_CFG = {
  versi: "1.1.0",          // samakan dengan VERSI dalam apps-script/jadualku/Jadualku.gs
  // URL Web App (/exec) API Jadualku. Lihat apps-script/jadualku/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbyKTx4dzcv3aquqxtm7FgQ6F-s_On1GwhX5E2KuLtW8fXsU1A9kMG2uCdwpmiA4MgvF3A/exec",
};
