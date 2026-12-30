// Small polish shared by the landing page and the guide pages: pictures and cards fade in while you scroll, and the preview picture fades when you pick another layer.
// Without JavaScript, or with reduced motion, nothing is hidden and nothing moves.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const img = document.getElementById('preview-image');
  if (img) for (const b of document.querySelectorAll('[data-system]')) b.addEventListener('click', () => {
    if (reduce) return;
    img.classList.remove('swap'); void img.offsetWidth; img.classList.add('swap');
  });
  if (reduce || !('IntersectionObserver' in window)) return;
  const items = [...document.querySelectorAll('.system-card,.study-card,.download-card,.steps article,.workspace,.quiz-demo,.faq details,.page .structure-links li,.page ol li,.page dl,.page .study-box,.regions a')];
  if (!items.length) return;
  root.classList.add('ui-reveal');
  const done = (el) => { el.classList.add('is-in'); setTimeout(() => { el.classList.remove('reveal', 'is-in'); el.style.removeProperty('--d'); }, 900); };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { done(e.target); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
  items.forEach((el, i) => { el.classList.add('reveal'); el.style.setProperty('--d', (i % 6) * 45 + 'ms'); io.observe(el); });
  setTimeout(() => { for (const el of items) if (el.classList.contains('reveal') && !el.classList.contains('is-in')) done(el); }, 2500);
})();
