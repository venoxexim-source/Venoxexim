require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { connectDatabase, getPool, closeDatabase } = require('../config/database');
const Category = require('../models/Category');
const Admin = require('../models/Admin');
const SiteSetting = require('../models/SiteSetting');
const { DEFAULT_SETTINGS } = require('./defaultSettings');

const INITIAL_16_CATEGORIES = [
  {
    name: 'Spices',
    slug: 'spices',
    description: 'Whole and ground Indian spices sourced directly from primary spice belts.',
    image_path: '/images/categories/spices.webp',
    display_order: 1
  },
  {
    name: 'Fruits',
    slug: 'fruits',
    description: 'Seasonal Indian tropical and orchard fruits packed for international transit.',
    image_path: '/images/categories/fruits.webp',
    display_order: 2
  },
  {
    name: 'Vegetables',
    slug: 'vegetables',
    description: 'Export-grade fresh Indian vegetables selected directly from farm belts.',
    image_path: '/images/categories/vegetables.webp',
    display_order: 3
  },
  {
    name: 'Pulses',
    slug: 'pulses',
    description: 'Cleaned and graded Indian pulses and lentils for wholesale buyers.',
    image_path: '/images/categories/pulses.webp',
    display_order: 4
  },
  {
    name: 'Seeds & Oilseeds',
    slug: 'seeds-and-oilseeds',
    description: 'Machine-cleaned oilseeds, groundnut kernels, and culinary seeds from Gujarat and Rajasthan.',
    image_path: '/images/categories/seeds-and-oilseeds.webp',
    display_order: 5
  },
  {
    name: 'Organic Fertilizers',
    slug: 'organic-fertilizers',
    description: 'Natural organic soil nutrients, vermicompost, neem cake, and agricultural manures.',
    image_path: '/images/categories/organic-fertilizers.webp',
    display_order: 6
  },
  {
    name: 'Grains & Cereals',
    slug: 'grains-and-cereals',
    description: 'Export-quality Basmati rice, non-Basmati rice, wheat, maize, and Indian millets.',
    image_path: '/images/categories/grains-and-cereals.webp',
    display_order: 7
  },
  {
    name: 'Dehydrated Products',
    slug: 'dehydrated-products',
    description: 'Dehydrated onion, garlic, tomato, and ginger flakes and powders for industrial buyers.',
    image_path: '/images/categories/dehydrated-products.webp',
    display_order: 8
  },
  {
    name: 'Herbs & Medicinal Plants',
    slug: 'herbs-and-medicinal-plants',
    description: 'Indian botanicals, psyllium husk (Isabgol), ashwagandha roots, and dried leaves.',
    image_path: '/images/categories/herbs-and-medicinal-plants.webp',
    display_order: 9
  },
  {
    name: 'Edible Oils',
    slug: 'edible-oils',
    description: 'Refined and cold-pressed agricultural edible oils in bulk and export packaging.',
    image_path: '/images/categories/edible-oils.webp',
    display_order: 10
  },
  {
    name: 'Dry Fruits & Nuts',
    slug: 'dry-fruits-and-nuts',
    description: 'Graded Indian cashew nuts, raisins, walnuts, makhana, and desiccated coconut.',
    image_path: '/images/categories/dry-fruits-and-nuts.webp',
    display_order: 11
  },
  {
    name: 'Tea & Coffee',
    slug: 'tea-and-coffee',
    description: 'Single-origin Indian tea leaves and aromatic Arabica and Robusta coffee beans.',
    image_path: '/images/categories/tea-and-coffee.webp',
    display_order: 12
  },
  {
    name: 'Sugar, Jaggery & Honey',
    slug: 'sugar-jaggery-and-honey',
    description: 'Natural cane jaggery blocks, jaggery powder, crystal sugar, and Indian honey.',
    image_path: '/images/categories/sugar-jaggery-and-honey.webp',
    display_order: 13
  },
  {
    name: 'Animal Feed',
    slug: 'animal-feed',
    description: 'High-protein oilseed meals, de-oiled cakes, and agricultural livestock feed.',
    image_path: '/images/categories/animal-feed.webp',
    display_order: 14
  },
  {
    name: 'Natural Fibres',
    slug: 'natural-fibres',
    description: 'Raw Indian cotton, golden jute fibres and twine, coconut coir, and coco peat.',
    image_path: '/images/categories/natural-fibres.webp',
    display_order: 15
  },
  {
    name: 'Processed Agricultural Products',
    slug: 'processed-agricultural-products',
    description: 'Aseptic fruit pulps, pickled gherkins, milled flours, and value-added food ingredients.',
    image_path: '/images/categories/processed-agricultural-products.webp',
    display_order: 16
  }
];

async function ensureSchema() {
  const pool = getPool();
  const sqlPath = path.join(__dirname, '..', 'database.sql');
  const rawSql = fs.readFileSync(sqlPath, 'utf8');
  const cleanedSql = rawSql.replace(/--.*$/gm, '');
  const statements = cleanedSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    await pool.query(stmt);
  }
}

/**
 * Idempotently ensures MySQL tables exist and seeds initial 16 categories,
 * default settings, and first admin user only when their tables are empty.
 */
async function bootstrapDatabase() {
  await ensureSchema();

  const existingSettings = await SiteSetting.getMain();
  if (!existingSettings) {
    await SiteSetting.upsertMain(DEFAULT_SETTINGS);
    console.log('[Seed] Created default site settings in MySQL.');
  }

  const categoryCount = await Category.countAll();
  if (categoryCount === 0) {
    for (const cat of INITIAL_16_CATEGORIES) {
      await Category.create({ ...cat, is_active: 1 });
    }
    console.log('[Seed] Seeded initial 16 product categories into MySQL.');
  }

  const adminUsers = await Admin.findAll();
  const adminEmail = (process.env.ADMIN_DEFAULT_EMAIL || 'admin@venoxexim.com').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD;

  if (adminUsers.length === 0 && adminPassword) {
    await Admin.create({
      name: 'VENOX EXIM Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'superadmin'
    });
    console.log(`[Seed] Created initial admin user for ${adminEmail}`);
  }
}

async function seedDatabase() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[Seed] Cannot seed without valid MySQL credentials (DB_HOST, DB_NAME, DB_USER) in .env');
    process.exit(1);
  }

  await bootstrapDatabase();
  console.log('[Seed] Completed successfully (16 categories ready; individual products managed separately).');
  await closeDatabase();
  process.exit(0);
}

if (require.main === module) {
  seedDatabase().catch(async (err) => {
    console.error('[Seed] Failed:', err);
    await closeDatabase();
    process.exit(1);
  });
}

module.exports = { INITIAL_16_CATEGORIES, bootstrapDatabase, seedDatabase };
