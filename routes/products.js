const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');

router.get('/products', productController.getProductsPage);
router.get('/products/:category', productController.getCategoryPage);
router.get('/api/products', productController.apiListProducts);

module.exports = router;
