import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Copy, Eye, EyeOff, ImagePlus, Layers, Search, Trash2, Type } from 'lucide-react';
import type { CakeCanvasElement, CakeDesignV2, CakeSurfaceDesign, CakeSurfaceId } from '../../types/cakeDesign';
import {
  DECORATION_ASSETS,
  MAX_SURFACE_ELEMENTS,
  MAX_SURFACE_IMAGE_DATA_URL_LENGTH,
  SURFACE_IMAGE_PRICE,
  SURFACE_PATTERNS,
  SURFACE_TEXT_PRICE,
} from '../../types/cakeDesign';
import { formatCurrency } from '../../config/business';

interface CakeDesignCanvasProps {
  design: CakeDesignV2;
  onChange: (design: CakeDesignV2) => void;
  onNotify?: (message: string) => void;
}

const DEFAULT_ELEMENT_SIZE = {
  decoration: { width: 0.2, height: 0.16 },
  pattern: { width: 0.36, height: 0.24 },
  text: { width: 0.46, height: 0.14 },
  image: { width: 0.34, height: 0.24 },
} as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const makeId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

function getSurfaceOptions(design: CakeDesignV2): { id: CakeSurfaceId; label: string; type: 'top' | 'side' | 'template' }[] {
  const tierSurfaces = design.tiers.flatMap((tier, index) => [
    { id: `${tier.id}-top`, label: `Tier ${index + 1} top`, type: 'top' as const },
    { id: `${tier.id}-side`, label: `Tier ${index + 1} side`, type: 'side' as const },
  ]);
  return design.template ? [{ id: 'template-main', label: 'Template body', type: 'template' as const }, ...tierSurfaces] : tierSurfaces;
}

function normalizeSurfaceId(surfaceId: string | undefined, design: CakeDesignV2) {
  const surfaces = getSurfaceOptions(design);
  const topTier = design.tiers[design.tiers.length - 1] || design.tiers[0];
  if (!surfaceId) return surfaces[0]?.id || 'tier-1-top';
  if (surfaces.some((surface) => surface.id === surfaceId)) return surfaceId;
  if (surfaceId === 'template' && design.template) return 'template-main';
  if (surfaceId === 'front' && topTier) return `${topTier.id}-side`;
  if (surfaceId === 'top' && topTier) return `${topTier.id}-top`;
  return surfaces[0]?.id || surfaceId;
}

function getSurface(design: CakeDesignV2): CakeSurfaceDesign {
  const selectedSurfaceId = normalizeSurfaceId(design.surfaceDesign?.selectedSurfaceId, design);
  return {
    selectedSurfaceId,
    elements: (design.surfaceDesign?.elements || []).map((element) => ({
      ...element,
      surfaceId: normalizeSurfaceId(element.surfaceId, design),
      visible: element.visible ?? true,
    })),
  };
}

async function fileToCompressedDataUrl(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
    throw new Error('Use a PNG, JPG, or WebP image.');
  }
  if (file.size > 2_000_000) {
    throw new Error('Use an image smaller than 2 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the image.'));
    img.src = dataUrl;
  });

  const maxSide = 512;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the uploaded image.');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  const compressed = canvas.toDataURL('image/webp', 0.72);
  if (compressed.length > MAX_SURFACE_IMAGE_DATA_URL_LENGTH) {
    throw new Error('The image is still too large after compression. Try a simpler logo or smaller photo.');
  }
  return compressed;
}

function elementLabel(element: CakeCanvasElement) {
  if (element.kind === 'text') return element.text?.trim() || 'Text';
  if (element.kind === 'pattern') return SURFACE_PATTERNS.find((item) => item.id === element.patternId)?.label || 'Pattern';
  if (element.kind === 'image') return 'Uploaded image';
  return DECORATION_ASSETS.find((item) => item.id === element.assetId)?.label || 'Decoration';
}

function elementPrice(element: CakeCanvasElement) {
  if (element.kind === 'text') return SURFACE_TEXT_PRICE;
  if (element.kind === 'image') return SURFACE_IMAGE_PRICE;
  if (element.kind === 'pattern') return SURFACE_PATTERNS.find((item) => item.id === element.patternId)?.price || 0;
  return DECORATION_ASSETS.find((item) => item.id === element.assetId)?.price || 0;
}

export default function CakeDesignCanvas({ design, onChange, onNotify }: CakeDesignCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string } | null>(null);
  const surfaceDesign = getSurface(design);
  const surfaceOptions = getSurfaceOptions(design);
  const selectedSurface = surfaceOptions.find((surface) => surface.id === surfaceDesign.selectedSurfaceId) || surfaceOptions[0];
  const [selectedId, setSelectedId] = useState(surfaceDesign.elements[0]?.id || '');
  const [assetSearch, setAssetSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [past, setPast] = useState<CakeSurfaceDesign[]>([]);
  const [future, setFuture] = useState<CakeSurfaceDesign[]>([]);
  const selectedElement = surfaceDesign.elements.find((element) => element.id === selectedId) || null;
  const currentElements = surfaceDesign.elements.filter((element) => element.surfaceId === surfaceDesign.selectedSurfaceId);
  const categories = ['All', ...Array.from(new Set(DECORATION_ASSETS.map((asset) => asset.category || 'Other')))];
  const filteredAssets = DECORATION_ASSETS.filter((asset) => {
    const matchesCategory = category === 'All' || asset.category === category;
    const matchesSearch = !assetSearch.trim() || `${asset.label} ${asset.category || ''}`.toLowerCase().includes(assetSearch.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const commitSurface = (nextSurface: CakeSurfaceDesign, remember = true) => {
    if (remember) {
      setPast((items) => [...items.slice(-24), surfaceDesign]);
      setFuture([]);
    }
    onChange({
      ...design,
      surfaceDesign: nextSurface,
    });
  };

  const updateSurface = (patch: Partial<CakeSurfaceDesign>, remember = true) => {
    commitSurface({ ...surfaceDesign, ...patch }, remember);
  };

  const updateElement = (id: string, patch: Partial<CakeCanvasElement>) => {
    updateSurface({
      elements: surfaceDesign.elements.map((element) => element.id === id ? { ...element, ...patch } : element),
    }, !('x' in patch || 'y' in patch));
  };

  const addElement = (element: Omit<CakeCanvasElement, 'id' | 'surfaceId' | 'x' | 'y' | 'rotation'>) => {
    if (surfaceDesign.elements.length >= MAX_SURFACE_ELEMENTS) {
      onNotify?.(`Use ${MAX_SURFACE_ELEMENTS} surface elements or fewer so the bakery can produce the design clearly.`);
      return;
    }
    const next: CakeCanvasElement = {
      ...element,
      id: makeId(`surface-${element.kind}`),
      surfaceId: surfaceDesign.selectedSurfaceId,
      x: 0.5,
      y: 0.5,
      rotation: 0,
      visible: true,
    };
    updateSurface({ elements: [...surfaceDesign.elements, next] });
    setSelectedId(next.id);
  };

  const addDecoration = (assetId: string) => {
    addElement({
      kind: 'decoration',
      assetId,
      color: '#f472b6',
      ...DEFAULT_ELEMENT_SIZE.decoration,
    });
  };

  const addPattern = (patternId: string) => {
    addElement({
      kind: 'pattern',
      patternId,
      color: '#38bdf8',
      ...DEFAULT_ELEMENT_SIZE.pattern,
    });
  };

  const addText = () => {
    addElement({
      kind: 'text',
      text: 'Happy Birthday',
      color: '#e11d48',
      ...DEFAULT_ELEMENT_SIZE.text,
    });
  };

  const addImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imageDataUrl = await fileToCompressedDataUrl(file);
      addElement({
        kind: 'image',
        imageDataUrl,
        color: '#ffffff',
        ...DEFAULT_ELEMENT_SIZE.image,
      });
    } catch (error) {
      onNotify?.(error instanceof Error ? error.message : 'Could not add that image.');
    }
  };

  const setPointerPosition = (event: PointerEvent<HTMLDivElement>, id: string) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    updateElement(id, {
      x: Number(clamp((event.clientX - rect.left) / rect.width, 0.02, 0.98).toFixed(4)),
      y: Number(clamp((event.clientY - rect.top) / rect.height, 0.02, 0.98).toFixed(4)),
    });
  };

  const onElementPointerDown = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(id);
    dragRef.current = { id };
  };

  const onCanvasPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setPointerPosition(event, dragRef.current.id);
  };

  const onPointerUp = () => {
    if (dragRef.current) setPast((items) => [...items.slice(-24), surfaceDesign]);
    dragRef.current = null;
  };

  const duplicateSelected = () => {
    if (!selectedElement || surfaceDesign.elements.length >= MAX_SURFACE_ELEMENTS) return;
    const next = {
      ...selectedElement,
      id: makeId(`surface-${selectedElement.kind}`),
      x: clamp(selectedElement.x + 0.06, 0.02, 0.98),
      y: clamp(selectedElement.y + 0.06, 0.02, 0.98),
    };
    updateSurface({ elements: [...surfaceDesign.elements, next] });
    setSelectedId(next.id);
  };

  const deleteSelected = () => {
    if (!selectedElement) return;
    const remaining = surfaceDesign.elements.filter((element) => element.id !== selectedElement.id);
    updateSurface({ elements: remaining });
    setSelectedId(remaining[0]?.id || '');
  };

  const moveSelected = (mode: 'backward' | 'forward' | 'back' | 'front') => {
    if (!selectedElement) return;
    const elements = surfaceDesign.elements.slice();
    const index = elements.findIndex((element) => element.id === selectedElement.id);
    if (index < 0) return;
    const [item] = elements.splice(index, 1);
    const surfaceIndexes = elements.map((element, i) => element.surfaceId === item.surfaceId ? i : -1).filter((i) => i >= 0);
    let nextIndex = index;
    if (mode === 'back') nextIndex = surfaceIndexes[0] ?? 0;
    if (mode === 'front') nextIndex = (surfaceIndexes[surfaceIndexes.length - 1] ?? elements.length - 1) + 1;
    if (mode === 'backward') nextIndex = Math.max(surfaceIndexes[0] ?? 0, index - 1);
    if (mode === 'forward') nextIndex = Math.min((surfaceIndexes[surfaceIndexes.length - 1] ?? elements.length - 1) + 1, index + 1);
    elements.splice(clamp(nextIndex, 0, elements.length), 0, item);
    updateSurface({ elements });
  };

  const toggleVisibility = (id: string) => {
    const element = surfaceDesign.elements.find((item) => item.id === id);
    if (element) updateElement(id, { visible: !(element.visible ?? true) });
  };

  const clearCurrentSurface = () => {
    if (!currentElements.length) return;
    if (!window.confirm(`Clear all elements from ${surfaceOptions.find((surface) => surface.id === surfaceDesign.selectedSurfaceId)?.label || 'this surface'}?`)) return;
    updateSurface({ elements: surfaceDesign.elements.filter((element) => element.surfaceId !== surfaceDesign.selectedSurfaceId) });
    setSelectedId('');
  };

  const undo = () => {
    setPast((items) => {
      const previous = items[items.length - 1];
      if (!previous) return items;
      setFuture((next) => [surfaceDesign, ...next.slice(0, 24)]);
      onChange({ ...design, surfaceDesign: previous });
      return items.slice(0, -1);
    });
  };

  const redo = () => {
    setFuture((items) => {
      const next = items[0];
      if (!next) return items;
      setPast((history) => [...history.slice(-24), surfaceDesign]);
      onChange({ ...design, surfaceDesign: next });
      return items.slice(1);
    });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tagName = (event.target as HTMLElement | null)?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); return; }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); return; }
      if (event.key === 'Escape') setSelectedId('');
      if (selectedElement && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <section className="studio-section cake-design-canvas-panel">
      <span className="studio-section-eyebrow">Surface designer</span>
      <h4 className="studio-section-title">2D Cake Canvas</h4>

      <div className="canvas-surface-tabs" role="tablist" aria-label="Cake surface">
        {surfaceOptions.map((surface) => (
          <button
            key={surface.id}
            type="button"
            className={surfaceDesign.selectedSurfaceId === surface.id ? 'active' : ''}
            onClick={() => updateSurface({ selectedSurfaceId: surface.id })}
          >
            {surface.label}
          </button>
        ))}
      </div>

      <div
        ref={canvasRef}
        className={`cake-surface-canvas cake-surface-${selectedSurface?.type || 'top'}`}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <div className="cake-surface-boundary" />
        {currentElements.map((element) => (
          <button
            key={element.id}
            type="button"
            className={`surface-element surface-element-${element.kind} ${selectedId === element.id ? 'selected' : ''} ${element.kind === 'pattern' ? `surface-pattern-${element.patternId}` : ''}`}
            style={{
              left: `${element.x * 100}%`,
              top: `${element.y * 100}%`,
              width: `${element.width * 100}%`,
              height: `${element.height * 100}%`,
              color: element.color,
              borderColor: element.color,
              transform: `translate(-50%, -50%) rotate(${element.rotation}deg)`,
              zIndex: surfaceDesign.elements.findIndex((item) => item.id === element.id) + 2,
              opacity: element.visible === false ? 0.34 : 1,
            }}
            onPointerDown={(event) => onElementPointerDown(event, element.id)}
            aria-label={`Select ${elementLabel(element)}`}
          >
            {selectedId === element.id && <span className="surface-selection-handles" aria-hidden="true"><i /><i /><i /><i /></span>}
            {element.kind === 'image' && element.imageDataUrl ? (
              <img src={element.imageDataUrl} alt="" />
            ) : (
              <span>{element.kind === 'text' ? element.text : elementLabel(element)}</span>
            )}
          </button>
        ))}
        {currentElements.length === 0 && <div className="canvas-empty-state">Add an element to this surface</div>}
      </div>

      <div className="canvas-tool-block">
        <div className="option-label"><span>Add decorations</span><span>{surfaceDesign.elements.length}/{MAX_SURFACE_ELEMENTS}</span></div>
        <label className="canvas-search-field">
          <Search size={14} />
          <input value={assetSearch} onChange={(event) => setAssetSearch(event.target.value)} placeholder="Search assets" />
        </label>
        <div className="canvas-category-row">
          {categories.map((item) => (
            <button key={item} type="button" className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        <div className="chip-grid chip-grid-2">
          {filteredAssets.map((asset) => (
            <button key={asset.id} type="button" className="chip-btn chip-btn-block" onClick={() => addDecoration(asset.id)}>
              <span className="chip-main">{asset.label}</span>
              <span className="chip-sub">{formatCurrency(asset.price)} {asset.unit}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="canvas-tool-block">
        <div className="option-label"><span>Patterns and media</span></div>
        <div className="chip-grid chip-grid-2">
          {SURFACE_PATTERNS.map((pattern) => (
            <button key={pattern.id} type="button" className="chip-btn chip-btn-block" onClick={() => addPattern(pattern.id)}>
              <span className="chip-main">{pattern.label}</span>
              <span className="chip-sub">{formatCurrency(pattern.price)} {pattern.unit}</span>
            </button>
          ))}
          <button type="button" className="chip-btn chip-btn-block" onClick={addText}>
            <span className="chip-main"><Type size={14} /> Text</span>
            <span className="chip-sub">{formatCurrency(SURFACE_TEXT_PRICE)} each</span>
          </button>
          <label className="chip-btn chip-btn-block canvas-upload-button">
            <span className="chip-main"><ImagePlus size={14} /> Image</span>
            <span className="chip-sub">{formatCurrency(SURFACE_IMAGE_PRICE)} each</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void addImage(event.target.files?.[0])} />
          </label>
        </div>
      </div>

      <div className="canvas-layer-panel">
        <div className="option-label">
          <span><Layers size={14} /> Layers</span>
          <span className="studio-mini-actions">
            <button type="button" className="icon-text-btn" onClick={undo} disabled={!past.length}>Undo</button>
            <button type="button" className="icon-text-btn" onClick={redo} disabled={!future.length}>Redo</button>
          </span>
        </div>
        <div className="canvas-layer-actions">
          <button type="button" onClick={() => moveSelected('back')} disabled={!selectedElement}>Back</button>
          <button type="button" onClick={() => moveSelected('backward')} disabled={!selectedElement}>Backward</button>
          <button type="button" onClick={() => moveSelected('forward')} disabled={!selectedElement}>Forward</button>
          <button type="button" onClick={() => moveSelected('front')} disabled={!selectedElement}>Front</button>
          <button type="button" onClick={clearCurrentSurface} disabled={!currentElements.length}>Clear surface</button>
        </div>
        <div className="canvas-layer-list">
          {currentElements.slice().reverse().map((element) => (
            <button key={element.id} type="button" className={selectedId === element.id ? 'active' : ''} onClick={() => setSelectedId(element.id)}>
              <span>{elementLabel(element)}</span>
              <span>{element.visible === false ? <EyeOff size={13} onClick={(event) => { event.stopPropagation(); toggleVisibility(element.id); }} /> : <Eye size={13} onClick={(event) => { event.stopPropagation(); toggleVisibility(element.id); }} />}</span>
            </button>
          ))}
          {!currentElements.length && <div className="canvas-layer-empty">No layers on this surface</div>}
        </div>
      </div>

      {selectedElement && (
        <div className="studio-subpanel canvas-selected-panel">
          <div className="option-label">
            <span>{elementLabel(selectedElement)} ({formatCurrency(elementPrice(selectedElement))})</span>
            <span className="studio-mini-actions">
              <button type="button" className="icon-text-btn" onClick={duplicateSelected}><Copy size={13} /> Duplicate</button>
              <button type="button" className="icon-text-btn" onClick={deleteSelected}><Trash2 size={13} /> Delete</button>
            </span>
          </div>
          {selectedElement.kind === 'text' && (
            <input
              className="studio-input"
              maxLength={48}
              value={selectedElement.text || ''}
              onChange={(event) => updateElement(selectedElement.id, { text: event.target.value })}
            />
          )}
          {selectedElement.kind !== 'image' && (
            <label className="studio-color-picker">
              <span>Colour</span>
              <input type="color" value={selectedElement.color} onChange={(event) => updateElement(selectedElement.id, { color: event.target.value })} />
            </label>
          )}
          {(['width', 'height', 'rotation'] as const).map((field) => (
            <div className="option-group" key={field}>
              <div className="option-label">
                <span>{field === 'rotation' ? 'Rotation' : field}</span>
                <span className="option-value">{field === 'rotation' ? `${Math.round(selectedElement.rotation)} deg` : selectedElement[field].toFixed(2)}</span>
              </div>
              <div className="layers-slider">
                <input
                  type="range"
                  min={field === 'rotation' ? -180 : 0.05}
                  max={field === 'rotation' ? 180 : 0.8}
                  step={field === 'rotation' ? 1 : 0.01}
                  value={selectedElement[field]}
                  onChange={(event) => updateElement(selectedElement.id, { [field]: Number(event.target.value) })}
                />
                <span className="layers-val">{field === 'rotation' ? 'deg' : '%'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
