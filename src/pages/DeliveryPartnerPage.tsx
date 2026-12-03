import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Cake,
  CheckCircle2,
  Clock3,
  Compass,
  Eye,
  History,
  MapPin,
  MessageSquare,
  Navigation,
  PackageCheck,
  Pause,
  Phone,
  Play,
  Radio,
  RefreshCw,
  Route,
  Search,
  ShieldCheck,
  Truck,
  UserRound,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { EmptyState, ErrorBanner, LoadingState, Panel, StatCard, StatusBadge } from '../components/ui/SystemUi';
import { formatCurrency } from '../config/business';
import { api } from '../lib/api';
import DeliveryHandoverModal from '../components/delivery/DeliveryHandoverModal';
import DeliveryOrderChatModal from '../components/delivery/DeliveryOrderChatModal';

type DeliveryTab = 'active' | 'route' | 'history' | 'telemetry';

type DeliveryStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'ASSIGNED_TO_DRIVER'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'NEAR_CUSTOMER'
  | 'ARRIVED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'DELIVERY_FAILED'
  | 'Preparing'
  | 'Ready'
  | 'Out for delivery'
  | 'Delivered';

type DesignSpec = {
  size?: string;
  shape?: string;
  tiers?: number;
  flavor?: string;
  filling?: string;
  frosting?: string;
  message?: string;
  dietary?: string[];
};

type Task = {
  order_id: number;
  cake_name: string;
  amount: number;
  order_status: string;
  payment_status: string;
  delivery_address: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  delivery_status: DeliveryStatus;
  estimated_time: string | null;
  simulated_latitude: number | null;
  simulated_longitude: number | null;
  destination_latitude?: number | null;
  destination_longitude?: number | null;
  destination_instructions?: string | null;
  created_at: string;
  updated_at: string;
  delivered_at?: string | null;
  proof_signature?: string | null;
  proof_photo?: string | null;
  design_name: string | null;
  design_specification: DesignSpec | null;
};

const stages: DeliveryStatus[] = ['PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'ARRIVED', 'DELIVERED'];

function googleMapsDirUrl(lat?: number | null, lng?: number | null, address?: string) {
  if (lat && lng) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || '')}`;
}

function cleanPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const str = raw.trim();
  if (!str || str.startsWith('enc:v1:')) return null;
  return str;
}

function cleanAddress(raw: string | null | undefined): string {
  if (!raw) return 'Address on file';
  const str = raw.trim();
  if (str.startsWith('enc:v1:')) return 'Decrypted delivery destination on file';
  return str;
}

function specSummary(spec: DesignSpec | null) {
  if (!spec) return ['Design details available in order record'];
  return [
    spec.size ? `${spec.size} cake` : '',
    spec.shape ? `${spec.shape} shape` : '',
    spec.tiers ? `${spec.tiers} tier${spec.tiers > 1 ? 's' : ''}` : '',
    spec.flavor ? `${spec.flavor} flavor` : '',
    spec.filling ? `${spec.filling} filling` : '',
  ].filter(Boolean);
}

export default function DeliveryPartnerPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [successToast, setSuccessToast] = useState('');
  const [search, setSearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('');

  // Tabbed Navigation (URL search param synchronized)
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: DeliveryTab =
    tabParam === 'route' || tabParam === 'history' || tabParam === 'telemetry'
      ? tabParam
      : 'active';

  const setActiveTab = (tab: DeliveryTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === 'active') {
        next.delete('tab');
      } else {
        next.set('tab', tab);
      }
      return next;
    });
  };

  // Continuous Geolocation Watcher state (Appendix FF)
  const [activeTrackingId, setActiveTrackingId] = useState<number | null>(null);
  const [pausedTrackingId, setPausedTrackingId] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [lastPosition, setLastPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [lastUploadAt, setLastUploadAt] = useState<number | null>(null);
  const [pageHidden, setPageHidden] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastPostTimeRef = useRef<number>(0);

  // Active Modals
  const [handoverTask, setHandoverTask] = useState<Task | null>(null);
  const [chatTask, setChatTask] = useState<Task | null>(null);

  const taskQuery = () => {
    const params = new URLSearchParams({ limit: search || deliveryFilter ? '50' : '20' });
    if (search.trim()) params.set('search', search.trim());
    if (deliveryFilter) params.set('deliveryStatus', deliveryFilter);
    return `/delivery-partner/tasks?${params}`;
  };

  const load = (clearError = true) => {
    if (clearError) setError('');
    return api<Task[]>(taskQuery())
      .then(setTasks)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load delivery tasks'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const onVisibility = () => setPageHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Continuous GPS watch position worker (Appendix FF: 3s telemetry intervals)
  const startGpsWatch = (orderId: number) => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    setActiveTrackingId(orderId);
    setPausedTrackingId(null);
    setError('');

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, speed, heading } = pos.coords;
        setGpsAccuracy(Math.round(accuracy));
        setLastPosition({ lat: latitude, lng: longitude });

        const now = Date.now();
        // Throttle telemetry posts every 3.0 seconds
        if (now - lastPostTimeRef.current >= 3000) {
          lastPostTimeRef.current = now;
          api(`/deliveries/${orderId}/location`, {
            method: 'POST',
            body: JSON.stringify({
              latitude,
              longitude,
              accuracy: Math.round(accuracy),
              speed: speed || 0,
              heading: heading || 0,
              recordedAt: new Date(pos.timestamp).toISOString(),
            }),
          }).then(() => setLastUploadAt(Date.now())).catch((err) => {
            console.warn('Telemetry post failed:', err.message);
          });
        }
      },
      (err) => {
        setError(`GPS error: ${err.message}`);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
    );
    watchIdRef.current = id;
  };

  const pauseGpsWatch = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (activeTrackingId) {
      setPausedTrackingId(activeTrackingId);
    }
    setActiveTrackingId(null);
  };

  const stopGpsWatch = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setActiveTrackingId(null);
    setPausedTrackingId(null);
    setGpsAccuracy(null);
  };

  const activeTasks = useMemo(
    () => tasks.filter((task) => !['DELIVERED', 'Delivered', 'CANCELLED'].includes(task.delivery_status)),
    [tasks],
  );
  const readyTasks = useMemo(
    () => tasks.filter((task) => ['Ready', 'READY_FOR_PICKUP', 'ASSIGNED_TO_DRIVER'].includes(task.delivery_status)),
    [tasks],
  );
  const outTasks = useMemo(
    () => tasks.filter((task) => ['Out for delivery', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'PICKED_UP'].includes(task.delivery_status)),
    [tasks],
  );
  const deliveredTasks = useMemo(
    () => tasks.filter((task) => ['Delivered', 'DELIVERED'].includes(task.delivery_status)),
    [tasks],
  );

  const routeQueue = useMemo(
    () => activeTasks.filter((task) => ['Ready', 'READY_FOR_PICKUP', 'ASSIGNED_TO_DRIVER', 'OUT_FOR_DELIVERY', 'Out for delivery', 'NEAR_CUSTOMER', 'ARRIVED'].includes(task.delivery_status)),
    [activeTasks],
  );

  const startDelivery = async (task: Task) => {
    setSavingId(task.order_id);
    setError('');
    try {
      if (['ASSIGNED_TO_DRIVER', 'READY_FOR_PICKUP', 'Ready'].includes(task.delivery_status)) {
        await api(`/deliveries/${task.order_id}/pickup`, { method: 'POST' });
      }
      await api(`/deliveries/${task.order_id}/start`, { method: 'POST' });
      startGpsWatch(task.order_id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start delivery');
    } finally {
      setSavingId(null);
    }
  };

  const markArrived = async (task: Task) => {
    setSavingId(task.order_id);
    setError('');
    try {
      await api(`/deliveries/${task.order_id}/arrived`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status to arrived');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <AppShell
      title="Delivery partner command center"
      subtitle="Collect finished cakes, stream live GPS telemetry, protect the order during travel, and confirm safe handover."
      actions={
        <div className="action-row">
          {activeTrackingId ? (
            <span className="gps-live-pill">
              <Compass className="animate-spin" size={14} /> GPS Live (Order #{activeTrackingId})
              {gpsAccuracy !== null && ` ±${gpsAccuracy}m`}
            </span>
          ) : pausedTrackingId ? (
            <span className="gps-paused-pill">
              <Pause size={14} /> GPS Paused (Order #{pausedTrackingId})
            </span>
          ) : null}
          <button className="system-button secondary" onClick={() => load()}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      }
    >
      {error && <ErrorBanner message={error} />}

      {successToast && (
        <div className="system-alert success" style={{ marginBottom: 16 }}>
          <CheckCircle2 size={16} />
          <span>{successToast}</span>
        </div>
      )}

      {/* Top Telemetry Strip if GPS Active or Paused */}
      {activeTrackingId && (
        <div className="system-alert info gps-status-banner">
          <div className="gps-info">
            <Compass size={18} className="animate-spin" />
            <div>
              <strong>Live Driver GPS Stream Active for Order #{activeTrackingId} | Posting telemetry every 3s | Accuracy: ±{gpsAccuracy !== null ? `${gpsAccuracy}m` : '...'}</strong>
              {lastPosition && (
                <p style={{ margin: '4px 0 0', fontSize: '11px', opacity: 0.9 }}>
                  Current Coordinates: {lastPosition.lat.toFixed(5)}, {lastPosition.lng.toFixed(5)}
                  {lastUploadAt && ` · Last uploaded: ${new Date(lastUploadAt).toLocaleTimeString()}`}
                </p>
              )}
            </div>
          </div>
          <button className="system-button secondary compact" onClick={pauseGpsWatch}>
            <Pause size={14} /> Emergency Pause GPS
          </button>
        </div>
      )}

      {pausedTrackingId && !activeTrackingId && (
        <div className="system-alert warning gps-status-banner">
          <div className="gps-info">
            <Pause size={18} />
            <div>
              <strong>Driver GPS Stream Paused for Order #{pausedTrackingId}</strong>
              <p style={{ margin: '4px 0 0', fontSize: '11px' }}>
                Live GPS telemetry is currently paused. Tap Resume GPS to continue streaming real-time location to customer tracking.
              </p>
            </div>
          </div>
          <button className="system-button compact" onClick={() => startGpsWatch(pausedTrackingId)}>
            <Play size={14} /> Resume GPS Stream
          </button>
        </div>
      )}

      {pageHidden && activeTrackingId && (
        <div className="system-alert warning">
          This browser may pause GPS while the phone is locked or this tab is backgrounded. Keep the delivery page visible for the most reliable updates.
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="system-grid system-grid-4">
        <StatCard label="Assigned" value={tasks.length} detail="Total deliveries" icon={<Truck />} />
        <StatCard label="Ready pickup" value={readyTasks.length} detail="Waiting at bakery" icon={<PackageCheck />} />
        <StatCard label="On road" value={outTasks.length} detail="Customer is waiting" icon={<Navigation />} />
        <StatCard label="Completed" value={deliveredTasks.length} detail="Delivered orders" icon={<CheckCircle2 />} />
      </div>

      {/* Operational Tab Selector Navigation */}
      <nav className="staff-nav-tabs" aria-label="Delivery Partner Navigation" style={{ marginTop: 20 }}>
        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'active' ? 'active' : ''}`}
          onClick={() => setActiveTab('active')}
        >
          <Truck size={16} />
          <span>Active Deliveries</span>
          <small className="tab-pill-badge">{activeTasks.length}</small>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'route' ? 'active' : ''}`}
          onClick={() => setActiveTab('route')}
        >
          <MapPin size={16} />
          <span>Today's Route & Map</span>
          <small className="tab-pill-badge">{routeQueue.length}</small>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={16} />
          <span>Delivery History</span>
          <small className="tab-pill-badge">{deliveredTasks.length}</small>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'telemetry' ? 'active' : ''}`}
          onClick={() => setActiveTab('telemetry')}
        >
          <ShieldCheck size={16} />
          <span>GPS Telemetry & Safety</span>
          {activeTrackingId && <span className="tab-live-dot" />}
        </button>
      </nav>

      {/* =========================================================================
          TAB 1: ACTIVE DELIVERIES
          ========================================================================= */}
      {activeTab === 'active' && (
        <>
          <Panel title="Search & filter active deliveries" description="Assigned cakes waiting for bakery pickup or currently en route.">
            <div className="dashboard-filter-bar">
              <div className="search-box">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search order, customer, cake"
                />
              </div>
              <select
                className="system-select compact"
                value={deliveryFilter}
                onChange={(event) => setDeliveryFilter(event.target.value)}
              >
                <option value="">All active stages</option>
                {stages.filter(s => !['DELIVERED', 'Delivered'].includes(s)).map((stage) => (
                  <option key={stage} value={stage}>{stage}</option>
                ))}
              </select>
              <button className="system-button" onClick={() => load()}>Search / update</button>
              {(search || deliveryFilter) && (
                <button
                  className="system-button secondary"
                  onClick={() => { setSearch(''); setDeliveryFilter(''); load(); }}
                >
                  Clear
                </button>
              )}
            </div>
          </Panel>

          <Panel
            title="Assigned cake deliveries"
            description="Use guided action buttons to update customer, start GPS stream, and confirm safe handover."
          >
            {loading ? (
              <LoadingState />
            ) : activeTasks.length ? (
              <div className="delivery-command-grid">
                {activeTasks.map((task) => {
                  const spec = specSummary(task.design_specification);
                  const status = task.delivery_status;
                  const isTrackingThis = activeTrackingId === task.order_id;
                  const isDelivered = ['Delivered', 'DELIVERED'].includes(status);
                  const isOut = ['Out for delivery', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER'].includes(status);
                  const isArrived = status === 'ARRIVED';
                  const customerPhone = cleanPhone(task.customer_phone);

                  return (
                    <article className="delivery-command-card" key={task.order_id}>
                      <div className="delivery-card-head">
                        <div>
                          <span className="delivery-kicker">Order #{task.order_id}</span>
                          <h3>{task.cake_name}</h3>
                          <p>{task.design_name || 'Custom cake delivery'}</p>
                        </div>
                        <StatusBadge value={status} />
                      </div>

                      <div className="delivery-mini-grid">
                        <span><Cake size={15} /> {formatCurrency(Number(task.amount || 0))}</span>
                        <span><Clock3 size={15} /> {new Date(task.created_at).toLocaleDateString()}</span>
                        <span><ShieldCheck size={15} /> {task.payment_status}</span>
                        <span><PackageCheck size={15} /> {task.order_status}</span>
                      </div>

                      {/* Customer Contact & Call Action */}
                      <div className="delivery-customer-box">
                        <div><UserRound size={16} /><strong>{task.customer_name}</strong></div>
                        <p><MapPin size={15} /> {cleanAddress(task.delivery_address)}</p>
                        {task.destination_instructions && <p><AlertTriangle size={15} /> Instructions: {task.destination_instructions}</p>}
                        <div className="delivery-customer-actions">
                          {customerPhone ? (
                            <a
                              href={`tel:${customerPhone}`}
                              className="system-button secondary compact call-customer-btn"
                              title={`Call customer at ${customerPhone}`}
                            >
                              <Phone size={14} /> Call Customer ({customerPhone})
                            </a>
                          ) : (
                            <span className="no-phone-badge">No direct phone on file</span>
                          )}
                          <button
                            type="button"
                            className="system-button secondary compact chat-customer-btn"
                            onClick={() => setChatTask(task)}
                          >
                            <MessageSquare size={14} /> Chat with Customer
                          </button>
                        </div>
                      </div>

                      <div className="delivery-spec-list">
                        {spec.map((item) => <span key={item}>{item}</span>)}
                        {task.design_specification?.dietary?.length ? <span>Dietary: {task.design_specification.dietary.join(', ')}</span> : null}
                        {task.design_specification?.message ? <span>Message: “{task.design_specification.message}”</span> : null}
                      </div>

                      {/* Cake Handling & Safety Guidance Banner (Appendices CC & EE) */}
                      <div className="delivery-care-note">
                        <AlertTriangle size={16} />
                        <span>
                          <strong>Bakery Transit Safety:</strong> Keep cake level, avoid direct heat, drive smoothly, and verify recipient name before handover.
                        </span>
                      </div>

                      <div className="delivery-card-actions">
                        <a
                          className="system-button secondary"
                          href={googleMapsDirUrl(task.destination_latitude, task.destination_longitude, task.delivery_address)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Route size={15} /> Turn-by-Turn Map
                        </a>

                        <Link
                          to={`/delivery-tracking?order=${task.order_id}`}
                          className="system-button secondary"
                          title="View in-app route geometry & live ETA"
                        >
                          <Navigation size={15} /> Live Route & ETA
                        </Link>

                        {!isDelivered && !isOut && !isArrived && (
                          <button
                            className="system-button"
                            disabled={savingId === task.order_id}
                            onClick={() => startDelivery(task)}
                          >
                            <Play size={15} /> Pick Up & Start Delivery
                          </button>
                        )}

                        {isOut && (
                          <>
                            {!isTrackingThis ? (
                              <button className="system-button secondary" onClick={() => startGpsWatch(task.order_id)}>
                                <Compass size={15} /> Resume GPS Stream
                              </button>
                            ) : (
                              <button className="system-button secondary" onClick={pauseGpsWatch}>
                                <Pause size={15} /> Pause GPS
                              </button>
                            )}
                            <button
                              className="system-button"
                              disabled={savingId === task.order_id}
                              onClick={() => markArrived(task)}
                            >
                              <MapPin size={15} /> I Have Arrived
                            </button>
                          </>
                        )}

                        {isArrived && (
                          <button
                            className="system-button success-btn"
                            disabled={savingId === task.order_id}
                            onClick={() => setHandoverTask(task)}
                          >
                            <CheckCircle2 size={15} /> Confirm Handover & Delivered
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No active deliveries pending"
                description="When new cake orders are assigned and ready at the bakery, they will appear here."
              />
            )}
          </Panel>
        </>
      )}

      {/* =========================================================================
          TAB 2: TODAY'S ROUTE & MAP
          ========================================================================= */}
      {activeTab === 'route' && (
        <Panel
          title="Today’s delivery route stops"
          description={routeQueue.length ? `${routeQueue.length} active delivery stop${routeQueue.length > 1 ? 's' : ''} in route sequence` : 'No active cakes on road yet'}
          action={
            routeQueue.length > 0 ? (
              <span className="delivery-kicker" style={{ margin: 0 }}>
                {routeQueue.length} Active Stop{routeQueue.length > 1 ? 's' : ''}
              </span>
            ) : undefined
          }
        >
          {loading ? (
            <LoadingState />
          ) : routeQueue.length ? (
            <div className="delivery-route-board">
              {routeQueue.map((task, index) => {
                const customerPhone = cleanPhone(task.customer_phone);
                return (
                  <article className="delivery-route-stop" key={task.order_id}>
                    <span className="delivery-stop-number">{index + 1}</span>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong>Order #{task.order_id} · {task.customer_name}</strong>
                        <StatusBadge value={task.delivery_status} />
                      </div>
                      <p><MapPin size={14} /> {cleanAddress(task.delivery_address)}</p>
                      {task.destination_instructions && (
                        <p style={{ color: 'var(--portal-accent)', fontWeight: 600 }}>
                          <AlertTriangle size={13} /> {task.destination_instructions}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {customerPhone && (
                        <a
                          href={`tel:${customerPhone}`}
                          className="system-button secondary compact"
                          title={`Call ${task.customer_name}`}
                        >
                          <Phone size={14} /> Call
                        </a>
                      )}
                      <button
                        type="button"
                        className="system-button secondary compact"
                        onClick={() => setChatTask(task)}
                        title="Chat with customer"
                      >
                        <MessageSquare size={14} /> Chat
                      </button>
                      <a
                        className="system-button secondary compact"
                        href={googleMapsDirUrl(task.destination_latitude, task.destination_longitude, task.delivery_address)}
                        target="_blank"
                        rel="noreferrer"
                        title="Open in Google Maps Navigation"
                      >
                        <Route size={14} /> Turn-by-turn map
                      </a>
                      <Link
                        to={`/delivery-tracking?order=${task.order_id}`}
                        className="system-button compact"
                        title="View live Mapbox route, driver coordinates & ETA"
                      >
                        <Eye size={14} /> Live Route & ETA
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No stops on road yet"
              description="Orders transitioned to 'Ready for Pickup' or 'Out for Delivery' will populate your daily route sequence."
            />
          )}
        </Panel>
      )}

      {/* =========================================================================
          TAB 3: DELIVERY HISTORY & COMPLETED
          ========================================================================= */}
      {activeTab === 'history' && (
        <Panel
          title="Delivery history & completed handovers"
          description="Permanent record of cakes successfully delivered and verified with customer signatures."
        >
          {loading ? (
            <LoadingState />
          ) : deliveredTasks.length ? (
            <div className="system-table-wrap">
              <table className="system-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Cake Name</th>
                    <th>Customer & Address</th>
                    <th>Amount</th>
                    <th>Handover Verification</th>
                    <th>Delivered At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveredTasks.map((task) => (
                    <tr key={task.order_id}>
                      <td>
                        <strong>#{task.order_id}</strong>
                      </td>
                      <td>
                        <div>
                          <strong>{task.cake_name}</strong>
                          <small className="table-sub">{task.design_name || 'Custom cake'}</small>
                        </div>
                      </td>
                      <td>
                        <div>
                          <strong>{task.customer_name}</strong>
                          <small className="table-sub">{cleanAddress(task.delivery_address)}</small>
                        </div>
                      </td>
                      <td>
                        <strong>{formatCurrency(Number(task.amount || 0))}</strong>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#2b7a4b', fontWeight: 700, fontSize: 12 }}>
                          <CheckCircle2 size={14} />
                          {task.proof_signature || 'Handed over in-person'}
                        </span>
                      </td>
                      <td>
                        <small>{new Date(task.updated_at || task.created_at).toLocaleString()}</small>
                      </td>
                      <td>
                        <div className="table-action-row">
                          <Link
                            to={`/delivery-tracking?order=${task.order_id}`}
                            className="system-button ghost compact"
                            title="View completed tracking route"
                          >
                            <Eye size={13} /> Route Record
                          </Link>
                          <button
                            type="button"
                            className="system-button ghost compact"
                            onClick={() => setChatTask(task)}
                            title="Review chat messages"
                          >
                            <MessageSquare size={13} /> Messages
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No delivered orders yet"
              description="Completed delivery handovers will be archived in this operational history log."
            />
          )}
        </Panel>
      )}

      {/* =========================================================================
          TAB 4: GPS TELEMETRY & SAFETY STANDARDS
          ========================================================================= */}
      {activeTab === 'telemetry' && (
        <>
          <Panel
            title="Live GPS telemetry telemetry control"
            description="Driver GPS streaming status, transmission frequency, and audit readings (Appendix FF)."
          >
            {activeTrackingId ? (
              <div className="system-alert info gps-status-banner" style={{ margin: 0 }}>
                <div className="gps-info">
                  <Compass size={22} className="animate-spin" />
                  <div>
                    <strong style={{ fontSize: 15 }}>
                      Live Driver GPS Stream Active for Order #{activeTrackingId}
                    </strong>
                    <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                      Posting telemetry packets every 3.0 seconds to customer tracking room.
                    </p>
                    <div style={{ display: 'flex', gap: 18, marginTop: 8, flexWrap: 'wrap', fontSize: 12 }}>
                      <span><strong>Signal Accuracy:</strong> ±{gpsAccuracy !== null ? `${gpsAccuracy}m` : 'Measuring...'}</span>
                      {lastPosition && (
                        <span><strong>Coordinates:</strong> {lastPosition.lat.toFixed(5)}, {lastPosition.lng.toFixed(5)}</span>
                      )}
                      {lastUploadAt && (
                        <span><strong>Last Upload:</strong> {new Date(lastUploadAt).toLocaleTimeString()}</span>
                      )}
                    </div>
                  </div>
                </div>
                <button className="system-button secondary" onClick={pauseGpsWatch}>
                  <Pause size={15} /> Emergency Pause GPS
                </button>
              </div>
            ) : pausedTrackingId ? (
              <div className="system-alert warning gps-status-banner" style={{ margin: 0 }}>
                <div className="gps-info">
                  <Pause size={22} />
                  <div>
                    <strong style={{ fontSize: 15 }}>GPS Stream Paused for Order #{pausedTrackingId}</strong>
                    <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                      Telemetry transmission is currently suspended. Resume GPS stream to continue broadcasting real-time location.
                    </p>
                  </div>
                </div>
                <button className="system-button" onClick={() => startGpsWatch(pausedTrackingId)}>
                  <Play size={15} /> Resume GPS Stream
                </button>
              </div>
            ) : (
              <div style={{ padding: '24px 20px', background: '#fbf7f4', borderRadius: 14, border: '1px solid var(--portal-line)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <Radio size={18} color="var(--portal-accent)" />
                  <strong style={{ fontSize: 15 }}>GPS Telemetry Inactive</strong>
                </div>
                <p style={{ color: 'var(--portal-muted)', fontSize: 13, lineHeight: 1.5, margin: 0 }}>
                  GPS telemetry streaming automatically activates when you pick up a cake and tap <strong>“Pick Up & Start Delivery”</strong> on an assigned delivery card. Location coordinates are transmitted every 3s directly to the customer's Mapbox tracking view.
                </p>
              </div>
            )}
          </Panel>

          <Panel
            title="Bakery transit safety guidance & protocol"
            description="Operational standards for multi-tier cake handling, vehicle climate, and smooth transit (Appendices CC & EE)."
          >
            <div className="info-cards" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
              <div className="info-card" style={{ padding: 20 }}>
                <h2 style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldCheck size={18} color="var(--portal-accent)" />
                  Level Positioning
                </h2>
                <p style={{ fontSize: 13, color: 'var(--portal-muted)', lineHeight: 1.5 }}>
                  Always position the cake box on a completely level, non-slip surface in the vehicle. Never place boxes on sloped passenger seats or stack items on top.
                </p>
              </div>

              <div className="info-card" style={{ padding: 20 }}>
                <h2 style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertTriangle size={18} color="#d97706" />
                  Climate & Sun Protection
                </h2>
                <p style={{ fontSize: 13, color: 'var(--portal-muted)', lineHeight: 1.5 }}>
                  Keep the vehicle cabin cool (&lt; 21°C) with air conditioning. Protect the cake box from direct solar heat through windows to prevent frosting melting.
                </p>
              </div>

              <div className="info-card" style={{ padding: 20 }}>
                <h2 style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Navigation size={18} color="var(--portal-accent)" />
                  Smooth Driving Dynamics
                </h2>
                <p style={{ fontSize: 13, color: 'var(--portal-muted)', lineHeight: 1.5 }}>
                  Drive smoothly with gradual acceleration, gentle braking, and low-speed turns. Avoid potholes, speed bumps, and rapid steering corrections that disrupt cake dowels.
                </p>
              </div>
            </div>
          </Panel>

          <Panel title="Cake delivery execution checklist" description="Operational safety standards for driver execution.">
            <div className="delivery-checklist-grid">
              <span><b>1</b> Verify order number, cake name, and customer name before loading.</span>
              <span><b>2</b> Ensure box is level, cool, and secured in vehicle.</span>
              <span><b>3</b> Open turn-by-turn map before leaving the bakery premises.</span>
              <span><b>4</b> Tap “Pick Up & Start Delivery” to activate live customer GPS stream.</span>
              <span><b>5</b> Tap “I Have Arrived” when parked outside the destination.</span>
              <span><b>6</b> Complete handover checklist and confirm recipient signature.</span>
            </div>
          </Panel>
        </>
      )}

      {/* Appendix EE: Delivery Handover Confirmation Modal */}
      {handoverTask && (
        <DeliveryHandoverModal
          orderId={handoverTask.order_id}
          cakeName={handoverTask.cake_name}
          customerName={handoverTask.customer_name}
          deliveryAddress={cleanAddress(handoverTask.delivery_address)}
          onClose={() => setHandoverTask(null)}
          onSuccess={() => {
            if (activeTrackingId === handoverTask.order_id || pausedTrackingId === handoverTask.order_id) {
              stopGpsWatch();
            }
            setHandoverTask(null);
            setSuccessToast(`Order #${handoverTask.order_id} has been safely handed over and marked as Delivered!`);
            void load();
            window.setTimeout(() => setSuccessToast(''), 6000);
          }}
        />
      )}

      {/* Direct Order Communication Drawer */}
      {chatTask && (
        <DeliveryOrderChatModal
          orderId={chatTask.order_id}
          cakeName={chatTask.cake_name}
          customerName={chatTask.customer_name}
          onClose={() => setChatTask(null)}
        />
      )}
    </AppShell>
  );
}
