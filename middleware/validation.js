const { body } = require('express-validator');

/**
 * Recursively removes MongoDB operator keys ($...) and prototype pollution keys.
 */
function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    clean[key] = sanitizeObject(value);
  }
  return clean;
}

function mongoInjectionGuard(req, res, next) {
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

const inquiryValidationRules = [
  body('fullName')
    .trim()
    .notEmpty().withMessage('Full Name is required.')
    .isLength({ min: 2, max: 120 }).withMessage('Full Name must be between 2 and 120 characters.'),
  body('companyName')
    .trim()
    .notEmpty().withMessage('Company Name is required.')
    .isLength({ min: 2, max: 160 }).withMessage('Company Name must be between 2 and 160 characters.'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email Address is required.')
    .isEmail().withMessage('Please enter a valid business email address.')
    .normalizeEmail(),
  body('country')
    .trim()
    .notEmpty().withMessage('Country is required.')
    .isLength({ min: 2, max: 100 }).withMessage('Please enter a valid country name.'),
  body('phoneWhatsapp')
    .trim()
    .notEmpty().withMessage('Phone / WhatsApp Number is required.')
    .isLength({ min: 6, max: 40 }).withMessage('Please enter a valid Phone / WhatsApp number with country code.')
    .matches(/^[+0-9\s\-().]+$/).withMessage('Phone / WhatsApp number contains invalid characters.'),
  body('product')
    .trim()
    .notEmpty().withMessage('Required Product is required.')
    .isLength({ min: 2, max: 140 }).withMessage('Product name must be between 2 and 140 characters.'),
  body('requiredQuantity')
    .trim()
    .notEmpty().withMessage('Required Quantity is required.')
    .isLength({ min: 1, max: 100 }).withMessage('Please specify the required quantity (e.g., 1 x 20ft FCL or 5 MT).'),
  body('deliveryPort')
    .trim()
    .notEmpty().withMessage('Delivery Port is required.')
    .isLength({ min: 2, max: 140 }).withMessage('Please specify the destination delivery port.'),
  body('message')
    .trim()
    .notEmpty().withMessage('Message is required.')
    .isLength({ min: 10, max: 2500 }).withMessage('Please provide inquiry details (at least 10 characters).')
];

const productValidationRules = [
  body('name')
    .trim()
    .notEmpty().withMessage('Product name is required.')
    .isLength({ min: 2, max: 120 }).withMessage('Product name must be 2 to 120 characters.'),
  body('categoryId')
    .trim()
    .notEmpty().withMessage('Product category is required.'),
  body('altText')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 160 }).withMessage('ALT text must be 160 characters or fewer.')
];

const categoryValidationRules = [
  body('name')
    .trim()
    .notEmpty().withMessage('Category name is required.')
    .isLength({ min: 2, max: 80 }).withMessage('Category name must be 2 to 80 characters.'),
  body('description')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 400 }).withMessage('Description must be 400 characters or fewer.')
];

module.exports = {
  sanitizeObject,
  mongoInjectionGuard,
  inquiryValidationRules,
  productValidationRules,
  categoryValidationRules
};
