// backend/src/gallery-storage.js
// Safe storage abstraction for product cake images and public inspiration gallery images

const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const multer = require('multer');

const CATALOG_DIR = path.resolve(__dirname, '..', 'public', 'catalog-cakes');
const GALLERY_DIR = path.resolve(__dirname, '..', 'public', 'gallery');
const PREVIEWS_DIR = path.resolve(__dirname, '..', 'public', 'generated-previews');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function ensureDirs() {
  if (!fs.existsSync(CATALOG_DIR)) fs.mkdirSync(CATALOG_DIR, { recursive: true });
  if (!fs.existsSync(GALLERY_DIR)) fs.mkdirSync(GALLERY_DIR, { recursive: true });
  if (!fs.existsSync(PREVIEWS_DIR)) fs.mkdirSync(PREVIEWS_DIR, { recursive: true });
}

ensureDirs();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB strict limit
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new Error('Unsupported file format. Only JPEG, PNG, and WebP images are allowed.'));
    }
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new Error('Unsupported file extension. Only .jpg, .jpeg, .png, and .webp are allowed.'));
    }
    cb(null, true);
  },
});

function saveCatalogImage({ buffer, originalFilename, mimetype }) {
  ensureDirs();
  const ext = (path.extname(originalFilename || '').toLowerCase().replace('.', '') || 'jpg');
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : mimetype === 'image/png' ? 'png' : mimetype === 'image/webp' ? 'webp' : 'jpg';
  const filename = `cake-product-${Date.now()}-${randomBytes(16).toString('hex')}.${safeExt}`;
  const filePath = path.resolve(CATALOG_DIR, filename);

  if (!filePath.startsWith(CATALOG_DIR)) {
    throw new Error('Invalid path traversal attempt');
  }

  fs.writeFileSync(filePath, buffer);
  return {
    filename,
    filePath,
    url: `/api/catalog/images/${filename}`,
  };
}

function saveGalleryAdminImage({ buffer, originalFilename, mimetype }) {
  ensureDirs();
  const ext = (path.extname(originalFilename || '').toLowerCase().replace('.', '') || 'jpg');
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : mimetype === 'image/png' ? 'png' : mimetype === 'image/webp' ? 'webp' : 'jpg';
  const filename = `gallery-admin-${Date.now()}-${randomBytes(16).toString('hex')}.${safeExt}`;
  const filePath = path.resolve(GALLERY_DIR, filename);

  if (!filePath.startsWith(GALLERY_DIR)) {
    throw new Error('Invalid path traversal attempt');
  }

  fs.writeFileSync(filePath, buffer);
  return {
    filename,
    filePath,
    url: `/api/gallery/images/${filename}`,
  };
}

/**
 * Creates an immutable published snapshot from an existing customer preview image.
 * Source is validated to reside strictly in PREVIEWS_DIR.
 */
function copyPreviewSnapshotToGallery(previewUrl) {
  ensureDirs();
  if (!previewUrl || typeof previewUrl !== 'string') {
    throw new Error('No valid preview image URL provided');
  }
  const sourceFilename = path.basename(previewUrl);
  const sourcePath = path.resolve(PREVIEWS_DIR, sourceFilename);

  if (!sourcePath.startsWith(PREVIEWS_DIR) || !fs.existsSync(sourcePath)) {
    throw new Error('Source preview image file does not exist or is invalid');
  }

  const ext = path.extname(sourceFilename).toLowerCase().replace('.', '') || 'jpg';
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : 'jpg';
  const targetFilename = `gallery-published-${Date.now()}-${randomBytes(16).toString('hex')}.${safeExt}`;
  const targetPath = path.resolve(GALLERY_DIR, targetFilename);

  if (!targetPath.startsWith(GALLERY_DIR)) {
    throw new Error('Invalid path traversal attempt');
  }

  fs.copyFileSync(sourcePath, targetPath);

  return {
    filename: targetFilename,
    filePath: targetPath,
    url: `/api/gallery/images/${targetFilename}`,
  };
}

async function removeCatalogImageIfUnreferenced(imageUrl, excludeCakeId, pool) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/api/catalog/images/')) {
    return;
  }
  const filename = path.basename(imageUrl);
  const filePath = path.resolve(CATALOG_DIR, filename);
  if (!filePath.startsWith(CATALOG_DIR)) return;

  try {
    const res = await pool.query(
      'SELECT id FROM product_cakes WHERE (image_url = $1 OR image_url LIKE $2) AND id <> $3 AND deleted_at IS NULL',
      [imageUrl, `%${filename}`, excludeCakeId || 0]
    );
    if (res.rows.length === 0) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  } catch (err) {
    console.error('Error in removeCatalogImageIfUnreferenced:', err.message);
  }
}

async function removeGalleryImageIfUnreferenced(imageUrl, excludeGalleryId, pool) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/api/gallery/images/')) {
    return;
  }
  const filename = path.basename(imageUrl);
  const filePath = path.resolve(GALLERY_DIR, filename);
  if (!filePath.startsWith(GALLERY_DIR)) return;

  try {
    const res = await pool.query(
      'SELECT id FROM cake_gallery_items WHERE (image_url = $1 OR image_url LIKE $2) AND id <> $3 AND deleted_at IS NULL',
      [imageUrl, `%${filename}`, excludeGalleryId || 0]
    );
    if (res.rows.length === 0) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  } catch (err) {
    console.error('Error in removeGalleryImageIfUnreferenced:', err.message);
  }
}

module.exports = {
  CATALOG_DIR,
  GALLERY_DIR,
  PREVIEWS_DIR,
  upload,
  saveCatalogImage,
  saveGalleryAdminImage,
  copyPreviewSnapshotToGallery,
  removeCatalogImageIfUnreferenced,
  removeGalleryImageIfUnreferenced,
};

