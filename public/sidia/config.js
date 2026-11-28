// ===============================================
//  SiDIA (edisi Firebase) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/sidia/) + Firebase Authentication (Google).
//  Data: Google Sheet SiDIA yang sama, melalui API Apps Script (apps-script/sidia/Sidia.gs).
// ===============================================
var SIDIA_CFG = {
  versi: "2.2.0",          // samakan dengan SIDIA_VERSION dalam apps-script/sidia/Sidia.gs
  // URL Web App (/exec) API SiDIA. Lihat apps-script/sidia/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbyE4OkW0NrLem04fUJh-84sSRJo3ACFsPzhFeFXwN_U0cy4ClqHF_RFRk-NlDL6iNDM/exec",
  // Domain akaun Google yang dibenarkan (semakan sebenar dibuat di pelayan: SIDIA_DOMAIN dalam Sidia.gs)
  domain: ["moe-dl.edu.my", "kusess.edu.my"],
};
