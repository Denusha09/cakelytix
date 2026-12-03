import { useEffect, useState } from 'react';
import { Eye, MessageSquareText, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import OrderDesignModal, { type StaffOrderDesign } from '../components/orders/OrderDesignModal';
import { EmptyState, ErrorBanner, LoadingState, Panel, StatusBadge } from '../components/ui/SystemUi';
import { formatCurrency } from '../config/business';
import { api, getSession } from '../lib/api';

type Order = StaffOrderDesign & { assigned_partner_id: number | null };
type Partner = { id: number; name: string; email: string };

export default function OrderManagementPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState('');
  const admin = getSession()?.user.role === 'admin';

  const load = () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ limit: search || status || paymentStatus || deliveryStatus ? '50' : '10' });
    if (search.trim()) params.set('search', search.trim());
    if (status) params.set('status', status);
    if (paymentStatus) params.set('paymentStatus', paymentStatus);
    if (deliveryStatus) params.set('deliveryStatus', deliveryStatus);
    Promise.all([api<Order[]>(`/orders?${params}`), api<Partner[]>('/delivery-partners')])
      .then(([orderRows, partnerRows]) => { setOrders(orderRows); setPartners(partnerRows); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    Promise.all([api<Order[]>('/orders?limit=10'), api<Partner[]>('/delivery-partners')])
      .then(([orderRows, partnerRows]) => { setOrders(orderRows); setPartners(partnerRows); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const change = async (id: number, path: string, body: object) => {
    try {
      setError('');
      await api(`/orders/${id}/${path}`, { method: 'PATCH', body: JSON.stringify(body) });
      load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Update failed'); }
  };

  const assign = async (orderId: number, partnerId: number) => {
    try {
      setError('');
      await api(`/delivery/${orderId}/assign`, { method: 'PATCH', body: JSON.stringify({ partnerId }) });
      load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Assignment failed'); }
  };

  const cancelOrder = async (order: Order) => {
    if (!window.confirm(`Cancel/delete order #${order.id} from the active workflow?`)) return;
    await change(order.id, 'status', { status: 'Cancelled' });
  };

  return (
    <AppShell title="Order management" subtitle="Review cake designs, control production, confirm payment, and manage fulfilment." actions={<button className="system-button secondary" onClick={load}><RefreshCw size={15} /> Refresh</button>}>
      {selectedOrder && <OrderDesignModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />}
      {error && <ErrorBanner message={error} />}
      <Panel title="Find orders" description="Latest 10 show by default. Search/filter to load older matching records.">
        <div className="dashboard-filter-bar">
          <div className="search-box">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order, customer, cake" />
          </div>
          <select className="system-select compact" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All order statuses</option><option>Pending</option><option>Processing</option><option>Completed</option><option>Cancelled</option>
          </select>
          <select className="system-select compact" value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)}>
            <option value="">All payments</option><option>Unpaid</option><option>Paid</option><option>Refunded</option>
          </select>
          <select className="system-select compact" value={deliveryStatus} onChange={(event) => setDeliveryStatus(event.target.value)}>
            <option value="">All delivery stages</option><option>Preparing</option><option>Ready</option><option>Out for delivery</option><option>Delivered</option>
          </select>
          <button className="system-button" onClick={load}>Search / update</button>
        </div>
      </Panel>

      <Panel title="Customer orders" description={`${orders.length} record${orders.length === 1 ? '' : 's'} shown`}>
        {loading ? <LoadingState /> : orders.length ? (
          <div className="system-table-wrap"><table className="system-table"><thead><tr><th>Order</th><th>Design</th><th>Customer</th><th>Cake</th><th>Total</th><th>Status</th><th>Manual payment</th><th>Delivery partner</th><th>Delivery</th><th>Actions</th></tr></thead><tbody>{orders.map((order) => (
            <tr key={order.id}>
              <td><strong>#{order.id}</strong><small className="table-sub">{new Date(order.created_at).toLocaleDateString()}</small></td>
              <td><button type="button" className="system-button order-design-prominent" onClick={() => setSelectedOrder(order)} disabled={!order.design_specification}><Eye size={15} /> {order.design_specification ? 'View design' : 'Unavailable'}</button></td>
              <td><strong>{order.customer_name || 'Valued Customer'}</strong></td>
              <td><strong>{order.cake_name}</strong></td>
              <td>{formatCurrency(Number(order.amount))}</td>
              <td><select className="system-select compact" value={order.status} onChange={(event) => change(order.id, 'status', { status: event.target.value })}><option>Pending</option><option>Processing</option><option disabled={order.payment_status !== 'Paid'}>Completed</option><option>Cancelled</option></select></td>
              <td>{admin ? <select className="system-select compact" value={order.payment_status} onChange={(event) => change(order.id, 'payment', { paymentStatus: event.target.value })}><option>Unpaid</option><option>Paid</option><option>Refunded</option></select> : <StatusBadge value={order.payment_status} />}</td>
              <td><select className="system-select compact" value={order.assigned_partner_id || ''} onChange={(event) => assign(order.id, Number(event.target.value))}><option value="">Unassigned</option>{partners.map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}</select></td>
              <td><StatusBadge value={order.delivery_status || 'Preparing'} /></td>
              <td><div className="table-action-row"><button type="button" className="system-button ghost" onClick={() => setSelectedOrder(order)}><Eye size={14} /> View</button><Link className="system-button ghost" to={`/orders/${order.id}/messages`}><MessageSquareText size={14} /> Msg</Link>{admin && order.status !== 'Cancelled' && <button type="button" className="system-button ghost danger-text" onClick={() => cancelOrder(order)}><Trash2 size={14} /> Delete</button>}</div></td>
            </tr>
          ))}</tbody></table></div>
        ) : <EmptyState title="No orders in the queue" description="New customer orders will appear here." />}
      </Panel>
    </AppShell>
  );
}
