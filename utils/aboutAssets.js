const fs = require('fs');
const path = require('path');

const ABOUT_IMAGE_SLOTS = [
  { key: 'indianFarmer', file: 'indian-farmer.webp', label: 'Indian farmer in green agricultural field' },
  { key: 'ourStory', file: 'our-story.webp', label: 'Indian agricultural marketplace discussion' },
  { key: 'gujaratHeritage', file: 'gujarat-heritage.webp', label: 'Statue of Unity and Gujarat farmland' },
  { key: 'productSourcing', file: 'product-sourcing.webp', label: 'Step 01 — Product Sourcing' },
  { key: 'qualityInspection', file: 'quality-inspection.webp', label: 'Step 02 — Quality Inspection' },
  { key: 'processingPackaging', file: 'processing-packaging.webp', label: 'Step 03 — Processing & Packaging' },
  { key: 'documentationCompliance', file: 'documentation-compliance.webp', label: 'Step 04 — Documentation & Compliance' },
  { key: 'shipmentDelivery', file: 'shipment-delivery.webp', label: 'Step 05 — Shipment & Delivery' },
  { key: 'globalFuture', file: 'global-future.webp', label: 'International trade and global markets' }
];

const ABOUT_IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'about');

/**
 * Resolves each About Us photographic slot to a real .webp/.avif/.jpg/.png file
 * if present in public/images/about/, or to its clean SVG slot placeholder.
 */
function resolveAboutImages() {
  const resolved = {
    globalVisionMap: '/images/about/global-vision-map.svg',
    missingAssets: []
  };

  for (const slot of ABOUT_IMAGE_SLOTS) {
    const baseName = slot.file.replace(/\.webp$/, '');
    const candidates = [`${baseName}.webp`, `${baseName}.avif`, `${baseName}.jpg`, `${baseName}.png`];
    const found = candidates.find((name) => fs.existsSync(path.join(ABOUT_IMG_DIR, name)));

    if (found) {
      resolved[slot.key] = `/images/about/${found}`;
    } else {
      resolved[slot.key] = `/images/about/${baseName}-placeholder.svg`;
      resolved.missingAssets.push(`public/images/about/${slot.file}`);
    }
  }

  return resolved;
}

module.exports = {
  ABOUT_IMAGE_SLOTS,
  resolveAboutImages
};
