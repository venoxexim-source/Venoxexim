(() => {
  'use strict';

  const form = document.getElementById('contactInquiryForm');
  if (!form) return;

  const alertBox = document.getElementById('contactAlertBox');
  const submitBtn = document.getElementById('contactSubmitBtn');
  const submitLabel = document.getElementById('contactSubmitLabel');
  const renderedAtInput = document.getElementById('_renderedAt');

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
      if (submitLabel) submitLabel.textContent = 'Submit Now';
    }
  });
})();
