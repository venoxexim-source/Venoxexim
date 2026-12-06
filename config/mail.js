const nodemailer = require('nodemailer');

/**
 * Creates a Nodemailer transporter using environment SMTP configuration.
 * Returns null if SMTP credentials are not yet configured.
 */
function createMailTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user,
      pass
    }
  });
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sends a structured business inquiry notification to info@venoxexim.com.
 */
async function sendInquiryNotification(inquiry) {
  const transporter = createMailTransporter();
  const receiver = process.env.INQUIRY_RECEIVER || 'info@venoxexim.com';

  if (!transporter) {
    console.warn('[Mail] SMTP not configured. Inquiry retained in database with pending email notification.');
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const submittedAt = new Date(inquiry.createdAt || Date.now()).toUTCString();
  const ref = inquiry.inquiryRef || String(inquiry._id || 'PENDING');

  const html = `
    <div style="font-family: Arial, sans-serif; color: #24170F; max-width: 640px; margin: 0 auto; border: 1px solid #C8B584; background: #FDFCF8;">
      <div style="background: #284B38; color: #FDFCF8; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px; letter-spacing: 0.4px;">New Business Inquiry | VENOX EXIM</h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #E5DFD0;">
          Reference: <strong>${escapeHtml(ref)}</strong> &middot; ${escapeHtml(submittedAt)}
        </p>
      </div>
      <div style="padding: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; font-weight: bold; width: 185px;">Inquiry Reference:</td><td style="padding: 8px 0;">${escapeHtml(ref)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Inquiry Type:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.inquiryType || 'General Inquiry')}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Buyer Name:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.fullName)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Phone / WhatsApp:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.phoneWhatsapp)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Email Address:</td><td style="padding: 8px 0;"><a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a></td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Country:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.country)}</td></tr>
          ${inquiry.product ? `<tr><td style="padding: 8px 0; font-weight: bold;">Selected Product:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.product)}</td></tr>` : ''}
          ${inquiry.productCategory ? `<tr><td style="padding: 8px 0; font-weight: bold;">Product Category:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.productCategory)}</td></tr>` : ''}
          <tr><td style="padding: 8px 0; font-weight: bold;">Inquiry Source:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.inquirySource || 'contact-page')}</td></tr>
        </table>
        <div style="margin-top: 16px; padding: 14px; background: #F7F4EC; border-left: 3px solid #546718;">
          <strong style="display: block; margin-bottom: 6px;">Buyer Requirements:</strong>
          <p style="margin: 0; white-space: pre-line;">${escapeHtml(inquiry.message)}</p>
        </div>
      </div>
    </div>
  `;

  const info = await transporter.sendMail({
    from: `"VENOX EXIM Website" <${process.env.SMTP_USER}>`,
    to: receiver,
    replyTo: inquiry.email,
    subject: `New Business Inquiry | VENOX EXIM | ${ref}`,
    html
  });

  return { sent: true, messageId: info.messageId };
}

module.exports = {
  createMailTransporter,
  sendInquiryNotification
};
