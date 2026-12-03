import { Activity, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { CakeDesign, CakeDesignVersion } from '../../types/cakeDesign';
import { calculatePriceBreakdown } from '../../lib/cakePricing';
import { getShapeDefinition } from '../../types/cakeShapes';
import { CURATED_ASSETS_BY_ID } from '../../lib/designAssets';
import { formatCurrency, PREPARATION_NOTICE_MESSAGE } from '../../config/business';
import {
  BORDERS,
  CAKE_SIZES,
  CAKE_TEMPLATES,
  DECORATION_ASSETS,
  DECORATIONS,
  FILLINGS,
  FROSTING_TYPES,
  FROSTING_STYLES,
  FROSTING_TEXTURES,
  LIGHTING_MODES,
  OCCASIONS,
  SPONGE_FLAVORS,
  STAND_STYLES,
  TOPPERS,
  V2_FILLINGS,
  V2_TEXTURES,
  cakeDesignV2ToLegacy,
  isCakeDesignV2,
} from '../../types/cakeDesign';

interface ProductionBriefProps {
  design: CakeDesignVersion;
}

export default function ProductionBrief({ design }: ProductionBriefProps) {
  if (isCakeDesignV2(design)) {
    const legacy = cakeDesignV2ToLegacy(design);
    const template = design.template
      ? CAKE_TEMPLATES.find((item) => item.id === design.template?.id) || CURATED_ASSETS_BY_ID.get(design.template.id)
      : null;
    const templateLabel = template ? ('label' in template ? template.label : (template as { name: string }).name) : null;
    const partColors = design.template?.partColors
      ? Object.entries(design.template.partColors).map(([part, color]) => `${part}: ${color}`).join(', ')
      : 'None';
    const surfaceElements = design.surfaceDesign?.elements || [];
    const priceBreakdown = calculatePriceBreakdown(design);

    // Map tier ids to tier numbers for decoration target tier resolution
    const tierMap = new Map<string, number>();
    design.tiers.forEach((t, i) => tierMap.set(t.id, i + 1));

    // Calculate real serving count from tier diameters
    const calculatedServings = design.tiers.reduce((acc, t) => {
      const radius = t.diameter / 2;
      return acc + Math.round((Math.PI * radius * radius) / 4.8);
    }, 0);

    // Group decorations by asset with counts and target tiers
    const decoSummaryMap = new Map<string, { label: string; count: number; tiers: Set<number> }>();
    design.decorations
      .filter((d) => d.visible !== false)
      .forEach((d) => {
        const asset = DECORATION_ASSETS.find((item) => item.id === d.assetId) || CURATED_ASSETS_BY_ID.get(d.assetId);
        const label = asset ? ('label' in asset ? asset.label : (asset as { name: string }).name) : d.assetId;
        const targetTierNum = tierMap.get(d.tierId) || 1;
        if (!decoSummaryMap.has(d.assetId)) {
          decoSummaryMap.set(d.assetId, { label, count: 0, tiers: new Set() });
        }
        const entry = decoSummaryMap.get(d.assetId)!;
        entry.count += 1;
        entry.tiers.add(targetTierNum);
      });

    const decorationList = Array.from(decoSummaryMap.values()).map(
      (entry) => `${entry.label} ×${entry.count} (on Tier ${Array.from(entry.tiers).sort().join(', ')})`
    );

    const pendingItems = priceBreakdown.items.filter((item) => item.pendingReview || item.unitPrice === null);

    const rows = [
      { label: 'Design version', value: 'V2 Customer 3D Studio Design' },
      { label: 'Cake template', value: templateLabel ? `${templateLabel} (Curated 3D Model)` : 'Blank procedural tiered cake' },
      { label: 'Template part colours', value: partColors },
      { label: 'Occasion', value: design.occasion ? design.occasion.replace('-', ' ') : 'Celebration' },
      { label: 'Weight', value: `${design.weightKg} kg` },
      {
        label: 'Serving estimate',
        value: `${calculatedServings > 0 ? calculatedServings : Math.round(design.weightKg * 12)} dessert servings (${Math.round((calculatedServings > 0 ? calculatedServings : design.weightKg * 12) * 1.5)} coffee portions)`,
      },
      { label: 'Tiers count', value: `${design.tiers.length} tier${design.tiers.length === 1 ? '' : 's'}` },
      {
        label: 'Tier dimensions & shapes',
        value: design.tiers.length
          ? design.tiers
              .map((tier, idx) => {
                const shapeDef = getShapeDefinition(tier.shape);
                return `Tier ${idx + 1}: ${shapeDef.name} (${tier.diameter}" diam × ${(tier.height * 10).toFixed(1)}" h)`;
              })
              .join('; ')
          : 'None configured',
      },
      {
        label: 'Sponge flavors',
        value: design.tiers
          .map((tier, index) => {
            const sponge = SPONGE_FLAVORS.find((item) => item.id === tier.spongeFlavorId);
            return `T${index + 1}: ${sponge?.label || tier.spongeFlavorId}`;
          })
          .join(', '),
      },
      {
        label: 'Filling layers',
        value: design.tiers
          .map((tier, index) => {
            const filling = V2_FILLINGS.find((item) => item.id === tier.fillingId);
            return `T${index + 1}: ${filling?.label || tier.fillingId}`;
          })
          .join(', '),
      },
      {
        label: 'Frosting type & colors',
        value: design.tiers
          .map((tier, index) => {
            const frostingType = FROSTING_TYPES.find((item) => item.id === tier.frosting.typeId);
            return `T${index + 1}: ${frostingType?.label || tier.frosting.typeId} (${tier.frosting.color})`;
          })
          .join(', '),
      },
      {
        label: 'Frosting finishes & textures',
        value: design.tiers
          .map((tier, index) => {
            const texture = V2_TEXTURES.find((item) => item.id === tier.frosting.textureId);
            return `T${index + 1}: ${texture?.label || tier.frosting.textureId}`;
          })
          .join(', '),
      },
      {
        label: 'Decorations & quantities',
        value: decorationList.length ? decorationList.join('; ') : 'None placed',
      },
      {
        label: 'Inscriptions / text',
        value: design.texts.filter((t) => t.value.trim()).length
          ? design.texts
              .filter((t) => t.value.trim())
              .map((t) => {
                const targetTier = tierMap.get(t.tierId) || 1;
                return `"${t.value}" (Tier ${targetTier}, ${t.font} font, ${t.color})`;
              })
              .join('; ')
          : 'None',
      },
      {
        label: 'Dietary options',
        value:
          [
            design.dietary.eggless && 'Eggless',
            design.dietary.nutFree && 'Nut-free',
            design.dietary.glutenFree && 'Gluten-free',
          ]
            .filter(Boolean)
            .join(', ') || 'Standard recipe',
      },
      {
        label: 'Display & stand',
        value: `${STAND_STYLES.find((s) => s.id === legacy.cakeStand)?.label || 'Silver pedestal'} (${LIGHTING_MODES.find((l) => l.id === legacy.lightingMode)?.label || 'Studio'} lighting)`,
      },
      {
        label: 'Surface canvas overlays',
        value: surfaceElements.length
          ? `${surfaceElements.length} edible elements placed on ${design.surfaceDesign?.selectedSurfaceId || 'tier'} surface`
          : 'None',
      },
      {
        label: 'Preparation estimate',
        value: PREPARATION_NOTICE_MESSAGE,
      },
      {
        label: 'Price breakdown',
        value: priceBreakdown.items.length
          ? priceBreakdown.items
              .map((item) => `${item.label}: ${item.total > 0 ? formatCurrency(item.total) : 'Pending'}`)
              .join('; ')
          : 'No items',
      },
      {
        label: 'Pending pricing review',
        value: pendingItems.length
          ? `⚠️ ${pendingItems.map((i) => i.label).join('; ')}`
          : 'None — All items authoritatively priced',
      },
      {
        label: 'Final verified total',
        value: priceBreakdown.hasPendingPricing
          ? 'Price pending bakery review (checkout disabled until approved)'
          : formatCurrency(priceBreakdown.total),
      },
    ];

    return (
      <div className="production-brief">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <h4 style={{ margin: 0 }}>
            <Activity size={14} /> Kitchen Production Brief & Cake Summary
          </h4>
          {priceBreakdown.hasPendingPricing ? (
            <span style={{ fontSize: '11px', color: '#d97706', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
              <AlertTriangle size={12} /> Pending Review
            </span>
          ) : (
            <span style={{ fontSize: '11px', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
              <CheckCircle2 size={12} /> Price Verified
            </span>
          )}
        </div>
        <div className="production-brief-rows">
          {rows.map((row) => (
            <div key={row.label} className="production-row">
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const legacyDesign = design as CakeDesign;
  const rows = [
    { label: 'Occasion', value: OCCASIONS.find((o) => o.id === legacyDesign.occasion)?.label },
    { label: 'Size', value: `${CAKE_SIZES.find((s) => s.id === legacyDesign.size)?.label} (serves ${CAKE_SIZES.find((s) => s.id === legacyDesign.size)?.serves})` },
    { label: 'Shape', value: legacyDesign.shape[0].toUpperCase() + legacyDesign.shape.slice(1) },
    { label: 'Tiers', value: `${legacyDesign.tiers} tier${legacyDesign.tiers > 1 ? 's' : ''}` },
    { label: 'Frosting', value: `${legacyDesign.frostingFlavor} - ${FROSTING_STYLES.find((f) => f.id === legacyDesign.frostingStyle)?.label}` },
    { label: 'Layer filling', value: FILLINGS.find((f) => f.id === legacyDesign.filling)?.label },
    { label: 'Surface finish', value: FROSTING_TEXTURES.find((f) => f.id === legacyDesign.frostingTexture)?.label },
    { label: 'Border', value: BORDERS.find((b) => b.id === legacyDesign.borderStyle)?.label },
    { label: 'Decoration', value: legacyDesign.decoration === 'none' ? 'None' : DECORATIONS.find((d) => d.id === legacyDesign.decoration)?.label },
    { label: 'Topper', value: legacyDesign.topper === 'number' ? `3D Number ${legacyDesign.topperNumber}` : TOPPERS.find((t) => t.id === legacyDesign.topper)?.label },
    { label: 'Message', value: legacyDesign.message.trim() ? `${legacyDesign.message.trim()} (${legacyDesign.messageFont}, ${legacyDesign.messageColor})` : 'None' },
    { label: 'Cake stand', value: STAND_STYLES.find((s) => s.id === legacyDesign.cakeStand)?.label },
    { label: 'Lighting', value: LIGHTING_MODES.find((l) => l.id === legacyDesign.lightingMode)?.label },
    {
      label: 'Dietary',
      value: [
        legacyDesign.eggless && 'Eggless',
        legacyDesign.nutFree && 'Nut-free',
        legacyDesign.glutenFree && 'Gluten-free',
      ].filter(Boolean).join(', ') || 'Standard recipe',
    },
  ];

  return (
    <div className="production-brief">
      <h4>
        <Activity size={14} /> Production Brief
      </h4>
      <div className="production-brief-rows">
        {rows.map((row) => (
          <div key={row.label} className="production-row">
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
