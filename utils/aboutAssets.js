const fs = require('fs');
const path = require('path');

const ABOUT_IMAGE_SLOTS = [
  { key: 'indianFarmer', file: 'indian-farmer.png' },
  { key: 'ourStory', file: 'our-story.png' },
  { key: 'gujaratHeritage', file: 'gujarat-heritage.png' },
  { key: 'globalVisionMap', file: 'global-vision-map.png' },
  { key: 'exportProcess', file: 'export-process.png' },
  { key: 'globalFuture', file: 'global-future.png' }
];

const ABOUT_IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'about');

/**
 * Resolves each About Us photographic slot to the supplied PNG assets in public/images/about/.
 */
function resolveAboutImages() {
  const resolved = { missingAssets: [] };

  for (const slot of ABOUT_IMAGE_SLOTS) {
    const baseName = slot.file.replace(/\.(png|webp|jpg)$/, '');
    const candidates = [`${baseName}.png`, `${baseName}.webp`, `${baseName}.avif`, `${baseName}.jpg`];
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
