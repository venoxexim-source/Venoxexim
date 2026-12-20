const { validationResult } = require('express-validator');
const Admin = require('../models/Admin');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Inquiry = require('../models/Inquiry');
const SiteSetting = require('../models/SiteSetting');
const { isDatabaseReady } = require('../config/database');
const { getSiteSettings, DEFAULT_SETTINGS } = require('../utils/defaultSettings');
const { slugify } = require('../utils/slugify');
const { sendInquiryNotification } = require('../config/mail');

function parseBool(val, defaultVal = true) {
  if (val === undefined || val === null) return defaultVal;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const s = String(val).toLowerCase().trim();
  if (['false', '0', 'off', 'no'].includes(s)) return false;
  if (['true', '1', 'on', 'yes'].includes(s)) return true;
  return defaultVal;
}

exports.getLogin = (req, res) => {
  res.render('admin/login', {
    title: 'Admin Login | VENOX EXIM',
    error: null,
    dbReady: isDatabaseReady()
  });
};

exports.postLogin = async (req, res, next) => {
  try {
    const wantsJson = req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'));
    if (!isDatabaseReady()) {
      if (wantsJson) {
        return res.status(503).json({ success: false, message: 'MySQL connection is required for admin login.' });
      }
      return res.status(503).render('admin/login', {
        title: 'Admin Login | VENOX EXIM',
        error: 'MySQL connection is required for admin login.',
        dbReady: false
      });
    }

    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    const admin = await Admin.findByEmail(email);
    if (!admin) {
      if (wantsJson) {
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
      }
      return res.status(401).render('admin/login', {
        title: 'Admin Login | VENOX EXIM',
        error: 'Invalid email or password.',
        dbReady: true
      });
    }

    const valid = await Admin.verifyPassword(password, admin.passwordHash);
    if (!valid) {
      if (wantsJson) {
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
      }
      return res.status(401).render('admin/login', {
        title: 'Admin Login | VENOX EXIM',
        error: 'Invalid email or password.',
        dbReady: true
      });
    }

    await Admin.updateLastLogin(admin.id);

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.adminId = admin.id;
      req.session.adminUsername = admin.username;
      req.session.adminEmail = admin.email;
      req.session.adminRole = admin.role;

      if (wantsJson) {
        return res.json({
          success: true,
          admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role }
        });
      }
      return res.redirect('/admin');
    });
  } catch (err) {
    next(err);
  }
};

exports.postLogout = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('venox.sid');
    res.redirect('/admin/login');
  });
};

exports.getDashboard = async (req, res, next) => {
  try {
    const dbReady = isDatabaseReady();
    const [productCount, categoryCount, inquiryCount, newInquiryCount, recentInquiries] = dbReady
      ? await Promise.all([
          Product.countAll(),
          Category.countAll(),
          Inquiry.countAll(),
          Inquiry.countByStatus('New'),
          Inquiry.findRecent(8)
        ])
      : [0, 0, 0, 0, []];

    res.render('admin/dashboard', {
      title: 'Admin Dashboard | VENOX EXIM',
      activeTab: 'dashboard',
      dbReady,
      stats: { productCount, categoryCount, inquiryCount, newInquiryCount },
      recentInquiries
    });
  } catch (err) {
    next(err);
  }
};

/* ==========================================================================
   HTML Admin Panel — Products CRUD
   ========================================================================== */

exports.getProducts = async (req, res, next) => {
  try {
    const dbReady = isDatabaseReady();
    const [products, categories] = dbReady
      ? await Promise.all([
          Product.findAll({ includeInactive: true }),
          Category.findAll({ includeInactive: true })
        ])
      : [[], []];

    res.render('admin/products', {
      title: 'Manage Products | VENOX EXIM Admin',
      activeTab: 'products',
      dbReady,
      products,
      categories,
      flash: req.query.msg || null,
      error: req.query.err || null
    });
  } catch (err) {
    next(err);
  }
};

exports.createProduct = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/products?err=MySQL+database+not+connected');
    }

    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      return res.redirect(`/admin/products?err=${encodeURIComponent(validation.array()[0].msg)}`);
    }

    const category = await Category.findById(req.body.categoryId || req.body.category_id);
    if (!category) {
      return res.redirect('/admin/products?err=Selected+category+not+found');
    }

    const name = String(req.body.name || '').trim();
    let slug = slugify(req.body.slug || name);
    const existingSlug = await Product.findBySlug(slug, { includeInactive: true });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    let imagePath = String(req.body.imageUrl || req.body.image_path || '').trim();
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    }
    if (!imagePath) {
      imagePath = '/images/products/placeholder-agri.svg';
    }

    await Product.create({
      category_id: category.id,
      name,
      slug,
      image_path: imagePath,
      alt_text: String(req.body.altText || req.body.alt_text || `${name} — VENOX EXIM India Export`).trim(),
      display_order: Number.parseInt(req.body.displayOrder ?? req.body.display_order, 10) || 0,
      is_active: req.body.isActive !== 'off'
    });

    res.redirect('/admin/products?msg=Product+added+successfully');
  } catch (err) {
    next(err);
  }
};

exports.updateProduct = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/products?err=MySQL+database+not+connected');
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.redirect('/admin/products?err=Product+not+found');
    }

    const category = await Category.findById(req.body.categoryId || req.body.category_id);
    if (!category) {
      return res.redirect('/admin/products?err=Category+not+found');
    }

    const name = String(req.body.name || '').trim() || product.name;
    let imagePath = product.image_path;
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    } else if (req.body.imageUrl || req.body.image_path) {
      imagePath = String(req.body.imageUrl || req.body.image_path).trim();
    }

    await Product.updateById(product.id, {
      category_id: category.id,
      name,
      image_path: imagePath,
      alt_text: String(req.body.altText ?? req.body.alt_text ?? product.alt_text).trim(),
      display_order: Number.parseInt(req.body.displayOrder ?? req.body.display_order, 10) || 0,
      is_active: req.body.isActive === 'on'
    });

    res.redirect('/admin/products?msg=Product+updated+successfully');
  } catch (err) {
    next(err);
  }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    if (isDatabaseReady()) {
      await Product.deleteById(req.params.id);
    }
    res.redirect('/admin/products?msg=Product+deleted');
  } catch (err) {
    next(err);
  }
};

/* ==========================================================================
   HTML Admin Panel — Categories CRUD
   ========================================================================== */

exports.getCategories = async (req, res, next) => {
  try {
    const dbReady = isDatabaseReady();
    const categories = dbReady ? await Category.findAll({ includeInactive: true }) : [];

    res.render('admin/categories', {
      title: 'Manage Categories | VENOX EXIM Admin',
      activeTab: 'categories',
      dbReady,
      categories,
      flash: req.query.msg || null,
      error: req.query.err || null
    });
  } catch (err) {
    next(err);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/categories?err=MySQL+database+not+connected');
    }

    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      return res.redirect(`/admin/categories?err=${encodeURIComponent(validation.array()[0].msg)}`);
    }

    const name = String(req.body.name || '').trim();
    const slug = slugify(req.body.slug || name);
    const exists = await Category.findBySlug(slug, { includeInactive: true });
    if (exists) {
      return res.redirect('/admin/categories?err=A+category+with+this+name+already+exists');
    }

    let imagePath = String(req.body.image_path || req.body.imageUrl || '').trim();
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    }
    if (!imagePath) {
      imagePath = `/images/categories/${slug}.webp`;
    }

    await Category.create({
      name,
      slug,
      description: String(req.body.description || '').trim(),
      image_path: imagePath,
      display_order: Number.parseInt(req.body.displayOrder ?? req.body.display_order, 10) || 0,
      is_active: true
    });

    res.redirect('/admin/categories?msg=Category+added+successfully');
  } catch (err) {
    next(err);
  }
};

exports.updateCategory = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/categories?err=MySQL+database+not+connected');
    }

    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.redirect('/admin/categories?err=Category+not+found');
    }

    let imagePath = category.image_path;
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    } else if (req.body.image_path || req.body.imageUrl) {
      imagePath = String(req.body.image_path || req.body.imageUrl).trim();
    }

    await Category.updateById(category.id, {
      name: String(req.body.name || category.name).trim(),
      description: String(req.body.description ?? category.description).trim(),
      image_path: imagePath,
      display_order: Number.parseInt(req.body.displayOrder ?? req.body.display_order, 10) || 0,
      is_active: req.body.isActive === 'on'
    });

    res.redirect('/admin/categories?msg=Category+updated+successfully');
  } catch (err) {
    next(err);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/categories?err=MySQL+database+not+connected');
    }
    const linkedProducts = await Category.countProducts(req.params.id);
    if (linkedProducts > 0) {
      return res.redirect('/admin/categories?err=Remove+or+reassign+products+before+deleting+this+category');
    }
    await Category.deleteById(req.params.id);
    res.redirect('/admin/categories?msg=Category+deleted');
  } catch (err) {
    next(err);
  }
};

/* ==========================================================================
   Authenticated Admin JSON REST API Endpoints (/api/admin/categories, /products)
   ========================================================================== */

exports.apiAdminListCategories = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }
    const categories = await Category.findAll({ includeInactive: true });
    return res.json({ success: true, count: categories.length, categories });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminCreateCategory = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }

    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      return res.status(422).json({
        success: false,
        errors: validation.array().map((e) => e.msg),
        message: validation.array()[0].msg
      });
    }

    const name = String(req.body.name || '').trim();
    const slug = slugify(req.body.slug || name);
    const exists = await Category.findBySlug(slug, { includeInactive: true });
    if (exists) {
      return res.status(409).json({ success: false, message: 'A category with this slug already exists.' });
    }

    let imagePath = String(req.body.image_path || req.body.imageUrl || '').trim();
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    }
    if (!imagePath) {
      imagePath = `/images/categories/${slug}.webp`;
    }

    const created = await Category.create({
      name,
      slug,
      description: String(req.body.description || '').trim(),
      image_path: imagePath,
      display_order: Number.parseInt(req.body.display_order ?? req.body.displayOrder, 10) || 0,
      is_active: parseBool(req.body.is_active ?? req.body.isActive, true)
    });

    return res.status(201).json({ success: true, category: created });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminUpdateCategory = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }

    const existing = await Category.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
    const slug = req.body.slug !== undefined ? slugify(req.body.slug) : existing.slug;
    if (slug !== existing.slug) {
      const collision = await Category.findBySlug(slug, { includeInactive: true });
      if (collision && collision.id !== existing.id) {
        return res.status(409).json({ success: false, message: 'Another category already uses that slug.' });
      }
    }

    let imagePath = existing.image_path;
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    } else if (req.body.image_path !== undefined || req.body.imageUrl !== undefined) {
      imagePath = String(req.body.image_path ?? req.body.imageUrl).trim();
    }

    const updated = await Category.updateById(existing.id, {
      name,
      slug,
      description: req.body.description !== undefined ? String(req.body.description).trim() : existing.description,
      image_path: imagePath,
      display_order: req.body.display_order ?? req.body.displayOrder ?? existing.display_order,
      is_active: req.body.is_active !== undefined || req.body.isActive !== undefined
        ? parseBool(req.body.is_active ?? req.body.isActive, existing.is_active)
        : existing.is_active
    });

    return res.json({ success: true, category: updated });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminToggleCategory = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }
    const existing = await Category.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    const nextState = req.body.is_active !== undefined || req.body.isActive !== undefined
      ? parseBool(req.body.is_active ?? req.body.isActive, !existing.is_active)
      : !existing.is_active;

    const updated = await Category.setActive(existing.id, nextState);
    return res.json({ success: true, category: updated });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminDeleteCategory = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }
    const existing = await Category.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    const childCount = await Category.countProducts(existing.id);
    if (childCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete a category that still contains products. Remove or reassign products first.'
      });
    }
    await Category.deleteById(existing.id);
    return res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminListProducts = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }
    const products = await Product.findAll({ includeInactive: true });
    return res.json({ success: true, count: products.length, products });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminCreateProduct = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }

    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      return res.status(422).json({
        success: false,
        errors: validation.array().map((e) => e.msg),
        message: validation.array()[0].msg
      });
    }

    const category = await Category.findById(req.body.category_id || req.body.categoryId);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Selected category not found.' });
    }

    const name = String(req.body.name || '').trim();
    let slug = slugify(req.body.slug || name);
    const existingSlug = await Product.findBySlug(slug, { includeInactive: true });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    let imagePath = String(req.body.image_path || req.body.imageUrl || '').trim();
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    }
    if (!imagePath) {
      imagePath = '/images/products/placeholder-agri.svg';
    }

    const created = await Product.create({
      category_id: category.id,
      name,
      slug,
      image_path: imagePath,
      alt_text: String(req.body.alt_text || req.body.altText || `${name} — VENOX EXIM India Export`).trim(),
      display_order: Number.parseInt(req.body.display_order ?? req.body.displayOrder, 10) || 0,
      is_active: parseBool(req.body.is_active ?? req.body.isActive, true)
    });

    return res.status(201).json({ success: true, product: created });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminUpdateProduct = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }

    const existing = await Product.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    let categoryId = existing.category_id;
    if (req.body.category_id !== undefined || req.body.categoryId !== undefined) {
      const cat = await Category.findById(req.body.category_id ?? req.body.categoryId);
      if (!cat) {
        return res.status(404).json({ success: false, message: 'Selected category not found.' });
      }
      categoryId = cat.id;
    }

    const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
    const slug = req.body.slug !== undefined ? slugify(req.body.slug) : existing.slug;
    if (slug !== existing.slug) {
      const collision = await Product.findBySlug(slug, { includeInactive: true });
      if (collision && collision.id !== existing.id) {
        return res.status(409).json({ success: false, message: 'Another product already uses that slug.' });
      }
    }

    let imagePath = existing.image_path;
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    } else if (req.body.image_path !== undefined || req.body.imageUrl !== undefined) {
      imagePath = String(req.body.image_path ?? req.body.imageUrl).trim();
    }

    const updated = await Product.updateById(existing.id, {
      category_id: categoryId,
      name,
      slug,
      image_path: imagePath,
      alt_text: req.body.alt_text !== undefined || req.body.altText !== undefined
        ? String(req.body.alt_text ?? req.body.altText).trim()
        : existing.alt_text,
      display_order: req.body.display_order ?? req.body.displayOrder ?? existing.display_order,
      is_active: req.body.is_active !== undefined || req.body.isActive !== undefined
        ? parseBool(req.body.is_active ?? req.body.isActive, existing.is_active)
        : existing.is_active
    });

    return res.json({ success: true, product: updated });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminToggleProduct = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }
    const existing = await Product.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    const nextState = req.body.is_active !== undefined || req.body.isActive !== undefined
      ? parseBool(req.body.is_active ?? req.body.isActive, !existing.is_active)
      : !existing.is_active;

    const updated = await Product.setActive(existing.id, nextState);
    return res.json({ success: true, product: updated });
  } catch (err) {
    next(err);
  }
};

exports.apiAdminDeleteProduct = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).json({ success: false, message: 'MySQL database is not connected.' });
    }
    const deleted = await Product.deleteById(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    return res.json({ success: true, message: 'Product deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

/* ==========================================================================
   Inquiries Management & Site Settings (MySQL)
   ========================================================================== */

exports.getInquiries = async (req, res, next) => {
  try {
    const dbReady = isDatabaseReady();
    const statusFilter = String(req.query.status || '').trim();
    const inquiryTypeFilter = String(req.query.inquiryType || '').trim();
    const countryFilter = String(req.query.country || '').trim();
    const productFilter = String(req.query.product || '').trim();
    const searchQuery = String(req.query.q || '').trim();

    let inquiries = [];
    let countriesList = [];
    if (dbReady) {
      const validStatuses = ['New', 'Contacted', 'In Discussion', 'Completed', 'Closed', 'Reviewed', 'Quoted'];
      const validTypes = ['General Inquiry', 'Product Inquiry', 'Global Partnership Inquiry'];
      [inquiries, countriesList] = await Promise.all([
        Inquiry.findFiltered({
          status: validStatuses.includes(statusFilter) ? statusFilter : '',
          inquiryType: validTypes.includes(inquiryTypeFilter) ? inquiryTypeFilter : '',
          country: countryFilter,
          product: productFilter,
          q: searchQuery
        }),
        Inquiry.distinctCountries()
      ]);
    }

    res.render('admin/inquiries', {
      title: 'Buyer Inquiries | VENOX EXIM Admin',
      activeTab: 'inquiries',
      dbReady,
      inquiries,
      countriesList,
      statusFilter,
      inquiryTypeFilter,
      countryFilter,
      productFilter,
      searchQuery,
      flash: req.query.msg || null,
      error: req.query.err || null
    });
  } catch (err) {
    next(err);
  }
};

exports.updateInquiryStatus = async (req, res, next) => {
  try {
    const status = String(req.body.status || '').trim();
    if (!['New', 'Contacted', 'In Discussion', 'Completed', 'Closed', 'Reviewed', 'Quoted'].includes(status)) {
      return res.redirect('/admin/inquiries');
    }
    if (isDatabaseReady()) {
      await Inquiry.updateStatusAndNotes(
        req.params.id,
        status,
        String(req.body.adminNotes || '').trim().slice(0, 2000)
      );
    }
    res.redirect('/admin/inquiries?msg=Inquiry+status+updated');
  } catch (err) {
    next(err);
  }
};

exports.retryInquiryEmail = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/inquiries?err=MySQL+database+not+connected');
    }
    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      return res.redirect('/admin/inquiries?err=Inquiry+not+found');
    }

    try {
      const result = await sendInquiryNotification(inquiry);
      if (result.sent) {
        await Inquiry.updateEmailStatus(inquiry.id, {
          emailSent: true,
          emailStatus: 'Sent',
          emailError: '',
          emailLastAttemptAt: new Date()
        });
        return res.redirect('/admin/inquiries?msg=Inquiry+notification+email+sent+successfully');
      }
      await Inquiry.updateEmailStatus(inquiry.id, {
        emailSent: false,
        emailStatus: 'Failed',
        emailError: result.reason || 'SMTP not configured',
        emailLastAttemptAt: new Date()
      });
      return res.redirect('/admin/inquiries?err=SMTP+is+not+configured+in+.env');
    } catch (mailErr) {
      const errText = String(mailErr.message || 'Retry failed').slice(0, 350);
      await Inquiry.updateEmailStatus(inquiry.id, {
        emailSent: false,
        emailStatus: 'Failed',
        emailError: errText,
        emailLastAttemptAt: new Date()
      });
      return res.redirect(`/admin/inquiries?err=${encodeURIComponent(errText)}`);
    }
  } catch (err) {
    next(err);
  }
};

function escapeCsvCell(val) {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

exports.exportInquiriesCsv = async (req, res, next) => {
  try {
    const inquiries = isDatabaseReady() ? await Inquiry.findFiltered() : [];
    const headers = [
      'Reference',
      'Date',
      'Inquiry Type',
      'Status',
      'Email Status',
      'Full Name',
      'Phone / WhatsApp',
      'Email',
      'Country',
      'Selected Product',
      'Product Category',
      'Required Quantity',
      'Delivery Port',
      'Source',
      'Message'
    ];

    const rows = inquiries.map((inq) => [
      inq.inquiryRef || '',
      new Date(inq.createdAt).toISOString(),
      inq.inquiryType || 'General Inquiry',
      inq.status,
      inq.emailStatus || (inq.emailSent ? 'Sent' : 'Pending'),
      inq.fullName,
      inq.phoneWhatsapp,
      inq.email,
      inq.country,
      inq.product || '',
      inq.productCategory || '',
      inq.requiredQuantity || '',
      inq.deliveryPort || '',
      inq.inquirySource || '',
      inq.message
    ]);

    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="venox-exim-inquiries.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

exports.getSettings = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    res.render('admin/settings', {
      title: 'Website Settings & SEO | VENOX EXIM Admin',
      activeTab: 'settings',
      dbReady: isDatabaseReady(),
      settings,
      flash: req.query.msg || null
    });
  } catch (err) {
    next(err);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const current = await getSiteSettings();

    let nextBannerImage = String(
      req.body.heroBannerImage ||
        (current.homeContent && current.homeContent.heroBannerImage) ||
        DEFAULT_SETTINGS.homeContent.heroBannerImage
    ).trim();

    if (req.body.resetHeroBanner === '1') {
      nextBannerImage = DEFAULT_SETTINGS.homeContent.heroBannerImage;
    } else if (req.file) {
      nextBannerImage = `/uploads/${req.file.filename}`;
    }

    const updated = {
      ...DEFAULT_SETTINGS,
      ...current,
      address: String(req.body.address || current.address).trim(),
      email: String(req.body.email || current.email).trim(),
      phone: String(req.body.phone || current.phone).trim(),
      whatsapp: String(req.body.whatsapp || current.whatsapp).trim(),
      socialLinks: {
        linkedin: String(req.body.linkedin || '').trim(),
        instagram: String(req.body.instagram || '').trim(),
        facebook: String(req.body.facebook || '').trim(),
        youtube: String(req.body.youtube || '').trim(),
        whatsapp: String(req.body.socialWhatsapp || '').trim(),
        telegram: String(req.body.telegram || '').trim()
      },
      homeContent: {
        ...DEFAULT_SETTINGS.homeContent,
        ...current.homeContent,
        smallHeading: String(req.body.smallHeading || current.homeContent.smallHeading).trim(),
        mainHeadingLine1: String(req.body.mainHeadingLine1 || current.homeContent.mainHeadingLine1).trim(),
        mainHeadingLine2Prefix: String(req.body.mainHeadingLine2Prefix || current.homeContent.mainHeadingLine2Prefix).trim(),
        mainHeadingHighlight: String(req.body.mainHeadingHighlight || current.homeContent.mainHeadingHighlight).trim(),
        supportingText: String(req.body.supportingText || current.homeContent.supportingText).trim(),
        heroBannerImage: nextBannerImage,
        heroBannerAlt: String(
          req.body.heroBannerAlt ||
            (current.homeContent && current.homeContent.heroBannerAlt) ||
            DEFAULT_SETTINGS.homeContent.heroBannerAlt
        ).trim()
      },
      pageContent: {
        aboutIntro: String(req.body.aboutIntro || current.pageContent.aboutIntro).trim(),
        whyChooseIntro: String(req.body.whyChooseIntro || current.pageContent.whyChooseIntro).trim(),
        partnershipIntro: String(req.body.partnershipIntro || current.pageContent.partnershipIntro).trim()
      },
      seo: {
        ...current.seo,
        homeTitle: String(req.body.homeTitle || current.seo.homeTitle).trim(),
        homeDescription: String(req.body.homeDescription || current.seo.homeDescription).trim(),
        productsTitle: String(req.body.productsTitle || current.seo.productsTitle).trim(),
        productsDescription: String(req.body.productsDescription || current.seo.productsDescription).trim(),
        contactTitle: String(req.body.contactTitle || current.seo.contactTitle).trim(),
        contactDescription: String(req.body.contactDescription || current.seo.contactDescription).trim()
      }
    };

    if (isDatabaseReady()) {
      await SiteSetting.upsertMain(updated);
    }
    res.redirect('/admin/settings?msg=Website+settings+updated+successfully');
  } catch (err) {
    next(err);
  }
};

/* ==========================================================================
   Admin Profile, Password & Admin Account Management (MySQL)
   ========================================================================== */

exports.getProfile = async (req, res, next) => {
  try {
    const dbReady = isDatabaseReady();
    const [currentAdmin, adminUsers] = dbReady
      ? await Promise.all([
          Admin.findById(req.session.adminId),
          Admin.findAll()
        ])
      : [null, []];

    res.render('admin/profile', {
      title: 'Admin Profile & Users | VENOX EXIM Admin',
      activeTab: 'profile',
      dbReady,
      currentAdmin,
      adminUsers,
      flash: req.query.msg || null,
      error: req.query.err || null
    });
  } catch (err) {
    next(err);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/profile?err=MySQL+database+not+connected');
    }

    const currentAdmin = await Admin.findById(req.session.adminId);
    if (!currentAdmin) {
      return res.redirect('/admin/login');
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();

    if (name.length < 2 || name.length > 120) {
      return res.redirect('/admin/profile?err=Name+must+be+between+2+and+120+characters');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.redirect('/admin/profile?err=Please+enter+a+valid+login+email');
    }

    if (email !== currentAdmin.email) {
      const existing = await Admin.findByEmail(email, { includeInactive: true });
      if (existing && existing.id !== currentAdmin.id) {
        return res.redirect('/admin/profile?err=That+login+email+is+already+used+by+another+admin');
      }
    }

    const updated = await Admin.updateProfile(currentAdmin.id, { name, email });
    req.session.adminUsername = updated.name;
    req.session.adminEmail = updated.email;

    return res.redirect('/admin/profile?msg=Profile+updated+successfully');
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/profile?err=MySQL+database+not+connected');
    }

    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    if (newPassword.length < 8) {
      return res.redirect('/admin/profile?err=New+password+must+be+at+least+8+characters');
    }
    if (newPassword !== confirmPassword) {
      return res.redirect('/admin/profile?err=New+password+and+confirm+password+do+not+match');
    }

    const admin = await Admin.findByIdWithHash(req.session.adminId);
    if (!admin) {
      return res.redirect('/admin/login');
    }

    const valid = await Admin.verifyPassword(currentPassword, admin.passwordHash);
    if (!valid) {
      return res.redirect('/admin/profile?err=Current+password+is+incorrect');
    }

    await Admin.updatePassword(admin.id, newPassword);
    return res.redirect('/admin/profile?msg=Password+changed+successfully');
  } catch (err) {
    next(err);
  }
};

exports.createAdminUser = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/profile?err=MySQL+database+not+connected');
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    const role = req.body.role === 'superadmin' ? 'superadmin' : 'admin';

    if (name.length < 2 || name.length > 120) {
      return res.redirect('/admin/profile?err=Admin+name+must+be+2+to+120+characters');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.redirect('/admin/profile?err=Please+enter+a+valid+email');
    }
    if (password.length < 8) {
      return res.redirect('/admin/profile?err=Password+must+be+at+least+8+characters');
    }

    const existing = await Admin.findByEmail(email, { includeInactive: true });
    if (existing) {
      return res.redirect('/admin/profile?err=An+admin+user+with+this+email+already+exists');
    }

    await Admin.create({ name, email, password, role });
    return res.redirect('/admin/profile?msg=New+admin+user+created+successfully');
  } catch (err) {
    next(err);
  }
};

exports.toggleAdminUser = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/profile?err=MySQL+database+not+connected');
    }
    const targetId = Number.parseInt(req.params.id, 10);
    if (targetId === Number(req.session.adminId)) {
      return res.redirect('/admin/profile?err=You+cannot+disable+your+own+active+account');
    }
    const target = await Admin.findById(targetId);
    if (!target) {
      return res.redirect('/admin/profile?err=Admin+user+not+found');
    }
    await Admin.setActive(targetId, !target.isActive);
    return res.redirect('/admin/profile?msg=Admin+user+status+updated');
  } catch (err) {
    next(err);
  }
};

exports.deleteAdminUser = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.redirect('/admin/profile?err=MySQL+database+not+connected');
    }
    const targetId = Number.parseInt(req.params.id, 10);
    if (targetId === Number(req.session.adminId)) {
      return res.redirect('/admin/profile?err=You+cannot+delete+your+own+logged-in+account');
    }
    await Admin.deleteById(targetId);
    return res.redirect('/admin/profile?msg=Admin+user+deleted');
  } catch (err) {
    next(err);
  }
};
