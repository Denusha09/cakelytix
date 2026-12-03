import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, Cake, CheckCircle2, Clock, Pencil, ShoppingCart, Sparkles, Trash2 } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { EmptyState, ErrorBanner, LoadingState, Panel } from '../../components/ui/SystemUi';
import { BUSINESS, formatCurrency, MIN_PREPARATION_DAYS, getEarliestDeliveryDate } from '../../config/business';
import { api } from '../../lib/api';
import { migrateLegacyDesignToV2, type CakeDesignVersion } from '../../types/cakeDesign';
import DestinationPicker from '../../components/delivery/DestinationPicker';

type PriceBreakdown = { items?: { code: string; label: string; quantity: number; total: number }[]; total?: number };
type CartItem = { id: number; design_id: number; name: string; specification: CakeDesignVersion; estimated_price: number; price_breakdown?: PriceBreakdown | null; created_at: string };
type Profile = { address: string; phone?: string };
type CheckoutResponse = { orders: { id: number }[]; checkoutUrl?: string | null; paymentProvider: 'manual' | 'stripe' };

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [destination, setDestination] = useState<{ latitude: number; longitude: number } | null>(null);
  const [minDeliveryDate] = useState(() => getEarliestDeliveryDate());
  const [deliveryDate, setDeliveryDate] = useState(() => getEarliestDeliveryDate());
  const [deliveryWindow, setDeliveryWindow] = useState('Morning Slot (09:00 AM - 12:00 PM)');
  const [specialInstructions, setSpecialInstructions] = useState('');

  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState('');
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const navigate = useNavigate();
  const total = useMemo(() => items.reduce((sum, item) => sum + Number(item.estimated_price), 0), [items]);
  const describeDesign = (item: CartItem) => {
    const design = migrateLegacyDesignToV2(item.specification, item.name);
    const firstTier = design.tiers[0];
    return `${design.weightKg} kg · ${design.tiers.length} tier${design.tiers.length === 1 ? '' : 's'} · ${firstTier?.spongeFlavorId || 'vanilla'} sponge`;
  };

  useEffect(() => {
    Promise.all([api<CartItem[]>('/cart'), api<Profile>('/profile'), api<{ stripeConfigured: boolean }>('/public-config')])
      .then(([cart, profile, config]) => { setItems(cart); setAddress(profile.address || ''); setPhone(profile.phone || ''); setStripeEnabled(config.stripeConfigured && import.meta.env.VITE_STRIPE_ENABLED === 'true'); })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load your cart'))
      .finally(() => setLoading(false));
  }, []);

  const remove = async (item: CartItem) => {
    setError('');
    try {
      await api(`/cart/${item.id}`, { method: 'DELETE' });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove this design');
    }
  };

  const checkout = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!deliveryDate) {
      setError('Please select a required delivery date for your cake.');
      return;
    }
    if (deliveryDate < minDeliveryDate) {
      setError(`Baking and hand-detailing requires at least a ${MIN_PREPARATION_DAYS}-day advance cycle. Please choose a date on or after ${minDeliveryDate}.`);
      return;
    }

    setCheckingOut(true);
    try {
      const combinedInstructions = [
        `[Required Delivery Date: ${deliveryDate}]`,
        `[Preferred Window: ${deliveryWindow}]`,
        specialInstructions.trim() ? `[Special Notes: ${specialInstructions.trim()}]` : '',
      ].filter(Boolean).join(' ');

      const result = await api<CheckoutResponse>('/cart/checkout', {
        method: 'POST',
        body: JSON.stringify({
          deliveryAddress: address,
          customerPhone: phone,
          deliveryInstructions: combinedInstructions,
          destinationLatitude: destination?.latitude,
          destinationLongitude: destination?.longitude,
          paymentProvider: 'stripe',
          requiredDeliveryDate: deliveryDate,
          deliveryWindow,
          specialInstructions: specialInstructions.trim(),
        }),
      });
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      navigate('/customer/my-orders', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place your order');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <AppShell title="My cart" subtitle="Review your cake designs and confirm delivery before placing the order." actions={<Link className="system-button secondary" to="/customer/design-studio"><Cake size={15} /> Add another cake</Link>}>
      {error && <ErrorBanner message={error} />}
      {loading ? <LoadingState /> : items.length ? (
        <>
          {/* Bakery Preparation & 4-Day Delivery Notice Banner */}
          <div
            className="system-alert info"
            style={{
              background: 'linear-gradient(135deg, rgba(200, 85, 61, 0.08), rgba(246, 177, 122, 0.15))',
              border: '1px solid rgba(200, 85, 61, 0.25)',
              borderRadius: 14,
              padding: '16px 20px',
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: '#c8553d',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 4px 10px rgba(200, 85, 61, 0.25)',
              }}
            >
              <Sparkles size={22} />
            </div>
            <div>
              <strong style={{ display: 'block', fontSize: '15px', color: '#2d1810', marginBottom: 2 }}>
                ✨ Handcrafted Freshness Guarantee
              </strong>
              <p style={{ margin: 0, fontSize: '13px', color: '#6b4d45', lineHeight: 1.45 }}>
                Every custom tiered cake requires a minimum 4-day preparation cycle for baking, crumb-coating, and delicate hand-detailing. Your order will be safely delivered on your chosen delivery date.
              </p>
            </div>
          </div>

          <div className="cart-layout">
          <Panel title="Cake designs" description={`${items.length} item${items.length === 1 ? '' : 's'} ready for checkout`}>
            <div className="cart-items">{items.map((item) => (
              <article className="cart-item" key={item.id}>
                <div className="cart-item-icon"><Cake size={28} /></div>
                <div className="cart-item-copy">
                  <span>Design #{item.design_id}</span>
                  <h3>{item.name}</h3>
                  <p>{describeDesign(item)}</p>
                  {item.price_breakdown?.items?.length ? (
                    <div className="cart-price-lines">
                      {item.price_breakdown.items.slice(0, 5).map((line) => <span key={line.code}>{line.label} <b>{formatCurrency(Number(line.total))}</b></span>)}
                      {item.price_breakdown.items.length > 5 && <span>+{item.price_breakdown.items.length - 5} more customization lines</span>}
                    </div>
                  ) : null}
                </div>
                <strong>{formatCurrency(Number(item.estimated_price))}</strong>
                <div className="cart-item-actions">
                  <Link className="system-button ghost" to={`/customer/design-studio?design=${item.design_id}`}><Pencil size={14} /> Edit</Link>
                  <button type="button" className="system-button secondary" onClick={() => remove(item)}><Trash2 size={14} /> Remove</button>
                </div>
              </article>
            ))}</div>
          </Panel>
          <aside className="system-panel cart-checkout">
            <div className="system-panel-head"><div><h2>Order summary</h2><p>{stripeEnabled ? 'Secure Stripe checkout' : 'Payment setup required'}</p></div><ShoppingCart size={20} /></div>
            <div className="cart-total-row"><span>Designs subtotal</span><strong>{formatCurrency(total)}</strong></div>
            <div className="cart-assurance"><CheckCircle2 size={16} /><span>Prices are recalculated and stored by the server from each saved design.</span></div>
            <form onSubmit={checkout}>
              <div className="system-field">
                <label htmlFor="cart-address">Delivery address in {BUSINESS.deliveryArea}</label>
                <textarea id="cart-address" className="system-textarea" minLength={5} maxLength={500} required value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Street, town, landmark, and delivery instructions" />
              </div>
              <div className="system-field">
                <label htmlFor="cart-phone">Mobile number for SMS updates</label>
                <input id="cart-phone" className="system-input" inputMode="tel" maxLength={30} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="07XXXXXXXX or +94XXXXXXXXX" />
              </div>
              <div className="system-field">
                <label>Confirm delivery pin</label>
                <DestinationPicker value={destination} onChange={setDestination} />
                {destination && <small>Destination: {destination.latitude.toFixed(5)}, {destination.longitude.toFixed(5)}</small>}
              </div>
              <div className="system-field">
                <label htmlFor="cart-delivery-date" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={15} color="#c8553d" />
                  <span>Required Delivery Date (Min. 4-day prep)</span>
                </label>
                <input
                  id="cart-delivery-date"
                  type="date"
                  className="system-input"
                  required
                  min={minDeliveryDate}
                  value={deliveryDate}
                  onChange={(event) => setDeliveryDate(event.target.value)}
                />
                <small style={{ color: '#8c6d62', fontSize: '11px', marginTop: 3 }}>
                  Earliest available baking slot: {new Date(minDeliveryDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                </small>
              </div>
              <div className="system-field">
                <label htmlFor="cart-delivery-window" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={15} color="#c8553d" />
                  <span>Preferred Delivery Window</span>
                </label>
                <select
                  id="cart-delivery-window"
                  className="system-select"
                  value={deliveryWindow}
                  onChange={(event) => setDeliveryWindow(event.target.value)}
                  required
                >
                  <option value="Morning Slot (09:00 AM - 12:00 PM)">Morning Slot (09:00 AM - 12:00 PM)</option>
                  <option value="Afternoon Slot (12:00 PM - 04:00 PM)">Afternoon Slot (12:00 PM - 04:00 PM)</option>
                  <option value="Evening Slot (04:00 PM - 08:00 PM)">Evening Slot (04:00 PM - 08:00 PM)</option>
                </select>
              </div>
              <div className="system-field">
                <label htmlFor="cart-special-instructions">
                  Special Cake Inscription & Delivery Notes
                </label>
                <textarea
                  id="cart-special-instructions"
                  className="system-textarea"
                  maxLength={600}
                  rows={3}
                  value={specialInstructions}
                  onChange={(event) => setSpecialInstructions(event.target.value)}
                  placeholder="Cake writing message (e.g., 'Happy 25th Anniversary!'), cake stand return notes, or driver gate codes"
                />
              </div>
              <button className="system-button cart-place-order" disabled={checkingOut || !stripeEnabled}>{stripeEnabled ? (checkingOut ? 'Opening Stripe...' : `Pay with Stripe · ${formatCurrency(total)}`) : 'Stripe test checkout unavailable'}</button>
            </form>
            <small>{stripeEnabled ? 'You will be redirected to Stripe test checkout, then returned here after payment.' : 'The server has disabled payment confirmation until a verified Stripe SDK and webhook integration is configured.'}</small>
          </aside>
        </div>
        </>
      ) : (
        <Panel title="Your cart">
          <EmptyState title="Your cart is empty" description="Create a cake in the 3D Design Studio, then add it here for checkout." />
          <div className="empty-cart-action"><Link className="system-button" to="/customer/design-studio">Open Design Studio</Link></div>
        </Panel>
      )}
    </AppShell>
  );
}
