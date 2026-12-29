/* Persekitaran Apps Script tiruan untuk Koku: Sheet KusessApp (UsersGuru, Users, APDM), Sheet rekod dan folder Drive yang dicipta oleh skrip.
 * Dibina di atas Google tiruan Kelasku dan data induk PdPcku. */
const path = require('path');
const kelasku = require('../kelasku/mock-gas');
const pdpcku = require('../pdpcku/mock-gas');

function muatPelayan() {
  return kelasku.muatPelayan({ skrip: path.join(__dirname, '..', '..', 'apps-script', 'koku', 'Koku.gs') });
}
/** UsersGuru dan APDM PdPcku (12 murid: 4 NILAM 5, 4 DELIMA 4, 5 ZAMRUD 3) + tab Users dengan rumah sukan. ZAFRAN tiada rumah; BATRISYIA tiada dalam Users. */
function isiInduk(p) {
  pdpcku.isiInduk(p);
  const u = p.ssGuru.insertSheet('Users');
  const m = (n, nama, ting, kelas, rumah) => [nama, 'm-' + n + '@moe-dl.edu.my', ting, kelas, rumah];
  u.d = [['Nama', 'Emel', 'Tahap/Tgkt', 'Kelas', 'Rumah Sukan'],
    m(1, 'Adam Hariz bin Shahrul', 'Tingkatan 4', 'NILAM', 'WAJA'), m(2, 'Aiman Hakim bin Rosli', 'Tingkatan 4', 'NILAM', 'Rumah Wira'), m(3, 'Alya Maisarah binti Razak', 'Tingkatan 4', 'NILAM', 'Satria'),
    m(4, 'Danish Irfan bin Zulkifli', 'Tingkatan 4', 'NILAM', 'Perdana'), m(5, 'Nur Aisyah binti Kamal', 'Tingkatan 4', 'NILAM', 'waja'), m(7, 'Ahmad Firdaus bin Latif', 'Tingkatan 4', 'DELIMA', 'Wira'),
    m(9, 'Muhammad Aqil bin Tahir', 'Tingkatan 4', 'DELIMA', 'Satria'), m(10, 'Zara Sofea binti Idris', 'Tingkatan 4', 'DELIMA', 'Perdana'), m(11, 'Hana Safiya binti Idris', 'Tingkatan 5', 'ZAMRUD', 'Waja'),
    m(12, 'Izz Rayyan bin Hamdan', 'Tingkatan 5', 'ZAMRUD', 'Wira'), m(13, 'Zafran bin Khairul', 'Tingkatan 5', 'ZAMRUD', ''),
    m(20, 'Murid Pindah', '4', 'TPS', 'Waja'), m(21, 'Tiada Dalam Apdm', 'Tingkatan 4', 'NILAM', 'Waja')];
  return p;
}
module.exports = { muatPelayan, isiInduk, tokenUji: kelasku.tokenUji };
