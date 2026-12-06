const crypto = require('crypto');
const { validationResult } = require('express-validator');
const Inquiry = require('../models/Inquiry');
const { isDatabaseReady } = require('../config/database');
const { sendInquiryNotification } = require('../config/mail');
const { getSiteSettings } = require('../utils/defaultSettings');
const { resolveContactAssets, COUNTRIES } = require('../utils/contactAssets');
const { resolveVerifiedProduct } = require('../utils/catalogLookup');

function hashValue(input) {
  return crypto.createHash('sha256').update(String(input || '')).digest('hex');
}

function generateInquiryRef() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `VX-${y}${m}${d}-${rand}`;
}

function normalizeInquiryType(rawType, verifiedProduct) {
  const clean = String(rawType || '').toLowerCase().trim();
  if (clean === 'global-partnership' || clean === 'global partnership inquiry') {
    return 'Global Partnership Inquiry';
  }
  if (verifiedProduct || clean === 'product' || clean === 'product inquiry') {
    return 'Product Inquiry';
  }
  return 'General Inquiry';
}

function buildSubmissionHash(payload) {
  const normalized = [
    payload.email.toLowerCase().trim(),
    payload.fullName.toLowerCase().trim(),
    payload.inquiryType.toLowerCase().trim(),
    payload.productSlug.toLowerCase().trim(),
    payload.message.toLowerCase().trim()
  ].join('|');
  return hashValue(normalized);
}

/**
 * Handles Contact Us & B2B Buyer Inquiry submissions (POST /api/inquiries & POST /contact-us).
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

    // 2. Minimum interaction window against automated bots
    if (req.body._renderedAt) {
      const elapsed = Date.now() - Number(req.body._renderedAt);
      if (Number.isFinite(elapsed) && elapsed < 1200) {
        if (wantsJson) {
          return res.status(429).json({
            success: false,
            message: 'Please review your inquiry details before submitting.'
          });
        }
      }
    }

    // 3. Validate product & inquiry context on the server
    const verifiedProduct = await resolveVerifiedProduct(req.body.productSlug || req.body.product);
    const inquiryType = normalizeInquiryType(req.body.inquiryType, verifiedProduct);
    const inquirySource = String(req.body.inquirySource || 'contact-page').trim().slice(0, 80) || 'contact-page';

    const formData = {
      fullName: String(req.body.fullName || '').trim(),
      phoneWhatsapp: String(req.body.phoneWhatsapp || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      country: String(req.body.country || '').trim(),
      message: String(req.body.message || '').trim(),
      companyName: String(req.body.companyName || '').trim(),
      requiredQuantity: String(req.body.requiredQuantity || '').trim(),
      deliveryPort: String(req.body.deliveryPort || '').trim(),
      inquiryType,
      productSlug: verifiedProduct ? verifiedProduct.slug : '',
      product: verifiedProduct ? verifiedProduct.name : '',
      productCategory: verifiedProduct ? verifiedProduct.categoryName : '',
      inquirySource
    };

    // 4. Server-side validation errors
    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      const mapped = validation.array().map((e) => ({ field: e.path, msg: e.msg }));
      const errors = mapped.map((m) => m.msg);
      if (wantsJson) {
        return res.status(422).json({ success: false, errors, fieldErrors: mapped, message: errors[0] });
      }
      return renderContactError(res, 422, formData, errors);
    }

    if (!isDatabaseReady()) {
      const dbErr =
        'Our online inquiry system is temporarily unable to store requests. Please contact us directly at info@venoxexim.com or +91 96647 81530.';
      if (wantsJson) {
        return res.status(503).json({ success: false, message: dbErr });
      }
      return renderContactError(res, 503, formData, [dbErr]);
    }

    // 5. Duplicate submission prevention (10-minute window)
    const submissionHash = buildSubmissionHash(formData);
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const duplicate = await Inquiry.findOne({
      submissionHash,
      createdAt: { $gte: tenMinutesAgo }
    }).lean();

    if (duplicate) {
      const dupMsg = `A matching inquiry (${duplicate.inquiryRef}) was already received recently. Our export team will connect with you shortly.`;
      if (wantsJson) {
        return res.status(409).json({ success: false, message: dupMsg });
      }
      return renderContactError(res, 409, formData, [dupMsg]);
    }

    // 6. Save inquiry securely in MongoDB
    const inquiryRef = generateInquiryRef();
    const ipHash = hashValue(req.ip || req.headers['x-forwarded-for'] || 'unknown');
    const inquiry = await Inquiry.create({
      ...formData,
      inquiryRef,
      submissionHash,
      ipHash,
      status: 'New',
      emailStatus: 'Pending'
    });

    // 7. Dispatch email via Nodemailer (retain inquiry if SMTP fails)
    let emailStatus = 'Pending';
    try {
      const mailResult = await sendInquiryNotification(inquiry);
      inquiry.emailLastAttemptAt = new Date();
      if (mailResult.sent) {
        inquiry.emailSent = true;
        inquiry.emailStatus = 'Sent';
        inquiry.emailError = '';
        emailStatus = 'Sent';
      } else {
        inquiry.emailSent = false;
        inquiry.emailStatus = 'Failed';
        inquiry.emailError = mailResult.reason || 'SMTP not configured';
        emailStatus = 'Failed';
      }
      await inquiry.save();
    } catch (mailError) {
      console.error('[Mail] Failed to send inquiry email:', mailError.message);
      inquiry.emailLastAttemptAt = new Date();
      inquiry.emailSent = false;
      inquiry.emailStatus = 'Failed';
      inquiry.emailError = String(mailError.message || 'SMTP dispatch error').slice(0, 350);
      await inquiry.save();
      emailStatus = 'Failed';
    }

    const confirmationText =
      'Thank you for contacting VENOX EXIM. Your inquiry has been received successfully. Our team will connect with you shortly.';

    if (wantsJson) {
      return res.status(201).json({
        success: true,
        message: confirmationText,
        inquiryRef: inquiry.inquiryRef,
        emailDispatched: emailStatus === 'Sent'
      });
    }

    const settings = await getSiteSettings();
    const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
    return res.status(201).render('pages/contact', {
      title: 'Contact Us | VENOX EXIM – Agricultural Export & Global Business Inquiries',
      metaDescription:
        'Contact VENOX EXIM, an Indian agricultural export company based in Surat, Gujarat, for product inquiries, international trade, distribution partnerships and global business opportunities.',
      canonicalUrl: `${baseUrl}/contact-us`,
      ogImage: `${baseUrl}/images/contact/contact-hero-landscape.jpg`,
      baseUrl,
      settings,
      activePage: 'contact',
      isHomepage: false,
      pageStylesheets: ['/css/contact.css'],
      footerVariant: 'editorial-green',
      footerBottomTagline: "From India's Farms to the World.",
      contactAssets: resolveContactAssets(),
      countries: COUNTRIES,
      inquiryContext: {
        inquiryType: 'General Inquiry',
        productSlug: '',
        productName: '',
        productCategory: '',
        inquirySource: 'contact-page'
      },
      formData: {
        fullName: '',
        phoneWhatsapp: '',
        email: '',
        country: '',
        message: ''
      },
      errors: [],
      successMessage: confirmationText,
      successRef: inquiry.inquiryRef
    });
  } catch (err) {
    next(err);
  }
};

async function renderContactError(res, statusCode, formData, errors) {
  const settings = await getSiteSettings();
  const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
  return res.status(statusCode).render('pages/contact', {
    title: 'Contact Us | VENOX EXIM – Agricultural Export & Global Business Inquiries',
    metaDescription:
      'Contact VENOX EXIM, an Indian agricultural export company based in Surat, Gujarat, for product inquiries, international trade, distribution partnerships and global business opportunities.',
    canonicalUrl: `${baseUrl}/contact-us`,
    ogImage: `${baseUrl}/images/contact/contact-hero-landscape.jpg`,
    baseUrl,
    settings,
    activePage: 'contact',
    isHomepage: false,
    pageStylesheets: ['/css/contact.css'],
    footerVariant: 'editorial-green',
    footerBottomTagline: "From India's Farms to the World.",
    contactAssets: resolveContactAssets(),
    countries: COUNTRIES,
    inquiryContext: {
      inquiryType: formData.inquiryType,
      productSlug: formData.productSlug,
      productName: formData.product,
      productCategory: formData.productCategory,
      inquirySource: formData.inquirySource
    },
    formData,
    errors,
    successMessage: null,
    successRef: null
  });
}
