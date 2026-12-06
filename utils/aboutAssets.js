const fs = require('fs');
const path = require('path');

const ABOUT_IMAGE_SLOTS = [
  { key: 'indianFarmer', file: 'indian-farmer.webp' },
  { key: 'ourStory', file: 'our-story.webp' },
  { key: 'gujaratHeritage', file: 'gujarat-heritage.webp' },
  { key: 'globalVisionMap', file: 'global-vision-map.webp' },
  { key: 'exportProcess', file: 'export-process.webp' },
  { key: 'globalFuture', file: 'global-future.webp' }
];

const ABOUT_IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'about');

/**
 * Resolves each About Us photographic slot to its supplied image file in public/images/about/.
 */
function resolveAboutImages() {
  const resolved = { missingAssets: [] };

  for (const slot of ABOUT_IMAGE_SLOTS) {
    const baseName = slot.file.replace(/\.webp$/, '');
    const candidates = [`${baseName}.webp`, `${baseName}.avif`, `${baseName}.jpg`, `${baseName}.png`];
    const found = candidates.find((name) => fs.existsSync(path.join(ABOUT_IMG_DIR, name)));

    if (found) {
      resolved[slot.key] = `/images/about/${found}`;
    } else {
      resolved[slot.key] = '';
      resolved.missingAssets.push(`public/images/about/${slot.file}`);
    }
  }

  return resolved;
}

module.exports = {
  ABOUT_IMAGE_SLOTS,
  resolveAboutImages
};
