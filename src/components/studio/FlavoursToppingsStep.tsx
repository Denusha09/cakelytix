import { useState } from 'react';
import { Check, Info } from 'lucide-react';
import type { CakeDesignV2, CakeTier } from '../../types/cakeDesign';
import { FROSTING_TYPES, SPONGE_FLAVORS, V2_FILLINGS } from '../../types/cakeDesign';
import { getShapeDefinition } from '../../types/cakeShapes';
import { formatCurrency } from '../../config/business';

export interface FlavoursToppingsStepProps {
  design: CakeDesignV2;
  onChange: (next: CakeDesignV2) => void;
}

const priceLabel = (price: number | null | undefined, unit?: string) => {
  if (price === null || price === undefined) return 'Price pending review';
  if (price === 0) return unit === 'included' ? 'Included' : formatCurrency(0);
  return `${formatCurrency(price)}${unit && unit !== 'additional' ? ` ${unit}` : ''}`;
};

export default function FlavoursToppingsStep({
  design,
  onChange,
}: FlavoursToppingsStepProps) {
  const [selectedTierId, setSelectedTierId] = useState<string>(
    design.tiers[0]?.id || 'tier-1'
  );

  const activeTier = design.tiers.find((t) => t.id === selectedTierId) || design.tiers[0];

  // Helper to update the currently selected tier
  const updateActiveTier = (patch: Partial<CakeTier>) => {
    if (!activeTier) return;
    onChange({
      ...design,
      tiers: design.tiers.map((t) =>
        t.id === activeTier.id ? { ...t, ...patch } : t
      ),
    });
  };

  const updateActiveTierFrosting = (patch: Partial<CakeTier['frosting']>) => {
    if (!activeTier) return;
    onChange({
      ...design,
      tiers: design.tiers.map((t) =>
        t.id === activeTier.id
          ? { ...t, frosting: { ...t.frosting, ...patch } }
          : t
      ),
    });
  };

  // Toggle dietary options on design
  const handleToggleDietary = (key: 'eggless' | 'nutFree' | 'glutenFree') => {
    onChange({
      ...design,
      dietary: {
        ...design.dietary,
        [key]: !design.dietary[key],
      },
    });
  };

  // Compute allergen string
  const allergenItems: string[] = [];
  if (!design.dietary.eggless) allergenItems.push('eggs');
  allergenItems.push('dairy');
  if (!design.dietary.glutenFree) allergenItems.push('gluten');
  if (!design.dietary.nutFree) allergenItems.push('may contain traces of nuts');

  return (
    <div className="studio-controls-card">
      {/* Step Header */}
      <div className="studio-step-heading">
        <h3 className="studio-step-title">Flavours & toppings</h3>
        <p className="studio-step-subtitle">Choose the recipe for each tier.</p>
      </div>

      {/* Tier Selection Tabs */}
      <div className="studio-recipe-tier-tabs">
        {design.tiers.map((tier, idx) => {
          const shapeDef = getShapeDefinition(tier.shape);
          const isActive = tier.id === (activeTier?.id || design.tiers[0]?.id);

          return (
            <button
              key={tier.id}
              type="button"
              className={`studio-recipe-tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => setSelectedTierId(tier.id)}
            >
              <span>
                Tier {idx + 1} — {shapeDef.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* 1. Sponge Flavour */}
      <div>
        <h4 className="studio-section-label">1. Sponge flavour</h4>
        <div className="studio-sponge-grid">
          {SPONGE_FLAVORS.map((sponge) => {
            const isSelected = (activeTier?.spongeFlavorId || 'vanilla') === sponge.id;
            const stripe = sponge.id === 'chocolate' ? '#3d1c0b' : sponge.id === 'red-velvet' ? '#7f1d1d' : '#fde047';
            return (
              <button
                type="button"
                key={sponge.id}
                className={`studio-sponge-card ${isSelected ? 'selected' : ''}`}
                onClick={() => updateActiveTier({ spongeFlavorId: sponge.id })}
              >
                {/* Cake Slice Illustration */}
                <div className="studio-sponge-thumb">
                  <svg width="28" height="24" viewBox="0 0 28 24" fill="none">
                    <path
                      d="M2 18 L24 4 L26 14 L4 22 Z"
                      fill={sponge.color || '#fef3c7'}
                      stroke="#8c6c54"
                      strokeWidth="1"
                    />
                    <path d="M4 12 L25 7" stroke={stripe} strokeWidth="1.5" strokeDasharray="2 1" />
                    <path d="M5 16 L25 11" stroke={stripe} strokeWidth="1.5" strokeDasharray="2 1" />
                  </svg>
                </div>
                <span className="studio-sponge-label">{sponge.label.replace(' sponge', '')}</span>
                <small className="studio-option-price">{priceLabel(sponge.price, sponge.unit)}</small>
                {isSelected && (
                  <div style={{ marginLeft: 'auto', color: '#c8553d' }}>
                    <Check size={14} strokeWidth={2.5} />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Filling */}
      <div>
        <h4 className="studio-section-label">2. Filling</h4>
        <div className="studio-chips-row">
          {V2_FILLINGS.map((filling) => {
            const isSelected = (activeTier?.fillingId || 'vanilla') === filling.id;
            return (
              <button
                key={filling.id}
                type="button"
                className={`studio-chip-btn ${isSelected ? 'selected' : ''}`}
                onClick={() => updateActiveTier({ fillingId: filling.id })}
              >
                {isSelected && <Check size={12} strokeWidth={3} />}
                <span>{filling.label}</span>
                <small>{priceLabel(filling.price, filling.unit)}</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Frosting */}
      <div>
        <h4 className="studio-section-label">3. Frosting</h4>
        <div className="studio-segmented-control">
          {FROSTING_TYPES.map((frosting) => {
            const isSelected = (activeTier?.frosting?.typeId || 'buttercream') === frosting.id;
            return (
              <button
                key={frosting.id}
                type="button"
                className={`studio-segment-btn ${isSelected ? 'selected' : ''}`}
                onClick={() => updateActiveTierFrosting({ typeId: frosting.id })}
              >
                {isSelected && <Check size={12} strokeWidth={3} />}
                <span>{frosting.label}</span>
                <small>{priceLabel(frosting.price, frosting.unit)}</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Toppings (optional) */}
      <div>
        <h4 className="studio-section-label">4. Toppings (optional)</h4>
        <div className="studio-empty-note">
          Toppings are added in the Decorate stage from the approved decoration catalogue so every item can be priced and placed accurately.
        </div>
      </div>

      {/* 5. Dietary Preferences (optional) */}
      <div>
        <h4 className="studio-section-label">5. Dietary preferences (optional)</h4>
        <div className="studio-checkbox-grid">
          <label className="studio-checkbox-card">
            <input
              type="checkbox"
              checked={design.dietary?.eggless || false}
              onChange={() => handleToggleDietary('eggless')}
            />
            <span>Eggless</span>
          </label>
          <label className="studio-checkbox-card">
            <input
              type="checkbox"
              checked={design.dietary?.nutFree || false}
              onChange={() => handleToggleDietary('nutFree')}
            />
            <span>Nut-free</span>
          </label>
          <label className="studio-checkbox-card">
            <input
              type="checkbox"
              checked={design.dietary?.glutenFree || false}
              onChange={() => handleToggleDietary('glutenFree')}
            />
            <span>Gluten-free</span>
          </label>
        </div>

        {/* Dynamic Allergen Notice */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 11.5, color: '#7a6c62' }}>
          <Info size={13} className="text-stone-400 flex-shrink-0" />
          <span>
            {allergenItems.length > 0
              ? `Contains ${allergenItems.join(', ')}`
              : 'Allergen-conscious bakery recipe'}
          </span>
        </div>
      </div>
    </div>
  );
}
