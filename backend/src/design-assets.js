const fs = require('fs');
const path = require('path');
const rawCatalogue = require('../data/cake-assets.production.json');

const PUBLIC_DIR = path.resolve(__dirname, '../../public');

const ALLOWED_TYPES = new Set(['cake', 'decoration']);
const ALLOWED_CATEGORIES = new Set([
  'fish',
  'football',
  'car',
  'toppers',
  'flowers',
  'hearts',
  'stars',
  'balloons',
  'trains',
  'food',
  'nature',
  'vehicles',
  'candy-covered',
  'cream-cake',
  'chocolate-strawberry',
  'marzipan-holiday',
  'animal',
  'wedding',
]);

function isSafePublicPath(value) {
  if (value === null || value === undefined) return true;
  if (typeof value !== 'string' || !value.startsWith('/models/') || value.includes('\\')) return false;
  const normalized = path.posix.normalize(value);
  return normalized === value && !normalized.includes('..') && !path.posix.isAbsolute(value.slice(1));
}

function publicDiskPath(publicPath) {
  const relativePath = publicPath.replace(/^\//, '');
  const diskPath = path.resolve(PUBLIC_DIR, relativePath);
  if (!diskPath.startsWith(PUBLIC_DIR + path.sep)) {
    throw new Error(`[Design Assets] Public path escapes the public directory: "${publicPath}"`);
  }
  return diskPath;
}

function validateLicence(asset) {
  const license = asset.license;
  if (!license || typeof license !== 'object' || Array.isArray(license)) {
    throw new Error(`[Design Assets] Missing licence metadata for ID "${asset.id}"`);
  }
  for (const field of ['name', 'author', 'source']) {
    if (typeof license[field] !== 'string' || !license[field].trim() || license[field].length > 240) {
      throw new Error(`[Design Assets] Invalid licence ${field} for ID "${asset.id}"`);
    }
  }
}

function toPublicAsset(asset) {
  return {
    id: asset.id,
    name: asset.name,
    type: asset.type,
    category: asset.category,
    keywords: Array.isArray(asset.keywords) ? asset.keywords : [],
    colors: Array.isArray(asset.colors) ? asset.colors : [],
    modelPath: asset.modelPath,
    thumbnailPath: asset.thumbnailPath || null,
    price: asset.price,
    enabled: asset.enabled,
    conversionRequired: Boolean(asset.conversionRequired),
    fileSizeBytes: asset.fileSizeBytes,
    formattedSize: asset.formattedSize,
    license: asset.license,
    ...(asset.pricingStatus ? { pricingStatus: asset.pricingStatus } : {}),
    ...(typeof asset.provisionalPrice === 'number' ? { provisionalPrice: asset.provisionalPrice } : {}),
    ...(asset.defaultScale ? { defaultScale: asset.defaultScale } : {}),
    ...(asset.defaultRotation ? { defaultRotation: asset.defaultRotation } : {}),
    ...(asset.defaultPosition ? { defaultPosition: asset.defaultPosition } : {}),
    ...(asset.cameraTarget ? { cameraTarget: asset.cameraTarget } : {}),
  };
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateAndEnrichCatalogue() {
  const assets = rawCatalogue.assets || [];
  const validated = [];
  const seenIds = new Set();

  for (const asset of assets) {
    if (!asset || typeof asset !== 'object') {
      throw new Error('[Design Assets] Invalid asset entry encountered');
    }

    // 1. Unique ID
    if (typeof asset.id !== 'string' || !asset.id.trim() || seenIds.has(asset.id)) {
      throw new Error(`[Design Assets] Duplicate or invalid asset ID: "${asset.id}"`);
    }
    seenIds.add(asset.id);

    // 2. Valid name
    if (typeof asset.name !== 'string' || asset.name.trim().length < 1 || asset.name.length > 120) {
      throw new Error(`[Design Assets] Invalid asset name for ID "${asset.id}"`);
    }

    // 3. Allowed type
    if (!ALLOWED_TYPES.has(asset.type)) {
      throw new Error(`[Design Assets] Disallowed asset type "${asset.type}" for ID "${asset.id}"`);
    }

    // 4. Allowed category
    if (!ALLOWED_CATEGORIES.has(asset.category)) {
      throw new Error(`[Design Assets] Disallowed asset category "${asset.category}" for ID "${asset.id}"`);
    }

    // 5. Safe model path beginning with /models/ and no traversal
    if (!isSafePublicPath(asset.modelPath) || typeof asset.modelPath !== 'string') {
      throw new Error(`[Design Assets] Unsafe modelPath "${asset.modelPath}" for ID "${asset.id}"`);
    }
    if (!isSafePublicPath(asset.thumbnailPath)) {
      throw new Error(`[Design Assets] Unsafe thumbnailPath "${asset.thumbnailPath}" for ID "${asset.id}"`);
    }

    // 6. Existing public model path on disk
    const diskPath = publicDiskPath(asset.modelPath);
    if (!fs.existsSync(diskPath)) {
      throw new Error(`[Design Assets] Model file missing from public model path "${asset.modelPath}" for ID "${asset.id}"`);
    }

    // Precompute file size stats
    const stats = fs.statSync(diskPath);
    const fileSizeBytes = stats.size;
    const formattedSize = formatBytes(fileSizeBytes);

    // 7. Enabled boolean
    if (typeof asset.enabled !== 'boolean') {
      throw new Error(`[Design Assets] "enabled" must be boolean for ID "${asset.id}"`);
    }

    // 8. Price must be null or a valid non-negative number
    if (asset.price !== null && (!Number.isFinite(asset.price) || asset.price < 0)) {
      throw new Error(`[Design Assets] Invalid price for ID "${asset.id}". Must be null or >= 0.`);
    }

    validateLicence(asset);

    validated.push({
      ...asset,
      fileSizeBytes,
      formattedSize,
    });
  }

  return validated;
}

const VALIDATED_ASSETS = validateAndEnrichCatalogue();
const ASSETS_BY_ID = new Map(VALIDATED_ASSETS.map((a) => [a.id, a]));

// Startup summary log
const cakeTemplatesCount = VALIDATED_ASSETS.filter((a) => a.type === 'cake').length;
const decorationsCount = VALIDATED_ASSETS.filter((a) => a.type === 'decoration').length;
console.log(`[Design Assets] Loaded ${VALIDATED_ASSETS.length} validated 3D assets (${cakeTemplatesCount} cake templates, ${decorationsCount} decorations)`);

function getAllAssets(options = {}) {
  const { search, type, category, color, limit } = options;

  let results = VALIDATED_ASSETS.filter((a) => a.enabled && a.customerApproved !== false);

  if (type) {
    const normType = String(type).trim().toLowerCase();
    results = results.filter((a) => a.type.toLowerCase() === normType);
  }

  if (category) {
    const normCategory = String(category).trim().toLowerCase();
    results = results.filter((a) => a.category.toLowerCase() === normCategory);
  }

  if (color) {
    const normColor = String(color).trim().toLowerCase();
    results = results.filter(
      (a) =>
        (Array.isArray(a.colors) && a.colors.some((c) => String(c).toLowerCase().includes(normColor))) ||
        (Array.isArray(a.keywords) && a.keywords.some((k) => String(k).toLowerCase().includes(normColor)))
    );
  }

  if (search) {
    const query = String(search).trim().toLowerCase();
    results = results.filter((a) => {
      const matchName = a.name.toLowerCase().includes(query);
      const matchId = a.id.toLowerCase().includes(query);
      const matchCategory = a.category.toLowerCase().includes(query);
      const matchKeywords = Array.isArray(a.keywords) && a.keywords.some((k) => String(k).toLowerCase().includes(query));
      const matchColors = Array.isArray(a.colors) && a.colors.some((c) => String(c).toLowerCase().includes(query));
      return matchName || matchId || matchCategory || matchKeywords || matchColors;
    });
  }

  const total = results.length;

  if (limit) {
    const numLimit = parseInt(limit, 10);
    if (Number.isInteger(numLimit) && numLimit > 0) {
      results = results.slice(0, numLimit);
    }
  }

  const allTypes = [...ALLOWED_TYPES];
  const allCategories = [...ALLOWED_CATEGORIES];

  return {
    assets: results.map(toPublicAsset),
    total,
    types: allTypes,
    categories: allCategories,
  };
}

function getAssetById(id) {
  if (!id || typeof id !== 'string') return null;
  const asset = ASSETS_BY_ID.get(id.trim());
  if (!asset || !asset.enabled || asset.customerApproved === false) return null;
  return toPublicAsset(asset);
}

function getAllTemplates() {
  return VALIDATED_ASSETS.filter((a) => a.type === 'cake' && a.enabled && a.customerApproved !== false).map(toPublicAsset);
}

function getAllDecorations() {
  return VALIDATED_ASSETS.filter((a) => a.type === 'decoration' && a.enabled && a.customerApproved !== false).map(toPublicAsset);
}

function isValidTemplateId(id) {
  const asset = ASSETS_BY_ID.get(id);
  return Boolean(asset && asset.type === 'cake' && asset.enabled && asset.customerApproved !== false);
}

function isValidDecorationId(id) {
  const asset = ASSETS_BY_ID.get(id);
  return Boolean(asset && asset.type === 'decoration' && asset.enabled && asset.customerApproved !== false);
}

function getTemplateById(id) {
  const asset = ASSETS_BY_ID.get(id);
  if (asset && asset.type === 'cake' && asset.enabled && asset.customerApproved !== false) return toPublicAsset(asset);
  return null;
}

function getDecorationById(id) {
  const asset = ASSETS_BY_ID.get(id);
  if (asset && asset.type === 'decoration' && asset.enabled && asset.customerApproved !== false) return toPublicAsset(asset);
  return null;
}

module.exports = {
  getAllAssets,
  getAssetById,
  getAllTemplates,
  getAllDecorations,
  isValidTemplateId,
  isValidDecorationId,
  getTemplateById,
  getDecorationById,
  toPublicAsset,
  validateAndEnrichCatalogue,
  VALIDATED_ASSETS,
  ASSETS_BY_ID,
};
