const Category = require('../models/Category');
const Product = require('../models/Product');
const { isDatabaseReady } = require('../config/database');
const { getSiteSettings, DEFAULT_CATEGORIES, DEFAULT_PRODUCTS } = require('../utils/defaultSettings');

const PRODUCTS_PER_PAGE = 10;

async function fetchCatalogData(categorySlug, pageNumber) {
  const page = Math.max(1, Number.parseInt(pageNumber, 10) || 1);

  if (isDatabaseReady()) {
    const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean();
    let activeCategory = null;
    const filter = { isActive: true };

    if (categorySlug) {
      activeCategory = categories.find((c) => c.slug === categorySlug) || null;
      if (!activeCategory) {
        return { notFound: true, categories };
      }
      filter.categorySlug = activeCategory.slug;
    }

    const totalProducts = await Product.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(totalProducts / PRODUCTS_PER_PAGE));
    const currentPage = Math.min(page, totalPages);

    const products = await Product.find(filter)
      .sort({ displayOrder: 1, createdAt: -1 })
      .skip((currentPage - 1) * PRODUCTS_PER_PAGE)
      .limit(PRODUCTS_PER_PAGE)
      .lean();

    return {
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

  // Fallback when MongoDB is not connected yet
  const categories = DEFAULT_CATEGORIES;
  let activeCategory = null;
  let filtered = DEFAULT_PRODUCTS;

  if (categorySlug) {
    activeCategory = categories.find((c) => c.slug === categorySlug) || null;
    if (!activeCategory) {
      return { notFound: true, categories };
    }
    filtered = DEFAULT_PRODUCTS.filter((p) => p.categorySlug === categorySlug);
  }

  const totalProducts = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / PRODUCTS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const products = filtered.slice((currentPage - 1) * PRODUCTS_PER_PAGE, currentPage * PRODUCTS_PER_PAGE);

  return {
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
    const catalog = await fetchCatalogData(null, req.query.page);

    res.render('pages/products', {
      title: settings.seo.productsTitle,
      metaDescription: settings.seo.productsDescription,
      canonicalUrl: `${baseUrl}/products`,
      ogImage: `${baseUrl}/images/home/hero-products.webp`,
      baseUrl,
      settings,
      activePage: 'products',
      isHomepage: false,
      ...catalog
    });
  } catch (err) {
    next(err);
  }
};

exports.getCategoryPage = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
    const categorySlug = String(req.params.category || '').toLowerCase().trim();
    const catalog = await fetchCatalogData(categorySlug, req.query.page);

    if (catalog.notFound) {
      return res.status(404).render('pages/error', {
        title: 'Category Not Found | VENOX EXIM',
        metaDescription: 'Requested agricultural export category was not found.',
        statusCode: 404,
        heading: 'Product Category Not Found',
        message: 'The agricultural category you requested does not exist. Please browse our full export catalogue.',
        activePage: 'products'
      });
    }

    res.render('pages/category', {
      title: `${catalog.activeCategory.name} Export | VENOX EXIM`,
      metaDescription: catalog.activeCategory.description || settings.seo.productsDescription,
      canonicalUrl: `${baseUrl}/products/${catalog.activeCategory.slug}`,
      ogImage: `${baseUrl}/images/home/hero-products.webp`,
      baseUrl,
      settings,
      activePage: 'products',
      isHomepage: false,
      ...catalog
    });
  } catch (err) {
    next(err);
  }
};

exports.apiListProducts = async (req, res, next) => {
  try {
    const categorySlug = req.query.category ? String(req.query.category).toLowerCase().trim() : null;
    const catalog = await fetchCatalogData(categorySlug, req.query.page);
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
  } catch (err) {
    next(err);
  }
};
