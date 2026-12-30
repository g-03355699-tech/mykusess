// Kelas kohort yang sudah tamat (V1.61).
// Dalam APDM, murid Tingkatan 5 yang tamat ditanda dengan TAHUN tamat (cth. "2026"), jadi segerak
// APDM (apps-script/SyncMurid.gs) menamakan kelas mereka "T2026 Berlian". Itu bukan tingkatan:
// kelas ini tidak dikira dalam kehadiran, 3K, WhatsApp atau jadual, dan dipaparkan sebagai
// "T5 2026 Berlian". Nama dokumen TIDAK diubah supaya segerak masih dapat memadankannya.
const POLA_TAMAT = /^T(?:5\s+)?(20\d{2})(?:\s+(.*))?$/i;

// Tahun tamat (cth. 2026), atau null jika kelas itu masih bersekolah.
export function tahunTamat(namaKelas) {
  const m = String(namaKelas || "").trim().match(POLA_TAMAT);
  return m ? Number(m[1]) : null;
}

// "T2026 Berlian" → "T5 2026 Berlian"; kelas lain tidak berubah.
export function namaPaparKelas(namaKelas) {
  const m = String(namaKelas || "").trim().match(POLA_TAMAT);
  return m ? `T5 ${m[1]} ${m[2] || ""}`.trim() : String(namaKelas || "");
}

// Asingkan kelas yang masih bersekolah daripada kohort yang sudah tamat.
export function asingKelas(classes) {
  const aktif = [];
  const tamat = [];
  (classes || []).forEach((c) => (tahunTamat(c.name) ? tamat : aktif).push(c));
  return { aktif, tamat };
}

// [{ tahun: 2026, kelas: 5, murid: 144 }] mengikut tahun.
export function ringkasTamat(tamat) {
  const ikutTahun = new Map();
  (tamat || []).forEach((c) => {
    const tahun = tahunTamat(c.name);
    const r = ikutTahun.get(tahun) || { tahun, kelas: 0, murid: 0 };
    r.kelas += 1;
    r.murid += Number(c.studentCount) || 0;
    ikutTahun.set(tahun, r);
  });
  return [...ikutTahun.values()].sort((a, b) => a.tahun - b.tahun);
}
