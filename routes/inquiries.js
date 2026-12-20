const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const inquiryController = require('../controllers/inquiryController');
const { verifyCsrfToken } = require('../middleware/csrf');
const { normalizeInquiryBody, inquiryValidationRules } = require('../middleware/validation');

const inquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many inquiry attempts from this network. Please wait a few minutes or contact info@venoxexim.com.'
  }
});

router.post(
  '/contact-us',
  inquiryRateLimiter,
  verifyCsrfToken,
  normalizeInquiryBody,
  inquiryValidationRules,
  inquiryController.submitInquiry
);

router.post(
  '/api/inquiries',
  inquiryRateLimiter,
  verifyCsrfToken,
  normalizeInquiryBody,
  inquiryValidationRules,
  inquiryController.submitInquiry
);

module.exports = router;
