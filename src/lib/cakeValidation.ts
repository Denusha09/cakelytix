import type { CakeDesign, CakeDesignVersion, CakeDesignV2 } from '../types/cakeDesign';
import {
  CAKE_TEMPLATES,
  DECORATION_ASSETS,
  FROSTING_TYPES,
  MAX_SURFACE_ELEMENTS,
  MAX_SURFACE_IMAGE_DATA_URL_LENGTH,
  SPONGE_FLAVORS,
  SURFACE_PATTERNS,
  V2_FILLINGS,
  V2_TEXTURES,
  isCakeDesignV2,
} from '../types/cakeDesign';
import { isValidShapeId } from '../types/cakeShapes';
import { CURATED_ASSETS_BY_ID, isCuratedDecoration, isCuratedTemplate } from './designAssets';

export interface ValidationIssue {
  type: 'error' | 'warning';
  message: string;
}

const hexColor = /^#[0-9a-f]{6}$/i;
const safeImageDataUrl = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
const templatePartIds = ['cakeBody', 'water', 'koiFish', 'lilies', 'seaweed'];
const surfaceElementKinds = ['decoration', 'pattern', 'text', 'image'];
const inRange = (value: number, min: number, max: number) => Number.isFinite(value) && value >= min && value <= max;

function isSurfaceId(surfaceId: string, design: CakeDesignV2) {
  if (['top', 'front', 'template'].includes(surfaceId)) return true;
  if (surfaceId === 'template-main') return Boolean(design.template);
  return design.tiers.some((tier) => surfaceId === `${tier.id}-top` || surfaceId === `${tier.id}-side`);
}

function validateV2Design(design: CakeDesignV2): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!inRange(design.weightKg, 0.5, 8)) issues.push({ type: 'error', message: 'Cake weight must be between 0.5 kg and 8 kg.' });
  if (design.tiers.length < 1 || design.tiers.length > 4) issues.push({ type: 'error', message: 'Create between 1 and 4 cake tiers.' });
  if (design.decorations.length > 24) issues.push({ type: 'error', message: 'Use 24 decorations or fewer so the bakery can produce the design reliably.' });
  if (design.texts.length > 4) issues.push({ type: 'error', message: 'Use 4 custom text items or fewer.' });
  if (design.surfaceDesign?.elements && design.surfaceDesign.elements.length > MAX_SURFACE_ELEMENTS) {
    issues.push({ type: 'error', message: `Use ${MAX_SURFACE_ELEMENTS} surface canvas elements or fewer.` });
  }

  if (design.template) {
    const template = CAKE_TEMPLATES.find((item) => item.id === design.template?.id) || CURATED_ASSETS_BY_ID.get(design.template.id);
    if (!template) {
      issues.push({ type: 'error', message: 'Selected cake template is not available.' });
    } else {
      const templateModelPath = template.modelPath;
      const templateThumbnailPath = 'thumbnailPath' in template ? template.thumbnailPath : undefined;
      if (!isCuratedTemplate(design.template.id) && !CAKE_TEMPLATES.some((item) => item.id === design.template?.id)) {
        issues.push({ type: 'error', message: 'Selected cake template is not customer-approved.' });
      }
      if (design.template.modelPath !== templateModelPath || (design.template.thumbnailPath && templateThumbnailPath && design.template.thumbnailPath !== templateThumbnailPath)) {
        issues.push({ type: 'error', message: 'Selected cake template uses an invalid local model path.' });
      }
      if (design.template.sourcePrompt && design.template.sourcePrompt.length > 160) {
        issues.push({ type: 'error', message: 'Cake idea prompt must be 160 characters or fewer.' });
      }
      if (design.template.partColors) {
        Object.entries(design.template.partColors).forEach(([partId, color]) => {
          if (!templatePartIds.includes(partId) || typeof color !== 'string' || !hexColor.test(color)) {
            issues.push({ type: 'error', message: 'Cake template part colours must use supported parts and valid hex colours.' });
          }
        });
      }
    }
  }

  const tierIds = new Set(design.tiers.map((tier) => tier.id));
  design.tiers.forEach((tier, index) => {
    if (!tier.id.trim()) issues.push({ type: 'error', message: `Tier ${index + 1} is missing an id.` });
    if (!isValidShapeId(tier.shape)) issues.push({ type: 'error', message: `Tier ${index + 1} has an unsupported shape.` });
    if (!inRange(tier.diameter, 5, 14)) issues.push({ type: 'error', message: `Tier ${index + 1} diameter must be between 5 and 14 inches.` });
    if (!inRange(tier.height, 0.35, 0.85)) issues.push({ type: 'error', message: `Tier ${index + 1} height must be between 0.35 and 0.85.` });
    if (!SPONGE_FLAVORS.some((item) => item.id === tier.spongeFlavorId)) issues.push({ type: 'error', message: `Tier ${index + 1} has an unknown sponge flavor.` });
    if (!V2_FILLINGS.some((item) => item.id === tier.fillingId)) issues.push({ type: 'error', message: `Tier ${index + 1} has an unknown filling.` });
    if (!FROSTING_TYPES.some((item) => item.id === tier.frosting.typeId)) issues.push({ type: 'error', message: `Tier ${index + 1} has an unknown icing type.` });
    if (!V2_TEXTURES.some((item) => item.id === tier.frosting.textureId)) issues.push({ type: 'error', message: `Tier ${index + 1} has an unknown finish.` });
    if (!hexColor.test(tier.frosting.color)) issues.push({ type: 'error', message: `Tier ${index + 1} needs a valid frosting colour.` });
    if (tier.frosting.accentColor && !hexColor.test(tier.frosting.accentColor)) issues.push({ type: 'error', message: `Tier ${index + 1} needs a valid accent colour.` });
  });

  for (let i = 1; i < design.tiers.length; i++) {
    if (design.tiers[i].diameter > design.tiers[i - 1].diameter) {
      issues.push({
        type: 'warning',
        message: `Tier ${i + 1} (${design.tiers[i].diameter}") is wider than Tier ${i} (${design.tiers[i - 1].diameter}"). Lower tiers should typically be wider for structural stability.`,
      });
    }
  }

  if (design.tiers.length >= 3 && Math.max(...design.tiers.map((tier) => tier.diameter)) < 8) {
    issues.push({ type: 'warning', message: 'Three or more tiers work best with at least one 8-inch base tier.' });
  }

  design.decorations.forEach((decoration, index) => {
    if (!DECORATION_ASSETS.some((item) => item.id === decoration.assetId) && !isCuratedDecoration(decoration.assetId)) issues.push({ type: 'error', message: `Decoration ${index + 1} uses an unavailable asset.` });
    if (!tierIds.has(decoration.tierId)) issues.push({ type: 'error', message: `Decoration ${index + 1} is not attached to an existing tier.` });
    if (!inRange(decoration.position.x, -1.5, 1.5) || !inRange(decoration.position.y, -0.3, 1.5) || !inRange(decoration.position.z, -1.5, 1.5)) {
      issues.push({ type: 'error', message: `Decoration ${index + 1} is outside the editable cake area.` });
    }
    if (!inRange(decoration.rotation.x, -6.3, 6.3) || !inRange(decoration.rotation.y, -6.3, 6.3) || !inRange(decoration.rotation.z, -6.3, 6.3)) {
      issues.push({ type: 'error', message: `Decoration ${index + 1} rotation is invalid.` });
    }
    if (!inRange(decoration.scale, 0.35, 2.5)) issues.push({ type: 'error', message: `Decoration ${index + 1} scale must be between 0.35 and 2.5.` });
    if (decoration.color && !hexColor.test(decoration.color)) issues.push({ type: 'error', message: `Decoration ${index + 1} needs a valid colour.` });
    if (decoration.visible !== undefined && typeof decoration.visible !== 'boolean') issues.push({ type: 'error', message: `Decoration ${index + 1} visibility is invalid.` });
  });

  design.texts.forEach((text, index) => {
    if (!tierIds.has(text.tierId)) issues.push({ type: 'error', message: `Text ${index + 1} is not attached to an existing tier.` });
    if (text.value.length > 32) issues.push({ type: 'error', message: `Text ${index + 1} must be 32 characters or fewer.` });
    if (!hexColor.test(text.color)) issues.push({ type: 'error', message: `Text ${index + 1} needs a valid colour.` });
    if (!inRange(text.size, 0.5, 2)) issues.push({ type: 'error', message: `Text ${index + 1} size must be between 0.5 and 2.` });
  });

  if (design.surfaceDesign) {
    if (!isSurfaceId(design.surfaceDesign.selectedSurfaceId, design)) {
      issues.push({ type: 'error', message: 'Selected cake surface is unavailable.' });
    }
    const elementIds = new Set<string>();
    design.surfaceDesign.elements.forEach((element, index) => {
      if (elementIds.has(element.id)) issues.push({ type: 'error', message: `Canvas element ${index + 1} uses a duplicate id.` });
      elementIds.add(element.id);
      if (!isSurfaceId(element.surfaceId, design)) issues.push({ type: 'error', message: `Canvas element ${index + 1} uses an unavailable surface.` });
      if (!surfaceElementKinds.includes(element.kind)) issues.push({ type: 'error', message: `Canvas element ${index + 1} uses an unavailable type.` });
      if (!hexColor.test(element.color)) issues.push({ type: 'error', message: `Canvas element ${index + 1} needs a valid colour.` });
      if (!inRange(element.x, 0, 1) || !inRange(element.y, 0, 1)) issues.push({ type: 'error', message: `Canvas element ${index + 1} is outside the editable surface.` });
      if (!inRange(element.width, 0.05, 0.8) || !inRange(element.height, 0.05, 0.8)) issues.push({ type: 'error', message: `Canvas element ${index + 1} size is invalid.` });
      if (!inRange(element.rotation, -180, 180)) issues.push({ type: 'error', message: `Canvas element ${index + 1} rotation is invalid.` });
      if (element.visible !== undefined && typeof element.visible !== 'boolean') issues.push({ type: 'error', message: `Canvas element ${index + 1} visibility is invalid.` });
      if (element.kind === 'decoration' && !DECORATION_ASSETS.some((item) => item.id === element.assetId)) issues.push({ type: 'error', message: `Canvas decoration ${index + 1} uses an unavailable asset.` });
      if (element.kind === 'pattern' && !SURFACE_PATTERNS.some((item) => item.id === element.patternId)) issues.push({ type: 'error', message: `Canvas pattern ${index + 1} is unavailable.` });
      if (element.kind === 'text' && (!element.text || element.text.length > 48)) issues.push({ type: 'error', message: `Canvas text ${index + 1} must be 1 to 48 characters.` });
      if (element.kind === 'image' && (!element.imageDataUrl || element.imageDataUrl.length > MAX_SURFACE_IMAGE_DATA_URL_LENGTH || !safeImageDataUrl.test(element.imageDataUrl))) {
        issues.push({ type: 'error', message: `Canvas image ${index + 1} must be a compressed PNG, JPG, or WebP image.` });
      }
    });
  }

  return issues;
}

function validateLegacyDesign(design: CakeDesign): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (design.size === '6' && design.tiers >= 3) {
    issues.push({
      type: 'error',
      message: 'A 6-inch base cannot safely support 3+ tiers. Use 8 inch or larger, or reduce tiers.',
    });
  }

  if (design.size === '8' && design.tiers === 4) {
    issues.push({
      type: 'warning',
      message: 'A 4-tier cake on an 8-inch base is visually dramatic but needs staff feasibility review.',
    });
  }

  if (design.tiers === 4 && design.tierTaper < 0.16) {
    issues.push({
      type: 'warning',
      message: 'Low tier taper on 4 tiers may look heavy. Increase taper for a wedding-cake silhouette.',
    });
  }

  if (design.size === '6' && design.tiers === 2 && ['flowers', 'orchids', 'macarons', 'donuts', 'crown'].includes(design.decoration)) {
    issues.push({
      type: 'warning',
      message: 'Large decorations on a small 2-tier cake may look crowded. Consider a larger size.',
    });
  }

  if (design.frostingStyle === 'drip' && design.frostingColor === '#fef08a') {
    issues.push({
      type: 'warning',
      message: 'Light frosting with chocolate drip creates strong contrast — confirm this is intended.',
    });
  }

  if (design.message.length > 24) {
    issues.push({
      type: 'error',
      message: 'Message exceeds 24 characters. Shorten for best results on the cake top.',
    });
  }

  if (design.message.trim().length > 0 && (design.decoration !== 'none' || design.topper !== 'none')) {
    issues.push({
      type: 'warning',
      message: 'Top writing is hidden because the top surface already has decorations or a topper.',
    });
  }

  if (design.tiers === 1 && ['figurine', 'custom', 'photo'].includes(design.topper)) {
    issues.push({
      type: 'warning',
      message: 'Custom toppers work best on multi-tier or larger single-tier cakes.',
    });
  }

  if (design.frostingTexture === 'mirror-glaze' && design.frostingStyle === 'rosette') {
    issues.push({
      type: 'warning',
      message: 'Mirror glaze and rosette piping are different finish styles. Staff may simplify one of them.',
    });
  }

  return issues;
}

export function validateDesign(design: CakeDesignVersion): ValidationIssue[] {
  return isCakeDesignV2(design) ? validateV2Design(design) : validateLegacyDesign(design);
}

export function canAddToCart(issues: ValidationIssue[]): boolean {
  return !issues.some((i) => i.type === 'error');
}
