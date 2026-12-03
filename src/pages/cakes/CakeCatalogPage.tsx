import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Cake, RefreshCw, Search, ShoppingBag, Sparkles, X } from 'lucide-react';
import PublicPageLayout from '../../components/public/PublicPageLayout';
import SectionHeading from '../../components/public/SectionHeading';
import CakeCard from '../../components/public/CakeCard';
import CakeImage from '../../components/common/CakeImage';
import Toast from '../../components/layout/Toast';
import { formatCurrency } from '../../config/business';
import { api, getSession } from '../../lib/api';
import type { CakeDesign, OccasionType } from '../../types/cakeDesign';
import { DEFAULT_DESIGN, migrateLegacyDesignToV2 } from '../../types/cakeDesign';
import type { CakeListing } from '../../components/landing/landingData';

function buildDesign(listing: CakeListing): CakeDesign {
  return { ...DEFAULT_DESIGN, ...listing.preset, occasion: listing.occasion, isRotating: true };
}

export default function CakeCatalogPage() {
  const navigate = useNavigate();
  const session = getSession();
  const isCustomer = session?.user.role === 'customer';
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [occasion, setOccasion] = useState<'all' | OccasionType>('all');
  const [selectedCake, setSelectedCake] = useState<CakeListing | null>(null);
  const [addingId, setAddingId] = useState<string | number | null>(null);

  const [cakes, setCakes] = useState<CakeListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCakes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<CakeListing[]>('/cakes');
      setCakes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cake catalogue. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api<CakeListing[]>('/cakes')
      .then((data) => {
        if (active) {
          setCakes(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load cake catalogue. Please check your connection.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleCakes = useMemo(() => cakes.filter((cakeItem) => {
    const matchesOccasion = occasion === 'all' || cakeItem.occasion === occasion;
    const flavor = buildDesign(cakeItem).frostingFlavor || '';
    const haystack = `${cakeItem.name} ${cakeItem.description || ''} ${cakeItem.tag || ''} ${flavor}`.toLowerCase();
    return matchesOccasion && haystack.includes(search.toLowerCase());
  }), [cakes, occasion, search]);

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3500);
  };

  const occasions: { id: 'all' | OccasionType; label: string }[] = [
    { id: 'all', label: 'All Celebrations' },
    { id: 'birthday', label: 'Birthday' },
    { id: 'wedding', label: 'Wedding' },
    { id: 'anniversary', label: 'Anniversary' },
    { id: 'corporate', label: 'Corporate' },
    { id: 'baby-shower', label: 'Baby Shower' },
    { id: 'graduation', label: 'Graduation' },
  ];

  const studioPath = isCustomer ? '/customer/design-studio' : '/studio';

  const addReadyCake = async (listing: CakeListing) => {
    if (!session) {
      notify('Please sign in or register before ordering a cake.');
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      notify('Only customer accounts can order cakes from the catalog.');
      return;
    }
    setAddingId(listing.id);
    try {
      const designSpec = buildDesign(listing);
      const design = await api<{ id: number }>('/designs', {
        method: 'POST',
        body: JSON.stringify({
          name: listing.name,
          specification: migrateLegacyDesignToV2(designSpec, listing.name),
          estimatedPrice: listing.price,
        }),
      });
      await api('/cart', { method: 'POST', body: JSON.stringify({ designId: design.id }) });
      notify(`${listing.name} added to your cart.`);
      navigate('/customer/cart');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add this cake to cart.');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <PublicPageLayout className="cake-catalog-page">
      {toast && <Toast message={toast} />}

      {/* Catalog Hero */}
      <section className="clx-contact-hero" aria-labelledby="catalog-title">
        <div className="clx-shell">
          <div className="clx-hero-copy" style={{ maxWidth: 840 }}>
            <div className="clx-eyebrow" data-reveal>
              <Sparkles size={14} /> Bakery Collection · {cakes.length} Ready Designs
            </div>
            <h1 id="catalog-title" style={{ fontSize: 'clamp(2.8rem, 5vw, 5.2rem)', margin: '18px 0 20px', lineHeight: 1 }}>
              Celebration cakes,<br />
              <em>ready for your table.</em>
            </h1>
            <p style={{ color: 'var(--clx-muted)', fontSize: '16px', lineHeight: 1.65, maxWidth: 640 }} data-reveal>
              Every design is backed by a verified production brief—matching shape, tier proportions, sponge flavors, and real LKR pricing. Order directly without configuring from scratch, or open any design in the 3D studio.
            </p>
            <div className="clx-hero-actions" data-reveal style={{ marginTop: 28 }}>
              <a href="#catalog" className="clx-button clx-button-primary">
                Browse Collection ({cakes.length}) <ArrowRight size={15} />
              </a>
              <Link to={studioPath} className="clx-button clx-button-ghost">
                Start Blank in 3D Studio <Sparkles size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalog Grid & Filters */}
      <section id="catalog" className="clx-cakes" style={{ padding: '80px 0' }}>
        <div className="clx-shell">
          <SectionHeading
            eyebrow="Explore by occasion"
            copy="Search by flavor or filter by celebration type to find the perfect centerpiece."
          >
            Curated designs for<br /><em>every milestone.</em>
          </SectionHeading>

          {/* Filter & Search Bar */}
          <div className="clx-filter-bar" data-reveal>
            <div className="clx-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search flavors, tags, occasions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search celebration cakes"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  style={{ border: 0, background: 'transparent', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="clx-filter-pills" role="tablist" aria-label="Filter cakes by occasion">
              {occasions.map((occ) => {
                const isActive = occasion === occ.id;
                return (
                  <button
                    key={occ.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`clx-filter-pill${isActive ? ' is-active' : ''}`}
                    onClick={() => setOccasion(occ.id)}
                  >
                    {occ.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Content States */}
          {loading ? (
            <div className="clx-loading-grid" aria-label="Loading cakes" style={{ minHeight: 300 }}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  style={{
                    height: 380,
                    borderRadius: 16,
                    background: 'rgba(255, 255, 255, 0.03)',
                    animation: 'pulse 1.5s infinite ease-in-out',
                  }}
                />
              ))}
            </div>
          ) : error ? (
            <div className="clx-state" data-reveal style={{ textAlign: 'center', padding: '60px 20px' }}>
              <Cake size={44} style={{ opacity: 0.5, marginBottom: 16 }} />
              <h3>Unable to load cakes</h3>
              <p style={{ color: 'var(--clx-muted)', maxWidth: 440, margin: '8px auto 20px' }}>{error}</p>
              <button
                type="button"
                className="clx-button clx-button-primary"
                onClick={loadCakes}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <RefreshCw size={15} /> Try Again
              </button>
            </div>
          ) : visibleCakes.length === 0 ? (
            <div className="clx-state" data-reveal style={{ textAlign: 'center', padding: '60px 20px' }}>
              <Cake size={44} style={{ opacity: 0.5, marginBottom: 16 }} />
              <h3>No cakes match your criteria</h3>
              <p style={{ color: 'var(--clx-muted)', maxWidth: 440, margin: '8px auto 20px' }}>
                Try adjusting your search terms or clearing the occasion filter.
              </p>
              <button
                type="button"
                className="clx-button clx-button-ghost"
                onClick={() => {
                  setSearch('');
                  setOccasion('all');
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="clx-cake-grid" data-stagger>
              {visibleCakes.map((cakeItem, index) => (
                <CakeCard
                  key={cakeItem.id}
                  cake={cakeItem}
                  index={index}
                  addingId={addingId}
                  onAdd={addReadyCake}
                  onSelect={(c) => setSelectedCake(c)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Cake Detail Modal */}
      {selectedCake && (
        <div
          className="clx-modal-backdrop"
          onClick={() => setSelectedCake(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedCake.name} details`}
        >
          <div className="clx-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="clx-modal-close"
              onClick={() => setSelectedCake(null)}
              aria-label="Close cake details"
            >
              <X size={18} />
            </button>
            <div className="clx-modal-image">
              <CakeImage
                cake={selectedCake}
                src={selectedCake.image_url ?? selectedCake.imageUrl ?? selectedCake.image}
                alt={selectedCake.name}
                updatedAt={selectedCake.updated_at ?? selectedCake.updatedAt}
              />
            </div>
            <div className="clx-modal-body">
              <span className="clx-eyebrow">{selectedCake.occasion.replace('-', ' ')}</span>
              <h2>{selectedCake.name}</h2>
              <p>{selectedCake.description}</p>
              <div className="clx-modal-specs">
                <div>
                  <span>Price</span>
                  <strong>{formatCurrency(selectedCake.price)}</strong>
                </div>
                <div>
                  <span>Serves</span>
                  <strong>{selectedCake.serves}</strong>
                </div>
                <div>
                  <span>Tiers</span>
                  <strong>{buildDesign(selectedCake).tiers} Tier(s)</strong>
                </div>
              </div>
              <div className="clx-modal-actions" style={{ display: 'flex', gap: 12 }}>
                <button
                  type="button"
                  className="clx-button clx-button-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    addReadyCake(selectedCake);
                    setSelectedCake(null);
                  }}
                  disabled={addingId === selectedCake.id}
                >
                  {addingId === selectedCake.id ? 'Adding...' : 'Order this cake'} <ShoppingBag size={15} />
                </button>
                <Link
                  to={studioPath}
                  className="clx-button clx-button-ghost"
                  style={{ flex: 1 }}
                  state={{ presetDesign: buildDesign(selectedCake), presetName: selectedCake.name }}
                >
                  Customize in 3D <Sparkles size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </PublicPageLayout>
  );
}
