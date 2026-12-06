const fs = require('fs');
const path = require('path');

const WHY_CHOOSE_IMAGE_SLOTS = [
  { key: 'qualityAndReliability', file: 'quality-and-reliability.webp' },
  { key: 'farmerPartnership', file: 'farmer-partnership.webp' },
  { key: 'internationalPartnership', file: 'international-business-partnership.webp' },
  { key: 'agriculturalExpertise', file: 'agricultural-expertise.webp' }
];

const WHY_IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'why-choose-us');

/**
 * Resolves Why Choose Us images (.webp, .avif, .jpg, .png) dynamically.
 */
function resolveWhyChooseImages() {
  const resolved = {
    clientEmblem: '/images/why-choose-us/client-emblem.webp',
    goldLaurelLeft: '/images/why-choose-us/gold-laurel-left.svg',
    goldLaurelRight: '/images/why-choose-us/gold-laurel-right.svg',
    icons: {
      knowledge: '/images/why-choose-us/icons/agricultural-knowledge.svg',
      experience: '/images/why-choose-us/icons/farming-experience.svg',
      assessment: '/images/why-choose-us/icons/crop-assessment.svg',
      selection: '/images/why-choose-us/icons/product-selection.svg',
      decisions: '/images/why-choose-us/icons/sourcing-decisions.svg'
    },
    missingAssets: []
  };

  for (const slot of WHY_CHOOSE_IMAGE_SLOTS) {
    const baseName = slot.file.replace(/\.webp$/, '');
    const candidates = [`${baseName}.webp`, `${baseName}.avif`, `${baseName}.jpg`, `${baseName}.png`];
    const found = candidates.find((name) => fs.existsSync(path.join(WHY_IMG_DIR, name)));
    if (found) {
      resolved[slot.key] = `/images/why-choose-us/${found}`;
    } else {
      resolved[slot.key] = '';
      resolved.missingAssets.push(`public/images/why-choose-us/${slot.file}`);
    }
  }

  return resolved;
}

module.exports = {
  WHY_CHOOSE_IMAGE_SLOTS,
  resolveWhyChooseImages
};
