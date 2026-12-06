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
    .notEmpty().withMessage('Your Name is required.').bail()
    .isLength({ min: 2, max: 120 }).withMessage('Name must be between 2 and 120 characters.'),
  body('phoneWhatsapp')
    .trim()
    .notEmpty().withMessage('Phone / WhatsApp Number is required.').bail()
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
  body('product').optional({ checkFalsy: true }).trim().isLength({ max: 140 }),
  body('productSlug').optional({ checkFalsy: true }).trim().isLength({ max: 140 }),
  body('requiredQuantity').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('deliveryPort').optional({ checkFalsy: true }).trim().isLength({ max: 140 })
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
