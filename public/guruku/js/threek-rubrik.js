// Rubrik pemarkahan Program 3K (Borang Semakan Item 3K Kelas).
// Setiap rekod `threeK` menyimpan nombor rubriknya dalam medan `rubrik`. Rekod TANPA medan itu disimpan sebelum
// V1.50 dan memakai rubrik 1 (9 item, 65 markah): ia terus dipaparkan dengan rubrik asalnya, supaya markah lama
// tidak disalah tafsir. Rekod baharu memakai RUBRIK_3K_SEMASA.
// Rubrik berubah lagi? Tambah nombor baharu di sini dan naikkan RUBRIK_3K_SEMASA; JANGAN ubah rubrik yang sudah dipakai.

export const RUBRIK_3K = {
  // Hingga V1.49
  1: [
    { label: "Keseluruhan kelas tersusun, menarik, kemas dan bersih", markahPenuh: 20 },
    { label: "Sudut Hadis 40 ada dan lengkap", markahPenuh: 5 },
    { label: "Peraturan kelas dipamerkan", markahPenuh: 5 },
    { label: "Pelan kedudukan pelajar dipamerkan", markahPenuh: 5 },
    { label: "Moto dan cogan kata kelas dipamerkan", markahPenuh: 5 },
    { label: "Senarai inventori dipamerkan di pintu kelas", markahPenuh: 5 },
    { label: "Pelan kecemasan kebakaran dipamerkan", markahPenuh: 5 },
    { label: "Jam dinding ada dan berfungsi", markahPenuh: 5 },
    { label: "Inovasi/Nilai tambah (cth. sudut bacaan, hiasan)", markahPenuh: 10 },
  ],
  // V1.50: Borang Semakan Item 3K Kelas 2026 (3 item, 100 markah).
  // butiran = perkara yang disemak; tahap = [nama, markah minimum, markah maksimum], tertinggi dahulu.
  2: [
    {
      label: "Kebersihan kelas secara keseluruhan",
      markahPenuh: 50,
      butiran: [
        "Lantai bersih",
        "Bakul sampah terurus",
        "Cermin tingkap bersih",
        "Susunan meja murid tersusun",
        "Jam dinding berfungsi",
        "Rak toyogo kemas",
        "Tiada buku di atas meja/kerusi",
      ],
      tahap: [
        ["Cemerlang", 40, 50],
        ["Baik", 30, 39],
        ["Sederhana", 20, 29],
        ["Memuaskan", 10, 19],
        ["Tidak Memuaskan", 0, 9],
      ],
    },
    {
      label: "Maklumat asas dan penting dipaparkan dan lengkap",
      markahPenuh: 40,
      butiran: [
        "Peraturan kelas",
        "Pelan kedudukan murid, pelan kecemasan",
        "Visi, misi, moto dan cogan kata sekolah dan kelas",
        "Senarai inventori",
        "Sudut mata pelajaran, sudut sistem rumah",
        "Carta organisasi, jadual bertugas, jadual kelas",
      ],
      tahap: [
        ["Cemerlang", 30, 40],
        ["Baik", 20, 29],
        ["Memuaskan", 10, 19],
        ["Tidak Memuaskan", 0, 9],
      ],
    },
    {
      label: "Inovasi/Nilai tambah",
      markahPenuh: 10,
      butiran: ["Sudut bacaan", "Sudut STEM", "Hiasan kelas (langsir, alas meja guru dan murid dll)", "Sudut Hadis 40"],
      tahap: [
        ["Baik", 8, 10],
        ["Sederhana", 4, 7],
        ["Tidak Memuaskan", 0, 3],
      ],
    },
  ],
};

export const RUBRIK_3K_SEMASA = 2;

// Anugerah bintang mengikut peratus markah: [bintang, minimum, maksimum]. Sama bagi kedua-dua rubrik.
export const ANUGERAH_3K = [
  [5, 90, 100],
  [4, 70, 89],
  [3, 60, 69],
  [2, 41, 59],
  [1, 0, 40],
];
export const NOTA_ANUGERAH_3K = "2 Bintang dan 1 Bintang: tidak mencapai piawaian penilaian 3K Kelas.";

// Nombor rubrik bagi satu rekod threeK: data dokumen (atau null jika belum disimpan → rubrik semasa).
export function rubrikRekod3k(data) {
  if (!data) return RUBRIK_3K_SEMASA;
  return RUBRIK_3K[data.rubrik] ? Number(data.rubrik) : 1;
}

export function itemRubrik3k(rubrik) {
  return RUBRIK_3K[rubrik] || RUBRIK_3K[RUBRIK_3K_SEMASA];
}

export function markahPenuh3k(rubrik) {
  return itemRubrik3k(rubrik).reduce((s, i) => s + i.markahPenuh, 0);
}

// Indeks tahap (dalam item.tahap) yang mengandungi markah itu; -1 jika item tiada tahap.
export function indeksTahap3k(item, markah) {
  return (item.tahap || []).findIndex(([, min, maks]) => markah >= min && markah <= maks);
}
