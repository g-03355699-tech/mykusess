/* Firebase tiruan untuk ujian pelayar Guruku (public/guruku/, salinan repo HadirKUSESS).
 * Guruku memuat SDK Firebase sebagai modul ES dari gstatic.com; ujian memintas tiga URL itu dan menghidangkan modul di bawah.
 * Firestore tiruan: dokumen dalam localStorage.uji_gfs ({laluan: data}); Timestamp disimpan sebagai {__ts: ms}.
 * Pengguna: localStorage.uji_guser = {uid, email, displayName} (tiada = belum log masuk). */

const APP = `export function initializeApp(cfg) { return { cfg }; }`;

const AUTH = `
const baca = () => { try { const u = JSON.parse(localStorage.getItem('uji_guser') || 'null'); if (u) u.getIdToken = async () => 'token-uji-' + u.uid; return u; } catch (e) { return null; } };
export class GoogleAuthProvider { setCustomParameters() {} }
export function getAuth() { return { get currentUser() { return baca(); } }; }
export function onAuthStateChanged(auth, cb) { const t = setTimeout(() => cb(baca()), 0); return () => clearTimeout(t); }
export async function signInWithPopup() { return { user: baca() }; }
export async function signOut() { localStorage.removeItem('uji_guser'); }
`;

const FIRESTORE = `
const KUNCI = 'uji_gfs';
const muat = () => { try { return JSON.parse(localStorage.getItem(KUNCI) || '{}'); } catch (e) { return {}; } };
const simpan = (d) => localStorage.setItem(KUNCI, JSON.stringify(d));
const cap = (ms) => ({ toDate: () => new Date(ms), toMillis: () => ms, seconds: Math.floor(ms / 1000), nanoseconds: 0 });
/** Bentuk simpanan → bentuk yang dipulangkan kepada app ({__ts} menjadi Timestamp). */
function hidup(v) {
  if (Array.isArray(v)) return v.map(hidup);
  if (v && typeof v === 'object') { if ('__ts' in v) return cap(v.__ts); const o = {}; Object.keys(v).forEach((k) => { o[k] = hidup(v[k]); }); return o; }
  return v;
}
/** Nilai daripada app → bentuk simpanan; serverTimestamp / increment diselesaikan di sini. */
function beku(v, lama) {
  if (v && v.__sentinel === 'ts') return { __ts: Date.now() };
  if (v && v.__sentinel === 'inc') return (Number(lama) || 0) + v.n;
  if (v && typeof v.toMillis === 'function') return { __ts: v.toMillis() };
  if (Array.isArray(v)) return v.map((x) => beku(x));
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { if (v[k] !== undefined) o[k] = beku(v[k], lama && lama[k]); }); return o; }
  return v;
}
const snapDok = (laluan, data) => ({ id: laluan.split('/').pop(), ref: { path: laluan, id: laluan.split('/').pop(), jenis: 'dok' },
  exists: () => data !== undefined, data: () => (data === undefined ? undefined : hidup(data)) });
const medan = (o, f) => String(f).split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
const banding = (a, b) => (a > b ? 1 : a < b ? -1 : 0);
const OP = { '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b,
  'in': (a, b) => b.includes(a), 'array-contains': (a, b) => Array.isArray(a) && a.includes(b) };

window.__gfsTulis = [];      // setiap tulisan: {jenis, path, data} (untuk semakan ujian)
export function getFirestore() { return {}; }
export function serverTimestamp() { return { __sentinel: 'ts' }; }
export function increment(n) { return { __sentinel: 'inc', n }; }
export function collection(asas, ...seg) { return { jenis: 'kol', path: (asas && asas.path ? asas.path + '/' : '') + seg.join('/'), kekangan: [] }; }
export function doc(asas, ...seg) {
  const laluan = (asas && asas.path ? asas.path + (seg.length ? '/' : '') : '') + seg.join('/');
  const penuh = asas && asas.jenis === 'kol' && !seg.length ? laluan + '/auto' + Date.now() + Math.floor(Math.random() * 1e6) : laluan;
  return { jenis: 'dok', path: penuh, id: penuh.split('/').pop() };
}
export function where(f, op, v) { return { k: 'where', f, op, v }; }
export function orderBy(f, arah) { return { k: 'order', f, arah: arah === 'desc' ? -1 : 1 }; }
export function limit(n) { return { k: 'limit', n }; }
export function query(kol, ...kekangan) { return { jenis: 'kol', path: kol.path, kekangan: (kol.kekangan || []).concat(kekangan) }; }
export async function getDoc(ref) { return snapDok(ref.path, muat()[ref.path]); }
function cari(q) {
  const semua = muat(), awalan = q.path + '/';
  let docs = Object.keys(semua).filter((p) => p.startsWith(awalan) && !p.slice(awalan.length).includes('/')).map((p) => snapDok(p, semua[p]));
  (q.kekangan || []).filter((c) => c.k === 'where').forEach((c) => { docs = docs.filter((d) => OP[c.op](medan(d.data(), c.f), c.v)); });
  const susun = (q.kekangan || []).filter((c) => c.k === 'order');
  if (susun.length) docs.sort((a, b) => susun.reduce((r, c) => r || banding(medan(a.data(), c.f), medan(b.data(), c.f)) * c.arah, 0));
  const had = (q.kekangan || []).find((c) => c.k === 'limit');
  return had ? docs.slice(0, had.n) : docs;
}
export async function getDocs(q) { const docs = cari(q); return { docs, empty: !docs.length, size: docs.length, forEach: (f) => docs.forEach(f) }; }
export async function getCountFromServer(q) { const n = cari(q).length; return { data: () => ({ count: n }) }; }
function tulisDok(jenis, ref, data, opts) {
  const semua = muat(), lama = semua[ref.path];
  if (jenis === 'update' && lama === undefined) { const e = new Error('No document to update: ' + ref.path); e.code = 'not-found'; throw e; }
  if (jenis === 'delete') delete semua[ref.path];
  else semua[ref.path] = (jenis === 'update' || (opts && opts.merge)) ? Object.assign({}, lama, beku(data, lama)) : beku(data);
  simpan(semua);
  window.__gfsTulis.push({ jenis, path: ref.path, data: jenis === 'delete' ? null : JSON.parse(JSON.stringify(semua[ref.path])) });
}
export async function setDoc(ref, data, opts) { tulisDok('set', ref, data, opts); }
export async function updateDoc(ref, data) { tulisDok('update', ref, data); }
export async function deleteDoc(ref) { tulisDok('delete', ref); }
export async function addDoc(kol, data) { const ref = doc(kol); tulisDok('set', ref, data); return ref; }
export function writeBatch() {
  const op = [];
  const b = { set: (r, d, o) => { op.push(['set', r, d, o]); return b; }, update: (r, d) => { op.push(['update', r, d]); return b; }, delete: (r) => { op.push(['delete', r]); return b; },
    commit: async () => { op.forEach((x) => tulisDok(x[0], x[1], x[2], x[3])); } };
  return b;
}
`;

/** Pasang pada konteks Playwright: SDK Firebase tiruan, jsPDF + autoTable tempatan (tests/guruku/vendor/), ikon dan fon tiruan. */
async function pasang(ctx) {
  const fs = require('fs'), path = require('path');
  const modul = { 'firebase-app.js': APP, 'firebase-auth.js': AUTH, 'firebase-firestore.js': FIRESTORE };
  await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => {
    const nama = path.basename(new URL(r.request().url()).pathname);
    return modul[nama] ? r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: modul[nama] }) : r.abort();
  });
  await ctx.route('https://cdn.jsdelivr.net/npm/**', (r) => {
    const nama = /autotable/.test(r.request().url()) ? 'jspdf.plugin.autotable.min.js' : /jspdf/.test(r.request().url()) ? 'jspdf.umd.min.js' : '';
    return nama ? r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, 'vendor', nama)) }) : r.abort();
  });
  await ctx.route(/api\.iconify\.design/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#888" stroke-width="2"/></svg>' }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  // apa-apa permintaan luar yang lain (cth. Apps Script) tidak boleh sampai ke pelayan sebenar
  await ctx.route(/^https:\/\/(script\.google\.com|script\.googleusercontent\.com|firestore\.googleapis\.com|identitytoolkit\.googleapis\.com)\//, (r) => r.abort());
}

module.exports = { pasang };
