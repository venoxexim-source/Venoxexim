const fs = require('fs');
const path = require('path');

const GP_IMAGE_SLOTS = [
  { key: 'globalMap', file: 'global-connectivity-map.webp', fallbackSvg: 'global-connectivity-map.svg' },
  { key: 'internationalNetwork', file: 'international-business-network.webp' },
  { key: 'processingPackaging', file: 'processing-and-packaging.webp' },
  { key: 'distributionPartner', file: 'global-distribution-partner.webp' },
  { key: 'businessMeeting', file: 'international-business-meeting.webp' }
];

const GP_IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'global-partnership');

/**
 * Resolves Global Partnership images (.webp, .avif, .jpg, .png, or .svg) dynamically.
 */
function resolveGlobalPartnershipImages() {
  const resolved = { missingAssets: [] };

  for (const slot of GP_IMAGE_SLOTS) {
    const baseName = slot.file.replace(/\.webp$/, '');
    const candidates = [`${baseName}.png`, `${baseName}.webp`, `${baseName}.avif`, `${baseName}.jpg`];
    if (slot.fallbackSvg) {
      candidates.push(slot.fallbackSvg);
    }

    const found = candidates.find((name) => fs.existsSync(path.join(GP_IMG_DIR, name)));
    if (found) {
      resolved[slot.key] = `/images/global-partnership/${found}`;
    } else {
      resolved[slot.key] = '';
      resolved.missingAssets.push(`public/images/global-partnership/${slot.file}`);
    }
  }

  return resolved;
}

module.exports = {
  GP_IMAGE_SLOTS,
  resolveGlobalPartnershipImages
};
