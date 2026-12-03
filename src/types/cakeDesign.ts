import type { CakeShapeId, LegacyCakeShape } from './cakeShapes';

export type CakeShape = 'round' | 'square' | 'heart' | 'hexagon' | 'oval' | 'rectangle';
export type CakeSize = '6' | '8' | '10' | '12';
export type FrostingStyle = 'smooth' | 'rosette' | 'drip' | 'sculpted';
export type FrostingTexture = 'smooth' | 'rustic' | 'naked' | 'semi-naked' | 'ombre' | 'marble' | 'watercolor' | 'galaxy' | 'gold-leaf' | 'silver-leaf' | 'pearl' | 'velvet' | 'mirror-glaze';
export type FillingType = 'vanilla' | 'chocolate' | 'strawberry' | 'lemon' | 'caramel';
export type DecorationType = 'none' | 'cherries' | 'flowers' | 'orchids' | 'leaves' | 'pearls' | 'sprinkles' | 'chocolate' | 'macarons' | 'cookies' | 'oreos' | 'kitkat' | 'donuts' | 'gold-balls' | 'silver-balls' | 'stars' | 'hearts' | 'ribbons' | 'bows' | 'crown';
export type BorderStyle = 'plain' | 'pearl' | 'ribbon';
export type TopperType = 'none' | 'candles' | 'spark-candles' | 'figurine' | 'heart' | 'star' | 'grad-cap' | 'number' | 'photo' | 'custom';
export type OccasionType = 'birthday' | 'wedding' | 'anniversary' | 'corporate' | 'baby-shower' | 'graduation';
export type LightingMode = 'studio' | 'day' | 'sunset' | 'candlelit' | 'wedding' | 'outdoor' | 'night' | 'cool';
export type CakeStand = 'silver' | 'marble' | 'wood';
export type StudioBackdrop = 'none' | 'party' | 'wedding' | 'bakery' | 'outdoor' | 'night';
export type MessageFont = 'cursive' | 'serif' | 'sans';

export interface CakeDesign {
  occasion: OccasionType;
  size: CakeSize;
  shape: CakeShape;
  tiers: number;
  tierHeight: number;
  tierTaper: number;
  frostingColor: string;
  frostingFlavor: string;
  frostingStyle: FrostingStyle;
  frostingTexture: FrostingTexture;
  ombreColor: string;
  filling: FillingType;
  borderStyle: BorderStyle;
  accentColor: string;
  decoration: DecorationType;
  decorationColor: string;
  topper: TopperType;
  topperNumber: number;
  message: string;
  messageFont: MessageFont;
  messageColor: string;
  lightingMode: LightingMode;
  cakeStand: CakeStand;
  backdrop: StudioBackdrop;
  isRotating: boolean;
  eggless: boolean;
  nutFree: boolean;
  glutenFree: boolean;
}

export const OCCASIONS: { id: OccasionType; label: string }[] = [
  { id: 'birthday', label: 'Birthday' },
  { id: 'wedding', label: 'Wedding' },
  { id: 'anniversary', label: 'Anniversary' },
  { id: 'corporate', label: 'Corporate' },
  { id: 'baby-shower', label: 'Baby Shower' },
  { id: 'graduation', label: 'Graduation' },
];

export const CAKE_SIZES: { id: CakeSize; label: string; serves: string; priceAdd: number; scale: number }[] = [
  { id: '6', label: '6 inch', serves: '6–8', priceAdd: 0, scale: 0.82 },
  { id: '8', label: '8 inch', serves: '10–14', priceAdd: 8, scale: 1 },
  { id: '10', label: '10 inch', serves: '18–24', priceAdd: 18, scale: 1.14 },
  { id: '12', label: '12 inch', serves: '28–36', priceAdd: 32, scale: 1.28 },
];

export const FROSTING_COLORS = [
  { name: 'Strawberry Cream', hex: '#f472b6' },
  { name: 'Belgian Chocolate', hex: '#78350f' },
  { name: 'Classic Vanilla', hex: '#fef08a' },
  { name: 'Mint Swirl', hex: '#86efac' },
  { name: 'Lavender Berry', hex: '#c084fc' },
  { name: 'Ivory Silk', hex: '#fff7ed' },
  { name: 'Midnight Cocoa', hex: '#18110d' },
  { name: 'Ocean Blue', hex: '#38bdf8' },
];

export const ACCENT_COLORS = [
  { name: 'White', hex: '#ffffff' },
  { name: 'Gold', hex: '#d4a03a' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Sage', hex: '#4a7c59' },
  { name: 'Chocolate', hex: '#5c3d2e' },
  { name: 'Silver', hex: '#cbd5e1' },
];

export const DECORATION_COLORS = [
  { name: 'Classic Red', hex: '#dc2626' },
  { name: 'Blush Pink', hex: '#f9a8d4' },
  { name: 'Gold', hex: '#eab308' },
  { name: 'White', hex: '#fafafa' },
  { name: 'Chocolate', hex: '#3d2314' },
  { name: 'Royal Blue', hex: '#2563eb' },
];

export const FILLINGS: { id: FillingType; label: string; color: string; priceAdd: number }[] = [
  { id: 'vanilla', label: 'Vanilla Bean', color: '#fef3c7', priceAdd: 0 },
  { id: 'chocolate', label: 'Chocolate Ganache', color: '#3d2314', priceAdd: 3 },
  { id: 'strawberry', label: 'Strawberry Compote', color: '#fda4af', priceAdd: 3.5 },
  { id: 'lemon', label: 'Lemon Curd', color: '#fde047', priceAdd: 3 },
  { id: 'caramel', label: 'Salted Caramel', color: '#c2853a', priceAdd: 4 },
];

export const FROSTING_STYLES: { id: FrostingStyle; label: string; priceAdd: number }[] = [
  { id: 'smooth', label: 'Smooth Buttercream', priceAdd: 0 },
  { id: 'rosette', label: 'Rosette Piping', priceAdd: 6 },
  { id: 'drip', label: 'Chocolate Drip', priceAdd: 8 },
  { id: 'sculpted', label: 'Sculpted Icing', priceAdd: 10 },
];

export const FROSTING_TEXTURES: { id: FrostingTexture; label: string; priceAdd: number }[] = [
  { id: 'smooth', label: 'Classic Smooth', priceAdd: 0 },
  { id: 'rustic', label: 'Rustic Spatula', priceAdd: 0 },
  { id: 'naked', label: 'Naked Layers', priceAdd: 4 },
  { id: 'semi-naked', label: 'Semi Naked', priceAdd: 5 },
  { id: 'ombre', label: 'Ombré Blend', priceAdd: 8 },
  { id: 'marble', label: 'Marble Swirl', priceAdd: 9 },
  { id: 'watercolor', label: 'Watercolor Wash', priceAdd: 8 },
  { id: 'galaxy', label: 'Galaxy Frosting', priceAdd: 12 },
  { id: 'gold-leaf', label: 'Gold Leaf', priceAdd: 14 },
  { id: 'silver-leaf', label: 'Silver Leaf', priceAdd: 12 },
  { id: 'pearl', label: 'Pearl Sheen', priceAdd: 9 },
  { id: 'velvet', label: 'Velvet Crumb', priceAdd: 10 },
  { id: 'mirror-glaze', label: 'Mirror Glaze', priceAdd: 14 },
];

export const DECORATIONS: { id: DecorationType; label: string; priceAdd: number }[] = [
  { id: 'none', label: 'No Decoration', priceAdd: 0 },
  { id: 'cherries', label: 'Glazed Cherries', priceAdd: 4.5 },
  { id: 'flowers', label: 'Fresh Florals', priceAdd: 12 },
  { id: 'orchids', label: 'Orchids', priceAdd: 16 },
  { id: 'leaves', label: 'Botanical Leaves', priceAdd: 7 },
  { id: 'pearls', label: 'Sugar Pearls', priceAdd: 5 },
  { id: 'sprinkles', label: 'Rainbow Sprinkles', priceAdd: 3 },
  { id: 'chocolate', label: 'Chocolate Shards', priceAdd: 7 },
  { id: 'macarons', label: 'Macarons', priceAdd: 14 },
  { id: 'cookies', label: 'Cookies', priceAdd: 8 },
  { id: 'oreos', label: 'Oreos', priceAdd: 8 },
  { id: 'kitkat', label: 'KitKat Bars', priceAdd: 10 },
  { id: 'donuts', label: 'Mini Donuts', priceAdd: 12 },
  { id: 'gold-balls', label: 'Gold Balls', priceAdd: 9 },
  { id: 'silver-balls', label: 'Silver Balls', priceAdd: 8 },
  { id: 'stars', label: 'Fondant Stars', priceAdd: 6 },
  { id: 'hearts', label: 'Fondant Hearts', priceAdd: 6 },
  { id: 'ribbons', label: 'Silk Ribbons', priceAdd: 7 },
  { id: 'bows', label: 'Fondant Bows', priceAdd: 9 },
  { id: 'crown', label: 'Princess Crown', priceAdd: 15 },
];

export const BORDERS: { id: BorderStyle; label: string; priceAdd: number }[] = [
  { id: 'plain', label: 'Plain Edge', priceAdd: 0 },
  { id: 'pearl', label: 'Pearl Border', priceAdd: 4 },
  { id: 'ribbon', label: 'Ribbon Piping', priceAdd: 5.5 },
];

export const TOPPERS: { id: TopperType; label: string; priceAdd: number }[] = [
  { id: 'none', label: 'No Topper', priceAdd: 0 },
  { id: 'candles', label: 'Birthday Candles', priceAdd: 2.5 },
  { id: 'spark-candles', label: 'Spark Candles', priceAdd: 4 },
  { id: 'figurine', label: 'Custom Topper', priceAdd: 15 },
  { id: 'heart', label: 'Sculpted Heart', priceAdd: 10 },
  { id: 'star', label: 'Celebration Star', priceAdd: 10 },
  { id: 'grad-cap', label: 'Graduation Cap', priceAdd: 10 },
  { id: 'number', label: '3D Number', priceAdd: 6 },
  { id: 'photo', label: 'Photo Topper', priceAdd: 12 },
  { id: 'custom', label: 'Custom Acrylic Topper', priceAdd: 18 },
];

export const STAND_STYLES: { id: CakeStand; label: string; priceAdd: number }[] = [
  { id: 'silver', label: 'Silver Chrome', priceAdd: 0 },
  { id: 'marble', label: 'White Marble', priceAdd: 5 },
  { id: 'wood', label: 'Rustic Wood', priceAdd: 5 },
];

export const LIGHTING_MODES: { id: LightingMode; label: string; description: string }[] = [
  { id: 'studio', label: 'Studio', description: 'Premium product lighting' },
  { id: 'day', label: 'Daylight', description: 'Bright and true-to-color' },
  { id: 'sunset', label: 'Sunset', description: 'Warm golden-hour glow' },
  { id: 'candlelit', label: 'Candlelit', description: 'Intimate flickering light' },
  { id: 'wedding', label: 'Wedding', description: 'Soft romantic glow' },
  { id: 'outdoor', label: 'Outdoor', description: 'Fresh garden light' },
  { id: 'night', label: 'Night', description: 'Dramatic celebration mood' },
  { id: 'cool', label: 'Cool', description: 'Modern blue studio light' },
];

export const BACKDROPS: { id: StudioBackdrop; label: string }[] = [
  { id: 'none', label: 'Clean Studio' },
  { id: 'party', label: 'Party Bokeh' },
  { id: 'wedding', label: 'Wedding Glow' },
  { id: 'bakery', label: 'Warm Bakery' },
  { id: 'outdoor', label: 'Garden Party' },
  { id: 'night', label: 'Night Celebration' },
];

export const MESSAGE_FONTS: { id: MessageFont; label: string }[] = [
  { id: 'cursive', label: 'Cursive' },
  { id: 'serif', label: 'Serif' },
  { id: 'sans', label: 'Sans-serif' },
];

export const DEFAULT_DESIGN: CakeDesign = {
  occasion: 'birthday',
  size: '8',
  shape: 'round',
  tiers: 2,
  tierHeight: 0.55,
  tierTaper: 0.22,
  frostingColor: '#f472b6',
  frostingFlavor: 'Strawberry Cream',
  frostingStyle: 'smooth',
  frostingTexture: 'smooth',
  ombreColor: '#c084fc',
  filling: 'vanilla',
  borderStyle: 'plain',
  accentColor: '#ffffff',
  decoration: 'cherries',
  decorationColor: '#dc2626',
  topper: 'none',
  topperNumber: 1,
  message: '',
  messageFont: 'cursive',
  messageColor: '#ffffff',
  lightingMode: 'studio',
  cakeStand: 'silver',
  backdrop: 'none',
  isRotating: true,
  eggless: false,
  nutFree: false,
  glutenFree: false,
};

export const BLANK_DESIGN: CakeDesign = {
  occasion: 'birthday',
  size: '8',
  shape: 'round',
  tiers: 1,
  tierHeight: 0.55,
  tierTaper: 0.22,
  frostingColor: '#fff7ed',
  frostingFlavor: 'Ivory Silk',
  frostingStyle: 'smooth',
  frostingTexture: 'smooth',
  ombreColor: '#f9a8d4',
  filling: 'vanilla',
  borderStyle: 'plain',
  accentColor: '#ffffff',
  decoration: 'none',
  decorationColor: '#dc2626',
  topper: 'none',
  topperNumber: 1,
  message: '',
  messageFont: 'cursive',
  messageColor: '#ffffff',
  lightingMode: 'studio',
  cakeStand: 'silver',
  backdrop: 'none',
  isRotating: true,
  eggless: false,
  nutFree: false,
  glutenFree: false,
};

export type CakeDesignVersion = CakeDesign | CakeDesignV2;
export type CakeDesignV2Shape = CakeShapeId | LegacyCakeShape | string;
export type CakeTemplateId = 'fish' | 'shark' | 'lion' | 'butterfly' | 'rabbit' | 'dinosaur' | 'car' | 'castle' | 'football' | string;
export type CakeTemplatePartId = 'cakeBody' | 'water' | 'koiFish' | 'lilies' | 'seaweed';

export interface CakeTemplateSelection {
  id: CakeTemplateId;
  label: string;
  modelPath: string;
  thumbnailPath?: string;
  partColors?: Partial<Record<CakeTemplatePartId, string>>;
  sourcePrompt?: string;
  matchedKeywords?: string[];
  normalization?: {
    targetDim?: number;
    yOffset?: number;
    scale?: number | [number, number, number];
    rotation?: [number, number, number];
    position?: [number, number, number];
    cameraTarget?: [number, number, number];
    allowFrostingTint?: boolean;
  };
}

export interface CakeTier {
  id: string;
  shape: CakeDesignV2Shape;
  diameter: number;
  height: number;
  spongeFlavorId: string;
  fillingId: string;
  frosting: {
    typeId: string;
    color: string;
    textureId: string;
    accentColor?: string;
  };
}

export interface CakeDecoration {
  id: string;
  assetId: string;
  tierId: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: number;
  color?: string;
  visible?: boolean;
}

export interface CakeText {
  id: string;
  value: string;
  tierId: string;
  font: MessageFont;
  color: string;
  size: number;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
}

export type CakeSurfaceId = string;
export type CakeCanvasElementKind = 'decoration' | 'pattern' | 'text' | 'image';

export interface CakeCanvasElement {
  id: string;
  kind: CakeCanvasElementKind;
  surfaceId: CakeSurfaceId;
  assetId?: string;
  patternId?: string;
  text?: string;
  imageDataUrl?: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible?: boolean;
}

export interface CakeSurfaceDesign {
  selectedSurfaceId: CakeSurfaceId;
  elements: CakeCanvasElement[];
}

export interface CakeDesignV2 {
  schemaVersion: 2;
  id?: number;
  name: string;
  occasion?: string;
  weightKg: number;
  template?: CakeTemplateSelection;
  tiers: CakeTier[];
  decorations: CakeDecoration[];
  texts: CakeText[];
  surfaceDesign?: CakeSurfaceDesign;
  dietary: {
    eggless: boolean;
    nutFree: boolean;
    glutenFree: boolean;
  };
  presentation?: {
    lightingMode?: LightingMode;
    cakeStand?: CakeStand;
    backdrop?: StudioBackdrop;
    isRotating?: boolean;
  };
  // AI Preview & Versioning
  design_hash?: string;
  preview_image_url?: string | null;
  preview_thumbnail_url?: string | null;
  preview_prompt?: string | null;
  preview_status?: 'not_generated' | 'generating' | 'ready' | 'outdated' | 'failed';
  preview_generated_at?: string | null;
  preview_error_category?: string | null;
  preview_metadata?: { provider?: string; model?: string; mimeType?: string; [key: string]: unknown } | null;
}

export type PricedOption = { id: string; label: string; price: number | null; unit?: string; color?: string; category?: string; modelPath?: string; thumbnailPath?: string };

export const SPONGE_FLAVORS: PricedOption[] = [
  { id: 'vanilla', label: 'Vanilla sponge', price: 1200, unit: 'per kg', color: '#fef3c7' },
  { id: 'chocolate', label: 'Chocolate sponge', price: 1500, unit: 'per kg', color: '#5c2e16' },
  { id: 'strawberry', label: 'Strawberry sponge', price: 1350, unit: 'per kg', color: '#f9a8d4' },
  { id: 'lemon', label: 'Lemon sponge', price: 1300, unit: 'per kg', color: '#fde047' },
  { id: 'red-velvet', label: 'Red velvet sponge', price: 1600, unit: 'per kg', color: '#991b1b' },
];

export const V2_FILLINGS: PricedOption[] = [
  { id: 'vanilla', label: 'Vanilla buttercream filling', price: 250, unit: 'per tier' },
  { id: 'chocolate', label: 'Chocolate ganache filling', price: 400, unit: 'per tier' },
  { id: 'strawberry', label: 'Strawberry compote filling', price: 350, unit: 'per tier' },
  { id: 'lemon', label: 'Lemon curd filling', price: 300, unit: 'per tier' },
  { id: 'caramel', label: 'Salted caramel filling', price: 450, unit: 'per tier' },
];

export const FROSTING_TYPES: PricedOption[] = [
  { id: 'buttercream', label: 'Buttercream icing', price: 0, unit: 'included' },
  { id: 'fondant', label: 'Fondant icing', price: 800, unit: 'additional' },
  { id: 'ganache', label: 'Chocolate ganache coating', price: 650, unit: 'additional' },
  { id: 'cream-cheese', label: 'Cream cheese frosting', price: 550, unit: 'additional' },
];

export const V2_TEXTURES: PricedOption[] = [
  { id: 'smooth', label: 'Smooth finish', price: 0 },
  { id: 'rustic', label: 'Rustic spatula texture', price: 250 },
  { id: 'ombre', label: 'Ombre blend', price: 450 },
  { id: 'marble', label: 'Marble effect', price: 550 },
  { id: 'sprinkle-coat', label: 'Sprinkle coat', price: 500 },
];

export const DECORATION_ASSETS: PricedOption[] = [
  { id: 'bird', label: 'Bird decoration', price: 250, unit: 'each', category: 'Animals' },
  { id: 'animal', label: 'Animal figure', price: 500, unit: 'each', category: 'Animals' },
  { id: 'flower', label: 'Fondant flower', price: 180, unit: 'each', category: 'Nature' },
  { id: 'butterfly', label: 'Butterfly', price: 220, unit: 'each', category: 'Nature' },
  { id: 'star', label: 'Star', price: 120, unit: 'each', category: 'Celebration' },
  { id: 'heart', label: 'Heart', price: 120, unit: 'each', category: 'Celebration' },
  { id: 'balloon', label: 'Balloon', price: 160, unit: 'each', category: 'Birthday' },
  { id: 'vehicle', label: 'Toy vehicle', price: 420, unit: 'each', category: 'Birthday' },
  { id: 'rocket', label: 'Rocket', price: 420, unit: 'each', category: 'Birthday' },
  { id: 'train', label: 'Train carriage', price: 380, unit: 'each', category: 'Birthday' },
  { id: 'cloud', label: 'Cloud', price: 140, unit: 'each', category: 'Nature' },
  { id: 'number', label: 'Number topper', price: 350, unit: 'each', category: 'Celebration' },
];

export const DIETARY_PRICES = {
  eggless: 500,
  nutFree: 400,
  glutenFree: 750,
} as const;

export const SHAPE_PRICES: Record<CakeDesignV2Shape, number> = {
  round: 0,
  square: 350,
  heart: 500,
};

export const TEXT_PRICE = 250;
export const TIER_LABOUR_PRICE = 600;
export const SURFACE_TEXT_PRICE = 250;
export const SURFACE_IMAGE_PRICE = 600;
export const MAX_SURFACE_ELEMENTS = 30;
export const MAX_SURFACE_IMAGE_DATA_URL_LENGTH = 180000;

export const SURFACE_PATTERNS: PricedOption[] = [
  { id: 'polka-dots', label: 'Polka dot pattern', price: 300, unit: 'surface' },
  { id: 'stars', label: 'Star pattern', price: 350, unit: 'surface' },
  { id: 'stripes', label: 'Fondant stripe pattern', price: 400, unit: 'surface' },
  { id: 'confetti', label: 'Birthday confetti pattern', price: 320, unit: 'surface' },
  { id: 'waves', label: 'Ocean wave pattern', price: 380, unit: 'surface' },
];

export type CakeTemplateDefinition = CakeTemplateSelection & {
  price: number | null;
  provisionalPrice?: number;
  pricingStatus?: 'confirmed' | 'pending_bakery_review';
  keywords: string[];
  defaultColor: string;
  defaultOccasion: string;
  suggestedDecorations: string[];
};

export const CAKE_TEMPLATES: CakeTemplateDefinition[] = [
  {
    id: 'fish',
    label: 'Fish-shaped cake',
    modelPath: '/models/cakes/fish/scene.gltf',
    thumbnailPath: '/models/cakes/fish/thumbnail.webp',
    price: 2200,
    keywords: ['fish', 'koi', 'ocean', 'sea', 'underwater', 'blue'],
    defaultColor: '#38bdf8',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'cloud'],
    normalization: { targetDim: 2.0, yOffset: -0.05, allowFrostingTint: true },
  },
  {
    id: 'shark',
    label: 'Shark-shaped cake',
    modelPath: '/models/cakes/shark/model.glb',
    thumbnailPath: '/models/cakes/shark/thumbnail.webp',
    price: 2900,
    keywords: ['shark', 'hammerhead', 'ocean', 'sea'],
    defaultColor: '#94a3b8',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'cloud'],
  },
  {
    id: 'lion',
    label: 'Lion-shaped cake',
    modelPath: '/models/cakes/lion/model.glb',
    thumbnailPath: '/models/cakes/lion/thumbnail.webp',
    price: 2800,
    keywords: ['lion', 'jungle', 'safari', 'wild'],
    defaultColor: '#f59e0b',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['flower', 'star'],
  },
  {
    id: 'butterfly',
    label: 'Butterfly-shaped cake',
    modelPath: '/models/cakes/butterfly/model.glb',
    thumbnailPath: '/models/cakes/butterfly/thumbnail.webp',
    price: 2400,
    keywords: ['butterfly', 'pink', 'garden', 'fairy'],
    defaultColor: '#f472b6',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['flower', 'heart'],
  },
  {
    id: 'rabbit',
    label: 'Rabbit-shaped cake',
    modelPath: '/models/cakes/rabbit/model.glb',
    thumbnailPath: '/models/cakes/rabbit/thumbnail.webp',
    price: 2300,
    keywords: ['rabbit', 'bunny', 'garden', 'spring'],
    defaultColor: '#fff7ed',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['flower', 'cloud'],
  },
  {
    id: 'dinosaur',
    label: 'Dinosaur-shaped cake',
    modelPath: '/models/cakes/dinosaur/model.glb',
    thumbnailPath: '/models/cakes/dinosaur/thumbnail.webp',
    price: 3000,
    keywords: ['dinosaur', 'dino', 'green', 'prehistoric'],
    defaultColor: '#4ade80',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'cloud'],
  },
  {
    id: 'car',
    label: 'Racing car-shaped cake',
    modelPath: '/models/cakes/car/model.glb',
    thumbnailPath: '/models/cakes/car/thumbnail.webp',
    price: 2600,
    keywords: ['car', 'racing', 'race', 'vehicle', 'red'],
    defaultColor: '#ef4444',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['vehicle', 'star'],
    normalization: { targetDim: 2.1, yOffset: -0.6, allowFrostingTint: true },
  },
  {
    id: 'castle',
    label: 'Castle-shaped cake',
    modelPath: '/models/cakes/castle/model.glb',
    thumbnailPath: '/models/cakes/castle/thumbnail.webp',
    price: 3200,
    keywords: ['castle', 'princess', 'royal', 'fairy tale'],
    defaultColor: '#f9a8d4',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'heart'],
  },
  {
    id: 'football',
    label: 'Football-shaped cake',
    modelPath: '/models/cakes/football/model.glb',
    thumbnailPath: '/models/cakes/football/thumbnail.webp',
    price: 2100,
    keywords: ['football', 'soccer', 'sports', 'ball'],
    defaultColor: '#f8fafc',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'number'],
    normalization: { targetDim: 2.0, yOffset: -0.7, allowFrostingTint: true },
  },
  {
    id: 'candy-covered',
    label: 'Candy-Covered Celebration Cake',
    modelPath: '/models/cakes/candy-covered/model.glb',
    thumbnailPath: '/models/cakes/candy-covered/thumbnail.webp',
    price: null,
    provisionalPrice: 2600,
    pricingStatus: 'pending_bakery_review',
    keywords: ['candy', 'sweets', 'sprinkles', 'party', 'pink'],
    defaultColor: '#f472b6',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'balloon'],
    normalization: { targetDim: 2.0, yOffset: -0.7, allowFrostingTint: false },
  },
  {
    id: 'cream-cake',
    label: 'Stylized Cream & Music Cake',
    modelPath: '/models/cakes/cream-cake/model.glb',
    thumbnailPath: '/models/cakes/cream-cake/thumbnail.webp',
    price: null,
    provisionalPrice: 2500,
    pricingStatus: 'pending_bakery_review',
    keywords: ['music', 'headphones', 'cream', 'modern', 'blue'],
    defaultColor: '#fdf2f8',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'heart'],
    normalization: { targetDim: 2.1, yOffset: -0.65, allowFrostingTint: false },
  },
  {
    id: 'chocolate-strawberry',
    label: 'Chocolate Strawberry Drip Cake',
    modelPath: '/models/cakes/chocolate-strawberry/model.glb',
    thumbnailPath: '/models/cakes/chocolate-strawberry/thumbnail.webp',
    price: null,
    provisionalPrice: 2800,
    pricingStatus: 'pending_bakery_review',
    keywords: ['chocolate', 'strawberry', 'drip', 'ganache', 'red'],
    defaultColor: '#4a2c2a',
    defaultOccasion: 'anniversary',
    suggestedDecorations: ['heart', 'flower'],
    normalization: { targetDim: 2.0, yOffset: -0.65, allowFrostingTint: false },
  },
  {
    id: 'marzipan-holiday',
    label: 'Marzipan Holiday Celebration Cake',
    modelPath: '/models/cakes/marzipan-holiday/model.glb',
    thumbnailPath: '/models/cakes/marzipan-holiday/thumbnail.webp',
    price: null,
    provisionalPrice: 2700,
    pricingStatus: 'pending_bakery_review',
    keywords: ['holiday', 'marzipan', 'christmas', 'festive', 'winter', 'gold'],
    defaultColor: '#fef3c7',
    defaultOccasion: 'anniversary',
    suggestedDecorations: ['star', 'flower'],
    normalization: { targetDim: 2.0, yOffset: -0.65, allowFrostingTint: false },
  },
  {
    id: 'animal',
    label: 'Sculpted Animal Celebration Cake',
    modelPath: '/models/cakes/animal/model.glb',
    thumbnailPath: '/models/cakes/animal/thumbnail.webp',
    price: null,
    provisionalPrice: 3100,
    pricingStatus: 'pending_bakery_review',
    keywords: ['animal', 'safari', 'jungle', 'figurines', 'kids', 'yellow'],
    defaultColor: '#fed7aa',
    defaultOccasion: 'birthday',
    suggestedDecorations: ['star', 'balloon'],
    normalization: { targetDim: 2.0, yOffset: -0.7, allowFrostingTint: false },
  },
  {
    id: 'wedding',
    label: 'Classic Floral Tiered Wedding Cake',
    modelPath: '/models/cakes/wedding/model.glb',
    thumbnailPath: '/models/cakes/wedding/thumbnail.webp',
    price: null,
    provisionalPrice: 4500,
    pricingStatus: 'pending_bakery_review',
    keywords: ['wedding', 'tiered', 'floral', 'roses', 'elegant', 'white'],
    defaultColor: '#ffffff',
    defaultOccasion: 'wedding',
    suggestedDecorations: ['flower', 'heart'],
    normalization: { targetDim: 2.3, yOffset: -0.9, allowFrostingTint: false },
  },
];

const PROMPT_COLOURS = [
  { label: 'Blue', color: '#38bdf8', keywords: ['blue', 'ocean', 'sea'] },
  { label: 'Pink', color: '#f472b6', keywords: ['pink', 'princess', 'fairy'] },
  { label: 'Red', color: '#ef4444', keywords: ['red', 'racing', 'race'] },
  { label: 'Green', color: '#4ade80', keywords: ['green', 'jungle', 'dinosaur'] },
  { label: 'Yellow', color: '#facc15', keywords: ['yellow', 'gold', 'lion'] },
  { label: 'Purple', color: '#a78bfa', keywords: ['purple', 'lavender'] },
  { label: 'White', color: '#f8fafc', keywords: ['white', 'football', 'soccer'] },
];

const PROMPT_OCCASIONS = [
  { value: 'birthday', keywords: ['birthday', 'child', 'kid', 'children', 'party'] },
  { value: 'baby-shower', keywords: ['baby', 'shower'] },
  { value: 'graduation', keywords: ['graduation', 'graduate'] },
  { value: 'anniversary', keywords: ['anniversary'] },
  { value: 'wedding', keywords: ['wedding'] },
];

const v2Id = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

export function analyzeCakePrompt(prompt: string) {
  const normalized = prompt.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ');
  const words = normalized.split(/\s+/).filter(Boolean);
  const templateScores = CAKE_TEMPLATES.map((template) => {
    const matchedKeywords = template.keywords.filter((keyword) => normalized.includes(keyword));
    return { template, matchedKeywords, score: matchedKeywords.length };
  }).sort((a, b) => b.score - a.score);
  const best = templateScores[0]?.score ? templateScores[0] : null;
  const colour = PROMPT_COLOURS.find((item) => item.keywords.some((keyword) => words.includes(keyword) || normalized.includes(keyword)));
  const occasion = PROMPT_OCCASIONS.find((item) => item.keywords.some((keyword) => words.includes(keyword) || normalized.includes(keyword)));

  return {
    template: best?.template || null,
    color: colour?.color,
    colorLabel: colour?.label,
    occasion: occasion?.value,
    confidence: best ? Math.min(1, best.score / 2) : 0,
    matchedKeywords: best?.matchedKeywords || [],
  };
}

export function applyCakeTemplateToDesign(design: CakeDesignV2, templateId: CakeTemplateId, prompt = ''): CakeDesignV2 {
  const template = CAKE_TEMPLATES.find((item) => item.id === templateId || item.id === templateId.replace(/^cake-/, '') || `cake-${item.id}` === templateId) || CAKE_TEMPLATES[0];
  const analysis = analyzeCakePrompt(prompt || template.label);
  const color = analysis.color || template.defaultColor;
  const tier = design.tiers[0] || createBlankCakeDesignV2().tiers[0];
  const nextTier = {
    ...tier,
    shape: 'round' as CakeDesignV2Shape,
    diameter: Math.max(8, tier.diameter || 8),
    frosting: {
      ...tier.frosting,
      color,
      textureId: tier.frosting.textureId || 'smooth',
      accentColor: tier.frosting.accentColor || '#ffffff',
    },
  };

  return {
    ...design,
    name: `${analysis.colorLabel ? `${analysis.colorLabel} ` : ''}${template.label}`,
    occasion: analysis.occasion || template.defaultOccasion,
    weightKg: Math.max(1.5, design.weightKg || 1),
    template: {
      id: template.id,
      label: template.label,
      modelPath: template.modelPath,
      thumbnailPath: template.thumbnailPath,
      normalization: template.normalization,
      partColors: template.id === 'fish' ? {
        cakeBody: color,
        water: '#38bdf8',
        koiFish: '#f97316',
        lilies: '#f9a8d4',
        seaweed: '#22c55e',
      } : undefined,
      sourcePrompt: prompt.trim().slice(0, 160) || undefined,
      matchedKeywords: analysis.matchedKeywords,
    },
    tiers: [nextTier, ...design.tiers.slice(1)],
    surfaceDesign: {
      selectedSurfaceId: design.surfaceDesign?.selectedSurfaceId || 'template',
      elements: design.surfaceDesign?.elements || [],
    },
    presentation: {
      ...design.presentation,
      lightingMode: template.id === 'car' || template.id === 'football' || template.id === 'cream-cake' ? 'cool' : template.id === 'wedding' ? 'wedding' : template.id === 'marzipan-holiday' || template.id === 'chocolate-strawberry' ? 'candlelit' : template.id === 'lion' || template.id === 'dinosaur' ? 'outdoor' : 'day',
      backdrop: template.id === 'lion' || template.id === 'dinosaur' || template.id === 'rabbit' ? 'outdoor' : template.id === 'castle' || template.id === 'butterfly' || template.id === 'candy-covered' ? 'party' : design.presentation?.backdrop || 'none',
      isRotating: design.presentation?.isRotating ?? true,
    },
  };
}

export function createCakeTemplateDesignFromPrompt(prompt: string): CakeDesignV2 | null {
  const analysis = analyzeCakePrompt(prompt);
  if (!analysis.template) return null;
  return applyCakeTemplateToDesign(createBlankCakeDesignV2(prompt.trim().slice(0, 80) || analysis.template.label), analysis.template.id, prompt);
}

export function isCakeDesignV2(design: Partial<CakeDesignVersion> | null | undefined): design is CakeDesignV2 {
  return Boolean(design && (design as CakeDesignV2).schemaVersion === 2 && Array.isArray((design as CakeDesignV2).tiers));
}

export function createEmptyCakeWorkspace(name = 'Custom cake'): CakeDesignV2 {
  return {
    schemaVersion: 2,
    name,
    occasion: 'birthday',
    weightKg: 1,
    tiers: [],
    decorations: [],
    texts: [],
    dietary: {
      eggless: false,
      nutFree: false,
      glutenFree: false,
    },
    presentation: {
      lightingMode: 'studio',
      cakeStand: 'silver',
      backdrop: 'none',
      isRotating: true,
    },
    preview_status: 'not_generated',
  };
}

export function createBlankCakeDesignV2(name = 'Custom cake'): CakeDesignV2 {
  return {
    schemaVersion: 2,
    name,
    occasion: 'birthday',
    weightKg: 1,
    tiers: [
      {
        id: 'tier-1',
        shape: 'round',
        diameter: 8,
        height: 0.55,
        spongeFlavorId: 'vanilla',
        fillingId: 'vanilla',
        frosting: {
          typeId: 'buttercream',
          color: '#fff7ed',
          textureId: 'smooth',
          accentColor: '#ffffff',
        },
      },
    ],
    decorations: [],
    texts: [],
    surfaceDesign: {
      selectedSurfaceId: 'tier-1-top',
      elements: [],
    },
    dietary: {
      eggless: false,
      nutFree: false,
      glutenFree: false,
    },
    presentation: {
      lightingMode: 'studio',
      cakeStand: 'silver',
      backdrop: 'none',
      isRotating: true,
    },
  };
}

export function migrateLegacyDesignToV2(design: Partial<CakeDesignVersion> | null | undefined, fallbackName = 'Custom cake'): CakeDesignV2 {
  if (isCakeDesignV2(design)) {
    if (design.surfaceDesign) return design;
    const topTier = design.tiers[design.tiers.length - 1] || design.tiers[0];
    return {
      ...design,
      surfaceDesign: {
        selectedSurfaceId: design.template ? 'template-main' : `${topTier.id}-top`,
        elements: [],
      },
    };
  }
  const legacy = { ...BLANK_DESIGN, ...(design || {}) } as CakeDesign;
  const count = Math.min(4, Math.max(1, legacy.tiers || 1));
  const baseDiameter = Number(legacy.size || 8);
  const frostingTypeId = legacy.frostingStyle === 'drip' ? 'ganache' : 'buttercream';
  const tiers = Array.from({ length: count }, (_, index): CakeTier => ({
    id: `tier-${index + 1}`,
    shape: legacy.shape === 'square' || legacy.shape === 'heart' ? legacy.shape : 'round',
    diameter: Math.max(5, Math.round((baseDiameter - index * legacy.tierTaper * 5) * 10) / 10),
    height: legacy.tierHeight,
    spongeFlavorId: legacy.frostingColor === '#78350f' ? 'chocolate' : 'vanilla',
    fillingId: legacy.filling,
    frosting: {
      typeId: frostingTypeId,
      color: legacy.frostingColor,
      textureId: ['rustic', 'ombre', 'marble'].includes(legacy.frostingTexture) ? legacy.frostingTexture : 'smooth',
      accentColor: legacy.accentColor,
    },
  }));
  const topTier = tiers[tiers.length - 1];
  const decorations: CakeDecoration[] = legacy.decoration === 'none' ? [] : [
    {
      id: v2Id('decoration'),
      assetId: legacy.decoration === 'cherries' ? 'heart' : legacy.decoration === 'flowers' || legacy.decoration === 'orchids' ? 'flower' : legacy.decoration === 'stars' ? 'star' : 'balloon',
      tierId: topTier.id,
      position: { x: 0.45, y: 0.08, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: 1,
      color: legacy.decorationColor,
    },
  ];
  const topperMap: Partial<Record<TopperType, string>> = {
    candles: 'balloon',
    'spark-candles': 'star',
    figurine: 'animal',
    heart: 'heart',
    star: 'star',
    'grad-cap': 'star',
    number: 'number',
    photo: 'cloud',
    custom: 'star',
  };
  if (legacy.topper !== 'none' && topperMap[legacy.topper]) {
    decorations.push({
      id: v2Id('topper'),
      assetId: topperMap[legacy.topper] || 'star',
      tierId: topTier.id,
      position: { x: 0, y: 0.2, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: legacy.topper === 'number' ? 1.5 : 1.2,
      color: legacy.accentColor,
    });
  }
  const texts: CakeText[] = legacy.message.trim() ? [
    {
      id: v2Id('text'),
      value: legacy.message.slice(0, 32),
      tierId: topTier.id,
      font: legacy.messageFont,
      color: legacy.messageColor,
      size: 1,
      position: { x: 0, y: 0.09, z: 0 },
      rotation: { x: -Math.PI / 2, y: 0, z: 0 },
    },
  ] : [];

  return {
    schemaVersion: 2,
    name: fallbackName,
    occasion: legacy.occasion,
    weightKg: baseDiameter <= 6 ? 0.75 : baseDiameter >= 12 ? 3 : baseDiameter >= 10 ? 2 : 1,
    tiers,
    decorations,
    texts,
    surfaceDesign: {
      selectedSurfaceId: `${tiers[tiers.length - 1].id}-top`,
      elements: [],
    },
    dietary: {
      eggless: legacy.eggless,
      nutFree: legacy.nutFree,
      glutenFree: legacy.glutenFree,
    },
    presentation: {
      lightingMode: legacy.lightingMode,
      cakeStand: legacy.cakeStand,
      backdrop: legacy.backdrop,
      isRotating: legacy.isRotating,
    },
  };
}

export function cakeDesignV2ToLegacy(design: CakeDesignV2): CakeDesign {
  const firstTier = design.tiers[0] || createBlankCakeDesignV2().tiers[0];
  const firstDecoration = design.decorations[0];
  const firstText = design.texts[0];
  const nearestSize = CAKE_SIZES.reduce((best, size) => {
    return Math.abs(Number(size.id) - firstTier.diameter) < Math.abs(Number(best.id) - firstTier.diameter) ? size : best;
  }, CAKE_SIZES[1]).id;
  return {
    ...BLANK_DESIGN,
    occasion: OCCASIONS.some((item) => item.id === design.occasion) ? design.occasion as OccasionType : 'birthday',
    size: nearestSize,
    shape: (['round', 'square', 'heart', 'hexagon', 'oval', 'rectangle'].includes(firstTier.shape) ? firstTier.shape : 'round') as CakeShape,
    tiers: Math.max(1, design.tiers.length),
    tierHeight: firstTier.height,
    tierTaper: 0.18,
    frostingColor: firstTier.frosting.color,
    frostingFlavor: SPONGE_FLAVORS.find((item) => item.id === firstTier.spongeFlavorId)?.label || 'Vanilla sponge',
    frostingStyle: firstTier.frosting.typeId === 'ganache' ? 'drip' : 'smooth',
    frostingTexture: firstTier.frosting.textureId === 'rustic' || firstTier.frosting.textureId === 'ombre' || firstTier.frosting.textureId === 'marble' ? firstTier.frosting.textureId : 'smooth',
    filling: FILLINGS.some((item) => item.id === firstTier.fillingId) ? firstTier.fillingId as FillingType : 'vanilla',
    accentColor: firstTier.frosting.accentColor || '#ffffff',
    decoration: firstDecoration ? 'stars' : 'none',
    decorationColor: firstDecoration?.color || '#dc2626',
    message: firstText?.value || '',
    messageFont: firstText?.font || 'cursive',
    messageColor: firstText?.color || '#ffffff',
    lightingMode: design.presentation?.lightingMode || 'studio',
    cakeStand: design.presentation?.cakeStand || 'silver',
    backdrop: design.presentation?.backdrop || 'none',
    isRotating: design.presentation?.isRotating ?? true,
    eggless: design.dietary.eggless,
    nutFree: design.dietary.nutFree,
    glutenFree: design.dietary.glutenFree,
  };
}

export const OCCASION_PRESETS: Record<OccasionType, Partial<CakeDesign>> = {
  birthday: {
    size: '8',
    shape: 'round',
    tiers: 2,
    tierHeight: 0.58,
    tierTaper: 0.2,
    frostingColor: '#f472b6',
    frostingFlavor: 'Strawberry Cream',
    frostingStyle: 'rosette',
    frostingTexture: 'watercolor',
    filling: 'vanilla',
    borderStyle: 'plain',
    accentColor: '#ffffff',
    decoration: 'cherries',
    decorationColor: '#dc2626',
    topper: 'candles',
    lightingMode: 'day',
    backdrop: 'party',
    message: '',
  },
  wedding: {
    size: '10',
    shape: 'round',
    tiers: 4,
    tierHeight: 0.52,
    tierTaper: 0.18,
    frostingColor: '#fff7ed',
    frostingFlavor: 'Ivory Silk',
    frostingStyle: 'smooth',
    frostingTexture: 'pearl',
    filling: 'vanilla',
    borderStyle: 'pearl',
    accentColor: '#d4a03a',
    decoration: 'flowers',
    decorationColor: '#fafafa',
    topper: 'custom',
    lightingMode: 'wedding',
    backdrop: 'wedding',
    message: '',
  },
  anniversary: {
    size: '8',
    shape: 'heart',
    tiers: 2,
    tierHeight: 0.56,
    tierTaper: 0.18,
    frostingColor: '#c084fc',
    frostingFlavor: 'Lavender Berry',
    frostingStyle: 'rosette',
    frostingTexture: 'ombre',
    filling: 'caramel',
    borderStyle: 'ribbon',
    accentColor: '#d4a03a',
    decoration: 'pearls',
    decorationColor: '#ffffff',
    topper: 'heart',
    lightingMode: 'sunset',
    backdrop: 'wedding',
    message: '',
  },
  corporate: {
    size: '10',
    shape: 'square',
    tiers: 1,
    tierHeight: 0.62,
    tierTaper: 0.12,
    frostingColor: '#fef08a',
    frostingFlavor: 'Classic Vanilla',
    frostingStyle: 'smooth',
    frostingTexture: 'mirror-glaze',
    filling: 'chocolate',
    borderStyle: 'plain',
    accentColor: '#4a7c59',
    decoration: 'none',
    decorationColor: '#4a7c59',
    topper: 'none',
    lightingMode: 'studio',
    backdrop: 'none',
    message: '',
  },
  'baby-shower': {
    size: '8',
    shape: 'oval',
    tiers: 2,
    tierHeight: 0.55,
    tierTaper: 0.2,
    frostingColor: '#86efac',
    frostingFlavor: 'Mint Swirl',
    frostingStyle: 'rosette',
    frostingTexture: 'semi-naked',
    filling: 'strawberry',
    borderStyle: 'plain',
    accentColor: '#ffffff',
    decoration: 'flowers',
    decorationColor: '#f9a8d4',
    topper: 'figurine',
    lightingMode: 'outdoor',
    backdrop: 'outdoor',
    message: '',
  },
  graduation: {
    size: '10',
    shape: 'hexagon',
    tiers: 2,
    tierHeight: 0.55,
    tierTaper: 0.2,
    frostingColor: '#78350f',
    frostingFlavor: 'Belgian Chocolate',
    frostingStyle: 'drip',
    frostingTexture: 'gold-leaf',
    filling: 'chocolate',
    borderStyle: 'plain',
    accentColor: '#eab308',
    decoration: 'chocolate',
    decorationColor: '#3d2314',
    topper: 'grad-cap',
    lightingMode: 'night',
    backdrop: 'night',
    message: '',
  },
};
