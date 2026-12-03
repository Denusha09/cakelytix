import { useRef, useState, useMemo } from 'react';
import {
  Box,
  Cake,
  Check,
  Copy,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import type { CakeDecoration, CakeDesignV2, CakeText, MessageFont } from '../../types/cakeDesign';
import { CAKE_TEMPLATES } from '../../types/cakeDesign';
import { CURATED_ASSETS_BY_ID, formatAssetPrice, type DesignAsset } from '../../lib/designAssets';

export interface DecorateTextStepProps {
  design: CakeDesignV2;
  onChange: (next: CakeDesignV2) => void;
  onSelectDecoration?: (id: string | null) => void;
  selectedDecorationId?: string | null;
  activeTab?: SubTab;
  onActiveTabChange?: (tab: SubTab) => void;
}

type SubTab = 'decorations' | 'text' | 'special-designs';

const CATEGORIES = ['All', 'Flowers', 'Toppers', 'Hearts', 'Stars', 'Food', 'Vehicles'];

export default function DecorateTextStep({
  design,
  onChange,
  onSelectDecoration,
  selectedDecorationId,
  activeTab,
  onActiveTabChange,
}: DecorateTextStepProps) {
  const [internalSubTab, setInternalSubTab] = useState<SubTab>('decorations');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeTextId, setActiveTextId] = useState<string | null>(
    design.texts[0]?.id || null
  );
  const idCounterRef = useRef(design.decorations.length + design.texts.length);
  const activeSubTab = activeTab || internalSubTab;
  const setActiveSubTab = (tab: SubTab) => {
    if (onActiveTabChange) onActiveTabChange(tab);
    else setInternalSubTab(tab);
  };

  const nextInstanceId = (prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}-${idCounterRef.current.toString(36)}`;
  };

  // All 30 curated decoration assets
  const allDecorations = useMemo(() => {
    return Array.from(CURATED_ASSETS_BY_ID.values()).filter(
      (asset) => asset.type === 'decoration'
    );
  }, []);

  // Filtered decorations
  const filteredDecorations = useMemo(() => {
    return allDecorations.filter((asset) => {
      if (selectedCategory !== 'All') {
        const cat = (asset.category || '').toLowerCase();
        if (!cat.includes(selectedCategory.toLowerCase())) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = asset.name.toLowerCase().includes(q);
        const matchesCat = (asset.category || '').toLowerCase().includes(q);
        const matchesKey = asset.keywords?.some((k) => k.toLowerCase().includes(q));
        if (!matchesName && !matchesCat && !matchesKey) return false;
      }
      return true;
    });
  }, [allDecorations, selectedCategory, searchQuery]);

  // Active decoration
  const currentDeco =
    design.decorations.find((d) => d.id === selectedDecorationId) ||
    design.decorations[design.decorations.length - 1] ||
    null;

  // Add decoration
  const handleAddDecoration = (asset: DesignAsset) => {
    if (design.decorations.length >= 24) return;
    const targetTier = design.tiers[0];
    const angle = design.decorations.length * 0.75;
    const distance = Math.min(0.75, (targetTier?.diameter || 8) / 16);
    const newId = nextInstanceId('deco');

    const newDeco: CakeDecoration = {
      id: newId,
      assetId: asset.id,
      tierId: targetTier?.id || 'tier-1',
      position: {
        x: Number((Math.cos(angle) * distance).toFixed(2)),
        y: 0.1,
        z: Number((Math.sin(angle) * distance).toFixed(2)),
      },
      rotation: { x: 0, y: Number(angle.toFixed(2)), z: 0 },
      scale: 1,
      color: asset.colors?.[0] || '#f472b6',
    };

    onChange({
      ...design,
      decorations: [...design.decorations, newDeco],
    });
    if (onSelectDecoration) onSelectDecoration(newId);
  };

  // Update current decoration
  const updateCurrentDecoration = (patch: Partial<CakeDecoration>) => {
    if (!currentDeco) return;
    onChange({
      ...design,
      decorations: design.decorations.map((d) =>
        d.id === currentDeco.id ? { ...d, ...patch } : d
      ),
    });
  };

  // Duplicate current decoration
  const handleDuplicateDeco = () => {
    if (!currentDeco || design.decorations.length >= 24) return;
    const newId = nextInstanceId('deco');
    const clone: CakeDecoration = {
      ...currentDeco,
      id: newId,
      position: {
        x: Math.min(1.2, currentDeco.position.x + 0.15),
        y: currentDeco.position.y,
        z: Math.min(1.2, currentDeco.position.z + 0.15),
      },
    };
    onChange({
      ...design,
      decorations: [...design.decorations, clone],
    });
    if (onSelectDecoration) onSelectDecoration(newId);
  };

  // Reset current decoration
  const handleResetDeco = () => {
    if (!currentDeco) return;
    updateCurrentDecoration({
      position: { x: 0, y: 0.1, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: 1,
    });
  };

  // Delete current decoration
  const handleDeleteDeco = () => {
    if (!currentDeco) return;
    const remaining = design.decorations.filter((d) => d.id !== currentDeco.id);
    onChange({
      ...design,
      decorations: remaining,
    });
    if (onSelectDecoration) {
      onSelectDecoration(remaining[remaining.length - 1]?.id || null);
    }
  };

  // Text Handlers
  const currentText =
    design.texts.find((t) => t.id === activeTextId) || design.texts[0] || null;

  const handleAddText = () => {
    if (design.texts.length >= 4) return;
    const targetTier = design.tiers[0];
    const newId = nextInstanceId('text');
    const newTextItem: CakeText = {
      id: newId,
      value: 'Happy Birthday',
      tierId: targetTier?.id || 'tier-1',
      font: 'cursive',
      color: '#e11d48',
      size: 1,
      position: { x: 0, y: 0.14, z: 0 },
      rotation: { x: -Math.PI / 2, y: 0, z: 0 },
    };
    onChange({
      ...design,
      texts: [...design.texts, newTextItem],
    });
    setActiveTextId(newId);
  };

  const updateCurrentText = (patch: Partial<CakeText>) => {
    if (!currentText) return;
    onChange({
      ...design,
      texts: design.texts.map((t) =>
        t.id === currentText.id ? { ...t, ...patch } : t
      ),
    });
  };

  const handleDeleteText = () => {
    if (!currentText) return;
    const remaining = design.texts.filter((t) => t.id !== currentText.id);
    onChange({
      ...design,
      texts: remaining,
    });
    setActiveTextId(remaining[0]?.id || null);
  };

  const handleDuplicateText = () => {
    if (!currentText || design.texts.length >= 4) return;
    const clone: CakeText = {
      ...currentText,
      id: nextInstanceId('text'),
      position: {
        x: Math.min(1.2, currentText.position.x + 0.12),
        y: currentText.position.y,
        z: Math.min(1.2, currentText.position.z + 0.12),
      },
    };
    onChange({
      ...design,
      texts: [...design.texts, clone],
    });
    setActiveTextId(clone.id);
  };

  // Special 3D Cake Template Application
  const handleSelectTemplate = (templateId: string) => {
    const template = CAKE_TEMPLATES.find((t) => t.id === templateId);
    if (!template) return;

    const hasCustomWork =
      design.tiers.length > 1 ||
      design.decorations.length > 0 ||
      design.texts.length > 0;

    if (hasCustomWork) {
      const ok = window.confirm(
        'Replace your current cake structure with this special design?'
      );
      if (!ok) return;
    }

    const baseTier = design.tiers[0] || {
      id: 'tier-1',
      shape: 'shape-round',
      diameter: 8,
      height: 0.55,
      spongeFlavorId: 'vanilla',
      fillingId: 'vanilla',
      frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#ffffff' },
    };

    onChange({
      ...design,
      name: template.label,
      template: {
        id: template.id,
        label: template.label,
        modelPath: template.modelPath,
        thumbnailPath: template.thumbnailPath,
      },
      tiers: [baseTier],
      decorations: [],
      texts: [],
    });
  };

  return (
    <div className="studio-controls-card">
      {/* Heading */}
      <div className="studio-step-heading">
        <h3 className="studio-step-title">Decorate & add text</h3>
        <p className="studio-step-subtitle">Make your cake beautifully yours.</p>
      </div>

      {/* Top Banner: Need a sculpted cake? */}
      <div
        className="studio-stage3-banner"
        onClick={() => setActiveSubTab('special-designs')}
        title="Browse special 3D sculpted cake templates"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={14} className="text-amber-600" />
          <span style={{ fontWeight: 600 }}>Need a sculpted cake?</span>
        </div>
        <span style={{ textDecoration: 'underline', fontWeight: 600 }}>
          Search special 3D designs →
        </span>
      </div>

      {/* Subtab Strip */}
      <div className="studio-tab-strip">
        <button
          type="button"
          className={`studio-subtab-btn ${activeSubTab === 'decorations' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('decorations')}
        >
          <Cake size={14} />
          <span>Decorations</span>
        </button>
        <button
          type="button"
          className={`studio-subtab-btn ${activeSubTab === 'text' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('text')}
        >
          <Type size={14} />
          <span>Text</span>
        </button>
        <button
          type="button"
          className={`studio-subtab-btn ${activeSubTab === 'special-designs' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('special-designs')}
        >
          <Box size={14} />
          <span>Special 3D designs</span>
        </button>
      </div>

      {/* SUBTAB 1: DECORATIONS */}
      {activeSubTab === 'decorations' && (
        <>
          {/* Search bar */}
          <div className="studio-search-bar">
            <Search size={14} className="text-stone-400" />
            <input
              type="text"
              className="studio-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flowers, toppers, stars…"
            />
          </div>

          {/* Category Filter Pills */}
          <div className="studio-category-pill-row">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`studio-category-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* 4-column Asset Grid */}
          <div className="studio-asset-grid-4">
            {filteredDecorations.slice(0, 16).map((asset) => {
              const isSelected = currentDeco?.assetId === asset.id;
              return (
                <button
                  key={asset.id}
                  type="button"
                  className={`studio-asset-item-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleAddDecoration(asset)}
                  title={`${asset.name} (${asset.category})`}
                >
                  {isSelected && (
                    <div className="studio-shape-check-badge" style={{ width: 14, height: 14, top: 4, right: 4 }}>
                      <Check size={9} strokeWidth={3} />
                    </div>
                  )}
                  <div className="studio-asset-item-thumb">
                    {asset.thumbnailPath ? (
                      <img src={asset.thumbnailPath} alt={asset.name} style={{ width: 34, height: 34, objectFit: 'contain' }} />
                    ) : (
                      <Sparkles size={20} className="text-amber-500" />
                    )}
                  </div>
                  <span className="studio-asset-item-name">{asset.name.replace(/ topper| decoration/i, '')}</span>
                  <span className="studio-asset-item-meta">{asset.category} · {formatAssetPrice(asset.price)}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Decoration Transform Controls */}
          {currentDeco && (
            <div className="studio-selected-deco-box">
              <div className="studio-selected-deco-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 13, color: '#2b1810' }}>Selected decoration</span>
                </div>
                <span style={{ fontSize: 11.5, color: '#8c7d72' }}>
                  {design.decorations.length} of 24 decorations used
                </span>
              </div>

              {/* Target Tier & Position Coordinates */}
              <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 10, alignItems: 'center' }}>
                <label className="studio-tier-field">
                  <span>Tier</span>
                  <select
                    className="studio-tier-select"
                    value={currentDeco.tierId}
                    onChange={(e) => updateCurrentDecoration({ tierId: e.target.value })}
                  >
                    {design.tiers.map((t, idx) => (
                      <option key={t.id} value={t.id}>Tier {idx + 1}</option>
                    ))}
                  </select>
                </label>

                <div className="studio-tier-field">
                  <span>Position (X / Y / Z)</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {(['x', 'y', 'z'] as const).map((axis) => (
                      <input
                        key={axis}
                        type="number"
                        step={0.05}
                        min={-1.2}
                        max={1.2}
                        value={currentDeco.position[axis]}
                        onChange={(e) =>
                          updateCurrentDecoration({
                            position: { ...currentDeco.position, [axis]: Number(e.target.value) },
                          })
                        }
                        style={{
                          width: '100%',
                          padding: '3px 4px',
                          border: '1px solid #ddd6cb',
                          borderRadius: 6,
                          fontSize: 11.5,
                          textAlign: 'center',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="studio-tier-field">
                <span>Rotation (X / Y / Z)</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <input
                      key={axis}
                      type="number"
                      step={0.1}
                      min={-6.3}
                      max={6.3}
                      value={currentDeco.rotation[axis]}
                      onChange={(e) =>
                        updateCurrentDecoration({
                          rotation: { ...currentDeco.rotation, [axis]: Number(e.target.value) },
                        })
                      }
                      style={{
                        width: '100%',
                        padding: '3px 4px',
                        border: '1px solid #ddd6cb',
                        borderRadius: 6,
                        fontSize: 11.5,
                        textAlign: 'center',
                      }}
                    />
                  ))}
                </div>
              </div>

              <label className="studio-tier-field">
                <span>Colour override</span>
                <input
                  type="color"
                  value={currentDeco.color || '#f472b6'}
                  onChange={(e) => updateCurrentDecoration({ color: e.target.value })}
                  style={{ width: 34, height: 30, borderRadius: 8, border: '1px solid #ddd6cb', cursor: 'pointer' }}
                />
              </label>

              {/* Scale Slider */}
              <div className="studio-tier-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#8c7d72' }}>
                  <span>Scale</span>
                  <span>{Math.round(currentDeco.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={2.5}
                  step={0.05}
                  value={currentDeco.scale}
                  onChange={(e) => updateCurrentDecoration({ scale: Number(e.target.value) })}
                  style={{ accentColor: '#c8553d', width: '100%' }}
                />
              </div>

              {/* Action Buttons: Reset, Duplicate, Delete */}
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="studio-btn-outline"
                  style={{ flex: 1, padding: '6px 10px', fontSize: 12 }}
                  onClick={handleResetDeco}
                >
                  <RotateCcw size={12} />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  className="studio-btn-outline"
                  style={{ flex: 1, padding: '6px 10px', fontSize: 12 }}
                  onClick={handleDuplicateDeco}
                  disabled={design.decorations.length >= 24}
                >
                  <Copy size={12} />
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  className="studio-btn-outline"
                  style={{ flex: 1, padding: '6px 10px', fontSize: 12, borderColor: '#fca5a5', color: '#b91c1c' }}
                  onClick={handleDeleteDeco}
                >
                  <Trash2 size={12} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* SUBTAB 2: TEXT */}
      {activeSubTab === 'text' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {design.texts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 16px', background: '#faf7f2', borderRadius: 12 }}>
              <p style={{ margin: 0, fontSize: 13, color: '#78685e' }}>
                Add a custom piped message or milestone inscription to your cake.
              </p>
              <button
                type="button"
                className="studio-btn-primary"
                style={{ margin: '12px auto 0' }}
                onClick={handleAddText}
              >
                <Plus size={14} />
                <span>Add Inscription</span>
              </button>
            </div>
          ) : (
            <>
              {currentText && (
                <div className="studio-selected-deco-box">
                  <label className="studio-tier-field">
                    <span>Message (max 32 chars)</span>
                    <input
                      type="text"
                      className="studio-tier-select"
                      maxLength={32}
                      value={currentText.value}
                      onChange={(e) => updateCurrentText({ value: e.target.value })}
                      placeholder="e.g. Happy Birthday"
                    />
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="studio-tier-field">
                      <span>Font</span>
                      <select
                        className="studio-tier-select"
                        value={currentText.font}
                        onChange={(e) => updateCurrentText({ font: e.target.value as MessageFont })}
                      >
                        <option value="cursive">Cursive</option>
                        <option value="serif">Serif</option>
                        <option value="sans">Sans-serif</option>
                      </select>
                    </label>

                    <label className="studio-tier-field">
                      <span>Target Tier</span>
                      <select
                        className="studio-tier-select"
                        value={currentText.tierId}
                        onChange={(e) => updateCurrentText({ tierId: e.target.value })}
                      >
                        {design.tiers.map((t, idx) => (
                          <option key={t.id} value={t.id}>Tier {idx + 1}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 12, color: '#8c7d72' }}>Colour:</span>
                      <input
                        type="color"
                        value={currentText.color}
                        onChange={(e) => updateCurrentText({ color: e.target.value })}
                        style={{ width: 26, height: 26, borderRadius: '50%', border: 'none', cursor: 'pointer' }}
                      />
                    </div>
                    <button
                      type="button"
                      className="text-rose-500 hover:text-rose-700 text-xs font-semibold flex items-center gap-1"
                      onClick={handleDeleteText}
                    >
                      <Trash2 size={13} />
                      <span>Remove text</span>
                    </button>
                  </div>

                  <div className="studio-tier-field">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#8c7d72' }}>
                      <span>Size</span>
                      <span>{Math.round(currentText.size * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2}
                      step={0.05}
                      value={currentText.size}
                      onChange={(e) => updateCurrentText({ size: Number(e.target.value) })}
                      style={{ accentColor: '#c8553d', width: '100%' }}
                    />
                  </div>

                  <div className="studio-tier-field">
                    <span>Position (X / Y / Z)</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {(['x', 'y', 'z'] as const).map((axis) => (
                        <input
                          key={axis}
                          type="number"
                          step={0.05}
                          min={-1.2}
                          max={1.2}
                          value={currentText.position[axis]}
                          onChange={(e) => updateCurrentText({ position: { ...currentText.position, [axis]: Number(e.target.value) } })}
                          style={{ width: '100%', padding: '3px 4px', border: '1px solid #ddd6cb', borderRadius: 6, fontSize: 11.5, textAlign: 'center' }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="studio-tier-field">
                    <span>Rotation (X / Y / Z)</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {(['x', 'y', 'z'] as const).map((axis) => (
                        <input
                          key={axis}
                          type="number"
                          step={0.1}
                          min={-6.3}
                          max={6.3}
                          value={Number(currentText.rotation[axis].toFixed(2))}
                          onChange={(e) => updateCurrentText({ rotation: { ...currentText.rotation, [axis]: Number(e.target.value) } })}
                          style={{ width: '100%', padding: '3px 4px', border: '1px solid #ddd6cb', borderRadius: 6, fontSize: 11.5, textAlign: 'center' }}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="studio-btn-outline"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={handleDuplicateText}
                    disabled={design.texts.length >= 4}
                  >
                    <Copy size={12} />
                    <span>Duplicate text</span>
                  </button>
                </div>
              )}

              {design.texts.length < 4 && (
                <button
                  type="button"
                  className="studio-btn-add-tier"
                  onClick={handleAddText}
                >
                  <Plus size={14} />
                  <span>Add another message</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* SUBTAB 3: SPECIAL 3D DESIGNS */}
      {activeSubTab === 'special-designs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="studio-search-bar">
            <Search size={14} className="text-stone-400" />
            <input
              type="text"
              className="studio-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search fish, football, car…"
            />
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#736257' }}>
            Choose an artisanal sculpted 3D cake design template:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {CAKE_TEMPLATES.filter((tmpl) => {
              if (!searchQuery.trim()) return true;
              const q = searchQuery.toLowerCase();
              return tmpl.label.toLowerCase().includes(q) || tmpl.keywords.some((keyword) => keyword.includes(q));
            }).map((tmpl) => {
              const isCurrent = design.template?.id === tmpl.id;
              return (
                <button
                  type="button"
                  key={tmpl.id}
                  className={`studio-shape-card ${isCurrent ? 'selected' : ''}`}
                  onClick={() => handleSelectTemplate(tmpl.id)}
                  style={{ textAlign: 'left', alignItems: 'flex-start', padding: 12 }}
                >
                  {isCurrent && (
                    <div className="studio-shape-check-badge">
                      <Check size={11} strokeWidth={3} />
                    </div>
                  )}
                  <span style={{ fontWeight: 700, fontSize: 13, color: '#2b1810' }}>{tmpl.label}</span>
                  <span style={{ fontSize: 11.5, color: '#c8553d', fontWeight: 600, marginTop: 4 }}>
                    {tmpl.price === null ? 'Price pending review' : `LKR ${tmpl.price} sculpting`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
