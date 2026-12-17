// Kerangka dikongsi untuk halaman statik: Pengenalan, Panduan, Privasi & Terma
(function () {
  const IB = 'https://api.iconify.design/tabler/';
  window.icUrl = (n, c) => `${IB}${n}.svg?color=${encodeURIComponent(c || '#6F6262')}`;
  window.ic = (n, c) => `<img class="icon" src="${icUrl(n, c)}" alt="">`;
  let u = {}; try { u = JSON.parse(localStorage.getItem('mk_umum') || '{}'); } catch (e) {}
  const h1 = u.headerBaris1 ?? PORTAL.headerBaris1, h2 = u.headerBaris2 ?? PORTAL.headerBaris2;
  const aktif = document.body.dataset.halaman;
  // Bahasa arahan (v1.82): panduan.html (BM) dan panduan-en.html (Inggeris). Pilihan dikongsi dengan portal (localStorage.mk_bahasa).
  const halEn = document.body.dataset.bahasa === 'en';
  let bhs = 'ms'; try { bhs = localStorage.getItem('mk_bahasa') === 'en' ? 'en' : 'ms'; } catch (e) {}
  if (aktif === 'panduan' && !halEn && bhs === 'en') { location.replace('panduan-en.html' + location.hash); return; }
  const hrefPanduan = () => ((halEn || bhs === 'en') ? 'panduan-en.html' : 'panduan.html');
  const T = (ms, en) => (halEn ? en : ms);          // label kerangka (pautan kembali, nav, kaki) pada panduan-en.html (v1.83)
  window.tukarBahasaHal = (b) => {
    try { localStorage.setItem('mk_bahasa', b); } catch (e) {}
    if ((b === 'en') !== halEn) location.href = (b === 'en' ? 'panduan-en.html' : 'panduan.html') + location.hash;
  };
  const suis = aktif !== 'panduan' ? '' : `<div class="bhs-suis" id="bhsSuis" role="group" aria-label="Bahasa arahan / Instruction language">${[['ms', 'BM'], ['en', 'EN']].map(([k, l]) =>
    `<button type="button" data-b="${k}" class="${(k === 'en') === halEn ? 'on' : ''}" aria-pressed="${(k === 'en') === halEn}" onclick="tukarBahasaHal('${k}')">${l}</button>`).join('')}</div>`;

  document.body.insertAdjacentHTML('afterbegin', `
    <header class="top-bar">
      <a class="brand" href="./" title="Halaman utama" style="text-decoration:none">
        <span class="brand-ikon"><img src="icons/icon.svg" alt="MyKUSESS"></span>
        <span class="brand-logo"><img src="assets/logo-bulat-128.png" alt="Logo SMSKS"></span>
        <span class="brand-text">
          <h1><span>My<b>KUSESS</b></span> <span class="versi">v${PORTAL.versi}</span></h1>
          <span class="brand-sub">${h1 || ''}</span><span class="brand-sub brand-sub2">${h2 || ''}</span>
        </span>
      </a>
      ${suis}
    </header>`);
  const wrap = document.querySelector('.wrap');
  wrap.insertAdjacentHTML('afterbegin', `
    <a class="back-link" href="./" style="display:inline-block;text-decoration:none">${T('‹ Kembali ke MyKUSESS', '‹ Back to MyKUSESS')}</a>
    <nav class="hal-nav">
      ${[['pengenalan', T('Pengenalan', 'Introduction'), 'info-circle'], ['panduan', T('Panduan', 'Guide'), 'book-2'], ['privasi', T('Privasi & Terma', 'Privacy & Terms'), 'shield-lock']].map(([k, l, i]) =>
        `<a href="${k === 'panduan' ? hrefPanduan() : k + '.html'}" class="${aktif === k ? 'active' : ''}">${ic(i, aktif === k ? '#ffffff' : '#6F6262')} ${l}</a>`).join('')}
    </nav>`);
  document.body.insertAdjacentHTML('beforeend', `
    <footer class="app-footer">
      <p class="footer-links"><a href="pengenalan.html">${T('Pengenalan', 'Introduction')}</a> · <a href="${hrefPanduan()}">${T('Panduan', 'Guide')}</a> · <a href="privasi.html">${T('Privasi & Terma', 'Privacy & Terms')}</a></p>
      <p>© ${new Date().getFullYear()} SM Sains Kuala Selangor · Cikgu Ibrahim bin Kadri</p>
      <p>${T('Versi', 'Version')} ${PORTAL.versi} · ${PORTAL.tarikhVersi}</p>
    </footer>`);
  // Lukis ikon Tabler daripada atribut data-ic="nama|#warna"
  document.querySelectorAll('[data-ic]').forEach(el => { const [n, c] = el.dataset.ic.split('|'); el.innerHTML = `<img src="${icUrl(n, c)}" alt="">`; });
})();
