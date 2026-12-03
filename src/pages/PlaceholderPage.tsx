import {
  ArrowRight,
  BarChart3,
  Cake,
  Headphones,
  Mail,
  Palette,
  ShieldCheck,
  Sparkles,
  Truck,
  WalletCards,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import PublicPageLayout from '../components/public/PublicPageLayout';
import SectionHeading from '../components/public/SectionHeading';
import { BUSINESS } from '../config/business';
import { getSession } from '../lib/api';

const content = {
  Features: [
    {
      i: Palette,
      t: 'Connected 3D & 2D Studio',
      d: 'Build every tier with live synchronized visual preview and automatic bakery specification generation.',
    },
    {
      i: WalletCards,
      t: 'Transparent LKR Pricing',
      d: 'Instant real-time recalculation as diameters, shapes, tiers, finishes, and toppers are configured.',
    },
    {
      i: Truck,
      t: 'Live GPS Route Telemetry',
      d: 'Track the complete order lifecycle from kitchen preparation stages to real-time driver Mapbox GPS streaming.',
    },
    {
      i: BarChart3,
      t: 'Integrated Bakery Operations',
      d: 'Complete operational pipelines linking customer orders, staff preparation checklists, and delivery manifests.',
    },
    {
      i: ShieldCheck,
      t: 'Role-Protected Workspaces',
      d: 'Dedicated operational portals for customers, kitchen staff, delivery partners, and executive administrators.',
    },
    {
      i: Cake,
      t: 'Saved 3D Cake Vault',
      d: 'Save custom cake concepts to your account and reorder or modify anytime for future celebrations.',
    },
  ],
  Pricing: [
    {
      i: Cake,
      t: 'Base Tier Pricing',
      d: 'Clear LKR starting rates based on diameter, serving capacity, and single vs. multi-tier architecture.',
    },
    {
      i: Palette,
      t: 'Flavor & Finish Calibration',
      d: 'Accurate cost accounting for premium fruit purees, chocolate ganaches, gold leaf, and sculpted toppers.',
    },
    {
      i: WalletCards,
      t: 'Zero Hidden Fees',
      d: 'Review certified price breakdowns on the server before checkout with transparent delivery calculations.',
    },
  ],
  Contact: [
    {
      i: Mail,
      t: 'Direct Email Support',
      d: `Reach our customer support team at ${BUSINESS.adminEmail} for quotes and special inquiries.`,
    },
    {
      i: Headphones,
      t: 'Bakery Telephone Hotline',
      d: `Call ${BUSINESS.phone} during operating hours (${BUSINESS.hours}) for urgent delivery questions.`,
    },
    {
      i: Truck,
      t: 'Delivery Coverage Perimeter',
      d: `Temperature-controlled van delivery serving the entire ${BUSINESS.deliveryArea}, Sri Lanka.`,
    },
  ],
};

export default function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const session = getSession();
  const studioPath = session?.user.role === 'customer' ? '/customer/design-studio' : '/studio';
  const items = content[title as keyof typeof content] || content.Features;

  return (
    <PublicPageLayout className="info-page">
      <section className="clx-contact-hero" aria-labelledby="info-title">
        <div className="clx-shell">
          <div className="clx-hero-copy" style={{ maxWidth: 840 }}>
            <div className="clx-eyebrow" data-reveal>
              <Sparkles size={14} /> Cakelytix Platform
            </div>
            <h1 id="info-title" style={{ fontSize: 'clamp(2.8rem, 5vw, 5.2rem)', margin: '18px 0 20px', lineHeight: 1 }}>
              {title}
            </h1>
            <p style={{ color: 'var(--clx-muted)', fontSize: '16px', lineHeight: 1.65, maxWidth: 640 }} data-reveal>
              {description}
            </p>
            <div className="clx-hero-actions" data-reveal style={{ marginTop: 28 }}>
              <Link to={studioPath} className="clx-button clx-button-primary">
                Open 3D Studio <ArrowRight size={15} />
              </Link>
              <Link to="/cakes" className="clx-button clx-button-ghost">
                Browse Cakes
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="clx-capabilities" style={{ padding: '80px 0' }}>
        <div className="clx-shell">
          <SectionHeading
            eyebrow="Architecture & Details"
            copy="Everything you need to know about our intelligent cake design and ordering system."
          >
            Built for confidence.<br /><em>Crafted for celebrations.</em>
          </SectionHeading>

          <div className="clx-capability-grid" data-stagger>
            {items.map(({ i: Icon, t, d }, index) => (
              <article key={t}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <Icon size={32} />
                <h3>{t}</h3>
                <p>{d}</p>
                <i />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="clx-final" style={{ minHeight: '55svh' }}>
        <div className="clx-final-orbit" aria-hidden="true">
          <span>Design · Preview · Bake · Deliver · Celebrate · </span>
        </div>
        <div className="clx-shell" data-reveal>
          <small>Start your order</small>
          <h2>Ready to design your next<br /><em>celebration centerpiece?</em></h2>
          <div style={{ display: 'flex', gap: 18, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={studioPath} className="clx-button clx-button-light">
              Start Designing in 3D <ArrowRight size={16} />
            </Link>
            <Link to="/contact" className="clx-button clx-button-ghost" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)' }}>
              Contact Concierge
            </Link>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
