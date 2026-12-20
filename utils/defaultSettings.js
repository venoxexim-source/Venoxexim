const SiteSetting = require('../models/SiteSetting');
const { isDatabaseReady } = require('../config/database');

const DEFAULT_SETTINGS = {
  companyName: 'VENOX EXIM',
  countryOfOrigin: 'India',
  websiteUrl: 'https://venoxexim.com',
  address: '403, 4th Floor, Pavitraa Point, Near Savliya Circle, Yogi Chowk, Surat – 395010, Gujarat, India.',
  email: 'info@venoxexim.com',
  phone: '+91 96647 81530',
  whatsapp: '+91 96647 81530',
  socialLinks: {
    linkedin: '',
    instagram: '',
    facebook: '',
    youtube: '',
    whatsapp: 'https://wa.me/919664781530',
    telegram: ''
  },
  homeContent: {
    smallHeading: 'INDIAN AGRI EXPORTS',
    mainHeadingLine1: 'From India’s',
    mainHeadingLine2Prefix: 'Farms to the',
    mainHeadingHighlight: 'World.',
    supportingText: 'Connecting Indian Agriculture with Global Markets.',
    primaryCtaText: 'Explore Products',
    secondaryCtaText: 'Contact Us',
    heroBannerImage: '/images/home/hero-products.png',
    heroBannerAlt: 'Indian export spices including whole dried red chillies, coriander seeds, black pepper, green cardamom, turmeric powder, cinnamon, and star anise in wooden bowls and jute sacks',
    highlights: [
      { icon: 'leaf', text: 'Premium Quality Spices' },
      { icon: 'handshake', text: 'Direct from Indian Farms' },
      { icon: 'truck', text: 'On-Time Global Delivery' },
      { icon: 'shield', text: 'Quality & Food Safety' },
      { icon: 'globe', text: 'Trusted Export Partner' }
    ]
  },
  pageContent: {
    aboutIntro:
      'VENOX EXIM is an Indian agricultural export company headquartered in Surat, Gujarat, dedicated to connecting India’s agricultural producers with international buyers and distributors.',
    whyChooseIntro:
      'We combine direct farm-level sourcing across key Indian growing regions with disciplined export documentation, export-grade packaging, and reliable global logistics.',
    partnershipIntro:
      'VENOX EXIM collaborates with international importers, wholesalers, food processors, and regional distributors seeking consistent Indian agricultural supply.'
  },
  seo: {
    homeTitle: 'VENOX EXIM | Indian Agricultural Exports & Spices',
    homeDescription:
      'VENOX EXIM connects Indian agriculture with global markets. B2B exporter of Indian spices, pulses, oilseeds, groundnut, coconut, edible oils, fruits, and vegetables.',
    aboutTitle: 'About Us | VENOX EXIM — Indian Agri Exports',
    aboutDescription:
      'Learn about VENOX EXIM, an Indian agricultural export company in Surat, Gujarat connecting Indian farms with international markets.',
    productsTitle: 'Our Products | VENOX EXIM – Indian Agricultural Export Categories',
    productsDescription:
      'Browse VENOX EXIM B2B agricultural export categories across 16 Indian commodity sectors from spices, fruits, vegetables, and pulses to grains, organic fertilizers, dehydrated products, and processed foods.',
    whyTitle: 'Why Choose Us | VENOX EXIM',
    whyDescription:
      'Direct farm sourcing, food safety discipline, export packaging, and dependable international trade support from VENOX EXIM.',
    partnershipTitle: 'Global Partnership | VENOX EXIM',
    partnershipDescription:
      'Partner with VENOX EXIM as an international importer, distributor, or wholesale buyer for Indian agricultural commodities.',
    contactTitle: 'Contact Us & Buyer Inquiry | VENOX EXIM',
    contactDescription:
      'Submit a B2B agricultural export inquiry to VENOX EXIM in Surat, Gujarat, India. Direct phone, WhatsApp, and email contact.',
    privacyTitle: 'Privacy Policy | VENOX EXIM',
    privacyDescription:
      'Privacy policy governing buyer inquiries and business communications with VENOX EXIM.'
  }
};

async function getSiteSettings() {
  if (!isDatabaseReady()) {
    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  }

  try {
    let saved = await SiteSetting.getMain();
    if (!saved) {
      await SiteSetting.upsertMain(DEFAULT_SETTINGS);
      return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    }
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      socialLinks: { ...DEFAULT_SETTINGS.socialLinks, ...(saved.socialLinks || {}) },
      homeContent: { ...DEFAULT_SETTINGS.homeContent, ...(saved.homeContent || {}) },
      pageContent: { ...DEFAULT_SETTINGS.pageContent, ...(saved.pageContent || {}) },
      seo: { ...DEFAULT_SETTINGS.seo, ...(saved.seo || {}) }
    };
  } catch (err) {
    console.warn('[Settings] Falling back to default settings:', err.message);
    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  }
}

module.exports = {
  DEFAULT_SETTINGS,
  getSiteSettings
};
