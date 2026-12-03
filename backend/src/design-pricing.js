const { getTemplateById, getDecorationById } = require('./design-assets');
const { getShapeById, getShapeSurcharge, isValidShapeId } = require('./cake-shapes');

const SPONGE_FLAVORS = [
  { id: 'vanilla', label: 'Vanilla sponge', price: 1200 },
  { id: 'chocolate', label: 'Chocolate sponge', price: 1500 },
  { id: 'strawberry', label: 'Strawberry sponge', price: 1350 },
  { id: 'lemon', label: 'Lemon sponge', price: 1300 },
  { id: 'red-velvet', label: 'Red velvet sponge', price: 1600 },
];

const FILLINGS = [
  { id: 'vanilla', label: 'Vanilla buttercream filling', price: 250 },
  { id: 'chocolate', label: 'Chocolate ganache filling', price: 400 },
  { id: 'strawberry', label: 'Strawberry compote filling', price: 350 },
  { id: 'lemon', label: 'Lemon curd filling', price: 300 },
  { id: 'caramel', label: 'Salted caramel filling', price: 450 },
];

const FROSTINGS = [
  { id: 'buttercream', label: 'Buttercream icing', price: 0 },
  { id: 'fondant', label: 'Fondant icing', price: 800 },
  { id: 'ganache', label: 'Chocolate ganache coating', price: 650 },
  { id: 'cream-cheese', label: 'Cream cheese frosting', price: 550 },
];

const TEXTURES = [
  { id: 'smooth', label: 'Smooth finish', price: 0 },
  { id: 'rustic', label: 'Rustic spatula texture', price: 250 },
  { id: 'ombre', label: 'Ombre blend', price: 450 },
  { id: 'marble', label: 'Marble effect', price: 550 },
  { id: 'sprinkle-coat', label: 'Sprinkle coat', price: 500 },
];

const DECORATIONS = [
  { id: 'bird', label: 'Bird decoration', price: 250 },
  { id: 'animal', label: 'Animal figure', price: 500 },
  { id: 'flower', label: 'Fondant flower', price: 180 },
  { id: 'butterfly', label: 'Butterfly', price: 220 },
  { id: 'star', label: 'Star', price: 120 },
  { id: 'heart', label: 'Heart', price: 120 },
  { id: 'balloon', label: 'Balloon', price: 160 },
  { id: 'vehicle', label: 'Toy vehicle', price: 420 },
  { id: 'rocket', label: 'Rocket', price: 420 },
  { id: 'train', label: 'Train carriage', price: 380 },
  { id: 'cloud', label: 'Cloud', price: 140 },
  { id: 'number', label: 'Number topper', price: 350 },
];

const TEMPLATES = [
  { id: 'fish', label: 'Fish-shaped cake', modelPath: '/models/cakes/fish/scene.gltf', thumbnailPath: '/models/cakes/fish/thumbnail.webp', price: 2200 },
  { id: 'shark', label: 'Shark-shaped cake', modelPath: '/models/cakes/shark/model.glb', thumbnailPath: '/models/cakes/shark/thumbnail.webp', price: 2900 },
  { id: 'lion', label: 'Lion-shaped cake', modelPath: '/models/cakes/lion/model.glb', thumbnailPath: '/models/cakes/lion/thumbnail.webp', price: 2800 },
  { id: 'butterfly', label: 'Butterfly-shaped cake', modelPath: '/models/cakes/butterfly/model.glb', thumbnailPath: '/models/cakes/butterfly/thumbnail.webp', price: 2400 },
  { id: 'rabbit', label: 'Rabbit-shaped cake', modelPath: '/models/cakes/rabbit/model.glb', thumbnailPath: '/models/cakes/rabbit/thumbnail.webp', price: 2300 },
  { id: 'dinosaur', label: 'Dinosaur-shaped cake', modelPath: '/models/cakes/dinosaur/model.glb', thumbnailPath: '/models/cakes/dinosaur/thumbnail.webp', price: 3000 },
  { id: 'car', label: 'Racing car-shaped cake', modelPath: '/models/cakes/car/model.glb', thumbnailPath: '/models/cakes/car/thumbnail.webp', price: 2600 },
  { id: 'castle', label: 'Castle-shaped cake', modelPath: '/models/cakes/castle/model.glb', thumbnailPath: '/models/cakes/castle/thumbnail.webp', price: 3200 },
  { id: 'football', label: 'Football-shaped cake', modelPath: '/models/cakes/football/model.glb', thumbnailPath: '/models/cakes/football/thumbnail.webp', price: 2100 },
  { id: 'candy-covered', label: 'Candy-Covered Celebration Cake', modelPath: '/models/cakes/candy-covered/model.glb', thumbnailPath: '/models/cakes/candy-covered/thumbnail.webp', price: null },
  { id: 'cream-cake', label: 'Stylized Cream & Music Cake', modelPath: '/models/cakes/cream-cake/model.glb', thumbnailPath: '/models/cakes/cream-cake/thumbnail.webp', price: null },
  { id: 'chocolate-strawberry', label: 'Chocolate Strawberry Drip Cake', modelPath: '/models/cakes/chocolate-strawberry/model.glb', thumbnailPath: '/models/cakes/chocolate-strawberry/thumbnail.webp', price: null },
  { id: 'marzipan-holiday', label: 'Marzipan Holiday Celebration Cake', modelPath: '/models/cakes/marzipan-holiday/model.glb', thumbnailPath: '/models/cakes/marzipan-holiday/thumbnail.webp', price: null },
  { id: 'animal', label: 'Sculpted Animal Celebration Cake', modelPath: '/models/cakes/animal/model.glb', thumbnailPath: '/models/cakes/animal/thumbnail.webp', price: null },
  { id: 'wedding', label: 'Classic Floral Tiered Wedding Cake', modelPath: '/models/cakes/wedding/model.glb', thumbnailPath: '/models/cakes/wedding/thumbnail.webp', price: null },
];

const SHAPE_PRICES = { round: 0, square: 350, heart: 500 };
const DIETARY_PRICES = { eggless: 500, nutFree: 400, glutenFree: 750 };
const TEXT_PRICE = 250;
const TIER_LABOUR_PRICE = 600;
const SURFACE_TEXT_PRICE = 250;
const SURFACE_IMAGE_PRICE = 600;
const MAX_SURFACE_ELEMENTS = 30;
const MAX_SURFACE_IMAGE_DATA_URL_LENGTH = 180000;
const SURFACE_PATTERNS = [
  { id: 'polka-dots', label: 'Polka dot pattern', price: 300 },
  { id: 'stars', label: 'Star pattern', price: 350 },
  { id: 'stripes', label: 'Fondant stripe pattern', price: 400 },
  { id: 'confetti', label: 'Birthday confetti pattern', price: 320 },
  { id: 'waves', label: 'Ocean wave pattern', price: 380 },
];
const HEX = /^#[0-9a-f]{6}$/i;
const SAFE_IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
const TEMPLATE_PARTS = new Set(['cakeBody', 'water', 'koiFish', 'lilies', 'seaweed']);
const SURFACE_ELEMENT_KINDS = new Set(['decoration', 'pattern', 'text', 'image']);

function makeId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function validNumber(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function hasOption(options, id) {
  return options.some((item) => item.id === id);
}

const TEMPLATE_ALIAS_MAP = {
  'candy-covered': 'cake-candy-covered',
  'cream-cake': 'cake-cream-headphones',
  'chocolate-strawberry': 'cake-chocolate-strawberry',
  'marzipan-holiday': 'cake-marzipan-holiday',
  'animal': 'cake-animal-celebration',
  'wedding': 'cake-wedding-classic',
  'fish': 'cake-fish-koi-pond',
  'car': 'cake-car-stylized-racer',
  'football': 'cake-football-sports-ball',
};

function templateFor(id) {
  if (!id) return null;
  const canonicalId = TEMPLATE_ALIAS_MAP[id] || id;
  const curated = getTemplateById(canonicalId) || getTemplateById(`cake-${canonicalId}`) || getTemplateById(canonicalId.replace(/^cake-/, ''));
  if (curated) {
    return {
      id: curated.id,
      label: curated.name,
      modelPath: curated.modelPath,
      thumbnailPath: curated.thumbnailPath || '',
      price: curated.price,
    };
  }
  return TEMPLATES.find((item) => item.id === id || item.id === `cake-${id}` || item.id === id.replace(/^cake-/, '')) || null;
}

function decorationFor(id) {
  if (!id) return null;
  const curated = getDecorationById(id);
  if (curated) {
    return {
      id: curated.id,
      label: curated.name,
      modelPath: curated.modelPath,
      price: curated.price,
      category: curated.category,
    };
  }
  return DECORATIONS.find((item) => item.id === id) || null;
}

function patternFor(id) {
  return SURFACE_PATTERNS.find((item) => item.id === id);
}

function isSurfaceId(surfaceId, design) {
  if (['top', 'front', 'template'].includes(surfaceId)) return true;
  if (surfaceId === 'template-main') return Boolean(design.template);
  return design.tiers.some((tier) => surfaceId === `${tier.id}-top` || surfaceId === `${tier.id}-side`);
}

function migrateLegacyDesign(specification, fallbackName = 'Custom cake') {
  if (specification?.schemaVersion === 2) return specification;
  const legacy = specification || {};
  const tierCount = Math.min(4, Math.max(1, Number(legacy.tiers) || 1));
  const baseDiameter = Number(legacy.size) || 8;
  const tiers = Array.from({ length: tierCount }, (_, index) => ({
    id: makeId(`tier-${index + 1}`),
    shape: isValidShapeId(legacy.shape) ? legacy.shape : 'round',
    diameter: Math.max(5, Math.round((baseDiameter - index * 1.5) * 10) / 10),
    height: Number(legacy.tierHeight) || 0.55,
    spongeFlavorId: legacy.frostingColor === '#78350f' ? 'chocolate' : 'vanilla',
    fillingId: hasOption(FILLINGS, legacy.filling) ? legacy.filling : 'vanilla',
    frosting: {
      typeId: legacy.frostingStyle === 'drip' ? 'ganache' : 'buttercream',
      color: HEX.test(legacy.frostingColor || '') ? legacy.frostingColor : '#fff7ed',
      textureId: hasOption(TEXTURES, legacy.frostingTexture) ? legacy.frostingTexture : 'smooth',
      accentColor: HEX.test(legacy.accentColor || '') ? legacy.accentColor : '#ffffff',
    },
  }));
  const topTier = tiers[tiers.length - 1];
  const decorations = [];
  const legacyDecorationMap = {
    cherries: 'heart',
    flowers: 'flower',
    orchids: 'flower',
    leaves: 'flower',
    pearls: 'cloud',
    sprinkles: 'star',
    chocolate: 'vehicle',
    macarons: 'balloon',
    cookies: 'balloon',
    oreos: 'balloon',
    kitkat: 'train',
    donuts: 'balloon',
    'gold-balls': 'star',
    'silver-balls': 'star',
    stars: 'star',
    hearts: 'heart',
    ribbons: 'butterfly',
    bows: 'butterfly',
    crown: 'star',
  };
  if (legacy.decoration && legacy.decoration !== 'none' && legacyDecorationMap[legacy.decoration]) {
    decorations.push({
      id: makeId('decoration'),
      assetId: legacyDecorationMap[legacy.decoration],
      tierId: topTier.id,
      position: { x: 0.45, y: 0.08, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: 1,
      color: HEX.test(legacy.decorationColor || '') ? legacy.decorationColor : '#f472b6',
    });
  }
  const legacyTopperMap = {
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
  if (legacy.topper && legacy.topper !== 'none' && legacyTopperMap[legacy.topper]) {
    decorations.push({
      id: makeId('topper'),
      assetId: legacyTopperMap[legacy.topper],
      tierId: topTier.id,
      position: { x: 0, y: 0.2, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: legacy.topper === 'number' ? 1.5 : 1.2,
      color: HEX.test(legacy.accentColor || '') ? legacy.accentColor : '#eab308',
    });
  }

  return {
    schemaVersion: 2,
    name: String(legacy.name || fallbackName).slice(0, 80),
    occasion: String(legacy.occasion || 'birthday').slice(0, 40),
    weightKg: baseDiameter <= 6 ? 0.75 : baseDiameter >= 12 ? 3 : baseDiameter >= 10 ? 2 : 1,
    tiers,
    decorations,
    texts: legacy.message ? [{
      id: makeId('text'),
      value: String(legacy.message).slice(0, 32),
      tierId: tiers[tiers.length - 1].id,
      font: ['cursive', 'serif', 'sans'].includes(legacy.messageFont) ? legacy.messageFont : 'cursive',
      color: HEX.test(legacy.messageColor || '') ? legacy.messageColor : '#e11d48',
      size: 1,
      position: { x: 0, y: 0.14, z: 0 },
      rotation: { x: -Math.PI / 2, y: 0, z: 0 },
    }] : [],
    dietary: {
      eggless: Boolean(legacy.eggless),
      nutFree: Boolean(legacy.nutFree),
      glutenFree: Boolean(legacy.glutenFree),
    },
    presentation: {
      lightingMode: legacy.lightingMode || 'studio',
      cakeStand: legacy.cakeStand || 'silver',
      backdrop: legacy.backdrop || 'none',
      isRotating: legacy.isRotating !== false,
    },
    ...(legacy.template ? { template: legacy.template } : {}),
  };
}

function validateDesignSpec(specification) {
  const wasLegacy = specification?.schemaVersion !== 2;
  const design = migrateLegacyDesign(specification);
  if (!validNumber(design.weightKg, 0.5, 8)) return null;
  if (!Array.isArray(design.tiers) || design.tiers.length < 1 || design.tiers.length > 4) return null;
  if (!Array.isArray(design.decorations) || design.decorations.length > 24) return null;
  if (!Array.isArray(design.texts) || design.texts.length > 4) return null;
  if (design.surfaceDesign !== undefined) {
    if (!design.surfaceDesign || typeof design.surfaceDesign !== 'object' || Array.isArray(design.surfaceDesign)) return null;
    if (typeof design.surfaceDesign.selectedSurfaceId !== 'string' || !isSurfaceId(design.surfaceDesign.selectedSurfaceId, design)) return null;
    if (!Array.isArray(design.surfaceDesign.elements) || design.surfaceDesign.elements.length > MAX_SURFACE_ELEMENTS) return null;
  }

  if (design.template) {
    const template = templateFor(design.template.id);
    if (!template) return null;
    if (design.template.modelPath && design.template.modelPath !== template.modelPath) {
      const allowedModelPaths = new Set([template.modelPath]);
      const legacyTemplate = TEMPLATES.find((item) => item.id === design.template.id || item.id === template.id);
      if (legacyTemplate?.modelPath) allowedModelPaths.add(legacyTemplate.modelPath);
      const curatedTemplate = getTemplateById(design.template.id) || (TEMPLATE_ALIAS_MAP[design.template.id] && getTemplateById(TEMPLATE_ALIAS_MAP[design.template.id]));
      if (curatedTemplate?.modelPath) allowedModelPaths.add(curatedTemplate.modelPath);
      if (!allowedModelPaths.has(design.template.modelPath)) return null;
    }
    if (design.template.sourcePrompt && (typeof design.template.sourcePrompt !== 'string' || design.template.sourcePrompt.length > 160)) return null;
    if (design.template.partColors) {
      if (typeof design.template.partColors !== 'object' || Array.isArray(design.template.partColors)) return null;
      for (const [partId, color] of Object.entries(design.template.partColors)) {
        if (typeof color !== 'string' || !HEX.test(color)) return null;
      }
    }
    design.template = {
      id: template.id,
      label: template.label,
      modelPath: template.modelPath,
      thumbnailPath: template.thumbnailPath,
      ...(design.template.partColors ? { partColors: design.template.partColors } : {}),
      ...(design.template.sourcePrompt ? { sourcePrompt: design.template.sourcePrompt.slice(0, 160) } : {}),
      ...(Array.isArray(design.template.matchedKeywords) ? { matchedKeywords: design.template.matchedKeywords.slice(0, 8).map((item) => String(item).slice(0, 40)) } : {}),
    };
  }

  const tierIds = new Set();
  for (const tier of design.tiers) {
    if (typeof tier.id !== 'string' || tier.id.length < 1 || tier.id.length > 80 || tierIds.has(tier.id)) return null;
    tierIds.add(tier.id);
    if (!isValidShapeId(tier.shape)) return null;
    if (!validNumber(tier.diameter, 5, 14) || !validNumber(tier.height, 0.35, 0.85)) return null;
    if (!hasOption(SPONGE_FLAVORS, tier.spongeFlavorId) || !hasOption(FILLINGS, tier.fillingId)) return null;
    if (!tier.frosting || !hasOption(FROSTINGS, tier.frosting.typeId) || !hasOption(TEXTURES, tier.frosting.textureId)) return null;
    if (!HEX.test(tier.frosting.color) || (tier.frosting.accentColor && !HEX.test(tier.frosting.accentColor))) return null;
  }
  for (const decoration of design.decorations) {
    const decoAsset = decorationFor(decoration.assetId);
    if (!decoAsset || !tierIds.has(decoration.tierId)) return null;
    if (decoration.modelPath && decoAsset.modelPath && decoration.modelPath !== decoAsset.modelPath) return null;
    if (!decoration.position || !validNumber(decoration.position.x, -1.5, 1.5) || !validNumber(decoration.position.y, -0.3, 1.5) || !validNumber(decoration.position.z, -1.5, 1.5)) return null;
    if (!decoration.rotation || !validNumber(decoration.rotation.x, -6.3, 6.3) || !validNumber(decoration.rotation.y, -6.3, 6.3) || !validNumber(decoration.rotation.z, -6.3, 6.3)) return null;
    if (!validNumber(decoration.scale, 0.35, 2.5) || (decoration.color && !HEX.test(decoration.color))) return null;
    if (decoration.visible !== undefined && typeof decoration.visible !== 'boolean') return null;
    decoration.visible = decoration.visible !== false;
  }
  for (const text of design.texts) {
    if (!tierIds.has(text.tierId) || typeof text.value !== 'string' || text.value.length > 32) return null;
    if (!['cursive', 'serif', 'sans'].includes(text.font) || !HEX.test(text.color) || !validNumber(text.size, 0.5, 2)) return null;
  }
  if (design.surfaceDesign) {
    const elements = [];
    const elementIds = new Set();
    for (const element of design.surfaceDesign.elements) {
      if (!element || typeof element !== 'object' || typeof element.id !== 'string' || element.id.length < 1 || element.id.length > 80) return null;
      if (elementIds.has(element.id)) return null;
      elementIds.add(element.id);
      if (!SURFACE_ELEMENT_KINDS.has(element.kind) || typeof element.surfaceId !== 'string' || !isSurfaceId(element.surfaceId, design)) return null;
      if (!HEX.test(element.color)) return null;
      if (!validNumber(element.x, 0, 1) || !validNumber(element.y, 0, 1)) return null;
      if (!validNumber(element.width, 0.05, 0.8) || !validNumber(element.height, 0.05, 0.8)) return null;
      if (!validNumber(element.rotation, -180, 180)) return null;
      if (element.visible !== undefined && typeof element.visible !== 'boolean') return null;

      const clean = {
        id: element.id,
        kind: element.kind,
        surfaceId: element.surfaceId,
        color: element.color,
        x: Number(element.x),
        y: Number(element.y),
        width: Number(element.width),
        height: Number(element.height),
        rotation: Number(element.rotation),
        visible: element.visible !== false,
      };

      if (element.kind === 'decoration') {
        if (!decorationFor(element.assetId)) return null;
        clean.assetId = element.assetId;
      } else if (element.kind === 'pattern') {
        if (!patternFor(element.patternId)) return null;
        clean.patternId = element.patternId;
      } else if (element.kind === 'text') {
        if (typeof element.text !== 'string' || element.text.trim().length < 1 || element.text.length > 48) return null;
        clean.text = element.text;
      } else if (element.kind === 'image') {
        if (typeof element.imageDataUrl !== 'string' || element.imageDataUrl.length > MAX_SURFACE_IMAGE_DATA_URL_LENGTH || !SAFE_IMAGE_DATA_URL.test(element.imageDataUrl)) return null;
        clean.imageDataUrl = element.imageDataUrl;
      }
      elements.push(clean);
    }
    design.surfaceDesign = {
      selectedSurfaceId: design.surfaceDesign.selectedSurfaceId,
      elements,
    };
  }
  return design;
}

function addLine(items, code, label, quantity, unitPrice) {
  if (quantity <= 0 || unitPrice < 0) return;
  const total = Math.round(quantity * unitPrice);
  items.push({ code, label, quantity, unitPrice, total });
}

function calculateDesignPriceBreakdown(inputDesign) {
  const design = migrateLegacyDesign(inputDesign);
  const items = [];
  let hasPendingPricing = false;
  const weightKg = Math.max(0.5, Number(design.weightKg) || 1);
  const template = design.template ? templateFor(design.template.id) : null;
  if (template) {
    if (template.price !== null && template.price !== undefined) {
      addLine(items, `template-${template.id}`, `${template.label} sculpting and local 3D model setup`, 1, template.price);
    } else {
      hasPendingPricing = true;
      items.push({
        code: `template-${template.id}`,
        label: `${template.label} sculpting (Price pending bakery review)`,
        quantity: 1,
        unitPrice: null,
        total: 0,
        pendingReview: true,
      });
    }
  }
  design.tiers.forEach((tier, index) => {
    const tierWeight = weightKg / Math.max(1, design.tiers.length);
    const sponge = SPONGE_FLAVORS.find((item) => item.id === tier.spongeFlavorId) || SPONGE_FLAVORS[0];
    const filling = FILLINGS.find((item) => item.id === tier.fillingId) || FILLINGS[0];
    const frosting = FROSTINGS.find((item) => item.id === tier.frosting.typeId) || FROSTINGS[0];
    const texture = TEXTURES.find((item) => item.id === tier.frosting.textureId) || TEXTURES[0];
    const shapeDef = getShapeById(tier.shape);
    const shapeName = shapeDef ? shapeDef.name : tier.shape;
    const shapePremium = getShapeSurcharge(tier.shape);
    addLine(items, `tier-${index + 1}-sponge`, `${sponge.label} (${tier.diameter}" ${shapeName} tier)`, tierWeight, sponge.price);
    if (shapePremium !== null && shapePremium !== undefined) {
      if (shapePremium > 0) {
        addLine(items, `tier-${index + 1}-shape`, `${shapeName} shape premium`, 1, shapePremium);
      }
    } else {
      hasPendingPricing = true;
      items.push({
        code: `tier-${index + 1}-shape`,
        label: `${shapeName} shape surcharge (Price pending bakery review)`,
        quantity: 1,
        unitPrice: null,
        total: 0,
        pendingReview: true,
      });
    }
    addLine(items, `tier-${index + 1}-assembly`, `Tier ${index + 1} stacking and finishing`, 1, index === 0 ? 0 : TIER_LABOUR_PRICE);
    addLine(items, `tier-${index + 1}-filling`, filling.label, 1, filling.price);
    addLine(items, `tier-${index + 1}-frosting`, frosting.label, 1, frosting.price);
    addLine(items, `tier-${index + 1}-texture`, texture.label, 1, texture.price);
  });
  design.decorations.filter((decoration) => decoration.visible !== false).forEach((decoration, index) => {
    const asset = decorationFor(decoration.assetId) || DECORATIONS[0];
    if (asset.price !== null && asset.price !== undefined) {
      addLine(items, `decoration-${index + 1}-${asset.id}`, asset.label, 1, asset.price);
    } else {
      hasPendingPricing = true;
      items.push({
        code: `decoration-${index + 1}-${asset.id}`,
        label: `${asset.label} (Price pending bakery review)`,
        quantity: 1,
        unitPrice: null,
        total: 0,
        pendingReview: true,
      });
    }
  });
  design.texts.forEach((text, index) => {
    if (text.value.trim()) addLine(items, `text-${index + 1}`, `Custom message: ${text.value.trim().slice(0, 24)}`, 1, TEXT_PRICE);
  });
  design.surfaceDesign?.elements?.filter((element) => element.visible !== false).forEach((element, index) => {
    if (element.kind === 'decoration') {
      const asset = decorationFor(element.assetId);
      if (asset) {
        if (asset.price !== null && asset.price !== undefined) {
          addLine(items, `surface-${index + 1}-decoration-${asset.id}`, `${asset.label} on ${element.surfaceId} surface`, 1, asset.price);
        } else {
          hasPendingPricing = true;
          items.push({
            code: `surface-${index + 1}-decoration-${asset.id}`,
            label: `${asset.label} on ${element.surfaceId} surface (Price pending bakery review)`,
            quantity: 1,
            unitPrice: null,
            total: 0,
            pendingReview: true,
          });
        }
      }
    } else if (element.kind === 'pattern') {
      const pattern = patternFor(element.patternId);
      if (pattern) addLine(items, `surface-${index + 1}-pattern-${pattern.id}`, `${pattern.label} on ${element.surfaceId} surface`, 1, pattern.price);
    } else if (element.kind === 'text') {
      if (element.text?.trim()) addLine(items, `surface-${index + 1}-text`, `Surface text: ${element.text.trim().slice(0, 24)}`, 1, SURFACE_TEXT_PRICE);
    } else if (element.kind === 'image') {
      if (element.imageDataUrl) addLine(items, `surface-${index + 1}-image`, `Uploaded image on ${element.surfaceId} surface`, 1, SURFACE_IMAGE_PRICE);
    }
  });
  if (design.dietary.eggless) addLine(items, 'dietary-eggless', 'Eggless recipe adjustment', 1, DIETARY_PRICES.eggless);
  if (design.dietary.nutFree) addLine(items, 'dietary-nut-free', 'Nut-free handling', 1, DIETARY_PRICES.nutFree);
  if (design.dietary.glutenFree) addLine(items, 'dietary-gluten-free', 'Gluten-free recipe adjustment', 1, DIETARY_PRICES.glutenFree);
  return {
    currency: 'LKR',
    items,
    total: items.reduce((sum, item) => sum + (typeof item.total === 'number' ? item.total : 0), 0),
    hasPendingPricing,
  };
}

function normalizeDesignPayload(input) {
  if (!input || typeof input !== 'object' || typeof input.name !== 'string' || input.name.trim().length < 2 || input.name.length > 120) return null;
  const specification = validateDesignSpec(input.specification);
  if (!specification) return null;
  specification.name = specification.name || input.name.trim();
  const priceBreakdown = calculateDesignPriceBreakdown(specification);
  if (!Number.isFinite(priceBreakdown.total) || priceBreakdown.total <= 0 || priceBreakdown.total > 1000000) return null;
  return { name: input.name.trim(), specification, estimatedPrice: priceBreakdown.total, priceBreakdown };
}

module.exports = {
  calculateDesignPriceBreakdown,
  normalizeDesignPayload,
  validateDesignSpec,
};
