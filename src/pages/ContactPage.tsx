import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  HelpCircle,
  Mail,
  MapPin,
  Palette,
  Phone,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import PublicPageLayout from '../components/public/PublicPageLayout';
import SectionHeading from '../components/public/SectionHeading';
import ContactForm from '../components/public/ContactForm';
import { BUSINESS } from '../config/business';
import { getSession } from '../lib/api';

const contactMethods = [
  {
    icon: Phone,
    label: 'Call Direct',
    value: BUSINESS.phone,
    sub: 'For urgent order or delivery inquiries',
    href: `tel:${BUSINESS.phoneHref}`,
  },
  {
    icon: Mail,
    label: 'Email Inquiries',
    value: BUSINESS.adminEmail,
    sub: 'For quotes, changes & customer support',
    href: `mailto:${BUSINESS.adminEmail}`,
  },
  {
    icon: Clock,
    label: 'Bakery Service Hours',
    value: BUSINESS.hours,
    sub: 'Kitchen operations & driver dispatch',
  },
  {
    icon: MapPin,
    label: 'Delivery Zone',
    value: BUSINESS.deliveryArea,
    sub: 'Temperature-controlled bakery vehicles',
  },
];

const supportCards = [
  {
    icon: ShoppingCart,
    title: 'Order Status & Checkout',
    text: 'Questions about cart items, Stripe payments, order confirmation, or delivery address adjustments before baking.',
    action: 'View My Orders',
    href: '/customer/my-orders',
  },
  {
    icon: Palette,
    title: '3D Studio & Cake Architecture',
    text: 'Guidance on choosing tier counts, diameters, sponge flavors, fillings, decorations, or custom icing text.',
    action: 'Open 3D Studio',
    href: '/studio',
  },
  {
    icon: Truck,
    title: 'Live Delivery Telemetry',
    text: 'Follow kitchen preparation stages, driver route assignment, and real-time Mapbox GPS tracking to your door.',
    action: 'Track Delivery',
    href: '/delivery-tracking',
  },
  {
    icon: Users,
    title: 'Corporate & Bulk Orders',
    text: 'Custom tiered centerpieces for launches, multi-event schedules, or administrative platform questions.',
    action: 'Email Bakery Staff',
    href: `mailto:${BUSINESS.adminEmail}`,
  },
];

const faqs = [
  {
    q: 'Can I design and order without creating an account?',
    a: 'You can explore the catalog and experiment in the 3D studio as a guest. However, registration is required before checkout to protect your saved specifications, payment settlement, and real-time delivery telemetry.',
  },
  {
    q: 'Can I change my cake specification after payment?',
    a: 'If bakery production has not yet commenced (Kitchen Stage 1: Baking & Cooling), our staff can accommodate adjustments. Contact support immediately with your Order #.',
  },
  {
    q: 'What is the required preparation and delivery lead time?',
    a: 'All custom tiered cakes require a minimum 4-day preparation cycle for sponge baking, crumb-coating, settling, and delicate hand-detailing to guarantee structural stability and freshness.',
  },
  {
    q: 'What geographic locations are covered for delivery?',
    a: `Our specialized delivery vehicles service ${BUSINESS.deliveryArea}, Sri Lanka. Special regional deliveries outside this perimeter can be arranged by contacting our logistics coordinator.`,
  },
];

const checklistItems = [
  'Your registered account email or Order # (e.g. #1042)',
  'Cake design name or saved 3D concept title',
  'Delivery destination address & recipient contact phone',
  'Specific dietary requirements (eggless, gluten-free, nut-free)',
  'Clear description of any design modifications requested',
];

export default function ContactPage() {
  const session = getSession();
  const studioPath = session?.user.role === 'customer' ? '/customer/design-studio' : '/studio';

  return (
    <PublicPageLayout className="clx-contact-page">
      {/* Hero Section */}
      <section className="clx-contact-hero" aria-labelledby="contact-heading">
        <div className="clx-shell">
          <div className="clx-hero-copy" style={{ maxWidth: 840 }}>
            <div className="clx-eyebrow" data-reveal>
              <Sparkles size={14} /> Direct Bakery Concierge
            </div>
            <h1 id="contact-heading" style={{ fontSize: 'clamp(2.8rem, 5vw, 5.2rem)', margin: '18px 0 20px', lineHeight: 1 }}>
              Need guidance with an<br />
              <em>order, custom design,</em> or delivery?
            </h1>
            <p style={{ color: 'var(--clx-muted)', fontSize: '16px', lineHeight: 1.65, maxWidth: 640 }} data-reveal>
              We built Cakelytix so that every celebration cake is transparent from first idea to doorstep delivery. Reach our bakery production staff, discuss custom 3D tiers, or schedule delivery across {BUSINESS.deliveryArea}.
            </p>

            <div className="clx-hero-actions" data-reveal style={{ marginTop: 28 }}>
              <a href={`tel:${BUSINESS.phoneHref}`} className="clx-button clx-button-primary">
                Call {BUSINESS.phone} <Phone size={15} />
              </a>
              <a href={`mailto:${BUSINESS.adminEmail}`} className="clx-button clx-button-ghost">
                Email Bakery Staff <Mail size={15} />
              </a>
            </div>
          </div>

          {/* Quick Contact Cards */}
          <div className="clx-contact-methods-grid" data-stagger style={{ marginTop: 48 }}>
            {contactMethods.map((m) => {
              const Icon = m.icon;
              const content = (
                <>
                  <Icon size={24} />
                  <span>{m.label}</span>
                  <strong>{m.value}</strong>
                  <small style={{ color: 'var(--clx-muted)', fontSize: '11px' }}>{m.sub}</small>
                </>
              );

              return m.href ? (
                <a key={m.label} href={m.href} className="clx-contact-card">
                  {content}
                </a>
              ) : (
                <article key={m.label} className="clx-contact-card">
                  {content}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Interactive Contact Section */}
      <section className="clx-intro" style={{ padding: '80px 0' }}>
        <div className="clx-shell clx-contact-grid">
          {/* Left Column: Accessible Form */}
          <ContactForm />

          {/* Right Column: Information & Fast Checklist */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }} data-reveal>
            <div>
              <span className="clx-mini-label">Quick Resolution</span>
              <h2 style={{ fontSize: '28px', margin: '10px 0 14px', fontWeight: 750 }}>
                Details that help us solve your inquiry faster.
              </h2>
              <p style={{ color: 'var(--clx-muted)', fontSize: '14px', lineHeight: 1.6 }}>
                If you have already created a custom design or placed an order, having these details ready allows our staff to inspect your cake specification immediately:
              </p>
            </div>

            <div className="clx-checklist-grid" style={{ gridTemplateColumns: '1fr' }}>
              {checklistItems.map((item) => (
                <div key={item} className="clx-checklist-item">
                  <ShieldCheck size={18} />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div style={{ padding: '24px', background: 'var(--clx-paper)', border: '1px solid var(--clx-line)', borderRadius: '18px' }}>
              <span className="clx-eyebrow">Operating Hub</span>
              <h3 style={{ fontSize: '18px', margin: '8px 0 6px', fontWeight: 750 }}>{BUSINESS.name} Bakery Studio</h3>
              <p style={{ color: 'var(--clx-muted)', fontSize: '13px', margin: 0, lineHeight: 1.6 }}>
                {BUSINESS.address} · Fresh baking, 3D customizer calibration, and chilled van dispatch serving the entire {BUSINESS.deliveryArea}.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Specialized Support Paths */}
      <section className="clx-capabilities" style={{ padding: '90px 0' }}>
        <div className="clx-shell">
          <SectionHeading
            eyebrow="Specialized assistance"
            copy="Choose the direct path that matches your question so you can get immediate resolution."
          >
            What do you need<br /><em>help with today?</em>
          </SectionHeading>

          <div className="clx-support-paths-grid" data-stagger>
            {supportCards.map((card) => {
              const Icon = card.icon;
              const isMail = card.href.startsWith('mailto:');
              const resolvedHref = card.href === '/studio' ? studioPath : card.href;

              return (
                <article key={card.title} className="clx-support-card">
                  <Icon size={28} />
                  <h3>{card.title}</h3>
                  <p>{card.text}</p>
                  {isMail ? (
                    <a href={card.href} className="clx-button clx-button-ghost" style={{ minHeight: '38px', fontSize: '12px', padding: '0 16px' }}>
                      {card.action} <ArrowRight size={13} />
                    </a>
                  ) : (
                    <Link to={resolvedHref} className="clx-button clx-button-ghost" style={{ minHeight: '38px', fontSize: '12px', padding: '0 16px' }}>
                      {card.action} <ArrowRight size={13} />
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Common Inquiries & FAQ */}
      <section className="clx-trust" style={{ padding: '90px 0' }}>
        <div className="clx-shell">
          <SectionHeading
            eyebrow="Frequently Asked Questions"
            copy="Clear answers to common questions about cake customisation, lead times, payments, and delivery."
          >
            Answers before<br /><em>you begin.</em>
          </SectionHeading>

          <div className="clx-faq-grid" data-stagger>
            {faqs.map((faq) => (
              <article key={faq.q} className="clx-faq-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, color: 'var(--clx-orange)' }}>
                  <HelpCircle size={18} />
                  <span style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em' }}>FAQ</span>
                </div>
                <h3>{faq.q}</h3>
                <p>{faq.a}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Final Cinematic Call to Action */}
      <section className="clx-final" style={{ minHeight: '60svh' }}>
        <div className="clx-final-orbit" aria-hidden="true">
          <span>Fresh Baking · Secure Checkout · Live Telemetry · </span>
        </div>
        <div className="clx-shell" data-reveal>
          <small>Start your celebration</small>
          <h2>Ready to bring your cake<br /><em>vision into reality?</em></h2>
          <div style={{ display: 'flex', gap: 18, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={studioPath} className="clx-button clx-button-light">
              Open 3D Design Studio <ArrowRight size={16} />
            </Link>
            <Link to="/cakes" className="clx-button clx-button-ghost" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)' }}>
              Browse Ready Cakes
            </Link>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
