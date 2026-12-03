import { Printer, X, AlertTriangle, CheckSquare, Calendar, ChefHat, User, MapPin } from 'lucide-react';
import type { StaffOrderDesign } from '../orders/OrderDesignModal';
import { formatCurrency } from '../../config/business';
import type { CakeDesign } from '../../types/cakeDesign';
import {
  BORDERS,
  CAKE_SIZES,
  DECORATIONS,
  FILLINGS,
  FROSTING_STYLES,
  FROSTING_TEXTURES,
  OCCASIONS,
  TOPPERS,
  cakeDesignV2ToLegacy,
  migrateLegacyDesignToV2,
} from '../../types/cakeDesign';

interface KitchenOrderTicketModalProps {
  order: StaffOrderDesign;
  onClose: () => void;
}

const shapeLabel = (shape?: string) => (shape ? shape.replace('-', ' ') : 'Round');
const optionLabel = <T extends { id: string; label: string }>(items: T[], id?: string) =>
  items.find((item) => item.id === id)?.label || id || 'Standard';

export default function KitchenOrderTicketModal({ order, onClose }: KitchenOrderTicketModalProps) {
  let design: CakeDesign | null = null;
  if (order.design_specification && typeof order.design_specification === 'object') {
    try {
      design = cakeDesignV2ToLegacy(migrateLegacyDesignToV2(order.design_specification, order.cake_name));
    } catch {
      design = null;
    }
  }

  const dietaryAlerts = [
    design?.eggless && 'EGGLESS',
    design?.nutFree && 'NUT-FREE',
    design?.glutenFree && 'GLUTEN-FREE',
  ].filter(Boolean) as string[];

  const orderDate = new Date(order.created_at).toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const dueTime = new Date(new Date(order.created_at).getTime() + 24 * 60 * 60 * 1000).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="kot-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="kot-modal-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kot-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header toolbar (screen only) */}
        <div className="kot-toolbar no-print">
          <div className="kot-toolbar-info">
            <ChefHat size={18} className="kot-icon" />
            <span>Official Kitchen Order Ticket (KOT) · CDS-33</span>
          </div>
          <div className="kot-toolbar-actions">
            <button type="button" className="system-button" onClick={() => window.print()}>
              <Printer size={16} /> Print Kitchen Ticket
            </button>
            <button type="button" className="kot-close-btn" onClick={onClose} aria-label="Close Ticket">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Ticket Area */}
        <article className="kot-sheet">
          {/* Header Banner */}
          <div className="kot-header">
            <div className="kot-brand">
              <h1 className="kot-logo">CAKELYTIX BAKERY</h1>
              <p className="kot-sublogo">Artisan Kitchen & Custom Production Brief</p>
            </div>
            <div className="kot-meta-box">
              <div className="kot-order-num">KOT #{order.id}</div>
              <div className="kot-due-badge">Priority: Scheduled</div>
            </div>
          </div>

          <div className="kot-divider" />

          {/* Quick Info Grid */}
          <div className="kot-info-grid">
            <div className="kot-info-cell">
              <span className="kot-info-label"><User size={13} /> Customer</span>
              <strong className="kot-info-val">{order.customer_name || 'Valued Customer'}</strong>
            </div>
            <div className="kot-info-cell">
              <span className="kot-info-label"><Calendar size={13} /> Order Placed</span>
              <strong className="kot-info-val">{orderDate}</strong>
            </div>
            <div className="kot-info-cell">
              <span className="kot-info-label">Estimated Ready / Due</span>
              <strong className="kot-info-val">{dueTime} Today</strong>
            </div>
            <div className="kot-info-cell">
              <span className="kot-info-label">Payment & Status</span>
              <strong className="kot-info-val">{order.payment_status} · {order.status}</strong>
            </div>
          </div>

          {/* Dietary & Allergen Highlight (Crucial for Kitchen Safety) */}
          {dietaryAlerts.length > 0 ? (
            <div className="kot-allergen-banner">
              <AlertTriangle size={20} className="kot-allergen-icon" />
              <div>
                <strong>CRITICAL DIETARY RESTRICTION:</strong>
                <span> {dietaryAlerts.join(' · ')}</span>
                <p className="kot-allergen-sub">Use dedicated allergen-free sanitized bowls, mixers, and spatulas.</p>
              </div>
            </div>
          ) : (
            <div className="kot-allergen-banner safe">
              <span>Standard Recipe (No explicit allergen restrictions declared on file)</span>
            </div>
          )}

          {/* Cake Title & Occasion */}
          <div className="kot-cake-headline">
            <h2>{order.cake_name}</h2>
            <span className="kot-occasion-tag">
              {design ? optionLabel(OCCASIONS, design.occasion) : 'Custom Bakery Creation'}
            </span>
          </div>

          {/* 5-Point Step-by-Step Preparation Brief (CDS-33) */}
          <div className="kot-steps-section">
            <h3 className="kot-section-title">5-Point Kitchen Preparation Specification</h3>
            
            <ol className="kot-5point-list">
              <li className="kot-step-item">
                <span className="kot-step-badge">Point 1</span>
                <div className="kot-step-body">
                  <strong>Base Dimensions & Architecture</strong>
                  <p>
                    {design
                      ? `${design.tiers} Tier${design.tiers > 1 ? 's' : ''} · ${optionLabel(CAKE_SIZES, design.size)} diameter · ${shapeLabel(design.shape)} geometry.`
                      : 'Standard 2-tier round sponge base.'}
                  </p>
                  <small className="kot-step-sub">Preheat deck oven to 165°C. Ensure level pan release with parchment collars.</small>
                </div>
              </li>

              <li className="kot-step-item">
                <span className="kot-step-badge">Point 2</span>
                <div className="kot-step-body">
                  <strong>Sponge Flavor & Batter Mix</strong>
                  <p>
                    {design ? `${design.frostingFlavor || 'Classic Vanilla'} sponge batter with pure Madagascar vanilla extract infusion.` : 'Bakery signature vanilla sponge.'}
                  </p>
                  <small className="kot-step-sub">Moisten sponge layers lightly with simple sugar syrup before assembly.</small>
                </div>
              </li>

              <li className="kot-step-item">
                <span className="kot-step-badge">Point 3</span>
                <div className="kot-step-body">
                  <strong>Internal Filling & Dam Construction</strong>
                  <p>
                    {design ? `Layer filling: ${optionLabel(FILLINGS, design.filling)}.` : 'Standard buttercream filling.'}
                  </p>
                  <small className="kot-step-sub">Pipe a firm buttercream outer perimeter ring (dam) before spreading filling to prevent layer slippage.</small>
                </div>
              </li>

              <li className="kot-step-item">
                <span className="kot-step-badge">Point 4</span>
                <div className="kot-step-body">
                  <strong>Buttercream Coating, Style & Surface Texture</strong>
                  <p>
                    {design
                      ? `Coating: ${optionLabel(FROSTING_STYLES, design.frostingStyle)} · Finish: ${optionLabel(FROSTING_TEXTURES, design.frostingTexture)} · Base Color: ${design.frostingColor}.`
                      : 'Smooth Swiss meringue buttercream finish.'}
                  </p>
                  <small className="kot-step-sub">Apply 2mm crumb coat, chill for 20 minutes at 4°C, then apply smooth final coat.</small>
                </div>
              </li>

              <li className="kot-step-item">
                <span className="kot-step-badge">Point 5</span>
                <div className="kot-step-body">
                  <strong>Piping Borders, 3D Toppers & Personalized Message</strong>
                  <p>
                    {design ? (
                      <>
                        Border: <strong>{optionLabel(BORDERS, design.borderStyle)}</strong> · Decoration: <strong>{optionLabel(DECORATIONS, design.decoration)}</strong> ({design.decorationColor}) · Topper: <strong>{design.topper === 'number' ? `Number "${design.topperNumber}"` : optionLabel(TOPPERS, design.topper)}</strong>.
                      </>
                    ) : (
                      'Piped shell border and bakery signature accents.'
                    )}
                  </p>
                  {design?.message ? (
                    <div className="kot-piped-message">
                      <span>Piped Message (Exact Text):</span>
                      <strong>"{design.message}"</strong>
                    </div>
                  ) : (
                    <div className="kot-piped-message empty">
                      <span>Piped Message: None requested</span>
                    </div>
                  )}
                </div>
              </li>
            </ol>
          </div>

          {/* Delivery & Packaging Notes */}
          {order.delivery_address && (
            <div className="kot-delivery-note">
              <MapPin size={14} />
              <span>Destination: {order.delivery_address}</span>
            </div>
          )}

          {/* Kitchen Station Sign-off Table */}
          <div className="kot-signoff-section">
            <h4 className="kot-signoff-title">Kitchen Station Sign-offs & Quality Assurance</h4>
            <div className="kot-signoff-grid">
              <div className="kot-signoff-box">
                <div className="kot-checkbox-square"><CheckSquare size={16} /></div>
                <div>
                  <strong>1. Baking Station</strong>
                  <p>Sponge baked, cooled & leveled</p>
                  <span className="kot-sig-line">Sign: ____________</span>
                </div>
              </div>

              <div className="kot-signoff-box">
                <div className="kot-checkbox-square"><CheckSquare size={16} /></div>
                <div>
                  <strong>2. Decorating Station</strong>
                  <p>Filled, iced, decorated & piped</p>
                  <span className="kot-sig-line">Sign: ____________</span>
                </div>
              </div>

              <div className="kot-signoff-box">
                <div className="kot-checkbox-square"><CheckSquare size={16} /></div>
                <div>
                  <strong>3. Quality Inspection</strong>
                  <p>Dietary check, boxed & tagged</p>
                  <span className="kot-sig-line">Sign: ____________</span>
                </div>
              </div>
            </div>
          </div>

          <div className="kot-footer">
            <small>Cakelytix Bakery Management System · Total: {formatCurrency(Number(order.amount))}</small>
            <small>Ticket Generated: {new Date().toLocaleString()}</small>
          </div>
        </article>
      </div>
    </div>
  );
}
