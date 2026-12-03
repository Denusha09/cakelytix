import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Clock3,
  Eye,
  Flame,
  Layers3,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Printer,
  MessageSquare,
  Calendar,
  Star,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  UserCheck,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import OrderDesignModal, { type StaffOrderDesign } from '../components/orders/OrderDesignModal';
import SavedDesignViewer, { type StaffSavedDesign } from '../components/orders/SavedDesignViewer';
import KitchenOrderTicketModal from '../components/staff/KitchenOrderTicketModal';
import StaffOrderChatModal from '../components/staff/StaffOrderChatModal';
import BakeryInventoryPanel from '../components/staff/BakeryInventoryPanel';
import ProductionScheduleView from '../components/staff/ProductionScheduleView';
import StaffReviewsPanel from '../components/staff/StaffReviewsPanel';
import { EmptyState, ErrorBanner, LoadingState, Panel, StatCard, StatusBadge } from '../components/ui/SystemUi';
import { formatCurrency } from '../config/business';
import { api } from '../lib/api';
import type { CakeDesign } from '../types/cakeDesign';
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
} from '../types/cakeDesign';

type Summary = { total_orders: number; pending_orders: number; processing_orders: number; completed_orders: number };
type StaffOrder = StaffOrderDesign & {
  user_id?: number;
  assigned_partner_id: number | null;
  status: 'Pending' | 'Processing' | 'Completed' | 'Cancelled' | string;
  payment_status: 'Unpaid' | 'Paid' | 'Refunded' | string;
  kitchen_stage_1?: boolean;
  kitchen_stage_2?: boolean;
  kitchen_stage_3?: boolean;
};
type BatchGroup = {
  key: string;
  shape: string;
  size: string;
  flavor: string;
  filling: string;
  texture: string;
  count: number;
  orders: StaffOrder[];
  urgent: number;
};

type ChecklistState = { stage1: boolean; stage2: boolean; stage3: boolean };

const shapeLabel = (shape?: string) => (shape ? shape.replace('-', ' ') : 'unknown shape');
const optionLabel = <T extends { id: string; label: string }>(items: T[], id?: string) =>
  items.find((item) => item.id === id)?.label || id || 'Not specified';

const designOf = (order: StaffOrder): CakeDesign | null => {
  const specification = order.design_specification;
  if (!specification || typeof specification !== 'object') return null;
  try {
    return cakeDesignV2ToLegacy(migrateLegacyDesignToV2(specification, order.cake_name));
  } catch {
    return null;
  }
};

function batchKey(order: StaffOrder) {
  const design = designOf(order);
  if (!design) return `manual-${order.cake_name}`;
  return [design.shape, design.size, design.frostingFlavor, design.filling, design.eggless, design.glutenFree].join('|');
}

function buildBatchGroups(orders: StaffOrder[]): BatchGroup[] {
  const map = new Map<string, BatchGroup>();

  orders.forEach((order) => {
    const design = designOf(order);
    const key = batchKey(order);
    const current = map.get(key) || {
      key,
      shape: design ? shapeLabel(design.shape) : 'manual',
      size: design ? optionLabel(CAKE_SIZES, design.size) : 'custom size',
      flavor: design?.frostingFlavor || order.cake_name,
      filling: design ? optionLabel(FILLINGS, design.filling) : 'review order notes',
      texture: design ? optionLabel(FROSTING_TEXTURES, design.frostingTexture) : 'manual finish',
      count: 0,
      orders: [],
      urgent: 0,
    };
    current.count += 1;
    current.orders.push(order);
    if (order.status === 'Pending') current.urgent += 1;
    map.set(key, current);
  });

  return Array.from(map.values()).sort((a, b) => b.count - a.count || b.urgent - a.urgent);
}

function makeOrderGuide(order: StaffOrder) {
  const design = designOf(order);
  if (!design) {
    return [
      'Review the order manually because no 3D design specification is attached.',
      'Confirm cake name, size, payment state, and delivery notes before starting.',
      'Move the order to Processing after the bakery accepts the job.',
    ];
  }

  const decoration = design.decoration === 'none' ? 'no top decoration' : optionLabel(DECORATIONS, design.decoration);
  const topper = design.topper === 'number' ? `3D number ${design.topperNumber}` : optionLabel(TOPPERS, design.topper);
  const message = design.message.trim() ? `Pipe message: "${design.message.trim()}"` : 'No written message required';

  return [
    `Bake ${design.tiers} ${design.tiers > 1 ? 'tiers' : 'tier'} of ${optionLabel(CAKE_SIZES, design.size)} ${shapeLabel(design.shape)} cake.`,
    `Prepare ${design.frostingFlavor} frosting with ${optionLabel(FILLINGS, design.filling)} filling.`,
    `Level, fill, crumb coat, then apply ${optionLabel(FROSTING_STYLES, design.frostingStyle)} and ${optionLabel(FROSTING_TEXTURES, design.frostingTexture)} finish.`,
    `Apply ${optionLabel(BORDERS, design.borderStyle)} border, ${decoration}, and ${topper}.`,
    message,
  ];
}

function dietaryNotes(design: CakeDesign | null) {
  if (!design) return ['Confirm allergens manually'];
  return [
    design.eggless && 'Eggless',
    design.nutFree && 'Nut-free',
    design.glutenFree && 'Gluten-free',
  ].filter(Boolean) as string[];
}

export default function StaffDashboard() {
  // Navigation Tabs: queue | schedule | inventory | reviews (synced with URL & sidebar)
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: 'queue' | 'schedule' | 'inventory' | 'reviews' =
    tabParam === 'schedule' || tabParam === 'inventory' || tabParam === 'reviews'
      ? tabParam
      : 'queue';

  const setActiveTab = (tab: 'queue' | 'schedule' | 'inventory' | 'reviews') => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tab);
        return next;
      },
      { replace: true }
    );
  };

  const [summary, setSummary] = useState<Summary | null>(null);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<StaffOrder | null>(null);
  const [kotOrder, setKotOrder] = useState<StaffOrder | null>(null);
  const [chatOrder, setChatOrder] = useState<StaffOrder | null>(null);
  const [designs, setDesigns] = useState<StaffSavedDesign[]>([]);
  const [selectedDesign, setSelectedDesign] = useState<StaffSavedDesign | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // 3-Stage Checklist State per Order (persisted in PostgreSQL)
  const [checklists, setChecklists] = useState<Record<number, ChecklistState>>({});

  // CRM Notes & Drawer per Order
  const [expandedCrmId, setExpandedCrmId] = useState<number | null>(null);
  const [crmNotes, setCrmNotes] = useState<Record<number, string>>(() => {
    try {
      const saved = localStorage.getItem('cakelytix-staff-crm-notes');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [customerOrderCounts, setCustomerOrderCounts] = useState<Record<number, number>>({});
  const [savingNoteId, setSavingNoteId] = useState<number | null>(null);

  const orderQuery = () => {
    const params = new URLSearchParams({ limit: search || statusFilter ? '50' : '10' });
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter) params.set('status', statusFilter);
    return `/orders?${params}`;
  };

  const load = () => {
    setLoading(true);
    setError('');
    setSuccess('');
    Promise.all([
      api<Summary>('/admin/dashboard-summary'),
      api<StaffOrder[]>(orderQuery()),
      api<StaffSavedDesign[]>('/staff/designs'),
      api<{ id: number; total_orders: number; notes?: string }[]>('/crm/customers').catch(() => []),
    ])
      .then(([summaryData, orderData, designData, crmData]) => {
        setSummary(summaryData);
        setOrders(orderData);
        setDesigns(designData);

        // Populate real kitchen stage checklist states from database
        const loadedChecklists: Record<number, ChecklistState> = {};
        orderData.forEach((ord) => {
          loadedChecklists[ord.id] = {
            stage1: Boolean(ord.kitchen_stage_1),
            stage2: Boolean(ord.kitchen_stage_2),
            stage3: Boolean(ord.kitchen_stage_3),
          };
        });
        setChecklists(loadedChecklists);

        if (Array.isArray(crmData) && crmData.length > 0) {
          const counts: Record<number, number> = {};
          const notes: Record<number, string> = { ...crmNotes };
          crmData.forEach((c) => {
            counts[c.id] = c.total_orders || 1;
            if (c.notes) notes[c.id] = c.notes;
          });
          setCustomerOrderCounts(counts);
          setCrmNotes(notes);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleChecklistStage = async (orderId: number, stage: 'stage1' | 'stage2' | 'stage3') => {
    const current = checklists[orderId] || { stage1: false, stage2: false, stage3: false };
    const nextVal = !current[stage];
    const updated = { ...current, [stage]: nextVal };

    // Optimistic UI update
    setChecklists((prev) => ({ ...prev, [orderId]: updated }));
    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              kitchen_stage_1: stage === 'stage1' ? nextVal : ord.kitchen_stage_1,
              kitchen_stage_2: stage === 'stage2' ? nextVal : ord.kitchen_stage_2,
              kitchen_stage_3: stage === 'stage3' ? nextVal : ord.kitchen_stage_3,
            }
          : ord
      )
    );

    try {
      await api<{ stage1: boolean; stage2: boolean; stage3: boolean }>(
        `/orders/${orderId}/kitchen-stages`,
        {
          method: 'PATCH',
          body: JSON.stringify({ [stage]: nextVal }),
        }
      );
    } catch (err) {
      // Revert on error
      setChecklists((prev) => ({ ...prev, [orderId]: current }));
      setOrders((prev) =>
        prev.map((ord) =>
          ord.id === orderId
            ? {
                ...ord,
                kitchen_stage_1: current.stage1,
                kitchen_stage_2: current.stage2,
                kitchen_stage_3: current.stage3,
              }
            : ord
        )
      );
      setError(err instanceof Error ? err.message : 'Failed to update kitchen preparation stage');
    }
  };

  const saveCrmNote = async (userId: number | undefined, noteText: string) => {
    if (!userId) return;
    setSavingNoteId(userId);
    try {
      await api(`/crm/customers/${userId}/note`, {
        method: 'PUT',
        body: JSON.stringify({ notes: noteText }),
      }).catch(() => null);

      setCrmNotes((prev) => {
        const next = { ...prev, [userId]: noteText };
        localStorage.setItem('cakelytix-staff-crm-notes', JSON.stringify(next));
        return next;
      });
      setSuccess('Customer internal note saved successfully.');
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      // Still persist locally
      setCrmNotes((prev) => {
        const next = { ...prev, [userId]: noteText };
        localStorage.setItem('cakelytix-staff-crm-notes', JSON.stringify(next));
        return next;
      });
    } finally {
      setSavingNoteId(null);
    }
  };

  const productionOrders = useMemo(
    () => orders.filter((order) => !['Cancelled', 'Completed'].includes(order.status)),
    [orders],
  );
  const batchGroups = useMemo(() => buildBatchGroups(productionOrders), [productionOrders]);
  const paidReady = productionOrders.filter((order) => order.payment_status === 'Paid').length;
  const allergenOrders = productionOrders.filter((order) => dietaryNotes(designOf(order)).length).length;

  const updateStatus = async (order: StaffOrder, status: StaffOrder['status']) => {
    setUpdatingId(order.id);
    setError('');
    setSuccess('');
    try {
      const updated = await api<StaffOrder>(`/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setOrders((current) =>
        current.map((item) => (item.id === order.id ? { ...item, ...updated } : item)),
      );
      setSuccess(
        status === 'Processing'
          ? `Order #${order.id} moved to production. Customer email notification is queued.`
          : `Order #${order.id} completed. Delivery status is now ready and notifications are queued.`,
      );
      Promise.all([
        api<Summary>('/admin/dashboard-summary'),
        api<StaffOrder[]>(orderQuery()),
        api<StaffSavedDesign[]>('/staff/designs'),
      ])
        .then(([summaryData, orderData, designData]) => {
          setSummary(summaryData);
          setOrders(orderData);
          setDesigns(designData);
        })
        .catch(() => undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update production status');
    } finally {
      setUpdatingId(null);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setLoading(true);
    Promise.all([
      api<Summary>('/admin/dashboard-summary'),
      api<StaffOrder[]>('/orders?limit=10'),
      api<StaffSavedDesign[]>('/staff/designs'),
    ])
      .then(([summaryData, orderData, designData]) => {
        setSummary(summaryData);
        setOrders(orderData);
        setDesigns(designData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  return (
    <AppShell
      title="Bakery Production Command Center"
      subtitle="Batch similar cakes, follow guided making steps, manage inventory, and coordinate kitchen shifts."
      actions={
        <button type="button" className="system-button secondary" onClick={load}>
          <RefreshCw size={15} /> Refresh Queue
        </button>
      }
    >
      {/* Modals & Drawers */}
      {selectedOrder && <OrderDesignModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />}
      {selectedDesign && <SavedDesignViewer item={selectedDesign} onClose={() => setSelectedDesign(null)} />}
      {kotOrder && <KitchenOrderTicketModal order={kotOrder} onClose={() => setKotOrder(null)} />}
      {chatOrder && (
        <StaffOrderChatModal
          orderId={chatOrder.id}
          cakeName={chatOrder.cake_name}
          customerName={chatOrder.customer_name}
          onClose={() => setChatOrder(null)}
        />
      )}

      {error && <ErrorBanner message={error} />}
      {success && <p className="success-message production-success-message">{success}</p>}

      {/* Top Functional Navigation Tabs */}
      <nav className="staff-nav-tabs" aria-label="Staff Dashboard Navigation">
        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'queue' ? 'active' : ''}`}
          onClick={() => setActiveTab('queue')}
        >
          <ClipboardList size={16} />
          <span>Active Queue & Batches</span>
          <small className="tab-pill-badge">{productionOrders.length}</small>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'schedule' ? 'active' : ''}`}
          onClick={() => setActiveTab('schedule')}
        >
          <Calendar size={16} />
          <span>Production Schedule</span>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          <Boxes size={16} />
          <span>Bakery Inventory & Stock</span>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          <Star size={16} />
          <span>Customer Reviews</span>
        </button>
      </nav>

      {loading ? (
        <LoadingState />
      ) : (
        <>
          {/* TAB 1: ACTIVE PRODUCTION QUEUE */}
          {activeTab === 'queue' && (
            <>
              <div className="system-grid system-grid-4">
                <StatCard label="Open orders" value={productionOrders.length} detail="Need bakery action" icon={<ClipboardList />} />
                <StatCard label="Waiting" value={summary?.pending_orders || 0} detail="New jobs to accept" icon={<Clock3 />} />
                <StatCard label="In production" value={summary?.processing_orders || 0} detail="Currently baking" icon={<ChefHat />} />
                <StatCard label="Paid ready" value={paidReady} detail="Can complete after finish" icon={<CheckCircle2 />} />
              </div>

              {/* 3-Stage Kitchen Preparation Banner */}
              <div className="system-grid system-grid-3">
                <section className="production-stage-card">
                  <span><Flame size={16} /> Stage 1</span>
                  <h3>Batch bake bases</h3>
                  <p>Group by shape, size, sponge/frosting flavour, filling, and dietary needs before mixing.</p>
                </section>
                <section className="production-stage-card">
                  <span><Layers3 size={16} /> Stage 2</span>
                  <h3>Fill and crumb coat</h3>
                  <p>Work by identical fillings first, then label each cake with order number before chilling.</p>
                </section>
                <section className="production-stage-card">
                  <span><Sparkles size={16} /> Stage 3</span>
                  <h3>Finish individually</h3>
                  <p>Decorations, toppers, messages, allergens, and delivery checks are completed per order.</p>
                </section>
              </div>

              {/* Smart Batch Plan */}
              <Panel title="Smart batch plan" description="The system groups similar cake work so staff can reduce repeated setup time.">
                {batchGroups.length ? (
                  <div className="batch-plan-grid">
                    {batchGroups.map((batch, index) => (
                      <article className="batch-card" key={batch.key}>
                        <div className="batch-card-head">
                          <span className="batch-rank">Batch {index + 1}</span>
                          <strong>{batch.count} cake{batch.count === 1 ? '' : 's'}</strong>
                        </div>
                        <h3>{batch.size} {batch.shape} base</h3>
                        <p>Make these bases together, then assemble each order separately after cooling.</p>
                        <div className="batch-tags">
                          <span>{batch.flavor}</span>
                          <span>{batch.filling}</span>
                          <span>{batch.texture}</span>
                        </div>
                        <div className="batch-orders">
                          {batch.orders.map((order) => (
                            <button key={order.id} type="button" onClick={() => setSelectedOrder(order)}>
                              #{order.id}
                            </button>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No active production batches" description="New customer orders will appear here after checkout." />
                )}
              </Panel>

              {/* Production Alert Strip */}
              <div className="production-alert-strip">
                <div>
                  <AlertTriangle size={18} />
                  <strong>{allergenOrders}</strong>
                  <span>active order{allergenOrders === 1 ? '' : 's'} with dietary/allergen notes</span>
                </div>
                <div>
                  <Boxes size={18} />
                  <strong>{batchGroups.length}</strong>
                  <span>recommended batch group{batchGroups.length === 1 ? '' : 's'} for current queue</span>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <Panel title="Search production queue" description="Latest 10 orders show by default. Search/filter to find older matching production jobs.">
                <div className="dashboard-filter-bar">
                  <div className="search-box">
                    <Search size={16} />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search order, customer, cake…"
                    />
                  </div>
                  <select
                    className="system-select compact"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="">Open statuses</option>
                    <option>Pending</option>
                    <option>Processing</option>
                  </select>
                  <button type="button" className="system-button" onClick={load}>
                    Search / update
                  </button>
                  {(search || statusFilter) && (
                    <button type="button" className="system-button secondary" onClick={clearFilters}>
                      Clear
                    </button>
                  )}
                </div>
              </Panel>

              {/* Guided Order Queue with 3-Stage Checklist & CRM Notes */}
              <Panel
                title="Guided order queue"
                description="Follow the 3-stage kitchen checklist, inspect KOT briefs, and clarify details directly with customers."
                action={
                  <Link className="system-button ghost" to="/orders">
                    Open full order table
                  </Link>
                }
              >
                {productionOrders.length ? (
                  <div className="production-order-grid">
                    {productionOrders.map((order) => {
                      const design = designOf(order);
                      const notes = dietaryNotes(design);
                      const guide = makeOrderGuide(order);
                      const checklist = checklists[order.id] || { stage1: false, stage2: false, stage3: false };
                      const completedStages = [checklist.stage1, checklist.stage2, checklist.stage3].filter(Boolean).length;
                      const progressPct = Math.round((completedStages / 3) * 100);
                      const isCrmExpanded = expandedCrmId === order.id;
                      const customerId = order.user_id;
                      const pastCount = customerId ? customerOrderCounts[customerId] || 1 : 1;
                      const currentNote = customerId ? crmNotes[customerId] || '' : '';

                      return (
                        <article className="production-order-card" key={order.id}>
                          {/* Card Header */}
                          <div className="production-order-head">
                            <div>
                              <span>Order #{order.id}</span>
                              <h3>{order.cake_name}</h3>
                              <small>
                                Customer: <strong>{order.customer_name || 'Valued Customer'}</strong> · {formatCurrency(Number(order.amount))}
                              </small>
                            </div>
                            <StatusBadge value={order.status} />
                          </div>

                          {/* Specification Tags */}
                          <div className="production-spec-line">
                            <span>{design ? `${optionLabel(CAKE_SIZES, design.size)} ${shapeLabel(design.shape)}` : 'Manual cake'}</span>
                            <span>{design ? `${design.tiers} tier${design.tiers > 1 ? 's' : ''}` : 'Review required'}</span>
                            <span>{design ? optionLabel(OCCASIONS, design.occasion) : 'Custom'}</span>
                          </div>

                          {/* Dietary / Allergen Banner */}
                          {notes.length > 0 && (
                            <div className="production-warning">
                              <AlertTriangle size={15} />
                              <span>{notes.join(' / ')}</span>
                            </div>
                          )}

                          {/* 3-STAGE KITCHEN PREPARATION CHECKLIST (Appendix W) */}
                          <div className="kitchen-checklist-box">
                            <div className="checklist-header-row">
                              <span className="checklist-title">
                                <CheckSquare size={13} /> 3-Stage Kitchen Prep
                              </span>
                              <span className="checklist-pct">{progressPct}% complete</span>
                            </div>

                            <div className="checklist-progress-track">
                              <div
                                className={`checklist-progress-bar ${progressPct === 100 ? 'done' : ''}`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>

                            <div className="checklist-stages-list">
                              <label className={`checklist-stage-item ${checklist.stage1 ? 'checked' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={checklist.stage1}
                                  onChange={() => toggleChecklistStage(order.id, 'stage1')}
                                />
                                <span>Stage 1: Batch bake bases</span>
                              </label>

                              <label className={`checklist-stage-item ${checklist.stage2 ? 'checked' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={checklist.stage2}
                                  onChange={() => toggleChecklistStage(order.id, 'stage2')}
                                />
                                <span>Stage 2: Fill & crumb coat</span>
                              </label>

                              <label className={`checklist-stage-item ${checklist.stage3 ? 'checked' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={checklist.stage3}
                                  onChange={() => toggleChecklistStage(order.id, 'stage3')}
                                />
                                <span>Stage 3: Finish & piping</span>
                              </label>
                            </div>
                          </div>

                          {/* Guided Preparation Steps */}
                          <ol className="production-guide-list">
                            {guide.map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ol>

                          {/* CUSTOMER CRM NOTES & DIETARY DETAILS ACCORDION */}
                          <div className="order-crm-drawer">
                            <button
                              type="button"
                              className="order-crm-toggle"
                              onClick={() => setExpandedCrmId(isCrmExpanded ? null : order.id)}
                            >
                              <div className="crm-toggle-left">
                                <UserCheck size={14} />
                                <span>Customer CRM & Dietary Profile</span>
                                <span className="crm-order-pill">{pastCount} Orders</span>
                              </div>
                              {isCrmExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>

                            {isCrmExpanded && (
                              <div className="order-crm-content">
                                <div className="crm-profile-badges">
                                  <span>Customer: <strong>{order.customer_name || 'Valued Customer'}</strong></span>
                                  <span>Dietary: <strong>{notes.length ? notes.join(', ') : 'Standard'}</strong></span>
                                </div>
                                <div className="crm-notes-form">
                                  <label htmlFor={`crm-note-${order.id}`}>Staff Internal Notes:</label>
                                  <textarea
                                    id={`crm-note-${order.id}`}
                                    className="system-textarea compact"
                                    defaultValue={currentNote}
                                    placeholder="Add private kitchen notes (e.g., extra moisture preferred, surprise delivery)…"
                                    onBlur={(e) => saveCrmNote(customerId, e.target.value)}
                                  />
                                  <small className="crm-save-hint">
                                    {savingNoteId === customerId ? 'Saving note…' : 'Notes auto-save on blur'}
                                  </small>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* ACTION BUTTONS (KOT, Chat, 3D, Status) */}
                          <div className="production-card-actions">
                            <button
                              type="button"
                              className="system-button ghost compact"
                              onClick={() => setKotOrder(order)}
                              title="Print 5-Point Kitchen Order Ticket"
                            >
                              <Printer size={14} /> Print KOT
                            </button>

                            <button
                              type="button"
                              className="system-button ghost compact"
                              onClick={() => setChatOrder(order)}
                              title="Clarify design details with customer"
                            >
                              <MessageSquare size={14} /> Clarify
                            </button>

                            <button
                              type="button"
                              className="system-button ghost compact"
                              onClick={() => setSelectedOrder(order)}
                              disabled={!order.design_specification}
                            >
                              <Eye size={14} /> 3D View
                            </button>

                            {order.status === 'Pending' &&
                              (order.payment_status === 'Paid' ? (
                                <button
                                  type="button"
                                  className="system-button compact"
                                  disabled={updatingId === order.id}
                                  onClick={() => updateStatus(order, 'Processing')}
                                >
                                  <ChefHat size={14} /> {updatingId === order.id ? 'Starting…' : 'Start Making'}
                                </button>
                              ) : (
                                <Link
                                  className="system-button secondary compact"
                                  to="/orders"
                                  title="Payment must be confirmed before staff can start making this cake"
                                >
                                  <Clock3 size={14} /> Check Payment
                                </Link>
                              ))}

                            {order.status === 'Processing' &&
                              (order.payment_status === 'Paid' ? (
                                <button
                                  type="button"
                                  className="system-button compact"
                                  disabled={updatingId === order.id}
                                  onClick={() => updateStatus(order, 'Completed')}
                                >
                                  <CheckCircle2 size={14} /> {updatingId === order.id ? 'Completing…' : 'Complete Order'}
                                </button>
                              ) : (
                                <Link
                                  className="system-button secondary compact"
                                  to="/orders"
                                  title="Payment must be confirmed before completion"
                                >
                                  <Clock3 size={14} /> Check Payment
                                </Link>
                              ))}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState title="No active production orders" description="Customer orders will appear here after checkout." />
                )}
              </Panel>

              {/* Customer Saved Designs */}
              <Panel title="Customer saved designs" description="Drafts are visible for review; production starts only after an order is placed.">
                {designs.length ? (
                  <div className="system-table-wrap">
                    <table className="system-table">
                      <thead>
                        <tr>
                          <th>Design</th>
                          <th>Customer</th>
                          <th>Saved</th>
                          <th>Estimated price</th>
                          <th>State</th>
                          <th>Preview</th>
                        </tr>
                      </thead>
                      <tbody>
                        {designs.slice(0, 8).map((design, index) => (
                          <tr key={`staff-design-${design.id}-${index}`}>
                            <td>
                              <strong>{design.name}</strong>
                              <small className="table-sub">Design #{design.id}</small>
                            </td>
                            <td>
                              <strong>{design.customer_name || 'Valued Customer'}</strong>
                              <small className="table-sub">{design.customer_email || 'Direct customer'}</small>
                            </td>
                            <td>{new Date(design.created_at).toLocaleDateString()}</td>
                            <td>{formatCurrency(Number(design.estimated_price))}</td>
                            <td>
                              <StatusBadge value={design.is_ordered ? 'Ordered' : 'Saved draft'} />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="system-button compact"
                                onClick={() => setSelectedDesign(design)}
                              >
                                <Palette size={14} /> View Draft
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState title="No customer designs" description="Designs appear here as soon as a customer saves them." />
                )}
              </Panel>
            </>
          )}

          {/* TAB 2: PRODUCTION SCHEDULE (Daily shifts: Morning, Afternoon, Evening) */}
          {activeTab === 'schedule' && (
            <ProductionScheduleView
              orders={orders}
              onSelectOrder={(ord) => setSelectedOrder(ord)}
              onPrintKOT={(ord) => setKotOrder(ord)}
            />
          )}

          {/* TAB 3: BAKERY INVENTORY MANAGEMENT */}
          {activeTab === 'inventory' && <BakeryInventoryPanel />}

          {/* TAB 4: CUSTOMER FEEDBACK & REVIEWS */}
          {activeTab === 'reviews' && <StaffReviewsPanel />}
        </>
      )}
    </AppShell>
  );
}
