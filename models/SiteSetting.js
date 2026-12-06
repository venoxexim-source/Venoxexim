const mongoose = require('mongoose');

const highlightSchema = new mongoose.Schema(
  {
    icon: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true, maxlength: 80 }
  },
  { _id: false }
);

const siteSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'main',
      unique: true
    },
    companyName: { type: String, default: 'VENOX EXIM' },
    countryOfOrigin: { type: String, default: 'India' },
    websiteUrl: { type: String, default: 'https://venoxexim.com' },
    address: {
      type: String,
      default: '403, 4th Floor, Pavitraa Point, Near Savliya Circle, Yogi Chowk, Surat – 395010, Gujarat, India.'
    },
    email: { type: String, default: 'info@venoxexim.com' },
    phone: { type: String, default: '+91 96647 81530' },
    whatsapp: { type: String, default: '+91 96647 81530' },
    socialLinks: {
      linkedin: { type: String, default: '' },
      instagram: { type: String, default: '' },
      facebook: { type: String, default: '' },
      youtube: { type: String, default: '' },
      whatsapp: { type: String, default: 'https://wa.me/919664781530' },
      telegram: { type: String, default: '' }
    },
    homeContent: {
      smallHeading: { type: String, default: 'INDIAN AGRI EXPORTS' },
      mainHeadingLine1: { type: String, default: 'From India’s' },
      mainHeadingLine2Prefix: { type: String, default: 'Farms to the' },
      mainHeadingHighlight: { type: String, default: 'World.' },
      supportingText: { type: String, default: 'Connecting Indian Agriculture with Global Markets.' },
      primaryCtaText: { type: String, default: 'Explore Products' },
      secondaryCtaText: { type: String, default: 'Contact Us' },
      highlights: {
        type: [highlightSchema],
        default: [
          { icon: 'leaf', text: 'Premium Quality Spices' },
          { icon: 'handshake', text: 'Direct from Indian Farms' },
          { icon: 'truck', text: 'On-Time Global Delivery' },
          { icon: 'shield', text: 'Quality & Food Safety' },
          { icon: 'globe', text: 'Trusted Export Partner' }
        ]
      }
    },
    pageContent: {
      aboutIntro: {
        type: String,
        default: 'VENOX EXIM is an Indian agricultural export company headquartered in Surat, Gujarat, dedicated to connecting India’s agricultural producers with international buyers and distributors.'
      },
      whyChooseIntro: {
        type: String,
        default: 'We combine direct farm-level sourcing across key Indian growing regions with disciplined export documentation, export-grade packaging, and reliable global logistics.'
      },
      partnershipIntro: {
        type: String,
        default: 'VENOX EXIM collaborates with international importers, wholesalers, food processors, and regional distributors seeking consistent Indian agricultural supply.'
      }
    },
    seo: {
      homeTitle: { type: String, default: 'VENOX EXIM | Indian Agricultural Exports & Spices' },
      homeDescription: {
        type: String,
        default: 'VENOX EXIM connects Indian agriculture with global markets. B2B exporter of Indian spices, pulses, oilseeds, groundnut, coconut, edible oils, fruits, and vegetables.'
      },
      aboutTitle: { type: String, default: 'About Us | VENOX EXIM — Indian Agri Exports' },
      aboutDescription: {
        type: String,
        default: 'Learn about VENOX EXIM, an Indian agricultural export company in Surat, Gujarat connecting Indian farms with international markets.'
      },
      productsTitle: { type: String, default: 'Export Product Catalogue | VENOX EXIM' },
      productsDescription: {
        type: String,
        default: 'Browse VENOX EXIM B2B agricultural export categories: Spices, Vegetables, Fruits, Pulses, Oilseeds & Seeds, Groundnut, Coconut, Edible Oils, Tea & Coffee.'
      },
      whyTitle: { type: String, default: 'Why Choose Us | VENOX EXIM' },
      whyDescription: {
        type: String,
        default: 'Direct farm sourcing, food safety discipline, export packaging, and dependable international trade support from VENOX EXIM.'
      },
      partnershipTitle: { type: String, default: 'Global Partnership | VENOX EXIM' },
      partnershipDescription: {
        type: String,
        default: 'Partner with VENOX EXIM as an international importer, distributor, or wholesale buyer for Indian agricultural commodities.'
      },
      contactTitle: { type: String, default: 'Contact Us & Buyer Inquiry | VENOX EXIM' },
      contactDescription: {
        type: String,
        default: 'Submit a B2B agricultural export inquiry to VENOX EXIM in Surat, Gujarat, India. Direct phone, WhatsApp, and email contact.'
      },
      privacyTitle: { type: String, default: 'Privacy Policy | VENOX EXIM' },
      privacyDescription: {
        type: String,
        default: 'Privacy policy governing buyer inquiries and business communications with VENOX EXIM.'
      }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('SiteSetting', siteSettingSchema);
