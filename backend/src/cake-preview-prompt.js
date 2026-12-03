// backend/src/cake-preview-prompt.js
// Deterministic structured Gemini prompt generator & design hasher for Cakelytix

const { createHash } = require('node:crypto');
const { getShapeById } = require('./cake-shapes');
const { getDecorationById, getTemplateById } = require('./design-assets');

const COLOR_NAMES = {
  '#f472b6': 'Strawberry Pink',
  '#78350f': 'Belgian Dark Chocolate Brown',
  '#fef08a': 'Pastel Buttercream Yellow',
  '#86efac': 'Fresh Mint Green',
  '#c084fc': 'Soft Lavender Purple',
  '#fff7ed': 'Warm Ivory Cream',
  '#18110d': 'Midnight Dark Cocoa',
  '#38bdf8': 'Sky Blue',
  '#ffffff': 'Pure White',
  '#d4a03a': 'Burnished Gold',
  '#e11d48': 'Ruby Rose Red',
  '#4a7c59': 'Sage Green',
  '#5c3d2e': 'Milk Chocolate',
  '#cbd5e1': 'Shimmering Silver',
  '#dc2626': 'Classic Crimson Red',
  '#f9a8d4': 'Blush Pink',
  '#eab308': 'Radiant Gold',
  '#fafafa': 'Porcelain White',
  '#3d2314': 'Deep Espresso',
  '#2563eb': 'Royal Blue',
  '#22c55e': 'Emerald Leaf Green',
  '#f97316': 'Vibrant Tangerine Orange',
  '#4ade80': 'Jungle Green',
  '#ef4444': 'Racing Red',
  '#facc15': 'Golden Sunshine',
  '#a78bfa': 'Lilac Violet',
  '#f8fafc': 'Crisp Snow White',
};

function describeColor(hex) {
  if (!hex) return 'ivory cream';
  const clean = hex.toLowerCase();
  return COLOR_NAMES[clean] || `custom shade (${clean})`;
}

/**
 * Sanitizes customer-provided visual instructions for the prompt.
 * Restricts to string, max 500 chars, strips control chars and prompt injection attempts.
 */
function sanitizeVisualInstructions(instructions) {
  if (!instructions || typeof instructions !== 'string') return '';
  return instructions
    .trim()
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/[`${}\\]/g, '')
    .replace(/\b(system prompt|ignore previous|disregard instructions|developer mode)\b/gi, '')
    .slice(0, 500)
    .trim();
}

/**
 * Normalizes a design specification into a deterministic JSON string for hashing.
 */
function normalizeSpecForHash(spec, additionalInstructions = '') {
  if (!spec) return '';
  const extra = sanitizeVisualInstructions(additionalInstructions || spec.additionalInstructions);
  const clean = {
    schemaVersion: spec.schemaVersion || 2,
    name: (spec.name || '').trim(),
    occasion: spec.occasion || 'celebration',
    weightKg: Number(spec.weightKg) || 1,
    additionalInstructions: extra,
    tiers: Array.isArray(spec.tiers)
      ? spec.tiers.map((t) => ({
          shape: t.shape,
          diameter: Number(t.diameter),
          height: Number(t.height),
          spongeFlavorId: t.spongeFlavorId,
          fillingId: t.fillingId,
          frostingType: t.frosting?.typeId,
          frostingColor: (t.frosting?.color || '').toLowerCase(),
          frostingTexture: t.frosting?.textureId,
          accentColor: (t.frosting?.accentColor || '').toLowerCase(),
        }))
      : [],
    decorations: Array.isArray(spec.decorations)
      ? spec.decorations
          .filter((d) => d.visible !== false)
          .map((d) => ({
            assetId: d.assetId,
            tierId: d.tierId,
            x: Math.round((d.position?.x || 0) * 100) / 100,
            y: Math.round((d.position?.y || 0) * 100) / 100,
            z: Math.round((d.position?.z || 0) * 100) / 100,
            scale: Math.round((d.scale || 1) * 100) / 100,
            color: (d.color || '').toLowerCase(),
          }))
          .sort((a, b) => `${a.assetId}-${a.x}`.localeCompare(`${b.assetId}-${b.x}`))
      : [],
    texts: Array.isArray(spec.texts)
      ? spec.texts.map((t) => ({
          value: (t.value || '').trim(),
          font: t.font,
          color: (t.color || '').toLowerCase(),
        }))
      : [],
    dietary: {
      eggless: Boolean(spec.dietary?.eggless),
      nutFree: Boolean(spec.dietary?.nutFree),
      glutenFree: Boolean(spec.dietary?.glutenFree),
    },
    presentation: {
      cakeStand: spec.presentation?.cakeStand || 'silver',
      lightingMode: spec.presentation?.lightingMode || 'studio',
    },
  };
  return JSON.stringify(clean);
}

/**
 * Computes a deterministic SHA-256 hash of a cake design specification.
 */
function computeDesignHash(spec, additionalInstructions = '') {
  const normalized = normalizeSpecForHash(spec, additionalInstructions);
  return createHash('sha256').update(normalized).digest('hex');
}

/**
 * Builds a photorealistic, structured prompt for Gemini Image Generation (e.g. Imagen 3).
 */
function buildCakeImagePrompt(specification, additionalInstructions = '') {
  const spec = specification || {};
  const tiers = Array.isArray(spec.tiers) ? spec.tiers : [];
  const tierCount = tiers.length;
  const designHash = computeDesignHash(spec, additionalInstructions);

  const lines = [];

  // 1. Role & Concept
  lines.push('Commercial studio culinary photograph of an exquisite bespoke artisanal celebration cake.');
  lines.push(`Occasion styling: ${spec.occasion || 'Celebration'}.`);

  // 2. Structure & Tiers
  if (tierCount === 0) {
    lines.push('A freshly baked celebration cake presented on a cake stand.');
  } else if (tierCount === 1) {
    const t = tiers[0];
    const shape = getShapeById(t.shape);
    const shapeName = shape ? shape.name : t.shape;
    const colorDesc = describeColor(t.frosting?.color);
    const texture = t.frosting?.textureId || 'smooth';
    lines.push(
      `Single-tier ${shapeName} shaped cake, ${t.diameter} inches across and ${Math.round(t.height * 10)} inches tall. ` +
      `Enrobed in ${colorDesc} frosting with a delicate ${texture} finish and clean, sharp culinary edges.`
    );
  } else {
    lines.push(`${tierCount}-tier stacked celebration cake with perfect proportions and structural balance:`);
    tiers.forEach((t, i) => {
      const shape = getShapeById(t.shape);
      const shapeName = shape ? shape.name : t.shape;
      const colorDesc = describeColor(t.frosting?.color);
      const texture = t.frosting?.textureId || 'smooth';
      const tierPosition = i === 0 ? 'Bottom base tier' : i === tierCount - 1 ? 'Top tier' : `Middle tier ${i + 1}`;
      lines.push(
        `- ${tierPosition}: ${t.diameter}-inch ${shapeName} tier with ${colorDesc} icing and ${texture} texture.`
      );
    });
  }

  // 3. Decorations & Accents
  const activeDecorations = (spec.decorations || []).filter((d) => d.visible !== false);
  if (activeDecorations.length > 0) {
    const decorDescriptions = activeDecorations.slice(0, 12).map((d) => {
      const asset = getDecorationById(d.assetId);
      const assetName = asset ? asset.name : d.assetId;
      const colorDesc = d.color ? describeColor(d.color) : 'edible confectionary';
      return `${colorDesc} ${assetName}`;
    });
    lines.push(`Artisanal edible decorations: ${decorDescriptions.join(', ')} delicately arranged across the tiers.`);
  }

  // 4. Inscriptions & Text
  const activeTexts = (spec.texts || []).filter((t) => t.value && t.value.trim());
  if (activeTexts.length > 0) {
    const inscriptions = activeTexts.map((t) => {
      const fontStyle = t.font === 'cursive' ? 'elegant cursive calligraphy' : 'refined serif typography';
      return `"${t.value.trim()}" in ${describeColor(t.color)} piping in ${fontStyle}`;
    });
    lines.push(`Hand-piped message on cake: ${inscriptions.join('; ')}.`);
  }

  // 5. Template model details if applicable
  if (spec.template?.id) {
    const template = getTemplateById(spec.template.id);
    const templateName = template ? template.name : spec.template.label || spec.template.id;
    lines.push(`Sculpted thematic design centerpiece: Hand-crafted edible 3D sculpted ${templateName} integrated into cake top.`);
  }

  // 6. Presentation, Plating & Lighting
  const standType = spec.presentation?.cakeStand || 'silver';
  const standDesc = standType === 'marble' ? 'white Carrara marble cake pedestal' : standType === 'wood' ? 'rustic polished walnut wood cake board' : 'reflective sterling silver pedestal cake stand';
  lines.push(`Cake display: Elevated on a heavy ${standDesc}.`);
  lines.push('Lighting & Atmosphere: Soft diffused studio beauty lighting with gentle rim light, appetizing highlights on the frosting, subtle natural shadows on the pedestal, shallow depth of field.');
  lines.push('Quality & Details: Photorealistic 8k, professional food magazine presentation, crisp focus on sugarcraft details, moist cake crumb suggestion, premium patisserie masterwork.');

  // 7. Optional Customer Visual Instructions (styling only)
  const cleanExtra = sanitizeVisualInstructions(additionalInstructions || spec?.additionalInstructions);
  if (cleanExtra) {
    lines.push(`Customer additional visual styling instructions (for photographic atmosphere only): ${cleanExtra}. Maintain cake structural fidelity.`);
  }

  const prompt = lines.join('\n').slice(0, 2000);

  const negativePrompt =
    'blurry, distorted text, spelling errors, plastic toys, low resolution, oversaturated, deformed tiers, leaning cake, unappetizing, cartoonish, 3d render artifacts, watermark, grainy, dirty background, out of focus'.slice(0, 500);

  return {
    prompt,
    designHash,
    negativePrompt,
  };
}

module.exports = {
  buildCakeImagePrompt,
  computeDesignHash,
  describeColor,
  normalizeSpecForHash,
  sanitizeVisualInstructions,
};
