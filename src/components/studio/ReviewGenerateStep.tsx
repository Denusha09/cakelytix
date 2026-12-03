import { useState, useMemo } from 'react';
import {
  AlertCircle,
  Cake,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Heart,
  RefreshCw,
  Sparkles,
  Utensils,
  Tag,
} from 'lucide-react';
import type { CakeDesignV2 } from '../../types/cakeDesign';
import type { PriceBreakdown } from '../../lib/cakePricing';
import { getShapeDefinition } from '../../types/cakeShapes';
import { getCuratedAssetById } from '../../lib/designAssets';
import { formatCurrency } from '../../config/business';

function getPreviewFailureMessage(category?: string | null): string {
  switch (category) {
    case 'configuration_error':
      return 'AI preview is temporarily misconfigured. Your editable 3D design is safely saved.';
    case 'rate_limited':
      return 'AI preview is temporarily busy due to high demand. Please try again in a few moments.';
    case 'quota_exhausted':
      return 'AI preview generation is temporarily unavailable because the provider quota has been reached. Your editable 3D design is safely saved. Please try again later.';
    case 'invalid_response':
      return 'AI preview service returned an invalid response. Please try generating again.';
    case 'provider_unavailable':
      return 'AI preview service is currently unreachable. Please try again in a moment.';
    default:
      return 'AI preview generation failed. Your editable 3D design is safely saved. Please try again.';
  }
}

export interface ReviewGenerateStepProps {
  design: CakeDesignV2;
  servings: number | string;
  priceBreakdown: PriceBreakdown;
  isLoadingQuote?: boolean;
  hasConfirmed: boolean;
  onConfirmChange: (confirmed: boolean) => void;
  onGeneratePreview: () => void;
  isGeneratingPreview: boolean;
  onExportPng: () => void;
  additionalInstructions: string;
  onAdditionalInstructionsChange: (val: string) => void;
  isAddedToCart?: boolean;
  hasDesignChangedSinceCart?: boolean;
}

export default function ReviewGenerateStep({
  design,
  servings,
  priceBreakdown,
  isLoadingQuote,
  hasConfirmed,
  onConfirmChange,
  onGeneratePreview,
  isGeneratingPreview,
  onExportPng,
  additionalInstructions,
  onAdditionalInstructionsChange,
  isAddedToCart = false,
  hasDesignChangedSinceCart = false,
}: ReviewGenerateStepProps) {
  const [openSections, setOpenSections] = useState({
    structure: true,
    flavours: false,
    decorations: false,
    dietary: false,
    pricing: true,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const hasPending = priceBreakdown.hasPendingPricing;
  const priceLines = priceBreakdown.items || [];
  const previewReady = design.preview_status === 'ready' && Boolean(design.preview_image_url);
  const previewOutdated = design.preview_status === 'outdated';
  const previewFailed = design.preview_status === 'failed';

  const groupedDecorations = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const d of design.decorations) {
      if (d.visible === false) continue;
      const asset = getCuratedAssetById(d.assetId);
      const name = asset?.name || d.assetId;
      const existing = map.get(name);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(name, { name, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [design.decorations]);

  return (
    <div className="studio-controls-card">
      {/* Title */}
      <div className="studio-step-heading">
        <h3 className="studio-step-title">Review your cake</h3>
        <p className="studio-step-subtitle">Confirm every detail before ordering.</p>
      </div>

      {/* Accordion Group */}
      <div className="studio-accordion-group">
        {/* 1. Cake Structure */}
        <div className="studio-accordion-item">
          <div
            className="studio-accordion-header"
            onClick={() => toggleSection('structure')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Cake size={16} className="text-amber-700" />
              <span>Cake structure</span>
            </div>
            {openSections.structure ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
          {openSections.structure && (
            <div className="studio-accordion-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginBottom: 8 }}>
                <div>
                  <span style={{ color: '#8c7d72', fontSize: 11 }}>Number of tiers</span>
                  <div style={{ fontWeight: 600, color: '#2b1810' }}>
                    {design.tiers.length} {design.tiers.length === 1 ? 'tier' : 'tiers'}
                  </div>
                </div>
                <div>
                  <span style={{ color: '#8c7d72', fontSize: 11 }}>Estimated weight</span>
                  <div style={{ fontWeight: 600, color: '#2b1810' }}>{design.weightKg.toFixed(1)} kg</div>
                </div>
                <div>
                  <span style={{ color: '#8c7d72', fontSize: 11 }}>Serves (approx.)</span>
                  <div style={{ fontWeight: 600, color: '#2b1810' }}>{servings} people</div>
                </div>
              </div>
              <div style={{ borderTop: '1px solid #f0eae1', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {design.tiers.map((t, idx) => {
                  const shapeDef = getShapeDefinition(t.shape);
                  return (
                    <div key={t.id} style={{ fontSize: 12 }}>
                      <strong>Tier {idx + 1}:</strong> {shapeDef.name} {t.diameter}″ dia, {t.frosting.color || 'ivory'} ({t.frosting.textureId || 'smooth'})
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 2. Flavours & Fillings */}
        <div className="studio-accordion-item">
          <div
            className="studio-accordion-header"
            onClick={() => toggleSection('flavours')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Utensils size={16} className="text-amber-700" />
              <span>Flavours & fillings</span>
            </div>
            {openSections.flavours ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
          {openSections.flavours && (
            <div className="studio-accordion-body">
              {design.tiers.map((t, idx) => (
                <div key={t.id} style={{ marginBottom: 4 }}>
                  <strong>Tier {idx + 1}:</strong> {t.spongeFlavorId || 'Vanilla'} sponge + {t.fillingId || 'Vanilla'} filling ({t.frosting.typeId || 'buttercream'})
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Decorations & Text */}
        <div className="studio-accordion-item">
          <div
            className="studio-accordion-header"
            onClick={() => toggleSection('decorations')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={16} className="text-amber-700" />
              <span>Decorations & text</span>
            </div>
            {openSections.decorations ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
          {openSections.decorations && (
            <div className="studio-accordion-body">
              <div>
                <strong>Decorations ({design.decorations.length}):</strong>{' '}
                {groupedDecorations.length > 0 ? (
                  <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {groupedDecorations.map((g) => (
                      <span
                        key={g.name}
                        style={{
                          background: '#f4ede4',
                          border: '1px solid #e2d8cb',
                          borderRadius: 6,
                          padding: '2px 8px',
                          fontSize: 11.5,
                          color: '#4a3c33',
                        }}
                      >
                        {g.count}× {g.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span style={{ color: '#8c7d72', fontSize: 12 }}>No decorations placed</span>
                )}
              </div>
              {design.texts.length > 0 && (
                <div style={{ marginTop: 8, borderTop: '1px solid #f0eae1', paddingTop: 6 }}>
                  <strong>Inscriptions:</strong>{' '}
                  <div style={{ marginTop: 2, display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12 }}>
                    {design.texts.map((txt) => (
                      <span key={txt.id}>
                        "{txt.value}" <span style={{ color: '#8c7d72' }}>({txt.font} font)</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Dietary & Notes */}
        <div className="studio-accordion-item">
          <div
            className="studio-accordion-header"
            onClick={() => toggleSection('dietary')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Heart size={16} className="text-amber-700" />
              <span>Dietary & notes</span>
            </div>
            {openSections.dietary ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
          {openSections.dietary && (
            <div className="studio-accordion-body">
              <div>
                <strong>Dietary:</strong>{' '}
                {[
                  design.dietary.eggless && 'Eggless',
                  design.dietary.nutFree && 'Nut-free',
                  design.dietary.glutenFree && 'Gluten-free',
                ].filter(Boolean).join(', ') || 'Standard recipe'}
              </div>
              <div style={{ marginTop: 4, color: '#9a3412', fontWeight: 500 }}>
                Notice: Minimum 4-day (96-hour) advance preparation cycle.
              </div>
            </div>
          )}
        </div>

        {/* 5. Price Breakdown */}
        <div className="studio-accordion-item">
          <div
            className="studio-accordion-header"
            onClick={() => toggleSection('pricing')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag size={16} className="text-amber-700" />
              <span>Price breakdown</span>
            </div>
            {openSections.pricing ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
          {openSections.pricing && (
            <div className="studio-accordion-body">
              {isLoadingQuote ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0', color: '#8c7d72', fontSize: 12 }}>
                  <RefreshCw size={14} className="animate-spin text-amber-700" />
                  <span>Calculating verified server price quote…</span>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {priceLines.map((line) => (
                      <div key={line.code} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                        <span>{line.label}</span>
                        <span style={{ fontWeight: 600, color: line.pendingReview ? '#b45309' : 'inherit' }}>
                          {line.pendingReview ? 'Price pending review' : formatCurrency(line.total)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div style={{ borderTop: '1.5px solid #e5dfd5', marginTop: 10, paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>Total</span>
                    <span style={{ fontWeight: 700, fontSize: 18, color: hasPending ? '#b45309' : '#c8553d' }}>
                      {hasPending ? 'Price pending bakery review' : formatCurrency(priceBreakdown.total)}
                    </span>
                  </div>

                  <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                    {hasPending ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#b45309', fontWeight: 600 }}>
                        <AlertCircle size={13} />
                        <span>Contains items awaiting bakery price review</span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#166534', fontWeight: 600 }}>
                        <CheckCircle2 size={13} />
                        <span>All items priced and verified</span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* AI Preview Instructions Section */}
      <div style={{ background: '#fdfbf7', border: '1px solid #ede5d8', borderRadius: 12, padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontWeight: 700, fontSize: 13, color: '#2b1810' }}>
          <Sparkles size={15} className="text-amber-600" />
          <span>AI preview instructions</span>
        </div>

        {/* Read-only Generated Prompt */}
        <div style={{ fontSize: 11, color: '#8c7d72', marginBottom: 4 }}>Generated prompt (for reference)</div>
        <div style={{ background: '#f4eee5', borderRadius: 8, padding: '8px 10px', fontSize: 11.5, color: '#4a3c33', lineHeight: 1.4, maxHeight: 60, overflowY: 'auto' }}>
          {design.preview_prompt ||
            `${design.tiers.length}-tier celebration cake with ${design.tiers.map((t) => getShapeDefinition(t.shape).name.toLowerCase()).join(' and ')} tiers, ${design.decorations.length} decorations.`}
        </div>

        {/* Optional Additional Visual Instructions */}
        <div style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#8c7d72', marginBottom: 4 }}>
            <span>Additional visual instructions (optional)</span>
            <span>{additionalInstructions.length}/500</span>
          </div>
          <textarea
            value={additionalInstructions}
            onChange={(e) => onAdditionalInstructionsChange(e.target.value.slice(0, 500))}
            placeholder="e.g. Use soft warm studio lighting and a clean cream bakery background."
            rows={2}
            disabled={isGeneratingPreview}
            style={{
              width: '100%',
              fontSize: 12,
              padding: '8px 10px',
              border: '1px solid #d5cbbe',
              borderRadius: 8,
              outline: 'none',
              background: isGeneratingPreview ? '#f5f5f4' : '#ffffff',
              boxSizing: 'border-box',
              cursor: isGeneratingPreview ? 'not-allowed' : 'text',
            }}
          />
          <div style={{ fontSize: 10.5, color: '#8c7d72', marginTop: 3 }}>
            These instructions change only the preview, not your cake specification or price.
          </div>
        </div>

        <div style={{ marginTop: 8, fontSize: 11.5, fontWeight: 600, color: previewFailed ? '#991b1b' : previewOutdated ? '#b45309' : previewReady ? '#166534' : isGeneratingPreview ? '#854d0e' : '#736257' }}>
          {isGeneratingPreview && 'Generating your realistic 2D cake preview…'}
          {!isGeneratingPreview && previewReady && 'Preview is ready.'}
          {!isGeneratingPreview && previewOutdated && 'Preview is outdated because the design changed.'}
          {!isGeneratingPreview && previewFailed && getPreviewFailureMessage(design.preview_error_category)}
          {!isGeneratingPreview && !previewReady && !previewOutdated && !previewFailed && 'No AI preview generated yet.'}
        </div>

        {design.preview_metadata && (
          <div style={{ marginTop: 4, fontSize: 11, color: '#8c7d72', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <span>Provider: {design.preview_metadata.provider === 'cloudflare' ? 'Cloudflare Workers AI' : (design.preview_metadata.provider || 'AI Provider')}</span>
            {Boolean(design.preview_metadata.model) && <span>Model: {String(design.preview_metadata.model)}</span>}
          </div>
        )}

        {/* Action Buttons: Generate, Regenerate & Download */}
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button
            type="button"
            className="studio-btn-outline"
            style={{ flex: 1, padding: '7px 10px', fontSize: 12 }}
            onClick={onGeneratePreview}
            disabled={isGeneratingPreview}
          >
            <RefreshCw size={12} className={isGeneratingPreview ? 'animate-spin' : ''} />
            <span>{isGeneratingPreview ? 'Rendering…' : previewReady || previewOutdated ? 'Regenerate preview' : 'Generate preview'}</span>
          </button>
          <button
            type="button"
            className="studio-btn-outline"
            style={{ flex: 1, padding: '7px 10px', fontSize: 12 }}
            onClick={onExportPng}
            disabled={!previewReady || !design.preview_image_url || isGeneratingPreview}
            title={
              !previewReady || !design.preview_image_url
                ? 'Generate a preview before downloading.'
                : 'Download preview'
            }
          >
            <Download size={12} />
            <span>Download preview</span>
          </button>
        </div>
      </div>

      {/* Confirmation Checkbox */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: isGeneratingPreview ? 'not-allowed' : 'pointer', fontSize: 13, fontWeight: 600, color: '#2b1810' }}>
          <input
            type="checkbox"
            checked={hasConfirmed}
            onChange={(e) => onConfirmChange(e.target.checked)}
            disabled={isGeneratingPreview}
            style={{ width: 16, height: 16, accentColor: '#c8553d' }}
          />
          <span>I have reviewed and confirm this cake design.</span>
        </label>

        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: hasPending
              ? '#b45309'
              : isAddedToCart && !hasDesignChangedSinceCart
              ? '#166534'
              : hasDesignChangedSinceCart
              ? '#b45309'
              : '#166534',
          }}
        >
          {hasPending
            ? 'Pending price review'
            : isAddedToCart && !hasDesignChangedSinceCart
            ? 'Added to cart'
            : hasDesignChangedSinceCart
            ? 'Design modified'
            : 'Design ready to order'}
        </div>
      </div>
    </div>
  );
}
