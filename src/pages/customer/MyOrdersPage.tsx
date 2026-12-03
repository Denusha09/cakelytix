import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, MessageSquareText, Search, Star, Truck } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { EmptyState, ErrorBanner, LoadingState, Panel, StatusBadge } from '../../components/ui/SystemUi';
import { formatCurrency } from '../../config/business';
import { api } from '../../lib/api';

type Order = {
  id: number;
  cake_name: string;
  amount: number;
  status: string;
  payment_status: string;
  delivery_status: string;
  created_at: string;
  feedback_rating: number | null;
  feedback_comments: string | null;
};

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reviewing, setReviewing] = useState<Order | null>(null);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState('');

  const query = () => {
    const params = new URLSearchParams({ limit: search || status || deliveryStatus ? '50' : '10' });
    if (search.trim()) params.set('search', search.trim());
    if (status) params.set('status', status);
    if (deliveryStatus) params.set('deliveryStatus', deliveryStatus);
    return `/orders?${params}`;
  };

  const load = () => api<Order[]>(query()).then(setOrders).catch((err) => setError(err.message)).finally(() => setLoading(false));
  useEffect(() => { api<Order[]>('/orders?limit=10').then(setOrders).catch((err) => setError(err.message)).finally(() => setLoading(false)); }, []);

  const openReview = (order: Order) => {
    setReviewing(order);
    setRating(order.feedback_rating || 5);
    setComments(order.feedback_comments || '');
    setMessage('');
    setError('');
  };

  const submitFeedback = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reviewing) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          orderId: Number(reviewing.id),
          rating: Number(rating),
          comments: String(comments || '').trim(),
        }),
      });
      setMessage(`Thank you. Your feedback for order #${reviewing.id} was saved.`);
      setReviewing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save feedback');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="My orders" subtitle="Review every cake from order to delivery.">
      {error && <ErrorBanner message={error} />}
      {message && <div className="system-alert success">{message}</div>}
      <Panel title="Find my orders" description="Latest 10 orders show by default. Search/filter to find older orders.">
        <div className="dashboard-filter-bar">
          <div className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order or cake" /></div>
          <select className="system-select compact" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All order statuses</option><option>Pending</option><option>Processing</option><option>Completed</option><option>Cancelled</option></select>
          <select className="system-select compact" value={deliveryStatus} onChange={(event) => setDeliveryStatus(event.target.value)}><option value="">All delivery stages</option><option>Preparing</option><option>Ready</option><option>Out for delivery</option><option>Delivered</option></select>
          <button className="system-button" onClick={load}>Search / update</button>
        </div>
      </Panel>

      <Panel title="Order history" description={`${orders.length} order${orders.length === 1 ? '' : 's'} shown`}>
        {loading ? <LoadingState /> : orders.length ? (
          <div className="system-table-wrap"><table className="system-table"><thead><tr><th>Order</th><th>Cake</th><th>Date</th><th>Total</th><th>Payment</th><th>Order status</th><th>Delivery</th><th>Actions</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><strong>#{order.id}</strong></td><td>{order.cake_name}</td><td>{new Date(order.created_at).toLocaleDateString()}</td><td>{formatCurrency(Number(order.amount))}</td><td><StatusBadge value={order.payment_status} /></td><td><StatusBadge value={order.status} /></td><td><StatusBadge value={order.delivery_status || 'Preparing'} /></td><td><div className="table-action-row"><Link className="system-button ghost" to={`/orders/${order.id}/messages`}><MessageSquareText size={14} /> Messages</Link><Link className="system-button ghost" to={`/delivery-tracking?order=${order.id}`}><Truck size={14} /> Track Live</Link>{order.status === 'Completed' ? <button className="system-button ghost" onClick={() => openReview(order)}><Star size={14} /> {order.feedback_rating ? `${order.feedback_rating}/5` : 'Review'}</button> : <span className="table-sub"><Eye size={12} /> View after updates</span>}</div></td></tr>)}</tbody></table></div>
        ) : <EmptyState title="No orders yet" description="Create your first cake in Design Studio." />}
      </Panel>

      {reviewing && (
        <Panel title={`Feedback for order #${reviewing.id}`} description="You can update this feedback later.">
          <form className="feedback-form" onSubmit={submitFeedback}>
            <div className="system-field"><label htmlFor="rating">Rating</label><select id="rating" className="system-select" value={rating} onChange={(event) => setRating(Number(event.target.value))}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}</select></div>
            <div className="system-field feedback-comments"><label htmlFor="comments">Comments</label><textarea id="comments" className="system-textarea" maxLength={2000} value={comments} onChange={(event) => setComments(event.target.value)} placeholder="Tell us about the cake and service" /></div>
            <div className="form-actions"><button className="system-button" disabled={saving}>{saving ? 'Saving…' : 'Save feedback'}</button><button type="button" className="system-button secondary" onClick={() => setReviewing(null)}>Cancel</button></div>
          </form>
        </Panel>
      )}
    </AppShell>
  );
}
