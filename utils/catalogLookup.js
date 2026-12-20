const Product = require('../models/Product');
const Category = require('../models/Category');
const { isDatabaseReady } = require('../config/database');

const CATEGORY_SLUG_ALIASES = {
  'oilseeds-and-seeds': 'seeds-and-oilseeds',
  groundnut: 'seeds-and-oilseeds',
  coconut: 'fruits'
};

/**
 * Validates a product ID, slug, or name directly against the MySQL products table.
 */
async function resolveVerifiedProduct(productParam) {
  const raw = String(productParam || '').trim();
  if (!raw || !isDatabaseReady()) return null;

  const product = await Product.findByIdentifier(raw);
  if (!product) return null;

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    categoryId: product.category_id,
    categorySlug: product.categorySlug,
    categoryName: product.categoryName
  };
}

/**
 * Validates a category ID, slug, or name directly against the MySQL categories table.
 */
async function resolveVerifiedCategory(categoryParam) {
  const raw = String(categoryParam || '').trim();
  if (!raw || !isDatabaseReady()) return null;

  const lower = raw.toLowerCase();
  const resolvedParam = CATEGORY_SLUG_ALIASES[lower] || raw;
  const category = await Category.findByIdentifier(resolvedParam);
  if (!category) return null;

  return {
    id: category.id,
    slug: category.slug,
    name: category.name
  };
}

/**
 * Fetches live categories & active products from MySQL for the inquiry form dropdowns.
 */
async function getCatalogOptions() {
  if (!isDatabaseReady()) {
    return { categories: [], products: [] };
  }

  const [categories, products] = await Promise.all([
    Category.findAll(),
    Product.findAll({ includeInactive: false, activeOnlyCategories: true })
  ]);

  return {
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug
    })),
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryId: p.category_id,
      categorySlug: p.categorySlug
    }))
  };
}

module.exports = {
  CATEGORY_SLUG_ALIASES,
  resolveVerifiedProduct,
  resolveVerifiedCategory,
  getCatalogOptions
};
