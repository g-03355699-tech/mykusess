// ===============================================
//  MyKUSESS — jadual waktu sekolah (dikongsi oleh e-Relief dan e-Booking)
//  Jadual bertarikh: jadual 2026 sama setiap hari dan bernombor 1 hingga 16; jadual 2027 (V1.72, berkuat kuasa 4 Januari 2027)
//  bernombor 0 hingga 16, dan masa hari Isnin berbeza daripada Selasa hingga Jumaat. Waktu 0 = Pembentukan Karakter (PK);
//  pada hari Isnin waktu 0 = perhimpunan. Rekod dan paparan tarikh 2026 kekal memakai jadual 2026.
//  PdPcku menyimpan jadualnya sendiri di pelayan (tab Admin; nilai permulaan dalam jadualLalai_ di apps-script/pdpcku/Pdpcku.gs):
//  jika jadual berubah, kemas kini KEDUA-DUANYA.
// ===============================================
var WAKTU_SEKOLAH = (function () {
  function jam(minit) { return ("0" + Math.floor(minit / 60)).slice(-2) + ":" + ("0" + minit % 60).slice(-2); }
  /** Waktu `awal` hingga 16 berturutan dari 7:30: 30 minit setiap satu, kecuali waktu 0 (`minit0`) dan makan tengah hari (`makan`, 60 minit). */
  function bina(awal, minit0, makan) {
    var out = [], kini = 450;
    for (var n = awal; n <= 16; n++) {
      var tamat = kini + (n === 0 ? minit0 : n === makan ? 60 : 30);
      out.push({ n: n, mula: jam(kini), tamat: jam(tamat) });
      kini = tamat;
    }
    return out;
  }
  var MULA_2027 = "2027-01-04";
  var LAMA = bina(1, 0, 12), ISNIN = bina(0, 30, 11), BIASA = bina(0, 15, 12);
  function baharu(tarikh) { return String(tarikh || "") >= MULA_2027; }
  function isnin(tarikh) { return new Date(String(tarikh).slice(0, 10) + "T00:00:00Z").getUTCDay() === 1; }
  /** Senarai waktu bagi satu tarikh "yyyy-mm-dd": [{n: nombor waktu, mula: "HH:MM", tamat: "HH:MM"}]. */
  function pada(tarikh) { return !baharu(tarikh) ? LAMA : isnin(tarikh) ? ISNIN : BIASA; }
  /** Masa waktu x hingga y pada satu tarikh: ["HH:MM", "HH:MM"], atau null jika nombor itu tiada. */
  function masa(tarikh, x, y) {
    var s = pada(tarikh), a = s.filter(function (w) { return w.n === x; })[0], b = s.filter(function (w) { return w.n === y; })[0];
    return a && b ? [a.mula, b.tamat] : null;
  }
  /** Nombor waktu yang pertama dalam jadual yang berkuat kuasa pada tarikh itu (1 bagi 2026, 0 mulai 4 Januari 2027). */
  function awal(tarikh) { return pada(tarikh)[0].n; }
  /** Teks masa satu nombor waktu bagi laporan yang berakhir pada `hingga`: "08:45–09:15; Isnin 09:00–09:30", atau satu masa sahaja jika sama. */
  function teks(n, hingga) {
    function satu(s) { var w = s.filter(function (x) { return x.n === n; })[0]; return w ? w.mula + "\u2013" + w.tamat : ""; }
    return baharu(hingga) ? satu(BIASA) + "; Isnin " + satu(ISNIN) : satu(LAMA);
  }
  return { pada: pada, masa: masa, awal: awal, teks: teks };
})();
