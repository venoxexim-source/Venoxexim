const Category = require('../models/Category');
const { isDatabaseReady } = require('../config/database');
const { getSiteSettings } = require('../utils/defaultSettings');
const { resolveAboutImages } = require('../utils/aboutAssets');
const { resolveWhyChooseImages } = require('../utils/whyChooseAssets');
const { resolveGlobalPartnershipImages } = require('../utils/globalPartnershipAssets');
const { resolveContactAssets, COUNTRIES } = require('../utils/contactAssets');
const { resolveVerifiedProduct, resolveVerifiedCategory, getCatalogOptions } = require('../utils/catalogLookup');

function buildSeoLocals(settings, pageKey, pathUrl, overrides = {}) {
  const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
  const titleMap = {
    home: settings.seo.homeTitle,
    about: settings.seo.aboutTitle,
    products: settings.seo.productsTitle,
    why: settings.seo.whyTitle,
    partnership: settings.seo.partnershipTitle,
    contact: settings.seo.contactTitle,
    privacy: settings.seo.privacyTitle
  };
  const descMap = {
    home: settings.seo.homeDescription,
    about: settings.seo.aboutDescription,
    products: settings.seo.productsDescription,
    why: settings.seo.whyDescription,
    partnership: settings.seo.partnershipDescription,
    contact: settings.seo.contactDescription,
    privacy: settings.seo.privacyDescription
  };

  return {
    title: overrides.title || titleMap[pageKey] || 'VENOX EXIM | Indian Agricultural Exports',
    metaDescription: overrides.metaDescription || descMap[pageKey] || settings.seo.homeDescription,
    canonicalUrl: `${baseUrl}${pathUrl}`,
    ogImage: `${baseUrl}/images/home/hero-products.png`,
    baseUrl
  };
}

exports.getHome = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const seo = buildSeoLocals(settings, 'home', '/');
    res.render('pages/home', {
      ...seo,
      settings,
      activePage: 'home',
      isHomepage: true
    });
  } catch (err) {
    next(err);
  }
};

exports.getAbout = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const seo = buildSeoLocals(settings, 'about', '/about-us', {
      title: 'About Us | VENOX EXIM – Indian Agricultural Export Company',
      metaDescription:
        'Learn about VENOX EXIM, a Gujarat-based Indian agricultural export company connecting Indian agricultural suppliers with international markets through responsible sourcing and dependable export services.'
    });
    const aboutImages = resolveAboutImages();
    res.render('pages/about', {
      ...seo,
      settings,
      activePage: 'about',
      isHomepage: false,
      pageStylesheets: ['/css/about.css'],
      footerVariant: 'editorial-green',
      aboutImages
    });
  } catch (err) {
    next(err);
  }
};

exports.getWhyChooseUs = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const seo = buildSeoLocals(settings, 'why', '/why-choose-us', {
      title: 'Why Choose Us | VENOX EXIM – Indian Agricultural Export Company',
      metaDescription:
        'Discover why VENOX EXIM focuses on quality, reliable delivery, transparent business practices, agricultural expertise and lasting international trade partnerships.'
    });
    const whyImages = resolveWhyChooseImages();
    const showLegacyEmblem = true;

    res.render('pages/why-choose-us', {
      ...seo,
      settings,
      activePage: 'why-choose-us',
      isHomepage: false,
      pageStylesheets: ['/css/why-choose-us.css'],
      footerVariant: 'editorial-green',
      whyImages,
      showLegacyEmblem
    });
  } catch (err) {
    next(err);
  }
};

exports.getGlobalPartnership = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const seo = buildSeoLocals(settings, 'partnership', '/global-partnership', {
      title: 'Global Partnership | VENOX EXIM – International Agricultural Trade Partnerships',
      metaDescription:
        'Partner with VENOX EXIM for Indian agricultural sourcing, bulk supply, customized packaging, distribution opportunities and long-term international business relationships.'
    });
    const gpImages = resolveGlobalPartnershipImages();

    res.render('pages/global-partnership', {
      ...seo,
      settings,
      activePage: 'global-partnership',
      isHomepage: false,
      pageStylesheets: ['/css/global-partnership.css'],
      footerVariant: 'editorial-green',
      footerBottomTagline: "From India's Farms to the World.",
      gpImages
    });
  } catch (err) {
    next(err);
  }
};

exports.getContact = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const seo = buildSeoLocals(settings, 'contact', '/contact-us', {
      title: 'Contact Us | VENOX EXIM – Agricultural Export & Global Business Inquiries',
      metaDescription:
        'Contact VENOX EXIM, an Indian agricultural export company based in Surat, Gujarat, for product inquiries, international trade, distribution partnerships and global business opportunities.'
    });

    const rawType = String(req.query.inquiryType || '').toLowerCase().trim();
    const [verifiedProduct, verifiedCategoryQuery, catalogOptions] = await Promise.all([
      resolveVerifiedProduct(req.query.product),
      resolveVerifiedCategory(req.query.category),
      getCatalogOptions()
    ]);

    const resolvedCategory = verifiedProduct
      ? { slug: verifiedProduct.categorySlug, name: verifiedProduct.categoryName }
      : verifiedCategoryQuery;

    let inquiryType = 'General Inquiry';
    let inquirySource = 'contact-page';
    let prepopulatedMessage = '';

    if (rawType === 'global-partnership') {
      inquiryType = 'Global Partnership Inquiry';
      inquirySource = 'global-partnership-page';
      prepopulatedMessage =
        'I am interested in becoming a global distribution partner of VENOX EXIM. Please share further details regarding partnership opportunities and business collaboration.';
    } else if (verifiedProduct) {
      inquiryType = 'Product Inquiry';
      inquirySource = 'product-catalogue';
      prepopulatedMessage = `I am interested in importing ${verifiedProduct.name} (${verifiedProduct.categoryName}). Please share product specifications, packaging options, minimum order quantity and quotation.`;
    } else if (resolvedCategory || rawType === 'product') {
      inquiryType = 'Product Inquiry';
      inquirySource = 'product-catalogue';
      if (resolvedCategory) {
        prepopulatedMessage = `I am interested in importing products from your ${resolvedCategory.name} category. Please share product options, packaging details and export quotation.`;
      }
    }

    res.render('pages/contact', {
      ...seo,
      settings,
      activePage: 'contact',
      isHomepage: false,
      pageStylesheets: ['/css/contact.css'],
      footerVariant: 'editorial-green',
      footerBottomTagline: "From India's Farms to the World.",
      contactAssets: resolveContactAssets(),
      countries: COUNTRIES,
      catalogOptions,
      inquiryContext: {
        inquiryType,
        productSlug: verifiedProduct ? verifiedProduct.slug : '',
        productName: verifiedProduct ? verifiedProduct.name : '',
        productCategorySlug: resolvedCategory ? resolvedCategory.slug : '',
        productCategory: resolvedCategory ? resolvedCategory.name : '',
        inquirySource
      },
      formData: {
        fullName: '',
        phoneWhatsapp: '',
        email: '',
        country: '',
        productCategorySlug: resolvedCategory ? resolvedCategory.slug : '',
        productCategory: resolvedCategory ? resolvedCategory.name : '',
        productSlug: verifiedProduct ? verifiedProduct.slug : '',
        product: verifiedProduct ? verifiedProduct.name : '',
        requiredQuantity: '',
        deliveryPort: '',
        message: prepopulatedMessage
      },
      errors: [],
      successMessage: null,
      successRef: null
    });
  } catch (err) {
    next(err);
  }
};

exports.getPrivacyPolicy = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const seo = buildSeoLocals(settings, 'privacy', '/privacy-policy');
    res.render('pages/privacy-policy', {
      ...seo,
      settings,
      activePage: '',
      isHomepage: false
    });
  } catch (err) {
    next(err);
  }
};

exports.getSitemapXml = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
    const staticPaths = [
      '/',
      '/about-us',
      '/products',
      '/why-choose-us',
      '/global-partnership',
      '/contact-us',
      '/privacy-policy'
    ];

    let categories = [];
    if (isDatabaseReady()) {
      categories = await Category.findAll();
    }

    const today = new Date().toISOString().split('T')[0];
    const urls = [
      ...staticPaths.map((p) => ({ loc: `${baseUrl}${p}`, lastmod: today, priority: p === '/' ? '1.0' : '0.8' })),
      ...categories.map((c) => ({
        loc: `${baseUrl}/products/${c.slug}`,
        lastmod: c.updated_at ? new Date(c.updated_at).toISOString().split('T')[0] : today,
        priority: '0.7'
      }))
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n')}\n</urlset>`;

    res.type('application/xml').send(xml);
  } catch (err) {
    next(err);
  }
};

exports.getRobotsTxt = async (req, res) => {
  const settings = await getSiteSettings();
  const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
  const content = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    `Sitemap: ${baseUrl}/sitemap.xml`
  ].join('\n');

  res.type('text/plain').send(content);
};
