/* Firestore tiruan untuk ujian pelayar portal MyKUSESS (dokumen disimpan dalam localStorage.uji_fs).
 * Ditambah selepas FIREBASE_TIRUAN (tests/sidia/pelayan.js) apabila firebase-app-compat diminta. */
/** Firestore tiruan (compat): collection().get / orderBy / limit / doc / add, doc.get / set(merge) / update / delete, batch. */
const FIRESTORE_TIRUAN = `
(function () {
  function baca() { try { return JSON.parse(localStorage.getItem('uji_fs') || '{}'); } catch (e) { return {}; } }
  function tulis(d) { localStorage.setItem('uji_fs', JSON.stringify(d)); }
  function salin(o) { return JSON.parse(JSON.stringify(o)); }
  function snap(id, data) { return { id: id, exists: data !== undefined, data: function () { return data === undefined ? undefined : salin(data); } }; }
  function dok(nama, id) {
    return { id: id,
      get: function () { return Promise.resolve(snap(id, (baca()[nama] || {})[id])); },
      set: function (data, opts) { var d = baca(); d[nama] = d[nama] || {}; d[nama][id] = opts && opts.merge ? Object.assign({}, d[nama][id], salin(data)) : salin(data); tulis(d); return Promise.resolve(); },
      update: function (data) { var d = baca(); if (!d[nama] || !d[nama][id]) return Promise.reject({ code: 'not-found', message: 'tiada dokumen ' + id });
        Object.assign(d[nama][id], salin(data)); tulis(d); return Promise.resolve(); },
      delete: function () { var d = baca(); if (d[nama]) delete d[nama][id]; tulis(d); return Promise.resolve(); } };
  }
  function koleksi(nama, susun, had) {
    return {
      orderBy: function (medan, arah) { return koleksi(nama, [medan, arah === 'desc' ? -1 : 1], had); },
      limit: function (n) { return koleksi(nama, susun, n); },
      get: function () {
        var k = baca()[nama] || {}, docs = Object.keys(k).map(function (id) { return snap(id, k[id]); });
        if (susun) docs.sort(function (a, b) { var x = a.data()[susun[0]], y = b.data()[susun[0]]; return (x > y ? 1 : x < y ? -1 : 0) * susun[1]; });
        if (had) docs = docs.slice(0, had);
        return Promise.resolve({ empty: !docs.length, docs: docs });
      },
      doc: function (id) { return dok(nama, id); },
      add: function (data) { var id = 'auto' + Date.now() + Math.floor(Math.random() * 1000); return dok(nama, id).set(data).then(function () { return { id: id }; }); }
    };
  }
  window.firebase.firestore = function () {
    return { collection: function (nama) { return koleksi(nama); },
      batch: function () { var op = []; return {
        set: function (r, d, o) { op.push(function () { return r.set(d, o); }); },
        update: function (r, d) { op.push(function () { return r.update(d); }); },
        delete: function (r) { op.push(function () { return r.delete(); }); },
        commit: function () { return op.reduce(function (p, f) { return p.then(f); }, Promise.resolve()); } }; } };
  };
})();`;

module.exports = { FIRESTORE_TIRUAN };
