import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Cake,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Gift,
  LayoutDashboard,
  MessageSquareText,
  Navigation,
  Package,
  Palette,
  Pencil,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { ProtectedImage } from '../components/common/ProtectedImage';
import { EmptyState, ErrorBanner, LoadingState, Panel, StatCard, StatusBadge } from '../components/ui/SystemUi';
import CakePreviewModal from '../components/studio/CakePreviewModal';
import { api, getSession } from '../lib/api';
import { formatCurrency } from '../config/business';
import { calculatePriceBreakdown } from '../lib/cakePricing';
import { migrateLegacyDesignToV2, type CakeDesignVersion } from '../types/cakeDesign';
import './DashboardStyles.css';

type CustomerTab = 'overview' | 'orders' | 'designs' | 'loyalty' | 'profile';

type Order = {
  id: number;
  cake_name: string;
  amount: number;
  status: string;
  payment_status: string;
  delivery_status: string;
  created_at: string;
  kitchen_stage_1?: boolean;
  kitchen_stage_2?: boolean;
  kitchen_stage_3?: boolean;
  estimated_time?: string | null;
  feedback_rating?: number | null;
  feedback_comments?: string | null;
  delivery_address?: string;
};

type SavedDesign = {
  id: number;
  name: string;
  specification: CakeDesignVersion;
  estimated_price: number;
  created_at: string;
  is_ordered: boolean;
  preview_image_url?: string;
  preview_thumbnail_url?: string;
  preview_status?: 'not_generated' | 'generating' | 'ready' | 'outdated' | 'failed';
  preview_prompt?: string;
  design_hash?: string;
};

type Transaction = {
  id: number;
  transaction_type: string;
  points: number;
  description: string;
  created_at: string;
};

type RewardsData = {
  points: number;
  qualifying_spend: number;
  earned_points: number;
  redeemed_points: number;
  history: Transaction[];
};

type ProfileData = {
  name: string;
  email: string;
  phone: string;
  address: string;
};

type PreferencesData = {
  occasion: string;
  flavor: string;
  dietaryNeeds: string;
};

export default function CustomerDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const session = getSession();

  // Tab State
  const tabParam = searchParams.get('tab') as CustomerTab;
  const activeTab: CustomerTab =
    tabParam === 'orders' || tabParam === 'designs' || tabParam === 'loyalty' || tabParam === 'profile'
      ? tabParam
      : 'overview';

  const switchTab = (tab: CustomerTab) => {
    setSearchParams({ tab });
  };

  // Main Data States
  const [orders, setOrders] = useState<Order[]>([]);
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [rewards, setRewards] = useState<RewardsData | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [preferences, setPreferences] = useState<PreferencesData>({ occasion: '', flavor: '', dietaryNeeds: '' });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successToast, setSuccessToast] = useState('');
  const [selectedPreviewDesign, setSelectedPreviewDesign] = useState<SavedDesign | null>(null);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);

  // Orders Tab Filter States
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('');

  // Review Modal State
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComments, setReviewComments] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Rewards Redeem State
  const [redeemPoints, setRedeemPoints] = useState(100);
  const [redeeming, setRedeeming] = useState(false);

  // Dietary Toggles State
  const [eggless, setEggless] = useState(false);
  const [nutFree, setNutFree] = useState(false);
  const [glutenFree, setGlutenFree] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboardData = async () => {
    try {
      const [ordersRes, designsRes, rewardsRes, profileRes, prefsRes] = await Promise.all([
        api<Order[]>('/orders?limit=50'),
        api<SavedDesign[]>('/designs'),
        api<RewardsData>('/rewards'),
        api<ProfileData>('/profile'),
        api<PreferencesData>('/preferences'),
      ]);
      setOrders(ordersRes);
      setDesigns(designsRes);
      setRewards(rewardsRes);
      setProfile(profileRes);
      setPreferences(prefsRes);

      const needs = (prefsRes.dietaryNeeds || '').toLowerCase();
      setEggless(needs.includes('eggless'));
      setNutFree(needs.includes('nut-free') || needs.includes('nut free') || needs.includes('nut'));
      setGlutenFree(needs.includes('gluten-free') || needs.includes('gluten free') || needs.includes('gluten'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customer workspace data');
    } finally {
      setLoading(false);
    }
  };

  // Initial Data Fetch
  useEffect(() => {
    void loadDashboardData();
  }, []);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (deliveryFilter && (o.delivery_status || 'Preparing') !== deliveryFilter) return false;
      if (orderSearch.trim()) {
        const query = orderSearch.toLowerCase();
        const matchesName = o.cake_name.toLowerCase().includes(query);
        const matchesId = String(o.id).includes(query);
        if (!matchesName && !matchesId) return false;
      }
      return true;
    });
  }, [orders, statusFilter, deliveryFilter, orderSearch]);

  // Derived KPI Metrics
  const activeOrders = useMemo(
    () => orders.filter((o) => !['Completed', 'Cancelled'].includes(o.status)),
    [orders]
  );
  const activeOrder = activeOrders[0] || null;

  const totalSpent = useMemo(() => {
    if (rewards && rewards.qualifying_spend > 0) return rewards.qualifying_spend;
    return orders.filter((o) => o.payment_status === 'Paid').reduce((sum, o) => sum + Number(o.amount), 0);
  }, [orders, rewards]);

  const currentPoints = rewards?.points || 0;
  const currentTier = currentPoints >= 10000 ? 'Gold' : currentPoints >= 5000 ? 'Silver' : 'Member';
  const pointsToNextTier = currentPoints >= 10000 ? 0 : currentPoints >= 5000 ? 10000 - currentPoints : 5000 - currentPoints;
  const tierProgressPercent =
    currentPoints >= 10000
      ? 100
      : currentPoints >= 5000
      ? Math.min(100, Math.round(((currentPoints - 5000) / 5000) * 100))
      : Math.min(100, Math.round((currentPoints / 5000) * 100));

  // Actions
  const handleDirectOrder = async (designId: number) => {
    try {
      setError('');
      await api('/cart', {
        method: 'POST',
        body: JSON.stringify({ designId }),
      });
      navigate('/customer/cart');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add design to cart');
    }
  };

  const handleDeleteDesign = async (design: SavedDesign) => {
    if (design.is_ordered) return;
    if (!confirm(`Are you sure you want to delete "${design.name}"?`)) return;
    try {
      setError('');
      await api(`/designs/${design.id}`, { method: 'DELETE' });
      setDesigns((current) => current.filter((d) => d.id !== design.id));
      setSuccessToast(`Design "${design.name}" was removed.`);
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete design');
    }
  };

  const handleRegeneratePreview = async (targetDesign: SavedDesign) => {
    setIsGeneratingPreview(true);
    try {
      const res = await api<{
        success: boolean;
        previewImageUrl: string;
        previewThumbnailUrl?: string;
        previewPrompt: string;
        previewStatus: 'ready' | 'outdated' | 'failed';
        designHash: string;
      }>(`/designs/${targetDesign.id}/generate-preview`, { method: 'POST' });

      const updated = {
        preview_image_url: res.previewImageUrl,
        preview_thumbnail_url: res.previewThumbnailUrl || res.previewImageUrl,
        preview_status: res.previewStatus,
        preview_prompt: res.previewPrompt,
        design_hash: res.designHash,
      };

      setDesigns((prev) =>
        prev.map((d) => (d.id === targetDesign.id ? { ...d, ...updated } : d))
      );
      if (selectedPreviewDesign && selectedPreviewDesign.id === targetDesign.id) {
        setSelectedPreviewDesign((prev) => (prev ? { ...prev, ...updated } : null));
      }
      setSuccessToast(`2D preview updated for "${targetDesign.name}".`);
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate 2D preview');
    } finally {
      setIsGeneratingPreview(false);
    }
  };

  const openReviewModal = (order: Order) => {
    setReviewOrder(order);
    setReviewRating(order.feedback_rating || 5);
    setReviewComments(order.feedback_comments || '');
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    setSubmittingReview(true);
    setError('');
    try {
      await api('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          orderId: reviewOrder.id,
          rating: reviewRating,
          comments: reviewComments.trim(),
        }),
      });
      setSuccessToast(`Thank you! Your feedback for Order #${reviewOrder.id} has been recorded.`);
      setTimeout(() => setSuccessToast(''), 4000);
      setReviewOrder(null);
      await loadDashboardData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save feedback');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleRedeemPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (redeemPoints < 100) {
      setError('Minimum redemption is 100 Star Points');
      return;
    }
    setRedeeming(true);
    setError('');
    try {
      await api('/rewards/redeem', {
        method: 'POST',
        body: JSON.stringify({ points: redeemPoints }),
      });
      setSuccessToast(`Successfully redeemed ${redeemPoints} Star Points!`);
      setTimeout(() => setSuccessToast(''), 4000);
      await loadDashboardData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Redemption failed');
    } finally {
      setRedeeming(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setError('');
    try {
      const activeNeeds: string[] = [];
      if (eggless) activeNeeds.push('Eggless');
      if (nutFree) activeNeeds.push('Nut-free');
      if (glutenFree) activeNeeds.push('Gluten-free');
      const dietaryString = activeNeeds.join(', ');

      const [updatedProfile, updatedPrefs] = await Promise.all([
        api<ProfileData>('/profile', {
          method: 'PUT',
          body: JSON.stringify({
            name: profile.name,
            phone: profile.phone || '',
            address: profile.address || '',
          }),
        }),
        api<PreferencesData>('/preferences', {
          method: 'PUT',
          body: JSON.stringify({
            occasion: preferences.occasion || '',
            flavor: preferences.flavor || '',
            dietaryNeeds: dietaryString,
          }),
        }),
      ]);

      setProfile(updatedProfile);
      setPreferences(updatedPrefs);
      setSuccessToast('Profile and dietary preferences updated successfully.');
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const exportPersonalData = async () => {
    try {
      const data = await api<object>('/profile/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cakelytix-data-${session?.user?.id || 'customer'}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export personal data');
    }
  };

  const userName = session?.user?.name ? session.user.name.split(' ')[0] : 'Valued Customer';

  return (
    <AppShell
      title={`Welcome back, ${userName}! 🎂`}
      subtitle="Track your bespoke cake creations, live deliveries, saved 3D concepts, and Star Points."
      actions={
        <Link className="system-button" to="/customer/design-studio">
          <Palette size={16} /> Open 3D Studio
        </Link>
      }
    >
      {error && <ErrorBanner message={error} />}
      {successToast && (
        <div className="system-alert success" style={{ marginBottom: 16 }}>
          <CheckCircle2 size={16} />
          <span>{successToast}</span>
        </div>
      )}

      {/* Top Shared KPI Summary Cards */}
      <div className="system-grid system-grid-4" style={{ marginBottom: 20 }}>
        <StatCard
          label="Active Orders"
          value={activeOrders.length}
          detail={activeOrders.length === 1 ? '1 cake in progress' : `${activeOrders.length} cakes in progress`}
          icon={<Truck />}
        />
        <StatCard
          label="Lifetime Spend"
          value={formatCurrency(totalSpent)}
          detail="Qualifying completed orders"
          icon={<Cake />}
        />
        <StatCard
          label="Saved 3D Designs"
          value={designs.length}
          detail="Custom concepts in vault"
          icon={<Palette />}
        />
        <StatCard
          label="Loyalty Balance"
          value={`${currentPoints.toLocaleString()} pts`}
          detail={`${currentTier} Membership Tier`}
          icon={<Award />}
        />
      </div>

      {/* Operational Tab Selector Navigation */}
      <nav className="staff-nav-tabs" aria-label="Customer Workspace Navigation">
        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => switchTab('overview')}
        >
          <LayoutDashboard size={16} />
          <span>Dashboard Overview</span>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => switchTab('orders')}
        >
          <Package size={16} />
          <span>My Orders & Tracking</span>
          {activeOrders.length > 0 && <small className="tab-pill-badge">{activeOrders.length} active</small>}
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'designs' ? 'active' : ''}`}
          onClick={() => switchTab('designs')}
        >
          <Cake size={16} />
          <span>Saved 3D Designs</span>
          <small className="tab-pill-badge">{designs.length}</small>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'loyalty' ? 'active' : ''}`}
          onClick={() => switchTab('loyalty')}
        >
          <Award size={16} />
          <span>Loyalty & Rewards</span>
          <small className="tab-pill-badge">{currentPoints.toLocaleString()} pts</small>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => switchTab('profile')}
        >
          <Settings size={16} />
          <span>Profile & Preferences</span>
        </button>
      </nav>

      {/* =========================================================================
          TAB 1: OVERVIEW
          ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="tab-content">
          {/* Active Delivery Status Banner (Appendices M & N) */}
          {activeOrder ? (
            <div className="customer-delivery-banner">
              <div className="delivery-banner-left">
                <div className="delivery-banner-icon">
                  <Truck size={24} />
                </div>
                <div className="delivery-banner-info">
                  <h4>
                    Active Delivery for Order #{activeOrder.id}: {activeOrder.cake_name}
                    <StatusBadge value={activeOrder.status} />
                    <StatusBadge value={activeOrder.delivery_status || 'Preparing'} />
                  </h4>
                  <p>
                    {activeOrder.delivery_status === 'OUT_FOR_DELIVERY' || activeOrder.delivery_status === 'NEAR_CUSTOMER'
                      ? 'Cake is on the road with driver. Follow live GPS coordinates and telemetry.'
                      : activeOrder.kitchen_stage_3
                      ? 'Finished detailing and royal icing. Staged for driver collection.'
                      : activeOrder.kitchen_stage_2
                      ? 'Currently in kitchen: Layering, fillings, and crumb coat in progress.'
                      : 'Currently in kitchen: Sponge baking and temperature cooling.'}
                    {activeOrder.estimated_time && ` · ETA: ${activeOrder.estimated_time}`}
                  </p>
                </div>
              </div>
              <div className="delivery-banner-action">
                <Link className="system-button" to={`/delivery-tracking?order=${activeOrder.id}`}>
                  <Navigation size={15} /> Track Driver GPS
                </Link>
              </div>
            </div>
          ) : (
            <div
              className="system-alert info"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Sparkles size={20} color="#c8553d" />
                <div>
                  <strong>All caught up! No cakes currently in the baking or delivery pipeline.</strong>
                  <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#6b4d45' }}>
                    Ready to surprise someone special? Launch the 3D studio to start customizing.
                  </p>
                </div>
              </div>
              <Link className="system-button compact" to="/customer/design-studio">
                <Palette size={14} /> Start a Design
              </Link>
            </div>
          )}

          {/* Quick Action Pills */}
          <div className="customer-quick-pills">
            <Link className="customer-quick-pill" to="/customer/design-studio">
              <Palette size={15} color="#c8553d" /> Launch 3D Studio
            </Link>
            <Link
              className="customer-quick-pill"
              to={activeOrder ? `/delivery-tracking?order=${activeOrder.id}` : '/delivery-tracking'}
            >
              <Truck size={15} color="#c8553d" /> Track Active Order
            </Link>
            <Link className="customer-quick-pill" to="/cakes">
              <ShoppingBag size={15} color="#c8553d" /> Browse Cake Catalog
            </Link>
            <button type="button" className="customer-quick-pill" onClick={() => switchTab('loyalty')}>
              <Gift size={15} color="#c8553d" /> Redeem Star Points
            </button>
          </div>

          <div className="system-grid system-grid-2">
            {/* Recent Orders Snippet */}
            <Panel
              title="Recent Cake Orders"
              description="Your latest custom bakery orders and statuses"
              action={
                <button type="button" className="system-button ghost" onClick={() => switchTab('orders')}>
                  View all <ArrowRight size={14} />
                </button>
              }
            >
              {loading ? (
                <LoadingState />
              ) : orders.length ? (
                <div className="system-table-wrap">
                  <table className="system-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Cake Name</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 4).map((o) => (
                        <tr key={o.id}>
                          <td>
                            <strong>#{o.id}</strong>
                          </td>
                          <td>{o.cake_name}</td>
                          <td>{new Date(o.created_at).toLocaleDateString()}</td>
                          <td>{formatCurrency(Number(o.amount))}</td>
                          <td>
                            <StatusBadge value={o.status} />
                          </td>
                          <td>
                            <Link className="system-button ghost compact" to={`/delivery-tracking?order=${o.id}`}>
                              <Truck size={13} /> Track
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="No cake orders yet"
                  description="Open our 3D customizer to craft and order your first cake."
                />
              )}
            </Panel>

            {/* Latest Saved 3D Design Preview */}
            <Panel
              title="Latest Saved 3D Design"
              description="Pick up where you left off or order directly"
              action={
                <button type="button" className="system-button ghost" onClick={() => switchTab('designs')}>
                  All designs <ArrowRight size={14} />
                </button>
              }
            >
              {loading ? (
                <LoadingState />
              ) : designs.length > 0 ? (
                (() => {
                  const latest = designs[0];
                  const designV2 = migrateLegacyDesignToV2(latest.specification, latest.name);
                  const firstTier = designV2.tiers[0];
                  const priceBreakdown = calculatePriceBreakdown(designV2);
                  const hasPending = priceBreakdown.hasPendingPricing;

                  return (
                    <article className="design-card" style={{ height: 'auto' }}>
                      <div
                        className="design-card-visual"
                        style={{
                          background: '#fff5f2',
                          height: '140px',
                          position: 'relative',
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {latest.preview_thumbnail_url || latest.preview_image_url ? (
                          <ProtectedImage
                            src={latest.preview_thumbnail_url || latest.preview_image_url}
                            alt={latest.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            fallback={<Cake size={44} color="#c8553d" />}
                          />
                        ) : (
                          <Cake size={44} color="#c8553d" />
                        )}
                        {latest.preview_status === 'ready' && (
                          <span style={{ position: 'absolute', top: 6, right: 6, background: '#10b981', color: '#fff', fontSize: '9px', fontWeight: 700, padding: '2px 6px', borderRadius: '999px' }}>
                            2D Ready
                          </span>
                        )}
                        {latest.preview_status === 'outdated' && (
                          <span style={{ position: 'absolute', top: 6, right: 6, background: '#f59e0b', color: '#fff', fontSize: '9px', fontWeight: 700, padding: '2px 6px', borderRadius: '999px' }}>
                            2D Outdated
                          </span>
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '11px', color: '#8c6d62', textTransform: 'uppercase' }}>
                            Saved {new Date(latest.created_at).toLocaleDateString()}
                          </span>
                          <span className={`system-badge ${latest.is_ordered ? 'badge-completed' : hasPending ? 'badge-warning' : 'badge-neutral'}`} style={{ fontSize: '10px' }}>
                            {latest.is_ordered ? 'Ordered' : hasPending ? 'Pending Review' : 'Draft Concept'}
                          </span>
                        </div>
                        <h3 style={{ margin: '4px 0 8px', fontSize: '18px' }}>{latest.name}</h3>
                        <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#666' }}>
                          {designV2.tiers.length} Tier{designV2.tiers.length > 1 ? 's' : ''} ({firstTier?.shape || 'round'}) ·{' '}
                          {firstTier?.spongeFlavorId || 'Vanilla'} Sponge · {designV2.weightKg} kg
                        </p>
                        <strong style={{ fontSize: '18px', color: '#c8553d', display: 'block', marginBottom: 14 }}>
                          {formatCurrency(Number(latest.estimated_price))}
                        </strong>
                        <div className="design-card-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          <Link className="system-button" to={`/customer/design-studio?design=${latest.id}`}>
                            <Pencil size={14} /> Open in 3D Studio
                          </Link>
                          <button
                            type="button"
                            className="system-button secondary"
                            onClick={() => setSelectedPreviewDesign(latest)}
                            title="View realistic 2D AI preview and details"
                          >
                            <Eye size={14} /> 2D Preview
                          </button>
                          <button
                            type="button"
                            className="system-button secondary"
                            onClick={() => handleDirectOrder(latest.id)}
                            disabled={latest.is_ordered || hasPending}
                            title={hasPending ? 'Pending bakery price review' : latest.is_ordered ? 'Already ordered' : 'Direct Order'}
                          >
                            <ShoppingCart size={14} /> Direct Order
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })()
              ) : (
                <EmptyState
                  title="No saved 3D designs yet"
                  description="Use the 3D Studio to explore tiers, frostings, and flavors."
                />
              )}
            </Panel>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: MY ORDERS & TRACKING (Appendices K & L)
          ========================================================================= */}
      {activeTab === 'orders' && (
        <div className="tab-content">
          {/* Order Search & Filtering Toolbar */}
          <Panel title="Filter & Search Orders" description="Search past cakes or filter by baking and delivery stages">
            <div className="dashboard-filter-bar">
              <div className="search-box">
                <Search size={16} />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search by cake name or order #..."
                />
              </div>
              <select
                className="system-select compact"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Order Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Processing">Processing</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <select
                className="system-select compact"
                value={deliveryFilter}
                onChange={(e) => setDeliveryFilter(e.target.value)}
              >
                <option value="">All Delivery Stages</option>
                <option value="Preparing">Preparing in Bakery</option>
                <option value="Ready">Ready for Pickup</option>
                <option value="Out for delivery">Out for Delivery</option>
                <option value="Delivered">Delivered</option>
              </select>
              {(orderSearch || statusFilter || deliveryFilter) && (
                <button
                  type="button"
                  className="system-button ghost compact"
                  onClick={() => {
                    setOrderSearch('');
                    setStatusFilter('');
                    setDeliveryFilter('');
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </Panel>

          {/* Orders Detailed List with Progressive Kitchen Stepper */}
          <Panel
            title="Order History & Kitchen Milestones"
            description={`Showing ${filteredOrders.length} order${filteredOrders.length === 1 ? '' : 's'}`}
          >
            {loading ? (
              <LoadingState />
            ) : filteredOrders.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {filteredOrders.map((order) => {
                  const isCompleted = order.status === 'Completed';
                  const isCancelled = order.status === 'Cancelled';
                  const stage1Done = isCompleted || Boolean(order.kitchen_stage_1);
                  const stage2Done = isCompleted || Boolean(order.kitchen_stage_2);
                  const stage3Done = isCompleted || Boolean(order.kitchen_stage_3);
                  const inTransit =
                    ['OUT_FOR_DELIVERY', 'Out for delivery', 'NEAR_CUSTOMER', 'ARRIVED', 'PICKED_UP'].includes(
                      order.delivery_status
                    );
                  const delivered = isCompleted || ['DELIVERED', 'Delivered'].includes(order.delivery_status);

                  return (
                    <article
                      key={order.id}
                      style={{
                        background: '#fff',
                        borderRadius: 16,
                        border: '1px solid rgba(200, 85, 61, 0.15)',
                        padding: 20,
                        boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          flexWrap: 'wrap',
                          gap: 12,
                          marginBottom: 12,
                        }}
                      >
                        <div>
                          <span style={{ fontSize: '12px', color: '#8c6d62', fontWeight: 600 }}>
                            Order #{order.id} · Placed on {new Date(order.created_at).toLocaleDateString()}
                          </span>
                          <h3 style={{ margin: '4px 0 6px', fontSize: '18px', color: '#2d1810' }}>
                            {order.cake_name}
                          </h3>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '16px', color: '#c8553d' }}>
                              {formatCurrency(Number(order.amount))}
                            </strong>
                            <StatusBadge value={order.payment_status} />
                            <StatusBadge value={order.status} />
                            <StatusBadge value={order.delivery_status || 'Preparing'} />
                          </div>
                        </div>

                        <div className="table-action-row">
                          <Link className="system-button ghost compact" to={`/delivery-tracking?order=${order.id}`}>
                            <Truck size={14} /> Track Driver GPS
                          </Link>
                          <Link className="system-button ghost compact" to={`/orders/${order.id}/messages`}>
                            <MessageSquareText size={14} /> Messages
                          </Link>
                          {isCompleted ? (
                            <button
                              type="button"
                              className="system-button ghost compact"
                              onClick={() => openReviewModal(order)}
                            >
                              <Star size={14} />{' '}
                              {order.feedback_rating ? `${order.feedback_rating}★ Reviewed` : 'Leave Review'}
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {/* Progressive 4-Stage Kitchen & Delivery Stepper (Appendices K & L) */}
                      {!isCancelled && (
                        <div className="kitchen-stepper-wrap">
                          <div className="kitchen-stepper-title">
                            <Clock size={12} />
                            <span>Live Kitchen Preparation & Delivery Progress</span>
                          </div>
                          <div className="kitchen-stepper-steps">
                            {/* Step 1: Baking */}
                            <div className={`kitchen-step ${stage1Done ? 'completed' : order.status === 'Processing' ? 'active' : 'pending'}`}>
                              <div className="kitchen-step-dot">{stage1Done ? <Check size={12} /> : '1'}</div>
                              <div className="kitchen-step-text">
                                <strong>Baking & Cooling</strong>
                                <small>{stage1Done ? 'Finished' : order.status === 'Processing' ? 'In Oven' : 'Queued'}</small>
                              </div>
                            </div>

                            {/* Step 2: Crumb Coat */}
                            <div className={`kitchen-step ${stage2Done ? 'completed' : stage1Done && !stage2Done ? 'active' : 'pending'}`}>
                              <div className="kitchen-step-dot">{stage2Done ? <Check size={12} /> : '2'}</div>
                              <div className="kitchen-step-text">
                                <strong>Layering & Crumb Coat</strong>
                                <small>{stage2Done ? 'Finished' : stage1Done ? 'Assembling' : 'Waiting'}</small>
                              </div>
                            </div>

                            {/* Step 3: Detailing */}
                            <div className={`kitchen-step ${stage3Done ? 'completed' : stage2Done && !stage3Done ? 'active' : 'pending'}`}>
                              <div className="kitchen-step-dot">{stage3Done ? <Check size={12} /> : '3'}</div>
                              <div className="kitchen-step-text">
                                <strong>Royal Detailing</strong>
                                <small>{stage3Done ? 'Finished' : stage2Done ? 'Decorating' : 'Waiting'}</small>
                              </div>
                            </div>

                            {/* Step 4: Dispatch & Handover */}
                            <div className={`kitchen-step ${delivered ? 'completed' : inTransit ? 'active' : 'pending'}`}>
                              <div className="kitchen-step-dot">{delivered ? <Check size={12} /> : '4'}</div>
                              <div className="kitchen-step-text">
                                <strong>Out for Delivery</strong>
                                <small>{delivered ? 'Handed Over' : inTransit ? 'En Route' : 'Pending Driver'}</small>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No orders found"
                description="Try clearing your filters or design a new custom cake in 3D."
              />
            )}
          </Panel>
        </div>
      )}

      {/* =========================================================================
          TAB 3: SAVED 3D DESIGNS (Appendix M)
          ========================================================================= */}
      {activeTab === 'designs' && (
        <div className="tab-content">
          <Panel
            title="Saved 3D Design Vault"
            description={`${designs.length} custom concept${designs.length === 1 ? '' : 's'} saved to your account`}
            action={
              <Link className="system-button" to="/customer/design-studio">
                <Palette size={15} /> Create New Design
              </Link>
            }
          >
            {loading ? (
              <LoadingState />
            ) : designs.length ? (
              <div className="design-card-grid">
                {designs.map((design, index) => {
                  const designV2 = migrateLegacyDesignToV2(design.specification, design.name);
                  const firstTier = designV2.tiers[0];
                  const tierCount = designV2.tiers.length;
                  const priceBreakdown = calculatePriceBreakdown(designV2);
                  const hasPending = priceBreakdown.hasPendingPricing;

                  return (
                    <article className="design-card" key={`saved-design-${design.id}-${index}`}>
                      <div
                        className="design-card-visual"
                        style={{
                          height: '150px',
                          position: 'relative',
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: '#fff5f2',
                        }}
                      >
                        {design.preview_thumbnail_url || design.preview_image_url ? (
                          <ProtectedImage
                            src={design.preview_thumbnail_url || design.preview_image_url}
                            alt={design.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            fallback={<Cake size={40} color="#c8553d" />}
                          />
                        ) : (
                          <Cake size={40} color="#c8553d" />
                        )}
                        {design.preview_status === 'ready' && (
                          <span style={{ position: 'absolute', top: 6, right: 6, background: '#10b981', color: '#fff', fontSize: '9px', fontWeight: 700, padding: '2px 6px', borderRadius: '999px' }}>
                            2D Ready
                          </span>
                        )}
                        {design.preview_status === 'outdated' && (
                          <span style={{ position: 'absolute', top: 6, right: 6, background: '#f59e0b', color: '#fff', fontSize: '9px', fontWeight: 700, padding: '2px 6px', borderRadius: '999px' }}>
                            2D Outdated
                          </span>
                        )}
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '11px', color: '#8c6d62', textTransform: 'uppercase' }}>
                            Saved {new Date(design.created_at).toLocaleDateString()}
                          </span>
                          <span
                            className={`system-badge ${design.is_ordered ? 'badge-completed' : hasPending ? 'badge-warning' : 'badge-neutral'}`}
                            style={{ fontSize: '11px' }}
                          >
                            {design.is_ordered ? 'Ordered' : hasPending ? 'Pending Review' : 'Draft Concept'}
                          </span>
                        </div>
                        <h3 style={{ margin: '6px 0 4px', fontSize: '18px' }}>{design.name}</h3>
                        <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#666' }}>
                          {tierCount} Tier{tierCount > 1 ? 's' : ''} ({firstTier?.shape || 'round'}) ·{' '}
                          {firstTier?.spongeFlavorId || 'Vanilla'} Sponge · {designV2.weightKg} kg
                        </p>
                        <strong style={{ display: 'block', fontSize: '17px', color: '#c8553d', marginBottom: 12 }}>
                          {formatCurrency(Number(design.estimated_price))}
                        </strong>
                        <div className="design-card-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          <Link className="system-button" to={`/customer/design-studio?design=${design.id}`}>
                            <Pencil size={14} /> {design.is_ordered ? 'Reuse in Studio' : 'Edit in 3D'}
                          </Link>
                          <button
                            type="button"
                            className="system-button secondary"
                            onClick={() => setSelectedPreviewDesign(design)}
                            title="View realistic 2D AI preview and prompt"
                          >
                            <Eye size={14} /> 2D Preview
                          </button>
                          <button
                            type="button"
                            className="system-button secondary"
                            onClick={() => handleDirectOrder(design.id)}
                            disabled={design.is_ordered || hasPending}
                            title={hasPending ? 'Pending bakery price review' : design.is_ordered ? 'Already ordered' : 'Direct Order'}
                          >
                            <ShoppingCart size={14} /> Direct Order
                          </button>
                          <button
                            type="button"
                            className="system-button ghost danger"
                            onClick={() => handleDeleteDesign(design)}
                            disabled={design.is_ordered}
                            title={design.is_ordered ? 'Ordered designs are preserved with order history' : 'Delete design'}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Your 3D vault is empty"
                description="Open the 3D Studio to sculpt, flavor, and save bespoke cake concepts."
              />
            )}
          </Panel>
        </div>
      )}

      {/* =========================================================================
          TAB 4: LOYALTY & REWARDS (Appendix O)
          ========================================================================= */}
      {activeTab === 'loyalty' && rewards && (
        <div className="tab-content">
          {/* Loyalty Wallet Hero (Appendix O) */}
          <div className="loyalty-wallet-hero">
            <div className="loyalty-hero-left">
              <span>Your Star Points Balance</span>
              <h2>
                {rewards.points.toLocaleString()} <small>Star Points</small>
              </h2>
              <div className="loyalty-tier-badge">
                <Award size={14} />
                <span>{currentTier} Membership Tier</span>
              </div>
              {currentTier !== 'Gold' && (
                <div className="loyalty-hero-meter">
                  <div className="meter-track">
                    <div className="meter-fill" style={{ width: `${tierProgressPercent}%` }} />
                  </div>
                  <div className="meter-label">
                    {pointsToNextTier.toLocaleString()} points needed for{' '}
                    {currentTier === 'Member' ? 'Silver' : 'Gold'}
                  </div>
                </div>
              )}
            </div>
            <Star size={90} color="#f6b17a" style={{ opacity: 0.85 }} />
          </div>

          <div className="system-grid system-grid-3" style={{ marginBottom: 20 }}>
            <StatCard label="Current Tier" value={currentTier} detail="VIP loyalty tier status" icon={<Award />} />
            <StatCard
              label="Qualifying Spend"
              value={formatCurrency(rewards.qualifying_spend)}
              detail="Total completed purchases"
              icon={<Cake />}
            />
            <StatCard label="Earning Rate" value="1×" detail="1 Point per LKR 100 spent" icon={<Gift />} />
          </div>

          {/* Points Redemption Panel */}
          <Panel title="Redeem Star Points" description="Convert accumulated points into checkout discounts (Min: 100 points)">
            <form className="reward-redeem" onSubmit={handleRedeemPoints}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  className="system-input"
                  type="number"
                  min="100"
                  step="100"
                  max={rewards.points}
                  value={redeemPoints}
                  onChange={(e) => setRedeemPoints(Number(e.target.value))}
                  style={{ width: 180 }}
                />
                <button className="system-button" disabled={redeeming || rewards.points < 100}>
                  {redeeming ? 'Redeeming…' : 'Redeem Points'}
                </button>
              </div>
              <small style={{ display: 'block', marginTop: 8, color: '#6b4d45' }}>
                Available to redeem: {rewards.points.toLocaleString()} points
              </small>
            </form>
          </Panel>

          {/* Points Transaction History Table (loyalty_transactions) */}
          <Panel
            title="Points Transaction History"
            description={`${rewards.history.length} transactions recorded`}
          >
            {rewards.history.length ? (
              <div className="system-table-wrap">
                <table className="system-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Description</th>
                      <th>Date</th>
                      <th>Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rewards.history.map((tx) => {
                      const isRedeem = tx.transaction_type === 'Redeem';
                      const value = isRedeem ? -tx.points : tx.points;
                      return (
                        <tr key={tx.id}>
                          <td>
                            <span
                              className={`system-badge ${
                                isRedeem ? 'badge-cancelled' : 'badge-completed'
                              }`}
                            >
                              {tx.transaction_type}
                            </span>
                          </td>
                          <td>{tx.description}</td>
                          <td>{new Date(tx.created_at).toLocaleDateString()}</td>
                          <td>
                            <strong style={{ color: isRedeem ? '#dc2626' : '#16a34a' }}>
                              {value > 0 ? `+${value}` : value} pts
                            </strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: '#888' }}>No loyalty transaction activity yet.</p>
            )}
          </Panel>
        </div>
      )}

      {/* =========================================================================
          TAB 5: PROFILE & PREFERENCES (Appendices K & N)
          ========================================================================= */}
      {activeTab === 'profile' && profile && (
        <div className="tab-content">
          <div className="system-grid profile-layout">
            <div>
              <Panel
                title="Customer Contact & Delivery Information"
                description="Decrypted details used for delivery routes, driver handover, and receipts"
              >
                <form className="auth-form" onSubmit={handleSaveProfile}>
                  <div className="system-form-grid">
                    <div className="system-field">
                      <label>Full Name</label>
                      <input
                        className="system-input"
                        value={profile.name}
                        onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="system-field">
                      <label>Email Address</label>
                      <input className="system-input" value={profile.email} disabled />
                    </div>
                    <div className="system-field">
                      <label>Phone Number (Decrypted PII)</label>
                      <input
                        className="system-input"
                        value={profile.phone || ''}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        placeholder="+94 77 123 4567"
                      />
                    </div>
                    <div className="system-field system-field-wide">
                      <label>Default Delivery Address (Decrypted PII)</label>
                      <textarea
                        className="system-textarea"
                        value={profile.address || ''}
                        onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                        placeholder="Street, City, Postal Code"
                        rows={3}
                      />
                    </div>
                  </div>

                  {/* Dietary Preferences Section (Appendices K & N) */}
                  <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid #eee' }}>
                    <h4 style={{ margin: '0 0 6px', fontSize: '16px', color: '#2d1810' }}>
                      Dietary Requirements & Taste Preferences
                    </h4>
                    <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#6b4d45' }}>
                      Our bakery kitchen respects strict allergen protocols. Toggling options alerts our pastry team during production.
                    </p>

                    <div className="dietary-toggle-grid">
                      <div
                        className={`dietary-pill-toggle ${eggless ? 'is-active' : ''}`}
                        onClick={() => setEggless(!eggless)}
                      >
                        <div className="dietary-checkbox">{eggless && <Check size={12} />}</div>
                        <div className="dietary-pill-label">
                          <strong>Eggless Sponge</strong>
                          <small>100% vegetarian sponge formulation</small>
                        </div>
                      </div>

                      <div
                        className={`dietary-pill-toggle ${nutFree ? 'is-active' : ''}`}
                        onClick={() => setNutFree(!nutFree)}
                      >
                        <div className="dietary-checkbox">{nutFree && <Check size={12} />}</div>
                        <div className="dietary-pill-label">
                          <strong>Nut-Free Guarantee</strong>
                          <small>Isolated allergen-free prep zone</small>
                        </div>
                      </div>

                      <div
                        className={`dietary-pill-toggle ${glutenFree ? 'is-active' : ''}`}
                        onClick={() => setGlutenFree(!glutenFree)}
                      >
                        <div className="dietary-checkbox">{glutenFree && <Check size={12} />}</div>
                        <div className="dietary-pill-label">
                          <strong>Gluten-Free</strong>
                          <small>Certified rice & almond flour</small>
                        </div>
                      </div>
                    </div>

                    <div className="system-form-grid" style={{ marginTop: 18 }}>
                      <div className="system-field">
                        <label>Preferred Occasion</label>
                        <input
                          className="system-input"
                          value={preferences.occasion}
                          onChange={(e) => setPreferences({ ...preferences, occasion: e.target.value })}
                          placeholder="e.g. Birthdays, Weddings, Anniversaries"
                        />
                      </div>
                      <div className="system-field">
                        <label>Preferred Sponge Flavor</label>
                        <input
                          className="system-input"
                          value={preferences.flavor}
                          onChange={(e) => setPreferences({ ...preferences, flavor: e.target.value })}
                          placeholder="e.g. Belgian Chocolate, Red Velvet, Vanilla Bean"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="form-actions" style={{ marginTop: 20 }}>
                    <button className="system-button" disabled={savingProfile}>
                      {savingProfile ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </Panel>

              {/* PDPA Personal Data Controls */}
              <Panel title="Personal Data Controls (PDPA)" description="Export or review your personal data records">
                <div className="privacy-actions">
                  <button type="button" className="system-button secondary" onClick={exportPersonalData}>
                    <Download size={15} /> Export Personal Data
                  </button>
                </div>
              </Panel>
            </div>

            {/* Account Security Card */}
            <aside className="account-security-card">
              <ShieldCheck size={32} color="#c8553d" />
              <h3>PDPA & Data Protection</h3>
              <p>
                Your phone number and delivery addresses are encrypted at rest using AES-256-GCM. Personal data is never sold or shared with external third-party advertisers.
              </p>
              <span>Protected Account</span>
            </aside>
          </div>
        </div>
      )}

      {/* =========================================================================
          REVIEW MODAL (Order Feedback)
          ========================================================================= */}
      {reviewOrder && (
        <div className="customer-modal-backdrop" onClick={() => setReviewOrder(null)}>
          <div className="customer-modal" onClick={(e) => e.stopPropagation()}>
            <div className="customer-modal-header">
              <div>
                <h3>Review Order #{reviewOrder.id}</h3>
                <p>{reviewOrder.cake_name}</p>
              </div>
              <button
                type="button"
                className="customer-modal-close"
                onClick={() => setReviewOrder(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitReview}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#3b1f1f' }}>Your Rating</label>
              <div className="star-rating-picker">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    className={`star-rating-button ${reviewRating >= star ? 'is-selected' : ''}`}
                    onClick={() => setReviewRating(star)}
                    aria-label={`${star} stars`}
                  >
                    <Star size={28} fill={reviewRating >= star ? '#f59e0b' : 'none'} />
                  </button>
                ))}
              </div>

              <div className="system-field">
                <label htmlFor="review-comments">Comments & Taste Experience</label>
                <textarea
                  id="review-comments"
                  className="system-textarea"
                  rows={4}
                  maxLength={2000}
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                  placeholder="Tell our pastry chefs how the sponge texture, flavor, and delivery presentation went..."
                />
              </div>

              <div className="form-actions" style={{ marginTop: 16 }}>
                <button className="system-button" disabled={submittingReview}>
                  {submittingReview ? 'Submitting…' : 'Submit Review'}
                </button>
                <button
                  type="button"
                  className="system-button secondary"
                  onClick={() => setReviewOrder(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedPreviewDesign && (
        <CakePreviewModal
          design={migrateLegacyDesignToV2(selectedPreviewDesign.specification, selectedPreviewDesign.name)}
          previewImageUrl={selectedPreviewDesign.preview_image_url || null}
          previewStatus={selectedPreviewDesign.preview_status || 'not_generated'}
          isGenerating={isGeneratingPreview}
          promptText={selectedPreviewDesign.preview_prompt || null}
          designHash={selectedPreviewDesign.design_hash || null}
          onGeneratePreview={() => handleRegeneratePreview(selectedPreviewDesign)}
          onClose={() => setSelectedPreviewDesign(null)}
        />
      )}
    </AppShell>
  );
}
