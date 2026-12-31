/* Menyusun blok manual.html kepada halaman A4: setiap modul bermula pada halaman baharu, blok tidak dipecahkan, dan nombor halaman diisi. */
(async function () {
  document.querySelectorAll('.qr[data-qr]').forEach(function (el) {
    var q = qrcode(0, 'M'); q.addData(el.dataset.qr); q.make();
    var n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 1) + ' ' + (r + 1) + 'h1v1h-1z';
    el.innerHTML = '<svg viewBox="0 0 ' + (n + 2) + ' ' + (n + 2) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#2A1A1A" d="' + d + '"/></svg>';
  });
  await document.fonts.load('600 20px Fredoka'); await document.fonts.load('400 12px Poppins'); await document.fonts.load('600 12px Poppins');
  await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; }))));
  const buku = document.getElementById('buku'), sumber = document.getElementById('sumber');
  const lapor = [], hampir = [];
  let hal = null, isi = null, semasa = null, bab = '';
  function baharu() {
    hal = document.createElement('section'); hal.className = 's'; hal.style.setProperty('--w', semasa.dataset.warna);
    hal.innerHTML = '<div class="lari"><span></span><span></span></div><div class="isi"></div><footer class="kaki"><img src="../public/icons/logo.svg" alt=""><span>Buku Manual Pengguna MyKUSESS · SM Sains Kuala Selangor</span><span class="no"></span></footer>';
    hal.querySelector('.lari').children[0].textContent = semasa.dataset.nama;
    hal.querySelector('.lari').children[1].textContent = bab;
    buku.appendChild(hal); isi = hal.querySelector('.isi');
  }
  const TINGGI = 1122 - 52 - 62;
  const isiTinggi = () => { const k = [...isi.children]; return k.length ? k[k.length - 1].getBoundingClientRect().bottom - isi.getBoundingClientRect().top : 0; };
  for (const el of [...sumber.children]) {
    if (el.classList.contains('penuh')) {
      const s = document.createElement('section'); s.className = 's ' + el.className.replace('penuh', ''); if (el.dataset.bab) { bab = 'Bahagian ' + el.dataset.bab + ' · ' + el.dataset.tajuk; s.id = 'bab-' + el.dataset.bab; s.dataset.bab = el.dataset.bab; s.dataset.tajuk = el.dataset.tajuk; }
      s.append(...el.childNodes); buku.appendChild(s); hal = null; continue;
    }
    if (el.id === 'kandungan') { semasa = { dataset: { warna: '#B3122E', nama: 'Isi kandungan' } }; baharu(); hal.classList.add('hal-kandungan'); hal = null; continue; }
    if (el.classList.contains('mula')) { semasa = el; baharu(); isi.appendChild(el); continue; }
    if (!hal) baharu();
    isi.appendChild(el);
    if (isiTinggi() > TINGGI + .5) {
      // tajuk kecil yang tinggal di hujung halaman dibawa bersama
      const ikut = el.previousElementSibling && el.previousElementSibling.classList.contains('ikut') ? [el.previousElementSibling] : [];
      const lebih = Math.round(isiTinggi() - TINGGI), h = Math.round(el.getBoundingClientRect().height);
      if (lebih < 130) hampir.push('hal ' + buku.children.length + ' lebih ' + lebih + 'px (blok ' + h + '): ' + (el.querySelector('h3,h4,b,figcaption') || el).textContent.slice(0, 40));
      baharu(); ikut.forEach((x) => isi.appendChild(x)); isi.appendChild(el);
      if (isiTinggi() > TINGGI + .5) lapor.push('TERLALU TINGGI: ' + (el.querySelector('h3,h4') || el).textContent.slice(0, 50));
    }
  }
  sumber.remove();
  // isi kandungan
  const H = [...document.querySelectorAll('.s')], no = (el) => H.indexOf(el.closest('.s')) + 1;
  const kand = document.querySelector('.hal-kandungan .isi');
  kand.innerHTML = '<div class="kepala" style="--w:#B3122E"><div><div class="kicker">Buku manual pengguna</div><h2>Isi kandungan</h2></div></div><div class="kand"></div>';
  H.filter((s) => s.dataset.bab).forEach((s) => {
    const mula = H.indexOf(s), akhir = H.findIndex((x, i) => i > mula && (x.dataset.bab || x === H[H.length - 1]));
    const m = H.slice(mula, akhir).flatMap((x) => [...x.querySelectorAll('.mula')]);
    kand.lastChild.insertAdjacentHTML('beforeend', '<div class="kd"><a class="kd-atas" href="#' + s.id + '"><i>' + s.dataset.bab + '</i><b>' + s.dataset.tajuk + '</b><em>' + (mula + 1) + '</em></a>' +
      m.map((x) => '<a class="kd-m" href="#' + x.id + '" style="--c:' + x.dataset.warna + '"><span>' + x.dataset.tajuk + '</span><b>' + no(x) + '</b></a>').join('') + '</div>');
  });
  document.querySelectorAll('[data-ref]').forEach((b) => { const t = document.getElementById(b.dataset.ref); if (t) b.textContent = no(t); else lapor.push('RUJUKAN TIADA: ' + b.dataset.ref); });
  H.forEach((s, i) => { const n = s.querySelector('.kaki .no'); if (n) n.textContent = i + 1; });
  // ruang lebihan pada halaman digunakan untuk membesarkan gambar telefon (hingga 268 px)
  H.forEach((s) => { const z = s.querySelector('.isi'); if (!z) return; const tel = [...z.querySelectorAll('.tugas > .tel')]; if (!tel.length) return;
    const tinggi = () => z.lastElementChild.getBoundingClientRect().bottom - z.getBoundingClientRect().top;
    for (let w = 212; w <= 268; w += 4) { const lama = tel.map((t) => t.style.width); tel.forEach((t) => { if (parseFloat(t.style.width) < w) t.style.width = w + 'px'; }); if (tinggi() > TINGGI - 2) { tel.forEach((t, i) => { t.style.width = lama[i]; }); break; } } });
  // jarak: halaman yang hampir penuh diratakan; halaman yang banyak ruang kosong dilaporkan
  const kosong = [];
  H.forEach((s, i) => { const z = s.querySelector('.isi'); if (!z) return; const k = [...z.children], t = k[k.length - 1].getBoundingClientRect().bottom - z.getBoundingClientRect().top, p = t / TINGGI;
    if (p > .86 && p < .999 && k.length > 1) z.classList.add('rata'); if (p < .62) kosong.push((i + 1) + ':' + Math.round(p * 100) + '%' + ' ' + s.querySelector('.lari span').textContent);
    if (p > 1.001) lapor.push('LIMPAH hal ' + (i + 1)); });
  window.LAPORAN = { halaman: H.length, lapor: lapor, kosong: kosong, hampir: hampir };
  document.body.dataset.sedia = '1';
})();
