import { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Check, CheckCircle2, Copy, Plus, Trash2 } from 'lucide-react';
import type { CakeDesignV2, CakeTier, FrostingTexture } from '../../types/cakeDesign';
import { APPROVED_SHAPES, getShapeDefinition, normalizeShapeId, type CakeShapeId } from '../../types/cakeShapes';

export interface BuildCakeStepProps {
  design: CakeDesignV2;
  onChange: (next: CakeDesignV2) => void;
  onOpenSpecialDesigns?: () => void;
}

const DIAMETER_OPTIONS = [6, 7, 8, 9, 10, 11, 12, 14];
const HEIGHT_OPTIONS = [
  { val: 0.38, label: '3 in' },
  { val: 0.48, label: '4 in' },
  { val: 0.58, label: '5 in' },
  { val: 0.68, label: '6 in' },
];
const FINISH_OPTIONS: { id: FrostingTexture; label: string }[] = [
  { id: 'smooth', label: 'Smooth' },
  { id: 'rustic', label: 'Ribbed / Rustic' },
  { id: 'ombre', label: 'Ombré' },
  { id: 'marble', label: 'Marble' },
  { id: 'naked', label: 'Naked' },
];

export default function BuildCakeStep({
  design,
  onChange,
  onOpenSpecialDesigns,
}: BuildCakeStepProps) {
  const [activeTierId, setActiveTierId] = useState<string>(
    design.tiers[0]?.id || 'tier-1'
  );

  const activeTier = design.tiers.find((t) => t.id === activeTierId) || design.tiers[0];
  const activeShapeId = activeTier ? normalizeShapeId(activeTier.shape) : null;

  // Handle Shape Selection
  const handleSelectShape = (shapeId: CakeShapeId) => {
    const shapeDef = getShapeDefinition(shapeId);

    if (design.tiers.length === 0) {
      // First tier creation
      const initialTier: CakeTier = {
        id: 'tier-1',
        shape: shapeDef.id,
        diameter: shapeDef.defaultDiameter || 8,
        height: shapeDef.defaultHeight || 0.55,
        spongeFlavorId: 'vanilla',
        fillingId: 'vanilla',
        frosting: {
          typeId: 'buttercream',
          color: '#f472b6',
          textureId: 'smooth',
          accentColor: '#ffffff',
        },
      };
      onChange({
        ...design,
        template: undefined,
        tiers: [initialTier],
      });
      setActiveTierId('tier-1');
    } else {
      // Apply shape to the selected tier
      const targetId = activeTierId || design.tiers[0].id;
      const nextTiers = design.tiers.map((tier) =>
        tier.id === targetId ? { ...tier, shape: shapeDef.id } : tier
      );
      onChange({
        ...design,
        template: undefined,
        tiers: nextTiers,
      });
    }
  };

  // Add Tier
  const handleAddTier = () => {
    if (design.tiers.length >= 4) return;
    const lowestTier = design.tiers[design.tiers.length - 1];
    const newDiameter = lowestTier ? Math.max(6, lowestTier.diameter - 2) : 8;
    const newTierId = `tier-${Date.now().toString(36).slice(-4)}`;

    const newTier: CakeTier = {
      id: newTierId,
      shape: lowestTier?.shape || 'shape-round',
      diameter: newDiameter,
      height: lowestTier?.height || 0.48,
      spongeFlavorId: lowestTier?.spongeFlavorId || 'vanilla',
      fillingId: lowestTier?.fillingId || 'vanilla',
      frosting: {
        typeId: lowestTier?.frosting.typeId || 'buttercream',
        color: '#fff7ed',
        textureId: lowestTier?.frosting.textureId || 'smooth',
        accentColor: '#ffffff',
      },
    };

    onChange({
      ...design,
      tiers: [...design.tiers, newTier],
    });
    setActiveTierId(newTierId);
  };

  // Duplicate Tier
  const handleDuplicateTier = (tier: CakeTier) => {
    if (design.tiers.length >= 4) return;
    const dupId = `tier-${Date.now().toString(36).slice(-4)}`;
    const dupTier: CakeTier = {
      ...tier,
      id: dupId,
      diameter: Math.max(6, tier.diameter - 1),
    };
    onChange({
      ...design,
      tiers: [...design.tiers, dupTier],
    });
    setActiveTierId(dupId);
  };

  // Remove Tier
  const handleRemoveTier = (tierId: string) => {
    if (design.tiers.length <= 1) return;
    const remaining = design.tiers.filter((t) => t.id !== tierId);
    const removedSurfaceIds = new Set([`${tierId}-top`, `${tierId}-side`]);
    onChange({
      ...design,
      tiers: remaining,
      decorations: design.decorations.filter((d) => d.tierId !== tierId),
      texts: design.texts.filter((txt) => txt.tierId !== tierId),
      surfaceDesign: design.surfaceDesign
        ? {
            selectedSurfaceId: removedSurfaceIds.has(design.surfaceDesign.selectedSurfaceId)
              ? `${remaining[0].id}-top`
              : design.surfaceDesign.selectedSurfaceId,
            elements: design.surfaceDesign.elements.filter((element) => !removedSurfaceIds.has(element.surfaceId)),
          }
        : undefined,
    });
    if (activeTierId === tierId) {
      setActiveTierId(remaining[0].id);
    }
  };

  const handleMoveTier = (tierId: string, direction: -1 | 1) => {
    const currentIndex = design.tiers.findIndex((tier) => tier.id === tierId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= design.tiers.length) return;
    const nextTiers = [...design.tiers];
    [nextTiers[currentIndex], nextTiers[nextIndex]] = [nextTiers[nextIndex], nextTiers[currentIndex]];
    onChange({ ...design, tiers: nextTiers });
  };

  // Update Tier Attributes
  const handleUpdateTier = (tierId: string, patch: Partial<CakeTier>) => {
    onChange({
      ...design,
      tiers: design.tiers.map((t) => (t.id === tierId ? { ...t, ...patch } : t)),
    });
  };

  const handleUpdateTierFrosting = (tierId: string, patch: Partial<CakeTier['frosting']>) => {
    onChange({
      ...design,
      tiers: design.tiers.map((t) =>
        t.id === tierId ? { ...t, frosting: { ...t.frosting, ...patch } } : t
      ),
    });
  };

  // Check stability
  const hasInstability = design.tiers.some((tier, idx) => {
    if (idx === 0) return false;
    return tier.diameter > design.tiers[idx - 1].diameter;
  });

  return (
    <div className="studio-controls-card">
      {/* Header */}
      <div className="studio-step-heading">
        <h3 className="studio-step-title">Build your cake</h3>
        <p className="studio-step-subtitle">Choose shapes, tiers, sizes and colours.</p>
      </div>

      {/* Section 1: Choose Cake Shapes */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h4 className="studio-section-label" style={{ margin: 0 }}>1. Choose cake shapes</h4>
          {onOpenSpecialDesigns && (
            <button
              type="button"
              onClick={onOpenSpecialDesigns}
              style={{ background: 'none', border: 'none', color: '#c8553d', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              Special 3D designs →
            </button>
          )}
        </div>
        <div className="studio-shape-grid">
          {APPROVED_SHAPES.map((shape) => {
            const isSelected = activeShapeId === shape.id;
            return (
              <button
                key={shape.id}
                type="button"
                className={`studio-shape-card ${isSelected ? 'selected' : ''}`}
                onClick={() => handleSelectShape(shape.id)}
                title={`${shape.name} - ${shape.description}`}
              >
                {isSelected && (
                  <div className="studio-shape-check-badge">
                    <Check size={11} strokeWidth={3} />
                  </div>
                )}
                {/* 3D Wireframe / Isometric SVG Silhouette */}
                <div className="studio-shape-preview-box">
                  <svg width="42" height="34" viewBox="0 0 42 34" fill="none">
                    {shape.id === 'shape-round' && (
                      <>
                        <ellipse cx="21" cy="9" rx="17" ry="7" fill="#f4ede2" stroke="#d5c8b5" strokeWidth="1.5" />
                        <path d="M4 9v14c0 3.87 7.61 7 17 7s17-3.13 17-7V9" fill="#e8ded0" stroke="#d5c8b5" strokeWidth="1.5" />
                      </>
                    )}
                    {shape.id === 'shape-square' && (
                      <>
                        <polygon points="21,3 37,10 21,17 5,10" fill="#f4ede2" stroke="#d5c8b5" strokeWidth="1.5" />
                        <polygon points="5,10 21,17 21,31 5,24" fill="#e8ded0" stroke="#d5c8b5" strokeWidth="1.5" />
                        <polygon points="21,17 37,10 37,24 21,31" fill="#ded2c2" stroke="#d5c8b5" strokeWidth="1.5" />
                      </>
                    )}
                    {shape.id === 'shape-rectangle' && (
                      <>
                        <polygon points="21,3 39,9 21,15 3,9" fill="#f4ede2" stroke="#d5c8b5" strokeWidth="1.5" />
                        <polygon points="3,9 21,15 21,29 3,23" fill="#e8ded0" stroke="#d5c8b5" strokeWidth="1.5" />
                        <polygon points="21,15 39,9 39,23 21,29" fill="#ded2c2" stroke="#d5c8b5" strokeWidth="1.5" />
                      </>
                    )}
                    {shape.id === 'shape-heart' && (
                      <path
                        d="M21 29 C21 29 6 19 6 10 C6 5 10 3 14 3 C18 3 21 7 21 7 C21 7 24 3 28 3 C32 3 36 5 36 10 C36 19 21 29 21 29 Z"
                        fill="#f7d4dc"
                        stroke="#e29cae"
                        strokeWidth="1.5"
                      />
                    )}
                    {shape.id === 'shape-oval' && (
                      <>
                        <ellipse cx="21" cy="9" rx="19" ry="6" fill="#f4ede2" stroke="#d5c8b5" strokeWidth="1.5" />
                        <path d="M2 9v14c0 3.31 8.51 6 19 6s19-2.69 19-6V9" fill="#e8ded0" stroke="#d5c8b5" strokeWidth="1.5" />
                      </>
                    )}
                    {shape.id === 'shape-hexagon' && (
                      <>
                        <polygon points="12,3 30,3 38,10 30,17 12,17 4,10" fill="#f4ede2" stroke="#d5c8b5" strokeWidth="1.5" />
                        <polygon points="4,10 12,17 12,31 4,24" fill="#e8ded0" stroke="#d5c8b5" strokeWidth="1.5" />
                        <polygon points="12,17 30,17 30,31 12,31" fill="#dfd3c3" stroke="#d5c8b5" strokeWidth="1.5" />
                        <polygon points="30,17 38,10 38,24 30,31" fill="#d2c4b2" stroke="#d5c8b5" strokeWidth="1.5" />
                      </>
                    )}
                  </svg>
                </div>
                <span className="studio-shape-name">{shape.name}</span>
                <span className={`studio-shape-price ${shape.surcharge === null ? 'pending' : ''}`}>
                  {shape.surcharge === 0 && 'Included'}
                  {shape.surcharge !== null && shape.surcharge > 0 && `LKR ${shape.surcharge}`}
                  {shape.surcharge === null && 'Price pending'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Create Your Tiers */}
      <div>
        <h4 className="studio-section-label">2. Create your tiers</h4>
        {design.tiers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 16px', background: '#faf7f2', borderRadius: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#78685e' }}>
              Choose a cake shape above to start building your tiers.
            </p>
          </div>
        ) : (
          <div className="studio-tier-list">
            {design.tiers.map((tier, idx) => {
              const shapeDef = getShapeDefinition(tier.shape);
              const isSelectedTier = tier.id === activeTierId;
              const currentHeightObj = HEIGHT_OPTIONS.find((h) => Math.abs(h.val - tier.height) < 0.05) || HEIGHT_OPTIONS[1];

              return (
                <div
                  key={tier.id}
                  className={`studio-tier-row-card ${isSelectedTier ? 'active-tier' : ''}`}
                  onClick={() => setActiveTierId(tier.id)}
                >
                  <div className="studio-tier-reorder" aria-label={`Reorder Tier ${idx + 1}`}>
                    <button
                      type="button"
                      className="studio-mini-icon-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveTier(tier.id, -1);
                      }}
                      disabled={idx === 0}
                      title="Move tier down in the stack"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="studio-mini-icon-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveTier(tier.id, 1);
                      }}
                      disabled={idx === design.tiers.length - 1}
                      title="Move tier up in the stack"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>

                  <div className="studio-tier-mini-preview" style={{ backgroundColor: tier.frosting.color || '#f472b6' }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: '#ffffff' }}>T{idx + 1}</span>
                  </div>

                  <div className="studio-tier-info-cell">
                    <span className="studio-tier-title">Tier {idx + 1}</span>
                    <span className="studio-tier-shape-name">{shapeDef.name}</span>
                  </div>

                  {/* Width dropdown */}
                  <label className="studio-tier-field">
                    <span>Width</span>
                    <select
                      className="studio-tier-select"
                      value={tier.diameter}
                      onChange={(e) => handleUpdateTier(tier.id, { diameter: Number(e.target.value) })}
                    >
                      {DIAMETER_OPTIONS.map((dia) => (
                        <option key={dia} value={dia}>{dia} in</option>
                      ))}
                    </select>
                  </label>

                  {/* Height dropdown */}
                  <label className="studio-tier-field">
                    <span>Height</span>
                    <select
                      className="studio-tier-select"
                      value={currentHeightObj.val}
                      onChange={(e) => handleUpdateTier(tier.id, { height: Number(e.target.value) })}
                    >
                      {HEIGHT_OPTIONS.map((h) => (
                        <option key={h.val} value={h.val}>{h.label}</option>
                      ))}
                    </select>
                  </label>

                  {/* Color Swatch */}
                  <div className="studio-tier-field">
                    <span>Colour</span>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="color"
                        value={tier.frosting.color || '#fff7ed'}
                        onChange={(e) => handleUpdateTierFrosting(tier.id, { color: e.target.value })}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0,
                          background: 'none',
                        }}
                        title="Pick frosting colour"
                      />
                    </div>
                  </div>

                  {/* Finish / Texture dropdown */}
                  <label className="studio-tier-field">
                    <span>Finish</span>
                    <select
                      className="studio-tier-select"
                      value={tier.frosting.textureId || 'smooth'}
                      onChange={(e) => handleUpdateTierFrosting(tier.id, { textureId: e.target.value as FrostingTexture })}
                    >
                      {FINISH_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </select>
                  </label>

                  {/* Actions: Duplicate & Delete */}
                  <div className="studio-tier-actions">
                    <button
                      type="button"
                      className="text-stone-400 hover:text-stone-700 p-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicateTier(tier);
                      }}
                      disabled={design.tiers.length >= 4}
                      title="Duplicate this tier"
                    >
                      <Copy size={14} />
                    </button>
                    <button
                      type="button"
                      className="text-rose-400 hover:text-rose-700 p-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveTier(tier.id);
                      }}
                      disabled={design.tiers.length <= 1}
                      title="Remove this tier"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Tier Button */}
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="studio-btn-add-tier"
            style={{ width: '100%' }}
            onClick={handleAddTier}
            disabled={design.tiers.length >= 4}
          >
            <Plus size={15} />
            <span>Add another tier</span>
          </button>
        </div>

        {/* Stability & Limit Footer */}
        <div className="studio-stability-footer">
          <span style={{ color: '#8c7e73' }}>Maximum 4 tiers</span>
          {hasInstability ? (
            <div className="studio-stability-warn">
              <AlertTriangle size={13} />
              <span>Upper tier wider than lower tier</span>
            </div>
          ) : (
            <div className="studio-stability-ok">
              <CheckCircle2 size={13} />
              <span>Tier structure is stable</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
