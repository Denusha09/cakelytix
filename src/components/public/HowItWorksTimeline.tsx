import { useState } from 'react';
import {
  CreditCard,
  Layers3,
  MapPin,
  Palette,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export interface TimelineStep {
  number: string;
  title: string;
  copy: string;
  badge: string;
  highlight: string;
  icon: LucideIcon;
}

const TIMELINE_STEPS: TimelineStep[] = [
  {
    number: '01',
    title: 'Describe or select a cake',
    copy: 'Begin with an imaginative prompt, a sculpted 3D shape (fish, lion, castle, car), or a curated celebration starting point.',
    badge: 'Starting Point',
    highlight: 'Prompt & Catalogue Ready',
    icon: Sparkles,
  },
  {
    number: '02',
    title: 'Customise in 2D and 3D',
    copy: 'Shape tiers, diameters, sponge flavors, fillings, frostings, toppers, and surface lettering in a real-time synchronized canvas.',
    badge: 'Connected Studio',
    highlight: '2D Surface & Live 3D',
    icon: Palette,
  },
  {
    number: '03',
    title: 'Review pricing & production brief',
    copy: 'Inspect transparent LKR pricing recalculated on the server, allergen protocols, portion guidelines, and bakery instructions.',
    badge: 'Verified Craft',
    highlight: 'Server-Verified Pricing',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Checkout securely',
    copy: 'Select your required delivery date (minimum 4-day freshness window), preferred time window, and pay through Stripe with instant confirmation.',
    badge: 'Guaranteed Slot',
    highlight: 'Secure Stripe Settlement',
    icon: CreditCard,
  },
  {
    number: '05',
    title: 'Track delivery live',
    copy: 'Follow your cake through live kitchen stages (baking, crumb coat, detailing) and real-time Mapbox driver GPS telemetry right to your door.',
    badge: 'Full Visibility',
    highlight: 'Live Kitchen & GPS Stream',
    icon: MapPin,
  },
];

const cakeImage = '/assets/cakelytix_hero_cake.png';

export default function HowItWorksTimeline() {
  const [activeStep, setActiveStep] = useState(0);
  const current = TIMELINE_STEPS[activeStep];
  const CurrentIcon = current.icon;

  return (
    <div className="clx-workflow-layout">
      {/* Desktop Sticky Visual */}
      <div className="clx-workflow-visual">
        <div className="clx-workflow-media">
          <img
            src={cakeImage}
            alt="Cakelytix custom cake concept"
            loading="lazy"
            data-parallax
          />
          <div className="clx-media-grid" aria-hidden="true" />
          <div className="clx-timeline-active-card">
            <div className="clx-timeline-active-pill">
              <CurrentIcon size={14} />
              <span>Step {current.number} · {current.badge}</span>
            </div>
            <strong>{current.highlight}</strong>
          </div>
        </div>
        <div className="clx-workflow-visual-meta">
          <p>
            <span>{current.number} — 05</span>
            {current.title}
          </p>
          <div className="clx-timeline-progress-bar" role="progressbar" aria-valuenow={(activeStep + 1) * 20} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${((activeStep + 1) / TIMELINE_STEPS.length) * 100}%` }} />
          </div>
        </div>
      </div>

      {/* Steps List */}
      <div className="clx-workflow-steps">
        {TIMELINE_STEPS.map((item, index) => {
          const Icon = item.icon;
          const isActive = index === activeStep;
          return (
            <article
              key={item.number}
              className={`clx-workflow-step-item${isActive ? ' is-active' : ''}`}
              onClick={() => setActiveStep(index)}
              onMouseEnter={() => setActiveStep(index)}
              onFocus={() => setActiveStep(index)}
              tabIndex={0}
              role="region"
              aria-label={`Step ${item.number}: ${item.title}`}
            >
              <div className="clx-step-number-col">
                <span>{item.number}</span>
                <div className="clx-step-line" aria-hidden="true" />
              </div>
              <div className="clx-step-content-col">
                <div className="clx-step-icon-wrap">
                  <Icon size={24} />
                </div>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
                <div className="clx-step-tags">
                  <span className="clx-step-tag"><Layers3 size={11} /> {item.badge}</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
