(() => {
  'use strict';

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || typeof form.getAttribute !== 'function') return;
    const msg = form.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) {
      e.preventDefault();
    }
  });
})();
