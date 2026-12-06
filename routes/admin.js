const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireAdmin, redirectIfAuthenticated } = require('../middleware/auth');
const { verifyCsrfToken } = require('../middleware/csrf');
const { productValidationRules, categoryValidationRules } = require('../middleware/validation');
const { uploadProductImage } = require('../utils/upload');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many login attempts. Please wait 15 minutes before trying again.'
});

router.get('/admin/login', redirectIfAuthenticated, adminController.getLogin);
router.post('/admin/login', loginLimiter, verifyCsrfToken, adminController.postLogin);
router.post('/admin/logout', requireAdmin, verifyCsrfToken, adminController.postLogout);

router.get('/admin', requireAdmin, adminController.getDashboard);

router.get('/admin/products', requireAdmin, adminController.getProducts);
router.post(
  '/admin/products',
  requireAdmin,
  uploadProductImage.single('imageFile'),
  verifyCsrfToken,
  productValidationRules,
  adminController.createProduct
);
router.post(
  '/admin/products/:id/update',
  requireAdmin,
  uploadProductImage.single('imageFile'),
  verifyCsrfToken,
  productValidationRules,
  adminController.updateProduct
);
router.post('/admin/products/:id/delete', requireAdmin, verifyCsrfToken, adminController.deleteProduct);

router.get('/admin/categories', requireAdmin, adminController.getCategories);
router.post('/admin/categories', requireAdmin, verifyCsrfToken, categoryValidationRules, adminController.createCategory);
router.post('/admin/categories/:id/delete', requireAdmin, verifyCsrfToken, adminController.deleteCategory);

router.get('/admin/inquiries', requireAdmin, adminController.getInquiries);
router.get('/admin/inquiries/export', requireAdmin, adminController.exportInquiriesCsv);
router.post('/admin/inquiries/:id/status', requireAdmin, verifyCsrfToken, adminController.updateInquiryStatus);
router.post('/admin/inquiries/:id/retry-email', requireAdmin, verifyCsrfToken, adminController.retryInquiryEmail);

router.get('/admin/settings', requireAdmin, adminController.getSettings);
router.post('/admin/settings', requireAdmin, verifyCsrfToken, adminController.updateSettings);

module.exports = router;
