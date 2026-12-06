const express = require('express');
const router = express.Router();
const pageController = require('../controllers/pageController');

router.get('/', pageController.getHome);
router.get('/about-us', pageController.getAbout);
router.get('/why-choose-us', pageController.getWhyChooseUs);
router.get('/global-partnership', pageController.getGlobalPartnership);
router.get('/contact-us', pageController.getContact);
router.get('/privacy-policy', pageController.getPrivacyPolicy);
router.get('/sitemap.xml', pageController.getSitemapXml);
router.get('/robots.txt', pageController.getRobotsTxt);

module.exports = router;
