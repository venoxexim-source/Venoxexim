const Category = require('../models/Category');
const Product = require('../models/Product');
const { isDatabaseReady } = require('../config/database');
const { getSiteSettings } = require('../utils/defaultSettings');
const { CATEGORY_SLUG_ALIASES } = require('../utils/catalogLookup');

const PRODUCTS_PER_PAGE = 10;

async function fetchCategoryCatalogFromMySQL(categorySlug, pageNumber, sort = 'order') {
  const page = Math.max(1, Number.parseInt(pageNumber, 10) || 1);

  if (!isDatabaseReady()) {
    return { dbReady: false, notFound: false, categories: [], activeCategory: null, products: [], pagination: { currentPage: 1, totalPages: 1, totalProducts: 0, perPage: PRODUCTS_PER_PAGE } };
  }

  const categories = await Category.findAll();

  if (!categorySlug) {
    return {
      dbReady: true,
      notFound: false,
      categories,
      activeCategory: null,
      products: [],
      pagination: { currentPage: 1, totalPages: 1, totalProducts: categories.length, perPage: PRODUCTS_PER_PAGE }
    };
  }

  const activeCategory = categories.find((c) => c.slug === categorySlug) || (await Category.findBySlug(categorySlug));
  if (!activeCategory) {
    return { dbReady: true, notFound: true, categories };
  }

  const totalProducts = await Product.countByCategory({ categoryId: activeCategory.id });
  const totalPages = Math.max(1, Math.ceil(totalProducts / PRODUCTS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * PRODUCTS_PER_PAGE;

  const products = await Product.findByCategory({
    categoryId: activeCategory.id,
    limit: PRODUCTS_PER_PAGE,
    offset,
    sort
  });

  return {
    dbReady: true,
    notFound: false,
    categories,
    activeCategory,
    products,
    pagination: {
      currentPage,
      totalPages,
      totalProducts,
      perPage: PRODUCTS_PER_PAGE
    }
  };
}

exports.getProductsPage = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
    const catalog = await fetchCategoryCatalogFromMySQL(null, req.query.page);

    res.render('pages/products', {
      title: 'Our Products | VENOX EXIM – Indian Agricultural Export Categories',
      metaDescription: settings.seo.productsDescription,
      canonicalUrl: `${baseUrl}/products`,
      ogImage: `${baseUrl}/images/categories/spices.webp`,
      baseUrl,
      settings,
      activePage: 'products',
      isHomepage: false,
      pageStylesheets: ['/css/products.css'],
      footerVariant: 'editorial-green',
      footerBottomTagline: "From India's Farms to the World.",
      ...catalog
    });
  } catch (err) {
    next(err);
  }
};

exports.getCategoryPage = async (req, res, next) => {
  try {
    const rawSlug = String(req.params.category || '').toLowerCase().trim();
    if (CATEGORY_SLUG_ALIASES[rawSlug]) {
      const target = CATEGORY_SLUG_ALIASES[rawSlug];
      const pageQuery = req.query.page ? `?page=${encodeURIComponent(req.query.page)}` : '';
      return res.redirect(301, `/products/${target}${pageQuery}`);
    }

    const settings = await getSiteSettings();
    const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
    const sort = String(req.query.sort || 'order').trim();
    const catalog = await fetchCategoryCatalogFromMySQL(rawSlug, req.query.page, sort);

    if (!catalog.dbReady) {
      return res.status(503).render('pages/error', {
        title: 'Database Unavailable | VENOX EXIM',
        metaDescription: 'Product catalogue is temporarily unavailable while connecting to MySQL.',
        statusCode: 503,
        heading: 'Product Catalogue Temporarily Unavailable',
        message: 'Our product database is currently offline. Please check MySQL connection settings or contact info@venoxexim.com.',
        activePage: 'products'
      });
    }

    if (catalog.notFound) {
      return res.status(404).render('pages/error', {
        title: 'Category Not Found | VENOX EXIM',
        metaDescription: 'Requested agricultural export category was not found.',
        statusCode: 404,
        heading: 'Product Category Not Found',
        message: 'The agricultural category you requested does not exist or is currently inactive. Please browse our export categories.',
        activePage: 'products'
      });
    }

    res.render('pages/category', {
      title: `${catalog.activeCategory.name} Export | VENOX EXIM`,
      metaDescription: catalog.activeCategory.description || settings.seo.productsDescription,
      canonicalUrl: `${baseUrl}/products/${catalog.activeCategory.slug}`,
      ogImage: `${baseUrl}${catalog.activeCategory.image_path || '/images/categories/spices.webp'}`,
      baseUrl,
      settings,
      activePage: 'products',
      isHomepage: false,
      pageStylesheets: ['/css/products.css'],
      footerVariant: 'editorial-green',
      footerBottomTagline: "From India's Farms to the World.",
      ...catalog
    });
  } catch (err) {
    next(err);
  }
};

exports.apiListCategories = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({
        success: false,
        message: 'MySQL database is not connected.'
      });
    }

    const categories = await Category.findAll();
    return res.json({
      success: true,
      count: categories.length,
      categories
    });
  } catch (err) {
    next(err);
  }
};

exports.apiListCategoryProducts = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({
        success: false,
        message: 'MySQL database is not connected.'
      });
    }

    const rawSlug = String(req.params.slug || '').toLowerCase().trim();
    const resolvedSlug = CATEGORY_SLUG_ALIASES[rawSlug] || rawSlug;
    const sort = String(req.query.sort || 'order').trim();
    const catalog = await fetchCategoryCatalogFromMySQL(resolvedSlug, req.query.page, sort);

    if (catalog.notFound || !catalog.activeCategory) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.'
      });
    }

    return res.json({
      success: true,
      category: catalog.activeCategory,
      products: catalog.products,
      pagination: catalog.pagination
    });
  } catch (err) {
    next(err);
  }
};

exports.apiListProducts = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({
        success: false,
        message: 'MySQL database is not connected.'
      });
    }

    const rawSlug = req.query.category ? String(req.query.category).toLowerCase().trim() : null;
    const resolvedSlug = rawSlug && CATEGORY_SLUG_ALIASES[rawSlug] ? CATEGORY_SLUG_ALIASES[rawSlug] : rawSlug;
    const sort = String(req.query.sort || 'order').trim();

    if (resolvedSlug) {
      const catalog = await fetchCategoryCatalogFromMySQL(resolvedSlug, req.query.page, sort);
      if (catalog.notFound) {
        return res.status(404).json({ success: false, message: 'Category not found.' });
      }
      return res.json({
        success: true,
        categories: catalog.categories,
        activeCategory: catalog.activeCategory,
        products: catalog.products,
        pagination: catalog.pagination
      });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const [categories, allProducts] = await Promise.all([
      Category.findAll(),
      Product.findAll({ includeInactive: false, activeOnlyCategories: true })
    ]);
    const totalProducts = allProducts.length;
    const totalPages = Math.max(1, Math.ceil(totalProducts / PRODUCTS_PER_PAGE));
    const currentPage = Math.min(page, totalPages);
    const offset = (currentPage - 1) * PRODUCTS_PER_PAGE;
    const products = allProducts.slice(offset, offset + PRODUCTS_PER_PAGE);

    return res.json({
      success: true,
      categories,
      activeCategory: null,
      products,
      pagination: {
        currentPage,
        totalPages,
        totalProducts,
        perPage: PRODUCTS_PER_PAGE
      }
    });
  } catch (err) {
    next(err);
  }
};
