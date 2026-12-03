import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import PublicPageLayout from '../components/public/PublicPageLayout';
import { BUSINESS } from '../config/business';

type PolicyKey = 'privacy' | 'terms' | 'refund' | 'delivery';

const policies: Record<PolicyKey, { title: string; intro: string; sections: { title: string; body: string }[] }> = {
  privacy: {
    title: 'Privacy & Data Protection Policy',
    intro: 'This policy explains how Cakelytix secures personal customer details, delivery coordinates, and design specifications under PDPA regulations.',
    sections: [
      { title: 'Information We Collect', body: 'We collect your name, email address, phone number, delivery destination, custom 3D cake specifications, and transaction logs. Personal data (PII) is encrypted at rest using AES-256-GCM.' },
      { title: 'How Data is Utilized', body: 'Your information is strictly utilized to process bakery orders, schedule delivery routes, dispatch SMS updates via Notify.lk, and provide customer support.' },
      { title: 'Payment Processing', body: 'Payment details are securely processed directly by Stripe using encrypted sessions. Cakelytix never retains complete credit card numbers.' },
      { title: 'Your Rights & PDPA Export', body: `Under Sri Lankan data protection guidelines, you may export your personal data in JSON format or request deletion by contacting ${BUSINESS.adminEmail}.` },
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro: 'These terms govern the use of the Cakelytix intelligent 3D cake design and bakery ordering platform.',
    sections: [
      { title: 'Order Acceptance & Validation', body: 'A cake order is officially scheduled only after server-side price validation and successful Stripe checkout settlement.' },
      { title: 'Custom 3D Designs & Handcrafted Craft', body: 'Handcrafted cakes may exhibit slight artisanal variances in natural flower placement, buttercream shades, or piped borders compared to 3D screen renderings.' },
      { title: 'Customer Responsibilities', body: 'Customers must supply accurate delivery coordinates and ensure an authorized recipient is present during the agreed delivery window.' },
      { title: 'Safety Protocols', body: 'Tiered cakes must be transported on flat surfaces, kept away from direct heat or air vents, and refrigerated in accordance with bakery instructions.' },
    ],
  },
  refund: {
    title: 'Refund & Quality Guarantee Policy',
    intro: 'Our quality commitment to ensuring every custom cake arrives in pristine, celebration-ready condition.',
    sections: [
      { title: 'Order Cancellation Window', body: 'Cancellations must be requested at least 48 hours before the scheduled delivery date, prior to the start of Kitchen Stage 2 (Layering & Crumb Coat).' },
      { title: 'Custom Tiered Orders', body: 'Payments for customized sculpting, bespoke 3D toppers, or specialized perishable ingredients become non-refundable once kitchen preparation has begun.' },
      { title: 'Schedule & Design Adjustments', body: 'Delivery window or flavor adjustments require a minimum 24-hour notice and are subject to kitchen capacity.' },
      { title: 'Transit Quality Assurance', body: `If any structural damage occurs during delivery, notify ${BUSINESS.phone} within 2 hours of handover with photographic evidence for prompt resolution.` },
    ],
  },
  delivery: {
    title: 'Delivery Coverage & Safety Policy',
    intro: `Our temperature-controlled delivery service covers the entirety of ${BUSINESS.deliveryArea}, Sri Lanka.`,
    sections: [
      { title: 'Delivery Coverage Perimeter', body: `Direct delivery is provided across ${BUSINESS.deliveryArea}. Operating hours are ${BUSINESS.hours}.` },
      { title: 'Required Preparation Lead Time', body: 'Every custom tiered cake requires a minimum 4-day baking, settling, and detailing cycle to guarantee structural integrity.' },
      { title: 'Handover & Verification', body: 'Recipients must verify cake condition and sign the digital delivery manifest upon handover from our delivery partner.' },
      { title: 'Safe Refrigeration', body: 'After receipt, tiered buttercream and ganache cakes should be refrigerated until 1 hour before serving to preserve crisp piping.' },
    ],
  },
};

export default function LegalPage({ policy }: { policy: PolicyKey }) {
  const item = policies[policy];

  return (
    <PublicPageLayout className="legal-page">
      <section className="clx-contact-hero" aria-labelledby="legal-title">
        <div className="clx-shell">
          <div className="clx-hero-copy" style={{ maxWidth: 840 }}>
            <div className="clx-eyebrow" data-reveal>
              <ShieldCheck size={14} /> Cakelytix Bakery Policies
            </div>
            <h1 id="legal-title" style={{ fontSize: 'clamp(2.6rem, 4.5vw, 4.8rem)', margin: '18px 0 20px', lineHeight: 1 }}>
              {item.title}
            </h1>
            <p style={{ color: 'var(--clx-muted)', fontSize: '16px', lineHeight: 1.65, maxWidth: 640 }} data-reveal>
              {item.intro}
            </p>
          </div>
        </div>
      </section>

      <section className="clx-intro" style={{ padding: '80px 0' }}>
        <div className="clx-shell" style={{ maxWidth: 900 }}>
          <div style={{ display: 'grid', gap: 36 }}>
            {item.sections.map((section) => (
              <article
                key={section.title}
                data-reveal
                style={{
                  padding: '32px',
                  background: 'var(--clx-paper)',
                  border: '1px solid var(--clx-line)',
                  borderRadius: '20px',
                }}
              >
                <h2 style={{ fontSize: '22px', fontWeight: 750, margin: '0 0 12px', color: 'var(--clx-ink)' }}>
                  {section.title}
                </h2>
                <p style={{ color: 'var(--clx-muted)', fontSize: '14px', lineHeight: 1.7, margin: 0 }}>
                  {section.body}
                </p>
              </article>
            ))}
          </div>

          <div
            data-reveal
            style={{
              marginTop: 48,
              padding: '32px',
              background: 'var(--clx-cream)',
              border: '1px solid var(--clx-line)',
              borderRadius: '20px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 20,
            }}
          >
            <div>
              <h3 style={{ fontSize: '18px', margin: '0 0 6px', fontWeight: 750 }}>Have questions regarding our policies?</h3>
              <p style={{ color: 'var(--clx-muted)', fontSize: '13px', margin: 0 }}>
                Reach our administration team at {BUSINESS.adminEmail} or call {BUSINESS.phone}.
              </p>
            </div>
            <Link to="/contact" className="clx-button clx-button-primary">
              Contact Concierge <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
