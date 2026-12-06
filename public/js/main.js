(() => {
  'use strict';

  // Sticky header backdrop on scroll
  const header = document.getElementById('siteHeader');
  if (header) {
    const syncHeaderState = () => {
      if (window.scrollY > 24) {
        header.classList.add('is-scrolled');
      } else {
        header.classList.remove('is-scrolled');
      }
    };
    syncHeaderState();
    window.addEventListener('scroll', syncHeaderState, { passive: true });
  }

  // Mobile navigation drawer
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  if (mobileBtn && mobileDrawer) {
    mobileBtn.addEventListener('click', () => {
      const isOpen = !mobileDrawer.hasAttribute('hidden');
      if (isOpen) {
        mobileDrawer.setAttribute('hidden', '');
        mobileBtn.setAttribute('aria-expanded', 'false');
      } else {
        mobileDrawer.removeAttribute('hidden');
        mobileBtn.setAttribute('aria-expanded', 'true');
      }
    });
  }

  // Global Language Selection Menu
  const langToggleBtn = document.getElementById('langToggleBtn');
  const langMenu = document.getElementById('langMenu');
  const translations = {
    en: {
      'nav.home': 'Home',
      'nav.about': 'About Us',
      'nav.products': 'Product',
      'nav.why': 'Why Choose Us',
      'nav.partnership': 'Global Partnership',
      'nav.contact': 'Contact Us'
    },
    ar: {
      'nav.home': 'الرئيسية',
      'nav.about': 'من نحن',
      'nav.products': 'المنتجات',
      'nav.why': 'لماذا نحن',
      'nav.partnership': 'شراكة عالمية',
      'nav.contact': 'اتصل بنا'
    },
    fr: {
      'nav.home': 'Accueil',
      'nav.about': 'À propos',
      'nav.products': 'Produits',
      'nav.why': 'Pourquoi nous',
      'nav.partnership': 'Partenariat mondial',
      'nav.contact': 'Contact'
    },
    es: {
      'nav.home': 'Inicio',
      'nav.about': 'Nosotros',
      'nav.products': 'Productos',
      'nav.why': 'Por qué elegirnos',
      'nav.partnership': 'Alianza global',
      'nav.contact': 'Contacto'
    }
  };

  function applyLanguage(langCode) {
    const dict = translations[langCode] || translations.en;
    document.documentElement.lang = langCode;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) {
        el.textContent = dict[key];
      }
    });
    if (langMenu) {
      langMenu.querySelectorAll('.lang-option').forEach((opt) => {
        opt.classList.toggle('is-selected', opt.getAttribute('data-lang') === langCode);
      });
    }
  }

  if (langToggleBtn && langMenu) {
    const savedLang = window.localStorage.getItem('venox_lang');
    if (savedLang && translations[savedLang]) {
      applyLanguage(savedLang);
    }

    langToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = langMenu.classList.toggle('is-open');
      langToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    langMenu.querySelectorAll('.lang-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-lang') || 'en';
        window.localStorage.setItem('venox_lang', chosen);
        applyLanguage(chosen);
        langMenu.classList.remove('is-open');
        langToggleBtn.setAttribute('aria-expanded', 'false');
      });
    });

    document.addEventListener('click', (e) => {
      if (!langMenu.contains(e.target) && e.target !== langToggleBtn) {
        langMenu.classList.remove('is-open');
        langToggleBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Buyer Inquiry Form: Clear button & client-side validation + async submission
  const inquiryForm = document.getElementById('buyerInquiryForm');
  const clearBtn = document.getElementById('clearInquiryBtn');
  const alertBox = document.getElementById('inquiryAlert');
  const submitBtn = document.getElementById('submitInquiryBtn');

  if (clearBtn && inquiryForm) {
    clearBtn.addEventListener('click', () => {
      inquiryForm.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], textarea').forEach((field) => {
        if (field.id !== 'website_url') {
          field.value = '';
        }
      });
      if (alertBox) {
        alertBox.setAttribute('hidden', '');
        alertBox.className = 'alert';
        alertBox.textContent = '';
      }
    });
  }

  if (inquiryForm) {
    inquiryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!inquiryForm.checkValidity()) {
        inquiryForm.reportValidity();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';
      }

      const formData = new FormData(inquiryForm);
      const payload = Object.fromEntries(formData.entries());

      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-Token': payload._csrf || ''
          },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          const msg = Array.isArray(data.errors) ? data.errors.join(' ') : (data.message || 'Unable to submit inquiry.');
          if (alertBox) {
            alertBox.className = 'alert alert-error';
            alertBox.textContent = msg;
            alertBox.removeAttribute('hidden');
            alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          return;
        }

        if (alertBox) {
          alertBox.className = 'alert alert-success';
          alertBox.textContent = data.message;
          alertBox.removeAttribute('hidden');
          alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        inquiryForm.reset();
        const renderedInput = document.getElementById('_renderedAt');
        if (renderedInput) {
          renderedInput.value = String(Date.now());
        }
      } catch (err) {
        // Fallback to standard form post if fetch fails unexpectedly
        inquiryForm.submit();
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Inquiry';
        }
      }
    });
  }
})();
