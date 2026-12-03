/* Firebase tiruan (compat) untuk ujian pelayar Wardenku dalam MyKUSESS (public/wardenku/).
 * Wardenku memuat firebase-app-compat, firebase-firestore-compat dan firebase-auth-compat 10.13.0 dari gstatic.com; ujian memintas
 * ketiga-tiga URL itu: yang pertama dijawab dengan skrip di bawah, dua lagi dengan skrip kosong.
 *   Firestore : dokumen dalam localStorage.uji_wfs = { koleksi: { id: data } }
 *               collection().where / orderBy / limit / get / onSnapshot / doc / add, doc.get / set(merge) / update / delete / onSnapshot,
 *               batch, enablePersistence, FieldValue.serverTimestamp / delete / arrayUnion / arrayRemove
 *   Auth      : pengguna dalam localStorage.uji_wuser (e-mel); signInWithPopup memakai localStorage.uji_wemel */
const FIREBASE_WARDENKU_TIRUAN = `
(function () {
  function baca() { try { return JSON.parse(localStorage.getItem('uji_wfs') || '{}'); } catch (e) { return {}; } }
  function tulis(d) { localStorage.setItem('uji_wfs', JSON.stringify(d)); }
  function salin(o) { return JSON.parse(JSON.stringify(o)); }
  function gabung(asal, data) {
    var d = Object.assign({}, asal);
    Object.keys(data).forEach(function (k) {
      var v = data[k];
      if (v && v.__padam) delete d[k];
      else if (v && v.__masa) d[k] = { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 };
      else if (v && v.__tambah) d[k] = (d[k] || []).concat(v.__tambah.filter(function (x) { return (d[k] || []).indexOf(x) < 0; }));
      else if (v && v.__buang) d[k] = (d[k] || []).filter(function (x) { return v.__buang.indexOf(x) < 0; });
      else d[k] = v;
    });
    return salin(d);
  }
  function snapDok(id, data) { return { id: id, exists: data !== undefined, data: function () { return data === undefined ? undefined : salin(data); } }; }
  function snapSenarai(docs) { return { docs: docs, size: docs.length, empty: !docs.length, forEach: function (f) { docs.forEach(f); }, docChanges: function () { return []; } }; }
  function dok(nama, id) {
    var r = { id: id,
      get: function () { return Promise.resolve(snapDok(id, (baca()[nama] || {})[id])); },
      set: function (data, opts) { var d = baca(); d[nama] = d[nama] || {}; d[nama][id] = gabung(opts && opts.merge ? d[nama][id] : {}, data); tulis(d); return Promise.resolve(); },
      update: function (data) { var d = baca(); if (!d[nama] || !d[nama][id]) return Promise.reject({ code: 'not-found', message: 'tiada dokumen ' + id });
        d[nama][id] = gabung(d[nama][id], data); tulis(d); return Promise.resolve(); },
      delete: function () { var d = baca(); if (d[nama]) delete d[nama][id]; tulis(d); return Promise.resolve(); },
      onSnapshot: function (cb) { var hidup = true; r.get().then(function (s) { if (hidup) cb(s); }); return function () { hidup = false; }; } };
    return r;
  }
  var BANDING = {
    '==': function (a, b) { return a === b; }, '!=': function (a, b) { return a !== b; },
    '>': function (a, b) { return a > b; }, '>=': function (a, b) { return a >= b; }, '<': function (a, b) { return a < b; }, '<=': function (a, b) { return a <= b; },
    'in': function (a, b) { return b.indexOf(a) >= 0; }, 'array-contains': function (a, b) { return Array.isArray(a) && a.indexOf(b) >= 0; }
  };
  function koleksi(nama, tapis, susun, had) {
    function senarai() {
      var k = baca()[nama] || {}, docs = Object.keys(k).map(function (id) { return snapDok(id, k[id]); });
      (tapis || []).forEach(function (t) { docs = docs.filter(function (d) { return (BANDING[t[1]] || BANDING['=='])(d.data()[t[0]], t[2]); }); });
      if (susun) docs.sort(function (a, b) { var x = a.data()[susun[0]], y = b.data()[susun[0]]; return (x > y ? 1 : x < y ? -1 : 0) * susun[1]; });
      if (had) docs = docs.slice(0, had);
      return snapSenarai(docs);
    }
    return {
      where: function (medan, op, nilai) { return koleksi(nama, (tapis || []).concat([[medan, op, nilai]]), susun, had); },
      orderBy: function (medan, arah) { return koleksi(nama, tapis, [medan, arah === 'desc' ? -1 : 1], had); },
      limit: function (n) { return koleksi(nama, tapis, susun, n); },
      get: function () { return Promise.resolve(senarai()); },
      onSnapshot: function (cb) { var hidup = true; setTimeout(function () { if (hidup) cb(senarai()); }, 10); return function () { hidup = false; }; },
      doc: function (id) { return dok(nama, id || ('auto' + Date.now() + Math.floor(Math.random() * 1000))); },
      add: function (data) { var id = 'auto' + Date.now() + Math.floor(Math.random() * 1000); return dok(nama, id).set(data).then(function () { return { id: id }; }); }
    };
  }
  var fs = { collection: function (nama) { return koleksi(nama); }, enablePersistence: function () { return Promise.resolve(); },
    batch: function () { var op = []; return {
      set: function (r, d, o) { op.push(function () { return r.set(d, o); }); },
      update: function (r, d) { op.push(function () { return r.update(d); }); },
      delete: function (r) { op.push(function () { return r.delete(); }); },
      commit: function () { return op.reduce(function (p, f) { return p.then(f); }, Promise.resolve()); } }; } };
  function firestore() { return fs; }
  firestore.FieldValue = { serverTimestamp: function () { return { __masa: 1 }; }, delete: function () { return { __padam: 1 }; },
    arrayUnion: function () { return { __tambah: [].slice.call(arguments) }; }, arrayRemove: function () { return { __buang: [].slice.call(arguments) }; } };

  function pengguna(emel) { return { email: emel, displayName: emel.split('@')[0], uid: 'uid-' + emel, getIdToken: function () { return Promise.resolve('token-' + emel); } }; }
  var pendengar = [], kekal = localStorage.getItem('uji_wuser');
  var auth = { currentUser: kekal ? pengguna(kekal) : null,
    onAuthStateChanged: function (cb) { pendengar.push(cb); setTimeout(function () { cb(auth.currentUser); }, 20); return function () { pendengar = pendengar.filter(function (x) { return x !== cb; }); }; },
    signInWithPopup: function () {
      var emel = localStorage.getItem('uji_wemel');
      if (!emel) return Promise.reject({ code: 'auth/popup-closed-by-user', message: 'ditutup' });
      auth.currentUser = pengguna(emel); localStorage.setItem('uji_wuser', emel);
      pendengar.forEach(function (cb) { cb(auth.currentUser); });
      return Promise.resolve({ user: auth.currentUser });
    },
    signOut: function () { auth.currentUser = null; localStorage.removeItem('uji_wuser'); pendengar.forEach(function (cb) { cb(null); }); return Promise.resolve(); } };
  function authFn() { return auth; }
  authFn.GoogleAuthProvider = function () { this.setCustomParameters = function () {}; this.addScope = function () {}; };

  window.firebase = { initializeApp: function () {}, firestore: firestore, auth: authFn };
})();`;

module.exports = { FIREBASE_WARDENKU_TIRUAN };
