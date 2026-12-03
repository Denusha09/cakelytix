// src/types/cakeShapes.ts
// Frontend procedural cake shapes registry & metadata

export type CakeShapeId =
  | 'shape-round'
  | 'shape-square'
  | 'shape-rectangle'
  | 'shape-heart'
  | 'shape-oval'
  | 'shape-hexagon';

export type LegacyCakeShape = 'round' | 'square' | 'rectangle' | 'heart' | 'oval' | 'hexagon';

export type SupportedShapeId = CakeShapeId | LegacyCakeShape;

export interface CakeShapeDefinition {
  id: CakeShapeId;
  legacyAliases: string[];
  name: string;
  description: string;
  surcharge: number | null;
  minDiameter: number;
  maxDiameter: number;
  defaultDiameter: number;
  minHeight: number;
  maxHeight: number;
  defaultHeight: number;
  aspectRatio?: number; // width to depth ratio for rectangle (e.g. 1.35)
  available: boolean;
}

export const APPROVED_SHAPES: CakeShapeDefinition[] = [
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
    aspectRatio: 1.35,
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
    aspectRatio: 1.28,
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

const SHAPE_MAP = new Map<string, CakeShapeDefinition>();
APPROVED_SHAPES.forEach((s) => {
  SHAPE_MAP.set(s.id, s);
  s.legacyAliases.forEach((alias) => SHAPE_MAP.set(alias, s));
});

export function getShapeDefinition(shapeId?: string): CakeShapeDefinition {
  if (!shapeId) return APPROVED_SHAPES[0];
  return SHAPE_MAP.get(shapeId.toLowerCase()) || APPROVED_SHAPES[0];
}

export function normalizeShapeId(shapeId?: string): CakeShapeId {
  const def = getShapeDefinition(shapeId);
  return def.id;
}

export function isValidShapeId(shapeId?: string): boolean {
  if (!shapeId) return false;
  return SHAPE_MAP.has(shapeId.toLowerCase());
}
