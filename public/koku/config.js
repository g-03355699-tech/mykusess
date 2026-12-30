// ===============================================
//  Koku (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/koku/). Log masuk: Firebase Authentication (Google).
//  Data: satu Google Sheet rekod + satu folder Google Drive (gambar, PDF OPR) dalam Drive akaun deploy, melalui API Apps Script (apps-script/koku/Koku.gs).
// ===============================================
var KOKU_CFG = {
  versi: "1.13.0",          // samakan dengan VERSI dalam apps-script/koku/Koku.gs
  // URL Web App (/exec) API Koku. Lihat apps-script/koku/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbyXUHQYgY380WtEZ3ez_GPnomtIjItAJoDTwCg02y9NAIC1J7C7G_ZN1-ZlUr6rqon4/exec",
};
