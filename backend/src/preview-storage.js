// backend/src/preview-storage.js
// Safe storage abstraction for generated cake preview images

const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { getShapeById } = require('./cake-shapes');

const PREVIEWS_DIR = path.resolve(__dirname, '..', 'public', 'generated-previews');

function ensureStorageDir() {
  if (!fs.existsSync(PREVIEWS_DIR)) {
    fs.mkdirSync(PREVIEWS_DIR, { recursive: true });
  }
}

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'svg']);

/**
 * Saves an image buffer to disk and returns its public URL path.
 */
function savePreviewImage({ designId, buffer, extension = 'jpg' }) {
  ensureStorageDir();
  const rawExt = String(extension || 'jpg').replace(/^\./, '').toLowerCase().trim();
  const safeExt = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : 'jpg';
  const safeDesignId = Number.isInteger(Number(designId)) ? Number(designId) : 'draft';
  const timestamp = Date.now();
  const randomSuffix = randomBytes(16).toString('hex');
  const filename = `cake-preview-${safeDesignId}-${timestamp}-${randomSuffix}.${safeExt}`;
  const filePath = path.resolve(PREVIEWS_DIR, filename);

  if (!filePath.startsWith(PREVIEWS_DIR)) {
    throw new Error('Invalid path traversal attempt');
  }

  fs.writeFileSync(filePath, buffer);

  return {
    filename,
    filePath,
    url: `/generated-previews/${filename}`,
  };
}

/**
 * Generates an SVG preview buffer as a high-fidelity visual rendering of the design.
 * Used for demo fallback, tests, or when external AI image generation is disabled.
 */
function generateSvgPreview(specification) {
  const spec = specification || {};
  const tiers = Array.isArray(spec.tiers) ? spec.tiers : [];
  const width = 800;
  const height = 800;

  // Background and pedestal
  const stand = spec.presentation?.cakeStand || 'silver';
  const standColor = stand === 'marble' ? '#e2e8f0' : stand === 'wood' ? '#854d0e' : '#94a3b8';
  const standHighlight = stand === 'marble' ? '#f8fafc' : stand === 'wood' ? '#a16207' : '#cbd5e1';

  let tierSvg = '';
  const baseY = 580;
  let currentY = baseY;

  // Render tiers from bottom to top
  tiers.forEach((tier, index) => {
    const shape = getShapeById(tier.shape);
    const shapeId = shape ? shape.id : 'shape-round';
    const diameter = Number(tier.diameter) || 8;
    const tierH = Math.max(50, Math.round((Number(tier.height) || 0.55) * 120));
    const tierW = Math.round(diameter * 38);
    const x = (width - tierW) / 2;
    const y = currentY - tierH;

    const frostingColor = tier.frosting?.color || '#fff7ed';
    const accentColor = tier.frosting?.accentColor || '#ffffff';

    if (shapeId === 'shape-round' || shapeId === 'shape-oval') {
      const rx = shapeId === 'shape-oval' ? tierW / 2 : tierW / 2;
      const ry = shapeId === 'shape-oval' ? 24 : 32;
      tierSvg += `
        <!-- Tier ${index + 1} (${shape?.name || 'Round'}) -->
        <g id="tier-${index}">
          <!-- Side cylinder body -->
          <rect x="${x}" y="${y + ry}" width="${tierW}" height="${tierH}" fill="url(#grad-${index})" filter="url(#drop-shadow)" />
          <!-- Bottom cap -->
          <ellipse cx="${width / 2}" cy="${y + tierH + ry}" rx="${rx}" ry="${ry}" fill="${frostingColor}" opacity="0.9" />
          <!-- Top surface cap -->
          <ellipse cx="${width / 2}" cy="${y + ry}" rx="${rx}" ry="${ry}" fill="${frostingColor}" stroke="${accentColor}" stroke-width="2" />
          <!-- Subtle sheen highlight -->
          <ellipse cx="${width / 2}" cy="${y + ry}" rx="${rx * 0.85}" ry="${ry * 0.75}" fill="white" opacity="0.18" />
        </g>
      `;
    } else if (shapeId === 'shape-heart') {
      tierSvg += `
        <!-- Tier ${index + 1} (Heart) -->
        <g id="tier-${index}">
          <rect x="${x + 20}" y="${y + 20}" width="${tierW - 40}" height="${tierH}" rx="12" fill="url(#grad-${index})" />
          <path d="M ${width / 2} ${y + tierH * 0.7} C ${width / 2 - tierW * 0.5} ${y - 10}, ${width / 2 - tierW * 0.4} ${y - tierH * 0.4}, ${width / 2} ${y + 15} C ${width / 2 + tierW * 0.4} ${y - tierH * 0.4}, ${width / 2 + tierW * 0.5} ${y - 10}, ${width / 2} ${y + tierH * 0.7} Z" fill="${frostingColor}" stroke="${accentColor}" stroke-width="2" />
        </g>
      `;
    } else {
      // Square, Rectangle, Hexagon
      const rx = shapeId === 'shape-hexagon' ? 16 : 8;
      tierSvg += `
        <!-- Tier ${index + 1} (${shape?.name || 'Square'}) -->
        <g id="tier-${index}">
          <rect x="${x}" y="${y}" width="${tierW}" height="${tierH}" rx="${rx}" fill="url(#grad-${index})" filter="url(#drop-shadow)" />
          <rect x="${x + 4}" y="${y + 4}" width="${tierW - 8}" height="28" rx="${rx}" fill="${frostingColor}" stroke="${accentColor}" stroke-width="1.5" />
          <line x1="${x}" y1="${y + 32}" x2="${x + tierW}" y2="${y + 32}" stroke="${accentColor}" stroke-width="1.5" opacity="0.6" />
        </g>
      `;
    }

    currentY = y;
  });

  // Decorations & Toppers
  let decoSvg = '';
  const activeDecorations = (spec.decorations || []).filter((d) => d.visible !== false);
  activeDecorations.forEach((d, i) => {
    const decoX = width / 2 + (d.position?.x || 0) * 160;
    const decoY = currentY + (d.position?.y || 0) * 80 - 15;
    const color = d.color || '#eab308';
    decoSvg += `
      <g transform="translate(${decoX}, ${decoY}) scale(${(d.scale || 1) * 0.9})">
        <circle cx="0" cy="0" r="14" fill="${color}" stroke="#ffffff" stroke-width="2" filter="url(#glow)" />
        <circle cx="-3" cy="-3" r="4" fill="#ffffff" opacity="0.6" />
      </g>
    `;
  });

  // Text message
  let textSvg = '';
  const activeTexts = (spec.texts || []).filter((t) => t.value && t.value.trim());
  if (activeTexts[0]) {
    const txt = activeTexts[0];
    textSvg = `
      <text x="${width / 2}" y="${currentY + 18}" font-family="${txt.font === 'cursive' ? 'Brush Script MT, cursive' : 'Georgia, serif'}" font-size="20" font-weight="600" fill="${txt.color || '#e11d48'}" text-anchor="middle" filter="url(#text-shadow)">
        ${escapeXml(txt.value.trim())}
      </text>
    `;
  }

  // Gradients for tiers
  const gradients = tiers.map((tier, idx) => {
    const baseColor = tier.frosting?.color || '#fff7ed';
    return `
      <linearGradient id="grad-${idx}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${baseColor}" stop-opacity="0.85" />
        <stop offset="35%" stop-color="#ffffff" stop-opacity="0.3" />
        <stop offset="65%" stop-color="${baseColor}" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0.25" />
      </linearGradient>
    `;
  }).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <!-- Background studio glow -->
    <radialGradient id="bgGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#2a2521" />
      <stop offset="100%" stop-color="#0f0d0b" />
    </radialGradient>
    <!-- Cake stand gradient -->
    <linearGradient id="standGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${standColor}" />
      <stop offset="40%" stop-color="${standHighlight}" />
      <stop offset="100%" stop-color="${standColor}" />
    </linearGradient>
    <filter id="drop-shadow" x="-10%" y="-10%" width="130%" height="140%">
      <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#000000" flood-opacity="0.6" />
    </filter>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#ffffff" flood-opacity="0.4" />
    </filter>
    <filter id="text-shadow">
      <feDropShadow dx="0" dy="1" stdDeviation="2" flood-color="#000000" flood-opacity="0.5" />
    </filter>
    ${gradients}
  </defs>

  <!-- Studio Background -->
  <rect width="${width}" height="${height}" fill="url(#bgGlow)" />
  <circle cx="400" cy="380" r="320" fill="#f59e0b" opacity="0.04" filter="blur(60px)" />

  <!-- Cake Stand Pedestal -->
  <g id="cake-stand" filter="url(#drop-shadow)">
    <!-- Base plate -->
    <ellipse cx="400" cy="670" rx="190" ry="24" fill="url(#standGrad)" />
    <!-- Column stem -->
    <path d="M 370 660 L 385 595 L 415 595 L 430 660 Z" fill="url(#standGrad)" />
    <!-- Top platter -->
    <ellipse cx="400" cy="595" rx="270" ry="34" fill="url(#standGrad)" />
    <ellipse cx="400" cy="593" rx="255" ry="30" fill="${standHighlight}" opacity="0.5" />
  </g>

  <!-- Cake Tiers -->
  ${tierSvg}

  <!-- Inscriptions -->
  ${textSvg}

  <!-- 3D Figurines & Decorations -->
  ${decoSvg}

  <!-- Studio Watermark / Badge -->
  <g transform="translate(40, 750)">
    <text x="0" y="0" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" fill="#9ca3af" letter-spacing="1.5">
      CAKELYTIX ARTISAN STUDIO 2D PREVIEW
    </text>
  </g>
</svg>`;

  return Buffer.from(svg, 'utf-8');
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

module.exports = {
  PREVIEWS_DIR,
  ensureStorageDir,
  savePreviewImage,
  generateSvgPreview,
};
