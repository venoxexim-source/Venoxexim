const crypto = require('crypto');
const { validationResult } = require('express-validator');
const Inquiry = require('../models/Inquiry');
const { isDatabaseReady } = require('../config/database');
const { sendInquiryNotification } = require('../config/mail');
const { getSiteSettings } = require('../utils/defaultSettings');
const { resolveContactAssets, COUNTRIES } = require('../utils/contactAssets');
const { resolveVerifiedProduct, resolveVerifiedCategory, getCatalogOptions } = require('../utils/catalogLookup');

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

function normalizeInquiryType(rawType, verifiedProduct, verifiedCategory) {
  const clean = String(rawType || '').toLowerCase().trim();
  if (clean === 'global-partnership' || clean === 'global partnership inquiry') {
    return 'Global Partnership Inquiry';
  }
  if (verifiedProduct || verifiedCategory || clean === 'product' || clean === 'product inquiry') {
    return 'Product Inquiry';
  }
  return 'General Inquiry';
}

function buildSubmissionHash(payload) {
  const normalized = [
    payload.email.toLowerCase().trim(),
    payload.fullName.toLowerCase().trim(),
    payload.inquiryType.toLowerCase().trim(),
    String(payload.productId || ''),
    payload.message.toLowerCase().trim()
  ].join('|');
  return hashValue(normalized);
}

/**
 * Handles Contact Us & B2B Buyer Inquiry submissions (POST /api/inquiries & POST /contact-us).
 * Saves verified inquiry rows directly into MySQL using parameterized queries.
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

    // 3. Resolve verified product and category rows from MySQL
    const [verifiedProduct, verifiedCategory] = await Promise.all([
      resolveVerifiedProduct(req.body.productSlug || req.body.product),
      resolveVerifiedCategory(req.body.productCategory)
    ]);

    const resolvedCategory = verifiedProduct
      ? { id: verifiedProduct.categoryId, slug: verifiedProduct.categorySlug, name: verifiedProduct.categoryName }
      : verifiedCategory;

    const inquiryType = normalizeInquiryType(req.body.inquiryType, verifiedProduct, resolvedCategory);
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
      categoryId: resolvedCategory ? resolvedCategory.id : null,
      productId: verifiedProduct ? verifiedProduct.id : null,
      productSlug: verifiedProduct ? verifiedProduct.slug : '',
      product: verifiedProduct ? verifiedProduct.name : '',
      productCategorySlug: resolvedCategory ? resolvedCategory.slug : '',
      productCategory: resolvedCategory ? resolvedCategory.name : '',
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
        'Our online inquiry system is temporarily unable to reach the MySQL database. Please contact us directly at info@venoxexim.com or +91 96647 81530.';
      if (wantsJson) {
        return res.status(503).json({ success: false, message: dbErr });
      }
      return renderContactError(res, 503, formData, [dbErr]);
    }

    // 5. Duplicate submission prevention (10-minute window)
    const submissionHash = buildSubmissionHash(formData);
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const duplicate = await Inquiry.findDuplicate(submissionHash, tenMinutesAgo);

    if (duplicate) {
      const dupMsg = `A matching inquiry (${duplicate.inquiryRef}) was already received recently. Our export team will connect with you shortly.`;
      if (wantsJson) {
        return res.status(409).json({ success: false, message: dupMsg });
      }
      return renderContactError(res, 409, formData, [dupMsg]);
    }

    // 6. Save inquiry securely in MySQL
    const inquiryRef = generateInquiryRef();
    const ipHash = hashValue(req.ip || req.headers['x-forwarded-for'] || 'unknown');
    const inquiry = await Inquiry.create({
      ...formData,
      inquiryRef,
      submissionHash,
      ipHash,
      status: 'New',
      emailSent: false,
      emailStatus: 'Pending'
    });

    // 7. Dispatch email via Nodemailer (retain inquiry row in MySQL if SMTP fails)
    let emailStatus = 'Pending';
    try {
      const mailResult = await sendInquiryNotification(inquiry);
      if (mailResult.sent) {
        await Inquiry.updateEmailStatus(inquiry.id, {
          emailSent: true,
          emailStatus: 'Sent',
          emailError: '',
          emailLastAttemptAt: new Date()
        });
        emailStatus = 'Sent';
      } else {
        await Inquiry.updateEmailStatus(inquiry.id, {
          emailSent: false,
          emailStatus: 'Failed',
          emailError: mailResult.reason || 'SMTP not configured',
          emailLastAttemptAt: new Date()
        });
        emailStatus = 'Failed';
      }
    } catch (mailError) {
      console.error('[Mail] Failed to send inquiry email:', mailError.message);
      await Inquiry.updateEmailStatus(inquiry.id, {
        emailSent: false,
        emailStatus: 'Failed',
        emailError: String(mailError.message || 'SMTP dispatch error').slice(0, 350),
        emailLastAttemptAt: new Date()
      });
      emailStatus = 'Failed';
    }

    const confirmationText =
      'Thank you for contacting VENOX EXIM. Your inquiry has been received successfully. Our team will connect with you shortly.';

    if (wantsJson) {
      return res.status(201).json({
        success: true,
        message: confirmationText,
        inquiryRef: inquiry.inquiryRef,
        inquiryId: inquiry.id,
        emailDispatched: emailStatus === 'Sent'
      });
    }

    const [settings, catalogOptions] = await Promise.all([getSiteSettings(), getCatalogOptions()]);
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
      catalogOptions,
      inquiryContext: {
        inquiryType: 'General Inquiry',
        productSlug: '',
        productName: '',
        productCategorySlug: '',
        productCategory: '',
        inquirySource: 'contact-page'
      },
      formData: {
        fullName: '',
        phoneWhatsapp: '',
        email: '',
        country: '',
        productCategorySlug: '',
        productCategory: '',
        productSlug: '',
        product: '',
        requiredQuantity: '',
        deliveryPort: '',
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
  const [settings, catalogOptions] = await Promise.all([getSiteSettings(), getCatalogOptions()]);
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
    catalogOptions,
    inquiryContext: {
      inquiryType: formData.inquiryType,
      productSlug: formData.productSlug,
      productName: formData.product,
      productCategorySlug: formData.productCategorySlug || '',
      productCategory: formData.productCategory,
      inquirySource: formData.inquirySource
    },
    formData,
    errors,
    successMessage: null,
    successRef: null
  });
}
