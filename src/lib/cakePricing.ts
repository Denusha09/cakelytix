import type { CakeDesign, CakeDesignVersion, CakeDesignV2 } from '../types/cakeDesign';
import {
  CAKE_SIZES,
  DECORATION_ASSETS,
  DECORATIONS,
  DIETARY_PRICES,
  FILLINGS,
  FROSTING_TYPES,
  FROSTING_STYLES,
  FROSTING_TEXTURES,
  BORDERS,
  CAKE_TEMPLATES,
  SPONGE_FLAVORS,
  STAND_STYLES,
  SURFACE_IMAGE_PRICE,
  SURFACE_PATTERNS,
  SURFACE_TEXT_PRICE,
  TEXT_PRICE,
  TIER_LABOUR_PRICE,
  TOPPERS,
  V2_FILLINGS,
  V2_TEXTURES,
  isCakeDesignV2,
} from '../types/cakeDesign';
import { DESIGN_PRICE_MULTIPLIER } from '../config/business';
import { getShapeDefinition } from '../types/cakeShapes';

import { CURATED_ASSETS_BY_ID } from './designAssets';

const BASE_PRICE = 25;
const TIER_MULTIPLIERS: Record<number, number> = { 1: 1, 2: 1.6, 3: 2.2, 4: 2.9 };
const SHAPE_PREMIUM: Record<CakeDesign['shape'], number> = { round: 0, square: 5, heart: 7, hexagon: 6, oval: 4, rectangle: 6 };

export type PriceBreakdownItem = {
  code: string;
  label: string;
  quantity: number;
  unitPrice: number | null;
  total: number;
  pendingReview?: boolean;
};

export type PriceBreakdown = {
  currency: 'LKR';
  items: PriceBreakdownItem[];
  total: number;
  hasPendingPricing?: boolean;
};

function addLine(items: PriceBreakdownItem[], code: string, label: string, quantity: number, unitPrice: number | null) {
  if (quantity <= 0) return;
  if (unitPrice === null || unitPrice === undefined) {
    items.push({ code, label: `${label} (Price pending bakery review)`, quantity, unitPrice: null, total: 0, pendingReview: true });
    return;
  }
  if (unitPrice < 0) return;
  const total = Math.round(quantity * unitPrice);
  items.push({ code, label, quantity, unitPrice, total });
}

function calculateLegacyPrice(design: CakeDesign): number {
  const size = CAKE_SIZES.find((s) => s.id === design.size)!;
  const tierMult = TIER_MULTIPLIERS[design.tiers] ?? 1;
  const filling = FILLINGS.find((f) => f.id === design.filling)!;
  const frostingStyle = FROSTING_STYLES.find((f) => f.id === design.frostingStyle)!;
  const frostingTexture = FROSTING_TEXTURES.find((f) => f.id === design.frostingTexture)!;
  const decoration = DECORATIONS.find((d) => d.id === design.decoration)!;
  const border = BORDERS.find((b) => b.id === design.borderStyle)!;
  const topper = TOPPERS.find((t) => t.id === design.topper)!;
  const stand = STAND_STYLES.find((s) => s.id === design.cakeStand)!;

  let total =
    BASE_PRICE * tierMult +
    size.priceAdd +
    SHAPE_PREMIUM[design.shape] +
    Math.max(0, design.tierHeight - 0.55) * 18 +
    Math.max(0, 0.22 - design.tierTaper) * 12 +
    filling.priceAdd * Math.max(0, design.tiers - 1) +
    frostingStyle.priceAdd +
    frostingTexture.priceAdd +
    decoration.priceAdd +
    border.priceAdd +
    topper.priceAdd +
    stand.priceAdd;

  const canPlaceMessage = design.decoration === 'none' && design.topper === 'none';
  if (canPlaceMessage && design.message.trim().length > 0) total += 6;
  if (canPlaceMessage && design.message.trim().length > 0 && design.messageColor !== '#ffffff') total += 2;
  if (design.eggless) total += 8;
  if (design.nutFree) total += 6;
  if (design.glutenFree) total += 10;

  return Math.round(total * DESIGN_PRICE_MULTIPLIER);
}

export function calculateV2PriceBreakdown(design: CakeDesignV2): PriceBreakdown {
  const items: PriceBreakdownItem[] = [];
  let hasPendingPricing = false;
  const weightKg = Math.max(0.5, Number(design.weightKg) || 1);
  const template = design.template
    ? (CAKE_TEMPLATES.find((item) => item.id === design.template?.id) || CURATED_ASSETS_BY_ID.get(design.template.id))
    : null;

  if (template) {
    const tPrice = 'price' in template ? template.price : null;
    const tLabel = 'label' in template ? template.label : (template as { name: string }).name;
    if (tPrice !== null && tPrice !== undefined) {
      addLine(items, `template-${template.id}`, `${tLabel} sculpting and local 3D model setup`, 1, tPrice);
    } else {
      hasPendingPricing = true;
      items.push({
        code: `template-${template.id}`,
        label: `${tLabel} sculpting (Price pending bakery review)`,
        quantity: 1,
        unitPrice: null,
        total: 0,
        pendingReview: true,
      });
    }
  }

  design.tiers.forEach((tier, index) => {
    const sponge = SPONGE_FLAVORS.find((item) => item.id === tier.spongeFlavorId) || SPONGE_FLAVORS[0];
    const filling = V2_FILLINGS.find((item) => item.id === tier.fillingId) || V2_FILLINGS[0];
    const frostingType = FROSTING_TYPES.find((item) => item.id === tier.frosting.typeId) || FROSTING_TYPES[0];
    const texture = V2_TEXTURES.find((item) => item.id === tier.frosting.textureId) || V2_TEXTURES[0];
    const tierWeight = weightKg / Math.max(1, design.tiers.length);
    const shapeDef = getShapeDefinition(tier.shape);

    addLine(items, `tier-${index + 1}-sponge`, `${sponge.label} (${tier.diameter}" ${shapeDef.name} tier)`, tierWeight, sponge.price);
    addLine(items, `tier-${index + 1}-shape`, `${shapeDef.name} shape premium`, 1, shapeDef.surcharge);
    addLine(items, `tier-${index + 1}-assembly`, `Tier ${index + 1} stacking and finishing`, 1, index === 0 ? 0 : TIER_LABOUR_PRICE);
    addLine(items, `tier-${index + 1}-filling`, filling.label, 1, filling.price);
    addLine(items, `tier-${index + 1}-frosting`, frostingType.label, 1, frostingType.price);
    addLine(items, `tier-${index + 1}-texture`, texture.label, 1, texture.price);
  });

  design.decorations.filter((decoration) => decoration.visible !== false).forEach((decoration, index) => {
    const asset = DECORATION_ASSETS.find((item) => item.id === decoration.assetId) || CURATED_ASSETS_BY_ID.get(decoration.assetId);
    const label = asset ? ('label' in asset ? asset.label : (asset as { name: string }).name) : 'Decoration';
    const price = asset?.price ?? null;
    if (price !== null && price !== undefined) {
      addLine(items, `decoration-${index + 1}-${decoration.assetId}`, label, 1, price);
    } else {
      hasPendingPricing = true;
      items.push({
        code: `decoration-${index + 1}-${decoration.assetId}`,
        label: `${label} (Price pending bakery review)`,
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

  design.surfaceDesign?.elements.filter((element) => element.visible !== false).forEach((element, index) => {
    if (element.kind === 'decoration') {
      const asset = DECORATION_ASSETS.find((item) => item.id === element.assetId) || (element.assetId ? CURATED_ASSETS_BY_ID.get(element.assetId) : null);
      if (asset) {
        const label = 'label' in asset ? asset.label : (asset as { name: string }).name;
        const price = asset.price ?? null;
        if (price !== null && price !== undefined) {
          addLine(items, `surface-${index + 1}-decoration-${element.assetId}`, `${label} on ${element.surfaceId} surface`, 1, price);
        } else {
          hasPendingPricing = true;
          items.push({
            code: `surface-${index + 1}-decoration-${element.assetId}`,
            label: `${label} on ${element.surfaceId} surface (Price pending bakery review)`,
            quantity: 1,
            unitPrice: null,
            total: 0,
            pendingReview: true,
          });
        }
      }
    } else if (element.kind === 'pattern') {
      const pattern = SURFACE_PATTERNS.find((item) => item.id === element.patternId);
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

  const total = items.reduce((sum, item) => sum + (typeof item.total === 'number' ? item.total : 0), 0);
  const resolvedPending = hasPendingPricing || items.some((item) => item.pendingReview === true);
  return { currency: 'LKR', items, total, hasPendingPricing: resolvedPending };
}

export function calculatePriceBreakdown(design: CakeDesignVersion): PriceBreakdown {
  if (isCakeDesignV2(design)) return calculateV2PriceBreakdown(design);
  return {
    currency: 'LKR',
    items: [{ code: 'legacy-estimate', label: 'Legacy cake design estimate', quantity: 1, unitPrice: calculateLegacyPrice(design), total: calculateLegacyPrice(design) }],
    total: calculateLegacyPrice(design),
  };
}

export function calculatePrice(design: CakeDesignVersion): number {
  return calculatePriceBreakdown(design).total;
}

export function getSizeScale(size: CakeDesign['size']): number {
  return CAKE_SIZES.find((s) => s.id === size)?.scale ?? 1;
}
