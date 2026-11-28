/* Pelayan ujian tempatan: menghidangkan public/ (seperti Firebase Hosting) dan API SiDIA tiruan di /__api
 * (Sidia.gs sebenar + Google Sheet dalam memori). Firebase Auth digantikan dengan firebase-tiruan.js.
 * Guna: node tests/sidia/pelayan.js  →  http://localhost:5599/sidia/  (untuk cuba dengan tangan) */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { muatPelayan, isiData } = require('./mock-gas');

const AKAR = path.join(__dirname, '..', '..', 'public');
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

/** Ganti SDK Firebase (app + auth compat) dengan tiruan: "log masuk Google" memilih emel daripada localStorage.uji_emel. */
const FIREBASE_TIRUAN = `
window.firebase = (function () {
  var pendengar = [];
  function b64(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, ''); }
  function pengguna(email) {
    return { uid: 'uid-' + email, email: email, displayName: 'Nama ' + email.split('@')[0],
      getIdToken: function (paksa) {
        window.__tokenDiminta = (window.__tokenDiminta || 0) + 1;
        if (window.__tokenGagal) return Promise.reject({ code: 'auth/network-request-failed', message: 'network' });
        return Promise.resolve(b64({ alg: 'RS256' }) + '.' + b64({ aud: 'mykusess', iss: 'https://securetoken.google.com/mykusess', sub: 'uid-' + email,
          exp: Math.floor(Date.now() / 1000) + 3600, email: email, email_verified: true, name: 'Nama ' + email.split('@')[0],
          firebase: { sign_in_provider: 'google.com' } }) + '.' + (window.__tandatangan || 'sah'));
      } };
  }
  var auth = {
    currentUser: null,
    onAuthStateChanged: function (cb) { pendengar.push(cb); setTimeout(function () { cb(auth.currentUser); }, 30); },
    getRedirectResult: function () { return Promise.resolve({ user: null }); },
    signInWithPopup: function () {
      var email = localStorage.getItem('uji_emel');
      if (!email) return Promise.reject({ code: 'auth/popup-closed-by-user' });
      auth.currentUser = pengguna(email); localStorage.setItem('uji_fb', email);
      setTimeout(function () { pendengar.forEach(function (cb) { cb(auth.currentUser); }); }, 20);
      return Promise.resolve({ user: auth.currentUser });
    },
    signInWithRedirect: function () { return Promise.resolve(); },
    signOut: function () {
      auth.currentUser = null; localStorage.removeItem('uji_fb');
      setTimeout(function () { pendengar.forEach(function (cb) { cb(null); }); }, 20);
      return Promise.resolve();
    }
  };
  var kekal = localStorage.getItem('uji_fb');
  if (kekal) auth.currentUser = pengguna(kekal);
  function authFn() { return auth; }
  authFn.GoogleAuthProvider = function () { this.setCustomParameters = function () {}; };
  return { initializeApp: function () {}, auth: authFn };
})();
`;

function mula(port, opts) {
  const p = muatPelayan();
  const murid = isiData(p, opts);
  const keadaan = { api: 'ok', panggilan: [] };   // api: 'ok' | 'putus' | 'html'
  const pelayan = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__api' && req.method === 'POST') {
      let badan = '';
      req.on('data', (c) => { badan += c; });
      req.on('end', () => {
        let fn = ''; try { fn = JSON.parse(badan).fn; } catch (e) {}
        keadaan.panggilan.push(fn);
        if (keadaan.api === 'putus') { req.socket.destroy(); return; }
        if (keadaan.api === 'html') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<html>Authorization needed</html>'); return; }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(p.doPostMentah(badan));
      });
      return;
    }
    if (url.pathname === '/__firebase-tiruan.js') { res.writeHead(200, { 'Content-Type': JENIS['.js'] }); res.end(FIREBASE_TIRUAN); return; }
    let fail = decodeURIComponent(url.pathname);
    if (fail.endsWith('/')) fail += 'index.html';
    let penuh = path.join(AKAR, fail);
    if (!penuh.startsWith(AKAR)) { res.writeHead(403); res.end(); return; }
    if (fs.existsSync(penuh) && fs.statSync(penuh).isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); res.end(); return; }
    if (!fs.existsSync(penuh)) { res.writeHead(404); res.end('404'); return; }
    let isi = fs.readFileSync(penuh);
    if (fail === '/sidia/config.js') isi = Buffer.from(isi.toString('utf8').replace(/apiUrl:\s*"[^"]*"/, 'apiUrl: "/__api"'));
    if (fail === '/sw.js') isi = Buffer.from('/* tiada service worker semasa ujian */');
    res.writeHead(200, { 'Content-Type': JENIS[path.extname(penuh)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(isi);
  });
  return new Promise((ok) => pelayan.listen(port, '127.0.0.1', () => ok({ pelayan, p, murid, keadaan, url: 'http://127.0.0.1:' + pelayan.address().port })));
}

module.exports = { mula, FIREBASE_TIRUAN };

if (require.main === module) {
  mula(5599).then((s) => {
    console.log('SiDIA ujian: ' + s.url + '/sidia/   (PIN: guru 1234, pengawas 5678, MT 4321, admin 9999)');
    console.log('Firebase TIDAK ditiru dalam mod ini melainkan pelayar menghala gstatic ke /__firebase-tiruan.js (lihat uji-ui.js).');
  });
}
