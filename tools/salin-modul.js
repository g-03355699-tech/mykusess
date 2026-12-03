/* Salin antara muka sesuatu modul daripada repo lain ke public/<modul>/ supaya modul itu dihoskan dalam MyKUSESS
 * (mykusess.web.app/<modul>/). Kod modul kekal diselenggara dalam repo asalnya; public/<modul>/ ialah salinan, jangan sunting di sini.
 * Data modul kekal dalam projek Firebase asalnya (konfigurasi Firebase berada dalam salinan itu).
 *   guruku   : repo HadirKUSESS (projek hadirkusess)              lalai _migrasi/HadirKUSESS
 *   wardenku : repo Firebase-e-Outing-KUSESS (projek e-outing-kusess)  lalai _migrasi/Wardenku  (laman dalam folder public/ repo itu)
 * Guna: node tools/salin-modul.js <guruku|wardenku> [folder repo] */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const AKAR = path.join(__dirname, '..');
// akar   = folder dalam repo yang dihidang kepada pelayar ('' = akar repo)
// folder = subfolder yang disalin bersama semua halaman .html di akar itu
// wajib  = fail yang mesti ada (pengesahan bahawa folder itu benar-benar repo modul tersebut)
// buang  = halaman yang tidak disalin
// versi  = corak versi modul dalam index.html (untuk laporan sahaja)
const MODUL = {
  // fon/ = TTF yang dibenamkan dalam PDF Guruku (V1.51). Tidak disalin: apps-script/, README.md, CLAUDE.md, firebase.json, firestore.rules.
  guruku: { nama: 'Guruku', repo: 'HadirKUSESS', akar: '', folder: ['css', 'js', 'fon'], wajib: ['index.html', 'js/firebase-config.js'], buang: [],
    versi: /class="versi">([^<]+)</ },
  // 404.html = halaman 404 hos wardenkusess sahaja. kiosk.html disalin supaya pautan Kiosk dalam laman utama staf tidak putus.
  wardenku: { nama: 'Wardenku', repo: 'Wardenku', akar: 'public', folder: ['css', 'assets'], wajib: ['index.html', 'kiosk.html'], buang: ['404.html'],
    versi: /const APP_VERSION = '([^']+)'/ },
};

const kunci = process.argv[2];
const M = MODUL[kunci];
if (!M) {
  console.error('Guna: node tools/salin-modul.js <' + Object.keys(MODUL).join('|') + '> [folder repo]');
  process.exit(1);
}
const REPO = path.resolve(process.argv[3] || path.join(AKAR, '_migrasi', M.repo));
const SUMBER = path.join(REPO, M.akar);
const SASARAN = path.join(AKAR, 'public', kunci);

if (M.wajib.some((f) => !fs.existsSync(path.join(SUMBER, f)))) {
  console.error('Bukan repo ' + M.nama + ' (' + M.wajib.join(' / ') + ' tiada): ' + SUMBER);
  process.exit(1);
}

function senarai(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((f) => {
    if (f.name.startsWith('.')) return [];
    const penuh = path.join(folder, f.name);
    return f.isDirectory() ? senarai(penuh) : [penuh];
  });
}
const fail = fs.readdirSync(SUMBER).filter((n) => n.endsWith('.html') && M.buang.indexOf(n) < 0).map((n) => path.join(SUMBER, n))
  .concat(M.folder.flatMap((f) => (fs.existsSync(path.join(SUMBER, f)) ? senarai(path.join(SUMBER, f)) : [])));

// Modul berada dalam subfolder di sini: kod yang mengandaikan akar domain (laluan bermula "/", atau location.origin + "/") akan rosak.
const AKAR_DOMAIN = /(?:src|href)="\/(?!\/)|location\.origin\s*(?:\+\s*["'`]\/|\}\/)|(?:location\.href|location)\s*=\s*["'`]\/(?!\/)/;
const salah = fail.filter((f) => /\.(html|js)$/.test(f)).flatMap((f) => fs.readFileSync(f, 'utf8').split(/\r?\n/)
  .map((baris, i) => (AKAR_DOMAIN.test(baris) ? path.relative(SUMBER, f) + ':' + (i + 1) + ': ' + baris.trim().slice(0, 120) : '')).filter(Boolean));
if (salah.length) {
  console.error('Tidak disalin: kod berikut mengandaikan ' + M.nama + ' berada di akar domain. Guna laluan relatif / new URL("...", location.href).\n  ' + salah.join('\n  '));
  process.exit(1);
}

fs.rmSync(SASARAN, { recursive: true, force: true });
fail.forEach((dari) => {
  const ke = path.join(SASARAN, path.relative(SUMBER, dari));
  fs.mkdirSync(path.dirname(ke), { recursive: true });
  fs.copyFileSync(dari, ke);
});

const git = (...a) => { try { return execFileSync('git', ['-C', REPO].concat(a), { encoding: 'utf8' }).trim(); } catch (e) { return ''; } };
const versi = (M.versi.exec(fs.readFileSync(path.join(SUMBER, 'index.html'), 'utf8')) || [])[1] || '?';
console.log(fail.length + ' fail disalin ke public/' + kunci + '/ · ' + M.nama + ' ' + versi + ' · commit ' + (git('rev-parse', '--short', 'HEAD') || '?')
  + ' (' + (git('rev-parse', '--abbrev-ref', 'HEAD') || '?') + ')');
if (git('status', '--porcelain')) console.log('AMARAN: repo sumber ada perubahan yang belum di-commit; salinan ini mengandungi perubahan itu.');
