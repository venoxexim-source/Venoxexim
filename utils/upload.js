const path = require('path');
const fs = require('fs');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif'
]);

function createImageUploader(prefix = 'image', maxSizeMb = 4) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext) ? ext : '.jpg';
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      cb(null, `${prefix}-${uniqueSuffix}${safeExt}`);
    }
  });

  return multer({
    storage,
    limits: {
      fileSize: maxSizeMb * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        return cb(new Error('Only JPG, PNG, WebP, or AVIF images are allowed.'));
      }
      cb(null, true);
    }
  });
}

const uploadProductImage = createImageUploader('product', 4);
const uploadCategoryImage = createImageUploader('category', 4);
const uploadBannerImage = createImageUploader('banner', 6);

module.exports = {
  uploadProductImage,
  uploadCategoryImage,
  uploadBannerImage
};
