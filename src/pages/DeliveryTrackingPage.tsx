import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Compass,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Phone,
  RefreshCw,
  Search,
  Truck,
  WifiOff,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { ErrorBanner, Panel, StatusBadge } from '../components/ui/SystemUi';
import { api, getSession } from '../lib/api';
import DeliveryMap from '../components/delivery/DeliveryMap';

type TrackingSnapshot = {
  order_id: number;
  cake_name: string;
  amount: number;
  delivery_status: string;
  tracking_active: boolean;
  driver: {
    id: number;
    name: string;
    phone: string | null;
  } | null;
  current_location: {
    latitude: number;
    longitude: number;
    speed: number;
    heading: number;
    accuracy: number;
    updated_at: string;
  } | null;
  pickup: {
    latitude: number;
    longitude: number;
  };
  destination: {
    latitude: number;
    longitude: number;
    address: string;
  };
  route_geometry: {
    type: string;
    coordinates: [number, number][]; // [lon, lat]
  } | null;
  eta_minutes: number | null;
  remaining_distance_km: number | null;
  route_state: 'ON_ROUTE' | 'POSSIBLY_OFF_ROUTE' | 'REROUTING' | null;
  started_at: string | null;
  arrived_at: string | null;
  delivered_at: string | null;
};

type DriverLocation = {
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  accuracy?: number;
  updated_at?: string;
};

const stages = ['PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'ARRIVED', 'DELIVERED'];

function formatStageLabel(stage: string) {
  const map: Record<string, string> = {
    PLACED: 'Order Placed',
    CONFIRMED: 'Order Confirmed',
    PREPARING: 'Preparing in Bakery',
    Preparing: 'Preparing in Bakery',
    READY_FOR_PICKUP: 'Ready for Pickup',
    Ready: 'Ready for Pickup',
    ASSIGNED_TO_DRIVER: 'Assigned to Driver',
    PICKED_UP: 'Cake Picked Up',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    'Out for delivery': 'Out for Delivery',
    NEAR_CUSTOMER: 'Arriving Shortly',
    ARRIVED: 'Driver Arrived Outside',
    DELIVERED: 'Cake Delivered',
    Delivered: 'Cake Delivered',
    CANCELLED: 'Order Cancelled',
  };
  return map[stage] || stage;
}

export default function DeliveryTrackingPage() {
  const [searchParams] = useSearchParams();
  const initialId = searchParams.get('order') || searchParams.get('id') || '';

  const [idInput, setIdInput] = useState(initialId);
  const [activeOrderId, setActiveOrderId] = useState<number | null>(initialId ? Number(initialId) : null);
  const [tracking, setTracking] = useState<TrackingSnapshot | null>(null);
  const [liveDriverLocation, setLiveDriverLocation] = useState<DriverLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Socket & Reconnection State
  const [connected, setConnected] = useState(false);
  const [lastUpdateTimestamp, setLastUpdateTimestamp] = useState<number | null>(null);
  const [staleSeconds, setStaleSeconds] = useState<number>(0);
  const socketRef = useRef<Socket | null>(null);

  const fetchTracking = async (orderId: number) => {
    setError('');
    setLoading(true);
    try {
      const data = await api<TrackingSnapshot>(`/deliveries/${orderId}/tracking`);
      setTracking(data);
      setLiveDriverLocation(normalizeDriverLocation(data.current_location));
      setLastUpdateTimestamp(Date.now());
      setStaleSeconds(0);
    } catch (err) {
      setTracking(null);
      setError(err instanceof Error ? err.message : 'Delivery tracking details not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeOrderId) return undefined;
    const timer = window.setTimeout(() => void fetchTracking(activeOrderId), 0);
    return () => window.clearTimeout(timer);
  }, [activeOrderId]);

  // Socket.IO Realtime Telemetry Connection
  useEffect(() => {
    if (!activeOrderId) return;
    const session = getSession();
    const origin = import.meta.env.VITE_API_URL?.replace(/\/api$/, '') || 'http://localhost:5000';

    socketRef.current?.removeAllListeners();
    socketRef.current?.disconnect();
    const socket = io(origin, {
      auth: { token: session?.token },
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join-delivery', activeOrderId, (res: { ok: boolean; message?: string; deliveryId?: number }) => {
        if (!res.ok) setError(res.message || 'Could not join live tracking stream');
      });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('reconnect', () => {
      setConnected(true);
      window.setTimeout(() => void fetchTracking(activeOrderId), 0);
    });

    socket.on('delivery:location', (payload: {
      delivery_id: number;
      latitude: number;
      longitude: number;
      speed: number;
      heading: number;
      eta_minutes: number;
      remaining_distance_km: number;
      route_state: 'ON_ROUTE' | 'POSSIBLY_OFF_ROUTE' | 'REROUTING';
      recorded_at: string;
    }) => {
      const location = normalizeDriverLocation(payload);
      if (!location) return;

      setLiveDriverLocation(location);
      setLastUpdateTimestamp(Date.parse(location.updated_at || '') || Date.now());
      setStaleSeconds(0);

      setTracking((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          eta_minutes: payload.eta_minutes ?? prev.eta_minutes,
          remaining_distance_km: payload.remaining_distance_km ?? prev.remaining_distance_km,
          route_state: payload.route_state ?? prev.route_state,
          current_location: {
            latitude: location.latitude,
            longitude: location.longitude,
            speed: location.speed || 0,
            heading: location.heading || 0,
            accuracy: location.accuracy || 10,
            updated_at: location.updated_at || new Date().toISOString(),
          },
        };
      });
    });

    socket.on('delivery:status', (payload: { delivery_id: number; status: string }) => {
      setTracking((prev) => (prev ? { ...prev, delivery_status: payload.status } : prev));
      window.setTimeout(() => void fetchTracking(activeOrderId), 0);
    });

    socket.on('delivery:route', (payload: {
      delivery_id: number;
      route_geometry: { type: string; coordinates: [number, number][] };
      eta_minutes: number;
      remaining_distance_km: number;
      route_state?: 'ON_ROUTE' | 'POSSIBLY_OFF_ROUTE' | 'REROUTING';
    }) => {
      setTracking((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          route_geometry: payload.route_geometry,
          eta_minutes: payload.eta_minutes,
          remaining_distance_km: payload.remaining_distance_km,
          route_state: payload.route_state || 'ON_ROUTE',
        };
      });
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [activeOrderId]);

  // Connection Loss & Stale Data Clock
  useEffect(() => {
    const timer = setInterval(() => {
      if (lastUpdateTimestamp) {
        setStaleSeconds(Math.floor((Date.now() - lastUpdateTimestamp) / 1000));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lastUpdateTimestamp]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const idNum = Number(idInput.trim());
    if (idNum && idNum > 0) {
      setActiveOrderId(idNum);
    }
  };

  const isLive = tracking && tracking.tracking_active;
  const currentStageIndex = stages.indexOf(tracking?.delivery_status || 'PREPARING');
  const driverLocation = liveDriverLocation || normalizeDriverLocation(tracking?.current_location);

  const prefilledMessage = encodeURIComponent(
    'Hi, I noticed you might have taken a wrong turn on the way with my cake order. Can I help guide you?',
  );

  return (
    <AppShell
      title="Live delivery tracking"
      subtitle="Follow live vehicle telemetry, route progress, and ETA from the bakery to your doorstep."
    >
      <Panel title="Find an order" description="Enter your order confirmation number to open live tracking.">
        <form className="tracking-search" onSubmit={handleSearchSubmit}>
          <div className="search-box tracking-input">
            <Search size={17} />
            <input
              inputMode="numeric"
              value={idInput}
              onChange={(e) => setIdInput(e.target.value)}
              placeholder="Enter numeric order number (e.g. 101)"
              required
            />
          </div>
          <button className="system-button" disabled={loading}>
            {loading ? 'Fetching tracking…' : 'Track delivery'}
          </button>
        </form>
      </Panel>

      {error && <ErrorBanner message={error} />}

      {tracking && (
        <>
          {/* Connection Loss & Stale Signal Banner */}
          {staleSeconds > 30 && isLive && (
            <div className="system-alert warning gps-status-banner">
              <WifiOff size={18} />
              <div>
                <strong>Waiting for driver GPS signal...</strong>
                <p>Last location update received {staleSeconds} seconds ago. Reconnecting to live stream...</p>
              </div>
              <button className="system-button secondary compact" onClick={() => fetchTracking(tracking.order_id)}>
                <RefreshCw size={14} /> Re-sync
              </button>
            </div>
          )}

          {/* Off-Route Alert Banner & Direct Customer Communication */}
          {tracking.route_state !== 'ON_ROUTE' && isLive && (
            <div className="system-alert danger route-off-banner">
              <div className="off-route-head">
                <AlertTriangle size={22} className="animate-bounce" />
                <div>
                  <strong>Route Deviation Alert: Driver appears to be taking an alternate or incorrect route.</strong>
                  <p>Our rerouting engine has updated the expected polyline and recalculated the ETA.</p>
                </div>
              </div>

              <div className="off-route-actions">
                {tracking.driver?.phone && (
                  <a className="system-button compact" href={`tel:${tracking.driver.phone}`}>
                    <Phone size={15} /> Call Driver ({tracking.driver.phone})
                  </a>
                )}
                <Link className="system-button secondary compact" to={`/orders/${tracking.order_id}/messages?default=${prefilledMessage}`}>
                  <MessageSquareText size={15} /> Message Driver Directly
                </Link>
              </div>
            </div>
          )}

          <Panel
            title={`Order #${tracking.order_id} · ${tracking.cake_name}`}
            description={`Delivery Status: ${formatStageLabel(tracking.delivery_status)}`}
            action={<StatusBadge value={tracking.delivery_status} />}
          >
            {/* Status Lifecycle Timeline Pipeline */}
            <div className="delivery-timeline">
              {stages.map((s, i) => {
                const done = i <= currentStageIndex;
                const isCurrent = i === currentStageIndex;
                return (
                  <div className={done ? 'done' : ''} key={s}>
                    <span>
                      {done ? <Check size={14} /> : i === 0 ? <PackageCheck size={14} /> : i === 2 ? <Truck size={14} /> : <MapPin size={14} />}
                    </span>
                    <strong>{formatStageLabel(s)}</strong>
                    <small>{isCurrent ? 'Current Stage' : done ? 'Completed' : 'Upcoming'}</small>
                  </div>
                );
              })}
            </div>

            {/* Live Vector Map Visualizer */}
            <div className="simulated-map">
              <DeliveryMap
                pickup={[tracking.pickup.longitude, tracking.pickup.latitude]}
                destination={[tracking.destination.longitude, tracking.destination.latitude]}
                driver={driverLocation ? [driverLocation.longitude, driverLocation.latitude] : null}
                route={tracking.route_geometry}
                driverLabel={tracking.driver?.name}
                trackingActive={Boolean(isLive)}
              />
              <div className="map-caption-bar">
                <span>
                  <Compass size={14} /> {isLive ? 'Live real-time driver GPS stream active' : 'Tracking preview (stream activates upon driver dispatch)'}
                </span>
                {connected && <span className="live-dot-pill"><span className="dot" /> Socket Connected</span>}
              </div>
            </div>

            {/* ETA & Telemetry Metrics Box */}
            <div className="delivery-estimate-board">
              <div className="metric-box">
                <span>Estimated arrival</span>
                <strong>{tracking.eta_minutes ? `${tracking.eta_minutes} mins` : 'Calculating...'}</strong>
              </div>
              <div className="metric-box">
                <span>Remaining distance</span>
                <strong>{tracking.remaining_distance_km ? `${tracking.remaining_distance_km} km` : '—'}</strong>
              </div>
              <div className="metric-box">
                <span>Assigned driver</span>
                <strong>{tracking.driver?.name || 'Bakery Dispatch'}</strong>
              </div>
              <div className="metric-box">
                <span>Destination address</span>
                <strong className="address-trunc">{tracking.destination.address || 'Customer delivery address'}</strong>
              </div>
            </div>

            {/* Direct Communication Buttons */}
            <div className="tracking-communication-footer">
              {tracking.driver?.phone && (
                <a className="system-button secondary" href={`tel:${tracking.driver.phone}`}>
                  <Phone size={15} /> Call Driver
                </a>
              )}
              <Link className="system-button secondary" to={`/orders/${tracking.order_id}/messages`}>
                <MessageSquareText size={15} /> Open Order Messages
              </Link>
              <Link className="system-button ghost" to="/customer/my-orders">
                <ArrowLeft size={15} /> Back to My Orders
              </Link>
            </div>
          </Panel>
        </>
      )}
    </AppShell>
  );
}

function normalizeDriverLocation(value: unknown): DriverLocation | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const latitude = Number(source.latitude ?? source.lat);
  const longitude = Number(source.longitude ?? source.lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return {
    latitude,
    longitude,
    speed: Number.isFinite(Number(source.speed)) ? Number(source.speed) : undefined,
    heading: Number.isFinite(Number(source.heading)) ? Number(source.heading) : undefined,
    accuracy: Number.isFinite(Number(source.accuracy)) ? Number(source.accuracy) : undefined,
    updated_at: typeof source.updated_at === 'string'
      ? source.updated_at
      : typeof source.recorded_at === 'string'
        ? source.recorded_at
        : undefined,
  };
}
