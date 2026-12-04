/* Persekitaran Apps Script tiruan untuk PdPcku: Sheet KusessApp (UsersGuru + APDM) dan Sheet rekod yang dicipta oleh skrip.
 * Dibina di atas Google tiruan Kelasku (SpreadsheetApp.create, Script Properties, HTML → PDF tiruan). */
const path = require('path');
const kelasku = require('../kelasku/mock-gas');

function muatPelayan() {
  return kelasku.muatPelayan({ skrip: path.join(__dirname, '..', '..', 'apps-script', 'pdpcku', 'Pdpcku.gs') });
}

/** UsersGuru (3 guru + admin) dan APDM: 4 NILAM (5 murid), 4 DELIMA (4), 5 ZAMRUD (3), seorang BERPINDAH. */
function isiInduk(p) {
  const g = p.ssGuru.insertSheet('UsersGuru', 92582127);
  g.d = [
    ['Bil', 'Nama', 'ID DELIMa', 'Emel KUSESS', 'Emel Pejabat'],
    [1, 'AMINAH BINTI ALI', 'g-11111111@moe-dl.edu.my', 'aminah@kusess.edu.my', 'pejabat@kusess.edu.my'],
    [2, 'BADRUL BIN HASSAN', 'g-22222222@moe-dl.edu.my', '', 'pejabat@kusess.edu.my'],
    [3, 'IBRAHIM BIN KADRI', 'g-03355699@moe-dl.edu.my', 'ibrahim.kadri@kusess.edu.my', ''],
    [4, 'CHE SITI BINTI YUSOF', 'g-33333333@moe-dl.edu.my', '', ''],
  ];
  const a = p.ssGuru.insertSheet('APDM');
  const m = (bil, nama, kp, ting, kelas, status) => [bil, nama, kp, 'LELAKI', 'TINGKATAN ' + ting, kelas, status || 'BERSEKOLAH'];
  a.d = [
    ['SENARAI MURID APDM'],
    ['BIL', 'NAMA', 'NO. PENGENALAN', 'JANTINA', 'TAHUN / TINGKATAN', 'NAMA KELAS', 'STATUS PENGAJIAN'],
    m(1, 'ADAM HARIZ BIN SHAHRUL', '100101101111', 'EMPAT', 'NILAM'),
    m(2, 'AIMAN HAKIM BIN ROSLI', '100102101112', 'EMPAT', 'NILAM'),
    m(3, 'ALYA MAISARAH BINTI RAZAK', '100103101113', 'EMPAT', 'NILAM'),
    m(4, 'DANISH IRFAN BIN ZULKIFLI', '100104101114', 'EMPAT', 'NILAM'),
    m(5, 'NUR AISYAH BINTI KAMAL', '100105101115', 'EMPAT', 'NILAM'),
    m(6, 'EJAZ BIN PINDAH', '100106101116', 'EMPAT', 'NILAM', 'BERPINDAH'),
    m(7, 'AHMAD FIRDAUS BIN LATIF', '100201102221', 'EMPAT', 'DELIMA'),
    m(8, 'BATRISYIA BINTI HALIM', '100202102222', 'EMPAT', 'DELIMA'),
    m(9, 'MUHAMMAD AQIL BIN TAHIR', '100203102223', 'EMPAT', 'DELIMA'),
    m(10, 'ZARA SOFEA BINTI IDRIS', '100204102224', 'EMPAT', 'DELIMA'),
    m(11, 'HANA SAFIYA BINTI IDRIS', '090301103331', 'LIMA', 'ZAMRUD'),
    m(12, 'IZZ RAYYAN BIN HAMDAN', '090302103332', 'LIMA', 'ZAMRUD'),
    m(13, 'ZAFRAN BIN KHAIRUL', '090303103333', 'LIMA', 'ZAMRUD'),
  ];
  return p;
}

module.exports = { muatPelayan, isiInduk, tokenUji: kelasku.tokenUji, EMEL_PELAYAN: kelasku.EMEL_PELAYAN };
