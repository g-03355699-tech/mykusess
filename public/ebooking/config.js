// ===============================================
//  e-Booking (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/ebooking/) + Firebase Authentication (Google).
//  Data: Google Sheet (tab DataBooking), melalui API Apps Script (apps-script/ebooking/Ebooking.gs).
//  Senarai bilik, pilihan borang, had tempoh dan had hari awal disimpan di pelayan dan diubah dalam tab Admin.
// ===============================================
var EBOOKING_CFG = {
  versi: "1.2.0",          // samakan dengan VERSI dalam apps-script/ebooking/Ebooking.gs
  // URL Web App (/exec) API e-Booking. Lihat apps-script/ebooking/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbxtGc8r1t9Jxu7dFbk8ysnfKQ6mkNmig97eYELrmf_YQ6rBwVYlOnsu8UrzhKeTAkN1ZQ/exec",
  // Jadual waktu sekolah (2026, dan 2027 mengikut hari) dalam /waktu.js, dikongsi dengan e-Relief.
};
