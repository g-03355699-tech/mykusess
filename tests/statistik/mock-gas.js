/* Google Apps Script tiruan untuk menguji apps-script/statistik/Statistik.gs dalam Node.
 * Menggunakan simulasi e-Relief (tests/erelief/mock-gas.js): Script Properties (p.props), jam pelayan (p.jam), token Firebase tiruan.
 *   p.kunciSibuk = true   LockService.tryLock gagal (pelayan sibuk)
 *   p.fs(tarikh) / p.fk(tarikh)   kiraan yang disimpan bagi satu hari (waktu Malaysia / waktu Pasifik), atau null */
const path = require('path');
const asas = require('../erelief/mock-gas');

function muatPelayan(opts) {
  const p = asas.muatPelayan(Object.assign({ skrip: path.join(__dirname, '..', '..', 'apps-script', 'statistik', 'Statistik.gs') }, opts || {}));
  p.kunciSibuk = false;
  p.sandbox.LockService = { getScriptLock() { return { tryLock() { return !p.kunciSibuk; }, waitLock() {}, releaseLock() {} }; } };
  const baca = (k) => (p.props.has(k) ? JSON.parse(p.props.get(k)) : null);
  p.fs = (tarikh) => baca('FS_' + tarikh);
  p.fk = (tarikh) => baca('FK_' + tarikh);
  return p;
}

module.exports = { muatPelayan, tokenUji: asas.tokenUji };
