/* Kepala laman seragam dan paparan desktop seragam (tools/desktop-seragam.css.txt): setiap modul dalam public/ membawa blok JS yang SAMA (tools/kepala-seragam.js.txt) dan butang kepala
 * mengikut susunan ← · rumah · muat semula · (akaun / log keluar). Guna: node tests/portal/uji-kepala.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const AKAR = path.join(__dirname, '..', '..');
const BLOK = fs.readFileSync(path.join(AKAR, 'tools', 'kepala-seragam.js.txt'), 'utf8').replace(/\r\n/g, '\n');
const DESKTOP = fs.readFileSync(path.join(AKAR, 'tools', 'desktop-seragam.css.txt'), 'utf8').replace(/\r\n/g, '\n');
const MODUL = ['delima', 'ebooking', 'erelief', 'jadualku', 'kelasku', 'koku', 'pbdku', 'pdpcku', 'punchku', 'takwimku', 'warga'];
let lulus = 0; const gagal = [];
MODUL.forEach((m) => {
  try {
    const t = fs.readFileSync(path.join(AKAR, 'public', m, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
    assert.ok(t.includes(BLOK), 'blok kepala laman berbeza daripada tools/kepala-seragam.js.txt');
    assert.ok(t.indexOf(BLOK) < t.lastIndexOf('\npasangIkon();'), 'blok mesti sebelum pasangIkon() yang terakhir');
    const kanan = /<div class="kanan-h">([\s\S]*?)<\/div>/.exec(t)[1];
    const butang = [...kanan.matchAll(/<(?:a|button)\b[^>]*>/g)].map((x) => x[0]);
    const kenal = (b) => (/id="btnKepalaKembali"/.test(b) ? 'kembali' : /href="\/"/.test(b) ? 'rumah' : /id="btnSegar"/.test(b) ? 'segar' : /id="btnKeluar"/.test(b) ? 'keluar' : 'lain');
    const susunan = butang.map(kenal).filter((x) => x !== 'lain');
    const jangka = m === 'takwimku' ? ['kembali', 'rumah', 'segar'] : ['kembali', 'rumah', 'segar', 'keluar'];     // Takwimku awam: butang akaun pentadbir menggantikan log keluar
    assert.deepStrictEqual(susunan, jangka);
    assert.ok(/id="btnKepalaKembali"[^>]*onclick="kepalaKembali\(\)"/.test(kanan) && /class="btn-h tersembunyi" id="btnKepalaKembali"/.test(kanan), '← mesti bermula tersorok');
    assert.ok(/\.btn-h\.pusing \.ik \{ animation: putar/.test(t) && /anakKiri:/.test(t), 'CSS pusing atau ikon anakKiri tiada');
    // paparan desktop (v1.79): blok CSS yang SAMA, di dalam <style> yang pertama dan selepas peraturan asas .tab-modul
    assert.ok(t.includes(DESKTOP), 'blok paparan desktop berbeza daripada tools/desktop-seragam.css.txt');
    assert.ok(t.indexOf(DESKTOP) > t.indexOf('.tab-modul {') && t.indexOf(DESKTOP) < t.indexOf('</style>'), 'blok desktop mesti dalam <style> pertama, selepas .tab-modul');
    lulus++; console.log('  ok  ' + m);
  } catch (e) { gagal.push(m); console.log('GAGAL ' + m + ': ' + e.message); }
});
console.log('\n' + lulus + ' lulus, ' + gagal.length + ' gagal');
if (gagal.length) process.exit(1);
