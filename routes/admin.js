const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireAdmin, redirectIfAuthenticated } = require('../middleware/auth');
const { verifyCsrfToken } = require('../middleware/csrf');
const { productValidationRules, categoryValidationRules } = require('../middleware/validation');
const { uploadProductImage, uploadCategoryImage, uploadBannerImage } = require('../utils/upload');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many login attempts. Please wait 15 minutes before trying again.'
});

// Admin Authentication (HTML & JSON)
router.get('/admin/login', redirectIfAuthenticated, adminController.getLogin);
router.post('/admin/login', loginLimiter, verifyCsrfToken, adminController.postLogin);
router.post('/admin/logout', requireAdmin, verifyCsrfToken, adminController.postLogout);

// Admin Dashboard & HTML Management Panels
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
router.post(
  '/admin/categories',
  requireAdmin,
  uploadCategoryImage.single('imageFile'),
  verifyCsrfToken,
  categoryValidationRules,
  adminController.createCategory
);
router.post(
  '/admin/categories/:id/update',
  requireAdmin,
  uploadCategoryImage.single('imageFile'),
  verifyCsrfToken,
  categoryValidationRules,
  adminController.updateCategory
);
router.post('/admin/categories/:id/delete', requireAdmin, verifyCsrfToken, adminController.deleteCategory);

router.get('/admin/inquiries', requireAdmin, adminController.getInquiries);
router.get('/admin/inquiries/export', requireAdmin, adminController.exportInquiriesCsv);
router.post('/admin/inquiries/:id/status', requireAdmin, verifyCsrfToken, adminController.updateInquiryStatus);
router.post('/admin/inquiries/:id/retry-email', requireAdmin, verifyCsrfToken, adminController.retryInquiryEmail);

router.get('/admin/settings', requireAdmin, adminController.getSettings);
router.post(
  '/admin/settings',
  requireAdmin,
  uploadBannerImage.single('heroBannerFile'),
  verifyCsrfToken,
  adminController.updateSettings
);

router.get('/admin/profile', requireAdmin, adminController.getProfile);
router.post('/admin/profile/update', requireAdmin, verifyCsrfToken, adminController.updateProfile);
router.post('/admin/profile/password', requireAdmin, verifyCsrfToken, adminController.changePassword);
router.post('/admin/profile/users', requireAdmin, verifyCsrfToken, adminController.createAdminUser);
router.post('/admin/profile/users/:id/toggle', requireAdmin, verifyCsrfToken, adminController.toggleAdminUser);
router.post('/admin/profile/users/:id/delete', requireAdmin, verifyCsrfToken, adminController.deleteAdminUser);

// Authenticated Admin JSON REST API Endpoints (MySQL CRUD + Activation Toggle)
router.get('/api/admin/categories', requireAdmin, adminController.apiAdminListCategories);
router.post(
  '/api/admin/categories',
  requireAdmin,
  uploadCategoryImage.single('imageFile'),
  verifyCsrfToken,
  categoryValidationRules,
  adminController.apiAdminCreateCategory
);
router.put(
  '/api/admin/categories/:id',
  requireAdmin,
  uploadCategoryImage.single('imageFile'),
  verifyCsrfToken,
  adminController.apiAdminUpdateCategory
);
router.patch('/api/admin/categories/:id/toggle', requireAdmin, verifyCsrfToken, adminController.apiAdminToggleCategory);
router.delete('/api/admin/categories/:id', requireAdmin, verifyCsrfToken, adminController.apiAdminDeleteCategory);

router.get('/api/admin/products', requireAdmin, adminController.apiAdminListProducts);
router.post(
  '/api/admin/products',
  requireAdmin,
  uploadProductImage.single('imageFile'),
  verifyCsrfToken,
  productValidationRules,
  adminController.apiAdminCreateProduct
);
router.put(
  '/api/admin/products/:id',
  requireAdmin,
  uploadProductImage.single('imageFile'),
  verifyCsrfToken,
  adminController.apiAdminUpdateProduct
);
router.patch('/api/admin/products/:id/toggle', requireAdmin, verifyCsrfToken, adminController.apiAdminToggleProduct);
router.delete('/api/admin/products/:id', requireAdmin, verifyCsrfToken, adminController.apiAdminDeleteProduct);

module.exports = router;
