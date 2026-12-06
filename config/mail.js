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
 * Sends a structured B2B buyer inquiry notification to the configured receiver email.
 */
async function sendInquiryNotification(inquiry) {
  const transporter = createMailTransporter();
  const receiver = process.env.INQUIRY_RECEIVER || 'info@venoxexim.com';

  if (!transporter) {
    console.warn('[Mail] SMTP not configured. Inquiry saved in database without email dispatch.');
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const submittedAt = new Date(inquiry.createdAt || Date.now()).toUTCString();

  const html = `
    <div style="font-family: Arial, sans-serif; color: #24170F; max-width: 640px; margin: 0 auto; border: 1px solid #E5DFD0; background: #FDFCF8;">
      <div style="background: #3D481E; color: #FDFCF8; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px; letter-spacing: 0.5px;">VENOX EXIM — New B2B Export Inquiry</h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #E5DFD0;">Received: ${escapeHtml(submittedAt)}</p>
      </div>
      <div style="padding: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; font-weight: bold; width: 180px;">Full Name:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.fullName)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Company Name:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.companyName)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Email Address:</td><td style="padding: 8px 0;"><a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a></td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Country:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.country)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Phone / WhatsApp:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.phoneWhatsapp)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Required Product:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.product)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Required Quantity:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.requiredQuantity)}</td></tr>
          <tr><td style="padding: 8px 0; font-weight: bold;">Delivery Port:</td><td style="padding: 8px 0;">${escapeHtml(inquiry.deliveryPort)}</td></tr>
        </table>
        <div style="margin-top: 16px; padding: 14px; background: #F7F4EC; border-left: 3px solid #546718;">
          <strong style="display: block; margin-bottom: 6px;">Buyer Message:</strong>
          <p style="margin: 0; white-space: pre-line;">${escapeHtml(inquiry.message)}</p>
        </div>
      </div>
    </div>
  `;

  const info = await transporter.sendMail({
    from: `"VENOX EXIM Website" <${process.env.SMTP_USER}>`,
    to: receiver,
    replyTo: inquiry.email,
    subject: `New Export Inquiry: ${inquiry.product} — ${inquiry.companyName} (${inquiry.country})`,
    html
  });

  return { sent: true, messageId: info.messageId };
}

module.exports = {
  createMailTransporter,
  sendInquiryNotification
};
