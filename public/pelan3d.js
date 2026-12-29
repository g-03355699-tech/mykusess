// Pelan SM Sains Kuala Selangor dalam 3D (jubin Hubungi Kami; permintaan pengguna, 29 Dis 2026).
// Kedudukan bangunan, jalan dan padang = pelan lantai 2023 (Buku Pengurusan) dalam piksel pelan itu; rupa dan warna = ilustrasi isometrik "Pelan sekolah (A2 melintang)".
// 1 unit = 10 piksel pelan. Dimuat hanya apabila bahagian pelan kelihatan (index.html: pasangPelan). Untuk mengubah bangunan: sunting BANGUNAN / LOKASI di bawah.
import * as T from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const KIRI = 29, KANAN = 1392, ATAS = 221, BAWAH = 1009, CX = 710, CY = 615, K = .1;
const X = x => (x - CX) * K, Z = y => (y - CY) * K, RAD = Math.PI / 180;
const WARNA = { bumbung: 0x5c504a, merah: 0xb3242f, oren: 0xe9783c, krim: 0xf6e3a8, putih: 0xf4f1ea, lavender: 0xe4e0f2, tingkap: 0x4d6379, hijauMuda: 0xd6d978 };

// [jenis bumbung, x, y, panjang, lebar, sudut, {t: tinggi dinding, d: warna dinding, b: warna bumbung, aras: bilangan tingkat tingkap, hujung: warna dinding hujung}]
const blok = (x, y, s, w) => ['pelana', x, y, 186, 38, s, w];
const AKADEMIK = { t: 3.7, d: 0xefe6dc, b: WARNA.bumbung, aras: 3, hujung: WARNA.oren, jalur: WARNA.oren };
const ASRAMA = { t: 3.7, d: WARNA.lavender, b: 0x665a55, aras: 3, hujung: 0xf3f0fb, jalur: 0xc9c3de };
const RUMAH = { t: 2.1, d: WARNA.krim, b: 0x66564f, aras: 2, beranda: true };
const BANGUNAN = [
  blok(470, 574, 15, AKADEMIK), blok(536, 617, 15, AKADEMIK), blok(502, 689, 15, AKADEMIK),
  ...[[482, 600], [530, 587], [497, 662], [548, 648]].map(([x, y]) => ['pelana', x, y, 14, 34, 15, { t: 3, d: 0xefe6dc, b: WARNA.bumbung }]),
  ['pelana', 425, 521, 58, 42, 13, { t: 1.8, d: WARNA.putih, b: 0x8fc6e6, aras: 1 }],
  ['pelana', 513, 489, 118, 40, 14, { t: 2.4, d: WARNA.putih, b: WARNA.bumbung, aras: 2 }],
  ['pelana', 493, 446, 44, 30, 13, { t: 1.5, d: WARNA.putih, b: 0x6d5a4f, aras: 1 }],
  ['rata', 579, 531, 28, 36, 13, { t: 1.9, d: WARNA.putih, b: 0x74b6df }],
  ['limas', 595, 433, 54, 44, 0, { t: 1.6, d: 0xefc9ba, b: WARNA.bumbung, aras: 1 }],
  ['limas', 322, 567, 42, 38, 0, { t: 1.6, d: 0xf0cfc4, b: WARNA.bumbung, aras: 1 }], ['limas', 326, 605, 50, 38, 0, { t: 1.6, d: 0xf0cfc4, b: WARNA.bumbung, aras: 1 }],
  ['pelana', 310, 698, 102, 68, 90, { t: 3.6, d: 0xf6d59b, b: 0xc9dfea, aras: 2, tinggiB: 1.5 }], ['pelana', 248, 700, 60, 40, 90, { t: 1.7, d: 0xf1dfb9, b: WARNA.bumbung, aras: 1 }],
  ['limas', 729, 452, 50, 60, 0, { t: 1.8, d: WARNA.putih, b: 0x4c4440, aras: 1 }],
  ['limas', 953, 572, 40, 58, 0, { t: 1.4, d: 0xf0e6a6, b: WARNA.hijauMuda, aras: 1 }], ['limas', 950, 634, 60, 40, 0, { t: 1.4, d: 0xf0e6a6, b: WARNA.hijauMuda, aras: 1 }],
  blok(854, 764, 10, ASRAMA), blok(864, 823, 10, ASRAMA), blok(1146, 713, 10, ASRAMA), blok(1156, 772, 10, ASRAMA),
  ...[[806, 802], [860, 793], [914, 783], [1098, 751], [1152, 742], [1206, 732]].map(([x, y]) => ['pelana', x, y, 13, 30, 10, { t: 3, d: WARNA.lavender, b: 0x665a55 }]),
  ['limas', 1003, 769, 76, 108, 10, { t: 1.7, d: 0xf3ddd0, b: WARNA.merah, aras: 1, tinggiB: 2.6 }],
  ...[737, 842, 952, 1060].map(x => ['pelana', x, 299, 70, 38, 0, RUMAH]), ...[1152, 1239].map(x => ['pelana', x, 296, 58, 44, 0, RUMAH]), ...[737, 842, 952, 1060].map(x => ['pelana', x, 381, 70, 38, 0, RUMAH]),
  ['limas', 1234, 389, 76, 50, 0, { t: 1.9, d: WARNA.putih, b: 0x9c4632, aras: 1 }],
  ['limas', 341, 288, 280, 34, 0, { t: 1.5, d: WARNA.putih, b: 0xb5402f, aras: 1 }],
  ['limas', 641, 305, 20, 28, 0, { t: 1.2, d: 0xe58a4b, b: 0xb5402f }],
  ['limas', 636, 917, 26, 20, 0, { t: 1.5, d: 0xf1dcc2, b: WARNA.merah, aras: 1 }],
];
// [nama BM, nama EN, x, y, tinggi label, jarak kamera, keutamaan]. `kotak` untuk ketukan dikira daripada bangunan terdekat.
export const LOKASI = [
  ['Pintu A (Masuk)', 'Gate A (Entrance)', 674, 922, 3.4, 34, 9], ['Pondok Pengawal', 'Guard House', 636, 917, 3, 26, 3], ['Dewan Prima', 'Prima Hall', 310, 698, 6.4, 42, 9],
  ['Kantin', 'Canteen', 324, 586, 3.6, 32, 7], ['Blok Akademik', 'Academic Block', 512, 592, 6.4, 48, 9], ['Blok Makmal', 'Laboratory Block', 502, 689, 6.2, 44, 8],
  ['Makmal Komputer', 'Computer Laboratory', 425, 521, 3.6, 32, 6], ['Bengkel KH', 'Living Skills Workshop', 513, 489, 4.4, 34, 5], ['Pam', 'Pump House', 493, 446, 3, 26, 1], ['Stor Sukan', 'Sports Store', 595, 433, 3.6, 30, 3],
  ['Garaj Bas', 'Bus Garage', 729, 452, 3.8, 30, 3], ['Surau Al-Arif', 'Al-Arif Surau', 846, 597, 7.3, 40, 9], ['Koperasi', 'Co-operative Shop', 953, 572, 3.2, 28, 5], ['Balai Bahagia', 'Balai Bahagia', 950, 634, 3.2, 28, 4],
  ['Aspuri', "Girls' Hostel", 859, 794, 6.4, 46, 8], ['Dewan Makan', 'Dining Hall', 1003, 769, 5.2, 36, 7], ['Aspura', "Boys' Hostel", 1151, 743, 6.4, 46, 8],
  ['Rumah Warden', "Wardens' Quarters", 950, 340, 4.6, 58, 6], ['Rumah Pengetua', "Principal's Residence", 1234, 389, 4, 32, 5], ['Taska Guru', "Teachers' Nursery", 225, 288, 3.4, 36, 5],
  ['Taman Rasyidah', 'Rasyidah Garden', 560, 850, 4.6, 40, 7], ['Padang Hoki', 'Hockey Field', 882, 456, 1, 36, 6], ['Padang Ragbi', 'Rugby Field', 122, 622, 1, 46, 4],
  ['Gelanggang', 'Courts', 160, 350, 1.4, 36, 4],
];
const JALAN = [
  [[29, 951], [1392, 951], 31, 1], [[29, 243], [1392, 243], 20, 1], [[674.5, 243], [674.5, 951], 14, 1], [[83, 339], [1288, 339], 13], [[674, 504], [1150, 504], 14],
  [[616, 243], [616, 221], 14],
];
const LALUAN = [
  [[674, 607], [708, 607], [726, 627], [726, 668], [742, 686], [988, 686], [1006, 670], [1006, 504]], [[674, 897], [1003, 897], [1017, 884], [1017, 836]], [[750, 897], [733, 784]],
  [[674, 773], [206, 773], [186, 754], [186, 652], [206, 636], [340, 636], [366, 646]], [[282, 636], [282, 545]], [[401, 773], [355, 535], [464, 425], [545, 381], [637, 381], [637, 432], [674, 432]],
];
const TAMAN = [[[120, 850], [174, 868], [205, 905], [292, 905], [400, 905], [470, 885], [540, 892], [600, 845], [640, 905]], [[490, 845], [538, 875], [612, 838]]];
const HOKI = [802, 419, 160, 74];          // [x, y, panjang, lebar]
const WAKAF = [[174, 878], [292, 884], [488, 827], [494, 893]];

/** Penjana nombor rawak tetap: pokok sentiasa di tempat yang sama. */
function rawak(benih) { let a = benih; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; }

/* ---------- Permukaan tanah (kanvas 2D → tekstur) ---------- */
function lukisTanah(maks) {
  const w = KANAN - KIRI, h = BAWAH - ATAS, s = Math.min(maks, 4096) / w, c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const g = c.getContext('2d');
  g.setTransform(s, 0, 0, s, -KIRI * s, -ATAS * s);
  g.fillStyle = '#93c95a'; g.fillRect(KIRI, ATAS, w, h);
  g.fillStyle = '#86bd4e'; g.fillRect(KIRI, ATAS, w, 32); g.fillRect(KIRI, 936, w, 73); g.fillRect(KIRI, ATAS, 31, h); g.fillRect(1354, ATAS, 38, h);
  g.lineJoin = 'round'; g.lineCap = 'butt';
  const garis = (titik, lebar, warna, dash) => { g.beginPath(); titik.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.lineWidth = lebar; g.strokeStyle = warna; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
  const lengkung = (titik, lebar, warna) => { g.beginPath(); g.moveTo(...titik[0]); for (let i = 1; i < titik.length - 1; i++) g.arcTo(...titik[i], ...titik[i + 1], 20); g.lineTo(...titik[titik.length - 1]); g.lineWidth = lebar; g.strokeStyle = warna; g.stroke(); };
  // laman surau, parkir, dataran
  g.fillStyle = '#e4dcc6'; g.fillRect(752, 542, 150, 110); g.fillStyle = '#d2c8ae'; for (let i = 0; i < 5; i++) g.fillRect(756 + i * 7, 572, 3.5, 46);
  g.fillStyle = '#c9cdd0'; g.fillRect(696, 414, 66, 74); g.save(); g.translate(1082, 912); g.fillRect(-26, -22, 52, 44); g.restore();
  g.fillStyle = '#c4c8cb'; g.fillRect(346, 648, 24, 104);
  TAMAN.forEach(p => { g.lineCap = 'round'; g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(...p[p.length - 1]); g.lineWidth = 7; g.strokeStyle = '#e8d9ae'; g.stroke(); g.lineCap = 'butt'; });
  // jalan: tepi terang dahulu, kemudian turapan
  LALUAN.forEach(p => lengkung(p, 16, '#dfe3de')); JALAN.forEach(j => garis([j[0], j[1]], j[2] + 3, '#dfe3de'));
  LALUAN.forEach(p => lengkung(p, 13, '#8d939b')); JALAN.forEach(j => garis([j[0], j[1]], j[2], '#8d939b'));
  JALAN.filter(j => j[3]).forEach(j => garis([j[0], j[1]], 1.1, '#f2f3ee', [9, 9]));
  g.fillStyle = '#8d939b'; g.fillRect(790, 692, 200, 17); for (let i = 0; i <= 20; i++) garis([[790 + i * 10, 694], [790 + i * 10, 708]], .9, '#e9ece8');
  for (let i = 0; i < 6; i++) { g.fillStyle = '#f6f6f2'; g.fillRect(668.5 + i * 2.2, 742, 1.3, 12); }
  g.strokeStyle = '#ffcf3f'; g.lineWidth = 1.5; g.strokeRect(662, 938, 26, 26); garis([[662, 938], [688, 964]], 1.2, '#ffcf3f'); garis([[688, 938], [662, 964]], 1.2, '#ffcf3f');
  // padang
  const padang = (x, y, pw, ph, menegak) => {
    const n = 8; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#84c452' : '#77b945'; if (menegak) g.fillRect(x, y + i * ph / n, pw, ph / n + .3); else g.fillRect(x + i * pw / n, y, pw / n + .3, ph); }
    g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.strokeRect(x + 4, y + 4, pw - 8, ph - 8); const mx = x + pw / 2, my = y + ph / 2;
    if (menegak) garis([[x + 4, my], [x + pw - 4, my]], 1.3, '#fff'); else garis([[mx, y + 4], [mx, y + ph - 4]], 1.3, '#fff');
    g.beginPath(); g.arc(mx, my, 13, 0, 7); g.stroke();
    if (menegak) { g.strokeRect(mx - 18, y + 4, 36, 20); g.strokeRect(mx - 18, y + ph - 24, 36, 20); } else { g.strokeRect(x + 4, my - 22, 24, 44); g.strokeRect(x + pw - 28, my - 22, 24, 44); }
  };
  padang(77, 484, 90, 276, true);
  // padang hoki: kawasan lapang antara Garaj Bas, Rumah Warden dan jalan surau (pembetulan pengguna, 29 Dis 2026). Garisan: tengah, 23 m dan bulatan D
  const [hx, hy, hw, hh] = HOKI; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#84c452' : '#77b945'; g.fillRect(hx + i * hw / 8, hy, hw / 8 + .3, hh); }
  g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.strokeRect(hx + 4, hy + 3, hw - 8, hh - 6); [.5, .25, .75].forEach(f => garis([[hx + hw * f, hy + 3], [hx + hw * f, hy + hh - 3]], f === .5 ? 1.2 : .9, '#fff'));
  [[hx + 4, -Math.PI / 2], [hx + hw - 4, Math.PI / 2]].forEach(([x, a]) => { g.beginPath(); g.arc(x, hy + hh / 2, 20, a, a + Math.PI); g.stroke(); });
  [[143, 396], [212, 396]].forEach(([x, y]) => { g.fillStyle = '#4c8c76'; g.fillRect(x - 31, y - 43, 62, 86); g.fillStyle = '#b8513f'; g.fillRect(x - 28, y - 40, 56, 80); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x - 26, y - 38, 52, 76); garis([[x - 26, y], [x + 26, y]], 1, '#fff');
    g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y - 38, 22, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(x, y + 38, 22, Math.PI, 0); g.stroke(); });
  [[86, 294], [131, 294]].forEach(([x, y]) => { g.fillStyle = '#4c8c76'; g.fillRect(x - 20, y - 27, 40, 54); g.fillStyle = '#3576a8'; g.fillRect(x - 18, y - 25, 36, 50); g.strokeStyle = '#fff'; g.lineWidth = .9; g.strokeRect(x - 15, y - 22, 30, 44); g.strokeRect(x - 11, y - 22, 22, 44); g.strokeRect(x - 11, y - 12, 22, 24); garis([[x, y - 12], [x, y + 12]], .9, '#fff'); });
  // nama jalan
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 17px Poppins, Arial'; g.fillText('JALAN PENDIDIKAN', 930, 952);
  g.fillStyle = '#17264f'; g.font = '700 10.5px Poppins, Arial'; g.fillText('KE STADIUM KUALA SELANGOR', 790, 228);
  return c;
}

/* ---------- Geometri ---------- */
function geo(titik, muka) {          // titik [[x,y,z]…], muka [[a,b,c,d?]…] → permukaan rata
  const p = []; muka.forEach(m => { const t = m.length === 4 ? [m[0], m[1], m[2], m[0], m[2], m[3]] : m; t.forEach(i => p.push(...titik[i])); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
/** Bumbung pelana (rabung sepanjang L) atau limas (rabung dipendekkan). Tapak di y = 0. */
function bumbung(jenis, L, W, h) {
  const l = L / 2, w = W / 2, r = jenis === 'pelana' ? l : Math.max(0, l - w), sisi = L >= W, a = .16;
  if (!sisi && jenis === 'limas') { const g = bumbung('limas', W, L, h); g.rotateY(Math.PI / 2); return g; }
  const t = [[-l, 0, w], [l, 0, w], [l, 0, -w], [-l, 0, -w], [-r, h, 0], [r, h, 0], [-l, -a, w], [l, -a, w], [l, -a, -w], [-l, -a, -w]];
  return geo(t, [[0, 1, 5, 4], [2, 3, 4, 5], [1, 2, 5], [3, 0, 4], [6, 7, 1, 0], [7, 8, 2, 1], [8, 9, 3, 2], [9, 6, 0, 3], [9, 8, 7, 6]]);
}
function gabung(senarai) {            // [geometri, matriks, warna] → satu geometri berwarna bucu
  const pos = [], nor = [], col = [], c = new T.Color();
  senarai.forEach(([g, m, w]) => { const k = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); c.set(w); pos.push(...k.attributes.position.array); nor.push(...k.attributes.normal.array); for (let i = 0; i < k.attributes.position.count; i++) col.push(c.r, c.g, c.b); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
const mat4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));

function binaDunia(maksTekstur) {
  const dunia = new T.Group(), bahagian = [], kotak = new T.BoxGeometry(1, 1, 1), tambah = (g, m, w) => bahagian.push([g, m, w]);
  // tanah
  const w = (KANAN - KIRI) * K, d = (BAWAH - ATAS) * K, tx = X((KIRI + KANAN) / 2), tz = Z((ATAS + BAWAH) / 2);
  const tek = new T.CanvasTexture(lukisTanah(maksTekstur)); tek.colorSpace = T.SRGBColorSpace; tek.anisotropy = 8;
  const tanah = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: tek })); tanah.rotation.x = -Math.PI / 2; tanah.position.set(tx, 0, tz); tanah.receiveShadow = true; dunia.add(tanah);
  tambah(kotak, mat4(tx, -.52, tz, w, 1, d), 0x7eb648); tambah(kotak, mat4(tx, -2.2, tz, w, 2.4, d), 0xa8744a);
  // bangunan
  BANGUNAN.forEach(([jenis, x, y, L0, W0, sudut, o]) => {
    const L = L0 * K, W = W0 * K, R = mat4(X(x), 0, Z(y), 1, 1, 1, sudut * RAD), letak = (m) => R.clone().multiply(m), t = o.t, hb = o.tinggiB || Math.min(2.2, Math.min(L, W) * (jenis === 'pelana' ? .42 : .46));
    tambah(kotak, letak(mat4(0, .06, 0, L + .5, .12, W + .5)), 0xcfd3d2);
    tambah(kotak, letak(mat4(0, t / 2, 0, L, t, W)), o.d);
    if (o.hujung) [-1, 1].forEach(s => tambah(kotak, letak(mat4(s * (L / 2 - .25), t / 2, 0, .7, t, W + .12)), o.hujung));
    if (jenis === 'pelana') { const g = geo([[-L / 2, 0, W / 2], [-L / 2, 0, -W / 2], [-L / 2, hb * .86, 0], [L / 2, 0, W / 2], [L / 2, 0, -W / 2], [L / 2, hb * .86, 0]], [[1, 0, 2], [3, 4, 5]]); tambah(g, letak(mat4(0, t, 0)), o.hujung || o.d); }
    if (jenis === 'rata') tambah(kotak, letak(mat4(0, t + .12, 0, L + .5, .24, W + .5)), o.b);
    else tambah(bumbung(jenis, L + (jenis === 'pelana' ? .9 : 1), W + 1, hb), letak(mat4(0, t - .06, 0)), o.b);
    if (jenis === 'pelana') tambah(kotak, letak(mat4(0, t + hb - .05, 0, L + .92, .14, .3)), new T.Color(o.b).multiplyScalar(.78));
    // tingkap dan jalur setiap tingkat
    if (o.aras) { const ta = (t - .25) / o.aras, n = Math.max(2, Math.round(L / 1.15)), m = Math.max(1, Math.round(W / 1.5));
      for (let a = 0; a < o.aras; a++) { const yy = .3 + ta * a + ta * .5;
        for (let i = 0; i < n; i++) { const xx = -L / 2 + .55 + (i + .5) * (L - 1.1) / n; [-1, 1].forEach(s => tambah(kotak, letak(mat4(xx, yy, s * W / 2, (L - 1.1) / n * .68, ta * .5, .1)), WARNA.tingkap)); }
        for (let i = 0; i < m; i++) { const zz = -W / 2 + (i + .5) * W / m; [-1, 1].forEach(s => tambah(kotak, letak(mat4(s * L / 2, yy, zz, o.hujung ? .3 : .1, ta * .42, W / m * .5)), WARNA.tingkap)); }
        if (o.jalur) [-1, 1].forEach(s => tambah(kotak, letak(mat4(0, .3 + ta * a, s * W / 2, L - .6, .16, .26)), o.jalur)); } }
    if (o.beranda) { tambah(kotak, letak(mat4(0, .1, W / 2 + .7, 2.6, .2, 1.4)), 0xd9d4ca); tambah(bumbung('limas', 2.9, 1.9, .6), letak(mat4(0, 1.05, W / 2 + .7)), o.b); [-1, 1].forEach(s => tambah(kotak, letak(mat4(s * 1.15, .55, W / 2 + 1.35, .12, 1.1, .12)), 0xe9e2cf)); }
  });
  // Taska: dinding hujung biru
  tambah(kotak, mat4(X(214), .75, Z(288), 3, 1.42, 3.46), 0x35a7d8);
  // Dewan Prima: anjung merah dan papan KUSESS menghadap timur
  const ax = X(344) + .02, az = Z(698); tambah(kotak, mat4(ax + 1.45, 1.6, az, 2.9, .16, 9.6, 0, 0, -.2), WARNA.merah); [-4.4, -1.5, 1.5, 4.4].forEach(s => tambah(kotak, mat4(ax + 2.6, .7, az + s, .16, 1.4, .16), 0xf4f1ea)); tambah(kotak, mat4(ax + .34, 2.85, az, .56, 1.5, 8), 0x17264f);
  const kc = document.createElement('canvas'); kc.width = 768; kc.height = 128; const kg = kc.getContext('2d');
  [['K', '#ffd23f', '#111'], ['U', '#ffd23f', '#111'], ['S', '#111', '#ffd23f'], ['E', '#d3202f', '#fff'], ['S', '#111', '#fff'], ['S', '#d3202f', '#ffd23f']].forEach(([h, a, b], i) => { kg.fillStyle = a; kg.fillRect(i * 128, 0, 128, 128); kg.fillStyle = b; kg.font = '900 104px Poppins, Arial Black, Arial'; kg.textAlign = 'center'; kg.textBaseline = 'middle'; kg.fillText(h, i * 128 + 64, 70); });
  const kt = new T.CanvasTexture(kc); kt.colorSpace = T.SRGBColorSpace; const papan = new T.Mesh(new T.PlaneGeometry(7.8, 1.3), new T.MeshBasicMaterial({ map: kt })); papan.rotation.y = Math.PI / 2; papan.position.set(ax + .64, 2.85, az); dunia.add(papan);
  // Surau: dua tingkat bumbung dan mercu
  const sx = X(846), sz = Z(597); tambah(kotak, mat4(sx, .2, sz, 10.4, .4, 10), 0xd8cfb6); tambah(kotak, mat4(sx, 1.35, sz, 8.2, 2, 7.8), 0xf0cf6a); tambah(kotak, mat4(sx, .6, sz, 8.34, .26, 7.94), 0xa8312c); tambah(kotak, mat4(sx, 2.2, sz, 8.34, .2, 7.94), 0xa8312c);
  for (let i = 0; i < 7; i++) [-1, 1].forEach(s => { tambah(kotak, mat4(sx - 3.4 + i * 1.13, 1.4, sz + s * 3.9, .62, .95, .12), WARNA.tingkap); tambah(kotak, mat4(sx + s * 4.1, 1.4, sz - 3.2 + i * 1.07, .12, .95, .6), WARNA.tingkap); });
  tambah(bumbung('limas', 9.7, 9.3, 3.1), mat4(sx, 2.3, sz), 0x5a4840); tambah(bumbung('limas', 5.4, 5.2, 2.4), mat4(sx, 3.8, sz), 0x66534a);
  tambah(new T.CylinderGeometry(.06, .06, 1, 8), mat4(sx, 6.5, sz), 0xf3b61f); tambah(new T.SphereGeometry(.26, 12, 10), mat4(sx, 6.5, sz), 0xffcf3f);
  // pintu gerbang, laluan berbumbung, menara air, wakaf, gazebo, air pancut
  [-1.5, 1.7].forEach(s => tambah(kotak, mat4(X(674) + s, 1, Z(918), .5, 2, .6), 0xf1dcc2)); tambah(bumbung('pelana', 5.2, 1.9, .8), mat4(X(675), 2, Z(918)), WARNA.merah);
  const lx = [593, 735], ly = [770, 707], ld = Math.hypot(ly[0] - lx[0], ly[1] - lx[1]) * K, ls = Math.atan2(-(ly[1] - lx[1]), ly[0] - lx[0]); [0, 1, 2].forEach(i => { const f = (i + .5) / 3, x = X(L2(lx[0], ly[0], f)), z = Z(L2(lx[1], ly[1], f)); tambah(bumbung('pelana', ld / 3 + .1, 1.7, .5), mat4(x, 1.6 + (i === 1 ? .35 : 0), z, 1, 1, 1, ls), 0x6a5549); [-1, 1].forEach(a => [-1, 1].forEach(q => tambah(kotak, mat4(x, .8, z, 1, 1, 1, ls).multiply(mat4(a * ld / 6.6, (i === 1 ? .18 : 0), q * .6, .12, 1.6 + (i === 1 ? .35 : 0), .12)), 0x7c6455))); });
  const mx = X(1082), mz = Z(912); [-1, 1].forEach(a => [-1, 1].forEach(q => tambah(kotak, mat4(mx + a * 1.25, 3.4, mz + q * 1.25, .28, 6.8, .28), 0xb9bfc6))); for (let i = 0; i < 6; i++) tambah(kotak, mat4(mx, .7 + i * 1.05, mz, 2.1, .16, 2.1), 0xdfe3e6); tambah(kotak, mat4(mx, 7.5, mz, 3.2, 1.5, 3.2), 0xd6dade); tambah(kotak, mat4(mx, 8.35, mz, 3.4, .22, 3.4), 0x8ed0ea);
  WAKAF.forEach(([x, y]) => { tambah(kotak, mat4(X(x), .2, Z(y), 2.4, .4, 2.4), 0xf1e6d6); [-1, 1].forEach(a => [-1, 1].forEach(q => tambah(kotak, mat4(X(x) + a * .95, .9, Z(y) + q * .95, .16, 1.4, .16), 0x8c2a2a))); tambah(bumbung('limas', 3.2, 3.2, 1.3), mat4(X(x), 1.6, Z(y)), 0xc12b33); });
  const gx = X(612), gz = Z(820); tambah(new T.CylinderGeometry(2.1, 2.3, .5, 8), mat4(gx, .25, gz), 0xefe9da); tambah(new T.CylinderGeometry(1.9, 1.9, 1.2, 8), mat4(gx, 1, gz), 0xf5f1e6); [[2.3, 1.1, 1.6], [1.75, 1.1, 2.5], [1.2, 1.4, 3.4]].forEach(([r, h, y]) => tambah(new T.CylinderGeometry(r * .45, r, h, 8), mat4(gx, y + h / 2, gz), 0x5fb89d)); tambah(new T.ConeGeometry(.55, .9, 8), mat4(gx, 5.2, gz), 0x4fa58b); tambah(new T.SphereGeometry(.2, 10, 8), mat4(gx, 5.75, gz), 0xffcf3f);
  const fx = X(545), fz = Z(866); tambah(new T.CylinderGeometry(1.75, 1.85, .45, 28), mat4(fx, .22, fz), 0xe9e4d6); tambah(new T.CylinderGeometry(1.45, 1.45, .1, 28), mat4(fx, .46, fz), 0x46b1dd); tambah(new T.CylinderGeometry(.12, .2, 1.1, 10), mat4(fx, .95, fz), 0xe9e4d6); [0, 1, 2, 3, 4].forEach(i => tambah(new T.SphereGeometry(.16, 8, 6), mat4(fx + .42 * Math.cos(i * 1.257), 1.35, fz + .42 * Math.sin(i * 1.257), 1, 1.8, 1), 0xd4f1fb));
  // gol, tiang ragbi, jaring, papan bola keranjang
  const palang = (x, y, l, t1, t2, sepanjangX) => { const a = sepanjangX ? [l / 2, 0] : [0, l / 2]; [-1, 1].forEach(s => tambah(kotak, mat4(X(x) + s * a[0], t1 / 2, Z(y) + s * a[1], .12, t1, .12), 0xffffff)); tambah(kotak, mat4(X(x), t2, Z(y), sepanjangX ? l : .12, .12, sepanjangX ? .12 : l), 0xffffff); };
  [HOKI[0] + 4, HOKI[0] + HOKI[2] - 4].forEach(x => palang(x, HOKI[1] + HOKI[3] / 2, 1.2, .7, .7, false)); palang(122, 488, 1.8, 3.6, 1.2, true); palang(122, 756, 1.8, 3.6, 1.2, true);
  [[86, 294], [131, 294]].forEach(([x, y]) => tambah(kotak, mat4(X(x), .35, Z(y), 3.2, .6, .06), 0xe8eef2));
  [[143, 396], [212, 396]].forEach(([x, y]) => [-1, 1].forEach(s => { tambah(kotak, mat4(X(x), .9, Z(y + s * 39), .14, 1.8, .14), 0x5b6472); tambah(kotak, mat4(X(x), 1.9, Z(y + s * 37), 1.1, .7, .1), 0xffffff); }));
  // pagar (terbuka di pintu utama dan jalan stadium)
  const tiang = new T.BoxGeometry(.1, .7, .1), pagar = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) * K, mend = a[1] === b[1]; [.3, .58].forEach(y => tambah(kotak, mat4(X((a[0] + b[0]) / 2), y, Z((a[1] + b[1]) / 2), mend ? l : .07, .07, mend ? .07 : l), 0xf6f6f2)); for (let i = 0; i <= n; i++) tambah(tiang, mat4(X(L2(a[0], b[0], i / n)), .35, Z(L2(a[1], b[1], i / n))), 0xf6f6f2); };
  pagar([60, 931], [620, 931]); pagar([704, 931], [1353, 931]); pagar([60, 258], [664, 258]); pagar([686, 258], [1353, 258]); pagar([60, 258], [60, 931]); pagar([1353, 258], [1353, 931]);
  // kenderaan
  const kereta = (x, y, w0, s = 0) => { const R = mat4(X(x), 0, Z(y), 1, 1, 1, s); tambah(kotak, R.clone().multiply(mat4(0, .24, 0, 1.25, .3, .62)), w0); tambah(kotak, R.clone().multiply(mat4(-.05, .48, 0, .7, .24, .54)), 0x2c3440); };
  const bas = (x, y, w0, s = 0) => { const R = mat4(X(x), 0, Z(y), 1, 1, 1, s); tambah(kotak, R.clone().multiply(mat4(0, .62, 0, 3, .95, .95)), 0xffffff); tambah(kotak, R.clone().multiply(mat4(0, .3, 0, 3.04, .28, .99)), w0); tambah(kotak, R.clone().multiply(mat4(0, .78, 0, 2.8, .32, 1)), 0x39465a); };
  [0xd3202f, 0x2c3440, 0x2f6fb5, 0xd3202f, 0x2c3440, 0xf4f4f4, 0xd3202f, 0x8a929c, 0xd3202f, 0x2c3440].forEach((c, i) => kereta(795 + i * 20, 701, c, Math.PI / 2)); kereta(240, 944, 0x2f6fb5); kereta(1200, 958, 0x2c3440); kereta(420, 247, 0xf4f4f4); kereta(980, 239, 0x2c3440); kereta(671, 660, 0x2c3440, Math.PI / 2); kereta(362, 730, 0xd3202f, Math.PI / 2);
  bas(410, 943, 0xe8a51d); bas(772, 470, 0xd3202f, Math.PI / 2);
  const jasad = new T.Mesh(gabung(bahagian), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); jasad.castShadow = jasad.receiveShadow = true; dunia.add(jasad);
  dunia.add(...binaPokok());
  return dunia;
}
const L2 = (a, b, t) => a + (b - a) * t;

/* ---------- Pokok ---------- */
function binaPokok() {
  const r = rawak(2027), jarakRuas = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const bebas = (x, y, m = 9) => { const p = [x, y];
    if (JALAN.some(j => jarakRuas(p, j[0], j[1]) < j[2] / 2 + m) || LALUAN.some(l => l.some((q, i) => i && jarakRuas(p, l[i - 1], q) < 7 + m)) || TAMAN.some(l => l.some((q, i) => i && jarakRuas(p, l[i - 1], q) < 4 + m * .6))) return false;
    if (BANGUNAN.some(([, bx, by, L, W, s]) => { const a = s * RAD, dx = x - bx, dy = y - by, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(u) < L / 2 + m + 4 && Math.abs(v) < W / 2 + m + 4; })) return false;
    if ([[752, 542, 150, 110], HOKI, [77, 484, 90, 276], [108, 350, 140, 92], [64, 264, 90, 60], [696, 414, 66, 74], [1054, 888, 56, 46], [786, 690, 210, 20], [344, 646, 40, 110], [590, 700, 185, 40]].some(([a, b, w, h]) => x > a - m && x < a + w + m && y > b - m && y < b + h + m)) return false;
    return !WAKAF.concat([[612, 820], [545, 866]]).some(q => Math.hypot(q[0] - x, q[1] - y) < 24); };
  const bulat = [], palma = [], cemara = [], semua = [], letak = (senarai, x, y, s) => { if (semua.some(q => Math.hypot(q[0] - x, q[1] - y) < 13)) return; semua.push([x, y]); senarai.push([x, y, s]); };
  for (let i = 0; i < 26; i++) { const y = 356 + i * 21.5; [-15, 15].forEach(s => { if (r() < .62 && bebas(674 + s * 1.5, y, 4)) letak(cemara, 674 + s * 1.5, y, .85 + r() * .4); }); }
  for (let x = 45; x < 1385; x += 21 + r() * 16) letak(r() < .35 ? palma : bulat, x, 981 + r() * 18, .8 + r() * .5);
  for (let y = 270; y < 925; y += 24 + r() * 18) { letak(bulat, 40 + r() * 10, y, .85 + r() * .5); letak(r() < .3 ? palma : bulat, 1366 + r() * 14, y, .8 + r() * .5); }
  const kawasan = [[70, 785, 660, 925, 95], [70, 350, 660, 480, 62], [185, 440, 345, 560, 26], [190, 780, 660, 800, 12], [1020, 400, 1345, 520, 60], [690, 520, 760, 640, 10], [1050, 800, 1345, 925, 34], [760, 855, 1010, 890, 22], [1260, 660, 1345, 800, 26], [690, 350, 1345, 500, 38], [70, 440, 185, 482, 8], [560, 480, 665, 770, 40], [690, 740, 780, 885, 14], [1020, 650, 1345, 680, 14], [1040, 530, 1345, 650, 16]];
  kawasan.forEach(([a, b, c, d, n]) => { for (let i = 0; i < n; i++) { const x = L2(a, c, r()), y = L2(b, d, r()); if (bebas(x, y)) letak(r() < .24 ? palma : bulat, x, y, .75 + r() * .6); } });
  const bola = new T.IcosahedronGeometry(1, 1), batang = new T.CylinderGeometry(.13, .19, 1, 6), gB = gabung([[batang, mat4(0, .5, 0), 0x8a5f3c], [bola, mat4(0, 1.75, 0, 1, .98, 1), 0xffffff], [bola, mat4(.5, 1.35, .25, .62, .58, .62), 0xe6f2dc], [bola, mat4(-.48, 1.42, -.2, .58, .55, .58), 0xd8e8cc]]);
  const pelepah = geo([[0, 0, 0], [.75, .28, .2], [.75, .28, -.2], [1.55, -.25, 0]], [[0, 1, 2], [1, 3, 2]]), gP = gabung([[new T.CylinderGeometry(.1, .17, 2.7, 6), mat4(0, 1.35, 0, 1, 1, 1, 0, 0, .05), 0xa87a4e], ...[0, 1, 2, 3, 4, 5, 6].map(i => [pelepah, mat4(-.07, 2.68, 0, 1, 1, 1, i * .8976), i % 2 ? 0x4b9c4a : 0x5fae55])]);
  const gC = gabung([[batang, mat4(0, .3, 0, .8, .6, .8), 0x7a5436], [new T.SphereGeometry(.62, 8, 8), mat4(0, 1.7, 0, 1, 2.1, 1), 0xffffff]]);
  const buat = (g, senarai, warna, pusing) => { const m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), senarai.length), c = new T.Color(); senarai.forEach(([x, y, s], i) => { m.setMatrixAt(i, mat4(X(x), 0, Z(y), s, s, s, pusing ? r() * 6.28 : 0)); m.setColorAt(i, c.set(warna[Math.floor(r() * warna.length)])); }); m.castShadow = true; return m; };
  return [buat(gB, bulat, [0x4f9f45, 0x5fae4c, 0x3f8f43, 0x6fb954], true), buat(gP, palma, [0xffffff, 0xf0f5e6], true), buat(gC, cemara, [0x2f7f49, 0x3b8c50], false)];
}

/* ---------- Pemapar ---------- */
export function binaPelan({ bahasa = 'ms', padaFokus = () => {}, halangan = () => [] } = {}) {
  const akar = document.createElement('div'); akar.className = 'p3d-kanvas';
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });          // gagal = tiada WebGL: ditangkap oleh pemanggil
  const telefon = Math.min(screen.width, screen.height) < 600;
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
  akar.appendChild(r.domElement);
  const lapis = document.createElement('div'); lapis.className = 'p3d-lapis'; akar.appendChild(lapis);
  const s = new T.Scene(), kam = new T.PerspectiveCamera(32, 1, 2, 2500), k = new OrbitControls(kam, r.domElement);
  s.add(new T.HemisphereLight(0xffffff, 0x9db877, 1.9)); const m = new T.DirectionalLight(0xfff3dc, 2.2); m.position.set(-55, 85, 60); m.castShadow = true; m.shadow.mapSize.setScalar(telefon ? 2048 : 4096); Object.assign(m.shadow.camera, { left: -82, right: 82, top: 66, bottom: -66, near: 10, far: 240 }); m.shadow.bias = -.0006; m.shadow.normalBias = .06; s.add(m);
  s.add(binaDunia(Math.min(r.capabilities.maxTextureSize, telefon ? 3072 : 4096)));
  k.enableDamping = true; k.dampingFactor = .09; k.maxPolarAngle = 83 * RAD; k.minDistance = 14; k.rotateSpeed = .75; k.screenSpacePanning = false; k.zoomToCursor = true; r.domElement.style.touchAction = 'pan-y';
  // dalam halaman: roda tetikus menatal halaman sehingga pelan ditekan; paparan penuh: sentiasa mengezum
  let roda = false; r.domElement.addEventListener('wheel', e => { if (!roda) e.stopImmediatePropagation(); }, { capture: true, passive: true }); r.domElement.addEventListener('pointerleave', e => { if (!penuh && e.pointerType === 'mouse') roda = false; }); let penuh = false;
  const label = LOKASI.map((l, i) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'p3d-label'; e.innerHTML = '<span></span><i></i>'; e.firstChild.textContent = bahasa === 'en' ? l[1] : l[0]; e.onclick = () => fokus(i); lapis.appendChild(e); return { e, l, p: new T.Vector3(X(l[2]), l[4], Z(l[3])), w: 0 }; });
  let lebar = 0, tinggi = 0, perlu = true, anim = null, dipilih = -1, labelHidup = true, sambutan = false, larangan = [];          // larangan: kawasan butang [kiri, atas, kanan, bawah], tiada label di situ
  // paparan asal: penjuru model diunjurkan, kemudian jarak dan anjakan skrin dilaraskan sehingga keseluruhan pelan muat (ruang untuk butang di kanan, label di atas).
  // Sasaran kekal di tengah pelan supaya pusingan sentiasa mengelilingi pusatnya. Skrin menegak: dilihat dari timur (paksi panjang pelan menegak).
  const PENJURU = [KIRI, KANAN].flatMap(x => [ATAS, BAWAH].flatMap(y => [-3.2, 2.6].map(t => new T.Vector3(X(x), t, Z(y)))));
  let jauh = 200;
  function awal() {
    const c = new T.PerspectiveCamera(kam.fov, lebar / tinggi, 1, 3000), arah = new T.Vector3(...(c.aspect < .7 ? [.85, 1.2, .2] : c.aspect < 1 ? [.85, .95, .24] : [.63, .66, .74])).normalize(), t = new T.Vector3(), q = new T.Vector3();
    const x1 = -1 + 24 / lebar, x2 = 1 - 2 * 62 / lebar, y1 = -1 + 28 / tinggi, y2 = 1 - 2 * 56 / tinggi; let d = 200, px = 0, py = 0;
    for (let i = 0; i < 30; i++) { c.position.copy(arah).multiplyScalar(d); c.lookAt(t); c.updateMatrixWorld(); let a = 9, b = -9, e = 9, f = -9; PENJURU.forEach(p => { q.copy(p).project(c); a = Math.min(a, q.x); b = Math.max(b, q.x); e = Math.min(e, q.y); f = Math.max(f, q.y); });
      px = (a + b - x1 - x2) / 2; py = (e + f - y1 - y2) / 2; d *= 1 + (Math.max((b - a) / (x2 - x1), (f - e) / (y2 - y1)) - 1) * .8; }
    jauh = d; kam.setViewOffset(lebar, tinggi, px * lebar / 2, -py * tinggi / 2, lebar, tinggi); return { t, p: arah.clone().multiplyScalar(d) };
  }
  function saiz() { const b = akar.getBoundingClientRect(); if (!b.width || !b.height || (b.width === lebar && b.height === tinggi)) return; const dulu = lebar; lebar = b.width; tinggi = b.height; r.setSize(lebar, tinggi, false); kam.aspect = lebar / tinggi; kam.updateProjectionMatrix(); const q = awal(); k.maxDistance = jauh * 1.4; if (dipilih < 0 || !dulu) set(q); larangan = halangan(); label.forEach(o => { o.w = 0; }); perlu = true; }
  const henti = () => { k.enableDamping = false; k.update(); k.enableDamping = true; };          // buang baki lajakan seretan supaya paparan berhenti tepat di sasaran
  function set(q) { anim = null; henti(); k.target.copy(q.t); kam.position.copy(q.p); k.update(); perlu = true; }
  function gerak(q, ms = 1100) { henti(); anim = { a: performance.now(), ms, t0: k.target.clone(), t1: q.t, p0: kam.position.clone(), p1: q.p }; }
  function fokus(i) { dipilih = i; const l = LOKASI[i], t = new T.Vector3(X(l[2]), 1.5, Z(l[3])), a = kam.position.clone().sub(k.target); a.y = Math.max(a.y, a.length() * .5); a.setLength(l[5] * Math.max(1, .95 / kam.aspect)); gerak({ t, p: t.clone().add(a) }); padaFokus(i); perlu = true; }
  function reset() { dipilih = -1; gerak(awal()); padaFokus(-1); }
  function pusing(d) { const a = kam.position.clone().sub(k.target).applyAxisAngle(new T.Vector3(0, 1, 0), d * RAD); gerak({ t: k.target.clone(), p: k.target.clone().add(a) }, 500); }
  function zum(f) { const a = kam.position.clone().sub(k.target), d = Math.max(k.minDistance, Math.min(k.maxDistance, a.length() * f)); gerak({ t: k.target.clone(), p: k.target.clone().add(a.setLength(d)) }, 320); }
  k.addEventListener('change', () => { k.target.x = Math.max(-68, Math.min(68, k.target.x)); k.target.z = Math.max(-39, Math.min(39, k.target.z)); perlu = true; }); k.addEventListener('start', () => { anim = null; sambutan = false; if (!penuh) roda = true; });
  const v = new T.Vector3();
  let sasaranKetuk = [];          // [kiri, atas, kanan, bawah, lokasi] label yang kelihatan: label tidak menerima penuding, supaya seretan yang bermula di atasnya tetap memusing model
  const padaLabel = e => { const b = r.domElement.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, h = sasaranKetuk.find(k => x > k[0] && x < k[2] && y > k[1] && y < k[3]); return h ? h[4] : -1; };
  function lukisLabel() {
    sasaranKetuk = []; const titik = [];
    const kotak = larangan.slice(); label.map((o, i) => { v.copy(o.p).project(kam); const x = (v.x + 1) / 2 * lebar, y = (1 - v.y) / 2 * tinggi; return { o, i, x, y, d: kam.position.distanceTo(o.p), nampak: labelHidup && v.z < 1 && x > 4 && x < lebar - 4 && y > 26 && y < tinggi - 2 && !larangan.some(b => x > b[0] - 6 && x < b[2] + 6 && y > b[1] - 6 && y < b[3] + 6) }; })
      .sort((a, b) => (b.i === dipilih) - (a.i === dipilih) || (b.o.l[6] * 14 - b.d) - (a.o.l[6] * 14 - a.d)).forEach(q => { const e = q.o.e; e.classList.toggle('pilih', q.i === dipilih); if (!q.nampak) { e.style.display = 'none'; return; }
        e.style.display = ''; if (!q.o.w) { e.classList.remove('titik'); q.o.w = e.firstChild.offsetWidth; } const w = q.o.w / 2 + 3, kk = [q.x - w, q.y - 34, q.x + w, q.y + 3], langgar = q.i !== dipilih && kotak.some(b => kk[0] < b[2] && kk[2] > b[0] && kk[1] < b[3] && kk[3] > b[1]) || kk[0] < 0 || kk[2] > lebar;
        const t = langgar && q.i !== dipilih; e.classList.toggle('titik', t); if (t) titik.push([q.x - 15, q.y - 19, q.x + 15, q.y + 11, q.i]); else { kotak.push(kk); sasaranKetuk.push([...kk, q.i]); } e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; e.style.zIndex = q.i === dipilih ? 5000 : Math.max(1, Math.round(4000 - q.d)); });
    sasaranKetuk.push(...titik);
  }
  function gelung(masa) {
    requestAnimationFrame(gelung);
    if (!akar.isConnected) return; saiz();
    if (anim) { const u = Math.max(0, Math.min(1, (masa - anim.a) / anim.ms)), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; k.target.lerpVectors(anim.t0, anim.t1, e); kam.position.lerpVectors(anim.p0, anim.p1, e);
      if (u < 1) { const j = L2(anim.p0.distanceTo(anim.t0), anim.p1.distanceTo(anim.t1), e); kam.position.sub(k.target).setLength(j).add(k.target); } else anim = null; perlu = true; }
    k.update();
    if (perlu) { perlu = false; r.render(s, kam); lukisLabel(); }
  }
  // ketukan pada bangunan: lokasi terdekat dalam lingkungan ketukan di atas tanah
  let turun = null; const sinar = new T.Raycaster(), satah = new T.Plane(new T.Vector3(0, 1, 0), -1.5);
  r.domElement.addEventListener('pointerdown', e => { turun = [e.clientX, e.clientY, performance.now()]; });
  r.domElement.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) r.domElement.classList.toggle('tunjuk', padaLabel(e) >= 0); });
  r.domElement.addEventListener('pointerup', e => { if (!turun || Math.hypot(e.clientX - turun[0], e.clientY - turun[1]) > 7 || performance.now() - turun[2] > 450) return; const n = padaLabel(e); if (n >= 0) return fokus(n); const b = r.domElement.getBoundingClientRect(); sinar.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), kam); if (!sinar.ray.intersectPlane(satah, v)) return;
    let j = 9, di = -1; label.forEach((o, i) => { const q = Math.hypot(o.p.x - v.x, o.p.z - v.z); if (q < j) { j = q; di = i; } }); if (di >= 0) fokus(di); });
  requestAnimationFrame(gelung);
  return { akar, fokus, reset, pusing, zum, label: x => { labelHidup = x; perlu = true; }, penuh: x => { penuh = roda = x; r.domElement.style.touchAction = x ? 'none' : 'pan-y'; perlu = true; },
    sambut: () => { saiz(); const q = awal(), a = q.p.clone().sub(q.t).applyAxisAngle(new T.Vector3(0, 1, 0), -70 * RAD).multiplyScalar(1.12); set({ t: q.t.clone(), p: q.t.clone().add(a) }); gerakPutar(q); }, keadaan: () => ({ kamera: kam.position.toArray(), sasaran: k.target.toArray(), dipilih, jarak: kam.position.distanceTo(k.target), segi: r.info.render.triangles }) };
  /** Pusingan sambutan 70° mengelilingi pelan apabila mula dibuka. */
  function gerakPutar(q) { sambutan = true; const p0 = kam.position.clone().sub(k.target), mula = performance.now(), ms = 2200; (function langkah() { if (!sambutan || dipilih >= 0 || !akar.isConnected) return; const u = Math.min(1, (performance.now() - mula) / ms), e = 1 - Math.pow(1 - u, 3); const a = p0.clone().applyAxisAngle(new T.Vector3(0, 1, 0), 70 * e * RAD).multiplyScalar(L2(1, 1 / 1.12, e)); if (anim) return; kam.position.copy(q.t).add(a); perlu = true; if (u < 1) requestAnimationFrame(langkah); else sambutan = false; })(); }
}
