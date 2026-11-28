// Kerangka dikongsi untuk halaman statik: Pengenalan, Panduan, Privasi & Terma
(function () {
  const IB = 'https://api.iconify.design/tabler/';
  window.icUrl = (n, c) => `${IB}${n}.svg?color=${encodeURIComponent(c || '#6F6262')}`;
  window.ic = (n, c) => `<img class="icon" src="${icUrl(n, c)}" alt="">`;
  let u = {}; try { u = JSON.parse(localStorage.getItem('mk_umum') || '{}'); } catch (e) {}
  const h1 = u.headerBaris1 ?? PORTAL.headerBaris1, h2 = u.headerBaris2 ?? PORTAL.headerBaris2;
  const aktif = document.body.dataset.halaman;

  document.body.insertAdjacentHTML('afterbegin', `
    <header class="top-bar">
      <a class="brand" href="./" title="Halaman utama" style="text-decoration:none">
        <span class="brand-ikon"><img src="assets/ikon-mykusess-128.png" alt="MyKUSESS"></span>
        <span class="brand-logo"><img src="assets/logo-bulat-128.png" alt="Logo SMSKS"></span>
        <span class="brand-text">
          <h1><span>My<b>KUSESS</b></span> <span class="versi">v${PORTAL.versi}</span></h1>
          <span class="brand-sub">${h1 || ''}</span><span class="brand-sub brand-sub2">${h2 || ''}</span>
        </span>
      </a>
    </header>`);
  const wrap = document.querySelector('.wrap');
  wrap.insertAdjacentHTML('afterbegin', `
    <a class="back-link" href="./" style="display:inline-block;text-decoration:none">‹ Kembali ke MyKUSESS</a>
    <nav class="hal-nav">
      ${[['pengenalan', 'Pengenalan', 'info-circle'], ['panduan', 'Panduan', 'book-2'], ['privasi', 'Privasi & Terma', 'shield-lock']].map(([k, l, i]) =>
        `<a href="${k}.html" class="${aktif === k ? 'active' : ''}">${ic(i, aktif === k ? '#ffffff' : '#6F6262')} ${l}</a>`).join('')}
    </nav>`);
  document.body.insertAdjacentHTML('beforeend', `
    <footer class="app-footer">
      <p class="footer-links"><a href="pengenalan.html">Pengenalan</a> · <a href="panduan.html">Panduan</a> · <a href="privasi.html">Privasi & Terma</a></p>
      <p>© ${new Date().getFullYear()} SM Sains Kuala Selangor · Cikgu Ibrahim bin Kadri</p>
      <p>Versi ${PORTAL.versi} · ${PORTAL.tarikhVersi}</p>
    </footer>`);
  // Lukis ikon Tabler daripada atribut data-ic="nama|#warna"
  document.querySelectorAll('[data-ic]').forEach(el => { const [n, c] = el.dataset.ic.split('|'); el.innerHTML = `<img src="${icUrl(n, c)}" alt="">`; });
})();
