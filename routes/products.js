const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');

// Dynamic MySQL B2B Pages
router.get('/products', productController.getProductsPage);
router.get('/products/:category', productController.getCategoryPage);

// Public MySQL Catalog API Endpoints
router.get('/api/categories', productController.apiListCategories);
router.get('/api/categories/:slug/products', productController.apiListCategoryProducts);
router.get('/api/products', productController.apiListProducts);

module.exports = router;
