const { body } = require('express-validator');

/**
 * Recursively removes prototype pollution keys and unsafe control keys from objects.
 */
function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    clean[key] = sanitizeObject(value);
  }
  return clean;
}

function requestSanitizer(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }
  next();
}

/**
 * Normalizes snake_case API payload keys to camelCase equivalents before validation.
 */
function normalizeInquiryBody(req, res, next) {
  if (!req.body || typeof req.body !== 'object') return next();
  if (req.body.full_name !== undefined && req.body.fullName === undefined) {
    req.body.fullName = req.body.full_name;
  }
  if (req.body.phone_whatsapp !== undefined && req.body.phoneWhatsapp === undefined) {
    req.body.phoneWhatsapp = req.body.phone_whatsapp;
  }
  if (req.body.company_name !== undefined && req.body.companyName === undefined) {
    req.body.companyName = req.body.company_name;
  }
  if (req.body.quantity !== undefined && req.body.requiredQuantity === undefined) {
    req.body.requiredQuantity = req.body.quantity;
  }
  if (req.body.delivery_port !== undefined && req.body.deliveryPort === undefined) {
    req.body.deliveryPort = req.body.delivery_port;
  }
  if (req.body.category_id !== undefined && req.body.productCategory === undefined) {
    req.body.productCategory = req.body.category_id;
  }
  if (req.body.product_id !== undefined && req.body.productSlug === undefined) {
    req.body.productSlug = req.body.product_id;
  }
  next();
}

const inquiryValidationRules = [
  body('fullName')
    .trim()
    .notEmpty().withMessage('Your Name is required.').bail()
    .isLength({ min: 2, max: 120 }).withMessage('Name must be between 2 and 120 characters.'),
  body('phoneWhatsapp')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ min: 6, max: 40 }).withMessage('Please enter a valid international Phone / WhatsApp number.').bail()
    .matches(/^\+?[0-9\s\-().]{6,40}$/).withMessage('Phone / WhatsApp number contains invalid characters.'),
  body('email')
    .trim()
    .notEmpty().withMessage('Your Email is required.').bail()
    .isEmail().withMessage('Please enter a valid email address.')
    .normalizeEmail(),
  body('country')
    .trim()
    .notEmpty().withMessage('Please select your Country.').bail()
    .isLength({ min: 2, max: 100 }).withMessage('Please select a valid country.'),
  body('message')
    .trim()
    .notEmpty().withMessage('Please share your requirements.').bail()
    .isLength({ min: 10, max: 2500 }).withMessage('Please provide inquiry details (at least 10 characters).'),
  body('companyName').optional({ checkFalsy: true }).trim().isLength({ max: 160 }),
  body('productCategory').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('product').optional({ checkFalsy: true }).trim().isLength({ max: 140 }),
  body('productSlug').optional({ checkFalsy: true }).trim().isLength({ max: 140 }),
  body('requiredQuantity').optional({ checkFalsy: true }).trim().isLength({ max: 120 }),
  body('deliveryPort').optional({ checkFalsy: true }).trim().isLength({ max: 140 })
];

const productValidationRules = [
  body('name')
    .trim()
    .notEmpty().withMessage('Product name is required.')
    .isLength({ min: 2, max: 150 }).withMessage('Product name must be 2 to 150 characters.'),
  body('categoryId')
    .custom((val, { req }) => {
      const cid = val ?? req.body.category_id;
      return cid !== undefined && String(cid).trim().length > 0;
    })
    .withMessage('Product category is required.'),
  body('altText')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 180 }).withMessage('ALT text must be 180 characters or fewer.')
];

const categoryValidationRules = [
  body('name')
    .trim()
    .notEmpty().withMessage('Category name is required.')
    .isLength({ min: 2, max: 100 }).withMessage('Category name must be 2 to 100 characters.'),
  body('description')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 400 }).withMessage('Description must be 400 characters or fewer.')
];

module.exports = {
  sanitizeObject,
  requestSanitizer,
  normalizeInquiryBody,
  inquiryValidationRules,
  productValidationRules,
  categoryValidationRules
};
