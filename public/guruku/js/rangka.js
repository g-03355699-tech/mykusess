import { logOut } from "./auth.js";

// Rangka halaman Guru / Ketua / Admin, seragam dgn modul MyKUSESS lain:
//   1. butang Log Keluar pada kepala laman;
//   2. bar tab: bilangan lajur dikira drpd tab yang dipapar, supaya SEMUA tab kelihatan serentak —
//      satu baris jika muat; di telefon, lebih 6 tab dibahagi kepada dua baris sama panjang.
// Diimport sekali oleh guru.js, ketua.js dan admin.js (`import "./rangka.js"`).

const MAKS_SEBARIS = 6; // tab sebaris di telefon; lebih drpd ini → dua baris

document.querySelector("#btn-logout")?.addEventListener("click", () => {
  // Terus ke Dashboard selepas log keluar (auth.js juga mengubah hala apabila status log masuk bertukar).
  logOut().finally(() => (window.location.href = "index.html"));
});

const bar = document.querySelector(".tabs");
if (bar) {
  const susun = () => {
    const n = bar.querySelectorAll(".tab-btn:not([hidden])").length || 1;
    const lajurTelefon = n <= MAKS_SEBARIS ? n : Math.ceil(n / 2);
    bar.style.setProperty("--tab-cols", String(n));
    bar.style.setProperty("--tab-cols-m", String(lajurTelefon));
    bar.classList.toggle("padat", lajurTelefon >= 6);
  };
  // Tab disorok / dipapar / disusun semula oleh tetapan Admin (js/menu-tab.js) → kira semula.
  new MutationObserver(susun).observe(bar, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
  susun();
}
