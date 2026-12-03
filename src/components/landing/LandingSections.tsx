import { useState, useMemo, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Cake,
  Check,
  Layers3,
  Minus,
  Plus,
  Rotate3D,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import HeroCakeCanvas from './HeroCakeCanvas';
import { MagneticLink } from './LandingInteractions';
import { BUSINESS, formatCurrency } from '../../config/business';
import { capabilities, templates, trustPoints, type CakeListing } from './landingData';
import type { CakeDesignVersion, OccasionType } from '../../types/cakeDesign';
import HowItWorksTimeline from '../public/HowItWorksTimeline';
import CakeCard from '../public/CakeCard';
import CakeImage from '../common/CakeImage';

export type SavedDesign = { id: number; name: string; specification: CakeDesignVersion; estimated_price: number; is_ordered: boolean };
export type SavedSummary = { size: string; tiers: number; shape: string; sponge: string; filling: string; frosting: string };

const cakeImage = '/assets/cakelytix_hero_cake.png';

function SectionTitle({ eyebrow, children, copy, light = false }: { eyebrow: string; children: ReactNode; copy?: string; light?: boolean }) {
  return (
    <div className={`clx-section-title${light ? ' is-light' : ''}`} data-reveal>
      <span>
        {light && <Sparkles size={13} style={{ marginRight: 6, display: 'inline-block', verticalAlign: '-1px' }} />}
        {eyebrow}
      </span>
      <h2>{children}</h2>
      {copy && <p>{copy}</p>}
    </div>
  );
}

export function LandingHero({ studioPath }: { studioPath: string }) {
  return (
    <section id="home" className="clx-hero" aria-labelledby="landing-title">
      <div className="clx-hero-grain" aria-hidden="true" />
      <div className="clx-shell clx-hero-grid">
        <div className="clx-hero-copy">
          <div className="clx-eyebrow" data-hero-item><Sparkles /> Bakery craft, shaped by you</div>
          <h1 id="landing-title" aria-label="Design your dream cake before the bakery begins">
            <span className="clx-line-mask"><span data-hero-line>Design your</span></span>
            <span className="clx-line-mask"><span data-hero-line><em>dream cake</em> before</span></span>
            <span className="clx-line-mask"><span data-hero-line>the bakery begins.</span></span>
          </h1>
          <p data-hero-item>Shape every tier in a connected 2D and 3D studio, see transparent pricing, then order and track the cake you imagined.</p>
          <div className="clx-hero-actions" data-hero-item>
            <MagneticLink to={studioPath} className="clx-button clx-button-primary">Start designing <ArrowRight /></MagneticLink>
            <Link to="/cakes" className="clx-button clx-button-ghost">Explore cakes <ArrowRight size={15} /></Link>
          </div>
          <ul className="clx-hero-proof" data-hero-item aria-label="Platform highlights">
            <li><Check /> Live 3D preview</li><li><Check /> Verified pricing</li><li><Check /> Secure checkout</li>
          </ul>
        </div>
        <div className="clx-hero-stage" data-cursor="view">
          <div className="clx-orbit-line" aria-hidden="true" />
          <div className="clx-live-pill"><i /> Live 3D</div>
          <HeroCakeCanvas studioPath={studioPath} />
          <div className="clx-float-note clx-note-one"><small>Built in real time</small><strong>2D + 3D synced</strong></div>
          <div className="clx-float-note clx-note-two"><Rotate3D /><span>Drag to rotate</span></div>
        </div>
      </div>
      <a className="clx-scroll-cue" href="#introduction"><span>Scroll to discover</span><ArrowDown /></a>
    </section>
  );
}

export function EditorialIntro({ studioPath }: { studioPath: string }) {
  return (
    <section id="introduction" className="clx-intro">
      <div className="clx-shell">
        <p className="clx-intro-kicker" data-reveal>One connected cake journey</p>
        <div className="clx-intro-statement" data-reveal>
          From a fleeting idea to a <em>bakery-ready design</em>, Cakelytix keeps imagination, customisation, pricing and delivery in the same beautifully clear flow.
        </div>
        <div className="clx-intro-bottom" data-reveal><p>No guesswork between what you picture and what the bakery receives.</p><MagneticLink to={studioPath} className="clx-round-link">Enter the studio <ArrowRight /></MagneticLink></div>
      </div>
    </section>
  );
}

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="clx-workflow clx-dark">
      <div className="clx-shell">
        <SectionTitle
          eyebrow="How it works"
          light
          copy="Five considered steps from prompt and customisation to kitchen craft and live GPS delivery."
        >
          Five considered steps.<br /><em>One remarkable cake.</em>
        </SectionTitle>
        <HowItWorksTimeline />
      </div>
    </section>
  );
}

export function StudioShowcase({ studioPath }: { studioPath: string }) {
  return (
    <section className="clx-studio">
      <div className="clx-shell">
        <SectionTitle eyebrow="The connected studio" copy="Every meaningful choice belongs to one design specification, so the surface editor, 3D preview, price and bakery brief speak the same language.">See the design taking shape<br />while you make it yours.</SectionTitle>
        <div className="clx-studio-board" data-reveal data-cursor="explore">
          <div className="clx-studio-toolbar"><span><i /><i /><i /></span><strong>Cakelytix Design Studio</strong><small>Saved</small></div>
          <div className="clx-studio-sidebar">
            <small>Build your cake</small><h3>Ivory celebration</h3>
            <div className="clx-studio-control"><span>Tiers</span><div aria-hidden="true"><i><Minus /></i><b>3</b><i><Plus /></i></div></div>
            <div className="clx-studio-control"><span>Shape</span><div className="clx-shape-options" aria-hidden="true"><i /><i /><i /></div></div>
            <div className="clx-studio-control"><span>Frosting</span><div className="clx-swatches" aria-hidden="true"><i /><i /><i /><i /></div></div>
            <div className="clx-studio-control"><span>Surface message</span><strong>Celebrate beautifully</strong></div>
          </div>
          <div className="clx-studio-canvas"><div className="clx-cake-silhouette" aria-hidden="true"><i /><i /><i /></div><span><Rotate3D /> Interactive 3D rotation</span></div>
          <aside className="clx-studio-summary"><small>Design summary</small><h3>Your cake</h3><dl><div><dt>Structure</dt><dd>3 tiers</dd></div><div><dt>Finish</dt><dd>Vanilla silk</dd></div><div><dt>Filling</dt><dd>Strawberry</dd></div></dl><strong>Price updates in real time</strong><Link to={studioPath}>Open the real studio <ArrowRight /></Link></aside>
        </div>
        <div className="clx-studio-marquee" aria-hidden="true"><span>Prompt input</span><i /> <span>2D surface</span><i /> <span>Live 3D</span><i /> <span>Verified price</span><i /> <span>Production brief</span></div>
      </div>
    </section>
  );
}

export function CakeTemplateShowcase({ studioPath }: { studioPath: string }) {
  const [showAll, setShowAll] = useState(false);
  const visibleTemplates = showAll ? templates : templates.slice(0, 8);

  return (
    <section className="clx-templates clx-dark">
      <div className="clx-shell">
        <SectionTitle eyebrow="Shaped cake concepts" light copy="Explore our curated catalogue of artisanal sculpted 3D models and supported character shapes, then refine your cake inside the studio.">Ideas with a little<br /><em>more character.</em></SectionTitle>
        <div className="clx-template-list" data-stagger>
          {visibleTemplates.map((template, index) => (
            <article key={template.id} className="clx-template-card">
              <span>{(index + 1).toString().padStart(2, '0')}</span>
              <div
                className={`clx-template-visual shape-${template.id}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'linear-gradient(135deg, rgba(92, 51, 39, 0.9), rgba(30, 20, 35, 0.95))',
                  color: 'var(--clx-coral, #f472b6)',
                  padding: 8,
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                {template.thumbnailUrl ? (
                  <img
                    src={template.thumbnailUrl}
                    alt={template.name}
                    loading="lazy"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      transition: 'transform 0.35s ease',
                    }}
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <>
                    <Cake size={32} strokeWidth={1.5} style={{ opacity: 0.85, marginBottom: 4 }} />
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>
                      {template.name}
                    </span>
                  </>
                )}
              </div>
              <div><small>{template.status}</small><h3>{template.name}</h3><p>{template.copy}</p></div>
              <Link to={`${studioPath}?template=${template.id}`} aria-label={`Design the ${template.name} cake`}><ArrowRight /></Link>
            </article>
          ))}
        </div>
        {templates.length > 8 && (
          <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
            <button
              type="button"
              className="clx-button clx-button-light"
              onClick={() => setShowAll((prev) => !prev)}
              style={{ padding: '0.75rem 1.75rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              {showAll ? 'Show fewer ideas' : `View all cake ideas (${templates.length})`}
              <ArrowRight size={16} style={{ transform: showAll ? 'rotate(-90deg)' : 'rotate(90deg)', transition: 'transform 0.2s ease' }} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export function CapabilitySection() {
  return (
    <section className="clx-capabilities">
      <div className="clx-shell">
        <SectionTitle eyebrow="One platform, end to end" copy="Cakelytix joins creative tools with the practical systems that turn a design into an order.">Technology in service<br />of better cake.</SectionTitle>
        <div className="clx-capability-grid" data-stagger>{capabilities.map((item) => { const Icon = item.icon; return <article key={item.number}><span>{item.number}</span><Icon /><h3>{item.title}</h3><p>{item.copy}</p><i /></article>; })}</div>
      </div>
    </section>
  );
}

export function TrustSection() {
  return (
    <section className="clx-trust">
      <div className="clx-shell clx-trust-layout">
        <div data-reveal><span className="clx-mini-label">Built for confidence</span><h2>Beautiful on the surface.<br /><em>Rigorous underneath.</em></h2><p>No inflated counters or vague promises. Just the real architecture that keeps a custom cake clear from browser to bakery.</p></div>
        <div className="clx-trust-list" data-stagger>{trustPoints.map(([title, copy, Icon]) => <article key={title}><Icon /><div><h3>{title}</h3><p>{copy}</p></div></article>)}</div>
      </div>
    </section>
  );
}

export function CakeCatalogue({
  cakes,
  loading,
  addingId,
  studioPath = '/studio',
  onAdd,
}: {
  cakes: CakeListing[];
  loading: boolean;
  addingId: string | number | null;
  studioPath?: string;
  onAdd: (cake: CakeListing) => void;
}) {
  const [search, setSearch] = useState('');
  const [occasion, setOccasion] = useState<'all' | OccasionType>('all');
  const [selectedCake, setSelectedCake] = useState<CakeListing | null>(null);

  const occasions: { id: 'all' | OccasionType; label: string }[] = [
    { id: 'all', label: 'All Cakes' },
    { id: 'birthday', label: 'Birthday' },
    { id: 'wedding', label: 'Wedding' },
    { id: 'anniversary', label: 'Anniversary' },
    { id: 'corporate', label: 'Corporate' },
    { id: 'baby-shower', label: 'Baby Shower' },
    { id: 'graduation', label: 'Graduation' },
  ];

  const filtered = useMemo(() => {
    return cakes.filter((c) => {
      const matchesOccasion = occasion === 'all' || c.occasion === occasion;
      const matchesSearch = `${c.name} ${c.description} ${c.tag} ${c.occasion}`
        .toLowerCase()
        .includes(search.toLowerCase().trim());
      return matchesOccasion && matchesSearch;
    });
  }, [cakes, occasion, search]);

  return (
    <section id="cakes" className="clx-cakes">
      <div className="clx-shell">
        <SectionTitle
          eyebrow="A place to begin"
          copy="Choose a celebration cake and order directly, or open the 3D studio with its preset to personalize every detail."
        >
          Celebration-ready<br /><em>starting points.</em>
        </SectionTitle>

        {/* Filter & Search Bar */}
        <div className="clx-filter-bar" data-reveal>
          <div className="clx-search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search cakes, flavors, occasions..."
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

        {loading ? (
          <div className="clx-loading-grid" aria-label="Loading cakes">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <i key={n} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="clx-state" data-reveal>
            <Cake size={36} />
            <h3>{cakes.length === 0 ? 'Featured celebratory cakes coming soon' : 'No cakes match your criteria'}</h3>
            <p>
              {cakes.length === 0
                ? 'Our bakery artists are photographing new seasonal collections. You can explore the full cake catalog or design your dream cake in 3D right now.'
                : 'Try clearing your search query or selecting a different celebration occasion.'}
            </p>
            {cakes.length > 0 ? (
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
            ) : (
              <Link to="/cakes" className="clx-button clx-button-ghost">
                Browse catalogue <ArrowRight size={15} />
              </Link>
            )}
          </div>
        ) : (
          <div className="clx-cake-grid" data-stagger>
            {filtered.slice(0, 6).map((cake, index) => (
              <CakeCard
                key={cake.id}
                cake={cake}
                index={index}
                addingId={addingId}
                onAdd={onAdd}
                onSelect={(c) => setSelectedCake(c)}
              />
            ))}
          </div>
        )}

        {/* Bottom Catalog Links */}
        <div
          className="clx-catalog-cta-row"
          data-reveal
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 16,
            marginTop: 48,
          }}
        >
          <Link to="/cakes" className="clx-button clx-button-ghost">
            View full cake catalogue <ArrowRight size={15} />
          </Link>
          <Link to={studioPath} className="clx-button clx-button-primary">
            Build custom cake in 3D <Sparkles size={15} />
          </Link>
        </div>

        {/* Detail Modal */}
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
                    <span>Tag</span>
                    <strong>{selectedCake.tag}</strong>
                  </div>
                </div>
                <div className="clx-modal-actions">
                  <button
                    type="button"
                    className="clx-button clx-button-primary"
                    onClick={() => {
                      onAdd(selectedCake);
                      setSelectedCake(null);
                    }}
                    disabled={addingId === selectedCake.id}
                  >
                    {addingId === selectedCake.id ? 'Adding...' : 'Order this cake'} <ShoppingBag size={15} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function SavedDesignShowcase({ isCustomer, designs, loading, error, addingId, studioPath, summary, onAdd }: { isCustomer: boolean; designs: SavedDesign[]; loading: boolean; error: string | null; addingId: string | number | null; studioPath: string; summary: (spec: CakeDesignVersion) => SavedSummary; onAdd: (design: SavedDesign) => void }) {
  return (
    <section className="clx-saved clx-dark">
      <div className="clx-shell">
        <SectionTitle eyebrow="Saved designs" light copy="Authenticated customers see their actual saved specifications here, including safe legacy and CakeDesignV2 summaries.">Come back to the cake<br />you were creating.</SectionTitle>
        {!isCustomer ? <div className="clx-state" data-reveal><Layers3 /><h3>Your designs live here</h3><p>Sign in with a customer account to reopen, refine or order a saved cake.</p><Link to="/login" className="clx-button clx-button-light">Login to continue <ArrowRight /></Link></div>
          : loading ? <div className="clx-saved-grid" aria-label="Loading saved designs">{[1,2,3].map((n) => <i className="clx-saved-skeleton" key={n} />)}</div>
          : error ? <div className="clx-state is-error" role="alert"><h3>We could not load your designs</h3><p>{error}</p></div>
          : designs.length === 0 ? <div className="clx-state"><Cake /><h3>No saved designs yet</h3><p>Your first finished design will be waiting here when you save it.</p><Link to={studioPath} className="clx-button clx-button-light">Create a design <ArrowRight /></Link></div>
          : <div className="clx-saved-grid" data-stagger>{designs.map((design) => {
              const item = summary(design.specification);
              const previewSrc = (design as { preview_image_url?: string; previewImageUrl?: string }).preview_image_url || (design as { preview_image_url?: string; previewImageUrl?: string }).previewImageUrl;
              return (
                <article key={design.id}>
                  {previewSrc ? (
                    <CakeImage src={previewSrc} alt={`${design.name} saved cake preview`} loading="lazy" />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: 160,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(255,255,255,0.04)',
                        color: 'var(--clx-muted, #94a3b8)',
                        borderRadius: 8,
                      }}
                    >
                      <Cake size={28} strokeWidth={1.5} style={{ opacity: 0.6, marginBottom: 4 }} />
                      <span style={{ fontSize: 11, fontWeight: 500 }}>Custom 3D Specification</span>
                    </div>
                  )}
                  <div>
                    <small>{item.tiers || 'Custom'} tier{item.tiers === 1 ? '' : 's'} · {item.shape}</small>
                    <h3>{design.name}</h3>
                    <dl>
                      <div><dt>Sponge</dt><dd>{item.sponge}</dd></div>
                      <div><dt>Filling</dt><dd>{item.filling}</dd></div>
                      <div><dt>Frosting</dt><dd>{item.frosting}</dd></div>
                      <div><dt>Size</dt><dd>{item.size}</dd></div>
                    </dl>
                    <div className="clx-saved-actions">
                      <Link to={`${studioPath}?design=${design.id}`}>Continue design</Link>
                      <button type="button" onClick={() => onAdd(design)} disabled={addingId === design.id}>
                        {addingId === design.id ? 'Adding...' : 'Add to cart'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}</div>}
      </div>
    </section>
  );
}

export function BrandStorySection() {
  return (
    <section className="clx-story">
      <div className="clx-shell clx-story-grid">
        <div className="clx-story-media" data-reveal><img src={cakeImage} alt="Decorated Cakelytix celebration cake" loading="lazy" data-parallax /><div><span>Customer</span><ArrowRight /><span>Bakery</span><ArrowRight /><span>Delivery</span></div></div>
        <div data-reveal><span className="clx-mini-label">One shared design</span><h2>Everyone sees the cake moving in the same direction.</h2><p>The customer’s choices become a structured production brief for bakery staff, then remain connected to the order and delivery journey.</p><ul><li>Personal design freedom</li><li>Clear production instructions</li><li>Reliable pricing</li><li>Connected fulfilment</li></ul></div>
      </div>
    </section>
  );
}

export function LandingContactCTA({ studioPath }: { studioPath: string }) {
  return (
    <section className="clx-final">
      <div className="clx-final-orbit" aria-hidden="true"><span>Imagine · Design · Preview · Celebrate · </span></div>
      <div className="clx-shell" data-reveal><small>Your celebration, made visible</small><h2>Your next celebration starts<br />with a cake <em>you designed.</em></h2><div><MagneticLink to={studioPath} className="clx-button clx-button-light">Design your cake <ArrowRight /></MagneticLink><Link to="/cakes">Explore the catalogue</Link></div></div>
    </section>
  );
}

export function LandingFooter() {
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  return (
    <footer className="clx-footer">
      <div className="clx-shell">
        <div className="clx-footer-main">
          <Link to="/" className="clx-footer-logo"><Cake /><span>Cakelytix</span></Link>
          <p>Intelligent cake design, ordering and delivery for celebrations made personal.</p>
          <button type="button" onClick={scrollToTop} className="clx-back-top" aria-label="Back to top"><ArrowUp /></button>
        </div>
        <div className="clx-footer-links">
          <div><span>Explore</span><Link to="/cakes">Cakes</Link><Link to="/how-it-works">How it works</Link><Link to="/contact">Contact</Link></div>
          <div><span>Account</span><Link to="/login">Login</Link><Link to="/register">Register</Link><Link to="/delivery-tracking">Track order</Link></div>
          <div><span>Legal</span><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/refund-policy">Refund policy</Link></div>
        </div>
        <div className="clx-footer-bottom"><span>© {new Date().getFullYear()} Cakelytix</span><span>{BUSINESS.deliveryArea}, Sri Lanka</span></div>
      </div>
    </footer>
  );
}
