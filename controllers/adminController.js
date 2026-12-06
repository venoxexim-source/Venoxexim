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

exports.getLogin = (req, res) => {
  res.render('admin/login', {
    title: 'Admin Login | VENOX EXIM',
    error: null,
    dbReady: isDatabaseReady()
  });
};

exports.postLogin = async (req, res, next) => {
  try {
    if (!isDatabaseReady()) {
      return res.status(503).render('admin/login', {
        title: 'Admin Login | VENOX EXIM',
        error: 'Database connection is required for admin login.',
        dbReady: false
      });
    }

    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    const admin = await Admin.findOne({ email, isActive: true });
    if (!admin) {
      return res.status(401).render('admin/login', {
        title: 'Admin Login | VENOX EXIM',
        error: 'Invalid email or password.',
        dbReady: true
      });
    }

    const valid = await admin.verifyPassword(password);
    if (!valid) {
      return res.status(401).render('admin/login', {
        title: 'Admin Login | VENOX EXIM',
        error: 'Invalid email or password.',
        dbReady: true
      });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.adminId = admin._id.toString();
      req.session.adminUsername = admin.username;
      req.session.adminEmail = admin.email;
      req.session.adminRole = admin.role;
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
          Product.countDocuments(),
          Category.countDocuments(),
          Inquiry.countDocuments(),
          Inquiry.countDocuments({ status: 'New' }),
          Inquiry.find().sort({ createdAt: -1 }).limit(8).lean()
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

exports.getProducts = async (req, res, next) => {
  try {
    const dbReady = isDatabaseReady();
    const [products, categories] = dbReady
      ? await Promise.all([
          Product.find().populate('category').sort({ displayOrder: 1, createdAt: -1 }).lean(),
          Category.find().sort({ displayOrder: 1, name: 1 }).lean()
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
    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      return res.redirect(`/admin/products?err=${encodeURIComponent(validation.array()[0].msg)}`);
    }

    const category = await Category.findById(req.body.categoryId);
    if (!category) {
      return res.redirect('/admin/products?err=Selected+category+not+found');
    }

    const name = String(req.body.name || '').trim();
    let slug = slugify(name);
    const existingSlug = await Product.findOne({ slug }).lean();
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    let imagePath = String(req.body.imageUrl || '').trim();
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    }
    if (!imagePath) {
      imagePath = '/images/products/cumin-coriander.jpg';
    }

    await Product.create({
      name,
      slug,
      category: category._id,
      categorySlug: category.slug,
      image: imagePath,
      altText: String(req.body.altText || `${name} — VENOX EXIM India Export`).trim(),
      displayOrder: Number.parseInt(req.body.displayOrder, 10) || 0,
      isFeatured: req.body.isFeatured === 'on',
      isActive: req.body.isActive !== 'off'
    });

    res.redirect('/admin/products?msg=Product+added+successfully');
  } catch (err) {
    next(err);
  }
};

exports.updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.redirect('/admin/products?err=Product+not+found');
    }

    const category = await Category.findById(req.body.categoryId);
    if (!category) {
      return res.redirect('/admin/products?err=Category+not+found');
    }

    const name = String(req.body.name || '').trim();
    if (name) {
      product.name = name;
    }
    product.category = category._id;
    product.categorySlug = category.slug;
    product.altText = String(req.body.altText || product.altText).trim();
    product.displayOrder = Number.parseInt(req.body.displayOrder, 10) || 0;
    product.isActive = req.body.isActive === 'on';

    if (req.file) {
      product.image = `/uploads/${req.file.filename}`;
    } else if (req.body.imageUrl && String(req.body.imageUrl).trim()) {
      product.image = String(req.body.imageUrl).trim();
    }

    await product.save();
    res.redirect('/admin/products?msg=Product+updated+successfully');
  } catch (err) {
    next(err);
  }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.redirect('/admin/products?msg=Product+deleted');
  } catch (err) {
    next(err);
  }
};

exports.getCategories = async (req, res, next) => {
  try {
    const dbReady = isDatabaseReady();
    const categories = dbReady ? await Category.find().sort({ displayOrder: 1, name: 1 }).lean() : [];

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
    const validation = validationResult(req);
    if (!validation.isEmpty()) {
      return res.redirect(`/admin/categories?err=${encodeURIComponent(validation.array()[0].msg)}`);
    }

    const name = String(req.body.name || '').trim();
    const slug = slugify(name);
    const exists = await Category.findOne({ slug }).lean();
    if (exists) {
      return res.redirect('/admin/categories?err=A+category+with+this+name+already+exists');
    }

    await Category.create({
      name,
      slug,
      description: String(req.body.description || '').trim(),
      displayOrder: Number.parseInt(req.body.displayOrder, 10) || 0,
      isActive: true
    });

    res.redirect('/admin/categories?msg=Category+added+successfully');
  } catch (err) {
    next(err);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    const linkedProducts = await Product.countDocuments({ category: req.params.id });
    if (linkedProducts > 0) {
      return res.redirect('/admin/categories?err=Remove+or+reassign+products+before+deleting+this+category');
    }
    await Category.findByIdAndDelete(req.params.id);
    res.redirect('/admin/categories?msg=Category+deleted');
  } catch (err) {
    next(err);
  }
};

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
      const query = {};
      if (['New', 'Contacted', 'In Discussion', 'Completed', 'Closed', 'Reviewed', 'Quoted'].includes(statusFilter)) {
        query.status = statusFilter;
      }
      if (['General Inquiry', 'Product Inquiry', 'Global Partnership Inquiry'].includes(inquiryTypeFilter)) {
        query.inquiryType = inquiryTypeFilter;
      }
      if (countryFilter) {
        query.country = new RegExp(`^${countryFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      }
      if (productFilter) {
        query.product = new RegExp(productFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      }
      if (searchQuery) {
        const escaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        query.$or = [
          { inquiryRef: regex },
          { fullName: regex },
          { companyName: regex },
          { email: regex },
          { country: regex },
          { product: regex },
          { message: regex }
        ];
      }
      [inquiries, countriesList] = await Promise.all([
        Inquiry.find(query).sort({ createdAt: -1 }).lean(),
        Inquiry.distinct('country')
      ]);
    }

    res.render('admin/inquiries', {
      title: 'Buyer Inquiries | VENOX EXIM Admin',
      activeTab: 'inquiries',
      dbReady,
      inquiries,
      countriesList: countriesList.filter(Boolean).sort(),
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
    await Inquiry.findByIdAndUpdate(req.params.id, {
      status,
      adminNotes: String(req.body.adminNotes || '').trim().slice(0, 2000)
    });
    res.redirect('/admin/inquiries?msg=Inquiry+status+updated');
  } catch (err) {
    next(err);
  }
};

exports.retryInquiryEmail = async (req, res, next) => {
  try {
    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      return res.redirect('/admin/inquiries?err=Inquiry+not+found');
    }

    inquiry.emailLastAttemptAt = new Date();
    try {
      const result = await sendInquiryNotification(inquiry);
      if (result.sent) {
        inquiry.emailSent = true;
        inquiry.emailStatus = 'Sent';
        inquiry.emailError = '';
        await inquiry.save();
        return res.redirect('/admin/inquiries?msg=Inquiry+notification+email+sent+successfully');
      }
      inquiry.emailStatus = 'Failed';
      inquiry.emailError = result.reason || 'SMTP not configured';
      await inquiry.save();
      return res.redirect('/admin/inquiries?err=SMTP+is+not+configured+in+.env');
    } catch (mailErr) {
      inquiry.emailStatus = 'Failed';
      inquiry.emailError = String(mailErr.message || 'Retry failed').slice(0, 350);
      await inquiry.save();
      return res.redirect(`/admin/inquiries?err=${encodeURIComponent(inquiry.emailError)}`);
    }
  } catch (err) {
    next(err);
  }
};

function escapeCsvCell(val) {
  const str = String(val ?? '');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

exports.exportInquiriesCsv = async (req, res, next) => {
  try {
    const inquiries = await Inquiry.find().sort({ createdAt: -1 }).lean();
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
    const current = (await SiteSetting.findOne({ key: 'main' })) || new SiteSetting({ key: 'main', ...DEFAULT_SETTINGS });

    current.address = String(req.body.address || current.address).trim();
    current.email = String(req.body.email || current.email).trim();
    current.phone = String(req.body.phone || current.phone).trim();
    current.whatsapp = String(req.body.whatsapp || current.whatsapp).trim();

    current.socialLinks = {
      linkedin: String(req.body.linkedin || '').trim(),
      instagram: String(req.body.instagram || '').trim(),
      facebook: String(req.body.facebook || '').trim(),
      youtube: String(req.body.youtube || '').trim(),
      whatsapp: String(req.body.socialWhatsapp || '').trim(),
      telegram: String(req.body.telegram || '').trim()
    };

    current.homeContent = {
      ...current.homeContent,
      smallHeading: String(req.body.smallHeading || current.homeContent.smallHeading).trim(),
      mainHeadingLine1: String(req.body.mainHeadingLine1 || current.homeContent.mainHeadingLine1).trim(),
      mainHeadingLine2Prefix: String(req.body.mainHeadingLine2Prefix || current.homeContent.mainHeadingLine2Prefix).trim(),
      mainHeadingHighlight: String(req.body.mainHeadingHighlight || current.homeContent.mainHeadingHighlight).trim(),
      supportingText: String(req.body.supportingText || current.homeContent.supportingText).trim()
    };

    current.pageContent = {
      aboutIntro: String(req.body.aboutIntro || current.pageContent.aboutIntro).trim(),
      whyChooseIntro: String(req.body.whyChooseIntro || current.pageContent.whyChooseIntro).trim(),
      partnershipIntro: String(req.body.partnershipIntro || current.pageContent.partnershipIntro).trim()
    };

    current.seo = {
      ...current.seo,
      homeTitle: String(req.body.homeTitle || current.seo.homeTitle).trim(),
      homeDescription: String(req.body.homeDescription || current.seo.homeDescription).trim(),
      productsTitle: String(req.body.productsTitle || current.seo.productsTitle).trim(),
      productsDescription: String(req.body.productsDescription || current.seo.productsDescription).trim(),
      contactTitle: String(req.body.contactTitle || current.seo.contactTitle).trim(),
      contactDescription: String(req.body.contactDescription || current.seo.contactDescription).trim()
    };

    await current.save();
    res.redirect('/admin/settings?msg=Website+settings+updated+successfully');
  } catch (err) {
    next(err);
  }
};
