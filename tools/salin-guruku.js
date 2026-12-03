/* Salin antara muka Guruku (repo HadirKUSESS) ke public/guruku/ supaya Guruku dihoskan dalam MyKUSESS (mykusess.web.app/guruku/).
 * Kod Guruku kekal diselenggara dalam repo HadirKUSESS; public/guruku/ ialah salinan, jangan sunting di sini.
 * Data Guruku kekal dalam projek Firebase hadirkusess (js/firebase-config.js dalam salinan itu).
 * Guna: node tools/salin-guruku.js [folder repo HadirKUSESS]      (lalai: _migrasi/HadirKUSESS) */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const AKAR = path.join(__dirname, '..');
const SUMBER = path.resolve(process.argv[2] || path.join(AKAR, '_migrasi', 'HadirKUSESS'));
const SASARAN = path.join(AKAR, 'public', 'guruku');
// Hanya fail yang dihidang kepada pelayar: halaman di akar + css/ + js/ + fon/. Tidak disalin: apps-script/, README.md, CLAUDE.md,
// firebase.json, firestore.rules, firestore.indexes.json dan fail bertitik.
const FOLDER = ['css', 'js', 'fon'];     // fon/ = TTF yang dibenamkan dalam PDF Laporan 3K (Guruku V1.51)

if (!fs.existsSync(path.join(SUMBER, 'index.html')) || !fs.existsSync(path.join(SUMBER, 'js', 'firebase-config.js'))) {
  console.error('Bukan repo Guruku (index.html / js/firebase-config.js tiada): ' + SUMBER);
  process.exit(1);
}

function senarai(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((f) => {
    if (f.name.startsWith('.')) return [];
    const penuh = path.join(folder, f.name);
    return f.isDirectory() ? senarai(penuh) : [penuh];
  });
}
const fail = fs.readdirSync(SUMBER).filter((n) => n.endsWith('.html')).map((n) => path.join(SUMBER, n))
  .concat(FOLDER.flatMap((f) => (fs.existsSync(path.join(SUMBER, f)) ? senarai(path.join(SUMBER, f)) : [])));

// Guruku berada dalam subfolder di sini: kod yang mengandaikan akar domain (laluan bermula "/", atau location.origin + "/") akan rosak.
const AKAR_DOMAIN = /(?:src|href)="\/(?!\/)|location\.origin\s*(?:\+\s*["'`]\/|\}\/)|(?:location\.href|location)\s*=\s*["'`]\/(?!\/)/;
const salah = fail.filter((f) => /\.(html|js)$/.test(f)).flatMap((f) => fs.readFileSync(f, 'utf8').split(/\r?\n/)
  .map((baris, i) => (AKAR_DOMAIN.test(baris) ? path.relative(SUMBER, f) + ':' + (i + 1) + ': ' + baris.trim().slice(0, 120) : '')).filter(Boolean));
if (salah.length) {
  console.error('Tidak disalin: kod berikut mengandaikan Guruku berada di akar domain. Guna laluan relatif / new URL("...", location.href).\n  ' + salah.join('\n  '));
  process.exit(1);
}

fs.rmSync(SASARAN, { recursive: true, force: true });
fail.forEach((dari) => {
  const ke = path.join(SASARAN, path.relative(SUMBER, dari));
  fs.mkdirSync(path.dirname(ke), { recursive: true });
  fs.copyFileSync(dari, ke);
});

const git = (...a) => { try { return execFileSync('git', ['-C', SUMBER].concat(a), { encoding: 'utf8' }).trim(); } catch (e) { return ''; } };
const versi = (/class="versi">([^<]+)</.exec(fs.readFileSync(path.join(SUMBER, 'index.html'), 'utf8')) || [])[1] || '?';
console.log(fail.length + ' fail disalin ke public/guruku/ · Guruku ' + versi + ' · commit ' + (git('rev-parse', '--short', 'HEAD') || '?'));
if (git('status', '--porcelain')) console.log('AMARAN: repo sumber ada perubahan yang belum di-commit; salinan ini mengandungi perubahan itu.');
