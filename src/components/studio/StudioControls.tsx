import { useState, type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, Copy, Eye, EyeOff, Plus, RotateCcw, Sparkles, Trash2, Undo2 } from 'lucide-react';
import type { CakeDecoration, CakeDesignV2, CakeText, CakeTier } from '../../types/cakeDesign';
import {
  ACCENT_COLORS,
  BACKDROPS,
  CAKE_TEMPLATES,
  DECORATION_ASSETS,
  DECORATION_COLORS,
  FROSTING_TYPES,
  LIGHTING_MODES,
  MESSAGE_FONTS,
  SPONGE_FLAVORS,
  STAND_STYLES,
  V2_FILLINGS,
  V2_TEXTURES,
  applyCakeTemplateToDesign,
} from '../../types/cakeDesign';
import { CURATED_ASSETS_BY_ID } from '../../lib/designAssets';
import { APPROVED_SHAPES, getShapeDefinition, normalizeShapeId } from '../../types/cakeShapes';
import { formatCurrency } from '../../config/business';
import type { ValidationIssue } from '../../lib/cakeValidation';

interface StudioControlsProps {
  design: CakeDesignV2;
  onChange: (design: CakeDesignV2) => void;
  issues: ValidationIssue[];
  onOpenAssetLibrary?: (type?: 'all' | 'cake' | 'decoration') => void;
}


const OCCASIONS = ['birthday', 'wedding', 'anniversary', 'baby-shower', 'graduation', 'corporate'];
const makeId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
const FISH_TEMPLATE_PARTS = [
  { id: 'cakeBody', label: 'Cake body' },
  { id: 'water', label: 'Water' },
  { id: 'koiFish', label: 'Koi fish' },
  { id: 'lilies', label: 'Lilies' },
  { id: 'seaweed', label: 'Seaweed' },
] as const;

function Section({ title, eyebrow, children }: { title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <div className="studio-section">
      {eyebrow && <span className="studio-section-eyebrow">{eyebrow}</span>}
      <h4 className="studio-section-title">{title}</h4>
      {children}
    </div>
  );
}

function priceLabel(price: number | null | undefined, unit?: string) {
  if (price === null || price === undefined) return 'Price pending';
  if (price === 0) return unit === 'included' ? 'Included' : formatCurrency(0);
  return `${formatCurrency(price)}${unit ? ` ${unit}` : ''}`;
}

function OptionButton({ active, label, price, unit, onClick }: { active: boolean; label: string; price: number | null | undefined; unit?: string; onClick: () => void }) {
  return (
    <button type="button" className={`chip-btn chip-btn-block ${active ? 'active' : ''}`} onClick={onClick}>
      <span className="chip-main">{label}</span>
      <span className="chip-sub">{priceLabel(price, unit)}</span>
    </button>
  );
}

export default function StudioControls({ design, onChange, issues, onOpenAssetLibrary }: StudioControlsProps) {
  const activeTier = design.tiers[design.tiers.length - 1] || design.tiers[0];
  const activeTemplate = design.template ? (CAKE_TEMPLATES.find((template) => template.id === design.template?.id) || CURATED_ASSETS_BY_ID.get(design.template.id)) : null;
  const activeTemplateLabel = design.template?.label || (activeTemplate ? ('label' in activeTemplate ? activeTemplate.label : activeTemplate.name) : '');
  const activeTemplatePrice = activeTemplate?.price ?? null;
  const [decorationPast, setDecorationPast] = useState<CakeDecoration[][]>([]);
  const [decorationFuture, setDecorationFuture] = useState<CakeDecoration[][]>([]);

  const updateDesign = (patch: Partial<CakeDesignV2>) => onChange({ ...design, ...patch });
  const commitDecorations = (decorations: CakeDecoration[], remember = true) => {
    if (remember) {
      setDecorationPast((items) => [...items.slice(-24), design.decorations]);
      setDecorationFuture([]);
    }
    updateDesign({ decorations });
  };
  const updateTier = (tierId: string, patch: Partial<CakeTier>) => {
    onChange({ ...design, tiers: design.tiers.map((tier) => tier.id === tierId ? { ...tier, ...patch } : tier) });
  };
  const updateTierFrosting = (tierId: string, patch: Partial<CakeTier['frosting']>) => {
    const nextDesign = { ...design, tiers: design.tiers.map((tier) => tier.id === tierId ? { ...tier, frosting: { ...tier.frosting, ...patch } } : tier) };
    if (design.template?.id === 'fish' && patch.color) {
      nextDesign.template = {
        ...design.template,
        partColors: {
          ...design.template.partColors,
          cakeBody: patch.color,
        },
      };
    }
    onChange(nextDesign);
  };
  const updateTemplatePartColor = (partId: typeof FISH_TEMPLATE_PARTS[number]['id'], color: string) => {
    if (!design.template) return;
    onChange({
      ...design,
      template: {
        ...design.template,
        partColors: {
          ...design.template.partColors,
          [partId]: color,
        },
      },
    });
  };
  const addBaseShape = (shapeId: string) => {
    const shapeDef = getShapeDefinition(shapeId);
    const newTier: CakeTier = {
      id: 'tier-1',
      shape: shapeDef.id,
      diameter: shapeDef.defaultDiameter,
      height: shapeDef.defaultHeight,
      spongeFlavorId: 'vanilla',
      fillingId: 'vanilla',
      frosting: {
        typeId: 'buttercream',
        color: '#fff7ed',
        textureId: 'smooth',
        accentColor: '#ffffff',
      },
    };
    onChange({
      ...design,
      tiers: [newTier],
      surfaceDesign: {
        selectedSurfaceId: 'tier-1-top',
        elements: [],
      },
    });
  };

  const addTier = () => {
    if (design.tiers.length >= 4) return;
    const lowestTier = design.tiers[design.tiers.length - 1];
    const shapeDef = getShapeDefinition(lowestTier?.shape);
    const newDiameter = lowestTier ? Math.max(5, Math.round((lowestTier.diameter - 1.5) * 10) / 10) : (shapeDef?.defaultDiameter || 8);
    const newTier: CakeTier = {
      id: makeId('tier'),
      shape: lowestTier?.shape || 'shape-round',
      diameter: newDiameter,
      height: lowestTier?.height || 0.55,
      spongeFlavorId: lowestTier?.spongeFlavorId || 'vanilla',
      fillingId: lowestTier?.fillingId || 'vanilla',
      frosting: { ...(lowestTier?.frosting || { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#ffffff' }) },
    };
    onChange({ ...design, tiers: [...design.tiers, newTier] });
  };
  const removeTier = (tierId: string) => {
    if (design.tiers.length <= 1) return;
    const fallbackTier = design.tiers.find((tier) => tier.id !== tierId)?.id || design.tiers[0].id;
    const surfaceDesign = design.surfaceDesign ? {
      ...design.surfaceDesign,
      selectedSurfaceId: design.surfaceDesign.selectedSurfaceId.startsWith(`${tierId}-`) ? `${fallbackTier}-top` : design.surfaceDesign.selectedSurfaceId,
      elements: design.surfaceDesign.elements.map((element) => {
        if (element.surfaceId === `${tierId}-top`) return { ...element, surfaceId: `${fallbackTier}-top` };
        if (element.surfaceId === `${tierId}-side`) return { ...element, surfaceId: `${fallbackTier}-side` };
        return element;
      }),
    } : undefined;
    updateDesign({
      tiers: design.tiers.filter((tier) => tier.id !== tierId),
      decorations: design.decorations.map((decoration) => decoration.tierId === tierId ? { ...decoration, tierId: fallbackTier } : decoration),
      texts: design.texts.map((text) => text.tierId === tierId ? { ...text, tierId: fallbackTier } : text),
      ...(surfaceDesign ? { surfaceDesign } : {}),
    });
  };
  const addDecoration = (assetId: string) => {
    if (!activeTier) return;
    const angle = design.decorations.length * 0.75;
    const distance = Math.min(0.75, activeTier.diameter / 16);
    const next: CakeDecoration = {
      id: makeId('deco'),
      assetId,
      tierId: activeTier.id,
      position: { x: Number((Math.cos(angle) * distance).toFixed(2)), y: 0.1, z: Number((Math.sin(angle) * distance).toFixed(2)) },
      rotation: { x: 0, y: Number(angle.toFixed(2)), z: 0 },
      scale: 1,
      color: DECORATION_COLORS[design.decorations.length % DECORATION_COLORS.length].hex,
    };
    commitDecorations([...design.decorations, next]);
  };
  const updateDecoration = (decorationId: string, patch: Partial<CakeDecoration>) => {
    commitDecorations(design.decorations.map((decoration) => decoration.id === decorationId ? { ...decoration, ...patch } : decoration), !('position' in patch || 'rotation' in patch || 'scale' in patch));
  };
  const duplicateDecoration = (decoration: CakeDecoration) => {
    commitDecorations([
      ...design.decorations,
      { ...decoration, id: makeId('deco'), position: { ...decoration.position, x: Math.min(1.4, decoration.position.x + 0.12), z: Math.min(1.4, decoration.position.z + 0.12) }, visible: decoration.visible !== false },
    ]);
  };
  const removeDecoration = (decorationId: string) => {
    commitDecorations(design.decorations.filter((item) => item.id !== decorationId));
  };
  const resetDecoration = (decorationId: string) => {
    updateDecoration(decorationId, {
      position: { x: 0, y: 0.1, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: 1,
    });
  };
  const undoDecorations = () => {
    setDecorationPast((items) => {
      const previous = items[items.length - 1];
      if (!previous) return items;
      setDecorationFuture((future) => [design.decorations, ...future.slice(0, 24)]);
      updateDesign({ decorations: previous });
      return items.slice(0, -1);
    });
  };
  const redoDecorations = () => {
    setDecorationFuture((items) => {
      const next = items[0];
      if (!next) return items;
      setDecorationPast((history) => [...history.slice(-24), design.decorations]);
      updateDesign({ decorations: next });
      return items.slice(1);
    });
  };
  const addText = () => {
    if (!activeTier) return;
    const next: CakeText = {
      id: makeId('text'),
      value: 'Happy Birthday',
      tierId: activeTier.id,
      font: 'cursive',
      color: '#e11d48',
      size: 1,
      position: { x: 0, y: 0.14, z: 0 },
      rotation: { x: -Math.PI / 2, y: 0, z: 0 },
    };
    updateDesign({ texts: [...design.texts, next] });
  };
  const updateText = (textId: string, patch: Partial<CakeText>) => {
    updateDesign({ texts: design.texts.map((text) => text.id === textId ? { ...text, ...patch } : text) });
  };

  return (
    <div className="studio-controls">
      {issues.length > 0 && (
        <div className="validation-list">
          {issues.map((issue, i) => (
            <div key={i} className={`validation-item validation-${issue.type}`}>
              {issue.type === 'error' ? <AlertCircle size={16} /> : <AlertTriangle size={16} />}
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}

      {design.tiers.length === 0 && !design.template ? (
        <Section title="Choose Cake Shape to Begin" eyebrow="01">
          <p className="studio-hint">
            Select an artisanal cake shape to initialize your 3D canvas and configure tiers.
          </p>
          <div className="chip-grid chip-grid-2">
            {APPROVED_SHAPES.map((shape) => (
              <button
                key={shape.id}
                type="button"
                className="chip-btn chip-btn-block"
                style={{ padding: '0.75rem 0.65rem', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}
                onClick={() => addBaseShape(shape.id)}
              >
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#fef3c7' }}>{shape.name}</div>
                <div style={{ fontSize: '0.74rem', color: '#9ca3af', lineHeight: 1.3 }}>{shape.description}</div>
                <div style={{ fontSize: '0.72rem', color: shape.surcharge === null ? '#f59e0b' : '#eab308', fontWeight: 600, marginTop: '0.2rem' }}>
                  {shape.surcharge === null
                    ? 'Price pending bakery review'
                    : shape.surcharge > 0
                    ? `+${formatCurrency(shape.surcharge)} shape premium`
                    : 'Standard shape included'}
                </div>
              </button>
            ))}
          </div>
        </Section>
      ) : (
        <Section title="Blank cake base" eyebrow="01">
          <label className="system-field">
            <span>Design name</span>
            <input className="studio-input" maxLength={80} value={design.name} onChange={(event) => updateDesign({ name: event.target.value })} />
          </label>
          <label className="system-field">
            <span>Occasion</span>
            <select className="system-select" value={design.occasion || 'birthday'} onChange={(event) => updateDesign({ occasion: event.target.value })}>
              {OCCASIONS.map((occasion) => <option key={occasion} value={occasion}>{occasion.replace('-', ' ')}</option>)}
            </select>
          </label>
          <div className="option-group">
            <div className="option-label"><span>Weight</span><span className="option-value">{design.weightKg.toFixed(1)} kg</span></div>
            <div className="layers-slider">
              <input type="range" min={0.5} max={8} step={0.5} value={design.weightKg} onChange={(event) => updateDesign({ weightKg: Number(event.target.value) })} />
              <span className="layers-val">{design.weightKg.toFixed(1)}</span>
            </div>
            <p className="studio-hint">Sponge is priced per kg, so the base cake cost stays visible before decorations are added.</p>
          </div>
        </Section>
      )}

      <Section title="Local cake template" eyebrow="02">
        <p className="studio-hint">
          Prompt-generated cakes use a complete shaped-cake template first, then keep the tier, decoration, text, and dietary controls editable.
        </p>
        {onOpenAssetLibrary && (
          <div className="studio-section-action-bar" style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-block studio-browse-library-btn"
              onClick={() => onOpenAssetLibrary('cake')}
            >
              <Sparkles size={14} />
              <span>Browse 3D Cake Templates</span>
            </button>
          </div>
        )}
        {activeTemplate && (
          <div className="studio-subpanel template-model-state">
            <div className="option-label">
              <span>{activeTemplateLabel}</span>
              <strong>{priceLabel(activeTemplatePrice)}</strong>
            </div>
            <p className="studio-hint">Local model path: public{activeTemplate.modelPath}</p>
          </div>
        )}
        {design.template?.id === 'fish' && (
          <div className="studio-subpanel template-model-state">
            <div className="option-label"><span>Koi model parts</span></div>
            <div className="template-part-colors">
              {FISH_TEMPLATE_PARTS.map((part) => (
                <label key={part.id} className="studio-color-picker">
                  <span>{part.label}</span>
                  <input
                    type="color"
                    value={design.template?.partColors?.[part.id] || (part.id === 'cakeBody' ? activeTier?.frosting.color : '#ffffff')}
                    onChange={(event) => updateTemplatePartColor(part.id, event.target.value)}
                  />
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="chip-grid chip-grid-1">
          {CAKE_TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              className={`chip-btn chip-btn-block ${design.template?.id === template.id ? 'active' : ''}`}
              onClick={() => onChange(applyCakeTemplateToDesign(design, template.id, template.label))}
            >
              <span className="chip-main">{template.label}</span>
              <span className="chip-sub">{priceLabel(template.price, 'sculpting')}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Tier editor" eyebrow="03">
        {design.tiers.length === 0 ? (
          <div className="studio-subpanel" style={{ textAlign: 'center', padding: '1.25rem 0.75rem' }}>
            <p className="studio-hint" style={{ marginBottom: '0.75rem' }}>
              No tiers created yet. Choose a cake shape above to start building.
            </p>
          </div>
        ) : (
          <>
            <div className="studio-inline-actions">
              <button type="button" className="scene-toggle active" onClick={addTier} disabled={design.tiers.length >= 4}><Plus size={14} /> Add tier</button>
            </div>
            {design.tiers.map((tier, index) => {
              const isUpperWider = index > 0 && tier.diameter > design.tiers[index - 1].diameter;
              return (
                <div className="studio-subpanel" key={tier.id}>
                  <div className="option-label">
                    <span>Tier {index + 1}</span>
                    <button type="button" className="icon-text-btn" onClick={() => removeTier(tier.id)} disabled={design.tiers.length <= 1}><Trash2 size={13} /> Remove</button>
                  </div>
                  {isUpperWider && (
                    <div className="validation-item validation-warning" style={{ margin: '0.4rem 0', fontSize: '0.78rem' }}>
                      <AlertTriangle size={13} />
                      <span>Warning: Tier {index + 1} ({tier.diameter}") is wider than lower Tier {index} ({design.tiers[index - 1].diameter}").</span>
                    </div>
                  )}
                  <div className="flavor-buttons shape-button-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem' }}>
                    {APPROVED_SHAPES.map((shape) => {
                      const isActive = normalizeShapeId(tier.shape) === shape.id;
                      return (
                        <button
                          key={shape.id}
                          type="button"
                          className={`flavor-btn ${isActive ? 'active' : ''}`}
                          onClick={() => updateTier(tier.id, { shape: shape.id })}
                          title={`${shape.name} (${shape.surcharge === null ? 'Price pending bakery review' : shape.surcharge > 0 ? `+${formatCurrency(shape.surcharge)}` : 'Included'})`}
                          style={{ padding: '0.4rem 0.2rem', fontSize: '0.75rem', lineHeight: 1.2 }}
                        >
                          <div>{shape.name}</div>
                          <div style={{ fontSize: '0.65rem', opacity: 0.85, color: shape.surcharge === null ? '#f59e0b' : undefined }}>
                            {shape.surcharge === null ? 'Pending' : shape.surcharge > 0 ? `+${shape.surcharge}` : 'Inc'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="option-group">
                    <div className="option-label"><span>Diameter</span><span className="option-value">{tier.diameter}"</span></div>
                    <div className="layers-slider"><input type="range" min={5} max={14} step={0.5} value={tier.diameter} onChange={(event) => updateTier(tier.id, { diameter: Number(event.target.value) })} /><span className="layers-val">{tier.diameter}"</span></div>
                  </div>
                  <div className="option-group">
                    <div className="option-label"><span>Height</span><span className="option-value">{tier.height.toFixed(2)}</span></div>
                    <div className="layers-slider"><input type="range" min={0.35} max={0.85} step={0.01} value={tier.height} onChange={(event) => updateTier(tier.id, { height: Number(event.target.value) })} /><span className="layers-val">{tier.height.toFixed(2)}</span></div>
                  </div>
                  <div className="chip-grid chip-grid-1">
                    {SPONGE_FLAVORS.map((flavor) => <OptionButton key={flavor.id} active={tier.spongeFlavorId === flavor.id} label={flavor.label} price={flavor.price} unit={flavor.unit} onClick={() => updateTier(tier.id, { spongeFlavorId: flavor.id })} />)}
                  </div>
                  <div className="chip-grid chip-grid-1">
                    {V2_FILLINGS.map((filling) => <OptionButton key={filling.id} active={tier.fillingId === filling.id} label={filling.label} price={filling.price} unit={filling.unit} onClick={() => updateTier(tier.id, { fillingId: filling.id })} />)}
                  </div>
                  <div className="chip-grid chip-grid-1">
                    {FROSTING_TYPES.map((frosting) => <OptionButton key={frosting.id} active={tier.frosting.typeId === frosting.id} label={frosting.label} price={frosting.price} unit={frosting.unit} onClick={() => updateTierFrosting(tier.id, { typeId: frosting.id })} />)}
                  </div>
                  <label className="studio-color-picker"><span>Frosting colour</span><input type="color" value={tier.frosting.color} onChange={(event) => updateTierFrosting(tier.id, { color: event.target.value })} /></label>
                  <div className="chip-grid chip-grid-1">
                    {V2_TEXTURES.map((texture) => <OptionButton key={texture.id} active={tier.frosting.textureId === texture.id} label={texture.label} price={texture.price} onClick={() => updateTierFrosting(tier.id, { textureId: texture.id })} />)}
                  </div>
                  <div className="option-group">
                    <div className="option-label"><span>Accent colour</span></div>
                    <div className="color-dots">
                      {ACCENT_COLORS.map((color) => <button key={color.hex} type="button" className={`color-dot ${tier.frosting.accentColor === color.hex ? 'active' : ''}`} style={{ backgroundColor: color.hex }} onClick={() => updateTierFrosting(tier.id, { accentColor: color.hex })} title={color.name} aria-label={color.name} />)}
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </Section>

      <Section title="Decoration library" eyebrow="04">
        <p className="studio-hint">Add original themed decorations, then adjust each item independently.</p>
        <div className="studio-inline-actions" style={{ marginBottom: '0.75rem' }}>
          <button type="button" className="scene-toggle" onClick={undoDecorations} disabled={!decorationPast.length}><Undo2 size={14} /> Undo 3D</button>
          <button type="button" className="scene-toggle" onClick={redoDecorations} disabled={!decorationFuture.length}><RotateCcw size={14} /> Redo 3D</button>
        </div>
        {onOpenAssetLibrary && (
          <div className="studio-section-action-bar" style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-block studio-browse-library-btn"
              onClick={() => onOpenAssetLibrary('decoration')}
            >
              <Sparkles size={14} />
              <span>Browse 30+ 3D Decorations Library</span>
            </button>
          </div>
        )}
        <div className="chip-grid chip-grid-2">
          {DECORATION_ASSETS.map((asset) => <button key={asset.id} type="button" className="chip-btn chip-btn-block" onClick={() => addDecoration(asset.id)}><span className="chip-main">{asset.label}</span><span className="chip-sub">{priceLabel(asset.price, asset.unit)}</span></button>)}
        </div>
        {design.decorations.map((decoration, index) => {
          const asset = DECORATION_ASSETS.find((item) => item.id === decoration.assetId) || CURATED_ASSETS_BY_ID.get(decoration.assetId);
          const assetTitle = asset ? ('label' in asset ? asset.label : (asset as { name: string }).name) : 'Decoration';
          return (
            <div className="studio-subpanel" key={decoration.id}>
              <div className="option-label">
                <span>{assetTitle} {index + 1}</span>
                <span className="studio-mini-actions">
                  <button type="button" className="icon-text-btn" onClick={() => updateDecoration(decoration.id, { visible: decoration.visible === false })}>
                    {decoration.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}
                    {decoration.visible === false ? 'Show' : 'Hide'}
                  </button>
                  <button type="button" className="icon-text-btn" onClick={() => duplicateDecoration(decoration)}><Copy size={13} /> Duplicate</button>
                  <button type="button" className="icon-text-btn" onClick={() => resetDecoration(decoration.id)} title="Reset position, rotation, and scale"><RotateCcw size={13} /> Reset</button>
                  <button type="button" className="icon-text-btn" onClick={() => removeDecoration(decoration.id)}><Trash2 size={13} /> Remove</button>
                </span>
              </div>
              <label className="system-field">
                <span>Tier</span>
                <select className="system-select" value={decoration.tierId} onChange={(event) => updateDecoration(decoration.id, { tierId: event.target.value })}>
                  {design.tiers.map((tier, tierIndex) => <option key={tier.id} value={tier.id}>Tier {tierIndex + 1}</option>)}
                </select>
              </label>
              <label className="studio-color-picker"><span>Colour</span><input type="color" value={decoration.color || '#f472b6'} onChange={(event) => updateDecoration(decoration.id, { color: event.target.value })} /></label>
              {(['x', 'y', 'z'] as const).map((axis) => (
                <div className="option-group" key={axis}>
                  <div className="option-label"><span>Position {axis.toUpperCase()}</span><span className="option-value">{decoration.position[axis].toFixed(2)}</span></div>
                  <div className="layers-slider"><input type="range" min={axis === 'y' ? -0.15 : -1.2} max={axis === 'y' ? 0.8 : 1.2} step={0.01} value={decoration.position[axis]} onChange={(event) => updateDecoration(decoration.id, { position: { ...decoration.position, [axis]: Number(event.target.value) } })} /><span className="layers-val">{decoration.position[axis].toFixed(2)}</span></div>
                </div>
              ))}
              <div className="option-group">
                <div className="option-label"><span>Rotation</span><span className="option-value">{Math.round(decoration.rotation.y * 57.2958)} deg</span></div>
                <div className="layers-slider"><input type="range" min={-3.14} max={3.14} step={0.01} value={decoration.rotation.y} onChange={(event) => updateDecoration(decoration.id, { rotation: { ...decoration.rotation, y: Number(event.target.value) } })} /><span className="layers-val">Y</span></div>
              </div>
              <div className="option-group">
                <div className="option-label"><span>Scale</span><span className="option-value">{decoration.scale.toFixed(2)}</span></div>
                <div className="layers-slider"><input type="range" min={0.35} max={2.5} step={0.05} value={decoration.scale} onChange={(event) => updateDecoration(decoration.id, { scale: Number(event.target.value) })} /><span className="layers-val">{decoration.scale.toFixed(2)}</span></div>
              </div>
            </div>
          );
        })}
      </Section>

      <Section title="Custom writing" eyebrow="05">
        <button type="button" className="scene-toggle active" onClick={addText} disabled={design.texts.length >= 4}><Plus size={14} /> Add text</button>
        {design.texts.map((text, index) => (
          <div className="studio-subpanel" key={text.id}>
            <div className="option-label"><span>Text {index + 1}</span><button type="button" className="icon-text-btn" onClick={() => updateDesign({ texts: design.texts.filter((item) => item.id !== text.id) })}><Trash2 size={13} /> Remove</button></div>
            <input className="studio-input" maxLength={32} value={text.value} onChange={(event) => updateText(text.id, { value: event.target.value })} />
            <div className="flavor-buttons">{MESSAGE_FONTS.map((font) => <button key={font.id} type="button" className={`flavor-btn message-font-${font.id} ${text.font === font.id ? 'active' : ''}`} onClick={() => updateText(text.id, { font: font.id })}>{font.label}</button>)}</div>
            <label className="studio-color-picker"><span>Text colour ({formatCurrency(250)} each message)</span><input type="color" value={text.color} onChange={(event) => updateText(text.id, { color: event.target.value })} /></label>
            <div className="option-group"><div className="option-label"><span>Size</span><span className="option-value">{text.size.toFixed(2)}</span></div><div className="layers-slider"><input type="range" min={0.5} max={2} step={0.05} value={text.size} onChange={(event) => updateText(text.id, { size: Number(event.target.value) })} /><span className="layers-val">{text.size.toFixed(2)}</span></div></div>
            {(['x', 'z'] as const).map((axis) => <div className="option-group" key={axis}><div className="option-label"><span>Placement {axis.toUpperCase()}</span><span className="option-value">{text.position[axis].toFixed(2)}</span></div><div className="layers-slider"><input type="range" min={-1.1} max={1.1} step={0.01} value={text.position[axis]} onChange={(event) => updateText(text.id, { position: { ...text.position, [axis]: Number(event.target.value) } })} /><span className="layers-val">{text.position[axis].toFixed(2)}</span></div></div>)}
            <div className="option-group"><div className="option-label"><span>Rotation</span><span className="option-value">{Math.round(text.rotation.z * 57.2958)} deg</span></div><div className="layers-slider"><input type="range" min={-3.14} max={3.14} step={0.01} value={text.rotation.z} onChange={(event) => updateText(text.id, { rotation: { ...text.rotation, z: Number(event.target.value) } })} /><span className="layers-val">Z</span></div></div>
          </div>
        ))}
      </Section>

      <Section title="Scene & dietary" eyebrow="06">
        <button type="button" className={`scene-toggle ${design.presentation?.isRotating ? 'active' : ''}`} aria-pressed={Boolean(design.presentation?.isRotating)} onClick={() => updateDesign({ presentation: { ...design.presentation, isRotating: !design.presentation?.isRotating } })}>{design.presentation?.isRotating ? 'Pause rotation' : 'Play rotation'}</button>
        <div className="chip-grid chip-grid-1">
          {STAND_STYLES.map((stand) => <button key={stand.id} type="button" className={`chip-btn chip-btn-block ${design.presentation?.cakeStand === stand.id ? 'active' : ''}`} onClick={() => updateDesign({ presentation: { ...design.presentation, cakeStand: stand.id } })}><span className="chip-main">{stand.label}</span><span className="chip-sub">{stand.priceAdd > 0 ? formatCurrency(stand.priceAdd * 180) : 'Included'}</span></button>)}
        </div>
        <div className="chip-grid chip-grid-1">
          {LIGHTING_MODES.map((mode) => <button key={mode.id} type="button" className={`chip-btn chip-btn-block ${design.presentation?.lightingMode === mode.id ? 'active' : ''}`} onClick={() => updateDesign({ presentation: { ...design.presentation, lightingMode: mode.id } })}><span className="chip-main">{mode.label}</span><span className="chip-sub">{mode.description}</span></button>)}
        </div>
        <div className="chip-grid chip-grid-2">
          {BACKDROPS.map((backdrop) => <button key={backdrop.id} type="button" className={`chip-btn ${design.presentation?.backdrop === backdrop.id ? 'active' : ''}`} onClick={() => updateDesign({ presentation: { ...design.presentation, backdrop: backdrop.id } })}>{backdrop.label}</button>)}
        </div>
        <label className="check-row"><input type="checkbox" checked={design.dietary.eggless} onChange={(event) => updateDesign({ dietary: { ...design.dietary, eggless: event.target.checked } })} /><span>Eggless (+{formatCurrency(500)})</span></label>
        <label className="check-row"><input type="checkbox" checked={design.dietary.nutFree} onChange={(event) => updateDesign({ dietary: { ...design.dietary, nutFree: event.target.checked } })} /><span>Nut-free (+{formatCurrency(400)})</span></label>
        <label className="check-row"><input type="checkbox" checked={design.dietary.glutenFree} onChange={(event) => updateDesign({ dietary: { ...design.dietary, glutenFree: event.target.checked } })} /><span>Gluten-free (+{formatCurrency(750)})</span></label>
      </Section>
    </div>
  );
}
