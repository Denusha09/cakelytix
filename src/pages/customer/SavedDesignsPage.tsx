import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cake, Eye, Palette, Pencil, ShoppingCart, Trash2 } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { EmptyState, ErrorBanner, LoadingState, Panel } from '../../components/ui/SystemUi';
import CakePreviewModal from '../../components/studio/CakePreviewModal';
import { formatCurrency } from '../../config/business';
import { api } from '../../lib/api';
import { calculatePriceBreakdown } from '../../lib/cakePricing';
import { migrateLegacyDesignToV2, type CakeDesignVersion } from '../../types/cakeDesign';
import { ProtectedImage } from '../../components/common/ProtectedImage';

type SavedDesignItem = {
  id: number;
  name: string;
  specification: CakeDesignVersion;
  estimated_price: number;
  created_at: string;
  is_ordered: boolean;
  preview_image_url?: string;
  preview_thumbnail_url?: string;
  preview_status?: 'not_generated' | 'generating' | 'ready' | 'outdated' | 'failed';
  preview_prompt?: string;
  design_hash?: string;
};

export default function SavedDesignsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<SavedDesignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedModalDesign, setSelectedModalDesign] = useState<SavedDesignItem | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const remove = async (design: SavedDesignItem) => {
    if (design.is_ordered || !confirm(`Delete “${design.name}” from your saved designs?`)) return;
    setError('');
    try {
      await api(`/designs/${design.id}`, { method: 'DELETE' });
      setItems((current) => current.filter((item) => item.id !== design.id));
      if (selectedModalDesign?.id === design.id) {
        setSelectedModalDesign(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete design');
    }
  };

  const handleAddToCart = async (designId: number) => {
    try {
      setError('');
      await api('/cart', {
        method: 'POST',
        body: JSON.stringify({ designId }),
      });
      navigate('/customer/cart');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add design to cart');
    }
  };

  const handleRegenerate = async (targetDesign: SavedDesignItem) => {
    setIsGenerating(true);
    try {
      const res = await api<{
        success: boolean;
        previewImageUrl: string;
        previewThumbnailUrl?: string;
        previewPrompt: string;
        previewStatus: 'ready' | 'outdated' | 'failed';
        designHash: string;
      }>(`/designs/${targetDesign.id}/generate-preview`, { method: 'POST' });

      const updatedFields = {
        preview_image_url: res.previewImageUrl,
        preview_thumbnail_url: res.previewThumbnailUrl || res.previewImageUrl,
        preview_status: res.previewStatus,
        preview_prompt: res.previewPrompt,
        design_hash: res.designHash,
      };

      setItems((prev) =>
        prev.map((item) => (item.id === targetDesign.id ? { ...item, ...updatedFields } : item))
      );
      if (selectedModalDesign && selectedModalDesign.id === targetDesign.id) {
        setSelectedModalDesign((prev) => (prev ? { ...prev, ...updatedFields } : null));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate 2D preview');
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    api<SavedDesignItem[]>('/designs')
      .then(setItems)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Saved designs"
      subtitle="Reopen, refine, and reuse your cake concepts."
      actions={
        <Link className="system-button" to="/customer/design-studio">
          <Palette size={16} /> New design
        </Link>
      }
    >
      {error && <ErrorBanner message={error} />}
      <Panel title="Design library" description={`${items.length} saved design${items.length === 1 ? '' : 's'}`}>
        {loading ? (
          <LoadingState />
        ) : items.length ? (
          <div className="design-card-grid">
            {items.map((design, index) => {
              const designV2 = migrateLegacyDesignToV2(design.specification, design.name);
              const firstTier = designV2.tiers[0];
              const tierCount = designV2.tiers.length;
              const priceBreakdown = calculatePriceBreakdown(designV2);
              const hasPending = priceBreakdown.hasPendingPricing;

              return (
                <article className="design-card" key={`saved-design-${design.id}-${index}`}>
                  <div
                    className="design-card-visual"
                    style={{
                      height: '160px',
                      background: '#f8f4f1',
                      overflow: 'hidden',
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {design.preview_thumbnail_url || design.preview_image_url ? (
                      <ProtectedImage
                        src={design.preview_thumbnail_url || design.preview_image_url}
                        alt={design.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        fallback={<Cake size={44} color="#c8553d" />}
                      />
                    ) : (
                      <Cake size={44} color="#c8553d" />
                    )}
                    {design.preview_status === 'outdated' && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '8px',
                          right: '8px',
                          background: '#f59e0b',
                          color: '#fff',
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
                        }}
                      >
                        2D Outdated
                      </span>
                    )}
                    {design.preview_status === 'ready' && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '8px',
                          right: '8px',
                          background: '#10b981',
                          color: '#fff',
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
                        }}
                      >
                        2D Ready
                      </span>
                    )}
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <span style={{ fontSize: '11px', color: 'var(--portal-muted)' }}>
                        Saved {new Date(design.created_at).toLocaleDateString()}
                      </span>
                      <span
                        className={`system-badge ${design.is_ordered ? 'badge-completed' : hasPending ? 'badge-warning' : 'badge-neutral'}`}
                        style={{ fontSize: '11px' }}
                      >
                        {design.is_ordered ? 'Ordered' : hasPending ? 'Pending Review' : 'Draft Concept'}
                      </span>
                    </div>
                    <h3>{design.name}</h3>
                    <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#666' }}>
                      {tierCount} Tier{tierCount > 1 ? 's' : ''} ({firstTier?.shape || 'round'}) · {firstTier?.spongeFlavorId || 'Vanilla'} Sponge · {designV2.weightKg} kg
                    </p>
                    <strong style={{ fontSize: '17px', color: 'var(--portal-accent)', display: 'block', marginBottom: '12px' }}>
                      {formatCurrency(Number(design.estimated_price))}
                    </strong>
                    <div className="design-card-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      <Link className="system-button" to={`/customer/design-studio?design=${design.id}`}>
                        <Pencil size={14} /> {design.is_ordered ? 'Reuse design' : 'Edit in 3D'}
                      </Link>
                      <button
                        type="button"
                        className="system-button secondary"
                        onClick={() => setSelectedModalDesign(design)}
                        title="View 2D / 3D realistic preview and prompt"
                      >
                        <Eye size={14} /> 2D Preview
                      </button>
                      <button
                        type="button"
                        className="system-button secondary"
                        onClick={() => handleAddToCart(design.id)}
                        disabled={design.is_ordered || hasPending}
                        title={hasPending ? 'Pending bakery price approval' : design.is_ordered ? 'Already ordered' : 'Add to cart'}
                      >
                        <ShoppingCart size={14} /> Order
                      </button>
                      <button
                        type="button"
                        className="system-button ghost danger"
                        onClick={() => remove(design)}
                        disabled={design.is_ordered}
                        title={design.is_ordered ? 'Ordered designs are preserved with order history' : 'Delete design'}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState title="No saved designs" description="Save a design from Design Studio to reuse it later." />
        )}
      </Panel>

      {selectedModalDesign && (
        <CakePreviewModal
          design={migrateLegacyDesignToV2(selectedModalDesign.specification, selectedModalDesign.name)}
          designId={selectedModalDesign.id}
          previewImageUrl={selectedModalDesign.preview_image_url || null}
          previewStatus={selectedModalDesign.preview_status || 'not_generated'}
          isGenerating={isGenerating}
          promptText={selectedModalDesign.preview_prompt || null}
          designHash={selectedModalDesign.design_hash || null}
          onGeneratePreview={() => handleRegenerate(selectedModalDesign)}
          onClose={() => setSelectedModalDesign(null)}
        />
      )}
    </AppShell>
  );
}
