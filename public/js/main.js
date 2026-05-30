/* ============================================================
   MonitorX — page wiring: copy buttons, scroll reveals
   ============================================================ */
(function () {
  // copy-to-clipboard
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy');
      try { await navigator.clipboard.writeText(text); } catch (e) {}
      const label = btn.querySelector('.copy-label');
      const original = label ? label.textContent : '';
      btn.classList.add('copied');
      if (label) label.textContent = 'copied';
      setTimeout(() => { btn.classList.remove('copied'); if (label) label.textContent = original; }, 1400);
    });
  });

  // reveal on scroll
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(n => io.observe(n));
})();
