// Pelan sekolah dalam halaman Hubungi Kami: model 3D (pelan3d.js, dimuat apabila bahagian ini kelihatan) dan ilustrasi asal (boleh dizum).
// Satu elemen sahaja dibina dan dipindahkan semula ke halaman setiap kali portal melukis semula, supaya model tidak dimuat berulang kali.
const S = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IKON = { tambah: S('<path d="M12 5v14M5 12h14"/>'), tolak: S('<path d="M5 12h14"/>'), kiri: S('<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.500"/><path d="M4 4v4.500h4.500"/>'), kanan: S('<path d="M20 12a8 8 0 1 1-2.400-5.700L20 8.500"/><path d="M20 4v4.500h-4.500"/>'),
  semula: S('<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>'), label: S('<path d="M4 7v5l8 8 7-7-8-8H6a2 2 0 0 0-2 2z"/><circle cx="8.500" cy="9.500" r="1"/>'), penuh: S('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), tutup: S('<path d="M6 6l12 12M18 6L6 18"/>') };
let P = null;

/** Zum dan seret ilustrasi. */
function ilustrasi(kotak) {
  const img = new Image(); img.src = 'assets/pelan-sekolah.webp'; img.alt = 'Pelan SM Sains Kuala Selangor'; img.draggable = false; kotak.appendChild(img);
  let z = 1, x = 0, y = 0, penuh = false, aktif = false; const jari = new Map(); let mula = null;
  const lukis = () => { const w = kotak.clientWidth, h = kotak.clientHeight, a = 2800 / 1666, iw = Math.min(w, h * a), ih = iw / a, bx = Math.max(0, (iw * z - w) / 2), by = Math.max(0, (ih * z - h) / 2); x = Math.max(-bx, Math.min(bx, x)); y = Math.max(-by, Math.min(by, y)); img.style.width = iw + 'px'; img.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${z})`; };
  const zum = (f, px = 0, py = 0) => { const n = Math.max(1, Math.min(9, z * f)), k = n / z; x = px - (px - x) * k; y = py - (py - y) * k; z = n; lukis(); kotak.style.touchAction = penuh || z > 1.01 ? 'none' : 'pan-y'; };
  const pusat = e => { const b = kotak.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2]; };
  kotak.addEventListener('pointerdown', e => { aktif = true; try { kotak.setPointerCapture(e.pointerId); } catch (g) {} jari.set(e.pointerId, pusat(e)); mula = null; });
  kotak.addEventListener('pointermove', e => { if (!jari.has(e.pointerId)) return; const d = jari.get(e.pointerId), n = pusat(e); jari.set(e.pointerId, n); if (jari.size === 1) { x += n[0] - d[0]; y += n[1] - d[1]; lukis(); } else { const [a, b] = [...jari.values()], j = Math.hypot(a[0] - b[0], a[1] - b[1]); if (mula) zum(j / mula, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); mula = j; } });
  ['pointerup', 'pointercancel'].forEach(t => kotak.addEventListener(t, e => { jari.delete(e.pointerId); mula = null; }));
  kotak.addEventListener('pointerleave', e => { if (!penuh && e.pointerType === 'mouse') aktif = false; });
  kotak.addEventListener('wheel', e => { if (!penuh && !aktif) return; e.preventDefault(); zum(Math.exp(-e.deltaY * .0016), ...pusat(e)); }, { passive: false });
  kotak.addEventListener('dblclick', e => zum(z > 3 ? 1 / z : 2.2, ...pusat(e)));
  kotak.style.touchAction = 'pan-y'; new ResizeObserver(lukis).observe(kotak); img.onload = lukis;
  return { zum, reset: () => { z = 1; x = y = 0; zum(1); }, penuh: v => { penuh = v; zum(1); }, keadaan: () => ({ z, x, y }) };
}

function bina(en) {
  const L = (a, b) => (en ? b : a), e = document.createElement('section'); e.className = 'p3d'; e.id = 'pelanSekolah';
  e.innerHTML = `<div class="p3d-kepala"><h3>${L('Pelan sekolah', 'School map')}</h3><div class="p3d-seg" role="tablist"><button type="button" role="tab" data-mod="3d" aria-selected="true">3D</button><button type="button" role="tab" data-mod="gambar" aria-selected="false">${L('Ilustrasi', 'Illustration')}</button></div></div>
    <div class="p3d-pentas"><div class="p3d-3d"><div class="p3d-muat"><i></i>${L('Memuatkan pelan 3D…', 'Loading the 3D map…')}</div></div><div class="p3d-gambar" hidden></div>
      <select class="p3d-cari" aria-label="${L('Cari lokasi', 'Find a place')}"><option value="">${L('Cari lokasi…', 'Find a place…')}</option></select>
      <div class="p3d-alat">${[['penuh', L('Paparan penuh', 'Full screen')], ['tambah', L('Zum masuk', 'Zoom in')], ['tolak', L('Zum keluar', 'Zoom out')], ['kiri', L('Pusing ke kiri', 'Rotate left')], ['kanan', L('Pusing ke kanan', 'Rotate right')], ['label', L('Papar atau sorok nama', 'Show or hide names')], ['semula', L('Paparan asal', 'Reset view')]].map(([k, t]) => `<button type="button" data-buat="${k}" title="${t}" aria-label="${t}">${IKON[k]}</button>`).join('')}</div></div>
    <p class="p3d-nota"></p>`;
  const $ = q => e.querySelector(q), pentas = $('.p3d-pentas'), gm = $('.p3d-gambar'), cari = $('.p3d-cari');
  const o = { e, en, mod: '3d', api: null, gambar: null, penuh: false, label: true };
  const nota = () => { $('.p3d-nota').textContent = o.mod === '3d' ? L('Seret untuk memusing, cubit atau tekan + untuk zum. Tekan nama bangunan untuk mendekatinya.', 'Drag to rotate, pinch or press + to zoom. Tap a building name to move closer.') : L('Cubit atau tekan + untuk zum, kemudian seret untuk bergerak.', 'Pinch or press + to zoom, then drag to move.'); };
  o.tukar = mod => { o.mod = mod; e.querySelectorAll('[data-mod]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mod === mod))); $('.p3d-3d').hidden = mod !== '3d'; gm.hidden = mod !== 'gambar'; cari.hidden = mod !== '3d' || !o.api; ['kiri', 'kanan', 'label'].forEach(k => { $(`[data-buat="${k}"]`).hidden = mod !== '3d'; }); if (mod === 'gambar' && !o.gambar) { o.gambar = ilustrasi(gm); o.gambar.penuh(o.penuh); } nota(); };
  o.setPenuh = v => { o.penuh = v; e.classList.toggle('penuh', v); document.documentElement.classList.toggle('p3d-kunci', v); const b = $('[data-buat="penuh"]'); b.innerHTML = v ? IKON.tutup : IKON.penuh; b.title = v ? L('Tutup paparan penuh', 'Close full screen') : L('Paparan penuh', 'Full screen'); b.setAttribute('aria-label', b.title); if (o.api) o.api.penuh(v); if (o.gambar) o.gambar.penuh(v); };
  o.muat = async () => { if (o.api || o.memuat) return; o.memuat = true;
    try { const m = await import('./pelan3d.js'); o.api = m.binaPelan({ bahasa: en ? 'en' : 'ms', padaFokus: i => { cari.value = i < 0 ? '' : String(i); },
      halangan: () => { const b = pentas.getBoundingClientRect(); return [$('.p3d-alat'), cari].map(x => x.getBoundingClientRect()).filter(x => x.width).map(x => [x.left - b.left, x.top - b.top, x.right - b.left, x.bottom - b.top]); } }); $('.p3d-3d').replaceChildren(o.api.akar); m.LOKASI.map((l, i) => [en ? l[1] : l[0], i]).sort((a, b) => a[0].localeCompare(b[0])).forEach(([n, i]) => cari.add(new Option(n, i))); o.api.penuh(o.penuh); o.tukar(o.mod); o.api.sambut(); }
    catch (g) { console.warn('Pelan 3D', g); $('.p3d-3d').innerHTML = ''; $('[data-mod="3d"]').disabled = true; o.tukar('gambar'); $('.p3d-nota').textContent = L('Peranti ini tidak dapat memaparkan pelan 3D, jadi ilustrasi dipaparkan. ', 'This device cannot show the 3D map, so the illustration is shown. ') + $('.p3d-nota').textContent; }
    o.memuat = false; };
  e.addEventListener('click', g => { const m = g.target.closest('[data-mod]'), b = g.target.closest('[data-buat]'); if (m && !m.disabled) return o.tukar(m.dataset.mod); if (!b) return; const k = b.dataset.buat, a = o.mod === '3d' ? o.api : o.gambar; if (k === 'penuh') return o.setPenuh(!o.penuh); if (!a) return;
    if (k === 'tambah') a.zum(o.mod === '3d' ? .72 : 1.5); else if (k === 'tolak') a.zum(o.mod === '3d' ? 1.38 : 1 / 1.5); else if (k === 'kiri') a.pusing(-45); else if (k === 'kanan') a.pusing(45); else if (k === 'semula') a.reset(); else if (k === 'label') { o.label = !o.label; b.classList.toggle('mati', !o.label); a.label(o.label); } });
  cari.onchange = () => { if (!o.api) return; if (cari.value === '') o.api.reset(); else o.api.fokus(+cari.value); };
  new IntersectionObserver((x, w) => { if (x.some(q => q.isIntersecting)) { w.disconnect(); o.muat(); } }, { rootMargin: '250px' }).observe(pentas);
  o.tukar('3d'); return o;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && P && P.penuh) P.setPenuh(false); });
/** Letak pelan di tempat `sasaran` (elemen kosong). */
export function pasang(sasaran, { en = false } = {}) { if (!P || P.en !== en) { if (P && P.penuh) P.setPenuh(false); P = bina(en); } sasaran.replaceWith(P.e); return P; }
/** Pengguna meninggalkan halaman: tutup paparan penuh. */
export function tinggal() { if (P && P.penuh) P.setPenuh(false); }
window.tinggalPelan = tinggal;
/** Keadaan semasa (ujian). */
export const semasa = () => P;
