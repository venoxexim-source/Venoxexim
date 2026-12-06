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
    productsTitle: 'Export Product Catalogue | VENOX EXIM',
    productsDescription:
      'Browse VENOX EXIM B2B agricultural export categories: Spices, Vegetables, Fruits, Pulses, Oilseeds & Seeds, Groundnut, Coconut, Edible Oils, Tea & Coffee.',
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

const DEFAULT_CATEGORIES = [
  { name: 'Spices', slug: 'spices', description: 'Whole and ground Indian spices sourced directly from primary spice belts.', displayOrder: 1 },
  { name: 'Vegetables', slug: 'vegetables', description: 'Export-grade fresh and dehydrated Indian vegetables.', displayOrder: 2 },
  { name: 'Fruits', slug: 'fruits', description: 'Seasonal Indian tropical and orchard fruits packed for international transit.', displayOrder: 3 },
  { name: 'Pulses', slug: 'pulses', description: 'Cleaned and graded Indian pulses and lentils for wholesale buyers.', displayOrder: 4 },
  { name: 'Oilseeds & Seeds', slug: 'oilseeds-and-seeds', description: 'Machine-cleaned oilseeds and culinary seeds from Gujarat and Rajasthan.', displayOrder: 5 },
  { name: 'Groundnut', slug: 'groundnut', description: 'Bold, Java, and blanched Indian groundnuts for global food processors.', displayOrder: 6 },
  { name: 'Coconut', slug: 'coconut', description: 'Semi-husked coconuts, desiccated coconut, and coconut-derived commodities.', displayOrder: 7 },
  { name: 'Edible Oils', slug: 'edible-oils', description: 'Refined and cold-pressed agricultural edible oils in export packaging.', displayOrder: 8 },
  { name: 'Tea & Coffee', slug: 'tea-and-coffee', description: 'Single-origin Indian tea leaves and aromatic coffee beans.', displayOrder: 9 }
];

const DEFAULT_PRODUCTS = [
  { name: 'Whole Dried Red Chillies', slug: 'whole-dried-red-chillies', categorySlug: 'spices', image: '/images/products/red-chillies.jpg', altText: 'Indian whole dried red chillies in wooden bowl and jute sack', displayOrder: 1 },
  { name: 'Turmeric Powder & Fingers', slug: 'turmeric-powder-and-fingers', categorySlug: 'spices', image: '/images/products/turmeric.jpg', altText: 'Golden Indian turmeric powder and dried turmeric fingers', displayOrder: 2 },
  { name: 'Green Cardamom Pods', slug: 'green-cardamom-pods', categorySlug: 'spices', image: '/images/products/cardamom-pepper.jpg', altText: 'Indian green cardamom pods and black peppercorns', displayOrder: 3 },
  { name: 'Black Peppercorns', slug: 'black-peppercorns', categorySlug: 'spices', image: '/images/products/cardamom-pepper.jpg', altText: 'Whole Indian black peppercorns for export', displayOrder: 4 },
  { name: 'Cumin Seeds', slug: 'cumin-seeds', categorySlug: 'spices', image: '/images/products/cumin-coriander.jpg', altText: 'Cleaned Indian cumin seeds in wooden bowl', displayOrder: 5 },
  { name: 'Coriander Seeds', slug: 'coriander-seeds', categorySlug: 'spices', image: '/images/products/cumin-coriander.jpg', altText: 'Whole golden Indian coriander seeds', displayOrder: 6 },
  { name: 'Cinnamon & Star Anise', slug: 'cinnamon-and-star-anise', categorySlug: 'spices', image: '/images/home/hero-products.webp', altText: 'Export quality cinnamon quills and whole star anise', displayOrder: 7 },
  { name: 'Red Chilli Flakes', slug: 'red-chilli-flakes', categorySlug: 'spices', image: '/images/products/red-chillies.jpg', altText: 'Crushed Indian red chilli flakes for wholesale spice buyers', displayOrder: 8 },
  { name: 'Fresh Red Onions', slug: 'fresh-red-onions', categorySlug: 'vegetables', image: '/images/products/vegetables.jpg', altText: 'Indian export-grade fresh red onions and vegetables', displayOrder: 9 },
  { name: 'Fresh Indian Mangoes', slug: 'fresh-indian-mangoes', categorySlug: 'fruits', image: '/images/products/placeholder-agri.svg', altText: 'Export-grade Indian tropical fruits', displayOrder: 10 },
  { name: 'Kabuli Chickpeas & Lentils', slug: 'kabuli-chickpeas-and-lentils', categorySlug: 'pulses', image: '/images/products/pulses.jpg', altText: 'Cleaned Indian pulses and chickpeas for B2B export', displayOrder: 11 },
  { name: 'Natural Sesame Seeds', slug: 'natural-sesame-seeds', categorySlug: 'oilseeds-and-seeds', image: '/images/products/oilseeds.jpg', altText: 'Export quality Indian sesame and oilseeds', displayOrder: 12 },
  { name: 'Bold & Java Groundnut Kernels', slug: 'bold-java-groundnut-kernels', categorySlug: 'groundnut', image: '/images/products/groundnut.jpg', altText: 'Indian Bold and Java groundnut kernels', displayOrder: 13 },
  { name: 'Semi-Husked Coconut', slug: 'semi-husked-coconut', categorySlug: 'coconut', image: '/images/products/coconut.jpg', altText: 'Indian export quality semi-husked coconuts', displayOrder: 14 },
  { name: 'Cold-Pressed Groundnut & Sesame Oil', slug: 'cold-pressed-groundnut-sesame-oil', categorySlug: 'edible-oils', image: '/images/products/edible-oils.jpg', altText: 'Pure Indian edible oils in export packaging', displayOrder: 15 },
  { name: 'Assam CTC & Orthodox Tea', slug: 'assam-ctc-orthodox-tea', categorySlug: 'tea-and-coffee', image: '/images/products/tea-coffee.jpg', altText: 'Indian export tea leaves and coffee beans', displayOrder: 16 }
];

async function getSiteSettings() {
  if (!isDatabaseReady()) {
    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  }

  try {
    let doc = await SiteSetting.findOne({ key: 'main' }).lean();
    if (!doc) {
      doc = await SiteSetting.create({ key: 'main', ...DEFAULT_SETTINGS });
      return doc.toObject();
    }
    return doc;
  } catch (err) {
    console.warn('[Settings] Falling back to default settings:', err.message);
    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  }
}

module.exports = {
  DEFAULT_SETTINGS,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  getSiteSettings
};
