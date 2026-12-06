const crypto = require('crypto');
const { validationResult } = require('express-validator');
const Inquiry = require('../models/Inquiry');
const { isDatabaseReady } = require('../config/database');
const { sendInquiryNotification } = require('../config/mail');
const { getSiteSettings } = require('../utils/defaultSettings');

function hashValue(input) {
  return crypto.createHash('sha256').update(String(input || '')).digest('hex');
}

function buildSubmissionHash(payload) {
  const normalized = [
    payload.email.toLowerCase().trim(),
    payload.companyName.toLowerCase().trim(),
    payload.product.toLowerCase().trim(),
    payload.requiredQuantity.toLowerCase().trim(),
    payload.deliveryPort.toLowerCase().trim()
  ].join('|');
  return hashValue(normalized);
}

/**
 * Handles B2B Buyer Inquiry submissions from both form POST and JSON API.
 */
exports.submitInquiry = async (req, res, next) => {
  const wantsJson =
    req.originalUrl.startsWith('/api/') ||
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json'));

  try {
    // 1. Honeypot spam protection
    if (req.body.website_url && String(req.body.website_url).trim().length > 0) {
      if (wantsJson) {
        return res.status(400).json({ success: false, message: 'Invalid form submission detected.' });
      }
      return res.status(400).redirect('/contact-us');
    }

    // 2. Minimum form interaction check (optional timestamp field)
    if (req.body._renderedAt) {
      const elapsed = Date.now() - Number(req.body._renderedAt);
      if (Number.isFinite(elapsed) && elapsed < 1500) {
        if (wantsJson) {
          return res.status(429).json({
            success: false,
            message: 'Submission was too fast. Please review your inquiry details and try again.'
          });
        }
      }
    }

    const formData = {
      fullName: String(req.body.fullName || '').trim(),
      companyName: String(req.body.companyName || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      country: String(req.body.country || '').trim(),
      phoneWhatsapp: String(req.body.phoneWhatsapp || '').trim(),
      product: String(req.body.product || '').trim(),
      requiredQuantity: String(req.body.requiredQuantity || '').trim(),
      deliveryPort: String(req.body.deliveryPort || '').trim(),
      message: String(req.body.message || '').trim()
    };

    // 3. Validation errors
    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      const errors = validation.array().map((e) => e.msg);
      if (wantsJson) {
        return res.status(422).json({ success: false, errors, message: errors[0] });
      }
      const settings = await getSiteSettings();
      const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
      return res.status(422).render('pages/contact', {
        title: settings.seo.contactTitle,
        metaDescription: settings.seo.contactDescription,
        canonicalUrl: `${baseUrl}/contact-us`,
        ogImage: `${baseUrl}/images/hero-spices.jpg`,
        baseUrl,
        settings,
        activePage: 'contact',
        isHomepage: false,
        prefilledProduct: formData.product,
        formData,
        errors,
        successMessage: null
      });
    }

    if (!isDatabaseReady()) {
      const dbErr = 'Inquiry storage is temporarily unavailable because the database is not connected. Please contact us directly at info@venoxexim.com or +91 96647 81530.';
      if (wantsJson) {
        return res.status(503).json({ success: false, message: dbErr });
      }
      const settings = await getSiteSettings();
      const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
      return res.status(503).render('pages/contact', {
        title: settings.seo.contactTitle,
        metaDescription: settings.seo.contactDescription,
        canonicalUrl: `${baseUrl}/contact-us`,
        ogImage: `${baseUrl}/images/hero-spices.jpg`,
        baseUrl,
        settings,
        activePage: 'contact',
        isHomepage: false,
        prefilledProduct: formData.product,
        formData,
        errors: [dbErr],
        successMessage: null
      });
    }

    // 4. Duplicate submission prevention (10-minute window)
    const submissionHash = buildSubmissionHash(formData);
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const duplicate = await Inquiry.findOne({
      submissionHash,
      createdAt: { $gte: tenMinutesAgo }
    }).lean();

    if (duplicate) {
      const dupMsg = 'A matching inquiry was already submitted recently. Our export team has received your request.';
      if (wantsJson) {
        return res.status(409).json({ success: false, message: dupMsg });
      }
      const settings = await getSiteSettings();
      const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
      return res.status(409).render('pages/contact', {
        title: settings.seo.contactTitle,
        metaDescription: settings.seo.contactDescription,
        canonicalUrl: `${baseUrl}/contact-us`,
        ogImage: `${baseUrl}/images/hero-spices.jpg`,
        baseUrl,
        settings,
        activePage: 'contact',
        isHomepage: false,
        prefilledProduct: formData.product,
        formData,
        errors: [dupMsg],
        successMessage: null
      });
    }

    // 5. Save inquiry to MongoDB
    const ipHash = hashValue(req.ip || req.headers['x-forwarded-for'] || 'unknown');
    const inquiry = await Inquiry.create({
      ...formData,
      submissionHash,
      ipHash,
      status: 'New'
    });

    // 6. Send email via Nodemailer
    let emailResult = { sent: false };
    try {
      emailResult = await sendInquiryNotification(inquiry);
      if (emailResult.sent) {
        inquiry.emailSent = true;
        await inquiry.save();
      }
    } catch (mailError) {
      console.error('[Mail] Failed to send inquiry email:', mailError.message);
    }

    const confirmationText =
      'Thank you for your inquiry. Your export request has been recorded and our team at VENOX EXIM will respond shortly.';

    if (wantsJson) {
      return res.status(201).json({
        success: true,
        message: confirmationText,
        inquiryId: inquiry._id,
        emailDispatched: Boolean(emailResult.sent)
      });
    }

    const settings = await getSiteSettings();
    const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
    return res.status(201).render('pages/contact', {
      title: settings.seo.contactTitle,
      metaDescription: settings.seo.contactDescription,
      canonicalUrl: `${baseUrl}/contact-us`,
      ogImage: `${baseUrl}/images/hero-spices.jpg`,
      baseUrl,
      settings,
      activePage: 'contact',
      isHomepage: false,
      prefilledProduct: '',
      formData: {
        fullName: '',
        companyName: '',
        email: '',
        country: '',
        phoneWhatsapp: '',
        product: '',
        requiredQuantity: '',
        deliveryPort: '',
        message: ''
      },
      errors: [],
      successMessage: confirmationText
    });
  } catch (err) {
    next(err);
  }
};
