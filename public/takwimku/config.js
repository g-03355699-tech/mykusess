// ===============================================
//  Takwimku (MyKUSESS) — tetapan klien
//  Antara muka: Firebase Hosting (mykusess.web.app/takwimku/). Takwim dibaca tanpa log masuk; pentadbir log masuk dengan
//  Firebase Authentication (Google). Data: Google Sheet (tab Takwim) melalui API Apps Script
//  (apps-script/takwimku/Takwimku.gs).
// ===============================================
var TAKWIMKU_CFG = {
  versi: "1.2.0",          // samakan dengan VERSI dalam apps-script/takwimku/Takwimku.gs
  // URL Web App (/exec) API Takwimku. Lihat apps-script/takwimku/README.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbzOanQSLRFCQVPSfEi7Y5JwPH8eDtVPkcc09IuRA-t4CFMxWtbPKBhvChUuyiKHMgp-8Q/exec",
  mingguMula: 1,           // hari pertama dalam minggu: 1 = Isnin, 0 = Ahad
  // Lima kalendar (id mesti sama dengan TK_KALENDAR dalam Takwimku.gs). warna: teks & jalur; lembut: latar cip.
  kalendar: [
    { id: "umum", nama: "Umum", warna: "#c62828", lembut: "#fde8e6", ket: "cuti umum dan cuti persekolahan" },
    { id: "pentadbiran", nama: "Pentadbiran", warna: "#7e22ce", lembut: "#f3e8ff", ket: "mesyuarat guru, mesyuarat pengurusan, taklimat, urusan pentadbiran" },
    { id: "akademik", nama: "Akademik", warna: "#1d4ed8", lembut: "#dbeafe", ket: "peperiksaan, ujian, program akademik" },
    { id: "hem", nama: "HEM", warna: "#15803d", lembut: "#dcfce7", ket: "hal ehwal murid, asrama, disiplin, kebajikan" },
    { id: "kokurikulum", nama: "Kokurikulum", warna: "#c2410c", lembut: "#ffedd5", ket: "sukan, kelab, persatuan, unit beruniform" },
  ],
};
