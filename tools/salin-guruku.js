/* Salin antara muka Guruku (repo HadirKUSESS) ke public/guruku/. Kekal sebagai pintasan bagi arahan lama:
 *   node tools/salin-guruku.js [folder repo HadirKUSESS]   =   node tools/salin-modul.js guruku [folder repo]
 * Logik sebenar (termasuk Wardenku) berada dalam tools/salin-modul.js. */
process.argv.splice(2, 0, 'guruku');
require('./salin-modul.js');
