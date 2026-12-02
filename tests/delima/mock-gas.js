/* Google Apps Script tiruan untuk menguji apps-script/delima/Delima.gs dalam Node.
 * Menggunakan data ujian Wargaku (tests/warga/mock-gas.js): tab UsersGuru dan Users dalam satu Google Sheet, iaitu Sheet yang
 * sama yang dibaca oleh API ID DELIMa. */
const path = require('path');
const warga = require('../warga/mock-gas');

function muatPelayan(opts) {
  return warga.muatPelayan(Object.assign({ skrip: path.join(__dirname, '..', '..', 'apps-script', 'delima', 'Delima.gs') }, opts || {}));
}

module.exports = { muatPelayan, isiData: warga.isiData, tokenUji: warga.tokenUji, KEPALA_MURID: warga.KEPALA_MURID };
