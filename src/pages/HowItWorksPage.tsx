import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cake,
  CheckCircle2,
  ClipboardList,
  Palette,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import PublicPageLayout from '../components/public/PublicPageLayout';
import SectionHeading from '../components/public/SectionHeading';
import HowItWorksTimeline from '../components/public/HowItWorksTimeline';
import { getSession } from '../lib/api';

const designOptions = [
  'Occasion presets: Birthday, Wedding, Anniversary, Corporate, Baby Shower, Graduation',
  'Cake architecture: size, serving range, shape, tier count, tier height, and taper',
  'Flavor build: sponge formulation, fruit/chocolate filling, frosting style, and surface textures',
  'Visual finish: colors, border piping, edible decorations, toppers, cake stand, and scene lighting',
  'Surface message: personalized lettering with font rules, color palettes, and tier placement',
  'Server validation: real-time LKR price recalculation with certified dietary & allergen protocols',
];

const roleCards = [
  {
    icon: ShieldCheck,
    title: 'Customer Experience',
    role: 'Creative Freedom',
    text: 'Build 3D custom cakes, save concepts, review verified pricing, pay securely, track kitchen progress, and follow live GPS delivery.',
  },
  {
    icon: ClipboardList,
    title: 'Bakery Staff Portal',
    role: 'Production Accuracy',
    text: 'Access structured cake specifications, tier dimensions, recipes, allergen tags, and manage the 3-stage kitchen preparation timeline.',
  },
  {
    icon: Truck,
    title: 'Delivery Partner App',
    role: 'Protected Handover',
    text: 'View assigned ready cakes, safety guidelines, turn-by-turn routing, customer contact, and stream live GPS coordinates.',
  },
  {
    icon: Users,
    title: 'Executive Admin Workspace',
    role: 'Business Operations',
    text: 'Oversee full operations, settle Stripe payments, monitor live revenue, manage staff/driver accounts, and maintain pricing rules.',
  },
];

export default function HowItWorksPage() {
  const session = getSession();
  const studioPath = session?.user.role === 'customer' ? '/customer/design-studio' : '/studio';

  return (
    <PublicPageLayout className="how-it-works-page">
      {/* Hero Section */}
      <section className="clx-contact-hero" aria-labelledby="how-heading">
        <div className="clx-shell">
          <div className="clx-hero-copy" style={{ maxWidth: 840 }}>
            <div className="clx-eyebrow" data-reveal>
              <Sparkles size={14} /> The Cakelytix Journey
            </div>
            <h1 id="how-heading" style={{ fontSize: 'clamp(2.8rem, 5vw, 5.2rem)', margin: '18px 0 20px', lineHeight: 1 }}>
              From fleeting idea to<br />
              <em>doorstep delivery.</em>
            </h1>
            <p style={{ color: 'var(--clx-muted)', fontSize: '16px', lineHeight: 1.65, maxWidth: 640 }} data-reveal>
              Cakelytix unifies customer imagination, 3D technology, bakery craftsmanship, and real-time logistics into one seamless celebration pipeline.
            </p>
            <div className="clx-hero-actions" data-reveal style={{ marginTop: 28 }}>
              <Link to={studioPath} className="clx-button clx-button-primary">
                Open 3D Design Studio <ArrowRight size={15} />
              </Link>
              <Link to="/cakes" className="clx-button clx-button-ghost">
                Browse Ready Cakes <Cake size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Step Animated Journey */}
      <section className="clx-workflow clx-dark" style={{ padding: '100px 0' }}>
        <div className="clx-shell">
          <SectionHeading
            eyebrow="The Product Journey"
            light
            copy="Every choice remains part of one unified specification from browser to bakery staff to delivery driver."
          >
            Five considered steps.<br /><em>One remarkable cake.</em>
          </SectionHeading>

          <HowItWorksTimeline />
        </div>
      </section>

      {/* Connected 3D Studio Features */}
      <section className="clx-intro" style={{ padding: '90px 0' }}>
        <div className="clx-shell clx-story-grid">
          <div data-reveal>
            <span className="clx-mini-label">Connected Craft</span>
            <h2 style={{ fontSize: 'clamp(2.4rem, 4vw, 4.2rem)', margin: '14px 0 18px', lineHeight: 1.05 }}>
              What you can customise in the <em>3D Studio.</em>
            </h2>
            <p style={{ color: 'var(--clx-muted)', fontSize: '15px', lineHeight: 1.7 }}>
              Our 3D engine isn't just a preview—it directly generates the exact bill of materials, weight breakdown, and production brief executed by bakery staff in Trincomalee.
            </p>
            <div style={{ marginTop: 28 }}>
              <Link to={studioPath} className="clx-button clx-button-primary">
                Launch Customizer <Palette size={15} />
              </Link>
            </div>
          </div>

          <div className="clx-checklist-grid" style={{ gridTemplateColumns: '1fr' }} data-stagger>
            {designOptions.map((opt) => (
              <div key={opt} className="clx-checklist-item" style={{ padding: '16px 20px' }}>
                <CheckCircle2 size={20} />
                <span>{opt}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Operational Roles Section */}
      <section className="clx-capabilities" style={{ padding: '90px 0' }}>
        <div className="clx-shell">
          <SectionHeading
            eyebrow="A Connected Ecosystem"
            copy="Four specialized workspaces operating seamlessly together to guarantee cake perfection."
          >
            Technology in service<br /><em>of bakery operations.</em>
          </SectionHeading>

          <div className="clx-support-paths-grid" data-stagger>
            {roleCards.map((rc) => {
              const Icon = rc.icon;
              return (
                <article key={rc.title} className="clx-support-card">
                  <Icon size={28} />
                  <span style={{ color: 'var(--clx-orange)', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    {rc.role}
                  </span>
                  <h3>{rc.title}</h3>
                  <p>{rc.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Studio CTA */}
      <section className="clx-final" style={{ minHeight: '55svh' }}>
        <div className="clx-final-orbit" aria-hidden="true">
          <span>Design · Preview · Bake · Deliver · Celebrate · </span>
        </div>
        <div className="clx-shell" data-reveal>
          <small>Create your centerpiece</small>
          <h2>Experience the future of<br /><em>celebration baking.</em></h2>
          <div style={{ display: 'flex', gap: 18, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={studioPath} className="clx-button clx-button-light">
              Start Designing in 3D <ArrowRight size={16} />
            </Link>
            <Link to="/contact" className="clx-button clx-button-ghost" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)' }}>
              Contact Bakery Concierge
            </Link>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
