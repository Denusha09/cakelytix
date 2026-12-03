import { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Sun,
  Sunset,
  Moon,
  Printer,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import type { StaffOrderDesign } from '../orders/OrderDesignModal';
import { formatCurrency } from '../../config/business';
import { StatusBadge } from '../ui/SystemUi';

type StaffOrder = StaffOrderDesign & {
  assigned_partner_id: number | null;
  status: string;
  payment_status: string;
};

interface ProductionScheduleViewProps {
  orders: StaffOrder[];
  onSelectOrder: (order: StaffOrder) => void;
  onPrintKOT: (order: StaffOrder) => void;
}

type ShiftType = 'morning' | 'afternoon' | 'evening';

const SHIFT_CONFIG: Record<
  ShiftType,
  { label: string; hours: string; focus: string; icon: typeof Sun; color: string }
> = {
  morning: {
    label: 'Morning Shift',
    hours: '06:00 - 11:00',
    focus: 'Base Sponge Baking · Mixing Batters · Oven Deck Batching · Cooling Racks',
    icon: Sun,
    color: '#d97706',
  },
  afternoon: {
    label: 'Afternoon Shift',
    hours: '11:00 - 15:00',
    focus: 'Filling & Leveling · Buttercream Dams · Layer Stacking · Crumb Coating & Chilling',
    icon: Sunset,
    color: '#c8553d',
  },
  evening: {
    label: 'Evening Shift',
    hours: '15:00 - 19:00',
    focus: 'Finishing & Textures · Custom Piping & Messages · 3D Toppers · Final QC & Boxing',
    icon: Moon,
    color: '#7c3aed',
  },
};

export default function ProductionScheduleView({
  orders,
  onSelectOrder,
  onPrintKOT,
}: ProductionScheduleViewProps) {
  const [dateFilter, setDateFilter] = useState<'today' | 'tomorrow' | 'all'>('today');
  const [activeShift, setActiveShift] = useState<ShiftType | 'all'>('all');

  // Filter active production orders
  const activeOrders = useMemo(
    () => orders.filter((o) => !['Completed', 'Cancelled'].includes(o.status)),
    [orders]
  );

  // Group orders into shifts deterministically (by order id and status)
  // Pending orders prioritize Morning baking, while Processing orders move to Afternoon / Evening
  const shiftGroups = useMemo(() => {
    const morning: StaffOrder[] = [];
    const afternoon: StaffOrder[] = [];
    const evening: StaffOrder[] = [];

    activeOrders.forEach((order, idx) => {
      if (order.status === 'Pending') {
        morning.push(order);
      } else if (idx % 2 === 0) {
        afternoon.push(order);
      } else {
        evening.push(order);
      }
    });

    return { morning, afternoon, evening };
  }, [activeOrders]);

  const displayedShifts = (['morning', 'afternoon', 'evening'] as ShiftType[]).filter(
    (shift) => activeShift === 'all' || activeShift === shift
  );

  return (
    <div className="production-schedule-container">
      {/* Schedule Control Toolbar */}
      <div className="schedule-toolbar">
        <div className="schedule-tabs-row">
          <div className="schedule-pill-group">
            <button
              type="button"
              className={`schedule-tab-pill ${dateFilter === 'today' ? 'active' : ''}`}
              onClick={() => setDateFilter('today')}
            >
              <Calendar size={14} /> Today's Kitchen Schedule
            </button>
            <button
              type="button"
              className={`schedule-tab-pill ${dateFilter === 'tomorrow' ? 'active' : ''}`}
              onClick={() => setDateFilter('tomorrow')}
            >
              Tomorrow's Prep Queue
            </button>
            <button
              type="button"
              className={`schedule-tab-pill ${dateFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDateFilter('all')}
            >
              All Active Production ({activeOrders.length})
            </button>
          </div>

          <div className="schedule-shift-filters">
            <span>Filter Shift:</span>
            <select
              className="system-select compact"
              value={activeShift}
              onChange={(e) => setActiveShift(e.target.value as ShiftType | 'all')}
            >
              <option value="all">All 3 Shifts</option>
              <option value="morning">Morning (Baking)</option>
              <option value="afternoon">Afternoon (Filling)</option>
              <option value="evening">Evening (Finishing)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3 Shifts Timeline Grid */}
      <div className="schedule-shifts-grid">
        {displayedShifts.map((shiftKey) => {
          const config = SHIFT_CONFIG[shiftKey];
          const shiftOrders = shiftGroups[shiftKey];
          const Icon = config.icon;

          return (
            <section className="schedule-shift-column" key={shiftKey}>
              <div className="shift-column-header">
                <div className="shift-title-row">
                  <div className="shift-icon-wrap" style={{ color: config.color }}>
                    <Icon size={18} />
                  </div>
                  <div>
                    <h3 className="shift-name">{config.label}</h3>
                    <span className="shift-hours"><Clock size={12} /> {config.hours}</span>
                  </div>
                </div>
                <span className="shift-order-count">
                  {shiftOrders.length} Cake{shiftOrders.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="shift-focus-banner">
                <strong>Kitchen Target:</strong> {config.focus}
              </div>

              <div className="shift-orders-list">
                {shiftOrders.length === 0 ? (
                  <div className="shift-empty-box">
                    <p>No cakes allocated to this shift.</p>
                  </div>
                ) : (
                  shiftOrders.map((order) => {
                    const isEggless = order.cake_name.toLowerCase().includes('eggless');
                    return (
                      <article className="shift-order-item" key={order.id}>
                        <div className="shift-item-head">
                          <div>
                            <span className="shift-order-num">Order #{order.id}</span>
                            <h4 className="shift-cake-title">{order.cake_name}</h4>
                            <small className="shift-cust-name">Customer: {order.customer_name || 'Valued Customer'}</small>
                          </div>
                          <StatusBadge value={order.status} />
                        </div>

                        <div className="shift-item-meta">
                          <span>{formatCurrency(Number(order.amount))}</span>
                          <span>{order.payment_status}</span>
                          {isEggless && (
                            <span className="shift-item-dietary">
                              <AlertTriangle size={11} /> Eggless
                            </span>
                          )}
                        </div>

                        <div className="shift-item-actions">
                          <button
                            type="button"
                            className="system-button ghost compact"
                            onClick={() => onSelectOrder(order)}
                          >
                            <Eye size={13} /> View 3D
                          </button>
                          <button
                            type="button"
                            className="system-button secondary compact"
                            onClick={() => onPrintKOT(order)}
                          >
                            <Printer size={13} /> KOT Ticket
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
