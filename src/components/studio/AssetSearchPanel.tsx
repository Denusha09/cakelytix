import { useState, useEffect, useId, useMemo } from 'react';
import {
  Box,
  Cake,
  Check,
  Eye,
  FileCode2,
  FolderTree,
  HardDrive,
  Layers,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { DesignAsset } from '../../lib/designAssets';
import { fetchDesignAssets, formatAssetPrice } from '../../lib/designAssets';
import AssetPreviewModal from './AssetPreviewModal';

interface AssetSearchPanelProps {
  onApplyTemplate: (asset: DesignAsset) => void;
  onAddDecoration: (asset: DesignAsset) => void;
  currentTemplateId?: string;
  initialType?: 'all' | 'cake' | 'decoration';
  className?: string;
  onClose?: () => void;
}

export default function AssetSearchPanel({
  onApplyTemplate,
  onAddDecoration,
  currentTemplateId,
  initialType = 'all',
  className = '',
  onClose,
}: AssetSearchPanelProps) {
  const searchInputId = useId();
  const categorySelectId = useId();
  const [typeTab, setTypeTab] = useState<'all' | 'cake' | 'decoration'>(initialType);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [assets, setAssets] = useState<DesignAsset[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<DesignAsset | null>(null);

  const loadAssets = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDesignAssets();
      setAssets(res.assets);
      if (res.categories && res.categories.length > 0) {
        setCategories(res.categories);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load 3D assets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAssets();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const visibleAssets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      const matchesType = typeTab === 'all' || asset.type === typeTab;
      const matchesCategory = selectedCategory === 'all' || asset.category === selectedCategory;
      const haystack = [
        asset.name,
        asset.category,
        ...(asset.keywords || []),
        ...(asset.colors || []),
      ].join(' ').toLowerCase();
      return matchesType && matchesCategory && (!query || haystack.includes(query));
    });
  }, [assets, searchQuery, selectedCategory, typeTab]);

  const handleApplyAction = (asset: DesignAsset) => {
    if (asset.type === 'cake') {
      onApplyTemplate(asset);
    } else {
      onAddDecoration(asset);
    }
  };

  return (
    <div className={`asset-search-panel glass-card ${className}`}>
      {/* Panel Header */}
      <div className="asset-search-header">
        <div className="asset-search-heading-row">
          <div className="asset-search-title">
            <span className="studio-panel-eyebrow">Interactive 3D Catalogue</span>
            <h3>Searchable 3D Asset Library</h3>
          </div>
          {onClose && (
            <button
              type="button"
              className="asset-search-close-btn icon-text-btn"
              onClick={onClose}
              aria-label="Close library"
            >
              <X size={16} />
              <span>Close</span>
            </button>
          )}
        </div>
        <p className="asset-search-subtitle">
          Explore curated customer-ready cake templates and handcrafted 3D decorations.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="asset-filter-toolbar">
        {/* Type Tabs */}
        <div className="asset-type-tabs" role="tablist" aria-label="Asset type filters">
          <button
            type="button"
            role="tab"
            aria-selected={typeTab === 'all'}
            className={`asset-tab-btn ${typeTab === 'all' ? 'active' : ''}`}
            onClick={() => setTypeTab('all')}
          >
            <Layers size={14} />
            <span>All Assets</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={typeTab === 'cake'}
            className={`asset-tab-btn ${typeTab === 'cake' ? 'active' : ''}`}
            onClick={() => setTypeTab('cake')}
          >
            <Cake size={14} />
            <span>Cake Templates</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={typeTab === 'decoration'}
            className={`asset-tab-btn ${typeTab === 'decoration' ? 'active' : ''}`}
            onClick={() => setTypeTab('decoration')}
          >
            <Sparkles size={14} />
            <span>Decorations</span>
          </button>
        </div>

        {/* Search & Category Inputs */}
        <div className="asset-inputs-row">
          <div className="asset-search-input-wrapper">
            <Search size={15} className="asset-search-icon" />
            <input
              id={searchInputId}
              type="text"
              className="asset-search-input"
              placeholder="Search by keyword (e.g. crown, football, rose)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="asset-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="asset-category-wrapper">
            <FolderTree size={14} className="asset-category-icon" />
            <select
              id={categorySelectId}
              className="asset-category-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Counter Row */}
        <div className="asset-counter-bar">
          <span className="asset-count-text">
            Showing <strong>{visibleAssets.length}</strong> of <strong>{assets.length}</strong> approved 3D assets
          </span>
          {(searchQuery || selectedCategory !== 'all' || typeTab !== 'all') && (
            <button
              type="button"
              className="asset-reset-filters-btn"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setTypeTab('all');
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Asset Cards Grid / States */}
      <div className="asset-results-container">
        {loading ? (
          <div className="asset-grid-loading">
            <RotateCw size={24} className="spin-icon" />
            <p>Loading 3D asset catalogue...</p>
          </div>
        ) : error ? (
          <div className="asset-grid-error">
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void loadAssets()}
            >
              Try Again
            </button>
          </div>
        ) : visibleAssets.length === 0 ? (
          <div className="asset-grid-empty">
            <Box size={36} />
            <h4>No 3D assets found</h4>
            <p>Try searching for a different keyword or select "All Categories".</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setTypeTab('all');
              }}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="asset-cards-grid">
            {visibleAssets.map((asset) => {
              const isTemplate = asset.type === 'cake';
              const isCurrentTemplate = isTemplate && currentTemplateId === asset.id;

              return (
                <div
                  key={asset.id}
                  className={`asset-card glass-card ${isCurrentTemplate ? 'is-selected' : ''}`}
                >
                  {/* Card Media Preview */}
                  <div className="asset-card-media" onClick={() => setPreviewAsset(asset)}>
                    {asset.thumbnailPath ? (
                      <img
                        src={asset.thumbnailPath}
                        alt={asset.name}
                        className="asset-card-img"
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="asset-card-fallback-art">
                        {isTemplate ? <Cake size={38} /> : <Sparkles size={34} />}
                      </div>
                    )}
                    <button
                      type="button"
                      className="asset-quick-preview-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewAsset(asset);
                      }}
                      title="Inspect 3D model"
                    >
                      <Eye size={13} />
                      <span>Preview 3D</span>
                    </button>
                  </div>

                  {/* Card Content */}
                  <div className="asset-card-details">
                    <div className="asset-card-badges">
                      <span className={`asset-badge asset-badge-${asset.type}`}>
                        {isTemplate ? 'Cake Template' : 'Decoration'}
                      </span>
                      <span className="asset-badge asset-badge-category">
                        {asset.category}
                      </span>
                    </div>

                    <h4 className="asset-card-name" title={asset.name}>
                      {asset.name}
                    </h4>

                    <div className="asset-card-meta-line">
                      <span className="asset-meta-item" title="Model file size">
                        <HardDrive size={11} />
                        {asset.formattedSize || 'Clean poly'}
                      </span>
                      <span className="asset-meta-item" title={`License: ${asset.license.name}`}>
                        <FileCode2 size={11} />
                        {asset.license.name}
                      </span>
                    </div>

                    <div className="asset-card-pricing-row">
                      <span className="asset-price-tag">
                        {formatAssetPrice(asset.price)}
                      </span>
                    </div>

                    {/* Action Button */}
                    <div className="asset-card-actions">
                      <button
                        type="button"
                        className={`btn ${isTemplate ? 'btn-secondary' : 'btn-primary'} asset-card-action-btn ${isCurrentTemplate ? 'active' : ''}`}
                        onClick={() => handleApplyAction(asset)}
                      >
                        {isTemplate ? (
                          isCurrentTemplate ? (
                            <>
                              <Check size={14} />
                              Active Template
                            </>
                          ) : (
                            <>
                              <Cake size={14} />
                              Apply Template
                            </>
                          )
                        ) : (
                          <>
                            <Plus size={14} />
                            Add to Cake
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3D Preview Modal */}
      {previewAsset && (
        <AssetPreviewModal
          asset={previewAsset}
          onClose={() => setPreviewAsset(null)}
          onApply={handleApplyAction}
          isApplied={previewAsset.type === 'cake' && currentTemplateId === previewAsset.id}
        />
      )}
    </div>
  );
}
