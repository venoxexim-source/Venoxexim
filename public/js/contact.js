(() => {
  'use strict';

  const form = document.getElementById('contactInquiryForm');
  if (!form) return;

  const alertBox = document.getElementById('contactAlertBox');
  const submitBtn = document.getElementById('contactSubmitBtn');
  const submitLabel = document.getElementById('contactSubmitLabel');
  const clearBtn = document.getElementById('contactClearBtn');
  const categorySelect = document.getElementById('productCategory');
  const productSelect = document.getElementById('productSlug');
  const renderedAtInput = document.getElementById('_renderedAt');
  const catalogDataEl = document.getElementById('venoxCatalogData');

  let catalogData = { categories: [], products: [] };
  if (catalogDataEl && catalogDataEl.textContent) {
    try {
      catalogData = JSON.parse(catalogDataEl.textContent);
    } catch (e) {
      catalogData = { categories: [], products: [] };
    }
  }

  let isSubmitting = false;

  function showAlert(type, htmlContent) {
    if (!alertBox) return;
    alertBox.className = `contact-alert contact-alert--${type}`;
    alertBox.innerHTML = htmlContent;
    alertBox.removeAttribute('hidden');
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function escapeText(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function syncProductDropdown(selectedCategorySlug, preserveProductSlug) {
    if (!productSelect) return;
    const products = Array.isArray(catalogData.products) ? catalogData.products : [];
    const filtered = selectedCategorySlug
      ? products.filter((p) => p.categorySlug === selectedCategorySlug)
      : products;

    productSelect.innerHTML = '';
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'Product Name (Optional)';
    productSelect.appendChild(defaultOpt);

    filtered.forEach((prod) => {
      const opt = document.createElement('option');
      opt.value = prod.slug;
      opt.textContent = prod.name;
      if (preserveProductSlug && prod.slug === preserveProductSlug) {
        opt.selected = true;
      }
      productSelect.appendChild(opt);
    });
  }

  if (categorySelect && productSelect) {
    categorySelect.addEventListener('change', () => {
      syncProductDropdown(categorySelect.value, '');
    });

    productSelect.addEventListener('change', () => {
      const chosenSlug = productSelect.value;
      if (!chosenSlug || !Array.isArray(catalogData.products)) return;
      const match = catalogData.products.find((p) => p.slug === chosenSlug);
      if (match && match.categorySlug && categorySelect.value !== match.categorySlug) {
        categorySelect.value = match.categorySlug;
        syncProductDropdown(match.categorySlug, match.slug);
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      form.reset();
      if (categorySelect) categorySelect.value = '';
      syncProductDropdown('', '');
      const countrySelect = document.getElementById('country');
      if (countrySelect) countrySelect.value = '';
      const qtyInput = document.getElementById('requiredQuantity');
      if (qtyInput) qtyInput.value = '';
      const portInput = document.getElementById('deliveryPort');
      if (portInput) portInput.value = '';
      const msgInput = document.getElementById('message');
      if (msgInput) msgInput.value = '';
      if (alertBox) {
        alertBox.setAttribute('hidden', 'hidden');
        alertBox.innerHTML = '';
      }
      if (renderedAtInput) {
        renderedAtInput.value = String(Date.now());
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    isSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;
    if (submitLabel) submitLabel.textContent = 'Sending...';

    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-CSRF-Token': payload._csrf || ''
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        if (Array.isArray(data.errors) && data.errors.length > 0) {
          const items = data.errors.map((err) => `<li>${escapeText(err)}</li>`).join('');
          showAlert('error', `<ul>${items}</ul>`);
        } else {
          showAlert('error', `<p class="alert-main-text">${escapeText(data.message || 'Unable to submit your inquiry. Please check your details.')}</p>`);
        }
        return;
      }

      const refHtml = data.inquiryRef
        ? `<p class="alert-ref-text">Inquiry Reference: <strong>${escapeText(data.inquiryRef)}</strong></p>`
        : '';

      showAlert(
        'success',
        `<p class="alert-main-text">${escapeText(data.message)}</p>${refHtml}`
      );

      form.reset();
      if (categorySelect) categorySelect.value = '';
      syncProductDropdown('', '');
      if (renderedAtInput) {
        renderedAtInput.value = String(Date.now());
      }
    } catch (err) {
      showAlert(
        'error',
        '<p class="alert-main-text">Network issue while sending your inquiry. Please try again or email info@venoxexim.com.</p>'
      );
    } finally {
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
      if (submitLabel) submitLabel.textContent = 'Submit Inquiry';
    }
  });
})();
