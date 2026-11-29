// ===============================================
//  e-Booking (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/ebooking/) + Firebase Authentication (Google).
//  Data: Google Sheet (tab DataBooking), melalui API Apps Script (apps-script/ebooking/Ebooking.gs).
//  Senarai bilik, pilihan borang, had tempoh dan had hari awal disimpan di pelayan dan diubah dalam tab Admin.
// ===============================================
var EBOOKING_CFG = {
  versi: "1.0.2",          // samakan dengan VERSI dalam apps-script/ebooking/Ebooking.gs
  // URL Web App (/exec) API e-Booking. Lihat apps-script/ebooking/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbxtGc8r1t9Jxu7dFbk8ysnfKQ6mkNmig97eYELrmf_YQ6rBwVYlOnsu8UrzhKeTAkN1ZQ/exec",
  // Jadual waktu sekolah: [mula, tamat] bagi waktu ke-1 hingga ke-16. Digunakan oleh pemilih masa dalam borang dan carta Analisis.
  waktu: [
    ["07:30", "08:00"], ["08:00", "08:30"], ["08:30", "09:00"], ["09:00", "09:30"],
    ["09:30", "10:00"], ["10:00", "10:30"], ["10:30", "11:00"], ["11:00", "11:30"],
    ["11:30", "12:00"], ["12:00", "12:30"], ["12:30", "13:00"], ["13:00", "14:00"],
    ["14:00", "14:30"], ["14:30", "15:00"], ["15:00", "15:30"], ["15:30", "16:00"],
  ],
};
