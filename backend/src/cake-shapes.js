// backend/src/cake-shapes.js
// Authoritative procedural cake shape registry for Cakelytix

const APPROVED_SHAPES = [
  {
    id: 'shape-round',
    legacyAliases: ['round'],
    name: 'Round',
    description: 'Classic circular cylindrical cake tiers. Timeless, balanced, and perfect for all occasions.',
    surcharge: 0,
    minDiameter: 5,
    maxDiameter: 14,
    defaultDiameter: 8,
    minHeight: 0.35,
    maxHeight: 0.85,
    defaultHeight: 0.55,
    available: true,
  },
  {
    id: 'shape-square',
    legacyAliases: ['square'],
    name: 'Square',
    description: 'Crisp four-cornered modern silhouette with clean edges and contemporary presentation.',
    surcharge: 350,
    minDiameter: 5,
    maxDiameter: 14,
    defaultDiameter: 8,
    minHeight: 0.35,
    maxHeight: 0.85,
    defaultHeight: 0.55,
    available: true,
  },
  {
    id: 'shape-rectangle',
    legacyAliases: ['rectangle'],
    name: 'Rectangle',
    description: 'Generous rectangular sheet-style cake for large celebrations and events.',
    surcharge: null,
    minDiameter: 6,
    maxDiameter: 14,
    defaultDiameter: 9,
    minHeight: 0.35,
    maxHeight: 0.85,
    defaultHeight: 0.55,
    available: true,
  },
  {
    id: 'shape-heart',
    legacyAliases: ['heart'],
    name: 'Heart',
    description: 'Romantic hand-sculpted heart contour, popular for anniversaries, Valentine’s, and weddings.',
    surcharge: 500,
    minDiameter: 6,
    maxDiameter: 12,
    defaultDiameter: 8,
    minHeight: 0.35,
    maxHeight: 0.85,
    defaultHeight: 0.55,
    available: true,
  },
  {
    id: 'shape-oval',
    legacyAliases: ['oval'],
    name: 'Oval',
    description: 'Graceful elongated curves offering an elegant alternative to round tiers.',
    surcharge: null,
    minDiameter: 6,
    maxDiameter: 13,
    defaultDiameter: 8.5,
    minHeight: 0.35,
    maxHeight: 0.85,
    defaultHeight: 0.55,
    available: true,
  },
  {
    id: 'shape-hexagon',
    legacyAliases: ['hexagon'],
    name: 'Hexagon',
    description: 'Geometric 6-sided artisanal tiers designed for modern architectural cake styling.',
    surcharge: null,
    minDiameter: 6,
    maxDiameter: 13,
    defaultDiameter: 8,
    minHeight: 0.35,
    maxHeight: 0.85,
    defaultHeight: 0.55,
    available: true,
  },
];

const SHAPE_BY_KEY = new Map();
APPROVED_SHAPES.forEach((shape) => {
  SHAPE_BY_KEY.set(shape.id, shape);
  shape.legacyAliases.forEach((alias) => SHAPE_BY_KEY.set(alias, shape));
});

function getShapeById(shapeId) {
  if (typeof shapeId !== 'string') return null;
  return SHAPE_BY_KEY.get(shapeId.toLowerCase()) || null;
}

function normalizeShapeId(shapeId) {
  const shape = getShapeById(shapeId);
  return shape ? shape.id : 'shape-round';
}

function isValidShapeId(shapeId) {
  return Boolean(getShapeById(shapeId));
}

function getShapeSurcharge(shapeId) {
  const shape = getShapeById(shapeId);
  return shape ? shape.surcharge : null;
}

module.exports = {
  APPROVED_SHAPES,
  getShapeById,
  normalizeShapeId,
  isValidShapeId,
  getShapeSurcharge,
};
