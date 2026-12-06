require('dotenv').config();
const { connectDatabase } = require('../config/database');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Admin = require('../models/Admin');
const SiteSetting = require('../models/SiteSetting');
const { DEFAULT_SETTINGS, DEFAULT_CATEGORIES, DEFAULT_PRODUCTS } = require('./defaultSettings');

async function seedDatabase() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[Seed] Cannot seed without a valid MONGODB_URI in .env');
    process.exit(1);
  }

  // 1. Seed Site Settings
  const existingSettings = await SiteSetting.findOne({ key: 'main' });
  if (!existingSettings) {
    await SiteSetting.create({ key: 'main', ...DEFAULT_SETTINGS });
    console.log('[Seed] Created default SiteSetting.');
  }

  // 2. Seed Categories
  const categoryMap = {};
  for (const cat of DEFAULT_CATEGORIES) {
    let doc = await Category.findOne({ slug: cat.slug });
    if (!doc) {
      doc = await Category.create(cat);
      console.log(`[Seed] Created category: ${cat.name}`);
    }
    categoryMap[cat.slug] = doc._id;
  }

  // 3. Seed Products
  for (const prod of DEFAULT_PRODUCTS) {
    const exists = await Product.findOne({ slug: prod.slug });
    if (!exists && categoryMap[prod.categorySlug]) {
      await Product.create({
        ...prod,
        category: categoryMap[prod.categorySlug]
      });
      console.log(`[Seed] Created product: ${prod.name}`);
    }
  }

  // 4. Seed Initial Admin (only if ADMIN_DEFAULT_PASSWORD is set in env)
  const adminEmail = (process.env.ADMIN_DEFAULT_EMAIL || 'admin@venoxexim.com').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD;
  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin && adminPassword) {
    const passwordHash = await Admin.hashPassword(adminPassword);
    await Admin.create({
      username: 'VENOX EXIM Admin',
      email: adminEmail,
      passwordHash,
      role: 'superadmin'
    });
    console.log(`[Seed] Created admin account for ${adminEmail}`);
  } else if (!existingAdmin) {
    console.log('[Seed] Skipped admin creation because ADMIN_DEFAULT_PASSWORD is not set in .env');
  }

  console.log('[Seed] Completed successfully.');
  process.exit(0);
}

if (require.main === module) {
  seedDatabase().catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
