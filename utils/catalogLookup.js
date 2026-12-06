const Product = require('../models/Product');
const Category = require('../models/Category');
const { isDatabaseReady } = require('../config/database');
const { DEFAULT_CATEGORIES, DEFAULT_PRODUCTS } = require('./defaultSettings');

/**
 * Validates a product slug or name against the actual catalogue (MongoDB or fallback).
 * Never trusts arbitrary client parameters for product metadata.
 */
async function resolveVerifiedProduct(productParam) {
  const raw = String(productParam || '').trim();
  if (!raw) return null;

  const lower = raw.toLowerCase();

  if (isDatabaseReady()) {
    const dbProduct = await Product.findOne({
      isActive: true,
      $or: [{ slug: lower }, { name: new RegExp(`^${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }]
    })
      .populate('category')
      .lean();

    if (dbProduct) {
      return {
        id: dbProduct._id.toString(),
        slug: dbProduct.slug,
        name: dbProduct.name,
        categoryName: (dbProduct.category && dbProduct.category.name) || dbProduct.categorySlug
      };
    }
  }

  const fallback = DEFAULT_PRODUCTS.find(
    (p) => p.slug === lower || p.name.toLowerCase() === lower
  );
  if (fallback) {
    const cat = DEFAULT_CATEGORIES.find((c) => c.slug === fallback.categorySlug);
    return {
      id: fallback.slug,
      slug: fallback.slug,
      name: fallback.name,
      categoryName: cat ? cat.name : fallback.categorySlug
    };
  }

  return null;
}

module.exports = {
  resolveVerifiedProduct
};
