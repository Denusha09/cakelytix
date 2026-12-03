import { useState, useEffect } from 'react';
import { Sparkles, Eye, X, ArrowRight, UserCheck, Award } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import CakeImage from '../common/CakeImage';

export interface GalleryCakeItem {
  id: number;
  sourceType: 'customer_design' | 'admin_design';
  source_type?: 'customer_design' | 'admin_design';
  title: string;
  category: string;
  occasion: string;
  description: string;
  short_description?: string;
  imageUrl: string;
  image_url?: string;
  thumbnailUrl?: string;
  thumbnail_url?: string;
  designId?: number | null;
  featured?: boolean;
  publishedAt?: string;
  attribution: 'Customer Creation' | 'Cakelytix Design';
}

export default function CakeInspirationGallery({ studioPath }: { studioPath: string }) {
  const [items, setItems] = useState<GalleryCakeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<GalleryCakeItem | null>(null);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    let isMounted = true;
    api<GalleryCakeItem[]>('/gallery/cakes')
      .then((data) => {
        if (isMounted) {
          setItems(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (isMounted) setItems([]);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const occasions = [
    { id: 'all', label: 'All Inspirations' },
    { id: 'birthday', label: 'Birthday' },
    { id: 'wedding', label: 'Wedding' },
    { id: 'anniversary', label: 'Anniversary' },
    { id: 'celebration', label: 'Celebration' },
    { id: 'corporate', label: 'Corporate' },
  ];

  const filteredItems = items.filter((item) => {
    if (filter === 'all') return true;
    return item.occasion?.toLowerCase() === filter.toLowerCase();
  });

  // If there are no published gallery items yet and loading is finished, render a gentle invite
  if (!loading && items.length === 0) {
    return (
      <section className="clx-gallery-section" style={{ padding: '80px 0', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
        <div className="clx-shell" style={{ textAlign: 'center' }}>
          <div className="clx-section-title" data-reveal>
            <span><Sparkles size={13} style={{ marginRight: 6, display: 'inline-block' }} /> Cake Inspiration Gallery</span>
            <h2>Created by customers, <em>curated by Cakelytix.</em></h2>
            <p>Every cake starts with an idea in our 3D Studio. Be the first to publish your custom design to our public gallery.</p>
          </div>
          <div style={{ marginTop: 28 }}>
            <Link to={studioPath} className="clx-button clx-button-primary">
              Design Your Cake & Submit to Gallery <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="clx-gallery-section" style={{ padding: '90px 0', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
      <div className="clx-shell">
        <div className="clx-section-title" data-reveal>
          <span><Sparkles size={13} style={{ marginRight: 6, display: 'inline-block' }} /> Cake Inspiration Gallery</span>
          <h2>Real custom cakes, <em>infinite inspiration.</em></h2>
          <p>
            Explore verified 2D AI design previews generated directly from customer 3D models and curated bakery masterpieces.
          </p>
        </div>

        {/* Occasion Filter Pills */}
        <div className="clx-filter-bar" data-reveal style={{ justifyContent: 'center', marginBottom: 40 }}>
          <div className="clx-filter-pills" role="tablist">
            {occasions.map((occ) => (
              <button
                key={occ.id}
                type="button"
                role="tab"
                aria-selected={filter === occ.id}
                className={`clx-filter-pill${filter === occ.id ? ' is-active' : ''}`}
                onClick={() => setFilter(occ.id)}
              >
                {occ.label}
              </button>
            ))}
          </div>
        </div>

        {/* Gallery Grid */}
        {loading ? (
          <div className="clx-loading-grid" style={{ minHeight: 280 }}>
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                style={{
                  height: 320,
                  borderRadius: 16,
                  background: 'rgba(255, 255, 255, 0.03)',
                  animation: 'pulse 1.5s infinite ease-in-out',
                }}
              />
            ))}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 24,
            }}
            data-stagger
          >
            {filteredItems.map((item) => {
              const isCustomer = item.sourceType === 'customer_design' || item.source_type === 'customer_design';
              return (
                <article
                  key={item.id}
                  className="clx-gallery-card"
                  style={{
                    background: 'var(--clx-card-bg, #16121f)',
                    borderRadius: 16,
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform 0.25s ease, border-color 0.25s ease',
                    position: 'relative',
                  }}
                >
                  <div
                    style={{
                      height: 240,
                      position: 'relative',
                      overflow: 'hidden',
                      cursor: 'pointer',
                    }}
                    onClick={() => setSelectedItem(item)}
                  >
                    <CakeImage
                      src={item.imageUrl || item.image_url}
                      alt={item.title}
                      loading="lazy"
                    />

                    {/* Attribution Badge */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 12,
                        left: 12,
                        zIndex: 2,
                        background: isCustomer ? 'rgba(168, 85, 247, 0.85)' : 'rgba(217, 119, 6, 0.85)',
                        backdropFilter: 'blur(8px)',
                        color: '#fff',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '4px 10px',
                        borderRadius: 20,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {isCustomer ? <UserCheck size={12} /> : <Award size={12} />}
                      {item.attribution}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      style={{
                        position: 'absolute',
                        bottom: 12,
                        right: 12,
                        zIndex: 2,
                        background: 'rgba(0, 0, 0, 0.65)',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        color: '#fff',
                        borderRadius: 24,
                        padding: '6px 12px',
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        backdropFilter: 'blur(6px)',
                      }}
                      aria-label={`View ${item.title}`}
                    >
                      <Eye size={13} /> View Design
                    </button>
                  </div>

                  <div style={{ padding: '18px 20px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--clx-primary, #d4a03a)',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        marginBottom: 4,
                      }}
                    >
                      {item.occasion?.replace('-', ' ') || 'Celebration'}
                    </span>
                    <h3 style={{ fontSize: '1.15rem', margin: '0 0 8px', fontWeight: 600 }}>{item.title}</h3>
                    {item.description && (
                      <p
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--clx-muted, #94a3b8)',
                          lineHeight: 1.5,
                          margin: 0,
                          flex: 1,
                        }}
                      >
                        {item.description}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Action Row */}
        <div style={{ textAlign: 'center', marginTop: 48 }} data-reveal>
          <Link to={studioPath} className="clx-button clx-button-primary">
            Launch 3D Studio & Design Your Cake <ArrowRight size={15} />
          </Link>
        </div>

        {/* Modal Lightbox */}
        {selectedItem && (
          <div
            className="clx-modal-backdrop"
            onClick={() => setSelectedItem(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedItem.title} preview`}
          >
            <div className="clx-modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
              <button
                type="button"
                className="clx-modal-close"
                onClick={() => setSelectedItem(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
              <div className="clx-modal-image" style={{ maxHeight: 380 }}>
                <CakeImage
                  src={selectedItem.imageUrl || selectedItem.image_url}
                  alt={selectedItem.title}
                />
              </div>
              <div className="clx-modal-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span
                    style={{
                      background: selectedItem.sourceType === 'customer_design' ? 'rgba(168, 85, 247, 0.2)' : 'rgba(217, 119, 6, 0.2)',
                      color: selectedItem.sourceType === 'customer_design' ? '#c084fc' : '#fbbf24',
                      padding: '4px 10px',
                      borderRadius: 12,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}
                  >
                    {selectedItem.attribution}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--clx-muted)' }}>
                    Occasion: {selectedItem.occasion}
                  </span>
                </div>
                <h2>{selectedItem.title}</h2>
                {selectedItem.description && (
                  <p style={{ color: 'var(--clx-muted)', fontSize: '0.95rem', lineHeight: 1.6 }}>
                    {selectedItem.description}
                  </p>
                )}
                <div className="clx-modal-actions" style={{ marginTop: 24 }}>
                  <Link
                    to={studioPath}
                    className="clx-button clx-button-primary"
                    style={{ width: '100%', textAlign: 'center' }}
                  >
                    Design a Cake Like This in 3D Studio <Sparkles size={15} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
