const HARI_MS = ["AHAD", "ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT", "SABTU"];
const BULAN_MS = [
  "JANUARI",
  "FEBRUARI",
  "MAC",
  "APRIL",
  "MEI",
  "JUN",
  "JULAI",
  "OGOS",
  "SEPTEMBER",
  "OKTOBER",
  "NOVEMBER",
  "DISEMBER",
];

function formatTarikhMs(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  return {
    tarikh: `${d} ${BULAN_MS[m - 1]} ${y}`,
    hari: HARI_MS[dateObj.getDay()],
  };
}

function tingkatanCode(className) {
  const spaceIdx = className.indexOf(" ");
  const tahap = spaceIdx === -1 ? className : className.slice(0, spaceIdx);
  const subName = spaceIdx === -1 ? "" : className.slice(spaceIdx + 1);
  return tahap.replace(/^T/i, "") + (subName.charAt(0) || "");
}

// tetingkap (pilihan): tetingkap kosong yang sudah dibuka oleh klik Cetak; PDF dipaparkan di situ dgn dialog cetak, bukan dimuat turun.
// dutyByDate (pilihan): {tarikh: [nama]} menggantikan dutyTeachers bagi setiap hari. mingguan (pilihan): muka ringkasan di hadapan.
export function generateAttendancePdf(opts) {
  const { rows, classNameById, classesList, weekCode, dutyTeachers, dutyByDate, mingguan, tetingkap } = opts;
  if (!window.jspdf) {
    alert("Pustaka PDF belum siap dimuatkan. Sila cuba sebentar lagi.");
    return;
  }
  if (!rows || rows.length === 0) {
    alert("Sila jana laporan dahulu sebelum eksport PDF.");
    return;
  }
  if (typeof window.jspdf.jsPDF.API.autoTable !== "function") {
    alert("Pustaka jadual PDF (autoTable) belum siap dimuatkan. Sila cuba sebentar lagi.");
    return;
  }

  if (tungguFon(() => generateAttendancePdf(opts))) return;
  try {
    generatePdfInternal({ rows, classNameById, classesList: classesList || [], weekCode, dutyTeachers, dutyByDate, mingguan, tetingkap });
  } catch (e) {
    tetingkap?.close();
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

export function generateThreeKPdf({ tingkatan, minggu, tahun, tarikhSemakan, guruBertugas, classes, items, scoresByClassId }) {
  if (!window.jspdf) {
    alert("Pustaka PDF belum siap dimuatkan. Sila cuba sebentar lagi.");
    return;
  }
  if (!classes || classes.length === 0) {
    alert("Sila pilih tingkatan dan pastikan jadual dimuatkan dahulu sebelum eksport PDF.");
    return;
  }
  if (typeof window.jspdf.jsPDF.API.autoTable !== "function") {
    alert("Pustaka jadual PDF (autoTable) belum siap dimuatkan. Sila cuba sebentar lagi.");
    return;
  }

  if (tungguFon(() => generateThreeKPdf({ tingkatan, minggu, tahun, tarikhSemakan, guruBertugas, classes, items, scoresByClassId }))) return;
  try {
    generateThreeKPdfInternal({ tingkatan, minggu, tahun, tarikhSemakan, guruBertugas, classes, items, scoresByClassId });
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

// ---------- Fon semua PDF Guruku: Fredoka (tajuk) + Quicksand (teks lain) ----------
// Fail TTF dlm folder fon/ dimuat sekali dan dibenamkan dalam setiap PDF. Jika gagal dimuat (cth. luar talian), PDF
// tetap dijana dgn Helvetica. jsPDF memerlukan TTF satu berat (bukan fon boleh ubah / WOFF).
// Fon tiada dlm Quicksand (cth. anak panah, emoji) dicetak kosong: elakkan aksara sebegitu dlm teks PDF.
const FON_PDF = [
  ["Fredoka-SemiBold.ttf", "Fredoka", "normal"],
  ["Quicksand-Medium.ttf", "Quicksand", "normal"],
  ["Quicksand-Bold.ttf", "Quicksand", "bold"],
];
let fonPdfData; // undefined = belum dimuat; null = gagal dimuat (guna Helvetica); array base64 = sedia
let fonPdfPromise = null;

function muatFonPdf() {
  if (!fonPdfPromise) {
    fonPdfPromise = Promise.all(
      FON_PDF.map(async ([fail]) => {
        const r = await fetch(new URL(`../fon/${fail}`, import.meta.url));
        if (!r.ok) throw new Error(`${fail}: HTTP ${r.status}`);
        const bait = new Uint8Array(await r.arrayBuffer());
        let teks = "";
        for (let i = 0; i < bait.length; i += 0x8000) teks += String.fromCharCode.apply(null, bait.subarray(i, i + 0x8000));
        return btoa(teks);
      })
    )
      .then((data) => (fonPdfData = data))
      .catch((e) => {
        console.warn("Fon PDF tidak dapat dimuat; Helvetica digunakan.", e);
        fonPdfPromise = null; // cuba lagi pada PDF seterusnya
        return (fonPdfData = null);
      });
  }
  return fonPdfPromise;
}

// Muat fon lebih awal supaya butang PDF menjana serta-merta dlm klik yang sama.
export function sediaFonPdf() {
  muatFonPdf();
}

// Setiap penjana PDF memanggil ini dahulu: fon sudah dimuat → false (teruskan serta-merta); belum → muat fon,
// kemudian panggil semula `ulang`, dan pulangkan true supaya panggilan semasa berhenti.
function tungguFon(ulang) {
  if (fonPdfData !== undefined) return false;
  muatFonPdf().then(ulang);
  return true;
}

// Halaman yang memuat modul ini (Guru, Ketua, Admin) memuat fon di latar selepas halaman siap; fail fon dicache lama
// oleh pelayar (firebase.json), jadi ini berlaku sekali sahaja bagi setiap peranti.
if (typeof window !== "undefined") {
  if ("requestIdleCallback" in window) requestIdleCallback(() => muatFonPdf(), { timeout: 5000 });
  else setTimeout(muatFonPdf, 2500);
}

// Daftar fon pada dokumen → nama fon utk tajuk & teks (Helvetica jika fon tidak dapat dimuat).
// Jadual (autoTable) dokumen itu juga memakai fon teks secara lalai.
// skalaJadual: huruf kecil Quicksand kira-kira 8% lebih lebar drpd Helvetica. Supaya teks jadual tidak berbalut lebih
// banyak (dan laporan sehalaman tidak melimpah ke halaman kedua), saiz fon setiap sel jadual didarab dgn nilai ini.
// Laporan 3K direka terus utk Quicksand (ruang mencukupi), jadi ia memakai skala 1.
const SKALA_JADUAL_QUICKSAND = 0.92;
function pasangFonPdf(doc, skalaJadual = SKALA_JADUAL_QUICKSAND) {
  if (!fonPdfData) return { tajuk: "helvetica", gayaTajuk: "bold", teks: "helvetica" };
  FON_PDF.forEach(([fail, nama, gaya], i) => {
    doc.addFileToVFS(fail, fonPdfData[i]);
    doc.addFont(fail, nama, gaya);
  });
  doc.autoTableSetDefaults({
    styles: { font: "Quicksand" },
    didParseCell: (data) => {
      data.cell.styles.fontSize *= skalaJadual;
    },
  });
  return { tajuk: "Fredoka", gayaTajuk: "normal", teks: "Quicksand" };
}

export function generateKlinikPdf({ date, rows, weekCode, guruBertugas }) {
  if (!window.jspdf) {
    alert("Pustaka PDF belum siap dimuatkan. Sila cuba sebentar lagi.");
    return;
  }
  if (!rows || rows.length === 0) {
    alert("Tiada rekod klinik untuk tarikh ini.");
    return;
  }
  if (typeof window.jspdf.jsPDF.API.autoTable !== "function") {
    alert("Pustaka jadual PDF (autoTable) belum siap dimuatkan. Sila cuba sebentar lagi.");
    return;
  }

  if (tungguFon(() => generateKlinikPdf({ date, rows, weekCode, guruBertugas }))) return;
  try {
    generateKlinikPdfInternal({ date, rows, weekCode, guruBertugas });
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

export function generateDutyRosterPdf(opts) {
  if (!window.jspdf || typeof window.jspdf.jsPDF.API.autoTable !== "function") {
    alert("Pustaka PDF belum siap dimuatkan. Sila cuba sebentar lagi.");
    return;
  }
  if (!opts.days.some((d) => d.entries.length > 0 || d.cuti)) {
    alert("Jadual minggu ini masih kosong.");
    return;
  }
  if (tungguFon(() => generateDutyRosterPdf(opts))) return;
  try {
    generateDutyRosterPdfInternal(opts);
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

// ---------- PDF ANALISA AGIHAN TUGAS ----------
function pdfReady() {
  if (!window.jspdf || typeof window.jspdf.jsPDF.API.autoTable !== "function") {
    alert("Pustaka PDF belum siap dimuatkan. Sila cuba sebentar lagi.");
    return false;
  }
  return true;
}

function tarikhJanaan() {
  const d = new Date();
  return `${d.getDate()} ${BULAN_MS[d.getMonth()]} ${d.getFullYear()}`;
}

const HI_FILL = [255, 236, 179]; // kuning — paling banyak
const LO_FILL = [253, 226, 224]; // merah jambu — paling sedikit

// Analisa kumpulan (Ketua Guru Bertugas): jadual guru × jenis tugas + sejarah setiap guru. A4 landskap.
// data: {tahun, kumpulan, ketua, mingguBertugas, julat, ulanganJumlah, tasks:[{key,label}],
//        rows:[{nama, minggu, counts:[n], jumlah, ulangan, sejarah}], colStats:[{min,max}], totalStats:{min,max}}
export function generateAnalisaKumpulanPdf(data) {
  if (!pdfReady()) return;
  if (tungguFon(() => generateAnalisaKumpulanPdf(data))) return;
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const m = 12;
    const headColor = [27, 38, 53];

    let y = 15;
    doc.setFont(fon.tajuk, fon.gayaTajuk);
    doc.setFontSize(14);
    doc.text(`ANALISA AGIHAN TUGAS GURU BERTUGAS ${data.tahun}`, m, y);
    y += 7;
    doc.setFontSize(9.5);
    const meta = [
      ["KUMPULAN", data.kumpulan || "-"],
      ["KETUA GURU BERTUGAS", data.ketua || "-"],
      ["TARIKH DIJANA", tarikhJanaan()],
    ];
    meta.forEach(([k, v]) => {
      doc.setFont(fon.teks, "bold");
      doc.text(k, m, y);
      doc.setFont(fon.teks, "normal");
      doc.text(`: ${v}`, m + 48, y);
      y += 5;
    });
    doc.setFont(fon.teks, "bold");
    doc.text(
      `${data.mingguBertugas} minggu bertugas  |  julat jumlah tugas seorang: ${data.julat}  |  ulangan tugas sama minggu ke minggu: ${data.ulanganJumlah}`,
      m,
      y + 1
    );
    y += 5;

    const cellStyle = (v, st) => (st.max - st.min >= 2 ? (v === st.max ? { fillColor: HI_FILL, fontStyle: "bold" } : v === st.min ? { fillColor: LO_FILL, fontStyle: "bold" } : {}) : {});
    const body = data.rows.map((r) => [
      r.nama,
      { content: String(r.minggu), styles: { halign: "center" } },
      ...r.counts.map((v, i) => ({ content: v ? String(v) : "-", styles: { halign: "center", ...cellStyle(v, data.colStats[i]) } })),
      { content: String(r.jumlah), styles: { halign: "center", fontStyle: "bold", ...cellStyle(r.jumlah, data.totalStats) } },
      { content: r.ulangan ? String(r.ulangan) : "-", styles: { halign: "center" } },
    ]);
    body.push([
      { content: "BEZA (MAKS - MIN)", styles: { fontStyle: "bold" } },
      "",
      ...data.colStats.map((s) => ({ content: String(s.max - s.min), styles: { halign: "center", fontStyle: "bold", textColor: s.max - s.min >= 2 ? [180, 30, 30] : [0, 0, 0] } })),
      { content: String(data.totalStats.max - data.totalStats.min), styles: { halign: "center", fontStyle: "bold" } },
      "",
    ]);
    doc.autoTable({
      startY: y,
      margin: { left: m, right: m },
      theme: "grid",
      head: [["NAMA GURU", "MINGGU\nBERTUGAS", ...data.tasks.map((t) => t.label), "JUMLAH", "ULANGAN\n(SAMA MINGGU\nLEPAS)"]],
      body,
      styles: { fontSize: 7.5, cellPadding: 1.6, valign: "middle", lineColor: [170, 170, 170], lineWidth: 0.2 },
      headStyles: { fillColor: headColor, textColor: 255, fontStyle: "bold", halign: "center", fontSize: 6.8 },
      columnStyles: { 0: { cellWidth: 62 } },
      didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
    });

    let ny = doc.lastAutoTable.finalY + 5;
    doc.setFont(fon.teks, "normal");
    doc.setFontSize(7.5);
    doc.setFillColor(...HI_FILL);
    doc.rect(m, ny - 2.6, 4, 3, "F");
    doc.text("paling banyak", m + 5.5, ny);
    doc.setFillColor(...LO_FILL);
    doc.rect(m + 30, ny - 2.6, 4, 3, "F");
    doc.text("paling sedikit (ditanda bila beza >= 2)", m + 35.5, ny);

    doc.autoTable({
      startY: ny + 6,
      margin: { left: m, right: m },
      theme: "grid",
      head: [["NAMA GURU", "SEJARAH TUGASAN MENGIKUT MINGGU BERTUGAS  (* = sama seperti minggu bertugas lepas)"]],
      body: data.rows.map((r) => [r.nama, r.sejarah || "-"]),
      styles: { fontSize: 7, cellPadding: 1.6, valign: "top", lineColor: [170, 170, 170], lineWidth: 0.2 },
      headStyles: { fillColor: headColor, textColor: 255, fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 62, fontStyle: "bold" } },
      didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
    });

    doc.save(`Analisa_Guru_Bertugas_${data.tahun}_${(data.kumpulan || "Semua").replace(/[^A-Za-z0-9]+/g, "_")}.pdf`);
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

// Analisa peribadi guru (tab Analisa, guru.html). A4 menegak.
// data: {tahun, nama, kumpulan, mingguBertugas, jumlah, purataJumlah, ulangan,
//        tugas:[{label, saya, purata, status}], akanDatang:[{minggu, tarikh, butiran:[str]}], sejarah:[{minggu, tarikh, tugasan, ulang}]}
export function generateAnalisaGuruPdf(data) {
  if (!pdfReady()) return;
  if (tungguFon(() => generateAnalisaGuruPdf(data))) return;
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const m = 14;
    const headColor = [27, 38, 53];
    const base = { theme: "grid", margin: { left: m, right: m }, styles: { fontSize: 8.5, cellPadding: 2, lineColor: [170, 170, 170], lineWidth: 0.2 }, headStyles: { fillColor: headColor, textColor: 255, fontStyle: "bold" }, didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks) };

    let y = 16;
    doc.setFont(fon.tajuk, fon.gayaTajuk);
    doc.setFontSize(14);
    doc.text(`ANALISA TUGASAN GURU BERTUGAS ${data.tahun}`, m, y);
    y += 8;
    doc.setFontSize(10);
    [
      ["NAMA", data.nama],
      ["KUMPULAN", data.kumpulan || "-"],
      ["TARIKH DIJANA", tarikhJanaan()],
    ].forEach(([k, v]) => {
      doc.setFont(fon.teks, "bold");
      doc.text(k, m, y);
      doc.setFont(fon.teks, "normal");
      doc.text(`: ${v}`, m + 32, y);
      y += 5.5;
    });

    doc.autoTable({
      ...base,
      startY: y + 2,
      head: [["MINGGU BERTUGAS", "JUMLAH TUGAS", "PURATA KUMPULAN", "ULANGAN (SAMA MINGGU LEPAS)"]],
      body: [[String(data.mingguBertugas), String(data.jumlah), data.purataJumlah ?? "-", String(data.ulangan)]],
      bodyStyles: { halign: "center", fontStyle: "bold", fontSize: 11 },
    });

    const hasPurata = data.tugas.some((t) => t.purata !== null);
    doc.autoTable({
      ...base,
      startY: doc.lastAutoTable.finalY + 6,
      head: [["TUGASAN", "SAYA", ...(hasPurata ? ["PURATA KUMPULAN", "STATUS"] : [])]],
      body: data.tugas.map((t) => [
        t.label,
        { content: String(t.saya), styles: { halign: "center", fontStyle: "bold" } },
        ...(hasPurata
          ? [
              { content: t.purata === null ? "-" : t.purata.toFixed(1), styles: { halign: "center" } },
              { content: t.status, styles: { halign: "center", fillColor: t.status === "LEBIH" ? HI_FILL : t.status === "KURANG" ? [220, 232, 248] : [225, 243, 230] } },
            ]
          : []),
      ]),
    });

    if (data.akanDatang.length) {
      doc.autoTable({
        ...base,
        startY: doc.lastAutoTable.finalY + 6,
        head: [["MINGGU INI & AKAN DATANG", "TARIKH", "TUGASAN"]],
        body: data.akanDatang.map((w) => [`MINGGU ${w.minggu}`, w.tarikh, w.butiran.join("\n")]),
        columnStyles: { 0: { cellWidth: 38, fontStyle: "bold" }, 1: { cellWidth: 40 } },
      });
    }

    doc.autoTable({
      ...base,
      startY: doc.lastAutoTable.finalY + 6,
      head: [["MINGGU", "TARIKH", "TUGASAN", "SAMA MINGGU LEPAS"]],
      body: data.sejarah.map((s) => [`M${s.minggu}`, s.tarikh, s.tugasan, s.ulang || "-"]),
      columnStyles: { 0: { cellWidth: 18, fontStyle: "bold" }, 1: { cellWidth: 26 }, 3: { cellWidth: 42 } },
      styles: { ...base.styles, fontSize: 8 },
    });

    doc.save(`Analisa_Tugasan_${data.nama.replace(/[^A-Za-z0-9]+/g, "_")}_${data.tahun}.pdf`);
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

function fmtTarikhPendek(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${d}-${BULAN_MS[m - 1].slice(0, 3)}-${y}`;
}

// Format meniru borang "GURU BERTUGAS & TUGASAN MINGGUAN" (A4 menegak).
// kumpulan / ketua / pentadbir: drpd kumpulan & giliran setahun (maklumatGiliran dlm duty.js); ucapanRasmi: jadual sebelum 2027 sahaja.
function generateDutyRosterPdfInternal({ tahun, minggu, weekCode, kumpulan, ketua, pentadbir, days, threeK, ucapanRasmi, ucapanSemasa, catatan, notaKaki }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 12;
  const marginRight = 12;
  const headColor = [27, 38, 53];

  let y = 16;
  doc.setFont(fon.tajuk, fon.gayaTajuk);
  doc.setFontSize(14);
  doc.text("GURU BERTUGAS & TUGASAN MINGGUAN", marginLeft, y);
  if (weekCode) doc.text(weekCode, pageWidth - marginRight, y, { align: "right" });

  y += 8;
  doc.setFontSize(10);
  const pasangan = (label, nilai, x, nilaiX) => {
    doc.setFont(fon.teks, "bold");
    doc.text(label, x, y);
    doc.setFont(fon.teks, "normal");
    doc.text(`: ${nilai}`, nilaiX, y);
  };
  const kananX = marginLeft + 60;
  const julat = `${fmtTarikhPendek(days[0].date)} hingga ${fmtTarikhPendek(days[days.length - 1].date)}`;
  pasangan("TAHUN", tahun, marginLeft, marginLeft + 24);
  pasangan("MINGGU", minggu, kananX, kananX + 22);
  y += 5.5;
  pasangan("KUMPULAN", kumpulan || "-", marginLeft, marginLeft + 24);
  pasangan("TARIKH", julat, kananX, kananX + 22);
  // Pentadbir dan ketua sebaris; huruf dikecilkan sedikit jika nama panjang, atau dua baris jika masih tidak muat.
  const orang = [["PENTADBIR BERTUGAS", pentadbir], ["KETUA GURU BERTUGAS", ketua]].filter(([, v]) => v);
  if (orang.length) {
    const lebar = ([k, v]) => {
      doc.setFont(fon.teks, "bold");
      const label = doc.getTextWidth(k) + 2;
      doc.setFont(fon.teks, "normal");
      return { label, semua: label + doc.getTextWidth(`: ${v}`) };
    };
    const ruang = pageWidth - marginLeft - marginRight;
    const jarak = 7;
    const jumlahLebar = () => orang.reduce((s, o) => s + lebar(o).semua, 0) + jarak * (orang.length - 1);
    let saiz = 10;
    while (saiz > 8 && jumlahLebar() > ruang) doc.setFontSize((saiz -= 0.25));
    const sebaris = jumlahLebar() <= ruang;
    let x = marginLeft;
    y += 5.5;
    orang.forEach((o, i) => {
      if (i && !sebaris) {
        x = marginLeft;
        y += 5.5;
      }
      const l = lebar(o);
      pasangan(o[0], o[1], x, x + l.label);
      x += l.semua + jarak;
    });
    doc.setFontSize(10);
  }
  y += 4.5;

  // Badan jadual: HARI & TARIKH digabung (rowSpan) bagi setiap hari; lajur CATATAN satu sel panjang.
  const body = [];
  days.forEach((d) => {
    const entries = d.entries.length ? d.entries : [{ guru: d.cuti ? "CUTI" : "-", tugasan: "-" }];
    entries.forEach((e, i) => {
      const row = [];
      if (i === 0) {
        row.push({ content: d.hari, rowSpan: entries.length, styles: { halign: "center", fontStyle: "bold" } });
        row.push({ content: fmtTarikhPendek(d.date), rowSpan: entries.length, styles: { halign: "center" } });
      }
      row.push(e.guru, e.tugasan);
      body.push(row);
    });
  });
  if (catatan) {
    body[0].push({ content: catatan, rowSpan: body.length, styles: { valign: "top", fontSize: 7, cellPadding: 2.5 } });
  }

  const head = ["HARI", "TARIKH", "GURU", "TUGASAN"];
  if (catatan) head.push("CATATAN");
  doc.autoTable({
    startY: y,
    margin: { left: marginLeft, right: marginRight },
    head: [head],
    body,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.8, valign: "middle", lineColor: [170, 170, 170], lineWidth: 0.2 },
    headStyles: { fillColor: headColor, textColor: 255, fontStyle: "bold" },
    columnStyles: catatan
      ? { 0: { cellWidth: 18 }, 1: { cellWidth: 22 }, 2: { cellWidth: 60 }, 3: { cellWidth: 30 } }
      : { 0: { cellWidth: 22 }, 1: { cellWidth: 26 } },
    didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
  });

  // Di bawah jadual: 3K (kiri); nota kaki di kanan, atau Ucapan Perhimpunan Rasmi bagi jadual sebelum 2027.
  let startY = doc.lastAutoTable.finalY + 8;
  if (startY > pageHeight - 60) {
    doc.addPage();
    startY = 16;
  }
  const half = (pageWidth - marginLeft - marginRight - 6) / 2;
  const smallStyles = {
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 1.6, lineColor: [170, 170, 170], lineWidth: 0.2 },
    headStyles: { fillColor: headColor, textColor: 255, fontStyle: "bold" },
    didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
  };

  doc.autoTable({
    ...smallStyles,
    startY,
    margin: { left: marginLeft },
    tableWidth: half,
    head: [[{ content: "PENGISIAN MARKAH BORANG 3K ONLINE " + tahun, colSpan: 2 }], ["TINGKATAN", "NAMA GURU"]],
    body: threeK.length ? threeK.map((t) => [t.tingkatan, t.guru || "-"]) : [["-", "-"]],
    columnStyles: { 0: { cellWidth: 22, halign: "center" } },
  });
  const leftEnd = doc.lastAutoTable.finalY;

  // Ucapan Perhimpunan Rasmi setahun (drpd jadual mingguan; baris minggu ini ditebalkan).
  const ucapan = (ucapanRasmi || []).filter((u) => u.guru);
  let rightEnd = leftEnd;
  if (ucapan.length) {
    doc.autoTable({
      ...smallStyles,
      startY,
      margin: { left: marginLeft + half + 6 },
      tableWidth: half,
      head: [[{ content: "UCAPAN PERHIMPUNAN RASMI", colSpan: 2 }], ["TARIKH", "NAMA GURU"]],
      body: ucapan.map((u) => {
        const now = ucapanSemasa && u.date === ucapanSemasa;
        const st = now ? { fontStyle: "bold", fillColor: [255, 236, 179] } : {};
        return [{ content: fmtTarikhPendek(u.date), styles: st }, { content: u.guru, styles: st }];
      }),
      columnStyles: { 0: { cellWidth: 24, halign: "center" } },
    });
    rightEnd = doc.lastAutoTable.finalY;
  }

  const notaDiKanan = !ucapan.length;
  const notaX = notaDiKanan ? marginLeft + half + 6 : marginLeft;
  let noteY = notaDiKanan ? startY + 4 : Math.max(leftEnd, rightEnd) + 8;
  if (notaKaki) {
    doc.setFont(fon.teks, "bold");
    doc.setFontSize(8);
    const baris = notaKaki.split(/\r?\n/).flatMap((line) => (notaDiKanan ? [...doc.splitTextToSize(line, half), ""] : [line]));
    if (notaDiKanan) baris.pop();
    baris.forEach((line) => {
      if (noteY > pageHeight - 14) {
        doc.addPage();
        drawFooter(doc, pageWidth, pageHeight, fon.teks);
        noteY = 16;
      }
      if (line) doc.text(line, notaX, noteY);
      noteY += notaDiKanan ? (line ? 4 : 1.5) : 5;
    });
  }

  doc.save(`Guru_Bertugas_${tahun}_M${String(minggu).padStart(2, "0")}.pdf`);
}

export function anugerahBintang(percent) {
  if (percent >= 90) return 5;
  if (percent >= 70) return 4;
  if (percent >= 60) return 3;
  if (percent >= 41) return 2;
  return 1;
}

function generateThreeKPdfInternal({ tingkatan, minggu, tahun, tarikhSemakan, guruBertugas, classes, items, scoresByClassId }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const fon = pasangFonPdf(doc, 1); // tajuk: Fredoka; teks lain: Quicksand (saiz jadual seperti pratonton yang diluluskan)
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 12;
  const marginRight = 12;

  const { tarikh } = formatTarikhMs(tarikhSemakan);
  const markahPenuhKeseluruhan = items.reduce((s, i) => s + i.markahPenuh, 0);

  let y = 16;
  doc.setFont(fon.tajuk, fon.gayaTajuk);
  doc.setFontSize(15);
  doc.text(`LAPORAN SEMAKAN ITEM 3K KELAS ${tahun}`, marginLeft, y);

  y += 8;
  doc.setFontSize(10);
  // Kedudukan nilai dikira ikut lebar label (tebal) supaya nama panjang tidak bertindih dgn label.
  doc.setFont(fon.teks, "bold");
  const kiriX = marginLeft;
  const kiriNilaiX = kiriX + Math.max(doc.getTextWidth("TINGKATAN"), doc.getTextWidth("TARIKH SEMAKAN")) + 2;
  const kananX = marginLeft + 110;
  const kananNilaiX = kananX + Math.max(doc.getTextWidth("MINGGU"), doc.getTextWidth("GURU BERTUGAS")) + 2;
  const baris = (label, nilai, x, nx) => {
    doc.setFont(fon.teks, "bold");
    doc.text(label, x, y);
    doc.setFont(fon.teks, "normal");
    doc.text(`: ${nilai}`, nx, y);
  };

  baris("TINGKATAN", tingkatan, kiriX, kiriNilaiX);
  baris("MINGGU", minggu, kananX, kananNilaiX);
  y += 6;
  baris("TARIKH SEMAKAN", tarikh, kiriX, kiriNilaiX);
  baris("GURU BERTUGAS", guruBertugas || "-", kananX, kananNilaiX);

  y += 8;

  // Item berbutiran (rubrik V1.50) mengambil DUA baris seperti borang asal: tajuk item + markah penuh, kemudian
  // perkara yang disemak + tahap markah. BIL dan markah setiap kelas merentang kedua-dua baris.
  // barisItem[i] = indeks item bagi baris i (utk jalur warna berselang setiap ITEM, bukan setiap baris).
  const bodyRows = [];
  const barisItem = [];
  const rapatBawah = { top: 2, right: 2, bottom: 0.4, left: 2 };
  const rapatAtas = { top: 0.4, right: 2, bottom: 2, left: 2 };
  items.forEach((item, idx) => {
    const itemNo = idx + 1;
    const markah = classes.map((c) => String(scoresByClassId[c.id]?.[`item${itemNo}`] ?? 0));
    if (!item.butiran?.length) {
      bodyRows.push([String(itemNo), item.label, String(item.markahPenuh), ...markah]);
      barisItem.push(idx);
      return;
    }
    bodyRows.push([
      { content: String(itemNo), rowSpan: 2 },
      { content: item.label, styles: { fontStyle: "bold", cellPadding: rapatBawah } },
      { content: String(item.markahPenuh), styles: { fontStyle: "bold", fontSize: 10, cellPadding: rapatBawah } },
      ...markah.map((m) => ({ content: m, rowSpan: 2, styles: { fontStyle: "bold", fontSize: 10 } })),
    ]);
    bodyRows.push([
      { content: item.butiran.map((b) => `·  ${b}`).join("\n"), styles: { cellPadding: rapatAtas, valign: "top" } },
      { content: (item.tahap || []).map(([nama, min, maks]) => `${nama} (${min} - ${maks})`).join("\n"), styles: { fontSize: 7, cellPadding: rapatAtas, valign: "top" } },
    ]);
    barisItem.push(idx, idx);
  });
  bodyRows.push([
    "",
    "JUMLAH KESELURUHAN",
    String(markahPenuhKeseluruhan),
    ...classes.map((c) => String(scoresByClassId[c.id]?.jumlah ?? 0)),
  ]);
  bodyRows.push([
    "",
    "ANUGERAH",
    "",
    ...classes.map((c) => {
      const jumlah = scoresByClassId[c.id]?.jumlah ?? 0;
      const percent = markahPenuhKeseluruhan ? Math.round((jumlah / markahPenuhKeseluruhan) * 100) : 0;
      return `${anugerahBintang(percent)} Bintang (${percent}%)`;
    }),
  ]);

  doc.autoTable({
    startY: y,
    margin: { left: marginLeft, right: marginRight },
    head: [["BIL", "ITEM SEMAKAN", "MARKAH\nPENUH", ...classes.map((c) => c.name)]],
    body: bodyRows,
    styles: { font: fon.teks, fontSize: 8, cellPadding: 2, valign: "middle", lineColor: [200, 200, 200] },
    headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold", halign: "center" },
    alternateRowStyles: { fillColor: [244, 244, 244] },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { cellWidth: "auto" },
      // Lajur markah penuh lebih lebar apabila tahap markah dicetak di bawahnya (satu tahap sebaris).
      2: { halign: "center", cellWidth: items.some((i) => i.tahap) ? 40 : 18 },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index >= 3) {
        data.cell.styles.halign = "center";
      }
      if (data.section === "body" && (data.row.index === bodyRows.length - 1 || data.row.index === bodyRows.length - 2)) {
        data.cell.styles.fontStyle = "bold";
      }
      // Jalur warna berselang mengikut item (dua baris item yang sama berwarna sama).
      if (data.section === "body" && data.row.index < barisItem.length) {
        data.cell.styles.fillColor = barisItem[data.row.index] % 2 ? [244, 244, 244] : [255, 255, 255];
      }
    },
    didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
  });

  const adaTahap = items.some((i) => i.tahap);
  const legendY = doc.lastAutoTable.finalY + (adaTahap ? 5 : 8);
  doc.autoTable({
    startY: legendY,
    margin: { left: marginLeft, right: marginRight },
    tableWidth: 80,
    head: [["Anugerah", "Markah"]],
    body: [
      ["5 Bintang", "90 - 100"],
      ["4 Bintang", "70 - 89"],
      ["3 Bintang", "60 - 69"],
      ["2 Bintang", "41 - 59"],
      ["1 Bintang", "40 dan ke bawah"],
    ],
    styles: { font: fon.teks, fontSize: 8, cellPadding: adaTahap ? 1.4 : 2, lineColor: [200, 200, 200] },
    headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold" },
    didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
  });

  // Borang rubrik V1.50: 2 Bintang dan 1 Bintang tidak mencapai piawaian (dicatat di sisi jadual anugerah).
  if (adaTahap) {
    doc.setFont(fon.teks, "normal");
    doc.setFontSize(8);
    doc.text("2 Bintang dan 1 Bintang: tidak mencapai piawaian penilaian 3K Kelas.", marginLeft + 86, doc.lastAutoTable.finalY - 3.5);
  }

  doc.save(`3K_Tingkatan${tingkatan}_M${minggu}_${tahun}.pdf`);
}

const APP_VERSION = "V1.66";
// Alamat Guruku pada kaki PDF: hos + folder semasa (gurukusess.web.app, atau mykusess.web.app/guruku)
const ALAMAT_APP = new URL("./", location.href).href.replace(/^https?:\/\//, "").replace(/\/$/, "");

function drawFooter(doc, pageWidth, pageHeight, fon = "helvetica") {
  doc.setFont(fon, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(130, 130, 130);
  doc.text(`Dijana dari sistem Guruku ${APP_VERSION}   ${ALAMAT_APP}`, pageWidth / 2, pageHeight - 8, {
    align: "center",
  });
  doc.setTextColor(0, 0, 0);
}

function generateKlinikPdfInternal({ date, rows, weekCode, guruBertugas }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 12;
  const marginRight = 12;

  const { tarikh, hari } = formatTarikhMs(date);

  let y = 16;
  doc.setFont(fon.tajuk, fon.gayaTajuk);
  doc.setFontSize(14);
  doc.text("LAPORAN KLINIK HARIAN", marginLeft, y);
  if (weekCode) {
    doc.text(weekCode, pageWidth - marginRight, y, { align: "right" });
  }

  y += 8;
  doc.setFontSize(10);
  doc.setFont(fon.teks, "bold");
  doc.text("TARIKH", marginLeft, y);
  doc.setFont(fon.teks, "normal");
  doc.text(`: ${tarikh}`, marginLeft + 32, y);

  doc.setFont(fon.teks, "bold");
  doc.text("HARI", marginLeft + 90, y);
  doc.setFont(fon.teks, "normal");
  doc.text(`: ${hari}`, marginLeft + 112, y);

  y += 6;
  doc.setFont(fon.teks, "bold");
  doc.text("JUMLAH MURID", marginLeft, y);
  doc.setFont(fon.teks, "normal");
  const nPagi = rows.filter((r) => r.sesi === "PAGI").length;
  const nPetang = rows.filter((r) => r.sesi === "PETANG").length;
  doc.text(`: ${rows.length}  (Pagi ${nPagi}, Petang ${nPetang})`, marginLeft + 32, y);

  y += 6;
  doc.setFont(fon.teks, "bold");
  doc.text("GURU BERTUGAS", marginLeft, y);
  doc.setFont(fon.teks, "normal");
  doc.text(`: ${guruBertugas || "-"}`, marginLeft + 32, y);

  y += 8;

  // Susun ikut sesi (Pagi, Petang, tanpa sesi), kemudian nama.
  const sesiOrder = { PAGI: 0, PETANG: 1 };
  const sortedRows = [...rows].sort((a, b) => (sesiOrder[a.sesi] ?? 2) - (sesiOrder[b.sesi] ?? 2) || a.name.localeCompare(b.name, "ms"));

  const bodyRows = sortedRows.map((r, idx) => [
    String(idx + 1),
    r.name,
    r.className || "",
    r.sesi === "PAGI" ? "PAGI" : r.sesi === "PETANG" ? "PETANG" : "-",
    r.reason || "",
  ]);

  doc.autoTable({
    startY: y,
    margin: { left: marginLeft, right: marginRight },
    head: [["BIL", "NAMA MURID", "KELAS", "SESI", "SEBAB"]],
    body: bodyRows,
    styles: { fontSize: 9, cellPadding: 2.2, valign: "middle", lineColor: [200, 200, 200] },
    headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold", halign: "center" },
    alternateRowStyles: { fillColor: [244, 244, 244] },
    columnStyles: {
      0: { halign: "center", cellWidth: 14 },
      2: { halign: "center", cellWidth: 24 },
      3: { halign: "center", cellWidth: 20 },
    },
    didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
  });

  doc.save(`Klinik_${date}.pdf`);
}

// Ringkasan mingguan (dikongsi paparan & PDF): kelas x hari. Sel: {jenis: "ada" | "tiada" | "cuti", teks}.
export function ringkasMingguan({ rows, dates, classesList, classNameById, cuti = [] }) {
  const rekod = new Map(rows.map((r) => [`${r.classId}|${r.date}`, r]));
  const pct = (h, j) => (j ? `${((h / j) * 100).toFixed(1)}%` : "-");
  const jumlah = (list) => [list.reduce((s, r) => s + (r.presentCount || 0), 0), list.reduce((s, r) => s + (r.totalCount || 0), 0)];
  const sel = (list, date) => {
    if (list.length) return { jenis: "ada", teks: jumlah(list).join("/") };
    return cuti.includes(date) ? { jenis: "cuti", teks: "CUTI" } : { jenis: "tiada", teks: "-" };
  };
  // Kelas semasa + mana-mana kelas lain yang ada rekod minggu itu.
  const id = [...new Set([...classesList.map((c) => c.id), ...rows.map((r) => r.classId)])];
  const kelas = id
    .map((classId) => {
      const punya = dates.map((d) => rekod.get(`${classId}|${d}`)).filter(Boolean);
      return {
        nama: classNameById[classId] || classId,
        hari: dates.map((d) => sel([rekod.get(`${classId}|${d}`)].filter(Boolean), d)),
        peratus: pct(...jumlah(punya)),
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama, "ms", { numeric: true }));
  const ikutHari = dates.map((d) => rows.filter((r) => r.date === d));
  return {
    kelas,
    jumlah: { hari: ikutHari.map((l, i) => sel(l, dates[i])), peratusHari: ikutHari.map((l) => pct(...jumlah(l))), peratus: pct(...jumlah(rows)) },
  };
}

// Muka pertama laporan mingguan.
function lukisRingkasanMingguan(doc, fon, weekCode, { dates, ringkasan, kumpulan, pentadbir, ketua }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const m = 12;
  let y = 16;
  doc.setFont(fon.tajuk, fon.gayaTajuk);
  doc.setFontSize(14);
  doc.text("LAPORAN GURU BERTUGAS - LAPORAN KEHADIRAN MINGGUAN", m, y);
  if (weekCode) doc.text(weekCode, pageWidth - m, y, { align: "right" });
  y += 8;
  doc.setFontSize(10);
  [
    ["TARIKH", `${formatTarikhMs(dates[0]).tarikh} - ${formatTarikhMs(dates[dates.length - 1]).tarikh}`],
    ["KUMPULAN", kumpulan],
    ["KETUA GURU BERTUGAS", ketua],
    ["PENTADBIR BERTUGAS", pentadbir],
  ]
    .filter(([, v]) => v)
    .forEach(([k, v]) => {
      doc.setFont(fon.teks, "bold");
      doc.text(k, m, y);
      doc.setFont(fon.teks, "normal");
      doc.text(`: ${v}`, m + 48, y);
      y += 5.5;
    });

  const merah = { textColor: [220, 38, 38], fontStyle: "bold" };
  const kelabu = { textColor: [130, 130, 130] };
  const sel = (s) => ({ content: s.teks, styles: s.jenis === "tiada" ? merah : s.jenis === "cuti" ? kelabu : {} });
  const tebal = { fontStyle: "bold", fillColor: [241, 228, 232] };
  doc.autoTable({
    startY: y,
    margin: { left: m, right: m, bottom: 16 },
    theme: "grid",
    head: [["KELAS", ...dates.map((d) => `${formatTarikhMs(d).hari}\n${d.split("-").slice(1).reverse().map(Number).join("/")}`), "PERATUS"]],
    body: [
      ...ringkasan.kelas.map((k) => [k.nama, ...k.hari.map(sel), k.peratus]),
      ["JUMLAH", ...ringkasan.jumlah.hari.map((s) => s.teks), ringkasan.jumlah.peratus].map((content) => ({ content, styles: tebal })),
      ["PERATUS HADIR", ...ringkasan.jumlah.peratusHari, ""].map((content) => ({ content, styles: tebal })),
    ],
    styles: { fontSize: 8.5, cellPadding: 1.25, halign: "center", valign: "middle", lineColor: [190, 190, 190], lineWidth: 0.2, textColor: [25, 25, 25] },
    headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold", fontSize: 8 },
    columnStyles: { 0: { halign: "left", cellWidth: 40 }, 6: { cellWidth: 24, fontStyle: "bold" } },
    didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
  });
  y = doc.lastAutoTable.finalY + 5;
  doc.setFont(fon.teks, "normal");
  doc.setFontSize(8);
  doc.text("Angka: hadir / jumlah murid. Tanda - merah: kehadiran belum direkod.", m, y);
  y += 10;
  if (y > pageHeight - 36) {
    doc.addPage();
    drawFooter(doc, pageWidth, pageHeight, fon.teks);
    y = 20;
  }
  const w = 74;
  doc.setFontSize(9);
  [["Disediakan oleh,", "", "Guru Bertugas", m], ["Disemak oleh,", ketua, "Ketua Guru Bertugas", pageWidth - m - w]].forEach(([tajuk, nama, jawatan, x]) => {
    doc.text(tajuk, x, y);
    doc.setLineDashPattern([0.5, 0.8], 0);
    doc.line(x, y + 11, x + w, y + 11);
    doc.setLineDashPattern([], 0);
    if (nama) doc.text(nama, x, y + 15.5);
    doc.text(jawatan, x, y + (nama ? 19.5 : 15.5));
  });
}

// Muat turun, atau buka dialog cetak dlm tetingkap yang disediakan.
function keluarkanPdf(doc, nama, tetingkap) {
  if (!tetingkap || tetingkap.closed) return doc.save(nama);
  doc.autoPrint();
  const url = URL.createObjectURL(doc.output("blob"));
  tetingkap.location.replace(url);
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
}

function generatePdfInternal({ rows, classNameById, classesList, weekCode, dutyTeachers, dutyByDate, mingguan, tetingkap }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 12;
  const marginRight = 12;

  const byDate = new Map();
  for (const r of rows) {
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date).push(r);
  }
  const dates = [...byDate.keys()].sort();

  const guruSama = (dutyTeachers || "")
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean);

  if (mingguan) lukisRingkasanMingguan(doc, fon, weekCode, mingguan);

  (mingguan && !mingguan.sertakanHarian ? [] : dates).forEach((date, pageIdx) => {
    if (pageIdx > 0 || mingguan) doc.addPage();
    const teachers = dutyByDate ? dutyByDate[date] || [] : guruSama;

    const recordedRows = byDate
      .get(date)
      .map((r) => ({ ...r, className: classNameById[r.classId] || r.classId, updated: true }));

    const recordedClassIds = new Set(recordedRows.map((r) => r.classId));
    const missingRows = classesList
      .filter((c) => !recordedClassIds.has(c.id))
      .map((c) => ({
        classId: c.id,
        className: c.name,
        totalCount: c.studentCount || 0,
        presentCount: c.studentCount || 0,
        absentees: [],
        updated: false,
      }));

    const dateRows = [...recordedRows, ...missingRows].sort((a, b) => a.className.localeCompare(b.className));

    const { tarikh, hari } = formatTarikhMs(date);

    let y = 16;
    doc.setFont(fon.tajuk, fon.gayaTajuk);
    doc.setFontSize(14);
    doc.text("LAPORAN GURU BERTUGAS - LAPORAN KEHADIRAN HARIAN", marginLeft, y);
    if (weekCode) {
      doc.text(weekCode, pageWidth - marginRight, y, { align: "right" });
    }

    y += 8;
    doc.setFontSize(10);
    doc.setFont(fon.teks, "bold");
    doc.text("TARIKH", marginLeft, y);
    doc.setFont(fon.teks, "normal");
    doc.text(`: ${tarikh}`, marginLeft + 32, y);

    y += 6;
    doc.setFont(fon.teks, "bold");
    doc.text("HARI", marginLeft, y);
    doc.setFont(fon.teks, "normal");
    doc.text(`: ${hari}`, marginLeft + 32, y);

    if (teachers.length > 0) {
      y += 6;
      doc.setFont(fon.teks, "bold");
      doc.text("GURU BERTUGAS", marginLeft, y);
      doc.setFont(fon.teks, "normal");
      teachers.forEach((t, i) => {
        doc.text(`(${i + 1})  ${t.toUpperCase()}`, marginLeft + 32, y);
        y += 5;
      });
      y -= 5;
    }

    y += 8;

    const bodyRows = dateRows.map((r) => {
      const absentees = r.absentees || [];
      const namaMurid =
        absentees.length === 0
          ? ""
          : absentees.length === 1
            ? absentees[0].name
            : absentees.map((a, i) => `${i + 1}. ${a.name}`).join("\n");
      const sebab = absentees.length === 0 ? "" : absentees.map((a) => a.reason).join("\n");
      return [
        tingkatanCode(r.className),
        String(r.totalCount ?? 0),
        String(r.presentCount ?? 0),
        String(absentees.length),
        namaMurid,
        sebab,
      ];
    });

    const totalBil = dateRows.reduce((s, r) => s + (r.totalCount || 0), 0);
    const totalHadir = dateRows.reduce((s, r) => s + (r.presentCount || 0), 0);
    const totalTidakHadir = dateRows.reduce((s, r) => s + (r.absentees?.length || 0), 0);
    bodyRows.push(["JUMLAH", String(totalBil), String(totalHadir), String(totalTidakHadir), "", ""]);

    doc.autoTable({
      startY: y,
      margin: { left: marginLeft, right: marginRight },
      head: [["TING.", "BIL.\nMURID", "JUMLAH\nHADIR", "JUMLAH\nTIDAK HADIR", "NAMA MURID\nYANG TIDAK HADIR", "SEBAB"]],
      body: bodyRows,
      styles: { fontSize: 7.5, cellPadding: 1.8, valign: "middle", lineColor: [200, 200, 200] },
      headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold", halign: "center" },
      alternateRowStyles: { fillColor: [244, 244, 244] },
      columnStyles: {
        0: { halign: "center", cellWidth: 17 },
        1: { halign: "center", cellWidth: 14 },
        2: { halign: "center", cellWidth: 16 },
        3: { halign: "center", cellWidth: 16 },
        4: { cellWidth: "auto" },
        5: { cellWidth: 42 },
      },
      didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
      didParseCell: (data) => {
        if (data.section === "body" && data.row.index === bodyRows.length - 1) {
          data.cell.styles.fontStyle = "bold";
        }
        if (data.section === "body" && data.column.index === 3) {
          const n = Number(data.cell.raw);
          if (n > 0) {
            data.cell.styles.textColor = [220, 38, 38];
            data.cell.styles.fontStyle = "bold";
          }
        }
        if (data.section === "body" && data.column.index === 0 && dateRows[data.row.index] && !dateRows[data.row.index].updated) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = "bold";
        }
      },
    });
  });

  const filename =
    mingguan
      ? `Laporan_Kehadiran_Mingguan_${(weekCode || mingguan.dates[0]).replace("/", "_")}.pdf`
      : dates.length === 1
        ? `Laporan_Kehadiran_${dates[0]}.pdf`
        : `Laporan_Kehadiran_${dates[0]}_${dates[dates.length - 1]}.pdf`;
  keluarkanPdf(doc, filename, tetingkap);
}

// ---------- PDF LAPORAN KEROSAKAN (tab Kerosakan, guru.html) ----------
// rows: [{tarikh, lokasi, kategori, keterangan, tahap, status, catatan, pelapor}] — A4 landskap.
export function generateKerosakanPdf({ tajuk, rows }) {
  if (!pdfReady()) return;
  if (tungguFon(() => generateKerosakanPdf({ tajuk, rows }))) return;
  if (!rows || rows.length === 0) {
    alert("Tiada laporan kerosakan untuk dicetak.");
    return;
  }
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const m = 12;
    doc.setFont(fon.tajuk, fon.gayaTajuk);
    doc.setFontSize(14);
    doc.text("LAPORAN KEROSAKAN SM SAINS KUALA SELANGOR", m, 15);
    doc.setFontSize(9.5);
    doc.setFont(fon.teks, "normal");
    doc.text(`${tajuk || "Semua laporan"}   |   ${rows.length} laporan   |   Dijana: ${tarikhJanaan()}`, m, 21);
    const warna = { BAHARU: [198, 40, 40], TINDAKAN: [178, 106, 0], SELESAI: [30, 122, 58] };
    doc.autoTable({
      startY: 25,
      margin: { left: m, right: m },
      theme: "grid",
      head: [["BIL", "TARIKH", "LOKASI", "KATEGORI", "KETERANGAN", "TAHAP", "STATUS", "TINDAKAN / CATATAN", "PELAPOR"]],
      body: rows.map((r, i) => [
        { content: String(i + 1), styles: { halign: "center" } },
        r.tarikh,
        r.lokasi,
        r.kategori,
        r.keterangan,
        { content: r.tahap, styles: r.tahap === "SEGERA" ? { textColor: [198, 40, 40], fontStyle: "bold" } : {} },
        { content: r.statusLabel, styles: { textColor: warna[r.status] || [0, 0, 0], fontStyle: "bold" } },
        r.catatan || "-",
        r.pelapor,
      ]),
      styles: { fontSize: 7.8, cellPadding: 1.6, valign: "top", lineColor: [170, 170, 170], lineWidth: 0.2 },
      headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold", halign: "center", fontSize: 7.5 },
      columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 20 }, 2: { cellWidth: 42 }, 3: { cellWidth: 20 }, 5: { cellWidth: 17 }, 6: { cellWidth: 24 }, 7: { cellWidth: 48 }, 8: { cellWidth: 34 } },
      didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
    });
    doc.save(`Laporan_Kerosakan_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

// ---------- PDF KEBERADAAN GURU (tab Keberadaan, guru.html) — A4 landskap, utk fail pejabat ----------
// opts: {tajuk, julatLabel, kodMinggu, kumpulan, ketua, days: [{label, rows: [{nama, jenis, penganjur, tempat, tarikh, relief}]}], fail}
export function generateKeberadaanPdf(opts) {
  if (!pdfReady()) return;
  if (tungguFon(() => generateKeberadaanPdf(opts))) return;
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const m = 12;
    let y = 15;
    doc.setFont(fon.tajuk, fon.gayaTajuk);
    doc.setFontSize(14);
    doc.text(opts.tajuk, m, y);
    y += 8;
    doc.setFontSize(10);
    const kiri = [
      ["KUMPULAN", opts.kumpulan || "-"],
      ["KETUA GURU BERTUGAS", opts.ketua || "-"],
    ];
    const d = new Date();
    const kanan = [
      ["TARIKH", opts.julatLabel || "-"],
      ["DIJANA", `${tarikhJanaan()}, ${d.toLocaleTimeString("ms-MY", { hour: "numeric", minute: "2-digit" })}`],
    ];
    doc.setFont(fon.teks, "bold");
    const kx = m + Math.max(...kiri.map(([k]) => doc.getTextWidth(k))) + 2;
    const rx0 = pageWidth / 2 + 10;
    const rx = rx0 + Math.max(...kanan.map(([k]) => doc.getTextWidth(k))) + 2;
    kiri.forEach(([k, v], i) => {
      doc.setFont(fon.teks, "bold");
      doc.text(k, m, y + i * 5.5);
      doc.text(kanan[i][0], rx0, y + i * 5.5);
      doc.setFont(fon.teks, "normal");
      doc.text(`: ${v}`, kx, y + i * 5.5);
      doc.text(`: ${kanan[i][1]}`, rx, y + i * 5.5);
    });
    y += 9;
    const body = [];
    opts.days.forEach((day) => {
      body.push([{ content: day.label, colSpan: 8, styles: { fillColor: [241, 228, 232], fontStyle: "bold" } }]);
      if (!day.rows.length) body.push([{ content: "Tiada guru keluar / bercuti", colSpan: 8, styles: { halign: "center", textColor: [110, 110, 110] } }]);
      day.rows.forEach((r, i) => body.push([{ content: String(i + 1), styles: { halign: "center" } }, r.nama, r.jenis, r.penganjur, r.tempat, r.tarikh, r.relief, ""]));
    });
    doc.autoTable({
      startY: y,
      margin: { left: m, right: m },
      theme: "grid",
      head: [["BIL", "NAMA GURU", "JENIS URUSAN", "PENGANJUR", "TEMPAT", "TARIKH", "RELIEF", "CATATAN GB"]],
      body,
      styles: { fontSize: 8, cellPadding: 1.6, valign: "top", lineColor: [170, 170, 170], lineWidth: 0.2 },
      headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold", halign: "center", fontSize: 7.8 },
      columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 58 }, 2: { cellWidth: 52 }, 3: { cellWidth: 28 }, 5: { cellWidth: 20 }, 6: { cellWidth: 14, halign: "center" }, 7: { cellWidth: 34 } },
      didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
    });
    let sy = doc.lastAutoTable.finalY + 10;
    if (sy > pageHeight - 30) {
      doc.addPage();
      drawFooter(doc, pageWidth, pageHeight, fon.teks);
      sy = 20;
    }
    doc.setFont(fon.teks, "normal");
    doc.setFontSize(9);
    const w = 70;
    [["Disediakan oleh,", "Ketua Guru Bertugas", m], ["Disemak oleh,", "Pengetua / Penolong Kanan", pageWidth - m - w]].forEach(([a, b, x]) => {
      doc.text(a, x, sy);
      doc.setLineDashPattern([0.5, 0.8], 0);
      doc.line(x, sy + 14, x + w, sy + 14);
      doc.setLineDashPattern([], 0);
      doc.text(b, x, sy + 19);
    });
    doc.save(`${opts.fail || "Keberadaan_Guru"}.pdf`);
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}

// ---------- PDF LAPORAN PERHIMPUNAN PAGI (tab Ucapan Pagi, guru.html) — A4 potret ----------
// Aksara yang tiada dlm Quicksand ditukar kepada yang setara atau dibuang (jika tidak, ia dicetak kosong).
function teksPdf(s) {
  return String(s || "")
    .normalize("NFC")
    .replace(/[\u2192\u21d2\u27a1]/g, "->")
    .replace(/[\u2010\u2011\u2012]/g, "-")
    .replace(/[\u25cf\u25aa\u25a0\u2023\u25e6]/g, "\u2022")
    .replace(/\t/g, "    ")
    .replace(/[\u0100-\u024f\u1e00-\u1eff]/g, (c) => c.normalize("NFD")[0]) // cth. huruf transliterasi bertanda
    .replace(/[^\n\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/g, "");
}

// opts: {date, minggu, kumpulan, ketua, guruBertugas: [nama], pencatat: [nama], rows: [{nama, ucapan}]}
export function generateUcapanPagiPdf(opts) {
  if (!pdfReady()) return;
  if (!opts.rows?.length) {
    alert("Belum ada ucapan dicatat untuk tarikh ini.");
    return;
  }
  if (tungguFon(() => generateUcapanPagiPdf(opts))) return;
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const fon = pasangFonPdf(doc); // tajuk: Fredoka; teks lain: Quicksand
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const m = 14;
    const { tarikh, hari } = formatTarikhMs(opts.date);

    let y = 17;
    doc.setFont(fon.tajuk, fon.gayaTajuk);
    doc.setFontSize(15);
    doc.text("LAPORAN PERHIMPUNAN PAGI", m, y);
    y += 6;
    doc.setFontSize(10.5);
    doc.text("SM SAINS KUALA SELANGOR", m, y);
    y += 8;

    doc.setFontSize(10);
    doc.setFont(fon.teks, "bold");
    const maklumat = [
      ["TARIKH", `${tarikh} (${hari})`],
      ["MINGGU", opts.minggu],
      ["KUMPULAN", opts.kumpulan],
      ["KETUA GURU BERTUGAS", opts.ketua],
      ["GURU BERTUGAS", (opts.guruBertugas || []).join(", ")],
      ["DICATAT OLEH", (opts.pencatat || []).join(", ")],
    ].filter(([, v]) => v);
    const nilaiX = m + Math.max(...maklumat.map(([k]) => doc.getTextWidth(k))) + 3;
    maklumat.forEach(([k, v]) => {
      doc.setFont(fon.teks, "bold");
      doc.text(k, m, y);
      doc.setFont(fon.teks, "normal");
      const baris = doc.splitTextToSize(teksPdf(v), pageWidth - m - nilaiX - 3);
      doc.text(":", nilaiX, y);
      doc.text(baris, nilaiX + 3, y);
      y += baris.length * 4.6 + 1.2;
    });

    doc.autoTable({
      startY: y + 1,
      margin: { left: m, right: m, top: 16, bottom: 18 },
      theme: "grid",
      head: [["BIL", "NAMA", "UCAPAN / MAKLUMAT YANG DISAMPAIKAN"]],
      body: opts.rows.map((r, i) => [String(i + 1), teksPdf(r.nama), teksPdf(r.ucapan)]),
      styles: { fontSize: 10.5, cellPadding: 2.6, valign: "top", lineColor: [170, 170, 170], lineWidth: 0.2, textColor: [25, 25, 25] },
      headStyles: { fillColor: [27, 38, 53], textColor: 255, fontStyle: "bold", halign: "center", fontSize: 9.5 },
      columnStyles: { 0: { cellWidth: 12, halign: "center" }, 1: { cellWidth: 48, fontStyle: "bold" }, 2: { cellWidth: "auto" } },
      didDrawPage: () => drawFooter(doc, pageWidth, pageHeight, fon.teks),
    });

    let sy = doc.lastAutoTable.finalY + 12;
    if (sy > pageHeight - 46) {
      doc.addPage();
      drawFooter(doc, pageWidth, pageHeight, fon.teks);
      sy = 22;
    }
    const w = 74;
    const penyedia = opts.pencatat?.length === 1 ? opts.pencatat[0] : "";
    [
      ["Disediakan oleh,", penyedia, "Guru Bertugas", m],
      ["Disemak oleh,", opts.ketua, "Ketua Guru Bertugas", pageWidth - m - w],
    ].forEach(([tajuk, nama, jawatan, x]) => {
      doc.setFont(fon.teks, "normal");
      doc.setFontSize(9.5);
      doc.text(tajuk, x, sy);
      doc.setLineDashPattern([0.5, 0.8], 0);
      doc.line(x, sy + 15, x + w, sy + 15);
      doc.setLineDashPattern([], 0);
      let ny = sy + 20;
      if (nama) {
        const baris = doc.splitTextToSize(teksPdf(nama), w);
        doc.setFont(fon.teks, "bold");
        doc.text(baris, x, ny);
        ny += baris.length * 4.4;
      }
      doc.setFont(fon.teks, "normal");
      doc.text(jawatan, x, ny);
    });

    // Laporan panjang: nombor halaman pada setiap helaian.
    const jumlah = doc.getNumberOfPages();
    if (jumlah > 1) {
      for (let i = 1; i <= jumlah; i++) {
        doc.setPage(i);
        doc.setFont(fon.teks, "normal");
        doc.setFontSize(8);
        doc.text(`${i} / ${jumlah}`, pageWidth - m, pageHeight - 8, { align: "right" });
      }
    }
    doc.save(`Perhimpunan_Pagi_${opts.date}.pdf`);
  } catch (e) {
    alert(`Gagal jana PDF: ${e.message}`);
  }
}
